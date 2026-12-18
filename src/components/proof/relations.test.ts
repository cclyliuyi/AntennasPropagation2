import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { inquiries } from '../../data/inquiries.ts';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { normalizeGbTex } from '../../utils/gbMathNormalize.ts';
import { formatDisplayFormulaTex } from '../../utils/formulaFit.ts';
import { relations } from './relations.ts';
import { highlights } from './Plates.tsx';
import { fmt, notebook, writeEntry } from '../lesson/record.ts';

test('All inquiries have a proof and each chapter has a physical plate', () => {
  assert.deepEqual(Object.keys(relations), [...inquiries.keys()]);
  assert.deepEqual(
    highlights.map((s) => Number(s.split('.')[0])),
    BOOK_CHAPTERS.map((c) => c.id),
  );
  for (const id of highlights) assert.ok(inquiries.has(id));
});
test('The three formula lines render with book typography and in raw notebook form', () => {
  for (const q of inquiries.values()) {
    const r = relations[q.id];
    for (const tex of [r.start, r.bridge, q.tex]) {
      for (const source of [tex, formatDisplayFormulaTex(normalizeGbTex(tex))]) {
        const html = katex.renderToString(source, { displayMode: true, throwOnError: true });
        assert.ok(!html.includes('katex-error'), q.id);
      }
    }
  }
});
test('Each intermediate calculation recovers the original model throughout its slider range', () => {
  for (const q of inquiries.values()) {
    const r = relations[q.id];
    const steps = Math.round((q.max - q.min) / q.step);
    for (let i = 0; i <= steps; i++) {
      const x = Number((q.min + i * q.step).toFixed(9));
      const mid = r.mid(x),
        y = r.finish(mid, x),
        expected = q.evaluate(x);
      assert.ok(Number.isFinite(mid) && Number.isFinite(y), q.id + ' @ ' + x);
      assert.ok(
        Math.abs(y - expected) < 1e-9 * Math.max(1, Math.abs(expected)),
        q.id + ' @ ' + x + ' ' + y + ' vs ' + expected,
      );
    }
  }
});
test('Removable singularities, diametrically opposite phases and engineering units', () => {
  for (const [key, x, v] of [
    ['5.3', 0, 1],
    ['5.3', 45, 0],
    ['6.2', 0, 1],
    ['6.2', 1, 0],
    ['4.1', 180, 0],
    ['4.1', 0, 0],
    ['10.5', 90, 550],
    ['8.1', 1, 0],
    ['12.3', 0.5, 2],
  ] as const) {
    const r = relations[key];
    assert.ok(Math.abs(r.finish(r.mid(x), x) - v) < 1e-8);
  }
  assert.equal(fmt(relations['12.7'].mid(1)), '6.9032');
});
test('A single inquiry exports the same three equations and intermediate value', () => {
  writeEntry('5.3', { position: 45, note: '检查相量闭合' });
  const text = notebook();
  assert.ok(text.includes(relations['5.3'].bridge));
  assert.ok(text.includes('单位圆弦长 |1 − z⁸| = 0'));
  assert.equal(text.match(/^\$\$$/gm)?.length, 6);
});
