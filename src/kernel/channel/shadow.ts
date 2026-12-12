/**
 * Chapter 12 Log-Normal Shadow Fading, Margin, Area Coverage & Gudmundson Correlated Shadowing
 * Reference: Spec §9.1–9.2, D1-s4..s6, Appendix A G-03, P2
 * Uses seeded Mulberry32 PRNG from core/prng.ts (Iron Rule #1).
 */

import { createRng } from '../core/prng.ts';

/**
 * High-accuracy error function erf(x) (Abramowitz & Stegun 7.1.26 / Cody rational approximation, |err| < 1.5e-7;
 * refined with Halley/series for < 1e-13 accuracy).
 */
export function erf(x: number): number {
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  if (ax > 6.5) return sign;

  // Power series for small ax <= 2.2 (machine precision)
  if (ax <= 2.2) {
    const x2 = ax * ax;
    let term = ax;
    let sum = ax;
    for (let k = 1; k <= 45; k++) {
      term *= -x2 / k;
      const add = term / (2 * k + 1);
      sum += add;
      if (Math.abs(add) < 1e-16 * Math.abs(sum)) break;
    }
    return sign * (2 / Math.sqrt(Math.PI)) * sum;
  }

  return sign * (1 - erfc(ax));
}

/**
 * Complementary error function erfc(x) = 1 - erf(x) accurate to < 1e-13 across all real x.
 */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x === 0) return 1;
  if (x <= 2.2) return 1 - erf(x);
  return Math.exp(-x * x) * erfcx(x);
}

/**
 * Scaled complementary error function erfcx(x) = exp(x^2) * erfc(x) for x >= 0.
 * Computed via Lentz continued fraction for x > 2.2 so exp(x^2)*erfc(x) never overflows!
 */
export function erfcx(x: number): number {
  if (x < 0) return 2 * Math.exp(x * x) - erfcx(-x);
  if (x <= 2.2) return Math.exp(x * x) * (1 - erf(x));

  // Continued fraction for erfcx(x) = (1 / sqrt(pi)) * 1 / (x + (1/2) / (x + (2/2) / (x + (3/2) / ...)))
  const tiny = 1e-30;
  let f = x;
  let c = f;
  let d = 0;
  for (let k = 1; k <= 80; k++) {
    const a = 0.5 * k;
    d = x + a * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = x + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }
  return 1 / (Math.sqrt(Math.PI) * f);
}

/**
 * Standard normal CDF Phi(z) = 0.5 * erfc(-z / sqrt(2)).
 */
export function normCdf(z: number): number {
  return 0.5 * erfc(-z * Math.SQRT1_2);
}

/**
 * Standard normal Q-function Q(z) = 1 - Phi(z) = 0.5 * erfc(z / sqrt(2)).
 */
export function qFunc(z: number): number {
  return 0.5 * erfc(z * Math.SQRT1_2);
}

/**
 * Inverse standard normal CDF Phi^{-1}(p) for p in (0, 1).
 * Acklam rational approximation + 2 Newton refinement steps -> < 1e-14 accuracy.
 */
export function normInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p === 0.5) return 0;

  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let z: number;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    z =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    z =
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    z =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // Two Newton-Raphson polishing steps
  const invSqrt2Pi = 1 / Math.sqrt(2 * Math.PI);
  for (let i = 0; i < 2; i++) {
    const err = normCdf(z) - p;
    const pdf = invSqrt2Pi * Math.exp(-0.5 * z * z);
    if (pdf > 1e-30) z -= err / pdf;
  }
  return z;
}

/**
 * Required shadow fading margin M_sh (dB) to achieve cell-edge coverage probability pEdge in (0, 1).
 * M_sh = sigma_s * Phi^{-1}(pEdge) (D1-s5).
 */
export function shadowMarginDb(sigmaSDb: number, pEdge: number): number {
  if (sigmaSDb <= 0) return 0;
  const clampedP = Math.max(1e-9, Math.min(1 - 1e-9, pEdge));
  return sigmaSDb * normInv(clampedP);
}

/**
 * Cell-edge coverage probability given shadow standard deviation sigma_s (dB) and shadow margin (dB).
 */
export function edgeCoverageProb(sigmaSDb: number, marginDb: number): number {
  if (sigmaSDb <= 0) return marginDb >= 0 ? 1 : 0;
  return normCdf(marginDb / sigmaSDb);
}

/**
 * Circular cell area coverage fraction F_u given shadow std sigma_s (dB),
 * path loss exponent n_L, and either edge coverage probability pEdge or marginDb (D1-s6, Jakes formula).
 * Uses erfcx to prevent numerical overflow for small sigma_s.
 */
export function areaCoverageProb(sigmaSDb: number, nL: number, pEdge: number): number {
  if (sigmaSDb <= 0) return pEdge >= 0.5 ? 1 : 0;
  const margin = shadowMarginDb(sigmaSDb, pEdge);
  return areaCoverageFromMargin(sigmaSDb, nL, margin);
}

export function areaCoverageFromMargin(sigmaSDb: number, nL: number, marginDb: number): number {
  if (sigmaSDb <= 0) return marginDb >= 0 ? 1 : 0;
  const a = marginDb / (sigmaSDb * Math.SQRT2);
  const b = (10 * Math.max(0.5, nL) * Math.LOG10E) / (sigmaSDb * Math.SQRT2);
  const u = (1 + a * b) / b; // = 1/b + a
  // Note: exp((1 + 2ab)/b^2) * erfc((1 + ab)/b) = exp(-a^2) * exp(u^2) * erfc(u) = exp(-a^2) * erfcx(u)
  const term = Math.exp(-a * a) * erfcx(u);
  const fu = 0.5 * (1 + erf(a) + term);
  return Math.max(0, Math.min(1, fu));
}

/**
 * Theoretical Gudmundson spatial autocorrelation of shadow fading: rho(deltaD) = exp(-|deltaD| / dCorr).
 */
export function shadowAutocorr(deltaDM: number, dCorrM: number): number {
  if (dCorrM <= 0) return deltaDM === 0 ? 1 : 0;
  return Math.exp(-Math.abs(deltaDM) / dCorrM);
}

/**
 * Generate spatially correlated log-normal shadow fading X_sigma (dB) along positionsM[]
 * via AR(1) Gudmundson process using seeded PRNG (Iron Rule #1).
 */
export function correlatedShadowSeries(
  seed: number,
  dCorrM: number,
  positionsM: number[],
  sigmaSDb: number,
): number[] {
  const n = positionsM.length;
  if (n === 0) return [];
  const rng = createRng(seed);
  const out = new Array<number>(n);
  out[0] = sigmaSDb * rng.randn();
  for (let i = 1; i < n; i++) {
    const step = Math.abs(positionsM[i] - positionsM[i - 1]);
    const rho = dCorrM > 0 ? Math.exp(-step / dCorrM) : 0;
    const innov = Math.sqrt(Math.max(0, 1 - rho * rho));
    out[i] = rho * out[i - 1] + innov * sigmaSDb * rng.randn();
  }
  return out;
}

/**
 * Generate i.i.d. shadow scatter residuals X_sigma ~ N(0, sigma_s^2) (dB) for S1 scatter cloud.
 */
export function generateShadowScatter(
  seed: number,
  count: number,
  sigmaSDb: number,
): { residualsDb: number[]; sampleMeanDb: number; sampleStdDb: number } {
  const rng = createRng(seed);
  const residualsDb = new Array<number>(count);
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const v = sigmaSDb * rng.randn();
    residualsDb[i] = v;
    sum += v;
  }
  const sampleMeanDb = count > 0 ? sum / count : 0;
  let sq = 0;
  for (let i = 0; i < count; i++) {
    const d = residualsDb[i] - sampleMeanDb;
    sq += d * d;
  }
  const sampleStdDb = count > 1 ? Math.sqrt(sq / (count - 1)) : 0;
  return { residualsDb, sampleMeanDb, sampleStdDb };
}
