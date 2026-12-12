// Resonator circuit model, cos^2 feed impedance law, coaxial probe reactance, and S11 sweep (D3, S3, G-06, P5).

import { C0, ETA0 } from '../constants.ts';

const EULER_GAMMA = 0.5772156649015329;

export interface ComplexZ {
  re: number;
  im: number;
}

export interface S11Point {
  fGhz: number;
  zRe: number;
  zIm: number;
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  s11Db: number;
  vswr: number;
  inValidBand: boolean; // |f - f0|/f0 <= 3/Q (A3)
}

export interface ResonatorSweepResult {
  points: S11Point[];
  rinOhm: number;
  xpOhm: number;
  lpNh: number;
  s11AtF0Db: number;
  s11MinDb: number;
  fMinGhz: number;
  fbwPct: number;
  bwMhz: number;
  fLowGhz: number | null;
  fHighGhz: number | null;
}

/**
 * Feed-position resistance law: R_in(x0) = R_edge * cos^2(pi * x0 / L) (D3-s2, P5).
 * x0 measured inward from radiating edge x = 0.
 */
export function rinCos2(rEdgeOhm: number, x0Mm: number, LMm: number): number {
  const c = Math.cos((Math.PI * x0Mm) / LMm);
  return rEdgeOhm * c * c;
}

/**
 * Inverse of cos^2 law: compute feed inset x0 (mm) for target resistance R_target (default 50 Ω).
 */
export function feedPointForR(rEdgeOhm: number, LMm: number, rTargetOhm = 50): number {
  if (rTargetOhm >= rEdgeOhm) return 0;
  if (rTargetOhm <= 0) return LMm / 2;
  return (LMm / Math.PI) * Math.acos(Math.sqrt(rTargetOhm / rEdgeOhm));
}

/**
 * Coaxial probe self-reactance X_p (Ohms) (D3-s5, G-06):
 * X_p ≈ (eta0 * k0 * h / (2*pi)) * [ln(2 / (k * r_p)) - gamma_E], k = k0 * sqrt(epsR)
 */
export function probeReactance(
  hMm: number,
  rpMm: number,
  epsR: number,
  fHz: number,
): { xpOhm: number; lpNh: number } {
  const k0 = (2 * Math.PI * fHz) / C0;
  const k = k0 * Math.sqrt(epsR);
  const hM = hMm * 1e-3;
  const rpM = Math.max(rpMm * 1e-3, 1e-6);
  const arg = Math.max(2 / (k * rpM), 1.0001);
  const xpOhm = ((ETA0 * k0 * hM) / (2 * Math.PI)) * (Math.log(arg) - EULER_GAMMA);
  const lpNh = (xpOhm / (2 * Math.PI * fHz)) * 1e9;
  return { xpOhm, lpNh };
}

/**
 * Parallel RLC resonator + series probe reactance Z_in(f) (D3-s4):
 * Z_in(f) = j X_p * (f/f0) + R_in / [1 + j Q_t (f/f0 - f0/f)]
 * Note: For pure probe/inset model, X_p = 0 for inset feed (or user-selected probe).
 */
export function resonatorZin(
  fHz: number,
  f0Hz: number,
  rinOhm: number,
  qTotal: number,
  xpAtF0Ohm = 0,
): ComplexZ {
  const u = fHz / f0Hz - f0Hz / fHz;
  const qU = qTotal * u;
  const denom = 1 + qU * qU;
  const re = rinOhm / denom;
  const im = (-rinOhm * qU) / denom + xpAtF0Ohm * (fHz / f0Hz);
  return { re, im };
}

/**
 * Reflection coefficient Gamma = (Z - Z0) / (Z + Z0), |S11| in dB, and VSWR.
 */
export function s11FromZ(z: ComplexZ, z0 = 50): {
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  s11Db: number;
  vswr: number;
} {
  const numRe = z.re - z0;
  const numIm = z.im;
  const denRe = z.re + z0;
  const denIm = z.im;
  const denSq = denRe * denRe + denIm * denIm;
  const gammaRe = (numRe * denRe + numIm * denIm) / denSq;
  const gammaIm = (numIm * denRe - numRe * denIm) / denSq;
  const gammaMag = Math.min(0.999999, Math.hypot(gammaRe, gammaIm));
  const s11Db = gammaMag > 1e-12 ? 20 * Math.log10(gammaMag) : -240;
  const vswr = (1 + gammaMag) / Math.max(1 - gammaMag, 1e-9);
  return { gammaRe, gammaIm, gammaMag, s11Db, vswr };
}

/**
 * Transformer-coupled parallel resonator model for proximity/aperture coupling (S3 P1).
 * Turns ratio n transforms patch resistance: R_seen = R_edge / n^2, plus small series coupling reactance.
 */
export function coupledFeedResistance(rEdgeOhm: number, couplingRatio: number): number {
  // couplingRatio in [0.1, 1.0] maps effective resistance smoothly across 50 Ω
  const n = Math.max(0.2, 1 / Math.max(couplingRatio, 0.05));
  return rEdgeOhm / (n * n);
}

/**
 * Sweep resonator S11 across [f0*(1 - span), f0*(1 + span)] and extract VSWR <= 2 bandwidth.
 */
export function sweepResonator(params: {
  f0Hz: number;
  rinOhm: number;
  qTotal: number;
  xpAtF0Ohm?: number;
  z0?: number;
  spanRatio?: number;
  nPoints?: number;
}): ResonatorSweepResult {
  const {
    f0Hz,
    rinOhm,
    qTotal,
    xpAtF0Ohm = 0,
    z0 = 50,
    nPoints = 201,
  } = params;
  const spanRatio = params.spanRatio ?? Math.min(0.25, Math.max(0.06, 4.5 / qTotal));
  const fStart = f0Hz * (1 - spanRatio);
  const fEnd = f0Hz * (1 + spanRatio);
  const points: S11Point[] = [];

  let s11MinDb = 0;
  let fMinGhz = f0Hz / 1e9;
  const validHalfSpan = 3 / qTotal; // A3 validity: |f - f0|/f0 <= 3/Q

  for (let i = 0; i < nPoints; i++) {
    const fHz = fStart + ((fEnd - fStart) * i) / (nPoints - 1);
    const z = resonatorZin(fHz, f0Hz, rinOhm, qTotal, xpAtF0Ohm);
    const m = s11FromZ(z, z0);
    const fGhz = fHz / 1e9;
    const inValidBand = Math.abs(fHz - f0Hz) / f0Hz <= validHalfSpan;
    points.push({
      fGhz,
      zRe: z.re,
      zIm: z.im,
      gammaRe: m.gammaRe,
      gammaIm: m.gammaIm,
      gammaMag: m.gammaMag,
      s11Db: m.s11Db,
      vswr: m.vswr,
      inValidBand,
    });
    if (m.s11Db < s11MinDb) {
      s11MinDb = m.s11Db;
      fMinGhz = fGhz;
    }
  }

  const zAtF0 = resonatorZin(f0Hz, f0Hz, rinOhm, qTotal, xpAtF0Ohm);
  const s11AtF0Db = s11FromZ(zAtF0, z0).s11Db;

  // High-precision VSWR <= 2 (|Gamma| <= 1/3) bandwidth around fMin using linear interpolation + refinement
  const vswrThresh = 2.0;
  let bestStart: number | null = null;
  let bestEnd: number | null = null;
  let curStart: number | null = null;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const ok = p.vswr <= vswrThresh;
    if (ok && curStart === null) {
      if (i > 0) {
        const prev = points[i - 1];
        const t = (vswrThresh - prev.vswr) / (p.vswr - prev.vswr);
        curStart = prev.fGhz + t * (p.fGhz - prev.fGhz);
      } else {
        curStart = p.fGhz;
      }
    } else if (!ok && curStart !== null) {
      const prev = points[i - 1];
      const t = (vswrThresh - prev.vswr) / (p.vswr - prev.vswr);
      const end = prev.fGhz + t * (p.fGhz - prev.fGhz);
      if (bestStart === null || end - curStart > (bestEnd! - bestStart)) {
        bestStart = curStart;
        bestEnd = end;
      }
      curStart = null;
    }
  }
  if (curStart !== null) {
    const end = points[points.length - 1].fGhz;
    if (bestStart === null || end - curStart > (bestEnd! - bestStart)) {
      bestStart = curStart;
      bestEnd = end;
    }
  }

  const bwGhz = bestStart !== null && bestEnd !== null ? Math.max(0, bestEnd - bestStart) : 0;
  const fbwPct = (bwGhz / (f0Hz / 1e9)) * 100;
  const lpNh = (xpAtF0Ohm / (2 * Math.PI * f0Hz)) * 1e9;

  return {
    points,
    rinOhm,
    xpOhm: xpAtF0Ohm,
    lpNh,
    s11AtF0Db,
    s11MinDb,
    fMinGhz,
    fbwPct,
    bwMhz: bwGhz * 1000,
    fLowGhz: bestStart,
    fHighGhz: bestEnd,
  };
}
