import test from 'node:test';
import assert from 'node:assert/strict';
import {
  atmosphereFor,
  constructionHeights,
  nearGroundGradient,
  changeProbe,
  flatG,
  inspectPath,
  N,
  relative,
  relay,
  sample,
  slice,
  sounding,
  standardG,
  validAir,
} from './air.ts';
import { exercises, profileOf, valleyTrial } from '../ch09/design.ts';
import { buildProfilePreset, sampleProfile, traceRayFan } from '../../kernel/propAtmo/raytraceTropo.ts';

test('10.1 两个高度的气象读数逐项相加，锁湿度和锁水汽压时降温的贡献不同', () => {
  const s = sounding(sample);
  assert.ok(Math.abs(s.pressure + s.temperature + s.vapour - (s.u - s.b)) < 1e-10);
  assert.deepEqual(
    [s.pressure, s.temperature, s.vapour, s.gradient].map((n) => n.toFixed(2)),
    ['-3.23', '0.82', '-1.81', '-42.20'],
  );
  const a = changeProbe(sample.top, { t: 13.35 }, false);
  const b = changeProbe(sample.top, { t: 13.35 }, true);
  assert.ok(N(a) > s.u && N(b) < s.u);
  assert.ok(Math.abs(relative(b) - relative(sample.top)) < 1e-7);
  assert.ok(validAir({ ...sample, top: changeProbe(a, { t: -27 }, false) }));
  assert.ok(!validAir({ ...sample, top: { ...a, e: 80 } }));
  assert.ok(!validAir({ ...sample, top: { ...a, p: NaN } }));
});
test('10.1 只换上层水汽压，连接探头、射线扇、9.3 最差余隙以及双塔反算', () => {
  const cases = [
    [9.8, '14.05', '净空合格'],
    [10.2, '10.44', '通视，净空不足'],
    [11.6, '-2.20', '直射线受阻'],
  ] as const;
  for (const [e, h, label] of cases) {
    const v = sounding({ ...sample, top: { ...sample.top, e } });
    const knots = buildProfilePreset('linear', { N0: v.b, gradient: v.gradient });
    assert.ok(Math.abs(sampleProfile(knots, 100).N - v.u) < 1e-9);
    const path = inspectPath(relay, v.gradient)!;
    assert.equal(path.profile.worst.hcM.toFixed(2), h);
    assert.equal(path.verdict, label);
    const raise = Math.ceil(path.extra);
    assert.equal(inspectPath({ ...relay, h1: 57 + raise, h2: 57 + raise }, v.gradient)!.verdict, '净空合格');
  }
});
test('10.1 G1 沿递减段取梯度，薄层不漏算，悬空层不按陷获区底界判成近地层', () => {
  const thin = buildProfilePreset('evaporation_duct', { ductThicknessM: 5, deltaM: 10 });
  assert.ok(sampleProfile(thin, 10).dMdh > 0);
  assert.equal(nearGroundGradient(thin).dMdh, -2000);
  assert.ok(nearGroundGradient(thin).hasInversionIn50m);
  const high = buildProfilePreset('elevated_duct', { elevatedBaseM: 300, deltaM: 50 });
  assert.ok(!nearGroundGradient(high).hasInversionIn50m);
  const critical = buildProfilePreset('linear', { gradient: -157 });
  assert.equal(nearGroundGradient(critical).dMdh, 0);
  assert.ok(!nearGroundGradient(critical).hasInversionIn50m);
});

test('10.1 表面波导保持剖面与发射扇不变，只升高天线就改变陷获结果', () => {
  const { b, gradient } = sounding(sample);
  const layers = buildProfilePreset('surface_duct', { N0: b, gradient, ductThicknessM: 100, deltaM: 30 });
  const count = (h: number) => traceRayFan(layers, h, .5, 21, 200, 1400).rays.filter(r => r.isTrapped).length;
  assert.ok(count(20) > 0);
  assert.equal(count(120), 0);
  const air = sounding({ ...sample, top: { ...sample.top, e: 11.6 } });
  assert.equal(relay.h1 + Math.ceil(inspectPath(relay, air.gradient)!.extra), 73);
  const taller = inspectPath(valleyTrial(67.5), air.gradient)!;
  assert.equal(taller.profile.worst.hcM.toFixed(2), '8.30');
  assert.equal(taller.verdict, '通视，净空不足');
  const built = constructionHeights(valleyTrial(67.5), taller.extra);
  assert.deepEqual([built.h1, built.h2], [73, 73]);
  assert.equal(inspectPath(built, air.gradient)!.verdict, '净空合格');
});

test('10.1 等效变换沿线保留净空和菲涅耳半径，临界梯度不产生负地球或无限覆盖', () => {
  const g = sounding(atmosphereFor(standardG)).gradient;
  const path = inspectPath(relay, g)!;
  assert.ok(Math.abs(path.ke - 4 / 3) < 1e-9);
  assert.equal(path.profile.worst.hcM.toFixed(2), '13.46');
  const ref = slice(path, 1000, 0);
  assert.deepEqual(
    [ref.bulge, ref.arch, ref.bulge - ref.arch].map((n) => n.toFixed(2)),
    ['31.39', '7.85', '23.54'],
  );
  for (const d of [relay, exercises.W1, { ...relay, preset: 'custom' as const }]) {
    const a = inspectPath(d, g)!;
    const orig = profileOf(d);
    for (const i of [0, 189, 600, 1000, 1833, 2000]) {
      for (const f of [0, 0.2, 0.5, 1]) {
        const q = slice(a, i, f);
        assert.ok(Math.abs(q.ray - q.ground - orig.hcM[i]) < 1e-8);
        assert.equal(q.r, orig.r1M[i]);
      }
    }
  }
  for (const grad of [flatG, -157, -190, NaN]) assert.equal(inspectPath(relay, grad), null);
  assert.equal(inspectPath(relay, 0)!.profile.worst.hcM.toFixed(2), '5.61');
  assert.equal(inspectPath(relay, 40)!.profile.worst.hcM.toFixed(2), '-2.39');
});
