/**
 * Faraday Rotation & Polarization Mismatch in Magnetized Ionosphere
 * Reference: Davies "Ionospheric Radio", ITU-R P.531, Chapter 11 Spec §0.1 Iron Rule #5, §8 S5, Appendix A G-10
 *
 * IRON RULE #5:
 * Polarization rotation along the path MUST be genuinely numerically integrated (>= 400 steps)
 * over the active electron density profile:
 *   Omega(s) = (K / f^2) * integral_0^s N_e(h(s')) * B_L * ds'
 */

import { C_LIGHT, E_CHARGE, EPS0, M_ELECTRON } from './plasma.ts';
import { ChapmanLayerParams, DEFAULT_NOON_LAYERS, TECU, profileNe } from './chapman.ts';
import { R_EARTH_KM } from './muf.ts';

// K = e^3 / (8 * pi^2 * eps0 * m_e^2 * c) = 23648.130... (SI: rad * m^2 * Hz^2 / T)
export const K_FARADAY =
  (E_CHARGE * E_CHARGE * E_CHARGE) /
  (8 * Math.PI * Math.PI * EPS0 * M_ELECTRON * M_ELECTRON * C_LIGHT);

export type PolType = 'linear' | 'rhcp' | 'lhcp';

export interface FaradayIntegralPoint {
  hKm: number;      // altitude from satellite down to ground
  sKm: number;      // path distance traveled from satellite (km)
  neM3: number;     // local electron density (m^-3)
  omegaRad: number; // cumulative rotation angle (rad)
  omegaDeg: number; // cumulative rotation angle (deg)
}

export interface FaradayProfileResult {
  freqMhz: number;
  bLMicroT: number;
  elevDeg: number;
  stecTecu: number;
  vtecTecu: number;
  omegaRad: number;
  omegaDeg: number;
  turns: number;
  degPerTecu: number;
  samples: FaradayIntegralPoint[];
}

export interface FaradayPlfResult {
  plf: number;
  plfDb: number;
  mismatchAngleDeg: number;
  immuneToFaraday: boolean;
}

/**
 * Direct analytical Faraday rotation from STEC (TECU) and longitudinal magnetic field B_L (uT).
 * Omega [rad] = (K_FARADAY / f^2) * (B_L * 1e-6) * (TEC * 1e16)
 */
export function faradayFromTec(
  freqMhz: number,
  stecTecu: number,
  bLMicroT: number,
): { omegaRad: number; omegaDeg: number; turns: number; degPerTecu: number } {
  const fHz = Math.max(1e-3, freqMhz) * 1e6;
  const bT = bLMicroT * 1e-6;
  const omegaRad = (K_FARADAY / (fHz * fHz)) * bT * (stecTecu * TECU);
  const omegaDeg = (omegaRad * 180) / Math.PI;
  const radPerTecu = (K_FARADAY / (fHz * fHz)) * bT * TECU;
  return {
    omegaRad,
    omegaDeg,
    turns: omegaDeg / 360,
    degPerTecu: (radPerTecu * 180) / Math.PI,
  };
}

/**
 * Path-integrated Faraday rotation from satellite altitude (hTopKm) down to ground (0 km).
 * Always performs >= 400 numerical integration steps along the active Chapman electron density profile.
 * If overrideStecTecu is provided, scales the profile shape so its slant-integrated TEC equals overrideStecTecu
 * while preserving the genuine altitude-dependent Ne(h) distribution.
 */
export function faradayProfileIntegral(params: {
  freqMhz: number;
  layers?: ChapmanLayerParams[];
  chiDeg?: number;
  overrideStecTecu?: number | null;
  bLMicroT: number;
  elevDeg?: number;
  hTopKm?: number;
  steps?: number;
}): FaradayProfileResult {
  const {
    freqMhz,
    layers = DEFAULT_NOON_LAYERS,
    chiDeg = 0,
    overrideStecTecu = null,
    bLMicroT,
    elevDeg = 90,
    hTopKm = 1000,
    steps = 480,
  } = params;

  const nSteps = Math.max(400, Math.round(steps));
  const dhKm = hTopKm / nSteps;
  const cosEl = Math.cos((Math.max(5, Math.min(90, elevDeg)) * Math.PI) / 180);

  // First pass: evaluate Ne(h) and local slant obliquity sec(zenith_at_h) from top down to ground
  const hArr = new Float64Array(nSteps + 1);
  const neArr = new Float64Array(nSteps + 1);
  const dsMArr = new Float64Array(nSteps + 1);
  const secArr = new Float64Array(nSteps + 1);

  let rawStecM2 = 0;
  let rawVtecM2 = 0;

  for (let i = 0; i <= nSteps; i++) {
    const hKm = hTopKm - i * dhKm;
    hArr[i] = hKm;
    neArr[i] = profileNe(layers, hKm, chiDeg);
    const sinChiLocal = (R_EARTH_KM * cosEl) / (R_EARTH_KM + hKm);
    const secLocal = 1 / Math.sqrt(Math.max(1e-6, 1 - sinChiLocal * sinChiLocal));
    secArr[i] = secLocal;
    if (i > 0) {
      const avgSec = 0.5 * (secArr[i - 1] + secArr[i]);
      const segDsM = dhKm * 1000 * avgSec;
      dsMArr[i] = segDsM;
      rawStecM2 += 0.5 * (neArr[i - 1] + neArr[i]) * segDsM;
      rawVtecM2 += 0.5 * (neArr[i - 1] + neArr[i]) * (dhKm * 1000);
    }
  }

  const rawStecTecu = rawStecM2 / TECU;
  const rawVtecTecu = rawVtecM2 / TECU;
  const scale =
    overrideStecTecu !== null && overrideStecTecu !== undefined && rawStecTecu > 1e-9
      ? overrideStecTecu / rawStecTecu
      : 1;

  const fHz = Math.max(1e-3, freqMhz) * 1e6;
  const coeff = (K_FARADAY / (fHz * fHz)) * (bLMicroT * 1e-6);

  const samples: FaradayIntegralPoint[] = [];
  let sKm = 0;
  let omegaRad = 0;

  // Store every sample or downsample cleanly for UI while integrating all nSteps
  const stride = Math.max(1, Math.floor(nSteps / 120));
  for (let i = 0; i <= nSteps; i++) {
    if (i > 0) {
      const nePrev = neArr[i - 1] * scale;
      const neCurr = neArr[i] * scale;
      const segDsM = dsMArr[i];
      sKm += segDsM / 1000;
      omegaRad += coeff * 0.5 * (nePrev + neCurr) * segDsM;
    }
    if (i % stride === 0 || i === nSteps) {
      samples.push({
        hKm: hArr[i],
        sKm,
        neM3: neArr[i] * scale,
        omegaRad,
        omegaDeg: (omegaRad * 180) / Math.PI,
      });
    }
  }

  const omegaDeg = (omegaRad * 180) / Math.PI;
  const stecTecu = rawStecTecu * scale;
  const vtecTecu = rawVtecTecu * scale;
  const degPerTecu = ((coeff * TECU) * 180) / Math.PI;

  return {
    freqMhz,
    bLMicroT,
    elevDeg,
    stecTecu,
    vtecTecu,
    omegaRad,
    omegaDeg,
    turns: omegaDeg / 360,
    degPerTecu,
    samples,
  };
}

/**
 * Polarization Loss Factor (PLF) after Faraday rotation omegaDeg (echoes Ch 3 §3.3).
 */
export function faradayPlf(
  omegaDeg: number,
  txPol: PolType,
  rxPol: PolType,
  txAngleDeg = 0,
  rxAngleDeg = 0,
): FaradayPlfResult {
  if (txPol === 'linear' && rxPol === 'linear') {
    const diffDeg = ((txAngleDeg + omegaDeg - rxAngleDeg) % 180 + 180) % 180;
    const minAngleDeg = Math.min(diffDeg, 180 - diffDeg);
    const c = Math.cos((minAngleDeg * Math.PI) / 180);
    const plf = c * c;
    const plfDb = plf > 1e-9 ? -10 * Math.log10(plf) : 60;
    return {
      plf,
      plfDb,
      mismatchAngleDeg: minAngleDeg,
      immuneToFaraday: false,
    };
  }
  if (txPol === 'linear' || rxPol === 'linear') {
    // Linear <-> Circular: constant 3.01 dB regardless of Faraday rotation
    return {
      plf: 0.5,
      plfDb: 10 * Math.log10(2),
      mismatchAngleDeg: 45,
      immuneToFaraday: true,
    };
  }
  if (txPol === rxPol) {
    // Same-hand circular <-> circular: 0 dB, immune to Faraday rotation
    return {
      plf: 1,
      plfDb: 0,
      mismatchAngleDeg: 0,
      immuneToFaraday: true,
    };
  }
  // Opposite-hand circular <-> circular: orthogonal
  return {
    plf: 0,
    plfDb: 60,
    mismatchAngleDeg: 90,
    immuneToFaraday: true,
  };
}

/**
 * Minimum frequency (MHz) so that linear-linear Faraday mismatch <= maxPlfDb (G-10 & C3).
 * At TEC=50 TECU, B_L=40 uT, maxPlfDb=0.5 dB -> allowed angle 19.25° -> 1186 MHz.
 */
export function minFreqForMaxPlfMhz(
  maxPlfDb: number,
  tecTecu: number,
  bLMicroT: number,
): { minFreqMhz: number; maxOmegaDeg: number } {
  const plfMin = Math.pow(10, -Math.max(1e-6, maxPlfDb) / 10);
  const maxOmegaRad = Math.acos(Math.sqrt(Math.min(1, plfMin)));
  const maxOmegaDeg = (maxOmegaRad * 180) / Math.PI;
  const fHz = Math.sqrt((K_FARADAY * Math.abs(bLMicroT) * 1e-6 * tecTecu * TECU) / maxOmegaRad);
  return {
    minFreqMhz: fHz / 1e6,
    maxOmegaDeg,
  };
}

/**
 * Frequency (MHz) at which Faraday rotation equals targetDeg (G-10: 45° -> 776 MHz, 90° -> 549 MHz).
 */
export function freqForRotationDegMhz(
  targetDeg: number,
  tecTecu: number,
  bLMicroT: number,
): number {
  const rad = (Math.max(1e-4, targetDeg) * Math.PI) / 180;
  const fHz = Math.sqrt((K_FARADAY * Math.abs(bLMicroT) * 1e-6 * tecTecu * TECU) / rad);
  return fHz / 1e6;
}
