/**
 * Rain-Induced Depolarization (Dual-Axis Canting Medium Model & XPD)
 * Reference: D5-s1~s5 & Appendix A G-09
 */

export type DepolIncidentType = 'linear' | 'lhcp' | 'rhcp';

export interface OutPolarizationState {
  exMag: number;
  eyMag: number;
  deltaPhaseRad: number;
  axialRatioDb: number;
  tiltDeg: number;
}

export interface DepolResult {
  xpdExactDb: number;
  xpdApproxDb: number;
  coLossDb: number;
  deltaComplexMag: number;
  outState: OutPolarizationState;
}

interface Cpx {
  re: number;
  im: number;
}

function cAdd(a: Cpx, b: Cpx): Cpx {
  return { re: a.re + b.re, im: a.im + b.im };
}
function cSub(a: Cpx, b: Cpx): Cpx {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cScale(a: Cpx, s: number): Cpx {
  return { re: a.re * s, im: a.im * s };
}
function cAbs(a: Cpx): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Small-differential approximation for circular / 45° linear polarization:
 * XPD ≈ -20 log10(|Delta| / 2), Delta = (ln(10)/20)*dA_dB + j*dPhi_rad
 */
export function xpdSmall(dADb: number, dPhiDeg: number): { xpdDb: number; deltaMag: number } {
  const re = (Math.LN10 / 20) * dADb;
  const im = (dPhiDeg * Math.PI) / 180;
  const deltaMag = Math.hypot(re, im);
  if (deltaMag < 1e-12) return { xpdDb: Infinity, deltaMag: 0 };
  return { xpdDb: -20 * Math.log10(deltaMag / 2), deltaMag };
}

/**
 * Compute Jones output ellipse axial ratio & tilt from complex components (Ex, Ey).
 */
function polarizationEllipse(ex: Cpx, ey: Cpx): OutPolarizationState {
  const ax = cAbs(ex);
  const ay = cAbs(ey);
  const phX = Math.atan2(ex.im, ex.re);
  const phY = Math.atan2(ey.im, ey.re);
  const delta = phY - phX;

  // Stokes parameters
  const s0 = ax * ax + ay * ay;
  const s1 = ax * ax - ay * ay;
  const s2 = 2 * ax * ay * Math.cos(delta);
  const s3 = 2 * ax * ay * Math.sin(delta);

  const tiltRad = 0.5 * Math.atan2(s2, s1);
  const ellipRad = 0.5 * Math.asin(Math.max(-1, Math.min(1, s3 / Math.max(1e-15, s0))));
  const arLin = Math.abs(Math.tan(ellipRad)) < 1e-6 ? 1e6 : 1 / Math.abs(Math.tan(ellipRad));
  const axialRatioDb = Math.min(60, 20 * Math.log10(arLin));

  return {
    exMag: ax,
    eyMag: ay,
    deltaPhaseRad: delta,
    axialRatioDb,
    tiltDeg: (tiltRad * 180) / Math.PI,
  };
}

/**
 * Dual-axis medium depolarization model (D5-s1..s5).
 * Without loss of generality, T1 = exp(-a1 - j*phi1), T2 = 1 where a1 = (ln(10)/20)*dA_dB, phi1 = dPhi_rad.
 */
export function twoAxisDepol(
  dADb: number,
  dPhiDeg: number,
  pol: DepolIncidentType = 'rhcp',
  tauDeg = 45,
): DepolResult {
  const aDiff = (Math.LN10 / 20) * dADb;
  const phiRad = (dPhiDeg * Math.PI) / 180;
  // T1 = 1 (reference axis), T2 = exp(-(aDiff + j*phiRad))
  const atten2 = Math.exp(-aDiff);
  const T1: Cpx = { re: 1, im: 0 };
  const T2: Cpx = { re: atten2 * Math.cos(-phiRad), im: atten2 * Math.sin(-phiRad) };

  const { xpdDb: approxCirc, deltaMag } = xpdSmall(dADb, dPhiDeg);

  if (pol === 'lhcp' || pol === 'rhcp') {
    const co = cScale(cAdd(T1, T2), 0.5);
    const xpol = cScale(cSub(T1, T2), 0.5);
    const coMag = cAbs(co);
    const xMag = cAbs(xpol);
    const xpdExactDb = xMag < 1e-12 ? Infinity : 20 * Math.log10(coMag / xMag);
    const coLossDb = -20 * Math.log10(Math.max(1e-12, coMag));

    // Output fields in principal axis frame for incident circular polarization (1, ±j)/sqrt(2)
    const sign = pol === 'rhcp' ? -1 : 1;
    const invSqrt2 = Math.SQRT1_2;
    const exOut = cScale(T1, invSqrt2);
    const eyOut: Cpx = { re: -sign * T2.im * invSqrt2, im: sign * T2.re * invSqrt2 };

    return {
      xpdExactDb,
      xpdApproxDb: approxCirc,
      coLossDb,
      deltaComplexMag: deltaMag,
      outState: polarizationEllipse(exOut, eyOut),
    };
  }

  // Linear polarization at tilt tauDeg from principal axis 1
  const tauRad = (tauDeg * Math.PI) / 180;
  const c = Math.cos(tauRad);
  const s = Math.sin(tauRad);

  const co = cAdd(cScale(T1, c * c), cScale(T2, s * s));
  const xpol = cScale(cSub(T1, T2), s * c);
  const coMag = cAbs(co);
  const xMag = cAbs(xpol);
  const xpdExactDb = xMag < 1e-12 ? Infinity : 20 * Math.log10(coMag / xMag);
  const coLossDb = -20 * Math.log10(Math.max(1e-12, coMag));

  const sin2Tau = Math.abs(Math.sin(2 * tauRad));
  const xpdApproxDb =
    sin2Tau < 1e-9 || deltaMag < 1e-12
      ? Infinity
      : -20 * Math.log10((deltaMag * sin2Tau) / 2);

  const exOut = cScale(T1, c);
  const eyOut = cScale(T2, s);

  return {
    xpdExactDb,
    xpdApproxDb,
    coLossDb,
    deltaComplexMag: deltaMag,
    outState: polarizationEllipse(exOut, eyOut),
  };
}
