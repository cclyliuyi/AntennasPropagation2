import { C0 } from '../constants.ts';
import { brentRoot } from '../core/special.ts';
import { uniformArrayFactor } from './line.ts';

export interface SlotWaveguideOptions {
  /** Signed offset of the untapered slots, measured from the broad-wall centre. */
  offsetMm?: number;
  /** Physical spacing in design guide wavelengths. Independent of the operating frequency. */
  spacingRatio?: number;
  staggered?: boolean;
}

export interface SlotWaveguideResult {
  aMm: number;
  freqGhz: number;
  f0Ghz: number;
  nSlots: number;
  cutoffFreqGhz: number;
  lambdaMm: number;
  lambda0Mm: number;
  lambdaGMm: number;
  lambdaG0Mm: number;
  spacingMm: number;
  dOverLambda: number;
  progressivePhaseRad: number; // lag βd − δ. The n-th excitation has phase −n(βd − δ).
  squintDeg: number; // principal branch of the array factor
  peakAnglesDeg: number[]; // all coherent peaks in the visible cut, including grating lobes
  broadsideField: number; // magnitude divided by the coherent sum
  broadsideDb: number;
  hpbwDeg: number | null;
  firstSllDb: number | null;
  slotOffsetsMm: number[];
  weights: number[];
  anglesDeg: number[];
  patternDb: number[];
}

/** Signed TE10 transverse current profile at one axial station. The power factor is even. */
export function longitudinalSlotCoupling(aMm: number, offsetMm: number) {
  const field = Math.sin(Math.PI * offsetMm / aMm);
  return { field, conductanceFactor: field ** 2 };
}

export function guideWavelengthMm(aMm: number, freqGhz: number) {
  const lambdaMm = (C0 / (freqGhz * 1e9)) * 1e3;
  const cutoffFreqGhz = C0 / (2 * aMm * 1e-3) / 1e9;
  const ratio = lambdaMm / (2 * aMm);
  if (ratio >= 1) {
    return { lambdaMm, cutoffFreqGhz, lambdaGMm: Infinity };
  }
  const lambdaGMm = lambdaMm / Math.sqrt(1 - ratio * ratio);
  return { lambdaMm, cutoffFreqGhz, lambdaGMm };
}

const toDeg = 180 / Math.PI;
const db = (magnitude: number) => 20 * Math.log10(magnitude);

/**
 * Axial cut of a prescribed-amplitude travelling-wave array. Ignore reflections, coupling,
 * element pattern and the frequency dependence of individual slot admittances.
 * The original five-argument call retains d = λg0/2 and alternating offsets (G-11).
 */
export function analyzeSlotWaveguide(
  aMm = 22.86,
  freqGhz = 10.0,
  f0Ghz = 10.0,
  nSlots = 16,
  taper: 'uniform' | 'cosine' = 'uniform',
  { staggered = true, spacingRatio = 0.5, offsetMm = aMm * Math.asin(0.55) / Math.PI }: SlotWaveguideOptions = {},
): SlotWaveguideResult {
  const g0 = guideWavelengthMm(aMm, f0Ghz);
  const g = guideWavelengthMm(aMm, freqGhz);
  if (!Number.isFinite(g0.lambdaGMm) || !Number.isFinite(g.lambdaGMm)) {
    throw new RangeError('工作频率和设计频率都须高于 TE₁₀ 截止频率。');
  }
  if (!(spacingRatio > 0) || !Number.isFinite(spacingRatio) || !Number.isInteger(nSlots) || nSlots < 2) {
    throw new RangeError('缝阵须有正间距和至少两条纵缝。');
  }
  const spacingMm = g0.lambdaGMm * spacingRatio;
  const dOverLambda = spacingMm / g.lambdaMm;
  const progressivePhaseRad = 2 * Math.PI * spacingMm / g.lambdaGMm - (staggered ? Math.PI : 0);
  const kd = 2 * Math.PI * dOverLambda;
  const u0 = progressivePhaseRad / kd;

  // In the axial cut the transverse offsets enter only through their signed excitation.
  // Keep the previous cosine-on-pedestal taper. Invert the *field* profile, not its square.
  const scale = longitudinalSlotCoupling(aMm, offsetMm).field;
  const weights = Array.from({ length: nSlots }, (_, i) =>
    taper === 'uniform' ? 1 : 0.35 + 0.65 * Math.sin(Math.PI * i / (nSlots - 1)));
  const slotOffsetsMm = weights.map((w, i) =>
    (staggered && i % 2 ? -1 : 1) * aMm * Math.asin(scale * w) / Math.PI);
  const sum = weights.reduce((a, b) => a + b, 0);

  // Both tapers are symmetric. Pairing slots about the phase centre cancels imaginary terms.
  function field(psi: number) {
    if (taper === 'uniform') return uniformArrayFactor(nSlots, 1, psi / (2 * Math.PI));
    let re = 0;
    for (let n = 0; n < nSlots; n++) re += weights[n] * Math.cos((n - (nSlots - 1) / 2) * psi);
    return Math.min(1, Math.abs(re) / sum);
  }

  const peakAnglesDeg: number[] = [];
  if (scale !== 0) {
    // kd sin θ − βd + δ = 2πm. A single marker would hide the two equal same-side beams.
    const mMin = Math.ceil((-1 - u0) * dOverLambda - 1e-12);
    const mMax = Math.floor((1 - u0) * dOverLambda + 1e-12);
    for (let m = mMin; m <= mMax; m++) {
      const u = u0 + m / dOverLambda;
      peakAnglesDeg.push(Math.asin(Math.min(1, Math.max(-1, u))) * toDeg);
    }
  }
  const anglesDeg = Array.from({ length: 721 }, (_, i) => i / 4 - 90);
  const patternDb = anglesDeg.map(deg =>
    db(scale === 0 ? 0 : field(kd * Math.sin(deg / toDeg) - progressivePhaseRad)));
  // Never label an invisible coherent direction as an endfire maximum.
  const squintDeg = Math.abs(u0) <= 1 ? Math.asin(u0) * toDeg
    : peakAnglesDeg[0] ?? anglesDeg[patternDb.indexOf(Math.max(...patternDb))];
  const broadside = field(-progressivePhaseRad);
  const broadsideField = scale === 0 || broadside < 1e-14 ? 0 : broadside;

  let hpbwDeg: number | null = null;
  let firstSllDb: number | null = null;
  if (peakAnglesDeg.length && Math.abs(u0) <= 1) {
    // Find the half-power crossings before the first null, in phase space. A crossing
    // outside |sin θ| ≤ 1 does not appear on the plot, so the width is not reported.
    const half = brentRoot(psi => field(psi) - Math.SQRT1_2, 0, 2 * Math.PI / nSlots, 1e-10) / kd;
    if (Math.abs(u0) + half <= 1) hpbwDeg = (Math.asin(u0 + half) - Math.asin(u0 - half)) * toDeg;

    // The first sidelobe sits beyond the first minimum. Search the longer visible side.
    const step = Math.PI / (nSlots * 100);
    const limit = Math.min(Math.PI, kd * (1 + Math.abs(u0)));
    let last = 1;
    let rising = false;
    for (let psi = step; psi <= limit; psi += step) {
      const value = field(psi);
      if (rising && value < last) {
        firstSllDb = db(last);
        break;
      }
      rising = value > last;
      last = value;
    }
  }
  return {
    aMm, freqGhz, f0Ghz, nSlots,
    cutoffFreqGhz: g.cutoffFreqGhz,
    lambdaMm: g.lambdaMm,
    lambda0Mm: g0.lambdaMm,
    lambdaGMm: g.lambdaGMm,
    lambdaG0Mm: g0.lambdaGMm,
    spacingMm, dOverLambda, progressivePhaseRad, squintDeg, peakAnglesDeg,
    broadsideField, broadsideDb: db(broadsideField),
    hpbwDeg, firstSllDb, slotOffsetsMm, weights, anglesDeg, patternDb,
  };
}
