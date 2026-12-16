import assert from 'node:assert/strict';
import test from 'node:test';
import { friisRatio, l2Coordinate, pairSums, readDualFrequency, tryGains } from './modelsB.ts';

function near(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' ≠ ' + expected);
}

test('同一条自由空间链路，锁住不同条件让翻倍结果反向或不变', () => {
  for (const lock of ['gains', 'mixed', 'areas'] as const) near(friisRatio(1, lock).db, 0);
  near(friisRatio(2, 'gains').db, -6.0206, 1e-4);
  near(friisRatio(2, 'mixed').db, 0);
  near(friisRatio(2, 'areas').db, 6.0206, 1e-4);
  near(friisRatio(1.5, 'gains').rxArea, 4 / 9);
  near(friisRatio(1.5, 'areas').txGain, 2.25);
});

test('重复与反测保留试解族，只有 BC 区分它们', () => {
  const matches = [];
  assert.equal(tryGains(8, null).measured, null);
  for (let a = 2; a <= 14; a += 0.5) {
    for (const pair of ['AB', 'BA'] as const) {
      const trial = tryGains(a, pair);
      assert.equal(trial.predicted, trial.measured);
      assert.equal(trial.unique, false);
    }
    const trial = tryGains(a, 'BC');
    assert.equal(a + trial.b, pairSums.AB);
    assert.equal(a + trial.c, pairSums.AC);
    if (trial.unique) matches.push([a, trial.b, trial.c]);
  }
  assert.deepEqual(matches, [[10, 6, 8]]);
});

test('电离层改变斜率，真实距离平移截距，二者能独立恢复', () => {
  for (const distance of [0, 6, 10]) {
    for (const stec of [0, 50, 100]) {
      const result = readDualFrequency(stec, distance);
      near(result.recoveredM, distance);
      near(result.recoveredTecu, stec);
      near(result.l1 - result.differenceM / (l2Coordinate - 1), distance);
    }
  }
  const result = readDualFrequency(50, 6);
  near(result.differenceM, 5.25, 0.01);
  near(result.noiseFactor, 2.98, 0.01);
});
