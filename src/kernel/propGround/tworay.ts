import { C0, R_EARTH } from '../constants.ts';
import { propFsplDb } from './fspl.ts';
import {
  GROUND_PRESETS,
  type GroundPresetId,
  evaluateGroundReflection,
} from './groundrefl.ts';

export type PolarizationId = 'h' | 'v';

export interface TwoRayResult {
  dM: number;
  r1M: number;
  r2M: number;
  pathDiffM: number;
  phaseDiffRad: number;
  psiDeg: number;
  gammaMag: number;
  gammaPhaseDeg: number;
  divergenceFactor: number;
  fsplDb: number;
  pathLossDb: number;
  approxPathLossDb: number;
  d4LawDb: number;
  excessLossDb: number; // positive = more loss than FSPL; negative = gain over FSPL
  breakpointM: number;
  crossoverM: number;
  regime: 'interference' | 'breakpoint' | 'd4';
  reflectionXM: number;
}

/**
 * Breakpoint distance d_bp = 4 * h_t * h_r / lambda (last maximum before d^4 cliff).
 */
export function breakpointM(htM: number, hrM: number, freqHz: number): number {
  const lambda = C0 / freqHz;
  return (4 * htM * hrM) / lambda;
}

/**
 * Distance where d^4 asymptote crosses FSPL: d_cross = 4 * pi * h_t * h_r / lambda?
 * Wait: Spec §8 S5 & G-07:
 * 4 * sin^2(2*pi*ht*hr/(lambda*d)) = 1 => sin(2*pi*ht*hr/(lambda*d)) = 1/2 => 2*pi*ht*hr/(lambda*d) = pi/6 => d = 12 * ht * hr / lambda!
 * Check G-07: 900 MHz, ht=30, hr=1.5 => 12 * 30 * 1.5 / 0.3331 = 1621.1 m! Exact match!
 */
export function crossoverM(htM: number, hrM: number, freqHz: number): number {
  const lambda = C0 / freqHz;
  return (12 * htM * hrM) / lambda;
}

/**
 * Exact destructive-interference null distances d_m = 2 * h_t * h_r / (m * lambda), m = 1, 2, ...
 */
export function twoRayNullsM(htM: number, hrM: number, freqHz: number, count: number = 4): number[] {
  const lambda = C0 / freqHz;
  const out: number[] = [];
  for (let m = 1; m <= count; m++) {
    out.push((2 * htM * hrM) / (m * lambda));
  }
  return out;
}

/**
 * Constructive-interference maxima distances d_m = 4 * h_t * h_r / ((2m + 1) * lambda), m = 0, 1, ...
 */
export function twoRayMaximaM(htM: number, hrM: number, freqHz: number, count: number = 4): number[] {
  const lambda = C0 / freqHz;
  const out: number[] = [];
  for (let m = 0; m < count; m++) {
    out.push((4 * htM * hrM) / ((2 * m + 1) * lambda));
  }
  return out;
}

/**
 * Asymptotic plane-Earth d^4 path loss (dB, independent of frequency):
 * L_d4 = 40 * log10(d) - 20 * log10(h_t * h_r)
 */
export function d4LawDb(dM: number, htM: number, hrM: number): number {
  if (dM <= 0 || htM <= 0 || hrM <= 0) return 0;
  return 40 * Math.log10(dM) - 20 * Math.log10(htM * hrM);
}

/**
 * Exact two-ray path loss evaluation (D4-s1), supporting ideal grazing (Gamma = -1),
 * real lossy ground (H/V polarization + Rayleigh roughness), and optional P1 spherical-Earth divergence factor.
 */
export function evaluateTwoRay(params: {
  dM: number;
  htM: number;
  hrM: number;
  freqHz: number;
  groundId?: GroundPresetId;
  epsR?: number;
  sigma?: number;
  pol?: PolarizationId;
  sigmaHM?: number;
  sphericalCorrection?: boolean;
  ke?: number;
}): TwoRayResult {
  const {
    dM,
    htM,
    hrM,
    freqHz,
    groundId = 'ideal_grazing',
    pol = 'v',
    sigmaHM = 0,
    sphericalCorrection = false,
    ke = 4 / 3,
  } = params;

  const preset = GROUND_PRESETS[groundId];
  const epsR = params.epsR ?? preset.epsR;
  const sigma = params.sigma ?? preset.sigma;
  const idealGrazing = groundId === 'ideal_grazing';

  const lambda = C0 / freqHz;
  const k = (2 * Math.PI) / lambda;

  // Flat-Earth exact ray lengths and specular reflection point
  let htEff = htM;
  let hrEff = hrM;
  let divergenceFactor = 1;
  let reflectionXM = (dM * htM) / Math.max(1e-9, htM + hrM);

  if (sphericalCorrection && Number.isFinite(ke)) {
    const ae = ke * R_EARTH;
    // Iterative spherical reflection point (exact cubic approximation: d1 from htEff = ht - d1^2/(2ae), hrEff = hr - d2^2/(2ae))
    let d1 = reflectionXM;
    for (let iter = 0; iter < 8; iter++) {
      const d2 = dM - d1;
      const hte = Math.max(0.01, htM - (d1 * d1) / (2 * ae));
      const hre = Math.max(0.01, hrM - (d2 * d2) / (2 * ae));
      d1 = (dM * hte) / (hte + hre);
    }
    const d2 = dM - d1;
    htEff = Math.max(0.01, htM - (d1 * d1) / (2 * ae));
    hrEff = Math.max(0.01, hrM - (d2 * d2) / (2 * ae));
    reflectionXM = d1;
    const psiSph = Math.atan((htEff + hrEff) / dM);
    const sinPsi = Math.max(1e-6, Math.sin(psiSph));
    divergenceFactor = 1 / Math.sqrt(1 + (2 * d1 * d2) / (ae * dM * sinPsi));
  }

  const r1M = Math.hypot(dM, htEff - hrEff);
  const r2M = Math.hypot(dM, htEff + hrEff);
  const pathDiffM = r2M - r1M;
  const phaseDiffRad = k * pathDiffM;

  const psiRad = Math.atan((htEff + hrEff) / dM);
  const psiDeg = (psiRad * 180) / Math.PI;

  const refl = evaluateGroundReflection(freqHz, psiDeg, epsR, sigma, sigmaHM, idealGrazing);
  const gRaw = pol === 'h' ? refl.gammaH : refl.gammaV;
  const gRe = gRaw.re * divergenceFactor;
  const gIm = gRaw.im * divergenceFactor;

  // Exact complex two-ray field: E_tot = exp(-j*k*r1)/r1 + Gamma * exp(-j*k*r2)/r2
  // Pull out exp(-j*k*r1): magnitude = | 1/r1 + (Gamma / r2) * exp(-j*k*delta) |
  const cosD = Math.cos(phaseDiffRad);
  const sinD = Math.sin(phaseDiffRad);
  // Gamma * exp(-j*phaseDiff) = (gRe + j*gIm)*(cosD - j*sinD)
  const term2Re = (gRe * cosD + gIm * sinD) / r2M;
  const term2Im = (gIm * cosD - gRe * sinD) / r2M;
  const totRe = 1 / r1M + term2Re;
  const totIm = term2Im;
  const fieldMag = Math.hypot(totRe, totIm);

  const lFs = propFsplDb(freqHz, dM);
  const pathLossDb =
    fieldMag > 1e-18 ? -20 * Math.log10((lambda / (4 * Math.PI)) * fieldMag) : 300;

  // Approximate D4-s3 form (ignoring r1 != r2 amplitude diff and using delta ~ 2*ht*hr/d)
  const deltaApprox = (2 * htM * hrM) / dM;
  const phiApprox = k * deltaApprox;
  const a2Re = gRe * Math.cos(phiApprox) + gIm * Math.sin(phiApprox);
  const a2Im = gIm * Math.cos(phiApprox) - gRe * Math.sin(phiApprox);
  const factorApprox = Math.hypot(1 + a2Re, a2Im);
  const approxPathLossDb = factorApprox > 1e-18 ? lFs - 20 * Math.log10(factorApprox) : 300;

  const lD4 = d4LawDb(dM, htM, hrM);
  const dBp = breakpointM(htM, hrM, freqHz);
  const dCross = crossoverM(htM, hrM, freqHz);
  const excessLossDb = pathLossDb - lFs;

  let regime: 'interference' | 'breakpoint' | 'd4' = 'interference';
  if (dM >= 1.5 * dBp) regime = 'd4';
  else if (dM >= 0.75 * dBp) regime = 'breakpoint';

  return {
    dM,
    r1M,
    r2M,
    pathDiffM,
    phaseDiffRad,
    psiDeg,
    gammaMag: Math.hypot(gRe, gIm),
    gammaPhaseDeg: (Math.atan2(gIm, gRe) * 180) / Math.PI,
    divergenceFactor,
    fsplDb: lFs,
    pathLossDb,
    approxPathLossDb,
    d4LawDb: lD4,
    excessLossDb,
    breakpointM: dBp,
    crossoverM: dCross,
    regime,
    reflectionXM,
  };
}

/**
 * Local log-log slope (dB/decade) around dM. Returns null inside rapid interference fringes.
 */
export function localSlopeDbPerDec(params: {
  dM: number;
  htM: number;
  hrM: number;
  freqHz: number;
  groundId: GroundPresetId;
  pol: PolarizationId;
  epsR?: number;
  sigma?: number;
  sigmaHM?: number;
  sphericalCorrection?: boolean;
}): number | null {
  const dBp = breakpointM(params.htM, params.hrM, params.freqHz);
  if (params.dM < 1.15 * dBp) return null;
  const dLo = params.dM * 0.9;
  const dHi = params.dM * 1.1;
  const lLo = evaluateTwoRay({ ...params, dM: dLo }).pathLossDb;
  const lHi = evaluateTwoRay({ ...params, dM: dHi }).pathLossDb;
  return (lHi - lLo) / Math.log10(dHi / dLo);
}

/**
 * Sample two-ray curve across [dMinM, dMaxM] on a log-uniform grid (default 4000 points for exact fringes).
 */
export function sampleTwoRayCurve(params: {
  dMinM: number;
  dMaxM: number;
  htM: number;
  hrM: number;
  freqHz: number;
  groundId: GroundPresetId;
  pol: PolarizationId;
  epsR?: number;
  sigma?: number;
  sigmaHM?: number;
  sphericalCorrection?: boolean;
  points?: number;
}) {
  const n = params.points ?? 1200;
  const logMin = Math.log10(params.dMinM);
  const logMax = Math.log10(params.dMaxM);
  const dM: number[] = new Array(n);
  const lossDb: number[] = new Array(n);
  const approxLossDb: number[] = new Array(n);
  const fsplArr: number[] = new Array(n);
  const d4Arr: number[] = new Array(n);
  const upperEnvDb: number[] = new Array(n);
  const lowerEnvDb: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const d = Math.pow(10, logMin + ((logMax - logMin) * i) / (n - 1));
    const res = evaluateTwoRay({ ...params, dM: d });
    dM[i] = d;
    lossDb[i] = res.pathLossDb;
    approxLossDb[i] = res.approxPathLossDb;
    fsplArr[i] = res.fsplDb;
    d4Arr[i] = res.d4LawDb;
    // Constructive & destructive envelope bounds
    const g = res.gammaMag;
    // Same spreading amplitudes as the exact field, with relative phase
    // fixed at 0 or pi. A near-range ray may be much longer than d.
    const directDb = propFsplDb(params.freqHz, res.r1M);
    const relative = g * res.r1M / res.r2M;
    upperEnvDb[i] = directDb - 20 * Math.log10(1 + relative);
    lowerEnvDb[i] = directDb - 20 * Math.log10(Math.max(1e-15, Math.abs(1 - relative)));
  }

  return { dM, lossDb, approxLossDb, fsplArr, d4Arr, upperEnvDb, lowerEnvDb };
}

/**
 * Sample height-gain curve (relative to FSPL, dB; positive = stronger than FSPL) vs hrM at fixed distance dM.
 */
export function sampleHeightGain(params: {
  dM: number;
  htM: number;
  freqHz: number;
  groundId: GroundPresetId;
  pol: PolarizationId;
  epsR?: number;
  sigma?: number;
  sigmaHM?: number;
  sphericalCorrection?: boolean;
  hrMinM?: number;
  hrMaxM?: number;
  points?: number;
}) {
  const hrMin = params.hrMinM ?? 0.5;
  const hrMax = params.hrMaxM ?? 12;
  const n = params.points ?? 400;
  const hrArr: number[] = new Array(n);
  const relGainDb: number[] = new Array(n); // P_r / P_fs in dB (= -excessLossDb)
  const lossDb: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const hr = hrMin + ((hrMax - hrMin) * i) / (n - 1);
    const res = evaluateTwoRay({
      dM: params.dM,
      htM: params.htM,
      hrM: hr,
      freqHz: params.freqHz,
      groundId: params.groundId,
      pol: params.pol,
      sigmaHM: params.sigmaHM,
      epsR: params.epsR, sigma: params.sigma, sphericalCorrection: params.sphericalCorrection,
    });
    hrArr[i] = hr;
    relGainDb[i] = -res.excessLossDb;
    lossDb[i] = res.pathLossDb;
  }

  const lambda = C0 / params.freqHz;
  const firstMaxHrM = (lambda * params.dM) / (4 * params.htM);
  const firstNullHrM = (lambda * params.dM) / (2 * params.htM);

  return { hrArr, relGainDb, lossDb, firstMaxHrM, firstNullHrM };
}
