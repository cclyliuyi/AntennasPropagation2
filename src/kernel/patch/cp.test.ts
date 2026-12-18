import assert from 'node:assert/strict';
import test from 'node:test';
import { cpArBandwidth, cpAxialRatio, cpGeometryFromSplit } from './cp.ts';

test('S5 · 切一对角后的频率分裂、相位差与中心轴比', () => {
  const Q = 40;
  const response = (splitFrac: number) => cpAxialRatio({ fNorm: 1, Q, splitFrac });
  const c = Math.sqrt(cpGeometryFromSplit(1 / Q, Q).cornerAreaPct / 100);
  const optimum = response(2 * c ** 2);
  assert.equal(response(0).arDb, 60); // Axis ratio is infinite. The numerical model caps it at 60 dB.
  assert.ok(Math.abs(optimum.phaseDiffDeg - 90) < .01);
  assert.ok(optimum.arDb < .1);
  assert.ok(response(2 / Q).arDb > 5);
});

test('S5 · 激励不平衡时，左右旋的轴比带宽边缘须与各自游标一致', () => {
  for (const sense of ['RHCP', 'LHCP'] as const) {
    const input = { Q: 40, splitFrac: .025, imbalanceDb: 2, sense };
    const bw = cpArBandwidth(input);
    const at = (fNorm: number) => cpAxialRatio({ ...input, fNorm });
    assert.equal(at(1).arDb, bw.arAtF0Db);
    assert.equal(at(1).phaseDiffDeg, bw.phaseDiffAtF0Deg);
    assert.ok(bw.fLowNorm && bw.fHighNorm);
    assert.ok(Math.abs(at(bw.fLowNorm).arDb - 3) < 1e-7);
    assert.ok(Math.abs(at(bw.fHighNorm).arDb - 3) < 1e-7);
  }
});

test('S5 · 双馈理想电桥在不平衡恰为 3 dB 时仍满足含等号的阈值', () => {
  const input = { Q: 40, splitFrac: 0, imbalanceDb: 3, feedScheme: 'dual-hybrid' as const };
  assert.equal(cpArBandwidth(input).arBwFrac, 1 / (40 * Math.SQRT2));
  assert.equal(cpArBandwidth({ ...input, imbalanceDb: 3.001 }).arBwFrac, 0);
});