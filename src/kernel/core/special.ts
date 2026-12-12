// High-precision special functions: Fresnel C(x), S(x) (|err| < 1e-12) and Bessel J_n(x) (|err| < 1e-11)

// 16-point Gauss-Legendre quadrature nodes and weights on [-1, 1]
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
 * Gauss-Legendre quadrature nodes and weights on [a, b] with M-point composite 16-pt GL panels.
 */
export function integrateGL(fn: (x: number) => number, a: number, b: number, panels = 4): number {
  const h = (b - a) / panels;
  let total = 0;
  for (let p = 0; p < panels; p++) {
    const x0 = a + p * h;
    const mid = x0 + 0.5 * h;
    const half = 0.5 * h;
    let sum = 0;
    for (let i = 0; i < 16; i++) {
      sum += GL16_W[i] * fn(mid + half * GL16_X[i]);
    }
    total += sum * half;
  }
  return total;
}

/**
 * Exact Fresnel integrals C(x) = int_0^x cos(pi/2 * t^2) dt, S(x) = int_0^x sin(pi/2 * t^2) dt.
 * Convention matches Balanis / Abramowitz & Stegun 7.3.1–7.3.2.
 * Accuracy: |err| < 1e-12 for all real x.
 */
export function fresnelCS(x: number): { c: number; s: number } {
  if (x === 0) return { c: 0, s: 0 };
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);

  // Power series for small ax <= 1.8 (rapid, machine precision)
  if (ax <= 1.8) {
    const piHalf = Math.PI * 0.5;
    const u = piHalf * ax * ax; // argument of cos/sin at endpoint
    const u2 = u * u;

    // C(x) = x * sum_{k=0}^inf (-1)^k * u^(2k) / ((2k)! * (4k+1))
    let cSum = 1;
    let termC = 1;
    for (let k = 1; k <= 30; k++) {
      termC *= -u2 / ((2 * k - 1) * (2 * k));
      const add = termC / (4 * k + 1);
      cSum += add;
      if (Math.abs(add) < 1e-16) break;
    }

    // S(x) = x * sum_{k=0}^inf (-1)^k * u^(2k+1) / ((2k+1)! * (4k+3))
    let sSum = u / 3;
    let termS = u;
    for (let k = 1; k <= 30; k++) {
      termS *= -u2 / ((2 * k) * (2 * k + 1));
      const add = termS / (4 * k + 3);
      sSum += add;
      if (Math.abs(add) < 1e-16) break;
    }

    return { c: sign * ax * cSum, s: sign * ax * sSum };
  }

  // Asymptotic expansion for large ax >= 8.0 (|err| < 1e-13)
  if (ax >= 8.0) {
    const pix = Math.PI * ax;
    const z = Math.PI * ax * ax; // pi * x^2
    const invZ2 = 1 / (z * z);
    // f(x) ~ (1/(pi*x)) * (1 - 1*3/z^2 + 1*3*5*7/z^4 - ...)
    // g(x) ~ (1/(pi^2*x^3)) * (1 - 3*5/z^2 + 3*5*7*9/z^4 - ...)
    let fSeries = 1;
    let gSeries = 1;
    let fTerm = 1;
    let gTerm = 1;
    for (let k = 1; k <= 12; k++) {
      const nextF = -fTerm * (4 * k - 3) * (4 * k - 1) * invZ2;
      const nextG = -gTerm * (4 * k - 1) * (4 * k + 1) * invZ2;
      if (Math.abs(nextF) > Math.abs(fTerm)) break;
      fTerm = nextF;
      gTerm = nextG;
      fSeries += fTerm;
      gSeries += gTerm;
      if (Math.abs(fTerm) < 1e-16 && Math.abs(gTerm) < 1e-16) break;
    }
    const f = fSeries / pix;
    const g = gSeries / (pix * z);
    const phi = 0.5 * Math.PI * ax * ax;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const c = 0.5 + f * sinPhi - g * cosPhi;
    const s = 0.5 - f * cosPhi - g * sinPhi;
    return { c: sign * c, s: sign * s };
  }

  // Moderate 1.8 < ax < 8.0: adaptive panel 16-pt Gauss-Legendre (exact to < 1e-13)
  const panels = Math.max(4, Math.ceil(ax * ax * 1.4));
  const piHalf = Math.PI * 0.5;
  const h = ax / panels;
  let c = 0;
  let s = 0;
  for (let p = 0; p < panels; p++) {
    const mid = (p + 0.5) * h;
    const half = 0.5 * h;
    let sc = 0;
    let ss = 0;
    for (let i = 0; i < 16; i++) {
      const t = mid + half * GL16_X[i];
      const ang = piHalf * t * t;
      sc += GL16_W[i] * Math.cos(ang);
      ss += GL16_W[i] * Math.sin(ang);
    }
    c += sc * half;
    s += ss * half;
  }
  return { c: sign * c, s: sign * s };
}

/**
 * Bessel function of the first kind J_n(x) for non-negative integer n (n = 0, 1, 2, 3, ...).
 * Uses convergent power series for |x| <= 18 and Hankel asymptotic expansion for |x| > 18.
 * Accuracy: |err| < 1e-12.
 */
export function besselJ(n: number, x: number): number {
  if (n < 0) {
    return (n % 2 === 0 ? 1 : -1) * besselJ(-n, x);
  }
  const sign = x < 0 && n % 2 !== 0 ? -1 : 1;
  const ax = Math.abs(x);

  if (ax === 0) return n === 0 ? 1 : 0;

  if (ax <= 18) {
    // Power series: J_n(x) = (x/2)^n * sum_{k=0}^inf (-1)^k (x/2)^(2k) / (k! (n+k)!)
    const halfX = 0.5 * ax;
    const halfX2 = halfX * halfX;
    let nFact = 1;
    for (let i = 2; i <= n; i++) nFact *= i;
    let term = Math.pow(halfX, n) / nFact;
    let sum = term;
    for (let k = 1; k <= 80; k++) {
      term *= -halfX2 / (k * (n + k));
      sum += term;
      if (Math.abs(term) < 1e-16 * Math.abs(sum)) break;
    }
    return sign * sum;
  }

  // Hankel asymptotic expansion for large ax > 18 (Abramowitz & Stegun 9.2.5)
  const mu = 4 * n * n;
  const inv8x = 1 / (8 * ax);
  const inv8x2 = inv8x * inv8x;

  // P(n, x) and Q(n, x)
  let pSum = 1;
  let qSum = (mu - 1) * inv8x;
  let pTerm = 1;
  let qTerm = qSum;

  for (let k = 1; k <= 10; k++) {
    const a1 = mu - (4 * k - 3) * (4 * k - 3);
    const a2 = mu - (4 * k - 1) * (4 * k - 1);
    const nextP = (-pTerm * a1 * a2 * inv8x2) / ((2 * k - 1) * (2 * k));

    const b1 = mu - (4 * k - 1) * (4 * k - 1);
    const b2 = mu - (4 * k + 1) * (4 * k + 1);
    const nextQ = (-qTerm * b1 * b2 * inv8x2) / ((2 * k) * (2 * k + 1));

    if (Math.abs(nextP) > Math.abs(pTerm)) break;
    pTerm = nextP;
    qTerm = nextQ;
    pSum += pTerm;
    qSum += qTerm;
    if (Math.abs(pTerm) < 1e-16 && Math.abs(qTerm) < 1e-16) break;
  }

  const chi = ax - (0.5 * n + 0.25) * Math.PI;
  const val = Math.sqrt(2 / (Math.PI * ax)) * (pSum * Math.cos(chi) - qSum * Math.sin(chi));
  return sign * val;
}

/**
 * Brent's root-finding algorithm on bracket [a, b] where f(a)*f(b) <= 0.
 */
export function brentRoot(
  fn: (x: number) => number,
  a0: number,
  b0: number,
  tol = 1e-12,
  maxIter = 120,
): number {
  let a = a0;
  let b = b0;
  let fa = fn(a);
  let fb = fn(b);
  if (Math.abs(fa) <= tol) return a;
  if (Math.abs(fb) <= tol) return b;
  if (fa * fb > 0) {
    throw new Error(`brentRoot: root not bracketed on [${a}, ${b}] (fa=${fa}, fb=${fb})`);
  }

  let c = a;
  let fc = fa;
  let d = b - a;
  let e = d;

  for (let iter = 0; iter < maxIter; iter++) {
    if ((fb > 0 && fc > 0) || (fb < 0 && fc < 0)) {
      c = a;
      fc = fa;
      d = b - a;
      e = d;
    }
    if (Math.abs(fc) < Math.abs(fb)) {
      a = b;
      b = c;
      c = a;
      fa = fb;
      fb = fc;
      fc = fa;
    }
    const tol1 = 2 * Number.EPSILON * Math.abs(b) + 0.5 * tol;
    const xm = 0.5 * (c - b);
    if (Math.abs(xm) <= tol1 || fb === 0) return b;

    if (Math.abs(e) >= tol1 && Math.abs(fa) > Math.abs(fb)) {
      const s = fb / fa;
      let p: number;
      let q: number;
      if (a === c) {
        p = 2 * xm * s;
        q = 1 - s;
      } else {
        const q1 = fa / fc;
        const r = fb / fc;
        p = s * (2 * xm * q1 * (q1 - r) - (b - a) * (r - 1));
        q = (q1 - 1) * (r - 1) * (s - 1);
      }
      if (p > 0) q = -q;
      p = Math.abs(p);
      if (2 * p < Math.min(3 * xm * q - Math.abs(tol1 * q), Math.abs(e * q))) {
        e = d;
        d = p / q;
      } else {
        d = xm;
        e = d;
      }
    } else {
      d = xm;
      e = d;
    }
    a = b;
    fa = fb;
    b += Math.abs(d) > tol1 ? d : xm >= 0 ? tol1 : -tol1;
    fb = fn(b);
  }
  return b;
}

export const EULER_GAMMA = 0.5772156649015329;

/**
 * High-precision Sine Integral Si(x) = int_0^x (sin t / t) dt,
 * Cosine Integral Ci(x) = gamma + ln(|x|) + int_0^|x| ((cos t - 1) / t) dt,
 * and Cin(x) = int_0^|x| ((1 - cos t) / t) dt = gamma + ln(|x|) - Ci(x).
 * Uses convergent power series (|x| <= 4), composite 16-pt Gauss-Legendre (4 < |x| < 32),
 * and asymptotic expansion (|x| >= 32). Accuracy: |err| < 1e-12 for all x > 0.
 */
export function sineCosineIntegral(x: number): { si: number; ci: number; cin: number } {
  if (x === 0) return { si: 0, ci: -Infinity, cin: 0 };
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);

  if (ax <= 4.0) {
    // Power series:
    // Si(x) = sum_{k=0}^inf (-1)^k x^{2k+1} / ((2k+1) * (2k+1)!)
    // Cin(x) = sum_{k=1}^inf (-1)^{k-1} x^{2k} / (2k * (2k)!)
    const x2 = ax * ax;
    let siTerm = ax;
    let siSum = siTerm;
    for (let k = 1; k <= 35; k++) {
      siTerm *= -x2 / (2 * k * (2 * k + 1));
      const add = siTerm / (2 * k + 1);
      siSum += add;
      if (Math.abs(add) < 1e-16 * Math.abs(siSum)) break;
    }

    let cinTerm = x2 / 2;
    let cinSum = cinTerm / 2;
    for (let k = 2; k <= 35; k++) {
      cinTerm *= -x2 / ((2 * k - 1) * (2 * k));
      const add = cinTerm / (2 * k);
      cinSum += add;
      if (Math.abs(add) < 1e-16 * Math.abs(cinSum)) break;
    }

    const ci = EULER_GAMMA + Math.log(ax) - cinSum;
    return { si: sign * siSum, ci, cin: cinSum };
  }

  if (ax >= 32.0) {
    // Asymptotic expansion (Abramowitz & Stegun 5.2.34–35):
    // Si(x) = pi/2 - f(x)*cos(x) - g(x)*sin(x)
    // Ci(x) = f(x)*sin(x) - g(x)*cos(x)
    const invX = 1 / ax;
    const invX2 = invX * invX;
    let fSum = 1;
    let fTerm = 1;
    let gSum = 1;
    let gTerm = 1;
    for (let k = 1; k <= 14; k++) {
      const nextF = -fTerm * (2 * k - 1) * (2 * k) * invX2;
      const nextG = -gTerm * (2 * k) * (2 * k + 1) * invX2;
      if (Math.abs(nextF) > Math.abs(fTerm)) break;
      fTerm = nextF;
      gTerm = nextG;
      fSum += fTerm;
      gSum += gTerm;
      if (Math.abs(fTerm) < 1e-16 && Math.abs(gTerm) < 1e-16) break;
    }
    const f = fSum * invX;
    const g = gSum * invX2;
    const sx = Math.sin(ax);
    const cx = Math.cos(ax);
    const si = Math.PI * 0.5 - f * cx - g * sx;
    const ci = f * sx - g * cx;
    const cin = EULER_GAMMA + Math.log(ax) - ci;
    return { si: sign * si, ci, cin };
  }

  // Moderate range 4 < ax < 32: composite 16-pt Gauss-Legendre (< 1e-13)
  const panels = Math.max(8, Math.ceil(ax * 2.5));
  const si = integrateGL((t) => (t < 1e-8 ? 1 - (t * t) / 6 : Math.sin(t) / t), 0, ax, panels);
  const cin = integrateGL(
    (t) => (t < 1e-8 ? 0.5 * t - (t * t * t) / 24 : (1 - Math.cos(t)) / t),
    0,
    ax,
    panels,
  );
  const ci = EULER_GAMMA + Math.log(ax) - cin;
  return { si: sign * si, ci, cin };
}

export function sineIntegral(x: number): number {
  return sineCosineIntegral(x).si;
}

export function cosineIntegral(x: number): number {
  return sineCosineIntegral(x).ci;
}

export function cinIntegral(x: number): number {
  return sineCosineIntegral(x).cin;
}

