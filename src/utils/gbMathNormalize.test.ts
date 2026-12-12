import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeGbTex } from './gbMathNormalize.ts';

test('GB/T 3102.11: Euler e and imaginary unit j become upright while electron charge e stays italic', () => {
  assert.equal(
    normalizeGbTex('e^{+j\\omega t},\\ e^{-jkr}/r'),
    '\\mathrm{e}^{+\\mathrm{j}\\omega t},\\ \\mathrm{e}^{-\\mathrm{j}kr}/r',
  );
  assert.equal(
    normalizeGbTex('E_\\theta \\propto \\frac{1}{jkr} + \\frac{1}{(jkr)^2}'),
    'E_\\theta \\propto \\frac{1}{\\mathrm{j}kr} + \\frac{1}{(\\mathrm{j}kr)^2}',
  );
  // Electron charge e is a physical quantity and must remain italic
  assert.equal(normalizeGbTex('e,\\ m_e'), 'e,\\ m_{\\mathrm{e}}');
});

test('GB/T 3102.11: Differential d becomes upright while spacing d stays italic', () => {
  assert.equal(
    normalizeGbTex('f(u,v) = \\iint_A E_a(x\',y\')\\,e^{jk(x\'u+y\'v)}\\,dx\'dy\''),
    'f(u,v) = \\iint_A E_{\\mathrm{a}}(x\',y\')\\,\\mathrm{e}^{\\mathrm{j}k(x\'u+y\'v)}\\,\\mathrm{d}x\'\\,\\mathrm{d}y\'',
  );
  assert.equal(
    normalizeGbTex('\\frac{dE}{dt}'),
    '\\frac{\\mathrm{d}E}{\\mathrm{d}t}',
  );
  // Array element spacing d must remain italic
  assert.equal(
    normalizeGbTex('\\beta = -kd\\sin\\theta_0'),
    '\\beta = -kd\\sin\\theta_0',
  );
});

test('GB/T 3102.11: Vectors/matrices become bold italic and transpose/Hermitian superscripts become upright', () => {
  assert.equal(normalizeGbTex('\\mathbf E \\times \\mathbf H'), '\\boldsymbol{E} \\times \\boldsymbol{H}');
  assert.equal(normalizeGbTex('\\mathbf{H}^H \\mathbf{w} = \\mathbf{0}'), '\\boldsymbol{H}^{\\mathrm{H}} \\boldsymbol{w} = \\mathbf{0}');
  assert.equal(normalizeGbTex('\\mathbf{a}^T \\mathbf{x}'), '\\boldsymbol{a}^{\\mathrm{T}} \\boldsymbol{x}');
  assert.equal(normalizeGbTex('\\mathbf{M}_s,\\ \\mathbf{J}_s'), '\\boldsymbol{M}_{\\mathrm{s}},\\ \\boldsymbol{J}_{\\mathrm{s}}');
});

test('GB/T 3102.11: Descriptive subscripts become upright while variable/coordinate subscripts remain italic', () => {
  assert.equal(
    normalizeGbTex('\\frac{P_r}{P_t} = G_t G_r \\left(\\frac{\\lambda}{4\\pi R}\\right)^2'),
    '\\frac{P_{\\mathrm{r}}}{P_{\\mathrm{t}}} = G_{\\mathrm{t}} G_{\\mathrm{r}} \\left(\\frac{\\lambda}{4\\pi R}\\right)^2',
  );
  assert.equal(
    normalizeGbTex('R_r(\\lambda/2) = 73.08\\,\\Omega,\\ k_B T_0,\\ \\varepsilon_{eff},\\ \\eta_{rms}'),
    'R_{\\mathrm{r}}(\\lambda/2) = 73.08\\,\\Omega,\\ k_{\\mathrm{B}} T_0,\\ \\varepsilon_{\\mathrm{eff}},\\ \\eta_{\\mathrm{rms}}',
  );
  // Coordinate/index/variable subscripts stay italic
  assert.equal(
    normalizeGbTex('E_r, E_\\theta, E_\\phi, a_n, w_n, P_i, \\sigma_i, \\sigma_\\tau'),
    'E_r, E_\\theta, E_\\phi, a_n, w_n, P_i, \\sigma_i, \\sigma_\\tau',
  );
});

test('GB/T 3102.11: Preserves \\text{...}, \\mathrm{...}, and Spec \\T{tag}{expr} tokens cleanly', () => {
  const res = normalizeGbTex('\\T{beam}{P_r} = \\text{测试 e^j dx} + \\mathrm{AF}(\\psi)');
  assert.equal(
    res,
    '\\T{beam}{P_{\\mathrm{r}}} = \\text{测试 e^j dx} + \\mathrm{AF}(\\psi)',
  );
});
