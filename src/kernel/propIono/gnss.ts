/**
 * GNSS Ionospheric Group Delay, Carrier Phase Advance & Dual-Frequency Ionosphere-Free Combination
 * Reference: Misra & Enge "GPS", Chapter 11 Spec §7.6 D6, §8 S6, Appendix A G-11/G-12
 */

import { C_LIGHT, FP2_COEFF } from './plasma.ts';
import { TECU } from './chapman.ts';
import { R_EARTH_KM } from './muf.ts';

// 40.30819... = f_p^2 / (2 * N_e)
export const K403 = FP2_COEFF / 2;

export const GNSS_FREQS_MHZ = {
  L1: 1575.42,
  L2: 1227.60,
  L5: 1176.45,
} as const;

export interface GnssSingleFreqResult {
  freqMhz: number;
  wavelengthM: number;
  stecTecu: number;
  codeDelayM: number;           // +40.31 * STEC / f^2 (m)
  codeDelayNs: number;          // ns
  phaseAdvanceM: number;        // -40.31 * STEC / f^2 (m)
  phaseCycles: number;          // cycles advanced (positive magnitude)
  codePhaseDivergenceM: number; // 2 * codeDelayM
  mPerTecu: number;
}

export interface IonoFreeComboResult {
  f1Mhz: number;
  f2Mhz: number;
  a1: number;
  a2: number;
  noiseAmp: number;         // sqrt(a1^2 + a2^2)
  tecuPerMeterDiff: number; // TECU per 1 m of (rho2 - rho1)
}

export interface GnssLinkEvaluation {
  vtecTecu: number;
  elevDeg: number;
  hShellKm: number;
  mappingFactor: number;
  stecTecu: number;
  f1: GnssSingleFreqResult;
  f2: GnssSingleFreqResult;
  codeDiffM: number;           // rho2 - rho1 (iono component)
  combo: IonoFreeComboResult;
  sigmaCodeM: number;
  sigmaIfM: number;
  invertedStecTecu: number;
  invertedVtecTecu: number;
  samples: Array<{
    idx: number;
    err1M: number;
    err2M: number;
    errIfM: number;
  }>;
}

/**
 * Single-layer thin-shell mapping function M(elev) at shell altitude hShellKm (default 350 km) (G-12).
 * M(el) = 1 / sqrt(1 - (a * cos(el) / (a + h_shell))^2)
 */
export function mappingThinShell(elevDeg: number, hShellKm = 350): number {
  const cosEl = Math.cos((Math.max(0, Math.min(90, elevDeg)) * Math.PI) / 180);
  const sinZ = (R_EARTH_KM * cosEl) / (R_EARTH_KM + hShellKm);
  return 1 / Math.sqrt(Math.max(1e-6, 1 - sinZ * sinZ));
}

/**
 * First-order ionospheric group delay and carrier phase advance at a single frequency.
 */
export function gnssSingleFreq(freqMhz: number, stecTecu: number): GnssSingleFreqResult {
  const fHz = Math.max(1, freqMhz) * 1e6;
  const wavelengthM = C_LIGHT / fHz;
  const mPerTecu = (K403 * TECU) / (fHz * fHz);
  const codeDelayM = mPerTecu * stecTecu;
  const codeDelayNs = (codeDelayM / C_LIGHT) * 1e9;
  const phaseAdvanceM = -codeDelayM;
  const phaseCycles = codeDelayM / wavelengthM;
  return {
    freqMhz,
    wavelengthM,
    stecTecu,
    codeDelayM,
    codeDelayNs,
    phaseAdvanceM,
    phaseCycles,
    codePhaseDivergenceM: 2 * codeDelayM,
    mPerTecu,
  };
}

/**
 * Dual-frequency ionosphere-free combination coefficients (D6-s5..s7, G-11).
 * rho_IF = a1 * rho1 + a2 * rho2, a1 = f1^2 / (f1^2 - f2^2), a2 = -f2^2 / (f1^2 - f2^2).
 */
export function ionoFreeCombo(f1Mhz: number, f2Mhz: number): IonoFreeComboResult {
  const f1 = f1Mhz * 1e6;
  const f2 = f2Mhz * 1e6;
  const denom = f1 * f1 - f2 * f2;
  const a1 = (f1 * f1) / denom;
  const a2 = -(f2 * f2) / denom;
  const noiseAmp = Math.hypot(a1, a2);
  // TEC = [f1^2 f2^2 / (K403 * (f1^2 - f2^2))] * (rho2 - rho1) / TECU
  const tecuPerMeterDiff = ((f1 * f1 * f2 * f2) / (K403 * denom)) / TECU;
  return { f1Mhz, f2Mhz, a1, a2, noiseAmp, tecuPerMeterDiff };
}

/**
 * Invert slant TEC (TECU) from dual-frequency pseudorange difference (rho2 - rho1) in meters.
 */
export function tecFromCodeDiff(
  rho1M: number,
  rho2M: number,
  f1Mhz: number = GNSS_FREQS_MHZ.L1,
  f2Mhz: number = GNSS_FREQS_MHZ.L2,
): number {
  const { tecuPerMeterDiff } = ionoFreeCombo(f1Mhz, f2Mhz);
  return tecuPerMeterDiff * (rho2M - rho1M);
}

/**
 * Deterministic seeded PRNG (Mulberry32) + Box-Muller Gaussian samples for reproducible S6 noise scatter.
 */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Full dual-frequency GNSS link evaluation with seeded noise sample scatter.
 */
export function evalGnssLink(params: {
  vtecTecu: number;
  elevDeg: number;
  hShellKm?: number;
  f1Mhz?: number;
  f2Mhz?: number;
  sigmaCodeM?: number;
  seed?: number;
  numSamples?: number;
}): GnssLinkEvaluation {
  const {
    vtecTecu,
    elevDeg,
    hShellKm = 350,
    f1Mhz = GNSS_FREQS_MHZ.L1,
    f2Mhz = GNSS_FREQS_MHZ.L2,
    sigmaCodeM = 0.3,
    seed = 202611,
    numSamples = 36,
  } = params;

  const mappingFactor = mappingThinShell(elevDeg, hShellKm);
  const stecTecu = vtecTecu * mappingFactor;
  const f1 = gnssSingleFreq(f1Mhz, stecTecu);
  const f2 = gnssSingleFreq(f2Mhz, stecTecu);
  const codeDiffM = f2.codeDelayM - f1.codeDelayM;
  const combo = ionoFreeCombo(f1Mhz, f2Mhz);
  const sigmaIfM = combo.noiseAmp * sigmaCodeM;
  const invertedStecTecu = tecFromCodeDiff(f1.codeDelayM, f2.codeDelayM, f1Mhz, f2Mhz);
  const invertedVtecTecu = invertedStecTecu / mappingFactor;

  const rand = mulberry32(seed);
  const gauss = () => {
    const u1 = Math.max(1e-9, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const samples: GnssLinkEvaluation['samples'] = [];
  for (let i = 0; i < numSamples; i++) {
    const n1 = gauss() * sigmaCodeM;
    const n2 = gauss() * sigmaCodeM;
    const err1M = f1.codeDelayM + n1;
    const err2M = f2.codeDelayM + n2;
    const errIfM = combo.a1 * err1M + combo.a2 * err2M;
    samples.push({ idx: i, err1M, err2M, errIfM });
  }

  return {
    vtecTecu,
    elevDeg,
    hShellKm,
    mappingFactor,
    stecTecu,
    f1,
    f2,
    codeDiffM,
    combo,
    sigmaCodeM,
    sigmaIfM,
    invertedStecTecu,
    invertedVtecTecu,
    samples,
  };
}
