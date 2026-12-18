import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFreqResponse, computeDelayStats, cpCoversDelay } from '../../kernel/channel/pdp.ts';
import { avgFadeDurationS, levelCrossingRate, maxDopplerHz, sampleLcrAfd } from '../../kernel/channel/doppler.ts';
import {
  combineBranches,
  fieldAt,
  lowestStreetSample,
  ongoingIsi,
  scatterRays,
  streetGrid,
  streetPreset,
  streetSeries,
  streetTaps,
  wavelengthM,
} from './channel.ts';

function near(a: number, b: number, epsilon = 1e-10) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' differs from ' + b);
}

test('One path changes phase only; two opposing, initially aligned paths cancel at λ/4', () => {
  const s = streetPreset('one');
  const d = wavelengthM(s) / 4;
  near(fieldAt(s, d).power, 1);
  near(fieldAt(s, d).im, 1);
  const two = streetPreset('two');
  near(fieldAt(two).power, 2);
  assert.equal(fieldAt(two, d).power, 0);
  near(fieldAt(two, 2 * d).power, 2);
  near(fieldAt(streetPreset('three'), d).power, 1 / 3);
});

test('Only the LOS preset adds a marked deterministic branch; scatter phases repeat exactly', () => {
  const a = streetPreset('scatter', 82);
  const b = streetPreset('los', 82);
  assert.deepEqual(a.rays, scatterRays(16, 82));
  assert.deepEqual(b.rays.slice(1), a.rays);
  assert.notDeepEqual(a.rays, scatterRays(16, 83));
  near(
    a.rays.reduce((v, r) => v + r.amp ** 2, 0),
    1,
  );
  near(20 * Math.log10(b.rays[0].amp), 6);
  assert.equal(b.rays.filter((r) => r.direct).length, 1);
  for (const preset of ['one', 'two', 'three', 'echo', 'scatter'] as const) {
    assert.equal(
      streetPreset(preset).rays.some((r) => r.direct),
      false,
    );
  }
});

test('A common time shift does not affect |H| or RMS spread; two equal rays spaced 1 μs notch at +0.5 MHz', () => {
  for (const t of [0, 1000]) {
    const s = streetPreset('echo');
    s.rays.forEach((r) => {
      r.delayNs += t;
    });
    const stats = computeDelayStats(streetTaps(s));
    near(stats.rmsDelayNs, 500);
    near(stats.meanDelayNs, 500 + t);
    near(stats.bcHalfHz, 4e5, 1e-6);
    assert.equal(cpCoversDelay(stats.maxDelayNs, 120).covers, false);
    assert.equal(cpCoversDelay(stats.maxDelayNs, 60).covers, true);
    near(fieldAt(s).power, 2);
    near(fieldAt(s, 0, 1).power, 2);
    assert.equal(fieldAt(s, 0, 0.5).power, 0);
    s.rays[1].amp = .5 * s.rays[0].amp;
    near(fieldAt(s, 0, .5).power, .2);
    assert.equal((10 * Math.log10(fieldAt(s, 0, .5).power)).toFixed(2), '-6.99');
  }
});

test('S2 field, S3 Fourier and S4 time slices reproduce the S5 grid with the same power reference', () => {
  const s = streetPreset('los', 23);
  const span = 2 * wavelengthM(s);
  const start = -0.1;
  s.offsetMHz = 0.81;
  const g = streetGrid(s, start, span, s.offsetMHz, 5, 65, 21);
  const trace = streetSeries(s, start, 64, 2);
  for (let i = 0; i < 64; i++) {
    const response = computeFreqResponse(
      streetTaps(s, g.x[i]),
      Array.from(g.f, (f) => f * 1e6),
      { normalizeTotalPower: true },
    );
    near(trace.hRe[i], response.hRe[10]);
    near(trace.hIm[i], response.hIm[10]);
    for (let j = 0; j < g.nF; j++) {
      near(g.power[i * g.nF + j], response.magLin[j] ** 2);
      near(g.power[i * g.nF + j], fieldAt(s, g.x[i], g.f[j]).power);
    }
  }
});

test('S3 checks a 1.5 μs echo against the last significant delay, not RMS delay', () => {
  const s = streetPreset('echo');
  s.rays[1].delayNs = 1500;
  const stats = computeDelayStats(streetTaps(s));
  near(stats.rmsDelayNs, 750);
  near(cpCoversDelay(stats.maxDelayNs, 60).marginUs, -0.328125);
  near(cpCoversDelay(stats.maxDelayNs, 30).marginUs, 0.84375);
});

test('S5 lowest sample reads back the same power on an asymmetric grid, including a parked probe', () => {
  const s = streetPreset('scatter', 23);
  for (const length of [0, 0.5]) {
    const grid = streetGrid(s, -0.23, length, 0.271, 1.675, 33, 19);
    const point = lowestStreetSample(grid);
    near(fieldAt({ ...s, ...point }).power, Math.min(...grid.power));
    if (length === 0) near(point.xM, -0.23);
  }
});

test('Doubling speed preserves spatial samples while doubling crossing rate and halving fade length in time', () => {
  const s = streetPreset('scatter');
  const a = streetSeries(s, 0, 4096, 64);
  const b = streetSeries({ ...s, speedKmh: 60 }, 0, 4096, 64);
  const rho = Math.sqrt(0.1);
  const slow = sampleLcrAfd(a.env, a.dtS, rho, 1);
  const fast = sampleLcrAfd(b.env, b.dtS, rho, 1);
  assert.ok(slow.crossings > 0);
  assert.deepEqual(a.powerDb, b.powerDb);
  near(slow.lcrPerS * 2, fast.lcrPerS);
  assert.deepEqual([a,b].map(v => (v.dtS * v.env.length).toFixed(3)), ['0.658', '0.329']);
  near(slow.afdS, fast.afdS * 2);
  near(slow.belowFraction, fast.belowFraction);
  const fm = maxDopplerHz(30, 3.5e9);
  assert.equal(levelCrossingRate(fm, rho).toFixed(1), '69.8');
  assert.equal((avgFadeDurationS(2 * fm, rho) * 1000).toFixed(2), '0.68');
});

test('Parking freezes the current sample, including a frequency null; a static fade has no crossings', () => {
  const s = { ...streetPreset('echo'), speedKmh: 0, offsetMHz: 0.5 };
  const trace = streetSeries(s, -3, 512, 8);
  assert.equal(
    trace.env.every((v) => v === 0),
    true,
  );
  assert.equal(sampleLcrAfd(trace.env, trace.dtS, 0.1, 1).crossings, 0);
  assert.equal(streetGrid(s, s.xM, 0, 0.5, 2, 9, 9).power[4], 0);
  assert.ok(Number.isFinite(trace.dtS));
});

test('With equal independent noises, combining a null branch can hurt EGC but not MRC', () => {
  const s = streetPreset('two');
  const d = wavelengthM(s) / 4;
  const a = fieldAt(s, d).power;
  const b = fieldAt(s, 2 * d).power;
  near(combineBranches(a, b, 'EGC'), 1);
  near(combineBranches(a, b, 'SC'), 2);
  near(combineBranches(a, b, 'MRC'), 2);
  near(combineBranches(b, b, 'MRC') / 2, b);
  near(combineBranches(b, b, 'EGC') / 2, b);
  near(combineBranches(a, fieldAt(s, 3 * d).power, 'MRC'), 0);
});

test('Echoes longer than the BPSK window still reach the display; extra TX gain preserves early/late ratio', () => {
  const taps = streetTaps(streetPreset('echo'));
  const a = ongoingIsi(taps, 20e6, 0);
  const b = ongoingIsi(taps, 20e6, 20);
  assert.ok(a.tUs[a.tUs.length - 1] < 1);
  assert.ok(a.peak > 1.4);
  near(a.sirDb, 0);
  near(b.sirDb, 0);
  a.rxWave.forEach((v, i) => near(10 * v, b.rxWave[i]));
});
