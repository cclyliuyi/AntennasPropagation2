import { GNSS_FREQS_MHZ, gnssSingleFreq, ionoFreeCombo, tecFromCodeDiff } from '../../kernel/propIono/gnss.ts';

export type FriisLock = 'gains' | 'mixed' | 'areas';

// Relative to 1 GHz. At fixed radiated link geometry, Pr ∝ Gt · Ae,r and G ∝ Ae · f².
export function friisRatio(frequencyGHz: number, lock: FriisLock) {
  const txGain = lock === 'areas' ? frequencyGHz ** 2 : 1;
  const rxArea = lock === 'gains' ? 1 / frequencyGHz ** 2 : 1;
  const power = txGain * rxArea;
  return { txGain, rxArea, power, db: 10 * Math.log10(power) };
}

export type ThirdPair = 'AB' | 'BA' | 'BC';
// Path loss and mismatch are already corrected. Reciprocity makes BA redundant with AB.
export const pairSums = { AB: 16, AC: 18, BC: 14 } as const;

export function tryGains(a: number, pair: ThirdPair | null) {
  const b = pairSums.AB - a;
  const c = pairSums.AC - a;
  const predicted = pair === 'BC' ? b + c : a + b;
  const measured = pair === null ? null : pair === 'BA' ? pairSums.AB : pairSums[pair];
  return { a, b, c, predicted, measured, unique: pair === 'BC' && predicted === measured };
}

const { L1, L2 } = GNSS_FREQS_MHZ;
const combo = ionoFreeCombo(L1, L2);
export const l2Coordinate = (L1 / L2) ** 2;

// Both ranges are offsets from the same reference, so the geometric term is common.
export function readDualFrequency(stecTecu: number, distanceM: number) {
  const l1 = distanceM + gnssSingleFreq(L1, stecTecu).codeDelayM;
  const l2 = distanceM + gnssSingleFreq(L2, stecTecu).codeDelayM;
  return {
    l1, l2, differenceM: l2 - l1,
    recoveredM: combo.a1 * l1 + combo.a2 * l2,
    recoveredTecu: tecFromCodeDiff(l1, l2),
    noiseFactor: combo.noiseAmp,
  };
}
