/**
 * Chapter 2 Golden Reference Benchmarks (G-01..G-12) & Property Tests (P1..P8)
 * Spec Appendix A + §9.4. P1 (Maxwell curl residual) is a strict hard gate.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { C0, ETA0, MU0 } from './constants.ts';
import { createRng } from './core/prng.ts';
import {
  FRESNEL_INNER_COEFF,
  HERTZ_RR_COEFF,
  LOOP_RR_COEFF,
  c,
  cAbs,
  cArgDeg,
  cMul,
  cNeg,
  cScale,
  cSub,
  computeDirectivity,
  curlCheckElectric,
  curlCheckMagnetic,
  discretizeZWire,
  electricWaveImpedance,
  evaluateSmallLoop,
  farFieldErrorAt,
  farFieldFromN,
  fieldZoneBoundaries,
  gaussLegendreNodesWeights,
  hertzComplexPower,
  hertzFieldsInstant,
  hertzFieldsPhasor,
  hertzInstPower,
  hertzInstPowerEnvelope,
  hertzPoyntingComplex,
  hertzRadiationResistance,
  hertzStaticLimitFields,
  hertzStreamFunction,
  hertzTerms,
  loopFieldsPhasor,
  magneticWaveImpedance,
  radiationIntensityFromN,
  radiationVector,
  solveFarFieldMinR,
  solveHertzInwardThreshold,
} from './radiation/index.ts';

function assertRel(actual: number, expected: number, relTol: number, label: string) {
  const err = Math.abs(actual - expected) / Math.max(1e-30, Math.abs(expected));
  assert.ok(
    err <= relTol,
    `${label}: expected ${expected}, got ${actual} (relErr=${err.toExponential(3)} > ${relTol})`,
  );
}

test('G-01: Electric dipole radiation resistance (uniform & triangular)', () => {
  assertRel(HERTZ_RR_COEFF, 789.022, 1e-5, 'HERTZ_RR_COEFF');
  const lengths = [0.01, 0.02, 0.05, 0.1];
  const expUniform = [0.0789022, 0.315609, 1.972555, 7.89022];
  const expTri = [0.01972555, 0.0789022, 0.493139, 1.972555];
  for (let i = 0; i < lengths.length; i++) {
    assertRel(hertzRadiationResistance(lengths[i], 'uniform'), expUniform[i], 1e-4, `uniform l=${lengths[i]}`);
    assertRel(hertzRadiationResistance(lengths[i], 'triangular'), expTri[i], 1e-4, `tri l=${lengths[i]}`);
  }
});

test('G-02: Radiated power, directivity, HPBW, effective aperture (I=1A, l=0.02λ)', () => {
  const p = hertzComplexPower(1.0, 1, 0.02);
  assertRel(p.pRadW, 0.157804, 1e-4, 'P_rad');
  assertRel(p.directivity, 1.5, 1e-6, 'D');
  assert.ok(Math.abs(p.directivityDbi - 1.7609) < 1e-3, `D dBi=${p.directivityDbi}`);
  assert.equal(p.hpbwDeg, 90);
  assertRel(p.aeLambda2, 0.119366, 1e-4, 'A_e');
});

test('G-03: E_theta bracket magnitude & phase across 9 kr benchmarks', () => {
  const cases: Array<[number, number, number | null]> = [
    [0.1, 99.504, -174.23],
    [0.5, 3.6056, -146.31],
    [1.0, 1.0, -90.0],
    [Math.SQRT2, Math.sqrt(3) / 2, null],
    [Math.PI, 0.9534, -19.5],
    [2 * Math.PI, 0.98758, -9.27],
    [4 * Math.PI, 0.99685, -4.58],
    [10 * Math.PI, 0.99949, -1.83],
    [20 * Math.PI, 0.99987, -0.91],
  ];
  for (const [kr, expMag, expDeg] of cases) {
    const t = hertzTerms(kr);
    assertRel(t.sumOverFar, expMag, 5e-4, `|bracket| kr=${kr}`);
    if (expDeg !== null) {
      assert.ok(
        Math.abs(t.bracketPhaseDeg - expDeg) <= 0.05,
        `phase kr=${kr}: got ${t.bracketPhaseDeg}, exp ${expDeg}`,
      );
    }
  }
});

test('G-04: Wave impedance Z_w for electric dipole and small loop', () => {
  const eCases: Array<[number, number, number]> = [
    [0.1, 3730.0, -89.94],
    [0.5, 607.46, -82.87],
    [1.0, 266.39, -45.0],
    [Math.PI, 342.25, -1.85],
    [2 * Math.PI, 367.43, -0.23],
  ];
  for (const [kr, expMag, expDeg] of eCases) {
    const z = electricWaveImpedance(kr);
    assertRel(z.magOhm, expMag, 2e-4, `Ze kr=${kr}`);
    assert.ok(Math.abs(z.phaseDeg - expDeg) <= 0.05, `Ze phase kr=${kr}: ${z.phaseDeg}`);
  }
  const zm01 = magneticWaveImpedance(0.1);
  assertRel(zm01.magOhm, 38.05, 5e-4, 'Zm kr=0.1');
  assert.ok(zm01.phaseDeg > 80, 'Zm kr=0.1 inductive');
  const zm1 = magneticWaveImpedance(1.0);
  assertRel(zm1.magOhm, ETA0 * Math.SQRT2, 1e-6, 'Zm kr=1');
  assert.ok(Math.abs(zm1.phaseDeg - 45) < 1e-6, 'Zm kr=1 phase +45');
});

test('G-05: Field zone boundaries across all S5 presets', () => {
  assertRel(FRESNEL_INNER_COEFF, 0.6204, 2e-4, '0.6204 coeff');
  const pPhone = fieldZoneBoundaries(0.15, 2.45e9);
  assertRel(pPhone.r1M, 0.103, 5e-3, 'phone R1');
  assertRel(pPhone.r2M, 0.3678, 5e-3, 'phone R2');

  const pDish = fieldZoneBoundaries(1.0, 10e9);
  assertRel(pDish.r1M, 3.581, 5e-3, 'dish R1');
  assertRel(pDish.r2M, 66.71, 5e-3, 'dish R2');

  const pDsn = fieldZoneBoundaries(3.7, 8.42e9);
  assertRel(pDsn.r1M, 23.39, 5e-3, 'dsn R1');
  assertRel(pDsn.r2M, 769.0, 5e-3, 'dsn R2');

  const pAip = fieldZoneBoundaries(0.01, 28e9);
  assertRel(pAip.r1M, 0.00599, 5e-3, 'aip R1');
  assertRel(pAip.r2M, 0.01868, 5e-3, 'aip R2');
  assert.equal(pAip.governingCriterion, 'amp_5D');

  const pFast = fieldZoneBoundaries(300, 1.42e9);
  assertRel(pFast.r1M, 7000, 1e-2, 'FAST R1');
  assertRel(pFast.r2M, 852600, 5e-3, 'FAST R2');

  const pSmall = fieldZoneBoundaries(0.01, 100e6);
  assert.equal(pSmall.isElectricallySmall, true);
  assert.equal(pSmall.governingCriterion, 'induction_1.6lam');
  assertRel(pSmall.farStartM, 1.6 * (C0 / 100e6), 1e-6, 'esmall 1.6λ');
});

test('G-06 & G-07: Small loop radiation resistance & same-size dipole comparison', () => {
  assertRel(LOOP_RR_COEFF, 31149.3, 1e-4, 'LOOP_RR_COEFF');
  assertRel(evaluateSmallLoop(1 / 50, 1).rrOhm, 0.04919, 5e-4, 'a=λ/50');
  assertRel(evaluateSmallLoop(1 / 25, 1).rrOhm, 0.78703, 5e-4, 'a=λ/25');
  assertRel(evaluateSmallLoop(1 / 20, 1).rrOhm, 1.92145, 5e-4, 'a=λ/20');

  assertRel(hertzRadiationResistance(0.1), 7.89022, 1e-4, 'dipole 0.1λ');
  assertRel(evaluateSmallLoop(0.05, 1).rrOhm, 1.92145, 5e-4, 'loop N=1');
  assertRel(evaluateSmallLoop(0.05, 2).rrOhm, 7.6858, 5e-4, 'loop N=2');
  assertRel(evaluateSmallLoop(0.05, 3).rrOhm, 17.293, 5e-4, 'loop N=3');
  assertRel(evaluateSmallLoop(0.05, 10).rrOhm, 192.145, 5e-4, 'loop N=10');
});

test('G-08: Complex power, instantaneous power envelope, inward fraction, and G3 threshold', () => {
  const p05 = hertzComplexPower(0.05, 1, 0.02);
  assertRel(p05.pRadW, 0.157804, 1e-4, 'P at 0.05λ');
  assertRel(p05.qReactiveVar, -5.0894, 5e-4, 'Q at 0.05λ');

  const e05 = hertzInstPowerEnvelope(0.05);
  assertRel(e05.minOverP, -31.267, 1e-3, 'min p/P 0.05λ');
  assert.ok(Math.abs(e05.inwardFraction * 100 - 49.0) <= 0.3, `inward 0.05λ=${e05.inwardFraction * 100}`);

  const e10 = hertzInstPowerEnvelope(0.1);
  assertRel(e10.minOverP, -3.154, 1e-3, 'min p/P 0.1λ');
  assert.ok(Math.abs(e10.inwardFraction * 100 - 42.3) <= 0.3);

  const eKr1 = hertzInstPowerEnvelope(1 / (2 * Math.PI));
  assertRel(eKr1.oscAmpRatio, Math.SQRT2, 1e-6, 'kr=1 amp sqrt(2)');
  assertRel(eKr1.minOverP, 1 - Math.SQRT2, 1e-6, 'kr=1 min p/P');
  assert.ok(Math.abs(eKr1.inwardFraction * 100 - 25.0) <= 0.05);

  const e30 = hertzInstPowerEnvelope(0.3);
  assertRel(e30.minOverP, -0.0111, 2e-2, 'min p/P 0.3λ');
  assert.ok(Math.abs(e30.inwardFraction * 100 - 4.7) <= 0.3);

  const e50 = hertzInstPowerEnvelope(0.5);
  assert.ok(Math.abs(e50.minOverP - -0.0005) < 2e-4);

  const rG3 = solveHertzInwardThreshold(0.01);
  assertRel(rG3, 0.3052, 2e-3, 'G3 threshold r/λ');
});

test('G-09: S7 far-field approximation errors & tolerance root solvers', () => {
  const f1 = farFieldErrorAt(1, Math.PI / 4);
  const f2 = farFieldErrorAt(2, Math.PI / 4);
  const f5 = farFieldErrorAt(5, Math.PI / 4);
  const f10 = farFieldErrorAt(10, Math.PI / 4);
  const f05 = farFieldErrorAt(0.5, Math.PI / 4);

  assertRel(f1.ampErrPct, 1.242, 2e-3, 'ampErr 1λ');
  assertRel(f2.ampErrPct, 0.315, 2e-3, 'ampErr 2λ');
  assertRel(f5.ampErrPct, 0.05062, 2e-3, 'ampErr 5λ');
  assertRel(f10.ampErrPct, 0.01266, 2e-3, 'ampErr 10λ');

  assertRel(f1.phaseErrDeg, 9.27, 2e-3, 'phaseErr 1λ');
  assertRel(f2.phaseErrDeg, 4.58, 2e-3, 'phaseErr 2λ');
  assertRel(f5.phaseErrDeg, 1.83, 5e-3, 'phaseErr 5λ');
  assertRel(f10.phaseErrDeg, 0.91, 1e-2, 'phaseErr 10λ');

  assertRel(f05.erOverEtheta, 0.7008, 2e-3, '|Er/Et| 0.5λ');
  assertRel(f1.erOverEtheta, 0.3264, 2e-3, '|Er/Et| 1λ');
  assertRel(f2.erOverEtheta, 0.1602, 2e-3, '|Er/Et| 2λ');
  assertRel(f5.erOverEtheta, 0.0637, 2e-3, '|Er/Et| 5λ');
  assertRel(f10.erOverEtheta, 0.0318, 2e-3, '|Er/Et| 10λ');

  const mins = solveFarFieldMinR(1.0, 5.0, 1.0);
  assertRel(mins.rMinAmpLambda, 1.1167, 1e-3, '1% amp min r');
  assertRel(mins.rMinPhaseLambda, 1.833, 1e-3, '5° phase min r');
  assertRel(mins.rMinQLambda, 0.7387, 1e-3, '1% |Q|/P min r');
  assertRel(mins.rMinAllLambda, 1.833, 1e-3, 'C1 combined min r');
});

test('G-10: S2 flux function Ψ(r, 90°, ωt) first non-zero roots', () => {
  // Bisect Ψ(r, π/2, 0) near r = 0.7151 λ (kr = 4.4934)
  let lo0 = 0.65;
  let hi0 = 0.78;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo0 + hi0);
    if (hertzStreamFunction(mid, Math.PI / 2, 0) * hertzStreamFunction(lo0, Math.PI / 2, 0) <= 0) {
      hi0 = mid;
    } else {
      lo0 = mid;
    }
  }
  const r0 = 0.5 * (lo0 + hi0);
  assert.ok(Math.abs(2 * Math.PI * r0 - 4.4934) < 0.001, `ωt=0 kr=${2 * Math.PI * r0}`);
  assert.ok(Math.abs(r0 - 0.7151) < 0.001, `ωt=0 r=${r0}`);

  // Bisect Ψ(r, π/2, π/2) near r = 0.4454 λ (kr = 2.7984)
  let lo1 = 0.35;
  let hi1 = 0.52;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo1 + hi1);
    if (
      hertzStreamFunction(mid, Math.PI / 2, Math.PI / 2) *
        hertzStreamFunction(lo1, Math.PI / 2, Math.PI / 2) <=
      0
    ) {
      hi1 = mid;
    } else {
      lo1 = mid;
    }
  }
  const r1 = 0.5 * (lo1 + hi1);
  assert.ok(Math.abs(2 * Math.PI * r1 - 2.7984) < 0.001, `ωt=π/2 kr=${2 * Math.PI * r1}`);
  assert.ok(Math.abs(r1 - 0.4454) < 0.001, `ωt=π/2 r=${r1}`);
});

test('G-11: Workshop W1–W3 physical reference benchmarks', () => {
  // W1: 1 MHz, r = 0.1 m
  const krW1 = (2 * Math.PI * 0.1) / (C0 / 1e6);
  assertRel(krW1, 0.002096, 2e-3, 'W1 kr');
  assertRel(magneticWaveImpedance(krW1).magOhm, 0.7896, 2e-3, 'W1 loop |Zw|');
  assertRel(electricWaveImpedance(krW1).magOhm, 179800, 2e-3, 'W1 dipole |Zw|');

  // W2: 13.56 MHz, r = 0.04 m
  const krW2 = (2 * Math.PI * 0.04) / (C0 / 13.56e6);
  assertRel(krW2, 0.01137, 2e-3, 'W2 kr');

  // W3: 28 GHz 8x8 array (half-wave spacing, side 4*lambda = 42.83 mm, diag 60.57 mm)
  const lam28 = C0 / 28e9;
  const side28 = 4 * lam28;
  const diag28 = side28 * Math.SQRT2;
  assertRel(side28, 0.04283, 1e-3, 'W3 side');
  assertRel(diag28, 0.06057, 1e-3, 'W3 diag');
  assertRel(fieldZoneBoundaries(diag28, 28e9).r2M, 0.685, 2e-3, 'W3 A R2');
  assertRel(fieldZoneBoundaries(1.5, 3.5e9).r2M, 52.54, 2e-3, 'W3 B R2');
});

test('G-12 & P1 (HARD GATE): Maxwell curl residuals < 1e-5 at 200 random points (electric + magnetic)', () => {
  // G-12 specific point r = 0.3 λ, θ = 60°
  const g12 = curlCheckElectric(0.3, Math.PI / 3, 1e-4);
  assert.ok(g12.faradayRelResidual < 1e-5, `G-12 Faraday=${g12.faradayRelResidual}`);
  assert.ok(g12.ampereRelResidual < 1e-5, `G-12 Ampere=${g12.ampereRelResidual}`);
  assert.ok(g12.curlARelDiff < 1e-6, `G-12 curlA=${g12.curlARelDiff}`);

  const rng = createRng(202502);
  let maxElecFaraday = 0;
  let maxElecAmpere = 0;
  let maxMagFaraday = 0;
  let maxMagAmpere = 0;

  for (let i = 0; i < 200; i++) {
    // Log-uniform kr in [0.05, 50], uniform theta in [5°, 175°]
    const kr = Math.pow(10, Math.log10(0.05) + rng.next() * (Math.log10(50) - Math.log10(0.05)));
    const rLam = kr / (2 * Math.PI);
    const thDeg = 5 + rng.next() * 170;
    const thRad = (thDeg * Math.PI) / 180;
    // Scale step proportionally when rLam is tiny so dr << rLam, capped at 1e-4 λ
    const step = Math.min(1e-4, rLam * 1e-3);

    const ce = curlCheckElectric(rLam, thRad, step);
    maxElecFaraday = Math.max(maxElecFaraday, ce.faradayRelResidual);
    maxElecAmpere = Math.max(maxElecAmpere, ce.ampereRelResidual);
    assert.ok(ce.faradayRelResidual < 1e-5, `P1 elec Faraday kr=${kr}, th=${thDeg}: ${ce.faradayRelResidual}`);
    assert.ok(ce.ampereRelResidual < 1e-5, `P1 elec Ampere kr=${kr}, th=${thDeg}: ${ce.ampereRelResidual}`);

    const cm = curlCheckMagnetic(rLam, thRad, step);
    maxMagFaraday = Math.max(maxMagFaraday, cm.faradayRelResidual);
    maxMagAmpere = Math.max(maxMagAmpere, cm.ampereRelResidual);
    assert.ok(cm.faradayRelResidual < 1e-5, `P1 mag Faraday kr=${kr}, th=${thDeg}: ${cm.faradayRelResidual}`);
    assert.ok(cm.ampereRelResidual < 1e-5, `P1 mag Ampere kr=${kr}, th=${thDeg}: ${cm.ampereRelResidual}`);
  }
  assert.ok(maxElecFaraday < 1e-5 && maxElecAmpere < 1e-5 && maxMagFaraday < 1e-5 && maxMagAmpere < 1e-5);
});

test('P2: Energy conservation — complexPower Re invariant & matches numerical sphere integral', () => {
  const ref = hertzComplexPower(1.0, 1, 0.02);
  const radii = [0.01, 0.05, 0.159, 0.5, 1, 5, 25, 100];
  const { nodes, weights } = gaussLegendreNodesWeights(32);

  for (const r of radii) {
    const p = hertzComplexPower(r, 1, 0.02);
    assertRel(p.pRadW, ref.pRadW, 1e-12, `P_rad invariant r=${r}`);

    // Integrate S_r * r² * sinθ dθ dφ = 2π r² ∫_{-1}^{1} S_r(u) du
    let reSum = 0;
    let imSum = 0;
    for (let i = 0; i < nodes.length; i++) {
      const th = Math.acos(nodes[i]);
      const { Sr } = hertzPoyntingComplex(r, th, { currentA: 1, ellM: 0.02, lambdaM: 1 });
      reSum += weights[i] * Sr.re;
      imSum += weights[i] * Sr.im;
    }
    const pNumRe = 2 * Math.PI * r * r * reSum;
    const pNumIm = 2 * Math.PI * r * r * imSum;
    assertRel(pNumRe, p.pRadW, 1e-6, `P_num Re r=${r}`);
    assertRel(pNumIm, p.qReactiveVar, 1e-6, `P_num Im r=${r}`);
  }
});

test('P3: Static limit at kr = 1e-3 matches electrostatic dipole + Biot-Savart (< 1e-5)', () => {
  const rLam = 1e-3 / (2 * Math.PI);
  const angles = [20, 45, 75, 120, 150];
  for (const deg of angles) {
    const th = (deg * Math.PI) / 180;
    const full = hertzFieldsPhasor(rLam, th, { currentA: 1, ellM: 0.02, lambdaM: 1 });
    const stat = hertzStaticLimitFields(rLam, th, { currentA: 1, ellM: 0.02, lambdaM: 1 });
    assert.ok(cAbs(cSub(full.Etheta, stat.Etheta)) / cAbs(stat.Etheta) < 1e-5, `P3 Etheta th=${deg}`);
    assert.ok(cAbs(cSub(full.Er, stat.Er)) / cAbs(stat.Er) < 1e-5, `P3 Er th=${deg}`);
    assert.ok(cAbs(cSub(full.Hphi, stat.Hphi)) / cAbs(stat.Hphi) < 1e-5, `P3 Hphi th=${deg}`);
  }
});

test('P4: Stream function tangency — normalized |∇Ψ · E(t)| < 5e-3 over 500 random points', () => {
  const rng = createRng(998877);
  const dr = 1e-5;
  const dth = 1e-5;
  let checked = 0;

  for (let i = 0; i < 500; i++) {
    const rLam = 0.08 + rng.next() * 2.5;
    const th = ((10 + rng.next() * 160) * Math.PI) / 180;
    const wt = rng.next() * 2 * Math.PI;

    const dPsiDr =
      (hertzStreamFunction(rLam + dr, th, wt) - hertzStreamFunction(rLam - dr, th, wt)) / (2 * dr);
    const dPsiDth =
      (hertzStreamFunction(rLam, th + dth, wt) - hertzStreamFunction(rLam, th - dth, wt)) / (2 * dth);

    const f = hertzFieldsInstant(rLam, th, wt, { currentA: 1, ellM: 0.02, lambdaM: 1 });
    const gR = dPsiDr;
    const gTh = dPsiDth / rLam;
    const gradNorm = Math.hypot(gR, gTh);
    const eNorm = Math.hypot(f.Er, f.Etheta);
    if (gradNorm < 1e-6 || eNorm < 1e-6) continue;

    const cosAngle = Math.abs(gR * f.Er + gTh * f.Etheta) / (gradNorm * eNorm);
    assert.ok(cosAngle < 5e-3, `P4 tangency failed at r=${rLam}, th=${th}: ${cosAngle}`);
    checked++;
  }
  assert.ok(checked >= 480);
});

test('P5: Exact electromagnetic duality between electric dipole and small loop (< 1e-12)', () => {
  const lambda = 1;
  const k = 2 * Math.PI;
  const omega = k * C0;
  const I = 1.7;
  const a = 0.04;
  const S = Math.PI * a * a;
  const N = 3;
  // Equivalent magnetic current moment I_m ℓ = j ω μ N I S
  // Under duality: E_e -> H_m, H_e -> -E_m, η -> 1/η, Iℓ -> j ω μ N I S
  const ImEll = c(0, omega * MU0 * N * I * S);

  const pts: Array<[number, number]> = [
    [0.05, Math.PI / 6],
    [0.2, Math.PI / 3],
    [0.5, Math.PI / 2],
    [2.3, (2 * Math.PI) / 3],
    [10.0, (5 * Math.PI) / 6],
  ];
  for (const [r, th] of pts) {
    // Evaluate unit electric dipole (Iℓ = 1) with η replaced by 1/η, then multiply by ImEll
    const dualBase = hertzFieldsPhasor(r, th, {
      currentA: 1,
      ellM: 1,
      lambdaM: lambda,
      etaOhm: 1 / ETA0,
    });
    const dualHr = cMul(dualBase.Er, ImEll);
    const dualHtheta = cMul(dualBase.Etheta, ImEll);
    const dualEphi = cNeg(cMul(dualBase.Hphi, ImEll));

    const loop = loopFieldsPhasor(r, th, {
      currentA: I,
      radiusM: a,
      turns: N,
      lambdaM: lambda,
      etaOhm: ETA0,
    });

    assert.ok(cAbs(cSub(dualEphi, loop.Ephi)) / Math.max(1e-30, cAbs(loop.Ephi)) < 1e-12, 'P5 Ephi');
    assert.ok(cAbs(cSub(dualHtheta, loop.Htheta)) / Math.max(1e-30, cAbs(loop.Htheta)) < 1e-12, 'P5 Htheta');
    if (cAbs(loop.Hr) > 1e-20) {
      assert.ok(cAbs(cSub(dualHr, loop.Hr)) / cAbs(loop.Hr) < 1e-12, 'P5 Hr');
    }
  }
});

test('P6 & P7: Generic far-field recipe (radiationVector) matches Hertzian far field & gives D = 1.5', () => {
  const segs = discretizeZWire(0.02, 1, 'uniform', 1, 1);
  const rFar = 1e4 / (2 * Math.PI); // kr = 1e4: magnitude matches < 1e-6 (induction phase is exactly 1/kr = 1e-4)
  const rUltraFar = 1e6 / (2 * Math.PI); // kr = 1e6: full complex phasor matches < 2e-6
  for (const thDeg of [20, 45, 90, 135]) {
    const th = (thDeg * Math.PI) / 180;
    const N = radiationVector(segs, th, 0, 1);
    const ff = farFieldFromN(N, rFar, 1, ETA0);
    const full = hertzFieldsPhasor(rFar, th, { currentA: 1, ellM: 0.02, lambdaM: 1 });
    const magRel = Math.abs(cAbs(ff.Etheta) - cAbs(full.Etheta)) / cAbs(full.Etheta);
    assert.ok(magRel < 1e-6, `P6 mag mismatch at kr=1e4, th=${thDeg}: ${magRel}`);

    const ffU = farFieldFromN(N, rUltraFar, 1, ETA0);
    const fullU = hertzFieldsPhasor(rUltraFar, th, { currentA: 1, ellM: 0.02, lambdaM: 1 });
    const cpxRel = cAbs(cSub(ffU.Etheta, fullU.Etheta)) / cAbs(fullU.Etheta);
    assert.ok(cpxRel < 2e-6, `P6 complex mismatch at kr=1e6, th=${thDeg}: ${cpxRel}`);
  }

  const dir = computeDirectivity(
    (th, ph) => radiationIntensityFromN(radiationVector(segs, th, ph, 1), 1, ETA0),
    0.02,
  );
  assert.ok(Math.abs(dir.directivity - 1.5) < 1e-6, `P7 directivity=${dir.directivity}`);
  assert.ok(dir.refineRelDiff < 1e-6, `P7 refine=${dir.refineRelDiff}`);
});

test('P8: Closed-form instantaneous power p(t) matches numerical sphere integral over 50 (r, t) pairs (< 1e-8)', () => {
  const rng = createRng(123456);
  const { nodes, weights } = gaussLegendreNodesWeights(24);

  for (let k = 0; k < 50; k++) {
    const rLam = 0.04 + rng.next() * 3.0;
    const wt = rng.next() * 2 * Math.PI;
    const closed = hertzInstPower(rLam, wt, 1, 0.02);

    // Numerical sphere integral of S_r(r, θ, ωt) * 2π r² sinθ dθ
    let sum = 0;
    for (let i = 0; i < nodes.length; i++) {
      const th = Math.acos(nodes[i]);
      const inst = hertzFieldsInstant(rLam, th, wt, { currentA: 1, ellM: 0.02, lambdaM: 1 });
      sum += weights[i] * inst.Sr;
    }
    const numerical = 2 * Math.PI * rLam * rLam * sum;
    const scale = Math.max(1e-6, Math.abs(closed), Math.abs(numerical));
    assert.ok(
      Math.abs(closed - numerical) / scale < 1e-8,
      `P8 mismatch at r=${rLam}, wt=${wt}: closed=${closed}, num=${numerical}`,
    );
  }
});

// Keep cArgDeg and cScale referenced in case of lint
void cArgDeg;
void cScale;
