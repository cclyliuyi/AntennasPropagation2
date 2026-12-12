/**
 * Chapter 2 Magnetic Infinitesimal Dipole (Small Current Loop) Kernel via Electromagnetic Duality
 * Reference: Spec §3.1, §7.5 D5, §8 S6, §9.1-9.4 (P1, P5, G-04, G-06, G-07).
 *
 * Small loop in xy-plane centered at origin, radius a << λ, area S = π a², N turns, current I:
 *   Equivalent magnetic current moment: I_m ℓ = j ω μ N I S = j k η N I S
 *   E_φ = (η k² N I S sinθ) / (4π r) * (1 - jx) * e^{-jkr}
 *   H_θ = -(k² N I S sinθ) / (4π r) * (1 - jx - x²) * e^{-jkr}
 *   H_r = (j k N I S cosθ) / (2π r²) * (1 - jx) * e^{-jkr}
 *   R_r = η (8π³/3) (S/λ²)² N² ≈ 31149.3 (S/λ²)² N² Ω
 */

import { C0, EPS0, ETA0, MU0 } from '../constants.ts';
import {
  type Complex,
  c,
  cAbs,
  cAdd,
  cArgDeg,
  cDiv,
  cExpI,
  cInstant,
  cMul,
  cScale,
  cSub,
} from './complex.ts';
import type { WaveImpedanceResult } from './hertz.ts';

export interface LoopSourceParams {
  currentA?: number;
  /** Loop area S (m²); if omitted, computed from radiusM = π a² */
  areaM2?: number;
  /** Loop radius a (m); default 0.05 m (when λ=1, diameter = 0.1λ) */
  radiusM?: number;
  /** Number of turns N (default 1) */
  turns?: number;
  /** Wavelength λ (m); default 1 m */
  lambdaM?: number;
  etaOhm?: number;
}

export interface LoopPhasorFields {
  Ephi: Complex;
  Hr: Complex;
  Htheta: Complex;
  kr: number;
}

/** Small loop radiation resistance coefficient η·8π³/3 ≈ 31149.30 Ω */
export const LOOP_RR_COEFF = (ETA0 * 8 * Math.pow(Math.PI, 3)) / 3;

/**
 * Radiation resistance of a small current loop (Spec §7.5 D5-s7, G-06):
 *   R_r = η (8π³/3) (S / λ²)² N²
 */
export function loopRadiationResistance(
  areaOverLambda2: number,
  turns = 1,
  etaOhm = ETA0,
): number {
  const coeff = (etaOhm * 8 * Math.pow(Math.PI, 3)) / 3;
  return coeff * areaOverLambda2 * areaOverLambda2 * turns * turns;
}

/**
 * Convenience helper from loop radius a/λ and turns N, including A6 circumference validity check (C < λ/10).
 */
export function evaluateSmallLoop(
  aOverLambda: number,
  turns = 1,
  etaOhm = ETA0,
): {
  aOverLambda: number;
  circumferenceLambda: number;
  areaOverLambda2: number;
  turns: number;
  rrOhm: number;
  approxValid: boolean;
} {
  const circumferenceLambda = 2 * Math.PI * aOverLambda;
  const areaOverLambda2 = Math.PI * aOverLambda * aOverLambda;
  const rrOhm = loopRadiationResistance(areaOverLambda2, turns, etaOhm);
  return {
    aOverLambda,
    circumferenceLambda,
    areaOverLambda2,
    turns,
    rrOhm,
    approxValid: circumferenceLambda <= 0.1 + 1e-9,
  };
}

/**
 * Exact full-wave phasor fields (E_φ, H_r, H_θ) of a z-axis magnetic dipole (xy-plane small loop).
 */
export function loopFieldsPhasor(
  rM: number,
  thetaRad: number,
  params: LoopSourceParams = {},
): LoopPhasorFields {
  const I = params.currentA ?? 1;
  const a = params.radiusM ?? 0.05;
  const S = params.areaM2 ?? Math.PI * a * a;
  const N = params.turns ?? 1;
  const lambda = params.lambdaM ?? 1;
  const eta = params.etaOhm ?? ETA0;

  const k = (2 * Math.PI) / lambda;
  const r = Math.max(1e-9, rM);
  const kr = k * r;
  const x = 1 / kr;
  const sinTh = Math.sin(thetaRad);
  const cosTh = Math.cos(thetaRad);
  const phase = cExpI(-kr);
  const mMoment = N * I * S;

  const bracket1 = c(1, -x); // (1 - jx)
  const bracket2 = c(1 - x * x, -x); // (1 - jx - x²)

  // E_φ = (η k² N I S sinθ / 4π r) * (1 - jx) * e^{-jkr}
  const ePref = (eta * k * k * mMoment * sinTh) / (4 * Math.PI * r);
  const Ephi = cScale(cMul(bracket1, phase), ePref);

  // H_θ = -(k² N I S sinθ / 4π r) * (1 - jx - x²) * e^{-jkr}
  const htPref = -(k * k * mMoment * sinTh) / (4 * Math.PI * r);
  const Htheta = cScale(cMul(bracket2, phase), htPref);

  // H_r = (j k N I S cosθ / 2π r²) * (1 - jx) * e^{-jkr}
  const hrPref = (k * mMoment * cosTh) / (2 * Math.PI * r * r);
  const jBracket1 = c(-bracket1.im, bracket1.re); // j(1 - jx) = x + j
  const Hr = cScale(cMul(jBracket1, phase), hrPref);

  return { Ephi, Hr, Htheta, kr };
}

/**
 * Instantaneous fields of the magnetic dipole (dual of electric dipole).
 */
export function loopFieldsInstant(
  rM: number,
  thetaRad: number,
  omegaT: number,
  params: LoopSourceParams = {},
): { Ephi: number; Hr: number; Htheta: number } {
  const f = loopFieldsPhasor(rM, thetaRad, params);
  return {
    Ephi: cInstant(f.Ephi, omegaT),
    Hr: cInstant(f.Hr, omegaT),
    Htheta: cInstant(f.Htheta, omegaT),
  };
}

/**
 * Magnetic flux (stream) function Ψ_m(r, θ, ωt) whose level curves are exact magnetic field lines H(t)
 * of the small loop. By duality (H_θ has real factor -(1-x²-jx) vs E_θ having j(1-x²-jx)),
 * the phase is shifted by -π/2 relative to electric dipole stream function:
 *   Ψ_m(r, θ, ωt) = sin²θ * [ sin(ωt - kr) - cos(ωt - kr) / (kr) ]
 */
export function loopStreamFunction(
  rLambda: number,
  thetaRad: number,
  omegaT: number,
  which: 'all' | 'rad' | 'ind' | 'qs' = 'all',
): number {
  const r = Math.max(1e-6, rLambda);
  const kr = 2 * Math.PI * r;
  const sinTh = Math.sin(thetaRad);
  const sin2 = sinTh * sinTh;
  const phi = omegaT - kr;

  if (which === 'rad') return sin2 * Math.sin(phi);
  if (which === 'ind') return -(sin2 * Math.cos(phi)) / kr;
  if (which === 'qs') return (sin2 * Math.cos(omegaT)) / (kr * 0.5);
  return sin2 * (Math.sin(phi) - Math.cos(phi) / kr);
}

/**
 * Wave impedance Z_w^{(m)} = E_φ / (-H_θ) = η * (1 - jx) / (1 - jx - x²).
 * Near-field limit (kr << 1): j η kr (low-impedance, inductive).
 */
export function magneticWaveImpedance(krInput: number, etaOhm = ETA0): WaveImpedanceResult {
  const kr = Math.max(1e-6, krInput);
  const x = 1 / kr;
  const num = c(1, -x);
  const den = c(1 - x * x, -x);
  const z = cScale(cDiv(num, den), etaOhm);
  const magOhm = cAbs(z);
  const phaseDeg = cArgDeg(z);
  const regime: WaveImpedanceResult['regime'] =
    kr < 0.5 ? 'low-Z' : kr > 5 ? 'far' : 'transition';
  return { kr, z, magOhm, phaseDeg, regime };
}

/**
 * Numerical central-difference Maxwell curl verification for the magnetic dipole (Spec §9.4 P1).
 * Verifies:
 *   (1) (∇ × E)_r + jωμ H_r = 0 and (∇ × E)_θ + jωμ H_θ = 0
 *   (2) (∇ × H)_φ - jωε E_φ = 0
 */
export function curlCheckMagnetic(
  rLambda: number,
  thetaRad: number,
  stepLambda = 1e-4,
  params: Omit<LoopSourceParams, 'lambdaM'> = {},
): {
  rLambda: number;
  thetaDeg: number;
  faradayRelResidual: number;
  ampereRelResidual: number;
  passed: boolean;
} {
  const lambda = 1;
  const k = 2 * Math.PI;
  const omega = k * C0;
  const dr = Math.min(stepLambda, rLambda * 0.02);
  const dth = Math.min(stepLambda / Math.max(0.05, rLambda), 1e-3);
  const src: LoopSourceParams = { ...params, lambdaM: lambda };

  const diff4 = (fm2: Complex, fm1: Complex, fp1: Complex, fp2: Complex, h: number): Complex => ({
    re: (fm2.re - 8 * fm1.re + 8 * fp1.re - fp2.re) / (12 * h),
    im: (fm2.im - 8 * fm1.im + 8 * fp1.im - fp2.im) / (12 * h),
  });

  const f0 = loopFieldsPhasor(rLambda, thetaRad, src);
  const fRm2 = loopFieldsPhasor(rLambda - 2 * dr, thetaRad, src);
  const fRm1 = loopFieldsPhasor(rLambda - dr, thetaRad, src);
  const fRp1 = loopFieldsPhasor(rLambda + dr, thetaRad, src);
  const fRp2 = loopFieldsPhasor(rLambda + 2 * dr, thetaRad, src);

  const fTm2 = loopFieldsPhasor(rLambda, thetaRad - 2 * dth, src);
  const fTm1 = loopFieldsPhasor(rLambda, thetaRad - dth, src);
  const fTp1 = loopFieldsPhasor(rLambda, thetaRad + dth, src);
  const fTp2 = loopFieldsPhasor(rLambda, thetaRad + 2 * dth, src);

  const sinTh = Math.sin(thetaRad);

  // (∇ × E)_r = (1 / (r sinθ)) ∂(sinθ E_φ)/∂θ
  const d_sinE_dth = diff4(
    cScale(fTm2.Ephi, Math.sin(thetaRad - 2 * dth)),
    cScale(fTm1.Ephi, Math.sin(thetaRad - dth)),
    cScale(fTp1.Ephi, Math.sin(thetaRad + dth)),
    cScale(fTp2.Ephi, Math.sin(thetaRad + 2 * dth)),
    dth,
  );
  const curlE_r = cScale(d_sinE_dth, 1 / (rLambda * sinTh));

  // (∇ × E)_θ = -(1/r) ∂(r E_φ)/∂r
  const d_rE_dr = diff4(
    cScale(fRm2.Ephi, rLambda - 2 * dr),
    cScale(fRm1.Ephi, rLambda - dr),
    cScale(fRp1.Ephi, rLambda + dr),
    cScale(fRp2.Ephi, rLambda + 2 * dr),
    dr,
  );
  const curlE_th = cScale(d_rE_dr, -1 / rLambda);

  const jwmuHr = c(-omega * MU0 * f0.Hr.im, omega * MU0 * f0.Hr.re);
  const jwmuHt = c(-omega * MU0 * f0.Htheta.im, omega * MU0 * f0.Htheta.re);
  const faradayRes = Math.hypot(cAbs(cAdd(curlE_r, jwmuHr)), cAbs(cAdd(curlE_th, jwmuHt)));
  const faradayScale = Math.max(1e-30, Math.hypot(cAbs(jwmuHr), cAbs(jwmuHt)));
  const faradayRelResidual = faradayRes / faradayScale;

  // (∇ × H)_φ = (1/r) [ ∂(r H_θ)/∂r - ∂H_r/∂θ ]
  const d_rHt_dr = diff4(
    cScale(fRm2.Htheta, rLambda - 2 * dr),
    cScale(fRm1.Htheta, rLambda - dr),
    cScale(fRp1.Htheta, rLambda + dr),
    cScale(fRp2.Htheta, rLambda + 2 * dr),
    dr,
  );
  const d_Hr_dth = diff4(fTm2.Hr, fTm1.Hr, fTp1.Hr, fTp2.Hr, dth);
  const curlH_phi = cScale(cSub(d_rHt_dr, d_Hr_dth), 1 / rLambda);

  const jweEp = c(-omega * EPS0 * f0.Ephi.im, omega * EPS0 * f0.Ephi.re);
  const ampereRelResidual = cAbs(cSub(curlH_phi, jweEp)) / Math.max(1e-30, cAbs(jweEp));

  return {
    rLambda,
    thetaDeg: (thetaRad * 180) / Math.PI,
    faradayRelResidual,
    ampereRelResidual,
    passed: faradayRelResidual < 1e-5 && ampereRelResidual < 1e-5,
  };
}
