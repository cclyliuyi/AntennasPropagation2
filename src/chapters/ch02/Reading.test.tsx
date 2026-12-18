import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { PotentialLesson } from './PotentialLesson.tsx';
import { AxisDecision, DipoleSteps, probeReading, ProbeReview, SidePrediction, SideScale } from './ProbeLesson.tsx';
import { PhasorOpening } from '../../components/lesson/PhasorOpening.tsx';
import { equalRadius, rotatingPair, sidePhasors } from '../../components/lesson/phasorSum.ts';
import { openingPositions } from '../../components/lesson/radiation.ts';
import { cAbs, hertzFieldsPhasor } from '../../kernel/radiation/index.ts';
import { gaugeReading } from './GaugeLab.tsx';
import { ReadingProofs } from './ReadingProofs.tsx';
import { CH02_DERIVATIONS } from '../../data/ch02Data.ts';
import { Formula } from '../../components/Formula.tsx';
import { DerivationTheater } from '../../components/DerivationTheater.tsx';

test('The direct H equation and the coupled potentials remain on the reading path with proofs closed', () => {
  const html = renderToStaticMarkup(<ReadingProofs><PotentialLesson/></ReadingProofs>);
  assert.doesNotMatch(html, /katex-error|#cc0000|NaN|Infinity/i);
  const main = html.replace(/<details\b.*?<\/details>/gs, '');
  let start = -1;
  for (const label of ['直接求磁场', '把求导留到最后', '磁通连续性', '旋度和散度', '标量电位',
    '两个势只在右端', '换一组势', '规范自由度', '洛伦茨规范', '库仑规范', '协变性', '源外']) {
    start = main.indexOf(label, start + 1);
    assert.ok(start >= 0, label);
  }
  assert.equal((main.match(/class="formula-eq-num num"/g) ?? []).length, 7);
  assert.match(html, /剩余自由度/);
  assert.match(html, /时间规范/);
  assert.match(html, /换参考系与在同一参考系中换规范/);
});

test('At all slider detents, the two potential contributions vary while the observable is invariant', () => {
  for (let i = -10; i <= 10; ++i) {
    const a = i / 10;
    const { fromVector, fromScalar, sum } = gaugeReading(a);
    assert.equal(fromVector, 1 + a);
    assert.equal(fromScalar, -a);
    assert.ok(Math.abs(sum - 1) < 1e-12);
  }
  assert.equal(gaugeReading(-1).fromVector, 0);
});

test('Moving the 3 m probe preserves the integrated power and changes the local flux as sin²θ', () => {
  const html = renderToStaticMarkup(<><DipoleSteps/><ProbeReview/></>);
  assert.doesNotMatch(html, /katex-error|#cc0000|NaN|Infinity/i);
  const side = probeReading(90);
  assert.equal(side.estimate.toFixed(4), '0.2367');
  assert.equal(side.power.toFixed(4), '0.1578');
  for (const deg of [0, 20, 45, 90, 120, 155, 180]) {
    const probe = probeReading(deg);
    assert.equal(probe.power, side.power);
    const far = probeReading(deg, 6);
    assert.ok(Math.abs(far.flux*4 - probe.flux) < 1e-12);
    assert.ok(Math.abs(far.ratio - probe.ratio) < 1e-12);
    assert.ok(Math.abs(probe.ratio - 1.5 * Math.sin(deg * Math.PI / 180) ** 2) < 1e-10);
  }
  assert.ok(probeReading(0).radial > 0.13);
  assert.equal(probeReading(0).flux, 0);
});

test('§2.3 starts at kr=1, lets the reader join arrows, then transfers the same physical station', () => {
  const r = openingPositions['2.2']; // persisted activity key predates renumbering
  assert.equal(r, equalRadius);
  const opening = (joined: boolean) => renderToStaticMarkup(<PhasorOpening position={r}
    observation={{kind: 'sum', joined}} setPosition={() => {}} onTransfer={() => {}}/>);
  assert.doesNotMatch(opening(false), /sum-result|NaN|katex-error/);
  const joined = opening(true);
  assert.match(joined, /sum-result/);
  assert.match(joined, /15\.92/);
  assert.match(joined, /在 S2 看同一位置/);
  assert.ok(Math.abs(rotatingPair(r, .25).sum.x - 1) < 1e-12);
  const rescaled = renderToStaticMarkup(<SideScale r={2*r}/>);
  assert.match(rescaled, /0\.901.*10\.668.*23\.671.*45\.1%/s);
  const side = (x: number) => cAbs(hertzFieldsPhasor(x, Math.PI/2).Etheta);
  for (const x of [.05, .1, r, r*Math.SQRT2, .2, 2*r, .8]) {
    assert.ok(Math.abs(side(x)/side(r) - sidePhasors(x).versusCrossing) < 1e-10);
  }
  assert.equal(side(r*Math.SQRT2).toFixed(3), '14.495');
});

test('§2.3 prompts withhold both answers. A longitudinal probe clears the 0.10 V/m threshold', () => {
  const html = renderToStaticMarkup(<><SidePrediction showProbe={() => {}}/><AxisDecision showProbe={() => {}}/></>);
  assert.match(html, /22\.51/);
  assert.doesNotMatch(html, /0\.866|sum-result|可以检出|katex-error/);
  const axial = hertzFieldsPhasor(3, Math.PI);
  assert.ok(cAbs(axial.Er) > 0.10 && cAbs(axial.Etheta) < 1e-12);
});

test('All seven second-chapter walkthroughs announce their full intermediate calculations', () => {
  for (const spec of Object.values(CH02_DERIVATIONS)) {
    const html = renderToStaticMarkup(<DerivationTheater fullReading spec={spec}/>);
    assert.ok(html.includes('展开详细推导') && html.includes(spec.title), spec.id);
    assert.equal(new Set(spec.steps.map(step => step.id)).size, spec.steps.length);
    assert.ok(spec.steps.every(step => step.tex && step.narration));
    for (const step of spec.steps) {
      const rendered = renderToStaticMarkup(<Formula display tex={step.tex} annotateSymbols/>);
      assert.doesNotMatch(rendered, /katex-error|#cc0000/i, spec.id + ' ' + step.id);
    }
  }
});

