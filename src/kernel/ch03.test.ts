// Chapter 3 Golden Value Benchmarks (G-01..G-14) & Property Invariants (P1..P9)
// Spec v1.0 Appendix A & §9.4

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  C0,
  KT0_DBM_HZ,
  LINK_BUDGET_PRESETS,
  apertureLimit,
  beamSolidAngle,
  cascadeMatchNetwork,
  circularDishGain,
  computeDirectivity,
  computeEfficiencyChain,
  computeFullPatternMetrics,
  computeImpedanceBandwidth,
  cosqExponentFromHpbw,
  effectiveAperture,
  evaluateChallengeC4,
  evaluateLinkBudget,
  evaluatePatternPower,
  friisApertureRatio,
  friisRatio,
  fsplDb,
  gOverT,
  gainFromApertureArea,
  gammaMagFromMismatchLoss,
  gammaMagFromReturnLoss,
  gammaMagFromVswr,
  gaussianPointingLossDb,
  impedanceFromGamma,
  jonesFromParams,
  krausDirectivity,
  lossyAntennaTemp,
  nfToTemp,
  noisePower,
  orthogonalJones,
  polarizationEllipse,
  polarizationLossFactor,
  radarEquation,
  readoutFromGammaMag,
  receiveReconciliation,
  reflectionFromImpedance,
  rlcAnalyticFbw,
  rotateJones,
  seriesRlcImpedance,
  taiPereiraDirectivity,
  xpdFromAr,
} from './metrics/index.ts';
import { integrateGL } from './core/special.ts';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: got ${actual}, expected ${expected} (±${tol})`,
  );
}

function assertRelClose(actual: number, expected: number, relTol: number, label: string) {
  const err = Math.abs(actual - expected) / Math.max(1e-30, Math.abs(expected));
  assert.ok(err <= relTol, `${label}: got ${actual}, expected ${expected} (relErr=${err} > ${relTol})`);
}

// ============================================================
// GOLDEN VALUES G-01 .. G-14
// ============================================================

test('G-01: Half-wave dipole directivity, HPBW, Omega_A, Ae, he', () => {
  const full = computeFullPatternMetrics({ id: 'halfwave', placement: 'wire' });
  assertClose(full.directivity.directivity, 1.6409, 0.0005, 'D');
  assertClose(full.directivity.directivityDbi, 2.151, 0.003, 'D dBi');
  assertClose(full.directivity.omegaASr, 7.658, 0.005, 'Omega_A');
  assert.ok(full.eCut.hpbwDeg !== null);
  assertClose(full.eCut.hpbwDeg!, 78.08, 0.02, 'E-plane HPBW');
  assert.equal(full.hCut.omni, true, 'H-plane should be omnidirectional');

  const rec = receiveReconciliation({ antenna: 'halfwave', freqHz: C0, eFieldPeakVm: 1 });
  assertClose(rec.aeLambda2, 0.13058, 0.0002, 'Ae/lambda^2');
  assertClose(rec.heM, 0.31831, 0.0002, 'he/lambda');
});

test('G-02: Pattern library benchmarks (hertz, cosq, uniformCircular, uniformLine)', () => {
  const hz = computeFullPatternMetrics({ id: 'hertz', placement: 'wire' });
  assertClose(hz.directivity.directivity, 1.5, 1e-4, 'Hertz D');
  assertClose(hz.eCut.hpbwDeg!, 90.0, 0.02, 'Hertz HPBW');

  const cosqCases: [number, number, number, number][] = [
    [1, 4.0, 6.02, 120.0],
    [1.2, 4.4, 6.43, 111.72],
    [2, 6.0, 7.78, 90.0],
    [4, 10.0, 10.0, 65.53],
  ];
  for (const [q, expD, expDbi, expHpbw] of cosqCases) {
    const m = computeFullPatternMetrics({ id: 'cosq', q, placement: 'aperture' });
    assertRelClose(m.directivity.directivity, expD, 1e-3, `cos^${q} D`);
    assertClose(m.directivity.directivityDbi, expDbi, 0.02, `cos^${q} dBi`);
    assertClose(m.eCut.hpbwDeg!, expHpbw, 0.02, `cos^${q} HPBW`);
  }

  const circ = computeFullPatternMetrics({ id: 'uniformCircular', diamLambda: 10, placement: 'aperture' });
  // Exact 2J1(x)/x over forward hemisphere yields 984.74 (29.933 dBi) vs paraxial (pi*10)^2 = 986.96 (29.943 dBi)
  assertRelClose(circ.directivity.directivity, 986.96, 2.5e-3, 'Circular 10lam D');
  assertClose(circ.directivity.directivityDbi, 29.94, 0.02, 'Circular 10lam dBi');
  assertClose(circ.eCut.hpbwDeg!, 5.896, 0.02, 'Circular 10lam HPBW');
  assertClose(circ.eCut.maxSllDb!, -17.57, 0.03, 'Circular 10lam SLL');
  assertClose(circ.beamEfficiency * 100, 83.8, 0.2, 'Circular 10lam beamEff');

  const line = computeFullPatternMetrics({ id: 'uniformLine', lengthLambda: 10, placement: 'wire' });
  assertClose(line.eCut.maxSllDb!, -13.26, 0.03, 'Uniform line SLL');
  // Finite L=10 -> 91.21%; asymptotic L->inf -> 2*Si(2*pi)/pi = 90.28%
  assertClose(line.beamEfficiency * 100, 91.21, 0.1, 'Uniform line L=10 beamEff');
  const lineLong = computeFullPatternMetrics({ id: 'uniformLine', lengthLambda: 80, placement: 'wire' });
  assertClose(lineLong.beamEfficiency * 100, 90.3, 0.2, 'Uniform line long asymptotic beamEff');
});

test('G-03: Beam solid angle, Kraus & Tai-Pereira approximations', () => {
  const omega100 = (4 * Math.PI) / 100;
  assertClose(omega100, 0.12566, 1e-4, 'Omega for D=100');
  const k10 = krausDirectivity(10, 10);
  assertRelClose(k10.linear, 412.5, 1e-3, 'Kraus 10x10');
  assertClose(k10.dbi, 26.15, 0.01, 'Kraus 10x10 dBi');

  const tp10 = taiPereiraDirectivity(10, 10);
  assertRelClose(tp10.linear, 364.1, 1e-3, 'Tai-Pereira 10x10');
  assertClose(tp10.dbi, 25.61, 0.01, 'Tai-Pereira 10x10 dBi');

  const q10 = cosqExponentFromHpbw(10);
  assertClose(q10, 181.81, 0.1, 'q for 10 deg HPBW');
  const d10 = computeDirectivity({ id: 'cosq', q: q10, placement: 'aperture' });
  assertRelClose(d10.directivity, 365.6, 1e-3, 'cosq 10x10 exact D');
  assertClose(d10.directivityDbi, 25.63, 0.01, 'cosq 10x10 exact dBi');

  // Half-wave Kraus error demonstration (A1)
  const kHw = krausDirectivity(78.08, 360);
  assertRelClose(kHw.linear, 1.468, 2e-3, 'Halfwave Kraus');
});

test('G-04: Efficiency chain & Gate G1 target', () => {
  const c = computeEfficiencyChain({
    pinDbm: 30,
    gammaMag: 0.2,
    ecdLinear: 0.8,
    directivityDbi: 6,
  });
  assertClose(c.mismatchLossDb, 0.177, 0.005, 'mismatch loss');
  assertClose(c.ecdDb, -0.969, 0.005, 'ohmic loss');
  assertClose(c.gainDbi, 5.03, 0.005, 'G');
  assertClose(c.realizedGainDbi, 4.85, 0.005, 'Gre');
  assertClose(c.eirpDbm, 34.85, 0.005, 'EIRP');
  assert.ok(c.conservationErrorDb < 1e-9, 'S3 waterfall conservation');

  // Gate G1: Pin=30 dBm, D=8 dBi, VSWR=2, EIRP>=36 dBm -> ecd >= 71.0% (-1.488 dB)
  const g1 = computeEfficiencyChain({
    pinDbm: 30,
    gammaMag: gammaMagFromVswr(2),
    ecdLinear: 0.71,
    directivityDbi: 8,
  });
  assert.ok(g1.eirpDbm >= 36.0, `G1 should pass at 71%: EIRP=${g1.eirpDbm}`);
});

test('G-05: Polarization ellipse (AR, tilt, sense)', () => {
  const c1 = polarizationEllipse(1, 1, -90);
  assertClose(c1.arDb, 0, 0.01, '(1,-90) AR');
  assert.equal(c1.sense, 'RH');

  const c2 = polarizationEllipse(1, 1, 80);
  assertClose(c2.arDb, 1.52, 0.01, '(1,80) AR');
  assertClose(c2.tiltDeg, 45, 0.05, '(1,80) tilt');
  assert.equal(c2.sense, 'LH');

  const c3 = polarizationEllipse(1, 0.8, 90);
  assertClose(c3.arDb, 1.94, 0.01, '(0.8,90) AR');
  assertClose(c3.tiltDeg, 0, 0.05, '(0.8,90) tilt');

  const c4 = polarizationEllipse(1, 1, 45);
  assertClose(c4.arDb, 7.66, 0.01, '(1,45) AR');
  assertClose(c4.tiltDeg, 45, 0.05, '(1,45) tilt');

  const c5 = polarizationEllipse(1, 0.5, 60);
  assertClose(c5.arDb, 7.90, 0.01, '(0.5,60) AR');
  assertClose(c5.tiltDeg, 16.85, 0.05, '(0.5,60) tilt');
  assert.equal(c5.sense, 'LH');
});

test('G-06: Polarization Loss Factor (PLF) and XPD', () => {
  const lin0 = jonesFromParams(Infinity, 0, 'linear');
  const lin30 = jonesFromParams(Infinity, 30, 'linear');
  const lin60 = jonesFromParams(Infinity, 60, 'linear');
  const rh = jonesFromParams(0, 0, 'RH');
  const lh = jonesFromParams(0, 0, 'LH');
  const ell3Rh0 = jonesFromParams(3, 0, 'RH');
  const ell3Rh90 = jonesFromParams(3, 90, 'RH');

  assertClose(polarizationLossFactor(lin0, lin30).plf, 0.75, 0.0005, 'lin-lin 30');
  assertClose(polarizationLossFactor(lin0, lin60).plf, 0.25, 0.0005, 'lin-lin 60');
  assertClose(polarizationLossFactor(lin0, rh).plf, 0.5, 0.0005, 'lin-circ');
  assertClose(polarizationLossFactor(rh, lh).plf, 0, 1e-9, 'RH-LH');
  assertClose(polarizationLossFactor(ell3Rh0, rh).plf, 0.9716, 0.0005, 'AR3 vs RH');
  assertClose(polarizationLossFactor(ell3Rh0, rh).plfDb, -0.125, 0.01, 'AR3 vs RH dB');
  assertClose(polarizationLossFactor(ell3Rh0, lh).plf, 0.0284, 0.0005, 'AR3 vs LH');
  assertClose(polarizationLossFactor(ell3Rh0, lh).plfDb, -15.47, 0.02, 'AR3 vs LH dB');
  assertClose(polarizationLossFactor(ell3Rh0, ell3Rh0).plf, 1.0, 1e-6, 'AR3 aligned');
  assertClose(polarizationLossFactor(ell3Rh0, ell3Rh90).plf, 0.8896, 0.0005, 'AR3 orthogonal');
  assertClose(polarizationLossFactor(ell3Rh0, ell3Rh90).plfDb, -0.508, 0.01, 'AR3 orthogonal dB');

  const xpdCases: [number, number][] = [
    [0.5, 30.82],
    [1, 24.81],
    [3, 15.34],
    [6, 9.57],
  ];
  for (const [arDb, expXpd] of xpdCases) {
    assertClose(xpdFromAr(Math.pow(10, arDb / 20)), expXpd, 0.02, `XPD(${arDb} dB)`);
  }
});

test('G-07: Reflection 4-meter conversion table and load impedances', () => {
  const table: [number, number, number, number][] = [
    [0.1, 1.222, 20.0, 0.044],
    [0.2, 1.5, 13.98, 0.177],
    [1 / 3, 2.0, 9.54, 0.512],
    [0.5, 3.0, 6.02, 1.249],
    [Math.SQRT1_2, 5.828, 3.01, 3.01],
  ];
  for (const [g, v, rl, ml] of table) {
    const r = readoutFromGammaMag(g);
    assertClose(r.vswr, v, 0.002, `VSWR(${g})`);
    assertClose(r.returnLossDb, rl, 0.01, `RL(${g})`);
    assertClose(r.mismatchLossDb, ml, 0.005, `ML(${g})`);
  }

  const zHw = reflectionFromImpedance({ r: 73.08, x: 42.52 }, 50);
  assertClose(zHw.gammaMag, 0.3715, 0.001, 'halfwave |Gamma|');
  assertClose(zHw.gammaPhaseDeg, 42.45, 0.05, 'halfwave phase');
  assertClose(zHw.vswr, 2.182, 0.002, 'halfwave VSWR');
  assertClose(zHw.returnLossDb, 8.6, 0.01, 'halfwave RL');
  assertClose(zHw.mismatchLossDb, 0.645, 0.005, 'halfwave ML');

  const z25 = reflectionFromImpedance({ r: 25, x: 25 }, 50);
  assertClose(z25.gammaMag, 0.4472, 0.001, '25+j25 |Gamma|');
  assertClose(z25.gammaPhaseDeg, 116.57, 0.05, '25+j25 phase');
  assertClose(z25.vswr, 2.618, 0.002, '25+j25 VSWR');
});

test('G-08: Series RLC bandwidth and 25+j25 single-element shunt C match', () => {
  const f0 = 2.45e9;
  const qCases: [number, number][] = [
    [5, 14.142],
    [10, 7.071],
    [20, 3.536],
    [50, 1.414],
  ];
  for (const [Q, expPct] of qCases) {
    const bw = computeImpedanceBandwidth(
      (f) => seriesRlcImpedance(f, f0, 50, Q),
      f0,
      2,
      50,
    );
    assertRelClose(bw.fbwPct, expPct, 1e-3, `RLC FBW Q=${Q}`);
  }

  // 25+j25 Ohm + shunt 1.299 pF @ 2.45 GHz => |Gamma| < 1e-3
  const matchedZ = cascadeMatchNetwork(
    { r: 25, x: 25 },
    [{ topology: 'shunt', kind: 'C', value: 1.2992 }],
    2.45e9,
  );
  const gMatched = reflectionFromImpedance(matchedZ, 50);
  assert.ok(gMatched.gammaMag < 1e-3, `Matched |Gamma|=${gMatched.gammaMag} should be < 1e-3`);
});

test('G-09: Effective aperture & 1 m parabolic dish gain', () => {
  assertRelClose(effectiveAperture(1, 1), 0.07958, 1e-3, 'iso Ae/lam^2');
  assertRelClose(effectiveAperture(1.5, 1), 0.11937, 1e-3, 'hertz Ae/lam^2');
  const hw = computeDirectivity({ id: 'halfwave', placement: 'wire' });
  assertRelClose(effectiveAperture(hw.directivity, 1), 0.13058, 1e-3, 'hw Ae/lam^2');
  assertRelClose(effectiveAperture(hw.directivity, C0 / 100e6), 1.174, 1e-3, 'hw 100MHz Ae');
  assertRelClose(effectiveAperture(hw.directivity, C0 / 2.45e9) * 1e4, 19.55, 1e-3, 'hw 2.45GHz Ae cm2');
  assertRelClose(effectiveAperture(1, C0 / 2.4e9) * 1e4, 12.417, 1e-3, 'lam^2/4pi 2.4GHz');
  assertRelClose(effectiveAperture(1, C0 / 28e9) * 1e4, 0.0912, 1e-3, 'lam^2/4pi 28GHz');

  const dish = circularDishGain(1.0, 12e9, 0.6);
  assertRelClose(dish.aeM2, 0.4712, 1e-3, '1m dish Ae');
  assertClose(dish.gainDbi, 39.77, 0.02, '1m dish 12GHz gain');
});

test('G-10: Receive reconciliation & noise temperature', () => {
  const rec = receiveReconciliation({ antenna: 'halfwave', freqHz: 100e6, eFieldPeakVm: 1e-3 });
  assertRelClose(rec.vocV * 1e3, 0.954, 1e-3, 'Voc mV');
  assertRelClose(rec.powerDensityWm2 * 1e9, 1.327, 1e-3, 'S nW/m2');
  assertRelClose(rec.prByVoltageW * 1e9, 1.558, 1e-3, 'Pr(V) nW');
  assertRelClose(rec.prByApertureW * 1e9, 1.558, 1e-3, 'Pr(Ae) nW');

  const nfCases: [number, number][] = [
    [0.5, 35.4],
    [1, 75.1],
    [3, 288.6],
    [6, 864.5],
  ];
  for (const [nf, expTe] of nfCases) {
    assertRelClose(nfToTemp(nf), expTe, 2e-3, `Te(NF=${nf})`);
  }
  assertClose(lossyAntennaTemp(50, 0.8), 98.0, 0.1, 'Ta lossy');
  assertClose(gOverT(40, 150), 18.24, 0.01, 'G/T');
});

test('G-11: Free-Space Path Loss & thermal noise floor', () => {
  assertClose(fsplDb(2.4e9, 100), 80.05, 0.01, 'FSPL 2.4G/100m');
  assertClose(fsplDb(2.4e9, 1000), 100.05, 0.01, 'FSPL 2.4G/1km');
  assertClose(fsplDb(3.5e9, 500), 97.31, 0.01, 'FSPL 3.5G/500m');
  assertClose(fsplDb(28e9, 200), 107.41, 0.01, 'FSPL 28G/200m');
  assertClose(fsplDb(12e9, 35_786_000), 205.11, 0.01, 'FSPL 12G/GEO');
  assertClose(fsplDb(12e9, 550_000), 168.84, 0.01, 'FSPL 12G/LEO');
  assertClose(KT0_DBM_HZ, -173.98, 0.01, 'kT0');
  const nWifi = noisePower(290 * Math.pow(10, 0.6), 20e6);
  assertClose(nWifi.nDbm, -94.96, 0.01, '20MHz NF6 noise');
});

test('G-12: All 6 S7 Link Budget presets match Spec Table', () => {
  const wifi = evaluateLinkBudget(LINK_BUDGET_PRESETS.wifi.input);
  assertClose(wifi.fsplDb, 80.05, 0.01, 'WiFi FSPL');
  assertClose(wifi.prDbm, -56.05, 0.01, 'WiFi Pr');
  assertClose(wifi.noiseDbm, -94.96, 0.01, 'WiFi Noise');
  assertClose(wifi.snrDb, 38.91, 0.01, 'WiFi SNR');

  const ble = evaluateLinkBudget(LINK_BUDGET_PRESETS.ble.input);
  assertClose(ble.fsplDb, 60.2, 0.01, 'BLE FSPL');
  assertClose(ble.marginDb, 34.8, 0.01, 'BLE margin');
  assertRelClose(ble.maxRangeM, 550, 5e-3, 'BLE maxRange');

  const mm = evaluateLinkBudget(LINK_BUDGET_PRESETS.mmwave.input);
  assertClose(mm.fsplDb, 107.41, 0.01, 'mmWave FSPL');
  assertClose(mm.prDbm, -42.41, 0.01, 'mmWave Pr');
  assertClose(mm.snrDb, 36.55, 0.01, 'mmWave SNR');

  const sat = evaluateLinkBudget(LINK_BUDGET_PRESETS.sat_tv.input);
  assertClose(sat.fsplDb, 205.63, 0.01, 'SatTV FSPL');
  assertClose(sat.effectiveGrDbi, 35.68, 0.01, 'SatTV Gr');
  assertClose(sat.gOverTDbK, 14.89, 0.01, 'SatTV G/T');
  assertClose(sat.snrDb, 14.3, 0.01, 'SatTV C/N');

  const ds = evaluateLinkBudget(LINK_BUDGET_PRESETS.deep_space.input);
  assertClose(ds.fsplDb, 318.56, 0.01, 'DeepSpace FSPL');
  assertClose(ds.prDbm, -152.94, 0.01, 'DeepSpace Pr');
  assertClose(ds.cn0DbHz, 32.65, 0.01, 'DeepSpace C/N0');

  const rad = evaluateLinkBudget(LINK_BUDGET_PRESETS.x_radar.input);
  assertClose(rad.prDbm, -103.44, 0.01, 'Radar Pr');
  assertRelClose(rad.prW, 4.529e-14, 1e-3, 'Radar Pr W');
  assertRelClose(rad.maxRangeM, 8200, 5e-3, 'Radar Rmax');

  const radDouble = radarEquation({ freqHz: 10e9, rangeM: 20_000, ptW: 1000, gainLinear: 1000, sigmaM2: 1 });
  assertClose(radDouble.prDbm - rad.prDbm, -12.04, 0.01, 'Radar 2x range = -12.04 dB');
});

test('G-13: Fixed Gain vs Fixed Aperture frequency trap (3.5 -> 28 GHz)', () => {
  const f1 = 3.5e9;
  const f2 = 28e9;
  const d = 100;
  const fg1 = fsplDb(f1, d);
  const fg2 = fsplDb(f2, d);
  assertClose(fg1, 83.33, 0.01, '3.5 GHz FSPL');
  assertClose(fg2, 101.39, 0.01, '28 GHz FSPL');
  assertClose(-(fg2 - fg1), -18.06, 0.01, 'Fixed gain delta');

  const fa1 = friisApertureRatio({ freqHz: f1, distanceM: d, aetM2: 0.01, aerM2: 0.01 });
  const fa2 = friisApertureRatio({ freqHz: f2, distanceM: d, aetM2: 0.01, aerM2: 0.01 });
  assertClose(fa1.ratioDb, -58.66, 0.01, 'Fixed aperture 3.5 GHz');
  assertClose(fa2.ratioDb, -40.59, 0.01, 'Fixed aperture 28 GHz');
  assertClose(fa2.ratioDb - fa1.ratioDb, 18.07, 0.01, 'Fixed aperture delta');

  const g1 = gainFromApertureArea(0.01, C0 / f1, 1);
  const g2 = gainFromApertureArea(0.01, C0 / f2, 1);
  assertClose(g1.gainDbi, 12.34, 0.01, '100cm2 @ 3.5GHz');
  assertClose(g2.gainDbi, 30.4, 0.01, '100cm2 @ 28GHz');
});

test('G-14: Workshop W1-W3, Challenge C4, Pointing Loss, Aperture Limit', () => {
  // W1
  assertClose(fsplDb(5.8e9, 5000), 121.7, 0.01, 'W1 FSPL');
  const d53 = circularDishGain(0.534, 5.8e9, 0.6);
  assertClose(d53.gainDbi, 28.0, 0.15, 'W1 53.4cm dish');
  assertClose(d53.hpbwEstDeg, 6.8, 0.15, 'W1 53.4cm HPBW');

  // W2
  assertClose(fsplDb(868e6, 10_000), 111.22, 0.01, 'W2 FSPL');
  const w2Margin = 14 + 2 + 2 - fsplDb(868e6, 10_000) - -137;
  assertClose(w2Margin, 43.78, 0.02, 'W2 margin');

  // W3 radar Rmax
  const w3 = evaluateLinkBudget({
    ...LINK_BUDGET_PRESETS.x_radar.input,
    freqHz: 10e9,
    distanceM: 1000,
    ptDbm: 50, // 100 W
    gtDbi: 33,
    grDbi: 33,
    sigmaDbsm: -20, // 0.01 m^2
    reqMode: 'sensitivity',
    sensitivityDbm: -110,
  });
  assertRelClose(w3.maxRangeM, 3664, 5e-3, 'W3 Rmax 0.01 m2');

  // C4 optimal equal-gain vs asymmetric EIRP ceiling
  const c4Opt = evaluateChallengeC4({ ptDbm: 20, txDiamCm: 11.77, rxDiamCm: 11.77 });
  assert.equal(c4Opt.passed, true, 'C4 optimal passes');
  assertClose(c4Opt.txGainDbi, 14.87, 0.03, 'C4 opt gain');
  assertRelClose(c4Opt.areaSumM2, 0.02177, 5e-3, 'C4 opt area sum');
  assert.ok(c4Opt.score >= 98, `C4 opt score=${c4Opt.score}`);

  const c4Asym = evaluateChallengeC4({ ptDbm: 20, txDiamCm: 15.04, rxDiamCm: 9.22 });
  assertRelClose(c4Asym.areaSumM2, 0.02443, 5e-3, 'C4 asym area sum');

  // Pointing loss
  assertClose(gaussianPointingLossDb(0.1, 1).lossDb, 0.12, 1e-4, 'pointing 0.1');
  assertClose(gaussianPointingLossDb(0.25, 1).lossDb, 0.75, 1e-4, 'pointing 0.25');
  assertClose(gaussianPointingLossDb(0.5, 1).lossDb, 3.0, 1e-4, 'pointing 0.5');

  // Aperture limit (5 cm square @ 5.8 GHz -> 10.7 dBi)
  const lim = apertureLimit(5.8, 0.0025, 20);
  assertClose(lim.dMaxDbi, 10.7, 0.1, '5cm @ 5.8GHz limit');
  assert.equal(lim.feasible, false);
});

// ============================================================
// PROPERTY INVARIANTS P1 .. P9
// ============================================================

test('P1: Normalization (1/4pi) oint D(theta, phi) dOmega = 1 (< 1e-5)', () => {
  const specs = [
    { id: 'isotropic' as const },
    { id: 'hertz' as const },
    { id: 'halfwave' as const },
    { id: 'cosq' as const, q: 4 },
    { id: 'uniformLine' as const, lengthLambda: 5 },
    { id: 'uniformCircular' as const, diamLambda: 6 },
  ];
  for (const spec of specs) {
    const dRes = computeDirectivity(spec);
    const omega = beamSolidAngle(spec);
    const integralOver4Pi = (dRes.directivity * omega) / (4 * Math.PI);
    assertClose(integralOver4Pi, 1.0, 1e-5, `P1 ${spec.id}`);
    // Also cross-verify direct GL integration of D * |F|^2 * sin(theta)
    const directInt =
      (2 *
        Math.PI *
        integrateGL(
          (th) => dRes.directivity * evaluatePatternPower(spec, th, 0) * Math.sin(th),
          0,
          Math.PI,
          24,
        )) /
      (4 * Math.PI);
    assertClose(directInt, 1.0, 1e-4, `P1 independent integral ${spec.id}`);
  }
});

test('P2: cos^q numerical D matches closed-form 2(q+1) (< 1e-5 for q in [0.5, 200])', () => {
  for (const q of [0.5, 1, 2, 5, 15, 50, 120, 200]) {
    const d = computeDirectivity({ id: 'cosq', q, placement: 'aperture' }).directivity;
    assertRelClose(d, 2 * (q + 1), 1e-5, `P2 cos^${q}`);
  }
});

test('P3: PLF completeness PLF(rho_a) + PLF(rho_a_perp) = 1', () => {
  const waves = [
    polarizationEllipse(1, 0.7, -55).jones,
    polarizationEllipse(0.4, 1.2, 130).jones,
    jonesFromParams(0, 0, 'RH'),
    jonesFromParams(Infinity, 37, 'linear'),
  ];
  const rx = jonesFromParams(4.2, 23, 'LH');
  const rxPerp = orthogonalJones(rx);
  for (const w of waves) {
    const sum = polarizationLossFactor(rx, w).plf + polarizationLossFactor(rxPerp, w).plf;
    assertClose(sum, 1.0, 1e-12, 'P3 completeness');
  }
});

test('P4: PLF rotation invariance', () => {
  const rx = jonesFromParams(3.5, 12, 'RH');
  const w = polarizationEllipse(1, 0.65, -72).jones;
  const base = polarizationLossFactor(rx, w).plf;
  for (const ang of [17, 45, 90, 133, -64]) {
    const rot = polarizationLossFactor(rotateJones(rx, ang), rotateJones(w, ang)).plf;
    assertClose(rot, base, 1e-12, `P4 rotate ${ang} deg`);
  }
});

test('P5: Reflection 4-meter round-trip consistency (< 1e-12)', () => {
  for (const g of [0.05, 0.2, 1 / 3, 0.5, 0.7071, 0.92]) {
    const r = readoutFromGammaMag(g);
    assertClose(gammaMagFromVswr(r.vswr), g, 1e-12, `P5 VSWR roundtrip ${g}`);
    assertClose(gammaMagFromReturnLoss(r.returnLossDb), g, 1e-12, `P5 RL roundtrip ${g}`);
    assertClose(gammaMagFromMismatchLoss(r.mismatchLossDb), g, 1e-12, `P5 ML roundtrip ${g}`);
  }
  // Smith forward/inverse roundtrip
  const z0 = 50;
  const zIn = { r: 37.5, x: -64.2 };
  const ref = reflectionFromImpedance(zIn, z0);
  const zBack = impedanceFromGamma(ref.gammaRe, ref.gammaIm, z0);
  assertClose(zBack.r, zIn.r, 1e-11, 'Smith R roundtrip');
  assertClose(zBack.x, zIn.x, 1e-11, 'Smith X roundtrip');
});

test('P6: Series RLC numerical bandwidth vs analytic (s-1)/(Q*sqrt(s)) (< 1e-3 for Q>=5)', () => {
  const f0 = 2.45e9;
  for (const Q of [5, 10, 25, 80]) {
    for (const s of [1.5, 2, 3]) {
      const numFbw = computeImpedanceBandwidth((f) => seriesRlcImpedance(f, f0, 50, Q), f0, s, 50).fbwPct / 100;
      const anaFbw = rlcAnalyticFbw(Q, s);
      assertRelClose(numFbw, anaFbw, 1e-3, `P6 Q=${Q}, s=${s}`);
    }
  }
});

test('P7: Receive power two methods |Voc|^2/(8Rr) === S*Ae (< 1e-4)', () => {
  for (const ant of ['hertz', 'halfwave'] as const) {
    const r = receiveReconciliation({ antenna: ant, freqHz: 300e6, eFieldPeakVm: 2.5e-3 });
    assert.ok(r.relDiff < 1e-4, `P7 ${ant} relDiff=${r.relDiff}`);
  }
});

test('P8: Friis reciprocity & gain-form === aperture-form', () => {
  const f = 5.8e9;
  const d = 1200;
  const lam = C0 / f;
  const gt = 25;
  const gr = 140;
  const f1 = friisRatio({ freqHz: f, distanceM: d, gtLinear: gt, grLinear: gr });
  const f2 = friisRatio({ freqHz: f, distanceM: d, gtLinear: gr, grLinear: gt });
  assertClose(f1.ratioDb, f2.ratioDb, 1e-12, 'P8 reciprocity');

  const aet = effectiveAperture(gt, lam);
  const aer = effectiveAperture(gr, lam);
  const fa = friisApertureRatio({ freqHz: f, distanceM: d, aetM2: aet, aerM2: aer });
  assertClose(f1.ratioDb, fa.ratioDb, 1e-12, 'P8 gain vs aperture form');
});

test('P9: LinkBudget waterfall conservation (< 1e-9 dB) across all presets + custom slots', () => {
  for (const key of Object.keys(LINK_BUDGET_PRESETS) as (keyof typeof LINK_BUDGET_PRESETS)[]) {
    const base = LINK_BUDGET_PRESETS[key].input;
    const withLosses = {
      ...base,
      txFeederLossDb: 1.2,
      txMismatchLossDb: 0.51,
      polLossDb: 0.35,
      pointingLossDb: 0.75,
      rxMismatchLossDb: 0.18,
      rxFeederLossDb: 0.9,
      slots: { groundLossDb: 6.5, atmoLossDb: 1.4, fadingLossDb: 8.0 },
    };
    const res = evaluateLinkBudget(withLosses);
    assert.ok(
      res.conservationErrorDb < 1e-9,
      `P9 ${key}: conservation error = ${res.conservationErrorDb}`,
    );
  }
});
