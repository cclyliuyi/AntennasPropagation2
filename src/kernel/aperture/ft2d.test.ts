import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type ApertureConfig,
  apertureProbe,
  computeAperture2D,
  createEmptyBrush,
  reflectorS2Preset,
  s2Sampling,
} from './ft2d.ts';
import { illumEfficiency } from './reflector.ts';
import { linePatternClosedForm } from './line.ts';
import { C0 } from '../constants.ts';

const opening: ApertureConfig = {
  shape: 'rect', aLambda: 4, bLambda: 2, taper: 'uniform', edgeDb: -11,
  ringInnerRatio: .5, tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0,
  randomEpsLambda: 0, randomCorrLambda: .8, randomSeed: 42,
  blockageRatio: 0, strutWidthLambda: 0, obliquityOn: false,
};

function compute(patch: Partial<ApertureConfig> = {}) {
  const config = { ...opening, ...patch };
  return computeAperture2D({ ...config, ...s2Sampling(config) });
}

function near(actual: number, expected: number, tol: number) {
  assert.ok(Math.abs(actual - expected) <= tol, 'got ' + actual + ', expected ' + expected + ' ± ' + tol);
}

test('S2: doubling only height preserves the horizontal aperture and halves vertical width in v', () => {
  const before = compute();
  const after = compute({ bLambda: 4 });
  near(before.hpbwXDeg, after.hpbwXDeg, 1e-9);
  near(after.hpbwYDeg, after.hpbwXDeg, 1e-9);
  near(Math.sin(after.hpbwYDeg * Math.PI / 360) / Math.sin(before.hpbwYDeg * Math.PI / 360), .5, .0002);
  near(after.directivityDbi - before.directivityDbi, 10 * Math.log10(2), 1e-9);
  near(before.broadside.power, 1, 1e-12);
  near(after.broadside.power, 1, 1e-12);
});

test('S2: probe uses the actual transferred angle, including non-grid angles, for either opening illumination', () => {
  for (const taper of ['uniform', 'te10'] as const) {
    const result = compute({ taper });
    for (const u of [.125, .2175, .25, .375, -.4125]) {
      const value = apertureProbe(result, u, 0);
      const theory = linePatternClosedForm(taper === 'uniform' ? 'uniform' : 'cosine', 4 * u);
      near(Math.sqrt(value.power / result.broadside.power), theory, .0003);
    }
    const preview = result.previewUV!;
    const mid = (preview.size - 1) / 2;
    const sample = preview.db[mid * preview.size + mid + Math.round(.25 * mid / preview.range)];
    // The uniform aperture has a null at .25 between FFT bins. Cosine fills it.
    assert.ok(taper === 'uniform' ? sample < -38 : sample > -11);
  }
});

test('S2: a half-aperture phase step leaves amplitude untouched and moves power into two peaks', () => {
  const base = compute();
  const quarter = compute({ rightPhaseDeg: 90 });
  const flipped = compute({ rightPhaseDeg: 180 });
  near(quarter.broadside.power, .5, 1e-12);
  assert.ok(quarter.peakU < -.08 && quarter.peakU > -.1);
  assert.deepEqual(flipped.ampGrid, base.ampGrid);
  assert.equal(flipped.analytic, null);
  near(flipped.energySpatial, base.energySpatial, 1e-10);
  near(flipped.broadside.left.re, .5, 1e-12);
  near(flipped.broadside.right.re, -.5, 1e-12);
  near(flipped.broadside.power, 0, 1e-20);
  near(Math.abs(flipped.peakU), .1855, .001);
  near(flipped.peakV, 0, 1e-10);
  near(flipped.broadside.peakPower, .525, .001);
  for (const sign of [-1, 1]) {
    const side = apertureProbe(flipped, sign * flipped.peakU, 0);
    near(side.power, flipped.broadside.peakPower, 1e-6);
  }
  near(flipped.cutUMag[500], 0, 1e-10);
  near(flipped.cutVMag[500], 1, 1e-10);
  assert.notEqual(flipped.vCutAtU, 0);
});

test('S2: a clear brush after a painted run restores analytic checks and the exact opening null', () => {
  const brush = createEmptyBrush(64);
  brush.ampMul[32 * 64 + 30] = 0;
  const edited = computeAperture2D({ ...opening, ...s2Sampling(opening) }, brush, true);
  assert.equal(edited.analytic, null);
  assert.ok(apertureProbe(edited, .25, 0).power > 1e-8);
  const fresh = compute();
  assert.ok(fresh.analytic);
  near(apertureProbe(fresh, .25, 0).power, 0, 1e-20);
  // Shared FFT scratch space must not change a previous measurement.
  assert.ok(apertureProbe(edited, .25, 0).power > 1e-8);
});

test('S2: reflector import keeps S4 radial illumination, converts units and exposes preview limits', () => {
  const dish = { diameterM: .5, freqGhz: 12, fOverD: .4, n: 2, blockRatio: 0, epsMm: 0 };
  const cfg = reflectorS2Preset(dish);
  const aligned = compute(cfg);
  near(cfg.aLambda, .5 * 12e9 / C0, 1e-12);
  near(aligned.etaT, illumEfficiency(2, .4), .0002);
  assert.equal(aligned.analytic, null);
  const imperfect = reflectorS2Preset({ ...dish, blockRatio: .1, epsMm: .7 });
  near(imperfect.randomEpsLambda, .7e-3 * 12e9 / C0, 1e-12);
  near(imperfect.blockageRatio, .1, 1e-12);
  assert.ok(compute(imperfect).broadside.power < aligned.broadside.power);
  const huge = reflectorS2Preset({ ...dish, blockRatio: .5, epsMm: 8, diameterM: 10 });
  assert.equal(huge.aLambda, 28);
  assert.equal(huge.bLambda, 28);
  assert.equal(huge.randomEpsLambda, .2);
  assert.equal(huge.blockageRatio, .45);
  assert.ok(huge.reflectorFeed!.sourceDiameterLambda > 400);
  const { widthLambda, ns } = s2Sampling(huge);
  assert.ok(widthLambda / ns < .5);
});

test('S2: original 10λ numerical reference cases still pass on the interactive grid', () => {
  for (const patch of [
    { shape: 'rect', taper: 'uniform' },
    { shape: 'rect', taper: 'te10' },
    { shape: 'circle', taper: 'uniform' },
    { shape: 'circle', taper: 'parabolic1' },
    { shape: 'circle', taper: 'pedestal' },
  ] as const) {
    const result = compute({ ...patch, aLambda: 10, bLambda: 5 });
    assert.ok(result.analytic);
    near(result.hpbwXDeg / result.analytic.hpbwXDeg, 1, .005);
    near(result.sllXDb, result.analytic.sllXDb, .1);
    if (patch.taper === 'pedestal') {
      assert.ok(result.sllXDb <= -22 && result.etaT >= .9);
    }
  }
});
