/**
 * Chapter 12 Doppler Spread, Clarke/Jakes Model, Coherence Time, LCR & AFD
 * Reference: Spec §9.1–9.2, D4, Appendix A G-08..G-09, P6, P7
 * Reuses besselJ from core/special.ts (Iron Rule #5) and createRng from core/prng.ts (Iron Rule #1).
 */

import { C0 } from '../constants.ts';
import { createRng } from '../core/prng.ts';
import { besselJ } from '../core/special.ts';

export type CohTimeDef = 'geom' | 'corr05' | 'loose';
export type AoaMode = 'uniform' | 'sector';

/**
 * Maximum Doppler shift f_m = v / lambda (Hz), with speed in km/h and carrier freq in Hz.
 */
export function maxDopplerHz(vKmh: number, freqHz: number): number {
  const vMs = Math.max(0, vKmh) / 3.6;
  return (vMs * freqHz) / C0;
}

/**
 * Coherence time T_c (seconds) from max Doppler shift f_m (Hz).
 * - 'geom' (Chapter default): 0.423 / f_m
 * - 'corr05' (approximate 0.5 power correlation, |J0| ≈ 0.707): 9 / (16 * pi * f_m) ≈ 0.179 / f_m
 * - 'loose': 1 / f_m
 */
export function coherenceTimeS(fmHz: number, def: CohTimeDef = 'geom'): number {
  if (fmHz <= 1e-9) return Infinity;
  if (def === 'corr05') return 9 / (16 * Math.PI * fmHz);
  if (def === 'loose') return 1 / fmHz;
  return 0.423 / fmHz;
}

/**
 * First zero of J_0(2*pi*dx/lambda) occurs at 2*pi*dx/lambda = 2.4048255577 => dx = 0.38274 * lambda (m).
 */
export function spatialCorrDistanceM(freqHz: number): number {
  const lambda = C0 / Math.max(1, freqHz);
  return (2.4048255577 / (2 * Math.PI)) * lambda;
}

/**
 * Time to travel half a wavelength (s): lambda / (2 * v) = 1 / (2 * f_m).
 */
export function halfWaveTravelTimeS(vKmh: number, freqHz: number): number {
  const fm = maxDopplerHz(vKmh, freqHz);
  return fm > 1e-9 ? 0.5 / fm : Infinity;
}

/**
 * Clarke/Jakes theoretical normalized Doppler power spectral density S(f) for |f| < f_m:
 * S(f) = 1 / (pi * f_m * sqrt(1 - (f/f_m)^2)).
 */
export function jakesSpectrum(fHz: number, fmHz: number): number {
  if (fmHz <= 0) return 0;
  const r = fHz / fmHz;
  if (Math.abs(r) >= 0.998) return 0;
  return 1 / (Math.PI * fmHz * Math.sqrt(1 - r * r));
}

/**
 * Clarke/Jakes theoretical temporal autocorrelation R(dt) = J_0(2 * pi * f_m * dt).
 * Strictly reuses besselJ from core/special.ts (Iron Rule #5).
 */
export function clarkeAutocorr(dtS: number, fmHz: number): number {
  return besselJ(0, 2 * Math.PI * fmHz * dtS);
}

/**
 * Theoretical Rayleigh Level Crossing Rate (crossings/s) at normalized envelope threshold rho = r_thr / r_rms:
 * N_R = sqrt(2*pi) * f_m * rho * exp(-rho^2) (D4-s7).
 */
export function levelCrossingRate(fmHz: number, rhoLin: number): number {
  if (fmHz <= 0 || rhoLin <= 0) return 0;
  return Math.sqrt(2 * Math.PI) * fmHz * rhoLin * Math.exp(-rhoLin * rhoLin);
}

/**
 * Theoretical Rayleigh Average Fade Duration (seconds) at normalized envelope threshold rho = r_thr / r_rms:
 * tau_fade = (exp(rho^2) - 1) / (rho * f_m * sqrt(2*pi)) (D4-s7).
 */
export function avgFadeDurationS(fmHz: number, rhoLin: number): number {
  if (fmHz <= 0 || rhoLin <= 0) return 0;
  return (Math.exp(rhoLin * rhoLin) - 1) / (rhoLin * fmHz * Math.sqrt(2 * Math.PI));
}

export interface SosOscillatorSet {
  fmHz: number;
  kDb: number;
  losAmp: number;
  losFreqHz: number;
  scatScale: number;
  freqsHz: Float64Array;
  phasesRad: Float64Array;
  nSin: number;
}

/**
 * Build seeded Sum-of-Sinusoids (Clarke/Jakes or sector AoA) oscillator parameters.
 * Uses stratified + random jittered angles for fast convergence to J_0 autocorrelation with zero periodicity artifacts.
 */
export function createSosOscillators(params: {
  seed: number;
  nSin: number;
  fmHz: number;
  kDb?: number;
  losAngleDeg?: number;
  aoaMode?: AoaMode;
  sectorCenterDeg?: number;
  sectorWidthDeg?: number;
}): SosOscillatorSet {
  const {
    seed,
    nSin,
    fmHz,
    kDb = -Infinity,
    losAngleDeg = 0,
    aoaMode = 'uniform',
    sectorCenterDeg = 45,
    sectorWidthDeg = 60,
  } = params;
  const N = Math.max(8, Math.round(nSin));
  const rng = createRng(seed);
  const freqsHz = new Float64Array(N);
  const phasesRad = new Float64Array(N);

  const hasLos = Number.isFinite(kDb) && kDb > -60;
  const K = hasLos ? Math.pow(10, kDb / 10) : 0;
  const losAmp = hasLos ? Math.sqrt(K / (K + 1)) : 0;
  const scatScale = hasLos ? Math.sqrt(1 / (K + 1)) / Math.sqrt(N) : 1 / Math.sqrt(N);
  const losFreqHz = fmHz * Math.cos((losAngleDeg * Math.PI) / 180);

  for (let n = 0; n < N; n++) {
    let alphaRad: number;
    if (aoaMode === 'uniform') {
      // Stratified uniform arrival angles on [0, 2*pi) with random per-bin jitter (Zheng-Xiao style)
      alphaRad = ((2 * Math.PI) / N) * (n + rng.next());
    } else {
      const halfW = (sectorWidthDeg * Math.PI) / 360;
      const center = (sectorCenterDeg * Math.PI) / 180;
      alphaRad = center - halfW + ((2 * halfW) / N) * (n + rng.next());
    }
    freqsHz[n] = fmHz * Math.cos(alphaRad);
    phasesRad[n] = 2 * Math.PI * rng.next();
  }

  return { fmHz, kDb, losAmp, losFreqHz, scatScale, freqsHz, phasesRad, nSin: N };
}

/**
 * Evaluate complex channel gain h(t) from a pre-built SoS oscillator set at timestamp tS.
 */
export function evalSosAt(osc: SosOscillatorSet, tS: number): { re: number; im: number } {
  let re = 0;
  let im = 0;
  if (osc.losAmp > 1e-9) {
    const ang = 2 * Math.PI * osc.losFreqHz * tS;
    re = osc.losAmp * Math.cos(ang);
    im = osc.losAmp * Math.sin(ang);
  }
  const twoPiT = 2 * Math.PI * tS;
  const scale = osc.scatScale;
  for (let n = 0; n < osc.nSin; n++) {
    const ang = twoPiT * osc.freqsHz[n] + osc.phasesRad[n];
    re += scale * Math.cos(ang);
    im += scale * Math.sin(ang);
  }
  return { re, im };
}

export interface SosSeriesResult {
  tS: Float64Array;
  hRe: Float64Array;
  hIm: Float64Array;
  env: Float64Array;
  powerDb: Float64Array;
  dtS: number;
  fsHz: number;
  rmsEnv: number;
  osc: SosOscillatorSet;
}

/**
 * Generate uniformly sampled Sum-of-Sinusoids time series h(t) (Spec §8 S4 & §9.1).
 */
export function generateSosSeries(params: {
  seed: number;
  nSin: number;
  fmHz: number;
  durationS: number;
  nSamples: number;
  kDb?: number;
  losAngleDeg?: number;
  aoaMode?: AoaMode;
  sectorCenterDeg?: number;
  sectorWidthDeg?: number;
}): SosSeriesResult {
  const osc = createSosOscillators(params);
  const N = Math.max(16, params.nSamples);
  const dtS = params.durationS / N;
  const tS = new Float64Array(N);
  const hRe = new Float64Array(N);
  const hIm = new Float64Array(N);
  const env = new Float64Array(N);
  const powerDb = new Float64Array(N);

  let powSum = 0;
  for (let i = 0; i < N; i++) {
    const t = i * dtS;
    tS[i] = t;
    const { re, im } = evalSosAt(osc, t);
    hRe[i] = re;
    hIm[i] = im;
    const p = re * re + im * im;
    env[i] = Math.sqrt(p);
    powerDb[i] = p > 1e-12 ? 10 * Math.log10(p) : -60;
    powSum += p;
  }

  return {
    tS,
    hRe,
    hIm,
    env,
    powerDb,
    dtS,
    fsHz: 1 / dtS,
    rmsEnv: Math.sqrt(powSum / N),
    osc,
  };
}

/**
 * Measure empirical Level Crossing Rate (downward crossings/s), Average Fade Duration (s),
 * and fraction of time below threshold from a generated fading envelope series.
 */
export function sampleLcrAfd(
  env: Float64Array | number[],
  dtS: number,
  rhoLin: number,
  rmsEnv?: number,
): { lcrPerS: number; afdS: number; belowFraction: number; crossings: number } {
  const N = env.length;
  if (N < 2 || dtS <= 0) return { lcrPerS: 0, afdS: 0, belowFraction: 0, crossings: 0 };

  let rms = rmsEnv;
  if (rms === undefined) {
    let pSum = 0;
    for (let i = 0; i < N; i++) pSum += env[i] * env[i];
    rms = Math.sqrt(pSum / N);
  }
  const thr = rhoLin * rms;

  let belowCount = 0;
  let crossings = 0;
  for (let i = 0; i < N; i++) {
    if (env[i] < thr) belowCount++;
    if (i > 0 && env[i - 1] >= thr && env[i] < thr) {
      crossings++;
    }
  }
  const totalTime = N * dtS;
  const belowFraction = belowCount / N;
  const lcrPerS = crossings / totalTime;
  const afdS = crossings > 0 ? (belowFraction * totalTime) / crossings : 0;

  return { lcrPerS, afdS, belowFraction, crossings };
}

/**
 * Sample temporal autocorrelation Re{ <h(t) * conj(h(t + k*dt))> } / <|h|^2> up to maxLag samples.
 */
export function sampleAutocorr(
  hRe: Float64Array,
  hIm: Float64Array,
  dtS: number,
  maxLag: number,
): { lagsS: number[]; corrRe: number[] } {
  const N = hRe.length;
  const L = Math.min(maxLag, Math.floor(N / 2));
  let p0 = 0;
  for (let i = 0; i < N; i++) p0 += hRe[i] * hRe[i] + hIm[i] * hIm[i];
  const avgP = p0 / Math.max(1, N);

  const lagsS = new Array<number>(L + 1);
  const corrRe = new Array<number>(L + 1);

  for (let lag = 0; lag <= L; lag++) {
    lagsS[lag] = lag * dtS;
    let sumRe = 0;
    const count = N - lag;
    for (let i = 0; i < count; i++) {
      sumRe += hRe[i] * hRe[i + lag] + hIm[i] * hIm[i + lag];
    }
    corrRe[lag] = avgP > 1e-15 ? sumRe / count / avgP : 0;
  }

  return { lagsS, corrRe };
}

/**
 * In-place radix-2 Cooley-Tukey FFT on complex arrays (re, im) of power-of-2 length.
 */
function fftRadix2(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * curRe - im[i + k + half] * curIm;
        const vIm = re[i + k + half] * curIm + im[i + k + half] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
}

/**
 * Welch periodogram PSD estimate S(f) (in 1/Hz, normalized so integral S(f) df = average power)
 * over [-fs/2, +fs/2) with Hann window and 50% overlap (Wiener-Khinchin consistent, P6).
 */
export function welchDopplerSpectrum(
  hRe: Float64Array,
  hIm: Float64Array,
  fsHz: number,
  segLen = 256,
): { freqHz: number[]; psd: number[]; integratedPower: number } {
  const N = hRe.length;
  // Choose power-of-2 segment length <= N
  let M = 16;
  while (M * 2 <= Math.min(segLen, N)) M <<= 1;

  const hop = Math.max(1, M >> 1);
  const win = new Float64Array(M);
  let winPower = 0;
  for (let i = 0; i < M; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (M - 1)));
    win[i] = w;
    winPower += w * w;
  }

  const acc = new Float64Array(M);
  const bufRe = new Float64Array(M);
  const bufIm = new Float64Array(M);
  let nSegs = 0;

  for (let start = 0; start + M <= N; start += hop) {
    for (let i = 0; i < M; i++) {
      bufRe[i] = hRe[start + i] * win[i];
      bufIm[i] = hIm[start + i] * win[i];
    }
    fftRadix2(bufRe, bufIm);
    for (let i = 0; i < M; i++) {
      acc[i] += bufRe[i] * bufRe[i] + bufIm[i] * bufIm[i];
    }
    nSegs++;
  }

  // FFT shift to [-fs/2, +fs/2)
  const df = fsHz / M;
  const scale = 1 / (Math.max(1, nSegs) * winPower * fsHz);
  const freqHz = new Array<number>(M);
  const psd = new Array<number>(M);
  let integratedPower = 0;

  const half = M >> 1;
  for (let i = 0; i < M; i++) {
    const srcIdx = (i + half) % M;
    freqHz[i] = (i - half) * df;
    psd[i] = acc[srcIdx] * scale;
    integratedPower += psd[i] * df;
  }

  return { freqHz, psd, integratedPower };
}

/**
 * Classify slow vs transition vs fast fading based on T_frame / T_c (Spec §8 S4).
 */
export function slowOrFast(
  frameDurationS: number,
  tcS: number,
): { ratio: number; regime: 'slow' | 'transition' | 'fast'; label: string } {
  if (!Number.isFinite(tcS) || tcS <= 0) {
    return { ratio: 0, regime: 'slow', label: '慢衰落（准静态）' };
  }
  const ratio = frameDurationS / tcS;
  if (ratio <= 0.1) return { ratio, regime: 'slow', label: '慢衰落' };
  if (ratio < 1.0) return { ratio, regime: 'transition', label: '过渡区' };
  return { ratio, regime: 'fast', label: '快衰落' };
}
