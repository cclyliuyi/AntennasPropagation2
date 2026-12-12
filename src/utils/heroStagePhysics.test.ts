import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HERO_STAGE_SPECS,
  computeArrayFactor,
  computeHeroStageReadouts,
  ch01ScaleFromLogFreq,
  ch02HertzMetrics,
  ch05ArrayMetrics,
  ch09FresnelMetrics,
  ch10AtmoMetrics,
  ch11IonoMetrics,
  type HeroStageId,
} from './heroStagePhysics.ts';

const ALL_STAGE_IDS: HeroStageId[] = [
  'cover',
  'ch01',
  'ch02',
  'ch03',
  'ch04',
  'ch05',
  'ch06',
  'ch07',
  'ch08',
  'ch09',
  'ch10',
  'ch11',
  'ch12',
];

describe('heroStagePhysics — 13 interactive 3D chapter stages', () => {
  it('defines complete specs and valid readouts for cover and all 12 chapters', () => {
    for (const id of ALL_STAGE_IDS) {
      const spec = HERO_STAGE_SPECS[id];
      assert.ok(spec, `Missing spec for ${id}`);
      assert.ok(spec.philosophy.length >= 12, `Philosophy too short for ${id}`);
      assert.ok(spec.presets.length >= 3, `Expected >= 3 presets for ${id}`);

      const def = computeHeroStageReadouts(id, spec.defaultParam, spec.defaultMode);
      assert.equal(def.readouts.length, 3, `Expected 3 readouts for ${id}`);
      for (const r of def.readouts) {
        assert.ok(r.label.length > 0 && r.value.length > 0, `Empty readout in ${id}`);
        assert.ok(!r.value.includes('NaN'), `NaN readout in ${id}: ${r.value}`);
      }

      // Sweep min/max/preset bounds
      const testPoints = [spec.paramMin, spec.paramMax, ...spec.presets.map((p) => p.param)];
      for (const val of testPoints) {
        const res = computeHeroStageReadouts(id, val, spec.defaultMode);
        assert.equal(res.readouts.length, 3);
        assert.ok(res.statusLine.length > 0);
        for (const r of res.readouts) {
          assert.ok(!r.value.includes('NaN') && !r.value.includes('Infinity'), `Invalid readout for ${id} at ${val}`);
        }
      }
    }
  });

  it('matches physical benchmarks across core EM laws', () => {
    // Ch01: 100 MHz => lambda0 ≈ 2.9979 m, quarter ≈ 0.7495 m
    const fm = ch01ScaleFromLogFreq(Math.log10(100e6));
    assert.ok(Math.abs(fm.lambda0 - 2.99792458) < 1e-4);
    assert.ok(Math.abs(fm.quarterLambda - 0.74948) < 1e-3);

    // Ch02: kr = 1 => |Q|/P = 1.0 exactly
    const hertz = ch02HertzMetrics(1.0);
    assert.ok(Math.abs(hertz.qOverP - 1.0) < 1e-9);

    // Ch05: Array factor peaks at 1.0 at steer angle and detects grating lobe at d=1.15lambda, 42 deg
    const afPeak = computeArrayFactor(8, 0.5, (30 * Math.PI) / 180, (30 * Math.PI) / 180);
    assert.ok(Math.abs(afPeak - 1.0) < 1e-6);
    assert.equal(ch05ArrayMetrics(30, 0).hasGrating, false);
    assert.equal(ch05ArrayMetrics(42, 2).hasGrating, true);

    // Ch09: Grazing incidence (clearance = 0) gives ~6 dB knife-edge diffraction loss
    const graze = ch09FresnelMetrics(0);
    assert.ok(graze.lossDb > 5.5 && graze.lossDb < 6.6);

    // Ch10: Rain attenuation strictly increases from C -> Ku -> Ka at 50 mm/h
    const aC = ch10AtmoMetrics(50, 0).rainAttenDb;
    const aKu = ch10AtmoMetrics(50, 1).rainAttenDb;
    const aKa = ch10AtmoMetrics(50, 2).rainAttenDb;
    assert.ok(aC < aKu && aKu < aKa);

    // Ch11: f <= fc has zero skip zone; f = 2*fc has positive skip zone and max elevation 30 deg
    assert.equal(ch11IonoMetrics(0.9, 0).skipKm, 0);
    const sky = ch11IonoMetrics(2.0, 0);
    assert.ok(sky.skipKm > 500);
    assert.ok(Math.abs(sky.maxRefractElevDeg - 30) < 0.1);
  });
});
