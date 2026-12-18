// AiP planar array & Metasurface Generalized Snell's Law with phase quantization (D7, S7②③, G-11, P9).

import { C0 } from '../constants.ts';

export interface MetasurfaceResult {
  pLambda: number;
  stepDeg: number;
  thetaIDeg: number;
  thetaRDeg: number | null; // null if evanescent (|sin theta_r| > 1)
  sinThetaR: number;
  supercellLambda: number | null;
  peakNumericDeg: number;
  targetPeakDeg: number | null;
  mirrorPeakDeg: number | null;
  specularResidualDb: number;
  quantLobeDb: number;
  anglesDeg: number[];
  patternDb: number[];
  idealPatternDb: number[];
  unitPhasesDeg: number[];
}

export interface AipArrayResult {
  fGhz: number;
  lambda0Mm: number;
  halfLambdaMm: number;
  nPerSide: number;
  spacingLambda: number;
  spacingMm: number;
  apertureSideMm: number;
  apertureLimitDbi: number;
  scanDeg: number;
  cosQ: number;
  scanLossDb: number;
  anglesDeg: number[];
  patternDb: number[];
}

/**
 * Generalized Snell's Law of reflection (D7-s5, G-11):
 * sin(theta_r) - sin(theta_i) = (lambda / 2pi) * (dPhi / dx) = (stepDeg / 360) / pLambda
 */
export function snellDeflectionDeg(
  pLambda: number,
  stepDeg: number,
  thetaIDeg = 0,
): { sinThetaR: number; thetaRDeg: number | null; supercellLambda: number | null } {
  const sinTi = Math.sin((thetaIDeg * Math.PI) / 180);
  const sinThetaR = sinTi + (stepDeg / 360) / pLambda;
  const supercellLambda = Math.abs(sinThetaR - sinTi) > 1e-9 ? 1 / Math.abs(sinThetaR - sinTi) : null;
  if (Math.abs(sinThetaR) > 1 + 1e-12) {
    return { sinThetaR, thetaRDeg: null, supercellLambda };
  }
  const thetaRDeg = (Math.asin(Math.max(-1, Math.min(1, sinThetaR))) * 180) / Math.PI;
  return { sinThetaR, thetaRDeg, supercellLambda };
}

/**
 * Quantize phase angle (radians) to B bits (0 or Infinity => unquantized).
 * Matches Chapter 5 quantization convention.
 */
export function quantizePhaseRad(phiRad: number, bits: number): number {
  if (!Number.isFinite(bits) || bits <= 0) return phiRad;
  const levels = 1 << bits;
  const step = (2 * Math.PI) / levels;
  // Wrap to [0, 2pi)
  let wrapped = phiRad % (2 * Math.PI);
  if (wrapped < 0) wrapped += 2 * Math.PI;
  return Math.round(wrapped / step) * step;
}

/**
 * Compute metasurface far-field reflection pattern (P9 compares only the continuous, propagating order)
 * with optional 3-bit / 2-bit / 1-bit phase quantization.
 */
export function metasurfacePattern(params: {
  pLambda: number;
  stepDeg: number;
  thetaIDeg?: number;
  bits?: number; // Infinity for ideal, or 3, 2, 1
  nCells?: number;
  nAngles?: number;
}): MetasurfaceResult {
  const {
    pLambda,
    stepDeg,
    thetaIDeg = 0,
    bits = Infinity,
    nCells = 48,
    nAngles = 721,
  } = params;

  const { sinThetaR, thetaRDeg, supercellLambda } = snellDeflectionDeg(pLambda, stepDeg, thetaIDeg);
  const sinTi = Math.sin((thetaIDeg * Math.PI) / 180);
  const stepRad = (stepDeg * Math.PI) / 180;

  const idealPhases: number[] = [];
  const quantPhases: number[] = [];
  for (let n = 0; n < nCells; n++) {
    // Reflection phase profile Phi_n = -n * stepRad creates beam at sin(theta_r) = sin(theta_i) + step/(2pi*p)
    const phiIdeal = -n * stepRad;
    idealPhases.push(phiIdeal);
    quantPhases.push(quantizePhaseRad(phiIdeal, bits));
  }

  const evalPattern = (phases: number[], thDeg: number) => {
    const thRad = (thDeg * Math.PI) / 180;
    const sinT = Math.sin(thRad);
    let re = 0;
    let im = 0;
    for (let n = 0; n < nCells; n++) {
      // Phase of scattered wave: k0 * n * p * (sin(theta) - sin(theta_i)) + Phi_n
      const psi = 2 * Math.PI * n * pLambda * (sinT - sinTi) + phases[n];
      re += Math.cos(psi);
      im += Math.sin(psi);
    }
    return Math.hypot(re, im) / nCells;
  };

  const anglesDeg: number[] = [];
  const magQuant: number[] = [];
  const magIdeal: number[] = [];
  for (let i = 0; i < nAngles; i++) {
    const deg = -90 + (180 * i) / (nAngles - 1);
    anglesDeg.push(deg);
    const mI = evalPattern(idealPhases, deg);
    const mQ = evalPattern(quantPhases, deg);
    magIdeal.push(mI);
    magQuant.push(mQ);
  }

  // Refine local maxima in the visible hemisphere. For 1-bit reflection, the
  // conjugate pair is symmetric about sin(theta_i) in u, not in angle.
  const peaks: {angle:number; u:number; amplitude:number}[] = [];
  for (let i=0; i<nAngles; i++) {
    if (magQuant[i] < (magQuant[i-1] ?? 0) || magQuant[i] < (magQuant[i+1] ?? 0)) continue;
    let lo = anglesDeg[Math.max(0,i-1)], hi = anglesDeg[Math.min(nAngles-1,i+1)];
    for (let k=0;k<18;k++) {
      const a = (2*lo+hi)/3, b = (lo+2*hi)/3;
      if (evalPattern(quantPhases,a) > evalPattern(quantPhases,b)) hi=b;
      else lo=a;
    }
    const angle = (hi+lo)/2;
    peaks.push({angle,u:Math.sin(angle*Math.PI/180),amplitude:evalPattern(quantPhases,angle)});
  }
  peaks.sort((a,b)=>b.amplitude-a.amplitude);
  const bestVal = peaks[0].amplitude;
  const peakNumericDeg = peaks[0].angle;
  const nearOrder = (u:number) => Math.abs(u)>1+1e-12 ? null :
    peaks.find(p=>Math.abs(p.u-u) < 1/(nCells*pLambda))?.angle ?? null;
  const targetPeakDeg = nearOrder(sinThetaR);
  const mirror = bits === 1 ? nearOrder(2*sinTi-sinThetaR) : null;
  const mirrorPeakDeg = mirror !== targetPeakDeg ? mirror : null;

  // Shared unit-amplitude reference remains well defined even if the ideal
  // order is outside the visible region.
  const normRef = 1;
  const patternDb = magQuant.map((m) => Math.max(-45, 20 * Math.log10(Math.max(m / normRef, 1e-6))));
  const idealPatternDb = magIdeal.map((m) => Math.max(-45, 20 * Math.log10(Math.max(m / normRef, 1e-6))));

  // Measure specular reflection residual at theta = thetaI (only meaningful when deflected away from specular)
  const specVal = evalPattern(quantPhases, thetaIDeg) / Math.max(bestVal, 1e-12);
  const specularResidualDb = Math.max(-45, 20 * Math.log10(Math.max(specVal, 1e-6)));

  // Compare the second strongest distinct local maximum to the strongest.
  const quantLobeDb = 20 * Math.log10(Math.max((peaks[1]?.amplitude ?? 0) / Math.max(bestVal,1e-12),1e-6));
  const unitPhasesDeg = quantPhases.map((p) => {
    let d = ((-p * 180) / Math.PI) % 360;
    if (d < 0) d += 360;
    return d;
  });

  return {
    pLambda,
    stepDeg,
    thetaIDeg,
    thetaRDeg,
    sinThetaR,
    supercellLambda,
    peakNumericDeg,
    targetPeakDeg,
    mirrorPeakDeg,
    specularResidualDb,
    quantLobeDb,
    anglesDeg,
    patternDb,
    idealPatternDb,
    unitPhasesDeg,
  };
}

/**
 * AiP N×N planar microstrip array scan pattern & aperture directivity limit (S7②, G-11).
 * Calls uniform array factor × patch element power pattern cos^q(theta).
 */
export function aipArrayAnalysis(params: {
  fGhz: number;
  nPerSide: number;
  spacingLambda?: number;
  scanDeg?: number;
  cosQ?: number;
  nAngles?: number;
}): AipArrayResult {
  const {
    fGhz,
    nPerSide,
    spacingLambda = 0.5,
    scanDeg = 0,
    cosQ = 1.2,
    nAngles = 361,
  } = params;

  const lambda0Mm = (C0 / (fGhz * 1e9)) * 1000;
  const halfLambdaMm = 0.5 * lambda0Mm;
  const spacingMm = spacingLambda * lambda0Mm;
  const apertureSideMm = nPerSide * spacingMm;
  // Physical aperture directivity limit: 4*pi*A / lambda^2 = 4*pi*(N*d/lambda)^2
  const apertureLimitLin = 4 * Math.PI * (nPerSide * spacingLambda) ** 2;
  const apertureLimitDbi = 10 * Math.log10(apertureLimitLin);

  const scanRad = (scanDeg * Math.PI) / 180;
  const scanLossDb = 10 * Math.log10(Math.max(1e-6, Math.pow(Math.cos(scanRad), cosQ)));

  const anglesDeg: number[] = [];
  const patternDb: number[] = [];

  for (let i = 0; i < nAngles; i++) {
    const deg = -90 + (180 * i) / (nAngles - 1);
    const th = (deg * Math.PI) / 180;
    const psi = 2 * Math.PI * spacingLambda * (Math.sin(th) - Math.sin(scanRad));
    const af =
      Math.abs(Math.sin(0.5 * psi)) < 1e-8
        ? 1
        : Math.abs(Math.sin(0.5 * nPerSide * psi) / (nPerSide * Math.sin(0.5 * psi)));
    // Element power pattern cos^q(theta) -> field amplitude cos^(q/2)(theta)
    const elemField = Math.pow(Math.max(0, Math.cos(th)), 0.5 * cosQ);
    const totalField = af * elemField;
    anglesDeg.push(deg);
    patternDb.push(Math.max(-40, 20 * Math.log10(Math.max(totalField, 1e-6))));
  }

  return {
    fGhz,
    lambda0Mm,
    halfLambdaMm,
    nPerSide,
    spacingLambda,
    spacingMm,
    apertureSideMm,
    apertureLimitDbi,
    scanDeg,
    cosQ,
    scanLossDb,
    anglesDeg,
    patternDb,
  };
}
