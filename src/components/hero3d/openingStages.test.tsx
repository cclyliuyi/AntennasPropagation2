import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { ChapterHeroStage } from './ChapterHeroStage.tsx';
import { getHeroStageAnnotations } from './sceneAnnotations.ts';
import { buildCh01Scene, buildCh02Scene } from './radiationScenes.ts';
import { createStudioPalette, disposeSceneSubtree } from './threeRuntime.ts';
import { Formula } from '../Formula.tsx';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import {
  HERO_STAGE_SPECS, ch03PolarizationMetrics, ch04WireMetrics, ch05ArrayMetrics,
  computeHeroStageReadouts, probeX, type HeroStageId,
} from '../../utils/heroStagePhysics.ts';

test('All twelve 3D stages render their math in each operating mode', () => {
  const checkMath = (tex: string) => {
    const html = renderToStaticMarkup(<Formula tex={tex} />);
    assert.match(html, /class="katex"/, tex);
    assert.doesNotMatch(html, /katex-error|NaN|Infinity/, tex);
  };
  for (const ch of BOOK_CHAPTERS) {
    const id = ('ch' + ch.numStr) as HeroStageId;
    const spec = HERO_STAGE_SPECS[id];
    const html = renderToStaticMarkup(<ChapterHeroStage stageId={id} />);
    assert.doesNotMatch(html, /katex-error|data-discovery|disc-intro|[？?]/, id);
    assert.match(html, /class="h3d-canvas-host"/);
    assert.match(html, /class="katex"/);
    for (let mode = 0; mode < (spec.modeLabels?.length ?? 1); mode++) {
      const values = [spec.paramMin, spec.defaultParam, spec.paramMax, ...spec.presets.map(p => p.param)];
      for (const param of values) {
        checkMath(spec.paramFormat(param, mode));
        const { readouts, statusLine } = computeHeroStageReadouts(id, param, mode);
        const labels = [statusLine, spec.paramLabel, ...spec.presets.map(p => p.label), ...spec.modeLabels ?? []];
        for (const r of readouts) {
          checkMath(r.unit ? r.value + '\\,\\mathrm{' + r.unit + '}' : r.value);
          labels.push(r.label);
        }
        for (const { label, sub } of getHeroStageAnnotations(id, param, mode)) labels.push(label, sub ?? '');
        for (const label of labels) {
          const parts = label.split('$');
          assert.equal(parts.length % 2, 1, label);
          for (let i = 1; i < parts.length; i += 2) checkMath(parts[i]);
        }
      }
    }
  }
});

test('1.0 charges oscillate locally while the probe responds with the propagation delay', () => {
  const scene = new THREE.Scene();
  const model = buildCh01Scene(scene, createStudioPalette());
  model.update(0, 0, 100, 0);
  const source = model.anchor!('source')!.clone();
  const probe = model.anchor!('probe')!.clone();
  model.update(0, 0, 125, 0);
  assert.deepEqual(model.anchor!('source'), source);
  assert.ok(probe.y * model.anchor!('probe')!.y < 0);
  model.update(1, .1, 125, 1);
  assert.equal(model.anchor!('source')!.x, source.x);
  assert.ok(Math.abs(model.anchor!('source')!.y) < .33);
  disposeSceneSubtree(scene);
});

test('2.0 orthogonal field waves advance continuously and the probe follows the selected kr', () => {
  const scene = new THREE.Scene();
  const model = buildCh02Scene(scene, createStudioPalette());
  model.update(0, 0, 1, 0);
  assert.equal(computeHeroStageReadouts('ch02', 1, 0).readouts[1].value, '45.00^\\circ');
  assert.equal(model.anchor!('probe')!.x, probeX(1));
  const e = model.anchor!('e')!.clone(), h = model.anchor!('h')!.clone();
  assert.equal(e.z, 0);
  assert.equal(h.y, 0);
  model.update(.5/.34, .01, 14, 0);
  assert.equal(model.anchor!('probe')!.x, probeX(14));
  assert.ok(Math.abs(e.y + model.anchor!('e')!.y) < 1e-8);
  assert.ok(Math.abs(h.z + model.anchor!('h')!.z) < 1e-8);
  disposeSceneSubtree(scene);
});

test('Polarization, thin-wire feed and repeated array peaks retain their physical limits', () => {
  assert.equal(ch03PolarizationMetrics(0, 1).arDb, Infinity);
  assert.ok(Math.abs(ch03PolarizationMetrics(90, 1).arDb) < 1e-8);
  assert.ok(Math.abs(ch04WireMetrics(.5, 0).resistance! - 73.08) < .1);
  assert.equal(ch04WireMetrics(1, 0).resistance, undefined);
  assert.equal(ch05ArrayMetrics(0, 1).hasGrating, false);
  for (const theta of [0, -55, 55]) {
    const list = getHeroStageAnnotations('ch05', theta, 2);
    assert.equal(list.filter(a => a.id.startsWith('grating')).length, 2);
  }
});
