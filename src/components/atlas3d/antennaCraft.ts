import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createBenchMicroBump, createBrushedMetalBump } from './atlasStudio';

type Disposable = { dispose(): void };

/**
 * Generates a realistic brushed-metal roughness map so CNC brass, copper, and
 * anodized aluminum catch nuanced directional micro-reflections instead of
 * looking like flat CG shaders.
 */
export function createBrushedRoughnessMap(disposables: Disposable[], repeatX = 3, repeatY = 3): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 9377;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Fine directional machining lines
  for (let y = 0; y < 256; y++) {
    const v = 165 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  // Subtle micro-anodization clouding & handling patina
  for (let i = 0; i < 65; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 14 + rand() * 38;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? 235 : 145;
    g.addColorStop(0, `rgba(${tone},${tone},${tone},0.22)`);
    g.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  disposables.push(tex);
  return tex;
}

/**
 * Generates a laser-etched industrial RF engineering nameplate texture
 * (e.g. "WR-90 · X-BAND · 20 dBi" or "BALUN 1:1 · 50 Ω").
 */
export function createRfNameplateTexture(
  title: string,
  subtitle: string,
  disposables: Disposable[],
  darkPlate = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkPlate ? '#1e262d' : '#c99f3c';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle brushed metal background lines
  ctx.fillStyle = darkPlate ? 'rgba(255,255,255,0.04)' : 'rgba(40,28,8,0.06)';
  for (let y = 0; y < 192; y += 3) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Etched border & corner rivets
  ctx.strokeStyle = darkPlate ? '#d8dfe5' : '#2a2110';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.fillStyle = darkPlate ? '#b7c2cb' : '#3a2d14';
  for (const [rx, ry] of [
    [28, 28],
    [484, 28],
    [28, 164],
    [484, 164],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = darkPlate ? '#eef3f6' : '#241b0b';
  ctx.font = 'bold 42px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 76);

  ctx.fillStyle = darkPlate ? '#9ec8d8' : '#3e2f12';
  ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(subtitle, 256, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  disposables.push(tex);
  return tex;
}

/**
 * Generates a realistic high-frequency Rogers RO3003 ceramic-PTFE PCB surface texture
 * with subtle woven fiberglass micro-grain, fiducial markers, ground-plane border,
 * and crisp white engineering silkscreen markings.
 */
export function createRogersPcbTexture(
  labelTop: string,
  labelBottom: string,
  disposables: Disposable[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Rogers RO3003 warm ivory ceramic-PTFE substrate
  const bg = ctx.createLinearGradient(0, 0, 1024, 768);
  bg.addColorStop(0, '#f4f1e8');
  bg.addColorStop(0.5, '#ece8dc');
  bg.addColorStop(1, '#e4dfd1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle woven PTFE fiberglass micro-texture
  ctx.fillStyle = 'rgba(130, 122, 104, 0.045)';
  for (let y = 0; y < 768; y += 6) {
    ctx.fillRect(0, y, 1024, 1);
  }
  for (let x = 0; x < 1024; x += 6) {
    ctx.fillRect(x, 0, 1, 768);
  }

  // Perimeter gold ENIG ground-ring border & corner mounting holes
  ctx.strokeStyle = '#cda038';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 984, 728);
  ctx.strokeStyle = 'rgba(70, 82, 92, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 952, 696);

  for (const [hx, hy] of [
    [52, 52],
    [972, 52],
    [52, 716],
    [972, 716],
  ]) {
    ctx.fillStyle = '#d4a63a';
    ctx.beginPath();
    ctx.arc(hx, hy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c353d';
    ctx.beginPath();
    ctx.arc(hx, hy, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optical alignment fiducials
  for (const [fx, fy] of [
    [110, 84],
    [914, 684],
  ]) {
    ctx.strokeStyle = '#d4a63a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d4a63a';
    ctx.beginPath();
    ctx.arc(fx, fy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engineering silkscreen markings
  ctx.fillStyle = '#36434d';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(labelTop, 145, 76);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4e5d68';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(labelBottom, 925, 706);

  // TX / RX zone dividers
  ctx.strokeStyle = 'rgba(54, 67, 77, 0.25)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(86, 108, 355, 515);
  ctx.strokeRect(560, 108, 390, 515);
  ctx.setLineDash([]);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9c431a';
  ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('TX 3-CH CHEBYSHEV', 98, 134);
  ctx.fillStyle = '#0f6a63';
  ctx.fillText('RX 4-CH CHEBYSHEV', 574, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  disposables.push(tex);
  return tex;
}

/**
 * Builds a precision lathe-turned anodized laboratory pedestal base with stepped
 * chamfered shoulders, recessed rubber grip ring, and knurled locking collar.
 */
export function buildMachinedStand(
  baseRadius: number,
  stemHeight: number,
  stemRadius: number,
  darkMat: THREE.Material,
  alumMat: THREE.Material,
  brassMat: THREE.Material,
  disposables: Disposable[],
): THREE.Group {
  const group = new THREE.Group();

  // Stepped lathe-turned weighted steel base (never a raw cylinder!)
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(baseRadius, 0.0),
    new THREE.Vector2(baseRadius, 0.022),
    new THREE.Vector2(baseRadius * 0.94, 0.044),
    new THREE.Vector2(baseRadius * 0.86, 0.048),
    new THREE.Vector2(baseRadius * 0.82, 0.068),
    new THREE.Vector2(stemRadius * 2.1, 0.072),
    new THREE.Vector2(stemRadius * 1.9, 0.105),
    new THREE.Vector2(0.0, 0.105),
  ];
  const baseGeo = new THREE.LatheGeometry(basePts, 36);
  const baseMesh = new THREE.Mesh(baseGeo, darkMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Machined aluminum accent trim ring inlaid on the base shoulder
  const ringGeo = new THREE.TorusGeometry(baseRadius * 0.89, 0.008, 10, 36);
  ringGeo.rotateX(Math.PI / 2);
  const ringMesh = new THREE.Mesh(ringGeo, alumMat);
  ringMesh.position.y = 0.046;
  group.add(ringMesh);

  // Vertical stainless/aluminum mast stem
  const stemGeo = new THREE.CylinderGeometry(stemRadius, stemRadius * 1.12, stemHeight, 20);
  const stemMesh = new THREE.Mesh(stemGeo, alumMat);
  stemMesh.position.y = 0.10 + stemHeight * 0.5;
  stemMesh.castShadow = true;
  group.add(stemMesh);

  // Knurled locking height-adjustment collar + brass thumbscrew
  const collarY = 0.10 + stemHeight * 0.58;
  const collarGeo = new THREE.CylinderGeometry(stemRadius * 1.65, stemRadius * 1.65, 0.06, 20);
  const collarMesh = new THREE.Mesh(collarGeo, darkMat);
  collarMesh.position.y = collarY;
  group.add(collarMesh);

  const thumbStemGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.065, 10);
  thumbStemGeo.rotateZ(Math.PI / 2);
  const thumbStem = new THREE.Mesh(thumbStemGeo, brassMat);
  thumbStem.position.set(stemRadius * 1.65 + 0.025, collarY, 0);
  group.add(thumbStem);

  const thumbHeadGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.024, 14);
  thumbHeadGeo.rotateZ(Math.PI / 2);
  const thumbHead = new THREE.Mesh(thumbHeadGeo, brassMat);
  thumbHead.position.set(stemRadius * 1.65 + 0.058, collarY, 0);
  group.add(thumbHead);

  disposables.push(baseGeo, ringGeo, stemGeo, collarGeo, thumbStemGeo, thumbHeadGeo);
  return group;
}

/**
 * Builds an authentic multi-part gold-plated SMA / Type-N RF coaxial connector
 * (threaded barrel, hex coupling nut, white PTFE insulator sleeve, center pin,
 * and black heat-shrink strain-relief boot). Oriented along +Y by default.
 */
export function buildRfConnector(
  scale: number,
  brassMat: THREE.Material,
  ptfeMat: THREE.Material,
  bootMat: THREE.Material,
  disposables: Disposable[],
): THREE.Group {
  const g = new THREE.Group();

  // Hex coupling nut (6-sided!)
  const hexGeo = new THREE.CylinderGeometry(0.052 * scale, 0.052 * scale, 0.048 * scale, 6);
  const hex = new THREE.Mesh(hexGeo, brassMat);
  hex.position.y = 0.024 * scale;
  g.add(hex);

  // Threaded barrel & machined collar
  const barrelGeo = new THREE.CylinderGeometry(0.036 * scale, 0.038 * scale, 0.075 * scale, 18);
  const barrel = new THREE.Mesh(barrelGeo, brassMat);
  barrel.position.y = 0.082 * scale;
  g.add(barrel);

  // White PTFE dielectric ring + center gold pin
  const ptfeGeo = new THREE.CylinderGeometry(0.024 * scale, 0.024 * scale, 0.018 * scale, 14);
  const ptfe = new THREE.Mesh(ptfeGeo, ptfeMat);
  ptfe.position.y = 0.118 * scale;
  g.add(ptfe);

  const pinGeo = new THREE.CylinderGeometry(0.008 * scale, 0.008 * scale, 0.032 * scale, 10);
  const pin = new THREE.Mesh(pinGeo, brassMat);
  pin.position.y = 0.128 * scale;
  g.add(pin);

  // Rear black heat-shrink strain-relief sleeve
  const bootGeo = new THREE.CylinderGeometry(0.026 * scale, 0.034 * scale, 0.065 * scale, 14);
  const boot = new THREE.Mesh(bootGeo, bootMat);
  boot.position.y = -0.03 * scale;
  g.add(boot);

  disposables.push(hexGeo, barrelGeo, ptfeGeo, pinGeo, bootGeo);
  return g;
}

/**
 * Adds a ring of stainless-steel hex-head bolts + flat washers onto a flange or housing.
 */
export function addBoltCluster(
  parent: THREE.Object3D,
  positions: Array<[number, number, number]>,
  axis: 'x' | 'y' | 'z',
  radius: number,
  length: number,
  boltMat: THREE.Material,
  disposables: Disposable[],
) {
  const headGeo = new THREE.CylinderGeometry(radius, radius, length, 6);
  const washerGeo = new THREE.CylinderGeometry(radius * 1.48, radius * 1.48, length * 0.28, 14);
  if (axis === 'x') {
    headGeo.rotateZ(Math.PI / 2);
    washerGeo.rotateZ(Math.PI / 2);
  } else if (axis === 'z') {
    headGeo.rotateX(Math.PI / 2);
    washerGeo.rotateX(Math.PI / 2);
  }

  const headInst = new THREE.InstancedMesh(headGeo, boltMat, positions.length);
  const washerInst = new THREE.InstancedMesh(washerGeo, boltMat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    headInst.setMatrixAt(i, dummy.matrix);
    washerInst.setMatrixAt(i, dummy.matrix);
  });
  headInst.instanceMatrix.needsUpdate = true;
  washerInst.instanceMatrix.needsUpdate = true;
  parent.add(headInst, washerInst);
  disposables.push(headGeo, washerGeo, headInst, washerInst);
}

/**
 * Creates a chamfered CNC enclosure box (using RoundedBoxGeometry) so edges
 * catch crisp specular metallic highlights instead of razor-sharp primitive corners.
 */
export function createBeveledBox(w: number, h: number, d: number, radius = 0.018, segments = 3) {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w * 0.25, h * 0.25, d * 0.25));
}

/**
 * Scene-wide photorealism post-pass for all Chapters 1–8 antenna hardware scenes.
 * Automatically injects procedural brushed-metal bump + roughness maps onto bare
 * metallic materials and fine tactile elastomer micro-bump onto matte laboratory
 * workbenches & housings, while preserving every custom shader, transparent pattern,
 * and already-textured surface intact.
 */
export function enhanceHardwareRealism(scene: THREE.Scene, disposables: Disposable[]) {
  let metalBump: THREE.CanvasTexture | null = null;
  let metalRough: THREE.CanvasTexture | null = null;
  let benchBump: THREE.CanvasTexture | null = null;
  const visited = new Set<THREE.Material>();

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const mat of mats) {
      if (visited.has(mat)) continue;
      visited.add(mat);

      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      // Never touch translucent radiation pattern shells, glass, acrylic, or custom shaders
      if (mat.transparent || mat.vertexColors || mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        continue;
      }

      if (mat.metalness >= 0.45) {
        if (!metalBump) metalBump = createBrushedMetalBump(disposables);
        if (!metalRough) metalRough = createBrushedRoughnessMap(disposables, 3, 3);

        if (!mat.bumpMap) {
          mat.bumpMap = metalBump;
          mat.bumpScale = mat.metalness > 0.8 ? 0.0042 : 0.0055;
        }
        if (!mat.roughnessMap) {
          mat.roughnessMap = metalRough;
          // Compensate slightly so roughness * map stays crisp and shiny
          mat.roughness = Math.min(0.68, mat.roughness * 1.18 + 0.04);
        }
        mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1.0, 1.28);
        mat.needsUpdate = true;
      } else if (mat.roughness >= 0.52 && mat.metalness <= 0.22) {
        // Matte powder-coated chassis, workbenches, ESD mats & plastic housings
        if (!benchBump) benchBump = createBenchMicroBump(disposables);
        if (!mat.bumpMap) {
          mat.bumpMap = benchBump;
          mat.bumpScale = mat.map ? 0.0055 : 0.0038;
          mat.needsUpdate = true;
        }
      }
    }
  });
}
