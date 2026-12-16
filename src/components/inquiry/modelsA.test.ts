import assert from 'node:assert/strict';
import test from 'node:test';
import { cAbs, cAdd, cSub } from '../../kernel/radiation/complex.ts';
import { hertzFieldsPhasor } from '../../kernel/radiation/hertz.ts';
import { compareTerms, mirrorFields, MODE_Q, splitModes } from './modelsA.ts';

test('a parallel dipole needs an opposite image to cancel tangential E on the PEC', () => {
  for (const x of [0.1, 0.6, 2.1]) {
    const correct = mirrorFields(x, 0, 0.25, -1);
    assert.equal(cAbs(correct.trial), 0);
    assert.ok(cAbs(mirrorFields(x, 0, 0.25, 1).trial) > 0);
  }
});

test('the image construction reproduces the upper field and continues it into the conductor', () => {
  const upper = mirrorFields(0.6, 0.3, 0.25, -1);
  const lower = mirrorFields(0.6, -0.3, 0.25, -1);
  assert.deepEqual(upper.pec, upper.trial);
  assert.ok(cAbs(upper.pec) > 0);
  assert.equal(cAbs(lower.pec), 0);
  assert.ok(cAbs(cAdd(upper.trial, lower.trial)) < 1e-12);
});

test('omitting terms uses the complex-field difference and matches the full Hertz solution', () => {
  for (const r of [0.02, 0.1, 1, 10]) {
    const { bracketEtheta } = hertzFieldsPhasor(r, Math.PI / 2);
    const full = compareTerms(r, [true, true, true]);
    assert.ok(cAbs(cSub(full.exact, bracketEtheta)) < 1e-12);
    assert.equal(full.errorPct, 0);
  }
  const radiationOnly = [true, false, false] as const;
  assert.ok(compareTerms(0.1, radiationOnly).errorPct > 100);
  assert.ok(Math.abs(compareTerms(1, radiationOnly).errorPct - 16.32) < 0.02);
  assert.ok(Math.abs(compareTerms(10, radiationOnly).errorPct - 1.59) < 0.01);
  // At kr = 1 the radiation and electrostatic terms cancel exactly.
  assert.equal(compareTerms(1 / (2 * Math.PI), [false, true, false]).errorPct, 0);
});

test('only the tuned split and centre frequency produce exact quadrature and equal amplitudes', () => {
  const initial = splitModes(0, 0);
  assert.equal(initial.fa, initial.fb);
  assert.equal(initial.arDb, Infinity);
  const tuned = splitModes(1, 0);
  assert.ok(Math.abs(MODE_Q * (tuned.fb - tuned.fa) - 1) < 1e-12);
  assert.ok(Math.abs(tuned.a.amp - tuned.b.amp) < 1e-12);
  assert.ok(Math.abs(tuned.phase - 90) < 1e-10);
  assert.ok(tuned.arDb < 1e-6);
  assert.ok(splitModes(2, 0).arDb > 6);
  const detuned = splitModes(1, 0.5);
  assert.ok(detuned.a.amp < detuned.b.amp);
  assert.ok(detuned.arDb > 3);
});
