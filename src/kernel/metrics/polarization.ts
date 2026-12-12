// Polarization Engine (Spec §3.2, §9.1–9.4)
// IEEE Convention: Looking ALONG the direction of propagation (+z), clockwise = RHCP.
// For e^{+j*omega*t} propagating along +z: E = (x_hat * E1 + y_hat * E2 * exp(j*delta)) * exp(-jkz).
// delta = phase by which y leads x:
//   delta = -90°, E1 = E2  => x_hat - j y_hat => RHCP
//   delta = +90°, E1 = E2  => x_hat + j y_hat => LHCP

export type PolarizationSense = 'linear' | 'RH' | 'LH';

export interface JonesVector {
  // Normalized complex vector: [ex_re + j ex_im, ey_re + j ey_im], |ex|^2 + |ey|^2 = 1
  exRe: number;
  exIm: number;
  eyRe: number;
  eyIm: number;
}

export interface PolarizationEllipseResult {
  e1: number;
  e2: number;
  deltaDeg: number;
  /** Semi-major axis OA */
  oa: number;
  /** Semi-minor axis OB */
  ob: number;
  /** Axial ratio OA/OB >= 1 (Infinity for pure linear) */
  arLinear: number;
  /** Axial ratio in dB = 20*log10(AR) (Infinity for pure linear) */
  arDb: number;
  /** Tilt angle tau in degrees in [-90, 90] (angle of major axis from +x) */
  tiltDeg: number;
  /** IEEE sense: 'RH', 'LH', or 'linear' */
  sense: PolarizationSense;
  /** Cross-polarization discrimination XPD in dB (Infinity for ideal circular, 0 for linear) */
  xpdDb: number;
  /** Unit Jones vector */
  jones: JonesVector;
  /** Poincaré sphere coordinates: 2*tau (longitude, deg), 2*chi (latitude, deg), Stokes S1,S2,S3 */
  poincare: {
    lon2TauDeg: number;
    lat2ChiDeg: number;
    s1: number;
    s2: number;
    s3: number;
  };
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Wrap angle to (-180, 180]
 */
function wrap180(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Compute polarization ellipse parameters from component amplitudes E1, E2 >= 0 and phase deltaDeg (y leads x).
 */
export function polarizationEllipse(
  e1: number,
  e2: number,
  deltaDeg: number,
): PolarizationEllipseResult {
  const E1 = Math.max(0, e1);
  const E2 = Math.max(0, e2);
  const dWrap = wrap180(deltaDeg);
  const dRad = dWrap * DEG_TO_RAD;

  const e1sq = E1 * E1;
  const e2sq = E2 * E2;
  const normSq = e1sq + e2sq;
  if (normSq <= 1e-24) {
    return polarizationEllipse(1, 0, 0);
  }
  const norm = Math.sqrt(normSq);

  const disc = Math.sqrt(Math.max(0, e1sq * e1sq + e2sq * e2sq + 2 * e1sq * e2sq * Math.cos(2 * dRad)));
  const oa = Math.sqrt(0.5 * (normSq + disc));
  const obSq = Math.max(0, 0.5 * (normSq - disc));
  const ob = Math.sqrt(obSq);

  const isLinear =
    ob < 1e-9 * oa ||
    Math.abs(dWrap) < 0.01 ||
    Math.abs(Math.abs(dWrap) - 180) < 0.01 ||
    E1 < 1e-12 ||
    E2 < 1e-12;

  const arLinear = isLinear ? Infinity : oa / ob;
  const arDb = isLinear ? Infinity : 20 * Math.log10(arLinear);

  // Tilt angle tau: tan(2*tau) = 2*E1*E2*cos(delta) / (E1^2 - E2^2)
  let tiltDeg = 0.5 * Math.atan2(2 * E1 * E2 * Math.cos(dRad), e1sq - e2sq) * RAD_TO_DEG;
  if (!isLinear && Math.abs(arLinear - 1) < 1e-9) {
    tiltDeg = 0; // Circular has undefined tilt
  }

  // Sense: delta < 0 (y lags x, e.g. -90°) => RHCP; delta > 0 (y leads x, +90°) => LHCP
  let sense: PolarizationSense = 'linear';
  if (!isLinear) {
    sense = dWrap < 0 ? 'RH' : 'LH';
  }

  const xpdDb = xpdFromAr(arLinear);

  const jones: JonesVector = {
    exRe: E1 / norm,
    exIm: 0,
    eyRe: (E2 * Math.cos(dRad)) / norm,
    eyIm: (E2 * Math.sin(dRad)) / norm,
  };

  // Normalized Stokes parameters (IEEE: S3 < 0 for RHCP or S3 = -2 E1 E2 sin(delta) / normSq => +1 for RHCP!)
  // Convention: North pole (2*chi = +90°) = LHCP or RHCP. Let's use chi = -atan(1/AR) for RH, +atan(1/AR) for LH per Spec §8 S4:
  // "庞加莱球坐标 (2τ, 2χ), tan χ = ∓ 1/AR" (- for RH, + for LH)
  const chiRad = isLinear ? 0 : (sense === 'RH' ? -1 : 1) * Math.atan(1 / arLinear);
  const twoTau = 2 * tiltDeg * DEG_TO_RAD;
  const twoChi = 2 * chiRad;
  const s1 = Math.cos(twoChi) * Math.cos(twoTau);
  const s2 = Math.cos(twoChi) * Math.sin(twoTau);
  const s3 = Math.sin(twoChi);

  return {
    e1: E1,
    e2: E2,
    deltaDeg: dWrap,
    oa,
    ob,
    arLinear,
    arDb,
    tiltDeg,
    sense,
    xpdDb,
    jones,
    poincare: {
      lon2TauDeg: 2 * tiltDeg,
      lat2ChiDeg: twoChi * RAD_TO_DEG,
      s1,
      s2,
      s3,
    },
  };
}

/**
 * Construct unit Jones vector from (AR_dB, tiltDeg, sense).
 * Note: For linear polarization pass arDb = Infinity or sense = 'linear'.
 */
export function jonesFromParams(
  arDb: number,
  tiltDeg: number,
  sense: PolarizationSense,
): JonesVector {
  const tau = tiltDeg * DEG_TO_RAD;
  const cosT = Math.cos(tau);
  const sinT = Math.sin(tau);

  if (sense === 'linear' || !Number.isFinite(arDb) || arDb > 120) {
    return { exRe: cosT, exIm: 0, eyRe: sinT, eyIm: 0 };
  }

  const arLin = Math.pow(10, Math.max(0, arDb) / 20);
  // In ellipse principal frame: major = 1, minor = 1/AR.
  // RHCP: E_minor = -j / AR; LHCP: E_minor = +j / AR
  const sgn = sense === 'RH' ? -1 : 1;
  const invAr = 1 / arLin;
  const norm = Math.sqrt(1 + invAr * invAr);

  // Rotate (1, j * sgn * invAr) by +tau into (x, y) frame:
  // Ex = cosT * 1 - sinT * (j * sgn * invAr) = cosT + j * (-sgn * invAr * sinT)
  // Ey = sinT * 1 + cosT * (j * sgn * invAr) = sinT + j * (+sgn * invAr * cosT)
  return {
    exRe: cosT / norm,
    exIm: (-sgn * invAr * sinT) / norm,
    eyRe: sinT / norm,
    eyIm: (sgn * invAr * cosT) / norm,
  };
}

/**
 * Orthogonal polarization Jones vector (for P3 completeness verification)
 */
export function orthogonalJones(j: JonesVector): JonesVector {
  // If v = (a, b), orthogonal unit vector is (-conj(b), conj(a))
  return {
    exRe: -j.eyRe,
    exIm: j.eyIm,
    eyRe: j.exRe,
    eyIm: -j.exIm,
  };
}

/**
 * Rotate a Jones vector counter-clockwise by angleDeg around +z (for P4 rotation invariance)
 */
export function rotateJones(j: JonesVector, angleDeg: number): JonesVector {
  const a = angleDeg * DEG_TO_RAD;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    exRe: c * j.exRe - s * j.eyRe,
    exIm: c * j.exIm - s * j.eyIm,
    eyRe: s * j.exRe + c * j.eyRe,
    eyIm: s * j.exIm + c * j.eyIm,
  };
}

/**
 * Polarization Loss Factor PLF = |rho_a^* · rho_w|^2 in [0, 1] (Hermitian inner product, Spec §3.2)
 */
export function polarizationLossFactor(
  rxAntenna: JonesVector,
  wave: JonesVector,
): { plf: number; plfDb: number } {
  // conj(rx.ex) * wave.ex + conj(rx.ey) * wave.ey
  const re =
    rxAntenna.exRe * wave.exRe +
    rxAntenna.exIm * wave.exIm +
    rxAntenna.eyRe * wave.eyRe +
    rxAntenna.eyIm * wave.eyIm;
  const im =
    rxAntenna.exRe * wave.exIm -
    rxAntenna.exIm * wave.exRe +
    rxAntenna.eyRe * wave.eyIm -
    rxAntenna.eyIm * wave.eyRe;

  const plf = Math.max(0, Math.min(1, re * re + im * im));
  const plfDb = plf > 1e-15 ? 10 * Math.log10(plf) : -Infinity;
  return { plf, plfDb };
}

/**
 * Cross-Polarization Discrimination XPD = 20*log10((AR + 1) / (AR - 1)) in dB
 */
export function xpdFromAr(arLinear: number): number {
  if (!Number.isFinite(arLinear)) return 0; // pure linear = equal RH + LH => XPD = 0 dB
  if (arLinear <= 1 + 1e-12) return Infinity;
  return 20 * Math.log10((arLinear + 1) / (arLinear - 1));
}
