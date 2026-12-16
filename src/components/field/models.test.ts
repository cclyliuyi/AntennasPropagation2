import test from 'node:test';
import assert from 'node:assert/strict';
import { ray, beam, transverse, kinkFieldPoint, arrayField, projection, edgeField, rad, tau } from './models.ts';
import { inquiries } from '../../data/inquiries.ts';
import { byLesson, plates } from './stories.ts';
import { writeEntry, notebook } from '../lesson/record.ts';
function near(a: number, b: number, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b);
}
test('Each of the fifteen story stops is reachable, defined and finite', () => {
  assert.equal(byLesson.size, 5);
  for (const p of plates) {
    const q = inquiries.get(p.id)!;
    assert.ok(q);
    assert.equal(p.steps.length, 3);
    for (const s of p.steps) {
      assert.ok(s.x >= q.min && s.x <= q.max && p.modes[s.mode]);
      near((s.x - q.min) / q.step, Math.round((s.x - q.min) / q.step));
    }
    for (let i = 0; i <= Math.round((q.max - q.min) / q.step); i++)
      p.modes.forEach((m, j) => {
        assert.doesNotMatch(
          JSON.stringify(p.read(Number((q.min + q.step * i).toFixed(6)), j)),
          /NaN|Infinity|undefined/,
        );
      });
  }
});
test('Radiation has two nulls, mirror symmetry and the same angular normalization as 1.3', () => {
  near(transverse(0).power, 0);
  near(transverse(180).power, 0);
  near(transverse(30).power, 0.25);
  for (let i = 0; i <= 180; i++) {
    near(transverse(i).power, transverse(180 - i).power);
    near(100 * transverse(i).power, inquiries.get('1.3')!.evaluate(i));
  }
});
test('The atlas changes one condition at a time and draws a legend for every view', () => {
  for (const p of plates) {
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
    const { x, mode } = plate.lessonStart ?? plate.steps[0];
    return [x, plate.modes[mode]];
  };
  assert.deepEqual(start('5.6'), [30, '0.50 λ']);
  assert.deepEqual(start('9.5'), [-1, '相对功率']);
  assert.deepEqual(start('11.3'), [20, '10 MHz']);
});
test('Comparisons and transfer questions use the values students can actually reproduce', () => {
  const readings = (id: string) => {
    const p = byLesson.get(id)!;
    return p.steps.map(s => p.read(s.x, s.mode).map(([, value]) => value));
  };
  assert.deepEqual(readings('1.3')[1], ['0.500', '25.0%']);
  assert.deepEqual(readings('3.3')[1], ['62.5%', '62.5%']);
  assert.deepEqual(readings('5.6').map(r => r[1]), ['可见区外', '-82.0°', '可见区外']);
  assert.deepEqual(readings('9.5').map(r => r[1]), ['25.0%', '4.1%', '125.9%']);
  assert.deepEqual(readings('11.3').map(r => r[2]), ['折返 167 km', '穿透', '折返 160 km']);
});
test('Accelerating-charge kink field lines stay straight on axis and propagate outward at broadside', () => {
  for (const t of [0, 0.2, 0.45, 0.75]) {
    for (const r of [40, 120, 200]) {
      const axisUp = kinkFieldPoint(0, r, t);
      const axisDown = kinkFieldPoint(180, r, t);
      near(axisUp.transverseOffset, 0);
      near(axisDown.transverseOffset, 0);
      near(axisUp.x, 0);
      near(axisDown.x, 0);
    }
  }
  const r1 = 100,
    wl = 68;
  const p90 = kinkFieldPoint(90, r1, 0.25 + r1 / wl, wl);
  const p30 = kinkFieldPoint(30, r1, 0.25 + r1 / wl, wl);
  assert.ok(Math.abs(p90.transverseOffset) > 10);
  near(p30.transverseOffset / p90.transverseOffset, 0.5, 1e-6);
  // Outward propagation: advancing t by dt matches advancing r by wl * dt.
  const a = kinkFieldPoint(90, 110, 0.4, wl);
  const b = kinkFieldPoint(90, 110 + wl, 0.4 + 1, wl);
  near(a.fieldSign, b.fieldSign, 1e-8);
});
test('Both rotations produce the same time-averaged power over a cycle, not the same voltage', () => {
  for (let ang = 0; ang <= 180; ang += 5)
    for (const sense of [1, -1] as const) {
      const v = Array.from({ length: 240 }, (_, i) => projection(ang, (i * tau) / 240, sense).voltage);
      near((200 * v.reduce((sum, u) => sum + u * u, 0)) / v.length, inquiries.get('3.3')!.evaluate(ang));
    }
  near(projection(90, tau / 4, 1).voltage, 0.5);
  near(projection(90, tau / 4, -1).voltage, -0.5);
});
test('The secondary maximum crosses the horizon between 25 and 26 degrees at 0.70 wavelengths', () => {
  assert.equal(beam(25, 0.7).alias, null);
  assert.notEqual(beam(26, 0.7).alias, null);
  near(beam(90, 0.5).alias!, -90);
  for (let a = 0; a <= 90; a++) {
    for (const d of [0.5, 0.7, 0.9]) {
      const b = beam(a, d);
      near(b.limit, inquiries.get('5.6')!.evaluate(a));
      near(arrayField(b.u, b.u, d), 1);
      if (b.alias !== null) near(arrayField(Math.sin(b.alias * rad), b.u, d), 1);
      for (const u of [-0.88, 0.05, 0.73]) {
        let re = 0,
          im = 0;
        for (let k = 0; k < 12; k++) {
          re += Math.cos(k * tau * d * (u - b.u));
          im += Math.sin(k * tau * d * (u - b.u));
        }
        near(arrayField(u, b.u, d), Math.hypot(re, im) / 12);
      }
    }
  }
});
test('Complex diffraction is complementary across the edge and the receiver agrees with 9.5', () => {
  const f = edgeField(0, 0, 1);
  near(f.mag, 0.5);
  near(f.mag ** 2, 0.25);
  near(-20 * Math.log10(f.mag), 6.020599913);
  for (let x = -2; x <= 3; x += 0.125) {
    const a = edgeField(x, 0, 1),
      b = edgeField(-x, 0, 1);
    near(a.re + b.re, 1);
    near(a.im + b.im, 0);
    near(-20 * Math.log10(a.mag), inquiries.get('9.5')!.evaluate(x));
    near(edgeField(x, -x, 0.3).mag, 0.5);
  }
});
test('Flat plasma rays satisfy the turning condition, layer continuity, group delay and Snell invariant', () => {
  assert.equal(ray(60, 10).kind, 'return');
  assert.equal(ray(60, 14).kind, 'escape');
  assert.equal(ray(60, 12).kind, 'critical');
  for (const f of [8, 10, 14])
    for (let i = 0; i <= 70; i++) {
      const r = ray(i, f);
      near(r.limit, inquiries.get('11.3')!.evaluate(i));
      const q = Math.cos(i * rad),
        p = Math.sin(i * rad);
      near(r.position(100 / q).z, 100);
      near(r.position(r.duration).z, r.kind === 'return' ? 0 : 470);
      if (r.turn !== null) {
        near(r.position(r.duration / 2).z, r.turn);
        near(6 * Math.sqrt(1 - ((r.turn - 250) / 150) ** 2), q * f);
      }
      for (let j = 1; j < 30; j++) {
        const t = (r.duration * j) / 30,
          h = 0.0005;
        const a = r.position(t - h),
          b = r.position(t + h),
          z = r.position(t).z;
        const n2 = 1 - (6 / f) ** 2 * Math.max(0, 1 - ((z - 250) / 150) ** 2);
        near((b.x - a.x) / (2 * h), p);
        near(((b.z - a.z) / (2 * h)) ** 2 + p * p, n2, 1e-5);
      }
    }
});
test('Notebook exports mode-specific readings with the original experiment boundary', () => {
  writeEntry('11.3', { mode: 1, position: 60, note: '折返高度' });
  assert.match(notebook(), /图版观测　10 MHz.*折返 167 km/);
  assert.match(notebook(), /忽略地球曲率与吸收/);
});
