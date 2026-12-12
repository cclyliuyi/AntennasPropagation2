/**
 * Antenna Gain Measurement Methods & Uncertainty Synthesis (Spec §8.5, D7-s5~s7, G-14, P9).
 *   - Gain Comparison Method (Standard Gain Horn)
 *   - Three-Antenna Method (Friis 3-equation inverse)
 *   - Mismatch Loss Correction
 */

import { C0 } from '../constants.ts';
import { rssUncertaintyBudget, UncertaintyTerm } from './range.ts';

export function freeSpacePathLossDb(freqGhz: number, rangeM: number): number {
  const lambda = C0 / (freqGhz * 1e9);
  return 20 * Math.log10((4 * Math.PI * rangeM) / lambda);
}

/**
 * Port mismatch loss in dB (>= 0): -10 log10(1 - |Gamma|^2).
 */
export function mismatchLossDb(gammaMag: number): number {
  const g2 = Math.min(0.999999, gammaMag * gammaMag);
  return -10 * Math.log10(1 - g2);
}

/**
 * Gain Comparison Method (Spec D7-s5, G-14):
 *   G_AUT = G_SGH + (P_AUT - P_SGH) + optional mismatch correction
 */
export function gainComparison(params: {
  gSghDbi: number;
  deltaPDb: number; // P_AUT - P_SGH in dB
  gammaAutMag?: number;
  gammaSghMag?: number;
  applyMismatchCorrection?: boolean;
  uTerms?: UncertaintyTerm[];
}): {
  gainDbi: number;
  mismatchCorrDb: number;
  uncertaintyDb: number;
  expandedK2Db: number;
} {
  const {
    gSghDbi,
    deltaPDb,
    gammaAutMag = 0,
    gammaSghMag = 0,
    applyMismatchCorrection = false,
    uTerms = [
      { id: 'sgh', label: '标准喇叭定标', sigmaDb: 0.25 },
      { id: 'mismatch', label: '端口失配', sigmaDb: 0.12 },
      { id: 'range', label: '有限距离与锥削', sigmaDb: 0.1 },
      { id: 'refl', label: '暗室静区波纹', sigmaDb: 0.09 },
      { id: 'align', label: '对准与极化', sigmaDb: 0.08 },
      { id: 'repeat', label: '电缆与接头重复性', sigmaDb: 0.07 },
    ],
  } = params;

  const mismatchCorrDb = applyMismatchCorrection
    ? mismatchLossDb(gammaAutMag) - mismatchLossDb(gammaSghMag)
    : 0;
  const gainDbi = gSghDbi + deltaPDb + mismatchCorrDb;
  const budget = rssUncertaintyBudget(uTerms);

  return {
    gainDbi,
    mismatchCorrDb,
    uncertaintyDb: budget.combinedDb,
    expandedK2Db: budget.expandedK2Db,
  };
}

/**
 * Three-Antenna Gain Measurement Method (Spec D7-s6, G-14, P9):
 *   G_A + G_B = S21_AB + FSPL
 *   G_A + G_C = S21_AC + FSPL
 *   G_B + G_C = S21_BC + FSPL
 */
export function threeAntennaGain(params: {
  sAbDb: number;
  sAcDb: number;
  sBcDb: number;
  freqGhz: number;
  rangeM: number;
  uTerms?: UncertaintyTerm[];
}): {
  fsplDb: number;
  gADbi: number;
  gBDbi: number;
  gCDbi: number;
  uncertaintyDb: number;
  expandedK2Db: number;
} {
  const {
    sAbDb,
    sAcDb,
    sBcDb,
    freqGhz,
    rangeM,
    uTerms = [
      { id: 'vna', label: 'VNA S21 幅度精度', sigmaDb: 0.15 },
      { id: 'mismatch', label: '三组端口失配', sigmaDb: 0.14 },
      { id: 'dist', label: '测试距离测距误差', sigmaDb: 0.08 },
      { id: 'refl', label: '暗室静区波纹', sigmaDb: 0.09 },
      { id: 'align', label: '三次拆装对准重复性', sigmaDb: 0.12 },
    ],
  } = params;

  const fsplDb = freeSpacePathLossDb(freqGhz, rangeM);
  const gADbi = 0.5 * (sAbDb + sAcDb - sBcDb + fsplDb);
  const gBDbi = 0.5 * (sAbDb + sBcDb - sAcDb + fsplDb);
  const gCDbi = 0.5 * (sAcDb + sBcDb - sAbDb + fsplDb);
  const budget = rssUncertaintyBudget(uTerms);

  return {
    fsplDb,
    gADbi,
    gBDbi,
    gCDbi,
    uncertaintyDb: budget.combinedDb,
    expandedK2Db: budget.expandedK2Db,
  };
}
