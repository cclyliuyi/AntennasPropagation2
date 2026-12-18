import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { CH02_DERIVATIONS } from '../../data/ch02Data.ts';
import { equalRadius } from '../lesson/phasorSum.ts';
import { autoContourLevels, HertzFieldLines, probeFromPreset, probeHalfWidth, type HertzProbeState } from './HertzFieldLines.tsx';

const baseline = {rLambda: 3, thetaDeg: 90, omegaT: 0};

function values(probe?: HertzProbeState) {
  return renderToStaticMarkup(<HertzFieldLines probe={probe} />).replace(/<[^>]*>/g, '').replace(/\s/g, '');
}

test('S2 starts paused at the chapter reference and separates peak phasors from instantaneous values', () => {
  const text = values();
  assert.equal(text, values(baseline));
  assert.match(text, /λ=1m电流元长2cm电流峰值1A/);
  assert.match(text, /播放\+15°ωt=0°/);
  assert.match(text, /r=3λθ=90°kr=18\.850/);
  assert.match(text, /Eθ=1\.254∠87\.0°V\/m0\.067/);
  assert.match(text, /Hφ=3\.338∠87\.0°mA\/m0\.177/);
  const halfTurn = values({...baseline, omegaT: Math.PI});
  assert.match(halfTurn, /Eθ=1\.254∠87\.0°V\/m-0\.067/);
  assert.match(halfTurn, /Hφ=3\.338∠87\.0°mA\/m-0\.177/);
});

test('A repeated handoff from the phasor diagram keeps both exact radii and the local radiation reference', () => {
  let current = baseline;
  for (const r of [equalRadius, Math.SQRT2 * equalRadius, 3, equalRadius]) {
    current = probeFromPreset(current, {probeR: r, probeThetaDeg: 90, playing: false});
    assert.equal(current.rLambda, r);
    const text = values(current);
    if (r === equalRadius) {
      assert.match(text, /r=0\.159155λθ=90°kr=1\.000/);
      assert.match(text, /Eθ=23\.671∠/);
      assert.match(text, /为1\.000倍，落后90\.0°/);
    } else if (r === 3) {
      assert.equal(text, values());
    } else {
      assert.match(text, /r=0\.225079λθ=90°kr=1\.414/);
      assert.match(text, /Eθ=14\.495∠/);
      assert.match(text, /为0\.866倍，落后54\.7°/);
    }
  }
});

test('D2 keeps the original oblique comparison and changing just the angle retains radius and time', () => {
  const source = CH02_DERIVATIONS.D2.steps.find(s => s.sandboxPreset?.probeR === .6);
  assert.ok(source?.sandboxPreset);
  const comparison = probeFromPreset(baseline, source.sandboxPreset);
  assert.deepEqual(comparison, { rLambda: .6, thetaDeg: 60, omegaT: 0 });
  const text = values(comparison);
  assert.match(text, /Eθ=5\.257∠/);
  assert.match(text, /Er=1\.723∠/);
  assert.match(text, /Hφ=14\.933∠/);
  const top = probeFromPreset(baseline, {probeThetaDeg: 0});
  const bottom = probeFromPreset(top, {probeThetaDeg: 180});
  assert.equal(top.rLambda, 3);
  assert.equal(bottom.rLambda, 3);
  assert.match(values(top), /Er=0\.133∠-3\.0°V\/m0\.133/);
  assert.match(values(bottom), /Er=0\.133∠177\.0°V\/m-0\.133/);
  for (const pole of [top, bottom]) {
    assert.match(values(pole), /波阻抗无定义/);
    assert.doesNotMatch(values(pole), /相对当地辐射项/);
  }
});

test('The automatic view fits either pole and keeps kr=1 and √2 on one scale', () => {
  for (const aspect of [.75, 1, 1.25, 1.8, 2.25]) {
    for (const r of [.08, equalRadius, Math.SQRT2 * equalRadius, .6, 3, 4]) {
      const width = probeHalfWidth(r, aspect);
      assert.ok(r <= .82 * Math.min(width, width / aspect) + 1e-12);
    }
    assert.equal(probeHalfWidth(equalRadius, aspect), probeHalfWidth(Math.SQRT2 * equalRadius, aspect));
  }
});

test('The 3 m circle stays legible on a phone at either pole or broadside, without thinning the close-ups', () => {
  for (const [width, height] of [[302, 186], [350, 200], [390, 222], [600, 286]]) {
    const far = probeHalfWidth(3, width / height);
    const levels = autoContourLevels(width, far);
    assert.equal(levels, 2);
    assert.ok(width / (2 * far) / (2 * levels) >= 5);
    for (const near of [.6, equalRadius, Math.SQRT2 * equalRadius]) {
      assert.equal(autoContourLevels(width, probeHalfWidth(near, width / height)), 8);
    }
    assert.equal(autoContourLevels(width, far, 'ind'), 8);
    assert.equal(autoContourLevels(width, far, 'qs'), 8);
  }
  const html = renderToStaticMarkup(<HertzFieldLines />);
  assert.match(html, /aria-pressed="true">自动 · \d+/);
  for (const n of [8, 12, 16, 24]) assert.ok(html.includes('aria-pressed="false">' + n + '</button>'));
});

test('The phase, radius and angle all have keyboard controls and the duality view stays compact', () => {
  const html = renderToStaticMarkup(<HertzFieldLines />);
  for (const name of ['瞬时相位 ωt', '探针距离 r', '探针角度 θ']) {
    assert.match(html, new RegExp('<input[^>]*type="range"[^>]*aria-label="' + name));
  }
  assert.match(html, /图层、视野与播放速度/);
  for (const mode of ['electric', 'magnetic'] as const) {
    const preview = renderToStaticMarkup(<HertzFieldLines mode={mode} compact title="对偶" />);
    assert.match(preview, /aria-label="播放对偶"/);
    assert.doesNotMatch(preview, /hz-probe|sbx-S2/);
  }
});
