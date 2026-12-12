import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { journeys } from './chapters.ts';
import {
  readings,
  arc,
  pulse,
  received,
  decode,
  near,
  response,
  cut,
  wire,
  patch,
  sea,
  rain,
} from './physics.ts';
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-8, x + ' vs ' + y);
test('Fifty independent stops link to real chapter sections, on the parameter grid', () => {
  let count = 0;
  for (const chapter of BOOK_CHAPTERS) {
    const j = journeys[chapter.id];
    const [low, high, step] = j.range;
    for (const s of j.scenes) {
      count++;
      assert.ok(
        chapter.sections.some((t) => t.num === s.section),
        s.section,
      );
      assert.ok(s.value >= low && s.value <= high);
      close((s.value - low) / step, Math.round((s.value - low) / step));
      assert.ok(s.mode >= 0 && s.mode < (j.modes?.length ?? 1));
    }
    for (let i = 0; i <= Math.round((high - low) / step); i++)
      for (let m = 0; m < (j.modes?.length ?? 1); m++) {
        const data = readings(chapter.id, Number((low + i * step).toFixed(5)), m);
        assert.equal(data.length, 3);
        assert.doesNotMatch(JSON.stringify(data), /NaN|Infinity|undefined/);
      }
  }
  assert.equal(count, 50);
});
test('Retarded envelopes are causal and decoding waits for sample times', () => {
  assert.equal(pulse(-0.5), 0);
  assert.equal(pulse(4.5), 0);
  assert.equal(received(249, 0), '····');
  assert.equal(received(250, 0), '1···');
  assert.equal(received(455, 0), '101·');
  assert.equal(received(550, 0), '1011');
  assert.equal(received(550, 1), '0000');
});
test('One-symbol echo changes the message and causal inverse restores both signs', () => {
  assert.deepEqual(decode(0, 0), { raw: '1011', corrected: '—' });
  assert.deepEqual(decode(0.5, 0), { raw: '1011', corrected: '—' });
  assert.deepEqual(decode(1, 0), { raw: '1111', corrected: '1011' });
  assert.deepEqual(decode(1, 1), { raw: '1110', corrected: '1011' });
});
test('Near-field quadrature, two equal link readings and wire endpoints', () => {
  assert.deepEqual(near(1), { re: 0, im: -1 });
  close(response(60, 0) ** 2, response(0, 1) ** 2);
  close(cut(1.5, 0), 0);
  close(wire(1.5, 1), 0);
  close(wire(1.5, 0), -1);
  close(cut(0.5, Math.PI / 2), 1);
});
test('Uniform aperture null and patch feed match', () => {
  close(Math.hypot(...arc(0, 1)), 1);
  close(Math.hypot(...arc(0.5, 1)), 2 / Math.PI);
  close(Math.hypot(...arc(1, 1)), 0);
  close(patch(1 / 3), 50);
});
test('Two-path power and rain margin over a 2 km path', () => {
  for (const [x, p] of [
    [0, 0.04],
    [0.25, 1.64],
    [0.5, 3.24],
    [1, 0.04],
  ]) {
    const { re, im } = sea(x);
    close(re ** 2 + im ** 2, p);
  }
  close(rain(0), 0);
  assert.ok(2 * rain(10) < 10 && 2 * rain(50) > 10);
});
