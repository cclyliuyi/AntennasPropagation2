import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateT2Coherence,
  evaluateT3Scale,
  evaluateT3SmithMap,
  evaluateT4FourierDuality,
  evaluateT5Balloon,
  evaluateT5ChuAndNoise,
  evaluateT6Pareto,
  evaluateT7MimoModes,
  evaluateT8Diversity,
  evaluateT8Ruze,
} from './methodologyStagesEngine.ts';

test('T2 coherence obeys N^2 law when aligned and cancels to 0 when antiphase', () => {
  const aligned = evaluateT2Coherence(8, 0, 'aligned', 1);
  assert.ok(Math.abs(aligned.powerTotal - 64) < 1e-6);
  assert.ok(aligned.coherenceEfficiencyPct > 99.9);

  const destruct = evaluateT2Coherence(8, 0, 'destruct', 1);
  assert.ok(destruct.powerTotal < 1e-6);

  const disordered = evaluateT2Coherence(16, 180, 'random', 42);
  assert.ok(disordered.powerTotal < 80, 'Random walk power should be far below N^2 = 256');
});

test('T3 dimensionless scale maps 50Hz 5000km grid and 10GHz 3cm PCB both into wave regime', () => {
  const grid = evaluateT3Scale(5_000_000, 50, 1.0);
  assert.equal(grid.regime, 'wave');
  assert.ok(grid.electricalLength > 0.8 && grid.electricalLength < 0.85);

  const pcb = evaluateT3Scale(0.03, 10e9, 4.0);
  assert.equal(pcb.regime, 'wave');
  assert.ok(Math.abs(pcb.electricalLength - 2.0) < 0.05);

  const usb = evaluateT3Scale(1.0, 50, 2.25);
  assert.equal(usb.regime, 'lumped');

  const smithMatched = evaluateT3SmithMap(1.0, 0.0, 0.25);
  assert.ok(smithMatched.gammaMag < 1e-6);
  assert.ok(Math.abs(smithMatched.vswr - 1.0) < 1e-4);
});

test('T4 Fourier duality preserves uncertainty product and drops sidelobes for cosine/gaussian windows', () => {
  const narrowRect = evaluateT4FourierDuality('aperture-beam', 0.35, 'rect');
  const wideRect = evaluateT4FourierDuality('aperture-beam', 0.85, 'rect');
  assert.ok(
    narrowRect.rightHalfPowerWidth > wideRect.rightHalfPowerWidth * 2.0,
    'Narrower aperture must produce wider beam',
  );
  assert.ok(Math.abs(narrowRect.uncertaintyProduct - wideRect.uncertaintyProduct) < 0.12);
  assert.ok(
    Math.abs(wideRect.peakSidelobeDb - -13.26) < 0.9,
    `Rect SLL expected near -13.3 dB, got ${wideRect.peakSidelobeDb}`,
  );

  const cosWin = evaluateT4FourierDuality('aperture-beam', 0.85, 'cosine');
  const gaussWin = evaluateT4FourierDuality('aperture-beam', 0.85, 'gaussian');
  assert.ok(cosWin.peakSidelobeDb < -21, 'Cosine taper SLL should be below -21 dB');
  assert.ok(gaussWin.peakSidelobeDb < cosWin.peakSidelobeDb);
});

test('T5 4pi solid angle conservation holds strictly across isotropic and narrow beams + Chu & Kirchhoff', () => {
  const iso = evaluateT5Balloon(180);
  assert.ok(Math.abs(iso.integralOver4Pi - 1.0) < 0.01);
  assert.ok(Math.abs(iso.peakDirectivityDbi) < 0.1);

  const pencil = evaluateT5Balloon(16);
  assert.ok(Math.abs(pencil.integralOver4Pi - 1.0) < 0.02);
  assert.ok(pencil.peakDirectivityDbi > 18);
  assert.ok(pencil.coveragePct < 2);

  const chuSmall = evaluateT5ChuAndNoise(0.25, 3.0);
  const chuLarge = evaluateT5ChuAndNoise(0.5, 3.0);
  assert.ok(chuLarge.maxFbwPct > chuSmall.maxFbwPct * 4.5, 'Doubling ka dramatically expands Chu BW');
  assert.ok(chuSmall.totalSnrDropDb > 6.0, '3 dB rain loss must cause >6 dB total SNR drop via Kirchhoff');
});

test('T6 Pareto frontier monotonically widens beam for lower SLL and peaks dish efficiency near -10.5 dB', () => {
  const sllLow = evaluateT6Pareto('array-sll', 15);
  const sllDeep = evaluateT6Pareto('array-sll', 40);
  assert.ok(sllDeep.currentPoint.y > sllLow.currentPoint.y, 'Lower SLL requires wider HPBW');

  const dishMid = evaluateT6Pareto('dish-taper', 10.5);
  const dishTooFlat = evaluateT6Pareto('dish-taper', 2.5);
  const dishTooSteep = evaluateT6Pareto('dish-taper', 21);
  const tot = (p: ReturnType<typeof evaluateT6Pareto>) =>
    (p.currentPoint.x * p.currentPoint.y) / 10000;
  assert.ok(tot(dishMid) > tot(dishTooFlat) && tot(dishMid) > tot(dishTooSteep));
});

test('T7 MIMO SVD rank collapses under high correlation and achieves ~4x DoF at rho=0', () => {
  const rich = evaluateT7MimoModes(0.0, 18);
  const los = evaluateT7MimoModes(0.995, 18);
  assert.ok(Math.abs(rich.effectiveRank - 4.0) < 0.05);
  assert.ok(los.effectiveRank < 1.15);
  assert.ok(rich.totalCapacityBpsHz > los.totalCapacityBpsHz * 1.85);

  const richHigh = evaluateT7MimoModes(0.0, 24);
  const losHigh = evaluateT7MimoModes(0.995, 24);
  assert.ok(richHigh.totalCapacityBpsHz > losHigh.totalCapacityBpsHz * 2.1);
});

test('T8 diversity collapses outage exponentially and Ruze loss spikes at high frequency', () => {
  const m1 = evaluateT8Diversity(1, 10, 7);
  const m4 = evaluateT8Diversity(4, 10, 7);
  assert.ok(m4.mrcOutagePct < m1.singleOutagePct / 500);

  const r10 = evaluateT8Ruze(0.5, 10);
  const r60 = evaluateT8Ruze(0.5, 60);
  assert.ok(r60.lossDb > r10.lossDb * 25, 'Ruze loss scales with f^2');
});
