import { frequencyWindow } from '../../components/ch11/frequencyWindow.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveEffectiveLayers } from '../../components/ch11/profile.ts';
import { columnReadings, daytime, packet, planeRay, referenceLayer, restoreSky, tiltProfile } from './design.ts';
import { CH11_DERIVATIONS, CH11_MICRO_CHECKS } from '../../data/ch11Data.ts';
import { C_LIGHT, buildProfileLUT, traceRay, plasmaDispersion, profileNe, plasmaFreqMhz } from '../../kernel/propIono/index.ts';

test('11.1 the restored equinox profile changes the critical frequency and column differently', () => {
  const profiles = [12,0].map(localTimeH => resolveEffectiveLayers({ ...daytime(), localTimeH }));
  const readings = profiles.map(columnReadings);
  const density = profiles.map(p => profileNe(p.layers, 80, p.chiDeg));
  assert.equal(density[0].toExponential(2), '9.36e+8');
  assert.ok(density[1] < 1e8);
  assert.deepEqual(readings.map(r => r.vtec.toFixed(2)), ['21.53','4.29']);
  assert.deepEqual(readings.map(r => r.foMax.toFixed(2)), ['8.67','4.09']);
});

test('the ionosonde and the navigation receiver observe the same vertical column', () => {
  const [a, b] = [25, 50].map((h) => columnReadings(resolveEffectiveLayers(referenceLayer(h))));
  assert.equal(a.foMax, b.foMax);
  assert.equal(a.foMax.toFixed(2), '8.98');
  assert.equal(a.echo.penetrates, false);
  assert.equal(b.echo.trueHeightKm?.toFixed(1), '242.8');
  assert.equal(b.echo.virtualHeightKm?.toFixed(1), '290.7');
  const vacuumMs = b.echo.trueHeightKm! * 2e6 / C_LIGHT;
  assert.deepEqual([vacuumMs, b.echo.groupDelayMs!, b.echo.groupDelayMs! - vacuumMs].map(n => n.toFixed(3)), ['1.620', '1.939', '0.319']);
  assert.notEqual(a.echo.trueHeightKm, b.echo.trueHeightKm);
  assert.deepEqual(
    [a, b].map((r) => r.l1.codeDelayM.toFixed(2)),
    ['1.68', '3.36'],
  );
  assert.ok(Math.abs(b.vtec / a.vtec - 2) < 0.001);
  assert.ok(Math.abs(b.l1.codeDelayNs / a.l1.codeDelayNs - 2) < 0.001);
});

test('11.3 只换剖面即可改变 30° 的结果，不把午夜穿透归因于球面曲率', () => {
  const midnight = resolveEffectiveLayers({ ...daytime(), localTimeH: 0 });
  const ref = tiltProfile(midnight, 'singleF2');
  const sky = tiltProfile(midnight, 'global');
  assert.equal(columnReadings(ref).foMax.toFixed(2), '8.98');
  assert.equal(columnReadings(sky).foMax.toFixed(2), '4.09');
  assert.equal(planeRay(ref, 12, 30, 620).turns, true);
  assert.equal(planeRay(sky, 12, 30, 620).turns, false);
  assert.equal(sky, midnight);
});

test('a 12 MHz ray can lose its vertical component while its horizontal component remains', () => {
  const column = resolveEffectiveLayers(referenceLayer());
  assert.equal(planeRay(column, 12, 90, 620).turns, false);
  const ray = planeRay(column, 12, 30, 620);
  assert.ok(ray.turns);
  assert.equal(ray.top.kz, 0);
  assert.equal((2 * ray.top.x).toFixed(0), '926');
  const spherical = traceRay(12, 30, buildProfileLUT(column.layers, column.chiDeg, 1400, 1), {
    hops: 1, maxPoints: 180, hEscapeKm: 650, fineStepKm: .25, coarseStepKm: 2,
  });
  assert.equal(spherical.singleHopRangeKm.toFixed(0), '884');
  assert.ok(Math.abs(ray.kx - Math.sqrt(3) / 2) < 1e-10);
  const fp = plasmaFreqMhz(profileNe(column.layers, ray.top.h, column.chiDeg));
  assert.ok(Math.abs(fp - 6) < 0.001);
  assert.ok(ray.points.every((p) => Number.isFinite(p.x)));
  for (const a of [15, 30, 60, 90])
    for (const intervals of [5, 20, 100, 620]) {
      const r = planeRay(column, 12, a, intervals);
      assert.ok(r.points.every((p, i) => p.h >= 0 && (!i || p.x >= r.points[i - 1].x)));
    }
});

test('motion of phase and group markers matches the dispersion relation including vacuum', () => {
  const { n, vpOverC, vgOverC } = plasmaDispersion(15, 9);
  const p = packet(100, n);
  assert.equal(p.crest, 100 * vpOverC);
  assert.equal(p.envelope, 100 * vgOverC);
  assert.ok(p.crest > p.vacuum && p.vacuum > p.envelope);
  assert.deepEqual(packet(100, 1), { crest: 100, envelope: 100, vacuum: 100 });
});

test('current and saved profiles can be reopened without swapping them or accepting corrupt settings', () => {
  const a = { current: referenceLayer(25), saved: { ...daytime(), localTimeH: 0 } };
  assert.deepEqual(restoreSky(JSON.stringify(a)), a);
  for (const s of ['{', 'null', '{}', JSON.stringify({ current: { ...daytime(), manualLayers: [] } })]) {
    assert.deepEqual(restoreSky(s), { current: daytime(), saved: null });
  }
  const empty = resolveEffectiveLayers({
    ...daytime(),
    layerToggles: { D: false, E: false, F1: false, F2: false },
  });
  const r = columnReadings(empty);
  assert.equal(r.foMax, 0);
  assert.equal(r.l1.codeDelayM, 0);
  assert.equal(r.echo.penetrates, true);
});

test('the full derivations contain both intermediate work and a checkpoint, with the flash quiz at 11.6', () => {
  for (const d of Object.values(CH11_DERIVATIONS)) {
    assert.ok(d.steps.some((s) => s.depth === 'detail'));
    assert.ok(d.steps.some((s) => s.checkpoint));
    assert.equal(new Set(d.steps.map((s) => s.id)).size, d.steps.length);
  }
  assert.equal(CH11_MICRO_CHECKS.find((q) => q.id === 'MC-16')?.section, '11.6');
});

test('11.7 同临频不预设夜间失联，分别核对上限、跳距和吸收', () => {
  const day = frequencyWindow('白天', 8, 14, 2000);
  const night = frequencyWindow('午夜', 8, 15, 2000);
  assert.equal(day.mirror.mufMhz, night.mirror.mufMhz);
  assert.deepEqual(day.alerts, []);
  assert.deepEqual(night.alerts, []);
  assert.ok(night.skipKm! > day.skipKm! && night.skipKm! < 2000);
  assert.ok(frequencyWindow('午夜', 4, 15, 2000).alerts.some(a => a.id === '午夜-muf'));
  assert.ok(frequencyWindow('白天', 8, 3, 2000).alerts.some(a => a.id === '白天-luf'));
  assert.ok(frequencyWindow('午夜', 8, 15, 600).alerts.some(a => a.id === '午夜-skip'));
});
