import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { railTop, trackZ, valleyHeight, valleyRoadY } from '../propagationGeometry';
import type { Disposable } from '../propagationProps';
import { Fittings } from './hardware';

const steel = '#73808d';
const charcoal = '#293339';
const spacing = 1.35;

function viaduct(scene: THREE.Group, resources: Disposable[]) {
  const detail = new Fittings();
  const concrete = new THREE.MeshStandardMaterial({ color: '#b9b6a9', roughness: 0.89 });
  const pier = new RoundedBoxGeometry(0.153, 1, 0.27, 3, 0.061);
  const deck = new RoundedBoxGeometry(spacing - 0.012, 0.059, 0.456, 2, 0.009);
  const girder = new RoundedBoxGeometry(spacing - 0.016, 0.095, 0.322, 2, 0.024);
  const cap = new RoundedBoxGeometry(0.248, 0.062, 0.372, 2, 0.018);
  const solid = (geo: THREE.BufferGeometry, x: number, y: number) => {
    const mesh = new THREE.Mesh(geo, concrete);
    mesh.position.set(x, y, trackZ);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const posts = 21;
  const length = (posts - 1) * spacing;
  for (let i = 0; i < posts; i++) {
    const x = (i - 10) * spacing;
    // Offset the bridge supports so the road passes through an open span.
    const px = x + spacing * 0.5;
    const footing = valleyHeight(px, trackZ) - 0.055;
    solid(pier, px, (0.432 + footing) / 2).scale.y = 0.432 - footing;
    solid(cap, px, 0.434);
    for (const dir of [-1, 1]) {
      detail.box(charcoal, [px, 0.478, trackZ + dir * 0.111], [0.165,0.026,0.066]);
    }
    if (i < posts - 1) {
      solid(girder, px + spacing / 2, 0.537);
      solid(deck, px + spacing / 2, 0.585);
    }
    const z = trackZ - 0.201;
    detail.box(steel, [px,0.81,z], [0.019,0.43,0.018]);
    detail.box('#404d56', [px,0.641,z], [0.044,0.07,0.045]);
    detail.rod(steel, [px,1.01,z], [px,0.927,trackZ + 0.042], 0.005);
    detail.rod(steel, [px,0.883,z], [px,0.944,trackZ - 0.01], 0.0045);
    detail.rod(charcoal, [px,0.964,trackZ], [px,0.892,trackZ], 0.003);
    if (i < posts - 1) {
      for (let j = 0; j < 8; j++) {
        const h = (t: number) => 0.963 - 0.032 * Math.sin(t * Math.PI);
        const t = j / 8;
        const at = px + spacing * t;
        detail.rod(charcoal, [at,h(t),trackZ], [at + spacing / 8,h(t + 0.125),trackZ], 0.0022);
        if (j % 2) detail.rod(steel, [at,0.892,trackZ], [at,h(t),trackZ], 0.0015);
      }
    }
  }
  const center = spacing / 2;
  detail.box('#8f8c82', [center,0.619,trackZ], [length,0.011,0.181]);
  detail.box(charcoal, [center,0.891,trackZ], [length,0.003,0.003]);
  for (const side of [-1,1]) {
    const z = trackZ + side * 0.219;
    detail.box('#959895', [center,0.631,z], [length,0.042,0.023]);
    detail.box(steel, [center,0.669,z], [length,0.006,0.007]);
    detail.box('#514f48', [center,railTop - 0.006,trackZ + side * 0.036], [length,0.012,0.009]);
    detail.box('#a0a4a5', [center,railTop,trackZ + side * 0.036], [length,0.003,0.011]);
    for (let i = 0; i < 200; i++) {
      detail.box(steel, [center - length / 2 + i * spacing / 10,0.655,z], [0.005,0.033,0.006]);
    }
    // Short stretches of crash barrier on the flat valley road.
    detail.box(steel, [side * 0.214,valleyRoadY + 0.038,0], [0.009,0.016,15]);
    for (let i = -32; i <= 32; i++) {
      detail.box('#535e61', [side * 0.214,0.031,i * 0.23], [0.006,0.052,0.008]);
    }
  }
  detail.mount(scene, resources);
  resources.push(concrete, pier, deck, girder, cap);
}

function livery(cab: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#eef2f4';
  c.fillRect(0,0,1536,256);
  c.fillStyle = '#364250';
  c.fillRect(0,220,1536,36);
  c.fillStyle = '#b01722';
  c.beginPath();
  c.moveTo(0,158);
  c.lineTo(956,158);
  c.bezierCurveTo(1190,158,1190,cab ? 102 : 158,1536,cab ? 122 : 158);
  c.lineTo(1536,cab ? 123 : 177);
  c.bezierCurveTo(1190,cab ? 118 : 177,1190,177,956,177);
  c.lineTo(0,177);
  c.fill();
  c.fillStyle = '#c99351';
  c.fillRect(0,180,cab ? 902 : 1536,3);
  const end = cab ? 918 : 1536;
  c.fillStyle = '#23303b';
  c.fillRect(0,77,end,63);
  const glazing = c.createLinearGradient(0,78,0,137);
  glazing.addColorStop(0,'#647a87');
  glazing.addColorStop(0.42,'#223b4b');
  glazing.addColorStop(1,'#09111e');
  for (let i=0; i < (cab ? 6 : 10); i++) {
    c.fillStyle = glazing;
    c.beginPath();
    c.roundRect(184 + i * 118,82,96,52,9);
    c.fill();
  }
  for (const dx of cab ? [32, 920] : [32, 1394]) {
    c.fillStyle = '#e1e6e6';
    c.strokeStyle = '#687481';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(dx,57,104,161,9);
    c.fill();
    c.stroke();
    c.fillStyle = glazing;
    c.fillRect(dx + 17,78,70,63);
    c.fillStyle = '#b01722';
    c.fillRect(dx + 1,158,102,19);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Sweep a rounded rectangular cross section down the car. The nose, visor
// and lights all use the same longitudinal profile to avoid a conical tip.
function carShell(cab: boolean, resources: Disposable[]) {
  const half = cab ? 0.778 : 0.63;
  const point = (t: number, a: number, offset = 0) => {
    const u = cab ? Math.max(0, (t - 0.645) / 0.355) : 0;
    const drop = THREE.MathUtils.smootherstep(u, 0, 1);
    const round = Math.sqrt(Math.max(0, 1 - u ** 6));
    const profile = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.54 + 0.46 * drop);
    const height = (0.084 - 0.047 * drop) * round + offset;
    const width = (0.084 - 0.024 * drop) * round + offset;
    return new THREE.Vector3((t * 2 - 1) * half,
      0.111 - 0.036 * drop + height * profile(Math.cos(a)),
      width * profile(Math.sin(a)));
  };
  function surface(windshield: boolean) {
    const geo = new THREE.BufferGeometry();
    const verts: number[] = [], uvs: number[] = [], faces: number[] = [];
    const n = windshield ? 20 : cab ? 76 : 2;
    const m = 40;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) {
        const w = i / n, v = j / m;
        const a = windshield ? (v - 0.5) * (2.86 - 1.32 * w) : v * 2 * Math.PI;
        const t = windshield ? 0.687 + 0.163 * w - 0.027 * (2 * v - 1) ** 2 : w;
        const p = point(t, a, windshield ? 0.0018 : 0);
        verts.push(p.x, p.y, p.z);
        uvs.push(t, 0.5 + (p.y - 0.111) / 0.168);
        const k = i * (m + 1) + j;
        if (i < n && j < m) faces.push(k,k + 1,k + m + 1,k + 1,k + m + 2,k + m + 1);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    resources.push(geo);
    return geo;
  }
  const map = livery(cab);
  const paint = new THREE.MeshStandardMaterial({ map, metalness: 0.22, roughness: 0.29 });
  const car = new THREE.Mesh(surface(false), paint);
  car.castShadow = true;
  resources.push(map, paint);
  if (cab) {
    const glass = new THREE.MeshStandardMaterial({ color: '#0a1e30', metalness: 0.48, roughness: 0.15 });
    car.add(new THREE.Mesh(surface(true), glass));
    const lampGeo = new THREE.SphereGeometry(0.008, 12, 8);
    const lamps = new THREE.MeshBasicMaterial({ color: '#fffcdd' });
    for (const side of [-1,1]) {
      const lamp = new THREE.Mesh(lampGeo, lamps);
      lamp.position.copy(point(0.91, side * 0.84, 0.001));
      lamp.scale.set(2,0.6,1);
      lamp.rotation.z = -0.35;
      car.add(lamp);
    }
    resources.push(glass, lampGeo, lamps);
  }
  return car;
}

function rollingStock(resources: Disposable[]) {
  const consist = new THREE.Group();
  const cab = carShell(true, resources);
  const carriage = carShell(false, resources);
  const detail = new Fittings();
  for (const side of [-1,1]) {
    const end = cab.clone();
    end.position.x = side * 2.073;
    end.rotation.y = side < 0 ? Math.PI : 0;
    consist.add(end);
    const middle = carriage.clone();
    middle.position.x = side * 0.647;
    consist.add(middle);
    for (const x of [end.position.x, middle.position.x]) {
      detail.box(charcoal, [x,0.038,0], [0.96,0.043,0.142]);
      detail.box('#b4bfc3', [x,0.196,0], [0.315,0.014,0.112]);
      for (let k = 0; k < 10; k++) {
        detail.box('#6f7c83', [x + k * 0.017 - 0.076,0.204,0], [0.009,0.003,0.076]);
      }
      for (const dx of [-0.4,0.4]) {
        detail.box('#141c23', [x + dx,0.021,0], [0.187,0.041,0.13]);
      }
    }
  }
  for (const x of [-1.286,0,1.286]) {
    detail.box('#263342', [x,0.109,0], [0.056,0.147,0.15]);
  }
  detail.rod(charcoal, [-0.42,0.194,0], [-0.49,0.226,0], 0.004);
  detail.rod(charcoal, [-0.49,0.226,0], [-0.39,0.253,0], 0.003);
  detail.box(charcoal, [-0.39,0.253,0], [0.008,0.005,0.069]);
  detail.mount(consist, resources);
  return consist;
}

export function buildRailway(scene: THREE.Group, resources: Disposable[]) {
  viaduct(scene, resources);
  const train = rollingStock(resources);
  const trains = [train, train.clone(), train.clone()];
  for (const consist of trains) {
    scene.add(consist);
    if (consist !== train) consist.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) resources.push(obj);
    });
  }
  // A procession moving in one direction. Recycle only beyond the scene
  // centre so the visible cars never reverse when the wave phase wraps.
  let distance = 0;
  return (dt: number) => {
    distance = (distance + dt * 0.89) % 8.8;
    trains.forEach((consist, i) => {
      consist.position.set((distance + 8.8 * i + 11.8) % 26.4 - 13.2, railTop, trackZ);
    });
  };
}
