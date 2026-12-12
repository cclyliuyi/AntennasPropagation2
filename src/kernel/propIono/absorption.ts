/**
 * D-Layer Collisional Absorption & Diurnal MUF / FOT / LUF Frequency Window
 * Reference: Davies "Ionospheric Radio", Chapter 11 Spec §7.4 D4, §8 S4, §9.1–9.2, Appendix A G-08/G-09
 */

import { E_CHARGE, EPS0, M_ELECTRON, C_LIGHT } from './plasma';
import { SEASON_DECL_DEG, diurnalFoF2Mhz, solarZenithDeg, type SeasonId } from './chapman';
import { dLayerCrossing, mirrorGeometry } from './muf';

// Physical non-deviative absorption coefficient constant: e^2 / (2 * eps0 * m_e * c) = 5.308018e-6 Np/m
export const KAPPA_NP_COEFF = (E_CHARGE * E_CHARGE) / (2 * EPS0 * M_ELECTRON * C_LIGHT);
// dB/km constant: KAPPA_NP_COEFF * (20 / ln 10) * 1000 = 4.610486e-2 dB/km
export const KAPPA_DB_KM_COEFF = KAPPA_NP_COEFF * (20 / Math.LN10) * 1000;

/**
 * Physical non-deviative absorption coefficient kappa (D4-s2, G-08).
 * Valid for X << 1 (D layer in HF band).
 */
export function physicalAbsorptionKappa(
  neM3: number,
  nuPerS: number,
  freqMhz: number,
): { kappaNpPerM: number; kappaDbPerKm: number } {
  const omega = 2 * Math.PI * Math.max(1e-6, freqMhz) * 1e6;
  const factor = (neM3 * nuPerS) / (omega * omega + nuPerS * nuPerS);
  return {
    kappaNpPerM: KAPPA_NP_COEFF * factor,
    kappaDbPerKm: KAPPA_DB_KM_COEFF * factor,
  };
}

export interface TeachingAbsorptionParams {
  freqMhz: number;
  chiDeg: number;
  elevDeg: number;
  A0?: number;     // default 430 dB*MHz^2 (teaching parameter, NOT ITU-R P.533 forecast)
  fHMhz?: number;  // default 1.4 MHz
  hops?: number;   // default 1
}

/**
 * Teaching D-layer absorption loss per hop (D4-s5, G-08):
 * L_abs = A0 * (cos chi)^0.75 * sec(phi_D) / (f + f_H)^2   (chi >= 90° -> 0 dB)
 */
export function teachingAbsorptionDb(params: TeachingAbsorptionParams): {
  lossDb: number;
  secPhiD: number;
  phiDDeg: number;
} {
  const { freqMhz, chiDeg, elevDeg, A0 = 430, fHMhz = 1.4, hops = 1 } = params;
  const { phiDDeg, secPhiD } = dLayerCrossing(elevDeg, 80);
  if (chiDeg >= 90) {
    return { lossDb: 0, secPhiD, phiDDeg };
  }
  const cosChi = Math.max(0, Math.cos((chiDeg * Math.PI) / 180));
  const denom = Math.pow(Math.max(0.05, freqMhz) + fHMhz, 2);
  const perHop = (A0 * Math.pow(cosChi, 0.75) * secPhiD) / denom;
  return {
    lossDb: perHop * Math.max(1, hops),
    secPhiD,
    phiDDeg,
  };
}

/**
 * Analytical Lowest Usable Frequency (LUF) where teaching D-layer absorption equals Lmax (Spec §8 S4, G-09):
 * LUF = max(0, sqrt(A0 * (cos chi)^0.75 * sec(phi_D) * hops / Lmax) - f_H)
 */
export function lufFromTeachingModel(params: {
  chiDeg: number;
  elevDeg: number;
  LmaxDb?: number;
  A0?: number;
  fHMhz?: number;
  hops?: number;
}): number {
  const { chiDeg, elevDeg, LmaxDb = 20, A0 = 430, fHMhz = 1.4, hops = 1 } = params;
  if (chiDeg >= 90 || LmaxDb <= 0) return 0;
  const cosChi = Math.max(0, Math.cos((chiDeg * Math.PI) / 180));
  const { secPhiD } = dLayerCrossing(elevDeg, 80);
  const raw = Math.sqrt((A0 * Math.pow(cosChi, 0.75) * secPhiD * Math.max(1, hops)) / LmaxDb) - fHMhz;
  return Math.max(0, raw);
}

export interface DiurnalWindowConfig {
  distanceKm: number;
  hVirtKm?: number;
  latDeg?: number;
  season?: SeasonId;
  fdMhz?: number;
  fnMhz?: number;
  activity?: number;
  A0?: number;
  LmaxDb?: number;
  fHMhz?: number;
}

export interface DiurnalWindowPoint {
  tH: number;
  chiDeg: number;
  foF2Mhz: number;
  mufMhz: number;
  fotMhz: number;
  lufMhz: number;
  windowWidthMhz: number;
  elevDeg: number;
  secPhi0: number;
  hops: number;
}

/**
 * Evaluate illustrative 24-hour MUF / FOT / LUF frequency window at time tH (G-09).
 */
export function evalDiurnalWindowAt(tH: number, cfg: DiurnalWindowConfig): DiurnalWindowPoint {
  const {
    distanceKm,
    hVirtKm = 300,
    latDeg = 30,
    season = 'equinox',
    fdMhz = 9.0,
    fnMhz = 4.0,
    activity = 0.5,
    A0 = 430,
    LmaxDb = 20,
    fHMhz = 1.4,
  } = cfg;

  const declDeg = SEASON_DECL_DEG[season];
  const chiDeg = solarZenithDeg(latDeg, declDeg, tH);
  const f2ActScale = activity <= 0.5 ? 0.4 + (activity / 0.5) * 0.6 : 1.0 + ((activity - 0.5) / 0.5) * 1.0;
  const foF2Mhz = diurnalFoF2Mhz(tH, fdMhz, fnMhz) * Math.sqrt(f2ActScale);

  const geom = mirrorGeometry(distanceKm, hVirtKm);
  const mufMhz = foF2Mhz * geom.secPhi0;
  const fotMhz = 0.85 * mufMhz;
  const lufMhz = lufFromTeachingModel({
    chiDeg,
    elevDeg: geom.elevDeg,
    LmaxDb,
    A0,
    fHMhz,
    hops: geom.hopsNeeded,
  });

  return {
    tH,
    chiDeg,
    foF2Mhz,
    mufMhz,
    fotMhz,
    lufMhz,
    windowWidthMhz: Math.max(0, mufMhz - lufMhz),
    elevDeg: geom.elevDeg,
    secPhi0: geom.secPhi0,
    hops: geom.hopsNeeded,
  };
}

/**
 * Compute full 24-hour window series and find usable hours [start, end] for a fixed workFreqMhz (G-09).
 */
export function computeDiurnalWindowSeries(
  cfg: DiurnalWindowConfig,
  workFreqMhz: number,
  stepH = 0.25,
): {
  series: DiurnalWindowPoint[];
  usableIntervals: Array<[number, number]>;
  usableTotalH: number;
} {
  const series: DiurnalWindowPoint[] = [];
  const n = Math.round(24 / stepH);
  for (let i = 0; i <= n; i++) {
    series.push(evalDiurnalWindowAt(i * stepH, cfg));
  }

  const usableIntervals: Array<[number, number]> = [];
  let inSpan = false;
  let spanStart = 0;
  let usableTotalH = 0;

  for (let i = 0; i < series.length; i++) {
    const pt = series[i];
    const ok = workFreqMhz >= pt.lufMhz && workFreqMhz <= pt.mufMhz;
    if (ok && !inSpan) {
      inSpan = true;
      spanStart = pt.tH;
    } else if (!ok && inSpan) {
      inSpan = false;
      const spanEnd = pt.tH;
      usableIntervals.push([spanStart, spanEnd]);
      usableTotalH += spanEnd - spanStart;
    }
  }
  if (inSpan) {
    usableIntervals.push([spanStart, 24]);
    usableTotalH += 24 - spanStart;
  }

  return { series, usableIntervals, usableTotalH };
}

/**
 * Recommend highest available frequency from candidate list that satisfies LUF <= f <= FOT
 * (falling back to <= MUF if none below FOT). Matches Gate G3 (18 / 14 / 7 / 10 MHz).
 */
export function recommendFreqFromList(
  pt: DiurnalWindowPoint,
  candidatesMhz: number[],
): { recommendedMhz: number | null; status: 'fot' | 'muf_margin' | 'none' } {
  const sorted = [...candidatesMhz].sort((a, b) => b - a);
  for (const f of sorted) {
    if (f >= pt.lufMhz && f <= pt.fotMhz) {
      return { recommendedMhz: f, status: 'fot' };
    }
  }
  for (const f of sorted) {
    if (f >= pt.lufMhz && f <= pt.mufMhz) {
      return { recommendedMhz: f, status: 'muf_margin' };
    }
  }
  return { recommendedMhz: null, status: 'none' };
}
