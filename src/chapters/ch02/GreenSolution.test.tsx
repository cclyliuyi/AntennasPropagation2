import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { GreenSolution, wireSegments } from './GreenSolution.tsx';

test('Green solution retains a complete reading path without opening proofs or using controls', () => {
  const html = renderToStaticMarkup(<GreenSolution />);
  assert.deepEqual(html.match(/(?:katex-error|NaN|Infinity|<h[12]\b).{0,170}/g), null);
  const main = html.replace(/<details\b.*?<\/details>/gs, '');
  assert.equal((main.match(/class="formula-eq-num num"/g) ?? []).length, 7);
  let pos = -1;
  for (const stage of ['格林函数', '一维方程', '向外辐射', '散度定理', '取样性质', '推迟势', '线积分', '0.646', '0.643', '两次旋度']) {
    pos = main.indexOf(stage, pos + 1);
    assert.ok(pos >= 0, stage);
  }
  assert.match(html, /格林第二恒等式.*毕奥/s);
  assert.match(html, /第 2 \/ 8 段/);
});

test('Midpoint current segments converge to the 60 degree example, including phase', () => {
  const coarse = wireSegments(1, 60, 1);
  const medium = wireSegments(1, 60, 8);
  const fine = wireSegments(1, 60, 32);
  const reference = wireSegments(1, 60, 2048);
  assert.ok(Math.abs(coarse.re - 1) < 1e-12 && Math.abs(coarse.im) < 1e-12);
  assert.equal(medium.relative.toFixed(3), '0.646');
  assert.equal(fine.relative.toFixed(3), '0.643');
  assert.ok(Math.abs(reference.re - 0.64261) < 1e-6);
  assert.ok(Math.abs(reference.im - 0.008858) < 1e-6);
  assert.ok(medium.parts[0].phase < 0 && medium.parts[7].phase > 0);
  const error = (u: typeof reference) => Math.hypot(reference.re - u.re, reference.im - u.im);
  assert.ok(error(fine) < error(medium) / 15);
});

test('Symmetric source pairs and the 3 m broadside example', () => {
  const side = wireSegments(.02, 90, 32);
  assert.equal(side.magnitude.toFixed(3), '0.667');
  assert.ok(Math.abs(side.relative - 1) < 2e-6);
  for (let i = 0; i < side.parts.length; i++) {
    assert.ok(Math.abs(side.parts[i].distance - side.parts[31 - i].distance) < 1e-12);
    assert.ok(Math.abs(side.parts[i].phase) <= .006 * Math.PI / 180);
  }
  // The vector potential may be nonzero even where the dipole has no radiation field.
  const axial = wireSegments(1, 0, 32);
  assert.ok(axial.relative > .05 && axial.relative < .06);
});
