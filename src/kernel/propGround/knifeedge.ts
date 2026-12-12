import { C0 } from '../constants.ts';

/**
 * Fresnel cosine and sine integrals:
 * C(t) = int_0^t cos(pi/2 * u^2) du
 * S(t) = int_0^t sin(pi/2 * u^2) du
 *
 * Accuracy < 1e-12 across all real t:
 * - |t| <= 1.8: rapidly converging Taylor series
 * - |t| > 1.8: Lentz continued fraction for int_x^inf exp(j*pi/2*u^2) du = x * exp(j*pi/2*x^2) * S(-j*pi*x^2)
 */
export function propFresnelCS(t: number): { C: number; S: number } {
  const sign = t < 0 ? -1 : 1;
  const x = Math.abs(t);
  if (x === 0) return { C: 0, S: 0 };

  if (x <= 1.8) {
    const halfPi = Math.PI / 2;
    const x2 = x * x;
    const arg = halfPi * x2;
    const arg2 = arg * arg;

    let cSum = 0;
    let sSum = 0;
    let cTerm = x;
    let sTerm = (x * arg) / 3;
    // Wait: compute terms via factorial ratio cleanly
    let factEven = 1; // (2n)!
    let powEven = 1; // (pi/2 * x^2)^(2n)
    let factOdd = 1; // (2n+1)!
    let powOdd = arg; // (pi/2 * x^2)^(2n+1)

    for (let n = 0; n < 24; n++) {
      const sgn = n % 2 === 0 ? 1 : -1;
      cTerm = (sgn * powEven * x) / (factEven * (4 * n + 1));
      sTerm = (sgn * powOdd * x) / (factOdd * (4 * n + 3));
      cSum += cTerm;
      sSum += sTerm;
      if (Math.abs(cTerm) < 1e-16 && Math.abs(sTerm) < 1e-16) break;
      powEven *= arg2;
      factEven *= (2 * n + 1) * (2 * n + 2);
      powOdd *= arg2;
      factOdd *= (2 * n + 2) * (2 * n + 3);
    }
    return { C: sign * cSum, S: sign * sSum };
  }

  // Modified Lentz continued fraction for S(u) = 1 / (u + 1 / (1 + 2 / (u + 3 / (1 + ...))))
  // where u = -j * pi * x^2.
  const uIm = -Math.PI * x * x;
  const tiny = 1e-30;

  // Complex arithmetic inlined for speed
  let fRe = 0;
  let fIm = uIm; // b0 = u? No: cf = 1 / (u + 1/(1 + 2/(u + ...)))
  // Evaluate D = u + 1/(1 + 2/(u + 3/(1 + ...))), then S = 1 / D.
  // Modified Lentz starting with f = b0 = u
  fRe = 0;
  fIm = uIm;
  let cRe = fRe;
  let cIm = fIm;
  let dRe = 0;
  let dIm = 0;

  for (let k = 1; k <= 80; k++) {
    const a = k; // numerator a_k = k (1, 2, 3, 4, ...)
    // b_k alternates: k odd -> 1; k even -> u = -j*pi*x^2
    const bRe = k % 2 === 1 ? 1 : 0;
    const bIm = k % 2 === 1 ? 0 : uIm;

    // d = b + a * d
    let tRe = bRe + a * dRe;
    let tIm = bIm + a * dIm;
    if (Math.hypot(tRe, tIm) < tiny) {
      tRe = tiny;
      tIm = 0;
    }
    const dDen = tRe * tRe + tIm * tIm;
    dRe = tRe / dDen;
    dIm = -tIm / dDen;

    // c = b + a / c
    const cDen = cRe * cRe + cIm * cIm;
    cRe = bRe + (a * cRe) / cDen;
    cIm = bIm - (a * cIm) / cDen;
    if (Math.hypot(cRe, cIm) < tiny) {
      cRe = tiny;
      cIm = 0;
    }

    // delta = c * d
    const delRe = cRe * dRe - cIm * dIm;
    const delIm = cRe * dIm + cIm * dRe;

    const nfRe = fRe * delRe - fIm * delIm;
    const nfIm = fRe * delIm + fIm * delRe;
    fRe = nfRe;
    fIm = nfIm;

    if (Math.hypot(delRe - 1, delIm) < 1e-14) break;
  }

  // S(u) = 1 / f
  const fDen = fRe * fRe + fIm * fIm;
  const sRe = fRe / fDen;
  const sIm = -fIm / fDen;

  // tail = x * exp(j * pi/2 * x^2) * S(u)
  const phi = 0.5 * Math.PI * x * x;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  const tailRe = x * (cosP * sRe - sinP * sIm);
  const tailIm = x * (cosP * sIm + sinP * sRe);

  // C(x) + j S(x) = (0.5 + 0.5j) - tail
  return {
    C: sign * (0.5 - tailRe),
    S: sign * (0.5 - tailIm),
  };
}

/**
 * Complex Fresnel-Kirchhoff diffraction factor F(nu) = E / E_fs.
 * F(nu) = ((1 + j) / 2) * [(0.5 - C(nu)) - j * (0.5 - S(nu))]
 */
export function diffractionF(nu: number): { re: number; im: number; mag: number; phaseDeg: number } {
  const { C, S } = propFresnelCS(nu);
  const a = 0.5 - C;
  const b = -(0.5 - S); // real and imag of [(0.5 - C) - j(0.5 - S)]
  // Multiply by (1 + j)/2
  const re = 0.5 * (a - b);
  const im = 0.5 * (a + b);
  const mag = Math.hypot(re, im);
  const phaseDeg = (Math.atan2(im, re) * 180) / Math.PI;
  return { re, im, mag, phaseDeg };
}

/**
 * Exact knife-edge diffraction loss J(nu) in dB (positive = attenuation, negative = lit-zone gain).
 */
export function knifeEdgeLossDb(nu: number): number {
  const { mag } = diffractionF(nu);
  if (mag <= 1e-15) return 200;
  return -20 * Math.log10(mag);
}

/**
 * ITU-R P.526 engineering approximation for knife-edge diffraction loss (valid for nu > -0.78).
 * J_ITU(nu) = 6.9 + 20 * log10(sqrt((nu - 0.1)^2 + 1) + nu - 0.1)
 */
export function knifeEdgeItuDb(nu: number): number {
  if (nu <= -0.78) return 0;
  const v = nu - 0.1;
  return 6.9 + 20 * Math.log10(Math.sqrt(v * v + 1) + v);
}

/**
 * Deep-shadow asymptotic formula J(nu) ~ 12.953 + 20 * log10(nu) (nu >> 1).
 */
export function knifeEdgeAsymptoticDb(nu: number): number {
  if (nu <= 0.1) return 0;
  return 12.953 + 20 * Math.log10(nu);
}

/**
 * Fresnel-Kirchhoff diffraction parameter nu from obstacle height h (m, positive = blocks LoS),
 * distances d1M, d2M (m), and wavelength lambdaM (m).
 * nu = h * sqrt(2 * (d1 + d2) / (lambda * d1 * d2)) = sqrt(2) * h / r1
 */
export function nuFromGeometry(hM: number, d1M: number, d2M: number, lambdaM: number): number {
  if (d1M <= 0 || d2M <= 0 || lambdaM <= 0) return 0;
  return hM * Math.sqrt((2 * (d1M + d2M)) / (lambdaM * d1M * d2M));
}

export function nuFromFreqKm(hM: number, d1Km: number, d2Km: number, freqHz: number): number {
  const lambda = C0 / freqHz;
  return nuFromGeometry(hM, d1Km * 1000, d2Km * 1000, lambda);
}

/**
 * Invert exact J(nu) = targetDb for nu >= -0.78 (where J is strictly monotonically increasing).
 */
export function invertKnifeEdgeLoss(targetDb: number): number {
  if (targetDb <= -0.01) return -0.78;
  let lo = -0.78;
  let hi = 50;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    if (knifeEdgeLossDb(mid) < targetDb) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Pre-sampled Cornu spiral points for plotting t in [-tMax, tMax].
 */
export function cornuSpiralPoints(tMax: number = 5, count: number = 320): Array<{ t: number; C: number; S: number }> {
  const pts: Array<{ t: number; C: number; S: number }> = [];
  for (let i = 0; i <= count; i++) {
    const t = -tMax + (2 * tMax * i) / count;
    const { C, S } = propFresnelCS(t);
    pts.push({ t, C, S });
  }
  return pts;
}

/**
 * Bullington equivalent single-knife-edge loss (P1 multi-obstacle approximation).
 * Given profile samples (xKm, effHeightM) and endpoints (0, h1M) -> (dKm, h2M).
 */
export function bullingtonLossDb(
  xKm: number[],
  effHeightM: number[],
  h1M: number,
  h2M: number,
  freqHz: number,
): { nu: number; lossDb: number; xEqKm: number; hEqM: number } {
  const n = xKm.length;
  const dKm = xKm[n - 1];
  let maxSlopeTx = -Infinity;
  let maxSlopeRx = -Infinity;

  for (let i = 1; i < n - 1; i++) {
    const d1 = xKm[i];
    const d2 = dKm - d1;
    const sTx = (effHeightM[i] - h1M) / d1;
    const sRx = (effHeightM[i] - h2M) / d2;
    if (sTx > maxSlopeTx) maxSlopeTx = sTx;
    if (sRx > maxSlopeRx) maxSlopeRx = sRx;
  }

  // Intersection of the two horizon rays: h1 + maxSlopeTx * x = h2 + maxSlopeRx * (d - x)
  const denom = maxSlopeTx + maxSlopeRx;
  if (Math.abs(denom) < 1e-9) {
    return { nu: -10, lossDb: 0, xEqKm: dKm / 2, hEqM: 0 };
  }
  const xEqKm = Math.max(0.01 * dKm, Math.min(0.99 * dKm, (h2M - h1M + maxSlopeRx * dKm) / denom));
  const hEqM = h1M + maxSlopeTx * xEqKm;
  const hLosAtEq = h1M + ((h2M - h1M) * xEqKm) / dKm;
  const hExcess = hEqM - hLosAtEq;
  const nu = nuFromFreqKm(hExcess, xEqKm, dKm - xEqKm, freqHz);
  return { nu, lossDb: knifeEdgeLossDb(nu), xEqKm, hEqM };
}

/**
 * Deygout recursive multi-knife-edge diffraction loss (P1, up to 3 edges: main + left/right sub-paths).
 */
export function deygoutLossDb(
  xKm: number[],
  effHeightM: number[],
  h1M: number,
  h2M: number,
  freqHz: number,
): { totalLossDb: number; mainNu: number; mainIdx: number; subCount: number } {
  const lambda = C0 / freqHz;

  function findPeak(iStart: number, iEnd: number, hStart: number, hEnd: number) {
    const x0 = xKm[iStart];
    const x1 = xKm[iEnd];
    const spanKm = x1 - x0;
    let bestNu = -Infinity;
    let bestIdx = -1;
    for (let i = iStart + 1; i < iEnd; i++) {
      const d1Km = xKm[i] - x0;
      const d2Km = x1 - xKm[i];
      const hLos = hStart + ((hEnd - hStart) * d1Km) / spanKm;
      const hExc = effHeightM[i] - hLos;
      const nu = nuFromGeometry(hExc, d1Km * 1000, d2Km * 1000, lambda);
      if (nu > bestNu) {
        bestNu = nu;
        bestIdx = i;
      }
    }
    return { bestNu, bestIdx };
  }

  const main = findPeak(0, xKm.length - 1, h1M, h2M);
  if (main.bestIdx < 0) return { totalLossDb: 0, mainNu: -5, mainIdx: 0, subCount: 0 };

  let total = knifeEdgeLossDb(main.bestNu);
  let subCount = 1;

  // Only add secondary sub-edges when main obstacle has significant diffraction (nu > -0.78)
  if (main.bestNu > -0.78) {
    const left = findPeak(0, main.bestIdx, h1M, effHeightM[main.bestIdx]);
    if (left.bestIdx > 0 && left.bestNu > -0.78) {
      total += Math.max(0, knifeEdgeLossDb(left.bestNu));
      subCount++;
    }
    const right = findPeak(main.bestIdx, xKm.length - 1, effHeightM[main.bestIdx], h2M);
    if (right.bestIdx > main.bestIdx && right.bestNu > -0.78) {
      total += Math.max(0, knifeEdgeLossDb(right.bestNu));
      subCount++;
    }
  }

  return { totalLossDb: total, mainNu: main.bestNu, mainIdx: main.bestIdx, subCount };
}
