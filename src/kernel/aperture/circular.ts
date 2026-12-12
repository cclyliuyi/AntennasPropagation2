import { besselJ, brentRoot } from '../core/special.ts';

/**
 * Closed-form normalized pattern for circular aperture E_a(rho) = (1 - rho^2)^n.
 * x = pi * (D_a / lambda) * sin(theta).
 * f_n(x) = 2^(n+1) * (n+1)! * J_{n+1}(x) / x^(n+1), normalized to 1 at x = 0.
 */
export function jincFamily(n: number, x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-7) {
    // Taylor expansion: 1 - x^2 / (4*(n+2))
    return 1 - (ax * ax) / (4 * (n + 2));
  }
  let fact = 1;
  for (let k = 2; k <= n + 1; k++) fact *= k;
  const scale = Math.pow(2, n + 1) * fact;
  return (scale * besselJ(n + 1, ax)) / Math.pow(ax, n + 1);
}

/**
 * Exact taper efficiency of circular aperture E_a(rho) = (1 - rho^2)^n.
 */
export function jincTaperEfficiency(n: number): number {
  return (2 * n + 1) / ((n + 1) * (n + 1));
}

/**
 * Closed-form normalized pattern for circular aperture with pedestal + parabolic taper:
 * E_a(rho) = C + (1 - C) * (1 - rho^2), where C = 10^(edgeDb / 20) in (0, 1].
 * x = pi * (D_a / lambda) * sin(theta).
 */
export function pedestalParabolic(edgeDb: number, x: number): number {
  const C = Math.pow(10, edgeDb / 20);
  const f0 = jincFamily(0, x); // 2 J1(x)/x
  const f1 = jincFamily(1, x); // 8 J2(x)/x^2
  const w0 = C * 0.5;
  const w1 = (1 - C) * 0.25;
  return (w0 * f0 + w1 * f1) / (w0 + w1);
}

/**
 * Exact taper efficiency of circular pedestal + parabolic aperture distribution.
 * Matches Golden Value G-04 to 4+ significant figures.
 */
export function pedestalParabolicEfficiency(edgeDb: number): number {
  const C = Math.pow(10, edgeDb / 20);
  const num = C + 0.5 * (1 - C);
  const den = C * C + C * (1 - C) + ((1 - C) * (1 - C)) / 3;
  return (num * num) / den;
}

export interface CircularAnalyticMetrics {
  hpbwRadFactor: number; // HPBW in units of lambda / Da (radians)
  hpbwDegFactor: number; // HPBW in degrees * (lambda / Da)
  firstNullFactor: number; // First null sin(theta) in units of lambda / Da
  sllDb: number;
  etaT: number;
}

function solveCircularMetrics(
  signedFn: (x: number) => number,
  etaT: number,
  firstNullBracket: [number, number],
): CircularAnalyticMetrics {
  const xNull = brentRoot(signedFn, firstNullBracket[0], firstNullBracket[1], 1e-13);
  const x3db = brentRoot((x) => Math.abs(signedFn(x)) - Math.SQRT1_2, 1e-7, xNull * 0.999, 1e-13);

  const hpbwRadFactor = (2 * x3db) / Math.PI;
  const hpbwDegFactor = (hpbwRadFactor * 180) / Math.PI;
  const firstNullFactor = xNull / Math.PI;

  // Scan for max sidelobe magnitude in [xNull, xNull + 8]
  const hi = xNull + 8;
  const steps = 1000;
  let bestX = xNull + 1.5;
  let bestVal = 0;
  for (let i = 1; i <= steps; i++) {
    const x = xNull + ((hi - xNull) * i) / steps;
    const v = Math.abs(signedFn(x));
    if (v > bestVal) {
      bestVal = v;
      bestX = x;
    }
  }
  let a = Math.max(xNull, bestX - 8 / steps);
  let b = Math.min(hi, bestX + 8 / steps);
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let iter = 0; iter < 50; iter++) {
    const c = b - gr * (b - a);
    const d = a + gr * (b - a);
    if (Math.abs(signedFn(c)) > Math.abs(signedFn(d))) b = d;
    else a = c;
  }
  const sllDb = 20 * Math.log10(Math.max(1e-12, Math.abs(signedFn(0.5 * (a + b)))));

  return { hpbwRadFactor, hpbwDegFactor, firstNullFactor, sllDb, etaT };
}

/**
 * Exact analytic metrics for circular (1 - rho^2)^n aperture (n = 0, 1, 2).
 * Matches Golden Value G-03.
 */
export function jincAnalyticMetrics(n: number): CircularAnalyticMetrics {
  const brackets: Record<number, [number, number]> = {
    0: [3.2, 4.4],
    1: [4.5, 5.8],
    2: [5.8, 7.2],
  };
  const br = brackets[n] ?? [3.0 + n * 1.2, 5.0 + n * 1.6];
  return solveCircularMetrics((x) => jincFamily(n, x), jincTaperEfficiency(n), br);
}

/**
 * Exact analytic metrics for circular pedestal + parabolic aperture (edgeDb <= 0).
 * Matches Golden Value G-04.
 */
export function pedestalParabolicMetrics(edgeDb: number): CircularAnalyticMetrics {
  return solveCircularMetrics(
    (x) => pedestalParabolic(edgeDb, x),
    pedestalParabolicEfficiency(edgeDb),
    [3.5, 5.5],
  );
}

// 16-pt GL nodes on [-1, 1] for fast 64-pt radial Hankel transform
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

/**
 * Numerical Hankel transform of circularly symmetric aperture distribution E_a(rho) on rho in [0, 1].
 * Evaluates f(u) = int_0^1 E_a(rho) * J_0(pi * DaLambda * u * rho) * rho drho, normalized to f(0) = 1.
 */
export function hankelPattern(
  evalEa: (rho: number) => number,
  DaLambda: number,
  uGrid: number[],
  panels = 4,
): { mag: number[]; db: number[]; etaT: number } {
  const rhos: number[] = [];
  const weights: number[] = [];
  const eas: number[] = [];
  const h = 1 / panels;
  let intE = 0;
  let intE2 = 0;

  for (let p = 0; p < panels; p++) {
    const mid = (p + 0.5) * h;
    const half = 0.5 * h;
    for (let i = 0; i < 16; i++) {
      const rho = mid + half * GL16_X[i];
      const w = GL16_W[i] * half * rho;
      const ea = evalEa(rho);
      rhos.push(rho);
      weights.push(w);
      eas.push(ea);
      intE += w * ea;
      intE2 += w * ea * ea;
    }
  }

  // Since int_0^1 rho drho = 0.5, eta_t = (int_0^1 Ea rho drho)^2 / (0.5 * int_0^1 |Ea|^2 rho drho)
  const etaT = intE2 > 1e-15 ? (intE * intE) / (0.5 * intE2) : 0;
  const f0 = Math.abs(intE) > 1e-15 ? Math.abs(intE) : 1;

  const mag = new Array<number>(uGrid.length);
  const db = new Array<number>(uGrid.length);
  const piDa = Math.PI * DaLambda;

  for (let k = 0; k < uGrid.length; k++) {
    const x = piDa * Math.abs(uGrid[k]);
    let sum = 0;
    for (let j = 0; j < rhos.length; j++) {
      sum += weights[j] * eas[j] * besselJ(0, x * rhos[j]);
    }
    const m = Math.abs(sum) / f0;
    mag[k] = m;
    db[k] = 20 * Math.log10(Math.max(1e-6, m));
  }

  return { mag, db, etaT };
}
