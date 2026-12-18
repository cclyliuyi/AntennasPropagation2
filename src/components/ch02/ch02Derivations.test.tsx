import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CH02_DERIVATIONS, CH02_KG_NODES, CH02_MICRO_CHECKS, CH02_MISCONCEPTIONS,
} from '../../data/ch02Data.ts';
import { Formula } from '../Formula.tsx';
import { HertzFieldLines } from './HertzFieldLines.tsx';

const sections = { D2: '2.3', D3: '2.6', D4: '2.6', D5: '2.5', D6: '2.4', D7: '2.6' } as const;

test('The graph and all 18 checks follow the new Chapter 2 reading order', () => {
  const checks = [1, 1, 2, 3, 2, 3, 6, 6, 6, 6, 6, 6, 5, 5, 4, 4, 4, 6];
  assert.equal(CH02_MICRO_CHECKS.length, checks.length);
  checks.forEach((section, i) => {
    const id = 'MC-' + (i + 1);
    assert.equal(CH02_MICRO_CHECKS.find((item) => item.id === id)?.section, '2.' + section, id);
  });
  for (const node of CH02_KG_NODES) {
    if (node.derivation && node.derivation in sections) {
      assert.equal(node.section, sections[node.derivation as keyof typeof sections], node.id);
    }
  }
});

test('Each derivation has core and detailed steps that render with textbook math processing', () => {
  for (const key of Object.keys(sections) as Array<keyof typeof sections>) {
    const { steps, section } = CH02_DERIVATIONS[key];
    assert.equal(section, sections[key]);
    assert.equal(new Set(steps.map((step) => step.id)).size, steps.length, key);
    assert.ok(steps.some((step) => step.depth === 'core'), key);
    assert.ok(steps.some((step) => step.depth === 'detail'), key);
    for (const step of steps) {
      const html = renderToStaticMarkup(<Formula display tex={step.tex} />);
      const label = key + '-' + step.id + ' ' + step.tex;
      assert.match(html, /class="katex"/, label);
      assert.doesNotMatch(html, /katex-error|#cc0000/i, label);
    }
  }
});

function readout(thetaDeg: number, mode: 'electric' | 'magnetic' = 'electric') {
  const probe = { rLambda: 3, thetaDeg, omegaT: 0 };
  return renderToStaticMarkup(<HertzFieldLines probe={probe} mode={mode} />)
    .replace(/<[^>]+>|\s|\u200b/g, '');
}

test('Both poles have exactly zero transverse components and undefined wave impedance', () => {
  assert.equal(CH02_MISCONCEPTIONS.M4.preset?.probeThetaDeg, 0);
  for (const theta of [0, 180]) {
    for (const mode of ['electric', 'magnetic'] as const) {
      const text = readout(theta, mode);
      assert.match(text, /波阻抗无定义/);
      assert.match(text, /E[θφϕ]=0V\/m/);
      assert.match(text, /H[θφϕ]=0mA\/m/);
      assert.doesNotMatch(text, /NaN|Infinity|0\.000∠|kr=1界/);
    }
  }
});

test('The 3 m broadside reading agrees with the opening example and omits the phase of zero Er', () => {
  const text = readout(90);
  assert.match(text, /Eθ=1\.254∠/);
  assert.match(text, /H[φϕ]=3\.338∠/);
  assert.match(text, /Er=0V\/m/);
  assert.doesNotMatch(text, /波阻抗无定义/);
});
