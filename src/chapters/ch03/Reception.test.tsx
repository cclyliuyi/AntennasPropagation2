import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { NoiseTrial, MarginQuestion, noiseReading } from './NoiseTrial.tsx';
import { LinkBudgetWaterfall, BudgetComparison, withReserveLoss } from '../../components/ch03/LinkBudgetWaterfall.tsx';
import { LINK_BUDGET_PRESETS, evaluateLinkBudget } from '../../kernel/metrics/index.ts';

const reference = { preset: 'wifi' as const, input: LINK_BUDGET_PRESETS.wifi.input };
const noop = () => {};

test('3.7 starts with bandwidth alone and a fixed useful signal at the zenith', () => {
  const markup = renderToStaticMarkup(<NoiseTrial/>);
  assert.match(markup, /只改等效噪声带宽.*恢复初始条件.*15\.91 dB.*只改仰角/);
  assert.match(markup, /90° · 1 MHz/);
  const wide = noiseReading(90, 2, 1.5, .8);
  assert.equal(wide.snr.toFixed(2), '12.90');
  assert.equal((wide.nDbm + wide.snr).toFixed(2), '-100.00');
});

test('临时增加 10 dB 只改变实收电平和余量，不改变原方案、噪声和门限', () => {
  for (const [bwHz, margin] of [[160e6, '-0.12'], [80e6, '2.89']] as const) {
    const input = { ...reference.input, bwHz };
    const before = evaluateLinkBudget(input);
    const stressed = withReserveLoss(input);
    assert.equal(stressed.requiredPrDbm, before.requiredPrDbm);
    assert.equal(stressed.noiseDbm, before.noiseDbm);
    assert.equal(stressed.marginDb.toFixed(2), margin);
    assert.equal(stressed.prDbm.toFixed(2), '-66.05');
    assert.equal(input.slots.fadingLossDb, 0);
    assert.equal(evaluateLinkBudget(input).prDbm, before.prDbm);
  }
});

test('3.7 S7 keeps the received level and distinguishes decoding from the 10 dB reserve', () => {
  const markup = renderToStaticMarkup(<LinkBudgetWaterfall/>);
  assert.match(markup, /id="sbx-S7".*留作对照.*恢复对照.*复位到正文 Wi-Fi/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
  for (const [mhz, margin, status] of [
    [20, '18.91', '预留后还可损耗 8.91 dB'],
    [80, '12.89', '预留后还可损耗 2.89 dB'],
    [160, '9.88', '距预留目标还差 0.12 dB'],
  ] as const) {
    const input = { ...reference.input, bwHz: mhz * 1e6 };
    const result = evaluateLinkBudget(input);
    assert.equal(result.prDbm.toFixed(2), '-56.05');
    assert.equal(result.marginDb.toFixed(2), margin);
    const table = renderToStaticMarkup(<BudgetComparison current={{ ...reference, input }} result={result}
      reference={reference} onBand={noop} onKeep={noop} onRestore={noop} onReset={noop}/>);
    assert.ok(table.includes(status));
    assert.match(table, /达到接收门限，链路闭合/);
    assert.match(table, mhz === 160 ? /未留足 10 dB/ : /已留足 10 dB/);
    assert.ok(table.includes('<td>18.91</td><td>' + margin + '</td>'));
  }
});

test('3.7 S7 keeps the radar preset separate and explains how to restore the Wi-Fi task', () => {
  const radar = LINK_BUDGET_PRESETS.x_radar.input;
  const markup = renderToStaticMarkup(<BudgetComparison current={{preset: 'x_radar', input: radar}}
    result={evaluateLinkBudget(radar)} reference={reference}
    onBand={noop} onKeep={noop} onRestore={noop} onReset={noop}/>);
  assert.match(markup, /指定灵敏度.*复位到正文 Wi-Fi/);
  assert.doesNotMatch(markup, /10 dB，哪一档|留足 10 dB|>160 MHz</);
  const weak = {...reference.input, ptDbm:-10};
  const low = renderToStaticMarkup(<BudgetComparison current={{preset:'wifi', input:weak}}
    result={evaluateLinkBudget(weak)} reference={reference}
    onBand={noop} onKeep={noop} onRestore={noop} onReset={noop}/>);
  assert.match(low, /低于接收门限.*未留足 10 dB/);
});

test('3.7 transfer changes just the required SNR and leaves the measured SNR unchanged', () => {
  const input = { ...reference.input, bwHz: 80e6 };
  const changed = evaluateLinkBudget({ ...input, requiredSnrDb: 23 });
  assert.equal(changed.snrDb, evaluateLinkBudget(input).snrDb);
  assert.equal(changed.marginDb.toFixed(2), '9.89');
  assert.equal(changed.snrDb.toFixed(2), '32.89');
  const wide = evaluateLinkBudget({ ...input, bwHz: 160e6 });
  assert.equal(wide.snrDb.toFixed(2), '29.88');
  assert.equal((changed.marginDb - wide.marginDb).toFixed(2), '0.01');
  assert.equal(withReserveLoss({ ...input, requiredSnrDb: 23 }).marginDb.toFixed(2), '-0.11');
  const compare = renderToStaticMarkup(<BudgetComparison current={{preset: 'wifi', input: {...input, requiredSnrDb: 23}}}
    result={changed} reference={{preset:'wifi', input}} onBand={noop} onKeep={noop} onRestore={noop} onReset={noop}/>);
  assert.match(compare, /所需信噪比<\/th><td>20 dB<\/td><td>23 dB/);
  assert.match(compare, /12\.89<\/td><td>9\.89/);
  const markup = renderToStaticMarkup(<MarginQuestion/>);
  assert.match(markup, /80 MHz.*23 dB.*32\.89 dB.*9\.89 dB/);
  assert.doesNotMatch(markup, /正确。/);
});
