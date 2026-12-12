/**
 * Chapter 12 Reconfigurable Intelligent Surface (RIS) Cascaded Path Gain & Fresnel Area Criterion
 * Reference: Spec §8 S7 Tab 2, §9.1, D6, Appendix A G-12, P9
 * Strictly reuses fresnelRadiusM from Chapter 9 propGround/fresnelzone.ts (Iron Rule #5).
 */

import { C0 } from '../constants.ts';
import { fresnelRadiusM } from '../propGround/fresnelzone.ts';

export type PhaseQuantBits = 0 | 1 | 2 | 3; // 0 = continuous

/**
 * RIS phase quantization loss (dB, positive attenuation) for b-bit phase shifters:
 * L_q = -20 * log10(sinc(pi / 2^b)) where sinc(x) = sin(x)/x.
 * b=0 (continuous) => 0 dB; b=1 => 3.922 dB; b=2 => 0.912 dB (G-12).
 */
export function risQuantLossDb(bits: PhaseQuantBits): number {
  if (bits === 0) return 0;
  const x = Math.PI / Math.pow(2, bits);
  const sinc = Math.sin(x) / x;
  return -20 * Math.log10(Math.max(1e-12, sinc));
}

/**
 * Ideal cascaded path gain P_r / (P_t G_t G_r) = (A / (4*pi*d1*d2))^2 in dB (D6-s3),
 * minus optional implementation loss and phase quantization loss.
 */
export function risCascadedGainDb(
  areaM2: number,
  d1M: number,
  d2M: number,
  implLossDb = 0,
  quantBits: PhaseQuantBits = 0,
): number {
  const ratio = Math.max(1e-18, areaM2) / (4 * Math.PI * Math.max(0.01, d1M) * Math.max(0.01, d2M));
  return 20 * Math.log10(ratio) - implLossDb - risQuantLossDb(quantBits);
}

/**
 * Direct free-space path gain P_r / (P_t G_t G_r) = (lambda / (4*pi*dTotal))^2 in dB,
 * minus optional direct-path blockage loss (dB).
 */
export function risDirectGainDb(lambdaM: number, dTotalM: number, directBlockDb = 0): number {
  const ratio = lambdaM / (4 * Math.PI * Math.max(0.01, dTotalM));
  return 20 * Math.log10(ratio) - directBlockDb;
}

/**
 * Break-even RIS area A_be where ideal cascaded gain equals unblocked direct gain (D6-s5):
 * A_be = lambda * d1 * d2 / (d1 + d2) = r_1^2!
 * Directly delegates to Chapter 9 fresnelRadiusM(1, lambda, d1, d2) so P9 reconciles identically.
 */
export function risBreakEvenAreaM2(lambdaM: number, d1M: number, d2M: number): number {
  const r1 = fresnelRadiusM(1, lambdaM, d1M, d2M);
  return r1 * r1;
}

/**
 * Fraunhofer far-field distance 2 * D^2 / lambda (m) for a square RIS of side length sideM
 * (diagonal aperture D = sqrt(2) * sideM, matching G-12).
 */
export function risFarFieldM(sideM: number, lambdaM: number): number {
  const diagM = sideM * Math.SQRT2;
  return (2 * diagM * diagM) / Math.max(1e-12, lambdaM);
}

export interface RisAnalysisResult {
  freqGhz: number;
  lambdaM: number;
  nElements: number;
  spacingLambda: number;
  areaM2: number;
  sideM: number;
  cascadedGainDb: number;
  directGainDb: number;
  diffDb: number; // cascaded - direct (positive means RIS beats direct)
  breakEvenAreaM2: number;
  fresnelR1SqM2: number;
  breakEvenN: number;
  blockedBreakEvenN: number;
  quantLossDb: number;
  farFieldM: number;
  inNearField: boolean;
  interceptFraction: number;
}

/**
 * Full RIS link analysis for S7 Tab 2 and Challenge C4.
 */
export function evaluateRisLink(params: {
  freqGhz: number;
  d1M: number;
  d2M: number;
  nElements: number;
  spacingLambda?: number;
  directBlockDb?: number;
  implLossDb?: number;
  quantBits?: PhaseQuantBits;
}): RisAnalysisResult {
  const {
    freqGhz,
    d1M,
    d2M,
    nElements,
    spacingLambda = 0.5,
    directBlockDb = 0,
    implLossDb = 0,
    quantBits = 0,
  } = params;

  const lambdaM = C0 / (Math.max(0.01, freqGhz) * 1e9);
  const cellAreaM2 = Math.pow(spacingLambda * lambdaM, 2);
  const areaM2 = Math.max(1, nElements) * cellAreaM2;
  const sideM = Math.sqrt(areaM2);

  const quantLossDb = risQuantLossDb(quantBits);
  const cascadedGainDb = risCascadedGainDb(areaM2, d1M, d2M, implLossDb, quantBits);
  const directGainDb = risDirectGainDb(lambdaM, d1M + d2M, directBlockDb);
  const diffDb = cascadedGainDb - directGainDb;

  const r1 = fresnelRadiusM(1, lambdaM, d1M, d2M);
  const fresnelR1SqM2 = r1 * r1;
  const breakEvenAreaM2 = risBreakEvenAreaM2(lambdaM, d1M, d2M);
  const breakEvenN = breakEvenAreaM2 / cellAreaM2;

  // Accounting for blockage + implLoss + quantLoss: need A = A_be * 10^((implLoss + quantLoss - directBlock)/20)
  const netOffsetDb = implLossDb + quantLossDb - directBlockDb;
  const blockedBreakEvenArea = breakEvenAreaM2 * Math.pow(10, netOffsetDb / 20);
  const blockedBreakEvenN = blockedBreakEvenArea / cellAreaM2;

  const farFieldM = risFarFieldM(sideM, lambdaM);
  const inNearField = farFieldM > Math.min(d1M, d2M);
  const interceptFraction = areaM2 / (4 * Math.PI * d1M * d1M);

  return {
    freqGhz,
    lambdaM,
    nElements,
    spacingLambda,
    areaM2,
    sideM,
    cascadedGainDb,
    directGainDb,
    diffDb,
    breakEvenAreaM2,
    fresnelR1SqM2,
    breakEvenN,
    blockedBreakEvenN,
    quantLossDb,
    farFieldM,
    inNearField,
    interceptFraction,
  };
}
