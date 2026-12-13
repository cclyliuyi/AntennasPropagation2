import * as THREE from 'three';
import type { Specimen3DId } from './specimenPhysics';
import {
  addDaylightRig,
  buildPatternLayer,
  createBenchGridTexture,
  createContactShadow,
  type PatternLayer,
  type SpecimenSceneHandle,
} from './specimenSceneUtils';
import {
  buildLogPeriodicScene,
  buildMonopoleGroundScene,
  buildPlanarSpiralScene,
  buildVnaMetricsScene,
} from './specimenScenesWire';
import {
  buildOffsetParabolicScene,
  buildPhasedArrayScene,
  buildPyramidalHornScene,
  buildReflectarrayScene,
} from './specimenScenesAperture';
import {
  buildAnechoicChamberScene,
  buildMassiveMimoScene,
  buildMicrostripPatchScene,
  buildPifaTerminalScene,
  buildRisMetasurfaceScene,
  buildSlottedWaveguideScene,
} from './specimenScenesModern';
import {
  buildPropGroundWaveScene,
  buildPropLosHsrScene,
  buildPropSkywaveHfScene,
  buildPropTroposcatterScene,
  buildPropUrbanMultipathScene,
} from './specimenScenesPropagation';

export type { SpecimenSceneHandle };

/* ============================================================================
 * 1. DIPOLE-LOOP (Ch02 §2.4): Electric Dipole + Shielded Small Magnetic Loop
 * ============================================================================ */
function buildDipoleLoopScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#e6edf2', 0.038);

  const benchTex = createBenchGridTexture('#d8dde1', 'rgba(40, 56, 68, 0.14)');
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d7cab4', roughness: 0.65, metalness: 0.04 });
  const steelBaseMat = new THREE.MeshStandardMaterial({ color: '#39434c', roughness: 0.56, metalness: 0.42 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#d87e42', roughness: 0.22, metalness: 0.9 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#d6dde3', roughness: 0.26, metalness: 0.88 });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: '#f3f1eb', roughness: 0.58, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#deb243', roughness: 0.22, metalness: 0.92 });
  const coaxMat = new THREE.MeshStandardMaterial({ color: '#242930', roughness: 0.76, metalness: 0.08 });
  const acrylicMat = new THREE.MeshStandardMaterial({
    color: '#dce6ec',
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.68,
  });
  disposables.push(benchMat, trimMat, steelBaseMat, copperMat, alumMat, ptfeMat, brassMat, coaxMat, acrylicMat);

  // RF Laboratory Workbench
  const benchGeo = new THREE.BoxGeometry(7.2, 0.22, 4.2);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0);
  bench.receiveShadow = true;
  scene.add(bench);

  const trimGeo = new THREE.BoxGeometry(7.24, 0.23, 0.08);
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.set(0, -0.11, 2.11);
  scene.add(trim);
  disposables.push(benchGeo, trimGeo);

  // --- Left: Vertical Half-Wave Electric Dipole at x = -1.18 ---
  const dipoleGroup = new THREE.Group();
  dipoleGroup.position.set(-1.18, 0, 0);
  scene.add(dipoleGroup);

  const baseGeo = new THREE.CylinderGeometry(0.34, 0.38, 0.06, 28);
  const dBase = new THREE.Mesh(baseGeo, steelBaseMat);
  dBase.position.y = 0.03;
  dBase.castShadow = true;
  dipoleGroup.add(dBase);

  // Offset dielectric mast arm supporting the central balun cleanly from behind
  const mastGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.88, 14);
  const dMast = new THREE.Mesh(mastGeo, acrylicMat);
  dMast.position.set(0, 0.46, -0.18);
  dipoleGroup.add(dMast);

  const armBridgeGeo = new THREE.BoxGeometry(0.06, 0.05, 0.18);
  const dBridge = new THREE.Mesh(armBridgeGeo, acrylicMat);
  dBridge.position.set(0, 0.88, -0.09);
  dipoleGroup.add(dBridge);

  // Central CNC aluminum balun block
  const balunGeo = new THREE.BoxGeometry(0.14, 0.16, 0.14);
  const balun = new THREE.Mesh(balunGeo, alumMat);
  balun.position.set(0, 0.88, 0);
  balun.castShadow = true;
  dipoleGroup.add(balun);

  // PTFE insulating sleeves + upper & lower brushed copper arms
  const sleeveGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.045, 16);
  const rodGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.56, 18);
  const tipGeo = new THREE.SphereGeometry(0.025, 12, 12);
  for (const dir of [-1, 1]) {
    const sl = new THREE.Mesh(sleeveGeo, ptfeMat);
    sl.position.set(0, 0.88 + dir * 0.1, 0);
    dipoleGroup.add(sl);

    const rod = new THREE.Mesh(rodGeo, copperMat);
    rod.position.set(0, 0.88 + dir * (0.12 + 0.28), 0);
    rod.castShadow = true;
    dipoleGroup.add(rod);

    const tip = new THREE.Mesh(tipGeo, alumMat);
    tip.position.set(0, 0.88 + dir * (0.12 + 0.56), 0);
    dipoleGroup.add(tip);
  }

  // Coaxial feed cable from balun rear down onto the bench
  const dCoaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, -0.08),
    new THREE.Vector3(-0.08, 0.62, -0.26),
    new THREE.Vector3(-0.22, 0.03, -0.35),
    new THREE.Vector3(-0.62, 0.022, 0.18),
  ]);
  const dCoaxGeo = new THREE.TubeGeometry(dCoaxCurve, 24, 0.015, 10, false);
  dipoleGroup.add(new THREE.Mesh(dCoaxGeo, coaxMat));

  const dShadow = createContactShadow(0.55, 0.24);
  dShadow.mesh.position.set(0, 0.005, 0);
  dipoleGroup.add(dShadow.mesh);
  disposables.push(baseGeo, mastGeo, armBridgeGeo, balunGeo, sleeveGeo, rodGeo, tipGeo, dCoaxGeo, dShadow);

  // --- Right: Moebius-Shielded Small Magnetic Loop at x = +1.18 ---
  const loopGroup = new THREE.Group();
  loopGroup.position.set(1.18, 0, 0);
  scene.add(loopGroup);

  const lBase = new THREE.Mesh(baseGeo, steelBaseMat);
  lBase.position.y = 0.03;
  lBase.castShadow = true;
  loopGroup.add(lBase);

  const stemGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.34, 16);
  const stem = new THREE.Mesh(stemGeo, alumMat);
  stem.position.y = 0.22;
  loopGroup.add(stem);

  const smaCollarGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 16);
  const smaCollar = new THREE.Mesh(smaCollarGeo, brassMat);
  smaCollar.position.y = 0.41;
  loopGroup.add(smaCollar);

  // Copper outer shield torus with genuine top symmetry gap (split arc from 96° to 444°)
  const loopRadius = 0.44;
  const loopY = 0.88;
  const arcSpan = Math.PI * 2 - 0.16;
  const loopGeo = new THREE.TorusGeometry(loopRadius, 0.032, 18, 56, arcSpan);
  loopGeo.rotateZ(Math.PI * 0.5 + 0.08);
  const loopMesh = new THREE.Mesh(loopGeo, copperMat);
  loopMesh.position.set(0, loopY, 0);
  loopMesh.castShadow = true;
  loopGroup.add(loopMesh);

  // Inner thin golden center conductor visible inside the top symmetry gap + PTFE gap ring
  const gapSpacerGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.085, 12);
  gapSpacerGeo.rotateZ(Math.PI / 2);
  const gapSpacer = new THREE.Mesh(gapSpacerGeo, ptfeMat);
  gapSpacer.position.set(0, loopY + loopRadius, 0);
  loopGroup.add(gapSpacer);

  const innerWireGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10);
  innerWireGeo.rotateZ(Math.PI / 2);
  const innerWire = new THREE.Mesh(innerWireGeo, brassMat);
  innerWire.position.set(0, loopY + loopRadius, 0);
  loopGroup.add(innerWire);

  // Matching bottom feed junction block
  const feedBlockGeo = new THREE.BoxGeometry(0.16, 0.12, 0.1);
  const feedBlock = new THREE.Mesh(feedBlockGeo, alumMat);
  feedBlock.position.set(0, loopY - loopRadius, 0);
  loopGroup.add(feedBlock);

  const lShadow = createContactShadow(0.55, 0.24);
  lShadow.mesh.position.set(0, 0.005, 0);
  loopGroup.add(lShadow.mesh);
  disposables.push(stemGeo, smaCollarGeo, loopGeo, gapSpacerGeo, innerWireGeo, feedBlockGeo, lShadow);

  // --- Twin Orthogonal Volumetric 3D Doughnut Patterns ---
  const dipolePattern = buildPatternLayer('dipole-loop', 1.05, '#c85a24', disposables, 'primary');
  dipolePattern.group.position.set(-1.18, 0.88, 0);
  dipolePattern.waveRings.forEach((r) => {
    r.rotation.x = Math.PI / 2;
  });
  scene.add(dipolePattern.group);

  const loopPattern = buildPatternLayer('dipole-loop', 1.02, '#0f766e', disposables, 'secondary');
  loopPattern.group.position.set(1.18, 0.88, 0);
  // Wave rings expand radially in XY plane (TorusGeometry default)
  scene.add(loopPattern.group);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const targetDipole = !showPattern
      ? 0
      : activePartId === 'magnetic-loop'
        ? 0.18
        : 1.0;
    const targetLoop = !showPattern
      ? 0
      : activePartId === 'electric-dipole'
        ? 0.18
        : 1.0;

    const layers: Array<[PatternLayer, number]> = [
      [dipolePattern, targetDipole],
      [loopPattern, targetLoop],
    ];
    for (const [layer, target] of layers) {
      layer.currentBloom += (target - layer.currentBloom) * damp;
      const b = layer.currentBloom;
      layer.group.visible = b > 0.04;
      layer.group.scale.setScalar(0.25 + 0.75 * b);
      layer.shellMat.opacity = 0.12 + 0.62 * b;
      layer.ribMat.opacity = 0.08 + 0.42 * b;
      layer.waveRings.forEach((ring, k) => {
        const p = (wavePhase + k * 0.5) % 1;
        ring.visible = b > 0.35;
        ring.scale.setScalar(0.5 + p * 2.25);
        layer.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.55;
      });
    }
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. YAGI-DIPOLE (Ch04 §4.4): Folded Dipole + 6-Element Yagi-Uda Array
 * ============================================================================ */
function buildYagiDipoleScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#cfe1f2', 0.032);

  const terraceMat = new THREE.MeshStandardMaterial({ color: '#d7d5ce', roughness: 0.88, metalness: 0.02 });
  const meadowMat = new THREE.MeshStandardMaterial({ color: '#c4d2bf', roughness: 0.94, metalness: 0.0 });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#8f9aa3', roughness: 0.42, metalness: 0.72 });
  const boomMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.28, metalness: 0.86 });
  const elementMat = new THREE.MeshStandardMaterial({ color: '#dde3e8', roughness: 0.22, metalness: 0.9 });
  const clampMat = new THREE.MeshStandardMaterial({ color: '#272e35', roughness: 0.72, metalness: 0.14 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#c84b28', roughness: 0.48, metalness: 0.1 });
  const coaxMat = new THREE.MeshStandardMaterial({ color: '#20252b', roughness: 0.78, metalness: 0.08 });
  disposables.push(terraceMat, meadowMat, mastMat, boomMat, elementMat, clampMat, capMat, coaxMat);

  // Outdoor test-range platform & horizon
  const deckGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.14, 48);
  const deck = new THREE.Mesh(deckGeo, terraceMat);
  deck.position.y = -0.07;
  deck.receiveShadow = true;
  scene.add(deck);

  const groundGeo = new THREE.PlaneGeometry(60, 60);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, meadowMat);
  ground.position.y = -0.15;
  scene.add(ground);

  // Galvanized vertical mast & base flange
  const flangeGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.06, 20);
  const flange = new THREE.Mesh(flangeGeo, clampMat);
  flange.position.set(0, 0.03, -0.05);
  scene.add(flange);

  const mastGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.94, 18);
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.set(0, 0.47, -0.05);
  mast.castShadow = true;
  scene.add(mast);

  // Square anodized aluminum boom along Z (z = -1.12 to +1.58)
  const boomY = 0.94;
  const boomGeo = new THREE.BoxGeometry(0.058, 0.058, 2.74);
  const boom = new THREE.Mesh(boomGeo, boomMat);
  boom.position.set(0, boomY, 0.23);
  boom.castShadow = true;
  scene.add(boom);

  const mastClampGeo = new THREE.BoxGeometry(0.11, 0.11, 0.12);
  const mastClamp = new THREE.Mesh(mastClampGeo, clampMat);
  mastClamp.position.set(0, boomY - 0.02, -0.05);
  scene.add(mastClamp);

  // Parasitic elements: Reflector (-0.96) + 4 Directors (+0.15, +0.58, +1.00, +1.42)
  const parasiticSpecs = [
    { z: -0.96, len: 1.72, isReflector: true },
    { z: 0.15, len: 1.32, isReflector: false },
    { z: 0.58, len: 1.24, isReflector: false },
    { z: 1.00, len: 1.16, isReflector: false },
    { z: 1.42, len: 1.08, isReflector: false },
  ];
  const clampGeo = new THREE.BoxGeometry(0.09, 0.08, 0.075);
  const endCapGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.032, 10);
  endCapGeo.rotateZ(Math.PI / 2);

  for (const el of parasiticSpecs) {
    const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, el.len, 14);
    rodGeo.rotateZ(Math.PI / 2);
    const rod = new THREE.Mesh(rodGeo, elementMat);
    rod.position.set(0, boomY + 0.036, el.z);
    rod.castShadow = true;
    scene.add(rod);
    disposables.push(rodGeo);

    const cl = new THREE.Mesh(clampGeo, clampMat);
    cl.position.set(0, boomY + 0.014, el.z);
    scene.add(cl);

    for (const dir of [-1, 1]) {
      const cap = new THREE.Mesh(endCapGeo, el.isReflector ? clampMat : capMat);
      cap.position.set(dir * (el.len * 0.5 + 0.01), boomY + 0.036, el.z);
      scene.add(cap);
    }
  }

  // Authentic Folded Half-Wave Driven Dipole (racetrack loop) at z = -0.38
  const fdZ = -0.38;
  const halfX = 0.72;
  const loopHalfZ = 0.055;
  const fdPts: THREE.Vector3[] = [
    new THREE.Vector3(-0.06, boomY + 0.036, fdZ + loopHalfZ),
    new THREE.Vector3(-halfX + 0.06, boomY + 0.036, fdZ + loopHalfZ),
    new THREE.Vector3(-halfX, boomY + 0.036, fdZ),
    new THREE.Vector3(-halfX + 0.06, boomY + 0.036, fdZ - loopHalfZ),
    new THREE.Vector3(halfX - 0.06, boomY + 0.036, fdZ - loopHalfZ),
    new THREE.Vector3(halfX, boomY + 0.036, fdZ),
    new THREE.Vector3(halfX - 0.06, boomY + 0.036, fdZ + loopHalfZ),
    new THREE.Vector3(0.06, boomY + 0.036, fdZ + loopHalfZ),
  ];
  const fdCurve = new THREE.CatmullRomCurve3(fdPts, false, 'centripetal', 0.2);
  const fdGeo = new THREE.TubeGeometry(fdCurve, 64, 0.015, 10, false);
  const fdMesh = new THREE.Mesh(fdGeo, elementMat);
  fdMesh.castShadow = true;
  scene.add(fdMesh);

  // Weatherproof feed balun box & coaxial cable along boom to mast
  const balunGeo = new THREE.BoxGeometry(0.16, 0.095, 0.14);
  const balun = new THREE.Mesh(balunGeo, clampMat);
  balun.position.set(0, boomY + 0.02, fdZ + 0.02);
  scene.add(balun);

  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, boomY - 0.03, fdZ + 0.03),
    new THREE.Vector3(0.04, boomY - 0.07, -0.18),
    new THREE.Vector3(0.06, 0.6, -0.05),
    new THREE.Vector3(0.07, 0.04, -0.05),
    new THREE.Vector3(0.45, 0.022, 0.25),
  ]);
  const coaxGeo = new THREE.TubeGeometry(coaxCurve, 28, 0.014, 8, false);
  scene.add(new THREE.Mesh(coaxGeo, coaxMat));

  const shadow = createContactShadow(1.35, 0.2);
  shadow.mesh.position.set(0, 0.005, 0.15);
  scene.add(shadow.mesh);

  disposables.push(deckGeo, groundGeo, flangeGeo, mastGeo, boomGeo, mastClampGeo, clampGeo, endCapGeo, fdGeo, balunGeo, coaxGeo, shadow);

  // Volumetric 3D Yagi-Uda End-Fire Radiation Lobe
  const pattern = buildPatternLayer('yagi-dipole', 2.25, '#c85a24', disposables);
  pattern.group.position.set(0, boomY + 0.03, 0.22);
  scene.add(pattern.group);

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
      ring.position.set(0, 0, 0.15 + p * 2.15);
      ring.scale.setScalar(0.32 + p * 1.15);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.56;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. HELICAL-AXIAL (Ch04 §4.5): 6-Turn Axial-Mode RHCP Helical Antenna
 * ============================================================================ */
function buildHelicalAxialScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#e5ecf2', 0.036);

  const benchTex = createBenchGridTexture('#d8dde1', 'rgba(40, 56, 68, 0.13)');
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.06 });
  const pedestalMat = new THREE.MeshStandardMaterial({ color: '#333c45', roughness: 0.58, metalness: 0.36 });
  const alumCupMat = new THREE.MeshStandardMaterial({ color: '#d7dde2', roughness: 0.24, metalness: 0.88 });
  const copperCoilMat = new THREE.MeshStandardMaterial({ color: '#dc8242', roughness: 0.2, metalness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0b342', roughness: 0.22, metalness: 0.92 });
  const sparMat = new THREE.MeshStandardMaterial({
    color: '#dce8f0',
    roughness: 0.2,
    metalness: 0.06,
    transparent: true,
    opacity: 0.65,
  });
  const rhcpWaveMat = new THREE.MeshStandardMaterial({
    color: '#0d8a7e',
    emissive: '#0c7a70',
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(benchMat, pedestalMat, alumCupMat, copperCoilMat, brassMat, sparMat, rhcpWaveMat);

  // Workbench top
  const benchGeo = new THREE.BoxGeometry(6.8, 0.22, 4.6);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.3);
  bench.receiveShadow = true;
  scene.add(bench);

  // Precision rotary support stand holding the helical antenna aimed along +Z at y = 0.92
  const axisY = 0.92;
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.08, 32);
  const base = new THREE.Mesh(baseGeo, pedestalMat);
  base.position.set(0, 0.04, -0.58);
  base.castShadow = true;
  scene.add(base);

  const colGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.86, 18);
  const col = new THREE.Mesh(colGeo, pedestalMat);
  col.position.set(0, 0.48, -0.58);
  col.castShadow = true;
  scene.add(col);

  // Brushed aluminum circular ground reflector cup (facing +Z)
  const cupZ = -0.58;
  const cupRadius = 0.62;
  const discGeo = new THREE.CylinderGeometry(cupRadius, cupRadius, 0.045, 48);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, alumCupMat);
  disc.position.set(0, axisY, cupZ);
  disc.castShadow = true;
  scene.add(disc);

  // Raised cylindrical reflector rim around the ground cup
  const rimGeo = new THREE.CylinderGeometry(cupRadius, cupRadius, 0.18, 48, 1, true);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, alumCupMat);
  rim.material.side = THREE.DoubleSide;
  rim.position.set(0, axisY, cupZ + 0.09);
  scene.add(rim);

  // Brass N-type coax feed port on the rear face + impedance matching strip
  const nPortGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 16);
  nPortGeo.rotateX(Math.PI / 2);
  const nPort = new THREE.Mesh(nPortGeo, brassMat);
  nPort.position.set(0, axisY, cupZ - 0.08);
  scene.add(nPort);

  // 6-turn true mathematical 3D copper helix rising along +Z from z = -0.52 to z = +1.28
  const turns = 6;
  const helixRadius = 0.34;
  const startZ = cupZ + 0.06;
  const helixLen = 1.82;
  const helixPts: THREE.Vector3[] = [];
  const totalSamples = 180;
  for (let i = 0; i <= totalSamples; i++) {
    const t = i / totalSamples;
    const angle = t * turns * Math.PI * 2;
    helixPts.push(
      new THREE.Vector3(
        helixRadius * Math.cos(angle),
        axisY + helixRadius * Math.sin(angle),
        startZ + t * helixLen,
      ),
    );
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixGeo = new THREE.TubeGeometry(helixCurve, 220, 0.022, 12, false);
  const helixMesh = new THREE.Mesh(helixGeo, copperCoilMat);
  helixMesh.castShadow = true;
  scene.add(helixMesh);

  // Feed riser wire from center brass pin to first turn of copper helix
  const riserCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, axisY, cupZ + 0.03),
    new THREE.Vector3(helixRadius * 0.55, axisY, startZ),
    new THREE.Vector3(helixRadius, axisY, startZ),
  ]);
  const riserGeo = new THREE.TubeGeometry(riserCurve, 16, 0.02, 10, false);
  scene.add(new THREE.Mesh(riserGeo, brassMat));

  // 3 dielectric polycarbonate axial support ribs spaced 120° apart
  const sparGeo = new THREE.BoxGeometry(0.04, 0.04, helixLen + 0.08);
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + Math.PI / 6;
    const spar = new THREE.Mesh(sparGeo, sparMat);
    spar.position.set(
      (helixRadius + 0.012) * Math.cos(a),
      axisY + (helixRadius + 0.012) * Math.sin(a),
      startZ + helixLen * 0.5,
    );
    spar.rotation.z = a;
    scene.add(spar);
  }

  // Animated Rotating RHCP Corkscrew Electric-Field Wave shooting out along +Z
  const waveGroup = new THREE.Group();
  waveGroup.position.set(0, axisY, startZ + helixLen * 0.45);
  scene.add(waveGroup);

  const cpPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    const ang = t * Math.PI * 6; // 3 full circular-polarization wavelengths
    const env = Math.sin(t * Math.PI) * 0.24;
    cpPts.push(new THREE.Vector3(env * Math.cos(ang), env * Math.sin(ang), t * 1.95));
  }
  const cpCurve = new THREE.CatmullRomCurve3(cpPts);
  const cpGeo = new THREE.TubeGeometry(cpCurve, 120, 0.014, 8, false);
  const cpWaveMesh = new THREE.Mesh(cpGeo, rhcpWaveMat);
  cpWaveMesh.renderOrder = 6;
  waveGroup.add(cpWaveMesh);

  const shadow = createContactShadow(0.95, 0.24);
  shadow.mesh.position.set(0, 0.005, -0.35);
  scene.add(shadow.mesh);

  disposables.push(benchGeo, baseGeo, colGeo, discGeo, rimGeo, nPortGeo, helixGeo, riserGeo, sparGeo, cpGeo, shadow);

  // Volumetric 3D Axial-Mode Radiation Cone
  const pattern = buildPatternLayer('helical-axial', 2.25, '#c85a24', disposables);
  pattern.group.position.set(0, axisY, 0.22);
  scene.add(pattern.group);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = activePartId === 'rhcp-wave' ? 0.42 * b : 0.12 + 0.6 * b;
    pattern.ribMat.opacity = 0.08 + 0.42 * b;

    // Spin the RHCP corkscrew wave continuously so circular polarization is unmistakably alive!
    waveGroup.visible = b > 0.15;
    waveGroup.rotation.z = -wavePhase * Math.PI * 2;
    rhcpWaveMat.opacity = activePartId === 'rhcp-wave' ? 0.95 * b : 0.72 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.35 + p * 1.9);
      ring.scale.setScalar(0.32 + p * 0.92);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. PARABOLIC-DISH (Ch06 §6.4): Parabolic & Cassegrain Dual-Reflector
 * ============================================================================ */
function buildParabolicDishScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#c9ddf0', 0.028);

  const concreteMat = new THREE.MeshStandardMaterial({ color: '#d8d4ca', roughness: 0.88, metalness: 0.02 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#a8bac8', roughness: 0.94, metalness: 0.0 });
  const steelPaintMat = new THREE.MeshStandardMaterial({ color: '#e6e4de', roughness: 0.46, metalness: 0.25 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#45515c', roughness: 0.48, metalness: 0.55 });
  const dishAlumMat = new THREE.MeshStandardMaterial({
    color: '#e2e6ea',
    roughness: 0.28,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });
  const brassHornMat = new THREE.MeshStandardMaterial({ color: '#dfb144', roughness: 0.24, metalness: 0.9 });
  const rayLineMat = new THREE.LineBasicMaterial({
    color: '#0e7c74',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  disposables.push(concreteMat, ridgeMat, steelPaintMat, darkSteelMat, dishAlumMat, brassHornMat, rayLineMat);

  // Sunlit observatory platform + distant alpine horizon ridges
  const padGeo = new THREE.CylinderGeometry(3.4, 3.6, 0.16, 48);
  const pad = new THREE.Mesh(padGeo, concreteMat);
  pad.position.y = -0.08;
  pad.receiveShadow = true;
  scene.add(pad);

  const terrainGeo = new THREE.PlaneGeometry(70, 70);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrain = new THREE.Mesh(terrainGeo, ridgeMat);
  terrain.position.y = -0.22;
  scene.add(terrain);

  // Azimuth-Elevation Observatory Pedestal
  const dishCenterY = 1.44;
  const vertexZ = -0.44;
  const pedBaseGeo = new THREE.CylinderGeometry(0.48, 0.62, 0.22, 24);
  const pedBase = new THREE.Mesh(pedBaseGeo, darkSteelMat);
  pedBase.position.set(0, 0.11, -0.78);
  pedBase.castShadow = true;
  scene.add(pedBase);

  const pedColGeo = new THREE.CylinderGeometry(0.26, 0.34, 1.05, 24);
  const pedCol = new THREE.Mesh(pedColGeo, steelPaintMat);
  pedCol.position.set(0, 0.72, -0.78);
  pedCol.castShadow = true;
  scene.add(pedCol);

  const yokeGeo = new THREE.BoxGeometry(0.68, 0.28, 0.44);
  const yoke = new THREE.Mesh(yokeGeo, darkSteelMat);
  yoke.position.set(0, dishCenterY - 0.12, -0.76);
  scene.add(yoke);

  const hubGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.24, 24);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, steelPaintMat);
  hub.position.set(0, dishCenterY, vertexZ - 0.14);
  scene.add(hub);

  // Exact Mathematical Paraboloid Dish via LatheGeometry (z = r² / (4f), R = 1.24, f = 0.82)
  const dishR = 1.24;
  const focalF = 0.82;
  const lathePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const r = (i / 28) * dishR;
    const z = (r * r) / (4 * focalF);
    lathePts.push(new THREE.Vector2(r, z));
  }
  const dishGeo = new THREE.LatheGeometry(lathePts, 56);
  dishGeo.rotateX(Math.PI / 2); // Lathe revolves around Y -> rotate so aperture faces +Z!
  const dishMesh = new THREE.Mesh(dishGeo, dishAlumMat);
  dishMesh.position.set(0, dishCenterY, vertexZ);
  dishMesh.castShadow = true;
  scene.add(dishMesh);

  // Rolled outer rim torus around the parabolic aperture
  const edgeZ = vertexZ + (dishR * dishR) / (4 * focalF);
  const rimGeo = new THREE.TorusGeometry(dishR, 0.032, 12, 56);
  const rim = new THREE.Mesh(rimGeo, steelPaintMat);
  rim.position.set(0, dishCenterY, edgeZ);
  scene.add(rim);

  // 8 Structural radial back ribs supporting the paraboloid
  const ribGeo = new THREE.BoxGeometry(0.035, 0.96, 0.08);
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const rMesh = new THREE.Mesh(ribGeo, steelPaintMat);
    const midR = 0.68;
    const midZ = vertexZ + (midR * midR) / (4 * focalF) - 0.07;
    rMesh.position.set(midR * Math.cos(ang), dishCenterY + midR * Math.sin(ang), midZ);
    rMesh.rotation.z = ang + Math.PI / 2;
    scene.add(rMesh);
  }

  // Vertex corrugated conical feed horn pointing toward the sub-reflector
  const hornGeo = new THREE.CylinderGeometry(0.11, 0.055, 0.28, 24);
  hornGeo.rotateX(Math.PI / 2);
  const horn = new THREE.Mesh(hornGeo, brassHornMat);
  horn.position.set(0, dishCenterY, vertexZ + 0.16);
  scene.add(horn);

  // Hyperbolic Cassegrain Sub-Reflector near the focus + 4 angled quadripod struts
  const subZ = vertexZ + focalF + 0.05;
  const subGeo = new THREE.CylinderGeometry(0.24, 0.14, 0.09, 32);
  subGeo.rotateX(Math.PI / 2);
  const subReflector = new THREE.Mesh(subGeo, steelPaintMat);
  subReflector.position.set(0, dishCenterY, subZ);
  subReflector.castShadow = true;
  scene.add(subReflector);

  const subFaceGeo = new THREE.SphereGeometry(0.22, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.35);
  subFaceGeo.rotateX(-Math.PI / 2);
  const subFace = new THREE.Mesh(subFaceGeo, dishAlumMat);
  subFace.position.set(0, dishCenterY, subZ + 0.15);
  scene.add(subFace);

  const strutGeo = new THREE.CylinderGeometry(0.016, 0.02, 1, 8);
  const up = new THREE.Vector3(0, 1, 0);
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const anchorR = dishR * 0.78;
    const anchorZ = vertexZ + (anchorR * anchorR) / (4 * focalF);
    const p0 = new THREE.Vector3(anchorR * Math.cos(ang), dishCenterY + anchorR * Math.sin(ang), anchorZ);
    const p1 = new THREE.Vector3(0.18 * Math.cos(ang), dishCenterY + 0.18 * Math.sin(ang), subZ);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const strut = new THREE.Mesh(strutGeo, darkSteelMat);
    strut.position.addVectors(p0, p1).multiplyScalar(0.5);
    strut.scale.set(1, dir.length(), 1);
    strut.quaternion.setFromUnitVectors(up, dir.normalize());
    scene.add(strut);
  }

  // Geometric-Optics Cassegrain Ray-Trace Lines (Horn -> Sub-Reflector -> Parabolic Dish -> Parallel +Z Outgoing Rays)
  const rayPts: number[] = [];
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2;
    const bounceR = dishR * 0.76;
    const bounceZ = vertexZ + (bounceR * bounceR) / (4 * focalF);
    const pHorn = [0, dishCenterY, vertexZ + 0.24];
    const pSub = [0.16 * Math.cos(ang), dishCenterY + 0.16 * Math.sin(ang), subZ - 0.04];
    const pDish = [bounceR * Math.cos(ang), dishCenterY + bounceR * Math.sin(ang), bounceZ];
    const pOut = [bounceR * Math.cos(ang), dishCenterY + bounceR * Math.sin(ang), edgeZ + 1.35];
    rayPts.push(...pHorn, ...pSub, ...pSub, ...pDish, ...pDish, ...pOut);
  }
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPts, 3));
  const rayLines = new THREE.LineSegments(rayGeo, rayLineMat);
  rayLines.renderOrder = 6;
  scene.add(rayLines);

  const shadow = createContactShadow(1.35, 0.22);
  shadow.mesh.position.set(0, 0.006, -0.58);
  scene.add(shadow.mesh);

  disposables.push(
    padGeo,
    terrainGeo,
    pedBaseGeo,
    pedColGeo,
    yokeGeo,
    hubGeo,
    dishGeo,
    rimGeo,
    ribGeo,
    hornGeo,
    subGeo,
    subFaceGeo,
    strutGeo,
    rayGeo,
    shadow,
  );

  // Volumetric 3D Airy-Disc Pencil Beam + Concentric Sidelobe Skirts
  const pattern = buildPatternLayer('parabolic-dish', 2.48, '#c85a24', disposables);
  pattern.group.position.set(0, dishCenterY, subZ + 0.12);
  scene.add(pattern.group);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = activePartId === 'cassegrain-optics' ? 0.34 * b : 0.12 + 0.64 * b;
    pattern.ribMat.opacity = 0.08 + 0.44 * b;
    rayLineMat.opacity = activePartId === 'cassegrain-optics' ? 0.92 : 0.48 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.28 + p * 2.25);
      // Narrow collimated beam expansion
      ring.scale.setScalar(0.32 + p * 0.45);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

export function buildSpecimenScene(id: Specimen3DId): SpecimenSceneHandle {
  switch (id) {
    case 'dipole-loop':
      return buildDipoleLoopScene();
    case 'yagi-dipole':
      return buildYagiDipoleScene();
    case 'helical-axial':
      return buildHelicalAxialScene();
    case 'parabolic-dish':
      return buildParabolicDishScene();
    case 'ch03-vna-metrics':
      return buildVnaMetricsScene();
    case 'monopole-ground':
      return buildMonopoleGroundScene();
    case 'log-periodic':
      return buildLogPeriodicScene();
    case 'planar-spiral':
      return buildPlanarSpiralScene();
    case 'phased-array':
      return buildPhasedArrayScene();
    case 'pyramidal-horn':
      return buildPyramidalHornScene();
    case 'offset-parabolic':
      return buildOffsetParabolicScene();
    case 'reflectarray-transmitarray':
      return buildReflectarrayScene();
    case 'slotted-waveguide':
      return buildSlottedWaveguideScene();
    case 'microstrip-patch':
      return buildMicrostripPatchScene();
    case 'pifa-terminal':
      return buildPifaTerminalScene();
    case 'massive-mimo':
      return buildMassiveMimoScene();
    case 'anechoic-chamber':
      return buildAnechoicChamberScene();
    case 'ris-metasurface':
      return buildRisMetasurfaceScene();
    case 'prop-los-hsr':
      return buildPropLosHsrScene();
    case 'prop-ground-wave':
      return buildPropGroundWaveScene();
    case 'prop-troposcatter':
      return buildPropTroposcatterScene();
    case 'prop-skywave-hf':
      return buildPropSkywaveHfScene();
    case 'prop-urban-multipath':
      return buildPropUrbanMultipathScene();
  }
}
