import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type XYZ = [number, number, number];
type Parent = THREE.Object3D;
export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);

export function seedRandom(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

/** All finishes are local to a mounted stage so unloading one chapter never
 * invalidates another chapter's maps (notably the chapter 5 portal). */
export function finish(color: number, metalness = .08, roughness = .54) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

export function artwork(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  // Server-side geometry tests can build the street without a DOM canvas.
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  paint(g);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function finishMap(brushed: boolean) {
  const size = 256;
  const rng = seedRandom(1024);
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const streak = brushed ? 55 * (rng() - .5) : 0;
    for (let i = 0; i < size; i++) {
      const tone = Math.round(185 + streak + (rng() - .5) * 82);
      data.set([tone, tone, tone, 255], (j * size + i) * 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function workshop() {
  const satin = finishMap(true);
  const grain = finishMap(false);
  const surface = (color: number, metalness: number, roughness: number, map = satin) => {
    const mat = finish(color, metalness, roughness);
    mat.roughnessMap = map;
    return mat;
  };
  return {
    alloy: surface(0xc7cdd1, .79, .41),
    nickel: surface(0x6e7a83, .76, .43),
    brass: surface(0xf6bc5b, .87, .34),
    enamel: surface(0xe4e4dc, .18, .56, grain),
    graphite: surface(0x26333e, .58, .55, grain),
    rubber: surface(0x11181f, .04, .82, grain),
    black: finish(0x060a10, .12, .34),
    paint: surface(0x125659, .32, .46, grain),
    oxide: finish(0xad4828, .38, .39),
    signal: finish(0xff6319, .18, .35),
  };
}
export type FinishKit = ReturnType<typeof workshop>;

export function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** Keep the model and its mathematical overlays independently inspectable. */
export function fieldGroup(parent: Parent, x = 0, y = 0, z = 0) {
  const g = group(parent, x, y, z);
  g.name = 'h3d-overlay';
  return g;
}

export function anchor(parent: Parent, id: string, x = 0, y = 0, z = 0) {
  const point = new THREE.Object3D();
  point.name = 'h3d-anchor-' + id;
  point.position.set(x, y, z);
  parent.add(point);
  return point;
}

export function part<M extends THREE.Material>(parent: Parent, geo: THREE.BufferGeometry, mat: M, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !mat.transparent && !(mat instanceof THREE.MeshBasicMaterial);
  parent.add(m);
  return m;
}

export function box(parent: Parent, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, bevel = 0) {
  const m = part(parent, bevel > 0
    ? new RoundedBoxGeometry(w, h, d, bevel > .06 ? 3 : 1, bevel)
    : new THREE.BoxGeometry(), mat, x, y, z);
  if (!bevel) m.scale.set(w, h, d);
  return m;
}

export function cylinder(parent: Parent, mat: THREE.Material, radius: number, height: number,
  x: number, y: number, z: number, n = 32, top = radius) {
  const m = part(parent, new THREE.CylinderGeometry(top / radius, 1, 1, n), mat, x, y, z);
  m.scale.set(radius, height, radius);
  return m;
}

export function rod(parent: Parent, mat: THREE.Material, r: number, from: XYZ, to: XYZ, n = 16, tip = r) {
  const v = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
  const m = cylinder(parent, mat, r, v.length(),
    (from[0] + to[0]) * .5, (from[1] + to[1]) * .5, (from[2] + to[2]) * .5, n, tip);
  m.quaternion.setFromUnitVectors(UP, v.normalize());
  return m;
}

export function bead(parent: Parent, mat: THREE.Material, r: number, x: number, y: number, z: number, n = 20) {
  const m = part(parent, new THREE.SphereGeometry(1, n, Math.max(6, n / 2)), mat, x, y, z);
  m.scale.setScalar(r);
  return m;
}

export function ring(parent: Parent, mat: THREE.Material, r: number, width: number,
  x: number, y: number, z: number, n = 48) {
  const m = part(parent, new THREE.TorusGeometry(r, width, 8, n), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
}

export function hose(parent: Parent, mat: THREE.Material, r: number, points: XYZ[], count = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return part(parent, new THREE.TubeGeometry(curve, count, r, 10, false), mat);
}

export function ink(color: number, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
}

export function trace(parent: Parent, points: XYZ[], color: number, opacity = .8, dash = 0) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)));
  const options = { color, opacity, transparent: true, depthWrite: false, toneMapped: false };
  const material = dash
    ? new THREE.LineDashedMaterial({ ...options, dashSize: dash, gapSize: .6 * dash })
    : new THREE.LineBasicMaterial(options);
  const line = new THREE.Line(geometry, material);
  if (dash) line.computeLineDistances();
  parent.add(line);
  return line;
}

export function pathPoints(n: number, sample: (f: number) => XYZ): XYZ[] {
  return Array.from({length: n + 1}, (_, i) => sample(i / n));
}

/** Consolidate repeated stationary primitives in a subassembly. The parent
 * remains movable. Never fold a moving instrument or a callout anchor into it. */
export function batch(root: Parent) {
  const bins = new Map<string, THREE.Mesh[]>();
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh ||
      obj.material.transparent || obj.children.length || !obj.visible) return;
    const geo = obj.geometry;
    if (!['BoxGeometry', 'RoundedBoxGeometry', 'CylinderGeometry', 'SphereGeometry', 'TorusGeometry'].includes(geo.type)) return;
    const k = obj.material.id + geo.type + JSON.stringify(geo.parameters);
    const bin = bins.get(k) ?? [];
    bin.push(obj);
    bins.set(k, bin);
  });
  const matrix = new THREE.Matrix4();
  for (const bin of bins.values()) {
    if (bin.length < 3) continue;
    const first = bin[0];
    const instances = new THREE.InstancedMesh(first.geometry, first.material, bin.length);
    instances.castShadow = first.castShadow;
    instances.receiveShadow = first.receiveShadow;
    bin.forEach((mesh, i) => {
      instances.setMatrixAt(i, matrix.multiplyMatrices(inv, mesh.matrixWorld));
      mesh.removeFromParent();
      if (mesh.geometry !== first.geometry) mesh.geometry.dispose();
    });
    root.add(instances);
  }
}

export function contact(parent: Parent, x: number, y: number, z: number,
  width: number, depth: number, strength = .4) {
  const g = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: strength } },
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float strength;
      void main(){
        float a = 1. - smoothstep(0.,1.,length(q));
        gl_FragColor = vec4(.055, .085, .11, a * strength);
      }`,
  });
  const plane = part(parent, g, mat, x, y, z);
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = -2;
  return plane;
}
