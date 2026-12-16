import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ch10AtmoMetrics, ch11IonoMetrics } from '../../utils/heroStagePhysics.ts';
import { buildCh09Scene, buildCh10Scene, buildCh11Scene, buildCh12Scene } from './sceneBuildersPart2.ts';
import { createStudioPalette } from './threeRuntime.ts';

test('9.0 ridge and clearance marker coincide, including grazing and obstruction', () => {
  const scene = new THREE.Scene();
  const model = buildCh09Scene(scene, createStudioPalette());
  const ground = scene.getObjectByName('terrain');
  assert.ok(ground instanceof THREE.Mesh);
  const pos = ground.geometry.attributes.position;
  for (const clearance of [0.6, 0, -0.55]) {
    model.update(0, 0, clearance, 0);
    const summit = pos.getY((pos.count - 1) / 2);
    const tip = model.anchor?.('knife');
    assert.ok(tip && Math.abs(tip.y - summit) < 1e-6);
    assert.ok(Math.abs(summit - (0.54 - clearance * 1.08)) < 1e-6);
  }
});

test('10.0 no rain clears the sky and all three bands use field-amplitude attenuation', () => {
  const scene = new THREE.Scene();
  const model = buildCh10Scene(scene, createStudioPalette());
  const mesh = scene.children.find(o => o instanceof THREE.Mesh && o.material.name === 'slant-field');
  assert.ok(mesh instanceof THREE.Mesh);
  const pos = mesh.geometry.attributes.position;
  const span = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i)
    .distanceTo(new THREE.Vector3().fromBufferAttribute(pos, i + 1));
  for (const band of [0, 1, 2]) {
    for (const rain of [35, 0]) {
      // A quarter cycle puts both ends of the displayed wave at their peaks.
      model.update(0.25 / 1.28, 0, rain, band);
      assert.equal(scene.getObjectByName('rain-cell')?.visible, rain > 0);
      const ratio = span(pos.count - 2) / span(0);
      const { rainAttenDb } = ch10AtmoMetrics(rain, band);
      assert.ok(Math.abs(ratio - 10 ** (-rainAttenDb / 20)) < 1e-6);
    }
  }
});

test('11.0 first landing tracks the displayed equivalent-height model day and night', () => {
  const model = buildCh11Scene(new THREE.Scene(), createStudioPalette());
  for (const mode of [0, 1]) {
    for (const ratio of [1, 1.85, 3.2]) {
      model.update(0, 0, ratio, mode);
      const landing = model.anchor?.('skip');
      const { skipKm } = ch11IonoMetrics(ratio, mode);
      assert.ok(landing && Math.abs(landing.x + 2.86 - 0.00272 * skipKm) < 1e-6);
    }
  }
});

test('12.0 a paused receiver stays put across speed or panel changes', () => {
  const model = buildCh12Scene(new THREE.Scene(), createStudioPalette());
  model.update(0, 0, 5, 0);
  const start = model.anchor?.('rx')?.clone();
  assert.ok(start);
  model.update(0, 0, 108, 1);
  assert.deepEqual(model.anchor?.('rx'), start);
  model.update(0.05, 0.05, 108, 1);
  const next = model.anchor?.('rx');
  assert.ok(next && next.x > start.x && next.y === start.y);
});
