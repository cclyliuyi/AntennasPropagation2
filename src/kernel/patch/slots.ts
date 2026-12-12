// Two-slot radiation model: conductance G1, mutual conductance G12, edge resistance R_edge,
// closed-form E/H patterns, HPBW, and upper-hemisphere numerical directivity (D2, S2, G-03, G-04).

import { C0 } from '../constants.ts';
import { besselJ, integrateGL } from '../core/special.ts';

function sinc(u: number): number {
  if (Math.abs(u) < 1e-8) return 1 - (u * u) / 6;
  return Math.sin(u) / u;
}

/**
 * Single radiating slot conductance G1 (Siemens) via 96-point composite Gauss-Legendre quadrature.
 * D2-s5: G1 = 1/(120*pi^2) * int_0^pi [sin(k0*W/2 * cos(u)) / cos(u)]^2 * sin^3(u) du
 */
export function slotConductanceG1(WMm: number, lambda0Mm: number): number {
  const k0W2 = (Math.PI * WMm) / lambda0Mm; // k0*W/2 = pi*W/lambda0
  const integrand = (u: number) => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const ratio = Math.abs(cu) < 1e-8 ? k0W2 : Math.sin(k0W2 * cu) / cu;
    return ratio * ratio * su * su * su;
  };
  // 6 panels * 16-pt GL = 96-point Gauss-Legendre on [0, pi]
  const integral = integrateGL(integrand, 0, Math.PI, 6);
  return integral / (120 * Math.PI * Math.PI);
}

/**
 * Mutual conductance G12 (Siemens) between two radiating slots separated by physical length L (mm).
 * D2-s6: integrand of G1 multiplied by J0(k0 * L * sin(u)).
 */
export function slotMutualConductanceG12(
  WMm: number,
  LMm: number,
  lambda0Mm: number,
): number {
  const k0W2 = (Math.PI * WMm) / lambda0Mm;
  const k0L = (2 * Math.PI * LMm) / lambda0Mm;
  const integrand = (u: number) => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const ratio = Math.abs(cu) < 1e-8 ? k0W2 : Math.sin(k0W2 * cu) / cu;
    return ratio * ratio * su * su * su * besselJ(0, k0L * su);
  };
  const integral = integrateGL(integrand, 0, Math.PI, 6);
  return integral / (120 * Math.PI * Math.PI);
}

/**
 * Resonant edge input resistance R_edge = 1 / [2 * (G1 + G12)] (Ohms).
 */
export function patchEdgeResistance(
  WMm: number,
  LMm: number,
  lambda0Mm: number,
): { g1S: number; g12S: number; g1mS: number; g12mS: number; rEdgeOhm: number } {
  const g1S = slotConductanceG1(WMm, lambda0Mm);
  const g12S = slotMutualConductanceG12(WMm, LMm, lambda0Mm);
  const rEdgeOhm = 1 / (2 * (g1S + g12S));
  return {
    g1S,
    g12S,
    g1mS: g1S * 1000,
    g12mS: g12S * 1000,
    rEdgeOhm,
  };
}

/**
 * Closed-form E-plane (xz-plane, phi=0) normalized field pattern F_E(theta) (D2-s4).
 * theta in radians, |theta| <= pi/2 (upper hemisphere).
 */
export function slotPatternE(thetaRad: number, LeMm: number, lambda0Mm: number): number {
  const k0Le2 = (Math.PI * LeMm) / lambda0Mm;
  return Math.abs(Math.cos(k0Le2 * Math.sin(thetaRad)));
}

/**
 * Closed-form H-plane (yz-plane, phi=pi/2) normalized field pattern F_H(theta) (D2-s4).
 * theta in radians, |theta| <= pi/2 (upper hemisphere).
 */
export function slotPatternH(thetaRad: number, WMm: number, lambda0Mm: number): number {
  const k0W2 = (Math.PI * WMm) / lambda0Mm;
  return Math.abs(Math.cos(thetaRad) * sinc(k0W2 * Math.sin(thetaRad)));
}

/**
 * Full 3D two-slot normalized power pattern |F(theta, phi)|^2 over infinite ground (upper hemisphere).
 * Derived from two y-directed magnetic current slots along [-W/2, W/2] at x = +-Le/2.
 */
export function twoSlotPowerPattern(
  thetaRad: number,
  phiRad: number,
  WMm: number,
  LeMm: number,
  lambda0Mm: number,
): number {
  const st = Math.sin(thetaRad);
  const ct = Math.cos(thetaRad);
  const sp = Math.sin(phiRad);
  const cp = Math.cos(phiRad);
  const k0W2 = (Math.PI * WMm) / lambda0Mm;
  const k0Le2 = (Math.PI * LeMm) / lambda0Mm;

  const slotFactor = sinc(k0W2 * st * sp);
  const arrayFactor = Math.cos(k0Le2 * st * cp);
  const polFactorSq = cp * cp + ct * ct * sp * sp;
  return polFactorSq * slotFactor * slotFactor * arrayFactor * arrayFactor;
}

/**
 * Compute HPBW (degrees) for a symmetric upper-hemisphere normalized field pattern f(theta) on [0, pi/2].
 * Returns null if the pattern never drops to 1/sqrt(2) (-3 dB) before 90° (display as "≥180°").
 */
export function computeHalfPowerBeamwidthDeg(patternFn: (thetaRad: number) => number): number | null {
  const target = Math.SQRT1_2; // -3.0103 dB in field amplitude
  const n = 360;
  let prevTheta = 0;
  let prevVal = patternFn(0);
  if (prevVal <= 0) return null;
  const norm = prevVal;
  prevVal = 1;

  for (let i = 1; i <= n; i++) {
    const theta = (i / n) * (Math.PI / 2);
    const val = patternFn(theta) / norm;
    if (val <= target) {
      // Bisection for 0.01° precision
      let lo = prevTheta;
      let hi = theta;
      for (let k = 0; k < 24; k++) {
        const mid = 0.5 * (lo + hi);
        if (patternFn(mid) / norm > target) lo = mid;
        else hi = mid;
      }
      const halfRad = 0.5 * (lo + hi);
      return (2 * halfRad * 180) / Math.PI;
    }
    prevTheta = theta;
  }
  return null;
}

/**
 * Two-slot directivity over upper hemisphere (linear and dBi), plus E/H-plane HPBW and cos^q fit.
 * Symmetry reduces phi integral to 4 * int_0^{pi/2}.
 */
export function patchDirectivity(
  WMm: number,
  LeMm: number,
  f0Hz: number,
): {
  directivityLin: number;
  directivityDbi: number;
  hpbwEDeg: number | null;
  hpbwHDeg: number | null;
  cosQFit: number;
} {
  const lambda0Mm = (C0 / f0Hz) * 1000;
  // Integrate over theta in [0, pi/2] and phi in [0, pi/2], multiply by 4 for [0, 2pi]
  const integralQuarter = integrateGL(
    (theta) => {
      const st = Math.sin(theta);
      const phiInt = integrateGL(
        (phi) => twoSlotPowerPattern(theta, phi, WMm, LeMm, lambda0Mm),
        0,
        Math.PI / 2,
        2,
      );
      return phiInt * st;
    },
    0,
    Math.PI / 2,
    3,
  );
  const totalSolidAngle = 4 * integralQuarter;
  const directivityLin = (4 * Math.PI) / totalSolidAngle;
  const directivityDbi = 10 * Math.log10(directivityLin);

  const hpbwEDeg = computeHalfPowerBeamwidthDeg((th) => slotPatternE(th, LeMm, lambda0Mm));
  const hpbwHDeg = computeHalfPowerBeamwidthDeg((th) => slotPatternH(th, WMm, lambda0Mm));

  // Least-squares fit of cos^q(theta) to average E/H power pattern on [0, 60°]
  // Used in S7② AiP array element model ("cos^q(theta) 的来历")
  let num = 0;
  let den = 0;
  for (let deg = 5; deg <= 60; deg += 5) {
    const th = (deg * Math.PI) / 180;
    const pAvg = 0.5 * (
      slotPatternE(th, LeMm, lambda0Mm) ** 2 +
      slotPatternH(th, WMm, lambda0Mm) ** 2
    );
    const lc = Math.log(Math.cos(th));
    if (pAvg > 1e-6 && lc < -1e-6) {
      // pAvg ~ cos^(2q)(theta) -> field ~ cos^q(theta) or power ~ cos^q(theta)
      // Spec G-11 says: "cos^1.2 60° 扫描损失 -3.61 dB" -> 10*log10(0.5^1.2) = -3.612 dB -> power = cos^q(theta)!
      num += lc * Math.log(pAvg);
      den += lc * lc;
    }
  }
  const cosQFit = den > 0 ? Math.max(0.5, Math.min(3.0, num / den)) : 1.2;

  return {
    directivityLin,
    directivityDbi,
    hpbwEDeg,
    hpbwHDeg,
    cosQFit,
  };
}
