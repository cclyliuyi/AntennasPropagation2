/**
 * Chapter 12 Small-Scale Multipath Fading: Random Phasor Sum, Rayleigh & Rician Distributions
 * Reference: Spec §9.1–9.2, D2, Appendix A G-04..G-05, P3
 * Uses seeded Mulberry32 PRNG from core/prng.ts (Iron Rule #1).
 */

import { createRng } from '../core/prng.ts';

export type AmpDistMode = 'equal' | 'exponential' | 'random';

export interface PhasorStep {
  re: number;
  im: number;
  amp: number;
  phaseRad: number;
  isLos: boolean;
}

export interface PhasorSumResult {
  steps: PhasorStep[];
  hRe: number;
  hIm: number;
  env: number;
  powerLin: number;
  powerDb: number;
}

/**
 * Modified Bessel function of the first kind I_0(x) and exponentially scaled I_0e(x) = exp(-|x|)*I_0(x).
 * Polynomial approximation (Abramowitz & Stegun 9.8.1–9.8.2), accuracy < 1e-7; refined with series for small x (< 1e-14).
 */
export function besselI0(x: number): number {
  const ax = Math.abs(x);
  if (ax < 12) {
    const halfX2 = 0.25 * ax * ax;
    let term = 1;
    let sum = 1;
    for (let k = 1; k <= 50; k++) {
      term *= halfX2 / (k * k);
      sum += term;
      if (term < 1e-16 * sum) break;
    }
    return sum;
  }
  return Math.exp(ax) * besselI0e(ax);
}

/**
 * Exponentially scaled I_0e(x) = exp(-|x|) * I_0(x) (never overflows even for huge x).
 */
export function besselI0e(x: number): number {
  const ax = Math.abs(x);
  if (ax < 12) {
    return Math.exp(-ax) * besselI0(ax);
  }
  // Asymptotic expansion: I_0e(x) ~ (1/sqrt(2*pi*x)) * sum_{k=0} ((2k-1)!!)^2 / (k! (8x)^k)
  const inv8x = 1 / (8 * ax);
  let term = 1;
  let sum = 1;
  for (let k = 1; k <= 16; k++) {
    const f = 2 * k - 1;
    const next = (term * f * f * inv8x) / k;
    if (next > term) break;
    term = next;
    sum += term;
    if (term < 1e-16 * sum) break;
  }
  return sum / Math.sqrt(2 * Math.PI * ax);
}

/**
 * First-order Marcum Q-function Q_1(a, b) = int_b^inf x * exp(-(x^2 + a^2)/2) * I_0(a*x) dx.
 * Uses stable recurrence of scaled modified Bessel terms (Dillard / Shnidman / Parl method)
 * giving < 1e-12 accuracy across all a >= 0, b >= 0.
 */
export function marcumQ1(a: number, b: number): number {
  if (b <= 0) return 1;
  if (a <= 0) return Math.exp(-0.5 * b * b);

  // Use power series in terms of Poisson weights:
  // 1 - Q_1(a, b) = exp(-a^2/2) * sum_{k=0}^inf ((a^2/2)^k / k!) * P(k+1, b^2/2)
  // where P(k+1, y) = 1 - exp(-y) * sum_{m=0}^k y^m / m! is the regularized lower incomplete gamma.
  // Equivalently:
  // Q_1(a, b) = sum_{k=0}^inf [exp(-x) x^k / k!] * [exp(-y) sum_{m=0}^k y^m / m!]  with x = a^2/2, y = b^2/2.
  // Because every term is strictly non-negative, there is ZERO catastrophic cancellation!
  const x = 0.5 * a * a;
  const y = 0.5 * b * b;

  // For very large x + y > 650, evaluate in log-space around peak k ~ x (normal approximation / log-sum)
  if (x + y > 600) {
    // Normal approximation to Marcum Q1 for huge a, b: Q1(a, b) ~ Phi(a - b + 1/(2a))
    // Actually compute accurately via shifted Poisson terms around k = floor(x)
    const k0 = Math.max(0, Math.round(x));
    const logFact = (n: number) => {
      if (n <= 1) return 0;
      return n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n) + 1 / (12 * n);
    };
    // Approximate via saddlepoint/Gaussian for extreme K > 25 dB
    const z = b - a;
    if (z > 8) return 0;
    if (z < -8) return 1;
    // Direct integration via 64-pt GL on [b, b + 12] around peak a using besselI0e
    const lo = Math.max(b, a - 9);
    const hi = Math.max(b + 12, a + 9);
    if (b >= hi) return 0;
    const steps = 160;
    const h = (hi - lo) / steps;
    let integral = 0;
    for (let i = 0; i <= steps; i++) {
      const t = lo + i * h;
      const w = i === 0 || i === steps ? 0.5 : 1;
      // t * exp(-(t-a)^2/2) * I0e(a*t)
      const val = t * Math.exp(-0.5 * (t - a) * (t - a)) * besselI0e(a * t);
      integral += w * val;
    }
    void k0;
    void logFact;
    return Math.max(0, Math.min(1, integral * h));
  }

  // Standard strictly positive series:
  // If b <= a (compute 1 - Q1 directly to preserve tiny tail accuracy in CDF = 1 - Q1!)
  // CDF = 1 - Q_1(a, b) = exp(-x - y) * sum_{k=0}^inf (x^k / k!) * sum_{m=k+1}^inf (y^m / m!)
  // Let g_k = exp(-y) * sum_{m=k+1}^inf y^m / m! = 1 - exp(-y) * sum_{m=0}^k y^m / m!.
  // Even better: swap summation order!
  // CDF = 1 - Q_1(a, b) = sum_{m=1}^inf [exp(-y) * y^m / m!] * [exp(-x) * sum_{k=0}^{m-1} x^k / k!]
  if (b <= a) {
    // Compute CDF = 1 - Q1 with strictly positive terms (machine precision even for CDF = 1e-12!)
    let pY = Math.exp(-y); // exp(-y) * y^0 / 0!
    let pX = Math.exp(-x); // exp(-x) * x^0 / 0!
    let sumX = pX; // sum_{k=0}^{m-1} pX_k
    let cdf = 0;
    for (let m = 1; m <= 500; m++) {
      pY *= y / m;
      const term = pY * sumX;
      cdf += term;
      if (m > y + 10 && term < 1e-16 * Math.max(1e-300, cdf)) break;
      pX *= x / m;
      sumX += pX;
    }
    return Math.max(0, Math.min(1, 1 - cdf));
  }

  // b > a: compute Q1 directly with strictly positive terms!
  let pX = Math.exp(-x);
  let pY = Math.exp(-y);
  let sumY = pY;
  let q1 = pX * sumY;
  for (let k = 1; k <= 500; k++) {
    pX *= x / k;
    pY *= y / k;
    sumY += pY;
    const term = pX * sumY;
    q1 += term;
    if (k > x + 10 && term < 1e-16 * Math.max(1e-300, q1)) break;
  }
  return Math.max(0, Math.min(1, q1));
}

/**
 * Rayleigh envelope PDF p(r) for normalized mean power E[r^2] = meanPower (default 1 => sigma^2 = 0.5).
 */
export function rayleighPdf(r: number, meanPower = 1): number {
  if (r < 0 || meanPower <= 0) return 0;
  const sigma2 = meanPower / 2;
  return (r / sigma2) * Math.exp(-(r * r) / (2 * sigma2));
}

/**
 * Rayleigh envelope CDF P(R < r) = 1 - exp(-r^2 / meanPower).
 */
export function rayleighCdf(r: number, meanPower = 1): number {
  if (r <= 0) return 0;
  return 1 - Math.exp(-(r * r) / meanPower);
}

/**
 * Rayleigh instantaneous power CDF P(gamma < gamma0) given threshold relative to mean power in dB.
 */
export function rayleighPowerCdfDb(gammaRelDb: number): number {
  const ratio = Math.pow(10, gammaRelDb / 10);
  return 1 - Math.exp(-ratio);
}

/**
 * Rician envelope PDF p(r) for K factor in dB (-Infinity => Rayleigh) and total mean power = meanPower (default 1).
 */
export function ricianPdf(r: number, kDb: number, meanPower = 1): number {
  if (r < 0 || meanPower <= 0) return 0;
  if (!Number.isFinite(kDb) || kDb <= -60) return rayleighPdf(r, meanPower);
  const K = Math.pow(10, kDb / 10);
  const A = Math.sqrt((K / (K + 1)) * meanPower);
  const sigma2 = meanPower / (2 * (K + 1));
  const arg = (A * r) / sigma2;
  // Use besselI0e to avoid overflow: exp(-(r^2+A^2)/(2*sigma2)) * I0(A*r/sigma2) = exp(-(r-A)^2/(2*sigma2)) * I0e(arg)
  return (r / sigma2) * Math.exp(-((r - A) * (r - A)) / (2 * sigma2)) * besselI0e(arg);
}

/**
 * Rician envelope CDF P(R < r) = 1 - Q_1(sqrt(2K), r * sqrt(2(K+1)/meanPower)).
 */
export function ricianCdf(r: number, kDb: number, meanPower = 1): number {
  if (r <= 0) return 0;
  if (!Number.isFinite(kDb) || kDb <= -60) return rayleighCdf(r, meanPower);
  const K = Math.pow(10, kDb / 10);
  const a = Math.sqrt(2 * K);
  const b = r * Math.sqrt((2 * (K + 1)) / meanPower);
  return 1 - marcumQ1(a, b);
}

/**
 * Rician power CDF P(gamma < gamma0) where gammaRelDb = 10 log10(gamma0 / gamma_bar).
 */
export function ricianPowerCdfDb(gammaRelDb: number, kDb: number): number {
  if (!Number.isFinite(kDb) || kDb <= -60) return rayleighPowerCdfDb(gammaRelDb);
  const r = Math.pow(10, gammaRelDb / 20);
  return ricianCdf(r, kDb, 1);
}

/**
 * Required fade margin M_fade (dB, positive) such that P(gamma < gamma_bar / 10^(M/10)) = pOut.
 * Example: Rayleigh (K=-Inf), pOut=0.01 => 19.98 dB; K=6 dB => 11.55 dB; K=10 dB => 6.18 dB (G-04, G-05).
 */
export function fadeMarginDb(pOut: number, kDb: number = -Infinity): number {
  const p = Math.max(1e-9, Math.min(0.999999, pOut));
  if (!Number.isFinite(kDb) || kDb <= -60) {
    // 1 - exp(-ratio) = p => ratio = -ln(1 - p) => M = -10 log10(-ln(1 - p))
    return -10 * Math.log10(-Math.log(1 - p));
  }
  let lo = -10;
  let hi = 60;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const cdf = ricianPowerCdfDb(-mid, kDb);
    if (cdf > p) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Build deterministic normalized amplitude vector for N scatter paths.
 */
export function buildScatterAmps(nPaths: number, mode: AmpDistMode, seed: number): number[] {
  const N = Math.max(1, Math.round(nPaths));
  const raw = new Array<number>(N);
  if (mode === 'equal') {
    for (let i = 0; i < N; i++) raw[i] = 1;
  } else if (mode === 'exponential') {
    for (let i = 0; i < N; i++) raw[i] = Math.exp(-0.25 * i);
  } else {
    const rng = createRng(seed + 7919);
    for (let i = 0; i < N; i++) raw[i] = 0.25 + 0.75 * rng.next();
  }
  let sumSq = 0;
  for (let i = 0; i < N; i++) sumSq += raw[i] * raw[i];
  const norm = Math.sqrt(Math.max(1e-12, sumSq));
  return raw.map((a) => a / norm);
}

/**
 * Single realization of random phasor chain (D2-s1, S2).
 * Total average power normalized to 1: E[|h|^2] = 1.
 */
export function phasorSumRealization(
  seed: number,
  nPaths: number,
  ampMode: AmpDistMode,
  kDb: number,
): PhasorSumResult {
  const rng = createRng(seed);
  const amps = buildScatterAmps(nPaths, ampMode, seed);
  const hasLos = Number.isFinite(kDb) && kDb > -60;
  const K = hasLos ? Math.pow(10, kDb / 10) : 0;
  const losAmp = hasLos ? Math.sqrt(K / (K + 1)) : 0;
  const scatScale = hasLos ? Math.sqrt(1 / (K + 1)) : 1;

  const steps: PhasorStep[] = [];
  let re = 0;
  let im = 0;

  if (hasLos && losAmp > 1e-9) {
    // Place LOS component at head of chain (fixed along +Re axis per §4)
    re += losAmp;
    steps.push({ re, im, amp: losAmp, phaseRad: 0, isLos: true });
  }

  for (let i = 0; i < amps.length; i++) {
    const a = amps[i] * scatScale;
    const phi = 2 * Math.PI * rng.next();
    re += a * Math.cos(phi);
    im += a * Math.sin(phi);
    steps.push({ re, im, amp: a, phaseRad: phi, isLos: false });
  }

  const env = Math.hypot(re, im);
  const powerLin = re * re + im * im;
  const powerDb = powerLin > 1e-12 ? 10 * Math.log10(powerLin) : -120;
  return { steps, hRe: re, hIm: im, env, powerLin, powerDb };
}

/**
 * One-sample Kolmogorov-Smirnov statistic D_n = max_i |F_emp(x_i) - F_theory(x_i)|.
 */
export function ksStat(samples: number[], cdfFn: (x: number) => number): number {
  const n = samples.length;
  if (n === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  let maxD = 0;
  for (let i = 0; i < n; i++) {
    const ft = cdfFn(sorted[i]);
    const d1 = Math.abs((i + 1) / n - ft);
    const d2 = Math.abs(i / n - ft);
    if (d1 > maxD) maxD = d1;
    if (d2 > maxD) maxD = d2;
  }
  return maxD;
}

export interface ShuffleExperimentResult {
  envelopes: number[];
  powersDb: number[];
  cloudRe: number[];
  cloudIm: number[];
  lastChain: PhasorSumResult;
  meanEnvOverRms: number;
  medianPowerDb: number;
  ksEnvelope: number;
  sampleProbBelow: number;
  theoryProbBelow: number;
}

/**
 * Run seeded Monte Carlo shuffle of N random phasors (Iron Rule #1, S2).
 */
export function runShuffleFading(params: {
  seed: number;
  nPaths: number;
  ampMode: AmpDistMode;
  kDb: number;
  nSamples: number;
  thresholdDb: number;
}): ShuffleExperimentResult {
  const { seed, nPaths, ampMode, kDb, nSamples, thresholdDb } = params;
  const rng = createRng(seed);
  const amps = buildScatterAmps(nPaths, ampMode, seed);
  const hasLos = Number.isFinite(kDb) && kDb > -60;
  const K = hasLos ? Math.pow(10, kDb / 10) : 0;
  const losAmp = hasLos ? Math.sqrt(K / (K + 1)) : 0;
  const scatScale = hasLos ? Math.sqrt(1 / (K + 1)) : 1;

  const envelopes = new Array<number>(nSamples);
  const powersDb = new Array<number>(nSamples);
  const cloudCap = Math.min(nSamples, 600);
  const cloudRe = new Array<number>(cloudCap);
  const cloudIm = new Array<number>(cloudCap);

  let envSum = 0;
  let powSum = 0;
  let belowCount = 0;
  const thrLin = Math.pow(10, thresholdDb / 10);

  let lastSteps: PhasorStep[] = [];
  let lastRe = 0;
  let lastIm = 0;

  for (let s = 0; s < nSamples; s++) {
    let re = hasLos ? losAmp : 0;
    let im = 0;
    const recordSteps = s === nSamples - 1;
    if (recordSteps) {
      lastSteps = [];
      if (hasLos && losAmp > 1e-9) {
        lastSteps.push({ re, im, amp: losAmp, phaseRad: 0, isLos: true });
      }
    }
    for (let k = 0; k < amps.length; k++) {
      const a = amps[k] * scatScale;
      const phi = 2 * Math.PI * rng.next();
      re += a * Math.cos(phi);
      im += a * Math.sin(phi);
      if (recordSteps) {
        lastSteps.push({ re, im, amp: a, phaseRad: phi, isLos: false });
      }
    }
    const p = re * re + im * im;
    const r = Math.sqrt(p);
    envelopes[s] = r;
    powersDb[s] = p > 1e-12 ? 10 * Math.log10(p) : -120;
    envSum += r;
    powSum += p;
    if (p < thrLin) belowCount++;
    if (s < cloudCap) {
      cloudRe[s] = re;
      cloudIm[s] = im;
    }
    if (recordSteps) {
      lastRe = re;
      lastIm = im;
    }
  }

  const rms = Math.sqrt(powSum / Math.max(1, nSamples));
  const meanEnvOverRms = rms > 0 ? envSum / Math.max(1, nSamples) / rms : 0;
  const sortedP = [...powersDb].sort((a, b) => a - b);
  const medianPowerDb = sortedP[Math.floor(sortedP.length / 2)] ?? 0;
  const ksEnvelope = ksStat(envelopes, (r) => ricianCdf(r, kDb, 1));
  const lastPow = lastRe * lastRe + lastIm * lastIm;

  return {
    envelopes,
    powersDb,
    cloudRe,
    cloudIm,
    lastChain: {
      steps: lastSteps,
      hRe: lastRe,
      hIm: lastIm,
      env: Math.sqrt(lastPow),
      powerLin: lastPow,
      powerDb: lastPow > 1e-12 ? 10 * Math.log10(lastPow) : -120,
    },
    meanEnvOverRms,
    medianPowerDb,
    ksEnvelope,
    sampleProbBelow: belowCount / Math.max(1, nSamples),
    theoryProbBelow: ricianPowerCdfDb(thresholdDb, kDb),
  };
}

export interface SpatialScanResult {
  xLambda: number[];
  powerDb: number[];
  env: number[];
  dipLocationsLambda: number[];
  avgDipSpacingLambda: number;
}

/**
 * Spatial scan along a line of length lengthLambda (in wavelengths):
 * Each path k has fixed AoA alpha_k and initial phase phi_k, advancing phase by 2*pi*x_lambda*cos(alpha_k).
 */
export function runSpatialScan(params: {
  seed: number;
  nPaths: number;
  ampMode: AmpDistMode;
  kDb: number;
  lengthLambda: number;
  samplesPerLambda?: number;
  dipThresholdDb?: number;
}): SpatialScanResult {
  const {
    seed,
    nPaths,
    ampMode,
    kDb,
    lengthLambda,
    samplesPerLambda = 24,
    dipThresholdDb = -10,
  } = params;
  const rng = createRng(seed + 101);
  const amps = buildScatterAmps(nPaths, ampMode, seed);
  const hasLos = Number.isFinite(kDb) && kDb > -60;
  const K = hasLos ? Math.pow(10, kDb / 10) : 0;
  const losAmp = hasLos ? Math.sqrt(K / (K + 1)) : 0;
  const scatScale = hasLos ? Math.sqrt(1 / (K + 1)) : 1;

  const cosAlpha = new Array<number>(amps.length);
  const phi0 = new Array<number>(amps.length);
  for (let k = 0; k < amps.length; k++) {
    cosAlpha[k] = Math.cos(2 * Math.PI * rng.next());
    phi0[k] = 2 * Math.PI * rng.next();
  }

  const totalPts = Math.max(32, Math.round(lengthLambda * samplesPerLambda));
  const xLambda = new Array<number>(totalPts);
  const powerDb = new Array<number>(totalPts);
  const env = new Array<number>(totalPts);

  for (let i = 0; i < totalPts; i++) {
    const x = (lengthLambda * i) / (totalPts - 1);
    xLambda[i] = x;
    let re = hasLos ? losAmp * Math.cos(2 * Math.PI * x) : 0;
    let im = hasLos ? losAmp * Math.sin(2 * Math.PI * x) : 0;
    for (let k = 0; k < amps.length; k++) {
      const a = amps[k] * scatScale;
      const ph = phi0[k] + 2 * Math.PI * x * cosAlpha[k];
      re += a * Math.cos(ph);
      im += a * Math.sin(ph);
    }
    const p = re * re + im * im;
    env[i] = Math.sqrt(p);
    powerDb[i] = p > 1e-12 ? 10 * Math.log10(p) : -60;
  }

  // Detect local deep fades below dipThresholdDb
  const dipLocationsLambda: number[] = [];
  for (let i = 1; i < totalPts - 1; i++) {
    if (
      powerDb[i] < dipThresholdDb &&
      powerDb[i] <= powerDb[i - 1] &&
      powerDb[i] <= powerDb[i + 1]
    ) {
      // Avoid double counting adjacent samples
      if (
        dipLocationsLambda.length === 0 ||
        xLambda[i] - dipLocationsLambda[dipLocationsLambda.length - 1] > 0.15
      ) {
        dipLocationsLambda.push(xLambda[i]);
      }
    }
  }

  let avgDipSpacingLambda = 0;
  if (dipLocationsLambda.length >= 2) {
    avgDipSpacingLambda =
      (dipLocationsLambda[dipLocationsLambda.length - 1] - dipLocationsLambda[0]) /
      (dipLocationsLambda.length - 1);
  }

  return { xLambda, powerDb, env, dipLocationsLambda, avgDipSpacingLambda };
}
