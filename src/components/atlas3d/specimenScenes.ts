import { createBenchMicroBump, createBrushedMetalBump, rangeDeck } from './atlasStudio';
import {
  addBoltCluster,
  buildMachinedStand,
  buildRfConnector,
  createBeveledBox,
  createRfNameplateTexture,
  enhanceHardwareRealism,
} from './antennaCraft';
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
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  const benchBump = createBenchMicroBump(disposables);
  const metalBump = createBrushedMetalBump(disposables);
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: benchTex,
    bumpMap: benchBump,
    bumpScale: 0.006,
    roughness: 0.78,
    metalness: 0.06,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d7cab4', roughness: 0.65, metalness: 0.04 });
  const steelBaseMat = new THREE.MeshStandardMaterial({
    color: '#39434c',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.52,
    metalness: 0.48,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#d87e42',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.22,
    metalness: 0.9,
  });
  const alumMat = new THREE.MeshStandardMaterial({
    color: '#d6dde3',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.26,
    metalness: 0.88,
  });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: '#f3f1eb', roughness: 0.58, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#deb243',
    bumpMap: metalBump,
    bumpScale: 0.003,
    roughness: 0.22,
    metalness: 0.92,
  });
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
  const dStand = buildMachinedStand(0.38, 0.08, 0.036, steelBaseMat, alumMat, brassMat, disposables);
  dipoleGroup.add(dStand);

  // Offset dielectric mast arm supporting the central balun cleanly from behind
  const mastGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.82, 16);
  const dMast = new THREE.Mesh(mastGeo, acrylicMat);
  dMast.position.set(0, 0.49, -0.18);
  dipoleGroup.add(dMast);

  const armBridgeGeo = createBeveledBox(0.075, 0.06, 0.2, 0.01);
  const dBridge = new THREE.Mesh(armBridgeGeo, acrylicMat);
  dBridge.position.set(0, 0.88, -0.09);
  dipoleGroup.add(dBridge);

  // Central CNC beveled aluminum balun block with 4 corner screws & laser-etched nameplate
  const balunGeo = createBeveledBox(0.16, 0.19, 0.15, 0.016);
  const balun = new THREE.Mesh(balunGeo, alumMat);
  balun.position.set(0, 0.88, 0);
  balun.castShadow = true;
  dipoleGroup.add(balun);

  const balunLabelTex = createRfNameplateTexture('1:1 BALUN', '50 Ω · VHF', disposables, true);
  const balunLabelMat = new THREE.MeshStandardMaterial({ map: balunLabelTex, roughness: 0.42, metalness: 0.35 });
  const balunLabelGeo = new THREE.PlaneGeometry(0.115, 0.052);
  const balunLabel = new THREE.Mesh(balunLabelGeo, balunLabelMat);
  balunLabel.position.set(0, 0.88, 0.077);
  dipoleGroup.add(balunLabel);
  disposables.push(balunLabelMat, balunLabelGeo);

  addBoltCluster(
    dipoleGroup,
    [
      [-0.058, 0.952, 0.076],
      [0.058, 0.952, 0.076],
      [-0.058, 0.808, 0.076],
      [0.058, 0.808, 0.076],
    ],
    'z',
    0.009,
    0.012,
    steelBaseMat,
    disposables,
  );

  // Rear precision brass SMA bulkhead connector on balun
  const dSma = buildRfConnector(0.72, brassMat, ptfeMat, coaxMat, disposables);
  dSma.rotation.x = -Math.PI / 2;
  dSma.position.set(0, 0.88, -0.09);
  dipoleGroup.add(dSma);

  // PTFE insulating sleeves + brass compression ferrules + upper & lower brushed copper arms
  const sleeveGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.048, 18);
  const ferruleGeo = new THREE.CylinderGeometry(0.031, 0.031, 0.026, 6);
  const rodGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.56, 20);
  const tipGeo = new THREE.SphereGeometry(0.025, 14, 14);
  for (const dir of [-1, 1]) {
    const sl = new THREE.Mesh(sleeveGeo, ptfeMat);
    sl.position.set(0, 0.88 + dir * 0.11, 0);
    dipoleGroup.add(sl);

    const ferrule = new THREE.Mesh(ferruleGeo, brassMat);
    ferrule.position.set(0, 0.88 + dir * 0.145, 0);
    dipoleGroup.add(ferrule);

    const rod = new THREE.Mesh(rodGeo, copperMat);
    rod.position.set(0, 0.88 + dir * (0.14 + 0.28), 0);
    rod.castShadow = true;
    dipoleGroup.add(rod);

    const tip = new THREE.Mesh(tipGeo, alumMat);
    tip.position.set(0, 0.88 + dir * (0.14 + 0.56), 0);
    dipoleGroup.add(tip);
  }
  disposables.push(ferruleGeo);

  // Coaxial feed cable from balun rear down onto the bench + 2 ferrite RF choke beads
  const dCoaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, -0.14),
    new THREE.Vector3(-0.08, 0.62, -0.28),
    new THREE.Vector3(-0.22, 0.03, -0.35),
    new THREE.Vector3(-0.62, 0.022, 0.18),
  ]);
  const dCoaxGeo = new THREE.TubeGeometry(dCoaxCurve, 28, 0.015, 12, false);
  dipoleGroup.add(new THREE.Mesh(dCoaxGeo, coaxMat));

  const beadGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.065, 14);
  for (const t of [0.22, 0.36]) {
    const pt = dCoaxCurve.getPoint(t);
    const tan = dCoaxCurve.getTangent(t);
    const bead = new THREE.Mesh(beadGeo, steelBaseMat);
    bead.position.copy(pt);
    bead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    dipoleGroup.add(bead);
  }
  disposables.push(beadGeo);

  const dShadow = createContactShadow(0.58, 0.26);
  dShadow.mesh.position.set(0, 0.005, 0);
  dipoleGroup.add(dShadow.mesh);
  disposables.push(baseGeo, mastGeo, armBridgeGeo, balunGeo, sleeveGeo, rodGeo, tipGeo, dCoaxGeo, dShadow);

  // --- Right: Moebius-Shielded Small Magnetic Loop at x = +1.18 ---
  const loopGroup = new THREE.Group();
  loopGroup.position.set(1.18, 0, 0);
  scene.add(loopGroup);

  const lStand = buildMachinedStand(0.38, 0.28, 0.036, steelBaseMat, alumMat, brassMat, disposables);
  loopGroup.add(lStand);

  const stemGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.34, 16);
  const smaCollarGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 16);
  const lSma = buildRfConnector(0.95, brassMat, ptfeMat, coaxMat, disposables);
  lSma.position.set(0, 0.36, 0);
  loopGroup.add(lSma);

  // Copper outer shield torus with genuine top symmetry gap (split arc from 96° to 444°)
  const loopRadius = 0.44;
  const loopY = 0.88;
  const arcSpan = Math.PI * 2 - 0.16;
  const loopGeo = new THREE.TorusGeometry(loopRadius, 0.033, 20, 64, arcSpan);
  loopGeo.rotateZ(Math.PI * 0.5 + 0.08);
  const loopMesh = new THREE.Mesh(loopGeo, copperMat);
  loopMesh.position.set(0, loopY, 0);
  loopMesh.castShadow = true;
  loopGroup.add(loopMesh);

  // Machined brass gap end-ferrules flanking the top Moebius symmetry cut
  const gapCapGeo = new THREE.CylinderGeometry(0.037, 0.037, 0.022, 16);
  gapCapGeo.rotateZ(Math.PI / 2);
  for (const gx of [-0.042, 0.042]) {
    const gc = new THREE.Mesh(gapCapGeo, brassMat);
    gc.position.set(gx, loopY + loopRadius, 0);
    loopGroup.add(gc);
  }
  disposables.push(gapCapGeo);

  // Inner thin golden center conductor visible inside the top symmetry gap + PTFE gap ring
  const gapSpacerGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.085, 14);
  gapSpacerGeo.rotateZ(Math.PI / 2);
  const gapSpacer = new THREE.Mesh(gapSpacerGeo, ptfeMat);
  gapSpacer.position.set(0, loopY + loopRadius, 0);
  loopGroup.add(gapSpacer);

  const innerWireGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10);
  innerWireGeo.rotateZ(Math.PI / 2);
  const innerWire = new THREE.Mesh(innerWireGeo, brassMat);
  innerWire.position.set(0, loopY + loopRadius, 0);
  loopGroup.add(innerWire);

  // Matching beveled CNC bottom feed junction block with fasteners
  const feedBlockGeo = createBeveledBox(0.18, 0.13, 0.11, 0.014);
  const feedBlock = new THREE.Mesh(feedBlockGeo, alumMat);
  feedBlock.position.set(0, loopY - loopRadius, 0);
  loopGroup.add(feedBlock);

  addBoltCluster(
    loopGroup,
    [
      [-0.065, loopY - loopRadius + 0.04, 0.056],
      [0.065, loopY - loopRadius + 0.04, 0.056],
      [-0.065, loopY - loopRadius - 0.04, 0.056],
      [0.065, loopY - loopRadius - 0.04, 0.056],
    ],
    'z',
    0.008,
    0.01,
    steelBaseMat,
    disposables,
  );

  const lShadow = createContactShadow(0.58, 0.26);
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
  addDaylightRig(scene, 'range', disposables);

  const terraceMat = rangeDeck(disposables);
  const metalBump = createBrushedMetalBump(disposables);
  const mastMat = new THREE.MeshStandardMaterial({
    color: '#8f9aa3',
    bumpMap: metalBump,
    bumpScale: 0.005,
    roughness: 0.4,
    metalness: 0.74,
  });
  const boomMat = new THREE.MeshStandardMaterial({
    color: '#cfd6dc',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.26,
    metalness: 0.88,
  });
  const elementMat = new THREE.MeshStandardMaterial({
    color: '#dde3e8',
    bumpMap: metalBump,
    bumpScale: 0.003,
    roughness: 0.22,
    metalness: 0.9,
  });
  const clampMat = new THREE.MeshStandardMaterial({ color: '#272e35', roughness: 0.72, metalness: 0.14 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#c84b28', roughness: 0.48, metalness: 0.1 });
  const coaxMat = new THREE.MeshStandardMaterial({ color: '#20252b', roughness: 0.78, metalness: 0.08 });
  disposables.push(terraceMat, mastMat, boomMat, elementMat, clampMat, capMat, coaxMat);

  // Outdoor test-range turntable deck + machined stainless perimeter bevel ring
  const deckGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.14, 48);
  const deck = new THREE.Mesh(deckGeo, terraceMat);
  deck.position.y = -0.07;
  deck.receiveShadow = true;
  scene.add(deck);

  const deckRimGeo = new THREE.TorusGeometry(3.22, 0.042, 14, 64);
  deckRimGeo.rotateX(Math.PI / 2);
  const deckRim = new THREE.Mesh(deckRimGeo, mastMat);
  deckRim.position.y = -0.015;
  scene.add(deckRim);
  disposables.push(deckRimGeo);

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

  // Weatherproof beveled feed balun box, N-type connector, bolted mast bracket & coax
  const balunGeo = createBeveledBox(0.18, 0.105, 0.15, 0.015);
  const balun = new THREE.Mesh(balunGeo, clampMat);
  balun.position.set(0, boomY + 0.02, fdZ + 0.02);
  scene.add(balun);

  const yagiBrassMat = new THREE.MeshStandardMaterial({ color: '#dfb242', roughness: 0.22, metalness: 0.92 });
  const yagiPtfeMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.56 });
  const yagiNConn = buildRfConnector(0.76, yagiBrassMat, yagiPtfeMat, coaxMat, disposables);
  yagiNConn.rotation.x = Math.PI;
  yagiNConn.position.set(0, boomY - 0.035, fdZ + 0.03);
  scene.add(yagiNConn);
  disposables.push(yagiBrassMat, yagiPtfeMat);

  addBoltCluster(
    scene,
    [
      [-0.22, 0.065, -0.05],
      [0.22, 0.065, -0.05],
      [0, 0.065, -0.27],
      [0, 0.065, 0.17],
      [-0.072, boomY - 0.02, -0.05],
      [0.072, boomY - 0.02, -0.05],
    ],
    'y',
    0.016,
    0.022,
    elementMat,
    disposables,
  );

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

  disposables.push(deckGeo, flangeGeo, mastGeo, boomGeo, mastClampGeo, clampGeo, endCapGeo, fdGeo, balunGeo, coaxGeo, shadow);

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
  addDaylightRig(scene, 'bench', disposables);

  const benchTex = createBenchGridTexture();
  const benchBump = createBenchMicroBump(disposables);
  const metalBump = createBrushedMetalBump(disposables);
  disposables.push(benchTex);

  const benchMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: benchTex,
    bumpMap: benchBump,
    bumpScale: 0.006,
    roughness: 0.78,
    metalness: 0.06,
  });
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: '#333c45',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.54,
    metalness: 0.42,
  });
  const alumCupMat = new THREE.MeshStandardMaterial({
    color: '#d7dde2',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.24,
    metalness: 0.88,
  });
  const copperCoilMat = new THREE.MeshStandardMaterial({
    color: '#dc8242',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.2,
    metalness: 0.92,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e0b342',
    bumpMap: metalBump,
    bumpScale: 0.003,
    roughness: 0.22,
    metalness: 0.92,
  });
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

  // Precision machined rotary support stand holding the helical antenna aimed along +Z at y = 0.92
  const axisY = 0.92;
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.08, 32);
  const colGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.86, 18);
  const hStand = buildMachinedStand(0.48, 0.78, 0.056, pedestalMat, alumCupMat, brassMat, disposables);
  hStand.position.set(0, 0, -0.58);
  scene.add(hStand);

  // Brushed aluminum circular ground reflector cup (facing +Z)
  const cupZ = -0.58;
  const cupRadius = 0.62;
  const discGeo = new THREE.CylinderGeometry(cupRadius, cupRadius, 0.048, 56);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, alumCupMat);
  disc.position.set(0, axisY, cupZ);
  disc.castShadow = true;
  scene.add(disc);

  // Raised cylindrical reflector rim around the ground cup + machined front lip ring + 12 perimeter rivets
  const rimGeo = new THREE.CylinderGeometry(cupRadius, cupRadius, 0.18, 56, 1, true);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, alumCupMat);
  rim.material.side = THREE.DoubleSide;
  rim.position.set(0, axisY, cupZ + 0.09);
  scene.add(rim);

  const cupLipGeo = new THREE.TorusGeometry(cupRadius, 0.014, 10, 56);
  const cupLip = new THREE.Mesh(cupLipGeo, alumCupMat);
  cupLip.position.set(0, axisY, cupZ + 0.18);
  scene.add(cupLip);
  disposables.push(cupLipGeo);

  const cupRivets: Array<[number, number, number]> = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cupRivets.push([Math.cos(a) * (cupRadius - 0.05), axisY + Math.sin(a) * (cupRadius - 0.05), cupZ + 0.028]);
  }
  addBoltCluster(scene, cupRivets, 'z', 0.012, 0.015, brassMat, disposables);

  // Precision brass Type-N coax feed port on the rear face
  const nPortGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 16);
  const hPtfe = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.56 });
  const hBoot = new THREE.MeshStandardMaterial({ color: '#222830', roughness: 0.78 });
  const nPort = buildRfConnector(1.1, brassMat, hPtfe, hBoot, disposables);
  nPort.rotation.x = -Math.PI / 2;
  nPort.position.set(0, axisY, cupZ - 0.05);
  scene.add(nPort);
  disposables.push(hPtfe, hBoot);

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
  addDaylightRig(scene, 'range', disposables);

  const concreteMat = rangeDeck(disposables);
  const metalBump = createBrushedMetalBump(disposables);

  // Segmented aerospace radio-telescope reflector panel-seam texture for LatheGeometry UVs
  const dishCanvas = document.createElement('canvas');
  dishCanvas.width = 512;
  dishCanvas.height = 512;
  const dCtx = dishCanvas.getContext('2d')!;
  const dGrad = dCtx.createLinearGradient(0, 0, 0, 512);
  dGrad.addColorStop(0, '#cfd6dc');
  dGrad.addColorStop(0.55, '#e3e8ec');
  dGrad.addColorStop(1, '#d8dfe5');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 512, 512);
  // 16 radial aluminum petal panel seams + 3 concentric structural rings
  dCtx.strokeStyle = 'rgba(56, 70, 82, 0.30)';
  dCtx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 512;
    dCtx.beginPath();
    dCtx.moveTo(x, 0);
    dCtx.lineTo(x, 512);
    dCtx.stroke();
  }
  for (const y of [128, 280, 420]) {
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    dCtx.lineTo(512, y);
    dCtx.stroke();
  }
  // Subtle micro-panel luminance variation
  for (let i = 0; i < 16; i++) {
    dCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(40,56,68,0.035)';
    dCtx.fillRect((i / 16) * 512, 0, 32, 512);
  }
  const dishPanelMap = new THREE.CanvasTexture(dishCanvas);
  dishPanelMap.colorSpace = THREE.SRGBColorSpace;
  dishPanelMap.wrapS = THREE.RepeatWrapping;
  dishPanelMap.anisotropy = 4;
  disposables.push(dishPanelMap);

  const steelPaintMat = new THREE.MeshStandardMaterial({ color: '#e6e4de', roughness: 0.44, metalness: 0.28 });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#45515c',
    bumpMap: metalBump,
    bumpScale: 0.005,
    roughness: 0.44,
    metalness: 0.62,
  });
  const dishAlumMat = new THREE.MeshStandardMaterial({
    color: '#f2f5f7',
    map: dishPanelMap,
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.26,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  const brassHornMat = new THREE.MeshStandardMaterial({
    color: '#dfb144',
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.22,
    metalness: 0.92,
  });
  const rayLineMat = new THREE.LineBasicMaterial({
    color: '#0e7c74',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  disposables.push(concreteMat, steelPaintMat, darkSteelMat, dishAlumMat, brassHornMat, rayLineMat);

  // Sunlit observatory turntable platform + machined steel perimeter bevel collar
  const padGeo = new THREE.CylinderGeometry(3.4, 3.6, 0.16, 48);
  const pad = new THREE.Mesh(padGeo, concreteMat);
  pad.position.y = -0.08;
  pad.receiveShadow = true;
  scene.add(pad);

  const padRimGeo = new THREE.TorusGeometry(3.42, 0.045, 14, 64);
  padRimGeo.rotateX(Math.PI / 2);
  const padRim = new THREE.Mesh(padRimGeo, darkSteelMat);
  padRim.position.y = -0.015;
  scene.add(padRim);
  disposables.push(padRimGeo);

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

  const yokeGeo = createBeveledBox(0.7, 0.3, 0.46, 0.024);
  const yoke = new THREE.Mesh(yokeGeo, darkSteelMat);
  yoke.position.set(0, dishCenterY - 0.12, -0.76);
  yoke.castShadow = true;
  scene.add(yoke);

  // Azimuth pedestal base anchor bolt circle + rear elevation drive motor & jackscrew
  const pedBolts: Array<[number, number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pedBolts.push([Math.cos(a) * 0.54, 0.225, -0.78 + Math.sin(a) * 0.54]);
  }
  addBoltCluster(scene, pedBolts, 'y', 0.022, 0.03, steelPaintMat, disposables);

  const motorGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.36, 18);
  motorGeo.rotateZ(Math.PI / 2);
  const motor = new THREE.Mesh(motorGeo, darkSteelMat);
  motor.position.set(0, dishCenterY - 0.12, -1.04);
  scene.add(motor);

  const jackGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.78, 12);
  const jack = new THREE.Mesh(jackGeo, steelPaintMat);
  jack.position.set(0, dishCenterY - 0.42, -0.58);
  jack.rotation.x = 0.52;
  scene.add(jack);
  disposables.push(motorGeo, jackGeo);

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
  const rimGeo = new THREE.TorusGeometry(dishR, 0.034, 14, 64);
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

  // Vertex corrugated conical feed horn with 3 concentric brass scalar choke rings
  const hornGeo = new THREE.CylinderGeometry(0.115, 0.055, 0.28, 28);
  hornGeo.rotateX(Math.PI / 2);
  const horn = new THREE.Mesh(hornGeo, brassHornMat);
  horn.position.set(0, dishCenterY, vertexZ + 0.16);
  scene.add(horn);

  for (const [r, zOff] of [
    [0.145, 0.27],
    [0.125, 0.22],
    [0.105, 0.17],
  ] as const) {
    const chokeGeo = new THREE.TorusGeometry(r, 0.011, 10, 32);
    const choke = new THREE.Mesh(chokeGeo, brassHornMat);
    choke.position.set(0, dishCenterY, vertexZ + zOff);
    scene.add(choke);
    disposables.push(chokeGeo);
  }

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
  const build = (): SpecimenSceneHandle => {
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
  };

  const handle = build();
  // Apply automatic PBR brushed-metal roughness/bump realism pass across all Chapters 1–8 hardware scenes
  if (!id.startsWith('prop-')) {
    const extraDisposables: Array<{ dispose: () => void }> = [];
    enhanceHardwareRealism(handle.scene, extraDisposables);
    const origDispose = handle.dispose;
    handle.dispose = () => {
      origDispose();
      extraDisposables.forEach((d) => d.dispose());
    };
  }
  return handle;
}
