/**
 * Chapter 12 Doubly-Selective Tapped-Delay-Line (TDL) Time-Frequency Channel H(t, f)
 * Reference: Spec §8 S5, §9.1
 * Uses exact taps from pdp.ts and independent Clarke SoS processes from doppler.ts (Iron Rule #2).
 */

import { type DelayTap, computeDelayStats } from './pdp.ts';
import { coherenceTimeS, createSosOscillators, evalSosAt } from './doppler.ts';

export type QuadrantId = 'flat_slow' | 'selective_slow' | 'flat_fast' | 'selective_fast';

export interface SystemPreset {
  id: string;
  name: string;
  shortName: string;
  signalBwHz: number;
  subcarrierBwHz?: number;
  slotDurationS: number;
  symbolDurationS?: number;
  typicalScene: string;
  defaultVkmh: number;
  defaultFreqGhz: number;
  defaultRmsNs: number;
}

export const CHANNEL_SYSTEM_PRESETS: SystemPreset[] = [
  {
    id: 'nbiot',
    name: '窄带物联网 (NB-IoT)',
    shortName: 'NB-IoT',
    signalBwHz: 180e3,
    subcarrierBwHz: 15e3,
    slotDurationS: 1e-3,
    symbolDurationS: 66.7e-6,
    typicalScene: '静止，城区',
    defaultVkmh: 3,
    defaultFreqGhz: 0.9,
    defaultRmsNs: 991,
  },
  {
    id: 'gsm',
    name: '第二代蜂窝 (2G 时分)',
    shortName: '2G GSM',
    signalBwHz: 200e3,
    slotDurationS: 0.577e-3,
    typicalScene: '车载，城区',
    defaultVkmh: 60,
    defaultFreqGhz: 0.9,
    defaultRmsNs: 991,
  },
  {
    id: 'lte',
    name: '第四代蜂窝 (4G LTE)',
    shortName: '4G LTE',
    signalBwHz: 20e6,
    subcarrierBwHz: 15e3,
    slotDurationS: 1e-3,
    symbolDurationS: 66.7e-6,
    typicalScene: '车载',
    defaultVkmh: 60,
    defaultFreqGhz: 2.1,
    defaultRmsNs: 357,
  },
  {
    id: 'nr_mid',
    name: '第五代中频段 (5G Sub-6)',
    shortName: '5G 中频',
    signalBwHz: 100e6,
    subcarrierBwHz: 30e3,
    slotDurationS: 0.5e-3,
    symbolDurationS: 33.3e-6,
    typicalScene: '车载 / 高铁',
    defaultVkmh: 120,
    defaultFreqGhz: 3.5,
    defaultRmsNs: 357,
  },
  {
    id: 'nr_mmwave',
    name: '第五代毫米波 (5G mmWave)',
    shortName: '5G 毫米波',
    signalBwHz: 400e6,
    subcarrierBwHz: 120e3,
    slotDurationS: 0.125e-3,
    symbolDurationS: 8.33e-6,
    typicalScene: '步行热点',
    defaultVkmh: 5,
    defaultFreqGhz: 28,
    defaultRmsNs: 50,
  },
  {
    id: 'wifi',
    name: '无线局域网 (Wi-Fi)',
    shortName: 'Wi-Fi',
    signalBwHz: 80e6,
    subcarrierBwHz: 78.125e3,
    slotDurationS: 2e-3,
    symbolDurationS: 12.8e-6,
    typicalScene: '室内，步行',
    defaultVkmh: 3,
    defaultFreqGhz: 5.2,
    defaultRmsNs: 50,
  },
];

export interface QuadrantResult {
  bwRatio: number;
  timeRatio: number;
  quadrant: QuadrantId;
  label: string;
  isSelective: boolean;
  isFast: boolean;
  diversityAvailable: Array<'space' | 'frequency' | 'time' | 'polarization'>;
}

/**
 * Classify a signal (B_sig, T_frame) against channel scales (B_c, T_c) into the 4 quadrants.
 */
export function classifyChannelQuadrant(
  signalBwHz: number,
  frameDurationS: number,
  bcHalfHz: number,
  tcS: number,
): QuadrantResult {
  const bwRatio = Number.isFinite(bcHalfHz) && bcHalfHz > 0 ? signalBwHz / bcHalfHz : 0;
  const timeRatio = Number.isFinite(tcS) && tcS > 0 ? frameDurationS / tcS : 0;
  const isSelective = bwRatio >= 1;
  const isFast = timeRatio >= 1;

  let quadrant: QuadrantId = 'flat_slow';
  let label = '平坦 · 慢衰落';
  if (isSelective && !isFast) {
    quadrant = 'selective_slow';
    label = '频率选择性 · 慢衰落';
  } else if (!isSelective && isFast) {
    quadrant = 'flat_fast';
    label = '平坦 · 快衰落';
  } else if (isSelective && isFast) {
    quadrant = 'selective_fast';
    label = '频率选择性 · 快衰落（双选）';
  }

  const diversityAvailable: Array<'space' | 'frequency' | 'time' | 'polarization'> = [
    'space',
    'polarization',
  ];
  if (isSelective) diversityAvailable.push('frequency');
  if (isFast) diversityAvailable.push('time');

  return { bwRatio, timeRatio, quadrant, label, isSelective, isFast, diversityAvailable };
}

/**
 * Generate synthetic exponentially-decaying taps calibrated to a requested RMS delay spread (ns).
 */
export function buildTapsForRmsNs(targetRmsNs: number, nTaps = 8): DelayTap[] {
  const tauScale = Math.max(5, targetRmsNs);
  const taps: DelayTap[] = [];
  for (let k = 0; k < nTaps; k++) {
    const tauNs = k * tauScale * 0.65;
    const pLin = Math.exp(-tauNs / tauScale);
    taps.push({ tauNs, pDb: 10 * Math.log10(Math.max(1e-6, pLin)) });
  }
  // Exact scale adjustment so resulting sigma_tau matches targetRmsNs within 0.1%
  const actual = computeDelayStats(taps).rmsDelayNs;
  if (actual > 1e-6) {
    const factor = targetRmsNs / actual;
    for (const t of taps) t.tauNs *= factor;
  }
  return taps;
}

export interface TimeFreqGridResult {
  nT: number;
  nF: number;
  tGridS: Float64Array;
  fGridHz: Float64Array;
  magDb: Float32Array; // Row-major [it * nF + if]
  hRe: Float32Array;
  hIm: Float32Array;
  bcHalfHz: number;
  tcS: number;
  rmsDelayNs: number;
}

/**
 * Generate doubly-selective 2D time-frequency channel grid H(t, f) = sum_k sqrt(P_k) * g_k(t) * exp(-j*2*pi*f*tau_k).
 * Each tap k uses an independent seeded Clarke SoS process g_k(t) (Iron Rules #1 & #2).
 */
export function generateTimeFreqChannel(params: {
  taps: DelayTap[];
  fmHz: number;
  tSpanS: number;
  fSpanHz: number;
  nT?: number;
  nF?: number;
  seed?: number;
  nSinPerTap?: number;
}): TimeFreqGridResult {
  const {
    taps,
    fmHz,
    tSpanS,
    fSpanHz,
    nT = 128,
    nF = 128,
    seed = 7,
    nSinPerTap = 24,
  } = params;

  const stats = computeDelayStats(taps);
  const tcS = coherenceTimeS(Math.max(0.1, fmHz), 'geom');
  const sumP = Math.max(1e-12, stats.totalPowerLin);
  const amps = taps.map((t) => Math.sqrt(Math.pow(10, t.pDb / 10) / sumP));
  const tausS = taps.map((t) => t.tauNs * 1e-9);

  const oscs = taps.map((_, k) =>
    createSosOscillators({
      seed: seed + k * 1009 + 17,
      nSin: nSinPerTap,
      fmHz: Math.max(0.1, fmHz),
    }),
  );

  const tGridS = new Float64Array(nT);
  const fGridHz = new Float64Array(nF);
  for (let it = 0; it < nT; it++) tGridS[it] = (tSpanS * it) / Math.max(1, nT - 1);
  for (let jf = 0; jf < nF; jf++) fGridHz[jf] = -0.5 * fSpanHz + (fSpanHz * jf) / Math.max(1, nF - 1);

  // Precompute tap phase rotations exp(-j*2*pi*f*tau_k) for speed: [k][jf]
  const nK = taps.length;
  const cosFTau = new Float64Array(nK * nF);
  const sinFTau = new Float64Array(nK * nF);
  for (let k = 0; k < nK; k++) {
    const twoPiTau = 2 * Math.PI * tausS[k];
    const base = k * nF;
    for (let jf = 0; jf < nF; jf++) {
      const ang = -twoPiTau * fGridHz[jf];
      cosFTau[base + jf] = Math.cos(ang);
      sinFTau[base + jf] = Math.sin(ang);
    }
  }

  const hRe = new Float32Array(nT * nF);
  const hIm = new Float32Array(nT * nF);
  const magDb = new Float32Array(nT * nF);

  const gkRe = new Float64Array(nK);
  const gkIm = new Float64Array(nK);

  for (let it = 0; it < nT; it++) {
    const t = tGridS[it];
    for (let k = 0; k < nK; k++) {
      const g = evalSosAt(oscs[k], t);
      gkRe[k] = amps[k] * g.re;
      gkIm[k] = amps[k] * g.im;
    }
    const rowOff = it * nF;
    for (let jf = 0; jf < nF; jf++) {
      let re = 0;
      let im = 0;
      for (let k = 0; k < nK; k++) {
        const idx = k * nF + jf;
        const c = cosFTau[idx];
        const s = sinFTau[idx];
        re += gkRe[k] * c - gkIm[k] * s;
        im += gkRe[k] * s + gkIm[k] * c;
      }
      hRe[rowOff + jf] = re;
      hIm[rowOff + jf] = im;
      const p = re * re + im * im;
      magDb[rowOff + jf] = p > 1e-10 ? 10 * Math.log10(p) : -50;
    }
  }

  return {
    nT,
    nF,
    tGridS,
    fGridHz,
    magDb,
    hRe,
    hIm,
    bcHalfHz: stats.bcHalfHz,
    tcS,
    rmsDelayNs: stats.rmsDelayNs,
  };
}

/**
 * Measure 1D empirical half-width (corr drops to 0.5) along time & frequency slices of H(t, f)
 * for automated S5 verification (Spec §8 S5 acceptance).
 */
export function measure2dCoherenceHalfWidths(grid: TimeFreqGridResult): {
  timeHalfWidthS: number;
  freqHalfWidthHz: number;
} {
  const { nT, nF, hRe, hIm, tGridS, fGridHz } = grid;
  const dt = nT > 1 ? tGridS[1] - tGridS[0] : 0;
  const df = nF > 1 ? fGridHz[1] - fGridHz[0] : 0;

  // Average power
  let p0 = 0;
  for (let i = 0; i < hRe.length; i++) p0 += hRe[i] * hRe[i] + hIm[i] * hIm[i];
  p0 /= Math.max(1, hRe.length);

  // Time correlation averaged over all frequency bins
  let timeHalfWidthS = (nT - 1) * dt;
  let prevCorr = 1;
  for (let lag = 1; lag < Math.floor(nT / 2); lag++) {
    let reSum = 0;
    let imSum = 0;
    let cnt = 0;
    for (let it = 0; it < nT - lag; it++) {
      const r0 = it * nF;
      const r1 = (it + lag) * nF;
      for (let jf = 0; jf < nF; jf++) {
        reSum += hRe[r0 + jf] * hRe[r1 + jf] + hIm[r0 + jf] * hIm[r1 + jf];
        imSum += hIm[r0 + jf] * hRe[r1 + jf] - hRe[r0 + jf] * hIm[r1 + jf];
        cnt++;
      }
    }
    const corr = Math.hypot(reSum, imSum) / Math.max(1e-12, cnt * p0);
    if (corr <= 0.5) {
      const frac = (0.5 - prevCorr) / Math.min(-1e-9, corr - prevCorr);
      timeHalfWidthS = (lag - 1 + frac) * dt;
      break;
    }
    prevCorr = corr;
  }

  // Frequency correlation averaged over all time bins
  let freqHalfWidthHz = (nF - 1) * df;
  prevCorr = 1;
  for (let lag = 1; lag < Math.floor(nF / 2); lag++) {
    let reSum = 0;
    let imSum = 0;
    let cnt = 0;
    for (let it = 0; it < nT; it++) {
      const row = it * nF;
      for (let jf = 0; jf < nF - lag; jf++) {
        reSum += hRe[row + jf] * hRe[row + jf + lag] + hIm[row + jf] * hIm[row + jf + lag];
        imSum += hIm[row + jf] * hRe[row + jf + lag] - hRe[row + jf] * hIm[row + jf + lag];
        cnt++;
      }
    }
    const corr = Math.hypot(reSum, imSum) / Math.max(1e-12, cnt * p0);
    if (corr <= 0.5) {
      const frac = (0.5 - prevCorr) / Math.min(-1e-9, corr - prevCorr);
      freqHalfWidthHz = (lag - 1 + frac) * df;
      break;
    }
    prevCorr = corr;
  }

  return { timeHalfWidthS, freqHalfWidthHz };
}
