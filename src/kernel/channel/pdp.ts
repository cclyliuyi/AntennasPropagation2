/**
 * Chapter 12 Power Delay Profile (PDP), Delay Spread, Coherence Bandwidth & Frequency Response
 * Reference: Spec §9.1–9.2, D3, Appendix A G-06..G-07, P4, P5
 * Standard tap models: 3GPP TS 36.104 Annex B (EPA, EVA, ETU).
 */

import { C0 } from '../constants.ts';
import { createRng } from '../core/prng.ts';

export interface DelayTap {
  tauNs: number; // Delay in nanoseconds
  pDb: number;   // Relative power in dB (0 dB = reference)
  phaseRad?: number;
}

export type PdpPresetId =
  | 'single'
  | 'two_ray_1us'
  | 'two_ray_10db'
  | 'EPA'
  | 'EVA'
  | 'ETU'
  | 'indoor_exp'
  | 'c2_three_tap';

export const PDP_PRESETS: Record<
  PdpPresetId,
  { label: string; description: string; source: string; taps: DelayTap[] }
> = {
  single: {
    label: '单径（理想平坦）',
    description: '只有直达径，无回波，频率响应为水平直线',
    source: 'D3-s1',
    taps: [{ tauNs: 0, pDb: 0, phaseRad: 0 }],
  },
  two_ray_1us: {
    label: '两径等幅 (Δτ=1 μs)',
    description: '等幅回波晚到 1 μs（多走 300 m），缺口间隔 1 MHz',
    source: 'D3-s3 / G-07',
    taps: [
      { tauNs: 0, pDb: 0, phaseRad: 0 },
      { tauNs: 1000, pDb: 0, phaseRad: 0 },
    ],
  },
  two_ray_10db: {
    label: '两径 −10 dB (Δτ=1 μs)',
    description: '回波弱 10 dB，峰 +2.39 dB，缺口 −3.30 dB',
    source: 'D3-s3 / G-07',
    taps: [
      { tauNs: 0, pDb: 0, phaseRad: 0 },
      { tauNs: 1000, pDb: -10, phaseRad: 0 },
    ],
  },
  EPA: {
    label: '步行 EPA (7 抽头)',
    description: '3GPP 扩展步行模型，σ_τ = 43.1 ns，B_c ≈ 4.64 MHz',
    source: '3GPP TS 36.104 Annex B',
    taps: [
      { tauNs: 0, pDb: 0 },
      { tauNs: 30, pDb: -1.0 },
      { tauNs: 70, pDb: -2.0 },
      { tauNs: 90, pDb: -3.0 },
      { tauNs: 110, pDb: -8.0 },
      { tauNs: 190, pDb: -17.2 },
      { tauNs: 410, pDb: -20.8 },
    ],
  },
  EVA: {
    label: '车载 EVA (9 抽头)',
    description: '3GPP 扩展车载模型，σ_τ = 356.7 ns，B_c ≈ 561 kHz',
    source: '3GPP TS 36.104 Annex B',
    taps: [
      { tauNs: 0, pDb: 0 },
      { tauNs: 30, pDb: -1.5 },
      { tauNs: 150, pDb: -1.4 },
      { tauNs: 310, pDb: -3.6 },
      { tauNs: 370, pDb: -0.6 },
      { tauNs: 710, pDb: -9.1 },
      { tauNs: 1090, pDb: -7.0 },
      { tauNs: 1730, pDb: -12.0 },
      { tauNs: 2510, pDb: -16.9 },
    ],
  },
  ETU: {
    label: '典型城区 ETU (9 抽头)',
    description: '3GPP 扩展典型城区模型，σ_τ = 990.9 ns，B_c ≈ 202 kHz',
    source: '3GPP TS 36.104 Annex B',
    taps: [
      { tauNs: 0, pDb: -1.0 },
      { tauNs: 50, pDb: -1.0 },
      { tauNs: 120, pDb: -1.0 },
      { tauNs: 200, pDb: 0.0 },
      { tauNs: 230, pDb: 0.0 },
      { tauNs: 500, pDb: 0.0 },
      { tauNs: 1600, pDb: -3.0 },
      { tauNs: 2300, pDb: -5.0 },
      { tauNs: 5000, pDb: -7.0 },
    ],
  },
  indoor_exp: {
    label: '室内指数衰减 (σ_τ≈50 ns)',
    description: '典型办公室内多径指数功率时延谱',
    source: '教学预设',
    taps: [
      { tauNs: 0, pDb: 0 },
      { tauNs: 25, pDb: -2.2 },
      { tauNs: 50, pDb: -4.3 },
      { tauNs: 80, pDb: -6.9 },
      { tauNs: 120, pDb: -10.4 },
      { tauNs: 170, pDb: -14.8 },
      { tauNs: 240, pDb: -20.8 },
    ],
  },
  c2_three_tap: {
    label: '挑战 C2 三径信道',
    description: '0 ns/0 dB, 500 ns/−3 dB, 1500 ns/−6 dB (σ_τ=515.6 ns)',
    source: '挑战 C2 / G-06',
    taps: [
      { tauNs: 0, pDb: 0 },
      { tauNs: 500, pDb: -3 },
      { tauNs: 1500, pDb: -6 },
    ],
  },
};

export interface DelayStats {
  totalPowerLin: number;
  meanDelayNs: number;
  rmsDelayNs: number;
  maxDelayNs: number;
  maxPathDiffM: number;
  bcHalfHz: number; // 1 / (5 * sigma_tau) (corr 0.5, chapter default)
  bc09Hz: number;   // 1 / (50 * sigma_tau) (corr 0.9)
}

/**
 * Compute mean excess delay, RMS delay spread, max excess delay, and coherence bandwidths (D3-s4..s5).
 */
export function computeDelayStats(taps: DelayTap[]): DelayStats {
  if (taps.length === 0) {
    return {
      totalPowerLin: 0,
      meanDelayNs: 0,
      rmsDelayNs: 0,
      maxDelayNs: 0,
      maxPathDiffM: 0,
      bcHalfHz: Infinity,
      bc09Hz: Infinity,
    };
  }
  let sumP = 0;
  let sumPTau = 0;
  let sumPTau2 = 0;
  let minTau = Infinity;
  let maxTau = -Infinity;

  for (const t of taps) {
    const p = Math.pow(10, t.pDb / 10);
    sumP += p;
    sumPTau += p * t.tauNs;
    sumPTau2 += p * t.tauNs * t.tauNs;
    if (t.tauNs < minTau) minTau = t.tauNs;
    if (t.tauNs > maxTau) maxTau = t.tauNs;
  }

  const meanDelayNs = sumP > 0 ? sumPTau / sumP : 0;
  const variance = sumP > 0 ? Math.max(0, sumPTau2 / sumP - meanDelayNs * meanDelayNs) : 0;
  const rmsDelayNs = Math.sqrt(variance);
  const maxDelayNs = Math.max(0, maxTau - minTau);
  const maxPathDiffM = maxDelayNs * 1e-9 * C0;
  const sigmaS = rmsDelayNs * 1e-9;

  return {
    totalPowerLin: sumP,
    meanDelayNs,
    rmsDelayNs,
    maxDelayNs,
    maxPathDiffM,
    bcHalfHz: sigmaS > 1e-15 ? 1 / (5 * sigmaS) : Infinity,
    bc09Hz: sigmaS > 1e-15 ? 1 / (50 * sigmaS) : Infinity,
  };
}

/**
 * Coherence bandwidth B_c (Hz) from RMS delay spread sigmaTauS (seconds).
 * Spec §3.1: default level=0.5 => 1/(5*sigma_tau); level=0.9 => 1/(50*sigma_tau).
 */
export function coherenceBandwidthHz(sigmaTauS: number, corrLevel: 0.5 | 0.9 = 0.5): number {
  if (sigmaTauS <= 1e-15) return Infinity;
  return corrLevel === 0.9 ? 1 / (50 * sigmaTauS) : 1 / (5 * sigmaTauS);
}

export interface FreqResponseResult {
  fHz: number[];
  hRe: number[];
  hIm: number[];
  magLin: number[];
  magDb: number[];
  avgPowerLin: number;
  tapsPowerLin: number;
}

/**
 * Exact channel frequency response H(f) = sum_k sqrt(P_k) * exp(j*phi_k) * exp(-j*2*pi*f*tau_k).
 * Matches Spec §3.1 Fourier convention (exp(-j*2*pi*f*tau)) and Parseval invariant P4.
 */
export function computeFreqResponse(
  taps: DelayTap[],
  fGridHz: number[],
  options?: { randomPhase?: boolean; seed?: number; normalizeTotalPower?: boolean },
): FreqResponseResult {
  const rng = options?.randomPhase ? createRng(options.seed ?? 1) : null;
  let sumP = 0;
  for (const t of taps) sumP += Math.pow(10, t.pDb / 10);
  const normFactor = options?.normalizeTotalPower && sumP > 0 ? 1 / Math.sqrt(sumP) : 1;

  const amps = taps.map((t) => Math.sqrt(Math.pow(10, t.pDb / 10)) * normFactor);
  const tausS = taps.map((t) => t.tauNs * 1e-9);
  const phases = taps.map((t) => (rng ? 2 * Math.PI * rng.next() : (t.phaseRad ?? 0)));

  const n = fGridHz.length;
  const hRe = new Array<number>(n);
  const hIm = new Array<number>(n);
  const magLin = new Array<number>(n);
  const magDb = new Array<number>(n);
  let powAcc = 0;

  for (let i = 0; i < n; i++) {
    const f = fGridHz[i];
    let re = 0;
    let im = 0;
    for (let k = 0; k < taps.length; k++) {
      const ang = phases[k] - 2 * Math.PI * f * tausS[k];
      re += amps[k] * Math.cos(ang);
      im += amps[k] * Math.sin(ang);
    }
    const p = re * re + im * im;
    const m = Math.sqrt(p);
    hRe[i] = re;
    hIm[i] = im;
    magLin[i] = m;
    magDb[i] = p > 1e-12 ? 10 * Math.log10(p) : -60;
    powAcc += p;
  }

  return {
    fHz: fGridHz,
    hRe,
    hIm,
    magLin,
    magDb,
    avgPowerLin: n > 0 ? powAcc / n : 0,
    tapsPowerLin: options?.normalizeTotalPower ? 1 : sumP,
  };
}

/**
 * Exact WSSUS theoretical frequency correlation |R_H(df)| / R_H(0) = |sum P_k exp(-j2pi df tau_k)| / sum P_k,
 * plus optional Monte Carlo average over nRuns random-phase realizations (S3 average mode).
 */
export function computeFreqCorrelation(
  taps: DelayTap[],
  dfGridHz: number[],
  nRuns = 200,
  seed = 1,
): {
  dfHz: number[];
  theoryCorr: number[];
  sampleCorr: number[];
  bcHalfSampleHz: number;
  bc09SampleHz: number;
  bcHalfTheoryHz: number;
  bc09TheoryHz: number;
} {
  let sumP = 0;
  for (const t of taps) sumP += Math.pow(10, t.pDb / 10);
  const weights = taps.map((t) => Math.pow(10, t.pDb / 10) / Math.max(1e-15, sumP));
  const amps = weights.map((w) => Math.sqrt(w));
  const tausS = taps.map((t) => t.tauNs * 1e-9);

  // Exact theoretical correlation
  const theoryCorr = dfGridHz.map((df) => {
    let re = 0;
    let im = 0;
    for (let k = 0; k < taps.length; k++) {
      const ang = -2 * Math.PI * df * tausS[k];
      re += weights[k] * Math.cos(ang);
      im += weights[k] * Math.sin(ang);
    }
    return Math.hypot(re, im);
  });

  // Seeded Monte Carlo sample frequency correlation over nRuns random-phase realizations
  const rng = createRng(seed + 421);
  const accRe = new Float64Array(dfGridHz.length);
  const accIm = new Float64Array(dfGridHz.length);
  let p0Sum = 0;

  for (let r = 0; r < nRuns; r++) {
    const ph = taps.map(() => 2 * Math.PI * rng.next());
    let h0Re = 0;
    let h0Im = 0;
    for (let k = 0; k < taps.length; k++) {
      h0Re += amps[k] * Math.cos(ph[k]);
      h0Im += amps[k] * Math.sin(ph[k]);
    }
    p0Sum += h0Re * h0Re + h0Im * h0Im;
    for (let i = 0; i < dfGridHz.length; i++) {
      const df = dfGridHz[i];
      let hfRe = 0;
      let hfIm = 0;
      for (let k = 0; k < taps.length; k++) {
        const ang = ph[k] - 2 * Math.PI * df * tausS[k];
        hfRe += amps[k] * Math.cos(ang);
        hfIm += amps[k] * Math.sin(ang);
      }
      // H(0) * conj(H(df))
      accRe[i] += h0Re * hfRe + h0Im * hfIm;
      accIm[i] += h0Im * hfRe - h0Re * hfIm;
    }
  }

  const denom = Math.max(1e-12, p0Sum);
  const sampleCorr = dfGridHz.map((_, i) => Math.hypot(accRe[i], accIm[i]) / denom);

  const findCrossing = (arr: number[], level: number): number => {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] <= level) {
        const t = (level - arr[i - 1]) / Math.min(-1e-12, arr[i] - arr[i - 1]);
        return dfGridHz[i - 1] + t * (dfGridHz[i] - dfGridHz[i - 1]);
      }
    }
    return dfGridHz[dfGridHz.length - 1] ?? Infinity;
  };

  return {
    dfHz: dfGridHz,
    theoryCorr,
    sampleCorr,
    bcHalfSampleHz: findCrossing(sampleCorr, 0.5),
    bc09SampleHz: findCrossing(sampleCorr, 0.9),
    bcHalfTheoryHz: findCrossing(theoryCorr, 0.5),
    bc09TheoryHz: findCrossing(theoryCorr, 0.9),
  };
}

/**
 * Classify flat vs transition vs frequency-selective fading based on B_sig / B_c (Spec §8 S3).
 */
export function flatOrSelective(
  signalBwHz: number,
  bcHalfHz: number,
): { ratio: number; regime: 'flat' | 'transition' | 'selective'; label: string } {
  if (!Number.isFinite(bcHalfHz) || bcHalfHz <= 0) {
    return { ratio: 0, regime: 'flat', label: '平坦衰落' };
  }
  const ratio = signalBwHz / bcHalfHz;
  if (ratio <= 0.1) return { ratio, regime: 'flat', label: '平坦衰落' };
  if (ratio < 1.0) return { ratio, regime: 'transition', label: '过渡区（轻度频选）' };
  return { ratio, regime: 'selective', label: '频率选择性衰落' };
}

/**
 * 4G/5G NR normal cyclic prefix duration (μs) for subcarrier spacing scsKhz (15, 30, 60, 120 kHz).
 * T_CP = (144 / 2048) * (1 / Δf). Matches G-07: 15 -> 4.69 μs (1406 m), 30 -> 2.34 μs (702 m), 120 -> 0.59 μs (176 m).
 */
export function normalCpUs(scsKhz: number): { cpUs: number; maxPathDiffM: number; slotMs: number } {
  const cpUs = (144 / 2048) * (1000 / scsKhz);
  const maxPathDiffM = cpUs * 1e-6 * C0;
  const slotMs = 15 / scsKhz; // 15 kHz -> 1 ms, 30 -> 0.5 ms, 60 -> 0.25 ms, 120 -> 0.125 ms
  return { cpUs, maxPathDiffM, slotMs };
}

export function cpCoversDelay(maxDelayNs: number, scsKhz: number): {
  covers: boolean;
  cpUs: number;
  marginUs: number;
  maxPathDiffM: number;
} {
  const { cpUs, maxPathDiffM } = normalCpUs(scsKhz);
  const maxUs = maxDelayNs / 1000;
  return {
    covers: cpUs >= maxUs,
    cpUs,
    marginUs: cpUs - maxUs,
    maxPathDiffM,
  };
}

/**
 * Simulate BPSK symbol train through multipath taps to visualize ISI (S3 time-domain view & M5 counterexample).
 */
export function simulateIsiWaveform(
  taps: DelayTap[],
  symbolRateHz: number,
  txPowerBoostDb = 0,
  nSymbols = 10,
): {
  tUs: number[];
  txWave: number[];
  rxWave: number[];
  sirDb: number;
  symbolUs: number;
} {
  const bits = [1, -1, 1, 1, -1, 1, -1, -1, 1, -1].slice(0, nSymbols);
  const symbolUs = 1e6 / Math.max(1e3, symbolRateHz);
  const samplesPerSym = 24;
  const totalPts = bits.length * samplesPerSym;
  const tUs = new Array<number>(totalPts);
  const txWave = new Array<number>(totalPts);
  const rxWave = new Array<number>(totalPts);

  const scale = Math.pow(10, txPowerBoostDb / 20);
  let sumP = 0;
  for (const tp of taps) sumP += Math.pow(10, tp.pDb / 10);
  const norm = Math.sqrt(Math.max(1e-12, sumP));

  // Compute signal vs ISI power ratio (taps arriving within first 0.5*Ts vs later)
  let mainP = 0;
  let isiP = 0;
  const minTauNs = taps.reduce((m, t) => Math.min(m, t.tauNs), Infinity);
  for (const tp of taps) {
    const p = Math.pow(10, tp.pDb / 10);
    if ((tp.tauNs - minTauNs) / 1000 < 0.5 * symbolUs) mainP += p;
    else isiP += p;
  }
  const sirDb = isiP > 1e-12 ? 10 * Math.log10(mainP / isiP) : 60;

  // Raised-cosine-like smooth pulse shape
  const evalTx = (timeUs: number): number => {
    const idx = Math.floor(timeUs / symbolUs);
    if (idx < 0 || idx >= bits.length) return 0;
    const frac = (timeUs - idx * symbolUs) / symbolUs;
    const edge = Math.min(1, Math.min(frac, 1 - frac) / 0.12);
    return bits[idx] * edge * scale;
  };

  for (let i = 0; i < totalPts; i++) {
    const tu = (i / samplesPerSym) * symbolUs;
    tUs[i] = tu;
    txWave[i] = evalTx(tu);
    let rx = 0;
    for (const tp of taps) {
      const a = Math.sqrt(Math.pow(10, tp.pDb / 10)) / norm;
      const sign = Math.cos(tp.phaseRad ?? 0);
      rx += a * sign * evalTx(tu - (tp.tauNs - minTauNs) / 1000);
    }
    rxWave[i] = rx;
  }

  return { tUs, txWave, rxWave, sirDb, symbolUs };
}
