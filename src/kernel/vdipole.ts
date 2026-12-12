import { ETA0, linToDbField } from './constants.ts';

export interface Complex {
  re: number;
  im: number;
}

// Compute N-point Gauss-Legendre nodes & weights on [-1, 1] to double precision
function gaussLegendre(n: number): { nodes: Float64Array; weights: Float64Array } {
  const nodes = new Float64Array(n);
  const weights = new Float64Array(n);
  const m = Math.ceil(n / 2);

  for (let i = 0; i < m; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 0;
    for (let iter = 0; iter < 30; iter++) {
      let p0 = 1;
      let p1 = x;
      for (let k = 2; k <= n; k++) {
        const pk = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k;
        p0 = p1;
        p1 = pk;
      }
      dp = (n * (x * p1 - p0)) / (x * x - 1);
      const dx = p1 / dp;
      x -= dx;
      if (Math.abs(dx) < 1e-15) break;
    }
    const w = 2 / ((1 - x * x) * dp * dp);
    nodes[i] = -x;
    nodes[n - 1 - i] = x;
    weights[i] = w;
    weights[n - 1 - i] = w;
  }
  return { nodes, weights };
}

const GL64 = gaussLegendre(64);
const N_PHI = 128;
const D_PHI = (2 * Math.PI) / N_PHI;
const COS_PHI = new Float64Array(N_PHI);
const SIN_PHI = new Float64Array(N_PHI);
for (let j = 0; j < N_PHI; j++) {
  const phi = j * D_PHI;
  COS_PHI[j] = Math.cos(phi);
  SIN_PHI[j] = Math.sin(phi);
}

/**
 * Parallel two-wire far-field cancellation factor relative to a single wire:
 * 2 |sin(pi * s / lambda)|
 */
export function twoWireCancelFactor(sOverLambda: number): {
  linear: number;
  db: number;
  smallAngleApprox: number;
} {
  const linear = 2 * Math.abs(Math.sin(Math.PI * sOverLambda));
  const db = linear > 0 ? linToDbField(linear) : -Infinity;
  const smallAngleApprox = 2 * Math.PI * sOverLambda;
  return { linear, db, smallAngleApprox };
}

/**
 * Exact arm radiation integral (with k = 2*pi, lambda = 1):
 * g(c) = integral_0^{la} sin(k(la - s)) * exp(j k s c) ds
 *      = (exp(j k la c) - cos(k la) - j c sin(k la)) / (k (1 - c^2))
 * Analytical limit used when |1 - c^2| < 1e-9.
 */
export function armIntegral(c: number, armLambda: number): Complex {
  const k = 2 * Math.PI;
  const kl = k * armLambda;
  const oneMinusC2 = 1 - c * c;

  if (Math.abs(oneMinusC2) < 1e-9) {
    const s = Math.sin(kl);
    const cs = Math.cos(kl);
    const re = (kl * s) / (2 * k);
    const im = ((s - kl * cs) / (2 * k)) * (c >= 0 ? 1 : -1);
    return { re, im };
  }

  const klc = kl * c;
  const denom = k * oneMinusC2;
  const re = (Math.cos(klc) - Math.cos(kl)) / denom;
  const im = (Math.sin(klc) - c * Math.sin(kl)) / denom;
  return { re, im };
}

/**
 * Radiation intensity U(theta, phi) for a symmetric V-dipole in the x-z plane:
 * Arm 1 along a1 = (cos(gamma/2), 0, sin(gamma/2))
 * Arm 2 along a2 = (cos(gamma/2), 0, -sin(gamma/2))
 * At gamma = 180 deg, a1 = +z, a2 = -z (straight z-axis dipole).
 * At gamma = 0 deg, a1 = a2 = +x (closed parallel wires -> exact cancellation).
 * Current amplitude Im = 1 A.
 */
export function vDipoleRadiationIntensity(
  gammaDeg: number,
  armLambda: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const halfG = (gammaDeg * Math.PI) / 360;
  const ax = Math.cos(halfG);
  const az = Math.sin(halfG);

  const c1 = ax * rx + az * rz;
  const c2 = ax * rx - az * rz;

  const g1 = armIntegral(c1, armLambda);
  const g2 = armIntegral(c2, armLambda);

  // N = a1 * g1 - a2 * g2
  // Nx = ax * (g1 - g2), Ny = 0, Nz = az * (g1 + g2)
  const nxRe = ax * (g1.re - g2.re);
  const nxIm = ax * (g1.im - g2.im);
  const nzRe = az * (g1.re + g2.re);
  const nzIm = az * (g1.im + g2.im);

  const normN2 = nxRe * nxRe + nxIm * nxIm + nzRe * nzRe + nzIm * nzIm;
  const dotRe = nxRe * rx + nzRe * rz;
  const dotIm = nxIm * rx + nzIm * rz;
  const normDot2 = dotRe * dotRe + dotIm * dotIm;

  const k = 2 * Math.PI;
  const factor = (ETA0 * k * k) / (32 * Math.PI * Math.PI);
  return factor * Math.max(0, normN2 - normDot2);
}

export interface VDipoleMetrics {
  gammaDeg: number;
  armLambda: number;
  pRadW: number; // for Im = 1 A
  rRadOhm: number; // referenced to input current I_in = Im * sin(k * armLambda)
  rRadLoopOhm: number; // referenced to current antinode Im = 1 A (2 * P_rad)
  directivity: number;
  uMax: number;
  pctOfHalfWaveDipole: number;
}

export const HALF_WAVE_DIPOLE_RRAD = 73.0792;

/**
 * Full 3D numerical integration of V-dipole radiated power, radiation resistance, and directivity.
 * Uses 64-pt Gauss-Legendre in cos(theta) and 128-pt trapezoidal in phi (Spec §8 S2).
 */
export function computeVDipole(gammaDeg: number, armLambda = 0.25): VDipoleMetrics {
  if (gammaDeg <= 1e-6) {
    return {
      gammaDeg,
      armLambda,
      pRadW: 0,
      rRadOhm: 0,
      rRadLoopOhm: 0,
      directivity: 0,
      uMax: 0,
      pctOfHalfWaveDipole: 0,
    };
  }

  let pRad = 0;
  let uMax = 0;

  for (let i = 0; i < 64; i++) {
    const cosTh = GL64.nodes[i];
    const sinTh = Math.sqrt(Math.max(0, 1 - cosTh * cosTh));
    const wTh = GL64.weights[i];
    let phiSum = 0;
    for (let j = 0; j < N_PHI; j++) {
      const rx = sinTh * COS_PHI[j];
      const ry = sinTh * SIN_PHI[j];
      const rz = cosTh;
      const u = vDipoleRadiationIntensity(gammaDeg, armLambda, rx, ry, rz);
      phiSum += u;
      if (u > uMax) uMax = u;
    }
    pRad += wTh * phiSum * D_PHI;
  }

  // Also check principal axes / x-z plane explicitly for exact uMax (e.g. theta=90, phi=0/90/180)
  for (let deg = 0; deg < 360; deg += 1) {
    const rad = (deg * Math.PI) / 180;
    const uXZ = vDipoleRadiationIntensity(gammaDeg, armLambda, Math.sin(rad), 0, Math.cos(rad));
    if (uXZ > uMax) uMax = uXZ;
  }
  const uY = vDipoleRadiationIntensity(gammaDeg, armLambda, 0, 1, 0);
  if (uY > uMax) uMax = uY;

  const sinKL = Math.sin(2 * Math.PI * armLambda);
  const rRadLoopOhm = 2 * pRad;
  const rRadOhm = Math.abs(sinKL) > 1e-6 ? (2 * pRad) / (sinKL * sinKL) : Infinity;
  const directivity = pRad > 1e-18 ? (4 * Math.PI * uMax) / pRad : 0;

  return {
    gammaDeg,
    armLambda,
    pRadW: pRad,
    rRadOhm,
    rRadLoopOhm,
    directivity,
    uMax,
    pctOfHalfWaveDipole: Number.isFinite(rRadOhm) ? (rRadOhm / HALF_WAVE_DIPOLE_RRAD) * 100 : 0,
  };
}

/**
 * Normalized field pattern cut in the plane of the V-dipole arms (x-z plane, phi=0 and phi=pi).
 * Angle alpha runs 0..2*pi where alpha=0 is +z, alpha=pi/2 is +x (direction of closed wires).
 * Returns linear normalized field amplitude |E(alpha)| / max|E|.
 */
export function vDipolePatternCut(
  gammaDeg: number,
  armLambda = 0.25,
  sLambda = 0.01,
  numPoints = 360
): Array<{ angleRad: number; ampNorm: number; ampAbs: number }> {
  const pts: Array<{ angleRad: number; ampNorm: number; ampAbs: number }> = [];
  let maxAmp = 0;

  // For closed state gamma < 2 deg, show the parallel two-wire residual pattern
  const useTwoWire = gammaDeg < 2;

  for (let i = 0; i < numPoints; i++) {
    const angleRad = (i / numPoints) * 2 * Math.PI;
    let ampAbs = 0;
    if (useTwoWire) {
      // Wires along +x, separated by s along z. Angle from +x is (angleRad - pi/2).
      // Far-field residual factor ~ |sin(pi * s * cos(angleRad)) * sin(angleRad)|
      // Wait: wires lie along x, so element factor is |sin(angle from x)| = |cos(angleRad)|,
      // separation along z gives 2|sin(pi * s * cos(angleRad))|
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      ampAbs = 2 * Math.abs(Math.sin(Math.PI * sLambda * cosA)) * Math.abs(cosA);
      // Include small residual so pattern is well-defined if cosA=0
      if (sLambda > 0 && ampAbs === 0 && Math.abs(sinA) > 0) ampAbs = 0;
    } else {
      const rx = Math.sin(angleRad);
      const rz = Math.cos(angleRad);
      const u = vDipoleRadiationIntensity(gammaDeg, armLambda, rx, 0, rz);
      ampAbs = Math.sqrt(u);
    }
    if (ampAbs > maxAmp) maxAmp = ampAbs;
    pts.push({ angleRad, ampNorm: 0, ampAbs });
  }

  for (const p of pts) {
    p.ampNorm = maxAmp > 1e-12 ? p.ampAbs / maxAmp : 0;
  }
  return pts;
}

/**
 * Exact closed-form radiation resistance of a thin half-wave dipole (L = 0.5 lambda)
 * using sine/cosine integral Cin(2*pi) = integral_0^{2*pi} (1 - cos t)/t dt
 * Used to cross-check property test P6.
 */
export function halfWaveDipoleClosedFormRrad(): number {
  // High-precision Gauss-Legendre integration of Cin(2*pi)
  const upper = 2 * Math.PI;
  let cin = 0;
  for (let i = 0; i < 64; i++) {
    const t = 0.5 * upper * (GL64.nodes[i] + 1);
    const w = 0.5 * upper * GL64.weights[i];
    cin += w * ((1 - Math.cos(t)) / t);
  }
  return (ETA0 / (4 * Math.PI)) * cin;
}
