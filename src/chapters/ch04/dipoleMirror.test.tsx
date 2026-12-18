import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DipoleTrial, dipoleReading } from './DipoleTrial.tsx';
import { MirrorTrial, mirrorReading } from './MirrorTrial.tsx';
import { dipoleCurrentSample } from '../../kernel/wire/dipole.ts';

function close(actual: number, expected: number, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' ≠ ' + expected);
}

test('4.1 同总辐射功率下，正侧方先变强，最强方向随后偏离水平面', () => {
  const start = dipoleReading(.5), broadside = dipoleReading(1.27), end = dipoleReading(1.5);
  close(start.horizontal, 1);
  close(broadside.horizontal, 2.0085, .0001);
  close(broadside.peak, broadside.horizontal);
  close(end.horizontal, .6932, .0001);
  close(end.peak, 1.3568, .0001);
  close(end.elevation, 47.44, .01);
  assert.equal(dipoleReading(1).reverse, 0);
  assert.ok(dipoleReading(1.01).reverse > 0);
});

test('4.1 各段有符号电场之和与直接积分吻合，平方后与功率方向图同一读数', () => {
  for (const L of [.5, .86, 1, 1.03, 1.27, 1.34, 1.5]) {
    const { outer, reverse, field, horizontal, current } = dipoleReading(L);
    const n = 8192;
    let positive = 0, negative = 0;
    for (let i = 0; i < n; i++) {
      const di = dipoleCurrentSample(L, (i + .5) / n) * Math.PI * L * current / n;
      if (di > 0) positive += di;
      else negative -= di;
    }
    close(outer, positive, 1e-7);
    close(reverse, negative, 1e-7);
    close(field ** 2, horizontal);
  }
});

test('4.2 同馈电电流看上半空间不变、下半空间消失，固定总辐射功率则上半空间强度加倍', () => {
  for (const angle of [0, 15, 30, 60, 83, 90]) {
    const original = mirrorReading(angle, false, false);
    const sameCurrent = mirrorReading(angle, true, false);
    const samePower = mirrorReading(angle, true, true);
    close(original.U, mirrorReading(-angle, false, false).U);
    close(original.power, 1);
    close(sameCurrent.current, original.current);
    close(sameCurrent.power, .5);
    close(sameCurrent.U, original.U);
    close(sameCurrent.D, original.D * 2);
    close(samePower.current, original.current * Math.SQRT2);
    close(samePower.U, original.U * 2);
    close(samePower.power, 1);
    close(samePower.D, sameCurrent.D);
    if (angle > 0) {
      close(mirrorReading(-angle, true, false).U, 0);
      close(mirrorReading(-angle, true, true).U, 0);
    }
  }
});

test('4.1 和 4.2 的正文插图支持拖动与键盘，整波长时没有端口奇异值泄漏', () => {
  const dipole = (L: number) => renderToStaticMarkup(
    <DipoleTrial state={{ L, refOverlay: 'none', currentMode: 'envelope', scale: 'linear' }} onChange={() => {}} />
  );
  const mirror = renderToStaticMarkup(
    <MirrorTrial state={{ type: 'monopole_qwave', h: 0, probeDeg: 30, ground: 'pec', freqMhz: 100, epsR: 15, sigma: .005, viewMode: 'geometry' }} onChange={() => {}} />
  );
  assert.doesNotMatch([.1, .5, 1, 1.5, 2.7].map(dipole).join('') + mirror, /NaN|Infinity/);
  assert.match(dipole(1.5), /69%/);
  assert.match(dipole(.5), /aria-label="振子总长"/);
  assert.match(dipole(.5), /wt-handle/);
  assert.match(mirror, /87\.05 mW\/sr/);
  assert.match(mirror, /aria-label="探针仰角"/);
  assert.match(mirror, /wt-probe/);
});
