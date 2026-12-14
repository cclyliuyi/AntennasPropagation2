import { rangeDeck } from './atlasStudio';
import {
  addBoltCluster,
  buildMachinedStand,
  buildRfConnector,
  createBeveledBox,
  createRfNameplateTexture,
} from './antennaCraft';
import * as THREE from 'three';
import {
  addDaylightRig,
  buildFlaredHornGeometry,
  buildPatternLayer,
  createBenchGridTexture,
  createContactShadow,
  type SpecimenSceneHandle,
} from './specimenSceneUtils';

/* ============================================================================
 * 1. PHASED-ARRAY (Ch05 §5.9): 8×8 Tile AESA w/ Live Inertialess Beam Steering
 * ============================================================================ */
export function buildPhasedArrayScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.05 });
  const pedMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.52, metalness: 0.44 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: '#cfd7df', roughness: 0.28, metalness: 0.86 });
  const carrierMat = new THREE.MeshStandardMaterial({ color: '#1b474d', roughness: 0.52, metalness: 0.18 });
  const finMat = new THREE.MeshStandardMaterial({ color: '#55616d', roughness: 0.44, metalness: 0.76 });
  const goldTileMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.24,
    metalness: 0.88,
  });
  disposables.push(benchMat, pedMat, bezelMat, carrierMat, finMat, goldTileMat);

  const benchGeo = new THREE.BoxGeometry(7.2, 0.22, 4.6);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.3);
  bench.receiveShadow = true;
  scene.add(bench);

  const centerY = 1.08;
  const panelZ = -0.18;

  // Heavy machined radar pedestal stand
  const baseGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.09, 28);
  const colGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.52, 18);
  const aesaStand = buildMachinedStand(0.54, 0.44, 0.09, pedMat, bezelMat, goldTileMat, disposables);
  aesaStand.position.set(0, 0, panelZ - 0.14);
  scene.add(aesaStand);

  // CNC beveled aluminum AESA chassis frame + dark teal Rogers multilayer carrier + 16 hex bezel bolts
  const frameGeo = createBeveledBox(1.78, 1.78, 0.15, 0.026);
  const frame = new THREE.Mesh(frameGeo, bezelMat);
  frame.position.set(0, centerY, panelZ - 0.06);
  frame.castShadow = true;
  scene.add(frame);

  const bezelBolts: Array<[number, number, number]> = [];
  for (const s of [-0.83, -0.42, 0, 0.42, 0.83]) {
    bezelBolts.push([s, centerY + 0.83, panelZ + 0.018]);
    bezelBolts.push([s, centerY - 0.83, panelZ + 0.018]);
  }
  for (const s of [-0.42, 0, 0.42]) {
    bezelBolts.push([-0.83, centerY + s, panelZ + 0.018]);
    bezelBolts.push([0.83, centerY + s, panelZ + 0.018]);
  }
  addBoltCluster(scene, bezelBolts, 'z', 0.014, 0.018, pedMat, disposables);

  const carrierGeo = new THREE.BoxGeometry(1.6, 1.6, 0.03);
  const carrier = new THREE.Mesh(carrierGeo, carrierMat);
  carrier.position.set(0, centerY, panelZ + 0.015);
  scene.add(carrier);

  // Dense aluminum cooling fins across rear T/R housing
  const finGeo = new THREE.BoxGeometry(0.03, 1.56, 0.22);
  const finCount = 16;
  const finInst = new THREE.InstancedMesh(finGeo, finMat, finCount);
  const dummy = new THREE.Object3D();
  for (let f = 0; f < finCount; f++) {
    const fx = -0.74 + (f / (finCount - 1)) * 1.48;
    dummy.position.set(fx, centerY, panelZ - 0.23);
    dummy.updateMatrix();
    finInst.setMatrixAt(f, dummy.matrix);
  }
  finInst.instanceMatrix.needsUpdate = true;
  finInst.computeBoundingSphere();
  scene.add(finInst);

  // 8×8 = 64 Instanced Beveled Gold Ceramic T/R Radiation Patch Tiles
  const gridN = 8;
  const spacing = 0.184;
  const tileGeo = createBeveledBox(0.134, 0.134, 0.024, 0.007, 2);
  const tileInst = new THREE.InstancedMesh(tileGeo, goldTileMat, gridN * gridN);
  const tileBaseColor = new THREE.Color('#e2b644');
  const tileHotColor = new THREE.Color('#ff8e3c');
  const scratchColor = new THREE.Color();
  const tileCoords: Array<[number, number]> = [];

  let tIdx = 0;
  for (let r = 0; r < gridN; r++) {
    for (let c = 0; c < gridN; c++) {
      const x = (c - (gridN - 1) * 0.5) * spacing;
      const y = centerY + (r - (gridN - 1) * 0.5) * spacing;
      dummy.position.set(x, y, panelZ + 0.042);
      dummy.updateMatrix();
      tileInst.setMatrixAt(tIdx, dummy.matrix);
      tileInst.setColorAt(tIdx, tileBaseColor);
      tileCoords.push([c - 3.5, r - 3.5]);
      tIdx++;
    }
  }
  tileInst.instanceMatrix.needsUpdate = true;
  if (tileInst.instanceColor) tileInst.instanceColor.needsUpdate = true;
  tileInst.computeBoundingSphere();
  scene.add(tileInst);

  const shadow = createContactShadow(1.15, 0.22);
  shadow.mesh.position.set(0, 0.005, panelZ);
  scene.add(shadow.mesh);

  // Volumetric 3D 8×8 AESA pencil beam that steers electronically without moving hardware!
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, centerY, panelZ + 0.06);
  scene.add(beamPivot);

  const pattern = buildPatternLayer('phased-array', 2.42, '#c85a24', disposables);
  beamPivot.add(pattern.group);

  // Fine steering reference axis line
  const axisLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 2.55),
  ]);
  const axisLineMat = new THREE.LineBasicMaterial({ color: '#0f766e', transparent: true, opacity: 0.72 });
  const axisLine = new THREE.Line(axisLineGeo, axisLineMat);
  axisLine.renderOrder = 6;
  beamPivot.add(axisLine);

  disposables.push(benchGeo, baseGeo, colGeo, frameGeo, carrierGeo, finGeo, tileGeo, axisLineGeo, axisLineMat, shadow);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    beamPivot.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = activePartId === 'tile-grid' ? 0.36 * b : 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.42 * b;

    // Smooth inertialess electronic beam steering (±26° azimuth, ±9° elevation)
    const steerAz = Math.sin(wavePhase * Math.PI * 2) * 0.45;
    const steerEl = Math.cos(wavePhase * Math.PI * 2) * 0.15;
    beamPivot.rotation.set(-steerEl, steerAz, 0);

    // Subtle progressive phase-shifter color gradient across the 64 gold tiles
    for (let i = 0; i < tileCoords.length; i++) {
      const [cx, cy] = tileCoords[i];
      const ph = 0.5 + 0.5 * Math.cos(cx * steerAz * 1.9 + cy * steerEl * 1.9 - wavePhase * Math.PI * 4);
      scratchColor.copy(tileBaseColor).lerp(tileHotColor, ph * 0.42);
      tileInst.setColorAt(i, scratchColor);
    }
    if (tileInst.instanceColor) tileInst.instanceColor.needsUpdate = true;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.25 + p * 2.15);
      ring.scale.setScalar(0.28 + p * 0.52);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. PYRAMIDAL-HORN (Ch06 §6.3): CNC Brass WR-90 Standard-Gain Horn
 * ============================================================================ */
export function buildPyramidalHornScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.06 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#343e47', roughness: 0.56, metalness: 0.4 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#d0d7dd', roughness: 0.26, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e0b13e',
    roughness: 0.2,
    metalness: 0.92,
    side: THREE.DoubleSide,
  });
  const boltMat = new THREE.MeshStandardMaterial({ color: '#6b7783', roughness: 0.35, metalness: 0.85 });
  const darkCavityMat = new THREE.MeshStandardMaterial({ color: '#3b2e14', roughness: 0.65, metalness: 0.55 });
  disposables.push(benchMat, baseMat, alumMat, brassMat, boltMat, darkCavityMat);

  const benchGeo = new THREE.BoxGeometry(6.8, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.2);
  bench.receiveShadow = true;
  scene.add(bench);

  const axisY = 0.92;
  const standBaseGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.07, 28);
  const postGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.78, 16);
  const hornStand = buildMachinedStand(0.44, 0.72, 0.046, baseMat, alumMat, brassMat, disposables);
  hornStand.position.set(0, 0, -0.42);
  scene.add(hornStand);

  // Rear CNC Beveled WR-90 Waveguide-to-Coax Adapter + Precision Top SMA Connector
  const adapterGeo = createBeveledBox(0.36, 0.21, 0.42, 0.016);
  const adapter = new THREE.Mesh(adapterGeo, brassMat);
  adapter.position.set(0, axisY, -0.78);
  adapter.castShadow = true;
  scene.add(adapter);

  const smaGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.14, 16);
  const hornPtfe = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.56 });
  const hornSma = buildRfConnector(0.92, brassMat, hornPtfe, baseMat, disposables);
  hornSma.position.set(0, axisY + 0.12, -0.84);
  scene.add(hornSma);
  disposables.push(hornPtfe);

  // Precision Beveled UG-39/U 4-Bolt Square Flange between adapter and horn throat
  const flangeGeo = createBeveledBox(0.58, 0.58, 0.068, 0.014);
  const flange = new THREE.Mesh(flangeGeo, brassMat);
  flange.position.set(0, axisY, -0.54);
  flange.castShadow = true;
  scene.add(flange);

  const boltGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.09, 6);
  addBoltCluster(
    scene,
    [
      [-0.21, axisY - 0.21, -0.54],
      [0.21, axisY - 0.21, -0.54],
      [-0.21, axisY + 0.21, -0.54],
      [0.21, axisY + 0.21, -0.54],
    ],
    'z',
    0.028,
    0.095,
    boltMat,
    disposables,
  );

  // Throat waveguide section + Flared CNC Brass Pyramidal Horn (0.36x0.20 -> 1.08x0.78 over 1.08 m)
  const throatGeo = createBeveledBox(0.36, 0.21, 0.24, 0.014);
  const throat = new THREE.Mesh(throatGeo, brassMat);
  throat.position.set(0, axisY, -0.39);
  scene.add(throat);

  const hornGeo = buildFlaredHornGeometry(0.36, 0.2, 1.08, 0.78, 1.08);
  const horn = new THREE.Mesh(hornGeo, brassMat);
  horn.position.set(0, axisY, -0.27);
  horn.castShadow = true;
  scene.add(horn);

  // Laser-etched industrial nameplate mounted cleanly on the horn's right outer flare wall
  const plateTex = createRfNameplateTexture('WR-90 · X-BAND', '8.2–12.4 GHz · 20 dBi', disposables, true);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.36, metalness: 0.45 });
  const plateGeo = new THREE.PlaneGeometry(0.36, 0.135);
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0.39, axisY, 0.31);
  plateMesh.rotation.y = Math.PI / 2 - 0.315;
  scene.add(plateMesh);
  disposables.push(plateMat, plateGeo);

  // Subtle dark interior throat backing so aperture depth reads cleanly
  const backWallGeo = new THREE.PlaneGeometry(0.32, 0.17);
  const backWall = new THREE.Mesh(backWallGeo, darkCavityMat);
  backWall.position.set(0, axisY, -0.26);
  scene.add(backWall);

  // Thickened beveled metallic mouth rim around the horn aperture
  const mouthZ = -0.27 + 1.08;
  const topLipGeo = createBeveledBox(1.13, 0.042, 0.052, 0.009);
  const sideLipGeo = createBeveledBox(0.042, 0.83, 0.052, 0.009);
  for (const sy of [-0.39, 0.39]) {
    const lip = new THREE.Mesh(topLipGeo, brassMat);
    lip.position.set(0, axisY + sy, mouthZ);
    scene.add(lip);
  }
  for (const sx of [-0.54, 0.54]) {
    const lip = new THREE.Mesh(sideLipGeo, brassMat);
    lip.position.set(sx, axisY, mouthZ);
    scene.add(lip);
  }

  const shadow = createContactShadow(1.05, 0.22);
  shadow.mesh.position.set(0, 0.005, -0.12);
  scene.add(shadow.mesh);

  // Volumetric 3D rectangular-aperture sinc pattern
  const pattern = buildPatternLayer('pyramidal-horn', 2.05, '#c85a24', disposables);
  pattern.group.position.set(0, axisY, mouthZ - 0.06);
  scene.add(pattern.group);

  disposables.push(
    benchGeo, standBaseGeo, postGeo, adapterGeo, smaGeo, flangeGeo,
    boltGeo, throatGeo, hornGeo, backWallGeo, topLipGeo, sideLipGeo, shadow,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.44 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.12 + p * 1.9);
      ring.scale.setScalar(0.45 + p * 0.95);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.54;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. OFFSET-PARABOLIC (Ch06 §6.5): Zero-Blockage Asymmetric Offset Dish + LNB
 * ============================================================================ */
export function buildOffsetParabolicScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'range', disposables);

  const padMat = rangeDeck(disposables);
  const mastMat = new THREE.MeshStandardMaterial({ color: '#5c6874', roughness: 0.46, metalness: 0.64 });
  const dishMat = new THREE.MeshStandardMaterial({
    color: '#ebeae6',
    roughness: 0.32,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const lnbMat = new THREE.MeshStandardMaterial({ color: '#f3f1eb', roughness: 0.4, metalness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0b342', roughness: 0.24, metalness: 0.9 });
  const rayMat = new THREE.LineBasicMaterial({
    color: '#0e7c74',
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  disposables.push(padMat, mastMat, dishMat, lnbMat, brassMat, rayMat);

  const padGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.16, 48);
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = -0.08;
  pad.receiveShadow = true;
  scene.add(pad);

  // Parent paraboloid vertex sits at (0, parentY0, parentZ0), focal length f = 1.05
  // Offset circular/elliptical cut spans y_parent ∈ [0.22, 1.88] -> center at y_parent = 1.05!
  const parentY0 = 0.42;
  const parentZ0 = -0.78;
  const f = 1.05;
  const cutCy = 1.05;
  const cutRx = 0.88;
  const cutRy = 0.96;

  // Build exact offset paraboloid surface mesh z = (x² + y_p²) / (4f)
  const radSteps = 20;
  const angSteps = 44;
  const vCount = (radSteps + 1) * (angSteps + 1);
  const pos = new Float32Array(vCount * 3);
  const idx: number[] = [];
  let ptr = 0;
  for (let i = 0; i <= radSteps; i++) {
    const rho = i / radSteps;
    for (let j = 0; j <= angSteps; j++) {
      const ang = (j / angSteps) * Math.PI * 2;
      const x = rho * cutRx * Math.cos(ang);
      const yp = cutCy + rho * cutRy * Math.sin(ang);
      const z = parentZ0 + (x * x + yp * yp) / (4 * f);
      pos[ptr * 3] = x;
      pos[ptr * 3 + 1] = parentY0 + yp;
      pos[ptr * 3 + 2] = z;
      ptr++;
    }
  }
  for (let i = 0; i < radSteps; i++) {
    for (let j = 0; j < angSteps; j++) {
      const a = i * (angSteps + 1) + j;
      const b = a + angSteps + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const offsetGeo = new THREE.BufferGeometry();
  offsetGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  offsetGeo.setIndex(idx);
  offsetGeo.computeVertexNormals();
  const dish = new THREE.Mesh(offsetGeo, dishMat);
  dish.castShadow = true;
  scene.add(dish);

  // Rear mounting mast & azimuth-elevation bracket
  const centerWorldY = parentY0 + cutCy;
  const centerZ = parentZ0 + (cutCy * cutCy) / (4 * f);
  const mastGeo = new THREE.CylinderGeometry(0.075, 0.09, centerWorldY - 0.12, 18);
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.set(0, (centerWorldY - 0.12) * 0.5, centerZ - 0.36);
  mast.castShadow = true;
  scene.add(mast);

  const bracketGeo = new THREE.BoxGeometry(0.32, 0.36, 0.32);
  const bracket = new THREE.Mesh(bracketGeo, mastMat);
  bracket.position.set(0, centerWorldY, centerZ - 0.22);
  scene.add(bracket);

  // Focal point LNB feed horn located cleanly BELOW the outgoing beam at (0, parentY0, parentZ0 + f)
  const focusPos = new THREE.Vector3(0, parentY0 + 0.04, parentZ0 + f);
  const boomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, centerWorldY - 0.35, centerZ - 0.16),
    new THREE.Vector3(0, parentY0 + 0.05, centerZ + 0.12),
    new THREE.Vector3(0, parentY0 - 0.06, parentZ0 + f * 0.72),
    focusPos,
  ]);
  const boomGeo = new THREE.TubeGeometry(boomCurve, 28, 0.026, 10, false);
  scene.add(new THREE.Mesh(boomGeo, mastMat));

  // LNB body tilted upward toward center of the offset dish
  const lnbGroup = new THREE.Group();
  lnbGroup.position.copy(focusPos);
  lnbGroup.lookAt(0, centerWorldY, centerZ);
  scene.add(lnbGroup);

  const lnbHornGeo = new THREE.CylinderGeometry(0.06, 0.095, 0.2, 20);
  lnbHornGeo.rotateX(Math.PI / 2);
  const lnbHorn = new THREE.Mesh(lnbHornGeo, lnbMat);
  lnbHorn.position.z = 0.04;
  lnbGroup.add(lnbHorn);

  const lnbCapGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20);
  lnbCapGeo.rotateX(Math.PI / 2);
  const lnbCap = new THREE.Mesh(lnbCapGeo, brassMat);
  lnbCap.position.z = 0.14;
  lnbGroup.add(lnbCap);

  // Exact Zero-Blockage Geometric Optics Ray-Trace: Focus -> Offset Dish -> Parallel +Z completely ABOVE LNB!
  const rayPts: number[] = [];
  const sampleAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, Math.PI * 0.25, Math.PI * 0.75];
  for (const ang of sampleAngles) {
    const rx = 0.66 * cutRx * Math.cos(ang);
    const yp = cutCy + 0.66 * cutRy * Math.sin(ang);
    const rz = parentZ0 + (rx * rx + yp * yp) / (4 * f);
    const wy = parentY0 + yp;
    rayPts.push(
      focusPos.x, focusPos.y, focusPos.z,
      rx, wy, rz,
      rx, wy, rz,
      rx, wy, rz + 1.65,
    );
  }
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPts, 3));
  const rayLines = new THREE.LineSegments(rayGeo, rayMat);
  rayLines.renderOrder = 6;
  scene.add(rayLines);

  const shadow = createContactShadow(1.25, 0.22);
  shadow.mesh.position.set(0, 0.006, -0.35);
  scene.add(shadow.mesh);

  // Clean zero-blockage Airy pencil beam exiting from offset aperture center along +Z
  const pattern = buildPatternLayer('offset-parabolic', 2.45, '#c85a24', disposables);
  pattern.group.position.set(0, centerWorldY, centerZ + 0.28);
  scene.add(pattern.group);

  disposables.push(padGeo, offsetGeo, mastGeo, bracketGeo, boomGeo, lnbHornGeo, lnbCapGeo, rayGeo, shadow);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = activePartId === 'zero-blockage' ? 0.34 * b : 0.12 + 0.64 * b;
    pattern.ribMat.opacity = 0.08 + 0.44 * b;
    rayMat.opacity = activePartId === 'zero-blockage' ? 0.95 : 0.54 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.25 + p * 2.15);
      ring.scale.setScalar(0.32 + p * 0.42);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. REFLECTARRAY-TRANSMITARRAY (Ch06 §6.5): 9×9 Double-Ring Planar Reflectarray
 * ============================================================================ */
export function buildReflectarrayScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.06 });
  const pedMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.52, metalness: 0.42 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#d0d7dd', roughness: 0.28, metalness: 0.86 });
  const rogersMat = new THREE.MeshStandardMaterial({ color: '#f3f0e6', roughness: 0.48, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e2b33d', roughness: 0.2, metalness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#deb040',
    roughness: 0.24,
    metalness: 0.9,
    side: THREE.DoubleSide,
  });
  const rayMat = new THREE.LineBasicMaterial({ color: '#0e7c74', transparent: true, opacity: 0.8 });
  disposables.push(benchMat, pedMat, alumMat, rogersMat, goldMat, brassMat, rayMat);

  const benchGeo = new THREE.BoxGeometry(7.0, 0.22, 4.6);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.25);
  bench.receiveShadow = true;
  scene.add(bench);

  const centerY = 1.15;
  const boardZ = -0.35;

  // Pedestal supporting flat square PCB reflectarray
  const standBaseGeo = new THREE.BoxGeometry(1.1, 0.08, 0.55);
  const standBase = new THREE.Mesh(standBaseGeo, pedMat);
  standBase.position.set(0, 0.04, boardZ - 0.05);
  standBase.castShadow = true;
  scene.add(standBase);

  const postGeo = new THREE.BoxGeometry(0.14, 0.34, 0.14);
  const post = new THREE.Mesh(postGeo, pedMat);
  post.position.set(0, 0.22, boardZ - 0.06);
  scene.add(post);

  const frameGeo = new THREE.BoxGeometry(1.78, 1.78, 0.065);
  const frame = new THREE.Mesh(frameGeo, alumMat);
  frame.position.set(0, centerY, boardZ - 0.02);
  frame.castShadow = true;
  scene.add(frame);

  const pcbGeo = new THREE.BoxGeometry(1.66, 1.66, 0.028);
  const pcb = new THREE.Mesh(pcbGeo, rogersMat);
  pcb.position.set(0, centerY, boardZ + 0.02);
  scene.add(pcb);

  // 9×9 = 81 Instanced Radially Tapered Gold Concentric Double-Ring Phase-Shifting Cells
  const N = 9;
  const cellStep = 0.172;
  const outerRingGeo = new THREE.RingGeometry(0.056, 0.072, 24);
  const innerRingGeo = new THREE.RingGeometry(0.03, 0.043, 20);
  const outerInst = new THREE.InstancedMesh(outerRingGeo, goldMat, N * N);
  const innerInst = new THREE.InstancedMesh(innerRingGeo, goldMat, N * N);
  const dummy = new THREE.Object3D();
  let cIdx = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const dx = (c - 4) * cellStep;
      const dy = (r - 4) * cellStep;
      const distNorm = Math.hypot(dx, dy) / (4 * cellStep * Math.SQRT2);
      // Quadratic phase-compensation ring scaling across the flat board (360° wrapping)
      const phaseScale = 0.62 + 0.38 * (1 - ((distNorm * 2.1) % 1));
      dummy.position.set(dx, centerY + dy, boardZ + 0.038);
      dummy.scale.set(phaseScale, phaseScale, 1);
      dummy.updateMatrix();
      outerInst.setMatrixAt(cIdx, dummy.matrix);
      innerInst.setMatrixAt(cIdx, dummy.matrix);
      cIdx++;
    }
  }
  outerInst.instanceMatrix.needsUpdate = true;
  innerInst.instanceMatrix.needsUpdate = true;
  outerInst.computeBoundingSphere();
  innerInst.computeBoundingSphere();
  scene.add(outerInst);
  scene.add(innerInst);

  // Offset lower-side brass pyramidal feed horn illuminating the flat reflectarray
  const feedPos = new THREE.Vector3(0, 0.34, boardZ + 1.02);
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, boardZ + 0.02),
    new THREE.Vector3(0, 0.18, boardZ + 0.56),
    feedPos,
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 20, 0.024, 10, false);
  scene.add(new THREE.Mesh(armGeo, pedMat));

  const hornGroup = new THREE.Group();
  hornGroup.position.copy(feedPos);
  hornGroup.lookAt(0, centerY, boardZ + 0.04);
  scene.add(hornGroup);

  const feedHornGeo = buildFlaredHornGeometry(0.09, 0.06, 0.24, 0.18, 0.24);
  const feedHorn = new THREE.Mesh(feedHornGeo, brassMat);
  feedHorn.position.z = -0.06;
  hornGroup.add(feedHorn);

  // Spatial-feed ray-trace: offset horn -> flat gold rings -> collimated parallel +Z wavefront
  const rayPts: number[] = [];
  const targets: Array<[number, number]> = [
    [-0.58, 0.45],
    [0.58, 0.45],
    [-0.58, -0.32],
    [0.58, -0.32],
    [0, 0.56],
  ];
  for (const [tx, ty] of targets) {
    const wy = centerY + ty;
    const wz = boardZ + 0.045;
    rayPts.push(
      feedPos.x, feedPos.y + 0.05, feedPos.z - 0.04,
      tx, wy, wz,
      tx, wy, wz,
      tx, wy, wz + 1.6,
    );
  }
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPts, 3));
  const rays = new THREE.LineSegments(rayGeo, rayMat);
  rays.renderOrder = 6;
  scene.add(rays);

  const shadow = createContactShadow(1.2, 0.22);
  shadow.mesh.position.set(0, 0.005, boardZ + 0.2);
  scene.add(shadow.mesh);

  // Collimated high-gain pencil beam exiting normal to flat reflectarray
  const pattern = buildPatternLayer('reflectarray-transmitarray', 2.32, '#c85a24', disposables);
  pattern.group.position.set(0, centerY, boardZ + 0.12);
  scene.add(pattern.group);

  disposables.push(
    benchGeo, standBaseGeo, postGeo, frameGeo, pcbGeo,
    outerRingGeo, innerRingGeo, armGeo, feedHornGeo, rayGeo, shadow,
  );

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = activePartId === 'spatial-feed' ? 0.34 * b : 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.44 * b;
    rayMat.opacity = activePartId === 'spatial-feed' ? 0.94 : 0.5 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.2 + p * 2.0);
      ring.scale.setScalar(0.32 + p * 0.46);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}
