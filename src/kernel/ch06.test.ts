import test from 'node:test';
import assert from 'node:assert/strict';
import {
  C0,
  fresnelCS,
  besselJ,
  arrayToApertureMetrics,
  lineAnalyticMetrics,
  quadraticPhaseLoss,
  jincAnalyticMetrics,
  pedestalParabolicMetrics,
  computeAperture2D,
  analyzePyramidalHorn,
  optimumHornDesign,
  maxGainForFixedLength,
  minAxialLengthForExactGain,
  openWaveguideDirectivityDbi,
  theta0Deg,
  edgeSpaceAttenDb,
  spillEfficiency,
  illumEfficiency,
  reflectorApertureProduct,
  optimumFOverD,
  traceParabolaRays,
  dishGainSummary,
  RUZE_DB_COEFF,
  ruzeLossDb,
  ruzePeakFreqGhz,
  ruzeMaxEpsMm,
  dishGainWithRuze,
  blockageEfficiency,
  ruzeMonteCarlo,
  traceDualReflector,
  analyzeSlotWaveguide,
  ApertureConfig,
} from './index.ts';

function near(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: got ${actual}, expected ${expected} (±${tol})`,
  );
}

const BASE_CFG: ApertureConfig = {
  shape: 'rect',
  aLambda: 10,
  bLambda: 5,
  ringInnerRatio: 0.5,
  taper: 'uniform',
  edgeDb: -11,
  tiltU0: 0,
  tiltV0: 0,
  defocusSx: 0,
  defocusSy: 0,
  randomEpsLambda: 0,
  randomCorrLambda: 1.0,
  randomSeed: 42,
  blockageRatio: 0,
  strutWidthLambda: 0,
  obliquityOn: false,
  ns: 256,
  nf: 512,
  widthLambda: 24,
};

test('Special functions: Fresnel C/S and Bessel J_n high precision', () => {
  const f1 = fresnelCS(1.0);
  near(f1.c, 0.7798934003768228, 1e-11, 'C(1)');
  near(f1.s, 0.43825914739035476, 1e-11, 'S(1)');
  const f3 = fresnelCS(3.0);
  near(f3.c, 0.6057207892976856, 1e-11, 'C(3)');
  near(f3.s, 0.496312998967375, 1e-11, 'S(3)');
  const f10 = fresnelCS(10.0);
  near(f10.c, 0.4998986942, 1e-9, 'C(10)');
  near(f10.s, 0.4681699786, 1e-9, 'S(10)');

  near(besselJ(0, 2.4048255576957728), 0, 1e-11, 'J0 first zero');
  near(besselJ(1, 3.8317059702075123), 0, 1e-11, 'J1 first zero');
  near(besselJ(2, 5.135622301840683), 0, 1e-11, 'J2 first zero');
  near(besselJ(0, 25.0), 0.096266783276, 1e-9, 'J0(25) asymptotic');
});

test('G-01 & P5: Array -> Aperture continuous limit (L = 8 lambda)', () => {
  const cases: Array<[number, number, number]> = [
    [4, 6.527, -11.30],
    [8, 6.391, -12.80],
    [16, 6.359, -13.15],
    [64, 6.349, -13.25],
    [256, 6.348, -13.26],
  ];
  for (const [N, hpbw, sll] of cases) {
    const r = arrayToApertureMetrics(8, N);
    near(r.hpbwDeg, hpbw, 0.005, `G-01 N=${N} HPBW`);
    near(r.firstSllDb, sll, 0.02, `G-01 N=${N} SLL`);
  }
  const lim = arrayToApertureMetrics(8, 512);
  near(lim.hpbwDeg, 6.347, 0.005, 'P5 N=512 HPBW -> 6.347°');
  near(lim.firstSllDb, -13.26, 0.02, 'P5 N=512 SLL -> -13.26 dB');
});

test('G-02: 1D line aperture distributions (uniform, cosine, cos2, 0.5+0.5cos)', () => {
  const u = lineAnalyticMetrics('uniform');
  near(u.hpbwRadFactor, 0.8859, 0.001, 'uniform HPBW rad');
  near(u.hpbwDegFactor, 50.76, 0.05, 'uniform HPBW deg');
  near(u.firstNullFactor, 1.0, 0.001, 'uniform null');
  near(u.sllDb, -13.26, 0.03, 'uniform SLL');
  near(u.etaT, 1.0, 1e-4, 'uniform etaT');

  const c = lineAnalyticMetrics('cosine');
  near(c.hpbwRadFactor, 1.1890, 0.001, 'cosine HPBW rad');
  near(c.hpbwDegFactor, 68.12, 0.05, 'cosine HPBW deg');
  near(c.firstNullFactor, 1.5, 0.001, 'cosine null');
  near(c.sllDb, -23.00, 0.03, 'cosine SLL');
  near(c.etaT, 0.8106, 0.0005, 'cosine etaT');

  const c2 = lineAnalyticMetrics('cos2');
  near(c2.hpbwRadFactor, 1.4406, 0.001, 'cos2 HPBW rad');
  near(c2.hpbwDegFactor, 82.54, 0.05, 'cos2 HPBW deg');
  near(c2.firstNullFactor, 2.0, 0.001, 'cos2 null');
  near(c2.sllDb, -31.47, 0.03, 'cos2 SLL');
  near(c2.etaT, 0.6667, 0.0005, 'cos2 etaT');

  const pc = lineAnalyticMetrics('pedestalCos');
  near(pc.hpbwRadFactor, 0.9766, 0.001, 'pedestalCos HPBW rad');
  near(pc.hpbwDegFactor, 55.95, 0.05, 'pedestalCos HPBW deg');
  near(pc.firstNullFactor, 1.155, 0.002, 'pedestalCos null');
  near(pc.sllDb, -17.65, 0.03, 'pedestalCos SLL');
  near(pc.etaT, 0.9658, 0.0005, 'pedestalCos etaT');
});

test('G-03 & G-04: Circular apertures (1-rho^2)^n and pedestal + parabolic', () => {
  const j0 = jincAnalyticMetrics(0);
  near(j0.hpbwRadFactor, 1.0290, 0.001, 'j0 HPBW rad');
  near(j0.hpbwDegFactor, 58.96, 0.05, 'j0 HPBW deg');
  near(j0.firstNullFactor, 1.2197, 0.001, 'j0 null');
  near(j0.sllDb, -17.57, 0.03, 'j0 SLL');
  near(j0.etaT, 1.0, 1e-4, 'j0 etaT');

  const j1 = jincAnalyticMetrics(1);
  near(j1.hpbwRadFactor, 1.2697, 0.001, 'j1 HPBW rad');
  near(j1.hpbwDegFactor, 72.75, 0.05, 'j1 HPBW deg');
  near(j1.firstNullFactor, 1.6347, 0.001, 'j1 null');
  near(j1.sllDb, -24.64, 0.03, 'j1 SLL');
  near(j1.etaT, 0.75, 1e-4, 'j1 etaT');

  const j2 = jincAnalyticMetrics(2);
  near(j2.hpbwRadFactor, 1.4727, 0.001, 'j2 HPBW rad');
  near(j2.hpbwDegFactor, 84.38, 0.05, 'j2 HPBW deg');
  near(j2.firstNullFactor, 2.0309, 0.001, 'j2 null');
  near(j2.sllDb, -30.61, 0.03, 'j2 SLL');
  near(j2.etaT, 0.5556, 0.0005, 'j2 etaT');

  const peds: Array<[number, number, number, number]> = [
    [-10, 65.16, -22.28, 0.9175],
    [-11, 65.72, -22.62, 0.9053],
    [-15, 67.73, -23.63, 0.8603],
    [-20, 69.62, -24.27, 0.8176],
  ];
  for (const [edgeDb, hpbwDeg, sll, eta] of peds) {
    const pm = pedestalParabolicMetrics(edgeDb);
    near(pm.hpbwDegFactor, hpbwDeg, 0.08, `pedestal ${edgeDb} dB HPBW`);
    near(pm.sllDb, sll, 0.03, `pedestal ${edgeDb} dB SLL`);
    near(pm.etaT, eta, 0.0005, `pedestal ${edgeDb} dB etaT`);
  }
});

test('P1, P2, P3, P4 & Iron Rule #1: 2D FFT Parseval, Analytic Reconciliation, Shift & Upper Bound', () => {
  const presets: Array<{ name: string; cfg: ApertureConfig }> = [
    { name: 'uniform rect 10x5', cfg: { ...BASE_CFG, shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform' } },
    { name: 'TE10 rect 10x5', cfg: { ...BASE_CFG, shape: 'rect', aLambda: 10, bLambda: 5, taper: 'te10' } },
    { name: 'uniform circle 10', cfg: { ...BASE_CFG, shape: 'circle', aLambda: 10, taper: 'uniform' } },
    { name: 'parabolic1 circle 10', cfg: { ...BASE_CFG, shape: 'circle', aLambda: 10, taper: 'parabolic1' } },
    { name: 'parabolic2 circle 10', cfg: { ...BASE_CFG, shape: 'circle', aLambda: 10, taper: 'parabolic2' } },
    { name: 'pedestal -11 dB circle 10', cfg: { ...BASE_CFG, shape: 'circle', aLambda: 10, taper: 'pedestal', edgeDb: -11 } },
  ];

  for (const p of presets) {
    const res = computeAperture2D(p.cfg, null, false, 1501);
    assert.ok(res.analytic !== null, `${p.name} must have analytic reference`);

    // P1 Parseval
    const parsevalRelErr = Math.abs(res.energySpectral - res.energySpatial) / Math.max(1e-12, res.energySpatial);
    assert.ok(parsevalRelErr < 1e-6, `P1 Parseval (${p.name}): relErr=${parsevalRelErr}`);

    // P4 Upper bound
    assert.ok(res.etaT * res.etaPh <= 1 + 1e-6, `P4 upper bound (${p.name})`);

    // Iron Rule #1: HPBW err <= 0.5%, SLL err <= 0.1 dB
    const hpbwRelErr = Math.abs(res.hpbwXDeg - res.analytic.hpbwXDeg) / res.analytic.hpbwXDeg;
    const sllErr = Math.abs(res.sllXDb - res.analytic.sllXDb);
    assert.ok(hpbwRelErr <= 0.005, `Iron Rule #1 HPBW (${p.name}): FFT=${res.hpbwXDeg.toFixed(4)} vs Ana=${res.analytic.hpbwXDeg.toFixed(4)} (err ${(hpbwRelErr * 100).toFixed(3)}%)`);
    assert.ok(sllErr <= 0.1, `Iron Rule #1 SLL (${p.name}): FFT=${res.sllXDb.toFixed(3)} vs Ana=${res.analytic.sllXDb.toFixed(3)} (err ${sllErr.toFixed(3)} dB)`);
  }

  // P3 Shift theorem: tilt u0 = 0.5 moves peak to u = 0.5
  const tilted = computeAperture2D({ ...BASE_CFG, tiltU0: 0.5, ns: 128, nf: 256 }, null, false, 1001);
  near(tilted.peakU, 0.5, 0.005, 'P3 Shift theorem peakU');
});

test('G-05: Quadratic phase loss & optimum horn efficiency breakdown', () => {
  const sVals = [1 / 8, 1 / 4, 3 / 8, 1 / 2];
  const unifExpected = [0.239, 0.967, 2.218, 4.037];
  const cosExpected = [0.114, 0.454, 1.007, 1.748];

  for (let i = 0; i < sVals.length; i++) {
    near(quadraticPhaseLoss('uniform', sVals[i]).lossDb, unifExpected[i], 0.005, `G-05 unif s=${sVals[i]}`);
    near(quadraticPhaseLoss('cosine', sVals[i]).lossDb, cosExpected[i], 0.005, `G-05 cos t=${sVals[i]}`);
  }
  const etaCos = 8 / (Math.PI * Math.PI);
  const etaE = quadraticPhaseLoss('uniform', 0.25).etaPh;
  const etaH = quadraticPhaseLoss('cosine', 0.375).etaPh;
  near(etaCos * etaE * etaH, 0.5145, 0.001, 'G-05 optimum horn eta product');
});

test('G-06 & P8: Pyramidal horn exact Fresnel & Balanis optimum design', () => {
  const opt20 = optimumHornDesign(20, 22.86, 10.16, 10);
  near(opt20.chi, 6.0381, 0.002, 'G-06 chi');
  near(opt20.rhoEMm, 181.02, 0.05, 'G-06 rho_e');
  near(opt20.rhoHMm, 200.16, 0.05, 'G-06 rho_h');
  near(opt20.a1Mm, 134.17, 0.05, 'G-06 a1');
  near(opt20.b1Mm, 104.18, 0.05, 'G-06 b1');
  near(opt20.pMm, 156.45, 0.05, 'G-06 p');
  near(opt20.gainRuleDbi, 19.99, 0.02, 'G-06 0.51 rule');
  near(opt20.gainExactDbi, 19.81, 0.02, 'G-06 exact gain');
  near(opt20.etaAp, 0.490, 0.003, 'G-06 eta_ap');

  // P8 consistency: s_slant = 1/4, t_slant = 3/8, pe = ph (< 1e-9)
  near(opt20.sSlant, 0.25, 1e-9, 'P8 s_slant = 1/4');
  near(opt20.tSlant, 0.375, 1e-9, 'P8 t_slant = 3/8');
  near(opt20.peMm, opt20.phMm, 1e-7, 'P8 pe == ph');

  // 11 GHz 22.6 dBi
  const opt22 = optimumHornDesign(22.6, 22.86, 10.16, 11);
  near(opt22.chi, 11.1154, 0.005, 'G-06 11GHz chi');
  near(opt22.a1Mm, 163.59, 0.06, 'G-06 11GHz a1');
  near(opt22.b1Mm, 128.50, 0.06, 'G-06 11GHz b1');
  near(opt22.pMm, 272.64, 0.08, 'G-06 11GHz p');
  near(opt22.gainExactDbi, 22.51, 0.02, 'G-06 11GHz gain');

  // Fixed p = 156.5 mm sweep (Gate G2)
  const sweep: Array<[number, number]> = [
    [60, 17.02],
    [80, 19.01],
    [104, 19.81],
    [130, 18.41],
    [160, 13.72],
    [200, 10.19],
  ];
  for (const [b1, gExp] of sweep) {
    const r = analyzePyramidalHorn(22.86, 10.16, 1.288 * b1, b1, 156.5, 10);
    near(r.gainExactDbi, gExp, 0.03, `G-06 G2 sweep b1=${b1}`);
  }

  // Max gain for fixed lengths & min length for exact 20.00 dBi (C2)
  const fixedLens: Array<[number, number]> = [
    [100, 18.04],
    [140, 19.37],
    [170, 20.15],
    [200, 20.81],
  ];
  for (const [p, gExp] of fixedLens) {
    near(maxGainForFixedLength(22.86, 10.16, p, 10).gainExactDbi, gExp, 0.02, `G-06 maxGain p=${p}`);
  }
  const min20 = minAxialLengthForExactGain(20.0, 22.86, 10.16, 10);
  near(min20.pMm, 163.7, 0.15, 'G-06/C2 min length for 20.00 dBi');
  near(min20.a1Mm, 133.5, 0.4, 'G-06/C2 a1');
  near(min20.b1Mm, 105.4, 0.4, 'G-06/C2 b1');

  near(openWaveguideDirectivityDbi(22.86, 10.16, 10), 4.20, 0.02, 'G-06 open WR-90');
});

test('G-07, G-08, P6 & P7: Parabolic reflector geometry, efficiency & exact equal-path ray tracing', () => {
  const geomCases: Array<[number, number, number]> = [
    [0.25, 90.00, -6.02],
    [0.30, 79.61, -4.58],
    [0.40, 64.01, -2.86],
    [0.50, 53.13, -1.94],
    [0.60, 45.24, -1.39],
    [1.00, 28.07, -0.53],
  ];
  for (const [fd, th, sa] of geomCases) {
    near(theta0Deg(fd), th, 0.02, `G-07 theta0 F/D=${fd}`);
    near(edgeSpaceAttenDb(fd), sa, 0.02, `G-07 space atten F/D=${fd}`);
  }

  const optCases: Array<[number, number, number, number, number, number]> = [
    [2, 0.385, 0.8290, 0.9326, 0.8889, -10.87],
    [4, 0.498, 0.8196, 0.9238, 0.8872, -10.90],
    [6, 0.590, 0.8171, 0.9214, 0.8868, -10.91],
    [8, 0.669, 0.8161, 0.9205, 0.8866, -10.91],
  ];
  for (const [n, fd, prod, es, et, edge] of optCases) {
    const o = optimumFOverD(n);
    near(o.fOverD, fd, 0.001, `G-08 opt F/D n=${n}`);
    near(o.etaProduct, prod, 0.0005, `G-08 prod n=${n}`);
    near(o.etaS, es, 0.0005, `G-08 etaS n=${n}`);
    near(o.etaT, et, 0.0005, `G-08 etaT n=${n}`);
    near(o.edgeTaperDb, edge, 0.05, `G-08 edge n=${n}`);
  }

  // P7 closed-form check for n = 2: 24 * {sin^2(th0/2) + ln(cos(th0/2))}^2 * cot^2(th0/2)
  for (const fd of [0.25, 0.35, 0.433, 0.50, 0.70]) {
    const th0 = (theta0Deg(fd) * Math.PI) / 180;
    const s = Math.sin(0.5 * th0);
    const c = Math.cos(0.5 * th0);
    const closedForm = 24 * Math.pow(s * s + Math.log(c), 2) * ((c * c) / (s * s));
    const prod = reflectorApertureProduct(2, fd);
    const es = spillEfficiency(2, fd);
    const et = illumEfficiency(2, fd);
    near(prod, closedForm, 1e-8, `P7 n=2 closed form F/D=${fd}`);
    near(es * et, prod, 1e-12, `P7 es*et==prod F/D=${fd}`);
  }

  // P6 exact ray tracing equal path length (< 1e-12 * F) and parallel exit (< 1e-12 rad)
  for (const fd of [0.25, 0.4, 0.6, 1.0]) {
    const traced = traceParabolaRays(fd, 15, 1.0);
    assert.ok(traced.maxPathError < 1e-12, `P6 path error F/D=${fd}: ${traced.maxPathError}`);
    assert.ok(traced.maxAngleErrorRad < 1e-12, `P6 angle error F/D=${fd}: ${traced.maxAngleErrorRad}`);
  }
});

test('G-09, G-10, G-12, G-13 & P9: Ruze, Blockage, Dual Reflector, Dish Gains & Monte Carlo', () => {
  near(RUZE_DB_COEFF, 685.81, 0.01, 'G-09 coeff');
  const lam10 = (C0 / 10e9) * 1e3;
  near(ruzeLossDb(lam10 / 16, 10), 2.679, 0.005, 'G-09 lam/16');
  near(ruzeLossDb(lam10 / 20, 10), 1.715, 0.005, 'G-09 lam/20');
  near(ruzeLossDb(lam10 / 32, 10), 0.670, 0.005, 'G-09 lam/32');
  near(ruzeLossDb(lam10 / 50, 10), 0.274, 0.005, 'G-09 lam/50');
  near(ruzePeakFreqGhz(0.5), 47.71, 0.02, 'G-09 peak freq');
  near(ruzeLossDb(0.5, ruzePeakFreqGhz(0.5)), 4.343, 0.005, 'G-09 peak loss');

  near(dishGainWithRuze(3, 0.65, 0.5, 30).actualDbi, 55.90, 0.02, 'G-09 3m@30GHz actual');
  near(dishGainWithRuze(3, 0.65, 0.5, 30).idealDbi, 57.62, 0.02, 'G-09 3m@30GHz ideal');

  // G-10 blockage & Cassegrain M
  near(blockageEfficiency(0.05).etaB, 0.9950, 0.0005, 'G-10 etaB 0.05');
  near(blockageEfficiency(0.10).etaB, 0.9801, 0.0005, 'G-10 etaB 0.10');
  near(blockageEfficiency(0.20).etaB, 0.9216, 0.0005, 'G-10 etaB 0.20');

  for (const [e, Mexp] of [[1.5, 5], [2.0, 3], [3.0, 2]] as Array<[number, number]>) {
    const cas = traceDualReflector('cassegrain', 0.4, e, 0.14, 0.12, 11);
    near(cas.M, Mexp, 1e-9, `G-10 Cassegrain M e=${e}`);
    assert.ok(cas.maxPathSpread < 1e-10, `S6 Cassegrain path spread e=${e}: ${cas.maxPathSpread}`);
    assert.ok(cas.maxOutAngleRad < 1e-9, `S6 Cassegrain outAngle e=${e}: ${cas.maxOutAngleRad}`);

    const greg = traceDualReflector('gregorian', 0.4, e, 0.14, 0.12, 11);
    assert.ok(greg.maxPathSpread < 1e-10, `S6 Gregorian path spread e=${e}: ${greg.maxPathSpread}`);
    assert.ok(greg.maxOutAngleRad < 1e-9, `S6 Gregorian outAngle e=${e}: ${greg.maxOutAngleRad}`);
  }
  const off = traceDualReflector('offset', 0.55, 2.0, 0, 0.15, 11);
  assert.equal(off.etaB, 1.0, 'Offset blockage efficiency = 1');
  assert.ok(off.maxPathSpread < 1e-10, `Offset path spread: ${off.maxPathSpread}`);
  assert.ok(off.maxOutAngleRad < 1e-9, `Offset outAngle: ${off.maxOutAngleRad}`);

  // G-12 dish gain quick formulas
  near(dishGainSummary(1, 12, 0.60).gainDbi, 39.77, 0.01, 'G-12 1m@12GHz');
  near(dishGainSummary(0.6, 12, 0.65).gainDbi, 35.68, 0.01, 'G-12 0.6m@12GHz');
  near(dishGainSummary(0.6, 12, 1.0).gainDbi, 37.55, 0.01, 'G-12 0.6m@12GHz limit');
  near(dishGainSummary(70, 8.42, 0.70).gainDbi, 74.27, 0.01, 'G-12 70m@8.42GHz');
  near(dishGainSummary(70, 32, 0.70).gainDbi, 85.86, 0.01, 'G-12 70m@32GHz');

  // G-13 C4 & W3
  near(ruzeMaxEpsMm(1.62, 30), 0.486, 0.005, 'G-13 C4 eps_max');
  near(ruzeMaxEpsMm(1.0, 32), 0.358, 0.003, 'G-13 W3 32GHz eps');
  near(ruzeMaxEpsMm(1.0, 8.42), 1.360, 0.005, 'G-13 W3 8.42GHz eps');

  // P9 Monte Carlo Ruze statistical check (200 realizations, eps = lambda/20, corr = 0.5*lambda)
  const mc = ruzeMonteCarlo(12, 1 / 20, 0.5, 200, 12345, 64);
  near(mc.meanLossDb, mc.ruzeFormulaDb, 0.15, 'P9 Ruze 200-run Monte Carlo mean');
});

test('G-11: WR-90 Waveguide Slot Array guide wavelength & frequency squint', () => {
  const s10 = analyzeSlotWaveguide(22.86, 10.0, 10.0, 16);
  near(s10.lambdaMm, 29.979, 0.01, 'G-11 lambda');
  near(s10.cutoffFreqGhz, 6.557, 0.005, 'G-11 fc');
  near(s10.lambdaGMm, 39.707, 0.01, 'G-11 lambda_g');
  near(s10.spacingMm, 19.854, 0.01, 'G-11 spacing');
  near(s10.squintDeg, 0, 1e-6, 'G-11 squint @ 10 GHz');

  const s9 = analyzeSlotWaveguide(22.86, 9.0, 10.0, 16);
  near(s9.squintDeg, -8.85, 0.05, 'G-11 squint @ 9 GHz');

  const s11 = analyzeSlotWaveguide(22.86, 11.0, 10.0, 16);
  near(s11.squintDeg, 6.69, 0.05, 'G-11 squint @ 11 GHz');
});
