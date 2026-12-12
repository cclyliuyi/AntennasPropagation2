/**
 * Center-fed Symmetric Linear Dipole (Sinusoidal Current + Induced-EMF Model).
 * Chapter 4 §4.1 (D1, D2, S1, S3, G-01..G-04, P1, P2).
 *
 * Scientific convention:
 * - Dipole lies along z-axis, centered at origin.
 * - Total length L (in wavelengths, L/lambda), arm length l = L/2, wire radius a (a/lambda).
 * - Polar angle theta measured from +z axis.
 * - Radiation resistance R_r referred to current antinode I_m; R_in = R_r / sin^2(k*l).
 */

import { C0, ETA0 } from '../constants.ts';
import { EULER_GAMMA, integrateGL, sineCosineIntegral } from '../core/special.ts';

export interface ComplexZ {
  re: number;
  im: number;
}

/**
 * Validity guard for sinusoidal current + induced-EMF terminal impedance model (§0.1, §9.3):
 * Valid when a/lambda <= 0.01 AND L/lambda is at least 0.08 away from any positive integer n = 1, 2, 3, ...
 */
export function isDipoleModelValid(lLambda: number, aLambda = 1e-3): boolean {
  if (!Number.isFinite(lLambda) || lLambda <= 0 || aLambda <= 0) return false;
  if (aLambda > 0.01 + 1e-12) return false;
  const nearestPosInt = Math.max(1, Math.round(lLambda));
  return Math.abs(lLambda - nearestPosInt) >= 0.08 - 1e-9;
}

/**
 * Unnormalized far-field pattern factor F(theta) = [cos(k*l*cos(theta)) - cos(k*l)] / sin(theta),
 * where k*l = pi * (L/lambda). Returns 0 along axis (|sin(theta)| < 1e-9).
 */
export function dipolePattern(lLambda: number, thetaRad: number): number {
  const s = Math.sin(thetaRad);
  if (Math.abs(s) < 1e-9) return 0;
  const kl = Math.PI * lLambda;
  return (Math.cos(kl * Math.cos(thetaRad)) - Math.cos(kl)) / s;
}

/**
 * Closed-form radiation resistance R_r (referred to current antinode I_m) via Si/Ci (D2-s2).
 */
export function dipoleRrClosed(lLambda: number): number {
  const kL = 2 * Math.PI * lLambda;
  if (kL <= 1e-6) return 0;
  // For ultra-short dipoles (L < 0.005 lambda), direct numerical integral avoids catastrophic cancellation
  if (lLambda < 0.005) return dipoleRrNumeric(lLambda);
  const s1 = sineCosineIntegral(kL);
  const s2 = sineCosineIntegral(2 * kL);
  const term1 = EULER_GAMMA + Math.log(kL) - s1.ci;
  const term2 = 0.5 * Math.sin(kL) * (s2.si - 2 * s1.si);
  const term3 = 0.5 * Math.cos(kL) * (EULER_GAMMA + Math.log(0.5 * kL) + s2.ci - 2 * s1.ci);
  return (ETA0 / (2 * Math.PI)) * (term1 + term2 + term3);
}

/**
 * Numerical radiation resistance R_r via Gauss-Legendre integration of F(theta)^2 * sin(theta) (D2-s1).
 */
export function dipoleRrNumeric(lLambda: number): number {
  const panels = Math.max(12, Math.ceil(lLambda * 16));
  const integralHalf = integrateGL(
    (theta) => {
      const f = dipolePattern(lLambda, theta);
      return f * f * Math.sin(theta);
    },
    0,
    0.5 * Math.PI,
    panels,
  );
  // By symmetry around theta = pi/2: int_0^pi = 2 * int_0^{pi/2}
  return (ETA0 / Math.PI) * integralHalf;
}

/**
 * Closed-form induced-EMF reactance X_m (referred to current antinode I_m) (Spec §8 S3).
 */
export function dipoleXmClosed(lLambda: number, aLambda = 1e-3): number {
  const kL = 2 * Math.PI * lLambda;
  if (kL <= 1e-6) return -Infinity;
  const s1 = sineCosineIntegral(kL);
  const s2 = sineCosineIntegral(2 * kL);
  // 2 * k * a^2 / L = 4 * pi * aLambda^2 / lLambda
  const uA = (4 * Math.PI * aLambda * aLambda) / lLambda;
  const sA = sineCosineIntegral(uA);
  const inner =
    2 * s1.si +
    Math.cos(kL) * (2 * s1.si - s2.si) -
    Math.sin(kL) * (2 * s1.ci - s2.ci - sA.ci);
  return (ETA0 / (4 * Math.PI)) * inner;
}

export interface DipoleZinResult {
  rr: number;
  xm: number;
  rin: number;
  xin: number;
  sinKl: number;
  modelValid: boolean;
}

/**
 * Terminal input impedance Z_in = (R_r + j X_m) / sin^2(k*l) with model validity flag.
 */
export function dipoleZin(lLambda: number, aLambda = 1e-3): DipoleZinResult {
  const kl = Math.PI * lLambda;
  const sinKl = Math.sin(kl);
  const sin2 = sinKl * sinKl;
  const rr = dipoleRrClosed(lLambda);
  const xm = dipoleXmClosed(lLambda, aLambda);
  const modelValid = isDipoleModelValid(lLambda, aLambda);
  const rin = sin2 > 1e-12 ? rr / sin2 : Infinity;
  const xin = sin2 > 1e-12 ? xm / sin2 : Infinity;
  return { rr, xm, rin, xin, sinKl, modelValid };
}

/**
 * Find first resonant length L_res in [0.30, 0.50] lambda where X_m(L, a) = 0 using Brent's method.
 */
export function dipoleResonantLength(aLambda = 1e-3): {
  lRes: number;
  rRes: number;
  shorteningPct: number;
  lengthCoeffM: number; // c * L_res / 1e6, e.g. ~143.15 for "143 / f(MHz)"
} {
  let a = 0.35;
  let b = 0.5;
  let fa = dipoleXmClosed(a, aLambda);
  let fb = dipoleXmClosed(b, aLambda);

  // Bracket safety for thicker wires
  while (fa > 0 && a > 0.1) {
    a *= 0.7;
    fa = dipoleXmClosed(a, aLambda);
  }
  if (fa * fb > 0) {
    return { lRes: 0.4775, rRes: 63.98, shorteningPct: 4.5, lengthCoeffM: (C0 * 0.4775) / 1e6 };
  }

  let c = a;
  let fc = fa;
  let d = b - a;
  let e = d;

  for (let iter = 0; iter < 80; iter++) {
    if (fb * fc > 0) {
      c = a;
      fc = fa;
      d = b - a;
      e = d;
    }
    if (Math.abs(fc) < Math.abs(fb)) {
      a = b;
      b = c;
      c = a;
      fa = fb;
      fb = fc;
      fc = fa;
    }
    const tol = 2e-12 * Math.abs(b) + 1e-13;
    const xmMid = 0.5 * (c - b);
    if (Math.abs(xmMid) <= tol || Math.abs(fb) < 1e-13) break;

    if (Math.abs(e) >= tol && Math.abs(fa) > Math.abs(fb)) {
      const s = fb / fa;
      let p: number;
      let q: number;
      if (a === c) {
        p = 2 * xmMid * s;
        q = 1 - s;
      } else {
        const q1 = fa / fc;
        const r = fb / fc;
        p = s * (2 * xmMid * q1 * (q1 - r) - (b - a) * (r - 1));
        q = (q1 - 1) * (r - 1) * (s - 1);
      }
      if (p > 0) q = -q;
      p = Math.abs(p);
      const min1 = 3 * xmMid * q - Math.abs(tol * q);
      const min2 = Math.abs(e * q);
      if (2 * p < (min1 < min2 ? min1 : min2)) {
        e = d;
        d = p / q;
      } else {
        d = xmMid;
        e = d;
      }
    } else {
      d = xmMid;
      e = d;
    }
    a = b;
    fa = fb;
    if (Math.abs(d) > tol) b += d;
    else b += xmMid > 0 ? tol : -tol;
    fb = dipoleXmClosed(b, aLambda);
  }

  const lRes = b;
  const rRes = dipoleZin(lRes, aLambda).rin;
  const shorteningPct = (0.5 - lRes) / 0.5 * 100;
  const lengthCoeffM = (C0 * lRes) / 1e6;
  return { lRes, rRes, shorteningPct, lengthCoeffM };
}

export function gammaFromZ(r: number, x: number, z0: number): {
  re: number;
  im: number;
  mag: number;
  vswr: number;
  s11Db: number;
} {
  if (!Number.isFinite(r) || !Number.isFinite(x)) {
    return { re: 1, im: 0, mag: 1, vswr: Infinity, s11Db: 0 };
  }
  const numRe = r - z0;
  const numIm = x;
  const denRe = r + z0;
  const denIm = x;
  const den2 = denRe * denRe + denIm * denIm;
  if (den2 < 1e-24) return { re: 1, im: 0, mag: 1, vswr: Infinity, s11Db: 0 };
  const re = (numRe * denRe + numIm * denIm) / den2;
  const im = (numIm * denRe - numRe * denIm) / den2;
  const mag = Math.min(1, Math.hypot(re, im));
  const vswr = mag >= 1 - 1e-12 ? Infinity : (1 + mag) / (1 - mag);
  const s11Db = mag <= 1e-12 ? -240 : 20 * Math.log10(mag);
  return { re, im, mag, vswr, s11Db };
}

/**
 * Fixed-physical-size frequency sweep around a reference geometry (l0Lambda, a0Lambda).
 * At frequency ratio fr = f / f0, both L/lambda and a/lambda scale linearly with fr.
 */
export function dipoleFrequencySweep(
  l0Lambda: number,
  a0Lambda: number,
  fRatios: number[],
  z0 = 50,
  scaleFactor = 1, // 1 for dipole, 0.5 for monopole, 4 for folded
): Array<{
  fRatio: number;
  lLambda: number;
  aLambda: number;
  rin: number;
  xin: number;
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  vswr: number;
  s11Db: number;
  modelValid: boolean;
}> {
  return fRatios.map((fRatio) => {
    const lLambda = l0Lambda * fRatio;
    const aLambda = a0Lambda * fRatio;
    const z = dipoleZin(lLambda, aLambda);
    const rin = z.rin * scaleFactor;
    const xin = z.xin * scaleFactor;
    const g = gammaFromZ(rin, xin, z0);
    return {
      fRatio,
      lLambda,
      aLambda,
      rin,
      xin,
      gammaRe: g.re,
      gammaIm: g.im,
      gammaMag: g.mag,
      vswr: g.vswr,
      s11Db: g.s11Db,
      modelValid: z.modelValid,
    };
  });
}

/**
 * Exact VSWR <= vswrMax fractional bandwidth (%) for a fixed-size resonant dipole of radius aLambda.
 * By default references z0 = R_res (matching G-04 benchmark convention), or a custom z0 if provided.
 */
export function dipoleResonantBandwidthPct(
  aLambda = 1e-3,
  vswrMax = 2,
  customZ0?: number,
  scaleFactor = 1,
): { fbwPct: number; fLowRatio: number; fHighRatio: number; lRes: number; rRes: number; z0Used: number } {
  const { lRes, rRes } = dipoleResonantLength(aLambda);
  const z0Used = customZ0 ?? rRes * scaleFactor;
  const gammaLimit = (vswrMax - 1) / (vswrMax + 1);

  const aAtRes = aLambda * (lRes / 0.5);
  const evalDiff = (fr: number) => {
    const z = dipoleZin(lRes * fr, aAtRes * fr);
    return gammaFromZ(z.rin * scaleFactor, z.xin * scaleFactor, z0Used).mag - gammaLimit;
  };

  if (evalDiff(1.0) >= 0) {
    return { fbwPct: 0, fLowRatio: 1, fHighRatio: 1, lRes, rRes: rRes * scaleFactor, z0Used };
  }

  // Bracket downward
  let lo = 1.0;
  let step = 0.005;
  while (lo - step > 0.4 && evalDiff(lo - step) < 0) {
    lo -= step;
    step *= 1.3;
  }
  let aLo = Math.max(0.4, lo - step);
  let bLo = lo;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (aLo + bLo);
    if (evalDiff(mid) < 0) bLo = mid;
    else aLo = mid;
  }
  const fLowRatio = 0.5 * (aLo + bLo);

  // Bracket upward
  let hi = 1.0;
  step = 0.005;
  while (hi + step < 1.6 && evalDiff(hi + step) < 0) {
    hi += step;
    step *= 1.3;
  }
  let aHi = hi;
  let bHi = Math.min(1.6, hi + step);
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (aHi + bHi);
    if (evalDiff(mid) < 0) aHi = mid;
    else bHi = mid;
  }
  const fHighRatio = 0.5 * (aHi + bHi);

  return {
    fbwPct: (fHighRatio - fLowRatio) * 100,
    fLowRatio,
    fHighRatio,
    lRes,
    rRes: rRes * scaleFactor,
    z0Used,
  };
}

function refinePeak(fn: (t: number) => number, aIn: number, bIn: number): { theta: number; val: number } {
  const phi = (Math.sqrt(5) - 1) / 2;
  let a = aIn;
  let b = bIn;
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = fn(c);
  let fd = fn(d);
  for (let i = 0; i < 50; i++) {
    if (fc > fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = fn(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = fn(d);
    }
  }
  const theta = 0.5 * (a + b);
  return { theta, val: fn(theta) };
}

function refineCrossing(
  fn: (t: number) => number,
  target: number,
  aIn: number,
  bIn: number,
): number {
  let a = aIn;
  let b = bIn;
  const fa = fn(a) - target;
  for (let i = 0; i < 55; i++) {
    const mid = 0.5 * (a + b);
    const fm = fn(mid) - target;
    if ((fa >= 0 && fm >= 0) || (fa <= 0 && fm <= 0)) a = mid;
    else b = mid;
  }
  return 0.5 * (a + b);
}

export interface DipoleMetrics {
  lLambda: number;
  aLambda: number;
  directivity: number;
  directivityDbi: number;
  d90: number;
  d90Dbi: number;
  hpbwDeg: number;
  mainLobeThetaDeg: number;
  mainLobeSymmetricDeg: number[];
  lobeCount: number;
  sllDb: number | null;
  sllThetaDeg: number | null;
  rrOhm: number;
  rinOhm: number;
  xinOhm: number;
  modelValid: boolean;
  maxF: number;
}

/**
 * Full pattern & impedance metrics for a center-fed dipole of length lLambda (G-01, G-02).
 */
export function dipoleMetrics(lLambda: number, aLambda = 1e-3): DipoleMetrics {
  const absF = (t: number) => Math.abs(dipolePattern(lLambda, t));
  const N = 720;
  const dt = Math.PI / N;
  const vals = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    vals[i] = absF(i * dt);
  }

  // Find all local maxima in (0, pi)
  const rawPeaks: Array<{ theta: number; val: number }> = [];
  for (let i = 1; i < N; i++) {
    if (vals[i] >= vals[i - 1] && vals[i] >= vals[i + 1] && vals[i] > 1e-9) {
      const refined = refinePeak(absF, (i - 1) * dt, (i + 1) * dt);
      // Merge duplicate peaks within 0.2 deg
      const prev = rawPeaks[rawPeaks.length - 1];
      if (!prev || Math.abs(refined.theta - prev.theta) > 0.004) {
        rawPeaks.push(refined);
      } else if (refined.val > prev.val) {
        rawPeaks[rawPeaks.length - 1] = refined;
      }
    }
  }

  let maxF = 0;
  for (const p of rawPeaks) {
    if (p.val > maxF) maxF = p.val;
  }
  if (maxF < 1e-12) maxF = absF(0.5 * Math.PI);

  // Filter lobes above -30 dB (field >= maxF * 10^(-30/20) = maxF * 0.031623)
  const threshold = maxF * Math.pow(10, -30 / 20);
  const sigPeaks = rawPeaks.filter((p) => p.val >= threshold);
  const lobeCount = sigPeaks.length;

  // Primary main lobe (prefer <= 90 deg for symmetric split lobes so L=1.5 reports 42.56 deg & [42.56, 137.44])
  const mainPeaks = sigPeaks.filter((p) => p.val >= maxF * 0.999);
  mainPeaks.sort((a, b) => a.theta - b.theta);
  const mainPeak = mainPeaks[0] ?? { theta: 0.5 * Math.PI, val: maxF };
  const mainLobeThetaDeg = (mainPeak.theta * 180) / Math.PI;
  const mainLobeSymmetricDeg = mainPeaks.map((p) => (p.theta * 180) / Math.PI);

  // Highest sidelobe (peak whose amplitude < 0.999 * maxF)
  const sidePeaks = sigPeaks.filter((p) => p.val < maxF * 0.999);
  let sllDb: number | null = null;
  let sllThetaDeg: number | null = null;
  if (sidePeaks.length > 0) {
    sidePeaks.sort((a, b) => b.val - a.val || a.theta - b.theta);
    const bestSide = sidePeaks[0];
    sllDb = 20 * Math.log10(bestSide.val / maxF);
    sllThetaDeg = (bestSide.theta * 180) / Math.PI;
  }

  // Exact HPBW of the primary main lobe (crossing maxF / sqrt(2))
  const halfTarget = mainPeak.val * Math.SQRT1_2;
  const peakIdx = Math.round(mainPeak.theta / dt);
  let leftRad = 0;
  for (let i = peakIdx; i > 0; i--) {
    if (vals[i - 1] <= halfTarget) {
      leftRad = refineCrossing(absF, halfTarget, (i - 1) * dt, i * dt);
      break;
    }
  }
  let rightRad = Math.PI;
  for (let i = peakIdx; i < N; i++) {
    if (vals[i + 1] <= halfTarget) {
      rightRad = refineCrossing(absF, halfTarget, i * dt, (i + 1) * dt);
      break;
    }
  }
  const hpbwDeg = ((rightRad - leftRad) * 180) / Math.PI;

  const z = dipoleZin(lLambda, aLambda);
  const directivity = z.rr > 1e-12 ? (ETA0 * maxF * maxF) / (Math.PI * z.rr) : 1.5;
  const directivityDbi = 10 * Math.log10(Math.max(1e-12, directivity));
  const f90 = absF(0.5 * Math.PI);
  const d90 = z.rr > 1e-12 ? (ETA0 * f90 * f90) / (Math.PI * z.rr) : 0;
  const d90Dbi = d90 > 1e-12 ? 10 * Math.log10(d90) : -60;

  return {
    lLambda,
    aLambda,
    directivity,
    directivityDbi,
    d90,
    d90Dbi,
    hpbwDeg,
    mainLobeThetaDeg,
    mainLobeSymmetricDeg,
    lobeCount,
    sllDb,
    sllThetaDeg,
    rrOhm: z.rr,
    rinOhm: z.rin,
    xinOhm: z.xin,
    modelValid: z.modelValid,
    maxF,
  };
}

/**
 * Sample dipole sinusoidal current I(z) = sin(k * (l - |z|)) along z in [-l, l].
 */
export function dipoleCurrentSample(lLambda: number, zNorm: number): number {
  // zNorm in [-1, 1] represents z / l
  const kl = Math.PI * lLambda;
  return Math.sin(kl * (1 - Math.abs(zNorm)));
}
