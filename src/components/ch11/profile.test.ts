import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NOON_LAYERS, chapmanPeak, computeVtec } from '../../kernel/propIono/chapman.ts';
import { ch11IonoMetrics, HERO_STAGE_SPECS } from '../../utils/heroStagePhysics.ts';
import { getHeroStageAnnotations } from '../hero3d/sceneAnnotations.ts';
import { freezeForEditing, resolveEffectiveLayers, type S1ProfileState } from './profile.ts';

const reference: S1ProfileState = {
  driveMode: 'diurnal',
  localTimeH: 12,
  latDeg: 30,
  season: 'equinox',
  activity: 0.5,
  f2NightHold: true,
  manualChiDeg: 0,
  layerToggles: { D: true, E: true, F1: true, F2: true },
  manualLayers: DEFAULT_NOON_LAYERS,
};

test('chapter 11 probes share the day/night profile without applying the zenith angle twice', () => {
  for (const localTimeH of [0, 8, 12, 17.5, 20]) {
    const p = { ...reference, localTimeH };
    const { layers, chiDeg, solarChiDeg } = resolveEffectiveLayers(p);
    assert.equal(chiDeg, 0);
    assert.ok(solarChiDeg > 0);
    const before = computeVtec(layers, chiDeg);
    assert.ok(before.totalTecu > 4 && before.peakNe > 1e11);
    const after = resolveEffectiveLayers(freezeForEditing(p));
    assert.deepEqual(computeVtec(after.layers, after.chiDeg), before);
  }
});

test('manual control changes the actual peak position and density only once', () => {
  const s = {
    ...reference,
    driveMode: 'manual' as const,
    manualChiDeg: 60,
    layerToggles: { D: false, E: false, F1: false, F2: true },
  };
  const { layers, chiDeg } = resolveEffectiveLayers(s);
  const peak = chapmanPeak(layers[3], chiDeg);
  assert.ok(Math.abs(peak.hmPeakKm - (300 + 50 * Math.log(2))) < 1e-8);
  assert.ok(Math.abs(peak.NmPeak / 1e12 - Math.sqrt(0.5)) < 1e-8);
  assert.equal(freezeForEditing(s), s);
});

test('7 MHz vertical echo disappears by night, while the legacy ratio controls retune the radio', () => {
  const { defaultMode, defaultParam } = HERO_STAGE_SPECS.ch11;
  const day = ch11IonoMetrics(defaultParam, defaultMode);
  const night = ch11IonoMetrics(defaultParam, defaultMode + 1);
  assert.equal(day.freqMhz, 7);
  assert.equal(night.freqMhz, 7);
  assert.equal(day.skipKm, 0);
  assert.equal(day.maxRefractElevDeg, 90);
  assert.ok(night.skipKm > 0 && night.maxRefractElevDeg < 90);
  for (const m of [defaultMode, defaultMode + 1]) {
    const tags = getHeroStageAnnotations('ch11', defaultParam, m);
    assert.equal(
      tags.some((t) => t.id === 'escape'),
      m === defaultMode + 1,
    );
    assert.equal(tags.find((t) => t.id === 'tx')?.sub, '7.0 MHz');
  }
  assert.notEqual(ch11IonoMetrics(1.85, 0).freqMhz, ch11IonoMetrics(1.85, 1).freqMhz);
});
