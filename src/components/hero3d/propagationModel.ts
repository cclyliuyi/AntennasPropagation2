import * as THREE from 'three';
import { addInstancedPineForest, buildLatticeTower } from '../atlas3d/propagationProps.ts';

const up = new THREE.Vector3(0, 1, 0);
const V = THREE.Vector3;

// The atlas towers use one mesh per strut. The chapter view draws all of the
// repeated struts in a single batch, including the diagonal cross-bracing.
export function addMast(parent: THREE.Object3D, x: number, y: number, z: number, h: number) {
  const group = new THREE.Group();
  buildLatticeTower(group, 0, 0, 0, h, h * 0.096, h * 0.041, [], { hasGallery: true });
  const tower = group.children[0];
  const struts = tower.children.filter((obj): obj is THREE.Mesh =>
    obj instanceof THREE.Mesh && obj.geometry instanceof THREE.CylinderGeometry && obj.geometry.parameters.height === 1,
  );
  const batch = new THREE.InstancedMesh(struts[0].geometry, struts[0].material, struts.length);
  struts.forEach((obj, i) => {
    obj.updateMatrix();
    batch.setMatrixAt(i, obj.matrix);
    tower.remove(obj);
  });
  batch.castShadow = true;
  tower.add(batch);
  group.position.set(x, y, z);
  parent.add(group);
}

export function addForest(parent: THREE.Object3D, trees: Parameters<typeof addInstancedPineForest>[1]) {
  const forest = new THREE.Group();
  addInstancedPineForest(forest, trees, []);
  for (const mesh of forest.children) {
    if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor) {
      mesh.material.color.setHex(0x788e7c);
    }
  }
  parent.add(forest);
}

export function box(parent: THREE.Object3D, material: THREE.Material,
  x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A collection of small axis-aligned details, such as mullions or solar cells.
export function blocks(parent: THREE.Object3D, material: THREE.Material) {
  const matrices: THREE.Matrix4[] = [];
  return {
    add(x: number, y: number, z: number, w: number, h: number, d: number) {
      matrices.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    },
    draw() {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      parent.add(mesh);
      return mesh;
    },
  };
}

// A path carries a moving highlight. The local coordinate is distance along
// the entire route, so the pulse never resets at a bend or a reflecting wall.
export function pathSegment(parent: THREE.Object3D, radius = 0.015) {
  const uniforms = {
    time: { value: 0 }, offset: { value: 0 }, span: { value: 1 },
    hue: { value: new THREE.Color() }, strength: { value: 1 },
  };
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10),
    new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float offset, span;
        varying float dist;
        void main() {
          dist = offset + span * (position.y + .5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform vec3 hue;
        uniform float time, strength;
        varying float dist;
        void main() {
          float s = fract(time * 1.18 - dist / 1.44);
          float glint = exp(-12. * s) + exp(-55. * (1. - s));
          gl_FragColor = vec4(mix(hue, vec3(1.), glint), strength * (.74 + .26 * glint));
          #include <colorspace_fragment>
        }`,
    }));
  const delta = new V();
  mesh.renderOrder = 5;
  parent.add(mesh);
  return (from: THREE.Vector3, to: THREE.Vector3, time: number, color: number, strength = 1, offset = 0) => {
    const span = delta.subVectors(to, from).length();
    mesh.visible = span > 1e-5 && strength > 0;
    if (mesh.visible) {
      mesh.position.lerpVectors(from, to, 0.5);
      mesh.scale.y = span;
      mesh.quaternion.setFromUnitVectors(up, delta.normalize());
      uniforms.span.value = span;
      uniforms.offset.value = offset;
      uniforms.time.value = time;
      uniforms.hue.value.setHex(color);
      uniforms.strength.value = strength;
    }
    return span + offset;
  };
}

// Deterministic multi-scale relief. The first two octaves form broad folds,
// while the last two break up the exposed rock without moving the anchors.
export function relief(x: number, z: number) {
  return Math.sin(3.1 * x + 2.3 * z) * Math.cos(2.7 * z - x) * 0.52
    + Math.cos(7.2 * x - 5.5 * z) * Math.sin(4.7 * x + 6.8 * z) * 0.27
    + Math.cos(15.2 * x + 9.2 * z) * Math.cos(10.2 * x - 14.8 * z) * 0.15
    + Math.cos(24.6 * x + 19.2 * z) * Math.sin(23.3 * x - 26.8 * z) * 0.06;
}

/** Heightfield with a closed cross section. Cache undeformed heights and
 * displacements once, then animate only the ridge elevation on slider moves. */
export function landscape(
  parent: THREE.Object3D, width: number, depth: number, floor: number,
  height: (x: number, z: number) => number,
  lift?: (x: number, z: number) => number,
) {
  const nx = 128, nz = 56;
  const geo = new THREE.PlaneGeometry(width, depth, nx, nz).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = new Float32Array(pos.count);
  const move = new Float32Array(pos.count);
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', colors);
  const pine = new THREE.Color(0x08291f), grass = new THREE.Color(0x4e683b);
  const granite = new THREE.Color(0x806849), mix = new THREE.Color();
  const edge: number[] = [];
  const albedo = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    base[i] = height(x, z);
    move[i] = lift?.(x, z) ?? 0;
    mix.copy(pine).lerp(grass, 0.37 + 0.42 * relief(x * 1.4, z));
    mix.lerp(granite, THREE.MathUtils.smoothstep(move[i], 0.22, 0.89) * 0.86);
    mix.multiplyScalar(0.84 + relief(x * 3.7, z * 3.7) * 0.44);
    mix.toArray(albedo, i * 3);
  }
  for (let i = 0; i < nx; i++) edge.push(i);
  for (let i = 0; i < nz; i++) edge.push(i * (nx + 1) + nx);
  for (let i = 0; i < nx; i++) edge.push(pos.count - 1 - i);
  for (let i = nz; i >= 0; i--) edge.push(i * (nx + 1));

  const side = new THREE.PlaneGeometry(1, 1, edge.length - 1, 1);
  const wall = side.attributes.position;
  // Fine mottling separates bare rock from grass at a distance. Use a
  // small mipmapped texture so the grain does not shimmer during rotation.
  const pixels = new Uint8Array(256 * 128 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const seed = Math.sin(i * 33.1) * 42713.38;
    const tone = 144 + 111 * (seed - Math.floor(seed));
    pixels[i] = pixels[i + 1] = pixels[i + 2] = tone;
    pixels[i + 3] = 255;
  }
  const map = new THREE.DataTexture(pixels, 256, 128);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 }));
  const cut = new THREE.Mesh(side, new THREE.MeshStandardMaterial({ color: 0x252c2c, side: THREE.DoubleSide }));
  ground.name = 'terrain';
  ground.receiveShadow = true;
  parent.add(ground, cut);
  box(parent, new THREE.MeshStandardMaterial({ color: 0x263839 }), 0, floor - 0.04, 0, width, 0.08, depth);
  const deform = (amount: number) => {
    for (let i = 0; i < pos.count; i++) pos.setY(i, base[i] + amount * move[i]);
    edge.forEach((i, j) => {
      wall.setXYZ(j, pos.getX(i), pos.getY(i), pos.getZ(i));
      wall.setXYZ(j + edge.length, pos.getX(i), floor, pos.getZ(i));
    });
    pos.needsUpdate = wall.needsUpdate = true;
    geo.computeVertexNormals();
    const normals = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const shade = 0.49 + 0.48 * normals.getX(i) + 0.24 * normals.getY(i);
      const j = i * 3;
      colors.setXYZ(i, albedo[j] * shade, albedo[j + 1] * shade, albedo[j + 2] * shade);
    }
    colors.needsUpdate = true;
    side.computeVertexNormals();
    geo.computeBoundingSphere();
    side.computeBoundingSphere();
  };
  deform(0);
  return deform;
}
