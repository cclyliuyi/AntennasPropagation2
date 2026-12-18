import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BandTrial, foldedMatch, FoldComparison, spiralScale, SpiralTrial, feedAtOneWatt, FoldTrial, HelixTrial, scanArray, SizeTrial,
  sizeAt100MHz, turnAtPitch, twoRods, YagiTrial,
} from './WireTrials.tsx';

function near(a: number, b: number, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, a + ' differs from ' + b);
}

test('4.3: at equal radiated power the voltage and current scale inversely', () => {
  const a = feedAtOneWatt(false);
  const b = feedAtOneWatt(true);
  near(a.current ** 2 * a.resistance, 1);
  near(b.current ** 2 * b.resistance, 1);
  near(b.current * 2, a.current);
  near(b.total, a.total);
  near(b.voltage, 2 * a.voltage);
  near(b.resistance, 4 * a.resistance);
});

test('4.4: phasors add to the same front/back ratio as the mutual impedance solver', () => {
  const single = twoRods(.44, false);
  near(single.front.amplitude, 1);
  near(single.back.amplitude, 1);
  assert.equal(single.passive, undefined);
  assert.ok(twoRods(.44, true).fb < -3);
  assert.ok(twoRods(.50, true).fb > 10);
  for (const length of [.4, .44, .46, .48, .5, .56]) {
    const { front, back, fb, passive } = twoRods(length, true);
    assert.ok(passive);
    near(20 * Math.log10(front.amplitude / back.amplitude), fb);
    const phase = passive.iRelPhaseDeg;
    const smallerAngle = (d: number) => Math.abs((d + 540) % 360 - 180);
    near(front.separation, smallerAngle(phase - 72));
    near(back.separation, smallerAngle(phase + 72));
  }
});

test('4.5: doubling the axial spacing at fixed circumference does not double wire length', () => {
  const a = turnAtPitch(.2);
  const b = turnAtPitch(.4);
  near(a.cLambda, b.cLambda);
  near(2 * a.sLambda, b.sLambda);
  near(a.l0Lambda, Math.hypot(1, .2));
  near(b.l0Lambda, Math.hypot(1, .4));
});

test('4.6: the active region migrates toward shorter elements while dimensions stay constant', () => {
  const [low, mid, high] = [100, 200, 300].map(scanArray);
  assert.equal(low.elements.length, 12);
  assert.ok(low.active.lengthM > mid.active.lengthM && mid.active.lengthM > high.active.lengthM);
  for (const result of [low, mid, high]) {
    near(result.active.iNorm, 1);
    for (let i = 1; i < result.elements.length; i++) {
      near(result.elements[i].lengthM, low.elements[i - 1].lengthM * .85);
      assert.ok(result.elements[i].iNorm <= 1);
    }
  }
});

test('4.7: halving the enclosing sphere sharply tightens the single-resonance bandwidth estimate', () => {
  const a = sizeAt100MHz(60);
  const b = sizeAt100MHz(30);
  near(a.ka / b.ka, 2);
  near(a.bandwidthMHz, 12.60, .005);
  near(b.bandwidthMHz, 2.00, .005);
  near(b.bandwidthMHz / a.bandwidthMHz, a.q / b.q);
  assert.ok(sizeAt100MHz(10).q > b.q);
});

test('4.3 两个基准各自折合，计入电抗后 300 Ω 馈线上的反射排序翻转',()=>{
  const a=foldedMatch(false,true), b=foldedMatch(true,true);
  near(a.single,73,.1); near(b.single,64,.1);
  near(a.resistance,292,.4); near(b.resistance,256,.3);
  assert.ok(foldedMatch(false,false).reflected<foldedMatch(true,false).reflected);
  near(a.reflected,7.63,.01); near(b.reflected,.65,.01);
  assert.match(renderToStaticMarkup(<FoldComparison/>),/暂把电抗当成零.*计入电抗/s);
});

test('4.6 螺旋特征半径与频率成反比，越过内缘只说明估计超出截断范围',()=>{
  near(spiralScale(100).radius,2*spiralScale(200).radius);
  near(spiralScale(240).radius,19.9,.03);
  assert.equal(spiralScale(240).inside,true);
  assert.equal(spiralScale(300).inside,false);
  assert.match(renderToStaticMarkup(<SpiralTrial/>),/橙圈半径 47.7 cm/);
});

test('4.3–4.7: readable initial drawings and accessible controls are available before input', () => {
  const html = renderToStaticMarkup(<><FoldTrial/><YagiTrial/><HelixTrial/><BandTrial/><SizeTrial/></>);
  assert.equal(html.match(/<figure\b/g)?.length, 5);
  assert.equal(html.match(/role="img"/g)?.length, 5);
  for (const label of ['左杆总长', '螺距', '工作频率', '包围球直径']) assert.ok(html.includes('aria-label="' + label + '"'));
  assert.doesNotMatch(html, /Infinity|NaN/);
});

