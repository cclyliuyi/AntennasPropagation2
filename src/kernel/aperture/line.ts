import { integrateGL, brentRoot } from '../core/special.ts';

export type LineTaperKind = 'uniform' | 'cosine' | 'cos2' | 'pedestalCos';

/**
 * Exact Chapter 5 Uniform Linear Array Factor (normalized to 1 at broadside u = 0).
 * Reused directly by Chapter 6 S0 (Array -> Aperture continuous limit) and S7 (Slot Waveguide).
 * @param N number of elements
 * @param dLambda element spacing in wavelengths (d / lambda)
 * @param u direction cosine u = sin(theta) (or u - u0 with progressive phase)
 */
export function uniformArrayFactor(N: number, dLambda: number, u: number): number {
  const psiHalf = Math.PI * dLambda * u;
  const denom = Math.sin(psiHalf);
  if (Math.abs(denom) < 1e-12) {
    // Check sign parity at grating lobe psiHalf = m * pi
    return 1;
  }
  return Math.abs(Math.sin(N * psiHalf) / (N * denom));
}

export interface ArrayAperturePoint {
  N: number;
  L: number;
  dLambda: number;
  hpbwDeg: number;
  firstSllDb: number;
  gratingLobes: number[];
}

/**
 * Computes exact metrics for an N-element uniform array of fixed total aperture length L (d = L / N).
 * Matches Golden Value G-01 when L = 8 lambda.
 */
export function arrayToApertureMetrics(L: number, N: number): ArrayAperturePoint {
  const dLambda = L / N;
  const firstNullU = 1 / L;

  // Find u_3dB in (0, firstNullU) where |AF(u)| = 1/sqrt(2)
  const target = Math.SQRT1_2;
  const u3db = brentRoot(
    (u) => uniformArrayFactor(N, dLambda, u) - target,
    1e-9,
    firstNullU * 0.999,
    1e-13,
  );
  const hpbwDeg = 2 * (Math.asin(Math.min(1, u3db)) * 180) / Math.PI;

  // Find first sidelobe peak between firstNullU (1/L) and second null (2/L)
  // Note: for N=2, 2/L = 1/d is a grating lobe, so handle N >= 3 cleanly
  const uLo = firstNullU;
  const uHi = Math.min(2 / L, 1 / dLambda - 1e-6);
  let bestU = 0.5 * (uLo + uHi);
  let bestVal = 0;
  const steps = 400;
  for (let i = 1; i < steps; i++) {
    const u = uLo + ((uHi - uLo) * i) / steps;
    const val = uniformArrayFactor(N, dLambda, u);
    if (val > bestVal) {
      bestVal = val;
      bestU = u;
    }
  }
  // Golden-section refinement around bestU
  let a = Math.max(uLo, bestU - (uHi - uLo) / steps);
  let b = Math.min(uHi, bestU + (uHi - uLo) / steps);
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let iter = 0; iter < 50; iter++) {
    const c = b - gr * (b - a);
    const d = a + gr * (b - a);
    if (uniformArrayFactor(N, dLambda, c) > uniformArrayFactor(N, dLambda, d)) {
      b = d;
    } else {
      a = c;
    }
  }
  const sllLin = uniformArrayFactor(N, dLambda, 0.5 * (a + b));
  const firstSllDb = 20 * Math.log10(Math.max(1e-12, sllLin));

  // Grating lobes inside visible region |u| <= 1 (m != 0, u_m = m / dLambda)
  const gratingLobes: number[] = [];
  const maxM = Math.floor(dLambda + 1e-9);
  for (let m = -maxM; m <= maxM; m++) {
    if (m === 0) continue;
    const um = m / dLambda;
    if (Math.abs(um) <= 1 + 1e-9) {
      gratingLobes.push(um);
    }
  }

  return { N, L, dLambda, hpbwDeg, firstSllDb, gratingLobes };
}

/**
 * Continuous 1D uniform aperture pattern: |sinc(L * u)| = |sin(pi L u)/(pi L u)|.
 */
export function continuousLineUniform(L: number, u: number): number {
  const x = Math.PI * L * u;
  if (Math.abs(x) < 1e-12) return 1;
  return Math.abs(Math.sin(x) / x);
}

/**
 * Closed-form normalized 1D aperture amplitude patterns as a function of X_norm = (a / lambda) * u.
 */
export function linePatternClosedForm(kind: LineTaperKind, au: number): number {
  const x = Math.PI * au; // X = pi * (a/lambda) * u
  if (kind === 'uniform') {
    return Math.abs(x) < 1e-12 ? 1 : Math.abs(Math.sin(x) / x);
  }
  if (kind === 'cosine') {
    // f(u) = cos(X) / (1 - (2X/pi)^2), normalized to 1 at X=0
    const r = (2 * au); // 2X/pi = 2*a*u/lambda
    if (Math.abs(Math.abs(r) - 1) < 1e-9) {
      return Math.PI / 4;
    }
    return Math.abs(Math.cos(x) / (1 - r * r));
  }
  if (kind === 'cos2') {
    // E_a = cos^2(pi x'/a) = 0.5 * (1 + cos(2 pi x'/a))
    // f(u) = sinc(au) / (1 - au^2)
    if (Math.abs(au) < 1e-12) return 1;
    if (Math.abs(Math.abs(au) - 1) < 1e-9) return 0.5;
    return Math.abs((Math.sin(x) / x) / (1 - au * au));
  }
  // pedestalCos: E_a = 0.5 + 0.5 * cos(pi x'/a)
  // Integral of 0.5 is 0.5; integral of 0.5*cos(pi x) on [-0.5,0.5] is 1/pi
  // Sum at u=0 is 0.5 + 1/pi
  const fU = Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x;
  const r = 2 * au;
  const fC = Math.abs(Math.abs(r) - 1) < 1e-9 ? Math.PI / 4 : Math.cos(x) / (1 - r * r);
  const wU = 0.5;
  const wC = 1 / Math.PI;
  return Math.abs((wU * fU + wC * fC) / (wU + wC));
}

/**
 * Exact taper efficiency eta_t for standard 1D aperture distributions.
 */
export function lineTaperEfficiency(kind: LineTaperKind): number {
  if (kind === 'uniform') return 1;
  if (kind === 'cosine') return 8 / (Math.PI * Math.PI); // 0.810569469
  if (kind === 'cos2') return 2 / 3; // 0.666666667
  // 0.5 + 0.5 cos(pi x) on [-0.5, 0.5]:
  // int E = 0.5 + 1/pi
  // int E^2 = int (0.25 + 0.5 cos + 0.25 cos^2) = 0.25 + 1/pi + 0.125 = 0.375 + 1/pi
  const intE = 0.5 + 1 / Math.PI;
  const intE2 = 0.375 + 1 / Math.PI;
  return (intE * intE) / intE2; // 0.965768...
}

export interface LineAnalyticMetrics {
  kind: LineTaperKind;
  hpbwRadFactor: number; // HPBW in units of lambda / a (radians)
  hpbwDegFactor: number; // HPBW in degrees * (lambda / a)
  firstNullFactor: number; // First null u in units of lambda / a
  sllDb: number;
  etaT: number;
}

/**
 * Computes exact closed-form metrics (HPBW, first null, SLL, eta_t) for standard 1D line distributions.
 * Matches Golden Value G-02.
 */
export function lineAnalyticMetrics(kind: LineTaperKind): LineAnalyticMetrics {
  const firstNullMap: Record<LineTaperKind, number> = {
    uniform: 1.0,
    cosine: 1.5,
    cos2: 2.0,
    pedestalCos: 1.155, // solved accurately below
  };

  // Find exact first null for pedestalCos or verify others
  let firstNull = firstNullMap[kind];
  if (kind === 'pedestalCos') {
    const signedFn = (au: number) => {
      const x = Math.PI * au;
      const fU = Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x;
      const r = 2 * au;
      const fC = Math.abs(Math.abs(r) - 1) < 1e-9 ? Math.PI / 4 : Math.cos(x) / (1 - r * r);
      return 0.5 * fU + (1 / Math.PI) * fC;
    };
    firstNull = brentRoot(signedFn, 1.0, 1.4, 1e-13);
  }

  const au3db = brentRoot(
    (au) => linePatternClosedForm(kind, au) - Math.SQRT1_2,
    1e-9,
    firstNull * 0.999,
    1e-13,
  );
  const hpbwRadFactor = 2 * au3db;
  const hpbwDegFactor = (hpbwRadFactor * 180) / Math.PI;

  // Search for max sidelobe in [firstNull, firstNull + 2.5]
  let bestAu = firstNull + 0.4;
  let bestVal = 0;
  const Nscan = 1200;
  const hi = firstNull + 2.5;
  for (let i = 1; i <= Nscan; i++) {
    const au = firstNull + ((hi - firstNull) * i) / Nscan;
    const v = linePatternClosedForm(kind, au);
    if (v > bestVal) {
      bestVal = v;
      bestAu = au;
    }
  }
  // Refine with golden section
  let a = Math.max(firstNull, bestAu - 2.5 / Nscan);
  let b = Math.min(hi, bestAu + 2.5 / Nscan);
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let iter = 0; iter < 50; iter++) {
    const c = b - gr * (b - a);
    const d = a + gr * (b - a);
    if (linePatternClosedForm(kind, c) > linePatternClosedForm(kind, d)) b = d;
    else a = c;
  }
  const sllDb = 20 * Math.log10(Math.max(1e-12, linePatternClosedForm(kind, 0.5 * (a + b))));

  return {
    kind,
    hpbwRadFactor,
    hpbwDegFactor,
    firstNullFactor: firstNull,
    sllDb,
    etaT: lineTaperEfficiency(kind),
  };
}

/**
 * Direct numerical 1D aperture integration on [-L/2, L/2].
 * Evaluates f(u) = int_{-L/2}^{L/2} w(x/L) * exp(j*(phase(x/L) + 2*pi*x*u)) dx
 * Returns normalized linear magnitude array for each u in uGrid.
 */
export function pattern1D(
  weightFn: (xNorm: number) => number, // xNorm in [-0.5, 0.5]
  phaseFn: (xNorm: number) => number, // radians, xNorm in [-0.5, 0.5]
  lengthLambda: number,
  uGrid: number[],
  panels = 8,
): { mag: number[]; db: number[]; peakMag: number } {
  // Precompute Gauss-Legendre sample nodes on [-0.5, 0.5]
  const nPts = panels * 16;
  // Use simple high-order composite midpoint/GL via integrateGL on Re & Im
  const mag = new Array<number>(uGrid.length);
  let peak = 0;

  // Fast pre-sampled 128-pt composite 16-pt GL table on [-0.5, 0.5]
  const xs: number[] = [];
  const wr: number[] = [];
  const wi: number[] = [];
  const GL16_X = [
    -0.9894009349916499, -0.9445750230732326, -0.8656312023878318, -0.755404408355003,
    -0.6178762444026438, -0.45801677765722737, -0.2816035507792589, -0.09501250983763744,
    0.09501250983763744, 0.2816035507792589, 0.45801677765722737, 0.6178762444026438,
    0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
  ];
  const GL16_W = [
    0.027152459411754095, 0.062253523938647894, 0.09515851168249279, 0.12462897125553388,
    0.14959598881657674, 0.16915651939500254, 0.18260341504492359, 0.1894506104550685,
    0.1894506104550685, 0.18260341504492359, 0.16915651939500254, 0.14959598881657674,
    0.12462897125553388, 0.09515851168249279, 0.062253523938647894, 0.027152459411754095,
  ];

  const h = 1 / panels;
  for (let p = 0; p < panels; p++) {
    const mid = -0.5 + (p + 0.5) * h;
    const half = 0.5 * h;
    for (let i = 0; i < 16; i++) {
      const xn = mid + half * GL16_X[i];
      const w = weightFn(xn) * GL16_W[i] * half;
      const ph = phaseFn(xn);
      xs.push(xn);
      wr.push(w * Math.cos(ph));
      wi.push(w * Math.sin(ph));
    }
  }

  const twoPiL = 2 * Math.PI * lengthLambda;
  for (let k = 0; k < uGrid.length; k++) {
    const kL = twoPiL * uGrid[k];
    let re = 0;
    let im = 0;
    for (let j = 0; j < nPts; j++) {
      const ang = kL * xs[j];
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      re += wr[j] * c - wi[j] * s;
      im += wr[j] * s + wi[j] * c;
    }
    const m = Math.hypot(re, im);
    mag[k] = m;
    if (m > peak) peak = m;
  }

  const safePeak = peak > 1e-15 ? peak : 1;
  const db = mag.map((m) => 20 * Math.log10(Math.max(1e-6, m / safePeak)));
  return { mag: mag.map((m) => m / safePeak), db, peakMag: peak };
}

/**
 * Exact broadside gain loss (and phase efficiency) due to quadratic phase error
 * phi(x) = -2*pi*s*(2x)^2 on x in [-0.5, 0.5], where s is max edge phase lag in wavelengths.
 * Matches Golden Value G-05 to < 0.0001 dB.
 */
export function quadraticPhaseLoss(
  taper: 'uniform' | 'cosine',
  s: number,
): { etaPh: number; lossDb: number } {
  const w = taper === 'uniform' ? () => 1 : (x: number) => Math.cos(Math.PI * x);
  const w0 = taper === 'uniform' ? 1 : 2 / Math.PI;
  const re = integrateGL((x) => w(x) * Math.cos(8 * Math.PI * s * x * x), -0.5, 0.5, 6);
  const im = integrateGL((x) => -w(x) * Math.sin(8 * Math.PI * s * x * x), -0.5, 0.5, 6);
  const etaPh = (re * re + im * im) / (w0 * w0);
  const lossDb = -10 * Math.log10(Math.max(1e-12, etaPh));
  return { etaPh, lossDb };
}

/**
 * Extracts HPBW (in deg, u), first null, and max sidelobe level (dB) from a normalized 1D pattern cut on u in [-1, 1].
 */
export function extractCutMetrics(uGrid: ArrayLike<number>, magNorm: ArrayLike<number>): {
  peakU: number;
  hpbwU: number;
  hpbwDeg: number;
  firstNullU: number | null;
  maxSllDb: number;
} {
  const n = uGrid.length;
  let peakIdx = 0;
  let peakVal = -1;
  for (let i = 0; i < n; i++) {
    if (magNorm[i] > peakVal) {
      peakVal = magNorm[i];
      peakIdx = i;
    }
  }
  const peakU = uGrid[peakIdx];
  const half = Math.SQRT1_2 * peakVal;

  // Walk right from peak to find -3 dB and first null
  let uRight = uGrid[n - 1];
  for (let i = peakIdx; i < n - 1; i++) {
    if (magNorm[i] >= half && magNorm[i + 1] < half) {
      const t = (half - magNorm[i]) / (magNorm[i + 1] - magNorm[i]);
      uRight = uGrid[i] + t * (uGrid[i + 1] - uGrid[i]);
      break;
    }
  }
  // Walk left from peak to find -3 dB
  let uLeft = uGrid[0];
  for (let i = peakIdx; i > 0; i--) {
    if (magNorm[i] >= half && magNorm[i - 1] < half) {
      const t = (half - magNorm[i]) / (magNorm[i - 1] - magNorm[i]);
      uLeft = uGrid[i] + t * (uGrid[i - 1] - uGrid[i]);
      break;
    }
  }

  const hpbwU = Math.max(0, uRight - uLeft);
  const thetaR = Math.asin(Math.max(-1, Math.min(1, uRight)));
  const thetaL = Math.asin(Math.max(-1, Math.min(1, uLeft)));
  const hpbwDeg = ((thetaR - thetaL) * 180) / Math.PI;

  // Find first local minimum on each side (main lobe boundary)
  let rightMinIdx = n - 1;
  for (let i = peakIdx + 1; i < n - 1; i++) {
    if (magNorm[i] <= magNorm[i - 1] && magNorm[i] <= magNorm[i + 1]) {
      rightMinIdx = i;
      break;
    }
  }
  let leftMinIdx = 0;
  for (let i = peakIdx - 1; i > 0; i--) {
    if (magNorm[i] <= magNorm[i - 1] && magNorm[i] <= magNorm[i + 1]) {
      leftMinIdx = i;
      break;
    }
  }

  const firstNullU = rightMinIdx < n - 1 ? Math.abs(uGrid[rightMinIdx] - peakU) : null;

  // Max sidelobe outside [leftMinIdx, rightMinIdx]
  let maxSl = 0;
  for (let i = 0; i < n; i++) {
    if (i > leftMinIdx && i < rightMinIdx) continue;
    if (magNorm[i] > maxSl) maxSl = magNorm[i];
  }
  const maxSllDb = maxSl > 1e-9 ? 20 * Math.log10(maxSl / peakVal) : -80;

  return { peakU, hpbwU, hpbwDeg, firstNullU, maxSllDb };
}
