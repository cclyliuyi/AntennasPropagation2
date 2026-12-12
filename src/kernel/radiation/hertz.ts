/**
 * Chapter 2 Hertzian (Infinitesimal Electric) Dipole Full-Wave Physics Kernel
 * Convention (Spec §3.1): e^{jωt}, e^{-jkr}, z-axis dipole, uniform current I (real reference),
 * θ measured from +z axis, CODATA exact η0 = 376.730313668 Ω.
 *
 * Formulas (Spec §9.2):
 *   x = 1 / (kr)
 *   H_φ = (j k I ℓ sinθ) / (4π r) * (1 - jx) * e^{-jkr}
 *   E_r = (η I ℓ cosθ) / (2π r²) * (1 - jx) * e^{-jkr}
 *   E_θ = (j η k I ℓ sinθ) / (4π r) * (1 - jx - x²) * e^{-jkr}
 */

import { C0, EPS0, ETA0, MU0 } from '../constants.ts';
import {
  type Complex,
  c,
  cAbs,
  cAdd,
  cArgDeg,
  cConj,
  cDiv,
  cExpI,
  cInstant,
  cMul,
  cScale,
  cSub,
} from './complex.ts';

export interface HertzSourceParams {
  /** Current phasor amplitude I (A), real phase reference */
  currentA?: number;
  /** Dipole length ℓ (m); when lambdaM = 1, equals ℓ/λ */
  ellM?: number;
  /** Wavelength λ (m); default 1 m so r is directly in wavelengths */
  lambdaM?: number;
  /** Intrinsic impedance η (Ω); default CODATA ETA0 */
  etaOhm?: number;
}

export interface HertzPhasorFields {
  Er: Complex;
  Etheta: Complex;
  Hphi: Complex;
  kr: number;
  /** Normalized bracket values */
  bracketEtheta: Complex;
  bracketHphi: Complex;
}

export interface HertzInstantFields {
  Er: number;
  Etheta: number;
  Hphi: number;
  /** Cartesian / cylindrical meridional components (rho = x in xz plane) */
  Erho: number;
  Ez: number;
  Sr: number;
  Stheta: number;
  Srho: number;
  Sz: number;
}

export interface HertzTermsBreakdown {
  kr: number;
  rLambda: number;
  /** E_θ relative terms: 1, 1/(kr), 1/(kr)² */
  rad: number;
  ind: number;
  qs: number;
  /** Normalized |1 - jx - x²| = sqrt(1 - x² + x⁴) */
  sumOverFar: number;
  /** Normalized |E_θ| bracket phase in degrees */
  bracketPhaseDeg: number;
  /** H_φ relative terms: 1, 1/(kr) */
  hRad: number;
  hInd: number;
  dominant: 'radiation' | 'boundary' | 'quasistatic';
}

export interface HertzComplexPower {
  rLambda: number;
  kr: number;
  pRadW: number;
  qReactiveVar: number;
  qOverP: number;
  rrOhm: number;
  directivity: number;
  directivityDbi: number;
  hpbwDeg: number;
  aeLambda2: number;
}

export interface WaveImpedanceResult {
  kr: number;
  z: Complex;
  magOhm: number;
  phaseDeg: number;
  regime: 'high-Z' | 'low-Z' | 'transition' | 'far';
}

export interface CurlCheckResult {
  rLambda: number;
  thetaDeg: number;
  /** Relative residual |∇×E + jωμH| / |jωμH| */
  faradayRelResidual: number;
  /** Relative residual |∇×H - jωεE| / |jωεE| */
  ampereRelResidual: number;
  /** Direct numerical (1/μ)(∇×A)_φ vs analytical H_φ relative difference */
  curlARelDiff: number;
  passed: boolean;
}

/** Radiation resistance coefficient η·2π/3 ≈ 789.022 Ω (exact CODATA) */
export const HERTZ_RR_COEFF = (ETA0 * 2 * Math.PI) / 3;

/**
 * Radiation resistance of an infinitesimal electric dipole:
 * uniform current: R_r = (2π/3) η (ℓ/λ)²
 * triangular current (real short dipole, ℓ_eff = ℓ/2): 1/4 of uniform
 */
export function hertzRadiationResistance(
  ellOverLambda: number,
  currentDistribution: 'uniform' | 'triangular' = 'uniform',
  etaOhm = ETA0,
): number {
  const coeff = (etaOhm * 2 * Math.PI) / 3;
  const uniform = coeff * ellOverLambda * ellOverLambda;
  return currentDistribution === 'triangular' ? 0.25 * uniform : uniform;
}

/**
 * Magnetic vector potential A = A_z ẑ of a z-axis Hertzian dipole at (r, θ):
 * A_z = (μ I ℓ / 4π r) e^{-jkr}
 */
export function hertzVectorPotential(
  rM: number,
  thetaRad: number,
  params: HertzSourceParams = {},
): { Az: Complex; Ar: Complex; Atheta: Complex; kr: number } {
  const I = params.currentA ?? 1;
  const ell = params.ellM ?? 0.02;
  const lambda = params.lambdaM ?? 1;
  const k = (2 * Math.PI) / lambda;
  const r = Math.max(1e-9, rM);
  const kr = k * r;
  const pref = (MU0 * I * ell) / (4 * Math.PI * r);
  const Az = cScale(cExpI(-kr), pref);
  return {
    Az,
    Ar: cScale(Az, Math.cos(thetaRad)),
    Atheta: cScale(Az, -Math.sin(thetaRad)),
    kr,
  };
}

/**
 * Exact full-wave phasor fields (E_r, E_θ, H_φ) of a z-axis Hertzian dipole.
 * Uses direct analytical x = 1/(kr) powers to preserve precision for kr < 1e-3.
 */
export function hertzFieldsPhasor(
  rM: number,
  thetaRad: number,
  params: HertzSourceParams = {},
): HertzPhasorFields {
  const I = params.currentA ?? 1;
  const ell = params.ellM ?? 0.02;
  const lambda = params.lambdaM ?? 1;
  const eta = params.etaOhm ?? ETA0;

  const k = (2 * Math.PI) / lambda;
  const r = Math.max(1e-9, rM);
  const kr = k * r;
  const x = 1 / kr;
  const sinTh = Math.sin(thetaRad);
  const cosTh = Math.cos(thetaRad);
  const phase = cExpI(-kr);

  // Brackets:
  // H_φ and E_r share (1 - jx)
  // E_θ has (1 - jx - x²)
  const bracketHphi = c(1, -x);
  const bracketEtheta = c(1 - x * x, -x);

  // H_φ = (j k I ℓ sinθ / 4π r) * (1 - jx) * e^{-jkr}
  const hPref = (k * I * ell * sinTh) / (4 * Math.PI * r);
  const jBracketH = c(-bracketHphi.im, bracketHphi.re); // j * (1 - jx) = x + j
  const Hphi = cScale(cMul(jBracketH, phase), hPref);

  // E_r = (η I ℓ cosθ / 2π r²) * (1 - jx) * e^{-jkr}
  const erPref = (eta * I * ell * cosTh) / (2 * Math.PI * r * r);
  const Er = cScale(cMul(bracketHphi, phase), erPref);

  // E_θ = (j η k I ℓ sinθ / 4π r) * (1 - jx - x²) * e^{-jkr}
  const etPref = (eta * k * I * ell * sinTh) / (4 * Math.PI * r);
  const jBracketE = c(-bracketEtheta.im, bracketEtheta.re); // j * (1 - x² - jx) = x + j(1 - x²)
  const Etheta = cScale(cMul(jBracketE, phase), etPref);

  return { Er, Etheta, Hphi, kr, bracketEtheta, bracketHphi };
}

/**
 * Exact instantaneous electric & magnetic fields and instantaneous Poynting vector S(t) = E(t) × H(t).
 */
export function hertzFieldsInstant(
  rM: number,
  thetaRad: number,
  omegaT: number,
  params: HertzSourceParams = {},
): HertzInstantFields {
  const f = hertzFieldsPhasor(rM, thetaRad, params);
  const Er = cInstant(f.Er, omegaT);
  const Etheta = cInstant(f.Etheta, omegaT);
  const Hphi = cInstant(f.Hphi, omegaT);

  const sinTh = Math.sin(thetaRad);
  const cosTh = Math.cos(thetaRad);
  const Erho = Er * sinTh + Etheta * cosTh;
  const Ez = Er * cosTh - Etheta * sinTh;

  // S = E × H = (E_θ H_φ) r̂ + (-E_r H_φ) θ̂
  const Sr = Etheta * Hphi;
  const Stheta = -Er * Hphi;
  const Srho = Sr * sinTh + Stheta * cosTh;
  const Sz = Sr * cosTh - Stheta * sinTh;

  return { Er, Etheta, Hphi, Erho, Ez, Sr, Stheta, Srho, Sz };
}

/**
 * Relative magnitudes of radiation (1), induction (1/kr), and quasi-static (1/(kr)²) terms
 * plus normalized total bracket magnitude sqrt(1 - x² + x⁴) and phase.
 */
export function hertzTerms(krInput: number): HertzTermsBreakdown {
  const kr = Math.max(1e-6, krInput);
  const x = 1 / kr;
  const rad = 1;
  const ind = x;
  const qs = x * x;
  const re = 1 - qs;
  const im = -ind;
  // Analytical sqrt(1 - x² + x⁴) avoids catastrophic cancellation near kr = 1
  const sumOverFar = Math.sqrt(1 - qs + qs * qs);
  const bracketPhaseDeg = (Math.atan2(im, re) * 180) / Math.PI;
  const dominant: HertzTermsBreakdown['dominant'] =
    Math.abs(kr - 1) <= 0.05 ? 'boundary' : kr > 1 ? 'radiation' : 'quasistatic';

  return {
    kr,
    rLambda: kr / (2 * Math.PI),
    rad,
    ind,
    qs,
    sumOverFar,
    bracketPhaseDeg,
    hRad: 1,
    hInd: x,
    dominant,
  };
}

/**
 * Exact electric field flux (stream) function Ψ(r, θ, ωt) for a z-axis Hertzian dipole (Spec §8 S2).
 * Level curves Ψ = const are mathematically exact electric field lines with equal electric flux
 * between equally spaced contours:
 *   Ψ(r, θ, ωt) = sin²θ * [ cos(ωt - kr) + sin(ωt - kr) / (kr) ]
 *
 * Notice:
 *   which = 'all' : full exact wave
 *   which = 'rad' : radiation component only, sin²θ * cos(ωt - kr)
 *   which = 'ind' : induction component only, sin²θ * sin(ωt - kr) / (kr)
 *   which = 'qs'  : electrostatic dipole field lines sin²θ / (kr) (scaled for display)
 */
export function hertzStreamFunction(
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

  if (which === 'rad') return sin2 * Math.cos(phi);
  if (which === 'ind') return (sin2 * Math.sin(phi)) / kr;
  if (which === 'qs') return (sin2 * Math.cos(omegaT)) / (kr * 0.5);
  return sin2 * (Math.cos(phi) + Math.sin(phi) / kr);
}

/**
 * Complex Poynting vector S = (1/2) E × H* at (r, θ).
 * S_r = (1/2) E_θ H_φ*  (real part = radiated density, imag part = reactive radial)
 * S_θ = -(1/2) E_r H_φ* (purely imaginary meridional energy sloshing)
 */
export function hertzPoyntingComplex(
  rM: number,
  thetaRad: number,
  params: HertzSourceParams = {},
): { Sr: Complex; Stheta: Complex } {
  const f = hertzFieldsPhasor(rM, thetaRad, params);
  const hConj = cConj(f.Hphi);
  const Sr = cScale(cMul(f.Etheta, hConj), 0.5);
  const Stheta = cScale(cMul(f.Er, hConj), -0.5);
  return { Sr, Stheta };
}

/**
 * Complex power crossing sphere of radius rLambda (in wavelengths) around the dipole:
 *   P + jQ = (π η / 3) |I ℓ / λ|² (1 - j / (kr)³)
 */
export function hertzComplexPower(
  rLambda: number,
  currentA = 1,
  ellOverLambda = 0.02,
  etaOhm = ETA0,
): HertzComplexPower {
  const kr = 2 * Math.PI * Math.max(1e-6, rLambda);
  const rrOhm = hertzRadiationResistance(ellOverLambda, 'uniform', etaOhm);
  const pRadW = 0.5 * rrOhm * currentA * currentA;
  const qOverP = 1 / (kr * kr * kr);
  const qReactiveVar = -pRadW * qOverP;
  const directivity = 1.5;
  return {
    rLambda,
    kr,
    pRadW,
    qReactiveVar,
    qOverP,
    rrOhm,
    directivity,
    directivityDbi: 10 * Math.log10(directivity),
    hpbwDeg: 90,
    aeLambda2: directivity / (4 * Math.PI),
  };
}

/**
 * Closed-form amplitude & phase of the 2ωt oscillating term in total instantaneous sphere power p(t):
 *   p(t) = P_rad * [ 1 + A(x) * cos(2ωt - 2kr + φ_x) ]
 * where -(1 - 2jx - 2x² + jx³) = A(x) e^{j φ_x}, x = 1/(kr).
 */
export function hertzInstPowerEnvelope(rLambda: number): {
  kr: number;
  x: number;
  oscAmpRatio: number;
  phiXRad: number;
  minOverP: number;
  maxOverP: number;
  inwardFraction: number;
} {
  const kr = 2 * Math.PI * Math.max(1e-6, rLambda);
  const x = 1 / kr;
  // cVec = -(1 - 2x² + j(x³ - 2x))
  const re = -(1 - 2 * x * x);
  const im = -(x * x * x - 2 * x);
  const oscAmpRatio = Math.hypot(re, im);
  const phiXRad = Math.atan2(im, re);
  const minOverP = 1 - oscAmpRatio;
  const maxOverP = 1 + oscAmpRatio;
  const inwardFraction = oscAmpRatio <= 1 ? 0 : Math.acos(1 / oscAmpRatio) / Math.PI;
  return { kr, x, oscAmpRatio, phiXRad, minOverP, maxOverP, inwardFraction };
}

/**
 * Exact closed-form instantaneous total power crossing sphere rLambda at phase ωt (Spec §8 S3).
 */
export function hertzInstPower(
  rLambda: number,
  omegaT: number,
  currentA = 1,
  ellOverLambda = 0.02,
  etaOhm = ETA0,
): number {
  const { pRadW } = hertzComplexPower(rLambda, currentA, ellOverLambda, etaOhm);
  const { kr, oscAmpRatio, phiXRad } = hertzInstPowerEnvelope(rLambda);
  return pRadW * (1 + oscAmpRatio * Math.cos(2 * omegaT - 2 * kr + phiXRad));
}

/**
 * Solve the minimum sphere radius r/λ where min_t p(t) / P_rad >= -targetNegFrac (e.g. 0.01 for G3).
 * Uses monotone bisection over r/λ ∈ [0.05, 2.0].
 */
export function solveHertzInwardThreshold(targetNegFrac = 0.01): number {
  const targetAmp = 1 + targetNegFrac;
  let lo = 0.05;
  let hi = 2.0;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    const { oscAmpRatio } = hertzInstPowerEnvelope(mid);
    if (oscAmpRatio > targetAmp) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Wave impedance Z_w = E_θ / H_φ of an electric dipole as a function of kr:
 *   Z_w = η * (1 - jx - x²) / (1 - jx), x = 1/(kr)
 */
export function electricWaveImpedance(krInput: number, etaOhm = ETA0): WaveImpedanceResult {
  const kr = Math.max(1e-6, krInput);
  const x = 1 / kr;
  const num = c(1 - x * x, -x);
  const den = c(1, -x);
  const z = cScale(cDiv(num, den), etaOhm);
  const magOhm = cAbs(z);
  const phaseDeg = cArgDeg(z);
  const regime: WaveImpedanceResult['regime'] =
    kr < 0.5 ? 'high-Z' : kr > 5 ? 'far' : 'transition';
  return { kr, z, magOhm, phaseDeg, regime };
}

/**
 * Electrostatic dipole + Biot-Savart quasi-static limit fields (for P3 & S4 static overlay).
 */
export function hertzStaticLimitFields(
  rM: number,
  thetaRad: number,
  params: HertzSourceParams = {},
): { Er: Complex; Etheta: Complex; Hphi: Complex } {
  const I = params.currentA ?? 1;
  const ell = params.ellM ?? 0.02;
  const lambda = params.lambdaM ?? 1;
  const eta = params.etaOhm ?? ETA0;
  const k = (2 * Math.PI) / lambda;
  const omega = k * C0;
  const r = Math.max(1e-9, rM);
  const sinTh = Math.sin(thetaRad);
  const cosTh = Math.cos(thetaRad);

  // q = I / (j ω) = -j I / ω
  // E_θ,static = q ℓ sinθ / (4π ε r³) = -j I ℓ sinθ / (4π ω ε r³)
  // Note: 1 / (ω ε) = η / k
  const eScale = (eta * I * ell) / (4 * Math.PI * k * r * r * r);
  const Etheta = c(0, -eScale * sinTh);
  const Er = c(0, -2 * eScale * cosTh);
  // Biot-Savart: H_φ = I ℓ sinθ / (4π r²) (real)
  const Hphi = c((I * ell * sinTh) / (4 * Math.PI * r * r), 0);

  // Sanity: omega unused when using eta/k identity, keep EPS0 referenced for clarity
  void omega;
  void EPS0;
  return { Er, Etheta, Hphi };
}

/**
 * Numerical central-difference Maxwell curl verification at (rLambda, thetaRad) (Spec §0.1 #2, §9.4 P1, G-12).
 * Verifies:
 *   (1) (∇ × E)_φ + jωμ H_φ = 0
 *   (2) (∇ × H)_r - jωε E_r = 0 and (∇ × H)_θ - jωε E_θ = 0
 *   (3) (1/μ)(∇ × A)_φ - H_φ = 0 (for D2 s4/s5 live numerical cross-check!)
 */
export function curlCheckElectric(
  rLambda: number,
  thetaRad: number,
  stepLambda = 1e-4,
  params: Omit<HertzSourceParams, 'lambdaM'> = {},
): CurlCheckResult {
  const lambda = 1;
  const k = 2 * Math.PI;
  const omega = k * C0;
  const dr = Math.min(stepLambda, rLambda * 0.02);
  const dth = Math.min(stepLambda / Math.max(0.05, rLambda), 1e-3);
  const src: HertzSourceParams = { ...params, lambdaM: lambda };

  const diff4 = (fm2: Complex, fm1: Complex, fp1: Complex, fp2: Complex, h: number): Complex => ({
    re: (fm2.re - 8 * fm1.re + 8 * fp1.re - fp2.re) / (12 * h),
    im: (fm2.im - 8 * fm1.im + 8 * fp1.im - fp2.im) / (12 * h),
  });

  const f0 = hertzFieldsPhasor(rLambda, thetaRad, src);
  const fRm2 = hertzFieldsPhasor(rLambda - 2 * dr, thetaRad, src);
  const fRm1 = hertzFieldsPhasor(rLambda - dr, thetaRad, src);
  const fRp1 = hertzFieldsPhasor(rLambda + dr, thetaRad, src);
  const fRp2 = hertzFieldsPhasor(rLambda + 2 * dr, thetaRad, src);

  const fTm2 = hertzFieldsPhasor(rLambda, thetaRad - 2 * dth, src);
  const fTm1 = hertzFieldsPhasor(rLambda, thetaRad - dth, src);
  const fTp1 = hertzFieldsPhasor(rLambda, thetaRad + dth, src);
  const fTp2 = hertzFieldsPhasor(rLambda, thetaRad + 2 * dth, src);

  // (∇ × E)_φ = (1/r) * [ ∂(r E_θ)/∂r - ∂E_r/∂θ ]
  const d_rEt_dr = diff4(
    cScale(fRm2.Etheta, rLambda - 2 * dr),
    cScale(fRm1.Etheta, rLambda - dr),
    cScale(fRp1.Etheta, rLambda + dr),
    cScale(fRp2.Etheta, rLambda + 2 * dr),
    dr,
  );
  const d_Er_dth = diff4(fTm2.Er, fTm1.Er, fTp1.Er, fTp2.Er, dth);
  const curlE_phi = cScale(cSub(d_rEt_dr, d_Er_dth), 1 / rLambda);

  // jωμ H_φ
  const jwmuH = c(-omega * MU0 * f0.Hphi.im, omega * MU0 * f0.Hphi.re);
  const faradayRelResidual = cAbs(cAdd(curlE_phi, jwmuH)) / Math.max(1e-30, cAbs(jwmuH));

  // (∇ × H)_r = (1/(r sinθ)) ∂(sinθ H_φ)/∂θ
  const sinTh = Math.sin(thetaRad);
  const d_sinH_dth = diff4(
    cScale(fTm2.Hphi, Math.sin(thetaRad - 2 * dth)),
    cScale(fTm1.Hphi, Math.sin(thetaRad - dth)),
    cScale(fTp1.Hphi, Math.sin(thetaRad + dth)),
    cScale(fTp2.Hphi, Math.sin(thetaRad + 2 * dth)),
    dth,
  );
  const curlH_r = cScale(d_sinH_dth, 1 / (rLambda * sinTh));

  // (∇ × H)_θ = -(1/r) ∂(r H_φ)/∂r
  const d_rH_dr = diff4(
    cScale(fRm2.Hphi, rLambda - 2 * dr),
    cScale(fRm1.Hphi, rLambda - dr),
    cScale(fRp1.Hphi, rLambda + dr),
    cScale(fRp2.Hphi, rLambda + 2 * dr),
    dr,
  );
  const curlH_th = cScale(d_rH_dr, -1 / rLambda);

  const jweEr = c(-omega * EPS0 * f0.Er.im, omega * EPS0 * f0.Er.re);
  const jweEt = c(-omega * EPS0 * f0.Etheta.im, omega * EPS0 * f0.Etheta.re);
  const ampRes = Math.hypot(cAbs(cSub(curlH_r, jweEr)), cAbs(cSub(curlH_th, jweEt)));
  const ampScale = Math.max(1e-30, Math.hypot(cAbs(jweEr), cAbs(jweEt)));
  const ampereRelResidual = ampRes / ampScale;

  // Cross-check H_φ = (1/μ)(∇ × A)_φ
  const aRm2 = hertzVectorPotential(rLambda - 2 * dr, thetaRad, src);
  const aRm1 = hertzVectorPotential(rLambda - dr, thetaRad, src);
  const aRp1 = hertzVectorPotential(rLambda + dr, thetaRad, src);
  const aRp2 = hertzVectorPotential(rLambda + 2 * dr, thetaRad, src);
  const aTm2 = hertzVectorPotential(rLambda, thetaRad - 2 * dth, src);
  const aTm1 = hertzVectorPotential(rLambda, thetaRad - dth, src);
  const aTp1 = hertzVectorPotential(rLambda, thetaRad + dth, src);
  const aTp2 = hertzVectorPotential(rLambda, thetaRad + 2 * dth, src);
  const d_rAt_dr = diff4(
    cScale(aRm2.Atheta, rLambda - 2 * dr),
    cScale(aRm1.Atheta, rLambda - dr),
    cScale(aRp1.Atheta, rLambda + dr),
    cScale(aRp2.Atheta, rLambda + 2 * dr),
    dr,
  );
  const d_Ar_dth = diff4(aTm2.Ar, aTm1.Ar, aTp1.Ar, aTp2.Ar, dth);
  const curlA_phi_over_mu = cScale(cSub(d_rAt_dr, d_Ar_dth), 1 / (MU0 * rLambda));
  const curlARelDiff = cAbs(cSub(curlA_phi_over_mu, f0.Hphi)) / Math.max(1e-30, cAbs(f0.Hphi));

  return {
    rLambda,
    thetaDeg: (thetaRad * 180) / Math.PI,
    faradayRelResidual,
    ampereRelResidual,
    curlARelDiff,
    passed: faradayRelResidual < 1e-5 && ampereRelResidual < 1e-5,
  };
}
