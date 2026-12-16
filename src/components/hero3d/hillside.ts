import * as THREE from 'three';
import { relief } from './landforms.ts';
import { TAU, finish, part, seedRandom } from './workshop.ts';

/** Fine lichen and stone detail below the terrain mesh resolution. */
function mountainTexture() {
  const n = 256;
  const pixels = new Uint8Array(n*n*4);
  const grain = seedRandom(1980);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i / n, z = j / n;
    const n1 = relief(x * 8, z * 12);
    const n2 = relief((x - 1) * 8, z * 12);
    const n3 = relief(x * 8, (z - 1) * 12);
    const n4 = relief((x - 1) * 8, (z - 1) * 12);
    const a = (1 - x) * ((1 - z) * n1 + z * n3) + x * ((1 - z) * n2 + z * n4);
    const tone = THREE.MathUtils.clamp(184 + 86 * a + (grain() - .5) * 99, 23, 255);
    pixels.set([tone, tone, tone, 255], 4 * (j * n + i));
  }
  const t = new THREE.DataTexture(pixels, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 8);
  t.generateMipmaps = true;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export type Slope = {base: number; lift: number};
type Terrain = (x: number, z: number) => Slope;

/** Build the terrain once. The slider only changes elevations on the
 * central ridge. Host and trees share one height function. */
export function hillside(scene: THREE.Scene, elevation: Terrain, coast: number, count = 1280) {
  const rng = seedRandom(0x4f712b);
  const mat = finish(0xffffff, .01, .945);
  mat.vertexColors = true;
  mat.map = mat.bumpMap = mountainTexture();
  mat.bumpScale = .038;
  mat.side = THREE.DoubleSide;
  const terrain = new THREE.PlaneGeometry(26, 25, 208, 200);
  terrain.rotateX(-Math.PI / 2);
  const vs = terrain.attributes.position;
  const colors = new Float32Array(vs.count * 3);
  const tint = new THREE.Color();
  const loam = new THREE.Color(0x786753), grass = new THREE.Color(0x718058);
  const brush = new THREE.Color(0x2f5146), sand = new THREE.Color(0x958675);
  const changes: [number, number, number][] = [];
  for (let i = 0; i < vs.count; i++) {
    const x = vs.getX(i), z = vs.getZ(i);
    const {base, lift} = elevation(x, z);
    if (lift !== 0) changes.push([i, base, lift]);
    vs.setY(i, base);
    const n = relief(x * 2.21, z * 2.07);
    const rocks = THREE.MathUtils.smoothstep(n + lift * .52, .356, .738);
    tint.copy(brush).lerp(grass, THREE.MathUtils.clamp(.53 + n * .948, 0, 1));
    tint.lerp(loam, rocks).lerp(sand, 1 - THREE.MathUtils.smoothstep(base, coast + .026, coast + .213));
    tint.multiplyScalar(.821 + rng() * .324).toArray(colors, i * 3);
  }
  terrain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  const mesh = part(scene, terrain, mat);
  mesh.name = 'h3d-terrain';
  mesh.castShadow = false;
  const treeMaterial = finish(0xffffff, 0, .99);
  treeMaterial.vertexColors = true;
  treeMaterial.side = THREE.DoubleSide;
  const conifer = new THREE.BufferGeometry();
  const positions: number[] = [], shades: number[] = [];
  for (let i = 0; i < 4; i++) {
    const y = .047 + i * .178, radius = .23 - .031 * i;
    for (let j = 0; j < 10; j++) {
      const a = (j + .5 * i) * TAU / 10, b = a + TAU / 10;
      positions.push(radius * Math.cos(a), y + (j % 2) * .076, radius * Math.sin(a), 0, y + .425, 0,
        radius * Math.cos(b), y + ((j+1) % 2) * .076, radius * Math.sin(b));
      const low = .31 + .157 * i;
      shades.push(low, low, low, 1.25, 1.25, 1.25, low, low, low);
    }
  }
  conifer.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  conifer.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  conifer.computeVertexNormals();
  const forest = new THREE.InstancedMesh(conifer, treeMaterial, count);
  const trees: {x:number; z:number; y:number; lift:number; height:number; yaw:number}[] = [];
  const pine = new THREE.Color(0x193c30), cedar = new THREE.Color(0x6f8047);
  for (let i = 0; i < count * 4 && trees.length < count; i++) {
    const x = (rng() - .5) * 19.6, z = (rng() - .57) * 13.5;
    const {base, lift} = elevation(x, z);
    if (base < coast + .105 || base > 1.32 || (Math.abs(z) < .54 && Math.abs(x) < 5.297)) continue;
    const h = .074 + .298 * rng() ** 2;
    if (relief(x * 1.8, z * 1.81, 3) > .218) continue;
    forest.setColorAt(trees.length, tint.copy(pine).lerp(cedar, rng() * .92));
    trees.push({x, z, y: base - .046, lift, height: h, yaw: rng() * TAU});
  }
  forest.count = trees.length;
  forest.castShadow = forest.receiveShadow = true;
  scene.add(forest);
  const m = new THREE.Matrix4(), size = new THREE.Vector3();
  let amplitude = NaN;
  return (level: number, day: boolean) => {
    mat.color.setHex(day ? 0xfffefa : 0x80a3bb);
    treeMaterial.color.setHex(day ? 0xfefffa : 0x7691a5);
    if (amplitude === level) return;
    amplitude = level;
    for (const [i, base, lift] of changes) vs.setY(i, base + level * lift);
    if (changes.length) {
      vs.needsUpdate = true;
      terrain.computeVertexNormals();
    }
    trees.forEach(({x,z,y,lift,height,yaw}, i) => {
      m.makeRotationY(yaw).scale(size.set(height, height, height)).setPosition(x, y + lift * level, z);
      forest.setMatrixAt(i, m);
    });
    forest.instanceMatrix.needsUpdate = true;
  };
}
