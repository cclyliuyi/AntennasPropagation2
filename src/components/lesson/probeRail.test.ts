import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plateX, probeDistance, probeX, railSpan } from './probeRail.ts';

test('The rail reads zero at the plate and one wavelength at the left stop', () => {
  assert.equal(probeDistance(plateX + 10), 0);
  assert.equal(probeDistance(plateX - railSpan - 10), 1);
  assert.equal(probeDistance(plateX - railSpan/2), .5);
  for (let i = 0; i <= 100; i++) assert.equal(probeDistance(probeX(i/100)), i/100);
});
