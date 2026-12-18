import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSlotWaveguide, analyzePifa, aipArrayAnalysis, cpArBandwidth,
  feedPointForR, sweepCoupledResonators, coupledZin, s11FromZ,
} from '../../kernel/index.ts';
import { auditBand, feedResponse, initialBoard, pairSpec, resize } from './design.ts';
import { initialTerminal } from '../../components/ch07/S7TerminalFrontier.tsx';

const board = initialBoard;
function round(value: number | null, digits = 1) {
  if (value === null || !Number.isFinite(value)) throw new Error('此对照应有可读数值');
  return Number(value.toFixed(digits));
}

test('7.1 交错纵缝阵换加权可以达副瓣门槛，不能消除两端的波束偏移', () => {
  const sweep = (f: number, taper: 'uniform' | 'cosine') => analyzeSlotWaveguide(
    22.86, f, 10, 16, taper, { staggered: true, spacingRatio: .5, offsetMm: 4 }
  );
  const a = sweep(10, 'uniform'), b = sweep(10, 'cosine');
  assert.deepEqual([a.firstSllDb, b.firstSllDb, a.hpbwDeg, b.hpbwDeg].map(v => round(v)), [-13.1, -20.7, 4.8, 5.7]);
  for (const taper of ['uniform', 'cosine'] as const) {
    assert.deepEqual([9, 10, 11].map(f => round(sweep(f, taper).squintDeg)), [-8.9, 0, 6.7]);
  }
});

test('7.2 与 7.4 尺寸误差、馈点、电抗和损耗分别改变哪一项', () => {
  const shiftMHz = (L: number, W: number) =>
    round(1e3 * (feedResponse({ ...board, LMm: board.LMm + L, WMm: board.WMm + W }).d.f0Ghz - board.f0Ghz), 0);
  assert.deepEqual([shiftMHz(.5, 0), shiftMHz(0, .5)], [-40, -1]);
  const x0Mm = feedPointForR(feedResponse(board).slot.rEdgeOhm, board.LMm, 50);
  const p = feedResponse({ ...board, x0Mm });
  assert.deepEqual([round(x0Mm, 2), round(p.sw.fMinGhz, 3), round(p.sw.s11MinDb), round(p.target.s11Db)],
    [10.69, 2.462, -28.6, -17.4]);
  const trials = [board, { ...board, tand: .04 }, resize(board, { hMm: 3.2 })];
  const q = trials.map(b => feedResponse(b).q);
  assert.deepEqual(q.map(t => [round(t.fbwPct, 2), round(t.etaRadPct, 0)]), [[2.59, 43], [4.01, 28], [3.74, 61]]);
  assert.deepEqual(q.map(t => t.fbwPct >= 3.5 && t.etaRadPct >= 50), [false, false, true]);
});

test('7.5 增大耦合出现缺口，正交双馈的激励不平衡限制轴比', () => {
  const bands = (J: number) => sweepCoupledResonators(pairSpec(
    { ...board.pair, r1: 100, q1: 40, r2: 50, q2: 40, f2Ratio: 1, J }, 2.45, 50
  ), 1601).segments;
  const single = bands(.02), split = bands(.025);
  for (const [J, expected] of [[.02, 1.5], [.025, 2.0625]]) {
    const spec = pairSpec({ ...board.pair, r1:100, q1:40, r2:50, q2:40, f2Ratio:1, J }, 2.45, 50);
    assert.equal(round(s11FromZ(coupledZin(2.45,spec),50).vswr,4),expected);
  }
  assert.equal(single.length, 1);
  assert.equal(split.length, 2);
  assert.deepEqual([single[0].fLowGhz, single[0].fHighGhz, split[0].fHighGhz, split[1].fLowGhz]
    .map(f => round(f, 3)), [2.393, 2.508, 2.442, 2.458]);
  const dual = cpArBandwidth({ Q: 40, splitFrac: 0, feedScheme: 'dual-hybrid', imbalanceDb: 2, sense: 'RHCP' });
  assert.equal(round(dual.arAtF0Db), 2);
});

test('7.6 净空只改变本模型的带宽上限，阵元数不改变相对扫描损失', () => {
  const open = analyzePifa(initialTerminal), tight = analyzePifa({ ...initialTerminal, clearanceMm: 2 });
  assert.equal(open.f0EstGhz, tight.f0EstGhz);
  assert.deepEqual([round(open.chuMaxFbwPct), round(tight.chuMaxFbwPct)], [13, 6.9]);
  for (const nPerSide of [4, 8] as const) {
    const scan = aipArrayAnalysis({ fGhz: 28, nPerSide, spacingLambda: .5, scanDeg: 60, cosQ: 1.2 });
    assert.equal(round(scan.scanLossDb, 2), -3.61);
  }
});

test('7.7 W1 三块对照板的低频余量与区间均来自实际扫频', () => {
  const band = (hMm: number, feedType: 'inset' | 'probe') => {
    const b = resize(board, { f0Ghz: 2.44175, hMm });
    const x0Mm = feedPointForR(feedResponse(b).slot.rEdgeOhm, b.LMm, 50);
    return auditBand({ ...b, x0Mm, feedType }, b.f0Ghz, 3.42).segments[0];
  };
  const thin = band(1.6, 'inset'), thick = band(3.2, 'inset'), probe = band(3.2, 'probe');
  assert.deepEqual([thin.fLowGhz, thin.fHighGhz, thick.fLowGhz, thick.fHighGhz, probe.fLowGhz]
    .map(f => round(f * 1000)), [2410.4, 2473.6, 2396.6, 2487.7, 2431.6]);
});
