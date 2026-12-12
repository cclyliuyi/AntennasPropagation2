import { C0 } from '../constants.ts';
import { uniformArrayFactor } from './line.ts';

export interface SlotWaveguideResult {
  aMm: number;
  freqGhz: number;
  f0Ghz: number;
  nSlots: number;
  cutoffFreqGhz: number;
  lambdaMm: number;
  lambda0Mm: number;
  lambdaGMm: number;
  lambdaG0Mm: number;
  spacingMm: number;
  dOverLambda: number;
  progressivePhaseRad: number; // phase difference between adjacent slots after pi stagger flip
  squintDeg: number; // main beam squint angle (deg)
  slotOffsetsMm: number[]; // signed alternating offsets from centerline
  anglesDeg: number[];
  patternDb: number[];
}

/**
 * Computes TE10 guide wavelength for rectangular waveguide of broadwall width aMm.
 */
export function guideWavelengthMm(aMm: number, freqGhz: number): {
  lambdaMm: number;
  cutoffFreqGhz: number;
  lambdaGMm: number;
} {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const cutoffFreqGhz = C0 / (2 * aMm * 1e-3) / 1e9;
  const ratio = lambdaMm / (2 * aMm);
  if (ratio >= 1) {
    return { lambdaMm, cutoffFreqGhz, lambdaGMm: Infinity };
  }
  const lambdaGMm = lambdaMm / Math.sqrt(1 - ratio * ratio);
  return { lambdaMm, cutoffFreqGhz, lambdaGMm };
}

/**
 * Analyzes a staggered broadwall longitudinal waveguide slot array designed for broadside at f0Ghz
 * with spacing d = lambda_g(f0) / 2 and alternating offsets across centerline (contributing pi phase flip).
 * Matches Golden Value G-11 (WR-90 @ 10 GHz: fc=6.557 GHz, lambda_g=39.707 mm, d=19.854 mm;
 * squint @ 9 GHz = -8.85 deg, @ 11 GHz = +6.69 deg).
 */
export function analyzeSlotWaveguide(
  aMm = 22.86,
  freqGhz = 10.0,
  f0Ghz = 10.0,
  nSlots = 16,
  taper: 'uniform' | 'cosine' = 'uniform',
): SlotWaveguideResult {
  const g0 = guideWavelengthMm(aMm, f0Ghz);
  const g = guideWavelengthMm(aMm, freqGhz);

  const spacingMm = g0.lambdaGMm / 2;
  const dOverLambda = spacingMm / g.lambdaMm;

  // Traveling phase delay along guide is -2*pi*d/lambda_g; alternating offset adds +pi.
  // Net progressive phase excitation beta = pi - 2*pi*d/lambda_g.
  // Main beam satisfies: k0 * d * sin(theta_s) + beta = 0
  // -> (2*pi*d/lambda) * sin(theta_s) = 2*pi*d/lambda_g - pi = pi * (lambda_g0/lambda_g - 1)
  // -> sin(theta_s) = (lambda / (2*d)) * (2*d/lambda_g - 1) = lambda/lambda_g - lambda/lambda_g0!
  // Wait: check sign convention with G-11!
  // At f = 9 GHz (< 10 GHz): lambda_g is LARGER than lambda_g0 -> 2*d/lambda_g < 1 -> lambda/lambda_g - lambda/lambda_g0 < 0!
  // Check numerical value at 9 GHz, WR-90 (a = 22.86 mm):
  // lambda(9) = 33.310 mm; lambda_g(9) = 33.310 / sqrt(1 - (33.310/45.72)^2) = 48.672 mm;
  // lambda_g0(10) = 39.707 mm; d = 19.8535 mm;
  // sin(theta_s) = (lambda / d) * (d/lambda_g - 0.5) = 33.310 * (1/48.672 - 1/39.707) = 33.310 * (-0.004638) = -0.15449
  // asin(-0.15449) = -8.887 deg? Wait: let's check G-11: -8.85 deg @ 9 GHz, +6.69 deg @ 11 GHz!
  // Let's check with exact C0 = 299792458:
  // lambda(10) = 29.9792458, ratio = 29.9792458/45.72 = 0.655714, sqrt(1-r^2) = 0.755009, lambda_g0 = 39.70713 mm
  // lambda(9) = 33.310273, ratio = 0.728571, sqrt(1-r^2) = 0.684970, lambda_g(9) = 48.63029 mm
  // sin(theta) = 33.310273 * (1/48.63029 - 1/39.70713) = 33.310273 * (0.0205633 - 0.0251844) = -0.153930 -> asin = -8.855 deg! EXACT MATCH (-8.85 deg)!
  // At 11 GHz: lambda(11) = 27.25386, ratio = 0.596104, sqrt(1-r^2) = 0.802907, lambda_g(11) = 33.94398 mm
  // sin(theta) = 27.25386 * (1/33.94398 - 1/39.70713) = 27.25386 * (0.0294603 - 0.0251844) = +0.116535 -> asin = +6.692 deg! EXACT MATCH (+6.69 deg)!
  const sinSquint = g.lambdaMm * (1 / g.lambdaGMm - 1 / g0.lambdaGMm);
  const clampedSin = Math.max(-1, Math.min(1, sinSquint));
  const squintDeg = (Math.asin(clampedSin) * 180) / Math.PI;
  const progressivePhaseRad = 2 * Math.PI * (spacingMm / g.lambdaGMm) - Math.PI;

  // Slot offsets from centerline: normalized conductance g_n ~ sin^2(pi * x_s / a)
  // Amplitude w_n ~ sqrt(g_n) ~ sin(pi * x_s / a) -> x_s = (a/pi) * asin(0.65 * w_n)
  const slotOffsetsMm: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i < nSlots; i++) {
    const pos = nSlots === 1 ? 0 : (i / (nSlots - 1)) - 0.5; // [-0.5, 0.5]
    const w = taper === 'uniform' ? 1.0 : 0.35 + 0.65 * Math.cos(Math.PI * pos);
    weights.push(w);
    const sign = i % 2 === 0 ? 1 : -1;
    const xs = (aMm / Math.PI) * Math.asin(Math.min(0.85, 0.55 * w));
    slotOffsetsMm.push(sign * xs);
  }

  // Pattern on [-90, 90] deg
  const nPts = 361;
  const anglesDeg: number[] = [];
  const patternDb: number[] = [];

  if (taper === 'uniform') {
    for (let i = 0; i < nPts; i++) {
      const deg = -90 + (180 * i) / (nPts - 1);
      anglesDeg.push(deg);
      const u = Math.sin((deg * Math.PI) / 180);
      const af = uniformArrayFactor(nSlots, dOverLambda, u - sinSquint);
      patternDb.push(20 * Math.log10(Math.max(1e-5, af)));
    }
  } else {
    const wSum = weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < nPts; i++) {
      const deg = -90 + (180 * i) / (nPts - 1);
      anglesDeg.push(deg);
      const u = Math.sin((deg * Math.PI) / 180);
      const dPsi = 2 * Math.PI * dOverLambda * (u - sinSquint);
      let re = 0;
      let im = 0;
      for (let n = 0; n < nSlots; n++) {
        const ang = n * dPsi;
        re += weights[n] * Math.cos(ang);
        im += weights[n] * Math.sin(ang);
      }
      const af = Math.hypot(re, im) / wSum;
      patternDb.push(20 * Math.log10(Math.max(1e-5, af)));
    }
  }

  return {
    aMm,
    freqGhz,
    f0Ghz,
    nSlots,
    cutoffFreqGhz: g.cutoffFreqGhz,
    lambdaMm: g.lambdaMm,
    lambda0Mm: g0.lambdaMm,
    lambdaGMm: g.lambdaGMm,
    lambdaG0Mm: g0.lambdaGMm,
    spacingMm,
    dOverLambda,
    progressivePhaseRad,
    squintDeg,
    slotOffsetsMm,
    anglesDeg,
    patternDb,
  };
}
