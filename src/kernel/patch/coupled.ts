// Coupled two-resonator circuit-level model for broadbanding (S6, G-09, P8).
// Model layer: circuit-level demonstration of dual-resonance bandwidth enhancement.
// Z_in = [Y_1 + J^2 / Y_2]^(-1), Y_i = (1/R_i) * [1 + j Q_i (f/f_i - f_i/f)]

import { ComplexZ, s11FromZ } from './resonator.ts';

export interface CoupledResonatorParams {
  r1: number;     // Ω (default 100)
  q1: number;     // default 40
  f1Ghz: number;  // default 2.45
  r2: number;     // Ω (default 50)
  q2: number;     // default 40
  f2Ghz: number;  // default 2.45
  J: number;      // admittance inverter constant in Siemens (0 - 0.04)
  z0?: number;    // default 50
}

export interface CoupledSweepPoint {
  fGhz: number;
  zRe: number;
  zIm: number;
  gammaRe: number;
  gammaIm: number;
  s11Db: number;
  vswr: number;
}

export interface CoupledSweepResult {
  points: CoupledSweepPoint[];
  fbwPct: number;
  bwMhz: number;
  s11WorstInBandDb: number;
  s11MinDb: number;
  isSplitBand: boolean;
  segments: { fLowGhz: number; fHighGhz: number; fbwPct: number }[];
}

/**
 * Coupled two-resonator input impedance Z_in(f) (S6, G-09, P8).
 * Note: At J = 0, reduces identically to single resonator Y_1 => Z_in = 1 / Y_1.
 */
export function coupledZin(fGhz: number, p: CoupledResonatorParams): ComplexZ {
  const u1 = fGhz / p.f1Ghz - p.f1Ghz / fGhz;
  const y1Re = 1 / p.r1;
  const y1Im = p.q1 * u1 / p.r1;

  let yTotRe = y1Re;
  let yTotIm = y1Im;

  if (p.J > 0) {
    const u2 = fGhz / p.f2Ghz - p.f2Ghz / fGhz;
    const y2Re = 1 / p.r2;
    const y2Im = p.q2 * u2 / p.r2;
    const y2MagSq = y2Re * y2Re + y2Im * y2Im;
    const j2 = p.J * p.J;
    yTotRe += (j2 * y2Re) / y2MagSq;
    yTotIm += (-j2 * y2Im) / y2MagSq;
  }

  const yMagSq = yTotRe * yTotRe + yTotIm * yTotIm;
  return {
    re: yTotRe / yMagSq,
    im: -yTotIm / yMagSq,
  };
}

/**
 * Sweep coupled resonators and extract continuous VSWR <= 2 bands (G-09, P8).
 */
export function sweepCoupledResonators(
  p: CoupledResonatorParams,
  nPoints = 401,
): CoupledSweepResult {
  const z0 = p.z0 ?? 50;
  const fCenter = 0.5 * (p.f1Ghz + p.f2Ghz);
  const qMin = Math.min(p.q1, p.q2);
  const detune = Math.abs(p.f2Ghz - p.f1Ghz) / fCenter;
  const span = Math.min(0.3, Math.max(0.08, 4.5 / qMin + detune * 1.6));
  const fStart = fCenter * (1 - span);
  const fEnd = fCenter * (1 + span);

  const points: CoupledSweepPoint[] = [];
  let s11MinDb = 0;

  for (let i = 0; i < nPoints; i++) {
    const fGhz = fStart + ((fEnd - fStart) * i) / (nPoints - 1);
    const z = coupledZin(fGhz, p);
    const m = s11FromZ(z, z0);
    if (m.s11Db < s11MinDb) s11MinDb = m.s11Db;
    points.push({
      fGhz,
      zRe: z.re,
      zIm: z.im,
      gammaRe: m.gammaRe,
      gammaIm: m.gammaIm,
      s11Db: m.s11Db,
      vswr: m.vswr,
    });
  }

  // Extract all continuous VSWR <= 2 segments
  const thresh = 2.0;
  const segments: { fLowGhz: number; fHighGhz: number; fbwPct: number }[] = [];
  let curStart: number | null = null;

  for (let i = 0; i < points.length; i++) {
    const ok = points[i].vswr <= thresh;
    if (ok && curStart === null) {
      if (i > 0) {
        const prev = points[i - 1];
        const t = (thresh - prev.vswr) / (points[i].vswr - prev.vswr);
        curStart = prev.fGhz + t * (points[i].fGhz - prev.fGhz);
      } else {
        curStart = points[i].fGhz;
      }
    } else if (!ok && curStart !== null) {
      const prev = points[i - 1];
      const t = (thresh - prev.vswr) / (points[i].vswr - prev.vswr);
      const end = prev.fGhz + t * (points[i].fGhz - prev.fGhz);
      segments.push({
        fLowGhz: curStart,
        fHighGhz: end,
        fbwPct: ((end - curStart) / p.f1Ghz) * 100,
      });
      curStart = null;
    }
  }
  if (curStart !== null) {
    const end = points[points.length - 1].fGhz;
    segments.push({
      fLowGhz: curStart,
      fHighGhz: end,
      fbwPct: ((end - curStart) / p.f1Ghz) * 100,
    });
  }

  // Select widest continuous segment (matching G-09 "最大连续段")
  let bestSeg: { fLowGhz: number; fHighGhz: number; fbwPct: number } | null = null;
  for (const s of segments) {
    if (!bestSeg || s.fbwPct > bestSeg.fbwPct) bestSeg = s;
  }

  let s11WorstInBandDb = 0;
  if (bestSeg) {
    s11WorstInBandDb = -200;
    for (const pt of points) {
      if (pt.fGhz >= bestSeg.fLowGhz && pt.fGhz <= bestSeg.fHighGhz) {
        if (pt.s11Db > s11WorstInBandDb) s11WorstInBandDb = pt.s11Db;
      }
    }
    if (s11WorstInBandDb < -100) s11WorstInBandDb = s11MinDb;
  }

  return {
    points,
    fbwPct: bestSeg ? bestSeg.fbwPct : 0,
    bwMhz: bestSeg ? (bestSeg.fHighGhz - bestSeg.fLowGhz) * 1000 : 0,
    s11WorstInBandDb,
    s11MinDb,
    isSplitBand: segments.length > 1,
    segments,
  };
}
