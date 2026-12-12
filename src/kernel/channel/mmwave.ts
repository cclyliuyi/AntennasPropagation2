/**
 * Chapter 12 mmWave / THz Equal-Aperture Scaling & Human Body Blockage
 * Reference: Spec §8 S7 Tab 1, §9.1, Appendix A G-11
 * Strictly reuses propGround (FSPL, Fresnel, Knife-Edge) and propAtmo (Gas, Rain) kernels (Iron Rule #5).
 */

import { C0 } from '../constants.ts';
import { propFsplDb } from '../propGround/fspl.ts';
import { fresnelRadiusM } from '../propGround/fresnelzone.ts';
import { knifeEdgeLossDb, nuFromGeometry } from '../propGround/knifeedge.ts';
import { specificGas } from '../propAtmo/gas.ts';
import { specificRain, type RainPolarization } from '../propAtmo/rain.ts';

export type ApertureCompareMode = 'iso_both' | 'one_fixed' | 'both_fixed';

/**
 * Ideal uniform aperture gain G = 4 * pi * A / lambda^2 (dBi) and approximate HPBW (deg) for square side sqrt(A).
 */
export function apertureGainDbi(areaM2: number, freqHz: number, efficiency = 1.0): {
  gainDbi: number;
  hpbwDeg: number;
  lambdaM: number;
} {
  const lambdaM = C0 / Math.max(1, freqHz);
  const gLin = (4 * Math.PI * Math.max(1e-9, areaM2) * efficiency) / (lambdaM * lambdaM);
  const gainDbi = 10 * Math.log10(Math.max(1e-12, gLin));
  const sideM = Math.sqrt(Math.max(1e-9, areaM2));
  const hpbwDeg = Math.min(180, (50.8 * lambdaM) / sideM); // 0.886 rad = 50.8 deg for uniform square aperture
  return { gainDbi, hpbwDeg, lambdaM };
}

export interface MmwaveLinkResult {
  freqGhz: number;
  distM: number;
  fsplDb: number;
  apertureGainDbi: number;
  hpbwDeg: number;
  netLossDb: number;
  gasLossDb: number;
  rainLossDb: number;
  totalWithAtmoDb: number;
}

/**
 * Evaluate free-space net path loss under 3 comparison modes (M8 counterexample, G-11):
 * - 'iso_both': FSPL (+20 dB/decade in f)
 * - 'one_fixed': FSPL - G_aperture (frequency-independent!)
 * - 'both_fixed': FSPL - 2 * G_aperture (-20 dB/decade in f, improves with frequency!)
 * Plus optional Chapter 10 ITU-R P.676 gaseous + P.838 rain attenuation.
 */
export function evaluateMmwaveScaling(params: {
  freqGhz: number;
  distM: number;
  mode: ApertureCompareMode;
  apertureAreaM2: number;
  rainRateMmH?: number;
  rainPol?: RainPolarization;
  rhoWaterGm3?: number;
}): MmwaveLinkResult {
  const {
    freqGhz,
    distM,
    mode,
    apertureAreaM2,
    rainRateMmH = 0,
    rainPol = 'H',
    rhoWaterGm3 = 7.5,
  } = params;
  const freqHz = freqGhz * 1e9;
  const fsplDb = propFsplDb(freqHz, distM);
  const { gainDbi, hpbwDeg } = apertureGainDbi(apertureAreaM2, freqHz, 1.0);

  let netLossDb = fsplDb;
  if (mode === 'one_fixed') netLossDb = fsplDb - gainDbi;
  else if (mode === 'both_fixed') netLossDb = fsplDb - 2 * gainDbi;

  const distKm = distM / 1000;
  const gas = specificGas(freqGhz, 1013.25, 288.15, rhoWaterGm3);
  const gasLossDb = gas.total * distKm;
  const rainLossDb = rainRateMmH > 0 ? specificRain(freqGhz, rainRateMmH, rainPol, 0) * distKm : 0;

  return {
    freqGhz,
    distM,
    fsplDb,
    apertureGainDbi: gainDbi,
    hpbwDeg,
    netLossDb,
    gasLossDb,
    rainLossDb,
    totalWithAtmoDb: netLossDb + gasLossDb + rainLossDb,
  };
}

export interface BodyBlockageResult {
  nu: number;
  lossDb: number;
  r1M: number;
  lambdaM: number;
  model: 'single_knife_edge';
}

/**
 * Human body blockage via Chapter 9 exact single knife-edge diffraction (G-11, A6).
 * Obstacle of half-width hM blocks the LoS at distances d1M (from BS) and d2M (from UE).
 */
export function bodyBlockageKnifeEdge(
  freqGhz: number,
  d1M: number,
  d2M: number,
  halfWidthM = 0.25,
): BodyBlockageResult {
  const lambdaM = C0 / (Math.max(0.01, freqGhz) * 1e9);
  const r1M = fresnelRadiusM(1, lambdaM, d1M, d2M);
  const nu = nuFromGeometry(halfWidthM, d1M, d2M, lambdaM);
  const lossDb = knifeEdgeLossDb(nu);
  return {
    nu,
    lossDb,
    r1M,
    lambdaM,
    model: 'single_knife_edge',
  };
}
