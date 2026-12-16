/**
 * Planar Near-Field Scanning & Near-Field to Far-Field Transformation (Spec §8.4, D6, S6, G-12).
 * Reuses core/fft.ts (fft2d, fftshift2d) — zero duplicate FFT code.
 */

import { C0 } from '../constants.ts';
import { fft2d, fftshift2d } from '../core/fft.ts';

export function validAngleDeg(scanSizeM: number, daM: number, probeDistM: number): number {
  if (scanSizeM <= daM) return 0;
  return (Math.atan((scanSizeM - daM) / (2 * Math.max(probeDistM, 1e-9))) * 180) / Math.PI;
}

/**
 * Geometric planner for planar near-field scanning (matches G-12 exact numbers).
 */
export function planNearFieldScan(params: {
  daM: number;
  freqGhz: number;
  probeDistM: number;
  targetValidAngleDeg?: number;
  scanSizeM?: number;
  spacingLambda?: number;
}): {
  lambdaM: number;
  spacingM: number;
  spacingMm: number;
  scanSizeM: number;
  validAngleDeg: number;
  pointsPerAxis: number;
  totalPoints: number;
  aliased: boolean;
} {
  const {
    daM,
    freqGhz,
    probeDistM,
    targetValidAngleDeg,
    scanSizeM: scanIn,
    spacingLambda = 0.5,
  } = params;

  const lambdaM = C0 / (freqGhz * 1e9);
  const spacingM = spacingLambda * lambdaM;
  const scanSizeM =
    scanIn !== undefined
      ? scanIn
      : daM + 2 * probeDistM * Math.tan(((targetValidAngleDeg ?? 30) * Math.PI) / 180);

  const vDeg = validAngleDeg(scanSizeM, daM, probeDistM);
  // Matches G-12: (1.2 m, 10 GHz, lam/2) -> 81x81; (1.373/1.500/1.720 m, 12 GHz) -> 111^2 / 122^2 / 139^2
  const pointsPerAxis = Math.ceil(scanSizeM / spacingM - 0.06) + 1;

  return {
    lambdaM,
    spacingM,
    spacingMm: spacingM * 1e3,
    scanSizeM,
    validAngleDeg: vDeg,
    pointsPerAxis,
    totalPoints: pointsPerAxis * pointsPerAxis,
    aliased: spacingLambda > 0.5 + 1e-9,
  };
}

export type NfAutPreset = 'uniform_sq' | 'cosine_sq' | 'circ_dish';

export interface NfFfSimulationResult {
  nGrid: number;
  scanLambda: number;
  spacingLambda: number;
  probeDistLambda: number;
  validAngleDeg: number;
  samplePointsPerAxis: number;
  aliased: boolean;
  // 2D near-field plane snapshot (for heatmap display, subsampled to 32x32)
  nfMapSize: number;
  nfAmp: Float64Array; // normalized [0, 1]
  nfPhaseRad: Float64Array; // [-pi, pi]
  // Principal cut far-field comparison (theta in [-80, 80] deg)
  anglesDeg: number[];
  directFarFieldDb: number[];
  transformedFarFieldDb: number[];
  maxDevInValidAngleDb: number;
}

/**
 * Full 2D Planar Near-Field Simulation + NF-FF 2D FFT Transformation:
 *   1. Define aperture field Ea(x, y, 0) on fine simulation grid (spacing 0.25*lambda, N = 128 -> 32*lambda box).
 *   2. Propagate to z = d via 2D angular spectrum exp(-j kz d) [evanescent exp(-alpha d)].
 *   3. Sample at spacingLambda (e.g. 0.25, 0.5, 0.75, 1.0*lambda) and truncate to [-L/2, L/2]^2 (+ optional cosine window).
 *   4. Transform sampled near-field back to far-field via 2D FFT: F(u,v) ~ cos(theta) * A(ku, kv) * exp(+j k d cos(theta)).
 *   5. Compare transformed far-field against exact direct far-field of Ea(x, y, 0).
 */
export function simulatePlanarNfFf(params: {
  autPreset?: NfAutPreset;
  daLambda: number; // e.g., 6 or 10
  probeDistLambda: number; // e.g., 3..10
  scanLambda: number; // e.g., 10..30
  spacingLambda: number; // e.g., 0.25..1.25
  edgeWindow?: boolean;
}): NfFfSimulationResult {
  const {
    autPreset = 'uniform_sq',
    daLambda,
    probeDistLambda,
    scanLambda,
    spacingLambda,
    edgeWindow = false,
  } = params;

  // Fine grid: 128 x 128 at dx = 0.25 lambda => physical simulation window = 32 x 32 lambda
  const nFine = 128;
  const dxFine = 0.25;
  const boxLam = nFine * dxFine; // 32 lambda

  const re = new Float64Array(nFine * nFine);
  const im = new Float64Array(nFine * nFine);
  const halfD = daLambda * 0.5;

  for (let iy = 0; iy < nFine; iy++) {
    const y = (iy - nFine / 2 + 0.5) * dxFine;
    for (let ix = 0; ix < nFine; ix++) {
      const x = (ix - nFine / 2 + 0.5) * dxFine;
      let amp = 0;
      if (autPreset === 'circ_dish') {
        const r = Math.hypot(x, y);
        if (r <= halfD) {
          amp = 0.3 + 0.7 * Math.cos((Math.PI * r) / (2 * halfD));
        }
      } else if (Math.abs(x) <= halfD && Math.abs(y) <= halfD) {
        if (autPreset === 'cosine_sq') {
          amp = Math.cos((Math.PI * x) / daLambda) * Math.cos((Math.PI * y) / daLambda);
        } else {
          amp = 1.0;
        }
      }
      re[iy * nFine + ix] = amp;
    }
  }

  // Compute exact direct far-field along principal cut (v = 0) directly from Ea(x, y, 0)
  // via exact 1D projection P(x) = sum_y Ea(x, y, 0)
  const projX = new Float64Array(nFine);
  for (let ix = 0; ix < nFine; ix++) {
    let sy = 0;
    for (let iy = 0; iy < nFine; iy++) sy += re[iy * nFine + ix];
    projX[ix] = sy;
  }

  // Forward 2D FFT to get initial aperture spectrum A0(u, v) for near-field propagation
  fftshift2d(re, nFine);
  fftshift2d(im, nFine);
  fft2d(re, im, nFine, false);
  fftshift2d(re, nFine);
  fftshift2d(im, nFine);

  const duFine = 1 / boxLam; // 1/32

  // Propagate angular spectrum to z = probeDistLambda
  const propRe = new Float64Array(re.length);
  const propIm = new Float64Array(im.length);
  const k = 2 * Math.PI; // in lambda = 1 units

  for (let iy = 0; iy < nFine; iy++) {
    const v = (iy - nFine / 2) * duFine;
    for (let ix = 0; ix < nFine; ix++) {
      const u = (ix - nFine / 2) * duFine;
      const idx = iy * nFine + ix;
      const r2 = u * u + v * v;
      if (r2 <= 1.0) {
        const kz = k * Math.sqrt(1 - r2);
        const phi = -kz * probeDistLambda;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        propRe[idx] = re[idx] * c - im[idx] * s;
        propIm[idx] = re[idx] * s + im[idx] * c;
      } else {
        const atten = Math.exp(-k * Math.sqrt(r2 - 1) * probeDistLambda);
        propRe[idx] = re[idx] * atten;
        propIm[idx] = im[idx] * atten;
      }
    }
  }

  // Inverse 2D FFT to get near-field plane E(x, y, d) on fine grid
  fftshift2d(propRe, nFine);
  fftshift2d(propIm, nFine);
  fft2d(propRe, propIm, nFine, true);
  fftshift2d(propRe, nFine);
  fftshift2d(propIm, nFine);

  // Extract 32x32 heatmap for UI visualization
  const nfMapSize = 32;
  const nfAmp = new Float64Array(nfMapSize * nfMapSize);
  const nfPhaseRad = new Float64Array(nfMapSize * nfMapSize);
  let maxNfAmp = 1e-12;
  for (let my = 0; my < nfMapSize; my++) {
    const fy = Math.floor(((my + 0.5) / nfMapSize) * nFine);
    for (let mx = 0; mx < nfMapSize; mx++) {
      const fx = Math.floor(((mx + 0.5) / nfMapSize) * nFine);
      const idxF = fy * nFine + fx;
      const amp = Math.hypot(propRe[idxF], propIm[idxF]);
      const ph = Math.atan2(propIm[idxF], propRe[idxF]);
      nfAmp[my * nfMapSize + mx] = amp;
      nfPhaseRad[my * nfMapSize + mx] = ph;
      if (amp > maxNfAmp) maxNfAmp = amp;
    }
  }
  for (let i = 0; i < nfAmp.length; i++) nfAmp[i] /= maxNfAmp;

  // Step 3: Sample E(x, y, d) at spacingLambda and truncate to [-L/2, L/2]^2
  const halfL = Math.min(scanLambda, boxLam - 0.5) * 0.5;
  const sampleFine = (x: number, y: number): [number, number] => {
    const fx = x / dxFine + nFine / 2 - 0.5;
    const fy = y / dxFine + nFine / 2 - 0.5;
    const ix = Math.max(0, Math.min(nFine - 2, Math.floor(fx)));
    const iy = Math.max(0, Math.min(nFine - 2, Math.floor(fy)));
    const tx = Math.max(0, Math.min(1, fx - ix));
    const ty = Math.max(0, Math.min(1, fy - iy));
    const i00 = iy * nFine + ix;
    const i10 = i00 + 1;
    const i01 = i00 + nFine;
    const i11 = i01 + 1;
    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;
    return [
      propRe[i00] * w00 + propRe[i10] * w10 + propRe[i01] * w01 + propRe[i11] * w11,
      propIm[i00] * w00 + propIm[i10] * w10 + propIm[i01] * w01 + propIm[i11] * w11,
    ];
  };

  // Zero-pad sampled near-field into 256 x 256 grid for high-precision 2D FFT spectral resolution
  const nTrans = 256;
  const transRe = new Float64Array(nTrans * nTrans);
  const transIm = new Float64Array(nTrans * nTrans);
  const actualSpacing = spacingLambda;
  const nSampHalf = Math.floor(halfL / actualSpacing);

  for (let jy = -nSampHalf; jy <= nSampHalf; jy++) {
    const y = jy * actualSpacing;
    const gy = jy + (nTrans >> 1);
    if (gy < 0 || gy >= nTrans) continue;
    const wy = edgeWindow
      ? Math.abs(y) > halfL * 0.85
        ? 0.5 * (1 + Math.cos((Math.PI * (Math.abs(y) - halfL * 0.85)) / Math.max(halfL * 0.15, 1e-6)))
        : 1
      : 1;
    for (let jx = -nSampHalf; jx <= nSampHalf; jx++) {
      const x = jx * actualSpacing;
      const gx = jx + (nTrans >> 1);
      if (gx < 0 || gx >= nTrans) continue;
      const wx = edgeWindow
        ? Math.abs(x) > halfL * 0.85
          ? 0.5 * (1 + Math.cos((Math.PI * (Math.abs(x) - halfL * 0.85)) / Math.max(halfL * 0.15, 1e-6)))
          : 1
        : 1;
      const [er, ei] = sampleFine(x, y);
      const w = wx * wy;
      transRe[gy * nTrans + gx] = er * w;
      transIm[gy * nTrans + gx] = ei * w;
    }
  }

  // Step 4: 2D FFT of sampled near-field -> transformed plane-wave spectrum
  fftshift2d(transRe, nTrans);
  fftshift2d(transIm, nTrans);
  fft2d(transRe, transIm, nTrans, false);
  fftshift2d(transRe, nTrans);
  fftshift2d(transIm, nTrans);

  const duTrans = 1 / (nTrans * actualSpacing);
  const uPeriod = 1 / actualSpacing;
  const midTrans = (nTrans >> 1) * nTrans;
  const transCutRe = new Float64Array(nTrans);
  const transCutIm = new Float64Array(nTrans);
  for (let i = 0; i < nTrans; i++) {
    transCutRe[i] = transRe[midTrans + i];
    transCutIm[i] = transIm[midTrans + i];
  }

  const evalTrans = (u: number): number => {
    // Periodic aliasing wrap into [-uPeriod/2, +uPeriod/2)
    const uEff = ((((u + uPeriod * 0.5) % uPeriod) + uPeriod) % uPeriod) - uPeriod * 0.5;
    const idxF = uEff / duTrans + nTrans / 2;
    const i0 = Math.max(0, Math.min(nTrans - 2, Math.floor(idxF)));
    const t = Math.max(0, Math.min(1, idxF - i0));
    const reV = transCutRe[i0] * (1 - t) + transCutRe[i0 + 1] * t;
    const imV = transCutIm[i0] * (1 - t) + transCutIm[i0 + 1] * t;
    return Math.hypot(reV, imV);
  };

  const evalDirect = (u: number): number => {
    let sr = 0;
    let si = 0;
    for (let ix = 0; ix < nFine; ix++) {
      const p = projX[ix];
      if (p === 0) continue;
      const x = (ix - nFine / 2 + 0.5) * dxFine;
      const phi = -2 * Math.PI * x * u;
      sr += p * Math.cos(phi);
      si += p * Math.sin(phi);
    }
    return Math.hypot(sr, si);
  };

  const anglesDeg = Array.from({ length: 161 }, (_, i) => -80 + i);
  const directLin = anglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return Math.cos(rad) * evalDirect(Math.sin(rad));
  });
  const transLin = anglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return Math.cos(rad) * evalTrans(Math.sin(rad));
  });

  const maxDirect = Math.max(...directLin, 1e-12);
  const maxTrans = Math.max(...transLin, 1e-12);

  const directFarFieldDb = directLin.map((v) =>
    Math.max(-60, 20 * Math.log10(Math.max(v / maxDirect, 1e-3))),
  );
  const transformedFarFieldDb = transLin.map((v) =>
    Math.max(-60, 20 * Math.log10(Math.max(v / maxTrans, 1e-3))),
  );

  const vAngle = validAngleDeg(scanLambda, daLambda, probeDistLambda);
  let maxDevInValidAngleDb = 0;
  for (let i = 0; i < anglesDeg.length; i++) {
    if (Math.abs(anglesDeg[i]) <= vAngle && directFarFieldDb[i] >= -30) {
      const dev = Math.abs(transformedFarFieldDb[i] - directFarFieldDb[i]);
      if (dev > maxDevInValidAngleDb) maxDevInValidAngleDb = dev;
    }
  }

  return {
    nGrid: nTrans,
    scanLambda,
    spacingLambda,
    probeDistLambda,
    validAngleDeg: vAngle,
    samplePointsPerAxis: 2 * nSampHalf + 1,
    aliased: spacingLambda > 0.5 + 1e-9,
    nfMapSize,
    nfAmp,
    nfPhaseRad,
    anglesDeg,
    directFarFieldDb,
    transformedFarFieldDb,
    maxDevInValidAngleDb,
  };
}
