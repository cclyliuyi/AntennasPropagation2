/**
 * 1-Port VNA 3-Term Error Model & SOL (Short-Open-Load) Calibration (Spec §8.5, D7, G-13, P8).
 *   Gamma_m = e00 + (e10e01 * Gamma) / (1 - e11 * Gamma)
 *   Gamma   = (Gamma_m - e00) / (e10e01 + e11 * (Gamma_m - e00))
 */

import { cmatFromArray, cmatGet, cmatSolveAndDet } from '../core/linalg.ts';

export type VnaComplex = [number, number];

export interface VnaErrorTerms {
  e00: VnaComplex; // Directivity
  e11: VnaComplex; // Source match
  e10e01: VnaComplex; // Reflection tracking
}

export interface SolStandards {
  shortStd: VnaComplex; // ideal: [-1, 0]
  openStd: VnaComplex; // ideal: [1, 0]
  loadStd: VnaComplex; // ideal: [0, 0]
}

export const IDEAL_SOL_STANDARDS: SolStandards = {
  shortStd: [-1, 0],
  openStd: [1, 0],
  loadStd: [0, 0],
};

export function cPolar(mag: number, phaseDeg: number): VnaComplex {
  const rad = (phaseDeg * Math.PI) / 180;
  return [mag * Math.cos(rad), mag * Math.sin(rad)];
}

export function cMag(z: VnaComplex): number {
  return Math.hypot(z[0], z[1]);
}

export function cPhaseDeg(z: VnaComplex): number {
  return (Math.atan2(z[1], z[0]) * 180) / Math.PI;
}

export function cDb(z: VnaComplex): number {
  return 20 * Math.log10(Math.max(cMag(z), 1e-9));
}

function cAdd(a: VnaComplex, b: VnaComplex): VnaComplex {
  return [a[0] + b[0], a[1] + b[1]];
}

function cSub(a: VnaComplex, b: VnaComplex): VnaComplex {
  return [a[0] - b[0], a[1] - b[1]];
}

function cMul(a: VnaComplex, b: VnaComplex): VnaComplex {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}

function cDiv(a: VnaComplex, b: VnaComplex): VnaComplex {
  const d = b[0] * b[0] + b[1] * b[1];
  if (d < 1e-30) return [0, 0];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}

/**
 * Forward 3-term error box: compute raw VNA reading Gamma_m from true DUT Gamma.
 */
export function rawFromTrueGamma(gamma: VnaComplex, err: VnaErrorTerms): VnaComplex {
  const num = cMul(err.e10e01, gamma);
  const den = cSub([1, 0], cMul(err.e11, gamma));
  return cAdd(err.e00, cDiv(num, den));
}

/**
 * Inverse 3-term error correction: recover DUT Gamma from raw Gamma_m.
 */
export function correctGamma(gammaM: VnaComplex, err: VnaErrorTerms): VnaComplex {
  const diff = cSub(gammaM, err.e00);
  const den = cAdd(err.e10e01, cMul(err.e11, diff));
  return cDiv(diff, den);
}

/**
 * Solve 3-term error model (e00, e11, e10e01) from 3 measured standard responses (mS, mO, mL)
 * given the nominal standards assumed by the VNA firmware (default ideal -1, +1, 0).
 * Uses exact linear reformulation:
 *   e00 + (Gamma_i * m_i) * e11 - Gamma_i * Delta = m_i,  where Delta = e00 * e11 - e10e01.
 */
export function solveSolErrorTerms(
  mShort: VnaComplex,
  mOpen: VnaComplex,
  mLoad: VnaComplex,
  assumedStandards: SolStandards = IDEAL_SOL_STANDARDS,
): VnaErrorTerms {
  const g1 = assumedStandards.shortStd;
  const g2 = assumedStandards.openStd;
  const g3 = assumedStandards.loadStd;

  const A = cmatFromArray([
    [[1, 0], cMul(g1, mShort), [-g1[0], -g1[1]]],
    [[1, 0], cMul(g2, mOpen), [-g2[0], -g2[1]]],
    [[1, 0], cMul(g3, mLoad), [-g3[0], -g3[1]]],
  ]);
  const b = cmatFromArray([[mShort], [mOpen], [mLoad]]);
  const { x } = cmatSolveAndDet(A, b);

  const e00 = cmatGet(x, 0, 0);
  const e11 = cmatGet(x, 1, 0);
  const delta = cmatGet(x, 2, 0);
  const e10e01 = cSub(cMul(e00, e11), delta);

  return { e00, e11, e10e01 };
}

/**
 * Apply cable-flex phase perturbation to tracking term e10e01 (Spec S7 "弯折电缆").
 */
export function flexCableErrorTerms(err: VnaErrorTerms, deltaPhaseDeg: number): VnaErrorTerms {
  const rot = cPolar(1, deltaPhaseDeg);
  return {
    e00: err.e00,
    e11: err.e11,
    e10e01: cMul(err.e10e01, rot),
  };
}

/**
 * Default golden benchmark error box (Spec G-13):
 *   e00 = 0.05 + j0.02, e11 = 0.10 - j0.05, e10e01 = 0.9 ∠ -34.38° (0.7428 - j0.5082).
 */
export const DEFAULT_VNA_ERRORS: VnaErrorTerms = {
  e00: [0.05, 0.02],
  e11: [0.1, -0.05],
  e10e01: cPolar(0.9, -34.38),
};
