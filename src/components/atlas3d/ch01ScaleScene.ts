import * as THREE from 'three';
import {
  CH01_ANTENNA_SPECS,
  VHF_DIPOLE_YAW_RAD,
  evaluateAntennaGain3D,
  gainToHeatmapRgb,
  gainToVisualRadius,
  type Ch01AntennaId,
  type Ch01AntennaSpec,
} from './ch01ScalePhysics';

export interface AntennaPatternRig {
  id: Ch01AntennaId;
  root: THREE.Group;
  shellMesh: THREE.Mesh;
  shellMat: THREE.MeshStandardMaterial;
  ribLines: THREE.LineSegments;
  ribMat: THREE.LineBasicMaterial;
  boresightLine: THREE.Line;
  boresightMat: THREE.LineBasicMaterial;
  waveRings: THREE.Mesh[];
  waveRingMats: THREE.MeshBasicMaterial[];
  baseHalo: THREE.Mesh;
  baseHaloMat: THREE.MeshBasicMaterial;
  currentBloom: number;
}

export interface Ch01ScaleSceneHandle {
  scene: THREE.Scene;
  rigs: Record<Ch01AntennaId, AntennaPatternRig>;
  interactables: THREE.Object3D[];
  beaconMat: THREE.MeshStandardMaterial;
  updateVisuals: (
    targetBlooms: Record<Ch01AntennaId, number>,
    activeId: Ch01AntennaId | null,
    hoveredId: Ch01AntennaId | null,
    wavePhase: number,
    dt: number,
  ) => void;
  dispose: () => void;
}

function createLabDeskTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5f6870';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle laboratory stone-laminate micro-speckle
    for (let i = 0; i < 4200; i++) {
      const x = (i * 197) % 512;
      const y = (i * 353) % 512;
      const v = (i % 7) - 3;
      ctx.fillStyle = v > 0 ? 'rgba(255,255,255,0.035)' : 'rgba(18,24,30,0.045)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle brushed horizontal sheen streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.022)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 512; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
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

function createEsdMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c9cdd0';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(85, 96, 106, 0.16)';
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
    // Subtle ESD corner mark
    ctx.fillStyle = 'rgba(70, 82, 92, 0.35)';
    ctx.font = '600 18px monospace';
    ctx.fillText('ESD SAFE · RF BENCH', 24, 484);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCaliperScaleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d8dde2';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#22282e';
    for (let i = 0; i <= 60; i++) {
      const x = 18 + i * 7.8;
      const isMajor = i % 10 === 0;
      const isMid = i % 5 === 0;
      const h = isMajor ? 28 : isMid ? 20 : 12;
      ctx.fillRect(x, 6, isMajor ? 2 : 1, h);
      if (isMajor) {
        ctx.font = '700 16px monospace';
        ctx.fillText(String(i), x - 4, 52);
      }
    }
    ctx.font = '600 13px monospace';
    ctx.fillStyle = '#47515a';
    ctx.fillText('STAINLESS HARDENED · mm', 18, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCaliperLcdTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Classic greenish-grey reflective LCD screen
    ctx.fillStyle = '#aeb9a8';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#6f7c6a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#182118';
    ctx.font = '700 58px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('10.0', 206, 84);
    ctx.font = '700 22px monospace';
    ctx.fillText('mm', 242, 84);
    ctx.textAlign = 'left';
    ctx.font = '600 15px monospace';
    ctx.fillText('AiP 4×4', 18, 30);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftShadowDisc(radius: number, opacity = 0.28): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, `rgba(18, 28, 36, ${opacity})`);
    grad.addColorStop(0.55, `rgba(18, 28, 36, ${opacity * 0.42})`);
    grad.addColorStop(1, 'rgba(18, 28, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.CircleGeometry(radius, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Builds the deformed 3D radiation pattern surface mesh + wireframe latitude/longitude
 * contour ribs directly from evaluateAntennaGain3D().
 */
function buildVolumetricPatternGeometries(spec: Ch01AntennaSpec): {
  shellGeo: THREE.BufferGeometry;
  ribsGeo: THREE.BufferGeometry;
} {
  const latSteps = spec.id === 'mmwave-aip' ? 56 : 44;
  const lonSteps = spec.id === 'mmwave-aip' ? 76 : 64;
  const vertCount = (latSteps + 1) * (lonSteps + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const radius = spec.lobeRadius;

  let ptr = 0;
  for (let i = 0; i <= latSteps; i++) {
    const v = i / latSteps;
    const theta = v * Math.PI; // 0 (+Y) to PI (-Y)
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let j = 0; j <= lonSteps; j++) {
      const u = j / lonSteps;
      const phi = u * Math.PI * 2;
      const dx = sinT * Math.cos(phi);
      const dy = cosT;
      const dz = sinT * Math.sin(phi);

      const physGain = evaluateAntennaGain3D(spec.id, dx, dy, dz);
      const visGain = gainToVisualRadius(spec.id, physGain);
      const r = visGain * radius;

      positions[ptr * 3] = dx * r;
      positions[ptr * 3 + 1] = dy * r;
      positions[ptr * 3 + 2] = dz * r;

      const [cr, cg, cb] = gainToHeatmapRgb(visGain);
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
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shellGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  // Build crisp 3D iso-contour ribs (meridians & parallels) floating 1.2% outside shell
  const ribCoords: number[] = [];
  const ribBoost = 1.012;
  const samplePt = (theta: number, phi: number): [number, number, number] => {
    const sinT = Math.sin(theta);
    const dx = sinT * Math.cos(phi);
    const dy = Math.cos(theta);
    const dz = sinT * Math.sin(phi);
    const r = gainToVisualRadius(spec.id, evaluateAntennaGain3D(spec.id, dx, dy, dz)) * radius * ribBoost;
    return [dx * r, dy * r, dz * r];
  };

  // Meridians
  const meridianCount = spec.id === 'mmwave-aip' ? 16 : 12;
  const segsPerCurve = 60;
  for (let m = 0; m < meridianCount; m++) {
    const phi = (m / meridianCount) * Math.PI * 2;
    for (let s = 0; s < segsPerCurve; s++) {
      const t0 = (s / segsPerCurve) * Math.PI;
      const t1 = ((s + 1) / segsPerCurve) * Math.PI;
      const p0 = samplePt(t0, phi);
      const p1 = samplePt(t1, phi);
      if (Math.hypot(p0[0], p0[1], p0[2]) > 0.02 || Math.hypot(p1[0], p1[1], p1[2]) > 0.02) {
        ribCoords.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
      }
    }
  }

  // Parallels
  const parallelCount = 9;
  for (let p = 1; p < parallelCount; p++) {
    const theta = (p / parallelCount) * Math.PI;
    for (let s = 0; s < segsPerCurve; s++) {
      const phi0 = (s / segsPerCurve) * Math.PI * 2;
      const phi1 = ((s + 1) / segsPerCurve) * Math.PI * 2;
      const p0 = samplePt(theta, phi0);
      const p1 = samplePt(theta, phi1);
      if (Math.hypot(p0[0], p0[1], p0[2]) > 0.02 || Math.hypot(p1[0], p1[1], p1[2]) > 0.02) {
        ribCoords.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
      }
    }
  }

  const ribsGeo = new THREE.BufferGeometry();
  ribsGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribCoords, 3));

  return { shellGeo, ribsGeo };
}

/**
 * Builds the red-and-white lattice AM Broadcast Tower outside the window.
 */
function buildAmLatticeTower(
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; beaconMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.position.set(-0.38, -0.58, -3.75);

  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b7b3a8', roughness: 0.9, metalness: 0.04 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.25, metalness: 0.08 });
  const redSteelMat = new THREE.MeshStandardMaterial({ color: '#c83e2b', roughness: 0.44, metalness: 0.32 });
  const whiteSteelMat = new THREE.MeshStandardMaterial({ color: '#c8d1d9', roughness: 0.36, metalness: 0.45 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#ff4f38',
    emissive: '#ff3a1f',
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  disposables.push(concreteMat, ceramicMat, redSteelMat, whiteSteelMat, beaconMat);

  // Foundation plinth + ceramic base insulator cone (true AM monopole insulated feed!)
  const plinthGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.24, 8);
  const plinth = new THREE.Mesh(plinthGeo, concreteMat);
  plinth.position.y = 0.12;
  group.add(plinth);

  const insulatorGeo = new THREE.CylinderGeometry(0.11, 0.2, 0.18, 16);
  const insulator = new THREE.Mesh(insulatorGeo, ceramicMat);
  insulator.position.y = 0.31;
  group.add(insulator);
  disposables.push(plinthGeo, insulatorGeo);

  // 7 alternating red/white lattice tower bays climbing from y=0.38 to y=4.35
  const bays = 7;
  const totalH = 3.96;
  const bayH = totalH / bays;
  const baseHalfW = 0.34;
  const topHalfW = 0.095;

  const legGeo = new THREE.CylinderGeometry(0.017, 0.019, 1, 6);
  const braceGeo = new THREE.CylinderGeometry(0.009, 0.009, 1, 5);
  disposables.push(legGeo, braceGeo);

  const up = new THREE.Vector3(0, 1, 0);
  const addStrut = (p0: THREE.Vector3, p1: THREE.Vector3, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.addVectors(p0, p1).multiplyScalar(0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    group.add(mesh);
  };

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  for (let b = 0; b < bays; b++) {
    const y0 = 0.38 + b * bayH;
    const y1 = y0 + bayH;
    const w0 = THREE.MathUtils.lerp(baseHalfW, topHalfW, b / bays);
    const w1 = THREE.MathUtils.lerp(baseHalfW, topHalfW, (b + 1) / bays);
    const mat = b % 2 === 0 ? redSteelMat : whiteSteelMat;

    const botPts = corners.map(([cx, cz]) => new THREE.Vector3(cx * w0, y0, cz * w0));
    const topPts = corners.map(([cx, cz]) => new THREE.Vector3(cx * w1, y1, cz * w1));

    for (let c = 0; c < 4; c++) {
      const next = (c + 1) % 4;
      // 4 vertical tapered corner legs
      addStrut(botPts[c], topPts[c], legGeo, mat);
      // Top horizontal collar
      addStrut(topPts[c], topPts[next], braceGeo, mat);
      // X-bracing diagonals on all 4 faces
      addStrut(botPts[c], topPts[next], braceGeo, mat);
      addStrut(botPts[next], topPts[c], braceGeo, mat);
    }
  }

  // Top capacitance hat & aviation beacon spire
  const spireGeo = new THREE.CylinderGeometry(0.008, 0.018, 0.42, 8);
  const spire = new THREE.Mesh(spireGeo, redSteelMat);
  spire.position.y = 4.55;
  group.add(spire);

  const hatRingGeo = new THREE.TorusGeometry(0.16, 0.01, 8, 24);
  hatRingGeo.rotateX(Math.PI / 2);
  const hatRing = new THREE.Mesh(hatRingGeo, whiteSteelMat);
  hatRing.position.y = 4.35;
  group.add(hatRing);

  const beaconGeo = new THREE.SphereGeometry(0.048, 14, 14);
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = 4.78;
  group.add(beacon);
  disposables.push(spireGeo, hatRingGeo, beaconGeo);

  return { group, beaconMat };
}

/**
 * Builds the horizontal VHF half-wave copper/aluminum tube dipole with central
 * CNC balun junction block, acrylic lab supports, and curved coaxial cable.
 */
function buildVhfDipoleAssembly(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-1.85, 0.02, 0.28);
  group.rotation.y = VHF_DIPOLE_YAW_RAD;

  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: '#d9dfe4',
    roughness: 0.28,
    metalness: 0.88,
  });
  const warmCopperTubeMat = new THREE.MeshStandardMaterial({
    color: '#cf8c5c',
    roughness: 0.26,
    metalness: 0.86,
  });
  const ptfeWhiteMat = new THREE.MeshStandardMaterial({
    color: '#f2f1ec',
    roughness: 0.55,
    metalness: 0.04,
  });
  const acrylicStandMat = new THREE.MeshStandardMaterial({
    color: '#dce4ea',
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.72,
  });
  const coaxBlackMat = new THREE.MeshStandardMaterial({
    color: '#252a30',
    roughness: 0.78,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d5a846',
    roughness: 0.24,
    metalness: 0.92,
  });
  disposables.push(
    brushedAlumMat,
    warmCopperTubeMat,
    ptfeWhiteMat,
    acrylicStandMat,
    coaxBlackMat,
    brassMat,
  );

  const rodY = 0.36;

  // Central CNC aluminum balun junction box
  const balunGeo = new THREE.BoxGeometry(0.24, 0.16, 0.16);
  const balun = new THREE.Mesh(balunGeo, brushedAlumMat);
  balun.position.set(0, rodY, 0);
  balun.castShadow = true;
  group.add(balun);

  // Beveled top cap + 4 stainless corner fasteners
  const capGeo = new THREE.BoxGeometry(0.25, 0.025, 0.17);
  const cap = new THREE.Mesh(capGeo, brushedAlumMat);
  cap.position.set(0, rodY + 0.088, 0);
  group.add(cap);

  const screwGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10);
  for (const sx of [-0.095, 0.095]) {
    for (const sz of [-0.058, 0.058]) {
      const screw = new THREE.Mesh(screwGeo, brassMat);
      screw.position.set(sx, rodY + 0.104, sz);
      group.add(screw);
    }
  }

  // Insulating PTFE collars at feed gap
  const collarGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.06, 16);
  collarGeo.rotateZ(Math.PI / 2);
  for (const dir of [-1, 1]) {
    const collar = new THREE.Mesh(collarGeo, ptfeWhiteMat);
    collar.position.set(dir * 0.145, rodY, 0);
    group.add(collar);
  }

  // Twin copper/metal half-wave dipole radiator arms (λ/4 each side)
  const armLen = 0.86;
  const armGeo = new THREE.CylinderGeometry(0.026, 0.026, armLen, 18);
  armGeo.rotateZ(Math.PI / 2);
  const endCapGeo = new THREE.SphereGeometry(0.027, 14, 12);
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, warmCopperTubeMat);
    arm.position.set(dir * (0.175 + armLen * 0.5), rodY, 0);
    arm.castShadow = true;
    group.add(arm);

    const tip = new THREE.Mesh(endCapGeo, brushedAlumMat);
    tip.position.set(dir * (0.175 + armLen), rodY, 0);
    group.add(tip);
  }

  // Twin translucent acrylic desk cradle stands grounding the dipole cleanly on the ESD mat
  const standFootGeo = new THREE.BoxGeometry(0.11, 0.022, 0.18);
  const standPostGeo = new THREE.BoxGeometry(0.036, rodY - 0.03, 0.085);
  for (const sx of [-0.52, 0.52]) {
    const foot = new THREE.Mesh(standFootGeo, acrylicStandMat);
    foot.position.set(sx, 0.011, 0);
    group.add(foot);
    const post = new THREE.Mesh(standPostGeo, acrylicStandMat);
    post.position.set(sx, (rodY - 0.03) * 0.5 + 0.02, 0);
    group.add(post);
  }

  // N-type coaxial feed connector on front/bottom of balun + curved RG-58 coaxial cable
  const nConnGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.075, 14);
  nConnGeo.rotateX(Math.PI / 2);
  const nConn = new THREE.Mesh(nConnGeo, brassMat);
  nConn.position.set(0, rodY - 0.015, 0.11);
  group.add(nConn);

  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, rodY - 0.015, 0.14),
    new THREE.Vector3(0.02, rodY - 0.09, 0.32),
    new THREE.Vector3(0.12, 0.045, 0.52),
    new THREE.Vector3(-0.22, 0.024, 0.78),
    new THREE.Vector3(-0.68, 0.024, 0.92),
  ]);
  const coaxGeo = new THREE.TubeGeometry(coaxCurve, 28, 0.017, 10, false);
  const coax = new THREE.Mesh(coaxGeo, coaxBlackMat);
  coax.castShadow = true;
  group.add(coax);

  const shadow = createSoftShadowDisc(0.88, 0.24);
  shadow.position.set(0, 0.004, 0.06);
  group.add(shadow);

  disposables.push(
    balunGeo,
    capGeo,
    screwGeo,
    collarGeo,
    armGeo,
    endCapGeo,
    standFootGeo,
    standPostGeo,
    nConnGeo,
    coaxGeo,
  );
  return group;
}

/**
 * Builds the upright 3.5 GHz FR-4 copper microstrip patch antenna seated in a
 * laboratory fixture on the cobalt-blue silicone mat, facing +Z.
 */
function buildUhfPatchAssembly(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0.42, 0.02, 0.14);

  const fr4Mat = new THREE.MeshStandardMaterial({
    color: '#c9b372',
    roughness: 0.62,
    metalness: 0.08,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#d47c44',
    roughness: 0.22,
    metalness: 0.9,
  });
  const darkClampMat = new THREE.MeshStandardMaterial({
    color: '#2e363f',
    roughness: 0.72,
    metalness: 0.14,
  });
  const goldSmaMat = new THREE.MeshStandardMaterial({
    color: '#e0b342',
    roughness: 0.2,
    metalness: 0.94,
  });
  const pigtailMat = new THREE.MeshStandardMaterial({
    color: '#244b7a',
    roughness: 0.5,
    metalness: 0.12,
  });
  disposables.push(fr4Mat, copperMat, darkClampMat, goldSmaMat, pigtailMat);

  // Dark slate laboratory upright PCB cradle base grounded on the blue silicone mat
  const cradleBaseGeo = new THREE.BoxGeometry(0.96, 0.05, 0.24);
  const cradleBase = new THREE.Mesh(cradleBaseGeo, darkClampMat);
  cradleBase.position.set(0, 0.025, 0);
  cradleBase.castShadow = true;
  group.add(cradleBase);

  const cradleLipGeo = new THREE.BoxGeometry(0.94, 0.08, 0.036);
  for (const lz of [-0.055, 0.055]) {
    const lip = new THREE.Mesh(cradleLipGeo, darkClampMat);
    lip.position.set(0, 0.08, lz);
    group.add(lip);
  }

  // Upright FR-4 dielectric substrate (centered at y = 0.54)
  const subSize = 0.88;
  const subThick = 0.052;
  const subY = 0.54;
  const subGeo = new THREE.BoxGeometry(subSize, subSize, subThick);
  const substrate = new THREE.Mesh(subGeo, fr4Mat);
  substrate.position.set(0, subY, 0);
  substrate.castShadow = true;
  group.add(substrate);

  // Back full copper ground plane (-Z face)
  const gndGeo = new THREE.BoxGeometry(subSize - 0.02, subSize - 0.02, 0.008);
  const gnd = new THREE.Mesh(gndGeo, copperMat);
  gnd.position.set(0, subY, -(subThick * 0.5 + 0.004));
  group.add(gnd);

  // Front outer copper guard frame (+Z face, matching the Ch01 photo's etched patch board!)
  const frameZ = subThick * 0.5 + 0.005;
  const frameBarH = new THREE.BoxGeometry(0.76, 0.042, 0.009);
  const frameBarV = new THREE.BoxGeometry(0.042, 0.76, 0.009);
  for (const fy of [-0.36, 0.36]) {
    const bar = new THREE.Mesh(frameBarH, copperMat);
    bar.position.set(0, subY + fy, frameZ);
    group.add(bar);
  }
  for (const fx of [-0.36, 0.36]) {
    const bar = new THREE.Mesh(frameBarV, copperMat);
    bar.position.set(fx, subY, frameZ);
    group.add(bar);
  }

  // Central square resonant copper radiating patch (+Z face)
  const patchGeo = new THREE.BoxGeometry(0.46, 0.46, 0.011);
  const patch = new THREE.Mesh(patchGeo, copperMat);
  patch.position.set(0, subY + 0.02, frameZ + 0.001);
  group.add(patch);

  // Quarter-wave impedance-matching microstrip feedline down to bottom edge
  const feedGeo = new THREE.BoxGeometry(0.048, 0.28, 0.011);
  const feed = new THREE.Mesh(feedGeo, copperMat);
  feed.position.set(0, subY - 0.27, frameZ + 0.001);
  group.add(feed);

  // Gold SMA edge-launch connector on right-bottom side + semi-rigid coax curve
  const smaBodyGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.09, 14);
  smaBodyGeo.rotateZ(Math.PI / 2);
  const sma = new THREE.Mesh(smaBodyGeo, goldSmaMat);
  sma.position.set(0.48, subY - 0.3, 0.01);
  group.add(sma);

  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.52, subY - 0.3, 0.01),
    new THREE.Vector3(0.64, subY - 0.36, 0.14),
    new THREE.Vector3(0.68, 0.032, 0.36),
    new THREE.Vector3(0.42, 0.024, 0.58),
  ]);
  const pigtailGeo = new THREE.TubeGeometry(coaxCurve, 22, 0.012, 8, false);
  const pigtail = new THREE.Mesh(pigtailGeo, pigtailMat);
  group.add(pigtail);

  const shadow = createSoftShadowDisc(0.62, 0.25);
  shadow.position.set(0, 0.004, 0.03);
  group.add(shadow);

  disposables.push(
    cradleBaseGeo,
    cradleLipGeo,
    subGeo,
    gndGeo,
    frameBarH,
    frameBarV,
    patchGeo,
    feedGeo,
    smaBodyGeo,
    pigtailGeo,
  );
  return group;
}

/**
 * Builds the 28/77 GHz 4×4 Gold mmWave AiP chip gripped vertically between the
 * stainless steel jaws of a Digital Vernier Caliper on the right side of the bench.
 */
function buildMmwaveCaliperAssembly(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.position.set(1.92, 0.02, 0.42);

  const scaleTex = createCaliperScaleTexture();
  const lcdTex = createCaliperLcdTexture();
  disposables.push(scaleTex, lcdTex);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#d2d8de',
    roughness: 0.25,
    metalness: 0.88,
  });
  const scaleBeamMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: scaleTex,
    roughness: 0.32,
    metalness: 0.65,
  });
  const caliperHousingMat = new THREE.MeshStandardMaterial({
    color: '#23282f',
    roughness: 0.72,
    metalness: 0.12,
  });
  const lcdFaceMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: lcdTex,
    roughness: 0.2,
    metalness: 0.05,
  });
  const aipSubstrateMat = new THREE.MeshStandardMaterial({
    color: '#22282d',
    roughness: 0.52,
    metalness: 0.18,
  });
  const goldPatchMat = new THREE.MeshStandardMaterial({
    color: '#edc14b',
    roughness: 0.18,
    metalness: 0.94,
  });
  const cradleMat = new THREE.MeshStandardMaterial({
    color: '#dde3e8',
    roughness: 0.22,
    metalness: 0.1,
    transparent: true,
    opacity: 0.76,
  });
  disposables.push(
    steelMat,
    scaleBeamMat,
    caliperHousingMat,
    lcdFaceMat,
    aipSubstrateMat,
    goldPatchMat,
    cradleMat,
  );

  // Transparent lab support cradle holding the caliper cleanly upright so the AiP faces +Z
  const standBaseGeo = new THREE.BoxGeometry(0.92, 0.032, 0.24);
  const standBase = new THREE.Mesh(standBaseGeo, cradleMat);
  standBase.position.set(0.32, 0.016, -0.02);
  group.add(standBase);

  // Main stainless ruler beam extending to the right
  const beamY = 0.21;
  const beamGeo = new THREE.BoxGeometry(1.58, 0.15, 0.032);
  const beam = new THREE.Mesh(beamGeo, scaleBeamMat);
  beam.position.set(0.56, beamY, -0.02);
  beam.castShadow = true;
  group.add(beam);

  // Fixed left jaw rising up to grip the left edge of the 10 mm AiP chip
  const fixedJawGeo = new THREE.BoxGeometry(0.085, 0.54, 0.036);
  const fixedJaw = new THREE.Mesh(fixedJawGeo, steelMat);
  fixedJaw.position.set(-0.225, 0.36, -0.02);
  fixedJaw.castShadow = true;
  group.add(fixedJaw);

  // Sliding right jaw gripping the right edge of the 10 mm AiP chip
  const slideJawGeo = new THREE.BoxGeometry(0.085, 0.54, 0.036);
  const slideJaw = new THREE.Mesh(slideJawGeo, steelMat);
  slideJaw.position.set(0.225, 0.36, -0.02);
  slideJaw.castShadow = true;
  group.add(slideJaw);

  // Digital LCD readout carriage on the sliding jaw
  const housingGeo = new THREE.BoxGeometry(0.54, 0.26, 0.068);
  const housing = new THREE.Mesh(housingGeo, caliperHousingMat);
  housing.position.set(0.48, beamY + 0.015, 0.0);
  housing.castShadow = true;
  group.add(housing);

  const lcdGeo = new THREE.PlaneGeometry(0.38, 0.17);
  const lcd = new THREE.Mesh(lcdGeo, lcdFaceMat);
  lcd.position.set(0.49, beamY + 0.025, 0.036);
  group.add(lcd);

  // Knurled brass thumb wheel
  const rollerGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.05, 16);
  rollerGeo.rotateX(Math.PI / 2);
  const roller = new THREE.Mesh(rollerGeo, goldPatchMat);
  roller.position.set(0.75, beamY - 0.125, 0.0);
  group.add(roller);

  // --- The Hero 28/77 GHz 4×4 AiP Package Module gripped right between the jaws at (0, 0.44, 0) ---
  const chipY = 0.44;
  const chipSize = 0.36;
  const chipGeo = new THREE.BoxGeometry(chipSize, chipSize, 0.044);
  const chip = new THREE.Mesh(chipGeo, aipSubstrateMat);
  chip.position.set(0, chipY, -0.01);
  chip.castShadow = true;
  group.add(chip);

  // Gold perimeter seal ring on +Z face
  const ringBarH = new THREE.BoxGeometry(chipSize - 0.024, 0.012, 0.008);
  const ringBarV = new THREE.BoxGeometry(0.012, chipSize - 0.024, 0.008);
  for (const ry of [-(chipSize * 0.5 - 0.018), chipSize * 0.5 - 0.018]) {
    const b = new THREE.Mesh(ringBarH, goldPatchMat);
    b.position.set(0, chipY + ry, 0.015);
    group.add(b);
  }
  for (const rx of [-(chipSize * 0.5 - 0.018), chipSize * 0.5 - 0.018]) {
    const b = new THREE.Mesh(ringBarV, goldPatchMat);
    b.position.set(rx, chipY, 0.015);
    group.add(b);
  }

  // Exact 4×4 = 16 Gold Micro-Patch Elements facing +Z!
  const elemGeo = new THREE.BoxGeometry(0.056, 0.056, 0.009);
  const spacing = 0.074;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const patch = new THREE.Mesh(elemGeo, goldPatchMat);
      patch.position.set(
        (col - 1.5) * spacing,
        chipY + (row - 1.5) * spacing,
        0.016,
      );
      group.add(patch);
    }
  }

  const shadow = createSoftShadowDisc(0.72, 0.24);
  shadow.position.set(0.28, 0.004, 0.02);
  group.add(shadow);

  disposables.push(
    standBaseGeo,
    beamGeo,
    fixedJawGeo,
    slideJawGeo,
    housingGeo,
    lcdGeo,
    rollerGeo,
    chipGeo,
    ringBarH,
    ringBarV,
    elemGeo,
  );
  return group;
}

/**
 * Builds the complete sunlit RF Laboratory workbench, architectural window bay,
 * outdoor horizon, 4 composite antennas, and 4 volumetric 3D radiation pattern rigs.
 */
export function buildCh01ScaleScene(): Ch01ScaleSceneHandle {
  const scene = new THREE.Scene();
  // Crisp sunlit cerulean-ivory daylight sky giving strong contrast for both red & silver-white AM tower bays
  scene.background = new THREE.Color('#cce0f2');
  scene.fog = new THREE.FogExp2('#cce0f2', 0.042);

  const disposables: Array<{ dispose: () => void }> = [];
  const interactables: THREE.Object3D[] = [];

  // --- 1. Sunlit Daylight Lighting Setup (warm sun key + cool sky hemisphere + gentle rim) ---
  const hemiLight = new THREE.HemisphereLight('#f0f7ff', '#d6c8b4', 1.15);
  hemiLight.position.set(0, 8, 0);
  scene.add(hemiLight);

  const sunKey = new THREE.DirectionalLight('#fff5e4', 1.65);
  sunKey.position.set(4.5, 7.2, 4.8);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.camera.near = 1;
  sunKey.shadow.camera.far = 22;
  sunKey.shadow.camera.left = -5.5;
  sunKey.shadow.camera.right = 5.5;
  sunKey.shadow.camera.top = 5.5;
  sunKey.shadow.camera.bottom = -4.5;
  sunKey.shadow.bias = -0.0005;
  scene.add(sunKey);

  const windowRim = new THREE.DirectionalLight('#c9e4ff', 0.72);
  windowRim.position.set(-2.5, 4.2, -5.5);
  scene.add(windowRim);

  // --- 2. RF Lab Workbench, ESD Mat & Cobalt-Blue Silicone Repair Mat ---
  const deskTex = createLabDeskTexture();
  const esdTex = createEsdMatTexture();
  disposables.push(deskTex, esdTex);

  const deskTopMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: deskTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const deskTrimMat = new THREE.MeshStandardMaterial({
    color: '#d8ccb8',
    roughness: 0.65,
    metalness: 0.04,
  });
  const esdMatMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: esdTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const blueSiliconeMat = new THREE.MeshStandardMaterial({
    color: '#1b559c',
    roughness: 0.68,
    metalness: 0.05,
  });
  const blueSiliconeRimMat = new THREE.MeshStandardMaterial({
    color: '#2567b8',
    roughness: 0.62,
    metalness: 0.06,
  });
  disposables.push(deskTopMat, deskTrimMat, esdMatMaterial, blueSiliconeMat, blueSiliconeRimMat);

  const deskGeo = new THREE.BoxGeometry(8.8, 0.22, 3.8);
  const desk = new THREE.Mesh(deskGeo, deskTopMat);
  desk.position.set(0, -0.11, -0.15);
  desk.receiveShadow = true;
  scene.add(desk);

  // Warm wood front edge trim tying the bench to the textbook's warm cream/paper palette
  const trimGeo = new THREE.BoxGeometry(8.84, 0.23, 0.08);
  const trim = new THREE.Mesh(trimGeo, deskTrimMat);
  trim.position.set(0, -0.11, 1.76);
  scene.add(trim);

  // Left grey ESD anti-static mat (under VHF dipole)
  const esdGeo = new THREE.BoxGeometry(3.2, 0.018, 2.35);
  const esdMat = new THREE.Mesh(esdGeo, esdMatMaterial);
  esdMat.position.set(-1.92, 0.009, 0.25);
  esdMat.receiveShadow = true;
  scene.add(esdMat);

  // Center-right cobalt-blue silicone electronics mat (under 3.5 GHz patch & caliper edge)
  const blueMatGeo = new THREE.BoxGeometry(2.75, 0.018, 2.05);
  const blueMat = new THREE.Mesh(blueMatGeo, blueSiliconeMat);
  blueMat.position.set(1.12, 0.009, 0.24);
  blueMat.receiveShadow = true;
  scene.add(blueMat);

  // Molded raised perimeter lip & tiny organizer trays on the blue silicone mat
  const lipLongGeo = new THREE.BoxGeometry(2.75, 0.028, 0.04);
  const lipShortGeo = new THREE.BoxGeometry(0.04, 0.028, 2.05);
  for (const lz of [-0.76, 1.24]) {
    const lip = new THREE.Mesh(lipLongGeo, blueSiliconeRimMat);
    lip.position.set(1.12, 0.022, lz);
    scene.add(lip);
  }
  for (const lx of [-0.24, 2.48]) {
    const lip = new THREE.Mesh(lipShortGeo, blueSiliconeRimMat);
    lip.position.set(lx, 0.022, 0.24);
    scene.add(lip);
  }

  // --- 3. Architectural Lab Window Frame + Sunlit Outdoor Horizon ---
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.88, metalness: 0.02 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: '#47535e', roughness: 0.42, metalness: 0.55 });
  const meadowMat = new THREE.MeshStandardMaterial({ color: '#c4d1bd', roughness: 0.94, metalness: 0.0 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#b4c6cf', roughness: 0.92, metalness: 0.0 });
  disposables.push(wallMat, mullionMat, meadowMat, ridgeMat);

  // Outdoor ground meadow extending beyond the window into the horizon fog
  const meadowGeo = new THREE.PlaneGeometry(46, 26);
  meadowGeo.rotateX(-Math.PI / 2);
  const meadow = new THREE.Mesh(meadowGeo, meadowMat);
  meadow.position.set(0, -0.58, -14.5);
  scene.add(meadow);

  // Distant low horizon hills
  const hillGeo = new THREE.CylinderGeometry(5.5, 8.5, 1.2, 20);
  const hillL = new THREE.Mesh(hillGeo, ridgeMat);
  hillL.position.set(-7.2, -0.2, -13.5);
  hillL.scale.set(1.5, 0.9, 0.45);
  scene.add(hillL);
  const hillR = new THREE.Mesh(hillGeo, ridgeMat);
  hillR.position.set(6.4, -0.25, -14.8);
  hillR.scale.set(1.7, 0.8, 0.5);
  scene.add(hillR);

  // Window sill & side plaster jambs framing the view outside (never boxing the sky!)
  const sillGeo = new THREE.BoxGeometry(9.2, 0.14, 0.36);
  const sill = new THREE.Mesh(sillGeo, wallMat);
  sill.position.set(0, 0.05, -2.08);
  scene.add(sill);

  const jambGeo = new THREE.BoxGeometry(1.1, 4.8, 0.32);
  for (const jx of [-4.4, 4.4]) {
    const jamb = new THREE.Mesh(jambGeo, wallMat);
    jamb.position.set(jx, 2.3, -2.14);
    scene.add(jamb);
  }

  // Crisp anodized window mullions dividing the panoramic window bay
  const mullionVGeo = new THREE.BoxGeometry(0.08, 4.5, 0.1);
  for (const mx of [-3.82, -1.65, 1.65, 3.82]) {
    const mullion = new THREE.Mesh(mullionVGeo, mullionMat);
    mullion.position.set(mx, 2.25, -2.12);
    scene.add(mullion);
  }
  const mullionHGeo = new THREE.BoxGeometry(7.72, 0.09, 0.1);
  const bottomBar = new THREE.Mesh(mullionHGeo, mullionMat);
  bottomBar.position.set(0, 0.14, -2.12);
  scene.add(bottomBar);
  const topBar = new THREE.Mesh(mullionHGeo, mullionMat);
  topBar.position.set(0, 4.42, -2.12);
  scene.add(topBar);

  disposables.push(
    deskGeo,
    trimGeo,
    esdGeo,
    blueMatGeo,
    lipLongGeo,
    lipShortGeo,
    meadowGeo,
    hillGeo,
    sillGeo,
    jambGeo,
    mullionVGeo,
    mullionHGeo,
  );

  // --- 4. Mount All 4 Detailed Multi-Part Antennas ---
  const { group: amTowerGroup, beaconMat } = buildAmLatticeTower(disposables);
  scene.add(amTowerGroup);
  scene.add(buildVhfDipoleAssembly(disposables));
  scene.add(buildUhfPatchAssembly(disposables));
  scene.add(buildMmwaveCaliperAssembly(disposables));

  // --- 5. Build Volumetric 3D Radiation Patterns & Raycast Hitboxes ---
  const rigs = {} as Record<Ch01AntennaId, AntennaPatternRig>;

  for (const spec of CH01_ANTENNA_SPECS) {
    const { shellGeo, ribsGeo } = buildVolumetricPatternGeometries(spec);
    disposables.push(shellGeo, ribsGeo);

    const root = new THREE.Group();
    root.position.set(spec.phaseCenter.x, spec.phaseCenter.y, spec.phaseCenter.z);
    scene.add(root);

    const shellMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.74,
      roughness: 0.28,
      metalness: 0.1,
      emissive: new THREE.Color(spec.accentHex),
      emissiveIntensity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.renderOrder = 4;
    root.add(shellMesh);

    const ribMat = new THREE.LineBasicMaterial({
      color: '#103438',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const ribLines = new THREE.LineSegments(ribsGeo, ribMat);
    ribLines.renderOrder = 5;
    root.add(ribLines);
    disposables.push(shellMat, ribMat);

    // Primary boresight / axis indicator line
    const axisEnd = new THREE.Vector3(
      spec.boresight.x * spec.lobeRadius * 1.18,
      spec.boresight.y * spec.lobeRadius * 1.18,
      spec.boresight.z * spec.lobeRadius * 1.18,
    );
    const axisStart =
      spec.id === 'vhf-dipole'
        ? axisEnd.clone().negate()
        : new THREE.Vector3(0, 0, 0);
    const boresightGeo = new THREE.BufferGeometry().setFromPoints([axisStart, axisEnd]);
    const boresightMat = new THREE.LineBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const boresightLine = new THREE.Line(boresightGeo, boresightMat);
    boresightLine.renderOrder = 6;
    root.add(boresightLine);
    disposables.push(boresightGeo, boresightMat);

    // 2 animated propagating wavefront rings
    const waveRings: THREE.Mesh[] = [];
    const waveRingMats: THREE.MeshBasicMaterial[] = [];
    const ringGeo = new THREE.TorusGeometry(0.42, 0.011, 8, 48);
    disposables.push(ringGeo);

    for (let k = 0; k < 2; k++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.renderOrder = 5;
      if (spec.id === 'am-tower') {
        ring.rotation.x = Math.PI / 2;
      } else if (spec.id === 'vhf-dipole') {
        // Ring plane perpendicular to the horizontal rod axis
        ring.rotation.y = Math.PI / 2 + VHF_DIPOLE_YAW_RAD;
      }
      // For uhf-patch & mmwave-aip, TorusGeometry lies in XY plane (normal +Z), ready to travel along +Z!
      root.add(ring);
      waveRings.push(ring);
      waveRingMats.push(rMat);
      disposables.push(rMat);
    }

    // Grounded subtle highlight halo ring beneath each antenna
    const haloRadius =
      spec.id === 'am-tower'
        ? 0.78
        : spec.id === 'vhf-dipole'
          ? 0.92
          : spec.id === 'uhf-patch'
            ? 0.62
            : 0.58;
    const haloGeo = new THREE.RingGeometry(haloRadius * 0.86, haloRadius, 40);
    haloGeo.rotateX(-Math.PI / 2);
    const baseHaloMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseHalo = new THREE.Mesh(haloGeo, baseHaloMat);
    baseHalo.position.set(
      spec.phaseCenter.x,
      spec.id === 'am-tower' ? -0.54 : 0.025,
      spec.phaseCenter.z,
    );
    baseHalo.renderOrder = 2;
    scene.add(baseHalo);
    disposables.push(haloGeo, baseHaloMat);

    // Invisible simplified hitbox for fast pointer raycasting
    const hitGeo =
      spec.id === 'am-tower'
        ? new THREE.CylinderGeometry(0.65, 0.85, 4.4, 8)
        : spec.id === 'vhf-dipole'
          ? new THREE.BoxGeometry(2.1, 0.9, 1.0)
          : new THREE.BoxGeometry(1.15, 1.15, 0.95);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(
      spec.phaseCenter.x,
      spec.id === 'am-tower' ? 1.65 : spec.phaseCenter.y,
      spec.phaseCenter.z,
    );
    if (spec.id === 'vhf-dipole') {
      hitbox.rotation.y = VHF_DIPOLE_YAW_RAD;
    }
    hitbox.userData.antennaId = spec.id;
    scene.add(hitbox);
    interactables.push(hitbox);
    disposables.push(hitGeo, hitMat);

    rigs[spec.id] = {
      id: spec.id,
      root,
      shellMesh,
      shellMat,
      ribLines,
      ribMat,
      boresightLine,
      boresightMat,
      waveRings,
      waveRingMats,
      baseHalo,
      baseHaloMat,
      currentBloom: 0.14,
    };
  }

  const updateVisuals = (
    targetBlooms: Record<Ch01AntennaId, number>,
    activeId: Ch01AntennaId | null,
    hoveredId: Ch01AntennaId | null,
    wavePhase: number,
    dt: number,
  ) => {
    const dampFactor = 1 - Math.exp(-8.5 * Math.min(dt, 0.1));

    // Gentle aviation beacon pulse on AM tower
    beaconMat.emissiveIntensity = 1.0 + 0.9 * (0.5 + 0.5 * Math.sin(wavePhase * Math.PI * 4));

    for (const spec of CH01_ANTENNA_SPECS) {
      const rig = rigs[spec.id];
      const target = targetBlooms[spec.id];
      rig.currentBloom += (target - rig.currentBloom) * dampFactor;
      const b = rig.currentBloom;
      const isFocused = spec.id === activeId || spec.id === hoveredId;

      // Smooth volumetric scale & opacity blooming
      const scale = 0.22 + 0.78 * b;
      rig.shellMesh.scale.setScalar(scale);
      rig.ribLines.scale.setScalar(scale);
      rig.shellMesh.visible = b > 0.05;
      rig.ribLines.visible = b > 0.08;

      rig.shellMat.opacity = 0.12 + 0.64 * b;
      rig.shellMat.emissiveIntensity = isFocused ? 0.24 : 0.09;
      rig.ribMat.opacity = 0.08 + 0.44 * b;
      rig.boresightMat.opacity = 0.12 + 0.74 * b;
      rig.boresightLine.visible = b > 0.2;

      rig.baseHaloMat.opacity = isFocused ? 0.58 : 0.14;
      const haloScale = isFocused ? 1.0 + 0.05 * Math.sin(wavePhase * Math.PI * 2) : 0.92;
      rig.baseHalo.scale.setScalar(haloScale);

      // Animate expanding wavefront rings outward along each antenna's true radiation direction
      for (let k = 0; k < rig.waveRings.length; k++) {
        const ring = rig.waveRings[k];
        const rMat = rig.waveRingMats[k];
        const p = (wavePhase + k * 0.5) % 1;
        ring.visible = b > 0.32;
        if (!ring.visible) continue;

        const fade = Math.sin(p * Math.PI) * b;
        rMat.opacity = fade * 0.58;

        if (spec.id === 'am-tower') {
          // Expanding horizontal groundwaves around the tower base
          const s = 0.6 + p * 3.4;
          ring.scale.setScalar(s);
          ring.position.set(0, -0.35 + p * 0.25, 0);
        } else if (spec.id === 'vhf-dipole') {
          // Expanding equatorial wavefront rings around the horizontal rod
          const s = 0.45 + p * 2.15;
          ring.scale.setScalar(s);
          ring.position.set(0, 0, 0);
        } else {
          // Broadside (+Z) propagating wavefront rings shooting forward out of patch / mmWave chip!
          const distZ = 0.14 + p * spec.lobeRadius * 1.02;
          const spread = spec.id === 'mmwave-aip' ? 0.28 + p * 0.62 : 0.34 + p * 1.18;
          ring.position.set(0, 0, distZ);
          ring.scale.setScalar(spread);
        }
      }
    }
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    scene,
    rigs,
    interactables,
    beaconMat,
    updateVisuals,
    dispose,
  };
}
