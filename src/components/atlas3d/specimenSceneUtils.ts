import { createPatternMaterial } from './atlasStudio';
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

export function createBenchGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Satin warm-slate precision anti-static RF metrology mat (lighter, cleaner, editorial studio grade)
    const grad = ctx.createRadialGradient(512, 480, 60, 512, 512, 740);
    grad.addColorStop(0, '#607582');
    grad.addColorStop(0.62, '#516673');
    grad.addColorStop(1, '#3f525e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle elastomer stipple micro-grain
    let seed = 6217;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 6500; i++) {
      const x = rand() * 1024;
      const y = rand() * 1024;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? 'rgba(235, 244, 248, 0.045)' : 'rgba(18, 28, 36, 0.055)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Fine 1 cm sub-grid
    ctx.strokeStyle = 'rgba(210, 232, 240, 0.085)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 1024; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }

    // Major 5 cm metrology grid + subtle calibration crosshairs
    ctx.strokeStyle = 'rgba(218, 238, 245, 0.19)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 1024; i += 160) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }

    // Precision millimeter calibration ruler ticks along bottom edge
    ctx.strokeStyle = 'rgba(244, 224, 174, 0.34)';
    ctx.lineWidth = 1.5;
    for (let x = 32; x < 1024; x += 16) {
      const major = x % 160 === 0;
      const mid = x % 80 === 0;
      ctx.beginPath();
      ctx.moveTo(x, 1012);
      ctx.lineTo(x, 1012 - (major ? 22 : mid ? 14 : 8));
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.6);
  tex.anisotropy = 4;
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

export { addDaylightRig } from './atlasStudio';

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

  const latSteps = highRes ? 96 : 64;
  const lonSteps = highRes ? 144 : 96;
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
      colors[ptr * 3] = cr ** 2.2;
      colors[ptr * 3 + 1] = cg ** 2.2;
      colors[ptr * 3 + 2] = cb ** 2.2;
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
  const boost = 1.002;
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
  const segs = highRes ? 144 : 96;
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

  const shellMat = createPatternMaterial(accentHex);

  const ribMat = new THREE.LineBasicMaterial({
    color: '#e6fdff',
    transparent: true,
    opacity: 0.48,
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
