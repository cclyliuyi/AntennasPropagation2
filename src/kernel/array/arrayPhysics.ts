/**
 * Chapter 5 Phased Array Pure Float64 Physics Kernel (T3.4 Phase A)
 * =================================================================
 * Decoupled, deterministic, zero-DOM Float64 array physics library extracted
 * from the flagship Chapter 5 equations and shared across:
 *   - T3.4 Ch05 16 golden benchmarks (`src/kernel/ch05.test.ts`)
 *   - T3.1 Anti-AI Phased-Array Inversion Assessment (`INV-CH05`)
 *   - Ch05 / Ch08 / T2.1 / T2.2 cross-chapter phased-array calculations
 *
 * Time-harmonic convention: e^{+j\omega t}, spatial factor e^{+j k d n (u - u_0)}
 * Physical constants: CODATA 2018 exact c0 = 299792458 m/s.
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const C0 = 299_792_458;

export type ArrayWindowType = 'uniform' | 'hann' | 'hamming' | 'cosine' | 'cheb25' | 'cheb30' | 'cheb35';

export interface Complex {
  re: number;
  im: number;
}

/**
 * Evaluate the n-th Chebyshev polynomial of the first kind T_n(x) for any real x
 * (both |x| <= 1 via cos(n acos x) and |x| > 1 via cosh(n acosh x)).
 */
export function chebyshevT(n: number, x: number): number {
  if (n === 0) return 1;
  if (n === 1) return x;
  if (Math.abs(x) <= 1) {
    return Math.cos(n * Math.acos(x));
  }
  const sign = x < 0 && n % 2 === 1 ? -1 : 1;
  return sign * Math.cosh(n * Math.acosh(Math.abs(x)));
}

/**
 * Two-element array normalized amplitude |AF_2(\psi)| = |cos(\psi/2)|,
 * where \psi = k d \sin\theta + \beta.
 */
export function twoElementAf(psiRad: number): number {
  return Math.abs(Math.cos(0.5 * psiRad));
}

/**
 * Closed-form uniform N-element linear array normalized array factor:
 * |AF_u(\psi)| = |sin(N\psi/2) / (N sin(\psi/2))|
 */
export function uniformUlaAf(nElements: number, psiRad: number): number {
  const half = 0.5 * psiRad;
  const s = Math.sin(half);
  if (Math.abs(s) < 1e-12) return 1;
  const magnitude = Math.abs(Math.sin(nElements * half) / (nElements * s));
  // The numerator at an exact null can be nonzero at floating-point precision.
  return magnitude < 1e-13 ? 0 : magnitude;
}

/**
 * Maximum grating-lobe-free element spacing d/\lambda for maximum scan angle \theta_0:
 * d_max / \lambda = 1 / (1 + |\sin\theta_0|).
 */
export function gratingLobeMaxSpacing(scanDeg: number): number {
  return 1 / (1 + Math.abs(Math.sin(scanDeg * DEG2RAD)));
}

/**
 * Progressive inter-element phase shift \beta (rad) to steer main beam to \theta_0:
 * \beta = -2\pi (d/\lambda) \sin\theta_0.
 */
export function scanPhaseShiftRad(dLambda: number, scanDeg: number): number {
  return -2 * Math.PI * dLambda * Math.sin(scanDeg * DEG2RAD);
}

/**
 * Visible region span in \psi-space: [\beta - kd, \beta + kd], total width 4\pi (d/\lambda).
 */
export function visibleRegionPsi(dLambda: number, scanDeg: number): {
  psiMin: number;
  psiMax: number;
  widthRad: number;
  hasGratingLobe: boolean;
} {
  const kd = 2 * Math.PI * dLambda;
  const beta = scanPhaseShiftRad(dLambda, scanDeg);
  const psiMin = beta - kd;
  const psiMax = beta + kd;
  // A grating lobe enters visible space if any m = ±1, ±2... satisfies 2\pi m in [psiMin, psiMax]
  const hasGratingLobe =
    psiMax >= 2 * Math.PI - 1e-9 || psiMin <= -2 * Math.PI + 1e-9;
  return {
    psiMin,
    psiMax,
    widthRad: 2 * kd,
    hasGratingLobe,
  };
}

/**
 * Compute real positive Dolph-Chebyshev excitation weights for an N-element symmetric ULA
 * achieving exact equiripple sidelobe level R_dB (e.g., 30 for -30 dB SLL).
 * Uses exact DFT sampling of the Chebyshev polynomial on the unit circle (Balanis / Orfanidis).
 */
export function dolphChebyshevWeights(nElements: number, sllDbPositive: number): number[] {
  if (nElements <= 2) return Array(Math.max(1, nElements)).fill(1);
  const R = Math.pow(10, Math.abs(sllDbPositive) / 20);
  const M = nElements - 1;
  const x0 = Math.cosh(Math.acosh(R) / M);

  // Sample AF(m) = T_M(x0 cos(\pi m / N)) at N points and inverse-DFT for symmetric weights
  // Using shifted DFT frequency \psi_k = 2\pi k / N -> exact real symmetric coefficients
  const w = new Array<number>(nElements).fill(0);
  const halfOffset = (nElements - 1) / 2;

  for (let n = 0; n < nElements; n++) {
    const pos = n - halfOffset; // symmetric index around center
    let sum = 0;
    for (let k = 0; k < nElements; k++) {
      // Evaluate T_M(x0 cos(pi * k / N)) * cos(2 * pi * k * pos / N)
      const angle = (Math.PI * k) / nElements;
      const val = chebyshevT(M, x0 * Math.cos(angle));
      sum += val * Math.cos((2 * Math.PI * k * pos) / nElements);
    }
    w[n] = sum / nElements;
  }

  // Normalize max weight to 1 (and guard tiny negative numerical noise)
  const maxW = Math.max(...w.map((v) => Math.abs(v)), 1e-12);
  return w.map((v) => Math.max(0, v / maxW));
}

/**
 * Generate taper weights for standard array synthesis windows.
 */
export function arrayWeights(nElements: number, windowType: ArrayWindowType): number[] {
  if (nElements <= 1) return [1];
  switch (windowType) {
    case 'uniform':
      return Array(nElements).fill(1);
    case 'hann':
      // Raised cosine on [1..N] (non-zero edge variant for practical antenna arrays)
      return Array.from({ length: nElements }, (_, n) =>
        0.5 - 0.5 * Math.cos((2 * Math.PI * (n + 0.5)) / nElements),
      );
    case 'hamming':
      return Array.from({ length: nElements }, (_, n) =>
        0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (nElements - 1)),
      );
    case 'cosine':
      return Array.from({ length: nElements }, (_, n) =>
        Math.sin((Math.PI * (n + 0.5)) / nElements),
      );
    case 'cheb25':
      return dolphChebyshevWeights(nElements, 25);
    case 'cheb30':
      return dolphChebyshevWeights(nElements, 30);
    case 'cheb35':
      return dolphChebyshevWeights(nElements, 35);
  }
}

/**
 * Taper aperture efficiency \eta_t = (\sum w_n)^2 / (N \sum w_n^2) \in (0, 1].
 */
export function taperEfficiency(weights: readonly number[]): number {
  const N = weights.length;
  if (N === 0) return 0;
  let sumW = 0;
  let sumW2 = 0;
  for (let i = 0; i < N; i++) {
    sumW += weights[i];
    sumW2 += weights[i] * weights[i];
  }
  if (sumW2 <= 0) return 0;
  return (sumW * sumW) / (N * sumW2);
}

/**
 * Evaluate complex weighted ULA array factor at direction cosine u = \sin\theta
 * steered to u_0 = \sin\theta_0, optionally with B-bit phase quantization.
 */
export function weightedUlaAf(
  weights: readonly number[],
  dLambda: number,
  u: number,
  u0: number,
  phaseBits = 0,
): Complex {
  const N = weights.length;
  const center = (N - 1) / 2;
  const kd = 2 * Math.PI * dLambda;
  const qStep = phaseBits > 0 ? (2 * Math.PI) / Math.pow(2, phaseBits) : 0;

  let re = 0;
  let im = 0;
  for (let n = 0; n < N; n++) {
    const idx = n - center;
    let steerPhase = -kd * idx * u0;
    if (qStep > 0) {
      steerPhase = Math.round(steerPhase / qStep) * qStep;
    }
    const totalPhase = kd * idx * u + steerPhase;
    const w = weights[n];
    re += w * Math.cos(totalPhase);
    im += w * Math.sin(totalPhase);
  }
  return { re, im };
}

/**
 * Normalized power pattern |AF(u)|^2 / |AF_max|^2 in linear and dB across u \in [-1, 1],
 * plus exact HPBW (deg), peak SLL (dB), and grating-lobe detection.
 */
export interface ArrayPatternMetrics {
  hpbwDeg: number;
  sllDb: number;
  hasGratingLobe: boolean;
  directivityLinear: number;
  directivityDb: number;
  taperEff: number;
  peakGainLossDb: number;
}

export function analyzeUlaPattern(
  weights: readonly number[],
  dLambda: number,
  scanDeg: number,
  phaseBits = 0,
  numSamples = 2401,
): ArrayPatternMetrics {
  const u0 = Math.sin(scanDeg * DEG2RAD);
  const sumW = weights.reduce((a, b) => a + b, 0);
  const idealPeak = Math.max(Math.abs(sumW), 1e-12);

  // Sample in theta \in [-90, 90] deg for direct HPBW & SLL measurement
  const thetas = new Float64Array(numSamples);
  const mags = new Float64Array(numSamples);
  let maxMag = 0;
  let peakIdx = 0;

  for (let i = 0; i < numSamples; i++) {
    const th = -90 + (180 * i) / (numSamples - 1);
    thetas[i] = th;
    const c = weightedUlaAf(weights, dLambda, Math.sin(th * DEG2RAD), u0, phaseBits);
    const m = Math.hypot(c.re, c.im);
    mags[i] = m;
    if (m > maxMag) {
      maxMag = m;
      peakIdx = i;
    }
  }

  // Normalize to maxMag
  const invPeak = 1 / Math.max(maxMag, 1e-12);
  const norm = new Float64Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    norm[i] = mags[i] * invPeak;
  }

  // Measure HPBW (-3.0103 dB -> amplitude 1/sqrt(2)) around main-beam peak closest to scanDeg
  const targetPeakIdx = Math.round(((scanDeg + 90) / 180) * (numSamples - 1));
  // Search local peak near targetPeakIdx
  let mbIdx = targetPeakIdx;
  const searchHalf = Math.max(5, Math.round(numSamples / 36));
  for (
    let i = Math.max(0, targetPeakIdx - searchHalf);
    i <= Math.min(numSamples - 1, targetPeakIdx + searchHalf);
    i++
  ) {
    if (norm[i] > norm[mbIdx]) mbIdx = i;
  }

  const halfAmp = Math.SQRT1_2;
  let leftDeg = thetas[0];
  for (let i = mbIdx; i > 0; i--) {
    if (norm[i - 1] <= halfAmp && norm[i] >= halfAmp) {
      const frac = (halfAmp - norm[i - 1]) / Math.max(norm[i] - norm[i - 1], 1e-12);
      leftDeg = thetas[i - 1] + frac * (thetas[i] - thetas[i - 1]);
      break;
    }
  }
  let rightDeg = thetas[numSamples - 1];
  for (let i = mbIdx; i < numSamples - 1; i++) {
    if (norm[i] >= halfAmp && norm[i + 1] <= halfAmp) {
      const frac = (norm[i] - halfAmp) / Math.max(norm[i] - norm[i + 1], 1e-12);
      rightDeg = thetas[i] + frac * (thetas[i + 1] - thetas[i]);
      break;
    }
  }
  const hpbwDeg = Math.max(0.1, rightDeg - leftDeg);

  // Locate first nulls flanking main beam
  let leftNull = 0;
  for (let i = mbIdx - 1; i > 0; i--) {
    if (norm[i] <= norm[i - 1] && norm[i] <= norm[i + 1]) {
      leftNull = i;
      break;
    }
  }
  let rightNull = numSamples - 1;
  for (let i = mbIdx + 1; i < numSamples - 1; i++) {
    if (norm[i] <= norm[i - 1] && norm[i] <= norm[i + 1]) {
      rightNull = i;
      break;
    }
  }

  // Peak sidelobe outside [leftNull, rightNull]
  let maxSll = 0;
  for (let i = 0; i < numSamples; i++) {
    if (i >= leftNull && i <= rightNull) continue;
    if (norm[i] > maxSll) maxSll = norm[i];
  }
  const sllDb = maxSll > 1e-9 ? 20 * Math.log10(maxSll) : -120;

  // Directivity of isotropic-element linear array along axis:
  // D = 2 |AF(u_0)|^2 / \int_{-1}^{1} |AF(u)|^2 du  (exact by spherical integration over \cos\theta' = u)
  const nInt = 1024;
  const du = 2 / nInt;
  let integral = 0;
  for (let i = 0; i <= nInt; i++) {
    const u = -1 + i * du;
    const c = weightedUlaAf(weights, dLambda, u, u0, phaseBits);
    const p = c.re * c.re + c.im * c.im;
    const wTrap = i === 0 || i === nInt ? 0.5 : 1;
    integral += wTrap * p;
  }
  integral *= du;
  const peakPower = mags[peakIdx] * mags[peakIdx];
  const directivityLinear = integral > 1e-15 ? (2 * peakPower) / integral : 1;
  const directivityDb = 10 * Math.log10(Math.max(directivityLinear, 1e-12));

  const vis = visibleRegionPsi(dLambda, scanDeg);
  const peakGainLossDb = 20 * Math.log10(Math.max(mags[mbIdx] / idealPeak, 1e-9));

  return {
    hpbwDeg,
    sllDb,
    hasGratingLobe: vis.hasGratingLobe,
    directivityLinear,
    directivityDb,
    taperEff: taperEfficiency(weights),
    peakGainLossDb,
  };
}

/**
 * Exact closed-form analytical directivity of an N-element isotropic ULA
 * with weights w_n, spacing d/\lambda, and scan angle \theta_0:
 * D = |\sum w_n|^2 / \sum_{m,n} w_m w_n \mathrm{sinc}(2 (m-n) d/\lambda) \cos(2\pi (m-n) (d/\lambda) u_0).
 */
export function exactUlaDirectivity(
  weights: readonly number[],
  dLambda: number,
  scanDeg: number,
): number {
  const N = weights.length;
  const u0 = Math.sin(scanDeg * DEG2RAD);
  let sumW = 0;
  for (let i = 0; i < N; i++) sumW += weights[i];
  const num = sumW * sumW;

  let denom = 0;
  for (let m = 0; m < N; m++) {
    for (let n = 0; n < N; n++) {
      const diff = m - n;
      if (diff === 0) {
        denom += weights[m] * weights[n];
      } else {
        const arg = 2 * Math.PI * diff * dLambda;
        const sincTerm = Math.sin(arg) / arg;
        const cosTerm = Math.cos(arg * u0);
        denom += weights[m] * weights[n] * sincTerm * cosTerm;
      }
    }
  }
  return denom > 1e-15 ? num / denom : 1;
}

/**
 * 2D Planar Rectangular Array separable factor in (u, v) direction-cosine space:
 * |AF(u, v)| = |AF_x(u - u_0)| * |AF_y(v - v_0)|.
 */
export function planarArrayAf(
  nx: number,
  ny: number,
  dxLambda: number,
  dyLambda: number,
  u: number,
  v: number,
  u0: number,
  v0: number,
): number {
  const psix = 2 * Math.PI * dxLambda * (u - u0);
  const psiy = 2 * Math.PI * dyLambda * (v - v0);
  return uniformUlaAf(nx, psix) * uniformUlaAf(ny, psiy);
}

/**
 * Mean RMS phase quantization gain loss approximation (Ruze / Mailloux):
 * L_q(dB) \approx -10 log10(1 - \pi^2 / (3 \cdot 4^B)) \approx +4.343 \pi^2 / (3 \cdot 4^B).
 */
export function quantizationLossDb(bits: number): number {
  if (bits <= 0) return 0;
  const sigma2 = (Math.PI * Math.PI) / (3 * Math.pow(4, bits));
  return -10 * Math.log10(Math.max(1 - sigma2, 1e-6));
}

/**
 * Beam broadening factor for scanning from broadside to \theta_0:
 * HPBW(\theta_0) \approx HPBW(0^\circ) / \cos\theta_0 (for large N not near endfire).
 */
export function scanBroadeningRatio(scanDeg: number): number {
  const c = Math.cos(scanDeg * DEG2RAD);
  return 1 / Math.max(c, 0.05);
}

/**
 * Single-null projection steering vector:
 * Given desired steering vector a_d and interferer vector a_i,
 * w = a_d - ((a_i^H a_d) / (a_i^H a_i)) a_i places an exact zero at u_i.
 */
export function nullSteeredWeights(
  nElements: number,
  dLambda: number,
  uDes: number,
  uNull: number,
): Complex[] {
  const kd = 2 * Math.PI * dLambda;
  const ad: Complex[] = [];
  const ai: Complex[] = [];
  for (let n = 0; n < nElements; n++) {
    ad.push({ re: Math.cos(kd * n * uDes), im: Math.sin(kd * n * uDes) });
    ai.push({ re: Math.cos(kd * n * uNull), im: Math.sin(kd * n * uNull) });
  }
  // Inner product a_i^H a_d
  let ipRe = 0;
  let ipIm = 0;
  for (let n = 0; n < nElements; n++) {
    ipRe += ai[n].re * ad[n].re + ai[n].im * ad[n].im;
    ipIm += ai[n].re * ad[n].im - ai[n].im * ad[n].re;
  }
  const denom = nElements;
  const alphaRe = ipRe / denom;
  const alphaIm = ipIm / denom;

  return ad.map((d, n) => ({
    re: d.re - (alphaRe * ai[n].re - alphaIm * ai[n].im),
    im: d.im - (alphaRe * ai[n].im + alphaIm * ai[n].re),
  }));
}

/**
 * Evaluate complex inner product w^H a(u) for arbitrary complex weights.
 */
export function evalComplexWeights(
  weights: readonly Complex[],
  dLambda: number,
  u: number,
): Complex {
  const kd = 2 * Math.PI * dLambda;
  let re = 0;
  let im = 0;
  for (let n = 0; n < weights.length; n++) {
    const c = Math.cos(kd * n * u);
    const s = Math.sin(kd * n * u);
    // w_n^* * e^{j kd n u}
    re += weights[n].re * c + weights[n].im * s;
    im += weights[n].re * s - weights[n].im * c;
  }
  return { re, im };
}
