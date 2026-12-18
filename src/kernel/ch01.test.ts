import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  C0,
  ETA0,
  wavelength,
  electricalSize,
  skinDepth,
  fsplDb,
  computeLinkBudget,
  sbspSpotDiameterM,
  twoWireCancelFactor,
  computeVDipole,
  vDipolePatternCut,
  halfWaveDipoleClosedFormRrad,
  createTrajectory,
  fieldLW,
  tsienFieldLine,
  thomsonRatioSI,
  electronLarmorPowerSI,
  sheetFullWave,
  FDTD1D,
  hertzTerms,
  hertzComplexPower,
} from './index.ts';

function assertRelClose(actual: number, expected: number, relTol: number, label: string) {
  const err = Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-30);
  assert.ok(
    err <= relTol,
    `${label}: expected ${expected}, got ${actual} (relErr=${err.toExponential(3)} > ${relTol})`
  );
}

function assertAbsClose(actual: number, expected: number, absTol: number, label: string) {
  const err = Math.abs(actual - expected);
  assert.ok(
    err <= absTol,
    `${label}: expected ${expected}, got ${actual} (absErr=${err.toExponential(3)} > ${absTol})`
  );
}

describe('Chapter 1 Golden Values (G-01 ~ G-12)', () => {
  it('G-01: Free-space wavelengths & quarter wavelengths across 1 MHz – 300 GHz', () => {
    const cases = [
      { f: 1e6, lam: 299.792, q: 74.948 },
      { f: 100e6, lam: 2.99792, q: 0.74948 },
      { f: 900e6, lam: 0.333103, q: 0.083276 },
      { f: 2.45e9, lam: 0.122364, q: 0.030591 },
      { f: 28e9, lam: 10.7069e-3, q: 2.6767e-3 },
      { f: 300e9, lam: 0.999308e-3, q: 0.24983e-3 },
    ];
    for (const c of cases) {
      const lam = wavelength(c.f);
      assertRelClose(lam, c.lam, 1e-4, `lambda0 @ ${c.f}`);
      assertRelClose(lam / 4, c.q, 1e-4, `lambda0/4 @ ${c.f}`);
    }
    // 50 Hz, 5000 km power grid electrical size
    assertAbsClose(electricalSize(5_000_000, 50), 0.8339, 0.002, '50 Hz 5000 km grid');
  });

  it('G-02: Dielectric wavelengths at 2.45 GHz', () => {
    const cases = [
      { epsR: 2.2, expectedMm: 82.498 },
      { epsR: 4.4, expectedMm: 58.335 },
      { epsR: 10.2, expectedMm: 38.314 },
      { epsR: 80, expectedMm: 13.681 },
    ];
    for (const c of cases) {
      const mm = wavelength(2.45e9, c.epsR) * 1e3;
      assertAbsClose(mm, c.expectedMm, 0.002, `lambda_d epsR=${c.epsR}`);
    }
  });

  it('G-03: Parallel two-wire cancellation factor', () => {
    const cases = [
      { s: 0.001, lin: 0.0063, db: -44.04 },
      { s: 0.01, lin: 0.0628, db: -24.04 },
      { s: 0.05, lin: 0.3129, db: -10.09 },
      { s: 0.1, lin: 0.618, db: -4.18 },
      { s: 0.25, lin: 1.4142, db: 3.01 },
      { s: 0.5, lin: 2.0, db: 6.02 },
    ];
    for (const c of cases) {
      const res = twoWireCancelFactor(c.s);
      assertAbsClose(res.linear, c.lin, 0.0002, `cancel linear s=${c.s}`);
      assertAbsClose(res.db, c.db, 0.02, `cancel dB s=${c.s}`);
    }
  });

  it('G-04: V-dipole R_rad & Directivity (arm = 0.25 lambda)', () => {
    const cases = [
      { gamma: 0, r: 0.0, d: 0 },
      { gamma: 30, r: 5.819, d: 1.3805 },
      { gamma: 60, r: 20.975, d: 1.4293 },
      { gamma: 90, r: 40.033, d: 1.4977 },
      { gamma: 120, r: 57.348, d: 1.5683 },
      { gamma: 150, r: 69.011, d: 1.6213 },
      { gamma: 170, r: 72.623, d: 1.6387 },
      { gamma: 180, r: 73.079, d: 1.6409 },
    ];
    let prevR = -1;
    for (const c of cases) {
      const res = computeVDipole(c.gamma, 0.25);
      assertAbsClose(res.rRadOhm, c.r, 0.02, `R_rad gamma=${c.gamma}`);
      if (c.gamma > 0) {
        assertAbsClose(res.directivity, c.d, 0.001, `D gamma=${c.gamma}`);
      }
      assert.ok(res.rRadOhm >= prevR, `Monotonic R_rad at gamma=${c.gamma}`);
      prevR = res.rRadOhm;
    }

    // Verify 180° pattern cut matches exact cos((pi/2)cos(theta))/sin(theta) to < 1e-6
    const cut = vDipolePatternCut(180, 0.25, 0.01, 360);
    for (const p of cut) {
      const sinTh = Math.abs(Math.sin(p.angleRad));
      if (sinTh < 1e-4) continue;
      const analytic = Math.abs(Math.cos((Math.PI / 2) * Math.cos(p.angleRad)) / sinTh);
      assertAbsClose(p.ampNorm, analytic, 1e-6, `Half-wave dipole cut at ${p.angleRad}`);
    }
  });

  it('G-05: Thomson kink ratio & electron Larmor power', () => {
    const ratio = thomsonRatioSI(1e16, 1, Math.PI / 2);
    assertRelClose(ratio, 0.11127, 1e-4, 'Thomson ratio');
    const p = electronLarmorPowerSI(1e16);
    assertRelClose(p, 5.7083e-22, 1e-4, 'Electron Larmor power');
  });

  it('G-06: CODATA exact constants', () => {
    assert.equal(C0, 299792458);
    assertAbsClose(ETA0, 376.7303, 0.0001, 'ETA0');
    assertAbsClose((1 / ETA0) * 1e3, 2.6544, 0.0001, '1/ETA0 in mS');
  });

  it('G-07: Hertzian dipole 3 terms & boundary r = lambda / (2*pi)', () => {
    const t01 = hertzTerms(0.1 / (2 * Math.PI));
    assertRelClose(t01.term1, 1, 1e-4, 'kr=0.1 t1');
    assertRelClose(t01.term2, 10, 1e-4, 'kr=0.1 t2');
    assertRelClose(t01.term3, 100, 1e-4, 'kr=0.1 t3');

    const t1 = hertzTerms(1 / (2 * Math.PI));
    assertRelClose(t1.term1, 1, 1e-4, 'kr=1 t1');
    assertRelClose(t1.term2, 1, 1e-4, 'kr=1 t2');
    assertRelClose(t1.term3, 1, 1e-4, 'kr=1 t3');

    const t2pi = hertzTerms(1.0);
    assertRelClose(t2pi.term2, 0.15915, 1e-4, 'kr=2pi t2');
    assertRelClose(t2pi.term3, 0.02533, 1e-4, 'kr=2pi t3');

    assertRelClose(wavelength(1e6) / (2 * Math.PI), 47.71, 1e-3, '1 MHz boundary');
    assertRelClose((wavelength(2.45e9) / (2 * Math.PI)) * 100, 1.947, 1e-3, '2.45 GHz boundary cm');
    assertRelClose(wavelength(13.56e6) / (2 * Math.PI), 3.519, 1e-3, '13.56 MHz boundary m');
  });

  it('G-08: Hertzian dipole complex power across sphere', () => {
    const cases = [
      { r: 0.05, q: -5.0894, qp: 32.25 },
      { r: 0.5, q: -0.005089, qp: 0.03225 },
      { r: 5.0, q: -5.09e-6, qp: 3.225e-5 },
    ];
    for (const c of cases) {
      const cp = hertzComplexPower(c.r, 1, 0.02);
      assertRelClose(cp.pRealW, 0.157804, 1e-5, `P @ r=${c.r}`);
      assertRelClose(cp.qReactiveVar, c.q, 2e-3, `Q @ r=${c.r}`);
      assertRelClose(cp.qOverP, c.qp, 2e-3, `|Q|/P @ r=${c.r}`);
    }
  });

  it('G-09: 1D current sheet plane wave K=1 A/m', () => {
    const f = sheetFullWave(0.25, 0.5, 'step', 1);
    assertRelClose(Math.abs(f.ey), 188.365, 1e-5, '|Ey|');
    assertRelClose(Math.abs(f.hz), 0.5, 1e-5, '|Hz|');
    // Phase lag at x = lambda/4 is 90 deg: sine at t=0.5 gives sin(2*pi*(0.5-0.25))=1 vs quasiStatic sin(pi)=0
    const sWave = sheetFullWave(0.25, 0.5, 'sine', 1);
    assertRelClose(Math.abs(sWave.ey), 188.365, 1e-5, 'sine wave at 90 deg lag');
  });

  it('G-10: S6 default Wi-Fi link budget', () => {
    const res = computeLinkBudget({
      ptDbm: 20,
      txFeedLossDb: 1,
      txGainDbi: 2,
      rxGainDbi: 2,
      rxFeedLossDb: 1,
      freqHz: 2.4e9,
      distanceM: 10,
    });
    assertAbsClose(res.fsplDb, 60.05, 0.01, 'FSPL 2.4 GHz 10m');
    assertAbsClose(res.prDbm, -38.05, 0.01, 'Pr 2.4 GHz 10m');

    const res2 = computeLinkBudget({
      ptDbm: 20,
      txFeedLossDb: 1,
      txGainDbi: 2,
      rxGainDbi: 2,
      rxFeedLossDb: 1,
      freqHz: 2.4e9,
      distanceM: 20,
    });
    assertAbsClose(res.prDbm - res2.prDbm, 6.02, 0.01, 'Distance doubled drop');
  });

  it('G-11: Frequency-selection workshop benchmarks & seawater skin depth', () => {
    const fsplCases = [
      { f: 20e3, q: 3747, fspl: -1.5 },
      { f: 1e6, q: 74.95, fspl: 32.4 },
      { f: 10e6, q: 7.495, fspl: 52.4 },
      { f: 100e6, q: 0.7495, fspl: 72.4 },
      { f: 900e6, q: 0.08328, fspl: 91.5 },
      { f: 3.5e9, q: 0.02141, fspl: 103.3 },
      { f: 28e9, q: 2.677e-3, fspl: 121.4 },
      { f: 77e9, q: 0.973e-3, fspl: 130.2 },
    ];
    for (const c of fsplCases) {
      assertRelClose(wavelength(c.f) / 4, c.q, 2e-3, `lambda/4 @ ${c.f}`);
      assertAbsClose(fsplDb(1000, c.f), c.fspl, 0.1, `FSPL 1km @ ${c.f}`);
    }

    const s76 = skinDepth(76, 4, 1, 80, 20);
    assert.equal(s76.goodConductor, true);
    assertRelClose(s76.deltaM, 28.87, 2e-3, 'skin depth 76 Hz');
    assertAbsClose(s76.attenuationDb!, 6.02, 0.1, '20m atten 76 Hz');

    const s20k = skinDepth(20e3, 4, 1, 80, 20);
    assert.equal(s20k.goodConductor, true);
    assertRelClose(s20k.deltaM, 1.779, 2e-3, 'skin depth 20 kHz');
    assertAbsClose(s20k.attenuationDb!, 97.6, 0.2, '20m atten 20 kHz');

    const s1m = skinDepth(1e6, 4, 1, 80, 20);
    assert.equal(s1m.goodConductor, true);
    assertRelClose(s1m.deltaM, 0.2516, 2e-3, 'skin depth 1 MHz');

    // RT-04: At 1 GHz, seawater is NOT a good conductor (sigma / omega*eps ~ 0.9 < 10)
    const s1g = skinDepth(1e9, 4, 1, 80, 20);
    assert.equal(s1g.goodConductor, false);
  });

  it('G-12: SBSP main-lobe spot diameter at 5.8 GHz', () => {
    const spotKm = sbspSpotDiameterM(5.8e9, 35_786_000, 1000) / 1000;
    assertAbsClose(spotKm, 4.513, 0.005, 'SBSP spot diameter km');
  });
});

describe('Chapter 1 Property Tests (P1 ~ P8)', () => {
  it('P1 & P2: Uniform motion has zero acceleration term and straight field lines through current position', () => {
    const v = 0.3;
    const traj = createTrajectory({ preset: 'uniform', vOverC: v, tau: 0.5 });
    const t = 5.0;
    const xNow = traj.pos(t);

    // P1: acceleration term strictly 0, and |E|*R^2 independent of R along same ray from current pos
    const f1 = fieldLW(traj, xNow + 2.0, 1.5, t);
    const f2 = fieldLW(traj, xNow + 6.0, 4.5, t);
    assert.equal(f1.exAcc, 0);
    assert.equal(f1.eyAcc, 0);
    const r1 = Math.hypot(2.0, 1.5);
    const r2 = Math.hypot(6.0, 4.5);
    const e1r2 = Math.hypot(f1.ex, f1.ey) * r1 * r1;
    const e2r2 = Math.hypot(f2.ex, f2.ey) * r2 * r2;
    assertRelClose(e1r2, e2r2, 1e-9, 'Uniform |E|*r^2 invariant');

    // P2: Every Tsien field line is a straight line through (xNow, 0) with tan(phi)=tan(theta')/sqrt(1-v^2)
    const gammaInv = Math.sqrt(1 - v * v);
    const testAngles = [0.4, 1.0, 1.9, 2.7];
    for (const thP of testAngles) {
      const pts = tsienFieldLine(traj, thP, t, 8.0, 200);
      const expectedSlope = Math.tan(thP) / gammaInv;
      for (let i = 5; i < pts.length; i++) {
        const dx = pts[i].x - xNow;
        const dy = pts[i].y;
        const slope = dy / dx;
        assertAbsClose(slope, expectedSlope, 1e-8, `Straight line slope thP=${thP}`);
      }
    }
  });

  it('A transverse velocity field in the retarded basis is not radiation', () => {
    const traj = createTrajectory({ preset: 'uniform', vOverC: 0.3, tau: 0.5 });
    const probe = fieldLW(traj, 2.2, 1.6, 2.8);
    assertAbsClose(probe.ratioAbs, 0.234798, 1e-6, 'total transverse ratio');
    assert.equal(probe.radiationMagnitude, 0);
    assert.equal(probe.radiationRatioAbs, 0);
    const line = tsienFieldLine(traj, Math.PI / 2, 2.8, 5);
    assert.ok(line.every(p => p.radiationRatioAbs === 0));
    assert.ok(line.some(p => p.transverseFrac > 0.1));
  });

  it('The radiation pulse is delayed, vanishes on axis and matches the highlight', () => {
    const traj = createTrajectory({ preset: 'kick', vOverC: 0.05, tau: 0.5 });
    const t = 3.2;
    assert.ok(fieldLW(traj, 0, 3, t).radiationRatioAbs > 0.05);
    assert.equal(fieldLW(traj, 0, 6, t).radiationMagnitude, 0);
    assert.equal(fieldLW(traj, 3, 0, t).radiationMagnitude, 0);
    // Two observers on the same emitted side ray receive the pulse at different times.
    const x = traj.pos(0.2);
    const near = fieldLW(traj, x, 3, 3.2);
    const far = fieldLW(traj, x, 6, 6.2);
    assertAbsClose(near.radiationMagnitude / far.radiationMagnitude, 2, 1e-8, 'field ratio');
    const line = tsienFieldLine(traj, Math.PI / 2, t, 5);
    const pulse = line.filter(p => p.radiationRatioAbs >= 0.05);
    assert.ok(pulse.length > 0);
    for (const p of pulse) {
      assert.ok(p.tEmit > 0 && p.tEmit < 0.5);
      assertAbsClose(fieldLW(traj, p.x, p.y, t).radiationRatioAbs, p.radiationRatioAbs, 1e-8, 'highlight');
    }
  });

  it('P3: Tsien field-line tangent matches exact LW electric field direction within < 0.5°', () => {
    const traj = createTrajectory({ preset: 'oscillate', vOverC: 0.45, tau: 0.6 });
    const t = 4.2;
    const angles = [0.5, 1.2, 2.1, 2.8];
    let maxDegErr = 0;

    for (const thP of angles) {
      const pts = tsienFieldLine(traj, thP, t, 8.0, 600);
      // Sample 200 interior points
      for (let k = 10; k < 590; k += 3) {
        const tx = pts[k + 1].x - pts[k - 1].x;
        const ty = pts[k + 1].y - pts[k - 1].y;
        const tLen = Math.hypot(tx, ty);
        if (tLen < 1e-12) continue;

        const lw = fieldLW(traj, pts[k].x, pts[k].y, t);
        const eLen = Math.hypot(lw.ex, lw.ey);
        if (eLen < 1e-12) continue;

        const cosAng = Math.max(-1, Math.min(1, (tx * lw.ex + ty * lw.ey) / (tLen * eLen)));
        const deg = (Math.acos(cosAng) * 180) / Math.PI;
        if (deg > maxDegErr) maxDegErr = deg;
      }
    }
    assert.ok(maxDegErr < 0.5, `Max tangent angle error ${maxDegErr.toFixed(4)}° >= 0.5°`);

    // Also verify low-speed kick Thomson comparison (< 8% deviation at kink shell center)
    const kickTraj = createTrajectory({ preset: 'kick', vOverC: 0.05, tau: 0.2 });
    const tKick = 5.0;
    const rShell = tKick - 0.1; // center of kink shell
    const lwKick = fieldLW(kickTraj, 0, rShell, tKick);
    assertRelClose(lwKick.radiationRatioAbs, lwKick.thomsonRatioAbs, 0.08, 'Low-speed Thomson kink match');
  });

  it('P4: Gauss law flux integral over sphere enclosing charge equals 4*pi (dimensionless q/eps0)', () => {
    // In dimensionless units q/(4*pi*eps0)=1, integral of E · dA over closed sphere = 4*pi
    const traj = createTrajectory({ preset: 'pulse', vOverC: 0.5, tau: 0.6 });
    const t = 2.5;
    const cx = traj.pos(t);
    const radius = 3.5;

    // 128-point Gauss-Legendre in mu = cos(theta) around x-axis (axisymmetric -> dA = 2*pi*R^2 dmu)
    const N = 128;
    let flux = 0;
    for (let i = 0; i < N; i++) {
      // Midpoint rule on theta with high resolution (256 points) is smooth & periodic
      const theta = ((i + 0.5) / N) * Math.PI;
      const dTheta = Math.PI / N;
      const nx = Math.cos(theta);
      const ny = Math.sin(theta);
      const lw = fieldLW(traj, cx + radius * nx, radius * ny, t);
      const eDotN = lw.ex * nx + lw.ey * ny;
      flux += eDotN * (2 * Math.PI * radius * radius * Math.sin(theta) * dTheta);
    }
    assertRelClose(flux, 4 * Math.PI, 1e-4, 'Gauss law flux for accelerating charge');
  });

  it('P5: Hertzian dipole real power invariant over r/lambda in [0.01, 100]', () => {
    const pRef = hertzComplexPower(1.0, 1, 0.02).pRealW;
    for (const r of [0.01, 0.05, 0.159, 0.5, 2, 10, 100]) {
      const p = hertzComplexPower(r, 1, 0.02).pRealW;
      assertRelClose(p, pRef, 1e-12, `P conservation at r=${r}`);
    }
  });

  it('P6: V-dipole limit consistency with closed-form half-wave dipole & gamma->0', () => {
    const v180 = computeVDipole(180, 0.25);
    const closed = halfWaveDipoleClosedFormRrad();
    assertRelClose(v180.rRadOhm, closed, 1e-5, 'V-dipole 180 deg vs closed-form Cin(2*pi)');

    const vTiny = computeVDipole(0.1, 0.25);
    assert.ok(vTiny.rRadOhm < 1e-3, `gamma->0 R_rad should vanish, got ${vTiny.rRadOhm}`);
  });

  it('P7 & P8: 1D Maxwell causality and S=1 Yee FDTD exact match with analytical sheet solution', () => {
    // P7: causality
    const cCheck = sheetFullWave(2.5, 2.0, 'sine', 1);
    assert.equal(cCheck.ey, 0);
    assert.equal(cCheck.hz, 0);

    // P8: magic step S=1 FDTD vs analytical solution
    for (const kind of ['sine', 'pulse', 'step'] as const) {
      const fdtd = new FDTD1D(kind, 6, 20, 1);
      for (let step = 0; step < 80; step++) {
        fdtd.stepFull();
      }
      const t = fdtd.timePeriod;
      let maxErr = 0;
      for (let i = 1; i < fdtd.nx - 1; i++) {
        const x = fdtd.xOfE(i);
        const exact = sheetFullWave(x, t, kind, 1);
        const err = Math.abs(fdtd.ey[i] - exact.ey);
        if (err > maxErr) maxErr = err;
      }
      assert.ok(maxErr < 1e-12, `FDTD (${kind}) max error ${maxErr.toExponential(3)} >= 1e-12`);
    }
  });
});
