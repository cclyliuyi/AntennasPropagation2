/**
 * MIMO Channel Capacity, Singular Values, Rician/Rayleigh/LOS/Kronecker Models (§8.1, D1, S1, G-01, G-02).
 * Equal-power allocation, CSIR: C = sum log2(1 + (rho / Nt) * sigma_i^2) = log2 det(I + (rho / Nt) H H^H).
 */

import {
  CMat,
  cmatZeros,
  cmatSet,
  cmatIdentity,
  cmatMul,
  cmatConjTranspose,
  cmatAdd,
  cmatDet,
  cmatSvd,
  hermitianSqrt,
} from '../core/linalg.ts';
import { createRng, SeededRng } from '../core/prng.ts';

export type MimoChannelMode = 'identity' | 'phase' | 'ones' | 'rician' | 'los_geom';

export interface MimoCapacityResult {
  singularValues: number[];
  rank: number;
  conditionNumber: number;
  capacityBpsHz: number;
  capacityDetBpsHz: number;
  pipeCapacities: number[];
}

export interface MimoErgodicResult {
  meanBpsHz: number;
  outage10BpsHz: number;
  outage50BpsHz: number;
  cdfPoints: { cap: number; prob: number }[];
  sampleSingularValues: number[];
  sampleH: CMat;
  nRealizations: number;
  seed: number;
}

/**
 * Compute MIMO capacity via BOTH SVD sum AND determinant formula (enforces P2).
 */
export function mimoCapacityFromH(h: CMat, snrDb: number): MimoCapacityResult {
  const rho = Math.pow(10, snrDb / 10);
  const nt = h.cols;
  const nr = h.rows;
  const { s } = cmatSvd(h);

  const pipeCapacities = s.map((sv) => Math.log2(1 + (rho / nt) * sv * sv));
  const capacityBpsHz = pipeCapacities.reduce((acc, v) => acc + v, 0);

  // Independent determinant path: log2 det(I_Nr + (rho/Nt) H H^H)
  const hhh = cmatMul(h, cmatConjTranspose(h));
  const eye = cmatIdentity(nr);
  const mat = cmatAdd(eye, hhh, rho / nt);
  const [detRe, detIm] = cmatDet(mat);
  const detMag = Math.hypot(detRe, detIm);
  const capacityDetBpsHz = Math.log2(Math.max(1e-30, detMag));

  const sMax = s[0] ?? 0;
  const rank = sMax > 1e-12 ? s.filter((sv) => sv / sMax > 1e-3).length : 0;
  const sLast = s[s.length - 1] ?? 0;
  const conditionNumber = sLast > 1e-12 ? sMax / sLast : Infinity;

  return {
    singularValues: s,
    rank,
    conditionNumber,
    capacityBpsHz,
    capacityDetBpsHz,
    pipeCapacities,
  };
}

/**
 * Build deterministic or random MIMO channel matrix H (Nr x Nt).
 */
export function buildChannelMatrix(
  nt: number,
  nr: number,
  mode: MimoChannelMode,
  opts?: {
    phaseDeg?: number;
    kDb?: number; // Rician K-factor in dB (<= -50 treated as pure Rayleigh K = 0)
    rng?: SeededRng;
    dtM?: number;
    drM?: number;
    rangeM?: number;
    lambdaM?: number;
  },
): CMat {
  const h = cmatZeros(nr, nt);

  // Only relative phase changes. The two columns each carry unit energy.
  if (mode === 'phase') {
    if (nt !== 2 || nr !== 2) throw new RangeError('相位对照需要 2×2 信道');
    const angle = (opts?.phaseDeg ?? 0) * Math.PI / 180;
    const k = Math.SQRT1_2;
    cmatSet(h, 0, 0, k, 0);
    cmatSet(h, 0, 1, k, 0);
    cmatSet(h, 1, 0, k, 0);
    cmatSet(h, 1, 1, k * Math.cos(angle), k * Math.sin(angle));
    return h;
  }

  if (mode === 'identity') {
    const m = Math.min(nr, nt);
    for (let i = 0; i < m; i++) cmatSet(h, i, i, 1, 0);
    return h;
  }

  if (mode === 'ones') {
    for (let r = 0; r < nr; r++) {
      for (let c = 0; c < nt; c++) cmatSet(h, r, c, 1, 0);
    }
    return h;
  }

  if (mode === 'los_geom') {
    const dt = opts?.dtM ?? 0.5;
    const dr = opts?.drM ?? 0.5;
    const R = opts?.rangeM ?? 100;
    const lam = opts?.lambdaM ?? 0.005; // 60 GHz
    const k0 = (2 * Math.PI) / lam;
    for (let r = 0; r < nr; r++) {
      const yr = (r - 0.5 * (nr - 1)) * dr;
      for (let c = 0; c < nt; c++) {
        const yt = (c - 0.5 * (nt - 1)) * dt;
        const dist = Math.hypot(R, yr - yt);
        const phase = -k0 * (dist - R);
        cmatSet(h, r, c, Math.cos(phase), Math.sin(phase));
      }
    }
    return h;
  }

  // Rician: H = sqrt(K/(K+1)) * H_LOS + sqrt(1/(K+1)) * H_w
  const kDb = opts?.kDb ?? -100;
  const kLin = kDb <= -50 ? 0 : Math.pow(10, kDb / 10);
  const aLos = Math.sqrt(kLin / (kLin + 1));
  const aNlos = Math.sqrt(1 / (kLin + 1));
  const rng = opts?.rng ?? createRng(20261201);

  for (let r = 0; r < nr; r++) {
    for (let c = 0; c < nt; c++) {
      const [wr, wi] = rng.randnComplex();
      cmatSet(h, r, c, aLos + aNlos * wr, aNlos * wi);
    }
  }
  return h;
}

/**
 * Optimal symmetric LOS MIMO antenna spacing d_t = d_r = sqrt(lambda * R / N) (D1-s6, G-02).
 */
export function losOptimalSpacingM(lambdaM: number, rangeM: number, n: number): number {
  return Math.sqrt((lambdaM * rangeM) / Math.max(1, n));
}

/**
 * Seeded Monte Carlo ergodic & 10% outage capacity for Rician / Rayleigh / Kronecker-correlated channels.
 */
export function simulateErgodicCapacity(params: {
  nt: number;
  nr: number;
  snrDb: number;
  mode: MimoChannelMode;
  phaseDeg?: number;
  kDb?: number;
  nRealizations?: number;
  seed?: number;
  rt?: CMat;
  rr?: CMat;
  efficiencyScale?: number;
  dtM?: number;
  drM?: number;
  rangeM?: number;
  lambdaM?: number;
}): MimoErgodicResult {
  const {
    nt,
    nr,
    snrDb,
    mode,
    kDb = -100,
    nRealizations = 2000,
    seed = 20261201,
    rt,
    rr,
    efficiencyScale = 1,
    dtM,
    drM,
    rangeM,
    lambdaM,
  } = params;

  const isDeterministic = mode === 'phase' || mode === 'identity' || mode === 'ones' || mode === 'los_geom';
  const count = isDeterministic ? 1 : Math.max(1, nRealizations);
  const rng = createRng(seed);

  const rtHalf = rt ? hermitianSqrt(rt) : null;
  const rrHalf = rr ? hermitianSqrt(rr) : null;
  const effRoot = Math.sqrt(Math.max(0, efficiencyScale));

  const caps = new Float64Array(count);
  let sampleH = cmatZeros(nr, nt);
  let sampleSv: number[] = [];

  for (let i = 0; i < count; i++) {
    let h = buildChannelMatrix(nt, nr, mode, {
      phaseDeg: params.phaseDeg,
      kDb,
      rng,
      dtM,
      drM,
      rangeM,
      lambdaM,
    });

    if (rrHalf) h = cmatMul(rrHalf, h);
    if (rtHalf) h = cmatMul(h, rtHalf);
    if (effRoot !== 1) {
      for (let j = 0; j < h.data.length; j++) h.data[j] *= effRoot;
    }

    const res = mimoCapacityFromH(h, snrDb);
    caps[i] = res.capacityBpsHz;
    if (i === 0) {
      sampleH = h;
      sampleSv = res.singularValues;
    }
  }

  let sum = 0;
  for (let i = 0; i < count; i++) sum += caps[i];
  const meanBpsHz = sum / count;

  const sorted = Float64Array.from(caps).sort();
  const qAt = (p: number) => sorted[Math.min(count - 1, Math.max(0, Math.floor(p * (count - 1))))];
  const outage10BpsHz = qAt(0.1);
  const outage50BpsHz = qAt(0.5);

  const nCdf = 41;
  const cdfPoints: { cap: number; prob: number }[] = [];
  for (let k = 0; k < nCdf; k++) {
    const prob = k / (nCdf - 1);
    cdfPoints.push({ cap: qAt(prob), prob });
  }

  return {
    meanBpsHz,
    outage10BpsHz,
    outage50BpsHz,
    cdfPoints,
    sampleSingularValues: sampleSv,
    sampleH,
    nRealizations: count,
    seed,
  };
}
