import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StudioPalette } from './threeRuntime.ts';

type Point = [number, number, number];
const vertical = new THREE.Vector3(0, 1, 0);

/** Machine the small, rigid parts of one assembly in its own local coordinates.
 * A complete assembly costs one draw per finish, including all bolts and ribs.
 */
export function machinedParts(parent: THREE.Object3D) {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function part(g: THREE.BufferGeometry, finish: THREE.Material, x = 0, y = 0, z = 0) {
    g.translate(x, y, z);
    const list = batches.get(finish) ?? [];
    list.push(g.index ? g.toNonIndexed() : g);
    batches.set(finish, list);
  }
  function block(size: Point, at: Point, finish: THREE.Material, bevel = 0) {
    part(bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new THREE.BoxGeometry(...size), finish, ...at);
  }
  function shaft(a: Point, b: Point, radius: number, finish: THREE.Material, faces = 20, endRadius = radius) {
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const g = new THREE.CylinderGeometry(endRadius, radius, dir.length(), faces);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vertical, dir.normalize()));
    part(g, finish, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  function pipe(points: Point[], radius: number, finish: THREE.Material, segments = 36) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    part(new THREE.TubeGeometry(path, segments, radius, 8), finish);
  }
  function finish() {
    for (const [material, parts] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    batches.clear();
  }
  return { part, block, shaft, pipe, finish };
}

/** Levelling foot, telescopic post, split collar and knurled locking screw. */
export function instrumentPost(
  parts: ReturnType<typeof machinedParts>, palette: StudioPalette, x: number, bottom: number, top: number,
) {
  const y = bottom + (top - bottom) * 0.58;
  parts.shaft([x, bottom, 0], [x, bottom + 0.09, 0], 0.32, palette.obsidian, 32, 0.3);
  parts.shaft([x, bottom + 0.09, 0], [x, bottom + 0.15, 0], 0.26, palette.titanium, 32, 0.18);
  parts.shaft([x, bottom + 0.15, 0], [x, y, 0], 0.098, palette.obsidian);
  parts.shaft([x, y, 0], [x, top, 0], 0.063, palette.titanium);
  parts.shaft([x, y - 0.06, 0], [x, y + 0.06, 0], 0.123, palette.titanium);
  parts.shaft([x, y, 0.1], [x, y, 0.22], 0.048, palette.gold, 8);
}

/** A continuous stroke in world units. Round links stay legible at shallow angles
 * and in the single-sample WebGL renderer. Geometry is reused during playback.
 */
export function fieldStroke(parent: THREE.Object3D, count: number, radius: number, color: number) {
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const links = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius, radius, 1, 8, 1, true), mat, count);
  links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  links.frustumCulled = false;
  parent.add(links);
  const previous = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const transform = new THREE.Matrix4();
  function point(i: number, x: number, y: number, z: number) {
    if (i > 0) {
      offset.set(x, y, z).sub(previous);
      centre.copy(previous).addScaledVector(offset, 0.5);
      scale.y = offset.length() + 0.36 * radius;
      rotation.setFromUnitVectors(vertical, offset.normalize());
      links.setMatrixAt(i - 1, transform.compose(centre, rotation, scale));
    }
    previous.set(x, y, z);
    if (i === count) links.instanceMatrix.needsUpdate = true;
  }
  return { point, mat };
}

/** Faint ruled surface from the axis to a signed field or current waveform. */
export function fieldSheet(parent: THREE.Object3D, count: number, color: number) {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array((count + 1) * 6), 3);
  const rgba = new THREE.BufferAttribute(new Float32Array((count + 1) * 8), 4);
  const idx: number[] = [];
  for (let i = 0; i <= count; i++) {
    const j = i * 2;
    rgba.setXYZW(j, 1, 1, 1, 0.025);
    rgba.setXYZW(j + 1, 1, 1, 1, 0.32);
    if (i < count) idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  geo.setIndex(idx);
  geo.setAttribute('color', rgba);
  geo.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicMaterial({
    color, toneMapped: false, side: THREE.DoubleSide,
    depthWrite: false, transparent: true, vertexColors: true,
  });
  mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  parent.add(mesh);
  function sample(i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    pos.setXYZ(2 * i, x, y, z);
    pos.setXYZ(2 * i + 1, x + dx, y + dy, z + dz);
    if (i === count) pos.needsUpdate = true;
  }
  return { sample, mat };
}
