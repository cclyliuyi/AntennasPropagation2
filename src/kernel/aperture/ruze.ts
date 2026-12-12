import { C0 } from '../constants.ts';
import { fft2d, mulberry32 } from '../core/fft.ts';

/**
 * Exact Ruze surface tolerance loss factor: 10 * log10(exp((4*pi)^2)) / ln(10) = 16*pi^2 * 10 / ln(10) = 685.814155...
 */
export const RUZE_DB_COEFF = (16 * Math.PI * Math.PI * 10) / Math.LN10; // 685.814155...

/**
 * Ruze surface tolerance efficiency: eta_ruze = exp(-(4*pi*eps/lambda)^2).
 */
export function ruzeEfficiency(epsMm: number, freqGhz: number): number {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const x = (4 * Math.PI * epsMm) / lambdaMm;
  return Math.exp(-x * x);
}

/**
 * Ruze gain loss in positive dB: 685.814 * (eps / lambda)^2.
 * Matches Golden Value G-09.
 */
export function ruzeLossDb(epsMm: number, freqGhz: number): number {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const ratio = epsMm / lambdaMm;
  return RUZE_DB_COEFF * ratio * ratio;
}

/**
 * Frequency (GHz) at which a parabolic dish with surface RMS error epsMm reaches peak gain:
 * lambda_pk = 4*pi*eps -> f_pk = c / (4*pi*eps). At f_pk, Ruze loss = 10*log10(e) = 4.3429 dB.
 * Matches G-09: eps = 0.5 mm -> f_pk = 47.713 GHz.
 */
export function ruzePeakFreqGhz(epsMm: number): number {
  if (epsMm <= 0) return Infinity;
  const lambdaPkM = 4 * Math.PI * (epsMm * 1e-3);
  return C0 / lambdaPkM / 1e9;
}

/**
 * Maximum allowable surface RMS error (mm) for a given Ruze loss budget (dB) at freqGhz.
 */
export function ruzeMaxEpsMm(targetLossDb: number, freqGhz: number): number {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  return lambdaMm * Math.sqrt(Math.max(0, targetLossDb) / RUZE_DB_COEFF);
}

/**
 * Dish gain including Ruze surface error: G(f) = eta0 * (pi*Da/lambda)^2 * exp(-(4*pi*eps/lambda)^2).
 * Matches Golden Value G-09.
 */
export function dishGainWithRuze(
  diameterM: number,
  eta0: number,
  epsMm: number,
  freqGhz: number,
): { idealDbi: number; actualDbi: number; ruzeLossDb: number; epsOverLambda: number } {
  const lambdaM = C0 / (freqGhz * 1e9);
  const idealLin = eta0 * Math.pow((Math.PI * diameterM) / lambdaM, 2);
  const idealDbi = 10 * Math.log10(Math.max(1e-9, idealLin));
  const loss = ruzeLossDb(epsMm, freqGhz);
  const epsOverLambda = (epsMm * 1e-3) / lambdaM;
  return {
    idealDbi,
    actualDbi: idealDbi - loss,
    ruzeLossDb: loss,
    epsOverLambda,
  };
}

/**
 * Central circular blockage efficiency (uniform illumination approximation):
 * eta_b = [1 - (d / Da)^2]^2.
 * Matches Golden Value G-10.
 */
export function blockageEfficiency(ratio: number): { etaB: number; lossDb: number } {
  const r = Math.max(0, Math.min(0.95, ratio));
  const etaB = Math.pow(1 - r * r, 2);
  const lossDb = -10 * Math.log10(Math.max(1e-9, etaB));
  return { etaB, lossDb };
}

/**
 * Generates a 2D zero-mean Gaussian-correlated random surface height field h(x, y) on an N x N grid
 * covering physical width W (in wavelengths), scaled so the RMS height inside the aperture mask equals epsLambda.
 * Uses 2D FFT spectral filtering with deterministic seeded PRNG (mulberry32).
 */
export function generateCorrelatedSurface(
  N: number,
  widthLambda: number,
  corrLenLambda: number,
  epsLambda: number,
  seed: number,
  maskRadiusLambda?: number,
): Float64Array {
  const size = N * N;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  if (epsLambda <= 0) return re;

  const rng = mulberry32(seed);
  // Box-Muller white Gaussian noise
  for (let i = 0; i < size; i += 2) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const r = Math.sqrt(-2 * Math.log(u1));
    const th = 2 * Math.PI * u2;
    re[i] = r * Math.cos(th);
    if (i + 1 < size) re[i + 1] = r * Math.sin(th);
  }

  // Forward FFT
  fft2d(re, im, N, false);

  // Multiply by Gaussian correlation spectrum sqrt(S(kx, ky)) ~ exp(-(kx^2 + ky^2) * lc^2 / 8)
  // Note: spatial freq df = 1 / widthLambda, k = 2*pi*f -> exp(-0.5 * (pi * lc * f)^2)
  const lc = Math.max(0.05, corrLenLambda);
  const df = 1 / widthLambda;
  const factor = 0.5 * Math.PI * Math.PI * lc * lc;
  for (let iy = 0; iy < N; iy++) {
    const fy = (iy <= N / 2 ? iy : iy - N) * df;
    const rowOff = iy * N;
    for (let ix = 0; ix < N; ix++) {
      const fx = (ix <= N / 2 ? ix : ix - N) * df;
      const g = Math.exp(-factor * (fx * fx + fy * fy));
      re[rowOff + ix] *= g;
      im[rowOff + ix] *= g;
    }
  }

  // Inverse FFT -> correlated real spatial surface
  fft2d(re, im, N, true);

  // Normalize inside aperture mask to exact zero-mean and RMS = epsLambda
  const dx = widthLambda / N;
  const halfW = 0.5 * widthLambda;
  const r2Max = maskRadiusLambda ? maskRadiusLambda * maskRadiusLambda : Infinity;
  let sum = 0;
  let cnt = 0;
  for (let iy = 0; iy < N; iy++) {
    const y = (iy + 0.5) * dx - halfW;
    const rowOff = iy * N;
    for (let ix = 0; ix < N; ix++) {
      const x = (ix + 0.5) * dx - halfW;
      if (x * x + y * y <= r2Max) {
        sum += re[rowOff + ix];
        cnt++;
      }
    }
  }
  const mean = cnt > 0 ? sum / cnt : 0;
  let sumSq = 0;
  for (let iy = 0; iy < N; iy++) {
    const y = (iy + 0.5) * dx - halfW;
    const rowOff = iy * N;
    for (let ix = 0; ix < N; ix++) {
      const x = (ix + 0.5) * dx - halfW;
      re[rowOff + ix] -= mean;
      if (x * x + y * y <= r2Max) {
        sumSq += re[rowOff + ix] * re[rowOff + ix];
      }
    }
  }
  const rms = cnt > 0 ? Math.sqrt(sumSq / cnt) : 1;
  const scale = rms > 1e-12 ? epsLambda / rms : 0;
  for (let i = 0; i < size; i++) {
    re[i] *= scale;
  }
  return re;
}

/**
 * Runs Monte Carlo random phase-screen realizations on a circular aperture of diameter daLambda
 * to compute statistical peak-gain loss (mean, p10, p90) vs analytic Ruze formula.
 * Satisfies Property Test P9 (200 realizations at eps = lambda/20, lc = 0.5*lambda -> within 0.15 dB).
 */
export function ruzeMonteCarlo(
  daLambda: number,
  epsLambda: number,
  corrLenLambda: number,
  runs = 20,
  baseSeed = 42,
  gridN = 64,
): {
  lossesDb: number[];
  meanLossDb: number;
  p10LossDb: number;
  p90LossDb: number;
  ruzeFormulaDb: number;
} {
  const widthLambda = daLambda * 1.1;
  const dx = widthLambda / gridN;
  const halfW = 0.5 * widthLambda;
  const rad = 0.5 * daLambda;
  const r2Max = rad * rad;

  // Precompute aperture mask indices
  const maskIdx: number[] = [];
  for (let iy = 0; iy < gridN; iy++) {
    const y = (iy + 0.5) * dx - halfW;
    for (let ix = 0; ix < gridN; ix++) {
      const x = (ix + 0.5) * dx - halfW;
      if (x * x + y * y <= r2Max) {
        maskIdx.push(iy * gridN + ix);
      }
    }
  }
  const count = maskIdx.length;
  const lossesDb: number[] = [];

  for (let r = 0; r < runs; r++) {
    const h = generateCorrelatedSurface(gridN, widthLambda, corrLenLambda, epsLambda, baseSeed + r * 9973, rad);
    let sumRe = 0;
    let sumIm = 0;
    for (let k = 0; k < count; k++) {
      const phi = 4 * Math.PI * h[maskIdx[k]];
      sumRe += Math.cos(phi);
      sumIm += Math.sin(phi);
    }
    const powerRatio = (sumRe * sumRe + sumIm * sumIm) / (count * count);
    lossesDb.push(-10 * Math.log10(Math.max(1e-12, powerRatio)));
  }

  const sorted = [...lossesDb].sort((a, b) => a - b);
  const meanLossDb = lossesDb.reduce((a, b) => a + b, 0) / Math.max(1, lossesDb.length);
  const p10LossDb = sorted[Math.floor(0.1 * (sorted.length - 1))] ?? meanLossDb;
  const p90LossDb = sorted[Math.floor(0.9 * (sorted.length - 1))] ?? meanLossDb;
  const ruzeFormulaDb = RUZE_DB_COEFF * epsLambda * epsLambda;

  return { lossesDb, meanLossDb, p10LossDb, p90LossDb, ruzeFormulaDb };
}
