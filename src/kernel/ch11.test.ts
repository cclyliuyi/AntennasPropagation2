import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPMAN_SHAPE_FACTOR,
  DEFAULT_NOON_LAYERS,
  FP2_COEFF,
  FP_COEFF_HZ,
  GNSS_FREQS_MHZ,
  K403,
  K_FARADAY,
  KAPPA_DB_KM_COEFF,
  KAPPA_NP_COEFF,
  R_EARTH_KM,
  SINGLE_F2_LAYER,
  buildProfileLUT,
  chapmanLayerNe,
  chapmanPeak,
  computeDiurnalWindowSeries,
  computeVtec,
  dLayerCrossing,
  evalDiurnalWindowAt,
  faradayFromTec,
  faradayPlf,
  faradayProfileIntegral,
  flatEarthObliqueTurningHeightKm,
  freqForRotationDegMhz,
  fresnelScaleM,
  gnssSingleFreq,
  gyroFreqMhz,
  ionoFreeCombo,
  mappingThinShell,
  maxSingleHop,
  minFreqForMaxPlfMhz,
  mirrorGeometry,
  mufMirror,
  mufRayTraced,
  physicalAbsorptionKappa,
  plasmaDispersion,
  plasmaFreqMhz,
  recommendFreqFromList,
  simulatePhaseScreen,
  skipDistance,
  skipFlatMirrorKm,
  teachingAbsorptionDb,
  tecFromCodeDiff,
  traceRay,
  verticalSounding,
} from './propIono/index.ts';

function assertRel(actual: number, expected: number, relTol: number, label: string) {
  const err = Math.abs(actual - expected) / Math.max(1e-12, Math.abs(expected));
  assert.ok(
    err <= relTol,
    `${label}: expected ${expected} ± ${(relTol * 100).toFixed(3)}%, got ${actual} (rel err ${(err * 100).toFixed(4)}%)`,
  );
}

function assertAbs(actual: number, expected: number, absTol: number, label: string) {
  const err = Math.abs(actual - expected);
  assert.ok(
    err <= absTol,
    `${label}: expected ${expected} ± ${absTol}, got ${actual} (abs err ${err.toFixed(5)})`,
  );
}

describe('Chapter 11 Ionosphere & Skywave Kernel — Golden Benchmarks G-01..G-12', () => {
  it('G-01: Plasma frequency constants and N_e table (rel 1e-4)', () => {
    assertRel(FP_COEFF_HZ, 8.9787, 1e-4, 'FP_COEFF_HZ');
    assertRel(FP2_COEFF, 80.616, 1e-4, 'FP2_COEFF');
    const cases: Array<[number, number]> = [
      [1e9, 0.28393],
      [1e10, 0.89787],
      [1e11, 2.8393],
      [1.5e11, 3.4774],
      [5e11, 6.3489],
      [1e12, 8.9787],
      [2e12, 12.6977],
    ];
    for (const [ne, expMhz] of cases) {
      assertRel(plasmaFreqMhz(ne), expMhz, 2e-4, `fp(${ne})`);
    }
  });

  it('G-02: Refractive index, phase velocity & group velocity (rel 1e-4)', () => {
    const fp = 8.98;
    const d10 = plasmaDispersion(10, fp);
    assertRel(d10.n, 0.4400, 1e-3, 'n(10)');
    assertRel(d10.vpOverC, 2.2728, 1e-3, 'vp/c(10)');
    assertRel(d10.vgOverC, 0.4400, 1e-3, 'vg/c(10)');

    const d15 = plasmaDispersion(15, fp);
    assertRel(d15.n, 0.8010, 1e-3, 'n(15)');
    assertRel(d15.vpOverC, 1.2484, 1e-3, 'vp/c(15)');

    const d30 = plasmaDispersion(30, fp);
    assertRel(d30.n, 0.9541, 1e-3, 'n(30)');
    assertRel(d30.vpOverC, 1.0481, 1e-3, 'vp/c(30)');

    const dL1 = plasmaDispersion(1575.42, fp);
    assertRel(dL1.n, 0.999984, 1e-5, 'n(L1)');

    const d2fp = plasmaDispersion(2 * fp, fp);
    assertRel(d2fp.vpOverC, 1.1547, 1e-4, 'vp/c(2fp)');
    assertRel(d2fp.vgOverC, 0.8660, 1e-4, 'vg/c(2fp)');
  });

  it('G-03: Chapman layer altitude table, solar zenith shifts & VTEC split', () => {
    const f2 = { Nm: 1e12, hm: 300, H: 50 };
    const altCases: Array<[number, number, number]> = [
      [150, 3.214e8, 0.161],
      [200, 1.114e11, 2.997],
      [250, 6.983e11, 7.503],
      [300, 1.000e12, 8.979],
      [350, 8.320e11, 8.190],
      [400, 5.668e11, 6.760],
      [500, 2.211e11, 4.222],
    ];
    for (const [h, expNe, expFp] of altCases) {
      const ne = chapmanLayerNe(h, f2, 0);
      assertRel(ne, expNe, 2e-3, `Ne(${h})`);
      assertRel(plasmaFreqMhz(ne), expFp, 2e-3, `fp(${h})`);
    }

    const p30 = chapmanPeak(f2, 30);
    assertAbs(p30.hmPeakKm, 307.2, 0.1, 'hm(30°)');
    assertRel(p30.NmPeak, 9.306e11, 1e-3, 'Nm(30°)');

    const p60 = chapmanPeak(f2, 60);
    assertAbs(p60.hmPeakKm, 334.7, 0.1, 'hm(60°)');
    assertRel(p60.NmPeak, 7.071e11, 1e-3, 'Nm(60°)');

    const p75 = chapmanPeak(f2, 75);
    assertAbs(p75.hmPeakKm, 367.6, 0.1, 'hm(75°)');
    assertRel(p75.NmPeak, 5.087e11, 1e-3, 'Nm(75°)');

    const vtec = computeVtec(SINGLE_F2_LAYER, 0, 1500);
    assertRel(vtec.totalTecu, 20.66, 2e-3, 'VTEC total');
    assertRel(vtec.belowPeakTecu, 6.56, 3e-3, 'VTEC bottomside');
    assertRel(vtec.abovePeakTecu, 14.11, 3e-3, 'VTEC topside');
    assertRel(CHAPMAN_SHAPE_FACTOR, 4.1327, 1e-4, 'Chapman shape factor');
  });

  it('G-04: Vertical sounding true height & virtual height (Gaussian quadrature)', () => {
    const cases: Array<[number, number, number, number]> = [
      [2, 188.9, 204.1, 0.005],
      [3, 200.0, 219.2, 0.005],
      [5, 220.1, 249.3, 0.005],
      [7, 242.8, 290.7, 0.005],
      [8, 258.6, 328.2, 0.005],
      [8.5, 270.2, 364.9, 0.005],
      [8.9, 287.3, 455.7, 0.005],
      [8.97, 295.7, 566.1, 0.02],
    ];
    for (const [f, expHr, expHv, hvTol] of cases) {
      const res = verticalSounding(f, SINGLE_F2_LAYER, 0);
      assert.equal(res.penetrates, false, `should reflect at ${f} MHz`);
      assertAbs(res.trueHeightKm!, expHr, 0.2, `h_r(${f})`);
      assertRel(res.virtualHeightKm!, expHv, hvTol, `h'(${f})`);
    }
    const pen = verticalSounding(8.98, SINGLE_F2_LAYER, 0);
    assert.equal(pen.penetrates, true, '8.98 MHz should penetrate');
  });

  it('G-05: Spherical mirror geometry & MUF table', () => {
    const mh300 = maxSingleHop(300);
    assertRel(mh300.maxHopKm, 3836, 1e-3, 'maxHop(300)');
    assertRel(mh300.secPhi0Max, 3.373, 1e-3, 'secPhi0Max(300)');

    const cases300: Array<[number, number, number, number]> = [
      [300, 1.117, 62.2, 10.03],
      [500, 1.293, 48.4, 11.61],
      [600, 1.398, 43.0, 12.55],
      [1000, 1.855, 28.1, 16.66],
      [2000, 2.816, 11.8, 25.28],
      [3000, 3.280, 4.3, 29.45],
    ];
    for (const [d, expSec, expEl, expMuf] of cases300) {
      const m = mufMirror(8.9787, d, 300);
      assertRel(m.geom.secPhi0, expSec, 1e-3, `secPhi0(${d})`);
      assertAbs(m.geom.elevDeg, expEl, 0.08, `elev(${d})`);
      assertRel(m.mufMhz, expMuf, 1e-3, `MUF(${d})`);
    }

    const mh110 = maxSingleHop(110);
    assertRel(mh110.maxHopKm, 2351, 1e-3, 'maxHop(110)');
    assertRel(mh110.secPhi0Max, 5.451, 1e-3, 'secPhi0Max(110)');
    assertRel(mirrorGeometry(1000, 110).secPhi0, 3.981, 1e-3, 'sec(1000,110)');
    assertRel(mirrorGeometry(2000, 110).secPhi0, 5.382, 1e-3, 'sec(2000,110)');

    const mh400 = maxSingleHop(400);
    assertRel(mh400.maxHopKm, 4402, 1e-3, 'maxHop(400)');
    assertRel(mh400.secPhi0Max, 2.953, 1e-3, 'secPhi0Max(400)');
    assertRel(mirrorGeometry(2000, 400).secPhi0, 2.310, 1e-3, 'sec(2000,400)');
  });

  it('G-06: Spherical RK4 ray tracing landing range & apogee (±1.5% / ±2 km)', () => {
    const lut = buildProfileLUT(SINGLE_F2_LAYER, 0, 1400, 1.0);
    const returnedCases: Array<[number, number, number, number]> = [
      [10, 5, 2329, 195],
      [10, 10, 1744, 200],
      [10, 20, 1122, 212],
      [10, 30, 816, 225],
      [10, 40, 632, 239],
      [10, 60, 444, 280],
      [15, 5, 2476, 210],
      [15, 10, 1889, 216],
      [15, 15, 1520, 224],
      [15, 20, 1284, 235],
      [15, 30, 1091, 266],
      [20, 5, 2643, 225],
      [20, 10, 2073, 233],
      [20, 15, 1754, 248],
      [20, 20, 1801, 277],
      [25, 5, 2892, 243],
      [25, 10, 2459, 260],
      [25, 12, 2633, 277],
    ];
    for (const [f, el, expRange, expApo] of returnedCases) {
      const r = traceRay(f, el, lut);
      assert.equal(r.returned, true, `(${f} MHz, ${el}°) should return`);
      assertRel(r.groundRangeKm, expRange, 0.015, `range(${f},${el})`);
      assertAbs(r.apogeeKm, expApo, 2.0, `apogee(${f},${el})`);
    }
    for (const [f, el] of [[10, 75], [15, 40], [20, 25], [25, 15]] as Array<[number, number]>) {
      const r = traceRay(f, el, lut);
      assert.equal(r.returned, false, `(${f} MHz, ${el}°) should penetrate`);
    }
  });

  it('G-07: Ray-traced skip distance, ray-traced MUF, flat skip & oblique turning height', () => {
    const lut = buildProfileLUT(SINGLE_F2_LAYER, 0, 1400, 1.0);
    const skipCases: Array<[number, number]> = [
      [10, 443],
      [12, 735],
      [12.5, 796],
      [13, 856],
      [15, 1087],
      [20, 1686],
      [25, 2456],
    ];
    for (const [f, expSkip] of skipCases) {
      const sk = skipDistance(f, lut);
      assertRel(sk.skipKm, expSkip, 0.02, `skip(${f})`);
    }

    assertAbs(mufRayTraced(1000, lut).mufMhz, 14.3, 0.3, 'MUF_RT(1000)');
    assertAbs(mufRayTraced(2000, lut).mufMhz, 22.3, 0.3, 'MUF_RT(2000)');
    assertAbs(mufRayTraced(3000, lut).mufMhz, 27.4, 0.3, 'MUF_RT(3000)');

    // Flat-Earth mirror skip formula
    const fo = plasmaFreqMhz(1e12);
    assertRel(skipFlatMirrorKm(10, fo, 300), 294, 5e-3, 'flatSkip(10)');
    assertRel(skipFlatMirrorKm(12, fo, 300), 532, 5e-3, 'flatSkip(12)');
    assertRel(skipFlatMirrorKm(15, fo, 300), 803, 5e-3, 'flatSkip(15)');
    assertRel(skipFlatMirrorKm(20, fo, 300), 1194, 5e-3, 'flatSkip(20)');

    // Flat-Earth oblique turning height
    assertAbs(flatEarthObliqueTurningHeightKm(15, 20, SINGLE_F2_LAYER, 0)!, 221.5, 0.3, 'oblique(15,20)');
    assertAbs(flatEarthObliqueTurningHeightKm(15, 30, SINGLE_F2_LAYER, 0)!, 250.0, 0.3, 'oblique(15,30)');
    assertAbs(flatEarthObliqueTurningHeightKm(20, 20, SINGLE_F2_LAYER, 0)!, 240.7, 0.3, 'oblique(20,20)');
    assertAbs(flatEarthObliqueTurningHeightKm(12, 45, SINGLE_F2_LAYER, 0)!, 269.8, 0.3, 'oblique(12,45)');
  });

  it('G-08: Physical & teaching D-layer absorption', () => {
    assertRel(KAPPA_NP_COEFF, 5.308e-6, 1e-3, 'KAPPA_NP_COEFF');
    assertRel(KAPPA_DB_KM_COEFF, 4.610e-2, 1e-3, 'KAPPA_DB_KM_COEFF');
    const physCases: Array<[number, number]> = [
      [1, 1.139],
      [2.5, 0.186],
      [5, 0.0467],
      [10, 0.0117],
    ];
    for (const [f, expDbKm] of physCases) {
      assertRel(physicalAbsorptionKappa(1e9, 1e6, f).kappaDbPerKm, expDbKm, 5e-3, `kappa(${f})`);
    }

    const vertCases: Array<[number, number]> = [
      [1, 74.7],
      [3, 22.2],
      [5, 10.5],
      [7, 6.1],
      [10, 3.3],
      [15, 1.6],
      [20, 0.9],
    ];
    for (const [f, expDb] of vertCases) {
      assertRel(teachingAbsorptionDb({ freqMhz: f, chiDeg: 0, elevDeg: 90 }).lossDb, expDb, 0.05, `vertLoss(${f})`);
    }

    const g2000 = mirrorGeometry(2000, 300);
    const dCross = dLayerCrossing(g2000.elevDeg, 80);
    assertRel(dCross.secPhiD, 3.907, 2e-3, 'secPhiD(2000)');
    assertAbs(dCross.phiDDeg, 75.17, 0.1, 'phiD(2000)');
    assertRel(teachingAbsorptionDb({ freqMhz: 5, chiDeg: 0, elevDeg: g2000.elevDeg }).lossDb, 41.0, 5e-3, 'loss2000(5)');
  });

  it('G-09: Diurnal frequency window & Gate G3 schedule (18/14/7/10 MHz)', () => {
    const cfg = {
      distanceKm: 2000,
      hVirtKm: 300,
      latDeg: 30,
      season: 'equinox' as const,
      fdMhz: 9.0,
      fnMhz: 4.0,
      A0: 430,
      LmaxDb: 20,
    };
    const checks: Array<[number, number, number, number, number, number]> = [
      [0, 150.0, 4.09, 11.51, 9.78, 0],
      [5, 103.0, 4.28, 12.05, 10.25, 0],
      [8, 64.3, 5.77, 16.24, 13.81, 5.30],
      [12, 30.0, 8.51, 23.95, 20.36, 7.28],
      [14, 41.4, 9.00, 25.34, 21.54, 6.83],
      [18, 90.0, 7.25, 20.41, 17.35, 0],
      [22, 138.6, 4.62, 13.02, 11.07, 0],
    ];
    for (const [t, expChi, expFo, expMuf, expFot, expLuf] of checks) {
      const pt = evalDiurnalWindowAt(t, cfg);
      assertAbs(pt.chiDeg, expChi, 0.15, `chi(${t})`);
      assertAbs(pt.foF2Mhz, expFo, 0.05, `foF2(${t})`);
      assertAbs(pt.mufMhz, expMuf, 0.05, `MUF(${t})`);
      assertAbs(pt.fotMhz, expFot, 0.05, `FOT(${t})`);
      assertAbs(pt.lufMhz, expLuf, 0.05, `LUF(${t})`);
    }

    const s15 = computeDiurnalWindowSeries(cfg, 15, 0.1);
    assertAbs(s15.usableIntervals[0][0], 7.4, 0.15, '15 MHz start');
    assertAbs(s15.usableIntervals[0][1], 20.6, 0.15, '15 MHz end');

    const s18 = computeDiurnalWindowSeries(cfg, 18, 0.1);
    assertAbs(s18.usableIntervals[0][0], 8.9, 0.15, '18 MHz start');
    assertAbs(s18.usableIntervals[0][1], 19.1, 0.15, '18 MHz end');

    // Gate G3 schedule at 12, 18, 0, 5 h from [5, 7, 10, 14, 18, 21]
    const freqs = [5, 7, 10, 14, 18, 21];
    assert.equal(recommendFreqFromList(evalDiurnalWindowAt(12, cfg), freqs).recommendedMhz, 18);
    assert.equal(recommendFreqFromList(evalDiurnalWindowAt(18, cfg), freqs).recommendedMhz, 14);
    assert.equal(recommendFreqFromList(evalDiurnalWindowAt(0, cfg), freqs).recommendedMhz, 7);
    assert.equal(recommendFreqFromList(evalDiurnalWindowAt(5, cfg), freqs).recommendedMhz, 10);
  });

  it('G-10: Faraday rotation, PLF, minimum frequency & gyrofrequency', () => {
    assertRel(K_FARADAY, 2.3648e4, 1e-4, 'K_FARADAY');
    assertRel(faradayFromTec(137, 50, 40).omegaDeg, 1443.8, 1e-3, 'Omega(137)');
    assertRel(faradayFromTec(435, 50, 40).omegaDeg, 143.21, 1e-3, 'Omega(435)');
    assertAbs(faradayPlf(143.21, 'linear', 'linear').plfDb, 1.93, 0.02, 'PLF(435)');
    assertRel(faradayFromTec(1575.42, 50, 40).omegaDeg, 10.92, 1e-3, 'Omega(L1)');
    assertAbs(faradayPlf(10.92, 'linear', 'linear').plfDb, 0.16, 0.02, 'PLF(L1)');
    assertRel(faradayFromTec(2200, 50, 40).omegaDeg, 5.60, 2e-3, 'Omega(2200)');
    assertRel(faradayFromTec(4000, 50, 40).omegaDeg, 1.69, 3e-3, 'Omega(4G)');
    assertRel(faradayFromTec(12000, 50, 40).omegaDeg, 0.19, 2e-2, 'Omega(12G)');

    const minF = minFreqForMaxPlfMhz(0.5, 50, 40);
    assertAbs(minF.maxOmegaDeg, 19.25, 0.05, 'maxOmega(0.5 dB)');
    assertAbs(minF.minFreqMhz, 1186, 2, 'minFreq(0.5 dB)');
    assertAbs(freqForRotationDegMhz(45, 50, 40), 776, 2, 'freq(45°)');
    assertAbs(freqForRotationDegMhz(90, 50, 40), 549, 2, 'freq(90°)');
    assertRel(gyroFreqMhz(50), 1.400, 1e-3, 'fH(50 uT)');
  });

  it('G-11 & G-12: GNSS dual-frequency delay, IF combo, thin-shell mapping & Fresnel scale', () => {
    assertRel(K403, 40.308, 1e-4, 'K403');
    const l1 = gnssSingleFreq(GNSS_FREQS_MHZ.L1, 50);
    const l2 = gnssSingleFreq(GNSS_FREQS_MHZ.L2, 50);
    const l5 = gnssSingleFreq(GNSS_FREQS_MHZ.L5, 50);
    assertRel(l1.codeDelayM, 8.120, 2e-4, 'L1(50 TECU)');
    assertRel(l1.codeDelayNs, 27.09, 5e-4, 'L1 ns');
    assertRel(l2.codeDelayM, 13.374, 2e-4, 'L2(50 TECU)');
    assertRel(l5.codeDelayM, 14.562, 2e-4, 'L5(50 TECU)');
    assertRel(l2.codeDelayM - l1.codeDelayM, 5.253, 3e-4, 'L2-L1');
    assertRel(l1.codePhaseDivergenceM, 16.24, 3e-4, 'code-phase div');
    assertRel(gnssSingleFreq(GNSS_FREQS_MHZ.L1, 1).phaseCycles, 0.853, 1e-3, 'L1 cycles/TECU');

    const ifL12 = ionoFreeCombo(GNSS_FREQS_MHZ.L1, GNSS_FREQS_MHZ.L2);
    assertRel(ifL12.a1, 2.5457, 1e-4, 'a1 L1/L2');
    assertRel(ifL12.a2, -1.5457, 1e-4, 'a2 L1/L2');
    assertRel(ifL12.noiseAmp, 2.978, 5e-4, 'noiseAmp L1/L2');
    assertRel(ifL12.tecuPerMeterDiff, 9.518, 5e-4, 'TECU/m L1/L2');

    const ifL15 = ionoFreeCombo(GNSS_FREQS_MHZ.L1, GNSS_FREQS_MHZ.L5);
    assertRel(ifL15.a1, 2.2606, 1e-4, 'a1 L1/L5');
    assertRel(ifL15.a2, -1.2606, 1e-4, 'a2 L1/L5');
    assertRel(ifL15.noiseAmp, 2.588, 5e-4, 'noiseAmp L1/L5');

    assertRel(mappingThinShell(90, 350), 1.000, 1e-3, 'M(90)');
    assertRel(mappingThinShell(30, 350), 1.751, 1e-3, 'M(30)');
    assertRel(mappingThinShell(10, 350), 2.789, 1e-3, 'M(10)');

    // Challenge C4
    const stecC4 = tecFromCodeDiff(0, 5.25, GNSS_FREQS_MHZ.L1, GNSS_FREQS_MHZ.L2);
    const vtecC4 = stecC4 / mappingThinShell(30, 350);
    assertRel(stecC4, 50.0, 2e-3, 'C4 STEC');
    assertRel(vtecC4, 28.6, 5e-3, 'C4 VTEC');

    // G-12 Fresnel scales
    assertRel(fresnelScaleM(150, 350), 836, 2e-3, 'rF(150)');
    assertRel(fresnelScaleM(400, 350), 512, 2e-3, 'rF(400)');
    assertRel(fresnelScaleM(1575.42, 350), 258, 2e-3, 'rF(L1)');
  });
});

describe('Chapter 11 Property Invariants P1..P10 & Scintillation S7', () => {
  it('P1: Chapman peak height, peak density & VTEC analytical formula', () => {
    const layer = { id: 'F2' as const, enabled: true, Nm: 1.2e12, hm: 290, H: 45 };
    for (const chi of [0, 25, 55, 78]) {
      const pk = chapmanPeak(layer, chi);
      const neAtPeak = chapmanLayerNe(pk.hmPeakKm, layer, chi);
      assertRel(neAtPeak, pk.NmPeak, 1e-6, `Peak density at chi=${chi}`);
      assert.ok(chapmanLayerNe(pk.hmPeakKm - 0.1, layer, chi) <= neAtPeak);
      assert.ok(chapmanLayerNe(pk.hmPeakKm + 0.1, layer, chi) <= neAtPeak);
    }
    const vtec = computeVtec([layer], 0, 1500);
    assertRel(vtec.totalTecu, (CHAPMAN_SHAPE_FACTOR * layer.Nm * layer.H * 1000) / 1e16, 2e-4, 'P1 VTEC');
  });

  it('P2: Phase velocity * Group velocity = c^2 (rel 1e-12)', () => {
    for (const f of [9.01, 12, 25, 137, 1575.42]) {
      const d = plasmaDispersion(f, 8.98);
      assertRel(d.vpOverC * d.vgOverC, 1, 1e-12, `vp*vg=c^2 at ${f}`);
    }
  });

  it('P3: Virtual height >= true height and diverges as f -> fo-', () => {
    let prevHv = 0;
    for (const f of [1.5, 3, 5, 7, 8.5, 8.95]) {
      const s = verticalSounding(f, SINGLE_F2_LAYER, 0);
      assert.equal(s.penetrates, false);
      assert.ok(s.virtualHeightKm! >= s.trueHeightKm!, `h' >= h_r at ${f}`);
      assert.ok(s.virtualHeightKm! > prevHv, `h' monotonically increasing at ${f}`);
      prevHv = s.virtualHeightKm!;
    }
  });

  it('P4 & P7: Bouguer invariant drift < 1e-4 & landing elevation symmetry ±0.05°', () => {
    const lut = buildProfileLUT(SINGLE_F2_LAYER, 0, 1400, 1.0);
    for (const [f, el] of [[10, 20], [15, 15], [15, 25], [20, 10]] as Array<[number, number]>) {
      const r = traceRay(f, el, lut);
      assert.equal(r.returned, true);
      assert.ok(r.maxBouguerDrift < 1e-4, `Bouguer drift ${r.maxBouguerDrift} >= 1e-4 at (${f},${el})`);
      assertAbs(r.landingElevDeg, el, 0.05, `Symmetry (${f},${el})`);
    }
    // Vertical ray below fo returns to 0 km
    const vert = traceRay(7, 90, lut);
    assert.equal(vert.returned, true);
    assert.ok(vert.groundRangeKm < 1, 'Vertical ray returns to origin');
  });

  it('P5: Zero electron density -> exact straight line (error < 1 m / 1000 km)', () => {
    const zeroLut = buildProfileLUT([{ id: 'F2', enabled: true, Nm: 0, hm: 300, H: 50 }], 0, 1400, 1.0);
    const r = traceRay(15, 30, zeroLut, { hEscapeKm: 1000 });
    assert.equal(r.returned, false);
    const last = r.points[r.points.length - 1];
    // Analytical straight-line ray from (R, 0) at elevation 30° to r_end = R + last.hKm
    const elRad = (30 * Math.PI) / 180;
    const rEnd = R_EARTH_KM + last.hKm;
    const sinGamma = (R_EARTH_KM * Math.cos(elRad)) / rEnd;
    const betaEnd = Math.acos(Math.min(1, sinGamma));
    const thetaExact = betaEnd - elRad;
    const sExactKm = R_EARTH_KM * thetaExact;
    assertAbs(last.sKm, sExactKm, 0.001, 'P5 straight line ground projection');
  });

  it('P6: Thin-layer limit (H = 2 km) ray-traced MUF matches mirror formula within 2%', () => {
    const thin = [{ id: 'F2' as const, enabled: true, Nm: 1e12, hm: 300, H: 2 }];
    const lut = buildProfileLUT(thin, 0, 1400, 0.5);
    const mufRt = mufRayTraced(2000, lut).mufMhz;
    const mufMir = mufMirror(lut.foPeakMhz, 2000, 300).mufMhz;
    assertRel(mufRt, mufMir, 0.02, 'P6 thin-layer MUF');
  });

  it('P8: Absorption scaling kappa(f)/kappa(2f)=4 for omega >> nu & night loss = 0', () => {
    const k1 = physicalAbsorptionKappa(1e9, 1e5, 10).kappaNpPerM;
    const k2 = physicalAbsorptionKappa(1e9, 1e5, 20).kappaNpPerM;
    assertRel(k1 / k2, 4.0, 1e-3, 'P8 1/f^2 absorption');
    assert.equal(teachingAbsorptionDb({ freqMhz: 5, chiDeg: 95, elevDeg: 11.8 }).lossDb, 0, 'Night absorption = 0');
  });

  it('P9: Faraday scaling & profile integral agreement + circular invariance', () => {
    const f1 = faradayFromTec(435, 50, 40).omegaDeg;
    const f2 = faradayFromTec(870, 50, 40).omegaDeg;
    assertRel(f1 / f2, 4.0, 1e-9, 'P9 1/f^2');

    const prof = faradayProfileIntegral({
      freqMhz: 435,
      layers: DEFAULT_NOON_LAYERS,
      overrideStecTecu: 50,
      bLMicroT: 40,
      elevDeg: 90,
      steps: 480,
    });
    assertRel(prof.omegaDeg, f1, 1e-4, 'P9 profile integral matches analytical STEC');
    assert.equal(faradayPlf(143.2, 'rhcp', 'rhcp').plfDb, 0, 'Circular same-hand immune');
    assertAbs(faradayPlf(143.2, 'linear', 'rhcp').plfDb, 3.0103, 1e-3, 'Lin-Circ constant 3 dB');
  });

  it('P10: Dual-frequency IF exact cancellation & TEC inversion', () => {
    const rhoTrue = 20200000;
    const stec = 63.4;
    const g1 = gnssSingleFreq(1575.42, stec);
    const g2 = gnssSingleFreq(1227.60, stec);
    const c = ionoFreeCombo(1575.42, 1227.60);
    assertAbs(c.a1 + c.a2, 1.0, 1e-12, 'a1 + a2 = 1');
    const rhoIf = c.a1 * (rhoTrue + g1.codeDelayM) + c.a2 * (rhoTrue + g2.codeDelayM);
    assertAbs(rhoIf - rhoTrue, 0, 1e-8, 'Exact first-order cancellation');
    assertRel(tecFromCodeDiff(rhoTrue + g1.codeDelayM, rhoTrue + g2.codeDelayM), stec, 1e-9, 'Exact TEC inversion');
  });

  it('S7 Scintillation: S4 -> 0 as sigmaPhi -> 0 & mean intensity conservation', () => {
    const zero = simulatePhaseScreen({ freqMhz: 1575.42, sigmaPhiRefRad: 0, seed: 42 });
    assert.ok(zero.s4 < 1e-6, 'S4 = 0 when sigmaPhi = 0');
    assertAbs(zero.meanIntensity, 1.0, 1e-4, '<I> = 1');

    const weak = simulatePhaseScreen({ freqMhz: 1575.42, sigmaPhiRefRad: 0.4, seed: 42 });
    const strong = simulatePhaseScreen({ freqMhz: 1575.42, sigmaPhiRefRad: 1.5, seed: 42 });
    assert.ok(weak.s4 > 0.05 && strong.s4 > weak.s4, 'S4 grows with sigmaPhi');
    assertAbs(strong.meanIntensity, 1.0, 0.02, '<I> conservation under strong scint');
  });
});
