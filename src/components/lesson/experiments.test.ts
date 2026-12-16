import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inquiries } from '../../data/inquiries.ts';
import { hertzTerms } from '../../kernel/radiation/hertz.ts';
import { openingSummary } from './radiation.ts';
import { adjacentProjection, arrayChain, chainLayout, lookFromPhase, phaseFromLook, phaseFromRuler, uniformAmplitude } from './arrayExperiment.ts';
import { fractionLabel, probeReading } from './distance.ts';
import { readObservation } from './observation.ts';
import { notebook, readEntry, writeEntry } from './record.ts';
import { firstScan, sampleAt, sampleScan, samplingLimit, scanPosition } from './sampling.ts';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-10, actual + ' vs ' + expected);
}

test('1.5 compares three separate decay factors with a single coherent reading', () => {
  const at = (r: number) => probeReading(r).terms.map(t => fractionLabel(t.fraction));
  assert.deepEqual(at(.1), ['100%', '100%', '100%']);
  assert.deepEqual(at(.2), ['1/8', '1/4', '1/2']);
  assert.deepEqual(at(.4), ['1/64', '1/16', '1/4']);
  assert.equal((probeReading(.2).amplitude * 100).toFixed(1), '19.8');
  for (let step = 5; step <= 150; step++) {
    const r = step / 100;
    const { terms: [e3, e2, e1], amplitude, radiationOnly } = probeReading(r);
    const { sumOverFar } = hertzTerms(2 * Math.PI * r);
    near(amplitude / radiationOnly, sumOverFar);
    near(e2.value / e1.value, inquiries.get('1.5')!.evaluate(r));
    near(e3.value / e1.value, 1 / (2 * Math.PI * r) ** 2);
    near(Math.hypot(e1.value - e3.value, e2.value) / e1.value, sumOverFar);
    assert.ok(sumOverFar < (e1.value + e2.value + e3.value) / e1.value);
  }
});

test('1.5 equality at kr = 1 hides a 90 degree phase error', () => {
  const p = probeReading(1 / (2 * Math.PI));
  near(p.kr, 1);
  for (const term of p.terms) near(term.value, p.terms[2].value);
  near(p.radiationOnly, p.amplitude);
  near(hertzTerms(p.kr).bracketPhaseDeg, -90);
});

test('5.3 the sum of the drawn arrows matches the closed form for every angle and active count', () => {
  const eight = inquiries.get('5.3')!;
  for (let psi = 0; psi <= 180; psi++) {
    near(phaseFromLook(lookFromPhase(psi)), psi);
    for (let count = 1; count <= 8; count++) {
      const a = arrayChain(psi, count);
      near(a.normalized, uniformAmplitude(count, psi));
      assert.equal(a.closed, psi > 0 && (psi * count) % 360 === 0);
      if (count === 8) near(a.normalized, eight.evaluate(psi));
    }
  }
  near(lookFromPhase(45), 14.477512185929925);
  // The textbook's direct sine ratio keeps the machine-precision residual at a null.
  assert.ok(Math.abs(eight.evaluate(45)) < 1e-13);
  assert.equal(arrayChain(45, 8).normalized, 0);
  for (const deg of [0, 360, 720]) assert.equal(eight.evaluate(deg), 1);
  assert.ok(eight.evaluate(44.99) > 0);
  near(arrayChain(45, 7).length, 1);
  near(arrayChain(45, 7).normalized, 1 / 7);
  assert.equal(arrayChain(60, 6).length, 0);
  assert.ok(arrayChain(51, 7).length > 0);
  assert.equal(arrayChain(360 / 7, 7).length, 0);
});

test('5.3 equal paths start where the right source projects onto the left ray', () => {
  for (let psi = 0; psi <= 180; psi++) {
    const { theta, hx, hy, extra } = adjacentProjection(psi);
    const rad = theta * Math.PI / 180;
    near((hx - .5) * Math.sin(rad) + hy * Math.cos(rad), 0);
    near(Math.hypot(hx, hy), extra);
    near(360 * extra, psi);
    near(extra ** 2 + (.5 - hx) ** 2 + hy ** 2, .25);
  }
  for (let i = 0; i <= 4; i++) assert.equal(phaseFromRuler(i / 8), 45 * i);
  assert.equal(phaseFromRuler(.119), 45);
  assert.equal(phaseFromRuler(-1), 0);
  assert.equal(phaseFromRuler(.6), 180);
});

test('5.3 the rendered sum points from the first tail to the last tip throughout a sweep', () => {
  for (let psi = 0; psi <= 180; psi++) {
    for (let n = 1; n <= 8; n++) {
      const draw = chainLayout(psi, n);
      const angle = draw.angle * Math.PI / 180;
      const x = draw.x0 + draw.length * Math.cos(angle);
      const y = draw.y0 + draw.length * Math.sin(angle);
      const [endX, endY] = draw.point(n);
      near(x, endX);
      near(y, endY);
      assert.ok(x >= 110 && x <= 455 && y >= 226 && y + draw.offset <= 377);
      assert.equal(draw.closed, arrayChain(psi, n).closed);
      assert.equal(draw.separateLast, n === 7 && [45, 90, 135, 180].includes(psi));
    }
  }
});

test('8.4 another full spacing is ambiguous forever, a half spacing can be ambiguous for one instant', () => {
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const extra = sampleScan(30, t, 5);
    assert.equal(extra.sameNow, 6);
    assert.equal(extra.sameCycle, 6);
    const mid = sampleScan(30, t, .5);
    assert.equal(mid.sameCycle, 5);
    assert.equal(mid.sameNow, i === 50 || i === 150 ? 6 : 5);
    near(mid.added!.a, Math.cos(2 * Math.PI * t));
    near(mid.added!.b, -mid.added!.a);
  }
  assert.equal(sampleScan(30, .125, null).count, 5);
  assert.equal(sampleScan(90, .5, .5).sameCycle, 6);
  assert.equal(sampleScan(90, .5, .25).sameCycle, 5);
});

test('8.4 the spare probe can traverse the full rail without counting one position twice', () => {
  near(scanPosition(-.1), 0);
  near(scanPosition(6), 5);
  for (let i = 0; i <= 100; i++) {
    const x = i / 20;
    near(scanPosition(x), x);
    const { repeat, count, sameCycle, added } = sampleScan(30, .125, x);
    assert.equal(repeat, Number.isInteger(x) && x < 5);
    assert.equal(count, repeat ? 5 : 6);
    assert.equal(sameCycle, x === 5 ? 6 : 5);
    if (x % 1 === .5) near(added!.separation, 2);
    assert.equal(sampleScan(90, .125, x).added!.sameCycle, Number.isInteger(x * 2));
  }
});

test('8.4 the two endpoints coincide exactly at the critical spacing, across the allowed angle range', () => {
  for (let theta = 10; theta <= 90; theta++) {
    const critical = samplingLimit(theta);
    near(critical, inquiries.get('8.4')!.evaluate(theta));
    for (const t of [0, .125, .25, .75]) {
      assert.equal(sampleAt(critical, t, theta).sameCycle, true);
      assert.equal(sampleAt(critical * .999, t, theta).sameCycle, false);
    }
  }
});

test('Restoring an old or malformed note cannot introduce invalid auxiliary controls', () => {
  assert.equal(readObservation('8.4', undefined), undefined);
  assert.equal(readObservation('5.3', firstScan), undefined);
  for (const count of [0, 1.5, '7', 9]) assert.equal(readObservation('5.3', { kind: 'array', count }), undefined);
  for (const extra of [.003, 5.05, '2', -1, NaN, Infinity]) assert.equal(readObservation('8.4', { ...firstScan, extra }), undefined);
  for (const extra of [null, 0, .05, .5, .95, 2, 3.25, 4.5, 5]) {
    const state = { ...firstScan, extra };
    assert.deepEqual(readObservation('8.4', state), state);
  }
  assert.equal(readObservation('8.4', { ...firstScan, time: NaN }), undefined);
});

test('Saved notes and the opening summary retain the live experiment settings', () => {
  const entries = [
    ['2.2', { position: 1 / (2 * Math.PI), observation: { kind: 'sum', joined: true } }, /相量的模为 1\.000，相位为 -90\.0°/],
    ['5.6', { position: 30, observation: { kind: 'grating', spacing: .7 } }, /间距 0\.70 λ.*−68\.21°/],
    ['6.2', { position: 1, observation: { kind: 'aperture', pair: .25, cosine: true } }, /余弦照明.*0\.333.*均匀照明/],
    ['1.5', { position: .2 }, /1\/8.*1\/4.*1\/2.*19\.8%/],
    ['5.3', { position: 45, observation: { kind: 'array', count: 7 } }, /接入 7 副.*1\.000 倍.*0\.143.*八元阵/],
    ['8.4', { position: 30, observation: { ...firstScan, time: .25, extra: .5 } }, /6\/6 处瞬时值相同，5\/6 处整周期相同/],
  ] as const;
  for (const [id, entry, observed] of entries) {
    writeEntry(id, entry);
    const restored = readEntry(id);
    const summary = openingSummary(id, entry.position, restored.observation);
    assert.deepEqual(restored, entry);
    assert.match(summary, observed);
    assert.ok(notebook().includes(summary));
    assert.match(notebook(), observed);
  }
});
