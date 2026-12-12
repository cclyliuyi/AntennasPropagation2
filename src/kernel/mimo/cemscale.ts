/**
 * Computational Electromagnetics (CEM) Resource Scaling & Selection Wizard (Spec §8.3, G-09).
 * All scale numbers are order-of-magnitude ("量级估计") for engineering tool selection.
 */

import { C0 } from '../constants.ts';

export type CemMethod = 'MoM' | 'FEM' | 'FDTD';

export interface CemScaleResult {
  sizeLambda: number;
  nLambda: number;
  freqGhz: number;
  dxMm: number;
  cfl3dMax: number;
  dt3dMaxPs: number;
  fdtd: {
    cells: number;
    memoryGb: number;
  };
  mom: {
    unknowns: number;
    memoryGb: number;
  };
  fem: {
    unknowns: number;
    memoryGb: number;
  };
}

/**
 * Estimate unknowns & memory (order-of-magnitude) for a cubic volume of side sizeLambda
 * (or equivalent bounding box) discretized at nLambda cells per wavelength.
 * Matches G-09:
 *   - 3D CFL = 1/sqrt(3) = 0.5774
 *   - dx = lambda/20 @ 10 GHz = 1.499 mm -> dt_max = 2.887 ps
 *   - 10*lambda cube @ lambda/20: FDTD 8.0e6 cells; MoM surface ~1.8e5 unknowns, dense matrix ~518 GB.
 */
export function estimateCemScale(
  sizeLambda: number,
  nLambda: number,
  freqGhz = 10,
  isMostlyMetal = true,
): CemScaleResult {
  const lambdaM = C0 / (freqGhz * 1e9);
  const dxM = lambdaM / nLambda;
  const dxMm = dxM * 1e3;
  const cfl3dMax = 1 / Math.sqrt(3);
  const dt3dMaxPs = ((cfl3dMax * dxM) / C0) * 1e12;

  // FDTD: volume cells (L * N_lambda)^3, 6 field components * 4 bytes (float32) = 24 bytes/cell
  const fdtdCells = Math.pow(sizeLambda * nLambda, 3);
  const fdtdMemoryGb = (fdtdCells * 24) / 1e9;

  // MoM: surface area of L cube = 6 L^2. With RWG surface mesh, ~0.75 * N_lambda^2 unknowns per lambda^2
  // (matches G-09: 6 * 100 * 0.75 * 400 = 1.8e5 unknowns; dense complex128 matrix = 16 * N^2 = 518.4 GB).
  // If dielectric volume is significant, PMCHWT / surface+volume doubles unknowns (~1.8x).
  const surfaceFactor = isMostlyMetal ? 1.0 : 1.8;
  const momUnknowns = 6 * sizeLambda * sizeLambda * 0.75 * nLambda * nLambda * surfaceFactor;
  const momMemoryGb = (momUnknowns * momUnknowns * 16) / 1e9;

  // FEM: tetrahedral edge elements in volume (coarser effective spacing ~ N_lambda/2, ~6 edge unknowns/voxel)
  // Sparse matrix ~ 30 nonzeros/row * 16 bytes + LU fill-in factor (~25x)
  const femUnknowns = Math.pow(sizeLambda * (nLambda * 0.55), 3) * 1.4;
  const femMemoryGb = (femUnknowns * 30 * 16 * 18) / 1e9;

  return {
    sizeLambda,
    nLambda,
    freqGhz,
    dxMm,
    cfl3dMax,
    dt3dMaxPs,
    fdtd: {
      cells: fdtdCells,
      memoryGb: fdtdMemoryGb,
    },
    mom: {
      unknowns: momUnknowns,
      memoryGb: momMemoryGb,
    },
    fem: {
      unknowns: femUnknowns,
      memoryGb: femMemoryGb,
    },
  };
}

export interface CemWizardInput {
  material: 'metal' | 'dielectric_fine' | 'inhomogeneous_bio';
  sizeClass: 'small_med' | 'large';
  bandwidth: 'narrow_highq' | 'wideband';
}

export interface CemWizardRecommendation {
  primary: CemMethod;
  secondary?: CemMethod;
  reason: string;
  watchOut: string;
}

export function recommendCemMethod(input: CemWizardInput): CemWizardRecommendation {
  if (input.material === 'inhomogeneous_bio') {
    return {
      primary: 'FDTD',
      secondary: input.bandwidth === 'narrow_highq' ? 'FEM' : undefined,
      reason: '非均匀介质/人体组织无法只离散表面；FDTD 逐体素赋材料参数，且一次时域脉冲即可扫出宽带。',
      watchOut: '注意曲面阶梯近似与 CFL 时间步上限（三维 S ≤ 0.577）；若含高 Q 谐振腔，衰减慢、耗时大幅增加。',
    };
  }
  if (input.material === 'metal' && input.sizeClass === 'large') {
    return {
      primary: 'MoM',
      reason: '电大开放金属结构只需离散导体表面，无需包空气盒与吸收边界；未知量按电尺寸平方而非立方增长。',
      watchOut: '原生稠密矩阵内存按 N² 爆炸（10λ 立方体即达 ~518 GB），电大问题必须开启 MLFMA 快速算法或物理光学（PO）。',
    };
  }
  if (input.material === 'dielectric_fine' || input.bandwidth === 'narrow_highq') {
    return {
      primary: 'FEM',
      secondary: input.bandwidth === 'wideband' ? 'FDTD' : undefined,
      reason: '四面体贴体网格能精确刻画精细介质/封装结构；频域直接求解对高 Q 滤波/微带谐振不存在时域拖尾问题。',
      watchOut: '需要外包辐射边界（ABC/PML）；宽带扫描时可配合插值扫频减少频点数。',
    };
  }
  if (input.bandwidth === 'wideband') {
    return {
      primary: 'FDTD',
      secondary: 'MoM',
      reason: '单次高斯脉冲激励即可通过 FFT 拿到全频段 S 参数与方向图，适合超宽带与瞬态分析。',
      watchOut: '网格色散随传播距离累积——电尺寸超过数个波长时，λ/10 只是起步价，需加密到 λ/20–λ/30。',
    };
  }
  return {
    primary: 'MoM',
    secondary: 'FEM',
    reason: '开放空间金属结构以表面电流积分方程效率最高，辐射边界条件自动满足。',
    watchOut: '若后期加入复杂介质外壳或电池，应切换至 FEM 或 FDTD 做整机复核。',
  };
}
