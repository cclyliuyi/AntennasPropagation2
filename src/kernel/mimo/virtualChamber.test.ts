import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIRTUAL_AUT_SPECS,
  computePolarizationMismatchDeg,
  computeProgressiveNearFieldScan,
  evaluateSweepSampleAt,
  polarizationCouplingDb,
  simulatePlanarNfFf,
  simulateVirtualFarFieldSweep,
} from './index.ts';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';

test('polarizationCouplingDb gives 0 dB at 0°, ~-3 dB at 45°, and exact -XPD at 90°', () => {
  assert.ok(Math.abs(polarizationCouplingDb(0, 30) - 0) < 1e-6);
  assert.ok(Math.abs(polarizationCouplingDb(45, 34) - (-3.01)) < 0.03);
  assert.ok(Math.abs(polarizationCouplingDb(90, 28) - (-28)) < 1e-6);
  assert.ok(Number.isFinite(polarizationCouplingDb(90, 35)));
});

test('computePolarizationMismatchDeg handles co-pol and cross-pol for both H-plane (0°) and E-plane (90°)', () => {
  assert.equal(computePolarizationMismatchDeg(0, 0), 0);
  assert.equal(computePolarizationMismatchDeg(90, 90), 0);
  assert.equal(computePolarizationMismatchDeg(90, 0), 90);
  assert.equal(computePolarizationMismatchDeg(0, 90), 90);
  assert.equal(computePolarizationMismatchDeg(45, 0), 45);
  assert.equal(computePolarizationMismatchDeg(45, 90), 45);
});

test('simulateVirtualFarFieldSweep produces valid 721-sample (-180°..+180°) patterns for all 4 AUTs in H and E planes', () => {
  for (const spec of VIRTUAL_AUT_SPECS) {
    for (const cutPlane of ['H', 'E'] as const) {
      const res = simulateVirtualFarFieldSweep({
        autId: spec.id,
        cutPlane,
        freqGhz: spec.defaultFreqGhz,
        daM: spec.defaultDaM,
        rangeM: 6,
        reflDb: -45,
        polMismatchDeg: 0,
      });
      assert.equal(res.anglesDeg.length, 721);
      assert.equal(res.anglesDeg[0], -180);
      assert.equal(res.anglesDeg[res.anglesDeg.length - 1], 180);
      assert.equal(res.measuredPolarizedDb.length, 721);
      assert.ok(res.measuredPolarizedDb.every((v) => Number.isFinite(v)));
      assert.ok(res.ffDistM > 0);
    }
  }
});

test('half-wave dipole H-plane (vertical) is omnidirectional circle (0 dB), while E-plane (horizontal) is figure-8 with ±90° nulls', () => {
  const hPlane = simulateVirtualFarFieldSweep({
    autId: 'dipole',
    cutPlane: 'H',
    freqGhz: 1.0,
    daM: 0.15,
    rangeM: 5,
    reflDb: -80,
    polMismatchDeg: 0,
  });
  const ePlaneCo = simulateVirtualFarFieldSweep({
    autId: 'dipole',
    cutPlane: 'E',
    freqGhz: 1.0,
    daM: 0.15,
    rangeM: 5,
    reflDb: -80,
    polMismatchDeg: 0,
  });
  const ePlaneCross = simulateVirtualFarFieldSweep({
    autId: 'dipole',
    cutPlane: 'E',
    freqGhz: 1.0,
    daM: 0.15,
    rangeM: 5,
    reflDb: -80,
    polMismatchDeg: 90,
  });

  // H-plane must be a full 0 dB circle around 360°
  for (const ang of [-180, -90, 0, 90, 180]) {
    const s = evaluateSweepSampleAt(hPlane, ang);
    assert.ok(Math.abs(s.trueFarFieldDb) < 0.05, `H-plane true FF at ${ang}° should be 0 dB`);
    assert.ok(Math.abs(s.measuredDb) < 0.25, `H-plane measured at ${ang}° should stay near 0 dB`);
  }

  // E-plane must be figure-8: 0 dB at 0° and ±180°, deep nulls at ±90°
  assert.ok(Math.abs(evaluateSweepSampleAt(ePlaneCo, 0).trueFarFieldDb) < 0.05);
  assert.ok(Math.abs(evaluateSweepSampleAt(ePlaneCo, 180).trueFarFieldDb) < 0.05);
  assert.ok(Math.abs(evaluateSweepSampleAt(ePlaneCo, -180).trueFarFieldDb) < 0.05);
  assert.ok(evaluateSweepSampleAt(ePlaneCo, 90).trueFarFieldDb < -50, 'E-plane null at +90°');
  assert.ok(evaluateSweepSampleAt(ePlaneCo, -90).trueFarFieldDb < -50, 'E-plane null at -90°');

  // Cross-pol drops received power by ~XPD
  const co0 = evaluateSweepSampleAt(ePlaneCo, 0);
  const cross0 = evaluateSweepSampleAt(ePlaneCross, 0);
  assert.ok(co0.measuredDb - cross0.measuredDb > 25, 'cross-pol should drop by ~XPD');
});

test('directional horn and 8-element array exhibit distinct E vs H cuts and realistic rear backlobes at ±180°', () => {
  const hornH = simulateVirtualFarFieldSweep({
    autId: 'horn20',
    cutPlane: 'H',
    freqGhz: 10,
    daM: 0.16,
    rangeM: 8,
    reflDb: -60,
    polMismatchDeg: 0,
  });
  const hornE = simulateVirtualFarFieldSweep({
    autId: 'horn20',
    cutPlane: 'E',
    freqGhz: 10,
    daM: 0.16,
    rangeM: 8,
    reflDb: -60,
    polMismatchDeg: 0,
  });
  assert.ok(evaluateSweepSampleAt(hornH, 180).trueFarFieldDb < -25, 'horn rear backlobe at 180°');
  assert.ok(hornE.firstSllLevelDb > hornH.firstSllLevelDb + 4, 'horn E-plane has higher first sidelobe than H-plane');

  const ulaH = simulateVirtualFarFieldSweep({
    autId: 'patch_ula8',
    cutPlane: 'H',
    freqGhz: 10,
    daM: 0.30,
    rangeM: 12,
    reflDb: -60,
    polMismatchDeg: 0,
  });
  const ulaE = simulateVirtualFarFieldSweep({
    autId: 'patch_ula8',
    cutPlane: 'E',
    freqGhz: 10,
    daM: 0.30,
    rangeM: 12,
    reflDb: -60,
    polMismatchDeg: 0,
  });
  // At 20° off boresight, the 8-element H-plane beam has already dropped deeply while single-patch E-plane stays broad
  assert.ok(
    evaluateSweepSampleAt(ulaE, 20).trueFarFieldDb > evaluateSweepSampleAt(ulaH, 20).trueFarFieldDb + 8,
    'patch ULA E-plane (element cut) should be much broader than H-plane (8-element array cut)',
  );
});

test('finite-range distortion degrades broadside gain when R << 2D²/λ', () => {
  const near = simulateVirtualFarFieldSweep({
    autId: 'patch_ula8',
    cutPlane: 'H',
    freqGhz: 10,
    daM: 0.3,
    rangeM: 1.5, // 0.25 * Rff
    reflDb: -80,
    polMismatchDeg: 0,
  });
  const far = simulateVirtualFarFieldSweep({
    autId: 'patch_ula8',
    cutPlane: 'H',
    freqGhz: 10,
    daM: 0.3,
    rangeM: 18, // 3 * Rff
    reflDb: -80,
    polMismatchDeg: 0,
  });
  assert.ok(near.gainBias2dSquareDb > far.gainBias2dSquareDb + 0.5);
  assert.ok(near.edgePhaseDeg > 80);
});

test('8.4 scan replay, readings and FFT use the same measured lattice before windowing', () => {
  const preset = { daLambda: 6, probeDistLambda: 4, scanLambda: 26 };
  const coarse = simulatePlanarNfFf({ ...preset, spacingLambda: 1 });
  const fine = simulatePlanarNfFf({ ...preset, spacingLambda: .5 });
  const windowed = simulatePlanarNfFf({ ...preset, spacingLambda: .5, edgeWindow: true });
  const smaller = simulatePlanarNfFf({ ...preset, scanLambda: 10, spacingLambda: .5 });
  assert.deepEqual(fine.nfAmp, windowed.nfAmp);
  assert.deepEqual(fine.nfPhaseRad, windowed.nfPhaseRad);
  assert.equal(coarse.validAngleDeg, fine.validAngleDeg);
  assert.ok(smaller.validAngleDeg < fine.validAngleDeg);
  assert.ok(coarse.maxDevInValidAngleDb > fine.maxDevInValidAngleDb);
  for (const [scan, n] of [[coarse, 27], [fine, 53], [smaller, 21]] as const) {
    assert.equal(scan.samplePointsPerAxis, n);
    assert.equal(scan.nfMapSize, n);
    const replay = computeProgressiveNearFieldScan(scan, .5);
    assert.equal(replay.totalCells, n * n);
    assert.equal(replay.probeGridX, (n - 1) / 2);
    assert.equal(replay.probeGridY, (n - 1) / 2);
    assert.equal(replay.probeAmp, scan.nfAmp[(n * n - 1) / 2]);
  }
  // A denser grid preserves the old sample locations and their complex readings.
  for (let y = 0; y < 27; y++) for (let x = 0; x < 27; x++) {
    const i = y * 27 + x;
    const j = y * 2 * 53 + x * 2;
    assert.equal(coarse.nfAmp[i], fine.nfAmp[j]);
    assert.equal(coarse.nfPhaseRad[i], fine.nfPhaseRad[j]);
  }
});

test('computeProgressiveNearFieldScan traverses serpentine grid within bounds', () => {
  const sim = simulatePlanarNfFf({
    autPreset: 'uniform_sq',
    daLambda: 6,
    probeDistLambda: 3,
    scanLambda: 18,
    spacingLambda: 0.5,
  });
  const start = computeProgressiveNearFieldScan(sim, 0);
  const mid = computeProgressiveNearFieldScan(sim, 0.5);
  const end = computeProgressiveNearFieldScan(sim, 1.0);

  assert.equal(start.scannedCells, 1);
  assert.equal(mid.scannedCells, Math.round(0.5 * sim.nfMapSize * sim.nfMapSize));
  assert.equal(end.scannedCells, sim.nfMapSize * sim.nfMapSize);
  assert.ok(mid.probeNormX >= -1 && mid.probeNormX <= 1);
  assert.ok(mid.probeNormY >= -1 && mid.probeNormY <= 1);

  const co = computeProgressiveNearFieldScan(sim, 0.5, false);
  const cross = computeProgressiveNearFieldScan(sim, 0.5, true);
  assert.ok(cross.probeAmpDb < co.probeAmpDb - 15);
});

test('Chapter 3 catalog title is renamed to 电参数 with zero 度量衡 remaining', () => {
  const ch03 = BOOK_CHAPTERS.find((c) => c.id === 3);
  assert.ok(ch03);
  assert.equal(ch03.title, '天线的电参数');
  const serialized = JSON.stringify(BOOK_CHAPTERS);
  assert.equal(serialized.includes('度量衡'), false);
});
