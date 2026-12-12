/**
 * 1D Power-Law Phase Screen & Fresnel Angular-Spectrum Scintillation Simulator (P1)
 * Reference: Yeh & Liu (1982), Chapter 11 Spec §8 S7, Appendix A G-12
 */

import { C_LIGHT } from './plasma.ts';

export interface ScintParams {
  freqMhz: number;
  refFreqMhz?: number;       // frequency at which sigmaPhiRef is specified (default 1575.42 MHz)
  sigmaPhiRefRad: number;    // RMS phase screen fluctuation at refFreqMhz (0..3 rad)
  outerScaleM?: number;      // irregularity outer scale L0 (default 1500 m)
  screenHeightKm?: number;   // thin phase screen altitude z (default 350 km)
  driftSpeedMps?: number;    // ionospheric drift velocity (default 100 m/s)
  seed?: number;
  nPts?: number;             // power of 2 (default 512)
  domainWidthM?: number;     // lateral domain width (default 6000 m)
  nDepthSlices?: number;     // 2D intensity propagation slices (default 28)
}

export interface ScintResult {
  freqMhz: number;
  sigmaPhiRad: number;
  fresnelScaleM: number;
  characteristicTimeS: number;
  s4: number;
  meanIntensity: number;
  fadeDepth1PctDb: number;
  xM: number[];
  tSec: number[];
  phaseRad: number[];
  groundIntensity: number[];
  histogram: Array<{ binCenter: number; density: number }>;
  wavefield: number[][]; // [depthSlice][xIdx] normalized intensity
}

/**
 * First Fresnel zone scale sqrt(lambda * z) in meters (G-12: 150/400/1575.42 MHz @ 350 km -> 836 / 512 / 258 m).
 */
export function fresnelScaleM(freqMhz: number, screenHeightKm = 350): number {
  const lambdaM = C_LIGHT / (Math.max(1, freqMhz) * 1e6);
  return Math.sqrt(lambdaM * screenHeightKm * 1000);
}

/**
 * Compute scintillation index S4 = sqrt(<I^2>/<I>^2 - 1).
 */
export function computeS4(intensities: ArrayLike<number>): { s4: number; meanIntensity: number } {
  const n = intensities.length;
  if (n === 0) return { s4: 0, meanIntensity: 1 };
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < n; i++) {
    const v = intensities[i];
    sum += v;
    sum2 += v * v;
  }
  const mean = sum / n;
  const mean2 = sum2 / n;
  const ratio = mean > 1e-12 ? mean2 / (mean * mean) - 1 : 0;
  return { s4: Math.sqrt(Math.max(0, ratio)), meanIntensity: mean };
}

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
 * In-place radix-2 Cooley-Tukey FFT (forward if inverse=false, inverse normalized by 1/N if inverse=true).
 */
function fft1d(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wLenR = Math.cos(ang);
    const wLenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uR = re[i + j];
        const uI = im[i + j];
        const vR = re[i + j + half] * wr - im[i + j + half] * wi;
        const vI = re[i + j + half] * wi + im[i + j + half] * wr;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[i + j + half] = uR - vR;
        im[i + j + half] = uI - vI;
        const nextWr = wr * wLenR - wi * wLenI;
        wi = wr * wLenI + wi * wLenR;
        wr = nextWr;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/**
 * Simulate 1D power-law phase screen + Fresnel angular-spectrum propagation to ground.
 */
export function simulatePhaseScreen(params: ScintParams): ScintResult {
  const {
    freqMhz,
    refFreqMhz = 1575.42,
    sigmaPhiRefRad,
    outerScaleM = 1500,
    screenHeightKm = 350,
    driftSpeedMps = 100,
    seed = 1107,
    nPts = 512,
    domainWidthM = 6000,
    nDepthSlices = 24,
  } = params;

  const N = nPts;
  const dx = domainWidthM / N;
  const lambdaM = C_LIGHT / (Math.max(10, freqMhz) * 1e6);
  const zTotalM = screenHeightKm * 1000;
  const fScale = Math.sqrt(lambdaM * zTotalM);
  const sigmaPhiRad = Math.max(0, sigmaPhiRefRad * (refFreqMhz / Math.max(10, freqMhz)));

  // 1. Synthesize real 1D power-law random phase screen with RMS = sigmaPhiRad
  const rand = mulberry32(seed);
  const gauss = () => {
    const u1 = Math.max(1e-9, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const phRe = new Float64Array(N);
  const phIm = new Float64Array(N);
  const k0 = (2 * Math.PI) / Math.max(100, outerScaleM);
  const pSlope = 2.6; // 1D power-law index

  // Build Hermitian symmetric spectrum for a real phase screen
  for (let k = 1; k < N / 2; k++) {
    const kx = (2 * Math.PI * k) / domainWidthM;
    const amp = Math.pow(kx * kx + k0 * k0, -pSlope / 4);
    const a = gauss() * amp;
    const b = gauss() * amp;
    phRe[k] = a;
    phIm[k] = b;
    phRe[N - k] = a;
    phIm[N - k] = -b;
  }
  fft1d(phRe, phIm, true);

  // Zero-mean and normalize RMS to sigmaPhiRad
  let meanPhi = 0;
  for (let i = 0; i < N; i++) meanPhi += phRe[i];
  meanPhi /= N;
  let varPhi = 0;
  for (let i = 0; i < N; i++) {
    phRe[i] -= meanPhi;
    varPhi += phRe[i] * phRe[i];
  }
  const rmsRaw = Math.sqrt(varPhi / N);
  const phiScale = rmsRaw > 1e-12 ? sigmaPhiRad / rmsRaw : 0;
  const phaseRad: number[] = new Array(N);
  for (let i = 0; i < N; i++) {
    phaseRad[i] = phRe[i] * phiScale;
  }

  // 2. Initial field E(x, 0) = exp(j * phi(x)), transform to angular spectrum
  const e0Re = new Float64Array(N);
  const e0Im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    e0Re[i] = Math.cos(phaseRad[i]);
    e0Im[i] = Math.sin(phaseRad[i]);
  }
  fft1d(e0Re, e0Im, false);

  // Precompute kx^2 array
  const kx2 = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const signedK = k <= N / 2 ? k : k - N;
    const kx = (2 * Math.PI * signedK) / domainWidthM;
    kx2[k] = kx * kx;
  }

  const propagateToZ = (zM: number): number[] => {
    const fRe = new Float64Array(N);
    const fIm = new Float64Array(N);
    const factor = -(lambdaM * zM) / (4 * Math.PI);
    for (let k = 0; k < N; k++) {
      const ang = factor * kx2[k];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      fRe[k] = e0Re[k] * ca - e0Im[k] * sa;
      fIm[k] = e0Re[k] * sa + e0Im[k] * ca;
    }
    fft1d(fRe, fIm, true);
    const intens = new Array<number>(N);
    for (let i = 0; i < N; i++) {
      intens[i] = fRe[i] * fRe[i] + fIm[i] * fIm[i];
    }
    return intens;
  };

  // 3. Propagate across 2D slices for wavefield visualization (downsampled to 128 x-bins)
  const wavefield: number[][] = [];
  const xStride = Math.max(1, Math.floor(N / 128));
  for (let s = 0; s < nDepthSlices; s++) {
    const zM = (zTotalM * (s + 1)) / nDepthSlices;
    const slice = propagateToZ(zM);
    const compact: number[] = [];
    for (let i = 0; i < N; i += xStride) {
      compact.push(slice[i]);
    }
    wavefield.push(compact);
  }

  const groundIntensity = propagateToZ(zTotalM);
  const { s4, meanIntensity } = computeS4(groundIntensity);

  // 1% fade depth in dB
  const sorted = [...groundIntensity].sort((a, b) => a - b);
  const idx1Pct = Math.max(0, Math.floor(0.01 * sorted.length));
  const i1Pct = Math.max(1e-4, sorted[idx1Pct]);
  const fadeDepth1PctDb = Math.max(0, -10 * Math.log10(i1Pct));

  // Build intensity histogram (0..3.0 in 18 bins)
  const bins = 18;
  const maxBin = 3.0;
  const counts = new Array<number>(bins).fill(0);
  for (let i = 0; i < N; i++) {
    const bi = Math.min(bins - 1, Math.floor((groundIntensity[i] / maxBin) * bins));
    counts[bi] += 1;
  }
  const histogram = counts.map((c, idx) => ({
    binCenter: ((idx + 0.5) * maxBin) / bins,
    density: c / N,
  }));

  const xM = Array.from({ length: N }, (_, i) => i * dx);
  const tSec = xM.map((x) => x / Math.max(10, driftSpeedMps));

  return {
    freqMhz,
    sigmaPhiRad,
    fresnelScaleM: fScale,
    characteristicTimeS: fScale / Math.max(10, driftSpeedMps),
    s4,
    meanIntensity,
    fadeDepth1PctDb,
    xM,
    tSec,
    phaseRad,
    groundIntensity,
    histogram,
    wavefield,
  };
}
