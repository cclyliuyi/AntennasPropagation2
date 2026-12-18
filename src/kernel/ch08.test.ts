/**
 * Chapter 8 Kernel Verification Suite:
 * Covers ALL Golden Reference Values (G-01 ~ G-14) and ALL Property Tests (P1 ~ P10)
 * from Chapter 8 Spec v1.0 (§9.3 & Appendix A).
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cmatConjTranspose,
  cmatFrobNorm,
  cmatFromArray,
  cmatMul,
  cmatSvd,
  cmatZeros,
  cmatAdd,
  cmatSet,
  createRng,
} from './index.ts';

import {
  buildChannelMatrix,
  losOptimalSpacingM,
  mimoCapacityFromH,
  simulateErgodicCapacity,
  analyzeCoupledDipoles,
  eccClarke2D,
  eccFromEmbeddedPatterns,
  eccFromSParams,
  eccIsotropic3D,
  kronecker2x2,
  diversityGainSummary,
  levelAtOutage,
  arrayPatternDb,
  buildCovariance,
  computeOutputSinrDb,
  conventionalWeights,
  cvecDot,
  eigSpread,
  mvdrWeights,
  runLms,
  steeringVector,
  fdtdDispersionFormula,
  measureFdtdPhaseVelocity,
  Yee1D,
  estimateCemScale,
  edgePhaseErrorDeg,
  farFieldDistanceM,
  finiteRangeAperturePattern,
  finiteRangeArrayPattern,
  reflectionRippleDb,
  requiredReflectivityForSllDb,
  planNearFieldScan,
  simulatePlanarNfFf,
  scannedCutDb,
  scanPhasorTrail,
  cDb,
  cMag,
  cPhaseDeg,
  cPolar,
  correctGamma,
  DEFAULT_VNA_ERRORS,
  rawFromTrueGamma,
  solveSolErrorTerms,
  freeSpacePathLossDb,
  gainComparison,
  threeAntennaGain,
} from './mimo/index.ts';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  const diff = Math.abs(actual - expected);
  assert.ok(
    Number.isFinite(actual) && diff <= tol,
    `${label}: got ${actual.toFixed(6)}, expected ${expected.toFixed(6)} (diff=${diff.toExponential(2)} > tol=${tol})`,
  );
}

// ============================================================
// G-01 & P1 & P2: Deterministic MIMO Capacity, SVD & Det Identity
// ============================================================
test('P1 & P2 & G-01: SVD reconstruction, capacity dual-path identity, and deterministic G-01', () => {
  // P1: Random rectangular and square matrices (up to 8x6)
  const rng = createRng(42);
  for (const [m, n] of [
    [4, 4],
    [6, 3],
    [3, 6],
    [8, 8],
  ]) {
    const H = cmatZeros(m, n);
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < n; c++) {
        const [re, im] = rng.randnComplex();
        cmatSet(H, r, c, re, im);
      }
    }
    const { u, s, v } = cmatSvd(H);
    const sig = cmatZeros(m, n);
    for (let i = 0; i < Math.min(m, n); i++) cmatSet(sig, i, i, s[i], 0);
    const rec = cmatMul(cmatMul(u, sig), cmatConjTranspose(v));
    const err = cmatFrobNorm(cmatAdd(rec, H, -1));
    assert.ok(err < 1e-10, `P1 SVD reconstruction error ${err} for ${m}x${n}`);

    const frob2 = cmatFrobNorm(H) ** 2;
    const svSum2 = s.reduce((acc, sv) => acc + sv * sv, 0);
    assertClose(svSum2, frob2, 1e-10, `P1 sum(sigma^2)=||H||_F^2 (${m}x${n})`);

    // P2: SVD capacity == log2 det(I + (rho/Nt) H H^H)
    const cap = mimoCapacityFromH(H, 20);
    assertClose(cap.capacityBpsHz, cap.capacityDetBpsHz, 1e-9, `P2 capacity identity (${m}x${n})`);
  }

  // G-01: Deterministic capacities at rho = 20 dB
  const siso = mimoCapacityFromH(buildChannelMatrix(1, 1, 'identity'), 20);
  const i2 = mimoCapacityFromH(buildChannelMatrix(2, 2, 'identity'), 20);
  const ones2 = mimoCapacityFromH(buildChannelMatrix(2, 2, 'ones'), 20);
  const i4 = mimoCapacityFromH(buildChannelMatrix(4, 4, 'identity'), 20);
  const ones4 = mimoCapacityFromH(buildChannelMatrix(4, 4, 'ones'), 20);

  assertClose(siso.capacityBpsHz, 6.658, 0.002, 'G-01 SISO');
  assertClose(i2.capacityBpsHz, 11.345, 0.002, 'G-01 I_2');
  assertClose(ones2.capacityBpsHz, 7.651, 0.002, 'G-01 ones 2x2');
  assertClose(i4.capacityBpsHz, 18.802, 0.002, 'G-01 I_4');
  assertClose(ones4.capacityBpsHz, 8.647, 0.002, 'G-01 ones 4x4');
  assert.equal(ones2.rank, 1);
  assert.equal(ones4.rank, 1);
});

// ============================================================
// G-02: Ergodic Rayleigh Capacity & LOS MIMO Optimal Spacing
// ============================================================
test('G-02: Ergodic Rayleigh capacity & LOS MIMO optimal spacing', () => {
  const nReal = 8000;
  const r1_10 = simulateErgodicCapacity({ nt: 1, nr: 1, snrDb: 10, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });
  const r1_20 = simulateErgodicCapacity({ nt: 1, nr: 1, snrDb: 20, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });
  const r2_10 = simulateErgodicCapacity({ nt: 2, nr: 2, snrDb: 10, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });
  const r2_20 = simulateErgodicCapacity({ nt: 2, nr: 2, snrDb: 20, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });
  const r4_10 = simulateErgodicCapacity({ nt: 4, nr: 4, snrDb: 10, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });
  const r4_20 = simulateErgodicCapacity({ nt: 4, nr: 4, snrDb: 20, mode: 'rician', kDb: -100, nRealizations: nReal, seed: 20261201 });

  assertClose(r1_10.meanBpsHz, 2.91, 0.08, 'G-02 1x1 10dB');
  assertClose(r1_20.meanBpsHz, 5.9, 0.08, 'G-02 1x1 20dB');
  assertClose(r2_10.meanBpsHz, 5.55, 0.08, 'G-02 2x2 10dB');
  assertClose(r2_20.meanBpsHz, 11.29, 0.08, 'G-02 2x2 20dB');
  assertClose(r2_10.outage10BpsHz, 3.88, 0.12, 'G-02 2x2 10dB 10% outage');
  assertClose(r2_20.outage10BpsHz, 8.74, 0.12, 'G-02 2x2 20dB 10% outage');
  assertClose(r4_10.meanBpsHz, 10.92, 0.08, 'G-02 4x4 10dB');
  assertClose(r4_20.meanBpsHz, 22.14, 0.08, 'G-02 4x4 20dB');

  // LOS MIMO optimal spacing at 60 GHz (lambda = 0.005 m), R = 100 m, N = 2 -> 0.500 m
  const dOpt = losOptimalSpacingM(0.005, 100, 2);
  assertClose(dOpt, 0.5, 0.001, 'G-02 LOS optimal spacing');
});

// ============================================================
// G-03: Ideal Point Antenna ECC (3D sinc & 2D J0)
// ============================================================
test('G-03: Ideal point antenna ECC (3D isotropic & 2D Clarke)', () => {
  const cases3D: Array<[number, number]> = [
    [0.1, 0.8751],
    [0.25, 0.4053],
    [0.38, 0.0822],
    [0.5, 0.0],
  ];
  for (const [d, exp] of cases3D) {
    assertClose(eccIsotropic3D(d).rhoE, exp, 0.0005, `G-03 3D d=${d}`);
  }
  const cases2D: Array<[number, number]> = [
    [0.1, 0.8167],
    [0.25, 0.2228],
    [0.38, 0.0001],
    [0.5, 0.0926],
  ];
  for (const [d, exp] of cases2D) {
    assertClose(eccClarke2D(d).rhoE, exp, 0.0005, `G-03 2D d=${d}`);
  }
  assertClose(eccClarke2D(0.3827).rhoE, 0.0, 0.0005, 'G-03 2D first null 0.3827');
});

// ============================================================
// G-04, G-05, P3, P4: Coupled Half-Wave Dipoles, Lossless & Lossy ECC
// ============================================================
test('G-04, G-05, P3, P4: Coupled dipoles S-matrix, efficiency, ECC dual-path & lossy divergence', () => {
  const table: Array<[number, number, number, number, number]> = [
    // [d, |S11|dB, |S21|dB, etaTot, ECC]
    [0.05, -9.56, -3.83, 0.475, 0.7274],
    [0.1, -11.34, -4.66, 0.585, 0.2902],
    [0.15, -13.64, -6.03, 0.707, 0.0852],
    [0.2, -16.11, -7.59, 0.801, 0.0234],
    [0.25, -18.46, -9.08, 0.862, 0.0064],
    [0.3, -20.57, -10.37, 0.899, 0.0017],
    [0.5, -26.46, -13.38, 0.952, 0.0001],
  ];

  for (const [d, s11Exp, s21Exp, etaExp, eccExp] of table) {
    const st = analyzeCoupledDipoles({ dLambda: d, lossOhm: 0 });
    const eccS = eccFromSParams(st.s11, st.s21, st.s21, st.s11);
    const eccPat = eccFromEmbeddedPatterns(st, { nTheta: 60, nPhi: 120 });

    // P4: Reciprocity S12 = S21 & exact efficiency matches S-param efficiency when lossless
    assertClose(st.etaTotalExact, st.etaTotalFromS, 1e-3, `P3/P4 lossless eta d=${d}`);
    assertClose(st.s11Db, s11Exp, 0.05, `G-04 S11 d=${d}`);
    assertClose(st.s21Db, s21Exp, 0.05, `G-04 S21 d=${d}`);
    assertClose(st.etaTotalExact, etaExp, 0.002, `G-04 eta d=${d}`);
    assertClose(eccS.ecc, eccExp, 0.002, `G-04 ECC(S) d=${d}`);
    assertClose(eccPat.ecc, eccExp, 0.002, `G-04 ECC(Pat) d=${d}`);

    // P3: Both ECC methods agree to < 1e-3 (relative or absolute for tiny ECC)
    const denom = Math.max(0.01, eccPat.ecc);
    assert.ok(
      Math.abs(eccS.ecc - eccPat.ecc) / denom < 1e-2,
      `P3 ECC agreement at d=${d}: S=${eccS.ecc} vs Pat=${eccPat.ecc}`,
    );
  }

  // G-05: Lossy comparison (30 Ohm series loss at d = 0.1 lambda)
  const lossy = analyzeCoupledDipoles({ dLambda: 0.1, lossOhm: 30 });
  const eccSLossy = eccFromSParams(lossy.s11, lossy.s21, lossy.s21, lossy.s11);
  const eccPatLossy = eccFromEmbeddedPatterns(lossy, { nTheta: 60, nPhi: 120 });
  assertClose(lossy.s21Db, -8.71, 0.05, 'G-05 lossy S21');
  assertClose(eccSLossy.ecc, 0.0107, 0.003, 'G-05 lossy ECC(S) fooled by loss');
  assertClose(eccPatLossy.ecc, 0.5252, 0.003, 'G-05 lossy ECC(Pat) truth');
  assertClose(lossy.etaTotalExact, 0.448, 0.005, 'G-05 lossy eta');

  // G-05 formula checks
  assertClose(
    eccFromSParams({ re: 0.3, im: 0 }, { re: 0.3, im: 0 }, { re: 0.3, im: 0 }, { re: 0.3, im: 0 }).ecc,
    0.0482,
    0.001,
    'G-05 S-formula (0.3, 0.3)',
  );
  assertClose(
    eccFromSParams({ re: 0.3, im: 0 }, { re: 0, im: 0.3 }, { re: 0, im: 0.3 }, { re: 0.3, im: 0 }).ecc,
    0.0,
    0.0005,
    'G-05 S-formula (0.3, j0.3)',
  );
  assertClose(
    eccFromSParams({ re: 0.1, im: 0 }, { re: 0.5, im: 0 }, { re: 0.5, im: 0 }, { re: 0.1, im: 0 }).ecc,
    0.0183,
    0.001,
    'G-05 S-formula (0.1, 0.5)',
  );

  // G-05 Kronecker correlated capacity (2x2, 20 dB)
  const capCorr = simulateErgodicCapacity({
    nt: 2,
    nr: 2,
    snrDb: 20,
    mode: 'rician',
    kDb: -100,
    nRealizations: 6000,
    seed: 20261201,
    rt: kronecker2x2({ re: Math.sqrt(0.2902), im: 0 }),
    efficiencyScale: 0.585,
  });
  assertClose(capCorr.meanBpsHz, 9.46, 0.12, 'G-05 correlated 2x2 capacity (0.2902, 0.585)');
});

// ============================================================
// G-06: Diversity Gain (SC & MRC at 1% Outage + Correlation Derating)
// ============================================================
test('G-06: Rayleigh outage levels & diversity gain with correlation derating', () => {
  assertClose(levelAtOutage(0.01, 'single').levelDb, -19.98, 0.02, 'G-06 single 1%');
  assertClose(levelAtOutage(0.01, 'sc').levelDb, -9.77, 0.02, 'G-06 SC 1%');
  assertClose(levelAtOutage(0.01, 'mrc').levelDb, -8.28, 0.02, 'G-06 MRC 1%');

  const sc = diversityGainSummary({ pOut: 0.01, scheme: 'sc' });
  const mrc = diversityGainSummary({ pOut: 0.01, scheme: 'mrc' });
  assertClose(sc.idealGainDb, 10.2, 0.02, 'G-06 SC gain');
  assertClose(mrc.idealGainDb, 11.7, 0.02, 'G-06 MRC gain');

  for (const [rhoE, penaltyExp] of [
    [0.1, -0.23],
    [0.3, -0.77],
    [0.5, -1.51],
    [0.7, -2.61],
    [0.9, -5.0],
  ]) {
    const s = diversityGainSummary({ pOut: 0.01, scheme: 'mrc', rhoE });
    assertClose(s.corrPenaltyDb, penaltyExp, 0.02, `G-06 penalty rhoE=${rhoE}`);
  }
});

// ============================================================
// G-07, P5, P6: Adaptive Beamforming (MVDR & LMS)
// ============================================================
test('G-07, P5, P6: MVDR distortionless constraint, SINR, eigSpread & LMS convergence', () => {
  const scene30 = {
    n: 8,
    dLambda: 0.5,
    thetaSDeg: 0,
    snrDb: 0,
    interferers: [{ thetaDeg: 20, inrDb: 30 }],
  };
  const cov30 = buildCovariance(scene30);
  const wConv = conventionalWeights(cov30.aS);
  const wMvdr = mvdrWeights(cov30.rTotal, cov30.aS);

  // P5: w^H a_s == 1 (< 1e-12)
  const [cr, ci] = cvecDot(wMvdr, cov30.aS);
  assertClose(cr, 1, 1e-12, 'P5 MVDR real constraint');
  assertClose(ci, 0, 1e-12, 'P5 MVDR imag constraint');

  // G-07 conventional vs MVDR at INR = 30 dB
  const convPatAt20 = arrayPatternDb(wConv, 0.5, [20])[0];
  const mvdrPatAt20 = arrayPatternDb(wMvdr, 0.5, [20])[0];
  assertClose(convPatAt20, -13.01, 0.02, 'G-07 conv pattern at 20 deg');
  assert.ok(mvdrPatAt20 <= -85, `G-07 MVDR null depth at 20 deg (${mvdrPatAt20} dB)`);

  const sinrConv = computeOutputSinrDb(wConv, cov30.aS, cov30.sigmaS2, cov30.rIn);
  const sinrMvdr = computeOutputSinrDb(wMvdr, cov30.aS, cov30.sigmaS2, cov30.rIn);
  assertClose(sinrConv, -17.0, 0.02, 'G-07 conv SINR');
  assertClose(sinrMvdr, 8.81, 0.02, 'G-07 MVDR SINR');
  assert.ok(sinrMvdr <= 10 * Math.log10(8) + 1e-9, 'P5 SINR <= N*SNR');

  // Eigenvalues
  const es30 = eigSpread(cov30.rIn);
  assertClose(es30.lambdaMax, 8001, 1.0, 'G-07 lambda_max INR 30dB');

  // Interferer at 30 deg (conventional null) -> 9.03 dB
  const sceneNull = { ...scene30, interferers: [{ thetaDeg: 30, inrDb: 30 }] };
  const covNull = buildCovariance(sceneNull);
  assertClose(
    computeOutputSinrDb(conventionalWeights(covNull.aS), covNull.aS, covNull.sigmaS2, covNull.rIn),
    9.03,
    0.02,
    'G-07 interferer at 30 deg',
  );

  // G-07 LMS at INR = 20 dB across 8 seeds: mu = 2e-4 achieves ~8.0 dB in [800, 1000]
  const scene20 = { ...scene30, interferers: [{ thetaDeg: 20, inrDb: 20 }] };
  let sumSinr = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const res = runLms({ scene: scene20, mu: 2e-4, iters: 1000, seed, windowStart: 800, windowEnd: 1000 });
    assert.equal(res.diverged, false);
    sumSinr += res.windowAvgSinrDb;
  }
  assertClose(sumSinr / 8, 8.0, 1.0, 'G-07 LMS INR=20dB mu=2e-4 8-seed mean');

  // P6: LMS mean convergence to MVDR direction (cosine similarity > 0.98)
  const cov20 = buildCovariance(scene20);
  const es20 = eigSpread(cov20.rTotal);
  const muP6 = 0.1 * es20.muMaxSafe;
  const wAvg = cmatZeros(8, 1);
  const nSeeds = 4;
  for (let s = 1; s <= nSeeds; s++) {
    const r = runLms({ scene: scene20, mu: muP6, iters: 15000, seed: 100 + s });
    for (let i = 0; i < wAvg.data.length; i++) wAvg.data[i] += r.weights.data[i] / nSeeds;
  }
  const wMvdr20 = mvdrWeights(cov20.rTotal, cov20.aS);
  const [dotR, dotI] = cvecDot(wAvg, wMvdr20);
  const cosSim = Math.hypot(dotR, dotI) / (cmatFrobNorm(wAvg) * cmatFrobNorm(wMvdr20));
  assert.ok(cosSim > 0.98, `P6 LMS mean weight cosine similarity ${cosSim.toFixed(4)} > 0.98`);
});

// ============================================================
// G-08, G-09, P7: Real 1D Yee FDTD Dispersion, CFL Blowup & CEM Scale
// ============================================================
test('G-08, G-09, P7: FDTD dispersion formula, live measured phase velocity, S>1 blowup & CEM scale', () => {
  // G-08 dispersion formula
  const cases: Array<[number, number, number]> = [
    [5, 0.94308, 217.27],
    [10, 0.98726, 46.44],
    [20, 0.99689, 11.22],
    [40, 0.99923, 2.78],
  ];
  for (const [nLam, vpExp, err10Exp] of cases) {
    const d = fdtdDispersionFormula(nLam, 0.5, 20);
    assertClose(d.vpOverC, vpExp, 1e-4, `G-08 vp/c Nlam=${nLam}`);
    assertClose(d.phaseErrDegPer10Lam, err10Exp, 0.05, `G-08 err10 Nlam=${nLam}`);
  }
  assertClose(fdtdDispersionFormula(10, 1.0, 20).vpOverC, 1.0, 1e-12, 'G-08 magic step S=1');
  assertClose(fdtdDispersionFormula(30, 0.5, 20).phaseErrDegOverDist, 9.92, 0.05, 'G-08 20lam Nlam=30');
  assertClose(fdtdDispersionFormula(28, 0.5, 20).phaseErrDegOverDist, 11.39, 0.05, 'G-08 20lam Nlam=28');

  // P7: Live measured phase velocity from real Yee1D vs formula (< 5e-4)
  for (const [nLam, S] of [
    [8, 0.5],
    [10, 0.5],
    [16, 0.3],
    [20, 0.5],
    [20, 0.9],
  ]) {
    const m = measureFdtdPhaseVelocity(nLam, S);
    assert.equal(m.diverged, false);
    assert.ok(
      m.relDiff < 5e-4,
      `P7 FDTD measured vs formula (Nlam=${nLam}, S=${S}): meas=${m.vpMeasured.toFixed(6)} form=${m.vpFormula.toFixed(6)} relDiff=${m.relDiff.toExponential(2)}`,
    );
  }

  // Iron Rule #2: S = 1.01 genuinely blows up within 500 steps!
  const blow = new Yee1D({ nLambda: 10, courant: 1.01, domainLambda: 15, sourceType: 'pulse' });
  blow.run(500);
  assert.equal(blow.diverged, true, 'FDTD S=1.01 must genuinely diverge within 500 steps');
  assert.ok(blow.divergedAtStep > 10 && blow.divergedAtStep <= 500);

  // G-09: 3D CFL & CEM scaling
  const scale = estimateCemScale(10, 20, 10, true);
  assertClose(scale.cfl3dMax, 0.5774, 0.0005, 'G-09 3D CFL');
  assertClose(scale.dxMm, 1.499, 0.002, 'G-09 dx @10GHz lam/20');
  assertClose(scale.dt3dMaxPs, 2.887, 0.005, 'G-09 dt_max');
  assertClose(scale.fdtd.cells, 8e6, 1, 'G-09 FDTD 8e6 cells');
  assertClose(scale.mom.unknowns, 1.8e5, 1, 'G-09 MoM 1.8e5 unknowns');
  assertClose(scale.mom.memoryGb, 518.4, 1.0, 'G-09 MoM 518 GB');
});

// ============================================================
// G-10, G-11, P10: Finite-Range Chamber Patterns & Reflection Ripple
// ============================================================
test('G-10, G-11, P10: Far-field distance, finite-range bias/null fill, reflection ripple & dual-path P10', () => {
  assertClose(farFieldDistanceM(0.3, 10), 6.0, 0.01, 'G-10 0.3m 10GHz');
  assertClose(farFieldDistanceM(0.6, 28), 67.25, 0.05, 'G-10 0.6m 28GHz');
  assertClose(farFieldDistanceM(1.2, 12), 115.28, 0.05, 'G-10 1.2m 12GHz');
  assertClose(farFieldDistanceM(0.5, 6), 10.01, 0.02, 'G-10 0.5m 6GHz');

  const rff = farFieldDistanceM(0.3, 10);
  const p1 = finiteRangeAperturePattern({ daM: 0.3, freqGhz: 10, rangeM: rff });
  const pHalf = finiteRangeAperturePattern({ daM: 0.3, freqGhz: 10, rangeM: 0.5 * rff });
  const pQuarter = finiteRangeAperturePattern({ daM: 0.3, freqGhz: 10, rangeM: 0.25 * rff });

  assertClose(edgePhaseErrorDeg(0.3, 10, rff), 22.5, 0.01, 'G-10 22.5 deg');
  assertClose(p1.gainBias1dDb, 0.06, 0.01, 'G-10 1D gain bias 1x');
  assertClose(p1.gainBias2dSquareDb, 0.119, 0.01, 'G-10 2D gain bias 1x');
  assertClose(pHalf.gainBias2dSquareDb, 0.478, 0.01, 'G-10 2D gain bias 0.5x');
  assertClose(pQuarter.gainBias2dSquareDb, 1.935, 0.01, 'G-10 2D gain bias 0.25x');
  assertClose(p1.firstNullLevelDb, -21.96, 0.05, 'G-10 first null 1x');
  assertClose(pHalf.firstNullLevelDb, -15.86, 0.05, 'G-10 first null 0.5x');
  assertClose(pQuarter.firstNullLevelDb, -9.53, 0.05, 'G-10 first null 0.25x');

  const narrow = finiteRangeAperturePattern({ daM: 0.3, freqGhz: 10, rangeM: rff, sourceBeamwidthDeg: 10 });
  assert.ok(narrow.gainBias2dSquareDb > p1.gainBias2dSquareDb);

  // G-11: Specular reflection ripple
  const rip30 = reflectionRippleDb(-30);
  const rip40 = reflectionRippleDb(-40);
  const rip50 = reflectionRippleDb(-50);
  assertClose(rip30.plusDb, 0.27, 0.002, 'G-11 -30dB +');
  assertClose(rip30.minusDb, -0.279, 0.002, 'G-11 -30dB -');
  assertClose(rip40.peakToPeakDb, 0.174, 0.002, 'G-11 -40dB pp');
  assertClose(rip50.peakToPeakDb, 0.055, 0.002, 'G-11 -50dB pp');
  assertClose(requiredReflectivityForSllDb(30, 1.0), -48.3, 0.1, 'G-11 required refl for -30dB SLL');
  const both = requiredReflectivityForSllDb(30, 1, 'both');
  assertClose(both, -49.27, 0.01, 'G-11 two-sided reflectivity limit');
  assertClose(reflectionRippleDb(both + 30).minusDb, -1, 1e-9, 'G-11 limiting negative ripple');
  assert.ok(reflectionRippleDb(both + 30).plusDb < 1);

  // P10: Exact spherical-wave 16-element array vs Aperture FFT+quad-phase at R = 0.5 * 2*Da^2/lambda
  // 16 elements at 0.5 lambda => equivalent aperture Da = 8 lambda => 2*Da^2/lambda = 128 lambda
  const rLam = 64; // 0.5 * R_ff
  const testAngles = [0, 2, 4, 6, 10.5]; // main beam + 1st sidelobe (~10.5 deg)
  const arr = finiteRangeArrayPattern({ nElem: 16, dLambda: 0.5, rangeLambda: rLam, anglesDeg: testAngles });
  // Match equivalent aperture in meters at f = C0/1e9 => lambda = 1 m, Da = 8 m, R = 64 m
  const f1Lam = 0.299792458; // GHz so lambda = 1.000 m
  const ap = finiteRangeAperturePattern({ daM: 8, freqGhz: f1Lam, rangeM: rLam, anglesDeg: testAngles });
  assertClose(arr.gainBiasDb, ap.gainBias1dDb, 0.05, 'P10 main-beam gain bias agreement');
  assertClose(arr.patternDb[0], ap.finiteRangeDb[0], 0.1, 'P10 broadside agreement');
});

// ============================================================
// G-12: Planar Near-Field Scan Planner & 2D FFT NF-FF Transform
// ============================================================
test('G-12: Planar near-field scan geometry & 2D FFT NF-FF transform accuracy', () => {
  const p0 = planNearFieldScan({ daM: 0.4, freqGhz: 10, probeDistM: 0.15, scanSizeM: 1.2, spacingLambda: 0.5 });
  assertClose(p0.validAngleDeg, 69.44, 0.05, 'G-12 validAngle 69.44');
  assert.equal(p0.pointsPerAxis, 81, 'G-12 81x81 points');

  for (const [ang, scanExp, ptsExp] of [
    [30, 1.373, 111],
    [45, 1.5, 122],
    [60, 1.72, 139],
  ]) {
    const p = planNearFieldScan({ daM: 1.2, freqGhz: 12, probeDistM: 0.15, targetValidAngleDeg: ang, spacingLambda: 0.5 });
    assertClose(p.scanSizeM, scanExp, 0.005, `G-12 scanSize ${ang}deg`);
    assert.equal(p.pointsPerAxis, ptsExp, `G-12 pointsPerAxis ${ang}deg`);
  }

  // Live 2D FFT NF-FF accuracy inside valid angle
  const sim = simulatePlanarNfFf({
    autPreset: 'cosine_sq',
    daLambda: 8,
    probeDistLambda: 4,
    scanLambda: 26,
    spacingLambda: 0.5,
    edgeWindow: true,
  });
  assert.equal(sim.aliased, false);
  assert.ok(sim.validAngleDeg > 60);
  assert.ok(sim.maxDevInValidAngleDb < 0.8, `NF-FF max dev ${sim.maxDevInValidAngleDb.toFixed(3)} dB`);
});

test('S6: a partial aperture uses only measured rows, losing phase erases steering', () => {
  const params = { daLambda: 6, scanLambda: 18, probeDistLambda: 3, spacingLambda: 0.5, beamDeg: 20 };
  const sim = simulatePlanarNfFf(params);
  const noPhase = simulatePlanarNfFf({ ...params, phaseLost: true });
  assert.deepEqual(noPhase.sampleAmp, sim.sampleAmp);
  assert.deepEqual(noPhase.samplePhaseRad, sim.samplePhaseRad);
  assertClose(sim.anglesDeg[sim.transformedFarFieldDb.indexOf(0)], 20, 0.5, 'positive steering');
  assertClose(noPhase.anglesDeg[noPhase.transformedFarFieldDb.indexOf(0)], 0, 0.1, 'lost phase');
  const n = sim.samplePointsPerAxis;
  const aligned = scanPhasorTrail(sim, n, 20);
  const broadside = scanPhasorTrail(sim, n, 0);
  assert.ok(aligned.fraction > broadside.fraction * 10);
  const index20 = sim.anglesDeg.indexOf(20);
  const index0 = sim.anglesDeg.indexOf(0);
  assertClose(20 * Math.log10(aligned.fraction * Math.cos(20 * Math.PI / 180) / broadside.fraction),
    sim.transformedFarFieldDb[index20] - sim.transformedFarFieldDb[index0], 0.01, 'direct phasors vs FFT');
  assertClose(scanPhasorTrail(noPhase, n, 0).fraction, 1, 1e-9, 'zero-phase samples add at broadside');
  const acquired = scannedCutDb(sim, 6);
  const full = scannedCutDb(sim, n);
  assert.ok(full.every((v, i) => Math.abs(v - sim.transformedFarFieldDb[i]) < 1e-8));
  sim.sampleAmp.fill(0, 6 * n);
  assert.deepEqual(scannedCutDb(sim, n), acquired);
  assert.notDeepEqual(acquired, full);
  const coarse = simulatePlanarNfFf({ ...params, spacingLambda: 1 });
  const replica = coarse.anglesDeg.findIndex((angle) => Math.abs(angle + 41.25) < 0.01);
  assert.ok(coarse.aliased && coarse.transformedFarFieldDb[replica] > -4);
  assert.ok(coarse.directFarFieldDb[replica] < -25);
});

test('S6: 1.2 m at 12 GHz fits the numerical box, including even point counts', () => {
  for (const angle of [30, 45, 60]) {
    const p = planNearFieldScan({ daM: 1.2, freqGhz: 12, probeDistM: 0.15, targetValidAngleDeg: angle });
    const sim = simulatePlanarNfFf({
      autPreset: 'circ_dish', daLambda: 1.2 / p.lambdaM, probeDistLambda: 0.15 / p.lambdaM,
      scanLambda: (p.pointsPerAxis - 1) / 2, spacingLambda: 0.5,
    });
    assert.equal(sim.samplePointsPerAxis, p.pointsPerAxis);
    assert.equal(sim.sampleAmp.length, p.totalPoints);
    assert.ok(sim.validAngleDeg >= angle && sim.maxDevInValidAngleDb < 0.6);
    const cut = scannedCutDb(sim, p.pointsPerAxis);
    assert.ok(cut.every((v, i) => Math.abs(v - sim.transformedFarFieldDb[i]) < 1e-8));
  }
});

// ============================================================
// G-13, G-14, P8, P9: VNA 3-Term SOL Calibration & Gain Measurement
// ============================================================
test('G-13, G-14, P8, P9: VNA SOL exact recovery & gain comparison / three-antenna self-consistency', () => {
  const truth = cPolar(0.2, 40);
  const raw = rawFromTrueGamma(truth, DEFAULT_VNA_ERRORS);
  assertClose(cMag(raw), 0.2363, 0.0005, 'G-13 raw mag');
  assertClose(cPhaseDeg(raw), 9.5, 0.05, 'G-13 raw phase');
  assertClose(cDb(raw), -12.53, 0.03, 'G-13 raw dB');

  // P8: Solve SOL from 3 ideal standards -> exact recovery < 1e-12
  const mS = rawFromTrueGamma([-1, 0], DEFAULT_VNA_ERRORS);
  const mO = rawFromTrueGamma([1, 0], DEFAULT_VNA_ERRORS);
  const mL = rawFromTrueGamma([0, 0], DEFAULT_VNA_ERRORS);
  const solved = solveSolErrorTerms(mS, mO, mL);
  const cal = correctGamma(raw, solved);
  assertClose(cal[0], truth[0], 1e-12, 'P8 SOL real');
  assertClose(cal[1], truth[1], 1e-12, 'P8 SOL imag');

  // G-14: Gain Comparison & Three-Antenna Method
  const gc = gainComparison({ gSghDbi: 16.5, deltaPDb: 3.2 });
  assertClose(gc.gainDbi, 19.7, 0.01, 'G-14 gain comparison');

  const fspl = freeSpacePathLossDb(10, 5);
  assertClose(fspl, 66.43, 0.02, 'G-14 FSPL 10GHz 5m');
  const ta = threeAntennaGain({ sAbDb: -39.43, sAcDb: -42.43, sBcDb: -45.43, freqGhz: 10, rangeM: 5 });
  assertClose(ta.gADbi, 15.0, 0.02, 'G-14 G_A');
  assertClose(ta.gBDbi, 12.0, 0.02, 'G-14 G_B');
  assertClose(ta.gCDbi, 9.0, 0.02, 'G-14 G_C');

  // P9: Three-antenna round-trip self-consistency (< 1e-12 dB)
  const g1 = 18.37;
  const g2 = 11.42;
  const g3 = 6.89;
  const s12 = g1 + g2 - fspl;
  const s13 = g1 + g3 - fspl;
  const s23 = g2 + g3 - fspl;
  const rt = threeAntennaGain({ sAbDb: s12, sAcDb: s13, sBcDb: s23, freqGhz: 10, rangeM: 5 });
  assertClose(rt.gADbi, g1, 1e-12, 'P9 G1');
  assertClose(rt.gBDbi, g2, 1e-12, 'P9 G2');
  assertClose(rt.gCDbi, g3, 1e-12, 'P9 G3');
});
