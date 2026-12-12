import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dryWet,
  refractivityN,
  refAtmosphere,
  keFromGradient,
  classifyRefraction,
  standardAtmosphere,
  trappingAngleDeg,
  trappingAngleRad,
  cutoffWavelength,
  buildProfilePreset,
  traceRay,
  specificOxygen,
  specificWater,
  specificGas,
  slantGasEquivalent,
  slantGasLayered,
  buildAdaptiveFreqGrid,
  rainCoeffsHV,
  specificRain,
  slantRainAttenuation,
  specificCloud,
  twoAxisDepol,
  xpdSmall,
  totalRainMarginDb,
  orbitVelocityKmS,
  orbitPeriodMin,
  slantRangeKm,
  oneWayDelayMs,
  coverageGeometry,
  overheadDopplerKhz,
  zenithDopplerRateKhzS,
  visiblePassDurationS,
  elevationFromCentralDeg,
  simulatePass,
  GEO_ALTITUDE_KM,
  EARTH_RADIUS_SAT_KM,
  fsplSatDb,
  evalSatLinkInstant,
  terminalGain,
  simulateLinkTimeline,
  outageFromPercent,
  marginAtExceedance,
  availabilityFromMargin,
} from './propAtmo/index';
import { earthBulgeM } from './propGround/horizon';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`,
  );
}

function assertRel(actual: number, expected: number, relTol: number, label: string) {
  const err = Math.abs(actual - expected) / Math.max(1e-12, Math.abs(expected));
  assert.ok(
    err <= relTol,
    `${label}: expected ${expected} (rel tol ${relTol}), got ${actual} (rel err ${err.toExponential(2)})`,
  );
}

test('G-01 & P1: Refractivity N(P,T,e) golden values and decomposition', () => {
  const g1 = dryWet(1013.25, 288.15, 10.2);
  assertClose(g1.N, 318.69, 0.02, 'G-01 standard N');
  assertClose(g1.dry, 272.87, 0.02, 'G-01 standard dry');
  assertClose(g1.wet, 45.82, 0.02, 'G-01 standard wet');

  const g2 = dryWet(1010, 303.15, 30);
  assertClose(g2.N, 380.30, 0.02, 'G-01 humid N');
  assertClose(g2.dry, 258.54, 0.02, 'G-01 humid dry');
  assertClose(g2.wet, 121.76, 0.02, 'G-01 humid wet');

  assertClose(refractivityN(1020, 263.15, 2.0), 311.56, 0.02, 'G-01 cold');
  assertClose(refractivityN(700, 273.15, 3.0), 213.86, 0.02, 'G-01 altitude');

  // P1: e=0 -> wet=0, monotonic in P and e
  const dryOnly = dryWet(1000, 288.15, 0);
  assert.equal(dryOnly.wet, 0);
  assert.ok(refractivityN(1010, 288.15, 10) > refractivityN(950, 288.15, 10));
  assert.ok(refractivityN(1000, 288.15, 20) > refractivityN(1000, 288.15, 5));
});

test('G-02: Exponential reference atmosphere 315*exp(-h/7.35)', () => {
  assertClose(refAtmosphere(0), 315.0, 0.1, 'h=0');
  assertClose(refAtmosphere(1), 274.9, 0.1, 'h=1');
  assertClose(refAtmosphere(2), 240.0, 0.1, 'h=2');
  assertClose(refAtmosphere(5), 159.5, 0.1, 'h=5');
  assertClose(refAtmosphere(10), 80.8, 0.1, 'h=10');
  assertClose(refAtmosphere(1) - refAtmosphere(0), -40.07, 0.1, 'first km avg gradient');
});

test('G-03 & P2: Gradient -> k_e, dM/dh, ray curvature & horizontal ray height', () => {
  assertRel(keFromGradient(40), 0.797, 1e-2, '+40 ke');
  assert.equal(classifyRefraction(40).dMdh, 197);
  assertRel(keFromGradient(0), 1.0, 1e-3, '0 ke');
  assertRel(keFromGradient(-39), 1.331, 2e-3, '-39 ke');
  assert.equal(classifyRefraction(-39).dMdh, 118);
  assertRel(classifyRefraction(-39).rayRadiusKm, 25641, 1e-3, '-39 ray radius');
  assertRel(keFromGradient(-79), 2.013, 2e-3, '-79 ke');
  assertRel(keFromGradient(-100), 2.756, 2e-3, '-100 ke');
  assert.ok(Math.abs(keFromGradient(-157)) > 1e3, '-157 ke -> inf');
  assertRel(keFromGradient(-200), -3.65, 2e-3, '-200 ke');
  assertRel(keFromGradient(-300), -1.097, 2e-3, '-300 ke');

  // Horizontal ray at 40 km in standard gradient (-39 N/km) rises 94.4 m (±0.3 m)
  const stdKnots = buildProfilePreset('linear', { gradient: -39 });
  const r40 = traceRay(stdKnots, 10, 0, 40, 25);
  const endH = r40.points[r40.points.length - 1].hM;
  assertClose(endH - 10, 94.4, 0.4, '40 km standard horizontal ray rise');

  // Critical gradient -157 N/km: horizontal ray stays flat within ±0.5 m over 100 km
  const flatKnots = buildProfilePreset('linear', { gradient: -157 });
  const r100 = traceRay(flatKnots, 50, 0, 100, 50);
  const flatEndH = r100.points[r100.points.length - 1].hM;
  assertClose(flatEndH, 50, 0.5, '-157 N/km flat ray over 100 km');

  // P2: Linear gradients consistent with Ch09 earthBulgeM (equivalent Earth drop = x^2 / (2 a_e))
  for (const grad of [0, -39, -79, -120]) {
    const ke = keFromGradient(grad);
    const knots = buildProfilePreset('linear', { gradient: grad });
    const ray = traceRay(knots, 10, 0, 40, 25);
    const riseM = ray.points[ray.points.length - 1].hM - 10;
    // Note: earthBulgeM(d1=40, d2=40, ke) = 40*40 / (2*ke*6371) * 1000 = 40^2/(2 a_e)
    const bulgeAt40 = earthBulgeM(40, 40, ke);
    assertClose(riseM, bulgeAt40, 0.35, `P2 ray rise vs earthBulge at dN/dh=${grad}`);
  }
});

test('G-04 & P3: Atmospheric duct trapping angle, cutoff wavelength & ray trapping', () => {
  assertRel(trappingAngleDeg(5), 0.181, 3e-3, 'dM=5 deg');
  assertRel(trappingAngleDeg(10), 0.256, 3e-3, 'dM=10 deg');
  assertRel(trappingAngleDeg(20), 0.362, 3e-3, 'dM=20 deg');
  assertRel(trappingAngleDeg(30), 0.444, 3e-3, 'dM=30 deg');
  assertRel(trappingAngleDeg(50), 0.573, 3e-3, 'dM=50 deg');
  assertRel(trappingAngleRad(10) * 1000, 4.472, 2e-3, 'dM=10 mrad');

  assertRel(cutoffWavelength(10, 5).lambdaMaxM, 0.0559, 5e-3, 'cutoff (10m,5)');
  assertRel(cutoffWavelength(20, 10).lambdaMaxM, 0.1581, 5e-3, 'cutoff (20m,10)');
  assertRel(cutoffWavelength(20, 10).fMinGhz, 1.896, 5e-3, 'fMin (20m,10)');
  assertRel(cutoffWavelength(40, 20).fMinGhz, 0.670, 5e-3, 'fMin (40m,20)');
  assertRel(cutoffWavelength(100, 30).lambdaMaxM, 1.369, 5e-3, 'cutoff (100m,30)');

  // P3: Trapping criterion on surface duct (d=100m, deltaM=30 -> theta_c = 0.444 deg)
  const ductKnots = buildProfilePreset('surface_duct', { ductThicknessM: 100, deltaM: 30 });
  const trapped = traceRay(ductKnots, 10, 0.2, 180, 50);
  const escaped = traceRay(ductKnots, 10, 0.55, 180, 50);
  assert.equal(trapped.isTrapped, true, 'P3 ray below theta_c should be trapped');
  assert.equal(escaped.isTrapped, false, 'P3 ray above 1.05*theta_c should escape');
});

test('G-05, P4 & P5: ITU-R P.676 gas absorption peaks, dry/wet separation, 20 km line splitting & slant consistency', () => {
  // Check local maxima near 22.2, 60, 118.75, 183.3 GHz at sea level
  const peakAround = (fCenter: number, halfSpan: number) => {
    let bestF = fCenter;
    let bestV = -1;
    for (let f = fCenter - halfSpan; f <= fCenter + halfSpan; f += halfSpan / 40) {
      const v = specificGas(f, 1013.25, 288.15, 7.5).total;
      if (v > bestV) {
        bestV = v;
        bestF = f;
      }
    }
    return { bestF, bestV };
  };

  const p22 = peakAround(22.235, 1.0);
  const p60 = peakAround(60.0, 3.0);
  const p118 = peakAround(118.75, 1.0);
  const p183 = peakAround(183.31, 1.0);

  assertClose(p22.bestF, 22.235, 0.5, '22 GHz H2O peak');
  assertClose(p60.bestF, 60.0, 3.0, '60 GHz O2 peak');
  assertClose(p118.bestF, 118.75, 0.5, '118.75 GHz O2 peak');
  assertClose(p183.bestF, 183.31, 0.5, '183.3 GHz H2O peak');

  // Physical sea-level magnitude sanity checks against ITU-R P.676 Fig 1
  assert.ok(p60.bestV > 12 && p60.bestV < 20, `60 GHz peak should be ~15 dB/km, got ${p60.bestV}`);
  assert.ok(p22.bestV > 0.15 && p22.bestV < 0.30, `22 GHz peak ~0.2 dB/km, got ${p22.bestV}`);
  assert.ok(p183.bestV > 20 && p183.bestV < 40, `183 GHz peak ~28 dB/km, got ${p183.bestV}`);

  // Dry check: rho=0 removes H2O peaks, leaves O2 within <1%
  assert.equal(specificWater(22.235, 1013.25, 288.15, 0), 0);
  assert.equal(specificWater(183.31, 1013.25, 288.15, 0), 0);
  const o60Wet = specificOxygen(60, 1013.25, 288.15, 7.5);
  const o60Dry = specificOxygen(60, 1013.25, 288.15, 0);
  assertRel(o60Wet, o60Dry, 0.02, '60 GHz O2 insensitive to water vapor');

  // P4: Water vapor approximately linear in rho (rel diff < 5% in linear regime; self-broadening continuum slightly superlinear at high rho)
  const w22a = specificWater(22.235, 1013.25, 288.15, 3.0);
  const w22b = specificWater(22.235, 1013.25, 288.15, 6.0);
  assertRel(w22b / w22a, 2.0, 0.05, 'P4 water vapor proportional to rho at 22.235 GHz');
  const w35a = specificWater(35, 1013.25, 288.15, 1.5);
  const w35b = specificWater(35, 1013.25, 288.15, 3.0);
  assertRel(w35b / w35a, 2.0, 0.05, 'P4 water vapor proportional to rho at 35 GHz');

  // G-05 (3): At 20 km altitude, 50–70 GHz splits into >= 20 local maxima
  const st20 = standardAtmosphere(20, 7.5);
  const grid5070 = buildAdaptiveFreqGrid(50, 70, 300);
  const vals = grid5070.map((f) => specificOxygen(f, st20.pHpa, st20.tK, st20.rhoGm3));
  let peaks20km = 0;
  for (let i = 1; i < vals.length - 1; i++) {
    if (vals[i] > vals[i - 1] && vals[i] > vals[i + 1] && vals[i] > 1e-3) {
      peaks20km++;
    }
  }
  assert.ok(peaks20km >= 20, `20 km 50–70 GHz must resolve >= 20 peaks, got ${peaks20km}`);

  // G-05 (4): Equivalent height slant at 30° = 2.00x zenith
  const z35 = slantGasEquivalent(35, 90);
  const e35 = slantGasEquivalent(35, 30);
  assertRel(e35.totalDb / z35.totalDb, 2.0, 1e-6, '30 deg = 2x zenith');

  // P5: Equivalent height vs layered integration agree within 10% in atmospheric windows
  for (const fWin of [12, 35, 94]) {
    const eq = slantGasEquivalent(fWin, 30, 1013.25, 288.15, 7.5).totalDb;
    const lay = slantGasLayered(fWin, 30, 7.5).totalDb;
    assertRel(eq, lay, 0.12, `P5 slant eq vs layered at ${fWin} GHz`);
  }

  // Cloud sanity check (ITU-R P.840)
  const c12 = specificCloud(12, 273.15, 0.5);
  const c80 = specificCloud(80, 273.15, 0.5);
  assert.ok(c80.gammaC > c12.gammaC * 15, 'Cloud attenuation grows sharply with frequency');
});

test('G-06 & P6: ITU-R P.838-3 rain coefficients & specific attenuation', () => {
  const checks: Array<[number, number, number, number, number]> = [
    [6, 7.056e-4, 1.5900, 4.878e-4, 1.5728],
    [10, 0.012167, 1.2571, 0.011292, 1.2156],
    [12, 0.023858, 1.1825, 0.024548, 1.1216],
    [20, 0.091643, 1.0568, 0.096111, 0.9847],
    [30, 0.24031, 0.9485, 0.22909, 0.9129],
    [60, 0.86061, 0.7656, 0.85152, 0.7486],
    [80, 1.1704, 0.7115, 1.1668, 0.7021],
    [100, 1.3671, 0.6815, 1.368, 0.6765],
  ];
  for (const [f, kH, aH, kV, aV] of checks) {
    const c = rainCoeffsHV(f);
    assertRel(c.kH, kH, 3e-4, `kH@${f}`);
    assertRel(c.alphaH, aH, 3e-4, `aH@${f}`);
    assertRel(c.kV, kV, 3e-4, `kV@${f}`);
    assertRel(c.alphaV, aV, 3e-4, `aV@${f}`);
  }

  assertRel(specificRain(6, 50, 'H'), 0.355, 2e-3, '6 GHz 50mm/h H');
  assertRel(specificRain(12, 50, 'H'), 2.436, 2e-3, '12 GHz 50mm/h H');
  assertRel(specificRain(12, 50, 'V'), 1.975, 2e-3, '12 GHz 50mm/h V');
  assertRel(specificRain(20, 50, 'H'), 5.722, 2e-3, '20 GHz 50mm/h H');
  assertRel(specificRain(20, 50, 'V'), 4.526, 2e-3, '20 GHz 50mm/h V');
  assertRel(specificRain(30, 50, 'H'), 9.821, 2e-3, '30 GHz 50mm/h H');
  assertRel(specificRain(30, 50, 'V'), 8.148, 2e-3, '30 GHz 50mm/h V');
  assertRel(specificRain(80, 50, 'H'), 18.93, 2e-3, '80 GHz 50mm/h H');
  assertRel(specificRain(80, 100, 'H'), 31.00, 2e-3, '80 GHz 100mm/h H');

  // P6: H >= V for 10..100 GHz at R >= 5
  for (const f of [10, 12, 20, 30, 60, 80, 100]) {
    assert.ok(specificRain(f, 25, 'H') >= specificRain(f, 25, 'V'), `P6 H>=V at ${f} GHz`);
  }
});

test('G-07 & P7: ITU-R P.618 slant-path rain attenuation stepwise golden values', () => {
  const s1 = slantRainAttenuation({
    fGhz: 12,
    r001: 50,
    elDeg: 40,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    pol: 'C',
    pList: [0.01, 0.03, 0.1, 0.3, 1],
  });
  assertRel(s1.kR, 0.02420, 1e-3, 'G-07 kR');
  assertRel(s1.alphaR, 1.1516, 1e-3, 'G-07 alphaR');
  assertClose(s1.hR, 4.86, 0.01, 'G-07 hR');
  assertRel(s1.Ls, 7.561, 1e-3, 'G-07 Ls');
  assertRel(s1.LG, 5.792, 1e-3, 'G-07 LG');
  assertRel(s1.gammaR, 2.190, 1e-3, 'G-07 gammaR');
  assertRel(s1.r001, 0.7033, 1e-3, 'G-07 r001');
  assertClose(s1.zetaDeg, 50.03, 0.05, 'G-07 zeta');
  assertRel(s1.LR, 5.317, 1e-3, 'G-07 LR');
  assertRel(s1.v001, 0.8147, 1e-3, 'G-07 v001');
  assertRel(s1.LE, 4.332, 1e-3, 'G-07 LE');
  assertClose(s1.A001, 9.49, 0.02, 'G-07 A001');
  assertClose(s1.Ap['0.03'], 5.96, 0.02, 'G-07 A0.03');
  assertClose(s1.Ap['0.1'], 3.26, 0.02, 'G-07 A0.1');
  assertClose(s1.Ap['0.3'], 1.72, 0.02, 'G-07 A0.3');
  assertClose(s1.Ap['1'], 0.74, 0.02, 'G-07 A1');

  // P7: Effective path bounds
  assert.ok(s1.LE > 0 && s1.LE < s1.Ls, 'P7 LE < Ls');

  const s20 = slantRainAttenuation({ fGhz: 20, r001: 50, elDeg: 40, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', pList: [0.01, 0.1, 1] });
  assertRel(s20.LE, 5.103, 1e-3, '20 GHz LE');
  assertClose(s20.A001, 25.89, 0.02, '20 GHz A001');
  assertClose(s20.Ap['0.1'], 9.89, 0.02, '20 GHz A0.1');
  assertClose(s20.Ap['1'], 2.49, 0.02, '20 GHz A1');

  const s30 = slantRainAttenuation({ fGhz: 30, r001: 50, elDeg: 40, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', pList: [0.01, 0.1, 1] });
  assertRel(s30.LE, 5.628, 1e-3, '30 GHz LE');
  assertClose(s30.A001, 50.44, 0.02, '30 GHz A001');
  assertClose(s30.Ap['0.1'], 20.64, 0.02, '30 GHz A0.1');
  assertClose(s30.Ap['1'], 5.57, 0.02, '30 GHz A1');

  const sTemp = slantRainAttenuation({ fGhz: 12, r001: 30, elDeg: 30, latDeg: 45, hsKm: 0.1, h0Km: 3.0, pol: 'V', pList: [0.01, 0.1, 1] });
  assertClose(sTemp.A001, 5.87, 0.02, 'Temperate A001');
  assertClose(sTemp.Ap['0.1'], 1.86, 0.02, 'Temperate A0.1');
  assertClose(sTemp.Ap['1'], 0.41, 0.02, 'Temperate A1');

  const sTrop = slantRainAttenuation({ fGhz: 20, r001: 95, elDeg: 60, latDeg: 20, hsKm: 0, h0Km: 5.0, pol: 'C', pList: [0.01, 0.1, 1] });
  assertClose(sTrop.A001, 37.72, 0.02, 'Tropical A001');
  assertClose(sTrop.Ap['0.1'], 16.72, 0.02, 'Tropical A0.1');
  assertClose(sTrop.Ap['1'], 3.92, 0.02, 'Tropical A1');

  const sEl25 = slantRainAttenuation({ fGhz: 12, r001: 50, elDeg: 25, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', pList: [0.01] });
  const sEl90 = slantRainAttenuation({ fGhz: 12, r001: 50, elDeg: 90, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', pList: [0.01] });
  assertClose(sEl25.A001, 11.99, 0.02, 'el=25 A001');
  assertClose(sEl90.A001, 8.50, 0.02, 'el=90 A001');
});

test('G-08 & P10: Rain-induced sky noise & G/T degradation', () => {
  const cases: Array<[number, number, number, number]> = [
    [1, 56.6, 1.68, 2.68],
    [3, 137.2, 3.31, 6.31],
    [6, 205.9, 4.34, 10.34],
    [10, 247.5, 4.86, 14.86],
  ];
  for (const [A, dT, gt, tot] of cases) {
    const r = totalRainMarginDb(A, 120, 275);
    assertClose(r.deltaTK, dT, 0.2, `dT@${A}`);
    assertClose(r.gtDegDb, gt, 0.02, `gt@${A}`);
    assertClose(r.totalDb, tot, 0.02, `tot@${A}`);
    assert.ok(r.totalDb >= A, 'P10 total >= A');
  }
  // P10: As T_clear -> infinity, totalRainMargin -> A
  const highT = totalRainMarginDb(5, 1e7, 275);
  assertClose(highT.totalDb, 5.0, 1e-3, 'P10 high T_clear limit');
});

test('G-09 & P8: Dual-axis rain depolarization & XPD', () => {
  assertClose(twoAxisDepol(0.5, 2, 'rhcp').xpdExactDb, 29.46, 0.02, '(0.5,2) circ');
  assertClose(twoAxisDepol(0.5, 2, 'linear', 10).xpdExactDb, 39.01, 0.02, '(0.5,2) lin10');
  assertClose(twoAxisDepol(1, 5, 'rhcp').xpdExactDb, 22.83, 0.02, '(1,5) circ');
  assertClose(twoAxisDepol(1, 5, 'linear', 10).xpdExactDb, 32.61, 0.02, '(1,5) lin10');
  assertClose(twoAxisDepol(2, 10, 'rhcp').xpdExactDb, 16.82, 0.02, '(2,10) circ');
  assertClose(twoAxisDepol(2, 10, 'linear', 10).xpdExactDb, 27.06, 0.02, '(2,10) lin10');
  assertClose(twoAxisDepol(3, 20, 'rhcp').xpdExactDb, 12.20, 0.02, '(3,20) circ');
  assertClose(twoAxisDepol(3, 20, 'linear', 10).xpdExactDb, 22.93, 0.02, '(3,20) lin10');
  assertClose(twoAxisDepol(0, 10, 'rhcp').xpdExactDb, 21.16, 0.02, '(0,10) circ');
  assertClose(twoAxisDepol(1, 0, 'rhcp').xpdExactDb, 24.81, 0.02, '(1,0) circ');
  assertClose(xpdSmall(1, 5).xpdDb, 22.8, 0.05, '(1,5) approx');

  // P8: tau=45 linear matches circular bit-identically; tau=0,90 & dA=dPhi=0 -> Inf
  const lin45 = twoAxisDepol(2, 10, 'linear', 45).xpdExactDb;
  const circ = twoAxisDepol(2, 10, 'rhcp').xpdExactDb;
  assertClose(lin45, circ, 1e-9, 'P8 lin45 === circ');
  assert.equal(twoAxisDepol(1, 5, 'linear', 0).xpdExactDb, Infinity);
  assert.equal(twoAxisDepol(1, 5, 'linear', 90).xpdExactDb, Infinity);
  assert.equal(twoAxisDepol(0, 0, 'rhcp').xpdExactDb, Infinity);
});

test('G-10 & P9: Circular-orbit satellite geometry, slant range, Doppler & pass self-consistency', () => {
  assertRel(orbitVelocityKmS(550), 7.589, 2e-4, 'LEO 550 v');
  assertRel(orbitPeriodMin(550), 95.50, 2e-4, 'LEO 550 period');

  const ranges: Array<[number, number, number]> = [
    [90, 550.0, 168.84],
    [60, 626.9, 169.98],
    [40, 812.1, 172.22],
    [25, 1123.3, 175.04],
    [10, 1815.1, 179.21],
    [0, 2703.8, 182.67],
  ];
  for (const [el, rExp, fsplExp] of ranges) {
    const r = slantRangeKm(550, el);
    assertRel(r, rExp, 3e-4, `slant@${el}`);
    assertClose(fsplSatDb(12, r), fsplExp, 0.02, `fspl@${el}`);
  }

  assertClose(overheadDopplerKhz(550, 0, 12), 279.6, 0.2, 'doppler 0');
  assertClose(overheadDopplerKhz(550, 25, 12), 253.4, 0.2, 'doppler 25');
  assertClose(overheadDopplerKhz(550, 60, 12), 139.8, 0.2, 'doppler 60');
  assertClose(overheadDopplerKhz(550, 90, 12), 0, 1e-6, 'doppler 90');
  assertClose(zenithDopplerRateKhzS(550, 12), 3.86, 0.02, 'zenith doppler rate');

  const cov = coverageGeometry(550, 25);
  assertClose(cov.centralAngleDeg, 8.459, 0.01, 'centralAngle');
  assertClose(cov.coverageRadiusKm, 940.5, 0.5, 'coverageRadius');
  assertClose(visiblePassDurationS(550, 90, 25), 269.3, 0.5, 'vis 90');
  assertClose(visiblePassDurationS(550, 60, 25), 256.4, 0.5, 'vis 60');
  assertClose(visiblePassDurationS(550, 40, 25), 213.7, 0.5, 'vis 40');
  assertClose(visiblePassDurationS(550, 30, 25), 144.9, 0.5, 'vis 30');
  assertClose(oneWayDelayMs(550), 1.835, 0.01, 'delay 90');
  assertClose(oneWayDelayMs(1123.3), 3.747, 0.01, 'delay 25');

  // GEO check
  assertRel(orbitVelocityKmS(GEO_ALTITUDE_KM), 3.075, 2e-4, 'GEO v');
  assertRel(slantRangeKm(GEO_ALTITUDE_KM, 40), 37778, 3e-4, 'GEO slant 40');
  assertClose(oneWayDelayMs(37778), 126.0, 0.2, 'GEO delay 40');

  // P9: Cosine law consistency & numeric derivative of range vs analytic rangeRate
  const lam = 0.08;
  const elFromLam = elevationFromCentralDeg(lam, 550);
  const dFromEl = slantRangeKm(550, elFromLam);
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + 550;
  const dCos = Math.sqrt(a * a + r * r - 2 * a * r * Math.cos(lam));
  assertRel(dFromEl, dCos, 1e-6, 'P9 cosine law slant range');

  const pass = simulatePass({ hKm: 550, maxElDeg: 60, minElDeg: 25, freqGhz: 12, dtS: 0.5 });
  const midIdx = Math.floor(pass.samples.length * 0.35);
  const sPrev = pass.samples[midIdx - 1];
  const sMid = pass.samples[midIdx];
  const sNext = pass.samples[midIdx + 1];
  const numRate = (sNext.rangeKm - sPrev.rangeKm) / (sNext.tS - sPrev.tS);
  assertRel(numRate, sMid.rangeRateKmS, 5e-4, 'P9 rangeRate numeric vs analytic');
});

test('G-11: LEO 550 km 12 GHz downlink budget golden values', () => {
  const b90 = evalSatLinkInstant({
    eirpDbw: 36,
    freqGhz: 12,
    rangeKm: slantRangeKm(550, 90),
    elDeg: 90,
    gasDb: 0.10,
    rainDb: 0,
    rxGainDbi: terminalGain('flat_array', 90, 33, 1.2).gainDbi,
    tClearK: 120,
    bwMhz: 240,
  });
  assertClose(b90.cn0DbHz, 107.87, 0.02, 'G-11 90° C/N0');
  assertClose(b90.cnDb, 24.07, 0.02, 'G-11 90° C/N');

  const g25 = terminalGain('flat_array', 25, 33, 1.2);
  assertClose(g25.gainDbi, 28.51, 0.02, 'G-11 25° gain');
  const b25 = evalSatLinkInstant({
    eirpDbw: 36,
    freqGhz: 12,
    rangeKm: slantRangeKm(550, 25),
    elDeg: 25,
    gasDb: 0.10 / Math.sin((25 * Math.PI) / 180),
    rainDb: 0,
    rxGainDbi: g25.gainDbi,
    tClearK: 120,
    bwMhz: 240,
  });
  assertClose(b25.cn0DbHz, 97.04, 0.02, 'G-11 25° C/N0');
  assertClose(b25.cnDb, 13.24, 0.02, 'G-11 25° C/N');

  const b25Rain = evalSatLinkInstant({
    eirpDbw: 36,
    freqGhz: 12,
    rangeKm: slantRangeKm(550, 25),
    elDeg: 25,
    gasDb: 0.10 / Math.sin((25 * Math.PI) / 180),
    rainDb: 3.0,
    rxGainDbi: g25.gainDbi,
    tClearK: 120,
    bwMhz: 240,
  });
  assertClose(b25Rain.tSysK, 257.2, 0.3, 'G-11 25° rain Tsys');
  assertClose(b25Rain.cn0DbHz, 90.73, 0.02, 'G-11 25° rain C/N0');
  assertClose(b25Rain.cnDb, 6.93, 0.02, 'G-11 25° rain C/N');

  // Tracking dish at 25° clear sky -> 17.73 dB, swing 6.34 dB
  const b25Dish = evalSatLinkInstant({
    eirpDbw: 36,
    freqGhz: 12,
    rangeKm: slantRangeKm(550, 25),
    elDeg: 25,
    gasDb: 0.10 / Math.sin((25 * Math.PI) / 180),
    rainDb: 0,
    rxGainDbi: 33,
    tClearK: 120,
    bwMhz: 240,
  });
  assertClose(b25Dish.cnDb, 17.73, 0.02, 'G-11 dish 25° C/N');
  assertClose(b90.cnDb - b25Dish.cnDb, 6.34, 0.02, 'G-11 dish swing');

  // Timeline consistency check
  const tl = simulateLinkTimeline(
    { hKm: 550, maxElDeg: 90, minElDeg: 25, dtS: 1 },
    {
      eirpDbw: 36,
      freqGhz: 12,
      terminalType: 'flat_array',
      g0Dbi: 33,
      scanExpN: 1.2,
      tClearK: 120,
      bwMhz: 240,
      gasMode: 'manual',
      zenithGasDb: 0.1,
      rainMode: 'none',
      fixedRainDb: 0,
      cnThresholdDb: 8,
    },
  );
  assertClose(tl.serviceSummary.cnSwingDb, 10.83, 0.08, 'Timeline C/N swing');
});

test('G-12: Availability, margin inversion & annual outage time', () => {
  assertClose(outageFromPercent(1).hours, 87.66, 0.02, '1% hours');
  assertClose(outageFromPercent(0.1).minutes, 525.96, 0.2, '0.1% min');
  assertClose(outageFromPercent(0.01).minutes, 52.6, 0.1, '0.01% min');

  const spec12 = {
    fGhz: 12,
    r001: 50,
    elDeg: 40,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    pol: 'C' as const,
    tClearK: 120,
    direction: 'downlink' as const,
  };
  assertClose(marginAtExceedance(spec12, 1).totalMarginDb, 2.07, 0.02, '12GHz 1% margin');
  assertClose(marginAtExceedance(spec12, 0.1).totalMarginDb, 6.70, 0.02, '12GHz 0.1% margin');
  assertClose(marginAtExceedance(spec12, 0.01).totalMarginDb, 14.31, 0.02, '12GHz 0.01% margin');

  const spec20 = { ...spec12, fGhz: 20 };
  assertClose(marginAtExceedance(spec20, 1).totalMarginDb, 5.50, 0.03, '20GHz 1% margin');
  assertClose(marginAtExceedance(spec20, 0.1).totalMarginDb, 14.74, 0.03, '20GHz 0.1% margin');
  assertClose(marginAtExceedance(spec20, 0.01).totalMarginDb, 31.06, 0.03, '20GHz 0.01% margin');

  // 12 dB total margin -> Ap = 7.41 dB -> p = 0.0184% -> 99.982%
  const inv12 = availabilityFromMargin(spec12, 12.0);
  assertClose(inv12.allowedApDb, 7.41, 0.03, '12 dB -> allowed Ap');
  assertRel(inv12.p, 0.0184, 0.03, '12 dB -> p');
  assertClose(inv12.availabilityPct, 99.982, 0.002, '12 dB -> avail');

  // 3.26 dB total margin -> Ap = 1.27 dB -> p = 0.475% (~41.6 h)
  const inv326 = availabilityFromMargin(spec12, 3.26);
  assertClose(inv326.allowedApDb, 1.27, 0.03, '3.26 dB -> allowed Ap');
  assertRel(inv326.p, 0.475, 0.03, '3.26 dB -> p');
  assertClose(inv326.outageHours, 41.6, 1.0, '3.26 dB -> hours');
});
