// Q-factor budget, VSWR<=2 bandwidth, radiation efficiency, and TE1 surface-wave cutoff (D5, S4, G-07, P6).

import { C0, MU0 } from '../constants.ts';
import { COPPER_SIGMA } from './substrates.ts';
import { designPatch } from './tlmodel.ts';

export interface QBudgetResult {
  f0Hz: number;
  f0Ghz: number;
  epsR: number;
  hMm: number;
  tand: number;
  sigma: number;
  WMm: number;
  LMm: number;
  hOverLambda0: number;
  qRad: number;
  qD: number;
  qC: number;
  qT: number;
  invQRad: number;
  invQD: number;
  invQC: number;
  invQT: number;
  fbwFrac: number;
  fbwPct: number;
  bwMhz: number;
  etaRad: number;     // Q_t / Q_rad
  etaRadPct: number;
  etaRadDb: number;
  etaD: number;       // Q_t / Q_d
  etaC: number;       // Q_t / Q_c
  te1CutoffGhz: number;
  surfaceWaveWarning: boolean; // h/lambda0 > 0.03 (A5)
  thickModelWarning: boolean;  // h/lambda0 > 0.05 (A1)
}

/**
 * TE1 grounded dielectric slab surface-wave cutoff frequency (GHz):
 * f_c,TE1 = c / (4 * h * sqrt(epsR - 1))
 */
export function te1CutoffGhz(hMm: number, epsR: number): number {
  if (hMm <= 0 || epsR <= 1) return Infinity;
  return C0 / (4 * (hMm * 1e-3) * Math.sqrt(epsR - 1)) / 1e9;
}

/**
 * Complete Q-factor budget (D5-s1..s4, G-07, P6):
 * Q_d = 1 / tand
 * Q_c = h * sqrt(pi * f * mu0 * sigma)
 * 1 / Q_rad = sqrt(2) * 3.77 * ((epsR - 1) / epsR^2) * (W / L) * (h / lambda0)
 * 1 / Q_t = 1 / Q_rad + 1 / Q_d + 1 / Q_c
 * FBW (VSWR <= 2) = 1 / (sqrt(2) * Q_t)
 * eta_rad = Q_t / Q_rad
 */
export function computeQBudget(
  f0Hz: number,
  epsR: number,
  hMm: number,
  tand: number,
  sigma = COPPER_SIGMA,
  overrideWL?: { WMm: number; LMm: number },
): QBudgetResult {
  const design = designPatch(f0Hz, epsR, hMm);
  const WMm = overrideWL ? overrideWL.WMm : design.WMm;
  const LMm = overrideWL ? overrideWL.LMm : design.LMm;
  const lambda0Mm = design.lambda0Mm;
  const hOverLambda0 = hMm / lambda0Mm;
  const hM = hMm * 1e-3;

  const invQRad =
    Math.SQRT2 *
    3.77 *
    ((epsR - 1) / (epsR * epsR)) *
    (WMm / Math.max(LMm, 1e-6)) *
    hOverLambda0;
  const qRad = invQRad > 0 ? 1 / invQRad : Infinity;

  const invQD = Math.max(tand, 0);
  const qD = invQD > 0 ? 1 / invQD : Infinity;

  const qC = hM * Math.sqrt(Math.PI * f0Hz * MU0 * sigma);
  const invQC = qC > 0 ? 1 / qC : 0;

  const invQT = invQRad + invQD + invQC;
  const qT = invQT > 0 ? 1 / invQT : Infinity;

  const fbwFrac = 1 / (Math.SQRT2 * qT);
  const fbwPct = fbwFrac * 100;
  const bwMhz = fbwFrac * (f0Hz / 1e6);

  const etaRad = invQT > 0 ? invQRad / invQT : 0;
  const etaD = invQT > 0 ? invQD / invQT : 0;
  const etaC = invQT > 0 ? invQC / invQT : 0;
  const etaRadDb = etaRad > 1e-12 ? 10 * Math.log10(etaRad) : -120;

  return {
    f0Hz,
    f0Ghz: f0Hz / 1e9,
    epsR,
    hMm,
    tand,
    sigma,
    WMm,
    LMm,
    hOverLambda0,
    qRad,
    qD,
    qC,
    qT,
    invQRad,
    invQD,
    invQC,
    invQT,
    fbwFrac,
    fbwPct,
    bwMhz,
    etaRad,
    etaRadPct: etaRad * 100,
    etaRadDb,
    etaD,
    etaC,
    te1CutoffGhz: te1CutoffGhz(hMm, epsR),
    surfaceWaveWarning: hOverLambda0 > 0.03,
    thickModelWarning: hOverLambda0 > 0.05,
  };
}

/**
 * Sweep thickness h from hMinMm to hMaxMm for S4 dual curve (FBW & efficiency vs h).
 */
export function sweepQBudgetThickness(
  f0Hz: number,
  epsR: number,
  tand: number,
  sigma = COPPER_SIGMA,
  hMinMm = 0.2,
  hMaxMm = 6.0,
  nPoints = 60,
): { hMm: number; fbwPct: number; etaRadPct: number; hOverLambda0: number }[] {
  const out = [];
  for (let i = 0; i < nPoints; i++) {
    const hMm = hMinMm + ((hMaxMm - hMinMm) * i) / (nPoints - 1);
    const q = computeQBudget(f0Hz, epsR, hMm, tand, sigma);
    out.push({
      hMm,
      fbwPct: q.fbwPct,
      etaRadPct: q.etaRadPct,
      hOverLambda0: q.hOverLambda0,
    });
  }
  return out;
}

/**
 * Precompute epsR x h grid for S4 bandwidth contour map.
 */
export function qBudgetContourGrid(
  f0Hz: number,
  tand: number,
  sigma = COPPER_SIGMA,
  nx = 36,
  ny = 28,
  epsMin = 1.5,
  epsMax = 12.0,
  hMinMm = 0.2,
  hMaxMm = 5.0,
): {
  nx: number;
  ny: number;
  epsMin: number;
  epsMax: number;
  hMinMm: number;
  hMaxMm: number;
  fbwPct: Float64Array;
  etaPct: Float64Array;
} {
  const fbwPct = new Float64Array(nx * ny);
  const etaPct = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const hMm = hMinMm + ((hMaxMm - hMinMm) * j) / (ny - 1);
    for (let i = 0; i < nx; i++) {
      const epsR = epsMin + ((epsMax - epsMin) * i) / (nx - 1);
      const q = computeQBudget(f0Hz, epsR, hMm, tand, sigma);
      const idx = j * nx + i;
      fbwPct[idx] = q.fbwPct;
      etaPct[idx] = q.etaRadPct;
    }
  }
  return { nx, ny, epsMin, epsMax, hMinMm, hMaxMm, fbwPct, etaPct };
}
