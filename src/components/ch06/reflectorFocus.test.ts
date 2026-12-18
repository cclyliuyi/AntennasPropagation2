import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeReflector, traceParabolaRays } from '../../kernel/aperture/reflector.ts';
import { focusGeometry, reflectorFocusCut, reflectorPhaseEfficiency, traceMovingFeed } from './reflectorFocus.ts';

const dish = { fOverD: .6, n: 6.2, diameterM: .65, freqGhz: 12 };
const close = (actual: number, expected: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' differs from ' + expected);

describe('6.4 抛物面调焦', () => {
  it('对焦时保留原几何光线，二维积分的波束宽度和旁瓣与轴对称积分一致', () => {
    const g = focusGeometry(dish);
    const cut = reflectorFocusCut(dish);
    const reference = analyzeReflector(dish.fOverD, dish.n, dish.diameterM, dish.freqGhz, true);
    assert.deepEqual(traceMovingFeed(dish, 15), traceParabolaRays(dish.fOverD, 15));
    for (const r of [.05, .25, .5]) assert.equal(g.pathInWaves(r, 0), 0);
    assert.equal(reflectorPhaseEfficiency(dish), 1);
    assert.equal(cut.peakAngleDeg, 0);
    assert.equal(cut.peakPower, 1);
    assert.ok(cut.hpbwDeg != null);
    close(cut.hpbwDeg, reference.hpbwDeg, .003);
    close(cut.sllDb, reference.sllDb, .03);
    const aperture = Math.PI * dish.diameterM ** 2 / 4;
    close(aperture * reference.etaProduct, (10 ** (reference.gainIdealDbi / 10)) * g.lambdaM ** 2 / (4 * Math.PI));
  });

  it('沿轴移出一个波长，中心和镜缘的相位出现差异，对称位置仍同相', () => {
    const moved = { ...dish, axialLambda: 1 };
    const g = focusGeometry(moved);
    close(g.pathInWaves(.4, 0), g.pathInWaves(-.4, 0));
    close(g.pathInWaves(.4, 0), g.pathInWaves(0, .4));
    assert.ok(g.pathInWaves(.4, 0) < -.15);
    const cut = reflectorFocusCut(moved);
    close(cut.axisPower, reflectorPhaseEfficiency(moved));
    close(cut.axisPower, .77535, .00005);
    close(cut.peakPower, cut.axisPower);
    close(cut.peakAngleDeg, 0);
  });

  it('横移半波长，峰值朝另一侧偏转，正前方与峰值必须使用同一个对焦基准', () => {
    const up = { ...dish, lateralLambda: .5 };
    const upper = reflectorFocusCut(up);
    const lower = reflectorFocusCut({ ...dish, lateralLambda: -.5 });
    close(upper.peakAngleDeg, -1.6663, .001);
    close(lower.peakAngleDeg, -upper.peakAngleDeg, .0001);
    close(lower.axisPower, upper.axisPower);
    close(upper.axisPower, reflectorPhaseEfficiency(up));
    close(upper.axisPower, .28763, .00005);
    assert.ok(upper.peakPower > .99 && upper.peakPower < 1);
    close(upper.points[240].db, 10 * Math.log10(upper.axisPower));
    upper.points.forEach(({ db }, i) => close(db, lower.points[lower.points.length - 1 - i].db, 1e-6));
  });

  it('移动馈源后，反射点在镜面上，入射和出射方向的切向分量相同', () => {
    const shifted = { ...dish, axialLambda: -.8, lateralLambda: .6 };
    const trace = traceMovingFeed(shifted, 31);
    assert.ok(trace.rays.some(ray => !ray.captured));
    assert.ok(trace.maxAngleErrorRad > .01);
    for (const ray of trace.rays.filter(r => r.captured)) {
      assert.ok(ray.outDir);
      const [z, x] = ray.hitPt;
      close(z, x * x / (4 * trace.F));
      const norm = Math.hypot(z - ray.feedPt[0], x - ray.feedPt[1]);
      const tangentZ = x / (2 * trace.F);
      close(Math.hypot(...ray.outDir), 1);
      close((tangentZ * (z - ray.feedPt[0]) + x - ray.feedPt[1]) / norm,
        ray.outDir[0] * tangentZ + ray.outDir[1]);
    }
  });

  it('支持 300 m 大口径，轴对称主瓣分裂时保留双峰，小口径缺失半功率点时停止报宽度', () => {
    const large = { ...dish, diameterM: 300, freqGhz: 100, lateralLambda: .5 };
    const cut = reflectorFocusCut(large);
    assert.equal(cut.points.length, 481);
    assert.ok(cut.hpbwDeg != null && cut.hpbwDeg > .0006 && cut.hpbwDeg < .0007);
    close(cut.axisPower, reflectorPhaseEfficiency(large));
    const split = reflectorFocusCut({ ...large, fOverD: .2, n: .5, axialLambda: 1, lateralLambda: 0 });
    assert.ok(split.symmetricSplit && split.peakPower > split.axisPower);
    const small = { ...dish, fOverD: .2, n: 18, diameterM: .3, freqGhz: 1, axialLambda: 1 };
    close(focusGeometry(small).ax, .1);
    assert.equal(reflectorFocusCut(small).hpbwDeg, null);
  });
});

