import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runArrayInversionComparison,
  solveComplexLinearSystem,
} from './aiPhysics/arrayInversion';

test('complex linear system solver achieves Float64 precision', () => {
  const M = [
    [
      { re: 3, im: 1 },
      { re: -1, im: 2 },
    ],
    [
      { re: 1, im: -2 },
      { re: 4, im: 0 },
    ],
  ];
  const xTrue = [
    { re: 1.5, im: -0.5 },
    { re: -0.25, im: 2.0 },
  ];
  const b = M.map((row) =>
    row.reduce(
      (acc, val, j) => ({
        re: acc.re + val.re * xTrue[j].re - val.im * xTrue[j].im,
        im: acc.im + val.re * xTrue[j].im + val.im * xTrue[j].re,
      }),
      { re: 0, im: 0 }
    )
  );

  const xSol = solveComplexLinearSystem(M, b);
  for (let i = 0; i < xTrue.length; i++) {
    assert.ok(Math.abs(xSol[i].re - xTrue[i].re) < 1e-12);
    assert.ok(Math.abs(xSol[i].im - xTrue[i].im) < 1e-12);
  }
});

test('T2.1 Golden Benchmark #1: noiseless full-rank physics-guided inversion achieves < 1e-8 error', () => {
  const res = runArrayInversionComparison({
    nElements: 8,
    dLambda: 0.5,
    sampleCount: 16,
    obsHalfAngleDeg: 45,
    snrDb: Number.POSITIVE_INFINITY,
    log10LambdaReg: -10,
  });

  assert.ok(
    res.physicsMetrics.extrapRmse < 1e-8,
    `Expected extrapRmse < 1e-8, got ${res.physicsMetrics.extrapRmse}`
  );
  assert.ok(
    res.weightRelError < 1e-8,
    `Expected weightRelError < 1e-8, got ${res.weightRelError}`
  );
  assert.ok(
    Math.abs(res.physicsMetrics.powerRatio - 1) < 1e-6,
    `Expected exact power conservation, got ratio ${res.physicsMetrics.powerRatio}`
  );
});

test('T2.1 Golden Benchmark #2: narrow-angle noisy extrapolation shows >= 60% RMSE reduction & power conservation', () => {
  const res = runArrayInversionComparison({
    nElements: 8,
    dLambda: 0.5,
    sampleCount: 12,
    obsHalfAngleDeg: 30,
    snrDb: 20,
    log10LambdaReg: -2,
  });

  assert.ok(
    res.extrapRmseReductionPct >= 60,
    `Expected >= 60% extrap RMSE reduction, got ${res.extrapRmseReductionPct.toFixed(2)}% (phys=${res.physicsMetrics.extrapRmse}, bb=${res.blackBoxMetrics.extrapRmse})`
  );
  assert.ok(
    Math.abs(res.physicsMetrics.powerRatio - 1) < 0.15,
    `Expected physics-guided power deviation < 15%, got ratio ${res.physicsMetrics.powerRatio}`
  );
  assert.equal(
    res.blackBoxMetrics.hasViolation,
    true,
    'Expected unconstrained black-box surrogate to violate physical power/peak bounds in narrow-angle extrapolation'
  );
  assert.equal(
    res.physicsMetrics.hasViolation,
    false,
    'Expected physics-guided inversion to respect physical conservation bounds'
  );
});

test('T2.1 stability across parameter sweep: zero NaN or Infinity', () => {
  const cases = [
    { sampleCount: 6, obsHalfAngleDeg: 20, snrDb: 5, log10LambdaReg: -5 },
    { sampleCount: 24, obsHalfAngleDeg: 70, snrDb: 40, log10LambdaReg: 0 },
    { sampleCount: 12, obsHalfAngleDeg: 35, snrDb: 15, log10LambdaReg: -3 },
  ];
  for (const cfg of cases) {
    const res = runArrayInversionComparison(cfg);
    assert.ok(Number.isFinite(res.physicsMetrics.extrapRmse));
    assert.ok(Number.isFinite(res.blackBoxMetrics.extrapRmse));
    assert.ok(Number.isFinite(res.physicsMetrics.powerRatio));
    for (const pt of res.curve) {
      assert.ok(Number.isFinite(pt.trueDb));
      assert.ok(Number.isFinite(pt.physDb));
      assert.ok(Number.isFinite(pt.bbDb));
    }
  }
});
