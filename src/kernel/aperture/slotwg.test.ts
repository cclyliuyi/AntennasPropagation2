import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeSlotWaveguide, guideWavelengthMm, longitudinalSlotCoupling } from './slotwg.ts';

const near = (actual: number, expected: number, tol = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < tol, `${actual} differs from ${expected}`);

test('S8 · 跨过中线，场改号，电导因子不变，居中时无激励', () => {
  const pos = longitudinalSlotCoupling(22.86, 4);
  const neg = longitudinalSlotCoupling(22.86, -4);
  near(pos.field, -neg.field);
  near(pos.conductanceFactor, neg.conductanceFactor);
  near(longitudinalSlotCoupling(22.86, 0).field, 0);
  const zero = analyzeSlotWaveguide(22.86, 10, 10, 16, 'uniform', { offsetMm: 0 });
  assert.equal(zero.peakAnglesDeg.length, 0);
  assert.equal(zero.broadsideDb, -Infinity);
});

test('S8 · 两缝正前方场等于相量和，交错补偿只在合适的间距有效', () => {
  const pair = (staggered: boolean, spacingRatio = .5) =>
    analyzeSlotWaveguide(22.86, 10, 10, 2, 'uniform', { staggered, spacingRatio });
  near(pair(true).broadsideField, 1);
  assert.equal(pair(false).broadsideDb, -Infinity);
  near(pair(true, .75).broadsideDb, -3.0103, .0001);
  const peaks = pair(false).peakAnglesDeg;
  assert.equal(peaks.length, 2);
  near(peaks[0], -peaks[1]);
  near(pair(false).slotOffsetsMm[1], -pair(true).slotOffsetsMm[1]);
});

test('S8 · 固定同一结构扫频时，正前方探针与移动峰值分离', () => {
  const scan = (f: number) => analyzeSlotWaveguide(22.86, f, 10, 16, 'cosine');
  const reference = scan(10);
  for (const [f, angle, probe] of [[9,-8.85,-22.75], [10,0,0], [11,6.69,-28.47]]) {
    const data = scan(f);
    assert.deepEqual(data.slotOffsetsMm, reference.slotOffsetsMm);
    near(data.spacingMm, reference.spacingMm);
    near(data.squintDeg, angle, .01);
    near(data.broadsideDb, probe, .01);
    near(data.patternDb[data.anglesDeg.indexOf(0)], probe, .01);
  }
  near(reference.firstSllDb!, -20.68, .01);
  near(reference.hpbwDeg!, 5.65, .01);
  const uniform = analyzeSlotWaveguide();
  near(uniform.firstSllDb!, -13.15, .01);
  near(uniform.hpbwDeg!, 4.80, .01);
});

test('S8 · 极端参数保留所有可见栅瓣，截止以下无传播相位', () => {
  const a = analyzeSlotWaveguide(22.86, 12.4, 8.5, 40, 'cosine', { spacingRatio: .75 });
  assert.ok(a.peakAnglesDeg.length >= 2);
  for (const theta of a.peakAnglesDeg) {
    const psi = 2 * Math.PI * a.dOverLambda * Math.sin(theta * Math.PI / 180) - a.progressivePhaseRad;
    near(Math.cos(psi), 1);
  }
  assert.equal(guideWavelengthMm(22.86,6).lambdaGMm, Infinity);
  assert.throws(() => analyzeSlotWaveguide(22.86,6), RangeError);
});