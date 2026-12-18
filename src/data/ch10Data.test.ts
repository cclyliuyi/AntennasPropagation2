import assert from 'node:assert/strict';
import test from 'node:test';
import katex from 'katex';
import { CH10_APPROX_LEDGER, CH10_DERIVATIONS, CH10_KG_NODES, CH10_MICROCHECKS } from './ch10Data.ts';
import {
  dryWet,
  keFromGradient,
  marginAtExceedance,
  overheadDopplerKhz,
  slantRainAttenuation,
  slantRangeKm,
  totalRainMarginDb,
  visiblePassDurationS,
} from '../kernel/propAtmo/index.ts';
import { expandAndAnnotateFormula } from '../utils/formulaSymbols.ts';
import { formatDisplayFormulaTex } from '../utils/formulaFit.ts';
import { normalizeGbTex } from '../utils/gbMathNormalize.ts';

test('第十章每一步都能显示带符号注释的公式，并给出推理或复核依据', () => {
  for (const spec of Object.values(CH10_DERIVATIONS)) {
    assert.equal(new Set(spec.steps.map((s) => s.id)).size, spec.steps.length);
    assert.ok(
      spec.steps.some((s) => s.depth === 'detail'),
      spec.id,
    );
    for (const step of spec.steps) {
      const id = spec.id + '-' + step.id;
      assert.ok(step.narration && step.why, id);
      if (step.sandboxPreset) assert.ok(step.sandboxActionLabel, id);
      const prepared = formatDisplayFormulaTex(normalizeGbTex(step.tex));
      const tex = expandAndAnnotateFormula(prepared, true);
      const html = katex.renderToString(tex, {
        displayMode: true,
        strict: false,
        throwOnError: true,
        trust: (ctx) => ctx.command === '\\htmlClass' || ctx.command === '\\htmlData',
      });
      assert.match(html, /data-sym="/, id);
      // A shared glyph may denote a different quantity in antennas, MIMO or FDTD.
      assert.doesNotMatch(
        html,
        /data-sym="(?:theta_0|lambda_eig_max|mu_lms|delta_t|delta_L|psi_array|chi_solar)"/,
        id,
      );
    }
  }
  for (const row of CH10_APPROX_LEDGER) {
    const [specId, stepId] = row.source.split('-');
    const spec = CH10_DERIVATIONS[specId as keyof typeof CH10_DERIVATIONS];
    assert.equal(spec.steps.find((s) => s.id === stepId)?.approx?.id, row.id);
  }
});

test('章节图谱、推导、过境与雨致噪声自测归入相同的小节', () => {
  for (const node of CH10_KG_NODES) {
    if (!node.derivation) continue;
    const spec = CH10_DERIVATIONS[node.derivation as keyof typeof CH10_DERIVATIONS];
    assert.equal(spec.section, node.section, node.label);
    assert.equal(spec.sandbox, node.sandbox, node.label);
  }
  assert.equal(new Set(CH10_MICROCHECKS.map((c) => c.id)).size, CH10_MICROCHECKS.length);
  for (let i = 1; i <= 6; i++) assert.ok(CH10_MICROCHECKS.some((c) => c.section === '10.' + i));
  const section = (id: string) => CH10_MICROCHECKS.find((c) => c.id === id)?.section;
  assert.equal(section('MC-14'), '10.5');
  assert.equal(section('MC-15'), '10.5');
  assert.equal(section('MC-13'), '10.6');
  assert.equal(section('MC-16'), '10.6');
});

test('两支气象探头、斜路径、过境时间与年余量的展开算例使用同一组物理读数', () => {
  const ground = dryWet(1013.25, 288.15, 10.2).N;
  const upper = dryWet(1001.25, 287.5, 9.8).N;
  assert.equal(((upper - ground) / 0.1).toFixed(1), '-42.2');
  assert.equal(keFromGradient(-1e6 / (4 * 6371)), 4 / 3);
  const climate = {
    fGhz: 12,
    r001: 50,
    elDeg: 40,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    pol: 'C',
    tClearK: 120,
    tMediumK: 275,
    direction: 'downlink',
  } as const;
  const rain = slantRainAttenuation(climate);
  assert.deepEqual(
    [rain.Ls, rain.LR, rain.LE, rain.A001].map((v) => v.toFixed(2)),
    ['7.56', '5.32', '4.33', '9.49'],
  );
  assert.equal(slantRangeKm(550, 25).toFixed(0), '1123');
  assert.equal(overheadDopplerKhz(550, 25, 12).toFixed(0), '253');
  assert.equal(visiblePassDurationS(550, 90, 25).toFixed(0), '269');
  assert.equal(visiblePassDurationS(550, 40, 25).toFixed(0), '214');
  assert.equal(totalRainMarginDb(3, 120, 275).totalDb.toFixed(2), '6.31');
  const check = CH10_MICROCHECKS.find((c) => c.id === 'MC-19');
  assert.equal(Number(totalRainMarginDb(3, 300, 275).gtDegDb.toFixed(2)), check?.answer);
  assert.equal(marginAtExceedance(climate, 0.1).totalMarginDb.toFixed(2), '6.71');
  assert.equal(marginAtExceedance(climate, 0.01).totalMarginDb.toFixed(2), '14.31');
});
