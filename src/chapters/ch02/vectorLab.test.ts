import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { measureField, VectorLab } from './VectorLab.tsx';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' differs from ' + expected);
}

test('Field samples integrate to the indicated circulation for all planes and to total flux on the in-plane cylinder', () => {
  for (const field of ['turn', 'spread', 'both', 'potential'] as const) {
    for (const normal of [0, 1, 2] as const) {
      for (const radius of [.4, .7, 1.4, 1.8]) {
        for (const sign of [-1, 1]) {
          const reading = measureField(field, sign, normal, radius);
          let around = 0;
          let across = 0;
          const step = 2 * Math.PI / 128;
          for (let i = 0; i < 128; i++) {
            const c = Math.cos(i * step), s = Math.sin(i * step);
            const [u, v] = reading.project(radius * c, radius * s);
            around += (-s * u + c * v) * radius * step;
            across += (c * u + s * v) * radius * step * 2 * radius;
          }
          near(reading.circulation, around);
          near(reading.curl[normal], around / reading.area);
          if (normal === (field === 'potential' ? 1 : 2)) {
            near(reading.flux, across);
            near(reading.div, across / reading.volume);
          }
        }
      }
    }
  }
});

test('Divergence and curl are independent, and a decreasing axial potential produces positive azimuthal B', () => {
  const mixed = measureField('both', 1, 2, 1);
  assert.equal(mixed.div, 2);
  assert.deepEqual(mixed.curl, [0, 0, 2]);
  const axial = measureField('potential', 1, 1, 1);
  assert.equal(axial.div, 0);
  assert.deepEqual(axial.curl, [0, 1, 0]);
  assert.deepEqual(axial.project(0, 1), [2, 0]);
  assert.deepEqual(axial.project(0, -1), [4, 0]);
  assert.equal(measureField('potential', -1, 1, 1).curl[1], -1);
});

test('The initial lab renders the definitions, a manual probe and an opt-in animation', () => {
  const html = renderToStaticMarkup(createElement(VectorLab));
  assert.match(html, /沿环选择测量点/);
  assert.match(html, /沿环走一圈/);
  assert.match(html, /净通量除以体积/);
  assert.doesNotMatch(html, /katex-error|NaN|Infinity/);
});
