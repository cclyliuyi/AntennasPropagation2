import { it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeReflector } from '../kernel/aperture/index.ts';
import { analyzePatch, metasurfacePattern } from '../kernel/patch/index.ts';
import { feedExercise } from './ch06/design.ts';
import { asTrials, initialBoard, patchExercise } from './ch07/design.ts';
import { spacingExercise, assessMeasurement } from './ch08/acceptance.ts';

it('6.4 只在指定几何和焦点下按实际效率判定', () => {
  const eta = (n:number) => analyzeReflector(.5, n, .65, 12, false).etaProduct;
  assert.ok(feedExercise({fOverD:.5}, eta(3.2)).passed);
  assert.ok(!feedExercise({fOverD:.5}, eta(3)).passed);
  assert.ok(!feedExercise({fOverD:.5, axialLambda:.1}, eta(3.2)).passed);
  assert.ok(!feedExercise({fOverD:.4}, eta(3.2)).passed);
});

it('7.2 同一长度换宽度后必须重算谐振，设计模式和未试做不算通过', () => {
  const s = {...asTrials(initialBoard).S1, mode:'analyze' as const, manualLMm:28.8, manualWMm:37.23};
  const freq = (w:number) => analyzePatch(w, 28.8, 4.4, 1.6).f0Ghz;
  assert.ok(patchExercise(s, true, freq(37.23)).passed);
  assert.ok(!patchExercise({...s, manualWMm:20}, true, freq(20)).passed);
  assert.ok(!patchExercise({...s, mode:'design'}, true, 2.45).passed);
  assert.ok(!patchExercise(s, false, 2.45).passed);
  assert.ok(patchExercise(s, true, 2.46).passed);
  assert.ok(!patchExercise(s, true, 2.4601).passed);
});

it('7.6 目标峰和镜像峰分开追踪，斜入射时按方向余弦对称', () => {
  const base = {pLambda:.25, stepDeg:45, bits:1};
  const normal = metasurfacePattern(base);
  assert.ok(Math.abs(normal.targetPeakDeg! + normal.mirrorPeakDeg!) < .001);
  const tilted = metasurfacePattern({...base, thetaIDeg:10});
  const sin = (deg:number) => Math.sin(deg*Math.PI/180);
  assert.ok(Math.abs(tilted.thetaRDeg! - tilted.targetPeakDeg!) > .5);
  assert.ok(Math.abs(sin(tilted.targetPeakDeg!) + sin(tilted.mirrorPeakDeg!) - 2*sin(10)) < 1e-6);
  const out = metasurfacePattern({...base, stepDeg:60, thetaIDeg:30});
  assert.equal(out.thetaRDeg, null);
  assert.equal(out.targetPeakDeg, null);
  assert.ok(Number.isFinite(out.peakNumericDeg));
});

it('8.1 首个合格档要同时满足效率和 ECC，过了边界的后续档不算首档', () => {
  const s = {dLambda:.2, lossOhm:0, scattering:'3d' as const, matchMode:'conjugate' as const};
  assert.ok(spacingExercise(s).passed);
  for (const dLambda of [.195,.1992,.205]) assert.ok(!spacingExercise({...s, dLambda}).passed);
  assert.ok(!spacingExercise({...s, lossOhm:2}).passed);
});

it('8.8 C1–C3 仅接受安全一侧的边界，宽松或越界均需再调', () => {
  const cases = [['C1','17.1','16.5','17.2'],['C2','115.3','115','115.4'],['C3','-49.3','-49.27','-49.4']] as const;
  assert.ok(!assessMeasurement('C3', '-49.0').ok);
  for (const [id, good, unsafe, loose] of cases) {
    assert.ok(assessMeasurement(id, good).ok, id);
    for (const value of [unsafe, loose, '']) assert.ok(!assessMeasurement(id, value).ok, id+' '+value);
  }
});
