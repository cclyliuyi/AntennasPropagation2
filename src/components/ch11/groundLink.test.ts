import test from 'node:test';
import assert from 'node:assert/strict';
import { polarizationRange, screenThreshold, shellDrawing, spacecraftPaths } from './groundLink.ts';
import { SINGLE_F2_LAYER, evalGnssLink, faradayFromTec, faradayPlf, simulatePhaseScreen } from '../../kernel/propIono/index.ts';

test('11.4 two initially parallel linear antennas see the residual rotation, not the number of turns', () => {
  const at = (f: number) => faradayPlf(faradayFromTec(f, 50, 40).omegaDeg, 'linear', 'linear', 0, 0).plfDb;
  assert.deepEqual([137, 435, 1575.42].map(f => at(f).toFixed(2)), ['0.02', '1.93', '0.16']);
  const fixed = faradayFromTec(435, 50, 40).omegaDeg;
  const changed = faradayFromTec(435, 60, 40).omegaDeg;
  const pct = (omega: number, rx: number) => (100 * faradayPlf(omega, 'linear', 'linear', 0, rx).plf).toFixed(1);
  assert.deepEqual([pct(fixed,0), pct(fixed,fixed), pct(changed,fixed), pct(changed,0)], ['64.1','100.0','77.0','98.0']);
  for (const angle of [0, 45, 90, 143.21]) near(faradayPlf(angle, 'linear', 'rhcp', 0, 0).plf, .5);
});

function near(actual: number, expected: number, tolerance = 1e-5) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' differs from ' + expected);
}

test('S5 handles a null inside the ±20% interval and does not invent one', () => {
  const risk = polarizationRange(82, 'linear', 'linear');
  assert.equal(risk.maxDb, Infinity);
  assert.equal(polarizationRange(143.21, 'linear', 'linear').nullInside, false);
  near(polarizationRange(143.21, 'linear', 'linear', 143.21).minDb, 0);
  near(polarizationRange(82, 'rhcp', 'linear').maxDb, 10 * Math.log10(2));
  near(polarizationRange(82, 'rhcp', 'rhcp').maxDb, 0);
});

test('S6 pierce point stays on the shell even when the satellite is low', () => {
  for (const elev of [5, 10, 30, 60, 90]) {
    const { center, shell, ipp, sat, rx } = shellDrawing(elev);
    near(Math.hypot(ipp.x - center.x, ipp.y - center.y), shell);
    near((ipp.x - rx.x) * (sat.y - rx.y), (sat.x - rx.x) * (ipp.y - rx.y));
    assert.ok(sat.y < ipp.y && ipp.y < rx.y);
  }
});

test('S6 uses the same noise realization for single and dual frequency measurements', () => {
  const a = evalGnssLink({ vtecTecu: 50, elevDeg: 90, sigmaCodeM: 0.3 });
  const b = evalGnssLink({ vtecTecu: 50, elevDeg: 30, sigmaCodeM: 0.3 });
  near(a.f1.codeDelayM, 8.12027);
  near(a.f1.codeDelayNs, 27.08631);
  near(b.f1.codeDelayM, 14.2203);
  near(b.sigmaIfM, 0.89348);
  near((b.f1.codeDelayM + b.f2.codeDelayM) / 2, 18.82, .005);
  near(.3 * Math.hypot(.5, .5), .21, .005);
  near(b.combo.a1 + b.combo.a2, 1);
  near(b.combo.a1 * b.f1.codeDelayM + b.combo.a2 * b.f2.codeDelayM, 0);
  for (const [i, pair] of a.samples.entries()) near(pair.errIfM, b.samples[i].errIfM);
});

test('S7 a frozen screen has constant S4 but a changing time scale', () => {
  const screen = { freqMhz: 1575.42, sigmaPhiRefRad: 0.8, seed: 1107, nDepthSlices: 28 };
  const flat = simulatePhaseScreen({ ...screen, sigmaPhiRefRad: 0 });
  const a = simulatePhaseScreen({ ...screen, driftSpeedMps: 100 });
  const b = simulatePhaseScreen({ ...screen, driftSpeedMps: 200 });
  near(flat.s4, 0);
  near(flat.meanIntensity, 1);
  near(a.meanIntensity, 1);
  near(a.s4, 0.54505);
  near(a.s4, b.s4);
  const i = a.groundIntensity.indexOf(Math.min(...a.groundIntensity));
  assert.deepEqual([a.tSec[i], b.tSec[i]].map(t => t.toFixed(2)), ['21.33', '10.66']);
  assert.equal(a.groundIntensity[i].toFixed(3), '0.046');
  const {original,doubled} = screenThreshold(a.groundIntensity, a.meanIntensity);
  assert.deepEqual([original, doubled], [7, 1]);
  assert.deepEqual([a, b].map(v => v.characteristicTimeS.toFixed(2)), ['2.58','1.29']);
  assert.deepEqual(a.groundIntensity, b.groundIntensity);
  near(a.characteristicTimeS, b.characteristicTimeS * 2);
});

test('W3 at zenith, the two integrated halves recover the original VTEC', () => {
  for (const h of [300, 550, 1000, 1500, 36000]) {
    const { down, spacecraft } = spacecraftPaths(SINGLE_F2_LAYER, 0, 50, h, 90, 435, 40);
    near(down.stecTecu + spacecraft.stecTecu, 50, 0.0002);
    near(down.omegaDeg, faradayFromTec(435, down.stecTecu, 40).omegaDeg);
    if (h >= 1500) near(spacecraft.stecTecu, 0);
  }
});

test('W3 above and below the orbit have distinct oblique columns', () => {
  const low = spacecraftPaths(SINGLE_F2_LAYER, 0, 50, 350, 30, 435, 40);
  const high = spacecraftPaths(SINGLE_F2_LAYER, 0, 50, 550, 30, 435, 40);
  near(high.down.stecTecu, 82.10662);
  near(high.spacecraft.stecTecu, 6.29719);
  near(high.spacecraft.codeDelayM, 1.0227);
  near(low.spacecraft.codeDelayM, 7.10841);
  assert.ok(high.down.stecTecu > low.down.stecTecu);
  const empty = spacecraftPaths([], 0, 0, 550, 30, 435, 40);
  near(empty.down.omegaDeg, 0);
  near(empty.spacecraft.codeDelayM, 0);
});
