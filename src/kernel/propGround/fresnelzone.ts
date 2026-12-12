import { C0 } from '../constants.ts';

/**
 * Standard paraxial n-th Fresnel zone radius (m).
 * r_n = sqrt(n * lambda * d1 * d2 / (d1 + d2))
 * Distances d1M, d2M and wavelength lambdaM are all in meters.
 */
export function fresnelRadiusM(n: number, lambdaM: number, d1M: number, d2M: number): number {
  if (n <= 0 || lambdaM <= 0 || d1M <= 0 || d2M <= 0) return 0;
  return Math.sqrt((n * lambdaM * d1M * d2M) / (d1M + d2M));
}

/**
 * Convenience helper: first Fresnel zone radius (m) from frequency (Hz) and distances in km.
 */
export function fresnelRadiusFromFreqKm(
  freqHz: number,
  d1Km: number,
  d2Km: number,
  n: number = 1,
): number {
  const lambda = C0 / freqHz;
  return fresnelRadiusM(n, lambda, d1Km * 1000, d2Km * 1000);
}

/**
 * Midpoint first Fresnel zone radius r_{1,max} = 0.5 * sqrt(lambda * d).
 */
export function midFresnelRadiusM(lambdaM: number, dM: number, n: number = 1): number {
  if (n <= 0 || lambdaM <= 0 || dM <= 0) return 0;
  return 0.5 * Math.sqrt(n * lambdaM * dM);
}

/**
 * Exact Fresnel ellipsoid radius (m) solving:
 * sqrt(d1^2 + r^2) + sqrt(d2^2 + r^2) = d1 + d2 + n * lambda / 2
 * Uses Newton-Raphson starting from the paraxial approximation.
 */
export function fresnelRadiusExactM(n: number, lambdaM: number, d1M: number, d2M: number): number {
  if (n <= 0 || lambdaM <= 0 || d1M <= 0 || d2M <= 0) return 0;
  const target = d1M + d2M + (n * lambdaM) / 2;
  let r = fresnelRadiusM(n, lambdaM, d1M, d2M);
  for (let iter = 0; iter < 15; iter++) {
    const s1 = Math.sqrt(d1M * d1M + r * r);
    const s2 = Math.sqrt(d2M * d2M + r * r);
    const f = s1 + s2 - target;
    if (Math.abs(f) < 1e-12 * target) break;
    const df = r / s1 + r / s2;
    if (df <= 0) break;
    const next = r - f / df;
    r = next > 0 ? next : r * 0.5;
  }
  return r;
}
