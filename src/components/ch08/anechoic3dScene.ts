/**
 * Procedural Three.js 3D Microwave Anechoic Chamber builders (Chapter 8 §8.4).
 * Constructs:
 *  - Cutaway absorber-lined RF shielded chamber with single-draw-call InstancedMesh
 *    pyramidal carbon-loaded polyurethane wedges & equipment deck aisle
 *  - Far-Field / CATR System: Tx horn polarization mount, offset parabolic CATR
 *    reflector, precision graduated azimuth turntable, 4 composite 3D AUT models,
 *    dynamic 3D curved/flat wavefront shells, quiet zone sphere, & wall multipath ray
 *  - Planar Near-Field System: stationary composite 3D apertures, industrial XY
 *    dual-axis scanner gantry, rotatable brass OEWG probe, live 3D scanned heatmap
 *    plane, and ±θ_v valid-angle frustum
 */

import * as THREE from 'three';
import type { NfAutPreset } from '../../kernel/mimo/nfff.ts';
import { crossProbeFactor, type NearFieldGantryState, type VirtualAutId } from '../../kernel/mimo/virtualChamber.ts';
import {
  CHAMBER_DIMS,
  computeFarField3DLayout,
  computeNearField3DLayout,
  generateAbsorberPyramidInstances,
} from './anechoic3dLayout.ts';

export interface FarFieldSceneState {
  autId: VirtualAutId;
  catrMode: boolean;
  daM: number;
  rangeM: number;
  ffDistM: number;
  reflDb: number;
  turntableDeg: number;
  txPolDeg: number;
  autRollDeg: number;
  polMismatchDeg: number;
  isSweeping: boolean;
}

export interface NearFieldSceneState {
  autPreset: NfAutPreset;
  daLambda: number;
  probeDistLambda: number;
  scanLambda: number;
  crossPol: boolean;
  gantry: NearFieldGantryState;
  nfAmp?: ArrayLike<number>;
  isScanning: boolean;
}

// Reusable scratch objects (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();

/** Soft radial floor contact shadow disc texture (procedural, zero 404). */
function createContactShadowTexture(doc: Document): THREE.CanvasTexture {
  const cv = doc.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Precision graduated azimuth protractor texture for the rotating turntable platter. */
function createTurntableDialTexture(doc: Document, maxAniso: number): THREE.CanvasTexture {
  const cv = doc.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182830';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle machined concentric rings
    const cx = 256;
    const cy = 256;
    ctx.strokeStyle = '#2d4753';
    ctx.lineWidth = 2;
    [90, 150, 204, 240].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Degree tick marks every 5 deg, major ticks every 30 deg
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const mid = deg % 15 === 0;
      const rOut = 242;
      const rIn = major ? 206 : mid ? 220 : 230;
      ctx.strokeStyle = deg === 0 ? '#f97316' : major ? '#5eead4' : '#64748b';
      ctx.lineWidth = deg === 0 ? 4 : major ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
      ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
      ctx.stroke();
    }

    // Crisp degree labels around ring
    ctx.fillStyle = '#d8ecea';
    ctx.font = '600 22px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels: Array<[number, string]> = [
      [0, '0°'],
      [90, '+90°'],
      [180, '±180°'],
      [270, '-90°'],
    ];
    for (const [deg, txt] of labels) {
      const rad = (deg * Math.PI) / 180;
      ctx.fillText(txt, cx + Math.cos(rad) * 176, cy + Math.sin(rad) * 176);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Precision centered phase-center alignment reticle texture for the upper AUT rotary platform. */
function createUpperPlatformTexture(doc: Document, maxAniso: number): THREE.CanvasTexture {
  const cv = doc.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2d36';
    ctx.fillRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;
    // Concentric alignment target rings
    ctx.strokeStyle = '#335260';
    ctx.lineWidth = 2;
    [54, 118, 184, 238].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crisp teal X/Z alignment crosshairs passing dead-center through the rotation axis
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 210, cy);
    ctx.lineTo(cx + 210, cy);
    ctx.moveTo(cx, cy - 210);
    ctx.lineTo(cx, cy + 210);
    ctx.stroke();

    // Central phase-center bullseye dot
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Forward boresight arrow triangle pointing toward -X (0° boresight)
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.moveTo(cx - 234, cy);
    ctx.lineTo(cx - 200, cy - 14);
    ctx.lineTo(cx - 200, cy + 14);
    ctx.closePath();
    ctx.fill();

    // Crisp alignment labels printed directly on platform face
    ctx.fillStyle = '#99f6e4';
    ctx.font = '700 22px "JetBrains Mono", Consolas, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PHASE CENTER', cx, cy + 146);
    ctx.fillStyle = '#fdba74';
    ctx.font = '700 20px "JetBrains Mono", Consolas, monospace';
    ctx.fillText('0° BORESIGHT', cx - 104, cy - 32);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Create a custom flared pyramidal horn geometry centered at throat x=0 extending to aperture x=len. */
function createPyramidalHornGeometry(
  throatW: number,
  throatH: number,
  mouthW: number,
  mouthH: number,
  len: number,
): THREE.BufferGeometry {
  const tw = throatW * 0.5;
  const th = throatH * 0.5;
  const mw = mouthW * 0.5;
  const mh = mouthH * 0.5;
  // 8 corners: 0..3 throat (x=0), 4..7 mouth (x=len)
  const v = [
    [0, -th, -tw],
    [0, th, -tw],
    [0, th, tw],
    [0, -th, tw],
    [len, -mh, -mw],
    [len, mh, -mw],
    [len, mh, mw],
    [len, -mh, mw],
  ];
  const quads = [
    [0, 1, 5, 4], // -Z side
    [2, 3, 7, 6], // +Z side
    [1, 2, 6, 5], // +Y top
    [3, 0, 4, 7], // -Y bottom
    [0, 3, 2, 1], // back cap
  ];
  const positions: number[] = [];
  for (const [a, b, c, d] of quads) {
    const pa = v[a];
    const pb = v[b];
    const pc = v[c];
    const pd = v[d];
    positions.push(...pa, ...pb, ...pc, ...pa, ...pc, ...pd);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Create a curved parabolic dish shell (axis pointing +X, apex near x=0). */
function createParabolicDishGeometry(
  radius: number,
  depth: number,
  radialSegs = 28,
  ringSegs = 12,
  serrated = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ir = 0; ir <= ringSegs; ir++) {
    const u = ir / ringSegs;
    for (let ia = 0; ia <= radialSegs; ia++) {
      const phi = (ia / radialSegs) * Math.PI * 2;
      const tooth = serrated && ir === ringSegs ? 0.08 * Math.sin(phi * 16) : 0;
      const r = u * radius * (1 + tooth);
      const x = depth * u * u;
      const y = r * Math.cos(phi);
      const z = r * Math.sin(phi);
      positions.push(x, y, z);
    }
  }
  const cols = radialSegs + 1;
  for (let ir = 0; ir < ringSegs; ir++) {
    for (let ia = 0; ia < radialSegs; ia++) {
      const a = ir * cols + ia;
      const b = a + 1;
      const c = (ir + 1) * cols + ia;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Shared chamber material palette aligned with textbook Pine-Teal / Copper / Slate craftsmanship. */
interface ChamberMaterials {
  steelShell: THREE.MeshStandardMaterial;
  absorberFoam: THREE.MeshStandardMaterial;
  deckMat: THREE.MeshStandardMaterial;
  aluminum: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  pcbTeal: THREE.MeshStandardMaterial;
  foamWhite: THREE.MeshStandardMaterial;
  tealGlow: THREE.MeshStandardMaterial;
  copperGlow: THREE.MeshStandardMaterial;
  cableOrange: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
}

function createChamberMaterials(doc: Document): ChamberMaterials {
  const shadowTex = createContactShadowTexture(doc);
  return {
    steelShell: new THREE.MeshStandardMaterial({
      color: 0x15232a,
      roughness: 0.56,
      metalness: 0.48,
    }),
    absorberFoam: new THREE.MeshStandardMaterial({
      color: 0xffffff, // Tinted per-instance via setColorAt
      roughness: 0.88,
      metalness: 0.08,
    }),
    deckMat: new THREE.MeshStandardMaterial({
      color: 0x1a2c34,
      roughness: 0.68,
      metalness: 0.22,
    }),
    aluminum: new THREE.MeshStandardMaterial({
      color: 0xb6c5cc,
      roughness: 0.28,
      metalness: 0.84,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x263740,
      roughness: 0.42,
      metalness: 0.66,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd99034,
      roughness: 0.22,
      metalness: 0.88,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc96126,
      roughness: 0.26,
      metalness: 0.86,
    }),
    pcbTeal: new THREE.MeshStandardMaterial({
      color: 0x134e4f,
      roughness: 0.44,
      metalness: 0.16,
    }),
    foamWhite: new THREE.MeshStandardMaterial({
      color: 0xe6e1d5,
      roughness: 0.86,
      metalness: 0.02,
    }),
    tealGlow: new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.15,
    }),
    copperGlow: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.15,
    }),
    cableOrange: new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.42,
      metalness: 0.18,
    }),
    shadowMat: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  };
}

/**
 * Build the cutaway RF-shielded anechoic chamber shell + InstancedMesh pyramidal
 * carbon-loaded polyurethane absorber wedges + central walkway deck.
 */
function buildCutawayChamberEnclosure(mats: ChamberMaterials, isSoftwareGl: boolean) {
  const group = new THREE.Group();
  const { width, height, depth } = CHAMBER_DIMS;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const halfD = depth * 0.5;
  const wallT = 0.16;

  // Shielded steel backing panels (Rear, Left, Right, Floor, Rear-Ceiling canopy)
  const addPanel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.steelShell);
    m.position.set(x, y, z);
    m.receiveShadow = !isSoftwareGl;
    group.add(m);
  };
  addPanel(width + wallT * 2, height + wallT * 2, wallT, 0, 0, -halfD - wallT * 0.5); // Rear
  addPanel(wallT, height + wallT * 2, depth, -halfW - wallT * 0.5, 0, 0); // Left
  addPanel(wallT, height + wallT * 2, depth, halfW + wallT * 0.5, 0, 0); // Right
  addPanel(width + wallT * 2, wallT, depth + wallT, 0, -halfH - wallT * 0.5, 0); // Floor
  addPanel(width + wallT * 2, wallT, depth * 0.46, 0, halfH + wallT * 0.5, -halfD * 0.54); // Rear ceiling canopy

  // Copper-trimmed structural cutaway frame ribs along the open front mouth
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b5863,
    roughness: 0.35,
    metalness: 0.72,
  });
  const addTrim = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat);
    m.position.set(x, y, z);
    group.add(m);
  };
  addTrim(width + 0.32, 0.12, 0.14, 0, -halfH - 0.04, halfD);
  addTrim(0.14, height + 0.2, 0.14, -halfW - 0.06, 0, halfD);
  addTrim(0.14, height + 0.2, 0.14, halfW + 0.06, 0, halfD);

  // Subtle recessed overhead lab inspection LED bar on the rear ceiling lip
  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.06, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xe6f7f5,
      emissive: 0xc2ede8,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    }),
  );
  ledBar.position.set(0, halfH - 0.04, -halfD * 0.14);
  group.add(ledBar);

  // Central equipment aisle deck (sits slightly above floor so pedestals ground flush without clipping cones)
  const deckH = 0.16;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.4, deckH, 2.3), mats.deckMat);
  deck.position.set(0, -halfH + deckH * 0.5, 0);
  deck.receiveShadow = !isSoftwareGl;
  group.add(deck);

  // Precision brushed steel rails inlaid along deck edges (offset +0.02 Y to avoid Z-fighting)
  const railGeo = new THREE.BoxGeometry(9.2, 0.04, 0.08);
  [-1.02, 1.02].forEach((rz) => {
    const rail = new THREE.Mesh(railGeo, mats.aluminum);
    rail.position.set(0, -halfH + deckH + 0.02, rz);
    group.add(rail);
  });

  // Instanced pyramidal carbon-loaded polyurethane absorber wedges (single draw call!)
  const wedgeSpecs = generateAbsorberPyramidInstances(CHAMBER_DIMS, 0.62);
  // 4-sided pyramid (radius 0.42 => square base ~0.59m, height 0.52m) rotated 45 deg around Y
  const coneGeo = new THREE.ConeGeometry(0.41, 0.52, 4, 1);
  coneGeo.rotateY(Math.PI / 4);
  coneGeo.translate(0, 0.26, 0); // Pivot at base center so wall placement is flush!

  const wedgesMesh = new THREE.InstancedMesh(coneGeo, mats.absorberFoam, wedgeSpecs.length);
  wedgesMesh.receiveShadow = !isSoftwareGl;
  wedgesMesh.frustumCulled = false;

  const baseColorA = new THREE.Color(0x1f323d); // Deep carbon-blue absorber foam
  const baseColorB = new THREE.Color(0x2a4452); // Lighter slate-teal facet tone
  wedgeSpecs.forEach((sp, idx) => {
    _dummy.position.set(sp.x, sp.y, sp.z);
    _dummy.rotation.set(sp.rotX, sp.rotY, sp.rotZ);
    _dummy.scale.set(1, sp.scaleY, 1);
    _dummy.updateMatrix();
    wedgesMesh.setMatrixAt(idx, _dummy.matrix);
    const t = 0.5 + sp.tintOffset * 0.5;
    _color.copy(baseColorA).lerp(baseColorB, t);
    wedgesMesh.setColorAt(idx, _color);
  });
  wedgesMesh.instanceMatrix.needsUpdate = true;
  if (wedgesMesh.instanceColor) wedgesMesh.instanceColor.needsUpdate = true;
  wedgesMesh.computeBoundingSphere();
  group.add(wedgesMesh);

  const deckTopY = -halfH + deckH;
  return { group, wedgesMesh, deckTopY };
}

/** Build a 3D arrow vector (cylinder shaft + dual or single cone tip). */
function build3DVectorArrow(
  length: number,
  mat: THREE.Material,
  doubleEnded = false,
): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, length, 10), mat);
  g.add(shaft);
  const tipTop = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), mat);
  tipTop.position.y = length * 0.5 + 0.07;
  g.add(tipTop);
  if (doubleEnded) {
    const tipBot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), mat);
    tipBot.rotation.z = Math.PI;
    tipBot.position.y = -length * 0.5 - 0.07;
    g.add(tipBot);
  }
  return g;
}

/**
 * Build the 4 switchable composite 3D AUT models bolted onto the Roll-Axis chuck.
 * Every AUT is geometrically positioned so its electromagnetic PHASE CENTER sits
 * dead-center at (x = 0, y = 0, z = 0) right on the vertical azimuth rotation axis!
 * Rear mounting flanges engage the horizontal Roll Spindle cleanly around x = +0.28..+0.44.
 */
function buildFarFieldAutModels(mats: ChamberMaterials): Record<VirtualAutId, THREE.Group> {
  // 1. Half-wave dipole: feedpoint phase center at (0, 0, 0); vertical arms along Y at 0° (H-plane), horizontal along Z at 90° (E-plane)
  const dipole = new THREE.Group();
  const balunBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.40, 14), mats.aluminum);
  balunBoom.rotation.z = Math.PI / 2;
  balunBoom.position.x = 0.22;
  dipole.add(balunBoom);
  const balunFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.045, 18), mats.darkSteel);
  balunFlange.rotation.z = Math.PI / 2;
  balunFlange.position.x = 0.40;
  dipole.add(balunFlange);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), mats.darkSteel);
  dipole.add(hub);
  const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.62, 16), mats.brass);
  armTop.position.y = 0.40;
  dipole.add(armTop);
  const armBot = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.62, 16), mats.brass);
  armBot.position.y = -0.40;
  dipole.add(armBot);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), mats.copper);
  capTop.position.y = 0.71;
  dipole.add(capTop);
  const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), mats.copper);
  capBot.position.y = -0.71;
  dipole.add(capBot);
  const feedGap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.16), mats.copperGlow);
  dipole.add(feedGap);

  // 2. Standard 20 dBi pyramidal horn: phase center (just inside aperture mouth) centered at (0, 0, 0)!
  // Wide H-plane mouth along Z (0.76), narrower E-plane along Y (0.48) at autRollDeg = 0° (TE10)
  const horn20 = new THREE.Group();
  const wgNeck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.26), mats.darkSteel);
  wgNeck.position.x = 0.34;
  horn20.add(wgNeck);
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.34), mats.aluminum);
  flange.position.x = 0.44;
  horn20.add(flange);
  const flareGeo = createPyramidalHornGeometry(0.26, 0.20, 0.76, 0.48, 0.56);
  flareGeo.rotateY(Math.PI); // Mouth faces -X
  const flare = new THREE.Mesh(flareGeo, mats.brass);
  flare.position.x = 0.28; // Throat at +0.28, aperture mouth at -0.28 => phase center sits right at x ≈ 0!
  horn20.add(flare);
  const mouthRim = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.52, 0.80), mats.copper);
  mouthRim.position.x = -0.28;
  horn20.add(mouthRim);
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.70), mats.steelShell);
  cavity.position.x = -0.29;
  horn20.add(cavity);

  // 3. 8-Element Microstrip Patch ULA: radiating patch plane centered right at (0, 0, 0)!
  const patchUla = new THREE.Group();
  const patchYoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.28), mats.darkSteel);
  patchYoke.position.x = 0.26;
  patchUla.add(patchYoke);
  const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 1.80), mats.aluminum);
  backplate.position.x = 0.07;
  patchUla.add(backplate);
  const substrate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.66, 1.72), mats.pcbTeal);
  substrate.position.x = 0.015;
  patchUla.add(substrate);
  const patchGeo = new THREE.BoxGeometry(0.028, 0.32, 0.14);
  for (let i = 0; i < 8; i++) {
    const pz = -0.70 + i * 0.20;
    const p = new THREE.Mesh(patchGeo, mats.copper);
    p.position.set(-0.015, 0.04, pz);
    patchUla.add(p);
    const feedLine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.022), mats.brass);
    feedLine.position.set(-0.012, -0.19, pz);
    patchUla.add(feedLine);
  }
  const busLine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 1.48), mats.brass);
  busLine.position.set(-0.012, -0.27, 0);
  patchUla.add(busLine);

  // 4. Low-SLL Taylor -40 dB Slotted Waveguide Aperture: radiating slot face centered right at (0, 0, 0)!
  const taylor40 = new THREE.Group();
  const taylorYoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.32), mats.aluminum);
  taylorYoke.position.x = 0.32;
  taylor40.add(taylorYoke);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.80, 1.92), mats.darkSteel);
  chassis.position.x = 0.12;
  taylor40.add(chassis);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 1.84), mats.aluminum);
  face.position.x = 0.0;
  taylor40.add(face);
  for (let i = 0; i < 9; i++) {
    const norm = Math.abs(i - 4) / 4;
    const weight = 1 - 0.65 * norm * norm;
    const sz = -0.74 + i * 0.185;
    const slotMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.2 + weight * 1.0,
      roughness: 0.3,
    });
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16 + 0.32 * weight, 0.062), slotMat);
    slot.position.set(-0.025, 0, sz);
    taylor40.add(slot);
  }

  return {
    dipole,
    horn20,
    patch_ula8: patchUla,
    taylor40,
  };
}

/** Build curved wavefront cap geometry whose curvature can be updated smoothly in place. */
function createWavefrontCapGeometry(segY = 14, segZ = 14): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, segZ, segY);
  // Rotate so default plane lies in YZ (normal along +X)
  geo.rotateY(Math.PI / 2);
  return geo;
}

function updateWavefrontCapGeometry(
  geo: THREE.BufferGeometry,
  spanY: number,
  spanZ: number,
  bowDepth: number,
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i) * 2 - 1; // [-1, 1] along Z
    const v = uv.getY(i) * 2 - 1; // [-1, 1] along Y
    const r2 = Math.min(1.4, u * u + v * v);
    const x = -bowDepth * r2; // Center leads forward (+X), edges lag behind (-X)
    const y = v * spanY * 0.5;
    const z = u * spanZ * 0.5;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export interface FarField3DController {
  update: (state: FarFieldSceneState, elapsedSec: number) => void;
}

/**
 * Assemble the complete 3D Far-Field / CATR Virtual Anechoic Chamber scene.
 */
export function buildFarFieldChamberScene(
  scene: THREE.Scene,
  doc: Document,
  isSoftwareGl: boolean,
  maxAniso: number,
): FarField3DController {
  const mats = createChamberMaterials(doc);
  const { group: enclosure, deckTopY } = buildCutawayChamberEnclosure(mats, isSoftwareGl);
  scene.add(enclosure);

  const centerY = 0.25;
  const mastHeight = centerY - deckTopY;

  // --- 1. Standard Tx Source Tower (visible when !catrMode) ---
  const txTowerGroup = new THREE.Group();
  scene.add(txTowerGroup);

  const txShadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), mats.shadowMat);
  txShadow.rotation.x = -Math.PI / 2;
  txShadow.position.y = deckTopY + 0.015;
  txTowerGroup.add(txShadow);

  const txBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), mats.darkSteel);
  txBase.position.y = deckTopY + 0.07;
  txBase.castShadow = !isSoftwareGl;
  txTowerGroup.add(txBase);

  const txColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, Math.max(0.5, mastHeight - 0.14), 18),
    mats.aluminum,
  );
  txColumn.position.y = deckTopY + 0.14 + (mastHeight - 0.14) * 0.5;
  txColumn.castShadow = !isSoftwareGl;
  txTowerGroup.add(txColumn);

  const txCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 12, 28), mats.darkSteel);
  txCollar.rotation.y = Math.PI / 2;
  txCollar.position.set(0.02, centerY, 0);
  txTowerGroup.add(txCollar);

  // Rotating polarization mount + Tx horn + glowing teal E-vector needle
  const txPolHead = new THREE.Group();
  txPolHead.position.set(0.05, centerY, 0);
  txTowerGroup.add(txPolHead);

  const txFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24), mats.aluminum);
  txFlange.rotation.z = Math.PI / 2;
  txPolHead.add(txFlange);

  const txHornGeo = createPyramidalHornGeometry(0.20, 0.20, 0.62, 0.52, 0.72);
  const txHorn = new THREE.Mesh(txHornGeo, mats.brass);
  txHorn.position.x = 0.07;
  txHorn.castShadow = !isSoftwareGl;
  txPolHead.add(txHorn);

  const txMouthFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.66), mats.copper);
  txMouthFrame.position.x = 0.79;
  txPolHead.add(txMouthFrame);

  const txPolNeedle = build3DVectorArrow(0.82, mats.tealGlow, true);
  txPolNeedle.position.set(0.86, 0, 0);
  txPolHead.add(txPolNeedle);

  // --- 2. CATR Offset Parabolic Collimator Assembly (visible when catrMode) ---
  const catrGroup = new THREE.Group();
  catrGroup.visible = false;
  scene.add(catrGroup);

  const catrDishGeo = createParabolicDishGeometry(1.72, 0.44, 36, 14, true);
  const catrDishMat = new THREE.MeshStandardMaterial({
    color: 0xd0dce2,
    roughness: 0.22,
    metalness: 0.88,
    side: THREE.DoubleSide,
  });
  const catrDish = new THREE.Mesh(catrDishGeo, catrDishMat);
  catrDish.position.set(-4.35, centerY + 0.1, 0);
  catrDish.castShadow = !isSoftwareGl;
  catrGroup.add(catrDish);

  // Structural rear A-frame truss for CATR reflector
  [-0.55, 0.55].forEach((sz) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, mastHeight + 1.1, 0.14), mats.darkSteel);
    leg.position.set(-4.52, deckTopY + (mastHeight + 1.1) * 0.5, sz);
    catrGroup.add(leg);
  });
  const catrFeedStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.05, 16), mats.darkSteel);
  catrFeedStand.position.set(-2.35, deckTopY + 0.52, 0.25);
  catrGroup.add(catrFeedStand);

  const catrFeedHorn = new THREE.Mesh(
    createPyramidalHornGeometry(0.14, 0.14, 0.38, 0.34, 0.48),
    mats.brass,
  );
  catrFeedHorn.position.set(-2.35, deckTopY + 1.12, 0.25);
  catrFeedHorn.rotation.set(0, Math.PI - 0.12, 0.38);
  catrGroup.add(catrFeedHorn);

  // Amber illumination rays from CATR feed horn to parabolic dish
  const catrRayPts: number[] = [];
  const feedOrigin: [number, number, number] = [-2.55, deckTopY + 1.24, 0.22];
  [
    [-4.0, centerY + 1.25, 0],
    [-4.32, centerY + 0.1, 0],
    [-4.0, centerY - 1.0, 0],
    [-4.05, centerY + 0.1, 1.1],
    [-4.05, centerY + 0.1, -1.1],
  ].forEach(([tx, ty, tz]) => {
    catrRayPts.push(...feedOrigin, tx, ty, tz);
  });
  const catrFeedRayGeo = new THREE.BufferGeometry();
  catrFeedRayGeo.setAttribute('position', new THREE.Float32BufferAttribute(catrRayPts, 3));
  const catrFeedRays = new THREE.LineSegments(
    catrFeedRayGeo,
    new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 }),
  );
  catrGroup.add(catrFeedRays);

  // Rotating polarization E-vector indicator in front of CATR collimated aperture
  const catrPolHead = new THREE.Group();
  catrPolHead.position.set(-3.75, centerY, 0);
  catrGroup.add(catrPolHead);
  const catrPolNeedle = build3DVectorArrow(0.95, mats.tealGlow, true);
  catrPolHead.add(catrPolNeedle);

  // --- 3. Centered Precision Azimuth Turntable Platform & Phase-Centered AUTs ---
  const autStationGroup = new THREE.Group();
  autStationGroup.position.set(3.45, 0, 0);
  scene.add(autStationGroup);

  const autShadow = new THREE.Mesh(new THREE.CircleGeometry(1.32, 36), mats.shadowMat);
  autShadow.rotation.x = -Math.PI / 2;
  autShadow.position.y = deckTopY + 0.015;
  autStationGroup.add(autShadow);

  // Stationary heavy azimuth drive base centered at (0, y, 0)
  const motorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.08, 0.28, 36), mats.darkSteel);
  motorBase.position.y = deckTopY + 0.14;
  motorBase.castShadow = !isSoftwareGl;
  autStationGroup.add(motorBase);

  // Stationary boresight 0° reference index pointer mounted on front (-X) edge of motor base
  const indexPointer = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 4), mats.copperGlow);
  indexPointer.rotation.z = -Math.PI / 2;
  indexPointer.position.set(-1.02, deckTopY + 0.32, 0);
  autStationGroup.add(indexPointer);

  // Rotating azimuth assembly spinning strictly IN PLACE around vertical axis (x = 0, z = 0)
  const turntableRotor = new THREE.Group();
  autStationGroup.add(turntableRotor);

  const dialTex = createTurntableDialTexture(doc, maxAniso);
  const platterSideMat = mats.aluminum;
  const platterTopMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.34,
    metalness: 0.45,
  });
  const platter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.10, 40),
    [platterSideMat, platterTopMat, platterSideMat],
  );
  platter.position.y = deckTopY + 0.33;
  turntableRotor.add(platter);

  // Centered Low-RCS white dielectric foam pedestal rising STRAIGHT UP the center axis (x = 0, z = 0)!
  const platterTopY = deckTopY + 0.38; // -2.06
  const upperTableY = -1.09; // Top surface at -1.06 => 1.31 m clear space below phase center (+0.25)
  const foamColH = Math.max(0.5, upperTableY - 0.03 - platterTopY);
  const foamCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.27, foamColH, 28),
    mats.foamWhite,
  );
  foamCol.position.set(0, platterTopY + foamColH * 0.5, 0);
  foamCol.castShadow = !isSoftwareGl;
  turntableRotor.add(foamCol);

  // Centered Circular Upper AUT Platform with printed Phase-Center Crosshair Bullseye right at (0, -1.06, 0)!
  const upperPlatformTex = createUpperPlatformTexture(doc, maxAniso);
  const upperPlatformTopMat = new THREE.MeshStandardMaterial({
    map: upperPlatformTex,
    roughness: 0.40,
    metalness: 0.28,
  });
  const upperPlatform = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.74, 0.075, 40),
    [mats.aluminum, upperPlatformTopMat, mats.darkSteel],
  );
  upperPlatform.position.set(0, upperTableY, 0);
  upperPlatform.castShadow = !isSoftwareGl;
  turntableRotor.add(upperPlatform);

  const upperTableTopY = upperTableY + 0.0375; // -1.0525

  // Stationary glowing 3D Vertical Azimuth Rotation Axis Laser Plumb Line (fixed in chamber coords
  // at x=0, z=0 so while the platform spins 360°, the AUT's phase center stays visibly locked on the axis!)
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.78,
  });
  const laserH = centerY + 0.92 - upperTableTopY;
  const laserAxisBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, laserH, 10),
    laserMat,
  );
  laserAxisBeam.position.set(0, upperTableTopY + laserH * 0.5, 0);
  autStationGroup.add(laserAxisBeam);

  // Glowing bullseye halo flush on the upper platform center + phase-center alignment ring at (0, centerY, 0)
  const bullseyeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.011, 10, 28),
    mats.copperGlow,
  );
  bullseyeHalo.rotation.x = Math.PI / 2;
  bullseyeHalo.position.set(0, upperTableTopY + 0.008, 0);
  autStationGroup.add(bullseyeHalo);

  const phaseCenterRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.01, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.65 }),
  );
  phaseCenterRing.rotation.x = Math.PI / 2;
  phaseCenterRing.position.set(0, centerY, 0);
  autStationGroup.add(phaseCenterRing);

  // Sleek Low-RCS Translucent Fiberglass Rear A-Frame Roll Cradle bolted symmetrically inside the
  // rear quadrant of the centered upper platform (x = +0.50, z = ±0.22 -> converging cleanly into the Roll chuck)
  const rollPostX = 0.50;
  const fiberglassMat = new THREE.MeshStandardMaterial({
    color: 0xcbe4e2,
    roughness: 0.35,
    metalness: 0.12,
    transparent: true,
    opacity: 0.68,
  });
  [-0.22, 0.22].forEach((footZ) => {
    const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.036, 14), mats.darkSteel);
    footPad.position.set(rollPostX, upperTableTopY + 0.018, footZ);
    turntableRotor.add(footPad);

    _vA.set(rollPostX, upperTableTopY + 0.03, footZ);
    _vB.set(rollPostX, centerY - 0.04, 0);
    const len = _vA.distanceTo(_vB);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, len, 12), fiberglassMat);
    _vC.addVectors(_vA, _vB).multiplyScalar(0.5);
    strut.position.copy(_vC);
    strut.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      _vB.clone().sub(_vA).normalize(),
    );
    turntableRotor.add(strut);
  });

  // Precision Roll-Axis rotary chuck atop the fiberglass A-frame cradle
  const rollDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.22, 24), mats.darkSteel);
  rollDrum.rotation.z = Math.PI / 2;
  rollDrum.position.set(rollPostX, centerY, 0);
  turntableRotor.add(rollDrum);

  const rollBezel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 10, 28), mats.tealGlow);
  rollBezel.rotation.y = Math.PI / 2;
  rollBezel.position.set(rollPostX - 0.11, centerY, 0);
  turntableRotor.add(rollBezel);

  // AUT Roll-Axis rotating head pivoted around propagation axis X with PHASE CENTER dead-center at (0, centerY, 0)
  // autRollDeg = 0° => H-plane (V-Pol), autRollDeg = 90° => E-plane (H-Pol)
  const autRollGroup = new THREE.Group();
  autRollGroup.position.set(0, centerY, 0);
  turntableRotor.add(autRollGroup);

  // Horizontal aluminum roll spindle + mounting flange protruding forward from the Roll chuck to AUT rear flange
  const rollSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.30, 18), mats.aluminum);
  rollSpindle.rotation.z = Math.PI / 2;
  rollSpindle.position.set(0.36, 0, 0);
  autRollGroup.add(rollSpindle);

  const rollFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 20), mats.aluminum);
  rollFlange.rotation.z = Math.PI / 2;
  rollFlange.position.set(0.26, 0, 0);
  autRollGroup.add(rollFlange);

  const autModels = buildFarFieldAutModels(mats);
  (Object.keys(autModels) as VirtualAutId[]).forEach((id) => {
    autRollGroup.add(autModels[id]);
  });

  // AUT boresight pointing arrow (points -X toward Tx when turntableDeg = 0°)
  const boresightArrow = build3DVectorArrow(0.54, mats.tealGlow, false);
  boresightArrow.rotation.z = Math.PI / 2;
  boresightArrow.position.set(-1.12, 0, 0);
  autRollGroup.add(boresightArrow);

  // AUT co-rotating E-polarization vector arrow (copper, rotates physically with autRollGroup!)
  const autPolRef = build3DVectorArrow(0.72, mats.copperGlow, true);
  autPolRef.position.set(-0.68, 0, 0);
  autRollGroup.add(autPolRef);

  // Quiet Zone translucent sphere + equatorial ring (stationary in chamber coordinates)
  const quietZoneGroup = new THREE.Group();
  quietZoneGroup.position.set(3.45, centerY, 0);
  scene.add(quietZoneGroup);

  const qzSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 28, 20),
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    }),
  );
  quietZoneGroup.add(qzSphere);

  const qzRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.015, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.55 }),
  );
  qzRing.rotation.x = Math.PI / 2;
  quietZoneGroup.add(qzRing);

  // --- 4. Propagating 3D Wavefront Shells (5 shells gliding Tx -> AUT) ---
  const waveCount = 5;
  const waveMeshes: THREE.Mesh[] = [];
  const waveGeos: THREE.BufferGeometry[] = [];
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    wireframe: false,
  });
  const waveWireMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.42,
    wireframe: true,
    depthWrite: false,
  });

  for (let i = 0; i < waveCount; i++) {
    const geo = createWavefrontCapGeometry(10, 12);
    waveGeos.push(geo);
    const mesh = new THREE.Mesh(geo, waveMat);
    const wire = new THREE.Mesh(geo, waveWireMat);
    mesh.add(wire);
    mesh.position.y = centerY;
    scene.add(mesh);
    waveMeshes.push(mesh);
  }

  // Direct boresight beam line
  const directGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-3, centerY, 0),
    new THREE.Vector3(2.4, centerY, 0),
  ]);
  const directLineMat = new THREE.LineBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.78,
  });
  const directLine = new THREE.Line(directGeo, directLineMat);
  scene.add(directLine);

  // --- 5. Specular Wall Reflection Multipath Ray + Bounce Orb ---
  const reflGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-3, centerY, 0),
    new THREE.Vector3(0, centerY + 1.6, -2.6),
    new THREE.Vector3(3.1, centerY, 0),
  ]);
  const reflMat = new THREE.LineBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.45,
  });
  const reflLine = new THREE.Line(reflGeo, reflMat);
  scene.add(reflLine);

  const bounceOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 16, 12),
    mats.copperGlow.clone(),
  );
  scene.add(bounceOrb);

  let lastCurvature = -1;

  return {
    update(st: FarFieldSceneState, elapsedSec: number) {
      const lay = computeFarField3DLayout({
        rangeM: st.rangeM,
        ffDistM: st.ffDistM,
        daM: st.daM,
        reflDb: st.reflDb,
        catrMode: st.catrMode,
      });

      // Toggle standard Tx tower vs CATR parabolic collimator & rotate Tx polarization independently
      txTowerGroup.visible = !st.catrMode;
      txTowerGroup.position.x = lay.txX;
      txPolHead.rotation.x = (st.txPolDeg * Math.PI) / 180;
      catrPolHead.rotation.x = (st.txPolDeg * Math.PI) / 180;
      catrGroup.visible = st.catrMode;

      // Rotate azimuth turntable (-180°..+180°) AND independent AUT Roll axis (0° H-plane / 90° E-plane)
      turntableRotor.rotation.y = (-st.turntableDeg * Math.PI) / 180;
      autRollGroup.rotation.x = (st.autRollDeg * Math.PI) / 180;

      // Show only selected AUT model and gently scale with daM while keeping phase center dead-center & clear of platform
      const autScale = 0.86 + Math.min(1, Math.max(0, (st.daM - 0.1) / 1.1)) * 0.22;
      (Object.keys(autModels) as VirtualAutId[]).forEach((id) => {
        autModels[id].visible = id === st.autId;
        autModels[id].scale.setScalar(autScale);
      });

      quietZoneGroup.scale.setScalar(lay.quietZoneRadius);

      // Update absorber foam specular glare when reflectivity degrades
      mats.absorberFoam.roughness = 0.92 - lay.absorberGlare * 0.34;

      // Update wavefront curvature geometry when curvature changes meaningfully
      const startX = st.catrMode ? -3.65 : lay.txX + 0.92;
      const endX = lay.autX - lay.quietZoneRadius * 0.9;
      const spanX = Math.max(1.2, endX - startX);
      const waveHex = lay.isNearDistorted ? 0xfb923c : 0x2dd4bf;
      waveMat.color.setHex(waveHex);
      waveWireMat.color.setHex(lay.isNearDistorted ? 0xfdba74 : 0x5eead4);
      directLineMat.color.setHex(waveHex);

      const needRebend = Math.abs(lay.waveCurvature - lastCurvature) > 0.015;
      if (needRebend) lastCurvature = lay.waveCurvature;

      const phaseOffset = st.isSweeping ? (elapsedSec * 0.42) % 1 : (elapsedSec * 0.16) % 1;
      for (let i = 0; i < waveCount; i++) {
        const frac = (i + phaseOffset) / waveCount;
        const wx = startX + frac * spanX;
        const mesh = waveMeshes[i];
        mesh.position.x = wx;
        const spanYZ = st.catrMode ? 2.45 : 0.95 + frac * 1.65;
        if (needRebend) {
          updateWavefrontCapGeometry(waveGeos[i], spanYZ, spanYZ, lay.waveCurvature * 0.62);
        } else {
          const s = st.catrMode ? 1.0 : 0.52 + frac * 0.56;
          mesh.scale.set(1, s, s);
        }
      }

      // Update direct ray & specular reflection multipath ray
      const dPos = directGeo.attributes.position as THREE.BufferAttribute;
      dPos.setXYZ(0, startX, centerY, 0);
      dPos.setXYZ(1, endX, centerY, 0);
      dPos.needsUpdate = true;

      const rPos = reflGeo.attributes.position as THREE.BufferAttribute;
      rPos.setXYZ(0, startX, centerY, 0);
      rPos.setXYZ(1, lay.bouncePoint[0], lay.bouncePoint[1], lay.bouncePoint[2]);
      rPos.setXYZ(2, lay.autX - 0.35, centerY, 0);
      rPos.needsUpdate = true;
      reflMat.opacity = lay.reflectionOpacity;

      bounceOrb.position.set(lay.bouncePoint[0], lay.bouncePoint[1], lay.bouncePoint[2]);
      const orbScale = 0.55 + lay.reflectionOpacity * 0.95;
      bounceOrb.scale.setScalar(orbScale);
      (bounceOrb.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.25 + lay.reflectionOpacity * 1.1;
    },
  };
}

/** Paint progressive 2D near-field amplitude heatmap directly onto the 3D scan plane CanvasTexture. */
function paintNearFieldHeatmapCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gantry: NearFieldGantryState,
  nfAmp?: ArrayLike<number>,
  crossPol = false,
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(12, 34, 42, 0.42)';
  ctx.fillRect(0, 0, w, h);

  const n = Math.max(1, Math.round(Math.sqrt(gantry.totalCells)));
  const cellW = w / n;
  const cellH = h / n;

  for (let iy = 0; iy < n; iy++) {
    for (let ix = 0; ix < n; ix++) {
      const idx = iy * n + ix;
      const cx = ix * cellW;
      const cy = iy * cellH;
      if (!gantry.visitedMask[idx]) {
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
        continue;
      }
      const rawVal = nfAmp ? Number(nfAmp[idx] ?? 0) : Math.exp(-(((ix - n * 0.5) ** 2 + (iy - n * 0.5) ** 2) / (n * n * 0.12)));
      const linear = Math.max(0, Math.min(1, crossPol ? rawVal * crossProbeFactor : rawVal));
      const v = Math.pow(linear, 0.58); // Perceptual gamma lift so sidelobes & main beam pop in 3D
      let r = 16;
      let g = 78;
      let b = 82;
      if (v < 0.52) {
        const t = v / 0.52;
        r = Math.round(14 + t * 32);
        g = Math.round(62 + t * 155);
        b = Math.round(74 + t * 130);
      } else {
        const t = (v - 0.52) / 0.48;
        r = Math.round(46 + t * 204);
        g = Math.round(217 - t * 92);
        b = Math.round(204 - t * 164);
      }
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.28 + v * 0.68})`;
      ctx.fillRect(cx, cy, cellW + 0.6, cellH + 0.6);
    }
  }

  // Subtle center crosshair & outer precision border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 4);
  ctx.lineTo(w * 0.5, h - 4);
  ctx.moveTo(4, h * 0.5);
  ctx.lineTo(w - 4, h * 0.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(94, 234, 212, 0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

export interface NearField3DController {
  update: (state: NearFieldSceneState, elapsedSec: number) => void;
}

/**
 * Assemble the complete 3D Planar Near-Field Virtual Anechoic Chamber scene.
 */
export function buildNearFieldChamberScene(
  scene: THREE.Scene,
  doc: Document,
  isSoftwareGl: boolean,
  maxAniso: number,
): NearField3DController {
  const mats = createChamberMaterials(doc);
  const { group: enclosure, deckTopY } = buildCutawayChamberEnclosure(mats, isSoftwareGl);
  scene.add(enclosure);

  const centerY = 0.25;
  const autX = -2.85;

  // --- 1. Stationary AUT Pedestal & 3 Switchable Physical Apertures ---
  const autGroup = new THREE.Group();
  autGroup.position.set(autX, 0, 0);
  scene.add(autGroup);

  const autShadow = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), mats.shadowMat);
  autShadow.rotation.x = -Math.PI / 2;
  autShadow.position.y = deckTopY + 0.015;
  autGroup.add(autShadow);

  const autBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), mats.darkSteel);
  autBase.position.y = deckTopY + 0.09;
  autGroup.add(autBase);

  const mastH = Math.max(0.5, centerY - (deckTopY + 0.18));
  const autMast = new THREE.Mesh(new THREE.BoxGeometry(0.28, mastH, 0.28), mats.darkSteel);
  autMast.position.set(-0.26, deckTopY + 0.18 + mastH * 0.5, 0);
  autGroup.add(autMast);

  const autApertureMount = new THREE.Group();
  autApertureMount.position.set(0, centerY, 0);
  autGroup.add(autApertureMount);

  // Aperture A: Uniform Square Phased Array (6x6 copper patches on pine-teal substrate)
  const uniformSq = new THREE.Group();
  const sqBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 2.0), mats.aluminum);
  sqBack.position.x = -0.1;
  uniformSq.add(sqBack);
  const sqPcb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 1.9), mats.pcbTeal);
  sqPcb.position.x = -0.02;
  uniformSq.add(sqPcb);
  const patchGeo = new THREE.BoxGeometry(0.03, 0.21, 0.21);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const m = new THREE.Mesh(patchGeo, mats.copper);
      m.position.set(0.025, -0.75 + r * 0.3, -0.75 + c * 0.3);
      uniformSq.add(m);
    }
  }
  autApertureMount.add(uniformSq);

  // Aperture B: Cosine-Tapered Array (glow intensity highest at center, tapered at edges)
  const cosineSq = new THREE.Group();
  const cosBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 2.0), mats.darkSteel);
  cosBack.position.x = -0.1;
  cosineSq.add(cosBack);
  const cosFace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 1.9), mats.pcbTeal);
  cosFace.position.x = -0.02;
  cosineSq.add(cosFace);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const u = (r - 2.5) / 3;
      const v = (c - 2.5) / 3;
      const w = Math.max(0.15, Math.cos(u * Math.PI * 0.45) * Math.cos(v * Math.PI * 0.45));
      const emMat = new THREE.MeshStandardMaterial({
        color: 0xea6a2a,
        emissive: 0xea580c,
        emissiveIntensity: 0.1 + w * 0.95,
        roughness: 0.3,
        metalness: 0.65,
      });
      const m = new THREE.Mesh(patchGeo, emMat);
      m.position.set(0.025, -0.75 + r * 0.3, -0.75 + c * 0.3);
      cosineSq.add(m);
    }
  }
  autApertureMount.add(cosineSq);

  // Aperture C: Circular Parabolic Dish with Tripod Struts & Sub-Feed
  const circDish = new THREE.Group();
  const dishGeo = createParabolicDishGeometry(1.0, 0.34, 32, 12, false);
  const dishMesh = new THREE.Mesh(
    dishGeo,
    new THREE.MeshStandardMaterial({
      color: 0xd0dce2,
      roughness: 0.25,
      metalness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  dishMesh.position.x = -0.32;
  circDish.add(dishMesh);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.98, 8), mats.aluminum);
    _vA.set(-0.02, Math.cos(a) * 0.86, Math.sin(a) * 0.86);
    _vB.set(0.46, 0, 0);
    _vC.addVectors(_vA, _vB).multiplyScalar(0.5);
    strut.position.copy(_vC);
    strut.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      _vB.clone().sub(_vA).normalize(),
    );
    circDish.add(strut);
  }
  const subFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.24, 16), mats.brass);
  subFeed.rotation.z = Math.PI / 2;
  subFeed.position.set(0.46, 0, 0);
  circDish.add(subFeed);
  autApertureMount.add(circDish);

  const nfAutGroups: Record<NfAutPreset, THREE.Group> = {
    uniform_sq: uniformSq,
    cosine_sq: cosineSq,
    circ_dish: circDish,
  };

  // --- 2. Industrial XY Planar Scanner Gantry Frame ---
  const gantryGroup = new THREE.Group();
  scene.add(gantryGroup);

  // Outer portal frame (scales cleanly with scanHalfSize)
  const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.35, 0.16), mats.aluminum);
  const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.35, 0.16), mats.aluminum);
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 4.4), mats.darkSteel);
  const botBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 4.5), mats.darkSteel);
  gantryGroup.add(leftCol, rightCol, topBeam, botBeam);

  // Moving horizontal-Z bridge tower (vertical rail sliding along Z = probeZ)
  const verticalCarriageRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 4.1, 0.12),
    mats.aluminum,
  );
  gantryGroup.add(verticalCarriageRail);

  // Motorized Y-sled + OEWG Probe head (moves to probeY, probeZ)
  const probeCarriage = new THREE.Group();
  gantryGroup.add(probeCarriage);

  const sledBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.28), mats.darkSteel);
  sledBox.position.x = 0.22;
  probeCarriage.add(sledBox);

  const probeBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 12), mats.aluminum);
  probeBoom.rotation.z = Math.PI / 2;
  probeBoom.position.x = 0.02;
  probeCarriage.add(probeBoom);

  // Rotatable Open-Ended Rectangular Waveguide (OEWG) brass probe
  const oewgHead = new THREE.Group();
  oewgHead.position.x = -0.22;
  probeCarriage.add(oewgHead);

  const oewgFlange = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.22), mats.aluminum);
  oewgFlange.position.x = 0.14;
  oewgHead.add(oewgFlange);

  const oewgBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.15, 0.085), mats.brass);
  oewgHead.add(oewgBody);

  const oewgCavity = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.055), mats.steelShell);
  oewgCavity.position.x = -0.145;
  oewgHead.add(oewgCavity);

  // Glowing sampling indicator halo right at the OEWG probe aperture
  const probeGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.016, 10, 24),
    mats.tealGlow,
  );
  probeGlowRing.rotation.y = Math.PI / 2;
  probeGlowRing.position.x = -0.17;
  oewgHead.add(probeGlowRing);

  // Flexible orange phase-stable VNA coaxial cable (dynamic line from sled rear to floor deck)
  const cablePts = Array.from({ length: 16 }, () => new THREE.Vector3());
  const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePts);
  const cableLine = new THREE.Line(
    cableGeo,
    new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 }),
  );
  scene.add(cableLine);

  // --- 3. Live 3D Scan Plane Heatmap ---
  const heatmapCanvas = doc.createElement('canvas');
  heatmapCanvas.width = 256;
  heatmapCanvas.height = 256;
  const heatmapCtx = heatmapCanvas.getContext('2d');
  const heatmapTex = new THREE.CanvasTexture(heatmapCanvas);
  heatmapTex.colorSpace = THREE.SRGBColorSpace;
  heatmapTex.anisotropy = maxAniso;

  const scanPlaneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: heatmapTex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  scanPlaneMesh.rotation.y = Math.PI / 2; // Lies in YZ plane
  scanPlaneMesh.position.y = centerY;
  scene.add(scanPlaneMesh);

  // --- 4. Valid-Angle ±θ_v Frustum Wireframe Lines ---
  const frustumGeo = new THREE.BufferGeometry();
  frustumGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
  const frustumLines = new THREE.LineSegments(
    frustumGeo,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.56 }),
  );
  scene.add(frustumLines);

  // Reactive near-field wave rings between AUT & scan plane
  const nfRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.014, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.34 }),
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.y = centerY;
    scene.add(ring);
    nfRings.push(ring);
  }

  let lastHeatmapSig = '';

  return {
    update(st: NearFieldSceneState, elapsedSec: number) {
      const lay = computeNearField3DLayout({
        daLambda: st.daLambda,
        probeDistLambda: st.probeDistLambda,
        scanLambda: st.scanLambda,
        probeNormX: st.gantry.probeNormX,
        probeNormY: st.gantry.probeNormY,
      });

      // Switch and scale stationary AUT aperture
      (Object.keys(nfAutGroups) as NfAutPreset[]).forEach((preset) => {
        nfAutGroups[preset].visible = preset === st.autPreset;
        nfAutGroups[preset].scale.setScalar(lay.autHalfSize);
      });

      // Position industrial gantry frame right behind the scan plane (+0.38 X)
      const gantryFrameX = lay.scanX + 0.42;
      const frameHalfZ = Math.min(2.65, lay.scanHalfSize + 0.36);
      const frameHeight = Math.min(4.35, lay.scanHalfSize * 2 + 0.72);
      const frameCenterY = deckTopY + frameHeight * 0.5 + 0.08;

      leftCol.position.set(gantryFrameX, frameCenterY, -frameHalfZ);
      leftCol.scale.set(1, frameHeight / 4.35, 1);
      rightCol.position.set(gantryFrameX, frameCenterY, frameHalfZ);
      rightCol.scale.set(1, frameHeight / 4.35, 1);
      topBeam.position.set(gantryFrameX, deckTopY + frameHeight + 0.08, 0);
      topBeam.scale.set(1, 1, (frameHalfZ * 2 + 0.32) / 4.4);
      botBeam.position.set(gantryFrameX, deckTopY + 0.08, 0);
      botBeam.scale.set(1, 1, (frameHalfZ * 2 + 0.42) / 4.5);

      verticalCarriageRail.position.set(gantryFrameX - 0.06, frameCenterY, lay.probeZ);
      verticalCarriageRail.scale.set(1, (frameHeight - 0.22) / 4.1, 1);

      probeCarriage.position.set(lay.scanX + 0.24, lay.probeY, lay.probeZ);
      // Physically rotate OEWG rectangular waveguide 90 deg when cross-pol channel is selected!
      oewgHead.rotation.x = st.crossPol ? Math.PI / 2 : 0;

      // Update flexible orange coaxial cable curve from rear of sled to rear deck port
      const cPos = cableGeo.attributes.position as THREE.BufferAttribute;
      const sx = lay.scanX + 0.58;
      const sy = lay.probeY;
      const sz = lay.probeZ;
      const ex = gantryFrameX + 0.78;
      const ey = deckTopY + 0.06;
      const ez = Math.max(-2.1, Math.min(2.1, lay.probeZ * 0.7 + 0.35));
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        const droop = Math.sin(t * Math.PI) * 0.42;
        const bx = sx + (ex - sx) * t + Math.sin(t * Math.PI) * 0.28;
        const by = sy + (ey - sy) * t - droop;
        const bz = sz + (ez - sz) * t;
        cPos.setXYZ(i, bx, Math.max(deckTopY + 0.05, by), bz);
      }
      cPos.needsUpdate = true;

      // Position & scale live 3D scan plane heatmap
      scanPlaneMesh.position.set(lay.scanX - 0.02, centerY, 0);
      scanPlaneMesh.scale.set(lay.scanHalfSize, lay.scanHalfSize, 1);

      const sig = `${st.autPreset}-${st.daLambda}-${st.probeDistLambda}-${st.scanLambda}-${st.crossPol}-${st.gantry.totalCells}-${st.gantry.scannedCells}`;
      if (sig !== lastHeatmapSig && heatmapCtx) {
        lastHeatmapSig = sig;
        paintNearFieldHeatmapCanvas(heatmapCtx, 256, 256, st.gantry, st.nfAmp, st.crossPol);
        heatmapTex.needsUpdate = true;
      }

      // Update valid-angle ±θ_v 3D frustum rays (4 corner rays AUT edge -> frustum end + end perimeter)
      const fPos = frustumGeo.attributes.position as THREE.BufferAttribute;
      const corners: Array<[number, number]> = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];
      let vi = 0;
      for (let i = 0; i < 4; i++) {
        const [sySign, szSign] = corners[i];
        fPos.setXYZ(vi++, lay.autX + 0.04, centerY + sySign * lay.autHalfSize, szSign * lay.autHalfSize);
        fPos.setXYZ(
          vi++,
          lay.frustumEndX,
          centerY + sySign * lay.frustumEndHalfSize,
          szSign * lay.frustumEndHalfSize,
        );
      }
      for (let i = 0; i < 4; i++) {
        const [y1, z1] = corners[i];
        const [y2, z2] = corners[(i + 1) % 4];
        fPos.setXYZ(vi++, lay.frustumEndX, centerY + y1 * lay.frustumEndHalfSize, z1 * lay.frustumEndHalfSize);
        fPos.setXYZ(vi++, lay.frustumEndX, centerY + y2 * lay.frustumEndHalfSize, z2 * lay.frustumEndHalfSize);
      }
      fPos.needsUpdate = true;

      // Subtle propagating near-field wave rings between AUT & scan plane
      const drift = st.isScanning ? (elapsedSec * 0.55) % 1 : (elapsedSec * 0.18) % 1;
      for (let i = 0; i < nfRings.length; i++) {
        const f = (i + drift) / nfRings.length;
        const rx = lay.autX + 0.16 + f * Math.max(0.6, lay.scanX - lay.autX - 0.3);
        nfRings[i].position.x = rx;
        const rScale = lay.autHalfSize * 0.85 + f * (lay.scanHalfSize - lay.autHalfSize) * 0.55;
        nfRings[i].scale.setScalar(Math.max(0.35, rScale));
      }
    },
  };
}
