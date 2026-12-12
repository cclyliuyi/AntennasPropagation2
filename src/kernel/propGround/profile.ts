import { C0 } from '../constants.ts';
import { earthBulgeM } from './horizon.ts';
import { fresnelRadiusM, fresnelRadiusExactM } from './fresnelzone.ts';
import { bullingtonLossDb, deygoutLossDb, knifeEdgeLossDb } from './knifeedge.ts';
import { propFsplDb } from './fspl.ts';

export type TerrainPresetId =
  | 'flat'
  | 'hill_mid_20m'
  | 'ridge_12km_35m'
  | 'double_ridge'
  | 'city_skyline'
  | 'custom';

export type DiffractionModelId = 'single' | 'bullington' | 'deygout';

export interface TerrainControlPoint {
  xFrac: number; // 0..1
  hM: number; // meters
}

export const DEFAULT_CUSTOM_POINTS: TerrainControlPoint[] = [
  { xFrac: 0.0, hM: 0 },
  { xFrac: 0.18, hM: 8 },
  { xFrac: 0.35, hM: 28 },
  { xFrac: 0.55, hM: 16 },
  { xFrac: 0.72, hM: 32 },
  { xFrac: 0.88, hM: 10 },
  { xFrac: 1.0, hM: 0 },
];

/**
 * Monotone cubic Hermite (Fritsch-Carlson) interpolation for custom terrain control points.
 */
function sampleMonotoneCubic(pts: TerrainControlPoint[], u: number): number {
  if (pts.length === 0) return 0;
  const sorted = [...pts].sort((a, b) => a.xFrac - b.xFrac);
  if (u <= sorted[0].xFrac) return sorted[0].hM;
  if (u >= sorted[sorted.length - 1].xFrac) return sorted[sorted.length - 1].hM;

  const n = sorted.length;
  const d: number[] = [];
  const dx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = Math.max(1e-6, sorted[i + 1].xFrac - sorted[i].xFrac);
    dx.push(h);
    d.push((sorted[i + 1].hM - sorted[i].hM) / h);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = 0.5 * (d[i - 1] + d[i]);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-12) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }

  let seg = 0;
  for (let i = 0; i < n - 1; i++) {
    if (u >= sorted[i].xFrac && u <= sorted[i + 1].xFrac) {
      seg = i;
      break;
    }
  }
  const h = dx[seg];
  const t = (u - sorted[seg].xFrac) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return Math.max(
    0,
    h00 * sorted[seg].hM + h10 * h * m[seg] + h01 * sorted[seg + 1].hM + h11 * h * m[seg + 1],
  );
}

/**
 * Sample raw ground elevation (m) at horizontal distance xKm along path dKm.
 */
export function sampleTerrainM(
  preset: TerrainPresetId,
  xKm: number,
  dKm: number,
  hillHeightM: number = 20,
  customPoints: TerrainControlPoint[] = DEFAULT_CUSTOM_POINTS,
): number {
  if (dKm <= 0) return 0;
  const u = Math.max(0, Math.min(1, xKm / dKm));

  switch (preset) {
    case 'flat':
      return 0;

    case 'hill_mid_20m': {
      // Triangular ridge centered at midpoint with base width ~4 km (or 10% of path)
      const halfBaseKm = Math.max(0.5, Math.min(2.5, dKm * 0.06));
      const dist = Math.abs(xKm - dKm * 0.5);
      return dist < halfBaseKm ? hillHeightM * (1 - dist / halfBaseKm) : 0;
    }

    case 'ridge_12km_35m': {
      // Spec C1 / W1: triangular ridge at 12 km (or 0.3 * dKm if dKm != 40), height 35 m, base width 3 km
      const centerKm = Math.abs(dKm - 40) < 0.01 ? 12 : 0.3 * dKm;
      const halfBaseKm = 1.5; // total base 3 km
      const dist = Math.abs(xKm - centerKm);
      return dist < halfBaseKm ? 35 * (1 - dist / halfBaseKm) : 0;
    }

    case 'double_ridge': {
      const c1 = dKm * 0.3;
      const c2 = dKm * 0.68;
      const hb = Math.max(0.4, dKm * 0.05);
      const h1 = Math.abs(xKm - c1) < hb ? 30 * (1 - Math.abs(xKm - c1) / hb) : 0;
      const h2 = Math.abs(xKm - c2) < hb ? 26 * (1 - Math.abs(xKm - c2) / hb) : 0;
      return Math.max(h1, h2);
    }

    case 'city_skyline': {
      // Rectangular buildings along the middle 70% of path
      const blocks: Array<[number, number, number]> = [
        [0.14, 0.21, 18],
        [0.24, 0.30, 32],
        [0.35, 0.43, 24],
        [0.47, 0.54, 38],
        [0.58, 0.65, 22],
        [0.70, 0.78, 29],
        [0.82, 0.88, 16],
      ];
      for (const [a, b, h] of blocks) {
        if (u >= a && u <= b) return h;
      }
      return 0;
    }

    case 'custom':
      return sampleMonotoneCubic(customPoints, u);
  }
}

export interface ProfileEvaluation {
  samples: number;
  xKm: number[];
  terrainM: number[];
  bulgeM: number[];
  effectiveTerrainM: number[];
  losM: number[];
  r1M: number[];
  r1ExactM: number[];
  hcM: number[];
  ratio: number[];
  mid: {
    xKm: number;
    r1M: number;
    bulgeM: number;
    hcM: number;
    ratio: number;
  };
  worst: {
    index: number;
    xKm: number;
    terrainM: number;
    bulgeM: number;
    effectiveM: number;
    losM: number;
    hcM: number;
    r1M: number;
    ratio: number;
  };
  nu: number;
  diffLossDb: number;
  fsplDb: number;
  totalLossDb: number;
  passCriterion: boolean;
  status: 'clear' | 'grazing' | 'blocked';
}

/**
 * Evaluate complete path profile on N=2001 points (or configurable sample count).
 */
export function evaluateProfile(params: {
  preset: TerrainPresetId;
  dKm: number;
  freqHz: number;
  h1M: number;
  h2M: number;
  ke: number;
  criterionFrac?: number; // 0.6 or 1.0
  hillHeightM?: number;
  customPoints?: TerrainControlPoint[];
  diffractionModel?: DiffractionModelId;
  samples?: number;
  computeExactEllipsoid?: boolean;
}): ProfileEvaluation {
  const {
    preset,
    dKm,
    freqHz,
    h1M,
    h2M,
    ke,
    criterionFrac = 0.6,
    hillHeightM = 20,
    customPoints = DEFAULT_CUSTOM_POINTS,
    diffractionModel = 'single',
    samples = 2001,
    computeExactEllipsoid = false,
  } = params;

  const lambda = C0 / freqHz;
  const xKm: number[] = new Array(samples);
  const terrainM: number[] = new Array(samples);
  const bulgeM: number[] = new Array(samples);
  const effectiveTerrainM: number[] = new Array(samples);
  const losM: number[] = new Array(samples);
  const r1M: number[] = new Array(samples);
  const r1ExactM: number[] = new Array(samples);
  const hcM: number[] = new Array(samples);
  const ratio: number[] = new Array(samples);

  const t0 = sampleTerrainM(preset, 0, dKm, hillHeightM, customPoints);
  const t1 = sampleTerrainM(preset, dKm, dKm, hillHeightM, customPoints);
  const top1 = t0 + h1M;
  const top2 = t1 + h2M;

  let worstIdx = Math.floor(samples / 2);
  let minRatio = Infinity;

  for (let i = 0; i < samples; i++) {
    const f = i / (samples - 1);
    const x = f * dKm;
    const d1 = x;
    const d2 = dKm - x;
    const t = sampleTerrainM(preset, x, dKm, hillHeightM, customPoints);
    const b = earthBulgeM(d1, d2, ke);
    const eff = t + b;
    const los = top1 + (top2 - top1) * f;
    const r1 = fresnelRadiusM(1, lambda, d1 * 1000, d2 * 1000);
    const r1Ex = computeExactEllipsoid ? fresnelRadiusExactM(1, lambda, d1 * 1000, d2 * 1000) : r1;
    const hc = los - eff;
    // Exclude immediate antenna endpoints (first/last 0.5% of path) from obstacle search where r1 -> 0
    const rat = r1 > 1e-6 ? hc / r1 : Infinity;

    xKm[i] = x;
    terrainM[i] = t;
    bulgeM[i] = b;
    effectiveTerrainM[i] = eff;
    losM[i] = los;
    r1M[i] = r1;
    r1ExactM[i] = r1Ex;
    hcM[i] = hc;
    ratio[i] = rat;

    if (i >= Math.max(1, Math.floor(samples * 0.005)) && i <= Math.min(samples - 2, Math.floor(samples * 0.995))) {
      if (rat < minRatio) {
        minRatio = rat;
        worstIdx = i;
      }
    }
  }

  const midIdx = Math.floor((samples - 1) / 2);
  const worstRatio = ratio[worstIdx];
  let nu = -Math.SQRT2 * worstRatio;
  let diffLossDb = knifeEdgeLossDb(nu);

  if (diffractionModel === 'bullington') {
    const res = bullingtonLossDb(xKm, effectiveTerrainM, top1, top2, freqHz);
    nu = res.nu;
    diffLossDb = res.lossDb;
  } else if (diffractionModel === 'deygout') {
    const res = deygoutLossDb(xKm, effectiveTerrainM, top1, top2, freqHz);
    nu = res.mainNu;
    diffLossDb = res.totalLossDb;
  }

  const fspl = propFsplDb(freqHz, dKm * 1000);
  const passCriterion = worstRatio >= criterionFrac - 1e-4;
  const status: 'clear' | 'grazing' | 'blocked' = passCriterion
    ? 'clear'
    : worstRatio >= 0
      ? 'grazing'
      : 'blocked';

  return {
    samples,
    xKm,
    terrainM,
    bulgeM,
    effectiveTerrainM,
    losM,
    r1M,
    r1ExactM,
    hcM,
    ratio,
    mid: {
      xKm: xKm[midIdx],
      r1M: r1M[midIdx],
      bulgeM: bulgeM[midIdx],
      hcM: hcM[midIdx],
      ratio: ratio[midIdx],
    },
    worst: {
      index: worstIdx,
      xKm: xKm[worstIdx],
      terrainM: terrainM[worstIdx],
      bulgeM: bulgeM[worstIdx],
      effectiveM: effectiveTerrainM[worstIdx],
      losM: losM[worstIdx],
      hcM: hcM[worstIdx],
      r1M: r1M[worstIdx],
      ratio: worstRatio,
    },
    nu,
    diffLossDb,
    fsplDb: fspl,
    totalLossDb: fspl + diffLossDb,
    passCriterion,
    status,
  };
}

/**
 * Compute minimum equal tower height h1 = h2 (m) satisfying h_c(x) >= frac * r1(x) across path.
 */
export function minEqualTowerHeightM(params: {
  preset: TerrainPresetId;
  dKm: number;
  freqHz: number;
  ke: number;
  frac: number;
  hillHeightM?: number;
  customPoints?: TerrainControlPoint[];
}): number {
  const { preset, dKm, freqHz, ke, frac, hillHeightM = 20, customPoints = DEFAULT_CUSTOM_POINTS } = params;
  const lambda = C0 / freqHz;
  const samples = 1001;
  const t0 = sampleTerrainM(preset, 0, dKm, hillHeightM, customPoints);
  const t1 = sampleTerrainM(preset, dKm, dKm, hillHeightM, customPoints);

  let req = 0;
  for (let i = 1; i < samples - 1; i++) {
    const f = i / (samples - 1);
    const x = f * dKm;
    const t = sampleTerrainM(preset, x, dKm, hillHeightM, customPoints);
    const b = earthBulgeM(x, dKm - x, ke);
    const r1 = fresnelRadiusM(1, lambda, x * 1000, (dKm - x) * 1000);
    // Required LoS height at f is t + b + frac * r1
    // Equal tower top line is (t0 + h) * (1 - f) + (t1 + h) * f = (t0*(1-f) + t1*f) + h
    const needed = t + b + frac * r1 - (t0 * (1 - f) + t1 * f);
    if (needed > req) req = needed;
  }
  return Math.max(0, req);
}

/**
 * Solve Challenge C1 / W1 optimal asymmetric tower heights (h1, h2) minimizing h1 + h2
 * subject to h_c >= 0.6*r1 at ke=4/3 AND h_c >= 0 at ke=2/3, h1,h2 in [minH, maxH].
 */
export function solveOptimalAsymmetricTowers(params: {
  preset: TerrainPresetId;
  dKm: number;
  freqHz: number;
  minH?: number;
  maxH?: number;
  step?: number;
}): { h1M: number; h2M: number; totalM: number } {
  const { preset, dKm, freqHz, minH = 10, maxH = 120, step = 0.5 } = params;
  const lambda = C0 / freqHz;
  const samples = 401;
  // Precompute required LoS height at each x across both ke=4/3 (0.6*r1) and ke=2/3 (0*r1)
  const fArr: number[] = [];
  const reqLosArr: number[] = [];
  for (let i = 1; i < samples - 1; i++) {
    const f = i / (samples - 1);
    const x = f * dKm;
    const t = sampleTerrainM(preset, x, dKm);
    const b43 = earthBulgeM(x, dKm - x, 4 / 3);
    const b23 = earthBulgeM(x, dKm - x, 2 / 3);
    const r1 = fresnelRadiusM(1, lambda, x * 1000, (dKm - x) * 1000);
    fArr.push(f);
    reqLosArr.push(Math.max(t + b43 + 0.6 * r1, t + b23));
  }

  let bestH1 = maxH;
  let bestH2 = maxH;
  let bestSum = Infinity;

  for (let h1 = minH; h1 <= maxH + 1e-9; h1 += step) {
    // For given h1, find minimum h2 >= minH satisfying h1*(1-f) + h2*f >= reqLos
    let needH2 = minH;
    let feasible = true;
    for (let k = 0; k < fArr.length; k++) {
      const f = fArr[k];
      const rem = reqLosArr[k] - h1 * (1 - f);
      if (f < 1e-6) {
        if (rem > 0) feasible = false;
      } else {
        const h2MinHere = rem / f;
        if (h2MinHere > needH2) needH2 = h2MinHere;
      }
    }
    const h2Snap = Math.ceil(needH2 / step - 1e-9) * step;
    if (feasible && h2Snap <= maxH + 1e-9) {
      const sum = h1 + h2Snap;
      if (sum < bestSum - 1e-9) {
        bestSum = sum;
        bestH1 = h1;
        bestH2 = h2Snap;
      }
    }
  }
  return { h1M: bestH1, h2M: bestH2, totalM: bestH1 + bestH2 };
}
