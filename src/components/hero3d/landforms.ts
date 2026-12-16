import * as THREE from 'three';
import { finish, group, part, seedRandom } from './workshop.ts';

// Deterministic relief. Adjacent samples share a gradient so slopes remain
// continuous as the reader raises the ridge across the line of sight.
const noise = new Float32Array(256 * 256);
const rand = seedRandom(2164);
for (let i = 0; i < noise.length; i++) noise[i] = rand() * 2 - 1;
const at = (i: number, j: number) => noise[(i & 255) + ((j & 255) << 8)];
const smooth = (u: number) => u*u*(3 - 2*u);
export function relief(x: number, z: number, octaves = 5) {
  let f = .67, result = 0;
  for (let i = 0; i < octaves; i++) {
    const a = Math.floor(x), b = Math.floor(z);
    const u = smooth(x - a), v = smooth(z - b);
    result += f * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v)
      + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v);
    const prev = x;
    x = 1.668 * x - 1.278 * z + 1.25;
    z = 1.278 * prev + 1.668 * z + 7.77;
    f *= .491;
  }
  return result;
}

export function alpineReference(parent: THREE.Object3D) {
  const terrain = group(parent);
  const g = new THREE.PlaneGeometry(3.2, 2.653, 120, 94);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rock = new THREE.Color(0x655c56), ice = new THREE.Color(0xe0edf6);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const s = Math.hypot(x / 1.6, z / 1.324);
    const n = relief(x * 3 + .84, z * 3);
    const ridge = Math.abs(relief(x * 1.91 - 7, z * 2.51));
    const summit = Math.max(0, 1 - s ** .83);
    const h = Math.min(1, Math.max(.001, summit + (n * .33 - ridge * .37 + .1) * s ** .407 * Math.pow(summit, .45)));
    pos.setY(i, h * 3.11);
    const snow = THREE.MathUtils.smoothstep(h + n * .25 - ridge * .46, .24, .51);
    tint.copy(rock).lerp(ice, snow).multiplyScalar(.79 + .38 * n);
    tint.toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const surface = finish(0xffffff, .015, .87);
  surface.vertexColors = true;
  part(terrain, g, surface);
  return terrain;
}
