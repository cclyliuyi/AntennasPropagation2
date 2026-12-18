import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { clockPair, clockPaths, S1PhaseClocks } from './S1PhaseClocks.tsx';
import { S3PoyntingFlow, sphereReading } from './S3PoyntingFlow.tsx';
import { radialTerms, S4ThreeTermsImpedance } from './S4ThreeTermsImpedance.tsx';
import { S5FieldZones, apertureReading } from './S5FieldZones.tsx';
import { S6DualityFlipper } from './S6DualityFlipper.tsx';
import { compareLoop, gradeLoop, maxLoopRadius } from './loopComparison.ts';
import { S7FarFieldError, transversePhasorErrorPct } from './S7FarFieldError.tsx';
import { C0, ETA0, cAbs, hertzFieldsPhasor, evaluateSmallLoop, farFieldErrorAt, fieldZoneBoundaries, hertzComplexPower,
  hertzInstPower, hertzInstPowerEnvelope, solveFarFieldMinR } from '../../kernel/radiation/index.ts';

test('2.4 的近场瞬时回流不抹去平均辐射功率', () => {
  const sphere = sphereReading(.05);
  assert.equal(sphere.power.pRadW.toFixed(4), '0.1578');
  assert.ok(sphere.sideWm2 > 7.53 && sphere.sideWm2 < 7.54);
});

test('2.6 的径向场在正侧面为零，轴线上两项的矢量和与完整解一致', () => {
  const reference = ETA0 * .02 * Math.PI;
  for (const kr of [.3, 1, 6 * Math.PI]) {
    const r = kr / (2 * Math.PI);
    assert.ok(Math.abs(cAbs(hertzFieldsPhasor(r, 0).Er) / reference - radialTerms(kr, true).total) < 1e-9);
    assert.equal(radialTerms(kr, false).total, 0);
    assert.ok(cAbs(hertzFieldsPhasor(r, Math.PI / 2).Er) < 1e-9);
  }
});

test('S1 distinguishes a delay of one more cycle and uses both true source distances', () => {
  const a = clockPaths({ x: 1.25, y: 0 })[0];
  const b = clockPaths({ x: 2.25, y: 0 })[0];
  assert.equal(b - a, 1);
  assert.equal(a % 1, b % 1);
  assert.deepEqual(clockPaths({ x: 1.25, y: 0 }, { x: 1, y: 0 }), [1.75, .75]);
  assert.deepEqual(clockPaths({ x: 0, y: 2 }, { x: 3, y: 0 }), [2.5, 2.5]);
});

test('同步记录窗要覆盖两个脉冲峰，单频同相不代表同时到达', () => {
  const pair = clockPair(1.25, true)!;
  assert.deepEqual([pair.peakHere, pair.peakOther], [1.85, 2.85]);
  assert.equal(clockPair(2.25, true)!.peakOther, pair.peakHere);
  assert.equal(clockPair(2.25, false)!.peakOther, .6);
  assert.equal(clockPair(1, true), null);
});

test('球面功率谷底与平均值不同，半径加倍只改变局部平均能流', () => {
  for (const r of [.05, .16, .3, 3, 6]) {
    const { troughRad, env, power } = sphereReading(r);
    assert.ok(Math.abs(hertzInstPower(r, troughRad) / power.pRadW - env.minOverP) < 1e-10);
  }
  assert.equal(sphereReading(3).sideWm2, sphereReading(6).sideWm2 * 4);
  assert.equal((sphereReading(6).sideWm2 * 1000).toFixed(3), '0.523');
});

test('口径边缘的相位滞后和电流元复场误差使用各自的测距与参照量', () => {
  assert.equal(apertureReading(.3, .03, 6).degrees.toFixed(2), '22.50');
  assert.equal(apertureReading(.6, .03, 12).degrees.toFixed(2), '44.99');
  assert.ok(apertureReading(.6, .03, 24).degrees <= 22.5);
  assert.equal(transversePhasorErrorPct(3).toFixed(2), '5.31');
  assert.ok(transversePhasorErrorPct(4) < 5 && farFieldErrorAt(4).phaseErrDeg > 2);
});

test('Initial readouts match the text at the reference stations, including reset controls', () => {
  const pieces = [
    [<S1PhaseClocks g1Passed={false} onG1Pass={() => {}}/>, '1.00 T'],
    [<S3PoyntingFlow g3Passed={false} onG3Pass={() => {}}/>, '0.1578 W'],
    [<S4ThreeTermsImpedance g2Passed={false} onG2Pass={() => {}}/>, '三米正侧面'],
    [<S5FieldZones/>, '加宽到 60 cm'],
    [<S6DualityFlipper/>, '3.074 mΩ'],
    [<S7FarFieldError/>, '3.05°'],
  ] as const;
  for (const [component, label] of pieces) {
    const html = renderToStaticMarkup(component);
    assert.ok(html.includes(label), label);
    assert.match(html, /复位到/);
    assert.doesNotMatch(html, /NaN|Infinity|katex-error/);
  }
});

test('S6 compares equal-radius loops and C3 accepts only feasible integer-turn designs', () => {
  for (const radius of [.006, .01, .015, maxLoopRadius, .05]) {
    const triple = compareLoop(radius, 3);
    assert.equal(triple.aOverLambda, radius);
    assert.ok(Math.abs(triple.momentRatio - 3) < 1e-12);
    assert.ok(Math.abs(triple.resistanceRatio - 9) < 1e-12);
  }
  const half = compareLoop(.01, 3, .5);
  assert.equal(half.powerRatio.toFixed(2), '2.25');
  const third = compareLoop(.01, 3, 1/3);
  assert.equal(third.momentRatio.toFixed(2), '1.00');
  assert.equal(third.powerRatio.toFixed(2), '1.00');
  assert.equal(third.resistanceRatio.toFixed(2), '9.00');
  const failed = gradeLoop(.05, 3);
  assert.equal(failed.score, 0);
  assert.match(failed.msg, /A6.*17\.29.*外推/);
  assert.equal(gradeLoop(maxLoopRadius, 19).score, 0);
  assert.equal(gradeLoop(maxLoopRadius, 20).score, 100);
  assert.equal(gradeLoop(maxLoopRadius, 19.9).score, 0);
  assert.equal(gradeLoop(.016, 21).score, 0);
  assert.equal(gradeLoop(.0159, 20).score, 0);
  assert.ok(gradeLoop(.0159, 21).score > 0);
  assert.match(renderToStaticMarkup(<S6DualityFlipper/>), /同尺寸单匝.*同尺寸三匝.*磁矩 1 倍.*辐射电阻 1 倍/s);
});

test('2.6 C1 与 C2 的最短档都要向上取整，不能套用 S5 的 3 cm 波长', () => {
  const r = solveFarFieldMinR(1, 5);
  assert.equal(Math.ceil(r.rMinAllLambda * 100) / 100, 1.84);
  assert.ok(farFieldErrorAt(1.83).phaseErrDeg > 5 && farFieldErrorAt(1.84).phaseErrDeg < 5);
  const range = fieldZoneBoundaries(.3, 10e9).farStartM;
  assert.ok(range > 6 && range < 6.1);
  assert.equal(Math.ceil(range * 10) / 10, 6.1);
});

test('Energy, loop, aperture and phase comparisons change only the stated condition', () => {
  assert.equal(hertzComplexPower(3).pRadW, hertzComplexPower(.05).pRadW);
  assert.ok(hertzInstPowerEnvelope(.05).minOverP < -1);
  assert.ok(hertzInstPowerEnvelope(.3).minOverP < -.01);
  const near = hertzInstPowerEnvelope(.31);
  assert.equal((near.minOverP * -100).toFixed(2), '0.91');
  assert.equal((near.inwardFraction*100).toFixed(1), '4.3');
  assert.equal((evaluateSmallLoop(.01, 3).rrOhm * 1000).toFixed(2), '27.67');
  assert.ok(evaluateSmallLoop(.01, 3).approxValid);
  for (const [d, distance] of [[.3, 6], [.6, 24]]) {
    assert.ok(Math.abs(fieldZoneBoundaries(d, C0/.03).farStartM - distance) < 1e-10);
  }
  assert.equal(solveFarFieldMinR(1, 2).rMinAllLambda.toFixed(2), '4.56');
  assert.ok(farFieldErrorAt(4).phaseErrDeg > 2 && farFieldErrorAt(5).phaseErrDeg < 2);
});
