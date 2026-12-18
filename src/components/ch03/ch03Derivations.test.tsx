import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DerivationTheater } from '../DerivationTheater.tsx';
import { bleDistanceTrial, linkDistanceLogStep } from './readingConditions.ts';
import { PublicationContext, usePublication } from '../../publication/PublicationContext.tsx';
import {
  CH03_APPROX_LEDGER, CH03_DERIVATIONS, CH03_MICRO_CHECKS, CH03_MISCONCEPTIONS,
} from '../../data/ch03Data.ts';
import {
  C0, ETA0, LINK_BUDGET_PRESETS, computeEfficiencyChain, evaluateLinkBudget,
  jonesFromParams, noisePower, polarizationLossFactor, receiveReconciliation, systemNoiseTemp,
} from '../../kernel/metrics/index.ts';

type Derivation = keyof typeof CH03_DERIVATIONS;

test('3.7 G3 只有 BLE 原条件下最后可用的一档当前达标', () => {
  const ble = LINK_BUDGET_PRESETS.ble.input;
  const trial = (index:number, patch:Partial<typeof ble> = {}) => {
    const input = {...ble, distanceM:10 ** (index * linkDistanceLogStep), ...patch};
    return bleDistanceTrial(input, evaluateLinkBudget(input));
  };
  assert.deepEqual([136, 137, 138, 136].map(i => trial(i)?.passed), [false, true, false, false]);
  assert.equal(trial(137)!.nextM.toFixed(2), '575.44');
  assert.ok(trial(137)!.nextMarginDb < 0);
  assert.equal(trial(137, {freqHz: 2.4e9}), null);
  assert.equal(trial(137, {txFeederLossDb: .01}), null);
  assert.equal(trial(137, {slots:{...ble.slots, groundLossDb: .01}}), null);
  assert.equal(trial(137.1), null);
});

function Expanded({ id }: { id: Derivation }) {
  const settings = usePublication();
  return <PublicationContext.Provider value={{ ...settings, depthMode: 'grad' }}>
    <DerivationTheater fullReading spec={CH03_DERIVATIONS[id]}/>
  </PublicationContext.Provider>;
}

const sequence = [
  ['D0', '3.1', 'S1'], ['D1', '3.2', 'S2'], ['D2', '3.2', 'S3'], ['D4', '3.3', 'S5'],
  ['D3', '3.4', 'S4'], ['D5', '3.5', 'S6'], ['D6', '3.6', 'S7'], ['D7', '3.7', 'S7'],
] as const;

test('Chapter 3 renders every numbered step with the intended section and experiment', () => {
  const stepIds = new Set<string>();
  for (const [id, section, sandbox] of sequence) {
    const spec = CH03_DERIVATIONS[id];
    assert.deepEqual([spec.id, spec.section, spec.sandbox], [id, section, sandbox]);
    const html = renderToStaticMarkup(<Expanded id={id}/>);
    assert.deepEqual(html.match(/(?:katex-error|NaN|Infinity).{0,180}/g), null, id);
    assert.ok(spec.steps.some(step => step.depth === 'detail'), id);
    for (const [i, step] of spec.steps.entries()) {
      const key = id + '-' + step.id;
      assert.ok(!stepIds.has(key), key);
      stepIds.add(key);
      assert.ok(html.includes(section + '·' + id + '-' + (i + 1)), key);
    }
  }
  for (const row of CH03_APPROX_LEDGER) assert.ok(stepIds.has(row.source), row.source);
});

test('Existing microcheck ids and misconception links follow the concepts after reordering', () => {
  const checks = new Map(CH03_MICRO_CHECKS.map(check => [check.id, check]));
  assert.equal(checks.size, 20);
  for (let n = 1; n <= 20; n++) {
    const check = checks.get('MC-' + n);
    assert.ok(check);
    if (check.misconceptionId) {
      assert.equal(CH03_MISCONCEPTIONS.find(m => m.id === check.misconceptionId)?.section, check.section);
    }
  }
  assert.match(checks.get('MC-7')!.prompt, /无耗.*匹配/);
  assert.equal(checks.get('MC-9')!.section, '3.3');
  assert.equal(checks.get('MC-10')!.section, '3.4');
  assert.equal(checks.get('MC-13')!.section, '3.3');
  assert.equal(checks.get('MC-17')!.section, '3.7');
});

function containsResult(id: Derivation, value: number, places: number) {
  const content = JSON.stringify(CH03_DERIVATIONS[id]).replaceAll('−', '-');
  assert.ok(content.includes(value.toFixed(places)), id + ' missing ' + value.toFixed(places));
}

test('Gain, polarization and the 3 m receive example agree with the metrics kernel', () => {
  const chain = computeEfficiencyChain({
    pinDbm: 30, gammaMag: 0.2, ecdLinear: 0.8, directivityDbi: 10 * Math.log10(1.5),
  });
  containsResult('D2', chain.pradW, 3);
  containsResult('D4', chain.eirpW, 3);
  const opposite = polarizationLossFactor(jonesFromParams(3, 0, 'RH'), jonesFromParams(0, 0, 'LH'));
  containsResult('D3', 100 * opposite.plf, 2);
  const receive = receiveReconciliation({
    antenna: 'hertz', freqHz: C0, hertzEllLambda: 0.02, eFieldPeakVm: ETA0 * 0.02 / 6,
  });
  containsResult('D5', receive.prByApertureW * 1e3, 4);
  containsResult('D5', receive.prByVoltageW * 1e3 / 4, 4);
});

test('Noise examples keep a consistent reference plane and use receiver NF once', () => {
  const wifi = evaluateLinkBudget(LINK_BUDGET_PRESETS.wifi.input);
  containsResult('D6', wifi.prDbm, 2);
  containsResult('D7', wifi.marginDb, 2);
  for (const [temperature, bw] of [[10, 1e6], [150, 1e6], [10, 2e6]]) {
    const { tSysK } = systemNoiseTemp(temperature, 0.8, 1.5);
    const noise = noisePower(tSysK, bw);
    containsResult('D7', noise.nDbm, 2);
    containsResult('D7', -100 - noise.nDbm - 15, 2);
  }
});
