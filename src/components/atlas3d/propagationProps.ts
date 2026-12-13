import * as THREE from 'three';

/**
 * Shared museum-grade procedural 3D assets, procedural PBR CanvasTextures,
 * sculpted heightfield terrain, architectural steel towers, vehicles, vessels,
 * aircraft, and multi-layered luminous electromagnetic visual primitives
 * for the 5 Wave Propagation 3D dioramas (Chapters 9–12).
 *
 * Zero external image/model dependencies — 100% deterministic procedural Three.js.
 */

export type Disposable = { dispose: () => void };

/* ============================================================================
 * 1. PAINTERLY ATMOSPHERIC DAYLIGHT SKY DOME
 * ============================================================================ */
export function addAtmosphericSkyDome(
  scene: THREE.Scene,
  disposables: Disposable[],
  palette: { zenith: string; mid: string; horizon: string; sunGlow: string },
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Calibrated for isometric/diorama camera elevation (visible backdrop spans v = 0.44..0.82)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, palette.zenith);
    grad.addColorStop(0.44, palette.zenith);
    grad.addColorStop(0.56, palette.mid);
    grad.addColorStop(0.7, palette.horizon);
    grad.addColorStop(0.86, '#dce4ec');
    grad.addColorStop(1.0, '#d0dae4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Radiant golden-hour sun halo placed inside the upper-right visible diorama sky window
    const sunGrad = ctx.createRadialGradient(352, 138, 8, 352, 138, 126);
    sunGrad.addColorStop(0, palette.sunGlow);
    sunGrad.addColorStop(0.42, 'rgba(255, 244, 218, 0.34)');
    sunGrad.addColorStop(1, 'rgba(255, 244, 218, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Painterly sunlit cirrus cloud streaks across the visible horizon band
    ctx.fillStyle = 'rgba(255, 253, 248, 0.34)';
    for (let i = 0; i < 12; i++) {
      const cx = (i * 59 + 28) % 512;
      const cy = 114 + (i % 4) * 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42 + (i % 3) * 24, 3.5 + (i % 2) * 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.SphereGeometry(36, 32, 20);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  scene.add(dome);
  disposables.push(tex, geo, mat);
}

export function addStylizedClouds(
  scene: THREE.Scene,
  clusters: Array<{ x: number; y: number; z: number; scale: number }>,
  disposables: Disposable[],
): void {
  const cloudGeo = new THREE.IcosahedronGeometry(0.28, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#fdfbf7',
    emissive: '#f5ead6',
    emissiveIntensity: 0.22,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(cloudGeo, cloudMat);

  for (const cl of clusters) {
    const g = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.0],
      [-0.28, -0.05, 0.04, 0.72],
      [0.3, -0.04, -0.03, 0.78],
      [0.1, 0.12, 0.05, 0.62],
    ];
    for (const [px, py, pz, s] of puffs) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(s * 1.25, s * 0.72, s * 0.88);
      g.add(m);
    }
    g.position.set(cl.x, cl.y, cl.z);
    g.scale.setScalar(cl.scale);
    scene.add(g);
  }
}

export function createSkipZoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    // Soft tapered translucent indigo-slate shadow zone
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(13, 35, 52, 0)');
    grad.addColorStop(0.14, 'rgba(13, 35, 52, 0.42)');
    grad.addColorStop(0.86, 'rgba(13, 35, 52, 0.42)');
    grad.addColorStop(1, 'rgba(13, 35, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 10, 256, 108);

    // Crisp diagonal scientific hatching
    ctx.strokeStyle = 'rgba(255, 198, 112, 0.36)';
    ctx.lineWidth = 2;
    for (let x = -128; x < 384; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x + 96, 114);
      ctx.stroke();
    }

    // Top & bottom amber dashed perimeter borders
    ctx.strokeStyle = 'rgba(255, 186, 86, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.lineTo(234, 12);
    ctx.moveTo(22, 116);
    ctx.lineTo(234, 116);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * 2. SCULPTED HEIGHTFIELD TERRAIN + MUSEUM ARCHITECTURAL PLINTH
 * ============================================================================ */
export function buildSculptedTerrain(
  scene: THREE.Scene,
  disposables: Disposable[],
  opts: {
    width: number;
    depth: number;
    segX: number;
    segZ: number;
    baseY: number;
    heightAt: (x: number, z: number) => number;
    colorAt: (x: number, y: number, z: number) => THREE.Color;
    skirtColor?: string;
    plinthTrimColor?: string;
    flatShading?: boolean;
  },
): void {
  const { width, depth, segX, segZ, baseY, heightAt, colorAt, flatShading = false } = opts;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = heightAt(x, z);
    posAttr.setY(i, y);
    const c = colorAt(x, y, z);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    flatShading,
  });
  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  scene.add(terrain);
  disposables.push(geo, mat);

  // Geological cutaway skirts on all 4 edges down to baseY so the diorama looks like a museum relief sculpture!
  const skirtVerts: number[] = [];
  const pushQuad = (
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
  ) => {
    skirtVerts.push(
      x0, y0, z0, x0, baseY, z0, x1, y1, z1,
      x1, y1, z1, x0, baseY, z0, x1, baseY, z1,
    );
  };
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < segX; i++) {
    const x0 = -hw + (i / segX) * width;
    const x1 = -hw + ((i + 1) / segX) * width;
    // Front (+Z) & Back (-Z)
    pushQuad(x0, heightAt(x0, hd), hd, x1, heightAt(x1, hd), hd);
    pushQuad(x1, heightAt(x1, -hd), -hd, x0, heightAt(x0, -hd), -hd);
  }
  for (let j = 0; j < segZ; j++) {
    const z0 = -hd + (j / segZ) * depth;
    const z1 = -hd + ((j + 1) / segZ) * depth;
    // Right (+X) & Left (-X)
    pushQuad(hw, heightAt(hw, z1), z1, hw, heightAt(hw, z0), z0);
    pushQuad(-hw, heightAt(-hw, z0), z0, -hw, heightAt(-hw, z1), z1);
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({
    color: opts.skirtColor ?? '#b9aa92',
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  scene.add(new THREE.Mesh(skirtGeo, skirtMat));

  // Crisp architectural plinth slab with thin brushed-brass inlay band underneath
  const plinthGeo = new THREE.BoxGeometry(width + 0.14, 0.14, depth + 0.14);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: opts.plinthTrimColor ?? '#cfc3ae',
    roughness: 0.62,
    metalness: 0.08,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = baseY - 0.07;
  scene.add(plinth);

  const brassBandGeo = new THREE.BoxGeometry(width + 0.16, 0.025, depth + 0.16);
  const brassBandMat = new THREE.MeshStandardMaterial({
    color: '#c99b43',
    roughness: 0.28,
    metalness: 0.85,
  });
  const brassBand = new THREE.Mesh(brassBandGeo, brassBandMat);
  brassBand.position.y = baseY - 0.015;
  scene.add(brassBand);

  disposables.push(skirtGeo, skirtMat, plinthGeo, plinthMat, brassBandGeo, brassBandMat);
}

/* ============================================================================
 * 3. PROCEDURAL TEXTURES (OCEAN, ROAD, GLASS CURTAIN WALL, CONCRETE FACADE)
 * ============================================================================ */
export function createOceanSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich maritime gradient from sunlit coastal teal to deep cobalt
    const grad = ctx.createRadialGradient(130, 256, 20, 256, 256, 310);
    grad.addColorStop(0, '#2f8ea3');
    grad.addColorStop(0.45, '#256c8f');
    grad.addColorStop(1, '#1a4c6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle sunlit ocean swell crests
    for (let i = 0; i < 240; i++) {
      const x = (i * 97 + (i % 7) * 31) % 512;
      const y = (i * 53 + (i % 5) * 23) % 512;
      const w = 16 + (i % 5) * 9;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(186, 234, 245, 0.22)' : 'rgba(16, 48, 72, 0.18)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.5, y - 3, x + w, y);
      ctx.stroke();
    }

    // Fine nautical chart graticule lines for scientific elegance
    ctx.strokeStyle = 'rgba(204, 242, 250, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 512; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createGlassCurtainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Sunlit reflective sapphire-cyan architectural curtain wall
    const grad = ctx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, '#7eb4cf');
    grad.addColorStop(0.45, '#4b86a8');
    grad.addColorStop(1, '#366987');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Floor spandrel bands + alternating sunlit sky reflections & warm interior bays
    const floors = 16;
    const cols = 8;
    const fh = 512 / floors;
    const cw = 256 / cols;
    for (let r = 0; r < floors; r++) {
      // Spandrel horizontal band
      ctx.fillStyle = '#294c63';
      ctx.fillRect(0, r * fh, 256, fh * 0.28);

      for (let c = 0; c < cols; c++) {
        const seed = (r * 13 + c * 7) % 11;
        if (seed < 3) {
          ctx.fillStyle = 'rgba(218, 240, 252, 0.36)';
        } else if (seed === 5) {
          ctx.fillStyle = 'rgba(255, 224, 178, 0.26)';
        } else {
          ctx.fillStyle = 'rgba(42, 82, 108, 0.2)';
        }
        ctx.fillRect(c * cw + 2, r * fh + fh * 0.3, cw - 4, fh * 0.65);
      }
    }

    // Crisp silver aluminum vertical mullions
    ctx.fillStyle = '#c8d6df';
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(c * cw - 1, 0, 2, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createConcreteFacadeTexture(baseHex = '#e6dfd3', accentHex = '#c9bfae'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 6;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, r * rh, 256, 3);
      for (let c = 0; c < cols; c++) {
        // Recessed architectural window pane
        ctx.fillStyle = '#536c7e';
        ctx.fillRect(c * cw + 6, r * rh + 8, cw - 12, rh - 14);
        // Subtle sky reflection corner
        ctx.fillStyle = 'rgba(205, 232, 246, 0.35)';
        ctx.fillRect(c * cw + 7, r * rh + 9, (cw - 14) * 0.55, (rh - 16) * 0.45);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4e5862';
    ctx.fillRect(0, 0, 512, 128);
    // Asphalt subtle grain
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 400; i++) {
      ctx.fillRect((i * 73) % 512, (i * 41) % 128, 3, 2);
    }
    // Outer white shoulder lines
    ctx.fillStyle = '#e8e6df';
    ctx.fillRect(0, 10, 512, 4);
    ctx.fillRect(0, 114, 512, 4);
    // Double amber center median dashes
    ctx.fillStyle = '#e7b154';
    for (let x = 12; x < 512; x += 48) {
      ctx.fillRect(x, 61, 26, 6);
    }
    // Crosswalk zebra stripes near left-center
    ctx.fillStyle = 'rgba(244, 242, 236, 0.85)';
    for (let y = 18; y < 110; y += 14) {
      ctx.fillRect(110, y, 28, 8);
      ctx.fillRect(390, y, 28, 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* ============================================================================
 * 4. COMPOSITE 3D HERO PROPS (TOWERS, DISHES, TRAIN, SHIP, AIRCRAFT, CAR, TREES)
 * ============================================================================ */

/**
 * Detailed paraboloid dish with rolled aluminum rim, quadripod feed struts,
 * sub-horn, and back mounting truss.
 */
export function buildDetailedDish(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  lookTarget: THREE.Vector3,
  scale: number,
  disposables: Disposable[],
  colors?: { dish?: string; rim?: string; frame?: string },
): void {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.lookAt(lookTarget);
  parent.add(g);

  const dishMat = new THREE.MeshStandardMaterial({
    color: colors?.dish ?? '#f3f1eb',
    roughness: 0.28,
    metalness: 0.32,
    side: THREE.DoubleSide,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: colors?.rim ?? '#cfd6dc',
    roughness: 0.32,
    metalness: 0.72,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: colors?.frame ?? '#495663',
    roughness: 0.45,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#dfb243',
    roughness: 0.24,
    metalness: 0.9,
  });

  const R = 0.28 * scale;
  const f = 0.17 * scale;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const r = (i / 14) * R;
    pts.push(new THREE.Vector2(r, (r * r) / (4 * f)));
  }
  const dGeo = new THREE.LatheGeometry(pts, 28);
  dGeo.rotateX(Math.PI / 2);
  const dMesh = new THREE.Mesh(dGeo, dishMat);
  dMesh.castShadow = true;
  g.add(dMesh);

  // Rolled rim ring
  const edgeZ = (R * R) / (4 * f);
  const rimGeo = new THREE.TorusGeometry(R, 0.012 * scale, 8, 28);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.z = edgeZ;
  g.add(rim);

  // Back elevation hub
  const hubGeo = new THREE.CylinderGeometry(0.08 * scale, 0.1 * scale, 0.07 * scale, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, frameMat);
  hub.position.z = -0.04 * scale;
  g.add(hub);

  // Brass feed horn at focus + 3 tripod struts
  const focusZ = f * 1.05;
  const feedGeo = new THREE.CylinderGeometry(0.022 * scale, 0.036 * scale, 0.08 * scale, 12);
  feedGeo.rotateX(Math.PI / 2);
  const feed = new THREE.Mesh(feedGeo, brassMat);
  feed.position.z = focusZ;
  g.add(feed);

  const strutGeo = new THREE.CylinderGeometry(0.006 * scale, 0.006 * scale, 1, 6);
  const up = new THREE.Vector3(0, 1, 0);
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2 + Math.PI / 6;
    const p0 = new THREE.Vector3(R * 0.82 * Math.cos(ang), R * 0.82 * Math.sin(ang), edgeZ * 0.72);
    const p1 = new THREE.Vector3(0, 0, focusZ);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const strut = new THREE.Mesh(strutGeo, frameMat);
    strut.position.addVectors(p0, p1).multiplyScalar(0.5);
    strut.scale.set(1, dir.length(), 1);
    strut.quaternion.setFromUnitVectors(up, dir.normalize());
    g.add(strut);
  }

  disposables.push(dishMat, rimMat, frameMat, brassMat, dGeo, rimGeo, hubGeo, feedGeo, strutGeo);
}

/**
 * Open-frame 4-leg tapered steel lattice telecommunications tower with cross-bracing,
 * service gallery platform, red/white aviation banding optional, and concrete footing.
 */
export function buildLatticeTower(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  height: number,
  baseHalfW: number,
  topHalfW: number,
  disposables: Disposable[],
  opts?: { redWhite?: boolean; hasGallery?: boolean },
): void {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
  parent.add(g);

  const concreteMat = new THREE.MeshStandardMaterial({ color: '#c8c3b8', roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#7b8996', roughness: 0.4, metalness: 0.72 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#cf4e2c', roughness: 0.44, metalness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.42, metalness: 0.25 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff5c38' });

  // Concrete foundation pad
  const padGeo = new THREE.BoxGeometry(baseHalfW * 2.5, 0.08, baseHalfW * 2.5);
  const pad = new THREE.Mesh(padGeo, concreteMat);
  pad.position.y = 0.03;
  g.add(pad);

  const tiers = 5;
  const barGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
  const up = new THREE.Vector3(0, 1, 0);
  const addStrut = (p0: THREE.Vector3, p1: THREE.Vector3, mat: THREE.Material, radiusScale = 1) => {
    const d = new THREE.Vector3().subVectors(p1, p0);
    const m = new THREE.Mesh(barGeo, mat);
    m.position.addVectors(p0, p1).multiplyScalar(0.5);
    m.scale.set(radiusScale, d.length(), radiusScale);
    m.quaternion.setFromUnitVectors(up, d.normalize());
    g.add(m);
  };

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  for (let t = 0; t < tiers; t++) {
    const f0 = t / tiers;
    const f1 = (t + 1) / tiers;
    const y0 = 0.06 + f0 * (height - 0.06);
    const y1 = 0.06 + f1 * (height - 0.06);
    const w0 = baseHalfW + (topHalfW - baseHalfW) * f0;
    const w1 = baseHalfW + (topHalfW - baseHalfW) * f1;
    const tierMat = opts?.redWhite ? (t % 2 === 0 ? redMat : whiteMat) : steelMat;

    for (let c = 0; c < 4; c++) {
      const [cx0, cz0] = corners[c];
      const [cx1, cz1] = corners[(c + 1) % 4];
      const b0 = new THREE.Vector3(cx0 * w0, y0, cz0 * w0);
      const t0 = new THREE.Vector3(cx0 * w1, y1, cz0 * w1);
      const b1 = new THREE.Vector3(cx1 * w0, y0, cz1 * w0);
      const t1 = new THREE.Vector3(cx1 * w1, y1, cz1 * w1);

      // Corner leg
      addStrut(b0, t0, tierMat, 1.35);
      // Top horizontal girt
      addStrut(t0, t1, tierMat, 0.85);
      // X cross-brace on each face
      addStrut(b0, t1, tierMat, 0.65);
      addStrut(b1, t0, tierMat, 0.65);
    }
  }

  if (opts?.hasGallery) {
    const platGeo = new THREE.CylinderGeometry(topHalfW * 2.5, topHalfW * 2.1, 0.04, 8);
    const plat = new THREE.Mesh(platGeo, steelMat);
    plat.position.y = height * 0.86;
    g.add(plat);
    const railGeo = new THREE.TorusGeometry(topHalfW * 2.4, 0.008, 6, 8);
    railGeo.rotateX(Math.PI / 2);
    const rail = new THREE.Mesh(railGeo, steelMat);
    rail.position.y = height * 0.86 + 0.07;
    g.add(rail);
    disposables.push(platGeo, railGeo);
  }

  // Aviation lightning rod & top red beacon
  const spireGeo = new THREE.CylinderGeometry(0.006, 0.012, 0.16, 6);
  const spire = new THREE.Mesh(spireGeo, steelMat);
  spire.position.y = height + 0.08;
  g.add(spire);
  const beaconGeo = new THREE.SphereGeometry(0.022, 10, 10);
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = height + 0.16;
  g.add(beacon);

  disposables.push(concreteMat, steelMat, redMat, whiteMat, beaconMat, padGeo, barGeo, spireGeo, beaconGeo);
}

/**
 * Articulated 3-car streamlined high-speed bullet train (Fuxing CR400 silhouette)
 * with tapered aerodynamic noses, tinted window ribbons, gold livery stripe, and roof pantograph.
 */
export function buildBulletTrain(disposables: Disposable[]): THREE.Group {
  const train = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f7f8fa', roughness: 0.22, metalness: 0.24 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#c85a24', roughness: 0.3, metalness: 0.45 });
  const windowMat = new THREE.MeshStandardMaterial({ color: '#1f2e3a', roughness: 0.14, metalness: 0.68 });
  const bogieMat = new THREE.MeshStandardMaterial({ color: '#2b343d', roughness: 0.68, metalness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.38, metalness: 0.52 });

  const carGeo = new THREE.BoxGeometry(0.68, 0.16, 0.22);
  const winGeo = new THREE.BoxGeometry(0.62, 0.048, 0.226);
  const stripeGeo = new THREE.BoxGeometry(0.69, 0.024, 0.228);
  const bogieGeo = new THREE.BoxGeometry(0.16, 0.045, 0.18);
  const couplerGeo = new THREE.BoxGeometry(0.06, 0.13, 0.19);
  const noseGeo = new THREE.ConeGeometry(0.115, 0.34, 16);
  const shroudGeo = new THREE.BoxGeometry(0.24, 0.032, 0.14);

  const carXs = [-0.74, 0, 0.74];
  carXs.forEach((cx, i) => {
    const car = new THREE.Mesh(carGeo, bodyMat);
    car.position.set(cx, 0.095, 0);
    car.castShadow = true;
    train.add(car);

    const win = new THREE.Mesh(winGeo, windowMat);
    win.position.set(cx, 0.125, 0);
    train.add(win);

    const st = new THREE.Mesh(stripeGeo, stripeMat);
    st.position.set(cx, 0.072, 0);
    train.add(st);

    const ac = new THREE.Mesh(shroudGeo, roofMat);
    ac.position.set(cx, 0.182, 0);
    train.add(ac);

    for (const bx of [-0.2, 0.2]) {
      const bogie = new THREE.Mesh(bogieGeo, bogieMat);
      bogie.position.set(cx + bx, 0.024, 0);
      train.add(bogie);
    }

    if (i < 2) {
      const coup = new THREE.Mesh(couplerGeo, bogieMat);
      coup.position.set(cx + 0.37, 0.095, 0);
      train.add(coup);
    }
  });

  // Aerodynamic tapered noses at both ends + cockpit visors
  for (const dir of [-1, 1]) {
    const nose = new THREE.Mesh(noseGeo, bodyMat);
    nose.rotation.z = -dir * (Math.PI / 2);
    nose.scale.set(0.7, 1, 0.96);
    nose.position.set(dir * 1.24, 0.088, 0);
    train.add(nose);

    const visorGeo = new THREE.SphereGeometry(0.078, 12, 10);
    const visor = new THREE.Mesh(visorGeo, windowMat);
    visor.scale.set(1.5, 0.65, 1.12);
    visor.position.set(dir * 1.12, 0.132, 0);
    train.add(visor);
    disposables.push(visorGeo);
  }

  // Pantograph scissors on center car roof
  const pantoGeo = new THREE.BoxGeometry(0.14, 0.05, 0.09);
  const panto = new THREE.Mesh(pantoGeo, bogieMat);
  panto.position.set(0, 0.215, 0);
  train.add(panto);

  disposables.push(
    bodyMat, stripeMat, windowMat, bogieMat, roofMat,
    carGeo, winGeo, stripeGeo, bogieGeo, couplerGeo, noseGeo, shroudGeo, pantoGeo,
  );
  return train;
}

/**
 * Multi-part ocean container cargo vessel with tapered bow, red waterline boot,
 * aft multi-deck bridge tower, colorful container bays, radar mast, and white foam V-wake!
 */
export function buildContainerShip(disposables: Disposable[]): THREE.Group {
  const ship = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: '#2b3a47', roughness: 0.56, metalness: 0.28 });
  const keelMat = new THREE.MeshStandardMaterial({ color: '#a83c2a', roughness: 0.62 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#6b7882', roughness: 0.78 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: '#f5f4ef', roughness: 0.36 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1b2b36', roughness: 0.15, metalness: 0.7 });
  const wakeMat = new THREE.MeshBasicMaterial({
    color: '#e8f9fc',
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Main hull + red lower waterline boot + pointed bow wedge
  const hullGeo = new THREE.BoxGeometry(0.56, 0.085, 0.2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.set(0, 0.055, 0);
  hull.castShadow = true;
  ship.add(hull);

  const keelGeo = new THREE.BoxGeometry(0.58, 0.032, 0.19);
  const keel = new THREE.Mesh(keelGeo, keelMat);
  keel.position.set(0.01, 0.014, 0);
  ship.add(keel);

  const bowGeo = new THREE.ConeGeometry(0.11, 0.22, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateZ(-Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.scale.set(0.75, 1, 1.25);
  bow.position.set(0.36, 0.055, 0);
  ship.add(bow);

  const deckGeo = new THREE.BoxGeometry(0.54, 0.012, 0.185);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, 0.1, 0);
  ship.add(deck);

  // Stacked multicolored shipping containers
  const cColors = ['#c85a24', '#1d7874', '#d89b38', '#3c6e8c'];
  const cGeo = new THREE.BoxGeometry(0.125, 0.055, 0.072);
  const cMats = cColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.52, metalness: 0.2 }));
  disposables.push(...cMats);

  let ci = 0;
  for (const bx of [-0.04, 0.11, 0.25]) {
    for (const bz of [-0.044, 0.044]) {
      const stackH = bx > 0.2 ? 1 : 2;
      for (let ly = 0; ly < stackH; ly++) {
        const box = new THREE.Mesh(cGeo, cMats[ci % cMats.length]);
        box.position.set(bx, 0.132 + ly * 0.058, bz);
        box.castShadow = true;
        ship.add(box);
        ci++;
      }
    }
  }

  // Multi-tier aft bridge tower + dark bridge window ribbon + funnel + radar mast
  const b1Geo = new THREE.BoxGeometry(0.13, 0.16, 0.16);
  const b1 = new THREE.Mesh(b1Geo, bridgeMat);
  b1.position.set(-0.2, 0.18, 0);
  ship.add(b1);

  const b2Geo = new THREE.BoxGeometry(0.09, 0.055, 0.22);
  const b2 = new THREE.Mesh(b2Geo, bridgeMat);
  b2.position.set(-0.19, 0.26, 0);
  ship.add(b2);

  const bWinGeo = new THREE.BoxGeometry(0.094, 0.025, 0.224);
  const bWin = new THREE.Mesh(bWinGeo, glassMat);
  bWin.position.set(-0.19, 0.265, 0);
  ship.add(bWin);

  const funnelGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.09, 10);
  const funnel = new THREE.Mesh(funnelGeo, keelMat);
  funnel.position.set(-0.24, 0.27, 0);
  ship.add(funnel);

  const mastGeo = new THREE.CylinderGeometry(0.005, 0.008, 0.12, 6);
  const mast = new THREE.Mesh(mastGeo, deckMat);
  mast.position.set(-0.18, 0.34, 0);
  ship.add(mast);

  // Translucent V-shaped foam wake trailing astern
  const wakeGeo = new THREE.RingGeometry(0.02, 0.56, 4, 1, Math.PI * 0.85, Math.PI * 0.3);
  wakeGeo.rotateX(-Math.PI / 2);
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.set(-0.22, 0.012, 0);
  ship.add(wake);

  disposables.push(
    hullMat, keelMat, deckMat, bridgeMat, glassMat, wakeMat,
    hullGeo, keelGeo, bowGeo, deckGeo, cGeo, b1Geo, b2Geo, bWinGeo, funnelGeo, mastGeo, wakeGeo,
  );
  return ship;
}

/**
 * Detailed swept-wing maritime patrol / AWACS aircraft with twin underwing turbofans,
 * T-tail stabilizer, dorsal radar rotodome, and cockpit canopy.
 */
export function buildPatrolAircraft(disposables: Disposable[], withAwacsDome = true): THREE.Group {
  const plane = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#eef1f5', roughness: 0.26, metalness: 0.32 });
  const wingMat = new THREE.MeshStandardMaterial({ color: '#cfd7df', roughness: 0.3, metalness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#2b3d4f', roughness: 0.35, metalness: 0.55 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#1b2e3d', roughness: 0.14, metalness: 0.72 });

  // Streamlined fuselage + nose cone + tail cone
  const fuseGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.36, 14);
  fuseGeo.rotateZ(Math.PI / 2);
  plane.add(new THREE.Mesh(fuseGeo, bodyMat));

  const noseGeo = new THREE.ConeGeometry(0.032, 0.12, 14);
  noseGeo.rotateZ(Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.x = -0.24;
  plane.add(nose);

  const tailConeGeo = new THREE.ConeGeometry(0.032, 0.14, 14);
  tailConeGeo.rotateZ(-Math.PI / 2);
  const tailCone = new THREE.Mesh(tailConeGeo, bodyMat);
  tailCone.position.x = 0.25;
  plane.add(tailCone);

  const canopyGeo = new THREE.SphereGeometry(0.026, 10, 8);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.scale.set(1.6, 0.7, 0.9);
  canopy.position.set(-0.17, 0.018, 0);
  plane.add(canopy);

  // Swept left & right wings + twin turbofan nacelles
  const wingGeo = new THREE.BoxGeometry(0.09, 0.01, 0.26);
  const engGeo = new THREE.CylinderGeometry(0.015, 0.013, 0.07, 10);
  engGeo.rotateZ(Math.PI / 2);
  for (const dir of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, wingMat);
    w.position.set(0.02, -0.005, dir * 0.13);
    w.rotation.y = dir * 0.34;
    plane.add(w);

    const eng = new THREE.Mesh(engGeo, accentMat);
    eng.position.set(-0.01, -0.024, dir * 0.11);
    plane.add(eng);
  }

  // Swept vertical tail fin + horizontal tailplane
  const finGeo = new THREE.BoxGeometry(0.08, 0.11, 0.01);
  const fin = new THREE.Mesh(finGeo, accentMat);
  fin.position.set(0.21, 0.06, 0);
  fin.rotation.z = -0.3;
  plane.add(fin);

  const hStabGeo = new THREE.BoxGeometry(0.055, 0.008, 0.18);
  const hStab = new THREE.Mesh(hStabGeo, wingMat);
  hStab.position.set(0.22, 0.012, 0);
  plane.add(hStab);

  if (withAwacsDome) {
    const strutGeo = new THREE.BoxGeometry(0.03, 0.04, 0.012);
    const strut = new THREE.Mesh(strutGeo, accentMat);
    strut.position.set(0.04, 0.042, 0);
    plane.add(strut);

    const domeGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20);
    const dome = new THREE.Mesh(domeGeo, accentMat);
    dome.position.set(0.04, 0.066, 0);
    plane.add(dome);
    disposables.push(strutGeo, domeGeo);
  }

  disposables.push(
    bodyMat, wingMat, accentMat, canopyMat,
    fuseGeo, noseGeo, tailConeGeo, canopyGeo, wingGeo, engGeo, finGeo, hStabGeo,
  );
  return plane;
}

/**
 * Sculpted aerodynamic 5G/C-V2X metallic sedan with wheels, alloy rims,
 * tinted greenhouse, glowing headlights/taillights, and shark-fin antenna.
 */
export function buildDetailedSedan(disposables: Disposable[]): THREE.Group {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#c85a24', roughness: 0.24, metalness: 0.56 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#21313e', roughness: 0.12, metalness: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#20262c', roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#d5dde4', roughness: 0.25, metalness: 0.88 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff4d6' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#e63946' });

  // Sculpted lower chassis + slight upper hood taper
  const lowerGeo = new THREE.BoxGeometry(0.66, 0.115, 0.3);
  const lower = new THREE.Mesh(lowerGeo, bodyMat);
  lower.position.set(0, 0.095, 0);
  lower.castShadow = true;
  car.add(lower);

  const cabinGeo = new THREE.BoxGeometry(0.34, 0.095, 0.245);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(-0.03, 0.185, 0);
  car.add(cabin);

  const roofGeo = new THREE.BoxGeometry(0.28, 0.018, 0.235);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(-0.03, 0.236, 0);
  car.add(roof);

  // Roof 5G/V2X shark-fin antenna
  const finGeo = new THREE.ConeGeometry(0.014, 0.036, 4);
  const fin = new THREE.Mesh(finGeo, glassMat);
  fin.position.set(-0.11, 0.26, 0);
  car.add(fin);

  // 4 Wheels with metallic alloy rims
  const wheelGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.042, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.046, 12);
  rimGeo.rotateX(Math.PI / 2);
  for (const wx of [-0.2, 0.2]) {
    for (const wz of [-0.145, 0.145]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.056, wz);
      car.add(w);
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.position.set(wx, 0.056, wz);
      car.add(r);
    }
  }

  // Headlights (+X) & Taillights (-X)
  const lightGeo = new THREE.BoxGeometry(0.016, 0.03, 0.065);
  for (const lz of [-0.095, 0.095]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(0.332, 0.105, lz);
    car.add(hl);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(-0.332, 0.105, lz);
    car.add(tl);
  }

  disposables.push(
    bodyMat, glassMat, tireMat, rimMat, headMat, tailMat,
    lowerGeo, cabinGeo, roofGeo, finGeo, wheelGeo, rimGeo, lightGeo,
  );
  return car;
}

/**
 * Instanced stylized layered pine trees placed flush on heightfield terrain.
 */
export function addInstancedPineForest(
  parent: THREE.Object3D,
  placements: Array<{ x: number; y: number; z: number; scale: number }>,
  disposables: Disposable[],
): void {
  if (placements.length === 0) return;
  const trunkGeo = new THREE.CylinderGeometry(0.016, 0.024, 0.12, 6);
  const lowerGeo = new THREE.ConeGeometry(0.11, 0.2, 7);
  const upperGeo = new THREE.ConeGeometry(0.078, 0.17, 7);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, placements.length);
  const lowerInst = new THREE.InstancedMesh(lowerGeo, leafMat, placements.length);
  const upperInst = new THREE.InstancedMesh(upperGeo, leafMat, placements.length);

  const dummy = new THREE.Object3D();
  const baseGreen = new THREE.Color('#4a7c59');
  const warmSage = new THREE.Color('#669468');
  const deepPine = new THREE.Color('#35634a');
  const col = new THREE.Color();

  placements.forEach((p, i) => {
    const s = p.scale;
    dummy.position.set(p.x, p.y + 0.05 * s, p.z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 0.18 * s, p.z);
    dummy.updateMatrix();
    lowerInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 0.29 * s, p.z);
    dummy.updateMatrix();
    upperInst.setMatrixAt(i, dummy.matrix);

    const t = (i % 5) / 4;
    col.copy(i % 2 === 0 ? baseGreen : deepPine).lerp(warmSage, t * 0.55);
    lowerInst.setColorAt(i, col);
    upperInst.setColorAt(i, col.clone().offsetHSL(0, 0, 0.05));
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  lowerInst.instanceMatrix.needsUpdate = true;
  upperInst.instanceMatrix.needsUpdate = true;
  if (lowerInst.instanceColor) lowerInst.instanceColor.needsUpdate = true;
  if (upperInst.instanceColor) upperInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  lowerInst.computeBoundingSphere();
  upperInst.computeBoundingSphere();

  parent.add(trunkInst, lowerInst, upperInst);
  disposables.push(trunkGeo, lowerGeo, upperGeo, trunkMat, leafMat);
}

/**
 * Dual-layer luminous electromagnetic trajectory tube (crisp bright core + soft outer aura)
 * with synchronized glowing pulse beads!
 */
export function addLuminousRayBundle(
  parent: THREE.Object3D,
  curve: THREE.Curve<THREE.Vector3>,
  colorHex: string,
  coreRadius: number,
  pulseCount: number,
  disposables: Disposable[],
): {
  pulses: THREE.Mesh[];
  update: (phase: number, speedMult?: number) => void;
} {
  const coreGeo = new THREE.TubeGeometry(curve, 52, coreRadius, 8, false);
  const haloGeo = new THREE.TubeGeometry(curve, 44, coreRadius * 2.45, 8, false);
  const coreMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.94 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 6;
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.renderOrder = 5;
  parent.add(haloMesh, coreMesh);

  const pulseGeo = new THREE.SphereGeometry(coreRadius * 2.9, 12, 12);
  const pulseMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const pulseHaloGeo = new THREE.SphereGeometry(coreRadius * 4.8, 12, 12);
  const pulseHaloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const pulses: THREE.Mesh[] = [];
  for (let i = 0; i < pulseCount; i++) {
    const p = new THREE.Mesh(pulseGeo, pulseMat);
    const ph = new THREE.Mesh(pulseHaloGeo, pulseHaloMat);
    p.add(ph);
    p.renderOrder = 7;
    parent.add(p);
    pulses.push(p);
  }

  disposables.push(coreGeo, haloGeo, coreMat, haloMat, pulseGeo, pulseMat, pulseHaloGeo, pulseHaloMat);

  return {
    pulses,
    update: (phase: number, speedMult = 1) => {
      pulses.forEach((p, i) => {
        const u = (phase * speedMult + i / pulseCount) % 1;
        p.position.copy(curve.getPoint(u));
      });
    },
  };
}
