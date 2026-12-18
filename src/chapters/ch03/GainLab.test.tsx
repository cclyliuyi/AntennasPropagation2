import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { probeReading } from '../ch02/ProbeLesson.tsx';
import { GainLab, PortLab, portReading, shortSource } from './GainLab.tsx';

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-12, actual + ' ≠ ' + expected);
}

test('同峰值电流时，两副天线都复现第二章 3 m 正侧面探针，串联损耗只增加接受功率', () => {
  const probe = probeReading(90);
  const a = shortSource(0, 'current');
  const b = shortSource(1, 'current');
  for (const source of [a, b]) {
    close(source.peak, 1);
    close(source.radiated, probe.power);
    close(source.uMax, 3 ** 2 * probe.flux);
    close(4 * Math.PI * source.uMax / source.radiated, probe.ratio);
  }
  close(b.accepted, 2 * a.accepted);
  close(b.heat, a.radiated);
  close(a.gain, 1.5);
  close(b.gain, .75);
});

test('同接受功率时，损耗同时降低电流平方、辐射强度和增益', () => {
  const a = shortSource(0, 'accepted');
  for (const loss of [0, .1, 1, 2, 3]) {
    const b = shortSource(loss, 'accepted');
    close(b.accepted, 1);
    close(b.radiated + b.heat, b.accepted);
    close(b.efficiency, 1 / (1 + loss));
    close((b.peak / a.peak) ** 2, b.efficiency);
    close(b.uMax / a.uMax, b.efficiency);
    close(b.gain, shortSource(loss, 'current').gain);
    close(b.gain, 4 * Math.PI * b.uMax / b.accepted);
  }
});

test('反射、发热与辐射守恒，改变匹配时三个比值中只有实现增益改变', () => {
  for (const eta of [.1, .8, 1]) {
    const matched = portReading(eta, 0);
    for (const gamma of [0, .2, .5, .9]) {
      const b = portReading(eta, gamma);
      close(b.reflectedW, gamma ** 2);
      close(b.reflectedW + b.heatW + b.pradW, 1);
      close(b.eirpW / b.pradW, 1.5);
      close(b.eirpW / b.paccW, 1.5 * eta);
      close(b.eirpW / b.pinW, 1.5 * eta * (1 - gamma ** 2));
      close(b.gainDbi, matched.gainDbi);
      close(matched.realizedGainDbi - b.realizedGainDbi, b.mismatchLossDb);
      close(b.eirpDbm, 30 + b.realizedGainDbi);
    }
  }
});

test('首屏可直接核对 1 A 与 1 W 实验的读数，分母默认为接受功率', () => {
  const gain = renderToStaticMarkup(<GainLab />);
  const port = renderToStaticMarkup(<PortLab />);
  assert.doesNotMatch(gain + port, /katex-error|NaN|Infinity/);
  assert.match(gain, /0\.1578/);
  assert.match(gain, /18\.84/);
  assert.match(gain, /0\.750/);
  assert.match(port, /辐射 0\.768 W/);
  assert.match(port, /发热 0\.192 W/);
  assert.match(port, /反射 0\.040 W/);
  assert.match(port, /1\.152 W/);
  assert.match(port, /0\.960 W/);
  assert.equal(port.match(/0\.79 dBi/g)?.length, 2);
  assert.match(port, /30\.61 dBm/);
});
