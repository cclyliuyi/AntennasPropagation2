import test from 'node:test';
import assert from 'node:assert/strict';
import { street, observe, roadStops, cell, degrees } from './road.ts';

test('三处路标共用一个发射参考，B 的反射相移抵消整数波长判断', () => {
  const [a, b, c] = roadStops.map((dM) => observe({ ...street, dM }));
  assert.equal((b.lossDb - a.lossDb).toFixed(2), '19.90');
  assert.equal((b.lossDb - c.lossDb).toFixed(2), '18.83');
  assert.equal(b.cycles.toFixed(2), '10.01');
  assert.equal(b.angle.toFixed(1), '176.5');
  assert.equal(b.deltaDb.toFixed(2), '-14.79');
  const direct = observe({ ...street, reflection: false });
  assert.equal((b.lossDb - direct.lossDb).toFixed(2), '14.52');
  assert.equal(direct.gainDb, 0);
  assert.equal(direct.magnitude, 1);
  for (const hr of [1.4, 1.6]) assert.ok(b.lossDb - observe({ ...street, hr }).lossDb > 18);
});

test('复场模平方、开关读数和有符号的水平距预算相互一致', () => {
  for (const route of [
    cell,
    street,
    { ...street, epsR: 3, sigma: 0.5 },
    { ...cell, dM: 5000, sphericalCorrection: true },
    { ...street, groundId: 'sea' as const, pol: 'v' as const },
    { ...street, reflection: false },
  ]) {
    const p = observe(route);
    assert.ok(Math.abs(20 * Math.log10(p.magnitude) - p.gainDb) < 1e-8);
    assert.ok(Math.abs(p.ray.fsplDb - p.deltaDb - p.lossDb) < 1e-8);
  }
  assert.equal(degrees(-3600 - 30), -30);
  assert.equal(degrees(720 + 200), -160);
});
