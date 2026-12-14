import { rangeDeck } from './atlasStudio';
import {
  addBoltCluster,
  buildMachinedStand,
  buildRfConnector,
  createBeveledBox,
  createRogersPcbTexture,
} from './antennaCraft';
import * as THREE from 'three';
import {
  addDaylightRig,
  buildFlaredHornGeometry,
  buildPatternLayer,
  createBenchGridTexture,
  createContactShadow,
  type PatternLayer,
  type SpecimenSceneHandle,
} from './specimenSceneUtils';

/* ============================================================================
 * 1. SLOTTED-WAVEGUIDE (Ch07 §7.1): WR-90 Taylor-Offset Broad-Wall Slot Array
 * ============================================================================ */
export function buildSlottedWaveguideScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.05 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#d4dce3', roughness: 0.24, metalness: 0.9 });
  const darkSlotMat = new THREE.MeshStandardMaterial({ color: '#1b242c', roughness: 0.85, metalness: 0.2 });
  const standMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.52, metalness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb140', roughness: 0.24, metalness: 0.9 });
  const boltMat = new THREE.MeshStandardMaterial({ color: '#6b7783', roughness: 0.35, metalness: 0.85 });
  disposables.push(benchMat, alumMat, darkSlotMat, standMat, brassMat, boltMat);

  const benchGeo = new THREE.BoxGeometry(7.2, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.2);
  bench.receiveShadow = true;
  scene.add(bench);

  const wgY = 0.88;
  const wgLen = 2.66;
  const wgGeo = createBeveledBox(wgLen, 0.34, 0.18, 0.016);
  const wg = new THREE.Mesh(wgGeo, alumMat);
  wg.position.set(0, wgY, -0.05);
  wg.castShadow = true;
  scene.add(wg);

  // Two precision lathe-turned laboratory pedestal mounts
  const baseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.06, 20);
  const postGeo = new THREE.CylinderGeometry(0.035, 0.04, wgY - 0.2, 14);
  for (const sx of [-0.95, 0.95]) {
    const wgStand = buildMachinedStand(0.28, wgY - 0.24, 0.036, standMat, alumMat, brassMat, disposables);
    wgStand.position.set(sx, 0, -0.05);
    scene.add(wgStand);
  }

  // Left beveled UG-39/U 4-bolt input flange + right metal shorting end plate + top brass tuning screws
  const flangeGeo = createBeveledBox(0.062, 0.56, 0.46, 0.012);
  const flange = new THREE.Mesh(flangeGeo, brassMat);
  flange.position.set(-wgLen * 0.5 - 0.02, wgY, -0.05);
  flange.castShadow = true;
  scene.add(flange);

  const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.08, 6);
  addBoltCluster(
    scene,
    [
      [-wgLen * 0.5 - 0.02, wgY - 0.18, -0.05 - 0.14],
      [-wgLen * 0.5 - 0.02, wgY - 0.18, -0.05 + 0.14],
      [-wgLen * 0.5 - 0.02, wgY + 0.18, -0.05 - 0.14],
      [-wgLen * 0.5 - 0.02, wgY + 0.18, -0.05 + 0.14],
    ],
    'x',
    0.024,
    0.088,
    boltMat,
    disposables,
  );

  // Brass phase-matching tuning screws along the top narrow wall
  const tunePositions: Array<[number, number, number]> = [];
  for (let i = 0; i < 8; i++) {
    tunePositions.push([-1.05 + i * 0.3, wgY + 0.185, -0.05]);
  }
  addBoltCluster(scene, tunePositions, 'y', 0.016, 0.036, brassMat, disposables);

  const shortPlateGeo = createBeveledBox(0.05, 0.39, 0.23, 0.01);
  const shortPlate = new THREE.Mesh(shortPlateGeo, alumMat);
  shortPlate.position.set(wgLen * 0.5 + 0.02, wgY, -0.05);
  scene.add(shortPlate);

  // 8 precision-milled longitudinal slots on the front broad wall (+Z),
  // alternating ±y across centerline with Taylor amplitude taper (largest offset in center!)
  const slotGeo = new THREE.BoxGeometry(0.19, 0.034, 0.022);
  const taylorWeights = [0.38, 0.64, 0.88, 1.0, 1.0, 0.88, 0.64, 0.38];
  const slotGlowMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const sx = -1.05 + i * 0.3;
    const sign = i % 2 === 0 ? 1 : -1;
    const offset = sign * 0.085 * taylorWeights[i];
    const slot = new THREE.Mesh(slotGeo, darkSlotMat);
    slot.position.set(sx, wgY + offset, 0.04);
    scene.add(slot);

    // Subtle luminous slot aperture strip
    const gMat = new THREE.MeshStandardMaterial({
      color: '#ff9645',
      emissive: '#c85a24',
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    slotGlowMats.push(gMat);
    disposables.push(gMat);
    const glow = new THREE.Mesh(slotGeo, gMat);
    glow.scale.set(0.84, 0.55, 0.5);
    glow.position.set(sx, wgY + offset, 0.046);
    scene.add(glow);
  }

  // Centerline scribe reference
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1.26, wgY, 0.044),
    new THREE.Vector3(1.26, wgY, 0.044),
  ]);
  const lineMat = new THREE.LineBasicMaterial({ color: '#0f766e', transparent: true, opacity: 0.55 });
  scene.add(new THREE.Line(lineGeo, lineMat));

  const shadow = createContactShadow(1.45, 0.22);
  shadow.mesh.position.set(0, 0.005, -0.05);
  scene.add(shadow.mesh);

  // Knife-edge fan beam (razor narrow in X azimuth, broad in Y elevation!)
  const pattern = buildPatternLayer('slotted-waveguide', 2.08, '#c85a24', disposables);
  pattern.group.position.set(0, wgY, 0.06);
  scene.add(pattern.group);

  disposables.push(benchGeo, wgGeo, baseGeo, postGeo, flangeGeo, boltGeo, shortPlateGeo, slotGeo, lineGeo, lineMat, shadow);

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.44 * b;

    const pulse = 0.55 + 0.45 * Math.sin(wavePhase * Math.PI * 4);
    for (let i = 0; i < slotGlowMats.length; i++) {
      slotGlowMats[i].emissiveIntensity = (0.4 + 0.85 * pulse) * taylorWeights[i];
    }

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.18 + p * 1.85);
      // Fan-shaped elliptical wave pulse (narrow X, tall Y)
      ring.scale.set(0.18 + p * 0.32, 0.55 + p * 1.45, 1);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.55;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. MICROSTRIP-PATCH (Ch07 §7.2): 77 GHz Automotive 3T4R Chebyshev Patch PCB
 * ============================================================================ */
export function buildMicrostripPatchScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  const rogersTex = createRogersPcbTexture('RO3003 · 77 GHz 3T4R', 'εr=3.00 · h=0.127mm · ENIG', disposables);
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.05 });
  const rogersMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: rogersTex, roughness: 0.44, metalness: 0.06 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.46, metalness: 0.52 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e2b43d', roughness: 0.2, metalness: 0.92 });
  const icMat = new THREE.MeshStandardMaterial({ color: '#1d242b', roughness: 0.55, metalness: 0.28 });
  const viaMat = new THREE.MeshStandardMaterial({ color: '#c49830', roughness: 0.3, metalness: 0.88 });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.55 });
  disposables.push(benchMat, rogersMat, frameMat, goldMat, icMat, viaMat, ptfeMat);

  const benchGeo = new THREE.BoxGeometry(7.0, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.2);
  bench.receiveShadow = true;
  scene.add(bench);

  const boardY = 1.02;
  const boardZ = -0.16;

  // Beveled CNC anodized test fixture cradle
  const cradleGeo = createBeveledBox(2.26, 0.13, 0.44, 0.018);
  const cradle = new THREE.Mesh(cradleGeo, frameMat);
  cradle.position.set(0, 0.065, boardZ);
  cradle.castShadow = true;
  scene.add(cradle);

  // Silkscreened Rogers RO3003 High-Frequency PCB with beveled edges
  const pcbGeo = createBeveledBox(2.14, 1.62, 0.05, 0.008);
  const pcb = new THREE.Mesh(pcbGeo, rogersMat);
  pcb.position.set(0, boardY, boardZ);
  pcb.castShadow = true;
  scene.add(pcb);

  // Back CNC aluminum thermal carrier + 4 corner brass mounting screws
  const backGeo = createBeveledBox(2.2, 1.68, 0.044, 0.012);
  const back = new THREE.Mesh(backGeo, frameMat);
  back.position.set(0, boardY, boardZ - 0.045);
  scene.add(back);

  addBoltCluster(
    scene,
    [
      [-0.96, boardY + 0.7, boardZ + 0.028],
      [0.96, boardY + 0.7, boardZ + 0.028],
      [-0.96, boardY - 0.7, boardZ + 0.028],
      [0.96, boardY - 0.7, boardZ + 0.028],
    ],
    'z',
    0.022,
    0.022,
    goldMat,
    disposables,
  );

  // Precision edge-launch 2.4mm RF test connectors on left/right PCB lower edges
  for (const dir of [-1, 1]) {
    const conn = buildRfConnector(0.68, goldMat, ptfeMat, icMat, disposables);
    conn.rotation.z = dir * -Math.PI / 2;
    conn.position.set(dir * 1.09, boardY - 0.56, boardZ + 0.01);
    scene.add(conn);
  }

  // 77 GHz MMIC QFN Radar Chip at bottom-center with chamfered body + fine perimeter solder leads
  const icGeo = createBeveledBox(0.3, 0.24, 0.048, 0.009);
  const ic = new THREE.Mesh(icGeo, icMat);
  ic.position.set(0, boardY - 0.58, boardZ + 0.045);
  scene.add(ic);

  const leadGeo = new THREE.BoxGeometry(0.016, 0.032, 0.012);
  for (let i = 0; i < 6; i++) {
    const lx = -0.1 + i * 0.04;
    for (const ly of [-0.125, 0.125]) {
      const lead = new THREE.Mesh(leadGeo, goldMat);
      lead.position.set(lx, boardY - 0.58 + ly, boardZ + 0.03);
      scene.add(lead);
    }
  }
  disposables.push(leadGeo);

  // Left 3 TX columns + Right 4 RX columns, each 8 Chebyshev-tapered series-fed gold patches!
  const chebWidths = [0.055, 0.088, 0.118, 0.138, 0.138, 0.118, 0.088, 0.055];
  const colXs = [-0.84, -0.62, -0.4, 0.28, 0.48, 0.68, 0.88];
  const patchGeo = new THREE.BoxGeometry(1, 0.072, 0.012);
  const traceGeo = new THREE.BoxGeometry(0.016, 1.02, 0.008);
  const patchCount = colXs.length * chebWidths.length;
  const patchInst = new THREE.InstancedMesh(patchGeo, goldMat, patchCount);
  const dummy = new THREE.Object3D();

  let pIdx = 0;
  for (const cx of colXs) {
    const spine = new THREE.Mesh(traceGeo, goldMat);
    spine.position.set(cx, boardY + 0.1, boardZ + 0.03);
    scene.add(spine);

    for (let r = 0; r < chebWidths.length; r++) {
      const py = boardY - 0.34 + r * 0.125;
      dummy.position.set(cx, py, boardZ + 0.032);
      dummy.scale.set(chebWidths[r], 1, 1);
      dummy.updateMatrix();
      patchInst.setMatrixAt(pIdx++, dummy.matrix);
    }

    // Mitered microstrip feed line from bottom MMIC to column base
    const feedLen = Math.abs(cx);
    const hTraceGeo = new THREE.BoxGeometry(feedLen, 0.016, 0.008);
    const hTrace = new THREE.Mesh(hTraceGeo, goldMat);
    hTrace.position.set(cx * 0.5, boardY - 0.56, boardZ + 0.03);
    scene.add(hTrace);
    disposables.push(hTraceGeo);
  }
  patchInst.instanceMatrix.needsUpdate = true;
  patchInst.computeBoundingSphere();
  scene.add(patchInst);

  // Twin-row metallic isolation via fence between TX (left) and RX (right)
  const viaGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.016, 8);
  viaGeo.rotateX(Math.PI / 2);
  const viaInst = new THREE.InstancedMesh(viaGeo, viaMat, 26);
  let vIdx = 0;
  for (let i = 0; i < 13; i++) {
    const vy = boardY - 0.38 + i * 0.088;
    for (const vx of [-0.1, -0.02]) {
      dummy.position.set(vx, vy, boardZ + 0.03);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      viaInst.setMatrixAt(vIdx++, dummy.matrix);
    }
  }
  viaInst.instanceMatrix.needsUpdate = true;
  viaInst.computeBoundingSphere();
  scene.add(viaInst);

  const shadow = createContactShadow(1.25, 0.22);
  shadow.mesh.position.set(0, 0.005, boardZ);
  scene.add(shadow.mesh);

  // Dual 3D Patterns: Left orange wide-TX illumination beam + Right teal razor-narrow RX receive beam!
  const txPattern = buildPatternLayer('microstrip-patch', 1.65, '#c85a24', disposables, 'primary');
  txPattern.group.position.set(-0.62, boardY + 0.1, boardZ + 0.06);
  scene.add(txPattern.group);

  const rxPattern = buildPatternLayer('microstrip-patch', 1.88, '#0f766e', disposables, 'secondary');
  rxPattern.group.position.set(0.58, boardY + 0.1, boardZ + 0.06);
  scene.add(rxPattern.group);

  disposables.push(benchGeo, cradleGeo, pcbGeo, backGeo, icGeo, patchGeo, traceGeo, viaGeo, shadow);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? (activePartId === 'chebyshev-taper' ? 0.36 : 1.0) : 0.0;
    const layers: Array<[PatternLayer, number]> = [
      [txPattern, target],
      [rxPattern, target],
    ];
    for (const [layer, t] of layers) {
      layer.currentBloom += (t - layer.currentBloom) * damp;
      const b = layer.currentBloom;
      layer.group.visible = b > 0.04;
      layer.group.scale.setScalar(0.25 + 0.75 * b);
      layer.shellMat.opacity = 0.12 + 0.58 * b;
      layer.ribMat.opacity = 0.08 + 0.4 * b;
      layer.waveRings.forEach((ring, k) => {
        const p = (wavePhase + k * 0.5) % 1;
        ring.visible = b > 0.35;
        ring.position.set(0, 0, 0.14 + p * 1.45);
        ring.scale.setScalar(0.28 + p * 0.72);
        layer.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.5;
      });
    }
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. PIFA-TERMINAL (Ch07 §7.6): Huawei Flagship Lingxi Cutaway 3D Model
 *    Matching the Star-Ring Camera + Champagne Titanium Frame + Copper FPC
 *    Perimeter Antennas + Gold Feed Combs + RF PCB Shields + Charging Coil
 * ============================================================================ */
export function buildPifaTerminalScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  // Warm architectural ivory drafting surface matching the cover photography plate
  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  // Procedural radial brushed-titanium texture for the iconic Star-Ring camera island
  const starRingCanvas = document.createElement('canvas');
  starRingCanvas.width = 256;
  starRingCanvas.height = 256;
  const srCtx = starRingCanvas.getContext('2d');
  if (srCtx) {
    const g = srCtx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, '#cfc2aa');
    g.addColorStop(0.55, '#dfd4bf');
    g.addColorStop(0.88, '#bcae95');
    g.addColorStop(1, '#9f9078');
    srCtx.fillStyle = g;
    srCtx.fillRect(0, 0, 256, 256);
    srCtx.strokeStyle = 'rgba(255, 250, 238, 0.22)';
    srCtx.lineWidth = 1;
    for (let r = 16; r < 124; r += 5) {
      srCtx.beginPath();
      srCtx.arc(128, 128, r, 0, Math.PI * 2);
      srCtx.stroke();
    }
  }
  const starRingTex = new THREE.CanvasTexture(starRingCanvas);
  starRingTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(starRingTex);

  // Procedural concentric copper wireless-charging / NFC spiral coil texture
  const coilCanvas = document.createElement('canvas');
  coilCanvas.width = 256;
  coilCanvas.height = 256;
  const cCtx = coilCanvas.getContext('2d');
  if (cCtx) {
    cCtx.fillStyle = '#2d333b';
    cCtx.fillRect(0, 0, 256, 256);
    cCtx.strokeStyle = '#d6894f';
    cCtx.lineWidth = 4.2;
    for (let r = 34; r <= 112; r += 7.5) {
      cCtx.beginPath();
      cCtx.arc(128, 128, r, 0, Math.PI * 2);
      cCtx.stroke();
    }
    // Inner subtle copper alignment mark
    cCtx.strokeStyle = '#e5a469';
    cCtx.lineWidth = 2.5;
    cCtx.strokeRect(118, 118, 20, 20);
  }
  const coilTex = new THREE.CanvasTexture(coilCanvas);
  coilTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(coilTex);

  // Procedural dark forest-green RF PCB micro-traces & gold via texture
  const pcbCanvas = document.createElement('canvas');
  pcbCanvas.width = 256;
  pcbCanvas.height = 512;
  const pCtx = pcbCanvas.getContext('2d');
  if (pCtx) {
    pCtx.fillStyle = '#1d523a';
    pCtx.fillRect(0, 0, 256, 512);
    pCtx.strokeStyle = 'rgba(72, 152, 110, 0.35)';
    pCtx.lineWidth = 2;
    for (let y = 16; y < 500; y += 22) {
      pCtx.beginPath();
      pCtx.moveTo(14, y);
      pCtx.lineTo(180 + (y % 50), y);
      pCtx.stroke();
    }
    // Tiny golden test vias & SMD pads
    pCtx.fillStyle = '#e2b64c';
    for (let i = 0; i < 65; i++) {
      const vx = 18 + ((i * 53) % 218);
      const vy = 16 + ((i * 89) % 476);
      pCtx.beginPath();
      pCtx.arc(vx, vy, 2.4, 0, Math.PI * 2);
      pCtx.fill();
    }
  }
  const pcbTex = new THREE.CanvasTexture(pcbCanvas);
  pcbTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(pcbTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.82, metalness: 0.04 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: '#c4b59c', roughness: 0.24, metalness: 0.88 });
  const darkTitaniumMat = new THREE.MeshStandardMaterial({ color: '#8f826d', roughness: 0.32, metalness: 0.84 });
  const splitMat = new THREE.MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.42, metalness: 0.02 });
  const chassisDarkMat = new THREE.MeshStandardMaterial({ color: '#22272e', roughness: 0.56, metalness: 0.32 });
  const pcbMat = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.48, metalness: 0.2 });
  const emiShieldMat = new THREE.MeshStandardMaterial({ color: '#d7dde3', roughness: 0.22, metalness: 0.92 });
  const icMat = new THREE.MeshStandardMaterial({ color: '#1b2026', roughness: 0.38, metalness: 0.25 });
  const batteryMat = new THREE.MeshStandardMaterial({ color: '#2c323b', roughness: 0.62, metalness: 0.22 });
  const coilMat = new THREE.MeshStandardMaterial({ map: coilTex, roughness: 0.32, metalness: 0.72 });
  const fpcCopperMat = new THREE.MeshStandardMaterial({
    color: '#d47f3a',
    emissive: '#7a3c0e',
    emissiveIntensity: 0.16,
    roughness: 0.24,
    metalness: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e8bb48', roughness: 0.18, metalness: 0.94 });
  const starIslandMat = new THREE.MeshStandardMaterial({ map: starRingTex, roughness: 0.26, metalness: 0.82 });
  const lensBarrelMat = new THREE.MeshStandardMaterial({ color: '#141a21', roughness: 0.22, metalness: 0.8 });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0e3346',
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const flashMat = new THREE.MeshStandardMaterial({ color: '#fff7e4', emissive: '#f0dfba', emissiveIntensity: 0.35, roughness: 0.2 });
  const screenMat = new THREE.MeshStandardMaterial({ color: '#151c24', roughness: 0.14, metalness: 0.45 });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#eef4f8',
    roughness: 0.1,
    metalness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  disposables.push(
    benchMat, titaniumMat, darkTitaniumMat, splitMat, chassisDarkMat, pcbMat,
    emiShieldMat, icMat, batteryMat, coilMat, fpcCopperMat, goldMat,
    starIslandMat, lensBarrelMat, lensGlassMat, flashMat, screenMat, clearGlassMat,
  );

  // Drafting table plinth
  const benchGeo = new THREE.BoxGeometry(6.8, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0);
  bench.receiveShadow = true;
  scene.add(bench);

  // Minimalist chamfered titanium exhibition cradle
  const standBaseGeo = new THREE.BoxGeometry(1.16, 0.075, 0.56);
  const standBase = new THREE.Mesh(standBaseGeo, darkTitaniumMat);
  standBase.position.set(0, 0.038, 0);
  standBase.receiveShadow = true;
  scene.add(standBase);

  const standLipGeo = new THREE.BoxGeometry(1.02, 0.055, 0.18);
  const standLip = new THREE.Mesh(standLipGeo, titaniumMat);
  standLip.position.set(0, 0.095, -0.02);
  scene.add(standLip);

  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0, 1.06, 0.02);
  phoneGroup.rotation.x = -0.08;
  scene.add(phoneGroup);

  // Helper to build a rounded rectangle THREE.Shape centered at (0, 0)
  const makeRoundedRect = (w: number, h: number, r: number): THREE.Shape => {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  };

  // 1. Hollow Rounded CNC Champagne-Titanium Mid-Frame (W = 0.96, H = 1.96, D = 0.11)
  const frameOuter = makeRoundedRect(0.96, 1.96, 0.145);
  const frameHole = makeRoundedRect(0.86, 1.86, 0.105);
  frameOuter.holes.push(frameHole);
  const frameGeo = new THREE.ExtrudeGeometry(frameOuter, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 16,
  });
  frameGeo.translate(0, 0, -0.046);
  const frameMesh = new THREE.Mesh(frameGeo, titaniumMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  phoneGroup.add(frameMesh);

  // Internal dark structural mid-plate backing inside the hollow cavity
  const innerPlateShape = makeRoundedRect(0.865, 1.865, 0.105);
  const innerPlateGeo = new THREE.ExtrudeGeometry(innerPlateShape, {
    depth: 0.036,
    bevelEnabled: false,
    curveSegments: 14,
  });
  innerPlateGeo.translate(0, 0, -0.048);
  const innerPlate = new THREE.Mesh(innerPlateGeo, chassisDarkMat);
  phoneGroup.add(innerPlate);

  // 2. Crisp White Nano-Molded Dielectric Antenna Split Gaps (6 realistic flagship breaks!)
  const sideGapGeo = new THREE.BoxGeometry(0.072, 0.034, 0.122);
  for (const gx of [-0.455, 0.455]) {
    for (const gy of [0.68, -0.68]) {
      const gap = new THREE.Mesh(sideGapGeo, splitMat);
      gap.position.set(gx, gy, 0);
      phoneGroup.add(gap);
    }
  }
  const topBotGapGeo = new THREE.BoxGeometry(0.034, 0.072, 0.122);
  for (const [gx, gy] of [[-0.22, 0.955], [-0.22, -0.955], [0.22, -0.955]]) {
    const gap = new THREE.Mesh(topBotGapGeo, splitMat);
    gap.position.set(gx, gy, 0);
    phoneGroup.add(gap);
  }

  // Right-edge machined volume rocker & power button + bottom USB-C port & speaker holes
  const volBtnGeo = new THREE.BoxGeometry(0.016, 0.22, 0.038);
  const pwrBtnGeo = new THREE.BoxGeometry(0.016, 0.11, 0.038);
  const volBtn = new THREE.Mesh(volBtnGeo, titaniumMat);
  volBtn.position.set(0.492, 0.28, 0);
  phoneGroup.add(volBtn);
  const pwrBtn = new THREE.Mesh(pwrBtnGeo, titaniumMat);
  pwrBtn.position.set(0.492, 0.04, 0);
  phoneGroup.add(pwrBtn);

  const usbcGeo = new THREE.BoxGeometry(0.11, 0.02, 0.036);
  const usbc = new THREE.Mesh(usbcGeo, lensBarrelMat);
  usbc.position.set(0, -0.985, 0);
  phoneGroup.add(usbc);

  const spkHoleGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.02, 8);
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Mesh(spkHoleGeo, lensBarrelMat);
    h.position.set(0.1 + i * 0.028, -0.985, 0);
    phoneGroup.add(h);
  }

  // 3. Dark Forest-Green Multi-Layer RF Motherboard (left + mid-upper L-layout matching image)
  const pcbLeftGeo = new THREE.BoxGeometry(0.38, 1.06, 0.026);
  const pcbLeft = new THREE.Mesh(pcbLeftGeo, pcbMat);
  pcbLeft.position.set(-0.14, 0.06, 0.004);
  phoneGroup.add(pcbLeft);

  const pcbUpperGeo = new THREE.BoxGeometry(0.68, 0.26, 0.024);
  const pcbUpper = new THREE.Mesh(pcbUpperGeo, pcbMat);
  pcbUpper.position.set(0.02, 0.14, 0.002);
  phoneGroup.add(pcbUpper);

  // 4 Brushed-Silver Rectangular EMI Shielding Cans + RF IC Packages on the green PCB
  const shield1Geo = new THREE.BoxGeometry(0.24, 0.26, 0.024);
  const shield1 = new THREE.Mesh(shield1Geo, emiShieldMat);
  shield1.position.set(-0.11, -0.02, 0.024);
  phoneGroup.add(shield1);

  const shield2Geo = new THREE.BoxGeometry(0.22, 0.2, 0.022);
  const shield2 = new THREE.Mesh(shield2Geo, emiShieldMat);
  shield2.position.set(-0.13, -0.27, 0.023);
  phoneGroup.add(shield2);

  const shield3Geo = new THREE.BoxGeometry(0.18, 0.18, 0.022);
  const shield3 = new THREE.Mesh(shield3Geo, emiShieldMat);
  shield3.position.set(0.24, 0.16, 0.022);
  phoneGroup.add(shield3);

  const icGeo = new THREE.BoxGeometry(0.085, 0.085, 0.016);
  for (const [ix, iy] of [[-0.18, 0.22], [-0.21, -0.42], [0.06, 0.14]]) {
    const ic = new THREE.Mesh(icGeo, icMat);
    ic.position.set(ix, iy, 0.022);
    phoneGroup.add(ic);
  }

  // 4. Matte Graphite Battery Pack + Concentric Copper Wireless Charging / NFC Coil
  const batGeo = new THREE.BoxGeometry(0.46, 0.78, 0.03);
  const bat = new THREE.Mesh(batGeo, batteryMat);
  bat.position.set(0.14, -0.36, 0.004);
  phoneGroup.add(bat);

  const coilDiscGeo = new THREE.CylinderGeometry(0.215, 0.215, 0.008, 36);
  coilDiscGeo.rotateX(Math.PI / 2);
  const coilDisc = new THREE.Mesh(coilDiscGeo, coilMat);
  coilDisc.position.set(0.14, -0.2, 0.022);
  phoneGroup.add(coilDisc);

  // Bottom speaker box & USB-C daughterboard in bottom antenna clearance zone
  const botSpkGeo = new THREE.BoxGeometry(0.24, 0.17, 0.026);
  const botSpk = new THREE.Mesh(botSpkGeo, icMat);
  botSpk.position.set(-0.23, -0.78, 0.004);
  phoneGroup.add(botSpk);

  const botSubGeo = new THREE.BoxGeometry(0.32, 0.14, 0.02);
  const botSub = new THREE.Mesh(botSubGeo, pcbMat);
  botSub.position.set(0.08, -0.79, 0.002);
  phoneGroup.add(botSub);

  // 5. Iconic Centered Circular Star-Ring (星环) Multi-Lens Camera Module (y = +0.52)
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 0.52, 0.044);
  phoneGroup.add(starGroup);

  const outerRingGeo = new THREE.CylinderGeometry(0.275, 0.288, 0.042, 48);
  outerRingGeo.rotateX(Math.PI / 2);
  const outerRing = new THREE.Mesh(outerRingGeo, titaniumMat);
  outerRing.castShadow = true;
  starGroup.add(outerRing);

  const chamferTorusGeo = new THREE.TorusGeometry(0.274, 0.015, 12, 48);
  const chamferTorus = new THREE.Mesh(chamferTorusGeo, goldMat);
  chamferTorus.position.z = 0.022;
  starGroup.add(chamferTorus);

  const islandDiscGeo = new THREE.CylinderGeometry(0.252, 0.252, 0.012, 44);
  islandDiscGeo.rotateX(Math.PI / 2);
  const islandDisc = new THREE.Mesh(islandDiscGeo, starIslandMat);
  islandDisc.position.z = 0.022;
  starGroup.add(islandDisc);

  // Symmetric 5-lens optical array inside the Star-Ring (1 center + 4 N/S/E/W + LED flash)
  const addLens = (lx: number, ly: number, r: number) => {
    const bGeo = new THREE.CylinderGeometry(r, r * 1.06, 0.018, 28);
    bGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(bGeo, lensBarrelMat);
    barrel.position.set(lx, ly, 0.03);
    starGroup.add(barrel);

    const gGeo = new THREE.SphereGeometry(r * 0.78, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
    gGeo.rotateX(Math.PI / 2);
    const glass = new THREE.Mesh(gGeo, lensGlassMat);
    glass.position.set(lx, ly, 0.026);
    starGroup.add(glass);

    const rimGeo = new THREE.TorusGeometry(r * 0.96, 0.005, 8, 24);
    const rim = new THREE.Mesh(rimGeo, darkTitaniumMat);
    rim.position.set(lx, ly, 0.039);
    starGroup.add(rim);
    disposables.push(bGeo, gGeo, rimGeo);
  };
  addLens(0, 0, 0.072);
  addLens(0, 0.145, 0.056);
  addLens(0, -0.145, 0.056);
  addLens(-0.145, 0, 0.056);
  addLens(0.145, 0, 0.056);

  const flashGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.01, 16);
  flashGeo.rotateX(Math.PI / 2);
  const flash = new THREE.Mesh(flashGeo, flashMat);
  flash.position.set(0.105, 0.115, 0.03);
  starGroup.add(flash);

  // 6. Gleaming Copper & Gold Lingxi FPC / LDS Perimeter Antenna Traces + Gold Spring-Finger Combs!
  const crownLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -0.44, 0.03),
    new THREE.Vector3(-0.39, -0.1, 0.03),
    new THREE.Vector3(-0.39, 0.44, 0.03),
    new THREE.Vector3(-0.36, 0.82, 0.03),
    new THREE.Vector3(-0.18, 0.89, 0.03),
    new THREE.Vector3(0.08, 0.88, 0.03),
    new THREE.Vector3(0.33, 0.84, 0.03),
    new THREE.Vector3(0.39, 0.66, 0.03),
  ]);
  const crownLeftGeo = new THREE.TubeGeometry(crownLeftCurve, 56, 0.024, 8, false);
  crownLeftGeo.scale(1, 1, 0.34);
  const crownLeftTrace = new THREE.Mesh(crownLeftGeo, fpcCopperMat);
  crownLeftTrace.position.z = 0.022;
  phoneGroup.add(crownLeftTrace);

  // Secondary parallel inner gold micro-trace along upper-left & top crown
  const crownInnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.33, 0.04, 0.03),
    new THREE.Vector3(-0.34, 0.56, 0.03),
    new THREE.Vector3(-0.28, 0.81, 0.03),
    new THREE.Vector3(0.0, 0.84, 0.03),
    new THREE.Vector3(0.28, 0.79, 0.03),
  ]);
  const crownInnerGeo = new THREE.TubeGeometry(crownInnerCurve, 44, 0.011, 6, false);
  crownInnerGeo.scale(1, 1, 0.34);
  const crownInnerTrace = new THREE.Mesh(crownInnerGeo, goldMat);
  crownInnerTrace.position.z = 0.024;
  phoneGroup.add(crownInnerTrace);

  // Right & Bottom-Right Copper-Gold Lingxi FPC Antenna Ribbon wrapping into bottom clearance
  const rightBotCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.38, 0.42, 0.03),
    new THREE.Vector3(0.39, 0.02, 0.03),
    new THREE.Vector3(0.39, -0.58, 0.03),
    new THREE.Vector3(0.33, -0.84, 0.03),
    new THREE.Vector3(0.14, -0.88, 0.03),
    new THREE.Vector3(-0.08, -0.86, 0.03),
  ]);
  const rightBotGeo = new THREE.TubeGeometry(rightBotCurve, 48, 0.024, 8, false);
  rightBotGeo.scale(1, 1, 0.34);
  const rightBotTrace = new THREE.Mesh(rightBotGeo, fpcCopperMat);
  rightBotTrace.position.z = 0.022;
  phoneGroup.add(rightBotTrace);

  // Multi-Finger Gold Spring-Contact Feed & Grounding Comb Arrays (Left & Right PCB Bridges!)
  const fingerGeo = new THREE.BoxGeometry(0.095, 0.016, 0.016);
  for (let i = 0; i < 6; i++) {
    const fL = new THREE.Mesh(fingerGeo, goldMat);
    fL.position.set(-0.34, -0.34 - i * 0.032, 0.034);
    phoneGroup.add(fL);
  }
  for (let i = 0; i < 5; i++) {
    const fR = new THREE.Mesh(fingerGeo, goldMat);
    fR.position.set(0.34, 0.38 - i * 0.032, 0.034);
    phoneGroup.add(fR);
  }

  // Animated Glowing RF Surface Current Pulses racing along the Copper Lingxi FPC Traces
  const pulseGeo = new THREE.SphereGeometry(0.026, 12, 10);
  const pulseMatA = new THREE.MeshBasicMaterial({ color: '#ffbe4f' });
  const pulseMatB = new THREE.MeshBasicMaterial({ color: '#2de6d4' });
  const pulseA1 = new THREE.Mesh(pulseGeo, pulseMatA);
  const pulseA2 = new THREE.Mesh(pulseGeo, pulseMatB);
  const pulseB1 = new THREE.Mesh(pulseGeo, pulseMatA);
  const pulseB2 = new THREE.Mesh(pulseGeo, pulseMatB);
  phoneGroup.add(pulseA1, pulseA2, pulseB1, pulseB2);

  // 7. Front Full-View Dark OLED Screen (-Z) + Ultra-Clear Rear Cutaway Glass Trim (+Z)
  const screenShape = makeRoundedRect(0.89, 1.89, 0.12);
  const screenGeo = new THREE.ShapeGeometry(screenShape, 14);
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.rotation.y = Math.PI;
  screen.position.set(0, 0, -0.059);
  phoneGroup.add(screen);

  // Front micro selfie punch-hole on -Z OLED face
  const selfieGeo = new THREE.CircleGeometry(0.022, 16);
  const selfie = new THREE.Mesh(selfieGeo, lensBarrelMat);
  selfie.rotation.y = Math.PI;
  selfie.position.set(0, 0.84, -0.061);
  phoneGroup.add(selfie);

  // Subtle translucent rear glass reflection film over the lower half (partial cutaway!)
  const rearGlass = new THREE.Mesh(screenGeo, clearGlassMat);
  rearGlass.position.set(0, 0, 0.056);
  phoneGroup.add(rearGlass);

  const shadow = createContactShadow(0.95, 0.22);
  shadow.mesh.position.set(0, 0.005, 0);
  scene.add(shadow.mesh);

  // Quasi-omnidirectional low-SAR 3D radiation pattern centered on the smartphone (biased toward +Z rear!)
  const pattern = buildPatternLayer('pifa-terminal', 1.48, '#0f766e', disposables);
  pattern.group.position.set(0, 1.06, 0.08);
  scene.add(pattern.group);

  disposables.push(
    benchGeo, standBaseGeo, standLipGeo, frameGeo, innerPlateGeo,
    sideGapGeo, topBotGapGeo, volBtnGeo, pwrBtnGeo, usbcGeo, spkHoleGeo,
    pcbLeftGeo, pcbUpperGeo, shield1Geo, shield2Geo, shield3Geo, icGeo,
    batGeo, coilDiscGeo, botSpkGeo, botSubGeo,
    outerRingGeo, chamferTorusGeo, islandDiscGeo, flashGeo,
    crownLeftGeo, crownInnerGeo, rightBotGeo, fingerGeo,
    pulseGeo, pulseMatA, pulseMatB, screenGeo, selfieGeo, shadow,
  );

  const tmpVec = new THREE.Vector3();
  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    // Keep radiation lobe subtle during hardware-inspection beats so Star-Ring & Copper FPC shine, full bloom on low-SAR beat!
    const target = showPattern
      ? activePartId === 'low-sar-pattern'
        ? 1.0
        : 0.28
      : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.32 + 0.68 * b);
    pattern.shellMat.opacity = 0.08 + 0.48 * b;
    pattern.ribMat.opacity = 0.06 + 0.34 * b;

    // Animated RF surface current pulses tracing the copper Lingxi FPC perimeter antennas
    const showPulses = showPattern;
    pulseA1.visible = showPulses;
    pulseA2.visible = showPulses;
    pulseB1.visible = showPulses;
    pulseB2.visible = showPulses;
    if (showPulses) {
      crownLeftCurve.getPointAt(wavePhase % 1, tmpVec);
      pulseA1.position.set(tmpVec.x, tmpVec.y, 0.042);
      crownLeftCurve.getPointAt((wavePhase + 0.5) % 1, tmpVec);
      pulseA2.position.set(tmpVec.x, tmpVec.y, 0.042);
      rightBotCurve.getPointAt((wavePhase + 0.25) % 1, tmpVec);
      pulseB1.position.set(tmpVec.x, tmpVec.y, 0.042);
      rightBotCurve.getPointAt((wavePhase + 0.75) % 1, tmpVec);
      pulseB2.position.set(tmpVec.x, tmpVec.y, 0.042);
    }

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.42;
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(0.55 + p * 2.5);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.45;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. MASSIVE-MIMO (Ch08 §8.1): Unshrouded 5G 64T64R AAU + 3 MU-MIMO User Beams
 * ============================================================================ */
export function buildMassiveMimoScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'range', disposables);

  const deckMat = rangeDeck(disposables);
  const alumMat = new THREE.MeshStandardMaterial({ color: '#d5dde4', roughness: 0.28, metalness: 0.86 });
  const finMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.48, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e2b33d', roughness: 0.22, metalness: 0.92 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.35, metalness: 0.6 });
  disposables.push(deckMat, alumMat, finMat, goldMat, capMat);

  const deckGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.14, 48);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.07;
  deck.receiveShadow = true;
  scene.add(deck);

  const centerY = 1.18;
  const panelZ = -0.35;

  // Pole mount + vertical cast-aluminum AAU housing
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.095, 1.3, 18);
  const pole = new THREE.Mesh(poleGeo, finMat);
  pole.position.set(0, 0.65, panelZ - 0.36);
  pole.castShadow = true;
  scene.add(pole);

  const backPlateGeo = new THREE.BoxGeometry(1.52, 2.02, 0.14);
  const backPlate = new THREE.Mesh(backPlateGeo, alumMat);
  backPlate.position.set(0, centerY, panelZ - 0.05);
  backPlate.castShadow = true;
  scene.add(backPlate);

  // Rear cooling heatsink fins
  const finGeo = new THREE.BoxGeometry(0.028, 1.88, 0.22);
  const finInst = new THREE.InstancedMesh(finGeo, finMat, 14);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    dummy.position.set(-0.66 + (i / 13) * 1.32, centerY, panelZ - 0.22);
    dummy.updateMatrix();
    finInst.setMatrixAt(i, dummy.matrix);
  }
  finInst.instanceMatrix.needsUpdate = true;
  finInst.computeBoundingSphere();
  scene.add(finInst);

  // 9 vertical raised aluminum reflector walls creating 8 column troughs
  const wallGeo = new THREE.BoxGeometry(0.022, 1.94, 0.085);
  for (let w = 0; w <= 8; w++) {
    const wx = -0.72 + w * 0.18;
    const wall = new THREE.Mesh(wallGeo, alumMat);
    wall.position.set(wx, centerY, panelZ + 0.055);
    scene.add(wall);
  }

  // 8×8 = 64 Instanced ±45° Dual-Polarized Cross-Dipoles + Square Parasitic Director Caps
  const armGeo = new THREE.BoxGeometry(0.115, 0.022, 0.032);
  const dirCapGeo = new THREE.BoxGeometry(0.075, 0.075, 0.012);
  const plusInst = new THREE.InstancedMesh(armGeo, goldMat, 64);
  const minusInst = new THREE.InstancedMesh(armGeo, goldMat, 64);
  const capInst = new THREE.InstancedMesh(dirCapGeo, capMat, 64);

  let idx = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const x = -0.63 + c * 0.18;
      const y = centerY - 0.8 + r * 0.228;
      dummy.position.set(x, y, panelZ + 0.055);
      dummy.rotation.set(0, 0, Math.PI / 4);
      dummy.updateMatrix();
      plusInst.setMatrixAt(idx, dummy.matrix);

      dummy.rotation.set(0, 0, -Math.PI / 4);
      dummy.updateMatrix();
      minusInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, y, panelZ + 0.09);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      capInst.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
  }
  plusInst.instanceMatrix.needsUpdate = true;
  minusInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  plusInst.computeBoundingSphere();
  minusInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  scene.add(plusInst, minusInst, capInst);

  const shadow = createContactShadow(1.15, 0.22);
  shadow.mesh.position.set(0, 0.005, panelZ - 0.1);
  scene.add(shadow.mesh);

  // 3 Simultaneous Space-Division MU-MIMO User Beams (Upper-left high-rise, Mid-zone, Lower-right street)
  const beamConfigs = [
    { az: -0.44, el: 0.22, color: '#c85a24', len: 2.38 },
    { az: 0.04, el: -0.02, color: '#0f766e', len: 2.48 },
    { az: 0.46, el: -0.22, color: '#2b6cb0', len: 2.32 },
  ];
  const beams: Array<{ pivot: THREE.Group; layer: PatternLayer; baseAz: number; baseEl: number }> = [];
  for (const cfg of beamConfigs) {
    const pivot = new THREE.Group();
    pivot.position.set(0, centerY, panelZ + 0.11);
    pivot.rotation.set(-cfg.el, cfg.az, 0);
    scene.add(pivot);
    const layer = buildPatternLayer('massive-mimo', cfg.len, cfg.color, disposables);
    pivot.add(layer.group);
    beams.push({ pivot, layer, baseAz: cfg.az, baseEl: cfg.el });
  }

  disposables.push(deckGeo, poleGeo, backPlateGeo, finGeo, wallGeo, armGeo, dirCapGeo, shadow);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? (activePartId === 'dual-pol-troughs' ? 0.34 : 1.0) : 0.0;

    beams.forEach(({ pivot, layer, baseAz, baseEl }, bIdx) => {
      layer.currentBloom += (target - layer.currentBloom) * damp;
      const b = layer.currentBloom;
      pivot.visible = b > 0.04;
      layer.group.scale.setScalar(0.25 + 0.75 * b);
      layer.shellMat.opacity = 0.1 + 0.56 * b;
      layer.ribMat.opacity = 0.08 + 0.36 * b;

      // Subtle independent user tracking wobble per beam
      const wobble = Math.sin(wavePhase * Math.PI * 2 + bIdx * 2.1) * 0.08;
      pivot.rotation.set(-(baseEl + wobble * 0.4), baseAz + wobble, 0);

      layer.waveRings.forEach((ring, k) => {
        const p = (wavePhase + k * 0.5 + bIdx * 0.27) % 1;
        ring.visible = b > 0.35;
        ring.position.set(0, 0, 0.25 + p * 2.05);
        ring.scale.setScalar(0.26 + p * 0.48);
        layer.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.5;
      });
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 5. ANECHOIC-CHAMBER (Ch08 §8.4): Cutaway RF Anechoic Chamber + Rotary AUT
 * ============================================================================ */
export function buildAnechoicChamberScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const shellMat = new THREE.MeshStandardMaterial({ color: '#22354a', roughness: 0.75, metalness: 0.05 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#304658', roughness: 0.82 });
  const absorberMat = new THREE.MeshStandardMaterial({ color: '#345983', flatShading: true, roughness: 0.9, metalness: 0.04 });
  const turntableMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.38, metalness: 0.55 });
  const foamColMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.75, metalness: 0.02 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e0b13e',
    roughness: 0.22,
    metalness: 0.92,
    side: THREE.DoubleSide,
  });
  const autMat = new THREE.MeshStandardMaterial({ color: '#1b474d', roughness: 0.45, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e2b33d', roughness: 0.2, metalness: 0.92 });
  disposables.push(shellMat, floorMat, absorberMat, turntableMat, foamColMat, brassMat, autMat, goldMat);

  // Architectural sunlit cutaway chamber shell (back wall z = -1.6, left wall x = -2.4, floor y = 0)
  const baseFloorGeo = new THREE.BoxGeometry(5.2, 0.16, 3.6);
  const baseFloor = new THREE.Mesh(baseFloorGeo, floorMat);
  baseFloor.position.set(0, -0.08, 0.1);
  baseFloor.receiveShadow = true;
  scene.add(baseFloor);

  const backWallGeo = new THREE.BoxGeometry(5.2, 2.35, 0.12);
  const backWall = new THREE.Mesh(backWallGeo, shellMat);
  backWall.position.set(0, 1.15, -1.68);
  scene.add(backWall);

  const leftWallGeo = new THREE.BoxGeometry(0.12, 2.35, 3.6);
  const leftWall = new THREE.Mesh(leftWallGeo, shellMat);
  leftWall.position.set(-2.58, 1.15, 0.1);
  scene.add(leftWall);

  // Instanced Carbon-Loaded Blue Pyramidal Absorber Cones on back wall, left wall, and quiet-zone floor margins
  const coneGeo = new THREE.ConeGeometry(0.185, 0.34, 4);
  coneGeo.rotateY(Math.PI / 4);
  const conePositions: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [];

  // Back wall cones (pointing +Z)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 18; c++) {
      conePositions.push({
        pos: [-2.25 + c * 0.265, 0.22 + r * 0.265, -1.46],
        rot: [Math.PI / 2, 0, 0],
      });
    }
  }
  // Left wall cones (pointing +X)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 11; c++) {
      conePositions.push({
        pos: [-2.36, 0.22 + r * 0.265, -1.2 + c * 0.27],
        rot: [0, 0, -Math.PI / 2],
      });
    }
  }
  // Floor absorber cones between transmit horn & AUT turntable (clear circular cutout around turntable!)
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 15; c++) {
      const fx = -2.0 + c * 0.27;
      const fz = -1.15 + r * 0.27;
      // Leave clean circular well around rotary turntable at (0.85, 0.1) and horn pedestal at (-1.55, 0.1)
      if (Math.hypot(fx - 0.85, fz - 0.1) < 0.72) continue;
      if (Math.hypot(fx + 1.55, fz - 0.1) < 0.45) continue;
      conePositions.push({
        pos: [fx, 0.17, fz],
        rot: [0, 0, 0],
      });
    }
  }

  const coneInst = new THREE.InstancedMesh(coneGeo, absorberMat, conePositions.length);
  const dummy = new THREE.Object3D();
  conePositions.forEach((item, i) => {
    dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
    dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
    dummy.updateMatrix();
    coneInst.setMatrixAt(i, dummy.matrix);
  });
  coneInst.instanceMatrix.needsUpdate = true;
  coneInst.computeBoundingSphere();
  scene.add(coneInst);

  const axisY = 1.04;
  // Left: Standard-Gain Transmit Horn aimed along +X toward AUT quiet zone
  const txX = -1.55;
  const txPostGeo = new THREE.CylinderGeometry(0.045, 0.055, axisY - 0.08, 16);
  const txPost = new THREE.Mesh(txPostGeo, turntableMat);
  txPost.position.set(txX, (axisY - 0.08) * 0.5, 0.1);
  scene.add(txPost);

  const txHornGroup = new THREE.Group();
  txHornGroup.position.set(txX, axisY, 0.1);
  txHornGroup.rotation.y = Math.PI / 2;
  scene.add(txHornGroup);
  const txHornGeo = buildFlaredHornGeometry(0.16, 0.12, 0.44, 0.34, 0.44);
  const txHorn = new THREE.Mesh(txHornGeo, brassMat);
  txHorn.position.z = -0.1;
  txHornGroup.add(txHorn);

  // Quiet-zone quasi-plane-wave propagating rings from TX horn to AUT
  const qzRingGeo = new THREE.TorusGeometry(0.32, 0.012, 8, 36);
  qzRingGeo.rotateY(Math.PI / 2);
  const qzRings: THREE.Mesh[] = [];
  const qzRingMats: THREE.MeshBasicMaterial[] = [];
  for (let k = 0; k < 3; k++) {
    const m = new THREE.MeshBasicMaterial({ color: '#0f766e', transparent: true, opacity: 0.48 });
    const ring = new THREE.Mesh(qzRingGeo, m);
    ring.position.set(-0.9, axisY, 0.1);
    scene.add(ring);
    qzRings.push(ring);
    qzRingMats.push(m);
    disposables.push(m);
  }

  // Right: Precision Rotary Platform Turntable (AUT phase center anchored EXACTLY at platform center!)
  const autX = 0.85;
  const platBaseGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.12, 36);
  const platBase = new THREE.Mesh(platBaseGeo, turntableMat);
  platBase.position.set(autX, 0.06, 0.1);
  scene.add(platBase);

  // Rotating turntable stage + low-dielectric styrofoam column + centered AUT
  const rotaryGroup = new THREE.Group();
  rotaryGroup.position.set(autX, 0.12, 0.1);
  scene.add(rotaryGroup);

  const dialGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.04, 36);
  const dial = new THREE.Mesh(dialGeo, brassMat);
  dial.position.y = 0.02;
  rotaryGroup.add(dial);

  const foamColGeo = new THREE.CylinderGeometry(0.14, 0.18, axisY - 0.34, 24);
  const foamCol = new THREE.Mesh(foamColGeo, foamColMat);
  foamCol.position.y = (axisY - 0.34) * 0.5 + 0.04;
  rotaryGroup.add(foamCol);

  // AUT 2x2 Microstrip Patch Array centered precisely at local (0, axisY - 0.12, 0)
  const autLocalY = axisY - 0.12;
  const autBoardGeo = new THREE.BoxGeometry(0.44, 0.44, 0.04);
  const autBoard = new THREE.Mesh(autBoardGeo, autMat);
  autBoard.position.set(0, autLocalY, 0);
  rotaryGroup.add(autBoard);

  const autPatchGeo = new THREE.BoxGeometry(0.14, 0.14, 0.014);
  for (const px of [-0.1, 0.1]) {
    for (const py of [-0.1, 0.1]) {
      const p = new THREE.Mesh(autPatchGeo, goldMat);
      p.position.set(px, autLocalY + py, 0.024);
      rotaryGroup.add(p);
    }
  }

  // Volumetric 3D AUT radiation pattern anchored on the rotary platform so it turns live with the AUT!
  const pattern = buildPatternLayer('anechoic-chamber', 1.38, '#c85a24', disposables);
  pattern.group.position.set(0, autLocalY, 0.04);
  rotaryGroup.add(pattern.group);

  disposables.push(
    baseFloorGeo, backWallGeo, leftWallGeo, coneGeo, txPostGeo, txHornGeo,
    qzRingGeo, platBaseGeo, dialGeo, foamColGeo, autBoardGeo, autPatchGeo,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.42 * b;

    // Continuous smooth -180° to +180° turntable azimuth sweep
    rotaryGroup.rotation.y = -Math.PI * 0.5 + wavePhase * Math.PI * 2;

    qzRings.forEach((ring, k) => {
      const p = (wavePhase + k / 3) % 1;
      ring.visible = b > 0.2;
      ring.position.set(txX + 0.36 + p * 1.95, axisY, 0.1);
      ring.scale.setScalar(0.55 + p * 0.58);
      qzRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.14 + p * 1.15);
      ring.scale.setScalar(0.28 + p * 0.65);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.48;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 6. RIS-METASURFACE (Ch12 §12.5): Dynamic Varactor-Loaded Holographic MSA / RIS
 * ============================================================================ */
export function buildRisMetasurfaceScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.05 });
  const satinAlumMat = new THREE.MeshStandardMaterial({ color: '#d4dce3', roughness: 0.26, metalness: 0.88 });
  const rogersMat = new THREE.MeshStandardMaterial({ color: '#f5f3ec', roughness: 0.36, metalness: 0.04 });
  const fpcMat = new THREE.MeshStandardMaterial({ color: '#d4822a', roughness: 0.38, metalness: 0.25 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0b340', roughness: 0.22, metalness: 0.92 });
  const celcMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.22, metalness: 0.9 });
  disposables.push(benchMat, satinAlumMat, rogersMat, fpcMat, brassMat, celcMat);

  const benchGeo = new THREE.BoxGeometry(7.0, 0.22, 4.6);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.2);
  bench.receiveShadow = true;
  scene.add(bench);

  // Ultra-thin 10 mm planar waveguide metasurface tilted gracefully (26°) toward viewer
  const msaGroup = new THREE.Group();
  msaGroup.position.set(0, 0.56, 0.05);
  msaGroup.rotation.x = 0.44;
  scene.add(msaGroup);

  // Subtle low-profile rubber feet cradle underneath
  const cradleGeo = new THREE.BoxGeometry(1.5, 0.36, 0.45);
  const cradleMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.62, metalness: 0.3 });
  const cradle = new THREE.Mesh(cradleGeo, cradleMat);
  cradle.position.set(0, 0.18, -0.22);
  scene.add(cradle);
  disposables.push(cradleGeo, cradleMat);

  // Thin Satin-Aluminum Planar Waveguide Cavity (2.1 × 0.08 × 1.75)
  const cavityGeo = new THREE.BoxGeometry(2.12, 0.085, 1.78);
  const cavity = new THREE.Mesh(cavityGeo, satinAlumMat);
  cavity.castShadow = true;
  msaGroup.add(cavity);

  // Mirror-smooth White Rogers Top Metasurface Layer
  const topDielecGeo = new THREE.BoxGeometry(1.96, 0.022, 1.62);
  const topDielec = new THREE.Mesh(topDielecGeo, rogersMat);
  topDielec.position.y = 0.05;
  msaGroup.add(topDielec);

  // Left-edge Single Gold 2.92 mm SMA Waveguide Launch Connector
  const smaGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 16);
  smaGeo.rotateZ(Math.PI / 2);
  const sma = new THREE.Mesh(smaGeo, brassMat);
  sma.position.set(-1.14, 0, 0);
  msaGroup.add(sma);

  // Right-edge Amber Polyimide FPC Varactor Bias Ribbon curling onto the bench
  const fpcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.04, 0.02, 0),
    new THREE.Vector3(1.28, -0.02, 0.08),
    new THREE.Vector3(1.48, -0.25, 0.18),
    new THREE.Vector3(1.76, -0.42, 0.22),
  ]);
  const fpcGeo = new THREE.TubeGeometry(fpcCurve, 24, 0.024, 6, false);
  const fpcMesh = new THREE.Mesh(fpcGeo, fpcMat);
  fpcMesh.scale.set(1, 0.35, 3.8);
  msaGroup.add(fpcMesh);

  // 12×12 = 144 Instanced Sub-Wavelength Gold cELC Metamaterial Resonator Cells
  const gridN = 12;
  const cellGeo = new THREE.BoxGeometry(0.105, 0.012, 0.085);
  const cellInst = new THREE.InstancedMesh(cellGeo, celcMat, gridN * gridN);
  const dummy = new THREE.Object3D();
  const baseGold = new THREE.Color('#dfb23e');
  const biasTeal = new THREE.Color('#19988d');
  const hotAmber = new THREE.Color('#ef7a30');
  const scratch = new THREE.Color();
  const cellCoords: Array<[number, number]> = [];

  let idx = 0;
  for (let r = 0; r < gridN; r++) {
    for (let c = 0; c < gridN; c++) {
      const cx = -0.82 + (c / (gridN - 1)) * 1.64;
      const cz = -0.66 + (r / (gridN - 1)) * 1.32;
      dummy.position.set(cx, 0.066, cz);
      dummy.updateMatrix();
      cellInst.setMatrixAt(idx, dummy.matrix);
      cellInst.setColorAt(idx, baseGold);
      cellCoords.push([cx, cz]);
      idx++;
    }
  }
  cellInst.instanceMatrix.needsUpdate = true;
  if (cellInst.instanceColor) cellInst.instanceColor.needsUpdate = true;
  cellInst.computeBoundingSphere();
  msaGroup.add(cellInst);

  const shadow = createContactShadow(1.35, 0.22);
  shadow.mesh.position.set(0, 0.005, 0.05);
  scene.add(shadow.mesh);

  // Holographic Leaky-Wave Pencil Beam sweeping upward from the metasurface normal (+Y local -> rotated +Z of pattern)
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, 0.08, 0);
  msaGroup.add(beamPivot);

  const pattern = buildPatternLayer('ris-metasurface', 2.28, '#c85a24', disposables);
  // Pattern physics points along +Z -> rotate -90° around X so boresight points out of the top metasurface (+Y)!
  pattern.group.rotation.x = -Math.PI / 2;
  beamPivot.add(pattern.group);

  disposables.push(benchGeo, cavityGeo, topDielecGeo, smaGeo, fpcGeo, cellGeo, shadow);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? (activePartId === 'celc-varactors' ? 0.36 : 1.0) : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    beamPivot.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.62 * b;
    pattern.ribMat.opacity = 0.08 + 0.42 * b;

    // Smooth holographic beam sweeping (±28° across X, ±10° across Z)
    const sweepX = Math.sin(wavePhase * Math.PI * 2) * 0.48;
    const sweepZ = Math.cos(wavePhase * Math.PI * 2) * 0.16;
    beamPivot.rotation.set(sweepZ, 0, -sweepX);

    // Holographic interference fringe rippling across the 144 varactor-tuned cELC gold cells!
    const kWave = 6.2;
    for (let i = 0; i < cellCoords.length; i++) {
      const [cx, cz] = cellCoords[i];
      const fringe = 0.5 + 0.5 * Math.cos(kWave * (cx * (1 - Math.sin(sweepX)) + cz * Math.sin(sweepZ)) - wavePhase * Math.PI * 4);
      if (fringe > 0.5) {
        scratch.copy(baseGold).lerp(hotAmber, (fringe - 0.5) * 1.15);
      } else {
        scratch.copy(baseGold).lerp(biasTeal, (0.5 - fringe) * 0.8);
      }
      cellInst.setColorAt(i, scratch);
    }
    if (cellInst.instanceColor) cellInst.instanceColor.needsUpdate = true;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.25 + p * 1.95);
      ring.scale.setScalar(0.28 + p * 0.5);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}
