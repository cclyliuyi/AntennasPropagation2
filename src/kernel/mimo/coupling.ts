/**
 * Side-by-Side Half-Wave Dipole Mutual Impedance (Carter Induced-EMF), S-Matrix,
 * Embedded Currents, Embedded Patterns & Total Efficiency (§8.1, D2, S2, G-04, G-05, P3, P4).
 */

import { sineCosineIntegral } from '../core/special.ts';
import { CMat, cmatFromArray, cmatInverse, cmatMul, cmatAdd, cmatIdentity } from '../core/linalg.ts';
import { zMutualClosed, zSelfHalfWaveClosed } from '../wire/mutual.ts';

export { sineCosineIntegral };

export interface ComplexVal {
  re: number;
  im: number;
}

/**
 * Exact Carter induced-EMF self & mutual impedance for two identical side-by-side
 * half-wave dipoles (L = 0.5 lambda, thin wire radius a = 1e-3 lambda) spaced by dLambda.
 * Delegates to the single canonical `wire/mutual.ts` kernel (Chapter 4 Iron Rule #4).
 */
export function dipoleMutualImpedance(
  dLambda: number,
  aLambda = 1e-3,
): { z11: ComplexVal; z12: ComplexVal } {
  const z11 = zSelfHalfWaveClosed();
  const z12 = zMutualClosed(Math.max(aLambda, dLambda));
  return { z11, z12 };
}

export interface CoupledDipoleState {
  dLambda: number;
  lossOhm: number;
  z0Ohm: number;
  z11: ComplexVal;
  z12: ComplexVal;
  sMatrix: CMat; // 2x2 complex S-matrix
  s11: ComplexVal;
  s21: ComplexVal;
  s11Db: number;
  s21Db: number;
  etaTotalFromS: number; // 1 - |S11|^2 - |S21|^2 (valid when lossless)
  etaTotalExact: number; // exact P_rad / P_avail (valid even with ohmic loss!)
  etaRadIntrinsic: number; // P_rad / P_acc
  embeddedCurrentsPort1: [ComplexVal, ComplexVal]; // [I1, I2] for 1V source at Port 1
  embeddedCurrentsPort2: [ComplexVal, ComplexVal]; // [I1, I2] for 1V source at Port 2
}

/**
 * Analyze two side-by-side half-wave dipoles (Chapter 8 recurring prototype, G-04 & G-05).
 * Default matching ('conjugate'): series -j*X11 on each port, reference Z0 = R11 + lossOhm.
 * Alternative ('50ohm'): directly terminated in 50 Ohm without series reactance tuning.
 */
export function analyzeCoupledDipoles(params: {
  dLambda: number;
  lossOhm?: number;
  matchMode?: 'conjugate' | '50ohm';
  aLambda?: number;
}): CoupledDipoleState {
  const { dLambda, lossOhm = 0, matchMode = 'conjugate', aLambda = 1e-3 } = params;
  const { z11, z12 } = dipoleMutualImpedance(dLambda, aLambda);

  // Radiation impedance matrix Z_rad (pure radiation, before ohmic loss)
  // Total terminal impedance matrix Z_tot = Z_rad + lossOhm * I (+ series -j X11 if conjugate matched)
  const zDiagRe = z11.re + lossOhm;
  const zDiagIm = matchMode === 'conjugate' ? 0 : z11.im;
  const z0Ohm = matchMode === 'conjugate' ? zDiagRe : 50;

  const zMat = cmatFromArray([
    [
      [zDiagRe, zDiagIm],
      [z12.re, z12.im],
    ],
    [
      [z12.re, z12.im],
      [zDiagRe, zDiagIm],
    ],
  ]);

  const z0Eye = cmatAdd(cmatIdentity(2), cmatIdentity(2), z0Ohm - 1);
  // S = (Z - Z0 I)(Z + Z0 I)^{-1}
  const zMinus = cmatAdd(zMat, z0Eye, -1);
  const zPlus = cmatAdd(zMat, z0Eye, 1);
  const zPlusInv = cmatInverse(zPlus);
  const sMatrix = cmatMul(zMinus, zPlusInv);

  const s11: ComplexVal = { re: sMatrix.data[0], im: sMatrix.data[1] };
  const s21: ComplexVal = { re: sMatrix.data[4], im: sMatrix.data[5] };
  const s11Mag2 = s11.re * s11.re + s11.im * s11.im;
  const s21Mag2 = s21.re * s21.re + s21.im * s21.im;

  const s11Db = 10 * Math.log10(Math.max(1e-15, s11Mag2));
  const s21Db = 10 * Math.log10(Math.max(1e-15, s21Mag2));
  const etaTotalFromS = Math.max(0, 1 - s11Mag2 - s21Mag2);

  // Solve embedded terminal currents I = (Z + Z0 I)^{-1} * V_source for Port 1 excitation (V = [1, 0]^T)
  // I1 = zPlusInv[0,0], I2 = zPlusInv[1,0]
  const i1p1: ComplexVal = { re: zPlusInv.data[0], im: zPlusInv.data[1] };
  const i2p1: ComplexVal = { re: zPlusInv.data[4], im: zPlusInv.data[5] };
  const i1p2: ComplexVal = { re: zPlusInv.data[2], im: zPlusInv.data[3] };
  const i2p2: ComplexVal = { re: zPlusInv.data[6], im: zPlusInv.data[7] };

  // Exact radiated power for Port 1 excitation: P_rad = 0.5 * Re(I^H * Z_rad * I)
  // Since Z_rad is symmetric real-part R_rad = [[R11, R12], [R12, R11]]:
  // Re(I^H R_rad I) = R11*(|I1|^2 + |I2|^2) + 2*R12*Re(I1^* I2)
  const magI1Sq = i1p1.re * i1p1.re + i1p1.im * i1p1.im;
  const magI2Sq = i2p1.re * i2p1.re + i2p1.im * i2p1.im;
  const reI1ConjI2 = i1p1.re * i2p1.re + i1p1.im * i2p1.im;

  const pRad = 0.5 * (z11.re * (magI1Sq + magI2Sq) + 2 * z12.re * reI1ConjI2);
  const pLoss = 0.5 * lossOhm * (magI1Sq + magI2Sq);
  const pLoad2 = 0.5 * z0Ohm * magI2Sq;
  const pAvail = 1 / (8 * z0Ohm); // |V_s|^2 / (8 Z0) for V_s = 1 V

  const etaTotalExact = Math.max(0, Math.min(1, pRad / pAvail));
  const pAcc = pRad + pLoss + pLoad2;
  const etaRadIntrinsic = pAcc > 1e-18 ? pRad / pAcc : 0;

  return {
    dLambda,
    lossOhm,
    z0Ohm,
    z11,
    z12,
    sMatrix,
    s11,
    s21,
    s11Db,
    s21Db,
    etaTotalFromS,
    etaTotalExact,
    etaRadIntrinsic,
    embeddedCurrentsPort1: [i1p1, i2p1],
    embeddedCurrentsPort2: [i1p2, i2p2],
  };
}

/**
 * Half-wave dipole element E-theta pattern: f_e(theta) = cos((pi/2) cos theta) / sin theta.
 */
export function halfWaveElementPattern(thetaRad: number): number {
  const s = Math.sin(thetaRad);
  if (Math.abs(s) < 1e-9) return 0;
  return Math.cos(0.5 * Math.PI * Math.cos(thetaRad)) / s;
}

/**
 * Evaluate complex embedded far-field pattern F_p(theta, phi) of the 2-dipole prototype
 * (dipoles oriented along z, placed at x1 = -d/2, x2 = +d/2).
 */
export function evalEmbeddedPattern(
  currents: [ComplexVal, ComplexVal],
  dLambda: number,
  thetaRad: number,
  phiRad: number,
): ComplexVal {
  const fe = halfWaveElementPattern(thetaRad);
  if (fe === 0) return { re: 0, im: 0 };
  const halfKdProj = Math.PI * dLambda * Math.sin(thetaRad) * Math.cos(phiRad);
  const c = Math.cos(halfKdProj);
  const s = Math.sin(halfKdProj);

  // e^{-j halfKdProj} * I1 + e^{+j halfKdProj} * I2
  const [i1, i2] = currents;
  const re = fe * (i1.re * c + i1.im * s + i2.re * c - i2.im * s);
  const im = fe * (i1.im * c - i1.re * s + i2.im * c + i2.re * s);
  return { re, im };
}
