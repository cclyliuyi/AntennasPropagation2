import { C0 } from '../constants.ts';
import { fresnelCS, brentRoot } from '../core/special.ts';
import { pattern1D, extractCutMetrics } from './line.ts';

export interface WaveguidePreset {
  id: 'WR-90' | 'WR-62' | 'WR-42' | 'WR-28';
  label: string;
  band: string;
  aMm: number;
  bMm: number;
  defaultFreqGhz: number;
  freqRangeGhz: [number, number];
}

export const WAVEGUIDE_PRESETS: Record<WaveguidePreset['id'], WaveguidePreset> = {
  'WR-90': { id: 'WR-90', label: 'WR-90 (X 波段)', band: 'X', aMm: 22.86, bMm: 10.16, defaultFreqGhz: 10, freqRangeGhz: [8.2, 12.4] },
  'WR-62': { id: 'WR-62', label: 'WR-62 (Ku 波段)', band: 'Ku', aMm: 15.799, bMm: 7.899, defaultFreqGhz: 15, freqRangeGhz: [12.4, 18.0] },
  'WR-42': { id: 'WR-42', label: 'WR-42 (K 波段)', band: 'K', aMm: 10.668, bMm: 4.318, defaultFreqGhz: 22, freqRangeGhz: [18.0, 26.5] },
  'WR-28': { id: 'WR-28', label: 'WR-28 (Ka 波段)', band: 'Ka', aMm: 7.112, bMm: 3.556, defaultFreqGhz: 30, freqRangeGhz: [26.5, 40.0] },
};

export interface HornAnalysis {
  freqGhz: number;
  lambdaMm: number;
  aMm: number;
  bMm: number;
  a1Mm: number;
  b1Mm: number;
  pMm: number;
  rho1Mm: number; // axial cone height E-plane
  rho2Mm: number; // axial cone height H-plane
  rhoEMm: number; // slant length E-plane
  rhoHMm: number; // slant length H-plane
  sAxial: number; // b1^2 / (8 * lam * rho1)
  tAxial: number; // a1^2 / (8 * lam * rho2)
  sSlant: number; // b1^2 / (8 * lam * rhoE)
  tSlant: number; // a1^2 / (8 * lam * rhoH)
  dE: number;
  dH: number;
  dP: number;
  gainExactDbi: number;
  gainRuleDbi: number; // 0.51 * 4*pi*a1*b1 / lam^2
  areaLimitDbi: number; // 4*pi*a1*b1 / lam^2
  etaAp: number;
  halfAngleEDeg: number;
  halfAngleHDeg: number;
}

/**
 * Exact Fresnel-integral directivity and geometry analysis of a pyramidal horn.
 * Follows Balanis Ch. 13 (Eqs. 13-19, 13-41, 13-52) and Ch06 Spec §8 S3.
 * Matches Golden Value G-06 to < 0.01 dB.
 */
export function analyzePyramidalHorn(
  aMm: number,
  bMm: number,
  a1Mm: number,
  b1Mm: number,
  pMm: number,
  freqGhz: number,
): HornAnalysis {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;

  // Handle open-ended waveguide limit cleanly when a1 <= a or b1 <= b or p <= 0
  const effA1 = Math.max(a1Mm, aMm + 1e-4);
  const effB1 = Math.max(b1Mm, bMm + 1e-4);
  const effP = Math.max(pMm, 1e-4);

  const rho1Mm = (effP * effB1) / (effB1 - bMm);
  const rho2Mm = (effP * effA1) / (effA1 - aMm);
  const rhoEMm = Math.hypot(rho1Mm, effB1 / 2);
  const rhoHMm = Math.hypot(rho2Mm, effA1 / 2);

  const sAxial = (effB1 * effB1) / (8 * lambdaMm * rho1Mm);
  const tAxial = (effA1 * effA1) / (8 * lambdaMm * rho2Mm);
  const sSlant = (effB1 * effB1) / (8 * lambdaMm * rhoEMm);
  const tSlant = (effA1 * effA1) / (8 * lambdaMm * rhoHMm);

  // Exact E-plane sectoral horn directivity D_E (Balanis 13-41)
  const q = effB1 / Math.sqrt(2 * lambdaMm * rho1Mm);
  const { c: cq, s: sq } = fresnelCS(q);
  const dE = ((64 * aMm * rho1Mm) / (Math.PI * lambdaMm * effB1)) * (cq * cq + sq * sq);

  // Exact H-plane sectoral horn directivity D_H (Balanis 13-19)
  const rootLamRho2 = Math.sqrt(lambdaMm * rho2Mm);
  const u = (1 / Math.SQRT2) * (rootLamRho2 / effA1 + effA1 / rootLamRho2);
  const v = (1 / Math.SQRT2) * (rootLamRho2 / effA1 - effA1 / rootLamRho2);
  const { c: cu, s: su } = fresnelCS(u);
  const { c: cv, s: sv } = fresnelCS(v);
  const dH = ((4 * Math.PI * bMm * rho2Mm) / (effA1 * lambdaMm)) * ((cu - cv) ** 2 + (su - sv) ** 2);

  // Pyramidal horn directivity D_P = (pi * lambda^2 / (32 * a * b)) * D_E * D_H
  const dP = ((Math.PI * lambdaMm * lambdaMm) / (32 * aMm * bMm)) * dE * dH;
  const gainExactDbi = 10 * Math.log10(Math.max(1e-6, dP));

  const areaLimitLin = (4 * Math.PI * effA1 * effB1) / (lambdaMm * lambdaMm);
  const areaLimitDbi = 10 * Math.log10(areaLimitLin);
  const gainRuleDbi = 10 * Math.log10(0.51 * areaLimitLin);
  const etaAp = dP / areaLimitLin;

  const halfAngleEDeg = (Math.atan((0.5 * effB1) / rho1Mm) * 180) / Math.PI;
  const halfAngleHDeg = (Math.atan((0.5 * effA1) / rho2Mm) * 180) / Math.PI;

  return {
    freqGhz,
    lambdaMm,
    aMm,
    bMm,
    a1Mm: effA1,
    b1Mm: effB1,
    pMm: effP,
    rho1Mm,
    rho2Mm,
    rhoEMm,
    rhoHMm,
    sAxial,
    tAxial,
    sSlant,
    tSlant,
    dE,
    dH,
    dP,
    gainExactDbi,
    gainRuleDbi,
    areaLimitDbi,
    etaAp,
    halfAngleEDeg,
    halfAngleHDeg,
  };
}

/**
 * Open-ended rectangular waveguide TE10 directivity: 0.81057 * 4*pi*a*b/lambda^2.
 * Matches G-06: WR-90 @ 10 GHz = 4.20 dBi.
 */
export function openWaveguideDirectivityDbi(aMm: number, bMm: number, freqGhz: number): number {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const d = (8 / (Math.PI * Math.PI)) * ((4 * Math.PI * aMm * bMm) / (lambdaMm * lambdaMm));
  return 10 * Math.log10(d);
}

export interface OptimumHornResult extends HornAnalysis {
  chi: number;
  peMm: number;
  phMm: number;
}

/**
 * Solves Balanis Eq. (13-56) for optimum-gain pyramidal horn via Brent's method.
 * Satisfies s_slant = 1/4, t_slant = 3/8, and p_e = p_h (< 1e-9 mm).
 * Matches Golden Value G-06 (10 GHz 20 dBi -> chi=6.0381, a1=134.17, b1=104.18, p=156.45 mm).
 */
export function optimumHornDesign(
  targetGainDbi: number,
  aMm: number,
  bMm: number,
  freqGhz: number,
): OptimumHornResult {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const G0 = Math.pow(10, targetGainDbi / 10);
  const aLam = aMm / lambdaMm;
  const bLam = bMm / lambdaMm;
  const kH = (G0 / (2 * Math.PI)) * Math.sqrt(3 / (2 * Math.PI));
  const cH = (G0 * G0) / (6 * Math.PI * Math.PI * Math.PI);

  // Equation: (sqrt(2*chi) - b/lam)^2 * (2*chi - 1) - (kH/sqrt(chi) - a/lam)^2 * (cH/chi - 1) = 0
  const residual = (chi: number) => {
    const lhs = Math.pow(Math.sqrt(2 * chi) - bLam, 2) * (2 * chi - 1);
    const rhs = Math.pow(kH / Math.sqrt(chi) - aLam, 2) * (cH / chi - 1);
    return lhs - rhs;
  };

  // Lower bound ensures 2*chi > 1 and sqrt(2*chi) > bLam; upper bound ensures cH/chi > 1 and kH/sqrt(chi) > aLam
  const chiMin = Math.max(0.5001, 0.5 * bLam * bLam + 1e-5);
  const chiMax = Math.min(cH - 1e-5, (kH / Math.max(1e-6, aLam)) ** 2 - 1e-5);

  // Bracket tightly around initial guess chi0 = G0 / (2*pi*sqrt(2*pi))
  const chi0 = G0 / (2 * Math.PI * Math.sqrt(2 * Math.PI));
  let lo = chiMin;
  let hi = Math.min(chiMax, Math.max(chiMin * 2, chi0 * 3));
  const fLo = residual(lo);
  if (fLo * residual(hi) > 0) {
    // Scan logarithmically in [chiMin, chiMax]
    const nScan = 400;
    for (let i = 1; i <= nScan; i++) {
      const c = chiMin * Math.pow(chiMax / chiMin, i / nScan);
      if (fLo * residual(c) <= 0) {
        hi = c;
        break;
      }
      lo = c;
    }
  }

  const chi = brentRoot(residual, lo, hi, 1e-13, 200);
  const rhoEMm = chi * lambdaMm;
  const rhoHMm = ((G0 * G0) / (8 * Math.PI * Math.PI * Math.PI)) * (lambdaMm / chi);
  const a1Mm = Math.sqrt(3 * lambdaMm * rhoHMm);
  const b1Mm = Math.sqrt(2 * lambdaMm * rhoEMm);

  const peMm = (b1Mm - bMm) * Math.sqrt((rhoEMm / b1Mm) ** 2 - 0.25);
  const phMm = (a1Mm - aMm) * Math.sqrt((rhoHMm / a1Mm) ** 2 - 0.25);
  const pMm = 0.5 * (peMm + phMm);

  const analysis = analyzePyramidalHorn(aMm, bMm, a1Mm, b1Mm, pMm, freqGhz);
  return {
    ...analysis,
    chi,
    peMm,
    phMm,
  };
}

/**
 * Finds the maximum achievable exact gain for a fixed axial length pMm by optimizing (a1, b1).
 * Matches G-06: WR-90 @ 10 GHz: p=100/140/170/200 -> 18.04/19.37/20.15/20.81 dBi.
 */
export function maxGainForFixedLength(
  aMm: number,
  bMm: number,
  pMm: number,
  freqGhz: number,
): { a1Mm: number; b1Mm: number; gainExactDbi: number } {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  // Note: D_P = (pi*lam^2/(32*a*b)) * D_E(b1, p) * D_H(a1, p)
  // Since D_E depends ONLY on b1 (for fixed p, b, a) and D_H depends ONLY on a1 (for fixed p, a, b),
  // maximizing D_P separates into two independent 1D maximizations!
  const evalE = (b1: number) => {
    const rho1 = (pMm * b1) / (b1 - bMm);
    const q = b1 / Math.sqrt(2 * lambdaMm * rho1);
    const { c, s } = fresnelCS(q);
    return (rho1 / b1) * (c * c + s * s);
  };
  const evalH = (a1: number) => {
    const rho2 = (pMm * a1) / (a1 - aMm);
    const r = Math.sqrt(lambdaMm * rho2);
    const u = (1 / Math.SQRT2) * (r / a1 + a1 / r);
    const v = (1 / Math.SQRT2) * (r / a1 - a1 / r);
    const { c: cu, s: su } = fresnelCS(u);
    const { c: cv, s: sv } = fresnelCS(v);
    return (rho2 / a1) * ((cu - cv) ** 2 + (su - sv) ** 2);
  };

  const max1D = (fn: (x: number) => number, lo0: number, hi0: number) => {
    let bestX = lo0;
    let bestV = -1;
    const steps = 120;
    for (let i = 1; i <= steps; i++) {
      const x = lo0 + ((hi0 - lo0) * i) / steps;
      const v = fn(x);
      if (v > bestV) {
        bestV = v;
        bestX = x;
      }
    }
    let a = Math.max(lo0 + 1e-4, bestX - (hi0 - lo0) / steps);
    let b = Math.min(hi0, bestX + (hi0 - lo0) / steps);
    const gr = (Math.sqrt(5) - 1) / 2;
    for (let iter = 0; iter < 55; iter++) {
      const c = b - gr * (b - a);
      const d = a + gr * (b - a);
      if (fn(c) > fn(d)) b = d;
      else a = c;
    }
    return 0.5 * (a + b);
  };

  const b1Guess = Math.sqrt(2 * lambdaMm * pMm) + bMm;
  const a1Guess = Math.sqrt(3 * lambdaMm * pMm) + aMm;
  const b1Opt = max1D(evalE, bMm + 0.5, Math.max(b1Guess * 2.5, bMm + 80));
  const a1Opt = max1D(evalH, aMm + 0.5, Math.max(a1Guess * 2.5, aMm + 100));
  const res = analyzePyramidalHorn(aMm, bMm, a1Opt, b1Opt, pMm, freqGhz);
  return { a1Mm: a1Opt, b1Mm: b1Opt, gainExactDbi: res.gainExactDbi };
}

/**
 * Finds the shortest axial length pMm that achieves exact targetGainDbi.
 * Matches G-06 / C2: 10 GHz, WR-90, 20.00 dBi -> p = 163.7 mm (133.5 x 105.4 mm).
 */
export function minAxialLengthForExactGain(
  targetGainDbi: number,
  aMm: number,
  bMm: number,
  freqGhz: number,
): { pMm: number; a1Mm: number; b1Mm: number; gainExactDbi: number } {
  const f = (p: number) => maxGainForFixedLength(aMm, bMm, p, freqGhz).gainExactDbi - targetGainDbi;
  let lo = 5;
  let hi = 40;
  while (f(hi) < 0 && hi < 5000) {
    lo = hi;
    hi *= 1.8;
  }
  const pMin = brentRoot(f, lo, hi, 1e-6, 80);
  const opt = maxGainForFixedLength(aMm, bMm, pMin, freqGhz);
  return { pMm: pMin, ...opt };
}

/**
 * Computes E-plane and H-plane radiation patterns (u in [-1, 1]) via 1D quadratic-phase aperture integration.
 */
export function hornPatterns(
  analysis: HornAnalysis,
  nPts = 361,
  useExactSphericalPhase = false,
): {
  anglesDeg: number[];
  eDb: number[];
  hDb: number[];
  hpbwEDeg: number;
  hpbwHDeg: number;
  sllEDb: number;
  sllHDb: number;
} {
  const anglesDeg: number[] = [];
  const uGrid: number[] = [];
  for (let i = 0; i < nPts; i++) {
    const deg = -90 + (180 * i) / (nPts - 1);
    anglesDeg.push(deg);
    uGrid.push(Math.sin((deg * Math.PI) / 180));
  }

  const b1Lam = analysis.b1Mm / analysis.lambdaMm;
  const a1Lam = analysis.a1Mm / analysis.lambdaMm;
  const rho1Lam = analysis.rho1Mm / analysis.lambdaMm;
  const rho2Lam = analysis.rho2Mm / analysis.lambdaMm;

  const phaseE = (xn: number) => {
    if (useExactSphericalPhase) {
      const y = xn * b1Lam;
      return -2 * Math.PI * (Math.hypot(rho1Lam, y) - rho1Lam);
    }
    return -8 * Math.PI * analysis.sAxial * xn * xn;
  };

  const phaseH = (xn: number) => {
    if (useExactSphericalPhase) {
      const x = xn * a1Lam;
      return -2 * Math.PI * (Math.hypot(rho2Lam, x) - rho2Lam);
    }
    return -8 * Math.PI * analysis.tAxial * xn * xn;
  };

  const eCut = pattern1D(() => 1, phaseE, b1Lam, uGrid, 6);
  const hCut = pattern1D((xn) => Math.cos(Math.PI * xn), phaseH, a1Lam, uGrid, 6);

  const eMet = extractCutMetrics(uGrid, eCut.mag);
  const hMet = extractCutMetrics(uGrid, hCut.mag);

  return {
    anglesDeg,
    eDb: eCut.db,
    hDb: hCut.db,
    hpbwEDeg: eMet.hpbwDeg,
    hpbwHDeg: hMet.hpbwDeg,
    sllEDb: eMet.maxSllDb,
    sllHDb: hMet.maxSllDb,
  };
}
