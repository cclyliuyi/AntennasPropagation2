import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStudioPalette } from '../threeRuntime.ts';
import { TRACK, roadPosition } from './city.ts';
import { buildCh12Scene } from './urbanChannel.ts';

test('the city route closes with a continuous tangent and constant distance per step', () => {
  const step = TRACK / 720;
  let previous = roadPosition(0);
  for (let i = 1; i <= 720; i++) {
    const next = roadPosition(i * step);
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    assert.ok(Math.abs(Math.hypot(dx, dz) - step) < 1e-6);
    // The car's forward axis is +X. cos/sin also handle the yaw wrap at the bends.
    assert.ok((dx * Math.cos(next.yaw) - dz * Math.sin(next.yaw)) / step > .9999);
    previous = next;
  }
  assert.deepEqual(roadPosition(TRACK), roadPosition(0));
});

test('the receiver callout follows the roof antenna and the RIS tiles only light in assisted mode', () => {
  const scene = new THREE.Scene();
  const model = buildCh12Scene(scene, createStudioPalette());
  const roof = scene.getObjectByName('h3d-anchor-rx')!;
  const field = scene.getObjectByName('h3d-overlay')!;
  const tiles = field.children.find(child => child instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  assert.ok(roof && tiles);
  for (const id of ['bs', 'city', 'ris', 'rx']) assert.ok(model.anchor?.(id));
  for (let step = 0; step < 100; step++) {
    const mode = step % 2;
    model.update(step / 20, .05, 108, mode, step < 50);
    const location = model.anchor!('rx')!;
    assert.ok(roof.getWorldPosition(new THREE.Vector3()).distanceTo(location) < 1e-8);
    assert.equal(tiles.visible, mode === 1);
    if (mode) assert.ok(tiles.instanceColor?.array.every(Number.isFinite));
  }
  model.dispose?.();
});
