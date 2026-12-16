import assert from 'node:assert/strict';
import test from 'node:test';
import {
  drawTarget, synthesize, targetPreset, trackingRun,
  ZENITH_CASES, zenithPattern, type ZenithChange,
} from './modelsC.ts';

test('A source null, an image null and their combination respond differently', () => {
  const outcomes: [ZenithChange, number[]][] = [
    ['initial',[0,0,0]], ['current',[0,0,0]], ['phase',[1,0,0]],
    ['plate',[0,1,0]], ['both',[1,1,1]],
  ];
  for (const [change, expected] of outcomes) {
    ZENITH_CASES.forEach((setup, i) => {
      const field = zenithPattern(setup, change);
      assert.ok(Math.abs(field.zenith - expected[i]) < 1e-12);
      assert.ok(field.amplitude(Math.PI/2) < 1e-12);
      assert.ok(field.amplitude(Math.PI/4) > 0);
      assert.equal(zenithPattern(setup, change, 0).zenith, zenithPattern(setup, 'initial').zenith);
    });
  }
});

test('Fourier inversion recovers a constant field with just the central source', () => {
  const result = synthesize(Array(40).fill(0.7), 5);
  assert.ok(result.rms < 1e-12);
  result.weights.forEach(({ re, im }, i) => {
    assert.ok(Math.abs(re - (i === 2 ? 0.7 : 0)) < 1e-12);
    assert.ok(Math.abs(im) < 1e-12);
  });
});

test('Off-axis hand drawing produces conjugate weights and lower error for larger arrays', () => {
  const shape = drawTarget(Array(40).fill(0), { index:31, value:1 }, { index:27, value:0 });
  assert.equal(shape[29], 0.5);
  assert.equal(drawTarget(shape, { index:40, value:1 })[0], 1);
  const result = synthesize(shape, 21);
  const peak = result.curve.reduce((best, p) => p.amplitude > best.amplitude ? p : best);
  assert.ok(peak.u > 0.4 && peak.u < 0.6);
  assert.ok(Math.abs(result.weights[9].im) > 0.01);
  assert.ok(Math.abs(result.weights[9].im + result.weights[11].im) < 1e-12);
  for (const target of [shape, targetPreset('narrow'), targetPreset('flat'), targetPreset('pair')]) {
    const [a,b,c] = ([5,11,21] as const).map(n => synthesize(target, n).rms);
    assert.ok(a > b && b > c && c > 0);
  }
});

test('Delayed tracking applies old errors and can overshoot the same arrival angle', () => {
  const now = trackingRun('step', 0.7, 0);
  const delayed = trackingRun('step', 0.7, 3);
  assert.equal(now[4].error, 15);
  assert.equal(now[5].beam, 10.5);
  assert.equal(delayed[7].beam, 0);
  assert.equal(delayed[8].beam, 10.5);
  assert.ok(delayed[9].beam > delayed[9].arrival);
  assert.ok(now[20].tracked > 0.99999);
  assert.ok(delayed.every(s => Math.abs(s.beam) <= 35 && s.tracked >= 0 && s.tracked <= 1 + 1e-12));
  assert.ok(trackingRun('turns', 0, 3).every(s => s.fixed === s.tracked));
});
