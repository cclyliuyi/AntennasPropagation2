// Verification suite for Chapter 7 em-kernel/patch: Golden Values G-01~G-12 and Property Tests P1~P9.
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  C0,
  designPatch,
  analyzePatch,
  effectivePermittivity,
  fringingExtensionMm,
  wrongLengthEstimates,
  patchEdgeResistance,
  slotPatternE,
  slotPatternH,
  patchDirectivity,
  cavityModeFrequency,
  cavityWallCurrents,
  cavityFarFieldRaw,
  cavityPatternCuts,
  rinCos2,
  feedPointForR,
  probeReactance,
  sweepResonator,
  computeQBudget,
  te1CutoffGhz,
  cpAxialRatio,
  cpArBandwidth,
  cpGeometryFromSplit,
  sweepCoupledResonators,
  quarterWaveAirMm,
  aipArrayAnalysis,
  snellDeflectionDeg,
  metasurfacePattern,
} from './index.ts';

function near(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

function relNear(actual: number, expected: number, relTol: number, label: string) {
  const tol = Math.max(Math.abs(expected) * relTol, 1e-9);
  near(actual, expected, tol, label);
}

test('G-01: Transmission-line design formulas across all 8 benchmark substrates', () => {
  const cases: [number, number, number, number, number | null, number | null, number][] = [
    [2.45e9, 4.4, 1.6, 37.234, 4.0809, 0.7386, 28.809],
    [10e9, 2.2, 1.588, 11.850, 1.9715, 0.8110, 9.053],
    [2.45e9, 2.2, 1.575, 48.369, 2.1088, 0.8302, 40.471],
    [28e9, 3.0, 0.127, 3.785, 2.8444, 0.0625, 3.049],
    [5.8e9, 3.38, 0.813, 17.464, 3.1432, 0.3901, 13.797],
    [2.45e9, 10.2, 1.27, 25.85, null, null, 19.03],
    [1.57542e9, 20.0, 4.0, 29.36, null, null, 20.34],
    [2.45e9, 4.4, 3.2, 37.234, null, null, 28.10],
  ];

  for (const [f0, epsR, h, expW, expEpsEff, expDL, expL] of cases) {
    const d = designPatch(f0, epsR, h);
    const tolW = expEpsEff === null ? 0.01 : 0.005;
    const tolL = expEpsEff === null ? 0.01 : 0.005;
    near(d.WMm, expW, tolW, `W (${f0 / 1e9}GHz, er=${epsR}, h=${h})`);
    near(d.LMm, expL, tolL, `L (${f0 / 1e9}GHz, er=${epsR}, h=${h})`);
    if (expEpsEff !== null) {
      near(d.epsEff, expEpsEff, 0.0005, `epsEff (${f0 / 1e9}GHz, er=${epsR})`);
    }
    if (expDL !== null) {
      near(d.dLMm, expDL, 0.005, `dL (${f0 / 1e9}GHz, er=${epsR})`);
    }
  }
});

test('G-02: Default FR-4 wrong-estimate comparison values', () => {
  const w = wrongLengthEstimates(2.45e9, 4.4, 1.6);
  near(w.halfLambda0Mm, 61.18, 0.01, 'lambda0/2');
  near(w.halfLambdaDMm, 29.17, 0.01, 'lambda0/(2*sqrt(er))');
  near(w.noFringeMm, 30.29, 0.01, 'c/(2*f0*sqrt(epsEff))');
  near(w.correctLMm, 28.809, 0.005, 'correct L');
});

test('G-03: Slot conductance G1, G12, edge resistance R_edge, and 50 Ohm feed point x0', () => {
  const bench: [number, number, number, number | null, number | null, number, number][] = [
    [10e9, 2.2, 1.588, 1.57, 0.62, 228.4, 3.124],
    [2.45e9, 4.4, 1.6, 0.97, 0.59, 321.4, 10.687],
    [2.45e9, 2.2, 1.575, null, null, 244.7, 14.193],
    [28e9, 3.0, 0.127, null, null, 268.9, 1.092],
    [5.8e9, 3.38, 0.813, null, null, 281.4, 4.987],
  ];

  for (const [f0, epsR, h, expG1, expG12, expR, expX0] of bench) {
    const d = designPatch(f0, epsR, h);
    const r = patchEdgeResistance(d.WMm, d.LMm, d.lambda0Mm);
    const x0 = feedPointForR(r.rEdgeOhm, d.LMm, 50);
    if (expG1 !== null) near(r.g1mS, expG1, 0.02, `G1 (${f0 / 1e9}GHz)`);
    if (expG12 !== null) near(r.g12mS, expG12, 0.02, `G12 (${f0 / 1e9}GHz)`);
    near(r.rEdgeOhm, expR, 0.5, `R_edge (${f0 / 1e9}GHz, er=${epsR})`);
    near(x0, expX0, 0.015, `x0(50 Ohm) (${f0 / 1e9}GHz, er=${epsR})`);
  }
});

test('G-04: Two-slot directivity and E/H HPBW across 5 benchmark patches', () => {
  const bench: [number, number, number, number, number | null, number][] = [
    [10e9, 2.2, 1.588, 7.33, 89.5, 77.0],
    [2.45e9, 4.4, 1.6, 6.08, null, 81.5],
    [2.45e9, 2.2, 1.575, 7.22, 93.0, 76.5],
    [28e9, 3.0, 0.127, 6.63, 115.0, 79.0],
    [5.8e9, 3.38, 0.813, 6.45, 124.5, 80.0],
  ];

  for (const [f0, epsR, h, expD, expE, expH] of bench) {
    const d = designPatch(f0, epsR, h);
    const dir = patchDirectivity(d.WMm, d.LeMm, f0);
    near(dir.directivityDbi, expD, 0.03, `D (${f0 / 1e9}GHz, er=${epsR})`);
    if (expE === null) {
      assert.equal(dir.hpbwEDeg, null, 'Default FR-4 E-plane HPBW should be >= 180 deg (null)');
    } else {
      assert.ok(dir.hpbwEDeg !== null);
      near(dir.hpbwEDeg, expE, 0.5, `HPBW E (${f0 / 1e9}GHz)`);
    }
    assert.ok(dir.hpbwHDeg !== null);
    near(dir.hpbwHDeg, expH, 0.5, `HPBW H (${f0 / 1e9}GHz)`);
  }
});

test('G-05: Cavity mode frequencies (corrected and ideal magnetic wall) for default patch', () => {
  const d = designPatch(2.45e9, 4.4, 1.6);
  const expected: [number, number, number, number][] = [
    [0, 1, 1.993, 1.919],
    [1, 0, 2.450, 2.480],
    [1, 1, 3.158, 3.136],
    [0, 2, 3.986, 3.838],
    [2, 0, 4.900, 4.961],
  ];
  for (const [m, n, expCorr, expIdeal] of expected) {
    const info = cavityModeFrequency(m, n, d.WMm, d.LMm, 4.4, 1.6);
    near(info.fCorrGhz, expCorr, 0.002, `TM${m}${n} corrected`);
    near(info.fIdealGhz, expIdeal, 0.002, `TM${m}${n} ideal`);
  }
});

test('G-06: Feed cos^2 law, -20 dB window, probe reactance, and resonator bandwidth', () => {
  near(rinCos2(1, 0.1, 1), 0.905, 0.001, 'cos^2(0.1pi)');
  near(rinCos2(1, 0.2, 1), 0.655, 0.001, 'cos^2(0.2pi)');
  near(rinCos2(1, 0.3, 1), 0.345, 0.001, 'cos^2(0.3pi)');
  near(rinCos2(1, 0.5, 1), 0, 1e-12, 'cos^2(0.5pi)');

  const d = designPatch(2.45e9, 4.4, 1.6);
  const rEdge = patchEdgeResistance(d.WMm, d.LMm, d.lambda0Mm).rEdgeOhm;
  near(rinCos2(rEdge, 11.69, d.LMm), 27.3, 0.3, 'R_in(11.69mm)');
  near(feedPointForR(rEdge, d.LMm, 61.1), 10.27, 0.02, '-20 dB lower x0');
  near(feedPointForR(rEdge, d.LMm, 40.9), 11.06, 0.02, '-20 dB upper x0');

  const xp1 = probeReactance(1.6, 0.65, 4.4, 2.45e9);
  relNear(xp1.xpOhm, 13.67, 5e-3, 'Xp FR-4 1.6mm');
  relNear(xp1.lpNh, 0.888, 5e-3, 'Lp FR-4 1.6mm');

  const xp2 = probeReactance(3.2, 0.65, 4.4, 2.45e9);
  relNear(xp2.xpOhm, 27.34, 5e-3, 'Xp FR-4 3.2mm');

  const xp3 = probeReactance(1.588, 0.45, 2.2, 10e9);
  relNear(xp3.xpOhm, 41.56, 5e-3, 'Xp 10GHz 2.2');

  const sw = sweepResonator({ f0Hz: 2.45e9, rinOhm: 50, qTotal: 40, xpAtF0Ohm: 0, nPoints: 401 });
  relNear(sw.fbwPct, 1.768, 5e-3, 'Resonator FBW (R=50, Q=40)');
});

test('G-07: Q-factor budget & TE1 surface-wave cutoff across all 8 substrates', () => {
  const cases: [number, number, number, number, number, number, number, number, number, number][] = [
    // f0, er, h, tand, qRad, qD, qC, qT, fbw%, eta%
    [2.45e9, 4.4, 1.6, 0.02, 63.2, 50, 1198, 27.28, 2.59, 43.2],
    [2.45e9, 4.4, 3.2, 0.02, 30.8, 50, 2397, 18.91, 3.74, 61.4],
    [2.45e9, 2.2, 1.575, 0.0009, 49.2, 1111, 1180, 45.27, 1.56, 92.1],
    [2.45e9, 10.2, 1.27, 0.0023, 150.4, 435, 951, 100.0, 0.71, 66.5],
    [1.57542e9, 20.0, 4.0, 0.001, 130.1, 1000, 2402, 109.9, 0.64, 84.4],
    [28e9, 3.0, 0.127, 0.0015, 57.3, 667, 322, 45.33, 1.56, 79.1],
    [28e9, 3.0, 0.5, 0.0015, 13.5, 667, 1266, 13.10, 5.40, 97.0],
    [5.8e9, 3.38, 0.813, 0.0027, 45.2, 370, 937, 38.63, 1.83, 85.4],
  ];

  for (const [f0, er, h, tand, qRad, qD, qC, qT, fbw, eta] of cases) {
    const q = computeQBudget(f0, er, h, tand);
    relNear(q.qRad, qRad, 6e-3, `Qrad (${f0 / 1e9}GHz, er=${er}, h=${h})`);
    relNear(q.qD, qD, 5e-3, `Qd (${er})`);
    relNear(q.qC, qC, 5e-3, `Qc (${er})`);
    relNear(q.qT, qT, 5e-3, `Qt (${er})`);
    near(q.fbwPct, fbw, 0.02, `FBW% (${er}, h=${h})`);
    near(q.etaRadPct, eta, 0.08, `eta% (${er}, h=${h})`);
  }

  near(te1CutoffGhz(1.6, 4.4), 25.4, 0.1, 'TE1 cutoff FR-4 1.6mm');
  near(te1CutoffGhz(0.787, 2.2), 86.9, 0.2, 'TE1 cutoff 0.787mm 2.2');
  near(te1CutoffGhz(0.127, 3.0), 417.3, 0.5, 'TE1 cutoff 0.127mm 3.0');
  near(te1CutoffGhz(0.5, 3.0), 106.0, 0.2, 'TE1 cutoff 0.5mm 3.0');
});

test('G-08: Two-mode CP resonator optimal split, AR, phase diff, and 3 dB AR BW', () => {
  near(cpGeometryFromSplit(1 / 20, 20).splitPct, 5.0, 1e-6, 'Q=20 opt split');
  near(cpGeometryFromSplit(1 / 40, 40).cornerAreaPct, 1.25, 1e-6, 'Q=40 corner area');
  near(cpGeometryFromSplit(1 / 60, 60).aspectRatio, 1.0167, 1e-4, 'Q=60 aspect');

  const opt = cpAxialRatio({ fNorm: 1.0, Q: 40, splitFrac: 1 / 40 });
  assert.ok(opt.arDb <= 0.11, `Optimal AR should be <= 0.11 dB, got ${opt.arDb}`);
  near(Math.abs(opt.phaseDiffDeg), 90.0, 0.1, 'Optimal phase diff');

  const half = cpAxialRatio({ fNorm: 1.0, Q: 40, splitFrac: 0.5 / 40 });
  near(half.arDb, 6.02, 0.03, '0.5/Q AR');
  near(Math.abs(half.phaseDiffDeg), 53.1, 0.15, '0.5/Q phase diff');

  const over = cpAxialRatio({ fNorm: 1.0, Q: 40, splitFrac: 1.5 / 40 });
  near(over.arDb, 3.52, 0.04, '1.5/Q AR');
  near(Math.abs(over.phaseDiffDeg), 112.6, 0.15, '1.5/Q phase diff');

  const bw20 = cpArBandwidth({ Q: 20, splitFrac: 1 / 20 });
  relNear(bw20.arBwPct, 1.735, 1e-2, 'AR BW Q=20');
  const bw40 = cpArBandwidth({ Q: 40, splitFrac: 1 / 40 });
  relNear(bw40.arBwPct, 0.868, 1e-2, 'AR BW Q=40');
});

test('G-09: Coupled two-resonator broadbanding model', () => {
  const base = { r1: 100, q1: 40, f1Ghz: 2.45, r2: 50, q2: 40, f2Ghz: 2.45, z0: 50 };
  relNear(sweepCoupledResonators({ ...base, J: 0.010 }).fbwPct, 2.64, 2e-2, 'J=0.010');
  relNear(sweepCoupledResonators({ ...base, J: 0.015 }).fbwPct, 3.71, 2e-2, 'J=0.015');
  relNear(sweepCoupledResonators({ ...base, J: 0.020 }).fbwPct, 4.72, 2e-2, 'J=0.020');

  const split = sweepCoupledResonators({ ...base, J: 0.025 });
  assert.equal(split.isSplitBand, true, 'J=0.025 should split into 2 bands');
  relNear(split.fbwPct, 2.54, 2e-2, 'J=0.025 max continuous segment');

  const detuned = sweepCoupledResonators({ ...base, f2Ghz: 2.45 * 1.03, J: 0.020 });
  relNear(detuned.fbwPct, 1.71, 2.5e-2, 'f2=1.03*f1, J=0.020');
});

test('G-10 & G-11: PIFA, AiP 4x4/8x8, and Metasurface Generalized Snell benchmarks', () => {
  near(quarterWaveAirMm(2.45e9), 30.59, 0.01, 'lambda/4 2.45GHz');
  near(quarterWaveAirMm(900e6), 83.28, 0.01, 'lambda/4 900MHz');
  near((C0 / (2 * 1.57542e9 * Math.sqrt(20))) * 1000, 21.28, 0.01, 'ceramic lambda_d/2');

  const aip4 = aipArrayAnalysis({ fGhz: 28, nPerSide: 4, spacingLambda: 0.5, scanDeg: 60, cosQ: 1.2 });
  near(aip4.halfLambdaMm, 5.353, 0.005, '28GHz lambda/2');
  near(aip4.apertureLimitDbi, 17.01, 0.02, '4x4 D limit');
  near(aip4.apertureSideMm, 21.41, 0.05, '4x4 side mm');
  near(aip4.scanLossDb, -3.61, 0.02, 'cos^1.2 60 deg scan loss');

  const aip8 = aipArrayAnalysis({ fGhz: 28, nPerSide: 8, spacingLambda: 0.5, scanDeg: 0, cosQ: 1.2 });
  near(aip8.apertureLimitDbi, 23.03, 0.02, '8x8 D limit');
  near(aip8.apertureSideMm, 42.83, 0.05, '8x8 side mm');

  const s60 = snellDeflectionDeg(0.25, 60, 0);
  near(s60.thetaRDeg!, 41.81, 0.01, 'p=lambda/4, 60 deg step');
  const s45 = snellDeflectionDeg(0.25, 45, 0);
  near(s45.thetaRDeg!, 30.00, 0.01, 'p=lambda/4, 45 deg step');
  near(1 / Math.sin((20 * Math.PI) / 180), 2.924, 0.002, 'supercell 20 deg');
  near(1 / Math.sin((30 * Math.PI) / 180), 2.000, 0.002, 'supercell 30 deg');
  near(1 / Math.sin((60 * Math.PI) / 180), 1.155, 0.002, 'supercell 60 deg');
});

test('G-12: Workshop W1/W2/W3 tolerance and bandwidth benchmarks', () => {
  const wifiFbw = ((2483.5 - 2400) / 2441.75) * 100;
  near(wifiFbw, 3.42, 0.02, 'Wi-Fi 2.4G FBW');
  const n257Fbw = ((29.5 - 26.5) / 28.0) * 100;
  near(n257Fbw, 10.71, 0.02, 'n257 FBW');

  const d = designPatch(2.45e9, 4.4, 1.6);
  const fLowEps = analyzePatch(d.WMm, d.LMm, 4.2, 1.6).f0Ghz;
  const fHiEps = analyzePatch(d.WMm, d.LMm, 4.6, 1.6).f0Ghz;
  const driftLoPct = ((fLowEps - 2.45) / 2.45) * 100;
  const driftHiPct = ((fHiEps - 2.45) / 2.45) * 100;
  near(driftLoPct, 2.2, 0.2, 'FR-4 er=4.2 drift +2.2%');
  near(driftHiPct, -2.2, 0.2, 'FR-4 er=4.6 drift -2.2%');

  const w2 = computeQBudget(1.57542e9, 20.0, 4.0, 0.001);
  relNear(w2.qT, 110, 3e-2, 'W2 Qt');
  relNear(w2.bwMhz, 10.1, 3e-2, 'W2 imp BW MHz');
  const w2Cp = cpArBandwidth({ Q: w2.qT, splitFrac: 1 / w2.qT });
  relNear(w2Cp.arBwPct, 0.32, 3e-2, 'W2 AR BW %');
  relNear(w2Cp.arBwFrac * 1575.42, 5.0, 3e-2, 'W2 AR BW MHz');
});

test('Property Tests P1~P9: exact mathematical invariants', () => {
  // P1: design <-> analyze exact inverse (< 1e-9)
  for (const [f0, er, h] of [
    [2.45e9, 4.4, 1.6],
    [5.8e9, 3.38, 0.813],
    [28e9, 3.0, 0.127],
  ]) {
    const d = designPatch(f0, er, h);
    const a = analyzePatch(d.WMm, d.LMm, er, h);
    assert.ok(Math.abs(a.f0Hz - f0) / f0 < 1e-9, `P1 inverse failed for ${f0}`);
  }

  // P2: limits epsR -> 1 => epsEff -> 1; h -> 0 => dL -> 0
  near(effectivePermittivity(30, 1.6, 1.0), 1.0, 1e-12, 'P2 epsR->1');
  near(fringingExtensionMm(30, 1e-7, 4.0), 0.0, 1e-6, 'P2 h->0');

  // P3: TM10 4-wall discrete magnetic current pattern == D2-s4 closed-form (< 1e-3)
  const d = designPatch(2.45e9, 4.4, 1.6);
  const cuts = cavityPatternCuts(1, 0, d.WMm, d.LMm, 4.4, 1.6, 'all', 181);
  for (let i = 0; i < cuts.anglesDeg.length; i++) {
    const th = (Math.abs(cuts.anglesDeg[i]) * Math.PI) / 180;
    const feClosed = slotPatternE(th, d.LeMm, d.lambda0Mm);
    const fhClosed = slotPatternH(th, d.WMm, d.lambda0Mm);
    assert.ok(
      Math.abs(cuts.ePlaneLin[i] - feClosed) < 1e-3,
      `P3 E-plane mismatch at ${cuts.anglesDeg[i]} deg: ${cuts.ePlaneLin[i]} vs ${feClosed}`,
    );
    assert.ok(
      Math.abs(cuts.hPlaneLin[i] - fhClosed) < 1e-3,
      `P3 H-plane mismatch at ${cuts.anglesDeg[i]} deg: ${cuts.hPlaneLin[i]} vs ${fhClosed}`,
    );
  }

  // Also verify TM20 broadside null < -60 dB (S2 acceptance)
  const tm20 = cavityPatternCuts(2, 0, d.WMm, d.LMm, 4.4, 1.6, 'all', 181);
  assert.ok(tm20.broadsideRelDb < -60, `TM20 broadside null expected < -60 dB, got ${tm20.broadsideRelDb}`);

  // P4: TM10 non-radiating walls produce < 1e-10 field at broadside (theta=0)
  const samples = cavityWallCurrents(1, 0, d.WMm, d.LeMm, 64);
  const nonRadBroadside = cavityFarFieldRaw(samples, 0, 0, d.lambda0Mm, 'non-radiating').mag;
  const radBroadside = cavityFarFieldRaw(samples, 0, 0, d.lambda0Mm, 'radiating').mag;
  assert.ok(nonRadBroadside / radBroadside < 1e-10, `P4 non-radiating broadside ratio=${nonRadBroadside / radBroadside}`);

  // P5: cos^2 endpoints
  near(rinCos2(321.4, 0, d.LMm), 321.4, 1e-12, 'P5 R(0)=R_edge');
  near(rinCos2(321.4, d.LMm / 2, d.LMm), 0, 1e-12, 'P5 R(L/2)=0');

  // P6: Q budget conservation eta_rad + eta_d + eta_c == 1
  const qb = computeQBudget(2.45e9, 4.4, 1.6, 0.02);
  near(qb.etaRad + qb.etaD + qb.etaC, 1.0, 1e-12, 'P6 Q conservation');

  // P7: CP condition Delta = 1/Q for Q >= 10 => AR(f0) < 0.15 dB, AR_BW * Q in [0.34, 0.36]
  for (const Q of [15, 25, 40, 80]) {
    const res = cpArBandwidth({ Q, splitFrac: 1 / Q });
    assert.ok(res.arAtF0Db < 0.15, `P7 Q=${Q} AR=${res.arAtF0Db}`);
    assert.ok(
      res.arBwTimesQ >= 0.34 && res.arBwTimesQ <= 0.36,
      `P7 Q=${Q} AR_BW*Q=${res.arBwTimesQ}`,
    );
  }

  // P8: coupled at J=0 reduces to single resonator FBW = 1/(sqrt(2)*Q)
  const c0 = sweepCoupledResonators({
    r1: 50,
    q1: 40,
    f1Ghz: 2.45,
    r2: 50,
    q2: 40,
    f2Ghz: 2.45,
    J: 0,
    z0: 50,
  });
  relNear(c0.fbwPct, (1 / (Math.SQRT2 * 40)) * 100, 5e-3, 'P8 J=0 single resonator');

  // P9: Metasurface Generalized Snell == array numerical peak within < 0.1 deg (N >= 32)
  const meta = metasurfacePattern({ pLambda: 0.25, stepDeg: 60, thetaIDeg: 0, bits: Infinity, nCells: 48 });
  near(meta.peakNumericDeg, meta.thetaRDeg!, 0.1, 'P9 Snell vs numeric peak (60 deg step)');
  const meta2 = metasurfacePattern({ pLambda: 0.25, stepDeg: 45, thetaIDeg: 0, bits: Infinity, nCells: 48 });
  near(meta2.peakNumericDeg, meta2.thetaRDeg!, 0.1, 'P9 Snell vs numeric peak (45 deg step)');
});
