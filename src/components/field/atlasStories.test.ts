import test from 'node:test';
import assert from 'node:assert/strict';
import { inquiries } from '../../data/inquiries.ts';
import { byLesson } from './stories.ts';
import { plates } from './atlasStories.ts';

test('The atlas changes one condition at a time and draws a legend for every view', () => {
  assert.equal(plates.length, 5);
  for (const p of plates) {
    const q = inquiries.get(p.id)!;
    assert.equal(p.steps.length, 3);
    for (const s of p.steps) {
      assert.ok(s.x >= q.min && s.x <= q.max && p.modes[s.mode]);
      const ticks = (s.x - q.min) / q.step;
      assert.ok(Math.abs(ticks - Math.round(ticks)) < 1e-8);
      for (const [label, value] of p.read(s.x, s.mode)) {
        assert.ok(label && value);
        assert.doesNotMatch(value, /NaN|Infinity|undefined/);
      }
    }
    p.modes.forEach((_, i) => assert.ok(p.guide(i).trim().length > 0));
    for (let i = 1; i < p.steps.length; i++) {
      const before = p.steps[i - 1], after = p.steps[i];
      assert.notEqual(before.x !== after.x, before.mode !== after.mode, p.id);
    }
  }
});

test('Chapter resets retain the lesson conditions independently of the opening comparison', () => {
  const start = (id: string) => {
    const plate = byLesson.get(id)!;
    const { x, mode } = plate.steps[0];
    return [x, plate.modes[mode]];
  };
  assert.deepEqual(start('5.6'), [30, '0.50 λ']);
  assert.deepEqual(start('9.5'), [-1, '相对功率']);
  assert.deepEqual(start('11.3'), [20, '10 MHz']);
});

test('Comparisons and transfer questions use the values students can actually reproduce', () => {
  const readings = (id: string) => {
    const p = plates.find(plate => plate.id === id)!;
    return p.steps.map(s => p.read(s.x, s.mode).map(([, value]) => value));
  };
  assert.deepEqual(readings('1.3')[1], ['0.500', '25.0%']);
  assert.deepEqual(readings('3.3')[1], ['62.5%', '62.5%']);
  assert.deepEqual(readings('5.6').map(r => r[1]), ['可见区外', '-82.0°', '可见区外']);
  assert.deepEqual(readings('9.5').map(r => r[1]), ['25.0%', '4.1%', '125.9%']);
  assert.deepEqual(readings('11.3').map(r => r[2]), ['折返 167 km', '穿透', '折返 160 km']);
});
