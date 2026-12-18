import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { C0 } from '../../kernel/constants.ts';
import { evaluateProfile, fresnelRadiusExactM } from '../../kernel/propGround/index.ts';
import { FresnelWavefront, wavefrontSample } from './FresnelWavefront.tsx';

const wavelength = C0 / 6e9;
const r1 = fresnelRadiusExactM(1, wavelength, 20_000, 20_000);

test('9.3 中点取样按两段路程求相位，半径减半时程差约为四分之一', () => {
  assert.equal(wavefrontSample(0, 0).lagDeg, 0);
  assert.equal(r1.toFixed(2), '22.35');
  assert.ok(Math.abs(wavefrontSample(r1 / 2, 0).lagDeg - 45) < 0.001);
  for (const n of [1, 2]) {
    const r = fresnelRadiusExactM(n, wavelength, 20_000, 20_000);
    const sample = wavefrontSample(r, 0);
    // The radius solver stops at 10⁻¹² of the 40 km total path length.
    assert.ok(Math.abs(sample.extraM - n * wavelength / 2) < 4e-8);
    assert.ok(Math.abs(sample.lagDeg - 180 * n) < .001);
  }
});

test('9.3 取样点被挡不等于信号消失，整截面功率与 S3 单刃计算一致', () => {
  for (const tower of [45, 57] as const) {
    const profile = evaluateProfile({
      preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, h1M: tower, h2M: tower, ke: 4 / 3,
    });
    const sample = wavefrontSample(r1 / 2, tower);
    assert.equal(sample.blocked, tower === 45);
    assert.equal(sample.clearanceM.toFixed(2), tower === 45 ? '1.46' : '13.46');
    assert.ok(Math.abs(profile.diffLossDb + sample.powerDb) < 1e-9);
    assert.equal(wavefrontSample(0, tower).powerDb, sample.powerDb);
    assert.equal(wavefrontSample(r1, tower).powerDb, sample.powerDb);
    assert.equal(wavefrontSample(0, tower).blocked, false);
    assert.equal(wavefrontSample(r1, tower).blocked, true);
  }
});

test('9.3 直接拖拽与键盘控制共用取样点，初始状态展示相对量', () => {
  const html = renderToStaticMarkup(<FresnelWavefront />);
  assert.match(html, /type="range"/);
  assert.match(html, /第一区边缘/);
  assert.match(html, /45.0°/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});
