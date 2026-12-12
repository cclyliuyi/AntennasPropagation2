/**
 * Chapter 2 General Far-Field Recipe (Radiation Vector N) & Far-Field Error Meter (S7)
 * Reference: Spec §7.7 D7, §8 S7, §9.1, §9.3, §9.4 (P6, P7, G-09).
 *
 * Reusable across Chapters 4–7:
 *   N(r̂) = Σ I_i Δl_i e^{j k r̂·r'_i}
 *   E_θ = -j ω μ (e^{-jkr} / 4πr) N_θ = -j η k (e^{-jkr} / 4πr) N_θ
 *   U(θ,φ) = (η k² / 32π²) (|N_θ|² + |N_φ|²)
 */

import { ETA0 } from '../constants.ts';
import {
  type Complex,
  c,
  cAbs,
  cAdd,
  cArgDeg,
  cExpI,
  cMul,
  cScale,
} from './complex.ts';
import { hertzFieldsPhasor } from './hertz.ts';
import { type CurrentSegment, discretizeZWire } from './segments.ts';

export interface RadiationVectorResult {
  Nx: Complex;
  Ny: Complex;
  Nz: Complex;
  Ntheta: Complex;
  Nphi: Complex;
}

export interface FarFieldResult {
  Etheta: Complex;
  Ephi: Complex;
  Htheta: Complex;
  Hphi: Complex;
  U: number;
}

/**
 * Compute radiation vector N(θ, φ) = Σ I_i Δl_i exp(j k r̂·r'_i) in both Cartesian and spherical transverse components.
 */
export function radiationVector(
  segments: CurrentSegment[],
  thetaRad: number,
  phiRad: number,
  lambdaM = 1,
): RadiationVectorResult {
  const k = (2 * Math.PI) / lambdaM;
  const sinTh = Math.sin(thetaRad);
  const cosTh = Math.cos(thetaRad);
  const cosPh = Math.cos(phiRad);
  const sinPh = Math.sin(phiRad);

  const rx = sinTh * cosPh;
  const ry = sinTh * sinPh;
  const rz = cosTh;

  let Nx = c(0, 0);
  let Ny = c(0, 0);
  let Nz = c(0, 0);

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const dot = rx * s.x + ry * s.y + rz * s.z;
    const phase = cExpI(k * dot);
    const Ip = cMul(s.I, phase);
    Nx = cAdd(Nx, cScale(Ip, s.dx));
    Ny = cAdd(Ny, cScale(Ip, s.dy));
    Nz = cAdd(Nz, cScale(Ip, s.dz));
  }

  // θ̂ = (cosθ cosφ, cosθ sinφ, -sinθ)
  // φ̂ = (-sinφ, cosφ, 0)
  const Ntheta = cAdd(
    cAdd(cScale(Nx, cosTh * cosPh), cScale(Ny, cosTh * sinPh)),
    cScale(Nz, -sinTh),
  );
  const Nphi = cAdd(cScale(Nx, -sinPh), cScale(Ny, cosPh));

  return { Nx, Ny, Nz, Ntheta, Nphi };
}

/**
 * Evaluate far-field E_θ, E_φ, H_θ, H_φ and radiation intensity U from radiation vector N.
 */
export function farFieldFromN(
  N: Pick<RadiationVectorResult, 'Ntheta' | 'Nphi'>,
  rM: number,
  lambdaM = 1,
  etaOhm = ETA0,
): FarFieldResult {
  const k = (2 * Math.PI) / lambdaM;
  const r = Math.max(1e-9, rM);
  // Factor: -j η k e^{-jkr} / (4π r)
  const phase = cExpI(-k * r);
  const pref = (etaOhm * k) / (4 * Math.PI * r);
  // -j * phase = (phase.im, -phase.re)
  const factor = cScale(c(phase.im, -phase.re), pref);

  const Etheta = cMul(factor, N.Ntheta);
  const Ephi = cMul(factor, N.Nphi);

  // H = (1/η) r̂ × E  =>  H_φ = E_θ / η,  H_θ = -E_φ / η
  const Hphi = cScale(Etheta, 1 / etaOhm);
  const Htheta = cScale(Ephi, -1 / etaOhm);

  const U = radiationIntensityFromN(N, lambdaM, etaOhm);
  return { Etheta, Ephi, Htheta, Hphi, U };
}

/**
 * Radiation intensity U(θ, φ) = (η k² / 32π²) (|N_θ|² + |N_φ|²) (Spec D7-s4).
 */
export function radiationIntensityFromN(
  N: Pick<RadiationVectorResult, 'Ntheta' | 'Nphi'>,
  lambdaM = 1,
  etaOhm = ETA0,
): number {
  const k = (2 * Math.PI) / lambdaM;
  const nt2 = N.Ntheta.re * N.Ntheta.re + N.Ntheta.im * N.Ntheta.im;
  const np2 = N.Nphi.re * N.Nphi.re + N.Nphi.im * N.Nphi.im;
  return ((etaOhm * k * k) / (32 * Math.PI * Math.PI)) * (nt2 + np2);
}

/**
 * Gauss–Legendre nodes & weights on [-1, 1] via Newton–Raphson on P_n(x).
 */
export function gaussLegendreNodesWeights(n: number): { nodes: number[]; weights: number[] } {
  const nodes = new Array<number>(n);
  const weights = new Array<number>(n);
  const m = Math.floor((n + 1) / 2);

  for (let i = 0; i < m; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let pp = 0;
    for (let iter = 0; iter < 30; iter++) {
      let p1 = 1;
      let p2 = 0;
      for (let j = 1; j <= n; j++) {
        const p3 = p2;
        p2 = p1;
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      const dz = p1 / pp;
      z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    const w = 2 / ((1 - z * z) * pp * pp);
    nodes[i] = -z;
    nodes[n - 1 - i] = z;
    weights[i] = w;
    weights[n - 1 - i] = w;
  }
  return { nodes, weights };
}

/**
 * Integrate total radiated power P_rad = ∮ U(θ, φ) sinθ dθ dφ via Gauss–Legendre in u = cosθ
 * and periodic trapezoidal rule in φ (exact for trigonometric polynomials).
 * Includes optional refinement check per Spec §9.3.
 */
export function integrateRadiatedPower(
  uFn: (thetaRad: number, phiRad: number) => number,
  nTheta = 48,
  nPhi = 64,
): number {
  const { nodes, weights } = gaussLegendreNodesWeights(nTheta);
  const dPhi = (2 * Math.PI) / nPhi;
  let total = 0;
  for (let i = 0; i < nTheta; i++) {
    const cosTh = nodes[i];
    const theta = Math.acos(Math.max(-1, Math.min(1, cosTh)));
    let phiSum = 0;
    for (let j = 0; j < nPhi; j++) {
      phiSum += uFn(theta, j * dPhi);
    }
    total += weights[i] * phiSum * dPhi;
  }
  return total;
}

/**
 * Directivity D = 4π U_max / P_rad for any radiation intensity U(θ, φ) (Spec §9.3, P7).
 */
export function computeDirectivity(
  uFn: (thetaRad: number, phiRad: number) => number,
  lengthOverLambda = 0.02,
): { pRadW: number; uMax: number; directivity: number; directivityDbi: number; refineRelDiff: number } {
  const nTheta = Math.max(48, Math.ceil(16 * lengthOverLambda));
  const nPhi = Math.max(64, Math.ceil(16 * lengthOverLambda));

  const pRadW = integrateRadiatedPower(uFn, nTheta, nPhi);
  const pFine = integrateRadiatedPower(uFn, Math.round(nTheta * 1.5), Math.round(nPhi * 1.5));
  const refineRelDiff = Math.abs(pFine - pRadW) / Math.max(1e-30, Math.abs(pFine));

  let uMax = 0;
  const sampleTh = 181;
  const samplePh = 36;
  for (let i = 0; i < sampleTh; i++) {
    const th = (i / (sampleTh - 1)) * Math.PI;
    for (let j = 0; j < samplePh; j++) {
      const ph = (j / samplePh) * 2 * Math.PI;
      const u = uFn(th, ph);
      if (u > uMax) uMax = u;
    }
  }
  const directivity = (4 * Math.PI * uMax) / Math.max(1e-30, pFine);
  return {
    pRadW: pFine,
    uMax,
    directivity,
    directivityDbi: 10 * Math.log10(Math.max(1e-30, directivity)),
    refineRelDiff,
  };
}

export interface FarFieldErrorPoint {
  rLambda: number;
  kr: number;
  /** Analytical Hertzian dipole amplitude error: |1 - sqrt(1 - x² + x⁴)| (%) */
  ampErrPct: number;
  /** Analytical Hertzian dipole phase error: |arg(1 - jx - x²)| (deg) */
  phaseErrDeg: number;
  /** Residual radial ratio |E_r / E_θ| at θ */
  erOverEtheta: number;
  /** |Q| / P = 1 / (kr)³ (%) */
  qOverPPct: number;
  /** Optional finite-length 21-segment exact superposition error vs point-source far-field (%) */
  finiteAmpErrPct?: number;
}

/**
 * Evaluate far-field approximation errors at rLambda and thetaRad (Spec §8 S7, G-09).
 * Optionally compares 21-segment finite-length wire (uniform or triangular) against ideal far-field formula (A1/A7).
 */
export function farFieldErrorAt(
  rLambda: number,
  thetaRad = Math.PI / 4,
  options?: { finiteLengthLambda?: number; profile?: 'uniform' | 'triangular' },
): FarFieldErrorPoint {
  const r = Math.max(1e-4, rLambda);
  const kr = 2 * Math.PI * r;
  const x = 1 / kr;
  const magBracket = Math.sqrt(1 - x * x + x * x * x * x);
  const ampErrPct = Math.abs(1 - magBracket) * 100;
  const phaseErrDeg = Math.abs(cArgDeg(c(1 - x * x, -x)));

  const cotTh = Math.cos(thetaRad) / Math.max(1e-9, Math.sin(thetaRad));
  const erOverEtheta = (2 * Math.abs(cotTh) * Math.hypot(1, x)) / (kr * magBracket);
  const qOverPPct = (1 / (kr * kr * kr)) * 100;

  let finiteAmpErrPct: number | undefined;
  if (options?.finiteLengthLambda && options.finiteLengthLambda > 0) {
    const ell = options.finiteLengthLambda;
    const profile = options.profile ?? 'uniform';
    const segs = discretizeZWire(ell, 21, profile, 1, 1);

    // Superpose exact full-wave Hertzian dipole field of each short segment at field point (x=r sinθ, z=r cosθ)
    const fx = r * Math.sin(thetaRad);
    const fz = r * Math.cos(thetaRad);
    let EtSum = c(0, 0);
    let ErSum = c(0, 0);

    for (const seg of segs) {
      const dx = fx - seg.x;
      const dz = fz - seg.z;
      const Ri = Math.hypot(dx, dz);
      const thi = Math.atan2(dx, dz);
      const fi = hertzFieldsPhasor(Ri, thi, {
        currentA: seg.I.re,
        ellM: seg.dz,
        lambdaM: 1,
      });
      // Project local (r̂_i, θ̂_i) onto global (r̂, θ̂) in xz plane
      const dAngle = thi - thetaRad;
      const cosD = Math.cos(dAngle);
      const sinD = Math.sin(dAngle);
      // Global E_θ = E_θ,i cos(thi - θ) - E_r,i sin(thi - θ)
      const etGlob = cAdd(cScale(fi.Etheta, cosD), cScale(fi.Er, -sinD));
      const erGlob = cAdd(cScale(fi.Er, cosD), cScale(fi.Etheta, sinD));
      EtSum = cAdd(EtSum, etGlob);
      ErSum = cAdd(ErSum, erGlob);
    }

    // Reference: point-source far-field formula for uniform current moment I_eff * ell (with I_eff = 1 for uniform)
    // For A7 (triangular), compare against uniform point-source formula so the 50% (factor 1/2) current difference shows!
    const refFarMag = (ETA0 * 2 * Math.PI * ell * Math.sin(thetaRad)) / (4 * Math.PI * r);
    const exactMag = Math.hypot(cAbs(EtSum), cAbs(ErSum) * 0); // compare E_θ
    finiteAmpErrPct = (Math.abs(exactMag - refFarMag) / Math.max(1e-30, refFarMag)) * 100;
  }

  return {
    rLambda: r,
    kr,
    ampErrPct,
    phaseErrDeg,
    erOverEtheta,
    qOverPPct,
    finiteAmpErrPct,
  };
}

/**
 * Root solvers for S7 tolerance lines & Challenge C1 (Spec §8 S7, G-09):
 *   - Amplitude error <= tolAmpPct (for kr > sqrt(2), amplitude error decreases monotonically to 0)
 *   - Phase error <= tolPhaseDeg
 *   - |Q|/P <= tolQOverPPct => kr >= (100 / tolQOverPPct)^(1/3)
 */
export function solveFarFieldMinR(
  tolAmpPct = 1.0,
  tolPhaseDeg = 5.0,
  tolQOverPPct = 1.0,
): {
  rMinAmpLambda: number;
  rMinPhaseLambda: number;
  rMinQLambda: number;
  rMinAllLambda: number;
} {
  // 1. Amplitude error <= tolAmpPct in the far branch (r > sqrt(2)/(2π) ≈ 0.225 λ)
  let loA = 0.25;
  let hiA = 100;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (loA + hiA);
    if (farFieldErrorAt(mid).ampErrPct > tolAmpPct) loA = mid;
    else hiA = mid;
  }
  const rMinAmpLambda = 0.5 * (loA + hiA);

  // 2. Phase error <= tolPhaseDeg (monotonically decreasing for r > 0.25 λ)
  let loP = 0.2;
  let hiP = 200;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (loP + hiP);
    if (farFieldErrorAt(mid).phaseErrDeg > tolPhaseDeg) loP = mid;
    else hiP = mid;
  }
  const rMinPhaseLambda = 0.5 * (loP + hiP);

  // 3. |Q|/P = 1/(kr)³ <= tolQOverPPct/100
  const krQ = Math.cbrt(100 / Math.max(1e-9, tolQOverPPct));
  const rMinQLambda = krQ / (2 * Math.PI);

  return {
    rMinAmpLambda,
    rMinPhaseLambda,
    rMinQLambda,
    rMinAllLambda: Math.max(rMinAmpLambda, rMinPhaseLambda, rMinQLambda),
  };
}
