import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmatFrobNorm, cmatGet } from '../../kernel/core/linalg.ts';
import { ERROR_BOUND, modeCloud, phaseChannel, phaseModes, receivePair, recoverPair, swapTest } from './twoMessageModel.ts';

const near = (a: number, b: number, tolerance = 1e-10) => assert.ok(Math.abs(a-b) < tolerance, a + ' ≠ ' + b);

test('8.1 两次单位导频读出两列。只改 B 到 ② 的相位，四路幅度与信道总能量固定', () => {
  for (const phase of [0, 5, 60, 90, 179, 180]) {
    const h = phaseChannel(phase);
    near(cmatFrobNorm(h) ** 2, 2);
    for (const col of [0,1]) {
      const { y1, y2 } = receivePair(phase, 1-col, col);
      assert.deepEqual(y1, cmatGet(h, 0, col));
      assert.deepEqual(y2, cmatGet(h, 1, col));
      near(Math.hypot(...y1), Math.SQRT1_2);
      near(Math.hypot(...y2), Math.SQRT1_2);
      near(Math.atan2(y2[1], y2[0]) * 180 / Math.PI, col * phase);
    }
  }
});

test('8.1 交换 2、1 只可能改变 ② 的相位，0° 无唯一解，180° 用和差恢复', () => {
  for (const phase of [0, 1, 5, 9, 90, 180]) {
    for (const swap of [true, false]) {
      const { a, b, y1, y2, other, separation, overlap } = swapTest(phase, swap);
      near(y1[0], 3 * Math.SQRT1_2);
      near(Math.hypot(...y2), Math.hypot(...other));
      near(separation, Math.SQRT2 * Math.sin(phase * Math.PI / 360));
      assert.equal(overlap, phase <= 5);
      const pair = recoverPair(phase, y1, y2);
      if (phase === 0) {
        assert.equal(pair, null);
        assert.deepEqual(y1, y2);
      } else {
        assert.ok(pair);
        near(pair.a[0], a);
        near(pair.b[0], b);
        near(pair.a[1], 0);
        near(pair.b[1], 0);
        if (phase === 180) {
          near((y1[0]+y2[0])/Math.SQRT2, a);
          near((y1[0]-y2[0])/Math.SQRT2, b);
        }
      }
    }
  }
  const gap = swapTest(5, false).separation;
  assert.ok(gap > 0 && gap/2 < ERROR_BOUND);
  near(gap, .06169, 1e-5);
});

test('8.1 相位补偿后的点云二阶矩与 HHᴴ 一致，转轴后两个方差是 σᵢ²', () => {
  for (const phase of [0, 5, 35, 90, 120, 180]) {
    const { singularValues, correlation, capacityBpsHz, capacityDetBpsHz } = phaseModes(phase);
    near(capacityBpsHz, capacityDetBpsHz);
    for (const turn of [0,45]) {
      const points = modeCloud(phase, turn);
      const moment = (i: number, j: number) => points.reduce((sum,p) => sum+p[i]*p[j], 0)/points.length;
      near(moment(0,0), turn === 0 ? 1 : singularValues[0] ** 2);
      near(moment(1,1), turn === 0 ? 1 : singularValues[1] ** 2);
      near(moment(0,1), turn === 0 ? correlation : 0);
    }
  }
});

test('8.1 总信噪比 20 dB 等功率，5° 满秩但弱模的频谱效率仅 0.067', () => {
  near(phaseModes(0).capacityBpsHz, Math.log2(101));
  near(phaseModes(180).capacityBpsHz, 2*Math.log2(51));
  const weak = phaseModes(5);
  assert.equal(weak.rank, 2);
  near(weak.singularValues[1], .03085, 1e-6);
  near(weak.pipeCapacities[1], .067, 1e-4);
  near(weak.capacityBpsHz, 6.72, .005);
});
