import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ETA0 } from '../../kernel/constants.ts';
import { ContinuityLesson, cycleReading, PlaneWaveLesson, planeWaveReading, SignalLesson } from './Foundations.tsx';

test('Drift opposes conventional current and the arm charge peaks at current zero', () => {
  const start = cycleReading(0);
  const quarter = cycleReading(90);
  assert.equal(start.current, 1);
  assert.equal(start.drift, -1);
  assert.equal(quarter.current, 0);
  assert.equal(quarter.charge, 1);
  assert.equal(cycleReading(270).charge, -1);
  assert.deepEqual(cycleReading(360), start);
  for (const angle of [0, 30, 125, 179]) {
    const state = cycleReading(angle);
    const opposite = cycleReading(angle + 180);
    assert.ok(Math.abs(opposite.current + state.current) < 1e-12);
    assert.ok(Math.abs(opposite.displacement + state.displacement) < 1e-12);
  }
});

test('The two fields reverse together, but energy keeps flowing along positive z', () => {
  const a = planeWaveReading(1, 0);
  const b = planeWaveReading(1, 180);
  assert.equal(a.e, 1);
  assert.equal(a.h, 1 / ETA0);
  assert.equal(a.h, -b.h);
  assert.equal(a.flux, b.flux);
  assert.equal(planeWaveReading(1, 90).flux, 0);
  assert.equal(a.average, a.flux / 2);
  assert.equal(planeWaveReading(2, 45).average, 4 * a.average);
});

test('The three entry lessons render illustrations, equations and explanations before any interaction', () => {
  for (const [Lesson, outcome] of [
    [SignalLesson, /0\.208 ns/],
    [ContinuityLesson, /位移电流/],
    [PlaneWaveLesson, /5\.31 mW\/m²/],
  ] as const) {
    const html = renderToStaticMarkup(<Lesson opening={null} lab={null} checks={<i>check</i>} extras={<i>more</i>} />);
    assert.ok(html.includes('type="range"') && html.includes('role="img"'));
    assert.ok(html.includes('class="katex-display"'));
    assert.deepEqual(html.match(/(?:katex-error|NaN|Infinity).{0,200}/g), null);
    const text = html.replace(/<fieldset\b.*?<\/fieldset>/gs, '').replace(/<[^>]+>/g, '');
    assert.match(text, outcome);
    const checks = html.indexOf('<i>check</i>');
    const extras = html.indexOf('<i>more</i>');
    assert.ok(checks > 0 && extras > checks && html.indexOf('ch1-bridge') > extras);
  }
});
