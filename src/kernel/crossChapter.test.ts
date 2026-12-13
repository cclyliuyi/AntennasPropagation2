import test from 'node:test';
import assert from 'node:assert/strict';
import { ETA0 } from './constants.ts';
import { loopStreamFunction, loopFieldsInstant } from './radiation/loop.ts';
import { hertzStreamFunction as sphericalFlux } from './radiation/hertz.ts';
import { E2E_PRESETS, runE2ELink } from './channel/e2e.ts';
import { farFieldErrorAt } from './radiation/farfield.ts';
import { hertzStreamFunction as flux } from './hertz.ts';
import { hertzFieldsInstant } from './radiation/hertz.ts';
import { cpAxialRatio, cpArBandwidth } from './patch/cp.ts';
import { polarizationEllipse } from './metrics/polarization.ts';
import { evaluatePathLoss, tr38901PathLoss } from './channel/pathloss.ts';
import { measuredRangePattern } from './mimo/range.ts';

test('Ch1 flux contours are tangent to Ch2 instantaneous E at the same current phase', () => {
  for (const r of [0.04, 0.25, 1.7]) {
    for (const theta of [0.54, 1.92]) {
      for (const t of [0, 0.7, 2.8]) {
        const s = Math.sin(theta), c = Math.cos(theta);
        const x = r * s, z = r * c, h = 1e-6;
        const gx = (flux(x + h, z, t) - flux(x - h, z, t)) / (2 * h);
        const gz = (flux(x, z + h, t) - flux(x, z - h, t)) / (2 * h);
        const { Er, Etheta } = hertzFieldsInstant(r, theta, t);
        const dot = gx * (Er * s + Etheta * c) + gz * (Er * c - Etheta * s);
        assert.ok(Math.abs(dot) / (Math.hypot(gx, gz) * Math.hypot(Er, Etheta)) < 1e-7);
      }
    }
  }
});

test('Ch7 feed phases, sweep and Ch3 Jones convention agree for both hands', () => {
  for (const feedScheme of ['single', 'dual-hybrid'] as const) {
    for (const sense of ['RHCP', 'LHCP'] as const) {
      const p = { Q: 40, splitFrac: 0.025, sense, feedScheme, imbalanceDb: 1 };
      const center = cpAxialRatio({ ...p, fNorm: 1 });
      assert.ok(Math.abs(center.phaseDiffDeg - (sense === 'RHCP' ? -90 : 90)) < 0.1);
      assert.equal(center.sense, sense);
      const bw = cpArBandwidth(p);
      assert.equal(bw.phaseDiffAtF0Deg, center.phaseDiffDeg);
      assert.equal(bw.arAtF0Db, center.arDb);
      for (const fNorm of [0.99, 1, 1.01]) {
        const pt = cpAxialRatio({ ...p, fNorm });
        const ellipse = polarizationEllipse(pt.ampA, pt.ampB, pt.phaseBDeg - pt.phaseADeg);
        assert.equal(ellipse.sense + 'CP', pt.sense);
        assert.ok(Math.abs(ellipse.arDb - pt.arDb) < 1e-7);
      }
    }
  }
  assert.equal(cpAxialRatio({ fNorm: 1, Q: 40, splitFrac: 0 }).sense, 'linear');
});

test('38.901 Table 7.4.1-1 uses slant range for loss, horizontal range for validity and breakpoint', () => {
  for (const scenario of ['UMa', 'UMi'] as const) {
    const macro = scenario === 'UMa';
    const fcGhz = macro ? 3.5 : 28;
    const p = { scenario, fcGhz, d2DM: 10, los: true };
    const near = tr38901PathLoss(p);
    assert.ok(Math.abs(near.plDb - (macro ? 69.839916 : 84.822833)) < 1e-5);
    assert.ok(Math.abs(tr38901PathLoss({ ...p, los: false }).plDb - (macro ? 79.415012 : 92.692676)) < 1e-5);
    assert.equal(tr38901PathLoss({ ...p, d2DM: 9 }).inRange, false);
    const left = tr38901PathLoss({ ...p, d2DM: near.breakpointM - 1e-6 });
    const right = tr38901PathLoss({ ...p, d2DM: near.breakpointM + 1e-6 });
    assert.ok(Math.abs(left.plDb - right.plDb) < 1e-6);
    const inputs = { distM: 10, freqHz: fcGhz * 1e9 };
    const result = evaluatePathLoss({ ...inputs, model: macro ? 'tr38901_uma_los' : 'tr38901_umi_los' });
    assert.equal(result.lossDb, near.plDb);
    assert.equal(result.fsplDb, evaluatePathLoss({ ...inputs, distM: near.d3DM, model: 'fspl' }).lossDb);
  }
});

test('Ch8 reflected field agrees on dense and irregular angular grids at shared samples', () => {
  const p = { daM: 0.45, freqGhz: 6, rangeM: 14, reflDb: -15, reflAngleDeg: 10 };
  const dense = measuredRangePattern(p);
  const anglesDeg = [-90, -15, -10, -5, 0, 5, 10, 20, 90];
  const sparse = measuredRangePattern({ ...p, anglesDeg });
  assert.deepEqual(sparse.measuredDb, anglesDeg.map(d => dense.measuredDb[dense.anglesDeg.indexOf(d)]));
});

test('Ch2 finite wire projects each segment onto the observation θ axis', () => {
  // Independent Cartesian sum, evaluated in real quadrature at two times.
  const length = 0.4, r = 0.55, theta = Math.PI / 3, dz = length / 21;
  const x = r * Math.sin(theta), z = r * Math.cos(theta);
  const samples = [0, Math.PI / 2].map(t => {
    let field = 0;
    for (let j = -10; j <= 10; j++) {
      const localZ = z - j * dz;
      const f = hertzFieldsInstant(Math.hypot(x, localZ), Math.atan2(x, localZ), t, { ellM: dz });
      field += f.Erho * Math.cos(theta) - f.Ez * Math.sin(theta);
    }
    return field;
  });
  const reference = ETA0 * length * Math.sin(theta) / (2 * r);
  const expected = Math.abs(Math.hypot(...samples) / reference - 1) * 100;
  const result = farFieldErrorAt(r, theta, { finiteLengthLambda: length });
  assert.ok(Math.abs(result.finiteAmpErrPct! - expected) < 1e-9);
});

test('Ch2 small-loop flux yields the signed radial H, with quadrature in the static limit', () => {
  const theta = 0.8, areaM2 = 0.01, h = 1e-6;
  for (const t of [0, 0.4, Math.PI / 2, 3.7]) {
    for (const r of [0.06, 0.4, 1.2]) {
      const dTheta = (loopStreamFunction(r, theta + h, t) - loopStreamFunction(r, theta - h, t)) / (2 * h);
      const { Hr } = loopFieldsInstant(r, theta, t, { areaM2 });
      const expected = dTheta * areaM2 / (2 * r * r * Math.sin(theta));
      assert.ok(Math.abs(expected - Hr) < 1e-8 * Math.max(1, Math.abs(Hr)));
    }
    const r = 1e-4;
    for (const psi of [sphericalFlux, loopStreamFunction]) {
      assert.ok(Math.abs(psi(r, theta, t, 'qs') - psi(r, theta, t)) < 0.0004);
    }
  }
});

test('Ch12 link budget accounts for antenna height once, including the free-space reference', () => {
  const config = { ...E2E_PRESETS.uma_3p5, distM: 10 };
  const link = runE2ELink(config);
  const pl = evaluatePathLoss({ model: config.pathLossModel, freqHz: config.freqGhz * 1e9, distM: 10 });
  assert.equal(link.effectiveDistM, Math.hypot(10, 23.5));
  assert.equal(link.fsplDb, pl.fsplDb);
  assert.ok(Math.abs(link.fsplDb + link.excessEnvLossDb - 79.415012) < 1e-5);
});
