import test from 'node:test';
import assert from 'node:assert/strict';
import {
  C0,
  propFsplDb,
  fieldStrengthMvPerM,
  dbuvPerMFromMv,
  keFromGradient,
  gradientFromKe,
  effectiveEarthRadiusKm,
  horizonDistanceKm,
  losDistanceKm,
  equalTowerHeightForLosM,
  earthBulgeM,
  trueEarthRayHeightAboveGroundM,
  fresnelRadiusM,
  fresnelRadiusExactM,
  fresnelRadiusFromFreqKm,
  evaluateProfile,
  minEqualTowerHeightM,
  solveOptimalAsymmetricTowers,
  GROUND_PRESETS,
  epsC,
  gammaH,
  gammaV,
  groundCMag,
  pseudoBrewster,
  roughCritM,
  evaluateGroundReflection,
  breakpointM,
  twoRayNullsM,
  crossoverM,
  evaluateTwoRay,
  d4LawDb,
  sampleHeightGain,
  propFresnelCS,
  diffractionF,
  knifeEdgeLossDb,
  knifeEdgeItuDb,
  knifeEdgeAsymptoticDb,
  nuFromFreqKm,
  invertKnifeEdgeLoss,
  numericalDistance,
  nortonA,
  evaluateGroundWave,
  groundWaveCoverageRadiusKm,
  validGroundWaveRangeKm,
  evaluateMechanisms,
} from './index.ts';

function assertNear(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('G-01: Free-space path loss and field strength golden values', () => {
  assertNear(propFsplDb(0.9e9, 1e3), 91.53, 0.01, 'FSPL 0.9 GHz 1 km');
  assertNear(propFsplDb(0.9e9, 10e3), 111.53, 0.01, 'FSPL 0.9 GHz 10 km');
  assertNear(propFsplDb(6e9, 10e3), 128.01, 0.01, 'FSPL 6 GHz 10 km');
  assertNear(propFsplDb(6e9, 40e3), 140.05, 0.01, 'FSPL 6 GHz 40 km');
  assertNear(propFsplDb(28e9, 200), 107.41, 0.01, 'FSPL 28 GHz 200 m');
  assertNear(propFsplDb(3.5e9, 5e3), 117.31, 0.01, 'FSPL 3.5 GHz 5 km');

  const eMv = fieldStrengthMvPerM(1000, 1.64, 10e3);
  assertNear(eMv, 22.18, 22.18 * 0.005, 'Field strength 1 kW G=1.64 10 km');
  assertNear(dbuvPerMFromMv(eMv), 86.9, 0.1, 'Field strength dBuV/m');
});

test('G-02: Effective Earth radius factor k_e and gradient', () => {
  const keStd = keFromGradient(-39);
  assertNear(keStd, 1.3306, 0.002, 'ke(-39)');
  assertNear(effectiveEarthRadiusKm(keStd), 8477, 8.5, 'ae(-39)');
  assertNear(gradientFromKe(Infinity), -157.0, 0.2, 'dN/dh for ke->inf');
  assertNear(effectiveEarthRadiusKm(4 / 3), 8494.7, 1.0, 'ae(4/3)');
});

test('G-03: Horizon distances, radio LoS, equal towers, and Earth bulge', () => {
  const cases: Array<[number, number, number]> = [
    [1.5, 4.37, 5.05],
    [10, 11.29, 13.03],
    [30, 19.55, 22.58],
    [100, 35.7, 41.22],
    [300, 61.83, 71.39],
  ];
  for (const [h, geo, rad] of cases) {
    assertNear(horizonDistanceKm(h, 1), geo, 0.02, `geo horizon h=${h}`);
    assertNear(horizonDistanceKm(h, 4 / 3), rad, 0.02, `radio horizon h=${h}`);
  }
  assertNear(losDistanceKm(30, 1.5, 4 / 3), 27.62, 0.02, 'LoS 30m/1.5m');
  assertNear(losDistanceKm(100, 100, 4 / 3), 82.44, 0.02, 'LoS 100m/100m');
  assertNear(equalTowerHeightForLosM(60, 4 / 3), 52.97, 0.05, '60km equal towers');

  assertNear(earthBulgeM(20, 20, 2 / 3), 47.09, 0.02, 'bulge 40km ke=2/3');
  assertNear(earthBulgeM(20, 20, 1), 31.39, 0.02, 'bulge 40km ke=1');
  assertNear(earthBulgeM(20, 20, 4 / 3), 23.54, 0.02, 'bulge 40km ke=4/3');
});

test('G-04: First & second Fresnel zone radii', () => {
  assertNear(fresnelRadiusFromFreqKm(0.9e9, 5, 5, 1), 28.86, 0.03, '0.9G 10km mid');
  assertNear(fresnelRadiusFromFreqKm(2.4e9, 0.5, 0.5, 1), 5.59, 0.01, '2.4G 1km mid');
  assertNear(fresnelRadiusFromFreqKm(6e9, 5, 5, 1), 11.18, 0.02, '6G 10km mid');
  assertNear(fresnelRadiusFromFreqKm(6e9, 20, 20, 1), 22.35, 0.03, '6G 40km mid');
  assertNear(fresnelRadiusFromFreqKm(28e9, 0.1, 0.1, 1), 0.732, 0.002, '28G 200m mid');
  assertNear(fresnelRadiusFromFreqKm(80e9, 1.5, 1.5, 1), 1.676, 0.003, '80G 3km mid');
  assertNear(fresnelRadiusFromFreqKm(6e9, 2, 8, 1), 8.94, 0.02, '6G 2/8km');
  assertNear(fresnelRadiusFromFreqKm(6e9, 12, 28, 1), 20.49, 0.03, '6G 12/28km');
  assertNear(fresnelRadiusFromFreqKm(6e9, 5, 5, 2), 15.81, 0.02, '6G 10km 2nd zone');
});

test('G-05: Spine link clearance (6 GHz, 40 km, 20 m mid hill)', () => {
  const hGraze = minEqualTowerHeightM({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, ke: 4 / 3, frac: 0 });
  assertNear(hGraze, 43.54, 0.05, 'grazing tower height');
  const profGraze = evaluateProfile({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, h1M: hGraze, h2M: hGraze, ke: 4 / 3 });
  assertNear(profGraze.diffLossDb, 6.02, 0.02, 'grazing J');

  const h06_43 = minEqualTowerHeightM({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, ke: 4 / 3, frac: 0.6 });
  assertNear(h06_43, 56.96, 0.05, '0.6r1 tower height ke=4/3');
  const h06_23 = minEqualTowerHeightM({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, ke: 2 / 3, frac: 0.6 });
  assertNear(h06_23, 80.50, 0.05, '0.6r1 tower height ke=2/3');

  const prof06 = evaluateProfile({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, h1M: h06_43, h2M: h06_43, ke: 4 / 3 });
  assertNear(prof06.nu, -0.8485, 0.005, 'nu at 0.6 r1');
  assertNear(prof06.diffLossDb, -0.37, 0.02, 'J at 0.6 r1');
});

test('G-06: Ground reflection coefficients, pseudo-Brewster angle, Rayleigh criterion', () => {
  const avg = GROUND_PRESETS.average;
  const sea = GROUND_PRESETS.sea;
  const wet = GROUND_PRESETS.wet;
  const dry = GROUND_PRESETS.dry;

  const avg1 = evaluateGroundReflection(1e9, 1, avg.epsR, avg.sigma);
  assertNear(avg1.gammaHMag, 0.991, 0.002, 'avg 1deg |Gh|');
  assertNear(avg1.gammaVMag, 0.869, 0.002, 'avg 1deg |Gv|');

  const avg5 = evaluateGroundReflection(1e9, 5, avg.epsR, avg.sigma);
  assertNear(avg5.gammaHMag, 0.954, 0.002, 'avg 5deg |Gh|');
  assertNear(avg5.gammaVMag, 0.482, 0.002, 'avg 5deg |Gv|');

  const avg10 = evaluateGroundReflection(1e9, 10, avg.epsR, avg.sigma);
  assertNear(avg10.gammaHMag, 0.911, 0.002, 'avg 10deg |Gh|');
  assertNear(avg10.gammaVMag, 0.180, 0.002, 'avg 10deg |Gv|');

  const avg30 = evaluateGroundReflection(1e9, 30, avg.epsR, avg.sigma);
  assertNear(avg30.gammaHMag, 0.766, 0.002, 'avg 30deg |Gh|');
  assertNear(avg30.gammaVMag, 0.330, 0.002, 'avg 30deg |Gv|');
  assertNear(avg30.gammaVPhaseDeg, -0.2, 0.3, 'avg 30deg arg Gv');

  const sea5 = evaluateGroundReflection(1e9, 5, sea.epsR, sea.sigma);
  assertNear(sea5.gammaHMag, 0.986, 0.002, 'sea 5deg |Gh|');
  assertNear(sea5.gammaVMag, 0.214, 0.002, 'sea 5deg |Gv|');
  assertNear(sea5.gammaVPhaseDeg, -95.9, 0.5, 'sea 5deg arg Gv');

  const seaB = pseudoBrewster(epsC(sea.epsR, sea.sigma, 1e9));
  assertNear(seaB.angleDeg, 5.22, 0.05, 'sea 1G Brewster');
  assertNear(seaB.minMag, 0.213, 0.002, 'sea 1G min |Gv|');

  assertNear(pseudoBrewster(epsC(wet.epsR, wet.sigma, 1e9)).angleDeg, 10.35, 0.05, 'wet 1G Brewster');
  assertNear(pseudoBrewster(epsC(avg.epsR, avg.sigma, 1e9)).angleDeg, 14.48, 0.05, 'avg 1G Brewster');
  assertNear(pseudoBrewster(epsC(dry.epsR, dry.sigma, 1e9)).angleDeg, 26.57, 0.05, 'dry 1G Brewster');

  const sea100 = pseudoBrewster(epsC(sea.epsR, sea.sigma, 100e6));
  assertNear(sea100.angleDeg, 1.91, 0.05, 'sea 100M Brewster');
  assertNear(sea100.minMag, 0.388, 0.003, 'sea 100M min |Gv|');

  assertNear(roughCritM(C0 / 1e9, (1 * Math.PI) / 180), 2.147, 0.01, 'h_crit 1G 1deg');
  assertNear(roughCritM(C0 / 1e9, (10 * Math.PI) / 180), 0.216, 0.002, 'h_crit 1G 10deg');
  assertNear(roughCritM(C0 / 10e9, (5 * Math.PI) / 180), 0.043, 0.001, 'h_crit 10G 5deg');
});

test('G-07 & G-08: Exact two-ray model (ideal grazing and real average ground)', () => {
  assertNear(breakpointM(30, 1.5, 900e6), 540.4, 0.5, 'bp 900M');
  const nulls = twoRayNullsM(30, 1.5, 900e6, 4);
  assertNear(nulls[0], 270.2, 0.3, 'null 1');
  assertNear(nulls[1], 135.1, 0.2, 'null 2');
  assertNear(nulls[2], 90.1, 0.2, 'null 3');
  assertNear(nulls[3], 67.5, 0.2, 'null 4');
  assertNear(crossoverM(30, 1.5, 900e6), 1621, 2, 'crossover 900M');

  const pts: Array<[number, number, number, number]> = [
    [100, 66.22, 71.53, 46.94],
    [540.4, 80.18, 86.19, 76.24],
    [1000, 88.01, 91.53, 86.94],
    [5000, 114.94, 105.51, 114.89],
    [10000, 126.95, 111.53, 126.94],
  ];
  for (const [d, l2, lfs, ld4] of pts) {
    const res = evaluateTwoRay({ dM: d, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'ideal_grazing' });
    assertNear(res.pathLossDb, l2, 0.03, `ideal 2-ray d=${d}`);
    assertNear(res.fsplDb, lfs, 0.02, `fspl d=${d}`);
    assertNear(res.d4LawDb, ld4, 0.02, `d4 d=${d}`);
  }

  const hg = sampleHeightGain({ dM: 1000, htM: 30, freqHz: 900e6, groundId: 'ideal_grazing', pol: 'v' });
  assertNear(hg.firstMaxHrM, 2.776, 0.005, 'height gain 1st max');
  assertNear(hg.firstNullHrM, 5.552, 0.005, 'height gain 1st null');

  assertNear(breakpointM(25, 1.5, 3.5e9), 1751, 2, 'bp 3.5G');
  assertNear(breakpointM(10, 1.5, 28e9), 5604, 6, 'bp 28G');
  assertNear(breakpointM(60, 1.5, 900e6), 1081, 1, 'bp ht=60m');

  // G-08 Real average ground H / V
  const realPts: Array<[number, number, number]> = [
    [50, 62.71, 68.58],
    [100, 66.88, 72.55],
    [200, 73.19, 76.54],
    [540.4, 80.31, 82.0],
    [1000, 88.08, 88.99],
    [5000, 114.95, 115.06],
  ];
  for (const [d, lh, lv] of realPts) {
    const rh = evaluateTwoRay({ dM: d, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'average', pol: 'h' });
    const rv = evaluateTwoRay({ dM: d, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'average', pol: 'v' });
    assertNear(rh.pathLossDb, lh, 0.05, `real H d=${d}`);
    assertNear(rv.pathLossDb, lv, 0.05, `real V d=${d}`);
  }

  const r100h = evaluateTwoRay({ dM: 100, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'average', pol: 'h' });
  const r100v = evaluateTwoRay({ dM: 100, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'average', pol: 'v' });
  assertNear(r100h.gammaMag, 0.852, 0.003, 'real |Gh| 100m');
  assertNear(r100v.gammaMag, 0.091, 0.003, 'real |Gv| 100m');
});

test('G-09 & G-10: Knife-edge diffraction J(nu), ITU approx, geometry & C1/C3/W2 benchmarks', () => {
  const table: Array<[number, number, number | null]> = [
    [-2, 0.74, null],
    [-1.22, -1.37, null],
    [-1, -1.0, null],
    [-0.8485, -0.37, null],
    [-0.78, -0.01, null],
    [0, 6.02, 6.03],
    [0.5, 10.23, 10.29],
    [1, 13.86, 13.93],
    [2, 19.09, 19.04],
    [2.4, 20.62, 20.54],
    [5, 26.94, 26.81],
  ];
  for (const [nu, exact, itu] of table) {
    assertNear(knifeEdgeLossDb(nu), exact, 0.015, `J(${nu})`);
    if (itu !== null) {
      assertNear(knifeEdgeItuDb(nu), itu, 0.015, `J_itu(${nu})`);
    }
  }
  assertNear(invertKnifeEdgeLoss(12), 0.731, 0.002, 'inv J=12 dB');
  assertNear(invertKnifeEdgeLoss(10), 0.471, 0.002, 'inv J=10 dB');
  assertNear(knifeEdgeAsymptoticDb(5), 26.93, 0.02, 'asymptotic nu=5');

  // G-10 geometry examples
  assertNear(knifeEdgeLossDb(nuFromFreqKm(-10, 5, 5, 900e6)), 1.93, 0.02, '900M h=-10m');
  assertNear(knifeEdgeLossDb(nuFromFreqKm(10, 5, 5, 900e6)), 10.15, 0.02, '900M h=+10m');
  assertNear(knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 900e6)), 16.62, 0.02, '900M h=+30m');
  assertNear(knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 450e6)), 14.12, 0.02, '450M h=+30m');
  assertNear(knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 1800e6)), 19.41, 0.02, '1800M h=+30m');
  assertNear(knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 3500e6)), 22.23, 0.02, '3500M h=+30m');

  // W2 5 km midpoint h=30 m
  const nu700 = nuFromFreqKm(30, 2.5, 2.5, 700e6);
  const nu3500 = nuFromFreqKm(30, 2.5, 2.5, 3.5e9);
  assertNear(nu700, 1.834, 0.005, 'W2 700M nu');
  assertNear(knifeEdgeLossDb(nu700), 18.38, 0.02, 'W2 700M J');
  assertNear(nu3500, 4.100, 0.005, 'W2 3.5G nu');
  assertNear(knifeEdgeLossDb(nu3500), 25.22, 0.02, 'W2 3.5G J');

  // C1 Optimal asymmetric towers
  const c1 = solveOptimalAsymmetricTowers({ preset: 'ridge_12km_35m', dKm: 40, freqHz: 6e9 });
  assertNear(c1.h1M, 100.5, 0.5, 'C1 h1');
  assertNear(c1.h2M, 14.5, 0.5, 'C1 h2');
  assertNear(c1.totalM, 115.0, 0.5, 'C1 total');
});

test('G-11 & G-12: Norton ground wave attenuation, field strength, coverage & valid range', () => {
  assertNear(nortonA(0.1, 0), 0.9639, 0.0005, 'A(0.1,0)');
  assertNear(nortonA(1, 0), 0.6389, 0.0005, 'A(1,0)');
  assertNear(nortonA(10, 0), 0.0694, 0.0005, 'A(10,0)');
  assertNear(nortonA(100, 0), 0.0052, 0.0005, 'A(100,0)');

  const avg = GROUND_PRESETS.average;
  const sea = GROUND_PRESETS.sea;
  const wet = GROUND_PRESETS.wet;
  const dry = GROUND_PRESETS.dry;

  const nd10 = numericalDistance(1, avg.epsR, avg.sigma, 10);
  assertNear(nd10.x, 90, 0.2, 'x 1MHz avg');
  assertNear(nd10.bDeg, 10.08, 0.05, 'b 1MHz avg');
  assertNear(nd10.p, 1.146, 0.005, 'p 10km');
  assertNear(nortonA(nd10.p, nd10.bRad), 0.5293, 0.001, 'A 10km');

  assertNear(evaluateGroundWave({ freqMhz: 1, epsR: sea.epsR, sigma: sea.sigma, pKw: 1, dKm: 50 }).eMvPerM, 5.99, 0.06, 'E sea 50km');
  assertNear(evaluateGroundWave({ freqMhz: 1, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, dKm: 50 }).eMvPerM, 0.757, 0.01, 'E avg 50km');
  assertNear(evaluateGroundWave({ freqMhz: 1, epsR: dry.epsR, sigma: dry.sigma, pKw: 1, dKm: 50 }).eMvPerM, 0.125, 0.002, 'E dry 50km');

  assertNear(evaluateGroundWave({ freqMhz: 0.5, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, dKm: 10 }).ADb, -1.3, 0.1, 'A 0.5M 10km');
  assertNear(evaluateGroundWave({ freqMhz: 1.0, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, dKm: 10 }).ADb, -5.5, 0.1, 'A 1.0M 10km');
  assertNear(evaluateGroundWave({ freqMhz: 1.5, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, dKm: 10 }).ADb, -11.5, 0.1, 'A 1.5M 10km');
  assertNear(evaluateGroundWave({ freqMhz: 10.0, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, dKm: 10 }).ADb, -40.4, 0.2, 'A 10M 10km');

  const covDry = groundWaveCoverageRadiusKm({ freqMhz: 1, epsR: dry.epsR, sigma: dry.sigma, pKw: 1, thresholdMvPerM: 0.5 });
  const covAvg = groundWaveCoverageRadiusKm({ freqMhz: 1, epsR: avg.epsR, sigma: avg.sigma, pKw: 1, thresholdMvPerM: 0.5 });
  const covWet = groundWaveCoverageRadiusKm({ freqMhz: 1, epsR: wet.epsR, sigma: wet.sigma, pKw: 1, thresholdMvPerM: 0.5 });
  const covSea = groundWaveCoverageRadiusKm({ freqMhz: 1, epsR: sea.epsR, sigma: sea.sigma, pKw: 1, thresholdMvPerM: 0.5 });

  assertNear(covDry.radiusKm, 26.2, 0.5, 'cov dry');
  assert.equal(covDry.inValidRange, true);
  assertNear(covAvg.radiusKm, 61.1, 0.5, 'cov avg');
  assert.equal(covAvg.inValidRange, true);
  assertNear(covWet.radiusKm, 87.3, 0.6, 'cov wet');
  assert.equal(covWet.inValidRange, false, 'wet 87.3 km exceeds 80 km flat-Earth limit');
  assert.equal(covSea.inValidRange, false, 'sea exceeds 80 km flat-Earth limit');

  assertNear(validGroundWaveRangeKm(0.5), 100.8, 0.1, 'valid 0.5 MHz');
  assertNear(validGroundWaveRangeKm(1.0), 80.0, 0.1, 'valid 1.0 MHz');
  assertNear(validGroundWaveRangeKm(10.0), 37.1, 0.1, 'valid 10.0 MHz');
});

test('P1–P10 Property Invariants & S1 Mechanism Acceptance', () => {
  // P1: True curved ray vs Equivalent Earth straight ray height above Earth < 0.05 m
  for (const ke of [2 / 3, 1, 4 / 3, 3]) {
    for (const d of [20, 60, 100]) {
      const hTrue = trueEarthRayHeightAboveGroundM(d * 0.4, d, 50, 80, ke);
      const hEquiv = 50 + (80 - 50) * 0.4 - earthBulgeM(d * 0.4, d * 0.6, ke);
      assert.ok(Math.abs(hTrue - hEquiv) < 0.05, `P1 failed for ke=${ke}, d=${d}`);
    }
  }

  // P2: Exact vs approx Fresnel ellipsoid < 1e-3 when d1, d2 >= 20 r1
  const rApprox = fresnelRadiusM(1, C0 / 6e9, 20000, 20000);
  const rExact = fresnelRadiusExactM(1, C0 / 6e9, 20000, 20000);
  assert.ok(Math.abs(rApprox - rExact) / rExact < 1e-3, 'P2 Fresnel exact vs approx');

  // P3: Grazing limit |Gamma + 1| < 0.02 at psi = 0.01 deg
  for (const id of ['sea', 'wet', 'average', 'dry'] as const) {
    const g = GROUND_PRESETS[id];
    const ec = epsC(g.epsR, g.sigma, 1e9);
    const gh = gammaH((0.01 * Math.PI) / 180, ec);
    const gv = gammaV((0.01 * Math.PI) / 180, ec);
    assert.ok(Math.hypot(gh.re + 1, gh.im) < 0.02, `P3 Gh ${id}`);
    assert.ok(Math.hypot(gv.re + 1, gv.im) < 0.02, `P3 Gv ${id}`);
  }

  // P4: Energy bound |Gamma| <= 1 and lossless Brewster = 0 (< 1e-9)
  const ecLossless = epsC(15, 0, 1e9);
  const psiB = Math.atan(1 / Math.sqrt(15));
  assert.ok(groundCMag(gammaV(psiB, ecLossless)) < 1e-9, 'P4 lossless Brewster');
  for (let deg = 0.5; deg <= 89; deg += 5) {
    assert.ok(groundCMag(gammaH((deg * Math.PI) / 180, ecLossless)) <= 1 + 1e-12, 'P4 |Gh| <= 1');
    assert.ok(groundCMag(gammaV((deg * Math.PI) / 180, ecLossless)) <= 1 + 1e-12, 'P4 |Gv| <= 1');
  }

  // P5: d^4 frequency independence < 0.1 dB in far d^4 regime (d >= 6 d_bp(f_high); at 5 d_bp exact sin(x)/x delta is 0.108 dB)
  const dFar = 6 * breakpointM(30, 1.5, 1800e6);
  const l900 = evaluateTwoRay({ dM: dFar, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'ideal_grazing' }).pathLossDb;
  const l1800 = evaluateTwoRay({ dM: dFar, htM: 30, hrM: 1.5, freqHz: 1800e6, groundId: 'ideal_grazing' }).pathLossDb;
  assert.ok(Math.abs(l900 - l1800) < 0.1, `P5 d^4 freq independence diff=${Math.abs(l900 - l1800)}`);

  // P6: Two-ray envelope <= +6.03 dB over FSPL
  for (let d = 40; d <= 2000; d += 17) {
    const r = evaluateTwoRay({ dM: d, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'ideal_grazing' });
    assert.ok(-r.excessLossDb <= 6.03, `P6 envelope at d=${d}: ${-r.excessLossDb}`);
  }

  // P7: Fresnel integral limits & monotonicity
  const csBig = propFresnelCS(50);
  assertNear(csBig.C, 0.5, 0.01, 'P7 C(50)');
  assertNear(csBig.S, 0.5, 0.01, 'P7 S(50)');
  assertNear(diffractionF(0).mag, 0.5, 1e-7, 'P7 |F(0)|');
  let prevJ = knifeEdgeLossDb(0);
  for (let nu = 0.2; nu <= 5; nu += 0.2) {
    const j = knifeEdgeLossDb(nu);
    assert.ok(j > prevJ, `P7 monotonic at nu=${nu}`);
    prevJ = j;
  }

  // P8: ITU approx error < 0.15 dB on [-0.7, 5]
  for (let nu = -0.7; nu <= 5; nu += 0.1) {
    const diff = Math.abs(knifeEdgeItuDb(nu) - knifeEdgeLossDb(nu));
    assert.ok(diff < 0.15, `P8 ITU diff at nu=${nu}: ${diff}`);
  }

  // P9: S3 profile nu matches direct nuFromFreqKm < 1e-3
  const profP9 = evaluateProfile({ preset: 'hill_mid_20m', dKm: 40, freqHz: 6e9, h1M: 30, h2M: 30, ke: 4 / 3 });
  const hExcDirect = 20 + earthBulgeM(20, 20, 4 / 3) - 30;
  const nuDirect = nuFromFreqKm(hExcDirect, 20, 20, 6e9);
  assert.ok(Math.abs(profP9.nu - nuDirect) < 1e-3, `P9 profile nu ${profP9.nu} vs direct ${nuDirect}`);

  // P10: Norton limits
  assertNear(nortonA(1e-6, 0.1), 1, 1e-4, 'P10 p->0');
  assert.ok(Math.abs(2 * 60 * nortonA(60, 0.3) - 1) < 0.1, 'P10 p>=50 asymptotic');

  // S1 Acceptance: 4 golden mechanism presets
  assert.equal(evaluateMechanisms({ freqHz: 1e6, dKm: 50, ground: 'land' }).dominant, 'groundwave');
  assert.equal(evaluateMechanisms({ freqHz: 10e6, dKm: 2000, ground: 'land' }).dominant, 'skywave');
  assert.equal(evaluateMechanisms({ freqHz: 900e6, dKm: 5, ground: 'land' }).dominant, 'los_reflection');
  assert.equal(evaluateMechanisms({ freqHz: 6e9, dKm: 40, ground: 'land', htM: 30, hrM: 30 }).dominant, 'los_reflection');
});
