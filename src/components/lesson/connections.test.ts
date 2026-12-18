import { sectionForActivity } from '../../data/ch01Outline.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOOK_CHAPTERS, BOOK_SEARCH_INDEX } from '../../data/bookCatalog.ts';
import { inquiries } from '../../data/inquiries.ts';
import { openingTitles } from '../../data/openingTitles.ts';
import { accumulateAperture, apertureAngle, firstPair, pairReading } from './aperture.ts';
import { arrayChain, lookFromPhase } from './arrayExperiment.ts';
import { probeReading } from './distance.ts';
import { beamAmplitude, dragCopy, gratingReading, phaseTurns } from './grating.ts';
import { readObservation } from './observation.ts';
import { equalRadius, rotatingPair, sidePhasors } from './phasorSum.ts';
import { openingPositions, openingSummary } from './radiation.ts';
import { sampleAt, samplingLimit } from './sampling.ts';

function near(actual: number, expected: number, epsilon = 1e-10) {
  assert.ok(Math.abs(actual - expected) < epsilon, actual + ' vs ' + expected);
}

test('Each interactive opening and its inquiry resolve to the same unique reading destination', () => {
  const sections = BOOK_CHAPTERS.flatMap(ch => ch.sections);
  assert.deepEqual(Object.keys(openingTitles).sort(), Object.keys(openingPositions).sort());
  for (const [id, title] of Object.entries(openingTitles)) {
    const destination = sectionForActivity(id);
    assert.equal(sections.filter(s => s.num === destination).length, 1);
    assert.ok(BOOK_SEARCH_INDEX.some(s => s.section === destination && s.title === title), id);
    assert.equal(BOOK_SEARCH_INDEX.find(s => s.id === 'inquiry-' + id)?.section, destination);
    const x = openingPositions[id];
    assert.ok(Number.isFinite(inquiries.get(id)?.evaluate(x)));
    const summary = openingSummary(id, x);
    assert.ok(summary.length > 10 && !/NaN|Infinity|undefined/.test(summary));
  }
});

test('1.5 → 2.2: changing phasor reference does not change the field at the side probe', () => {
  const atCrossing = probeReading(equalRadius).amplitude;
  const s = sidePhasors(equalRadius);
  near(s.real, 0);
  near(s.imaginary, -1);
  near(s.phase, -90);
  near(s.amplitude, 1);
  assert.equal((100 * sidePhasors(2 * equalRadius).versusCrossing).toFixed(1), '45.1');
  for (const r of [.05, .1, equalRadius, .2, 2 * equalRadius, .4, .8]) {
    const f = sidePhasors(r);
    near(f.qs, inquiries.get('2.2')!.evaluate(r));
    near(Math.hypot(f.real, f.imaginary), f.amplitude);
    near(f.versusCrossing, probeReading(r).amplitude / atCrossing);
    near(f.amplitude, probeReading(r).amplitude / probeReading(r).radiationOnly);
  }
});

test('A rotating phasor and its time trace agree even at the equal-length crossing', () => {
  near(rotatingPair(equalRadius, 0).radiation.x, 1);
  near(rotatingPair(equalRadius, 0).sum.x, 0);
  near(rotatingPair(equalRadius, .25).radiation.x, 0);
  near(rotatingPair(equalRadius, .25).sum.x, 1);
  for (const r of [.05, .1, equalRadius, .2, 2 * equalRadius, .8]) {
    const { amplitude, phase } = sidePhasors(r);
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const { radiation, sum } = rotatingPair(r, t);
      near(radiation.x, Math.cos(2 * Math.PI * t));
      near(sum.x, amplitude * Math.cos(2 * Math.PI * t + phase * Math.PI / 180));
      near(Math.hypot(sum.x, sum.y), amplitude);
    }
  }
});

test('5.3 → 6.2: finite strips match the array; the continuous arc matches the integral', () => {
  near(apertureAngle(1), lookFromPhase(45));
  assert.ok(arrayChain(360 / 7, 7).closed);
  for (const p of [-3, -2.01, -1, -.5, 0, .01, .5, .95, 1, 1.5, 2, 3]) {
    for (const n of [8, 16, 64, null]) {
      const end = accumulateAperture(p, n).at(-1)!;
      const amplitude = Math.hypot(end.x, end.y);
      near(amplitude, n ? arrayChain(360 * p / n, n).normalized : inquiries.get('6.2')!.evaluate(p));
    }
  }
});

test('An opposite pair is neither necessary nor sufficient for a zero integral', () => {
  for (let i = 0; i <= 100; i++) {
    const r = pairReading(1, { ...firstPair, pair: i / 200 });
    near(r.pairAmplitude, 0);
    near(r.all, 0);
  }
  const centerPair = pairReading(1, { ...firstPair, cosine: true, pair: .25 });
  near(centerPair.pairAmplitude, 0);
  near(centerPair.all, 1 / 3);
  const secondNull = pairReading(2, firstPair);
  near(secondNull.pairAmplitude, 2);
  near(secondNull.all, 0);
  const tapered = { ...firstPair, cosine: true };
  near(pairReading(1.5, tapered).all, 0);
  // Independent midpoint quadrature, including the removable singularities at ±.5.
  for (const p of [-3, -1.5, -.5, 0, .5, .95, 1, 1.5, 2.25, 3]) {
    let sum = 0, broadside = 0;
    for (let i = 0; i < 16000; i++) {
      const s = (i + .5) / 16000;
      const weight = Math.sin(Math.PI * s);
      sum += weight * Math.cos(2 * Math.PI * p * (s - .5));
      broadside += weight;
    }
    const expected = pairReading(p, tapered).all;
    near(expected, Math.abs(sum / broadside), 1e-8);
    const end = accumulateAperture(p, null, true).at(-1)!;
    near(Math.hypot(end.x, end.y), expected);
    const approx = accumulateAperture(p, 64, true).at(-1)!;
    near(Math.hypot(approx.x, approx.y), expected, .001);
  }
});

test('8.4 → 5.6: sector-only reception differs from excluding every visible replica', () => {
  near(samplingLimit(30), 1);
  const limit = gratingReading(30, .5).limit;
  near(limit, 2 / 3);
  assert.equal(gratingReading(30, limit - 1e-6).copies.length, 0);
  assert.equal(gratingReading(30, limit).copies[0].angle, -90);
  assert.equal(gratingReading(30, .7).copies[0].angle.toFixed(2), '-68.21');
  assert.equal(gratingReading(25, .7).copies.length, 0);
  assert.equal(gratingReading(26, .7).copies.length, 1);
  near(gratingReading(30, 1).copies[0].angle, -30);
  assert.equal(sampleAt(.7, .2, 30).sameCycle, false);
  assert.equal(sampleAt(1, .2, 30).sameCycle, true);
  assert.deepEqual(gratingReading(90, .5).copies.map(p => p.angle), [-90]);
  assert.deepEqual(gratingReading(0, 1).copies.map(p => p.angle), [-90, 90]);
  assert.deepEqual(gratingReading(90, 1).copies.map(p => p.angle), [-90, 0]);
});

test('Dragging a copy, sampling incoming phase and plotting far-field peaks give the same limit', () => {
  for (let a = 0; a <= 90; a++) {
    const limit = inquiries.get('5.6')!.evaluate(a);
    const { main, touches } = gratingReading(a, limit);
    assert.ok(touches);
    near(dragCopy(main, -1), limit);
    assert.ok(dragCopy(main, 2) <= 1 && dragCopy(main, -3) >= .5);
    for (const d of [.5, limit, .7, .9, 1]) {
      const { copies } = gratingReading(a, d);
      assert.equal(copies.length > 0, d >= limit - 1e-10);
      for (const p of copies) {
        near(beamAmplitude(p.u, main, d), 1);
        for (let n = 0; n < 12; n++) near(phaseTurns(n, p.u, d), phaseTurns(n, main, d));
      }
    }
  }
});

test('Secondary controls stay within the intended lesson and physical range on reload', () => {
  for (const spacing of [.499, NaN, 1.01, null, '0.7'])
    assert.equal(readObservation('5.6', { kind: 'grating', spacing }), undefined);
  assert.equal(readObservation('2.2', { kind: 'sum', joined: 0 }), undefined);
  for (const pair of [-.01, .51, Infinity, '0.25'])
    assert.equal(readObservation('6.2', { ...firstPair, pair }), undefined);
  assert.equal(readObservation('5.6', firstPair), undefined);
  assert.deepEqual(readObservation('6.2', firstPair), firstPair);
});
