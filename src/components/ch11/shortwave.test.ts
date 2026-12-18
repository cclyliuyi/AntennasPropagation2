import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SINGLE_F2_LAYER,
  buildDiurnalLayers,
  buildProfileLUT,
  evalDiurnalWindowAt,
  recommendFreqFromList,
  teachingAbsorptionDb,
  traceRay,
  verticalSounding,
} from '../../kernel/propIono/index.ts';
import { checkRoute, G1_START_MHZ, groupPath, unknownLayerFromSeed, verticalProbe } from './shortwave.ts';

test('G1 从低频扫过未知层的临频，换层后也能先看到回波', () => {
  for (let seed = 1102; seed <= 1500; seed += 17) {
    const layer = unknownLayerFromSeed(seed);
    assert.equal(verticalSounding(G1_START_MHZ, layer).penetrates, false);
    assert.equal(verticalSounding(12, layer).penetrates, true);
  }
});

test('S2 垂直探针区分局地传播、转向和远在首个折返点上方的区域', () => {
  const l = SINGLE_F2_LAYER;
  const s = verticalSounding(7, l);
  const low = verticalProbe(l, 0, s, 200);
  const turn = verticalProbe(l, 0, s, s.trueHeightKm!);
  const peak = verticalProbe(l, 0, s, 300);
  const high = verticalProbe(l, 0, s, 600);
  assert.ok(!low.beyond && !low.disp.cutoff && low.fp < 7);
  assert.ok(turn.turnsHere && turn.disp.n === 0 && turn.fp === 7);
  assert.ok(peak.beyond && peak.disp.cutoff && peak.disp.imagN > 0);
  assert.ok(high.beyond && !high.disp.cutoff);
  assert.ok(Math.abs(s.trueHeightKm! - 242.79) < 0.01);
  assert.ok(Math.abs(s.groupDelayMs! - 1.939) < 0.001);
});

test('S2 波包动画的积分群程吻合真虚高，穿透仍有延迟', () => {
  for (const f of [7, 8.9, 12]) {
    const s = verticalSounding(f, SINGLE_F2_LAYER);
    const travel = groupPath(SINGLE_F2_LAYER, 0, s, 650);
    assert.equal(travel.heightAt(0), 0);
    assert.equal(travel.heightAt(1), s.trueHeightKm ?? 650);
    assert.ok(travel.path > travel.heightAt(1));
    for (let i = 1; i <= 20; i++) assert.ok(travel.heightAt(i / 20) > travel.heightAt((i - 1) / 20));
    if (f === 12) assert.equal(s.virtualHeightKm, null);
    else assert.ok(Math.abs(travel.path - s.virtualHeightKm!) < 0.01);
  }
});

test('S3 固定 12 MHz 只改变仰角，垂直穿透和单跳折返可复现', () => {
  const lut = buildProfileLUT(SINGLE_F2_LAYER);
  const first = traceRay(12, 90, lut);
  const second = traceRay(12, 30, lut);
  assert.equal(first.returned, false);
  assert.equal(second.returned, true);
  assert.ok(Math.abs(second.singleHopRangeKm - 884) < 1);
  assert.ok(Math.abs(second.apogeeKm - 238) < 1);
  assert.equal(checkRoute(first, 0, 0, 20).missKm, null);
  assert.equal(checkRoute(second, 900, 21, 20).reaches, true);
  assert.equal(checkRoute(second, 900, 21, 20).withinLoss, false);
});

test('S4 估算频窗、实际抵达和 D 层吸收是三个不同判据', () => {
  const cfg = { distanceKm: 2000, latDeg: 30, season: 'equinox' as const, activity: 0.5, f2NightHold: true };
  const evaluate = (t: number, f: number, angle?: number) => {
    const pt = evalDiurnalWindowAt(t, cfg);
    const { layers, chiDeg } = buildDiurnalLayers({ ...cfg, localTimeH: t });
    const elevDeg = angle ?? pt.elevDeg;
    const ray = traceRay(f, elevDeg, buildProfileLUT(layers));
    const loss = teachingAbsorptionDb({ freqMhz: f, chiDeg, elevDeg });
    return { ...checkRoute(ray, 2000, loss.lossDb, 20), inWindow: f <= pt.mufMhz && f >= pt.lufMhz };
  };
  const noon = evaluate(12, 15);
  assert.ok(noon.inWindow && !noon.reaches && noon.withinLoss && noon.missKm! > 500);
  const midnight = evaluate(0, 15);
  assert.ok(!midnight.inWindow && midnight.missKm === null && midnight.withinLoss);
  assert.equal(evaluate(12, 7).withinLoss, false);
  assert.equal(evaluate(0, 7).withinLoss, true);
  const retuned = evaluate(12, 15, 14.3);
  assert.ok(retuned.reaches && retuned.withinLoss);
  assert.equal(Math.round(retuned.missKm! + 2000), 1997);
  const tooWeak = evaluate(12, 7, 1);
  assert.ok(tooWeak.reaches && !tooWeak.withinLoss);
  assert.equal(Math.round(tooWeak.missKm! + 2000), 1992);
  const night = evaluate(0, 7, 12.2);
  assert.ok(night.reaches && night.withinLoss);
  assert.deepEqual(
    [12, 18, 0, 5].map(
      (t) => recommendFreqFromList(evalDiurnalWindowAt(t, cfg), [5, 7, 10, 14, 18, 21]).recommendedMhz,
    ),
    [18, 14, 7, 10],
  );
});
