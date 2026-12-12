// PIFA / IFA empirical resonance & Chu-limit enclosing-sphere bandwidth bound (D7, S7①, G-10).

import { C0 } from '../constants.ts';

export interface PifaAnalysis {
  L1Mm: number;
  L2Mm: number;
  WsMm: number;
  HMm: number;
  clearanceMm: number;
  f0EstGhz: number;
  quarterWaveAirMm: number;
  effectivePathMm: number;
  enclosingRadiusMm: number;
  ka: number;
  chuMinQ: number;
  chuMaxFbwPct: number; // VSWR <= 2 bound: 1 / (sqrt(2) * Q_min)
}

/**
 * Chu fundamental lower bound on radiation Q for an electrically small antenna inside sphere of radius a:
 * Q_min = 1 / (ka)^3 + 1 / (ka)
 */
export function chuMinQ(ka: number): number {
  const safeKa = Math.max(ka, 1e-4);
  return 1 / (safeKa * safeKa * safeKa) + 1 / safeKa;
}

/**
 * Upper bound on VSWR<=2 fractional bandwidth (%) implied by Chu Q_min.
 */
export function chuMaxFbwPct(ka: number): number {
  return (1 / (Math.SQRT2 * chuMinQ(ka))) * 100;
}

/**
 * Quarter-wavelength in free space (mm) at frequency fHz.
 */
export function quarterWaveAirMm(fHz: number): number {
  return (C0 / (4 * fHz)) * 1000;
}

/**
 * PIFA empirical resonance & Chu-limit analysis (D7-s3, D7-s4, A7 ±15% disclaimer).
 * f0 ≈ c / [4 * (L1 + L2 - Ws)]  (or includes height H via clearance volume for Chu sphere).
 */
export function analyzePifa(params: {
  L1Mm: number;
  L2Mm: number;
  WsMm: number;
  HMm: number;
  clearanceMm: number;
  epsR?: number;
}): PifaAnalysis {
  const { L1Mm, L2Mm, WsMm, HMm, clearanceMm, epsR = 1.0 } = params;
  const effectivePathMm = Math.max(2, L1Mm + L2Mm - WsMm);
  const f0EstHz = C0 / (4 * (effectivePathMm * 1e-3) * Math.sqrt(epsR));
  const f0EstGhz = f0EstHz / 1e9;
  const qWave = quarterWaveAirMm(f0EstHz);

  // Effective electromagnetic volume radius: combines antenna radiator + keep-out clearance zone
  // Increasing keep-out clearance expands the available Chu sphere radius around the radiating edge.
  const effHeightMm = Math.max(1, HMm);
  const effSpanMm = Math.min(L1Mm, Math.max(4, clearanceMm * 1.5 + effHeightMm));
  const enclosingRadiusMm = 0.5 * Math.hypot(L1Mm * 0.65, L2Mm * 0.65, effSpanMm);
  const k0 = (2 * Math.PI * f0EstHz) / C0;
  const ka = k0 * (enclosingRadiusMm * 1e-3);
  const qMin = chuMinQ(ka);

  return {
    L1Mm,
    L2Mm,
    WsMm,
    HMm,
    clearanceMm,
    f0EstGhz,
    quarterWaveAirMm: qWave,
    effectivePathMm,
    enclosingRadiusMm,
    ka,
    chuMinQ: qMin,
    chuMaxFbwPct: chuMaxFbwPct(ka),
  };
}
