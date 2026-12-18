import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessPhoneFrequency, minimumHz } from './phone.ts';

test('The straight 12 cm wire must fit, and the selected frequency must be within 2% above the minimum', () => {
  assert.equal(assessPhoneFrequency(500e6), 'too-long');
  assert.equal(assessPhoneFrequency(minimumHz - 1), 'too-long');
  assert.equal(assessPhoneFrequency(minimumHz), 'threshold');
  assert.equal(assessPhoneFrequency(625e6), 'threshold');
  assert.equal(assessPhoneFrequency(minimumHz * 1.02), 'threshold');
  assert.equal(assessPhoneFrequency(minimumHz * 1.02 + 1), 'fits');
  assert.equal(assessPhoneFrequency(2.4e9), 'fits');
});
