/**
 * SINGLE CANONICAL Mutual Impedance Kernel (Induced-EMF Method, Chapter 4 & Chapter 8).
 * Iron Rule #4 (§0.1): This module is the ONLY mutual impedance implementation in the codebase,
 * shared by Chapter 4 (S3, S5, S7) and Chapter 8 (mimo/coupling.ts).
 *
 * Implements:
 * - ezSinusoidal(L1, d, z): exact near-field axial electric field E_z^(1) of sinusoidal dipole
 * - zMutual(L1, L2, d): general parallel non-staggered dipole mutual/self impedance via
 *   endpoint-clustered 64-point composite Gauss-Legendre induced-EMF integration
 * - zMutualClosed(d): closed-form Carter mutual impedance for side-by-side half-wave dipoles
 * - zSelfHalfWaveClosed(): closed-form half-wave self impedance (73.08 + j42.52 Ohm)
 */

import { ETA0 } from '../constants.ts';
import { EULER_GAMMA, integrateGL, sineCosineIntegral } from '../core/special.ts';
import type { ComplexZ } from './dipole.ts';

const TWO_PI = 2 * Math.PI;
const ETA_OVER_4PI = ETA0 / (4 * Math.PI);

// Memoization cache for zMutual keyed by quantized (L1, L2, d) to 1e-4 lambda (§12)
const MUTUAL_CACHE = new Map<string, ComplexZ>();
const MAX_CACHE_ENTRIES = 8000;

/**
 * Exact axial electric field E_z^(1)(d, z) produced at lateral distance d and axial coordinate z
 * by a center-fed z-oriented dipole of total length l1Lambda carrying sinusoidal current
 * I(z') = sin(k * (l1 - |z'|)) (with antinode amplitude I_m = 1 A).
 *
 * Formula (Balanis eq. 8-51, Spec D5-s3):
 *   E_z^(1)(d, z) = -j * (eta0 / 4*pi) * [ e^{-jkR1}/R1 + e^{-jkR2}/R2 - 2*cos(k*l1)*e^{-jkr}/r ]
 */
export function ezSinusoidal(l1Lambda: number, dLambda: number, zLambda: number): ComplexZ {
  const l1 = 0.5 * l1Lambda;
  const k = TWO_PI;
  const r1 = Math.hypot(dLambda, zLambda - l1);
  const r2 = Math.hypot(dLambda, zLambda + l1);
  const r0 = Math.hypot(dLambda, zLambda);
  const cosKl1 = Math.cos(k * l1);

  const kr1 = k * r1;
  const kr2 = k * r2;
  const kr0 = k * r0;

  // term = Re + j Im of [e^{-jkR1}/R1 + e^{-jkR2}/R2 - 2 cos(kl1) e^{-jkr}/r]
  const termRe = Math.cos(kr1) / r1 + Math.cos(kr2) / r2 - (2 * cosKl1 * Math.cos(kr0)) / r0;
  const termIm = -Math.sin(kr1) / r1 - Math.sin(kr2) / r2 + (2 * cosKl1 * Math.sin(kr0)) / r0;

  // -j * (termRe + j termIm) = termIm - j termRe
  return {
    re: ETA_OVER_4PI * termIm,
    im: -ETA_OVER_4PI * termRe,
  };
}

/**
 * General parallel side-by-side dipole mutual (or self, when d = a) impedance referred to terminals:
 *   Z_21 = -(1 / (sin(k*l1) * sin(k*l2))) * int_{-l2}^{l2} E_z^(1)(d, z) * sin(k * (l2 - |z|)) dz
 *
 * Uses symmetry int_{-l2}^{l2} = 2 * int_0^{l2} and the double-endpoint clustering substitution
 *   z = l2 * sin^2(t),  dz = 2 * l2 * sin(t) * cos(t) dt,  t in [0, pi/2]
 * which resolves sharp peaks at both z = 0 (feedpoint) and z = l2 (tip) even when d = a = 1e-4 lambda.
 * Total quadrature points = 4 panels * 16 GL nodes = 64 points (exact to < 1e-4 Ohm).
 */
export function zMutual(l1Lambda: number, l2Lambda: number, dLambda: number): ComplexZ {
  const d = Math.max(1e-7, Math.abs(dLambda));
  // Symmetry: canonicalize cache key (L_min, L_max, d) quantized to 1e-5 lambda
  const la = l1Lambda <= l2Lambda ? l1Lambda : l2Lambda;
  const lb = l1Lambda <= l2Lambda ? l2Lambda : l1Lambda;
  const key = `${Math.round(la * 1e5)}_${Math.round(lb * 1e5)}_${Math.round(d * 1e6)}`;
  const cached = MUTUAL_CACHE.get(key);
  if (cached) return cached;

  const l1 = 0.5 * l1Lambda;
  const l2 = 0.5 * l2Lambda;
  const k = TWO_PI;
  const sinKl1 = Math.sin(k * l1);
  const sinKl2 = Math.sin(k * l2);
  const denom = sinKl1 * sinKl2;
  if (Math.abs(denom) < 1e-12) {
    return { re: Infinity, im: Infinity };
  }

  const cosKl1 = Math.cos(k * l1);
  const panels = d < 0.01 ? 8 : 4; // 64 pts for mutual, 128 pts for ultra-thin self impedance

  // Evaluate real and imaginary integrals together over t in [0, pi/2]
  // Note: -E_z^(1) = ETA_OVER_4PI * (-termIm + j * termRe)
  const intRe = integrateGL(
    (t) => {
      const st = Math.sin(t);
      const ct = Math.cos(t);
      const z = l2 * st * st;
      const dz = 2 * l2 * st * ct;
      const i2 = Math.sin(k * (l2 - z));

      const r1 = Math.hypot(d, z - l1);
      const r2 = Math.hypot(d, z + l1);
      const r0 = Math.hypot(d, z);
      const negTermIm =
        Math.sin(k * r1) / r1 + Math.sin(k * r2) / r2 - (2 * cosKl1 * Math.sin(k * r0)) / r0;
      return negTermIm * i2 * dz;
    },
    0,
    0.5 * Math.PI,
    panels,
  );

  const intIm = integrateGL(
    (t) => {
      const st = Math.sin(t);
      const ct = Math.cos(t);
      const z = l2 * st * st;
      const dz = 2 * l2 * st * ct;
      const i2 = Math.sin(k * (l2 - z));

      const r1 = Math.hypot(d, z - l1);
      const r2 = Math.hypot(d, z + l1);
      const r0 = Math.hypot(d, z);
      const termRe =
        Math.cos(k * r1) / r1 + Math.cos(k * r2) / r2 - (2 * cosKl1 * Math.cos(k * r0)) / r0;
      return termRe * i2 * dz;
    },
    0,
    0.5 * Math.PI,
    panels,
  );

  // Factor of 2 from even symmetry [-l2, l2] = 2 * [0, l2]
  const scale = (2 * ETA_OVER_4PI) / denom;
  const res: ComplexZ = {
    re: scale * intRe,
    im: scale * intIm,
  };

  if (MUTUAL_CACHE.size >= MAX_CACHE_ENTRIES) {
    MUTUAL_CACHE.clear();
  }
  MUTUAL_CACHE.set(key, res);
  return res;
}

/**
 * Closed-form Carter mutual impedance for two side-by-side equal half-wave dipoles (L1 = L2 = 0.5 lambda).
 * Spec §9.2 & G-07:
 *   u0 = k*d,  u1,2 = k * (sqrt(d^2 + L^2) +- L)   [L = 0.5]
 *   R21 = (eta / 4pi) * [2*Ci(u0) - Ci(u1) - Ci(u2)]
 *   X21 = -(eta / 4pi) * [2*Si(u0) - Si(u1) - Si(u2)]
 */
export function zMutualClosed(dLambda: number): ComplexZ {
  const d = Math.max(1e-7, Math.abs(dLambda));
  const u0 = TWO_PI * d;
  const sq = Math.sqrt(d * d + 0.25);
  const u1 = TWO_PI * (sq + 0.5);
  const u2 = TWO_PI * (sq - 0.5);

  const s0 = sineCosineIntegral(u0);
  const s1 = sineCosineIntegral(u1);
  const s2 = sineCosineIntegral(u2);

  return {
    re: ETA_OVER_4PI * (2 * s0.ci - s1.ci - s2.ci),
    im: -ETA_OVER_4PI * (2 * s0.si - s1.si - s2.si),
  };
}

/**
 * Closed-form half-wave dipole self impedance Z11(L=0.5 lambda) = 73.08 + j42.52 Ohm.
 */
export function zSelfHalfWaveClosed(): ComplexZ {
  const s2pi = sineCosineIntegral(TWO_PI);
  return {
    re: ETA_OVER_4PI * (EULER_GAMMA + Math.log(TWO_PI) - s2pi.ci),
    im: ETA_OVER_4PI * s2pi.si,
  };
}

export function clearMutualCache(): void {
  MUTUAL_CACHE.clear();
}
