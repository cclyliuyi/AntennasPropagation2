import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameAtlasCamera } from './atlasStudio';
import {
  fresnelRadius, railBeamAxis, railTop, reflectionPoint, relayPoint,
  trackZ, valleyHeight, valleyRoadY, zoneMidRadius,
} from './propagationGeometry';
import { oceanCap } from './propagationProps';

test('normalized Fresnel sections obey the paraxial radius law along the entire span', () => {
  const wavelength = 0.04;
  const length = 1800;
  const mid = Math.sqrt(wavelength * length / 4);
  for (let i = 0; i <= 100; i++) {
    const d = i * length / 100;
    const expected = Math.sqrt(wavelength * d * (length - d) / length);
    assert.ok(Math.abs(fresnelRadius(i / 100, mid) - expected) < 1e-12);
  }
});

test('horizontal road and vertical facade give equal incident and reflected angles', () => {
  const tx = new Vector3(-1.46, 2.12, -0.96);
  const rx = new Vector3(0.35, 0.298, 0.19);
  for (const axis of ['x', 'y'] as const) {
    const plane = axis === 'x' ? 1.26 : valleyRoadY;
    const hit = reflectionPoint(tx, rx, axis, plane);
    assert.equal(hit[axis], plane);
    if (axis === 'x') {
      assert.ok(hit.z > -1.6 && hit.z < -0.04 && hit.y > 0.06 && hit.y < 2.44);
    }
    const reflected = hit.clone().sub(tx).normalize();
    reflected[axis] *= -1;
    assert.ok(reflected.distanceTo(rx.clone().sub(hit).normalize()) < 1e-12);
  }
});

test('both legs of the valley reflection clear the terrain and meet on the road', () => {
  const tx = relayPoint(-1);
  const rx = relayPoint(1);
  const hit = reflectionPoint(tx, rx, 'y', valleyRoadY);
  assert.ok(Math.abs(hit.x) < 0.22 && Math.abs(hit.z) < 2.4);
  for (const endpoint of [tx, rx]) {
    for (let i = 0; i <= 100; i++) {
      const p = endpoint.clone().lerp(hit, i / 100);
      assert.ok(p.y > valleyHeight(p.x, p.z));
    }
  }
});

test('the central 60 percent of the first zone clears both slopes', () => {
  const tx = relayPoint(-1), rx = relayPoint(1);
  for (let i = 0; i <= 100; i++) {
    const p = tx.clone().lerp(rx, i / 100);
    const r = 0.6 * fresnelRadius(i / 100, zoneMidRadius);
    for (let j = -10; j <= 10; j++) {
      const dz = r * j / 10;
      const bottom = p.y - Math.sqrt(Math.max(0, r * r - dz * dz));
      assert.ok(bottom > valleyHeight(p.x, p.z + dz));
    }
  }
});

test('each lens is fed from the rear surface and points down its side of the track', () => {
  for (const side of [-1, 1]) {
    const { source, direction, target, feed } = railBeamAxis(side);
    assert.equal(target.z, trackZ);
    assert.ok(target.y > railTop && target.y < railTop + 0.2);
    assert.ok(side * direction.x > 0.98);
    assert.ok(Math.abs(direction.length() - 1) < 1e-12);
    assert.ok(target.clone().sub(source).normalize().distanceTo(direction) < 1e-12);
    assert.ok(source.clone().sub(feed).distanceTo(direction.clone().multiplyScalar(0.105)) < 1e-12);
  }
});

test('maritime caps have finite planar UVs and preserve spherical curvature', () => {
  for (const [r, angle] of [[10.6, 0.34], [10.8, 0.35]]) {
    const geo = oceanCap(r, angle);
    const { position, uv } = geo.attributes;
    const p = new Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      assert.ok(Math.abs(p.length() - r) < 1e-5);
      assert.ok(Number.isFinite(uv.getX(i)) && Number.isFinite(uv.getY(i)));
    }
    assert.ok(position.getY(0) - position.getY(position.count - 1) > 0.5);
    geo.dispose();
  }
});

test('the optical axis stays centered between title and dock on narrow and wide stages', () => {
  const camera = new PerspectiveCamera();
  for (const [w, h, top, bottom] of [[350, 390, 68, 124], [730, 510, 30, 85]]) {
    frameAtlasCamera(camera, w, h, top, bottom);
    const center = new Vector3(0, 0, -5).project(camera);
    assert.ok(Math.abs((1 - center.y) * h / 2 - (h + top - bottom) / 2) < 1e-6);
    assert.ok(Math.abs(new Vector3(2.2, 0, -5).project(camera).x) < 1);
  }
});
