import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateTexVisualWidth, formatDisplayFormulaTex } from './formulaFit';

test('leaves short display equations unchanged', () => {
  const shortTex = '\\lambda_0 = \\frac{c}{f},\\qquad c = 299\\,792\\,458\\ \\mathrm{m/s}';
  assert.ok(estimateTexVisualWidth(shortTex) < 46);
  assert.equal(formatDisplayFormulaTex(shortTex), shortTex);
});

test('stacks side-by-side boxed formula and array table vertically', () => {
  const tex =
    '\\boxed{\\tan\\frac{\\T{geom}{\\theta_0}}{2}=\\frac{D_a}{4\\T{geom}{F}}}\\qquad \\begin{array}{c|ccc}F/D_a & 0.25 & 0.40 & 0.50\\\\\\hline \\theta_0 & 90^\\circ & 64^\\circ & 53^\\circ\\end{array}';
  const formatted = formatDisplayFormulaTex(tex);
  assert.ok(formatted.startsWith('\\begin{gathered}'));
  assert.ok(formatted.includes('\\\\[8pt]'));
  assert.ok(formatted.includes('\\begin{array}'));
  assert.ok(formatted.endsWith('\\end{gathered}'));
});

test('wraps long chained Maxwell curl equalities into aligned multi-line equations', () => {
  const tex =
    '\\T{efield}{\\mathbf{E}} = \\frac{1}{\\mathrm{j}\\omega\\varepsilon}\\nabla \\times (H_\\varphi \\hat{\\boldsymbol{\\varphi}}) = \\frac{1}{\\mathrm{j}\\omega\\varepsilon}\\left[\\hat{\\mathbf{r}}\\frac{1}{r\\sin\\theta}\\frac{\\partial}{\\partial\\theta}(\\sin\\theta H_\\varphi) - \\hat{\\boldsymbol{\\theta}}\\frac{1}{r}\\frac{\\partial}{\\partial r}(r H_\\varphi)\\right]';
  const formatted = formatDisplayFormulaTex(tex);
  assert.ok(formatted.startsWith('\\begin{aligned}'));
  assert.ok(formatted.includes('&='), 'should align at equals signs');
  assert.ok(formatted.includes('\\\\[4pt]'), 'should insert line break between chained equalities');
  // Must keep \left[ ... \right] intact on a single line
  const leftIdx = formatted.indexOf('\\left[');
  const rightIdx = formatted.indexOf('\\right]');
  assert.ok(leftIdx !== -1 && rightIdx > leftIdx);
  assert.ok(!formatted.slice(leftIdx, rightIdx).includes('\\\\'), 'must never break inside \\left...\\right');
});

test('wraps long multi-clause qquad formulas into gathered lines', () => {
  const tex =
    '\\mathrm{TEC}=50\\ \\mathrm{TECU},\\ B_L=40\\ \\mu\\mathrm{T}:\\qquad 137\\ \\mathrm{MHz}:\\ 1444^\\circ\\qquad 435\\ \\mathrm{MHz}:\\ 143^\\circ\\qquad 1575\\ \\mathrm{MHz}:\\ 10.9^\\circ';
  const formatted = formatDisplayFormulaTex(tex);
  assert.ok(formatted.startsWith('\\begin{gathered}'));
  assert.ok(formatted.includes('\\\\[6pt]'));
});

test('splits single very long additive equation at top-level +/- without touching fractions or delimiters', () => {
  const tex =
    'R_r = \\frac{\\eta}{2\\pi} C_E + \\frac{\\eta}{2\\pi}\\ln(kL) - \\frac{\\eta}{2\\pi}\\mathrm{Ci}(kL) + \\frac{\\eta}{4\\pi}\\sin(kL)\\left(\\mathrm{Si}(2kL) - 2\\mathrm{Si}(kL)\\right)';
  const formatted = formatDisplayFormulaTex(tex);
  assert.ok(formatted.startsWith('\\begin{aligned}'));
  assert.ok(formatted.includes('\\\\[4pt] &\\quad '));
  const leftIdx = formatted.indexOf('\\left(');
  const rightIdx = formatted.indexOf('\\right)');
  assert.ok(!formatted.slice(leftIdx, rightIdx).includes('\\\\'));
});

test('preserves already-wrapped environments untouched', () => {
  const tex = '\\begin{aligned}E_\\theta &= A\\\\H_\\varphi &= B\\end{aligned}';
  assert.equal(formatDisplayFormulaTex(tex), tex);
});
