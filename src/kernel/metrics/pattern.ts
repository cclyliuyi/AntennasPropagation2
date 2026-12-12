// Universal Pattern Metrics Engine (Spec §9.1 & §9.3)
// Extracts peak, HPBW, FNBW, sidelobes (SLL), front-to-back ratio (F/B ±30° cone), and beam efficiency.

import { brentRoot, integrateGL } from '../core/special.ts';
import {
  defaultPlacementFor,
  evaluatePatternField,
  evaluatePatternPower,
  type PatternSpec,
} from './library.ts';
import { computeDirectivity, type DirectivityResult } from './directivity.ts';

export interface CutSample {
  angleDeg: number;
  field: number;
  power: number;
  db: number;
}

export interface CutMetrics {
  omni: boolean;
  peakAngleDeg: number;
  peakPower: number;
  /** Half-power beamwidth in degrees, null when omnidirectional */
  hpbwDeg: number | null;
  hpbwLowDeg: number | null;
  hpbwHighDeg: number | null;
  /** First-null beamwidth in degrees, null when no null exists */
  fnbwDeg: number | null;
  firstNullOffsetDeg: number | null;
  /** Highest sidelobe level in dBc (negative), null if no sidelobe */
  maxSllDb: number | null;
  maxSllAngleDeg: number | null;
  /** Front-to-back ratio (peak vs ±30° cone around opposite direction), dB (Infinity if back=0) */
  fbDb: number | null;
}

export interface FullPatternMetrics {
  eCut: CutMetrics;
  hCut: CutMetrics;
  directivity: DirectivityResult;
  /** Main-lobe beam efficiency (fraction of radiated power within first null), in [0, 1] */
  beamEfficiency: number;
}

/**
 * Sample a 1D angular cut in [-180, 180] degrees (361 or 721 points)
 */
export function samplePlaneCut(
  spec: PatternSpec,
  plane: 'E' | 'H' | 'custom',
  cutAngleDeg = 0,
  nPoints = 721,
  floorDb = -60,
): CutSample[] {
  const placement = spec.placement ?? defaultPlacementFor(spec.id);
  const samples: CutSample[] = [];

  for (let i = 0; i < nPoints; i++) {
    const aDeg = -180 + (360 * i) / (nPoints - 1);
    const aRad = (aDeg * Math.PI) / 180;
    const { theta, phi } = cutAngleToSphere(placement, plane, cutAngleDeg, aRad);
    const field = evaluatePatternField(spec, theta, phi);
    const power = field * field;
    const db = power > 1e-12 ? Math.max(floorDb, 10 * Math.log10(power)) : floorDb;
    samples.push({ angleDeg: aDeg, field, power, db });
  }
  return samples;
}

function cutAngleToSphere(
  placement: 'wire' | 'aperture',
  plane: 'E' | 'H' | 'custom',
  cutAngleDeg: number,
  aRad: number,
): { theta: number; phi: number } {
  if (placement === 'wire') {
    // Wire along z-axis:
    // E-plane: meridian containing z-axis (phi = 0 for a >= 0, phi = pi for a < 0), peak at a = ±90° (theta = 90°)
    // H-plane: xy-plane (theta = pi/2, phi = aRad)
    if (plane === 'E') {
      const th = Math.abs(aRad);
      const ph = aRad >= 0 ? 0 : Math.PI;
      return { theta: th, phi: ph };
    }
    if (plane === 'H') {
      return { theta: Math.PI * 0.5, phi: ((aRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
    }
    // Custom plane rotated by cutAngleDeg around the broadside peak axis (+x)
    // Basis in plane: u = +x (peak), v = cos(alpha)*z + sin(alpha)*y
    const alpha = (cutAngleDeg * Math.PI) / 180;
    const x = Math.cos(aRad);
    const y = Math.sin(aRad) * Math.sin(alpha);
    const z = Math.sin(aRad) * Math.cos(alpha);
    const th = Math.acos(Math.max(-1, Math.min(1, z)));
    const ph = ((Math.atan2(y, x) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return { theta: th, phi: ph };
  }

  // Aperture in xy-plane (normal along +z, peak at theta = 0):
  // E-plane: xz-plane (phi = 0 / pi); H-plane: yz-plane (phi = pi/2 / 3pi/2); custom: phi = cutAngleDeg
  const basePhi =
    plane === 'E' ? 0 : plane === 'H' ? Math.PI * 0.5 : (cutAngleDeg * Math.PI) / 180;
  const th = Math.abs(aRad);
  const ph = aRad >= 0 ? basePhi : basePhi + Math.PI;
  return { theta: th, phi: ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
}

/**
 * Analyze a 1D angular power cut function P(angleRad) on [-pi, pi] centered around its peak.
 */
export function analyzeCutFunction(
  powerFn: (angleRad: number) => number,
  hintPeakDeg = 0,
): CutMetrics {
  const N = 1440;
  const step = (2 * Math.PI) / N;
  let maxP = -1;
  let minP = Infinity;
  let bestIdx = 0;

  // Prefer peak closest to hintPeakDeg when symmetric (e.g., wire E-plane has peaks at +90 and -90)
  const hintRad = (hintPeakDeg * Math.PI) / 180;
  const vals = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = -Math.PI + i * step;
    const p = powerFn(a);
    vals[i] = p;
    if (p < minP) minP = p;
    if (p > maxP + 1e-9) {
      maxP = p;
      bestIdx = i;
    } else if (Math.abs(p - maxP) <= 1e-9) {
      const curA = -Math.PI + bestIdx * step;
      if (Math.abs(wrapRad(a - hintRad)) < Math.abs(wrapRad(curA - hintRad))) {
        bestIdx = i;
      }
    }
  }

  if (maxP <= 1e-12 || minP > 0.5 * maxP) {
    return {
      omni: true,
      peakAngleDeg: hintPeakDeg,
      peakPower: maxP,
      hpbwDeg: null,
      hpbwLowDeg: null,
      hpbwHighDeg: null,
      fnbwDeg: null,
      firstNullOffsetDeg: null,
      maxSllDb: null,
      maxSllAngleDeg: null,
      fbDb: 0,
    };
  }

  const peakRad = -Math.PI + bestIdx * step;
  const normP = (delta: number) => powerFn(wrapRad(peakRad + delta)) / maxP;

  // Find HPBW (-3 dB => 0.5) on + and - sides of peak using Brent refinement
  const halfTarget = 0.5;
  const scanStep = (0.15 * Math.PI) / 180;

  let plusHp: number | null = null;
  for (let d = scanStep; d <= Math.PI; d += scanStep) {
    if (normP(d) <= halfTarget) {
      plusHp = brentRoot((x) => normP(x) - halfTarget, d - scanStep, d, 1e-9);
      break;
    }
  }
  let minusHp: number | null = null;
  for (let d = scanStep; d <= Math.PI; d += scanStep) {
    if (normP(-d) <= halfTarget) {
      minusHp = brentRoot((x) => normP(-x) - halfTarget, d - scanStep, d, 1e-9);
      break;
    }
  }

  const hpbwDeg =
    plusHp !== null && minusHp !== null ? ((plusHp + minusHp) * 180) / Math.PI : null;
  const hpbwHighDeg = plusHp !== null ? ((peakRad + plusHp) * 180) / Math.PI : null;
  const hpbwLowDeg = minusHp !== null ? ((peakRad - minusHp) * 180) / Math.PI : null;

  // Find first null (first local minimum below 0.05 or exact zero) on + and - sides
  const findFirstNull = (dir: 1 | -1): number | null => {
    let prev = normP(0);
    let cur = normP(dir * scanStep);
    for (let d = 2 * scanStep; d <= Math.PI; d += scanStep) {
      const next = normP(dir * d);
      if (cur <= 1e-5 || (cur < prev && cur <= next && cur < 0.05)) {
        return d - scanStep;
      }
      prev = cur;
      cur = next;
    }
    return null;
  };

  const nullPlus = findFirstNull(1);
  const nullMinus = findFirstNull(-1);
  const fnbwDeg =
    nullPlus !== null && nullMinus !== null ? ((nullPlus + nullMinus) * 180) / Math.PI : null;

  // Sidelobe search outside main lobe [peak - nullMinus, peak + nullPlus]
  // Note: for wire broadside donuts (halfwave/hertz), the opposite peak at delta=pi is the SAME donut ring, not a sidelobe if nullPlus >= pi/2 - 1e-3
  let maxSllP = 0;
  let maxSllDelta = 0;
  if (nullPlus !== null && nullMinus !== null) {
    const startPlus = nullPlus + scanStep;
    const startMinus = nullMinus + scanStep;
    // Search sidelobe peaks on + side up to pi - 1e-3 (excluding symmetric rear main lobe for bidirectional wire donuts)
    for (let d = startPlus; d <= Math.PI - scanStep; d += scanStep) {
      const pPrev = normP(d - scanStep);
      const pCur = normP(d);
      const pNext = normP(d + scanStep);
      if (pCur >= pPrev && pCur >= pNext && pCur > 1e-7 && pCur < 0.999) {
        if (pCur > maxSllP) {
          maxSllP = pCur;
          maxSllDelta = d;
        }
      }
    }
    for (let d = startMinus; d <= Math.PI - scanStep; d += scanStep) {
      const pPrev = normP(-(d - scanStep));
      const pCur = normP(-d);
      const pNext = normP(-(d + scanStep));
      if (pCur >= pPrev && pCur >= pNext && pCur > 1e-7 && pCur < 0.999) {
        if (pCur > maxSllP) {
          maxSllP = pCur;
          maxSllDelta = -d;
        }
      }
    }
  }

  // Front-to-back ratio: peak vs max inside ±30° cone around opposite direction (delta = pi)
  let maxBackP = 0;
  const coneRad = (30 * Math.PI) / 180;
  for (let off = -coneRad; off <= coneRad + 1e-9; off += scanStep) {
    const p = normP(Math.PI + off);
    if (p > maxBackP) maxBackP = p;
  }
  const fbDb = maxBackP > 1e-10 ? -10 * Math.log10(maxBackP) : Infinity;

  return {
    omni: false,
    peakAngleDeg: (peakRad * 180) / Math.PI,
    peakPower: maxP,
    hpbwDeg,
    hpbwLowDeg,
    hpbwHighDeg,
    fnbwDeg,
    firstNullOffsetDeg: nullPlus !== null ? (nullPlus * 180) / Math.PI : null,
    maxSllDb: maxSllP > 1e-8 ? 10 * Math.log10(maxSllP) : null,
    maxSllAngleDeg: maxSllP > 1e-8 ? (wrapRad(peakRad + maxSllDelta) * 180) / Math.PI : null,
    fbDb,
  };
}

function wrapRad(a: number): number {
  let x = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  if (x <= -Math.PI) x += 2 * Math.PI;
  return x;
}

/**
 * Compute full pattern metrics (E-cut, H-cut, Directivity, Beam Efficiency)
 */
export function computeFullPatternMetrics(spec: PatternSpec): FullPatternMetrics {
  const placement = spec.placement ?? defaultPlacementFor(spec.id);
  const directivity = computeDirectivity(spec);

  const eHint = placement === 'wire' ? 90 : 0;
  const hHint = 0;

  const eCut = analyzeCutFunction((aRad) => {
    const { theta, phi } = cutAngleToSphere(placement, 'E', 0, aRad);
    return evaluatePatternPower(spec, theta, phi);
  }, eHint);

  const hCut = analyzeCutFunction((aRad) => {
    const { theta, phi } = cutAngleToSphere(placement, 'H', 0, aRad);
    return evaluatePatternPower(spec, theta, phi);
  }, hHint);

  const beamEfficiency = computeBeamEfficiency(spec, directivity.omegaASr);

  return { eCut, hCut, directivity, beamEfficiency };
}

/**
 * Main-lobe beam efficiency: fraction of radiated power inside first null.
 * Matches G-02: uniform circular aperture Da=10*lambda -> 83.8%; uniform line source -> 90.3%.
 */
export function computeBeamEfficiency(spec: PatternSpec, totalOmegaA?: number): number {
  const nativeSpec: PatternSpec = { ...spec, placement: defaultPlacementFor(spec.id) };
  const omegaTotal = totalOmegaA ?? computeDirectivity(nativeSpec).omegaASr;

  if (nativeSpec.id === 'isotropic' || nativeSpec.id === 'hertz' || nativeSpec.id === 'halfwave' || nativeSpec.id === 'cosq') {
    return 1.0;
  }

  if (nativeSpec.id === 'uniformCircular') {
    const Da = Math.max(0.5, nativeSpec.diamLambda ?? 10);
    // First zero of J1(x) is x1 = 3.831705970207512
    const x1 = 3.831705970207512;
    const sinTh1 = Math.min(1, x1 / (Math.PI * Da));
    const th1 = Math.asin(sinTh1);
    const mainOmega =
      2 * Math.PI * integrateGL((th) => evaluatePatternPower(nativeSpec, th, 0) * Math.sin(th), 0, th1, 8);
    return Math.min(1, mainOmega / omegaTotal);
  }

  if (nativeSpec.id === 'uniformLine') {
    const L = Math.max(0.5, nativeSpec.lengthLambda ?? 4);
    // First zero of sinc(L cos theta) is cos theta = 1/L => theta1 = arccos(1/L)
    const cosTh1 = Math.min(1, 1 / L);
    const th1 = Math.acos(cosTh1);
    const mainOmega =
      4 * Math.PI * integrateGL((th) => evaluatePatternPower(nativeSpec, th, 0) * Math.sin(th), th1, Math.PI * 0.5, 8);
    return Math.min(1, mainOmega / omegaTotal);
  }

  return 1.0;
}

/**
 * Generate seeded noisy "measured" Taylor-weighted line-source pattern for Challenge C1 (Blind Pattern Reading)
 */
export interface BlindPatternChallenge {
  seed: number;
  samples: CutSample[];
  trueHpbwDeg: number;
  trueSllDb: number;
  trueFbDb: number;
  truePeakDeg: number;
}

function normSinc(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-8) return 1 - (Math.PI * Math.PI * x * x) / 6;
  return Math.sin(Math.PI * x) / (Math.PI * x);
}

export function generateBlindPatternC1(seed = 307): BlindPatternChallenge {
  // Deterministic LCG PRNG
  let s = seed >>> 0;
  const rand = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
  // Smooth seeded parameters: L_eff in [4.5, 7.5], taper pedestal giving SLL around -18 to -24 dB, back lobe -22 to -30 dB
  const L = 4.8 + rand() * 2.4;
  const taper = 0.35 + rand() * 0.25; // cosine-on-pedestal weighting lowers SLL
  const backLevelDb = -(21 + rand() * 9);
  const backLin = Math.pow(10, backLevelDb / 20);

  const cleanPower = (angleRad: number) => {
    const u = Math.sin(angleRad);
    const front = Math.cos(angleRad) >= 0;
    if (front) {
      // Weighted aperture factor: (1-taper)*sinc(L*u) + taper*0.5*(sinc(L*u-0.5)+sinc(L*u+0.5))
      const x = L * u;
      const f =
        ((1 - taper) * normSinc(x) +
          taper * (0.5 * normSinc(x - 0.5) + 0.5 * normSinc(x + 0.5))) /
        ((1 - taper) + taper * normSinc(0.5));
      return f * f;
    } else {
      // Rear diffraction lobe peaking near 180 deg
      const rear = backLin * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(angleRad)), 3));
      return rear * rear;
    }
  };

  // Compute exact clean metrics first
  const cleanCut = analyzeCutFunction(cleanPower, 0);

  // Add ±0.3 dB measurement ripple on 361 grid
  const samples: CutSample[] = [];
  for (let i = 0; i <= 360; i++) {
    const deg = -180 + i;
    const rad = (deg * Math.PI) / 180;
    const p = cleanPower(rad);
    const baseDb = p > 1e-10 ? 10 * Math.log10(p) : -50;
    const ripple = (rand() - 0.5) * 0.6; // ±0.3 dB
    const noisyDb = Math.max(-50, Math.min(0, deg === 0 ? 0 : baseDb + ripple));
    const noisyP = Math.pow(10, noisyDb / 10);
    samples.push({ angleDeg: deg, field: Math.sqrt(noisyP), power: noisyP, db: noisyDb });
  }

  return {
    seed,
    samples,
    trueHpbwDeg: cleanCut.hpbwDeg ?? 12,
    trueSllDb: cleanCut.maxSllDb ?? -20,
    trueFbDb: cleanCut.fbDb ?? 25,
    truePeakDeg: 0,
  };
}
