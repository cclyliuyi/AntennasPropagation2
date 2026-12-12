// Port Impedance, Reflection Coefficient, VSWR, Return Loss, Mismatch Loss, Matching & Bandwidth (Spec §9.1–9.4)

import { brentRoot } from '../core/special.ts';

export interface Impedance {
  r: number;
  x: number;
}

export interface ReflectionReadout {
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  gammaPhaseDeg: number;
  vswr: number;
  returnLossDb: number;
  mismatchLossDb: number;
  /** Reflection efficiency e_r = 1 - |Gamma|^2 */
  mismatchEff: number;
  /** Reflected power fraction |Gamma|^2 */
  reflectedFraction: number;
}

export interface MatchElement {
  topology: 'series' | 'shunt';
  kind: 'L' | 'C';
  /** Inductance in nH (for L) or Capacitance in pF (for C) */
  value: number;
}

/** Compute Gamma = (Z - Z0) / (Z + Z0) and full 4-meter reflection readout */
export function reflectionFromImpedance(z: Impedance, z0 = 50): ReflectionReadout {
  const numRe = z.r - z0;
  const numIm = z.x;
  const denRe = z.r + z0;
  const denIm = z.x;
  const denSq = Math.max(1e-24, denRe * denRe + denIm * denIm);
  const gammaRe = (numRe * denRe + numIm * denIm) / denSq;
  const gammaIm = (numIm * denRe - numRe * denIm) / denSq;
  const gammaMag = Math.min(1, Math.hypot(gammaRe, gammaIm));
  const gammaPhaseDeg = (Math.atan2(gammaIm, gammaRe) * 180) / Math.PI;
  return {
    gammaRe,
    gammaIm,
    gammaPhaseDeg,
    ...readoutFromGammaMag(gammaMag),
  };
}

/** Inverse Smith mapping: Z = Z0 * (1 + Gamma) / (1 - Gamma) */
export function impedanceFromGamma(gammaRe: number, gammaIm: number, z0 = 50): Impedance {
  const numRe = 1 + gammaRe;
  const numIm = gammaIm;
  const denRe = 1 - gammaRe;
  const denIm = -gammaIm;
  const denSq = Math.max(1e-18, denRe * denRe + denIm * denIm);
  return {
    r: (z0 * (numRe * denRe + numIm * denIm)) / denSq,
    x: (z0 * (numIm * denRe - numRe * denIm)) / denSq,
  };
}

/** Convert |Gamma| to VSWR, RL (dB), Mismatch Loss (dB), and reflection efficiency */
export function readoutFromGammaMag(
  gammaMagRaw: number,
): Omit<ReflectionReadout, 'gammaRe' | 'gammaIm' | 'gammaPhaseDeg'> {
  const g = Math.max(0, Math.min(1, gammaMagRaw));
  const vswr = g >= 1 - 1e-12 ? Infinity : (1 + g) / (1 - g);
  const returnLossDb = g <= 1e-15 ? Infinity : -20 * Math.log10(g);
  const mismatchEff = Math.max(0, 1 - g * g);
  const mismatchLossDb = mismatchEff <= 1e-15 ? Infinity : -10 * Math.log10(mismatchEff);
  return {
    gammaMag: g,
    vswr,
    returnLossDb,
    mismatchLossDb,
    mismatchEff,
    reflectedFraction: g * g,
  };
}

/** Inverse conversions (for P5 consistency test & S3/S5 linked inputs) */
export function gammaMagFromVswr(vswr: number): number {
  const s = Math.max(1, vswr);
  if (!Number.isFinite(s)) return 1;
  return (s - 1) / (s + 1);
}

export function gammaMagFromReturnLoss(rlDb: number): number {
  if (!Number.isFinite(rlDb)) return 0;
  return Math.min(1, Math.pow(10, -Math.max(0, rlDb) / 20));
}

export function gammaMagFromMismatchLoss(mlDb: number): number {
  if (!Number.isFinite(mlDb)) return 1;
  const eff = Math.pow(10, -Math.max(0, mlDb) / 10);
  return Math.sqrt(Math.max(0, 1 - eff));
}

/** Series RLC resonator model: Z(f) = R * [1 + j * Q * (f/f0 - f0/f)] */
export function seriesRlcImpedance(fHz: number, f0Hz: number, rOhm: number, q: number): Impedance {
  const u = fHz / f0Hz - f0Hz / fHz;
  return { r: rOhm, x: rOhm * q * u };
}

/** Parallel RLC resonator model: Y(f) = (1/R) * [1 + j * Q * (f/f0 - f0/f)] */
export function parallelRlcImpedance(fHz: number, f0Hz: number, rOhm: number, q: number): Impedance {
  const u = fHz / f0Hz - f0Hz / fHz;
  const g = 1 / Math.max(1e-9, rOhm);
  const b = g * q * u;
  const magSq = g * g + b * b;
  return { r: g / magSq, x: -b / magSq };
}

/** Apply lossless matching elements sequentially starting from the load toward the source */
export function cascadeMatchNetwork(
  loadZ: Impedance,
  elements: MatchElement[],
  fHz: number,
): Impedance {
  let z: Impedance = { ...loadZ };
  const omega = 2 * Math.PI * fHz;

  for (const el of elements) {
    if (el.value <= 0) continue;
    if (el.topology === 'series') {
      const react =
        el.kind === 'L'
          ? omega * (el.value * 1e-9)
          : -1 / Math.max(1e-18, omega * (el.value * 1e-12));
      z = { r: z.r, x: z.x + react };
    } else {
      // Shunt element adds susceptance B to Y = 1/Z
      const magSq = Math.max(1e-24, z.r * z.r + z.x * z.x);
      const g = z.r / magSq;
      const bLoad = -z.x / magSq;
      const bEl =
        el.kind === 'C'
          ? omega * (el.value * 1e-12)
          : -1 / Math.max(1e-18, omega * (el.value * 1e-9));
      const bTot = bLoad + bEl;
      const ySq = Math.max(1e-24, g * g + bTot * bTot);
      z = { r: g / ySq, x: -bTot / ySq };
    }
  }
  return z;
}

/** Exact closed-form Bode/Yaghjian-Best fractional bandwidth for matched single-resonance RLC */
export function rlcAnalyticFbw(q: number, vswrLimit = 2): number {
  const s = Math.max(1, vswrLimit);
  return (s - 1) / (Math.max(1e-6, q) * Math.sqrt(s));
}

export interface BandwidthResult {
  matchedAtCenter: boolean;
  fLowHz: number | null;
  fHighHz: number | null;
  bwHz: number;
  fbwPct: number;
  worstInBandVswr: number;
  centerVswr: number;
}

/**
 * Find the maximal continuous frequency band containing f0Hz where VSWR <= vswrLimit
 * (Spec §9.3 & Challenge C3: if a hump exceeds VSWR limit, band stops before the hump).
 */
export function computeImpedanceBandwidth(
  zOfFreq: (fHz: number) => Impedance,
  f0Hz: number,
  vswrLimit = 2,
  z0 = 50,
  spanFraction = 0.45,
): BandwidthResult {
  const gammaLimit = gammaMagFromVswr(vswrLimit);
  const gCenter = reflectionFromImpedance(zOfFreq(f0Hz), z0);
  const gFn = (f: number) => reflectionFromImpedance(zOfFreq(f), z0).gammaMag;

  if (gCenter.gammaMag > gammaLimit + 1e-9) {
    // Check if there is a passband nearby inside the sweep that doesn't include f0?
    // Spec §9.3 says: "含 f0 的最大连续频段，带内 VSWR ≤ 验收线"
    return {
      matchedAtCenter: false,
      fLowHz: null,
      fHighHz: null,
      bwHz: 0,
      fbwPct: 0,
      worstInBandVswr: gCenter.vswr,
      centerVswr: gCenter.vswr,
    };
  }

  const fMin = f0Hz * Math.max(0.1, 1 - spanFraction);
  const fMax = f0Hz * (1 + spanFraction);
  const nSteps = 400;

  // March upward from f0 to find first crossing above gammaLimit (normalized x = f / f0Hz so brentRoot tol=1e-10 applies to both x and y)
  let fHigh = fMax;
  const stepUp = (fMax - f0Hz) / nSteps;
  for (let i = 1; i <= nSteps; i++) {
    const f = f0Hz + i * stepUp;
    if (gFn(f) > gammaLimit) {
      const uRoot = brentRoot(
        (u) => gFn(u * f0Hz) - gammaLimit,
        (f - stepUp) / f0Hz,
        f / f0Hz,
        1e-10,
      );
      fHigh = uRoot * f0Hz;
      break;
    }
  }

  // March downward from f0 to find first crossing above gammaLimit
  let fLow = fMin;
  const stepDown = (f0Hz - fMin) / nSteps;
  for (let i = 1; i <= nSteps; i++) {
    const f = f0Hz - i * stepDown;
    if (gFn(f) > gammaLimit) {
      const uRoot = brentRoot(
        (u) => gFn(u * f0Hz) - gammaLimit,
        f / f0Hz,
        (f + stepDown) / f0Hz,
        1e-10,
      );
      fLow = uRoot * f0Hz;
      break;
    }
  }

  const bwHz = Math.max(0, fHigh - fLow);
  const fbwPct = (bwHz / f0Hz) * 100;

  // Sample in-band worst VSWR
  let maxG = gCenter.gammaMag;
  for (let i = 0; i <= 40; i++) {
    const f = fLow + ((fHigh - fLow) * i) / 40;
    const g = gFn(f);
    if (g > maxG) maxG = g;
  }

  return {
    matchedAtCenter: true,
    fLowHz: fLow,
    fHighHz: fHigh,
    bwHz,
    fbwPct,
    worstInBandVswr: readoutFromGammaMag(maxG).vswr,
    centerVswr: gCenter.vswr,
  };
}

/** Efficiency Chain (S3 & D2): Pin -> Pacc -> Prad -> EIRP */
export interface EfficiencyChainResult {
  pinDbm: number;
  pinW: number;
  gammaMag: number;
  vswr: number;
  mismatchLossDb: number;
  paccDbm: number;
  paccW: number;
  reflectedW: number;
  ecdLinear: number;
  ecdDb: number;
  pradDbm: number;
  pradW: number;
  heatW: number;
  directivityDbi: number;
  gainDbi: number;
  realizedGainDbi: number;
  eirpDbm: number;
  eirpW: number;
  /** Conservation check: (eirpDbm - pinDbm) - (-mismatchLossDb + ecdDb + directivityDbi) */
  conservationErrorDb: number;
}

export function computeEfficiencyChain(params: {
  pinDbm: number;
  gammaMag: number;
  ecdLinear: number;
  directivityDbi: number;
}): EfficiencyChainResult {
  const g = Math.max(0, Math.min(0.9999, params.gammaMag));
  const ecd = Math.max(1e-4, Math.min(1, params.ecdLinear));
  const ref = readoutFromGammaMag(g);
  const ecdDb = 10 * Math.log10(ecd);

  const pinW = Math.pow(10, (params.pinDbm - 30) / 10);
  const paccDbm = params.pinDbm - ref.mismatchLossDb;
  const paccW = pinW * ref.mismatchEff;
  const reflectedW = pinW * ref.reflectedFraction;

  const pradDbm = paccDbm + ecdDb;
  const pradW = paccW * ecd;
  const heatW = paccW * (1 - ecd);

  const gainDbi = params.directivityDbi + ecdDb;
  const realizedGainDbi = gainDbi - ref.mismatchLossDb;
  const eirpDbm = params.pinDbm + realizedGainDbi;
  const eirpW = Math.pow(10, (eirpDbm - 30) / 10);

  const sumSteps = -ref.mismatchLossDb + ecdDb + params.directivityDbi;
  const conservationErrorDb = Math.abs(eirpDbm - params.pinDbm - sumSteps);

  return {
    pinDbm: params.pinDbm,
    pinW,
    gammaMag: g,
    vswr: ref.vswr,
    mismatchLossDb: ref.mismatchLossDb,
    paccDbm,
    paccW,
    reflectedW,
    ecdLinear: ecd,
    ecdDb,
    pradDbm,
    pradW,
    heatW,
    directivityDbi: params.directivityDbi,
    gainDbi,
    realizedGainDbi,
    eirpDbm,
    eirpW,
    conservationErrorDb,
  };
}
