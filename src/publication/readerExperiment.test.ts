import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dialAngle, initialDistanceCm, maxShiftCm, receiverReadings, stepCm, wavelengthCm,
} from './readerExperiment.ts';

test('A silent receiver can respond to rotation at one site and to displacement at the other', () => {
  assert.deepEqual(receiverReadings(90, 0), { open: 0, wall: 0, distanceCm: 150 });
  assert.deepEqual(receiverReadings(0, 0), { open: 100, wall: 0, distanceCm: 150 });
  assert.deepEqual(receiverReadings(45, 0), { open: 50, wall: 0, distanceCm: 150 });
  assert.deepEqual(receiverReadings(45, 25), { open: 50, wall: 50, distanceCm: 175 });
  assert.deepEqual(receiverReadings(60, 75), { open: 25, wall: 100, distanceCm: 225 });
  assert.deepEqual(receiverReadings(0, 150), { open: 100, wall: 0, distanceCm: 300 });
});

test('The full dial and every wall position agree with the projection and the PEC standing wave', () => {
  assert.equal(initialDistanceCm, wavelengthCm / 2);
  assert.equal(maxShiftCm, wavelengthCm / 2);
  const wallRatios = [0, 1, 3, 4, 3, 1, 0];
  for (let angle = 0; angle <= 90; angle++) {
    const projected = 100 * Math.cos(angle * Math.PI / 180) ** 2;
    for (let shift = 0; shift <= maxShiftCm; shift += stepCm) {
      const result = receiverReadings(angle, shift);
      assert.equal(result.distanceCm, initialDistanceCm + shift);
      assert.ok(Math.abs(result.open - projected) <= 0.00501);
      assert.ok(Math.abs(result.wall - projected * wallRatios[shift / stepCm]) <= 0.00501);
    }
  }
});

test('The drawn antenna has a stable hinge, horizontal and vertical stops and a 1° scale', () => {
  assert.equal(dialAngle(0, 0), null);
  assert.equal(dialAngle(20, 10), null);
  assert.equal(dialAngle(-150, -200), null);
  assert.equal(dialAngle(200, -20), 0);
  assert.equal(dialAngle(-150, 200), 90);
  for (let angle = 0; angle <= 90; angle++) {
    const a = angle * Math.PI / 180;
    assert.equal(dialAngle(380 * Math.cos(a), 380 * Math.sin(a)), angle);
  }
});
