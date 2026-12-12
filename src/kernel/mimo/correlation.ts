/**
 * Envelope Correlation Coefficient (ECC): BOTH Pattern Integration & S-Parameter Formula,
 * Isotropic 3D / Clarke 2D analytic curves, and Kronecker correlation matrix builder
 * (§8.1, D2, S2, G-03, G-04, G-05, P3).
 */

import { besselJ } from '../core/special.ts';
import { CMat, cmatFromArray } from '../core/linalg.ts';
import { ComplexVal, CoupledDipoleState, evalEmbeddedPattern } from './coupling.ts';

/**
 * 3D isotropic uniform scattering ECC for ideal point antennas: rho_c = sin(kd)/(kd), rho_e = |rho_c|^2 (G-03).
 */
export function eccIsotropic3D(dLambda: number): { rhoC: number; rhoE: number } {
  const kd = 2 * Math.PI * dLambda;
  const rhoC = Math.abs(kd) < 1e-12 ? 1 : Math.sin(kd) / kd;
  return { rhoC, rhoE: rhoC * rhoC };
}

/**
 * 2D horizontal (Clarke) uniform scattering ECC for ideal point antennas: rho_c = J0(kd), rho_e = J0(kd)^2 (G-03).
 */
export function eccClarke2D(dLambda: number): { rhoC: number; rhoE: number } {
  const kd = 2 * Math.PI * dLambda;
  const rhoC = besselJ(0, kd);
  return { rhoC, rhoE: rhoC * rhoC };
}

/**
 * Blanch (2003) S-parameter ECC formula (D2-s3) — valid ONLY for lossless antennas!
 * Returns ECC and a crude lossless-validity diagnostic flag.
 */
export function eccFromSParams(
  s11: ComplexVal,
  s12: ComplexVal,
  s21: ComplexVal,
  s22: ComplexVal,
): { ecc: number; eta1: number; eta2: number; losslessAssumptionOk: boolean } {
  // num = S11* S12 + S21* S22
  const numRe = s11.re * s12.re + s11.im * s12.im + (s21.re * s22.re + s21.im * s22.im);
  const numIm = s11.re * s12.im - s11.im * s12.re + (s21.re * s22.im - s21.im * s22.re);
  const numMag2 = numRe * numRe + numIm * numIm;

  const eta1 = 1 - (s11.re * s11.re + s11.im * s11.im) - (s21.re * s21.re + s21.im * s21.im);
  const eta2 = 1 - (s22.re * s22.re + s22.im * s22.im) - (s12.re * s12.re + s12.im * s12.im);
  const denom = Math.max(1e-18, eta1 * eta2);
  const ecc = Math.min(1, Math.max(0, numMag2 / denom));

  return {
    ecc,
    eta1: Math.max(0, eta1),
    eta2: Math.max(0, eta2),
    losslessAssumptionOk: eta1 > 0.5 && eta2 > 0.5,
  };
}

/**
 * 3D Pattern Overlap Integration ECC (D2-s1) for the 2-dipole prototype.
 * Supports 3D isotropic scattering (default) or 2D horizontal (azimuth-only) scattering.
 * Fast midpoint quadrature on theta x phi (accurate to < 1e-5 at nTheta=60, nPhi=120).
 */
export function eccFromEmbeddedPatterns(
  coupled: CoupledDipoleState,
  opts?: { nTheta?: number; nPhi?: number; scattering?: '3d' | '2d' },
): { rhoC: ComplexVal; ecc: number } {
  const nTheta = opts?.nTheta ?? 60;
  const nPhi = opts?.nPhi ?? 120;
  const scattering = opts?.scattering ?? '3d';

  let numRe = 0;
  let numIm = 0;
  let p1 = 0;
  let p2 = 0;

  if (scattering === '2d') {
    const dPhi = (2 * Math.PI) / nPhi;
    const theta = Math.PI / 2;
    for (let j = 0; j < nPhi; j++) {
      const phi = (j + 0.5) * dPhi;
      const f1 = evalEmbeddedPattern(coupled.embeddedCurrentsPort1, coupled.dLambda, theta, phi);
      const f2 = evalEmbeddedPattern(coupled.embeddedCurrentsPort2, coupled.dLambda, theta, phi);
      numRe += (f1.re * f2.re + f1.im * f2.im) * dPhi;
      numIm += (f1.im * f2.re - f1.re * f2.im) * dPhi;
      p1 += (f1.re * f1.re + f1.im * f1.im) * dPhi;
      p2 += (f2.re * f2.re + f2.im * f2.im) * dPhi;
    }
  } else {
    const dTheta = Math.PI / nTheta;
    const dPhi = (2 * Math.PI) / nPhi;
    for (let i = 0; i < nTheta; i++) {
      const theta = (i + 0.5) * dTheta;
      const wSin = Math.sin(theta) * dTheta * dPhi;
      for (let j = 0; j < nPhi; j++) {
        const phi = (j + 0.5) * dPhi;
        const f1 = evalEmbeddedPattern(coupled.embeddedCurrentsPort1, coupled.dLambda, theta, phi);
        const f2 = evalEmbeddedPattern(coupled.embeddedCurrentsPort2, coupled.dLambda, theta, phi);
        // F1 * conj(F2)
        numRe += (f1.re * f2.re + f1.im * f2.im) * wSin;
        numIm += (f1.im * f2.re - f1.re * f2.im) * wSin;
        p1 += (f1.re * f1.re + f1.im * f1.im) * wSin;
        p2 += (f2.re * f2.re + f2.im * f2.im) * wSin;
      }
    }
  }

  const denom = Math.sqrt(Math.max(1e-30, p1 * p2));
  const rhoC: ComplexVal = { re: numRe / denom, im: numIm / denom };
  const ecc = Math.min(1, rhoC.re * rhoC.re + rhoC.im * rhoC.im);
  return { rhoC, ecc };
}

/**
 * Build 2x2 transmit/receive Kronecker correlation matrix [[1, rho_c], [rho_c*, 1]].
 */
export function kronecker2x2(rhoC: ComplexVal): CMat {
  return cmatFromArray([
    [
      [1, 0],
      [rhoC.re, rhoC.im],
    ],
    [
      [rhoC.re, -rhoC.im],
      [1, 0],
    ],
  ]);
}
