import * as THREE from 'three';
import {
  buildFresnelVolume,
  buildIonosphereCanopy,
  buildRailBeam,
  buildSpatialFadingField,
  buildSurfaceWaveCurtains,
  buildTurbulenceVolume,
  buildVolumetricBeamCone,
  curvedSignalPath,
  signalPath,
} from './propagationFields';
import {
  groundwaveArrayX,
  groundwaveCreepingArc,
  groundwaveShipX,
  groundwaveSurfaceY,
  railBeamAxis,
  reflectionPoint,
  relayPoint,
  skywaveArcPoints,
  skywaveEarthCy,
  skywaveEarthR,
  skywaveF2Altitude,
  skywaveSurfaceY,
  tropoDishPoint,
  tropoScatterCenter,
  urbanCarPos,
  urbanGlassPlaneX,
  urbanRoofEdge,
  urbanRxPoint,
  urbanTreeScatter,
  urbanTxPoint,
  valleyRoadY,
} from './propagationGeometry';
import { aerialPerspective, buildLandscape } from './los/landscape';
import { buildRailway } from './los/railway';
import { buildStations } from './los/hardware';
import { buildGroundwaveWorld } from './groundwave/ocean';
import { buildGroundwaveHardware } from './groundwave/hardware';
import { buildAlpineLandscape } from './tropo/landscape';
import { buildTropoStations } from './tropo/stations';
import { buildSkywaveWorld } from './skywave/ocean';
import { buildSkywaveHardware } from './skywave/hardware';
import { buildUrbanCityscape } from './urban/cityscape';
import { buildUrbanStreetAndSite } from './urban/street';
import type { SpecimenSceneHandle } from './specimenSceneUtils';
import type { Disposable } from './propagationProps';

/* ============================================================================
 * 1. PROP-LOS-HSR (Ch09 §9.2-9.3): Sculpted Mountain Valley + Fresnel Volume
 *    + Two-Ray Highway Reflection + Architectural HSR Viaduct & Luneburg Lenses
 * ============================================================================ */
export function buildPropLosHsrScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  const sky = buildLandscape(scene, disposables);
  const corridor = new THREE.Group();
  scene.add(corridor);
  const moveTrain = buildRailway(corridor, disposables);
  corridor.traverse(obj => {
    if (obj instanceof THREE.Mesh) aerialPerspective(obj.material, sky);
  });
  buildStations(scene, disposables);
  const txPos = relayPoint(-1), rxPos = relayPoint(1);

  /* --- Luminous Volumetric Wave Propagation Overlay --- */
  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const setFresnel = buildFresnelVolume(fieldGroup, txPos, rxPos, disposables);
  const direct = signalPath(fieldGroup, [txPos, rxPos], '#00efff', disposables);
  const bounceHit = reflectionPoint(txPos, rxPos, 'y', valleyRoadY);
  const reflected = signalPath(fieldGroup, [txPos, bounceHit, rxPos], '#ff8829', disposables);

  const rippleGeo = new THREE.RingGeometry(0.103, 0.129, 48);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#e8832c',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ripple = new THREE.Mesh(rippleGeo, rippleMat);
  ripple.position.copy(bounceHit);
  ripple.position.y += 0.004;
  fieldGroup.add(ripple);

  const railBeams = [-1, 1].map(side => {
    const { source, target } = railBeamAxis(side);
    return buildRailBeam(fieldGroup, source, target, disposables);
  });
  disposables.push(rippleGeo, rippleMat);

  let zone = 1, ground = 0, rail = 0;
  const updateVisuals = (part: string, showPattern: boolean, phase: number, dt: number) => {
    fieldGroup.visible = showPattern;
    const blend = 1 - Math.exp(-8 * dt);
    zone += (Number(part === 'fresnel-ellipsoid') - zone) * blend;
    ground += (Number(part === 'two-ray-bounce') - ground) * blend;
    rail += (Number(part === 'luneburg-hsr') - rail) * blend;
    setFresnel(zone);
    direct(phase, 1 - rail);
    reflected(phase, ground);
    ripple.scale.setScalar(0.9);
    rippleMat.opacity = ground * 0.92;
    ripple.visible = ground > 0.01;
    railBeams.forEach(update => update(phase, rail));

    moveTrain(dt);
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. PROP-GROUND-WAVE (Ch09 §9.5): Photorealistic Sunlit Maritime Ocean
 *    + 10-Element Coastal HFSWR Array & Lighthouse + Shader Creeping Surface Waves
 * ============================================================================ */
export function buildPropGroundWaveScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  const { updateOcean } = buildGroundwaveWorld(scene, disposables);
  const { updateActors } = buildGroundwaveHardware(scene, disposables);

  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  // Crisp white dashed optical-horizon tangent line touching the curved ocean crest at x = 0
  const tangentY = groundwaveSurfaceY(0, -0.34) + 0.035;
  const losGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(groundwaveArrayX, tangentY, -0.34),
    new THREE.Vector3(2.65, tangentY, -0.34),
  ]);
  const losMat = new THREE.LineDashedMaterial({
    color: '#ffffff',
    dashSize: 0.11,
    gapSize: 0.065,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const losLine = new THREE.Line(losGeo, losMat);
  losLine.computeLineDistances();
  losLine.renderOrder = 6;
  fieldGroup.add(losLine);
  disposables.push(losGeo, losMat);

  // Shader-driven vertical-polarization creeping surface-wave wavefront curtains hugging curvature
  const updateCurtains = buildSurfaceWaveCurtains(fieldGroup, groundwaveSurfaceY, disposables);

  // Forward creeping ground-wave path + returning warm-amber OTH Doppler echo from the ship
  const fwdPts = groundwaveCreepingArc(groundwaveArrayX + 0.04, groundwaveShipX, -0.10, 0.04, 0.09, 44);
  const echoPts = groundwaveCreepingArc(groundwaveShipX, groundwaveArrayX + 0.04, 0.14, 0.18, 0.125, 44);

  const fwdWave = curvedSignalPath(fieldGroup, fwdPts, '#16f0dc', disposables, {
    radiusScale: 0.96,
    packetSpacing: 1.42,
  });
  const echoWave = curvedSignalPath(fieldGroup, echoPts, '#ff9233', disposables, {
    radiusScale: 0.92,
    packetSpacing: 1.55,
  });

  // Subtle curved expanding radar illumination pulse rings around the container vessel
  const echoRingGeo = new THREE.RingGeometry(0.18, 0.22, 42);
  echoRingGeo.rotateX(-Math.PI / 2);
  const echoRingMat = new THREE.MeshBasicMaterial({
    color: '#ff9c3b',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const echoRing = new THREE.Mesh(echoRingGeo, echoRingMat);
  echoRing.position.set(groundwaveShipX, groundwaveSurfaceY(groundwaveShipX, 0.06) + 0.032, 0.06);
  echoRing.rotation.z = -Math.atan2(groundwaveShipX, 10.6);
  echoRing.renderOrder = 5;
  fieldGroup.add(echoRing);
  disposables.push(echoRingGeo, echoRingMat);

  let diffFocus = 1, arrayFocus = 0, othFocus = 0;
  const updateVisuals = (part: string, showPattern: boolean, phase: number, dt: number) => {
    updateOcean(phase);
    updateActors(phase);
    fieldGroup.visible = showPattern;

    const blend = 1 - Math.exp(-8 * dt);
    diffFocus += (Number(part === 'surface-diffraction') - diffFocus) * blend;
    arrayFocus += (Number(part === 'coastal-array') - arrayFocus) * blend;
    othFocus += (Number(part === 'oth-vessel') - othFocus) * blend;

    const curtainW = 1.0 * diffFocus + 0.72 * arrayFocus + 0.65 * othFocus;
    const echoW = 0.75 * diffFocus + 0.35 * arrayFocus + 1.0 * othFocus;
    updateCurtains(phase, curtainW);
    fwdWave(phase, 0.95 * diffFocus + 0.85 * arrayFocus + 0.78 * othFocus);
    echoWave((phase + 0.32) % 1, echoW);
    losMat.opacity = 0.90 * diffFocus + 0.35 * arrayFocus + 0.72 * othFocus;

    const pulse = (phase * 1.6) % 1;
    echoRing.scale.setScalar(0.65 + pulse * 1.45);
    echoRingMat.opacity = Math.sin(pulse * Math.PI) * echoW * 0.78;
    echoRing.visible = echoW > 0.05;
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. PROP-TROPOSCATTER (Ch10 §10.1): Photorealistic Alpine Mountain Pass
 *    + Dual-Diversity C-Band Relay Compounds + Shader Volumetric Scattering Cloud
 * ============================================================================ */
export function buildPropTroposcatterScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  buildAlpineLandscape(scene, disposables);
  buildTropoStations(scene, disposables);

  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const tx0 = tropoDishPoint(-1, 0);
  const tx1 = tropoDishPoint(-1, 1);
  const rx0 = tropoDishPoint(1, 0);
  const rx1 = tropoDishPoint(1, 1);

  // Volumetric grazing beam cones with traveling wavefronts & Fresnel edge glow
  const txCone0 = buildVolumetricBeamCone(fieldGroup, tx0, tropoScatterCenter, disposables, {
    color: '#0d9ea0', rimColor: '#7cf7f0', rNear: 0.14, rFar: 0.42,
  });
  const txCone1 = buildVolumetricBeamCone(fieldGroup, tx1, tropoScatterCenter, disposables, {
    color: '#0e8f9e', rimColor: '#69e8f5', rNear: 0.12, rFar: 0.36,
  });
  const rxCone0 = buildVolumetricBeamCone(fieldGroup, tropoScatterCenter, rx0, disposables, {
    color: '#e67822', rimColor: '#ffd485', rNear: 0.42, rFar: 0.14,
  });
  const rxCone1 = buildVolumetricBeamCone(fieldGroup, tropoScatterCenter, rx1, disposables, {
    color: '#dd6c1e', rimColor: '#ffc972', rNear: 0.36, rFar: 0.12,
  });

  // Layered shader turbulent refractive common scattering volume
  const updateVolume = buildTurbulenceVolume(fieldGroup, tropoScatterCenter, disposables);

  // Dual-diversity luminous packet signal paths connecting exact dish feed centers
  const branchMain = signalPath(fieldGroup, [tx0, tropoScatterCenter, rx0], '#ff9632', disposables);
  const branchDiv = signalPath(fieldGroup, [tx1, tropoScatterCenter, rx1], '#00f0df', disposables);

  let volW = 1, txFocus = 0, rxFocus = 0;
  const updateVisuals = (part: string, showPattern: boolean, phase: number, dt: number) => {
    fieldGroup.visible = showPattern;
    const blend = 1 - Math.exp(-8 * dt);
    volW += (Number(part === 'common-volume') - volW) * blend;
    txFocus += (Number(part === 'tx-diversity') - txFocus) * blend;
    rxFocus += (Number(part === 'rx-diversity') - rxFocus) * blend;

    const txW = 0.85 * volW + 1.0 * txFocus + 0.32 * rxFocus;
    const rxW = 0.85 * volW + 0.32 * txFocus + 1.0 * rxFocus;
    const cloudW = 1.0 * volW + 0.65 * txFocus + 0.65 * rxFocus;

    txCone0(phase, txW);
    txCone1((phase + 0.25) % 1, txW * 0.72);
    rxCone0(phase, rxW);
    rxCone1((phase + 0.25) % 1, rxW * 0.72);
    updateVolume(phase, cloudW);
    branchMain(phase, 1.0);
    branchDiv((phase + 0.35) % 1, 0.92);
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. PROP-SKYWAVE-HF (Ch11 §11.3): Photorealistic Twilight Curved Earth Ocean
 *    + Guyed HF Curtain Towers + Shader F2 Plasma Canopy + Curved Skywave Arcs
 * ============================================================================ */
export function buildPropSkywaveHfScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  const { updateOcean } = buildSkywaveWorld(scene, disposables);
  const { txFeed, shipTarget, jetTarget } = buildSkywaveHardware(scene, disposables);

  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  const f2Radius = skywaveEarthR + skywaveF2Altitude;
  const apexMain = new THREE.Vector3(0.02, skywaveEarthCy + f2Radius - 0.04, 0.02);
  const apexJet = new THREE.Vector3(0.08, skywaveEarthCy + f2Radius - 0.09, -0.26);

  // Stratified shader F2 ionospheric plasma canopy + turning-point caustic halo
  const updateCanopy = buildIonosphereCanopy(
    fieldGroup,
    skywaveEarthCy,
    f2Radius,
    0.29,
    apexMain,
    disposables,
  );

  // Soft-feathered elliptical curved Skip-Zone radar-null shader overlay (zero hard rectangular edges)
  const skipGeo = new THREE.PlaneGeometry(2.35, 1.55, 32, 20);
  skipGeo.rotateX(-Math.PI / 2);
  const skipPos = skipGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < skipPos.count; i++) {
    const sx = skipPos.getX(i) - 0.02;
    const sz = skipPos.getZ(i);
    skipPos.setXYZ(i, sx, skywaveSurfaceY(sx, sz) + 0.022, sz);
  }
  skipGeo.computeVertexNormals();
  const skipMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { opacity: { value: 0.55 }, phase: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float opacity, phase;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float mask = 1.0 - smoothstep(0.58, 0.98, r);
        float border = exp(-pow((r - 0.84) * 16.0, 2.0));
        float diag = fract((p.x * 5.2 + p.y * 3.4) - phase * 0.35);
        float hatch = smoothstep(0.42, 0.50, diag) * (1.0 - smoothstep(0.56, 0.64, diag));
        vec3 baseCol = vec3(0.06, 0.42, 0.58);
        vec3 lineCol = vec3(0.42, 0.88, 0.96);
        vec3 col = mix(baseCol, lineCol, clamp(hatch * 0.72 + border, 0.0, 1.0));
        float alpha = opacity * (mask * (0.09 + 0.24 * hatch) + border * 0.48);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const skipMesh = new THREE.Mesh(skipGeo, skipMat);
  skipMesh.renderOrder = 3;
  fieldGroup.add(skipMesh);
  disposables.push(skipGeo, skipMat);

  // Smooth curved F2 refracted skywave arcs + escaping f > MUF ray piercing into space
  const mainArc = curvedSignalPath(
    fieldGroup,
    skywaveArcPoints(txFeed, apexMain, shipTarget, 48),
    '#ff9c38',
    disposables,
    { radiusScale: 1.08, packetSpacing: 1.55 },
  );
  const jetArc = curvedSignalPath(
    fieldGroup,
    skywaveArcPoints(
      txFeed.clone().add(new THREE.Vector3(0, 0, -0.14)),
      apexJet,
      jetTarget,
      44,
    ),
    '#ffd05c',
    disposables,
    { radiusScale: 0.85, packetSpacing: 1.48 },
  );
  const escapePts = [
    txFeed.clone().add(new THREE.Vector3(0, 0, 0.16)),
    new THREE.Vector3(-1.32, 2.15, 0.24),
    new THREE.Vector3(-0.74, 3.12, 0.32),
  ];
  const escapeArc = curvedSignalPath(fieldGroup, escapePts, '#9580ff', disposables, {
    fadeEnd: true,
    radiusScale: 0.82,
    packetSpacing: 1.35,
  });

  let f2Focus = 1, towerFocus = 0, skipFocus = 0;
  const updateVisuals = (part: string, showPattern: boolean, phase: number, dt: number) => {
    updateOcean(phase);
    fieldGroup.visible = showPattern;
    const blend = 1 - Math.exp(-8 * dt);
    f2Focus += (Number(part === 'f2-refraction') - f2Focus) * blend;
    towerFocus += (Number(part === 'guyed-hf-tower') - towerFocus) * blend;
    skipFocus += (Number(part === 'skip-zone-oth') - skipFocus) * blend;

    updateCanopy(phase, 0.76 + 0.24 * f2Focus);
    skipMat.uniforms.opacity.value = 0.42 * f2Focus + 0.35 * towerFocus + 0.95 * skipFocus;
    skipMat.uniforms.phase.value = phase;
    mainArc(phase, 1.0);
    jetArc((phase + 0.34) % 1, 0.82 + 0.18 * skipFocus);
    escapeArc((phase + 0.62) % 1, 1.0 * f2Focus + 0.68 * towerFocus + 0.38 * skipFocus);
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 5. PROP-URBAN-MULTIPATH (Ch12 §12.1-12.2): Photorealistic CBD Street Canyon
 *    + Glass Skyscraper + 5G Macro Site + Sculpted Sedan + 4-Channel Shader EM
 * ============================================================================ */
export function buildPropUrbanMultipathScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Disposable[] = [];
  buildUrbanCityscape(scene, disposables);
  const moveTraffic = buildUrbanStreetAndSite(scene, disposables);

  const fieldGroup = new THREE.Group();
  scene.add(fieldGroup);

  // Exact physics anchor points (tested in propagationGeometry.test.ts)
  const glassBounce = reflectionPoint(urbanTxPoint, urbanRxPoint, 'x', urbanGlassPlaneX);

  const directPath = signalPath(fieldGroup, [urbanTxPoint, urbanRxPoint], '#00eedc', disposables);
  const reflectPath = signalPath(fieldGroup, [urbanTxPoint, glassBounce, urbanRxPoint], '#ff8a24', disposables);
  const diffractPath = signalPath(fieldGroup, [urbanTxPoint, urbanRoofEdge, urbanRxPoint], '#22d67c', disposables);
  const scatterPath = signalPath(fieldGroup, [urbanTxPoint, urbanTreeScatter, urbanRxPoint], '#a070ff', disposables);

  // Crisp luminous Fresnel interaction rings at specular bounce, roof diffraction edge & tree canopy
  const nodeGeo = new THREE.RingGeometry(0.068, 0.095, 36);
  const coreGeo = new THREE.SphereGeometry(0.036, 12, 12);
  const interactions: Array<{
    ring: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    core: THREE.Mesh;
    kind: 'reflect' | 'diffract' | 'scatter';
  }> = [];

  const defs: Array<{
    pos: THREE.Vector3;
    color: string;
    rot: [number, number, number];
    kind: 'reflect' | 'diffract' | 'scatter';
  }> = [
    { pos: glassBounce.clone().add(new THREE.Vector3(-0.012, 0, 0)), color: '#ff8a24', rot: [0, Math.PI / 2, 0], kind: 'reflect' },
    { pos: urbanRoofEdge, color: '#22d67c', rot: [-Math.PI / 2, 0, 0], kind: 'diffract' },
    { pos: urbanTreeScatter, color: '#a070ff', rot: [-Math.PI / 2, 0, 0], kind: 'scatter' },
  ];
  for (const d of defs) {
    const mat = new THREE.MeshBasicMaterial({
      color: d.color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const core = new THREE.Mesh(coreGeo, mat);
    core.position.copy(d.pos);
    core.renderOrder = 7;
    const ring = new THREE.Mesh(nodeGeo, mat);
    ring.position.copy(d.pos);
    ring.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
    ring.renderOrder = 7;
    fieldGroup.add(core, ring);
    interactions.push({ ring, mat, core, kind: d.kind });
    disposables.push(mat);
  }

  // Shader-driven Rayleigh/Rician standing-wave spatial fading field on the asphalt around the sedan
  const updateFading = buildSpatialFadingField(
    fieldGroup,
    new THREE.Vector3(urbanCarPos.x, 0.052, urbanCarPos.z),
    disposables,
  );
  disposables.push(nodeGeo, coreGeo);

  let allFocus = 1, nlosFocus = 0, fadeFocus = 0;
  const updateVisuals = (part: string, showPattern: boolean, phase: number, dt: number) => {
    moveTraffic(dt);
    fieldGroup.visible = showPattern;
    const blend = 1 - Math.exp(-8 * dt);
    allFocus += (Number(part === 'four-multipath') - allFocus) * blend;
    nlosFocus += (Number(part === 'glass-diffraction') - nlosFocus) * blend;
    fadeFocus += (Number(part === 'vehicle-fading') - fadeFocus) * blend;

    const losWeight = 1.0 * allFocus + 0.16 * nlosFocus + 0.92 * fadeFocus;
    const nlosWeight = 1.0 * allFocus + 1.0 * nlosFocus + 0.96 * fadeFocus;
    const treeWeight = 0.95 * allFocus + 0.18 * nlosFocus + 0.92 * fadeFocus;

    directPath(phase, losWeight);
    reflectPath((phase + 0.22) % 1, nlosWeight);
    diffractPath((phase + 0.44) % 1, nlosWeight);
    scatterPath((phase + 0.66) % 1, treeWeight);

    interactions.forEach((item, idx) => {
      const w = item.kind === 'scatter' ? treeWeight : nlosWeight;
      const pulse = 0.88 + 0.34 * Math.sin(phase * Math.PI * 6 + idx * 1.4);
      item.ring.scale.setScalar(pulse);
      item.mat.opacity = w * 0.88;
      item.ring.visible = item.core.visible = w > 0.05;
    });

    updateFading(phase, 0.62 * allFocus + 0.32 * nlosFocus + 1.0 * fadeFocus);
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}
