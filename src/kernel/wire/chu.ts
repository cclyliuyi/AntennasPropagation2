/**
 * Chu-McLean Fundamental Physical Limit for Electrically Small Antennas (ESA).
 * Chapter 4 §4.6 (D7, S8, G-12, C4, W1-W3).
 */

import { C0 } from '../constants.ts';

export type ChuPolarization = 'linear' | 'circular';

/**
 * Chu-McLean lower bound on radiation quality factor Q_min (D7-s6, S8):
 * - Single-mode linear polarization: Q_min = 1/(ka)^3 + 1/(ka)
 * - Dual-mode (TE + TM) circular polarization: Q_min = 0.5 * [1/(ka)^3 + 2/(ka)]
 */
export function chuQmin(ka: number, pol: ChuPolarization = 'linear'): number {
  const safeKa = Math.max(1e-4, ka);
  if (pol === 'circular') {
    return 0.5 * (1 / (safeKa * safeKa * safeKa) + 2 / safeKa);
  }
  return 1 / (safeKa * safeKa * safeKa) + 1 / safeKa;
}

/**
 * Maximum achievable fractional bandwidth (as a fraction, multiply by 100 for %) at given VSWR s:
 *   FBW_max = (s - 1) / (eta_rad * Q_min * sqrt(s))
 * For VSWR <= 2: (2 - 1) / sqrt(2) = 1 / sqrt(2).
 */
export function chuFbwMax(
  ka: number,
  etaRad = 1.0,
  vswr = 2.0,
  pol: ChuPolarization = 'linear',
): number {
  const qMin = chuQmin(ka, pol);
  const safeEta = Math.max(1e-4, Math.min(1, etaRad));
  const safeS = Math.max(1.01, vswr);
  return (safeS - 1) / (safeEta * qMin * Math.sqrt(safeS));
}

/**
 * Compute electrical size ka = k * a_s from maximum physical dimension (diameter 2*a_s, meters) and frequency (MHz).
 */
export function kaFromMaxDim(maxDimM: number, freqMhz: number): number {
  const radiusM = 0.5 * Math.max(0, maxDimM);
  const lambdaM = C0 / (Math.max(1e-6, freqMhz) * 1e6);
  return (2 * Math.PI * radiusM) / lambdaM;
}

export interface ChuEvaluation {
  ka: number;
  pol: ChuPolarization;
  etaRad: number;
  vswr: number;
  qMinLossless: number;
  qEffective: number; // eta_rad * Q_min
  fbwMaxLosslessPct: number;
  fbwMaxWithEtaPct: number;
  bwEffProductPct: number; // FBW * eta_rad (invariant to ohmic loss!)
}

export function evaluateChuLimit(params: {
  ka: number;
  pol?: ChuPolarization;
  etaRad?: number;
  vswr?: number;
}): ChuEvaluation {
  const { ka, pol = 'linear', etaRad = 1, vswr = 2 } = params;
  const qMinLossless = chuQmin(ka, pol);
  const safeEta = Math.max(0.01, Math.min(1, etaRad));
  const qEffective = safeEta * qMinLossless;
  const fbwMaxLosslessPct = chuFbwMax(ka, 1, vswr, pol) * 100;
  const fbwMaxWithEtaPct = chuFbwMax(ka, safeEta, vswr, pol) * 100;
  return {
    ka,
    pol,
    etaRad: safeEta,
    vswr,
    qMinLossless,
    qEffective,
    fbwMaxLosslessPct,
    fbwMaxWithEtaPct,
    bwEffProductPct: fbwMaxLosslessPct,
  };
}

/**
 * Evaluate whether a target (ka, targetFbwPct) violates the lossless (or current-eta) Chu limit,
 * and return the maximum physically allowed radiation efficiency to reach targetFbwPct.
 */
export function checkChuPoint(params: {
  ka: number;
  targetFbwPct: number;
  etaRad?: number;
  vswr?: number;
  pol?: ChuPolarization;
}): {
  violatesLossless: boolean;
  violatesCurrentEta: boolean;
  losslessMaxFbwPct: number;
  currentEtaMaxFbwPct: number;
  maxFeasibleEta: number; // <= 1; if violatesLossless, < 1
  qRequired: number;
  qMinLossless: number;
} {
  const { ka, targetFbwPct, etaRad = 1, vswr = 2, pol = 'linear' } = params;
  const qMinLossless = chuQmin(ka, pol);
  const losslessMaxFbwPct = chuFbwMax(ka, 1, vswr, pol) * 100;
  const currentEtaMaxFbwPct = chuFbwMax(ka, etaRad, vswr, pol) * 100;
  const targetFrac = Math.max(1e-6, targetFbwPct / 100);
  const qRequired = (vswr - 1) / (targetFrac * Math.sqrt(vswr));
  const maxFeasibleEta = Math.min(1, qRequired / qMinLossless);

  return {
    violatesLossless: targetFbwPct > losslessMaxFbwPct + 1e-9,
    violatesCurrentEta: targetFbwPct > currentEtaMaxFbwPct + 1e-9,
    losslessMaxFbwPct,
    currentEtaMaxFbwPct,
    maxFeasibleEta,
    qRequired,
    qMinLossless,
  };
}

export interface ChuReferenceAntenna {
  id: string;
  name: string;
  ka: number;
  fbwPct: number;
  etaTypical: number;
  note: string;
}

/**
 * Four illustrative reference points for S8 (labeled "典型量级，示意").
 */
export const CHU_REFERENCE_ANTENNAS: ChuReferenceAntenna[] = [
  {
    id: 'ceramic_chip',
    name: '陶瓷片式天线 (2.4 GHz)',
    ka: 0.28,
    fbwPct: 3.5,
    etaTypical: 0.45,
    note: '尺寸 ~5.5 mm，借助介质加载与适度损耗覆盖 ISM 频段',
  },
  {
    id: 'phone_pifa',
    name: '手机 PIFA (低频段)',
    ka: 0.55,
    fbwPct: 8.0,
    etaTypical: 0.65,
    note: '借助主板地平面增大有效包围球半径',
  },
  {
    id: 'am_ferrite',
    name: '中波磁棒天线 (1 MHz)',
    ka: 0.06,
    fbwPct: 0.9,
    etaTypical: 0.015,
    note: '极度电小，高 Q 窄带接收，靠低辐射效率换取尺寸',
  },
  {
    id: 'qwave_mono',
    name: 'λ/4 单极子 (标准谐振)',
    ka: 1.57,
    fbwPct: 12.0,
    etaTypical: 0.95,
    note: '已超过电小边界 (ka > 1)，效率与带宽从容兼得',
  },
];
