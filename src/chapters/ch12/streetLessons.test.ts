import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ISAC_PARAMS, evaluateIsacTradeoff } from '../../kernel/frontier6g/isacTradeoff.ts';
import { annulusMass, capacity, capacityPower, coverageCheck, firstRecovery, shadowSample, streetProfile } from './insights.ts';
import { fieldAt, lowestStreetSample, streetGrid, streetPreset } from './channel.ts';
import { reduceStreet, restoreStreet } from './storage.ts';
import { evaluatePathLoss, type PathLossModelId } from '../../kernel/channel/pathloss.ts';
import { shadowMarginDb } from '../../kernel/channel/shadow.ts';
import { CH12_MICRO_CHECKS, CH12_DERIVATIONS } from '../../data/ch12Data.ts';

test('Street settings, custom taps and a separate saved design round trip without changing the other instrument', () => {
  let s = restoreStreet();
  s = reduceStreet(s, {
    type: 'update',
    patch: { freqGhz: 28, speedKmh: 0, thresholdDb: -20, distanceM: 500, shadowDb: 12 },
  });
  s = reduceStreet(s, { type: 'preset', mode: 'echo' });
  s = reduceStreet(s, { type: 'update', patch: { offsetMHz: 0.5 } });
  assert.equal(fieldAt(s.street).power, 0);
  assert.equal(s.street.speedKmh, 0);
  assert.equal(s.street.distanceM, 500);
  assert.equal(s.saved?.offsetMHz, 0);
  const restored = restoreStreet(JSON.stringify(s));
  assert.deepEqual(restored, s);
  const swap = reduceStreet(restored, { type: 'swap' });
  assert.ok(Math.abs(fieldAt(swap.street).power - 2) < 1e-12);
  assert.deepEqual(reduceStreet(swap, { type: 'swap' }), restored);
});
test('Corrupted saved copies cannot poison propagation calculations', () => {
  for (const raw of [
    'not json',
    null,
    '{}',
    JSON.stringify({ street: { ...streetPreset('two'), rays: [] } }),
    JSON.stringify({ street: { ...streetPreset('one'), freqGhz: 0 } }),
  ]) {
    assert.deepEqual(restoreStreet(raw), restoreStreet());
  }
  assert.equal(restoreStreet(JSON.stringify({ street: streetPreset('los'), saved: {} })).saved, null);
});
test('Measuring an annulus gives the Rayleigh mass, not the density of a single point', () => {
  assert.ok(annulusMass(1).mass > annulusMass(0.2).mass);
  assert.ok(annulusMass(1).mass > annulusMass(2).mass);
  assert.ok(Math.abs(annulusMass(2).area - 2 * annulusMass(1).area) < 1e-10);
  const sum = Array.from({ length: 45 }, (_, i) => annulusMass(0.1 + i * 0.2).mass).reduce((x, y) => x + y);
  assert.ok(Math.abs(sum - 1) < 1e-10);
});
test('S5 从最低点向前量至第一个恢复样本，区分已达门限和窗口内未恢复', () => {
  const s = streetPreset('two');
  const grid = streetGrid(s, 0, 0.1, 0, 5);
  const p = { ...s, ...lowestStreetSample(grid) };
  const power = fieldAt(p).power;
  const alongTime = Array.from(grid.x, x => fieldAt(p, x).power);
  const alongFreq = Array.from(grid.f, f => fieldAt(p, p.xM, f).power);
  const dx = firstRecovery(grid.x, alongTime, p.xM, power);
  assert.ok(dx !== null && dx > 0);
  const i = grid.x.findIndex(x => x === p.xM + dx);
  assert.ok(alongTime[i - 1] < 0.1 && alongTime[i] >= 0.1);
  assert.equal(firstRecovery(grid.f, alongFreq, p.offsetMHz, power), null);
  const x = Float64Array.of(0, 1, 2, 3);
  assert.equal(firstRecovery(x, [1, 0.01, 0.1, 1], 1, 0.01), 1);
  assert.equal(firstRecovery(x, [1, 0.01, 0.1, 1], 2, 0.1), 0);
  assert.equal(firstRecovery(x, [1, 0.01, 0.1, 0.02], 3, 0.02), null);
});

test('S1 越界时即使算出正确的阴影余量也不能通过 G1', () => {
  const s = streetPreset('two');
  const models: PathLossModelId[] = ['fspl', 'tr38901_uma_los', 'tr38901_uma_nlos'];
  const valid = (models: PathLossModelId[], distM: number) =>
    models.every(model => evaluatePathLoss({model, distM, freqHz: 3.5e9, hbM: 30, hmM: 1.5}).inRange);
  const setup = {
    sawOutside: true, freqMhz: 3500, distanceM: 200, models, inRange: valid(models, 200),
    showScatter: true, sigmaDb: 8, targetPct: 90,
  };
  assert.equal(coverageCheck(s, setup), null);
  const hata: PathLossModelId[] = ['fspl', 'hata_urban'];
  assert.equal(valid(hata, 1000), false);
  assert.ok(coverageCheck(s, { ...setup, models: hata, distanceM: 1000, inRange: false }));
  assert.ok(coverageCheck({ ...s, distanceM: 6000 }, { ...setup, distanceM: 6000, inRange: valid(models, 6000) }));
  for (const patch of [{ sawOutside: false }, { sigmaDb: 7 }, { targetPct: 99 }, { showScatter: false },
    { freqMhz: 900 }, { distanceM: 400 }, { targetPct: null }]) {
    assert.ok(coverageCheck(s, { ...setup, ...patch }));
  }
});

test('At fixed received power the noise doubles but the capacity grows sublinearly', () => {
  const a = capacity(20, -84),
    b = capacity(40, -84),
    c = capacity(40, -84 + 10 * Math.log10(2));
  assert.ok(Math.abs(b.noiseDbm - a.noiseDbm - 10 * Math.log10(2)) < 1e-9);
  assert.ok(b.rate > a.rate && b.rate < 2 * a.rate && b.rate < b.limit);
  assert.ok(Math.abs(c.rate - 2 * a.rate) < 1e-9);
  assert.ok(Math.abs(b.limit - a.limit) < 1e-9);
  assert.deepEqual([a, b, c].map(e => e.rate.toFixed(2)), ['69.13', '103.28', '138.25']);
  assert.equal(capacityPower(-84, 400, true).toFixed(2), '-70.99');
  assert.equal(Math.round(capacityPower(-84, 400, true)), -71);
  assert.equal(capacityPower(-84, 400, false), -84);
  assert.equal(Math.round(capacity(400, capacityPower(-84, 400, false)).rate), 234);
  assert.equal(Math.round(a.limit), 288);
  assert.ok(capacity(400, -82).rate > 300);
});
test('12.5 配比增至八成，速率增大，但测距标准差下界已越过 0.15 cm', () => {
  const points = [.5, .8].map(powerSplitRho => evaluateIsacTradeoff({...DEFAULT_ISAC_PARAMS, powerSplitRho}).current);
  assert.deepEqual(points.map(p => p.commRateGbps.toFixed(2)), ['4.65', '4.92']);
  assert.deepEqual(points.map(p => p.rangingCrlbCm.toFixed(2)), ['0.11', '0.17']);
});

test('S1 distinguishes edge probabilities from the benefit of halving distance', () => {
  const extra = shadowMarginDb(8, 0.99) - shadowMarginDb(8, 0.9);
  assert.equal(extra.toFixed(2), '8.36');
  assert.ok(20 * Math.log10(2) < extra && 35 * Math.log10(2) > extra);
});
test('Shadow is periodic and the local averaging window acts on linear power', () => {
  assert.equal(shadowSample(0), shadowSample(360));
  assert.equal((shadowSample(0) - shadowSample(45)).toFixed(1), '15.8');
  const [los,nlos] = (['tr38901_uma_los', 'tr38901_uma_nlos'] as const).map(model =>
    evaluatePathLoss({model, freqHz: 3.5e9, distM: 200, hbM: 30, hmM: 1.5}).lossDb);
  assert.equal((nlos - los).toFixed(2), '24.84');
  const s = streetPreset('two');
  const profile = streetProfile(s, true, 0);
  assert.equal(profile[10], -40);
  assert.ok(Math.abs(streetProfile(s, true, 20)[40]) < 0.11);
  assert.ok(streetProfile(streetPreset('one'), true, 2).every((v) => Math.abs(v) < 1e-10));
});
test('Chapter 12 preserves unique derivation step keys and uses the actual section for checks', () => {
  const ids = new Set();
  for (const [k, v] of Object.entries(CH12_MICRO_CHECKS)) {
    assert.ok(v.length > 0);
    for (const item of v) {
      assert.equal(k, item.section);
      assert.ok(!ids.has(item.id));
      ids.add(item.id);
    }
  }
  for (const spec of Object.values(CH12_DERIVATIONS)) {
    assert.equal(new Set(spec.steps.map((step) => step.id)).size, spec.steps.length);
    assert.ok(spec.steps.some((step) => step.depth === 'detail'));
  }
});
