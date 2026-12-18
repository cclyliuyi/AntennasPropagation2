import { C0, ETA0, LINK_BUDGET_PRESETS, evaluateLinkBudget, type EfficiencyChainResult,
  type LinkBudgetInput, type LinkBudgetResult } from '../../kernel/metrics/index.ts';

export const linkDistanceLogStep = .02;

/** G3 compares the current and next slider stops with the same receiver threshold. */
export function bleDistanceTrial(input: LinkBudgetInput, result: LinkBudgetResult) {
  const ble = LINK_BUDGET_PRESETS.ble.input;
  const index = Math.log10(input.distanceM) / linkDistanceLogStep;
  const matches = input.mode === ble.mode && input.apertureMode === ble.apertureMode &&
    input.freqHz === ble.freqHz && input.ptDbm === ble.ptDbm &&
    input.gtDbi === ble.gtDbi && input.grDbi === ble.grDbi &&
    input.reqMode === ble.reqMode && input.sensitivityDbm === ble.sensitivityDbm &&
    result.steps.every(s => s.id === 'fspl' || (s.kind !== 'loss' && s.kind !== 'slot') || s.deltaDb === 0) &&
    Math.abs(index - Math.round(index)) < 1e-8;
  if (!matches) return null;
  const nextM = 10 ** ((Math.round(index) + 1) * linkDistanceLogStep);
  const next = evaluateLinkBudget({ ...input, distanceM: nextM });
  return { nextM, nextMarginDb: next.marginDb, passed: result.marginDb >= 0 && next.marginDb < 0 };
}

// The fixed conditions are independent of the one quantity the student varies.
export function efficiencyTrial(res: EfficiencyChainResult) {
  return {
    matches: Math.abs(res.pinDbm - 30) < .01 && Math.abs(res.directivityDbi - 8) < .01 &&
      Math.abs(res.gammaMag - 1 / 3) < .0001,
    maximumDbm: res.paccDbm + res.directivityDbi,
  };
}

export function polarizationHint(ratio: number, delta: number) {
  if (ratio === .8) return '';
  if (ratio === 1 && Math.abs(delta) === 90) {
    return '两分量已经等幅且相差四分之一周期。要看调相后仍是椭圆的情形，点「恢复 G2 初始条件」。';
  }
  return '只调相位会保留当前幅度比。用「恢复 G2 初始条件」回到幅度比 0.8、相位差 −40°。';
}

export const probeMHz = C0 / 1e6;
export const probeField = 1000 * ETA0 * .02 / 6; // peak mV/m for the 2 cm Hertzian source at 3 m
export function isThreeMetreProbe(antenna: string, freqMhz: number, field: number, length: number) {
  return antenna === 'hertz' && freqMhz === probeMHz && field === probeField && length === .02;
}

export function circularFarField(diamLambda: number) {
  const range = 2 * diamLambda ** 2;
  return '这里画的是理论远场。按 2.6 的口径判据，直径 ' + diamLambda + 'λ 时，参考测距 2D²/λ = ' +
    range + 'λ。若 λ = 1 m，参考距离为 ' + range + ' m。' +
    (range > 3 ? '三米处尚不满足这一条件。' : '实际测量还要核对场幅和相位误差。');
}
