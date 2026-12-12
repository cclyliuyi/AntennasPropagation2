import { C0, EPS0 } from '../constants.ts';
import { dbuvPerMFromMv } from './fspl.ts';

export interface GroundWaveResult {
  freqMhz: number;
  dKm: number;
  x: number;
  bRad: number;
  bDeg: number;
  p: number; // numerical distance
  A: number; // Norton attenuation factor
  ADb: number;
  e0MvPerM: number; // lossless ground reference field (mV/m)
  eMvPerM: number;
  eDbuvPerM: number;
  validMaxKm: number;
  inValidRange: boolean;
}

/**
 * Flat-Earth Norton formula valid range limit: d_max = 80 / cbrt(f_MHz) km.
 * Beyond this distance spherical Earth diffraction (ITU-R P.368) is required.
 */
export function validGroundWaveRangeKm(freqMhz: number): number {
  if (freqMhz <= 0) return Infinity;
  return 80 / Math.cbrt(freqMhz);
}

/**
 * Dimensionless conductivity parameter x = sigma / (2*pi*f*eps0) (~ 18000 * sigma / f_MHz),
 * phase angle b = atan((eps_r + 1) / x), and numerical distance p = (pi * d / (lambda * x)) * cos(b).
 */
export function numericalDistance(
  freqMhz: number,
  epsR: number,
  sigma: number,
  dKm: number,
): { x: number; bRad: number; bDeg: number; p: number } {
  const freqHz = freqMhz * 1e6;
  const lambda = C0 / freqHz;
  const x = sigma / (2 * Math.PI * freqHz * EPS0);
  const bRad = Math.atan((epsR + 1) / Math.max(1e-12, x));
  const bDeg = (bRad * 180) / Math.PI;
  const p = ((Math.PI * (dKm * 1000)) / (lambda * Math.max(1e-12, x))) * Math.cos(bRad);
  return { x, bRad, bDeg, p };
}

/**
 * Norton empirical attenuation factor A(p, b) for vertically polarized ground surface wave (D6-s5):
 * A ≈ (2 + 0.3*p) / (2 + p + 0.6*p^2) - sqrt(p / 2) * exp(-0.6*p) * sin(b)
 */
export function nortonA(p: number, bRad: number): number {
  if (p <= 0) return 1;
  const base = (2 + 0.3 * p) / (2 + p + 0.6 * p * p);
  const corr = Math.sqrt(p / 2) * Math.exp(-0.6 * p) * Math.sin(bRad);
  return Math.max(1e-9, base - corr);
}

/**
 * Ground surface wave field strength for a short vertical monopole radiating pKw (kW)
 * over flat lossy ground (reference E0 = 300 * sqrt(P_kW) / d_km mV/m).
 */
export function evaluateGroundWave(params: {
  freqMhz: number;
  epsR: number;
  sigma: number;
  pKw: number;
  dKm: number;
}): GroundWaveResult {
  const { freqMhz, epsR, sigma, pKw, dKm } = params;
  const { x, bRad, bDeg, p } = numericalDistance(freqMhz, epsR, sigma, dKm);
  const A = nortonA(p, bRad);
  const ADb = 20 * Math.log10(A);
  const e0MvPerM = (300 * Math.sqrt(Math.max(1e-9, pKw))) / Math.max(1e-6, dKm);
  const eMvPerM = e0MvPerM * A;
  const eDbuvPerM = dbuvPerMFromMv(eMvPerM);
  const validMaxKm = validGroundWaveRangeKm(freqMhz);
  const inValidRange = dKm <= validMaxKm;

  return {
    freqMhz,
    dKm,
    x,
    bRad,
    bDeg,
    p,
    A,
    ADb,
    e0MvPerM,
    eMvPerM,
    eDbuvPerM,
    validMaxKm,
    inValidRange,
  };
}

/**
 * Solve coverage radius d (km) where E(d) = thresholdMvPerM using bisection/Brent method.
 * Explicitly flags whether the root exceeds validGroundWaveRangeKm(freqMhz).
 */
export function groundWaveCoverageRadiusKm(params: {
  freqMhz: number;
  epsR: number;
  sigma: number;
  pKw: number;
  thresholdMvPerM: number;
}): { radiusKm: number; validMaxKm: number; inValidRange: boolean } {
  const { freqMhz, epsR, sigma, pKw, thresholdMvPerM } = params;
  const validMaxKm = validGroundWaveRangeKm(freqMhz);

  const f = (d: number) => evaluateGroundWave({ freqMhz, epsR, sigma, pKw, dKm: d }).eMvPerM - thresholdMvPerM;

  let lo = 0.05;
  let hi = 2000;
  if (f(lo) < 0) return { radiusKm: 0, validMaxKm, inValidRange: true };
  while (f(hi) > 0 && hi < 20000) hi *= 2;

  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  const radiusKm = 0.5 * (lo + hi);
  return {
    radiusKm,
    validMaxKm,
    inValidRange: radiusKm <= validMaxKm,
  };
}
