import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { normalizeGbTex } from './gbMathNormalize.ts';
import {
  FORMULA_SYMBOL_LEXICON,
  expandAndAnnotateFormula,
  lookupFormulaSymbol,
  resolveSymbolIdForToken,
} from './formulaSymbols.ts';

const KATEX_TRUST = (ctx: { command: string }) =>
  ctx.command === '\\htmlClass' || ctx.command === '\\htmlData';

test('Every lexicon entry has valid Chinese metadata and KaTeX-parseable symbolTex', () => {
  const entries = Object.values(FORMULA_SYMBOL_LEXICON);
  assert.ok(entries.length >= 280, `Expected >= 280 lexicon entries, got ${entries.length}`);

  for (const entry of entries) {
    assert.ok(entry.name.trim().length > 0, `Missing name for ${entry.id}`);
    assert.ok(entry.meaning.trim().length > 8, `Missing meaning for ${entry.id}`);
    const html = katex.renderToString(normalizeGbTex(entry.symbolTex), {
      displayMode: false,
      throwOnError: true,
      strict: false,
    });
    assert.ok(html.includes('katex'), `Failed rendering symbolTex for ${entry.id}`);
  }
});

test('Explicit \\T{tag}{expr} tokens resolve to accurate semantic IDs and emit data-sym attributes', () => {
  const tex = String.raw`\T{beam}{P_{\mathrm{rad}}}=\tfrac12|\T{current}{I}|^2\,\T{rr}{R_{\mathrm{rad}}}`;
  const expanded = expandAndAnnotateFormula(normalizeGbTex(tex), true);
  const html = katex.renderToString(expanded, {
    displayMode: true,
    throwOnError: true,
    strict: false,
    trust: KATEX_TRUST,
  });
  assert.ok(html.includes('data-sym="P_rad"'));
  assert.ok(html.includes('data-sym="I"'));
  assert.ok(html.includes('data-sym="R_rad"'));
  assert.ok(html.includes('fsym'));
  assert.equal(resolveSymbolIdForToken('current', 'a'), 'a_accel');
  assert.equal(resolveSymbolIdForToken('N', 'N'), 'N_refract');
  assert.equal(resolveSymbolIdForToken('N', '\\boldsymbol{N}'), 'N_vec');
  assert.equal(resolveSymbolIdForToken('M', 'M'), 'M_refract');
  assert.equal(resolveSymbolIdForToken('H', 'H'), 'H_orbit');
  assert.equal(resolveSymbolIdForToken('H', '\\boldsymbol{H}'), 'H_mimo');
  assert.equal(resolveSymbolIdForToken('et', 'e_{10}e_{01}'), 'e_10_01');
  assert.equal(resolveSymbolIdForToken('h_pl', 'h'), 'h_planck');
  assert.equal(resolveSymbolIdForToken('H_sc', 'H'), 'H_scale_atmo');
  assert.equal(resolveSymbolIdForToken('mu_gm', '\\mu'), 'mu_grav');
  assert.equal(lookupFormulaSymbol('R_rad').name, '辐射电阻');
});

test('Auto-annotation colorizes and annotates key variables and special functions in uncolored derivation steps', () => {
  const sample = String.raw`R_r=\frac{\eta_0}{2\pi}\Big\{C_E+\ln(kL)-\mathrm{Ci}(kL)+\tfrac12\sin(kL)\big[\mathrm{Si}(2kL)-2\,\mathrm{Si}(kL)\big]\Big\}`;
  const expanded = expandAndAnnotateFormula(normalizeGbTex(sample), true);
  const html = katex.renderToString(expanded, {
    displayMode: true,
    throwOnError: true,
    strict: false,
    trust: KATEX_TRUST,
  });
  for (const expectedSym of ['R_rad', 'eta_0', 'C_E', 'Ci_fn', 'Si_fn']) {
    assert.ok(
      html.includes(`data-sym="${expectedSym}"`),
      `Expected auto-annotated data-sym="${expectedSym}" in rendered HTML`,
    );
  }
});

test('Chapters 6–12 domain symbols (MIMO, diffraction, atmosphere, ionosphere, fading) annotate accurately', () => {
  const samples: Array<[string, string[]]> = [
    [String.raw`N_t \times N_r,\ \boldsymbol{H} = \boldsymbol{U}\Sigma\boldsymbol{V}^{\mathsf{H}},\ \mu`, ['N_t', 'N_r', 'H_vec', 'U_mat', 'mu_lms']],
    [String.raw`J(\nu) = -20\log_{10}|F(\nu)|,\ C(\nu),\ S(\nu),\ \frac{dN}{dh}`, ['J_diff_loss', 'F_diff', 'C_fresnel', 'S_fresnel', 'dN_dh']],
    [String.raw`\T{N_atm}{N} = 77.6\frac{\T{P_atm}{P}}{\T{T_atm}{T}} + 3.73\times 10^{5}\frac{\T{e_vap}{e}}{\T{T_atm}{T}^{2}},\ N''(f)`, ['N_refract', 'P_atmo', 'T_kelvin', 'e_vapor', 'N_double_prime']],
    [String.raw`\rho_{\mathrm{IF}},\ \mathrm{VTEC},\ \mathrm{LUF},\ \bar{\gamma},\ \T{u_cos}{u}^{2}+\T{v_cos}{v}^{2}\le 1`, ['rho_IF_gnss', 'VTEC_iono', 'LUF_freq', 'gamma_bar', 'u_dir', 'v_dir']],
  ];

  for (const [tex, expectedSyms] of samples) {
    const expanded = expandAndAnnotateFormula(normalizeGbTex(tex), true);
    const html = katex.renderToString(expanded, {
      displayMode: true,
      throwOnError: true,
      strict: false,
      trust: KATEX_TRUST,
    });
    for (const sym of expectedSyms) {
      assert.ok(
        html.includes(`data-sym="${sym}"`),
        `Expected data-sym="${sym}" for formula: ${tex}`,
      );
      assert.ok(sym in FORMULA_SYMBOL_LEXICON, `Symbol "${sym}" must exist in FORMULA_SYMBOL_LEXICON`);
    }
  }
});

test('Zero KaTeX parse errors across ALL derivation formulas in Ch01–Ch12 data files', () => {
  const dataDir = path.resolve(process.cwd(), 'src/data');
  const files = fs
    .readdirSync(dataDir)
    .filter((f) => /^ch\d+Data\.ts$/.test(f))
    .sort();

  let totalFormulas = 0;
  let annotatedFormulas = 0;

  for (const file of files) {
    const content = fs.readFileSync(path.join(dataDir, file), 'utf8');
    const derivIdx = content.indexOf('DERIVATIONS');
    if (derivIdx < 0) continue;
    const slice = content.slice(derivIdx);

    const re = /\btex:\s*(?:String\.raw`([^`]+)`|'((?:[^'\\]|\\.)*)')/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(slice)) !== null) {
      const rawTex =
        m[1] !== undefined
          ? m[1]
          : m[2].replace(/\\\\/g, '\\').replace(/\\'/g, "'");
      totalFormulas++;

      const expanded = expandAndAnnotateFormula(normalizeGbTex(rawTex), true);
      const html = katex.renderToString(expanded, {
        displayMode: true,
        throwOnError: true,
        strict: false,
        trust: KATEX_TRUST,
      });
      const syms = [...html.matchAll(/data-sym="([^"]+)"/g)].map((x) => x[1]);
      for (const s of syms) {
        if (!s.startsWith('role:')) {
          assert.ok(
            s in FORMULA_SYMBOL_LEXICON,
            `Unknown data-sym="${s}" in ${file}: ${rawTex.slice(0, 60)}`,
          );
        }
      }
      if (syms.length > 0) annotatedFormulas++;
    }
  }

  assert.ok(totalFormulas >= 400, `Expected >= 400 derivation formulas, found ${totalFormulas}`);
  const coverage = annotatedFormulas / totalFormulas;
  assert.ok(
    coverage >= 0.95,
    `Expected >= 95% of derivation formulas to have interactive colored symbols, got ${(coverage * 100).toFixed(1)}% (${annotatedFormulas}/${totalFormulas})`,
  );
});
