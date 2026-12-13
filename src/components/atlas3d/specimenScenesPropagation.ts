import * as THREE from 'three';
import {
  addDaylightRig,
  createContactShadow,
  type SpecimenSceneHandle,
} from './specimenSceneUtils';
import {
  addAtmosphericSkyDome,
  addInstancedPineForest,
  addLuminousRayBundle,
  addStylizedClouds,
  buildBulletTrain,
  buildContainerShip,
  buildDetailedDish,
  buildDetailedSedan,
  buildLatticeTower,
  buildPatrolAircraft,
  buildSculptedTerrain,
  createConcreteFacadeTexture,
  createGlassCurtainTexture,
  createOceanSurfaceTexture,
  createRoadTexture,
  createSkipZoneTexture,
  type Disposable,
} from './propagationProps';

/* ============================================================================
 * 1. PROP-LOS-HSR (Ch09 §9.2-9.3): Sculpted Mountain Valley + Fresnel Volume
 *    + Two-Ray Highway Reflection + Architectural HSR Viaduct & Luneburg Lenses
 * ============================================================================ */
export function buildPropLosHsrScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  addDaylightRig(scene, '#c9dff3', 0.014);
  addAtmosphericSkyDome(scene, disposables, {
    zenith: '#4e8ecc',
    mid: '#a6cdec',
    horizon: '#f5e8d4',
    sunGlow: 'rgba(255, 236, 192, 0.82)',
  });
  addStylizedClouds(
    scene,
    [
      { x: -2.4, y: 2.35, z: -3.2, scale: 1.05 },
      { x: 1.65, y: 2.55, z: -3.5, scale: 1.2 },
    ],
    disposables,
  );

  // Sculpted continuous mountain valley heightfield (ridges at x = ±2.25, z = -0.62; dramatic central knoll)
  const heightAt = (x: number, z: number): number => {
    const dL = Math.hypot((x + 2.25) * 0.9, (z + 0.62) * 0.78);
    const dR = Math.hypot((x - 2.25) * 0.9, (z + 0.62) * 0.78);
    const dMid = Math.hypot(x * 1.12, (z + 0.68) * 1.05);
    const ridgeL = 0.88 * Math.exp(-dL * dL * 0.72);
    const ridgeR = 0.88 * Math.exp(-dR * dR * 0.72);
    const midHill = 0.54 * Math.exp(-dMid * dMid * 1.25);
    // Flatten valley corridor for highway (z ≈ 0.05) and HSR viaduct (z ≈ 1.2)
    const valleyMask = 1 - Math.exp(-Math.pow((z - 0.55) / 0.92, 2)) * 0.88;
    const micro = 0.045 * Math.sin(x * 2.1 + z * 1.4) * Math.cos(z * 2.3 - x * 0.8);
    return Math.max(0.0, (ridgeL + ridgeR + midHill) * valleyMask + micro * valleyMask);
  };

  const meadowCol = new THREE.Color('#6f9b69');
  const slopeCol = new THREE.Color('#4b7556');
  const rockCol = new THREE.Color('#807d70');
  const peakCol = new THREE.Color('#b6b2a3');
  const tmpCol = new THREE.Color();

  buildSculptedTerrain(scene, disposables, {
    width: 7.0,
    depth: 4.8,
    segX: 64,
    segZ: 44,
    baseY: -0.24,
    heightAt,
    colorAt: (_x, y, z) => {
      if (y < 0.14) return tmpCol.copy(meadowCol).offsetHSL(0, 0, Math.sin(z * 3) * 0.02).clone();
      if (y < 0.52) return tmpCol.copy(meadowCol).lerp(slopeCol, (y - 0.14) / 0.38).clone();
      if (y < 0.74) return tmpCol.copy(slopeCol).lerp(rockCol, (y - 0.52) / 0.22).clone();
      return tmpCol.copy(rockCol).lerp(peakCol, Math.min(1, (y - 0.74) / 0.18)).clone();
    },
    skirtColor: '#9e8e74',
    plinthTrimColor: '#cbbba2',
  });

  // Valley Highway Strip with lane markings (flat specular surface for two-ray reflection)
  const roadTex = createRoadTexture();
  roadTex.repeat.set(3, 1);
  const roadGeo = new THREE.PlaneGeometry(6.8, 0.48);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.position.set(0, 0.025, 0.14);
  road.receiveShadow = true;
  scene.add(road);

  // Clustered Instanced Pine Forest on flanking slopes & central hilltop (demonstrating 0.6 r1 clearance!)
  const treeCoords: Array<[number, number, number]> = [
    [-0.18, -0.72, 1.05], [0.16, -0.68, 0.95], [0.02, -0.52, 1.0],
    [-0.38, -0.82, 0.85], [0.36, -0.82, 0.88], [0.0, -0.96, 0.92],
    [-1.45, -0.95, 1.0], [-1.72, -1.22, 1.15], [-2.72, -0.98, 1.05], [-2.55, -0.18, 0.9],
    [-1.32, -0.45, 0.86], [-2.85, -0.45, 0.95],
    [1.45, -0.95, 1.0], [1.72, -1.22, 1.12], [2.72, -0.98, 1.02], [2.55, -0.18, 0.88],
    [1.32, -0.45, 0.84], [2.85, -0.45, 0.96],
    [-1.65, 0.65, 0.82], [-2.65, 0.72, 0.9], [1.85, 0.68, 0.85], [2.72, 0.66, 0.88],
  ];
  addInstancedPineForest(
    scene,
    treeCoords.map(([x, z, scale]) => ({ x, y: heightAt(x, z) - 0.01, z, scale })),
    disposables,
  );

  // Twin Open-Frame Steel Lattice Microwave Relay Towers on the flanking ridges
  const txBaseY = heightAt(-2.15, -0.62) - 0.03;
  const rxBaseY = heightAt(2.15, -0.62) - 0.03;
  buildLatticeTower(scene, -2.15, txBaseY, -0.62, 1.02, 0.14, 0.055, disposables, {
    redWhite: true,
    hasGallery: true,
  });
  buildLatticeTower(scene, 2.15, rxBaseY, -0.62, 1.02, 0.14, 0.055, disposables, {
    redWhite: true,
    hasGallery: true,
  });

  const txPos = new THREE.Vector3(-2.06, txBaseY + 0.92, -0.62);
  const rxPos = new THREE.Vector3(2.06, rxBaseY + 0.92, -0.62);
  buildDetailedDish(scene, txPos, rxPos, 0.85, disposables);
  buildDetailedDish(scene, rxPos, txPos, 0.85, disposables);

  // Foreground Architectural Concrete HSR Viaduct + Catenary Gantries + Fuxing Bullet Train + Luneburg Lenses
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#ddd9d0', roughness: 0.82, metalness: 0.04 });
  const railMat = new THREE.MeshStandardMaterial({ color: '#7a8691', roughness: 0.35, metalness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#5c6a76', roughness: 0.42, metalness: 0.72 });

  const viaductZ = 1.24;
  const deckY = 0.56;
  const deckGeo = new THREE.BoxGeometry(6.72, 0.12, 0.54);
  const deck = new THREE.Mesh(deckGeo, concreteMat);
  deck.position.set(0, deckY, viaductZ);
  deck.castShadow = true;
  deck.receiveShadow = true;
  scene.add(deck);

  // Acoustic edge parapets & twin steel rails
  const parapetGeo = new THREE.BoxGeometry(6.72, 0.065, 0.035);
  for (const dz of [-0.25, 0.25]) {
    const para = new THREE.Mesh(parapetGeo, concreteMat);
    para.position.set(0, deckY + 0.085, viaductZ + dz);
    scene.add(para);
  }
  const railGeo = new THREE.BoxGeometry(6.72, 0.016, 0.018);
  for (const dz of [-0.075, 0.075]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, deckY + 0.068, viaductZ + dz);
    scene.add(rail);
  }

  // Chamfered T-piers & overhead catenary masts
  const pierColGeo = new THREE.BoxGeometry(0.18, deckY - 0.05, 0.28);
  const pierCapGeo = new THREE.BoxGeometry(0.32, 0.08, 0.48);
  const catPostGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.44, 8);
  const catArmGeo = new THREE.BoxGeometry(0.016, 0.016, 0.32);
  for (const px of [-2.55, -0.85, 0.85, 2.55]) {
    const col = new THREE.Mesh(pierColGeo, concreteMat);
    col.position.set(px, (deckY - 0.05) * 0.5, viaductZ);
    col.castShadow = true;
    scene.add(col);

    const cap = new THREE.Mesh(pierCapGeo, concreteMat);
    cap.position.set(px, deckY - 0.08, viaductZ);
    scene.add(cap);

    const post = new THREE.Mesh(catPostGeo, steelMat);
    post.position.set(px, deckY + 0.26, viaductZ - 0.22);
    scene.add(post);

    const arm = new THREE.Mesh(catArmGeo, steelMat);
    arm.position.set(px, deckY + 0.42, viaductZ - 0.08);
    scene.add(arm);
  }

  // Articulated 3-car streamlined Fuxing Bullet Train gliding along the viaduct!
  const train = buildBulletTrain(disposables);
  train.position.set(-1.1, deckY + 0.075, viaductZ);
  scene.add(train);

  // Trackside Monopole with Twin Sculpted Gradient-Index Luneburg Lens Spheres
  const lensTowerX = 0.35;
  const lensTowerZ = 1.72;
  const hsrMastGeo = new THREE.CylinderGeometry(0.028, 0.048, 1.15, 14);
  const hsrMast = new THREE.Mesh(hsrMastGeo, steelMat);
  hsrMast.position.set(lensTowerX, 0.58, lensTowerZ);
  hsrMast.castShadow = true;
  scene.add(hsrMast);

  const crossBarGeo = new THREE.BoxGeometry(0.46, 0.032, 0.04);
  const crossBar = new THREE.Mesh(crossBarGeo, steelMat);
  crossBar.position.set(lensTowerX, 1.12, lensTowerZ - 0.04);
  scene.add(crossBar);

  const lensCoreMat = new THREE.MeshStandardMaterial({
    color: '#d95c1a',
    emissive: '#c84b10',
    emissiveIntensity: 0.45,
    roughness: 0.24,
  });
  const lensShellMat = new THREE.MeshPhysicalMaterial({
    color: '#f5b869',
    roughness: 0.18,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.54,
  });
  const lensRingMat = new THREE.MeshStandardMaterial({ color: '#c9973e', roughness: 0.28, metalness: 0.85 });
  const lensCoreGeo = new THREE.SphereGeometry(0.08, 18, 14);
  const lensShellGeo = new THREE.SphereGeometry(0.148, 24, 18);
  const lensRingGeo = new THREE.TorusGeometry(0.152, 0.012, 8, 28);
  lensRingGeo.rotateX(Math.PI / 2);
  for (const dx of [-0.18, 0.18]) {
    const core = new THREE.Mesh(lensCoreGeo, lensCoreMat);
    core.position.set(lensTowerX + dx, 1.14, lensTowerZ - 0.06);
    scene.add(core);
    const shell = new THREE.Mesh(lensShellGeo, lensShellMat);
    shell.position.copy(core.position);
    scene.add(shell);
    const ring = new THREE.Mesh(lensRingGeo, lensRingMat);
    ring.position.copy(core.position);
    scene.add(ring);
  }
  disposables.push(lensRingMat, lensRingGeo);

  /* --- Luminous Volumetric Wave Propagation Overlay --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  // Multi-layered First Fresnel Zone Ellipsoid (outer translucent shell + sculptural wireframe + traveling phase rings)
  const midPoint = new THREE.Vector3().addVectors(txPos, rxPos).multiplyScalar(0.5);
  const span = txPos.distanceTo(rxPos);
  const fresnelGeo = new THREE.SphereGeometry(1, 36, 22);
  const fresnelShellMat = new THREE.MeshStandardMaterial({
    color: '#19a79b',
    emissive: '#0e7c74',
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.24,
    roughness: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fresnelWireMat = new THREE.MeshBasicMaterial({
    color: '#0c6b63',
    wireframe: true,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const fresnelShell = new THREE.Mesh(fresnelGeo, fresnelShellMat);
  fresnelShell.position.copy(midPoint);
  fresnelShell.scale.set(span * 0.5, 0.48, 0.48);
  fresnelShell.renderOrder = 4;
  fieldGroup.add(fresnelShell);

  const fresnelWire = new THREE.Mesh(fresnelGeo, fresnelWireMat);
  fresnelWire.position.copy(midPoint);
  fresnelWire.scale.set(span * 0.5, 0.48, 0.48);
  fieldGroup.add(fresnelWire);

  // Direct LOS luminous core ray + animated traveling Fresnel phase-front rings!
  const losCurve = new THREE.LineCurve3(txPos, rxPos);
  const losBundle = addLuminousRayBundle(fieldGroup, losCurve, '#18bfb2', 0.016, 3, disposables);

  const phaseRingGeo = new THREE.TorusGeometry(0.44, 0.012, 8, 36);
  phaseRingGeo.rotateY(Math.PI / 2);
  const phaseRings: THREE.Mesh[] = [];
  const phaseRingMats: THREE.MeshBasicMaterial[] = [];
  for (let k = 0; k < 4; k++) {
    const rm = new THREE.MeshBasicMaterial({ color: '#42e8d8', transparent: true, opacity: 0.55 });
    const ring = new THREE.Mesh(phaseRingGeo, rm);
    ring.position.copy(midPoint);
    fieldGroup.add(ring);
    phaseRings.push(ring);
    phaseRingMats.push(rm);
    disposables.push(rm);
  }

  // Crisp Golden Two-Ray Specular V-Bounce hitting valley road + concentric interference ripple
  const bounceHit = new THREE.Vector3(0, 0.04, 0.14);
  const bouncePath = new THREE.CurvePath<THREE.Vector3>();
  bouncePath.add(new THREE.LineCurve3(txPos, bounceHit));
  bouncePath.add(new THREE.LineCurve3(bounceHit, rxPos));
  const bounceBundle = addLuminousRayBundle(fieldGroup, bouncePath, '#e8832c', 0.016, 2, disposables);

  const rippleGeo = new THREE.RingGeometry(0.11, 0.17, 28);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#e8832c',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ripple = new THREE.Mesh(rippleGeo, rippleMat);
  ripple.position.set(0, 0.04, 0.14);
  fieldGroup.add(ripple);

  // Bidirectional Shimmering Amber Corridor Beams from Twin Luneburg Lenses along the HSR viaduct
  const hsrBeamMat = new THREE.MeshBasicMaterial({
    color: '#e07524',
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneGeo = new THREE.ConeGeometry(0.24, 2.55, 24, 1, true);
  const beamL = new THREE.Mesh(coneGeo, hsrBeamMat);
  beamL.rotation.z = -Math.PI / 2;
  beamL.rotation.y = -0.15;
  beamL.position.set(lensTowerX - 1.4, 0.96, 1.46);
  fieldGroup.add(beamL);

  const beamR = new THREE.Mesh(coneGeo, hsrBeamMat);
  beamR.rotation.z = Math.PI / 2;
  beamR.rotation.y = 0.15;
  beamR.position.set(lensTowerX + 1.45, 0.96, 1.46);
  fieldGroup.add(beamR);

  disposables.push(
    roadTex, roadGeo, roadMat, concreteMat, railMat, steelMat,
    deckGeo, parapetGeo, railGeo, pierColGeo, pierCapGeo, catPostGeo, catArmGeo,
    hsrMastGeo, crossBarGeo, lensCoreMat, lensShellMat, lensCoreGeo, lensShellGeo,
    fresnelGeo, fresnelShellMat, fresnelWireMat, phaseRingGeo, rippleGeo, rippleMat,
    hsrBeamMat, coneGeo,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, _dt: number) => {
    fieldGroup.visible = showPattern;
    losBundle.update(wavePhase, 1.0);
    bounceBundle.update((wavePhase + 0.15) % 1, 1.0);

    phaseRings.forEach((ring, k) => {
      const p = (wavePhase + k / phaseRings.length) % 1;
      ring.position.lerpVectors(txPos, rxPos, p);
      // Ellipsoidal radius profile sin(π p)
      const rScale = Math.sin(p * Math.PI);
      ring.scale.setScalar(Math.max(0.08, rScale));
      phaseRingMats[k].opacity = rScale * 0.68;
    });

    const rp = 0.5 + 0.5 * Math.sin(wavePhase * Math.PI * 6);
    ripple.scale.setScalar(0.85 + rp * 0.45);
    rippleMat.opacity = 0.4 + rp * 0.45;

    // Articulated Fuxing bullet train gliding proudly along the HSR viaduct center
    train.position.x = -1.35 + ((wavePhase * 1.1) % 1) * 3.1;
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. PROP-GROUND-WAVE (Ch09 §9.5): Curved Maritime Ocean Dome + Coastal HFSWR
 *    Array & Lighthouse + Creeping Surface Wavefront Curtains + Container Vessel
 * ============================================================================ */
export function buildPropGroundWaveScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  addDaylightRig(scene, '#c4dcf2', 0.014);
  addAtmosphericSkyDome(scene, disposables, {
    zenith: '#4284c4',
    mid: '#9ec8ea',
    horizon: '#f4e6d2',
    sunGlow: 'rgba(255, 236, 192, 0.8)',
  });
  addStylizedClouds(
    scene,
    [
      { x: -1.8, y: 2.35, z: -3.2, scale: 1.0 },
      { x: 2.1, y: 2.45, z: -3.4, scale: 1.12 },
    ],
    disposables,
  );

  const oceanTex = createOceanSurfaceTexture();
  oceanTex.repeat.set(3, 3);
  const seaMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    roughness: 0.44,
    metalness: 0.14,
  });
  const rimPlinthMat = new THREE.MeshStandardMaterial({ color: '#c4b49a', roughness: 0.65, metalness: 0.12 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: '#b59d74', roughness: 0.92 });
  const turfMat = new THREE.MeshStandardMaterial({ color: '#588254', roughness: 0.9 });
  const rodMat = new THREE.MeshStandardMaterial({ color: '#2b3c4a', roughness: 0.3, metalness: 0.85 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#d87e42', roughness: 0.26, metalness: 0.9 });
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: '#f5f4ef', roughness: 0.4 });
  const redPaintMat = new THREE.MeshStandardMaterial({ color: '#c84b28', roughness: 0.45 });
  const horizonMat = new THREE.LineDashedMaterial({ color: '#173f57', dashSize: 0.18, gapSize: 0.09 });
  disposables.push(
    oceanTex, seaMat, rimPlinthMat, cliffMat, turfMat,
    rodMat, copperMat, whitePaintMat, redPaintMat, horizonMat,
  );

  // Curved Earth Maritime Cap (R = 10.6 centered at y = -9.95)
  const earthR = 10.6;
  const earthCy = -9.95;
  const surfaceY = (x: number, z = 0) =>
    earthCy + Math.sqrt(Math.max(1, earthR * earthR - x * x - z * z));

  const seaGeo = new THREE.SphereGeometry(earthR, 64, 36, 0, Math.PI * 2, 0, 0.34);
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.position.set(0, earthCy, 0);
  sea.receiveShadow = true;
  scene.add(sea);

  // Subtle architectural curved cutaway rim beneath the Earth cap
  const baseRadius = earthR * Math.sin(0.34);
  const rimY = earthCy + earthR * Math.cos(0.34);
  const rimGeo = new THREE.TorusGeometry(baseRadius, 0.055, 12, 64);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimPlinthMat);
  rim.position.y = rimY;
  scene.add(rim);

  // Left Sculpted Coastal Headland Bluff + Turf Cap + Operations Station & Mini Lighthouse
  const headlandX = -2.18;
  const headlandY = surfaceY(headlandX, 0);
  const bluffGeo = new THREE.CylinderGeometry(1.08, 1.38, 0.42, 24);
  const bluff = new THREE.Mesh(bluffGeo, cliffMat);
  bluff.position.set(headlandX, headlandY - 0.14, 0);
  bluff.rotation.z = 0.2;
  bluff.castShadow = true;
  scene.add(bluff);

  const turfGeo = new THREE.CylinderGeometry(1.02, 1.09, 0.06, 24);
  const turf = new THREE.Mesh(turfGeo, turfMat);
  turf.position.set(headlandX - 0.03, headlandY + 0.08, 0);
  turf.rotation.z = 0.2;
  scene.add(turf);

  // Radar operations shelter + miniature coastal lighthouse behind the HFSWR line
  const opsGeo = new THREE.BoxGeometry(0.34, 0.18, 0.42);
  const ops = new THREE.Mesh(opsGeo, whitePaintMat);
  ops.position.set(-2.45, surfaceY(-2.45, -0.35) + 0.14, -0.35);
  ops.rotation.z = 0.2;
  ops.castShadow = true;
  scene.add(ops);

  const lhBodyGeo = new THREE.CylinderGeometry(0.038, 0.062, 0.36, 12);
  const lh = new THREE.Mesh(lhBodyGeo, whitePaintMat);
  lh.position.set(-2.42, surfaceY(-2.42, 0.45) + 0.24, 0.45);
  scene.add(lh);
  const lhCapGeo = new THREE.ConeGeometry(0.055, 0.09, 12);
  const lhCap = new THREE.Mesh(lhCapGeo, redPaintMat);
  lhCap.position.set(-2.42, surfaceY(-2.42, 0.45) + 0.46, 0.45);
  scene.add(lhCap);

  // 10-Element Coastal HFSWR Vertical Monopole Array + Insulated Bases + Radial Copper Ground Screen!
  const monopGeo = new THREE.CylinderGeometry(0.011, 0.017, 0.78, 10);
  const baseBoxGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  const radialWireGeo = new THREE.BoxGeometry(0.42, 0.008, 0.008);
  const busGeo = new THREE.BoxGeometry(0.018, 0.018, 2.25);

  const bus = new THREE.Mesh(busGeo, copperMat);
  bus.position.set(-1.95, surfaceY(-1.95, 0) + 0.07, 0);
  scene.add(bus);

  for (let i = 0; i < 10; i++) {
    const mz = -1.08 + (i / 9) * 2.16;
    const mx = -1.86;
    const my = surfaceY(mx, mz) + 0.04;

    const rod = new THREE.Mesh(monopGeo, rodMat);
    rod.position.set(mx, my + 0.39, mz);
    rod.castShadow = true;
    scene.add(rod);

    const bBox = new THREE.Mesh(baseBoxGeo, redPaintMat);
    bBox.position.set(mx, my + 0.03, mz);
    scene.add(bBox);

    // Copper radial ground wires plunging down into the saltwater surf
    const gnd = new THREE.Mesh(radialWireGeo, copperMat);
    gnd.position.set(mx + 0.2, my - 0.02, mz);
    gnd.rotation.z = -0.14;
    scene.add(gnd);
  }

  // Beyond the Optical Horizon: Multi-Part Container Vessel + Swept-Wing AWACS Patrol Aircraft!
  const shipX = 1.98;
  const ship = buildContainerShip(disposables);
  ship.position.set(shipX, surfaceY(shipX, 0.06) - 0.01, 0.06);
  ship.rotation.z = -Math.atan2(shipX, earthR);
  scene.add(ship);

  const aircraft = buildPatrolAircraft(disposables, true);
  aircraft.position.set(1.62, surfaceY(1.62) + 0.48, -0.52);
  scene.add(aircraft);

  /* --- Luminous Wave Propagation Field --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  // Straight Optical Horizon Tangent Line + Translucent Shadow-Zone Curtain beneath LOS
  const pLos0 = new THREE.Vector3(-1.86, surfaceY(-1.86) + 0.78, 0);
  const pLos1 = new THREE.Vector3(2.65, surfaceY(-1.86) + 1.54, 0);
  const losGeo = new THREE.BufferGeometry().setFromPoints([pLos0, pLos1]);
  const losLine = new THREE.Line(losGeo, horizonMat);
  losLine.computeLineDistances();
  fieldGroup.add(losLine);

  // 6 Animated Curved Vertical-Polarization Aquamarine Surface-Wave Curtains hugging Earth curvature!
  const waveRibs: THREE.Mesh[] = [];
  const waveMats: THREE.MeshBasicMaterial[] = [];
  const ribGeo = new THREE.TorusGeometry(0.76, 0.022, 10, 32, Math.PI * 0.56);
  ribGeo.rotateY(Math.PI / 2);
  ribGeo.rotateX(-Math.PI * 0.28);
  for (let k = 0; k < 6; k++) {
    const m = new THREE.MeshBasicMaterial({
      color: k % 2 === 0 ? '#2ae8d4' : '#65f5e6',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ribGeo, m);
    mesh.renderOrder = 5;
    fieldGroup.add(mesh);
    waveRibs.push(mesh);
    waveMats.push(m);
    disposables.push(m);
  }

  // Forward Creeping Surface-Wave Path + Returning Warm-Orange OTH Doppler Echo Bundle
  const fwdPts: THREE.Vector3[] = [];
  const echoPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const xf = -1.82 + t * 3.82;
    fwdPts.push(new THREE.Vector3(xf, surfaceY(xf) + 0.14, -0.14));
    const xe = 1.98 - t * 3.84;
    echoPts.push(new THREE.Vector3(xe, surfaceY(xe) + 0.22 + Math.sin(t * Math.PI) * 0.16, 0.18));
  }
  const fwdBundle = addLuminousRayBundle(
    fieldGroup,
    new THREE.CatmullRomCurve3(fwdPts),
    '#1cd4c2',
    0.015,
    3,
    disposables,
  );
  const echoBundle = addLuminousRayBundle(
    fieldGroup,
    new THREE.CatmullRomCurve3(echoPts),
    '#ee842c',
    0.016,
    2,
    disposables,
  );

  disposables.push(
    seaGeo, rimGeo, bluffGeo, turfGeo, opsGeo, lhBodyGeo, lhCapGeo,
    monopGeo, baseBoxGeo, radialWireGeo, busGeo, losGeo, ribGeo,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, _dt: number) => {
    fieldGroup.visible = showPattern;
    waveRibs.forEach((rib, k) => {
      const p = (wavePhase + k / waveRibs.length) % 1;
      const x = -1.78 + p * 3.92;
      rib.position.set(x, surfaceY(x) + 0.14, 0);
      rib.rotation.z = -Math.atan2(x, earthR);
      rib.scale.setScalar(0.58 + p * 1.15);
      waveMats[k].opacity = Math.sin(p * Math.PI) * 0.88;
    });
    fwdBundle.update(wavePhase, 1.0);
    echoBundle.update((wavePhase + 0.25) % 1, 1.15);
    aircraft.position.x = 1.85 - Math.sin(wavePhase * Math.PI * 2) * 0.36;
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. PROP-TROPOSCATTER (Ch10 §10.1): Sculpted Snow-Capped Alpine Range
 *    + Dual-Dish Diversity Tactical Shelters + Luminous Turbulent Scattering Cloud
 * ============================================================================ */
export function buildPropTroposcatterScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  addDaylightRig(scene, '#c4dbf0', 0.014);
  addAtmosphericSkyDome(scene, disposables, {
    zenith: '#3e7cbd',
    mid: '#9ac5e8',
    horizon: '#f2e4d0',
    sunGlow: 'rgba(255, 234, 190, 0.8)',
  });
  addStylizedClouds(
    scene,
    [
      { x: -2.25, y: 2.52, z: -3.2, scale: 1.05 },
      { x: 2.35, y: 2.48, z: -3.3, scale: 1.15 },
    ],
    disposables,
  );

  // Dramatic sculpted craggy Alpine massif completely severing LOS between x = -2.14 and x = +2.14!
  const heightAt = (x: number, z: number): number => {
    const mainPeak = 1.56 * Math.exp(-(x * x * 1.35 + (z + 0.1) * (z + 0.1) * 0.62));
    const flank1 = 1.08 * Math.exp(-((x + 0.56) * (x + 0.56) * 2.1 + (z - 0.65) * (z - 0.65) * 1.45));
    const flank2 = 0.98 * Math.exp(-((x - 0.58) * (x - 0.58) * 1.95 + (z + 0.7) * (z + 0.7) * 1.5));
    // Ridged Alpine crag noise for sharp granite facets
    const ridge1 = 1 - Math.abs(Math.sin(x * 2.6 + z * 1.7));
    const ridge2 = 1 - Math.abs(Math.cos(x * 4.2 - z * 2.9));
    const crag = (0.18 * ridge1 + 0.09 * ridge2) * Math.exp(-x * x * 0.75);
    // Raised flat tactical plateaus on left & right edges
    const platL = 0.34 * Math.exp(-Math.pow((x + 2.16) / 1.02, 4));
    const platR = 0.34 * Math.exp(-Math.pow((x - 2.16) / 1.02, 4));
    return Math.max(0.0, mainPeak + flank1 + flank2 + crag + platL + platR);
  };

  const grassCol = new THREE.Color('#567e56');
  const slateCol = new THREE.Color('#3f5954');
  const graniteCol = new THREE.Color('#5f6c78');
  const snowCol = new THREE.Color('#eaf1f8');
  const tmpC = new THREE.Color();

  buildSculptedTerrain(scene, disposables, {
    width: 7.0,
    depth: 4.8,
    segX: 56,
    segZ: 38,
    baseY: -0.24,
    heightAt,
    flatShading: true,
    colorAt: (x, y, z) => {
      const slopeBias = Math.sin(x * 3.1 + z * 2.4) * 0.04;
      if (y < 0.42) return tmpC.copy(grassCol).offsetHSL(0, 0, slopeBias).clone();
      if (y < 0.88) return tmpC.copy(grassCol).lerp(slateCol, (y - 0.42) / 0.46).clone();
      if (y < 1.24) return tmpC.copy(slateCol).lerp(graniteCol, (y - 0.88) / 0.36).clone();
      return tmpC.copy(graniteCol).lerp(snowCol, Math.min(1, (y - 1.24) / 0.28)).clone();
    },
    skirtColor: '#8d8678',
    plinthTrimColor: '#c4b8a2',
  });

  // Foothill pine groves framing both sides of the Alpine range
  const foothillTrees: Array<[number, number, number]> = [
    [-1.42, -0.95, 0.95], [-1.32, 0.85, 0.9], [-1.58, 1.15, 1.0], [-1.52, -1.32, 0.92],
    [-2.72, -1.05, 0.88], [-2.78, 0.95, 0.95], [-1.15, 1.35, 0.86],
    [1.42, -0.95, 0.95], [1.32, 0.85, 0.92], [1.58, 1.15, 0.98], [1.52, -1.32, 0.9],
    [2.72, -1.05, 0.88], [2.78, 0.95, 0.92], [1.15, 1.35, 0.88],
    [-0.95, -1.45, 0.92], [0.95, -1.45, 0.94],
  ];
  addInstancedPineForest(
    scene,
    foothillTrees.map(([x, z, scale]) => ({ x, y: heightAt(x, z) - 0.01, z, scale })),
    disposables,
  );

  // High-altitude Turbulent Common Scattering Volume target directly above snowy massif
  const scatterCenter = new THREE.Vector3(0, 2.38, 0);

  // Left & Right Tactical Troposcatter Stations (Detailed Shelter + Generator + Dual 3m C-Band Dishes!)
  const shelterMat = new THREE.MeshStandardMaterial({ color: '#4d6054', roughness: 0.62, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d9d6ce', roughness: 0.5 });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.42, metalness: 0.68 });
  const shelterGeo = new THREE.BoxGeometry(0.56, 0.3, 0.42);
  const roofAcGeo = new THREE.BoxGeometry(0.22, 0.08, 0.18);
  const pedGeo = new THREE.CylinderGeometry(0.048, 0.072, 0.48, 14);
  const padGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.05, 16);

  for (const side of [-1, 1]) {
    const sx = side * 2.14;
    const sy = heightAt(sx, 0);

    const sh = new THREE.Mesh(shelterGeo, shelterMat);
    sh.position.set(sx + side * 0.24, sy + 0.14, 0);
    sh.castShadow = true;
    scene.add(sh);

    const ac = new THREE.Mesh(roofAcGeo, trimMat);
    ac.position.set(sx + side * 0.24, sy + 0.33, 0);
    scene.add(ac);

    // Dual Space-Diversity 3-meter C-Band Parabolic Dishes aimed grazing the snowy summit!
    for (const dz of [-0.46, 0.46]) {
      const py = heightAt(sx, dz);
      const pad = new THREE.Mesh(padGeo, trimMat);
      pad.position.set(sx, py + 0.02, dz);
      scene.add(pad);

      const ped = new THREE.Mesh(pedGeo, mastMat);
      ped.position.set(sx, py + 0.26, dz);
      scene.add(ped);

      buildDetailedDish(
        scene,
        new THREE.Vector3(sx, py + 0.58, dz),
        scatterCenter,
        1.18,
        disposables,
      );
    }
  }

  /* --- Luminous Multi-Layer Troposcatter Beams & Turbulent Atmospheric Eddies --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const txBeamMat = new THREE.MeshBasicMaterial({
    color: '#149e92',
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rxBeamMat = new THREE.MeshBasicMaterial({
    color: '#e07a24',
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const buildGrazingCone = (from: THREE.Vector3, to: THREE.Vector3, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const cGeo = new THREE.ConeGeometry(0.36, len, 28, 1, true);
    const mesh = new THREE.Mesh(cGeo, mat);
    mesh.position.addVectors(from, to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    mesh.renderOrder = 4;
    fieldGroup.add(mesh);
    disposables.push(cGeo);
  };
  const txOrigin = new THREE.Vector3(-2.08, heightAt(-2.14, 0) + 0.62, 0);
  const rxOrigin = new THREE.Vector3(2.08, heightAt(2.14, 0) + 0.62, 0);
  buildGrazingCone(txOrigin, scatterCenter, txBeamMat);
  buildGrazingCone(rxOrigin, scatterCenter, rxBeamMat);

  // Swirling Luminous Turbulent Common Scattering Volume + 48 Instanced Twinkling Refractive Eddies!
  const eddyGroup = new THREE.Group();
  eddyGroup.position.copy(scatterCenter);
  fieldGroup.add(eddyGroup);

  const outerEddyMat = new THREE.MeshStandardMaterial({
    color: '#52dcd0',
    emissive: '#168f86',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.24,
    roughness: 0.3,
    depthWrite: false,
  });
  const innerEddyMat = new THREE.MeshStandardMaterial({
    color: '#ffb566',
    emissive: '#d86920',
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.42,
    roughness: 0.35,
    depthWrite: false,
  });
  const cloudGeo = new THREE.IcosahedronGeometry(0.32, 2);
  const outerCloud = new THREE.Mesh(cloudGeo, outerEddyMat);
  outerCloud.scale.set(1.65, 0.85, 1.15);
  eddyGroup.add(outerCloud);

  const innerCoords: Array<[number, number, number, number]> = [
    [0, 0, 0, 0.92], [-0.3, -0.04, 0.14, 0.64], [0.3, -0.05, -0.12, 0.68],
    [0.08, 0.16, -0.16, 0.56], [-0.14, -0.1, -0.2, 0.52],
  ];
  for (const [bx, by, bz, sc] of innerCoords) {
    const m = new THREE.Mesh(cloudGeo, innerEddyMat);
    m.position.set(bx, by, bz);
    m.scale.setScalar(sc);
    eddyGroup.add(m);
  }

  // 48 Instanced Sparkling Atmospheric Turbulence Particles inside the Common Volume
  const sparkGeo = new THREE.OctahedronGeometry(0.028, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const phi = i * 2.39996;
    const rad = 0.15 + ((i * 37) % 100) / 160;
    const sy = ((i * 53) % 100 - 50) / 220;
    dummy.position.set(Math.cos(phi) * rad * 1.4, sy, Math.sin(phi) * rad * 0.95);
    dummy.scale.setScalar(0.65 + (i % 4) * 0.25);
    dummy.updateMatrix();
    sparkInst.setMatrixAt(i, dummy.matrix);
  }
  sparkInst.instanceMatrix.needsUpdate = true;
  sparkInst.computeBoundingSphere();
  eddyGroup.add(sparkInst);

  // Dual Forward-Scattered Luminous Ray Arcs leaping across the snowy Alpine ridge
  const mainArc = new THREE.CatmullRomCurve3([
    txOrigin,
    new THREE.Vector3(-1.08, 1.65, -0.12),
    scatterCenter,
    new THREE.Vector3(1.08, 1.65, 0.12),
    rxOrigin,
  ]);
  const mainBundle = addLuminousRayBundle(fieldGroup, mainArc, '#ee842c', 0.018, 3, disposables);

  const divArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.08, heightAt(-2.14, 0.46) + 0.62, 0.42),
    new THREE.Vector3(-0.96, 1.68, 0.28),
    new THREE.Vector3(0, 2.28, 0.18),
    new THREE.Vector3(0.96, 1.68, 0.28),
    new THREE.Vector3(2.08, heightAt(2.14, 0.46) + 0.62, 0.42),
  ]);
  const divBundle = addLuminousRayBundle(fieldGroup, divArc, '#1bc9ba', 0.013, 2, disposables);

  disposables.push(
    shelterMat, trimMat, mastMat, shelterGeo, roofAcGeo, pedGeo, padGeo,
    txBeamMat, rxBeamMat, outerEddyMat, innerEddyMat, cloudGeo, sparkGeo, sparkMat,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, _dt: number) => {
    fieldGroup.visible = showPattern;
    eddyGroup.rotation.y = wavePhase * Math.PI * 2;
    innerEddyMat.emissiveIntensity = 0.42 + 0.35 * Math.sin(wavePhase * Math.PI * 4);
    mainBundle.update(wavePhase, 1.0);
    divBundle.update((wavePhase + 0.35) % 1, 1.0);
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. PROP-SKYWAVE-HF (Ch11 §11.3): Curved Earth + Red/White Lattice HF Curtain
 *    + Dual-Layer F2 Plasma Ionosphere + Skip Zone + Multi-Ray Refracted Arcs
 * ============================================================================ */
export function buildPropSkywaveHfScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  addDaylightRig(scene, '#bcd6ee', 0.013);
  addAtmosphericSkyDome(scene, disposables, {
    zenith: '#2c629c',
    mid: '#87b8e0',
    horizon: '#f0e4d2',
    sunGlow: 'rgba(255, 234, 192, 0.72)',
  });

  const oceanTex = createOceanSurfaceTexture();
  oceanTex.repeat.set(3, 3);
  const earthMat = new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.44, metalness: 0.14 });
  const rimPlinthMat = new THREE.MeshStandardMaterial({ color: '#c4b49a', roughness: 0.62, metalness: 0.12 });
  const landMat = new THREE.MeshStandardMaterial({ color: '#5f8a58', roughness: 0.9 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: '#b49e77', roughness: 0.88 });
  const wireMat = new THREE.LineBasicMaterial({ color: '#2b3a47', transparent: true, opacity: 0.82 });
  const copperWireMat = new THREE.LineBasicMaterial({ color: '#d87e42', transparent: true, opacity: 0.92 });
  const bldgMat = new THREE.MeshStandardMaterial({ color: '#f3f1eb', roughness: 0.48 });
  disposables.push(oceanTex, earthMat, rimPlinthMat, landMat, cliffMat, wireMat, copperWireMat, bldgMat);

  // Curved Earth Maritime Cap (R = 10.8)
  const earthR = 10.8;
  const earthCy = -10.15;
  const surfY = (x: number, z = 0) =>
    earthCy + Math.sqrt(Math.max(1, earthR * earthR - x * x - z * z));

  const earthGeo = new THREE.SphereGeometry(earthR, 64, 36, 0, Math.PI * 2, 0, 0.35);
  const earth = new THREE.Mesh(earthGeo, earthMat);
  earth.position.set(0, earthCy, 0);
  earth.receiveShadow = true;
  scene.add(earth);

  const rimR = earthR * Math.sin(0.35);
  const rimY = earthCy + earthR * Math.cos(0.35);
  const rimGeo = new THREE.TorusGeometry(rimR, 0.055, 12, 64);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimPlinthMat);
  rim.position.y = rimY;
  scene.add(rim);

  // Left Sculpted Coastal Landmass for HF Shortwave Curtain Station
  const landX = -2.08;
  const landGeo = new THREE.CylinderGeometry(1.06, 1.32, 0.36, 24);
  const land = new THREE.Mesh(landGeo, cliffMat);
  land.position.set(landX, surfY(landX) - 0.12, 0);
  land.rotation.z = 0.2;
  scene.add(land);

  const turfGeo = new THREE.CylinderGeometry(1.0, 1.07, 0.06, 24);
  const turf = new THREE.Mesh(turfGeo, landMat);
  turf.position.set(landX - 0.02, surfY(landX) + 0.07, 0);
  turf.rotation.z = 0.2;
  scene.add(turf);

  const txHouseGeo = new THREE.BoxGeometry(0.36, 0.16, 0.32);
  const txHouse = new THREE.Mesh(txHouseGeo, bldgMat);
  txHouse.position.set(-2.45, surfY(-2.45) + 0.13, 0);
  txHouse.rotation.z = 0.2;
  scene.add(txHouse);

  // Twin Open-Frame Red/White Guyed Steel Lattice HF Towers + Multi-Tier Horizontal Wire Curtain!
  const txX = -1.94;
  const txBaseY = surfY(txX) + 0.05;
  buildLatticeTower(scene, txX, txBaseY, -0.52, 1.05, 0.11, 0.042, disposables, { redWhite: true });
  buildLatticeTower(scene, txX, txBaseY, 0.52, 1.05, 0.11, 0.042, disposables, { redWhite: true });

  // Horizontal active dipole curtain elements (copper) + tension guy wires (slate)
  const curtainPts: number[] = [];
  for (const h of [0.92, 0.76, 0.6]) {
    curtainPts.push(txX, txBaseY + h, -0.5, txX, txBaseY + h, 0.5);
  }
  const curtainGeo = new THREE.BufferGeometry();
  curtainGeo.setAttribute('position', new THREE.Float32BufferAttribute(curtainPts, 3));
  scene.add(new THREE.LineSegments(curtainGeo, copperWireMat));

  const guyPts = [
    txX, txBaseY + 0.96, -0.52, txX - 0.5, txBaseY, -0.92,
    txX, txBaseY + 0.96, -0.52, txX + 0.36, txBaseY - 0.08, -0.92,
    txX, txBaseY + 0.96, 0.52, txX - 0.5, txBaseY, 0.92,
    txX, txBaseY + 0.96, 0.52, txX + 0.36, txBaseY - 0.08, 0.92,
  ];
  const guyGeo = new THREE.BufferGeometry();
  guyGeo.setAttribute('position', new THREE.Float32BufferAttribute(guyPts, 3));
  scene.add(new THREE.LineSegments(guyGeo, wireMat));

  // Beyond Skip Zone: Multi-Part OTH Container Ship + Swept-Wing High-Altitude Jet!
  const rxX = 1.86;
  const ship = buildContainerShip(disposables);
  ship.position.set(rxX, surfY(rxX) - 0.01, 0.05);
  ship.rotation.z = -Math.atan2(rxX, earthR);
  scene.add(ship);

  const jet = buildPatrolAircraft(disposables, false);
  jet.position.set(1.56, surfY(1.56) + 0.84, -0.4);
  scene.add(jet);

  /* --- Luminous Dual-Layer F2 Ionosphere Plasma Canopy + Skip Zone + Refracted Skywave Arcs --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const f2ShellGeo = new THREE.SphereGeometry(earthR + 1.88, 48, 22, 0, Math.PI * 2, 0, 0.29);
  const f2InnerGeo = new THREE.SphereGeometry(earthR + 1.72, 40, 18, 0, Math.PI * 2, 0, 0.27);
  const f2OuterMat = new THREE.MeshStandardMaterial({
    color: '#19bfb2',
    emissive: '#0c8279',
    emissiveIntensity: 0.46,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const f2WireMat = new THREE.MeshBasicMaterial({
    color: '#52f0e4',
    wireframe: true,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const f2Outer = new THREE.Mesh(f2ShellGeo, f2OuterMat);
  f2Outer.position.set(0, earthCy, 0);
  f2Outer.renderOrder = 4;
  fieldGroup.add(f2Outer);

  const f2Grid = new THREE.Mesh(f2InnerGeo, f2WireMat);
  f2Grid.position.set(0, earthCy, 0);
  fieldGroup.add(f2Grid);

  // True Curved Spherical Skip-Zone Hatched Band conforming smoothly to Earth curvature between coast & target!
  const skipTex = createSkipZoneTexture();
  const skipArcGeo = new THREE.PlaneGeometry(2.1, 1.08, 24, 12);
  skipArcGeo.rotateX(-Math.PI / 2);
  const skipPos = skipArcGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < skipPos.count; i++) {
    const sx = skipPos.getX(i) - 0.08;
    const sz = skipPos.getZ(i);
    skipPos.setXYZ(i, sx, surfY(sx, sz) + 0.032, sz);
  }
  skipArcGeo.computeVertexNormals();
  const skipMat = new THREE.MeshBasicMaterial({
    map: skipTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skipMesh = new THREE.Mesh(skipArcGeo, skipMat);
  skipMesh.renderOrder = 3;
  fieldGroup.add(skipMesh);
  disposables.push(skipTex);

  // Two Golden-Amber F2 Refracted Skywave Luminous Bundles (Smooth continuous bending inside F2!)
  const skyCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(txX, txBaseY + 0.88, 0),
    new THREE.Vector3(-0.92, 2.02, 0),
    new THREE.Vector3(0.02, 2.46, 0),
    new THREE.Vector3(0.98, 2.02, 0),
    new THREE.Vector3(rxX, surfY(rxX) + 0.1, 0.05),
  ]);
  const skyBundle1 = addLuminousRayBundle(fieldGroup, skyCurve1, '#f08b2c', 0.022, 3, disposables);

  const skyCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(txX, txBaseY + 0.88, -0.16),
    new THREE.Vector3(-0.82, 2.1, -0.26),
    new THREE.Vector3(0.14, 2.42, -0.34),
    new THREE.Vector3(1.66, surfY(1.66) + 0.85, -0.4),
  ]);
  const skyBundle2 = addLuminousRayBundle(fieldGroup, skyCurve2, '#f5b547', 0.015, 2, disposables);

  // High-angle Escaping Ray (f > MUF penetrating straight out through the F2 canopy into space!)
  const escapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(txX, txBaseY + 0.88, 0.18),
    new THREE.Vector3(-1.35, 2.12, 0.25),
    new THREE.Vector3(-0.78, 3.05, 0.32),
  ]);
  const escapeBundle = addLuminousRayBundle(fieldGroup, escapeCurve, '#8d7ae6', 0.012, 2, disposables);

  // Glowing Ionospheric Refraction Halo Ring right at the F2 turning apex!
  const apexRingGeo = new THREE.TorusGeometry(0.24, 0.012, 8, 32);
  apexRingGeo.rotateX(Math.PI / 2);
  const apexRingMat = new THREE.MeshBasicMaterial({ color: '#ffbd59', transparent: true, opacity: 0.72 });
  const apexRing = new THREE.Mesh(apexRingGeo, apexRingMat);
  apexRing.position.set(0.02, 2.46, 0);
  fieldGroup.add(apexRing);

  disposables.push(
    earthGeo, rimGeo, landGeo, turfGeo, txHouseGeo, curtainGeo, guyGeo,
    f2ShellGeo, f2InnerGeo, f2OuterMat, f2WireMat, skipArcGeo, skipMat, apexRingGeo, apexRingMat,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, _dt: number) => {
    fieldGroup.visible = showPattern;
    f2OuterMat.emissiveIntensity = 0.32 + 0.24 * Math.sin(wavePhase * Math.PI * 4);
    skyBundle1.update(wavePhase, 1.0);
    skyBundle2.update((wavePhase + 0.33) % 1, 1.0);
    escapeBundle.update((wavePhase + 0.6) % 1, 1.1);
    const pulse = 0.5 + 0.5 * Math.sin(wavePhase * Math.PI * 6);
    apexRing.scale.setScalar(0.85 + pulse * 0.4);
    apexRingMat.opacity = 0.4 + pulse * 0.45;
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 5. PROP-URBAN-MULTIPATH (Ch12 §12.1-12.2): Architectural CBD Street Canyon
 *    + Glass Skyscraper Facade + 5G Rooftop Macro + Detailed Sedan + 4-Ray Energy
 * ============================================================================ */
export function buildPropUrbanMultipathScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  addDaylightRig(scene, '#cedff0', 0.014);
  addAtmosphericSkyDome(scene, disposables, {
    zenith: '#4e8ecc',
    mid: '#a8cfee',
    horizon: '#f4e7d4',
    sunGlow: 'rgba(255, 236, 194, 0.8)',
  });
  addStylizedClouds(
    scene,
    [
      { x: -2.35, y: 2.85, z: -3.4, scale: 1.05 },
      { x: 0.45, y: 3.1, z: -3.6, scale: 1.1 },
    ],
    disposables,
  );

  const glassTex = createGlassCurtainTexture();
  const concreteTex = createConcreteFacadeTexture('#e8e1d5', '#cbc0ae');
  const warmTex = createConcreteFacadeTexture('#ddd3c3', '#bfb39f');
  const roadTex = createRoadTexture();
  roadTex.repeat.set(2, 1);

  const plinthMat = new THREE.MeshStandardMaterial({ color: '#c4b69e', roughness: 0.65, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c99b43', roughness: 0.28, metalness: 0.85 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#cec6b8', roughness: 0.86 });
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.76, metalness: 0.06 });
  const bldg1Mat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.72, metalness: 0.08 });
  const bldg2Mat = new THREE.MeshStandardMaterial({ map: warmTex, roughness: 0.76, metalness: 0.06 });
  const glassWallMat = new THREE.MeshStandardMaterial({ map: glassTex, roughness: 0.18, metalness: 0.56 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: '#45515c', roughness: 0.45, metalness: 0.55 });
  const roofCapMat = new THREE.MeshStandardMaterial({ color: '#d7d3ca', roughness: 0.82 });
  const panelMat = new THREE.MeshStandardMaterial({ color: '#f7f8fa', roughness: 0.3, metalness: 0.15 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6e503b', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#588f64', roughness: 0.86 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#fff3d1' });

  disposables.push(
    glassTex, concreteTex, warmTex, roadTex,
    plinthMat, brassMat, sidewalkMat, roadMat, bldg1Mat, bldg2Mat,
    glassWallMat, roofTrimMat, roofCapMat, panelMat, trunkMat, leafMat, lampGlowMat,
  );

  // Museum Architectural CBD Plinth + Brass Inlay Band + Asphalt Avenue + Raised Sidewalks
  const baseGeo = new THREE.BoxGeometry(6.6, 0.2, 5.0);
  const base = new THREE.Mesh(baseGeo, plinthMat);
  base.position.set(0, -0.1, 0.1);
  base.receiveShadow = true;
  scene.add(base);

  const brassGeo = new THREE.BoxGeometry(6.64, 0.025, 5.04);
  const brass = new THREE.Mesh(brassGeo, brassMat);
  brass.position.set(0, -0.015, 0.1);
  scene.add(brass);

  const avenueGeo = new THREE.BoxGeometry(6.62, 0.02, 1.24);
  const avenue = new THREE.Mesh(avenueGeo, roadMat);
  avenue.position.set(0, 0.01, 0.56);
  avenue.receiveShadow = true;
  scene.add(avenue);

  // Raised North & South Granite Sidewalks
  const swNorthGeo = new THREE.BoxGeometry(6.58, 0.06, 2.38);
  const swNorth = new THREE.Mesh(swNorthGeo, sidewalkMat);
  swNorth.position.set(0, 0.03, -1.25);
  swNorth.receiveShadow = true;
  scene.add(swNorth);

  const swSouthGeo = new THREE.BoxGeometry(6.58, 0.06, 1.38);
  const swSouth = new THREE.Mesh(swSouthGeo, sidewalkMat);
  swSouth.position.set(0, 0.03, 1.88);
  swSouth.receiveShadow = true;
  scene.add(swSouth);

  // Helper to add architectural building with parapet cornice + rooftop HVAC mechanical box
  const addArchBlock = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material,
    hasPenthouse = true,
  ) => {
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(x, 0.06 + h * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);

    const trimGeo = new THREE.BoxGeometry(w + 0.05, 0.05, d + 0.05);
    const trim = new THREE.Mesh(trimGeo, roofTrimMat);
    trim.position.set(x, 0.06 + h + 0.02, z);
    scene.add(trim);

    const capGeo = new THREE.BoxGeometry(w - 0.06, 0.03, d - 0.06);
    const cap = new THREE.Mesh(capGeo, roofCapMat);
    cap.position.set(x, 0.06 + h + 0.035, z);
    scene.add(cap);
    disposables.push(bodyGeo, trimGeo, capGeo);

    if (hasPenthouse) {
      const phGeo = new THREE.BoxGeometry(w * 0.42, 0.16, d * 0.42);
      const ph = new THREE.Mesh(phGeo, roofCapMat);
      ph.position.set(x - w * 0.12, 0.06 + h + 0.12, z - d * 0.12);
      scene.add(ph);
      disposables.push(phGeo);
    }
  };

  // 1. Left 5G Macro Base-Station Mid-Rise (x = -2.0, z = -0.82, H = 1.66)
  addArchBlock(-2.0, -0.82, 1.24, 1.66, 1.2, bldg1Mat, true);

  // Detailed Rooftop 5G Macro Steel Mast + 3 White AAU Sector Panels + Microwave Backhaul Drum
  const mastBaseY = 0.06 + 1.66 + 0.04;
  const txPos = new THREE.Vector3(-1.46, mastBaseY + 0.36, -0.36);
  const mastGeo = new THREE.CylinderGeometry(0.026, 0.038, 0.52, 12);
  const mast = new THREE.Mesh(mastGeo, roofTrimMat);
  mast.position.set(-1.48, mastBaseY + 0.26, -0.38);
  scene.add(mast);

  const secGeo = new THREE.BoxGeometry(0.11, 0.34, 0.055);
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2 + 0.55;
    const p = new THREE.Mesh(secGeo, panelMat);
    p.position.set(-1.48 + Math.cos(ang) * 0.075, mastBaseY + 0.36, -0.38 + Math.sin(ang) * 0.075);
    p.rotation.y = -ang + Math.PI / 2;
    p.rotation.x = 0.16;
    scene.add(p);
  }
  const drumGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 18);
  drumGeo.rotateZ(Math.PI / 2);
  const drum = new THREE.Mesh(drumGeo, panelMat);
  drum.position.set(-1.55, mastBaseY + 0.22, -0.38);
  scene.add(drum);

  // 2. Central Stepped Obstructing Mid-Rise producing crisp Rooftop Knife-Edge Diffraction!
  addArchBlock(-0.34, -0.38, 0.98, 1.08, 0.88, bldg2Mat, false);

  // 3. Landmark Right Stepped Glass-Curtain Skyscraper (Specular Mirror Wall at x = +1.9, z = -0.82!)
  addArchBlock(1.9, -0.82, 1.28, 2.38, 1.24, glassWallMat, false);
  // Architectural stepped crown + spire
  addArchBlock(1.9, -0.82, 0.92, 2.68, 0.88, glassWallMat, false);
  const spireGeo = new THREE.CylinderGeometry(0.012, 0.036, 0.42, 10);
  const spire = new THREE.Mesh(spireGeo, roofTrimMat);
  spire.position.set(1.9, 0.06 + 2.68 + 0.24, -0.82);
  scene.add(spire);

  // 4. Background Urban Context Skyline + South-West Architectural Civic Pavilion balancing the block
  addArchBlock(0.55, -1.55, 1.22, 1.48, 0.88, bldg1Mat, true);
  addArchBlock(-0.75, -1.68, 1.05, 1.85, 0.78, bldg2Mat, true);
  addArchBlock(-2.32, 1.92, 1.15, 0.56, 0.72, bldg2Mat, false);
  addArchBlock(2.26, 1.94, 1.05, 0.44, 0.68, bldg1Mat, false);

  // Multi-Tier Organic Street Trees + Architectural Streetlamps along South Sidewalk
  const trunkGeo = new THREE.CylinderGeometry(0.028, 0.042, 0.34, 8);
  const crownGeo = new THREE.DodecahedronGeometry(0.19, 1);
  const treePos = new THREE.Vector3(-0.78, 0.56, 1.38);
  for (const [tx, tz] of [[-0.78, 1.38], [1.48, 1.42], [-2.12, 1.42], [2.42, 1.44]]) {
    const tr = new THREE.Mesh(trunkGeo, trunkMat);
    tr.position.set(tx, 0.22, tz);
    scene.add(tr);
    for (const [ox, oy, oz, sc] of [
      [0, 0.48, 0, 1.15],
      [-0.1, 0.42, 0.08, 0.82],
      [0.11, 0.43, -0.06, 0.85],
    ]) {
      const cr = new THREE.Mesh(crownGeo, leafMat);
      cr.position.set(tx + ox, oy, tz + oz);
      cr.scale.setScalar(sc);
      cr.castShadow = true;
      scene.add(cr);
    }
  }

  // Modern architectural streetlamps along boulevard curbs
  const lampPostGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.52, 8);
  const lampHeadGeo = new THREE.BoxGeometry(0.09, 0.02, 0.04);
  for (const lx of [-2.4, -1.1, 0.25, 1.65]) {
    const lp = new THREE.Mesh(lampPostGeo, roofTrimMat);
    lp.position.set(lx, 0.3, 1.24);
    scene.add(lp);
    const lh = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    lh.position.set(lx, 0.56, 1.19);
    scene.add(lh);
  }

  // Sculpted Metallic 5G / C-V2X Sedan resting cleanly on the central avenue!
  const carPos = new THREE.Vector3(0.46, 0.02, 0.56);
  const sedan = buildDetailedSedan(disposables);
  sedan.position.copy(carPos);
  scene.add(sedan);

  const carShadow = createContactShadow(0.46, 0.28);
  carShadow.mesh.position.set(carPos.x, 0.025, carPos.z);
  scene.add(carShadow.mesh);

  /* --- 4-Color Dual-Layer Luminous Multipath Channels + Specular/Diffraction Ripple Nodes --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const rxPoint = new THREE.Vector3(0.46, 0.3, 0.56);
  const buildPiecewise = (pts: THREE.Vector3[]) => {
    const cp = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) {
      cp.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    }
    return cp;
  };

  const glassBounce = new THREE.Vector3(1.25, 1.38, -0.36);
  const roofEdge = new THREE.Vector3(-0.34, 1.18, 0.07);

  const rayDefs: Array<{
    curve: THREE.Curve<THREE.Vector3>;
    color: string;
    radius: number;
    node?: THREE.Vector3;
    nodeNormal?: [number, number, number];
  }> = [
    // 1. Direct LOS (Vibrant Cyan)
    { curve: buildPiecewise([txPos, rxPoint]), color: '#16c9bd', radius: 0.017 },
    // 2. Glass-Curtain Wall Specular V-Bounce (Luminous Amber-Orange)
    {
      curve: buildPiecewise([txPos, glassBounce, rxPoint]),
      color: '#ee8224',
      radius: 0.018,
      node: glassBounce,
      nodeNormal: [0, Math.PI / 2, 0],
    },
    // 3. Rooftop Knife-Edge Diffraction (Vivid Emerald)
    {
      curve: buildPiecewise([txPos, roofEdge, rxPoint]),
      color: '#20b56a',
      radius: 0.016,
      node: roofEdge,
      nodeNormal: [Math.PI / 2, 0, 0],
    },
    // 4. Street-Tree Canopy Scattering (Radiant Lavender-Violet)
    {
      curve: buildPiecewise([txPos, treePos, rxPoint]),
      color: '#8f63e0',
      radius: 0.015,
      node: treePos,
      nodeNormal: [Math.PI / 2, 0, 0],
    },
  ];

  const bundles: Array<ReturnType<typeof addLuminousRayBundle>> = [];
  const nodeRings: THREE.Mesh[] = [];
  const nodeRingGeo = new THREE.TorusGeometry(0.11, 0.012, 8, 28);
  const nodeCoreGeo = new THREE.SphereGeometry(0.055, 12, 12);
  disposables.push(nodeRingGeo, nodeCoreGeo);

  rayDefs.forEach((rd) => {
    bundles.push(addLuminousRayBundle(fieldGroup, rd.curve, rd.color, rd.radius, 2, disposables));
    if (rd.node) {
      const m = new THREE.MeshBasicMaterial({ color: rd.color, transparent: true, opacity: 0.88 });
      const core = new THREE.Mesh(nodeCoreGeo, m);
      core.position.copy(rd.node);
      fieldGroup.add(core);

      const ring = new THREE.Mesh(nodeRingGeo, m);
      ring.position.copy(rd.node);
      if (rd.nodeNormal) ring.rotation.set(rd.nodeNormal[0], rd.nodeNormal[1], rd.nodeNormal[2]);
      fieldGroup.add(ring);
      nodeRings.push(ring);
      disposables.push(m);
    }
  });

  // Animated Multi-Ring Rayleigh/Rician Spatial Fading Interference Field around the vehicle!
  const fadeRings: THREE.Mesh[] = [];
  const fadeMats: THREE.MeshBasicMaterial[] = [];
  const fadeRingGeo = new THREE.RingGeometry(0.32, 0.37, 36);
  fadeRingGeo.rotateX(-Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const fm = new THREE.MeshBasicMaterial({
      color: k % 2 === 0 ? '#e07524' : '#16c9bd',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fr = new THREE.Mesh(fadeRingGeo, fm);
    fr.position.set(carPos.x, 0.035 + k * 0.002, carPos.z);
    fieldGroup.add(fr);
    fadeRings.push(fr);
    fadeMats.push(fm);
    disposables.push(fm);
  }

  disposables.push(
    baseGeo, brassGeo, avenueGeo, swNorthGeo, swSouthGeo,
    mastGeo, secGeo, drumGeo, spireGeo, trunkGeo, crownGeo,
    lampPostGeo, lampHeadGeo, carShadow, fadeRingGeo,
  );

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, _dt: number) => {
    fieldGroup.visible = showPattern;
    bundles.forEach((b, i) => b.update((wavePhase + i * 0.21) % 1, 1.0));

    const pulse = 0.5 + 0.5 * Math.sin(wavePhase * Math.PI * 6);
    nodeRings.forEach((ring, i) => {
      const s = 0.8 + 0.45 * Math.sin(wavePhase * Math.PI * 6 + i * 1.4);
      ring.scale.setScalar(Math.max(0.6, s));
    });

    fadeRings.forEach((fr, k) => {
      const p = (wavePhase * 1.5 + k / fadeRings.length) % 1;
      fr.scale.setScalar(0.65 + p * 1.15);
      fadeMats[k].opacity = Math.sin(p * Math.PI) * (0.45 + 0.25 * pulse);
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}
