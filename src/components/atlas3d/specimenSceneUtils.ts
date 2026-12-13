import * as THREE from 'three';
import {
  evaluateSpecimenGain3D,
  gainToHeatmapRgb,
  specimenGainToVisualRadius,
  type Specimen3DId,
} from './specimenPhysics';

export interface SpecimenSceneHandle {
  scene: THREE.Scene;
  updateVisuals: (
    activePartId: string,
    showPattern: boolean,
    wavePhase: number,
    dt: number,
  ) => void;
  dispose: () => void;
}

export interface PatternLayer {
  group: THREE.Group;
  shellMat: THREE.MeshStandardMaterial;
  ribMat: THREE.LineBasicMaterial;
  waveRings: THREE.Mesh[];
  waveRingMats: THREE.MeshBasicMaterial[];
  currentBloom: number;
}

export function createBenchGridTexture(
  bg = '#d7dadf',
  line = 'rgba(60, 74, 86, 0.14)',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(19, 63, 64, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createContactShadow(
  radius: number,
  opacity = 0.26,
): { mesh: THREE.Mesh; dispose: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, `rgba(18, 28, 36, ${opacity})`);
    grad.addColorStop(0.55, `rgba(18, 28, 36, ${opacity * 0.38})`);
    grad.addColorStop(1, 'rgba(18, 28, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.CircleGeometry(radius, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return {
    mesh,
    dispose: () => {
      tex.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}

export function addDaylightRig(scene: THREE.Scene, skyHex: string, fogDensity = 0.036): void {
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(skyHex, fogDensity);

  const hemi = new THREE.HemisphereLight('#f2f8ff', '#d8cbb8', 1.18);
  hemi.position.set(0, 9, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fff4e2', 1.68);
  key.position.set(4.8, 7.6, 5.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  key.shadow.camera.left = -5.5;
  key.shadow.camera.right = 5.5;
  key.shadow.camera.top = 5.5;
  key.shadow.camera.bottom = -4.5;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight('#c4e1ff', 0.72);
  rim.position.set(-4.2, 4.5, -5.0);
  scene.add(rim);
}

export function buildPatternLayer(
  id: Specimen3DId,
  radius: number,
  accentHex: string,
  disposables: Array<{ dispose: () => void }>,
  variant: 'primary' | 'secondary' = 'primary',
): PatternLayer {
  const highRes =
    id === 'parabolic-dish' ||
    id === 'offset-parabolic' ||
    id === 'reflectarray-transmitarray' ||
    id === 'phased-array' ||
    id === 'massive-mimo' ||
    id === 'ris-metasurface' ||
    id === 'slotted-waveguide' ||
    id === 'helical-axial';

  const latSteps = highRes ? 56 : 44;
  const lonSteps = highRes ? 76 : 60;
  const vertCount = (latSteps + 1) * (lonSteps + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  let ptr = 0;
  for (let i = 0; i <= latSteps; i++) {
    const theta = (i / latSteps) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let j = 0; j <= lonSteps; j++) {
      const phi = (j / lonSteps) * Math.PI * 2;
      const dx = sinT * Math.cos(phi);
      const dy = cosT;
      const dz = sinT * Math.sin(phi);
      const phys = evaluateSpecimenGain3D(id, dx, dy, dz, variant);
      const vis = specimenGainToVisualRadius(id, phys);
      const r = vis * radius;

      positions[ptr * 3] = dx * r;
      positions[ptr * 3 + 1] = dy * r;
      positions[ptr * 3 + 2] = dz * r;
      const [cr, cg, cb] = gainToHeatmapRgb(vis);
      colors[ptr * 3] = cr;
      colors[ptr * 3 + 1] = cg;
      colors[ptr * 3 + 2] = cb;
      ptr++;
    }
  }

  for (let i = 0; i < latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const a = i * (lonSteps + 1) + j;
      const b = a + lonSteps + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shellGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  // Iso-contour meridian & parallel wireframe ribs
  const ribCoords: number[] = [];
  const boost = 1.012;
  const samplePt = (theta: number, phi: number): [number, number, number] => {
    const sinT = Math.sin(theta);
    const dx = sinT * Math.cos(phi);
    const dy = Math.cos(theta);
    const dz = sinT * Math.sin(phi);
    const r =
      specimenGainToVisualRadius(id, evaluateSpecimenGain3D(id, dx, dy, dz, variant)) *
      radius *
      boost;
    return [dx * r, dy * r, dz * r];
  };

  const meridians = highRes ? 14 : 12;
  const segs = 56;
  for (let m = 0; m < meridians; m++) {
    const phi = (m / meridians) * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      const p0 = samplePt((s / segs) * Math.PI, phi);
      const p1 = samplePt(((s + 1) / segs) * Math.PI, phi);
      if (Math.hypot(p0[0], p0[1], p0[2]) > 0.02 || Math.hypot(p1[0], p1[1], p1[2]) > 0.02) {
        ribCoords.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
      }
    }
  }
  for (let p = 1; p < 10; p++) {
    const theta = (p / 10) * Math.PI;
    for (let s = 0; s < segs; s++) {
      const p0 = samplePt(theta, (s / segs) * Math.PI * 2);
      const p1 = samplePt(theta, ((s + 1) / segs) * Math.PI * 2);
      if (Math.hypot(p0[0], p0[1], p0[2]) > 0.02 || Math.hypot(p1[0], p1[1], p1[2]) > 0.02) {
        ribCoords.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
      }
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribCoords, 3));

  const shellMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    roughness: 0.28,
    metalness: 0.08,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ribMat = new THREE.LineBasicMaterial({
    color: '#103438',
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const group = new THREE.Group();
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.renderOrder = 4;
  group.add(shell);

  const ribs = new THREE.LineSegments(ribGeo, ribMat);
  ribs.renderOrder = 5;
  group.add(ribs);

  const ringGeo = new THREE.TorusGeometry(0.42, 0.012, 8, 44);
  const waveRings: THREE.Mesh[] = [];
  const waveRingMats: THREE.MeshBasicMaterial[] = [];
  for (let k = 0; k < 2; k++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.renderOrder = 5;
    group.add(ring);
    waveRings.push(ring);
    waveRingMats.push(rMat);
    disposables.push(rMat);
  }

  disposables.push(shellGeo, ribGeo, shellMat, ribMat, ringGeo);
  return {
    group,
    shellMat,
    ribMat,
    waveRings,
    waveRingMats,
    currentBloom: 1,
  };
}

/**
 * Helper to create a clean 3D pyramidal horn mesh pointing along +Z
 * with throat at z = 0 (wt x ht) and aperture at z = length (wa x ha).
 */
export function buildFlaredHornGeometry(
  wt: number,
  ht: number,
  wa: number,
  ha: number,
  length: number,
): THREE.BufferGeometry {
  const hw0 = wt * 0.5;
  const hh0 = ht * 0.5;
  const hw1 = wa * 0.5;
  const hh1 = ha * 0.5;
  const positions = new Float32Array([
    // Top face
    -hw0, hh0, 0, hw0, hh0, 0, hw1, hh1, length, -hw1, hh1, length,
    // Bottom face
    -hw0, -hh0, 0, -hw1, -hh1, length, hw1, -hh1, length, hw0, -hh0, 0,
    // Left face
    -hw0, -hh0, 0, -hw0, hh0, 0, -hw1, hh1, length, -hw1, -hh1, length,
    // Right face
    hw0, -hh0, 0, hw1, -hh1, length, hw1, hh1, length, hw0, hh0, 0,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
