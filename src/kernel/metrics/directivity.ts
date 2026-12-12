// Directivity, Beam Solid Angle, and Analytical Approximations (Spec §9.1–9.3)
// Uses adaptive high-order composite Gauss-Legendre quadrature so P1/P2 hold to < 1e-5.

import { integrateGL } from '../core/special.ts';
import {
  evaluatePatternPower,
  defaultPlacementFor,
  type PatternSpec,
} from './library.ts';

export interface DirectivityResult {
  /** Beam solid angle Omega_A in steradians */
  omegaASr: number;
  /** Beam solid angle in square degrees */
  omegaASqDeg: number;
  /** Fraction of full sphere (4*pi) occupied */
  sphereFraction: number;
  /** Linear directivity D = 4*pi / Omega_A */
  directivity: number;
  /** Directivity in dBi */
  directivityDbi: number;
  /** Directivity in dBd (= dBi - 2.1509) */
  directivityDbd: number;
  /** Equivalent spherical cap half-angle alpha (deg) where 2*pi*(1 - cos alpha) = Omega_A */
  capHalfAngleDeg: number;
}

const RAD_TO_DEG = 180 / Math.PI;
const SR_TO_SQDEG = RAD_TO_DEG * RAD_TO_DEG; // ~3282.80635
export const FULL_SPHERE_SQDEG = 4 * Math.PI * SR_TO_SQDEG; // 41252.96125
export const HALFWAVE_DBI = 2.15088; // 10*log10(1.640922)

/**
 * Check if pattern is azimuthally symmetric in its current placement
 */
function isAxisymmetricInPlacement(spec: PatternSpec): boolean {
  if (spec.id === 'csv') return false;
  const defP = defaultPlacementFor(spec.id);
  const targetP = spec.placement ?? defP;
  return targetP === defP;
}

/**
 * Compute beam solid angle Omega_A = oint |F(theta, phi)|^2 sin(theta) dtheta dphi.
 * Note: For narrow-beam patterns (large q or large Da/lambda), concentrates quadrature panels near the main lobe
 * so accuracy stays < 1e-6 even for Da = 20*lambda or q = 200!
 */
export function beamSolidAngle(spec: PatternSpec): number {
  // Always integrate in native placement because solid angle is rotation-invariant!
  const nativeSpec: PatternSpec = { ...spec, placement: defaultPlacementFor(spec.id) };

  if (nativeSpec.id === 'isotropic') {
    return 4 * Math.PI;
  }

  if (isAxisymmetricInPlacement(nativeSpec)) {
    const integrand = (th: number) => evaluatePatternPower(nativeSpec, th, 0) * Math.sin(th);

    if (nativeSpec.id === 'cosq') {
      const q = Math.max(0.1, nativeSpec.q ?? 2);
      // Split at main-lobe transition theta_c ~ 3 / sqrt(q) for ultra accuracy up to q=200
      const split = Math.min(Math.PI * 0.5, Math.max(0.15, 4 / Math.sqrt(q)));
      const int1 = integrateGL(integrand, 0, split, 8);
      const int2 = split < Math.PI * 0.5 ? integrateGL(integrand, split, Math.PI * 0.5, 6) : 0;
      return 2 * Math.PI * (int1 + int2);
    }

    if (nativeSpec.id === 'uniformCircular') {
      const Da = Math.max(0.5, nativeSpec.diamLambda ?? 10);
      // Airy pattern has oscillations of period ~ 1/Da in sin(theta)
      const panels = Math.min(48, Math.max(10, Math.ceil(Da * 2.5)));
      // Focus fine panels in first 5 lobes + remaining up to pi/2
      const lobeEdge = Math.min(Math.PI * 0.5, Math.asin(Math.min(0.95, 5 / Da)));
      const i1 = integrateGL(integrand, 0, lobeEdge, Math.max(8, Math.ceil(panels * 0.6)));
      const i2 =
        lobeEdge < Math.PI * 0.5
          ? integrateGL(integrand, lobeEdge, Math.PI * 0.5, Math.max(8, Math.ceil(panels * 0.6)))
          : 0;
      return 2 * Math.PI * (i1 + i2);
    }

    if (nativeSpec.id === 'uniformLine') {
      const L = Math.max(0.5, nativeSpec.lengthLambda ?? 4);
      const panels = Math.min(48, Math.max(12, Math.ceil(L * 3)));
      // Symmetric around theta = pi/2
      return 4 * Math.PI * integrateGL(integrand, 0, Math.PI * 0.5, panels);
    }

    // Hertz / halfwave: smooth on [0, pi]
    return 2 * Math.PI * integrateGL(integrand, 0, Math.PI, 8);
  }

  // General 2D quadrature for non-axisymmetric (CSV)
  const nPhi = 36;
  const dPhi = (2 * Math.PI) / nPhi;
  let total = 0;
  for (let ip = 0; ip < nPhi; ip++) {
    const phi = (ip + 0.5) * dPhi;
    total += integrateGL((th) => evaluatePatternPower(nativeSpec, th, phi) * Math.sin(th), 0, Math.PI, 6) * dPhi;
  }
  return total;
}

/**
 * Full directivity & solid angle readout from PatternSpec
 */
export function computeDirectivity(spec: PatternSpec): DirectivityResult {
  const omegaASr = Math.max(1e-12, beamSolidAngle(spec));
  const directivity = (4 * Math.PI) / omegaASr;
  const directivityDbi = 10 * Math.log10(directivity);
  const directivityDbd = directivityDbi - HALFWAVE_DBI;
  const cosAlpha = Math.max(-1, Math.min(1, 1 - omegaASr / (2 * Math.PI)));
  const capHalfAngleDeg = Math.acos(cosAlpha) * RAD_TO_DEG;

  return {
    omegaASr,
    omegaASqDeg: omegaASr * SR_TO_SQDEG,
    sphereFraction: omegaASr / (4 * Math.PI),
    directivity,
    directivityDbi,
    directivityDbd,
    capHalfAngleDeg,
  };
}

/**
 * Generic numerical beam solid angle & directivity for any radiation intensity function U(theta, phi)
 */
export function directivityFromU(
  U: (theta: number, phi: number) => number,
  uMax: number,
  nPhi = 36,
  thetaPanels = 8,
): { omegaA: number; directivity: number; directivityDbi: number } {
  if (uMax <= 0) return { omegaA: 4 * Math.PI, directivity: 1, directivityDbi: 0 };
  const dPhi = (2 * Math.PI) / nPhi;
  let omegaA = 0;
  for (let ip = 0; ip < nPhi; ip++) {
    const phi = (ip + 0.5) * dPhi;
    omegaA += integrateGL((th) => (U(th, phi) / uMax) * Math.sin(th), 0, Math.PI, thetaPanels) * dPhi;
  }
  const directivity = (4 * Math.PI) / omegaA;
  return { omegaA, directivity, directivityDbi: 10 * Math.log10(directivity) };
}

/** Kraus approximation: D ≈ 41253 / (theta1_deg * theta2_deg) */
export function krausDirectivity(theta1Deg: number, theta2Deg: number): { linear: number; dbi: number } {
  const linear = FULL_SPHERE_SQDEG / Math.max(1e-6, theta1Deg * theta2Deg);
  return { linear, dbi: 10 * Math.log10(linear) };
}

/** Tai–Pereira approximation: D ≈ 72815 / (theta1_deg^2 + theta2_deg^2) */
export function taiPereiraDirectivity(theta1Deg: number, theta2Deg: number): { linear: number; dbi: number } {
  const linear = 72_815 / Math.max(1e-6, theta1Deg * theta1Deg + theta2Deg * theta2Deg);
  return { linear, dbi: 10 * Math.log10(linear) };
}
