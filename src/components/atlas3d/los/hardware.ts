import * as THREE from 'three';
import { buildDetailedDish, type Disposable } from '../propagationProps';
import { padHeight, railBeamAxis, relayPoint, towerX, towerZ, valleyHeight } from '../propagationGeometry';

type XYZ = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);
const metal = '#83919b';
const graphite = '#303d4b';

// Batch the fasteners, handrails and braces by geometry. A whole installation
// needs only two draw calls for these details, even on software WebGL.
export class Fittings {
  private boxes: Array<[THREE.Matrix4, string]> = [];
  private rods: Array<[THREE.Matrix4, string]> = [];

  box(color: string, center: XYZ, size: XYZ) {
    const matrix = new THREE.Matrix4().makeScale(...size).setPosition(...center);
    this.boxes.push([matrix, color]);
  }

  rod(color: string, a: XYZ, b: XYZ, radius: number) {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const middle = from.addScaledVector(dir, 0.5);
    const scale = new THREE.Vector3(radius, dir.length(), radius);
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    this.rods.push([new THREE.Matrix4().compose(middle, rotation, scale), color]);
  }

  mount(parent: THREE.Object3D, resources: Disposable[]) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.36 });
    for (const batch of [this.boxes, this.rods]) {
      if (!batch.length) continue;
      const geo = batch === this.boxes ? new THREE.BoxGeometry() : new THREE.CylinderGeometry(1, 1, 1, 8);
      const mesh = new THREE.InstancedMesh(geo, mat, batch.length);
      batch.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(color));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      resources.push(mesh, geo);
    }
    resources.push(mat);
  }
}

function relay(scene: THREE.Scene, parts: Fittings, side: number, resources: Disposable[]) {
  const x = side * towerX, z = towerZ, y = padHeight;
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]];
  const corner = (i: number, tier: number): XYZ => {
    const width = 0.126 - 0.0094 * tier;
    const [dx, dz] = corners[i % 4];
    return [x + dx * width, y + 0.035 + tier * 0.117, z + dz * width];
  };
  parts.box('#aba597', [x, y, z], [0.37, 0.06, 0.37]);
  for (let i = 0; i < 4; i++) {
    parts.box('#747d7e', corner(i, 0), [0.062, 0.052, 0.062]);
    for (let k = 0; k < 9; k++) {
      const paint = [0,1,4,5,8].includes(k) ? '#b73a24' : '#e5e8e3';
      const a = corner(i, k), b = corner(i + 1, k);
      const c = corner(i, k + 1), d = corner(i + 1, k + 1);
      parts.rod(paint, a, c, 0.009);
      parts.rod(paint, c, d, 0.005);
      parts.rod(paint, a, d, 0.0045);
      parts.rod(paint, b, c, 0.0045);
    }
  }
  // Ladder, feeder trunk, two service decks and railings.
  for (const dx of [-0.018, 0.018]) parts.rod(metal, [x + dx, y, z], [x + dx, y + 1.1, z], 0.003);
  for (let j = 0; j < 34; j++) parts.box(graphite, [x, y + j * 0.032, z], [0.041, 0.004, 0.005]);
  parts.rod(graphite, [x, y, z - 0.027], [x, y + 1.1, z - 0.027], 0.009);
  for (const h of [0.66, 1.09]) {
    const r = h > 1 ? 0.104 : 0.14;
    parts.box(graphite, [x, y + h, z], [r * 2, 0.018, r * 2]);
    for (let i = 0; i < 4; i++) {
      const [a,b] = corners[i], [c,d] = corners[(i + 1) % 4];
      const end: XYZ = [x + a * r, y + h + 0.056, z + b * r];
      parts.rod(metal, [end[0], y + h, end[2]], end, 0.003);
      parts.rod(metal, end, [x + c * r, end[1], z + d * r], 0.003);
    }
  }
  for (const dir of [-1, 1]) {
    parts.box('#e7e6dc', [x + side * 0.088, y + 0.91, z + dir * 0.065], [0.035, 0.206, 0.052]);
    parts.box(metal, [x + side * 0.064, y + 0.92, z + dir * 0.065], [0.03, 0.16, 0.012]);
  }
  parts.rod(metal, [x,y + 1.08,z], [x,y + 1.29,z], 0.005);
  parts.rod('#cb2717', [x,y + 1.25,z], [x,y + 1.28,z], 0.014);
  const dish = relayPoint(side);
  parts.rod(graphite, [x,dish.y,z], [dish.x,dish.y,z], 0.024);
  buildDetailedDish(scene, dish, relayPoint(-side), 0.53, resources);
}

function lensStation(scene: THREE.Scene, parts: Fittings, resources: Disposable[]) {
  const x = 0.62, z = 1.59;
  const base = valleyHeight(x, z);
  const mast = new THREE.CylinderGeometry(0.024, 0.048, 1.065 - base, 24);
  const steel = new THREE.MeshStandardMaterial({ color: '#84919c', metalness: 0.68, roughness: 0.44 });
  const pole = new THREE.Mesh(mast, steel);
  pole.position.set(x, (1.065 + base) / 2, z);
  pole.castShadow = true;
  scene.add(pole);
  parts.box('#a7a7a0', [x, base + 0.012, z], [0.22, 0.1, 0.22]);
  parts.rod(graphite, [x,base + 0.06,z], [x,base + 0.081,z], 0.084);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    parts.box(metal, [x + 0.068 * Math.cos(a), base + 0.08, z + 0.068 * Math.sin(a)], [0.012,0.018,0.012]);
  }
  for (const h of [0.37, 0.68, 0.88, 0.95]) {
    parts.rod(graphite, [x,h,z], [x,h + 0.014,z], 0.052 - h * 0.018);
  }
  parts.box(metal, [x,0.937,z], [0.355,0.026,0.055]);
  const shell = new THREE.SphereGeometry(0.105, 48, 32);
  const enamel = new THREE.MeshPhysicalMaterial({
    color: '#e9efef', roughness: 0.39, metalness: 0.12, clearcoat: 0.36,
  });
  const seam = new THREE.TorusGeometry(0.105, 0.0025, 8, 60);
  for (const side of [-1, 1]) {
    const { source, feed } = railBeamAxis(side);
    const globe = new THREE.Mesh(shell, enamel);
    globe.position.copy(source);
    globe.castShadow = true;
    scene.add(globe);
    const joint = new THREE.Mesh(seam, steel);
    joint.rotation.x = Math.PI / 2;
    joint.position.copy(source);
    scene.add(joint);
    parts.rod(graphite, [source.x,0.947,z], [source.x,0.981,z], 0.032);
    parts.rod(metal, [x,0.866,z], [source.x,0.935,z], 0.008);
    parts.rod('#aa762e', feed.toArray(), feed.clone().lerp(source, 0.09).toArray(), 0.018);
    parts.rod(graphite, [x,0.94,z], feed.toArray(), 0.005);
    parts.rod(graphite, [x + side * 0.015,base + 0.09,z + 0.042], [x + side * 0.015,0.94,z + 0.028], 0.004);
  }
  resources.push(mast, steel, shell, enamel, seam);
}

export function buildStations(scene: THREE.Scene, resources: Disposable[]) {
  const hardware = new Fittings();
  for (const side of [-1, 1]) relay(scene, hardware, side, resources);
  lensStation(scene, hardware, resources);
  hardware.mount(scene, resources);
}
