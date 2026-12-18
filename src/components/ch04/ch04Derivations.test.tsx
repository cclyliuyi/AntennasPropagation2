import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DerivationTheater } from '../DerivationTheater.tsx';
import { PublicationContext, usePublication } from '../../publication/PublicationContext.tsx';
import {
  CH04_APPROX_LEDGER, CH04_DERIVATIONS, CH04_KG_NODES, CH04_MICRO_CHECKS,
} from '../../data/ch04Data.ts';
import { FORMULA_SYMBOL_LEXICON } from '../../utils/formulaSymbols.ts';
import {
  YAGI_PRESETS, analyzeHelix, chuFbwMax, designLpda, dipoleMetrics, dipoleResonantBandwidthPct,
  dipoleZin, evalYagiField, monopoleOverPec, solveFoldedDipole, solveYagi,
} from '../../kernel/wire/index.ts';

function Expanded({ id }: { id: string }) {
  const settings = usePublication();
  return <PublicationContext.Provider value={{ ...settings, depthMode: 'grad' }}>
    <DerivationTheater fullReading spec={CH04_DERIVATIONS[id]} />
  </PublicationContext.Provider>;
}

test('Fourth chapter connects derivations to the right reading section and experiment', () => {
  const sequence = [
    ['D1', '4.1', 'S1'], ['D2', '4.1', 'S3'], ['D3', '4.2', 'S2'], ['D4', '4.3', 'S4'],
    ['D5', '4.4', 'S5'], ['D6', '4.5', 'S6'], ['D7', '4.6', 'S7'], ['D8', '4.7', 'S8'],
  ];
  const keys = new Set<string>();
  for (const [id, section, sandbox] of sequence) {
    const spec = CH04_DERIVATIONS[id];
    assert.deepEqual([spec.id, spec.section, spec.sandbox], [id, section, sandbox]);
    assert.ok(spec.steps.some(step => step.depth === 'detail'));
    assert.ok(spec.steps.some(step => step.depth === 'core' && step.sandboxActionLabel && step.sandboxPreset));
    for (const step of spec.steps) {
      const key = id + '-' + step.id;
      assert.ok(!keys.has(key), key);
      keys.add(key);
      assert.ok(step.why && step.narration, key);
    }
  }
  for (const row of CH04_APPROX_LEDGER) {
    for (const key of row.where.split('、')) assert.ok(keys.has(key), key);
  }
  for (const node of CH04_KG_NODES) {
    if (node.derivation) assert.equal(CH04_DERIVATIONS[node.derivation].section, node.section, node.id);
  }
  assert.equal(CH04_MICRO_CHECKS.find(check => check.id === 'MC-20')?.section, '4.7');
});

test('Detailed wire formulas render with numbered, interactive and defined symbols', () => {
  for (const spec of Object.values(CH04_DERIVATIONS)) {
    const html = renderToStaticMarkup(<Expanded id={spec.id} />);
    assert.deepEqual(html.match(/(?:katex-error|NaN|Infinity).{0,100}/g), null, spec.id);
    const formulas = html.split('class="tex"').slice(1);
    assert.equal(formulas.length, spec.steps.length, spec.id);
    for (const [i, formula] of formulas.entries()) {
      const key = spec.section + '·' + spec.id + '-' + (i + 1);
      assert.ok(formula.includes(key), key);
      const symbols = [...formula.matchAll(/data-sym="([^"]+)"/g)];
      assert.ok(symbols.length > 0, key);
      for (const [, symbol] of symbols) {
        assert.ok(FORMULA_SYMBOL_LEXICON[symbol]?.meaning, key + ' ' + symbol);
      }
    }
  }
});

function contains(id: string, value: number, precision: number) {
  const text = CH04_DERIVATIONS[id].steps.map(step => [step.tex, step.narration, step.why].join(' ')).join(' ');
  const expected = value.toFixed(precision);
  assert.ok(text.includes(expected), id + ' should show ' + expected);
}

test('Fixed radiated power reproduces the roadside measurement through radiation resistance and directivity', () => {
  const half = dipoleMetrics(0.5);
  const long = dipoleMetrics(1.5);
  const powerRatio = long.d90 / half.d90;
  assert.ok(Math.abs(half.rrOhm / long.rrOhm - powerRatio) < 1e-6);
  contains('D1', long.d90, 3);
  contains('D1', long.directivity, 3);
  contains('D1', 100 * powerRatio, 1);
  contains('D2', Math.sqrt(powerRatio), 3);
  contains('D2', long.rrOhm, 2);
  const z = dipoleZin(0.5, 0.001);
  contains('D2', z.xin, 2);
  contains('D2', dipoleResonantBandwidthPct(0.001).fbwPct, 2);
  contains('D2', dipoleResonantBandwidthPct(0.001, 2, 50).fbwPct, 2);
});

test('Image, folded feed and parasitic examples use the same inputs as their experiments', () => {
  const mono = monopoleOverPec(0.25);
  contains('D3', mono.zin.re, 2);
  contains('D3', mono.zin.im, 2);
  const folded = solveFoldedDipole({ lLambda: 0.4775, a1Lambda: 0.001, sLambda: 0.02 });
  contains('D4', folded.zin.re, 1);
  contains('D4', folded.zin.im, 1);
  for (const name of ['with_reflector', 'with_director', 'yagi3', 'yagi6'] as const) {
    const { elements, aLambda } = YAGI_PRESETS[name];
    const yagi = solveYagi(elements, { aLambda });
    contains('D5', yagi.fbDb, 2);
    if (elements.length === 2) {
      const induced = yagi.elements.find(e => !e.driven)!;
      contains('D5', induced.iRelMag, 3);
      contains('D5', Math.abs(induced.iRelPhaseDeg), 1);
    }
  }
});

test('Helix, log-periodic and small antenna examples follow the wire kernel', () => {
  const helix = analyzeHelix({ cLambda: 1, alphaDeg: 13, turns: 10 });
  contains('D6', helix.p, 4);
  contains('D6', helix.kraus.directivityDbi, 2);
  contains('D6', helix.directivityModelDbi, 2);
  const lpda = designLpda({ tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 300 });
  contains('D7', lpda.alphaDeg, 2);
  contains('D7', lpda.nFloat, 2);
  contains('D7', lpda.bar, 3);
  for (const ka of [0.5, 0.25]) contains('D8', 100 * chuFbwMax(ka), 2);
});

test('4.4 两个双杆例题把电流相位与传播相位分开，场幅归一到当前有源杆', () => {
  const d5 = CH04_DERIVATIONS.D5;
  for (const [id, preset] of [['s4', 'with_reflector'], ['s5', 'with_director']] as const) {
    const step = d5.steps.find(item => item.id === id)!;
    assert.equal(step.sandboxPreset?.preset, preset);
    const params = YAGI_PRESETS[preset];
    const solved = solveYagi(params.elements, params);
    const driven = solved.elements[solved.drivenIndex];
    const passive = solved.elements.find(el => !el.driven)!;
    const read = (els: typeof solved.elements, phi: number) => {
      const field = evalYagiField(els, Math.PI / 2, phi);
      return Math.hypot(field.re, field.im);
    };
    assert.ok(step.narration.includes(passive.iRelPhaseDeg > 0 ? '超前' : '滞后'));
    for (const sign of [1, -1]) {
      const arrival = passive.iRelPhaseDeg + sign * 360 * (passive.x - driven.x);
      assert.ok(step.tex.includes(arrival.toFixed(1)), id + ' arrival phase ' + arrival);
      const phi = sign > 0 ? 0 : Math.PI;
      const normalized = read(solved.elements, phi) / read([driven], phi);
      assert.ok(step.why!.includes(normalized.toFixed(3)), id + ' normalized field ' + normalized);
    }
    const opposite = solveYagi(params.elements.map(el => ({ ...el, x: -el.x })), params);
    assert.ok(Math.abs(solved.fbDb + opposite.fbDb) < 1e-9);
    assert.ok(Math.abs(passive.iRelPhaseDeg - opposite.elements.find(el => !el.driven)!.iRelPhaseDeg) < 1e-9);
  }
  const three = solveYagi(YAGI_PRESETS.yagi3.elements, YAGI_PRESETS.yagi3);
  const account = d5.steps.find(item => item.id === 's6')!.why!;
  for (const el of three.elements.filter(el => !el.driven)) {
    assert.ok(account.includes(el.iRelMag.toFixed(3)));
    assert.ok(account.includes((el.iRelPhaseDeg > 0 ? '超前 ' : '滞后 ') + Math.abs(el.iRelPhaseDeg).toFixed(1)));
  }
});
