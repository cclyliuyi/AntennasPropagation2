import test from 'node:test';
import assert from 'node:assert/strict';
import { C0, ETA0 } from './constants.ts';
import {
  dipoleMetrics,
  dipolePattern,
  dipoleResonantBandwidthPct,
  dipoleResonantLength,
  dipoleRrClosed,
  dipoleRrNumeric,
  dipoleXmClosed,
  dipoleZin,
  gammaFromZ,
  zMutual,
  zMutualClosed,
  solveYagi,
  YAGI_PRESETS,
  elevationPattern,
  monopoleOverPec,
  heightForLowestLobeDeg,
  solveFoldedDipole,
  coaxCommonModePattern,
  analyzeHelix,
  helixPsi,
  phaseVelocityHW,
  oneWaveLoopPattern,
  designLpda,
  solveLpdaCarrel,
  chuQmin,
  chuFbwMax,
  kaFromMaxDim,
  checkChuPoint,
} from './wire/index.ts';

function assertNear(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('G-01: Symmetric dipole directivity, HPBW, main lobe angle, sidelobe', () => {
  const cases: Array<{
    L: number;
    D: number;
    dBi: number;
    hpbw?: number;
    mainTheta: number;
  }> = [
    { L: 0.1, D: 1.505, dBi: 1.775, hpbw: 89.53, mainTheta: 90 },
    { L: 0.5, D: 1.6409, dBi: 2.151, hpbw: 78.08, mainTheta: 90 },
    { L: 1.0, D: 2.411, dBi: 3.822, hpbw: 47.83, mainTheta: 90 },
    { L: 1.25, D: 3.2825, dBi: 5.162, hpbw: 32.61, mainTheta: 90 },
    { L: 1.27, D: 3.2958, dBi: 5.18, mainTheta: 90 },
    { L: 1.5, D: 2.2263, dBi: 3.476, hpbw: 32.8, mainTheta: 42.56 },
    { L: 2.0, D: 2.5286, dBi: 4.029, hpbw: 26.71, mainTheta: 57.44 },
  ];

  for (const c of cases) {
    const m = dipoleMetrics(c.L);
    assertNear(m.directivity, c.D, 0.001, `D(L=${c.L})`);
    assertNear(m.directivityDbi, c.dBi, 0.005, `dBi(L=${c.L})`);
    assertNear(m.mainLobeThetaDeg, c.mainTheta, 0.05, `mainTheta(L=${c.L})`);
    if (c.hpbw !== undefined) {
      assertNear(m.hpbwDeg, c.hpbw, 0.05, `HPBW(L=${c.L})`);
    }
  }

  const m125 = dipoleMetrics(1.25);
  assert.ok(m125.sllDb !== null && m125.sllThetaDeg !== null);
  assertNear(m125.sllDb, -10.33, 0.05, 'L=1.25 SLL dB');
  assertNear(m125.sllThetaDeg, 31.1, 0.2, 'L=1.25 SLL theta');
});

test('G-02: Dipole radiation resistance R_r and terminal input resistance R_in', () => {
  const rrCases: Array<[number, number]> = [
    [0.1, 0.19],
    [0.5, 73.08],
    [1.0, 198.95],
    [1.25, 106.46],
    [1.5, 105.42],
    [2.0, 259.45],
  ];
  for (const [L, expectedRr] of rrCases) {
    assertNear(dipoleRrClosed(L), expectedRr, 0.02, `R_r(L=${L})`);
  }

  const rinCases: Array<[number, number]> = [
    [0.1, 2.0],
    [0.5, 73.08],
    [1.25, 212.93],
    [1.5, 105.42],
  ];
  for (const [L, expectedRin] of rinCases) {
    const z = dipoleZin(L);
    assert.equal(z.modelValid, true, `modelValid(L=${L})`);
    assertNear(z.rin, expectedRin, 0.02, `R_in(L=${L})`);
  }

  assert.equal(dipoleZin(1.0).modelValid, false, 'L=1.0 model invalid');
  assert.equal(dipoleZin(2.0).modelValid, false, 'L=2.0 model invalid');
});

test('G-03: Half-wave dipole Z_in and resonant length shortening vs radius', () => {
  for (const a of [1e-5, 1e-4, 1e-3, 5e-3]) {
    const zHalf = dipoleZin(0.5, a);
    assertNear(zHalf.rin, 73.08, 0.02, `R_in(0.5, a=${a})`);
    assertNear(zHalf.xin, 42.52, 0.02, `X_in(0.5, a=${a})`);
  }

  const resCases: Array<[number, number, number]> = [
    [1e-5, 0.4883, 68.21],
    [1e-4, 0.4846, 66.74],
    [1e-3, 0.4775, 63.98],
    [5e-3, 0.4665, 59.94],
  ];
  for (const [a, expL, expR] of resCases) {
    const res = dipoleResonantLength(a);
    assertNear(res.lRes, expL, 0.0003, `L_res(a=${a})`);
    assertNear(res.rRes, expR, 0.05, `R_res(a=${a})`);
  }
});

test('G-04: Z_in(L) samples and fixed-size VSWR<=2 bandwidth', () => {
  const zCases: Array<[number, number, number]> = [
    [0.4, 39.92, -141.41],
    [0.45, 54.29, -50.69],
    [0.5, 73.08, 42.52],
    [0.55, 98.11, 142.8],
  ];
  for (const [L, er, ex] of zCases) {
    const z = dipoleZin(L, 1e-3);
    assertNear(z.rin, er, 0.05, `R_in(${L})`);
    assertNear(z.xin, ex, 0.05, `X_in(${L})`);
  }

  const res = dipoleResonantLength(1e-3);
  assertNear(gammaFromZ(res.rRes, 0, 50).vswr, 1.28, 0.01, 'VSWR at resonance on 50 Ohm');
  const zHalf = dipoleZin(0.5, 1e-3);
  assertNear(gammaFromZ(zHalf.rin, zHalf.xin, 50).vswr, 2.18, 0.01, 'VSWR at L=0.5 on 50 Ohm');

  const bwCases: Array<[number, number]> = [
    [1e-4, 6.97],
    [1e-3, 9.82],
    [5e-3, 13.72],
  ];
  for (const [a, expBw] of bwCases) {
    const bw = dipoleResonantBandwidthPct(a, 2);
    assertNear(bw.fbwPct, expBw, 0.1, `FBW(a=${a})`);
  }
});

test('G-05 & P7: Quarter-wave monopole & folded dipole benchmarks', () => {
  const mono = monopoleOverPec(0.25, 1e-3);
  assertNear(mono.zin.re, 36.54, 0.02, 'Monopole R_in');
  assertNear(mono.zin.im, 21.26, 0.02, 'Monopole X_in');
  assertNear(mono.directivity, 3.2818, 0.001, 'Monopole D');
  assertNear(mono.directivityDbi, 5.16, 0.01, 'Monopole D dBi');

  // P7: Monopole vs dipole exact halving/doubling
  const dip = dipoleMetrics(0.5, 1e-3);
  assertNear(mono.directivity / dip.directivity, 2, 1e-6, 'P7 D ratio');
  assertNear(mono.zin.re / dip.rinOhm, 0.5, 1e-6, 'P7 R ratio');
  assertNear(mono.zin.im / dip.xinOhm, 0.5, 1e-6, 'P7 X ratio');

  // Resonant monopole & folded dipole
  const res = dipoleResonantLength(1e-3);
  assertNear(0.5 * res.lRes, 0.2387, 0.0003, 'Resonant monopole height');
  assertNear(0.5 * res.rRes, 31.99, 0.03, 'Resonant monopole R_in');

  const foldedHalf = solveFoldedDipole({ lLambda: 0.5, a1Lambda: 1e-3, sLambda: 0.02 });
  assertNear(foldedHalf.zin.re, 292.32, 0.05, 'Folded L=0.5 R_in = 4*73.08');

  const foldedRes = solveFoldedDipole({ lLambda: res.lRes, a1Lambda: 1e-3, sLambda: 0.02 });
  assertNear(foldedRes.zin.re, 255.9, 0.5, 'Folded resonant R_in');
  assertNear(gammaFromZ(4 * res.rRes, 0, 300).vswr, 1.172, 0.005, 'Folded resonant VSWR on 300 Ohm');

  // S4 Tab 2 consistency: I_cm = 0 matches dipole pattern
  const cm0 = coaxCommonModePattern({ lLambda: 0.5, icmRatio: 0, feedLenLambda: 0.5, feedAngleDeg: 90 });
  for (const pt of cm0) {
    assertNear(pt.combined, pt.dipoleOnly, 1e-9, `I_cm=0 theta=${pt.thetaDeg}`);
  }
});

test('G-06: Horizontal half-wave dipole over PEC ground', () => {
  const e025 = elevationPattern('horizontal_halfwave', 0.25);
  assertNear(e025.peakElevDeg[0], 90, 0.05, 'h=0.25 peak');
  assertNear(e025.directivityDbi!, 7.48, 0.03, 'h=0.25 D dBi');

  const e05 = elevationPattern('horizontal_halfwave', 0.5);
  assertNear(e05.peakElevDeg[0], 30.0, 0.05, 'h=0.5 peak');
  assert.deepEqual(
    e05.nullElevDeg.map((v) => Math.round(v)),
    [0, 90],
  );
  assertNear(e05.directivityDbi!, 8.42, 0.03, 'h=0.5 D dBi');

  const e10 = elevationPattern('horizontal_halfwave', 1.0);
  assertNear(e10.peakElevDeg[0], 14.48, 0.05, 'h=1.0 peak 1');
  assertNear(e10.peakElevDeg[1], 48.59, 0.05, 'h=1.0 peak 2');
  assertNear(e10.nullElevDeg[1], 30.0, 0.05, 'h=1.0 null at 30 deg');
  assertNear(e10.directivityDbi!, 8.24, 0.03, 'h=1.0 D dBi');

  const e15 = elevationPattern('horizontal_halfwave', 1.5);
  assertNear(e15.peakElevDeg[0], 9.59, 0.05, 'h=1.5 peak 1');
  assertNear(e15.peakElevDeg[1], 30.0, 0.05, 'h=1.5 peak 2');
  assertNear(e15.peakElevDeg[2], 56.44, 0.05, 'h=1.5 peak 3');
  assertNear(e15.nullElevDeg[1], 19.47, 0.05, 'h=1.5 null 1');
  assertNear(e15.nullElevDeg[2], 41.81, 0.05, 'h=1.5 null 2');

  assertNear(heightForLowestLobeDeg(15), 0.966, 0.002, 'Height for 15 deg lowest lobe');
});

test('G-07, P3, P4, P5: Mutual & self impedance consistency and reciprocity', () => {
  const mutualCases: Array<[number, number, number]> = [
    [0.1, 67.29, 7.53],
    [0.25, 40.76, -28.33],
    [0.5, -12.52, -29.91],
    [1.0, 4.01, 17.73],
  ];
  for (const [d, er, ex] of mutualCases) {
    const zc = zMutualClosed(d);
    const zn = zMutual(0.5, 0.5, d);
    assertNear(zc.re, er, 0.02, `R21 closed d=${d}`);
    assertNear(zc.im, ex, 0.02, `X21 closed d=${d}`);
    assertNear(zn.re, zc.re, 0.01, `P4 R21 numeric vs closed d=${d}`);
    assertNear(zn.im, zc.im, 0.01, `P4 X21 numeric vs closed d=${d}`);
  }

  // Numerical self-impedance G-07 & P5
  const zSelf05 = zMutual(0.5, 0.5, 1e-3);
  assertNear(zSelf05.re, 73.08, 0.02, 'Self R(0.5, 1e-3)');
  assertNear(zSelf05.im, 42.14, 0.5, 'Self X(0.5, 1e-3)');

  const zSelf047 = zMutual(0.47, 0.47, 0.003);
  assertNear(zSelf047.re, 61.19, 0.05, 'Self R(0.47, 0.003)');
  assertNear(zSelf047.im, -2.66, 0.5, 'Self X(0.47, 0.003)');

  // P3 Reciprocity for unequal dipoles
  const z12 = zMutual(0.44, 0.52, 0.23);
  const z21 = zMutual(0.52, 0.44, 0.23);
  assertNear(z12.re, z21.re, 1e-8, 'P3 reciprocity Re');
  assertNear(z12.im, z21.im, 1e-8, 'P3 reciprocity Im');

  // P5 Self impedance vs closed form across lengths
  for (const L of [0.42, 0.47, 0.5, 0.55]) {
    const zn = zMutual(L, L, 1e-3);
    const zc = dipoleZin(L, 1e-3);
    assertNear(zn.re, zc.rin, 0.05, `P5 R_self(L=${L})`);
    assertNear(zn.im, zc.xin, 1.0, `P5 X_self(L=${L})`);
  }
});

test('G-08, G-09, G-13 (P6): Yagi-Uda array golden benchmarks & power conservation', () => {
  // +Reflector
  const yRefl = solveYagi(YAGI_PRESETS.with_reflector.elements, { aLambda: 0.003 });
  assertNear(yRefl.elements[0].iRelMag, 0.5432, 0.003, '+Refl |I2/I1|');
  assertNear(yRefl.elements[0].iRelPhaseDeg, 115.4, 0.3, '+Refl angle');
  assertNear(yRefl.directivityDbi, 5.68, 0.03, '+Refl D');
  assertNear(yRefl.fbDb, 9.43, 0.1, '+Refl F/B');
  assertNear(yRefl.zin.re, 65.35, 0.3, '+Refl R_in');
  assertNear(yRefl.zin.im, 21.77, 0.3, '+Refl X_in');

  // +Director
  const yDir = solveYagi(YAGI_PRESETS.with_director.elements, { aLambda: 0.003 });
  assertNear(yDir.elements[1].iRelMag, 0.5657, 0.003, '+Dir |I2/I1|');
  assertNear(yDir.elements[1].iRelPhaseDeg, -174.3, 0.3, '+Dir angle');
  assertNear(yDir.directivityDbi, 5.06, 0.03, '+Dir D');
  assertNear(yDir.fbDb, 0.7, 0.1, '+Dir F/B');
  assertNear(yDir.zin.re, 42.31, 0.3, '+Dir R_in');
  assertNear(yDir.zin.im, 8.24, 0.3, '+Dir X_in');

  // 3-element Yagi + P6 Power Conservation (G-13)
  const y3 = solveYagi(YAGI_PRESETS.yagi3.elements, { aLambda: 0.003 });
  assertNear(y3.elements[0].iRelMag, 0.4643, 0.003, 'Yagi3 Refl |I/I1|');
  assertNear(y3.elements[0].iRelPhaseDeg, 138.7, 0.3, 'Yagi3 Refl angle');
  assertNear(y3.elements[2].iRelMag, 0.6727, 0.003, 'Yagi3 Dir |I/I1|');
  assertNear(y3.elements[2].iRelPhaseDeg, -160.2, 0.3, 'Yagi3 Dir angle');
  assertNear(y3.directivityDbi, 8.85, 0.03, 'Yagi3 D');
  assertNear(y3.fbDb, 9.94, 0.1, 'Yagi3 F/B');
  assertNear(y3.zin.re, 31.27, 0.3, 'Yagi3 R_in');
  assertNear(y3.zin.im, 25.04, 0.3, 'Yagi3 X_in');
  assert.ok(y3.powerBalanceErrPct < 0.5, `G-13 P6 power balance err ${y3.powerBalanceErrPct}% >= 0.5%`);

  // 6-element Yagi
  const y6 = solveYagi(YAGI_PRESETS.yagi6.elements, { aLambda: 0.003 });
  assertNear(y6.directivityDbi, 11.59, 0.03, 'Yagi6 D');
  assertNear(y6.fbDb, 14.25, 0.1, 'Yagi6 F/B');
  assertNear(y6.zin.re, 38.47, 0.3, 'Yagi6 R_in');
  assertNear(y6.zin.im, 19.07, 0.3, 'Yagi6 X_in');
  assert.ok(y6.powerBalanceErrPct < 0.5, `Yagi6 power balance err ${y6.powerBalanceErrPct}%`);

  // G-09 Reflector spacing sweep
  const spacingCases: Array<[number, number, number, number, number]> = [
    [0.1, 6.67, 11.09, 18.5, 13.0],
    [0.15, 6.48, 10.62, 34.9, 23.5],
    [0.2, 6.15, 10.13, 51.6, 26.0],
    [0.25, 5.68, 9.43, 65.3, 21.8],
    [0.3, 5.02, 8.4, 74.1, 13.3],
  ];
  for (const [d, expD, expFb, expR, expX] of spacingCases) {
    const r = solveYagi(
      [
        { L: 0.5, x: -d },
        { L: 0.47, x: 0, driven: true },
      ],
      { aLambda: 0.003 },
    );
    assertNear(r.directivityDbi, expD, 0.03, `G-09 spacing ${d} D`);
    assertNear(r.fbDb, expFb, 0.1, `G-09 spacing ${d} F/B`);
    assertNear(r.zin.re, expR, 0.3, `G-09 spacing ${d} R`);
    assertNear(r.zin.im, expX, 0.3, `G-09 spacing ${d} X`);
  }

  // G-09 Reflector length sweep at d = 0.20
  const lenCases: Array<[number, number]> = [
    [0.44, -3.25],
    [0.47, 3.86],
    [0.49, 8.83],
    [0.5, 10.13],
    [0.52, 10.18],
  ];
  for (const [len, expFb] of lenCases) {
    const r = solveYagi(
      [
        { L: len, x: -0.2 },
        { L: 0.47, x: 0, driven: true },
      ],
      { aLambda: 0.003 },
    );
    assertNear(r.fbDb, expFb, 0.12, `G-09 len ${len} F/B`);
  }
});

test('G-10 & P8: Axial-mode and normal-mode helical antenna & 1-lambda loop', () => {
  const cases: Array<{
    N: number;
    p: number;
    hpbwM: number;
    hpbwK: number;
    dM: number;
    dK: number;
    arDb: number;
  }> = [
    { N: 5, p: 0.7712, hpbwM: 50.1, hpbwK: 48.4, dM: 11.6, dK: 12.38, arDb: 0.83 },
    { N: 10, p: 0.8013, hpbwM: 37.46, hpbwK: 34.22, dM: 14.22, dK: 15.39, arDb: 0.42 },
    { N: 20, p: 0.8172, hpbwM: 27.31, hpbwK: 24.2, dM: 16.58, dK: 18.4, arDb: 0.21 },
  ];

  for (const c of cases) {
    const h = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: c.N });
    assert.equal(h.mode, 'axial');
    assertNear(h.geometry.sLambda, 0.2309, 0.0005, 'S/lambda');
    assertNear(h.geometry.l0Lambda, 1.0263, 0.0005, 'L0/lambda');
    assertNear(h.p, c.p, 0.0005, `p(N=${c.N})`);
    assertNear(h.hpbwModelDeg, c.hpbwM, 0.1, `HPBW model N=${c.N}`);
    assertNear(h.kraus.hpbwDeg, c.hpbwK, 0.1, `HPBW Kraus N=${c.N}`);
    assertNear(h.directivityModelDbi, c.dM, 0.03, `D model N=${c.N}`);
    assertNear(h.kraus.directivityDbi, c.dK, 0.03, `D Kraus N=${c.N}`);
    assertNear(h.arDb, c.arDb, 0.02, `AR dB N=${c.N}`);

    // P8: Exact Hansen-Woodyard phase condition psi(0) = -(2*pi + pi/N)
    const psi0 = helixPsi(0, 1.0, 13, c.N);
    const expectedPsi0 = -(2 * Math.PI + Math.PI / c.N);
    assertNear(psi0, expectedPsi0, 1e-12, `P8 HW phase N=${c.N}`);
    void phaseVelocityHW;
  }

  const h10 = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: 10 });
  assertNear(h10.geometry.axialLenLambda, 2.309, 0.002, 'N=10 axial length');
  assertNear(h10.rinEstOhm, 140, 0.1, 'R_in est');

  // Normal mode circular polarization condition: S = 0.02 => C = sqrt(2*S) = 0.2000
  const alphaNormal = (Math.atan(0.02 / 0.2) * 180) / Math.PI;
  const hNorm = analyzeHelix({ cLambda: 0.2, alphaDeg: alphaNormal, turns: 8 });
  assert.equal(hNorm.mode, 'normal');
  assertNear(hNorm.normalModeCircularC, 0.2, 1e-4, 'Normal mode CP C');
  assertNear(hNorm.normalModeArLinear, 1.0, 1e-4, 'Normal mode CP AR');

  // One-wavelength circular loop sanity (~3.4 dBi axial radiation)
  const loop = oneWaveLoopPattern();
  assert.ok(loop.directivityDbi > 2.8 && loop.directivityDbi < 4.2, `1-lambda loop D = ${loop.directivityDbi} dBi`);
});

test('G-11 & P9: LPDA design formulas & Carrel active-region scanner', () => {
  const cases: Array<[number, number, number, number, number, number]> = [
    [0.9, 0.16, 8.88, 1.593, 4.778, 15.8],
    [0.82, 0.149, 16.81, 1.926, 5.778, 9.8],
    [0.95, 0.18, 3.97, 1.377, 4.132, 28.7],
  ];
  for (const [tau, sigma, expAlpha, expBar, expBs, expN] of cases) {
    const d = designLpda({ tau, sigma, fMinMhz: 100, fMaxMhz: 300 });
    assertNear(d.alphaDeg, expAlpha, 0.02, `LPDA alpha (${tau},${sigma})`);
    assertNear(d.bar, expBar, 0.005, `LPDA B_ar (${tau},${sigma})`);
    assertNear(d.bs, expBs, 0.01, `LPDA B_s (${tau},${sigma})`);
    assertNear(d.nFloat, expN, 0.1, `LPDA N (${tau},${sigma})`);

    // P9: Self-similarity check
    for (let i = 0; i < d.elements.length - 1; i++) {
      assertNear(d.elements[i + 1].lengthM / d.elements[i].lengthM, tau, 1e-9, `P9 L_{n+1}/L_n`);
      const dn = d.elements[i + 1].xAlongBoomM - d.elements[i].xAlongBoomM;
      assertNear(dn / (2 * d.elements[i].lengthM), sigma, 1e-9, `P9 d_n/(2 L_n)`);
    }
  }

  // P1 Carrel solver acceptance (Spec §8 S7): tau=0.9, sigma=0.16, 12 elements, active region 0.42 < L/lambda < 0.52, beam toward short end
  const d12 = designLpda({ tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 220, maxElements: 12 });
  const scan = solveLpdaCarrel({ design: d12, freqMhz: 150 });
  assert.ok(
    scan.activeCenterLLambda > 0.4 && scan.activeCenterLLambda < 0.54,
    `LPDA active element L/lambda = ${scan.activeCenterLLambda}`,
  );
  assert.ok(Math.abs(scan.mainBeamAngleDeg) <= 20, `LPDA main beam toward apex: ${scan.mainBeamAngleDeg} deg`);
  assert.ok(scan.fbDb > 5, `LPDA F/B = ${scan.fbDb} dB`);
});

test('G-12: Chu-McLean fundamental limit', () => {
  const cases: Array<[number, number, number]> = [
    [0.1, 1010, 0.07],
    [0.3, 40.37, 1.75],
    [0.5, 10.0, 7.07],
    [1.0, 2.0, 35.36],
  ];
  for (const [ka, expQ, expFbw] of cases) {
    assertNear(chuQmin(ka, 'linear'), expQ, expQ * 0.01, `Q_min(ka=${ka})`);
    assertNear(chuFbwMax(ka, 1, 2, 'linear') * 100, expFbw, Math.max(0.01, expFbw * 0.01), `FBW(ka=${ka})`);
  }

  // 433.92 MHz, 5 cm (radius 2.5 cm)
  const ka5 = kaFromMaxDim(0.05, 433.92);
  assertNear(ka5, 0.2274, 0.002, '433.92 MHz 5 cm ka');
  assertNear(chuQmin(ka5), 89.5, 1.0, '433.92 MHz 5 cm Q_min');
  assertNear(chuFbwMax(ka5) * 100, 0.79, 0.01, '433.92 MHz 5 cm FBW%');

  // 433 MHz, 3 cm
  const ka3 = kaFromMaxDim(0.03, 433);
  assertNear(ka3, 0.136, 0.002, '433 MHz 3 cm ka');
  assertNear(chuQmin(ka3), 404, 5, '433 MHz 3 cm Q_min');
  assertNear(chuFbwMax(ka3) * 100, 0.175, 0.005, '433 MHz 3 cm FBW%');

  // Violation check: 433 MHz, 3 cm, 4.6% bandwidth -> max efficiency ~3.8%
  const chk = checkChuPoint({ ka: ka3, targetFbwPct: 4.6 });
  assert.equal(chk.violatesLossless, true);
  assertNear(chk.maxFeasibleEta * 100, 3.8, 0.2, '433 MHz 3 cm 4.6% max eta%');
});

test('G-14: Workshop W2 and W3 numerical benchmarks', () => {
  // W2: 14.2 MHz
  const lamW2 = C0 / (14.2 * 1e6);
  assertNear(lamW2, 21.11, 0.05, 'W2 lambda');
  const hRatio = 12 / lamW2;
  assertNear(hRatio, 0.568, 0.003, 'W2 h/lambda');
  const eW2 = elevationPattern('horizontal_halfwave', hRatio);
  assertNear(eW2.lowestLobeDeg, 26.1, 0.2, 'W2 lowest lobe deg');
  assertNear(heightForLowestLobeDeg(15) * lamW2, 20.4, 0.15, 'W2 15 deg height m');
  assertNear(lamW2 / 4, 5.28, 0.02, 'W2 lambda/4 m');
  assertNear(143 / 14.2, 10.07, 0.05, 'W2 practical half-wave m');

  // W3: 435 MHz
  const lamW3Cm = (C0 / (435 * 1e6)) * 100;
  assertNear(lamW3Cm, 68.92, 0.1, 'W3 lambda cm');
  assertNear(lamW3Cm / Math.PI, 21.94, 0.1, 'W3 helix diameter cm');
  const h10 = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: 10 });
  const h5 = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: 5 });
  assertNear((h10.geometry.axialLenLambda * lamW3Cm) / 100, 1.59, 0.02, 'W3 N=10 axial length m');
  assertNear((h5.geometry.axialLenLambda * lamW3Cm) / 100, 0.8, 0.02, 'W3 N=5 axial length m');
});

test('P1 & P2: R_r closed vs numeric (< 1e-6) and short dipole limit (< 1%)', () => {
  for (const L of [0.05, 0.2, 0.5, 0.85, 1.0, 1.25, 1.5, 2.0, 2.75, 3.0]) {
    const rClosed = dipoleRrClosed(L);
    const rNum = dipoleRrNumeric(L);
    const relErr = Math.abs(rClosed - rNum) / Math.max(1e-12, rNum);
    assert.ok(relErr < 1e-6, `P1 R_r closed vs numeric at L=${L}: relErr=${relErr}`);
  }

  // P2: Short dipole limit (L = 0.02 lambda) -> R_in -> eta * (pi/6) * (L/lambda)^2
  const Lshort = 0.02;
  const rShort = dipoleZin(Lshort).rin;
  const rTriangular = ETA0 * (Math.PI / 6) * Lshort * Lshort;
  const relErrShort = Math.abs(rShort - rTriangular) / rTriangular;
  assert.ok(relErrShort < 0.01, `P2 short dipole limit relErr=${relErrShort}`);

  // Pattern -> sin(theta)
  const f90 = Math.abs(dipolePattern(Lshort, 0.5 * Math.PI));
  for (const deg of [15, 30, 45, 60, 75]) {
    const rad = (deg * Math.PI) / 180;
    const fNorm = Math.abs(dipolePattern(Lshort, rad)) / f90;
    assertNear(fNorm, Math.sin(rad), 0.005, `P2 short dipole pattern at ${deg} deg`);
  }
});
