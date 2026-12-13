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

function createVnaScreenTexture(): {
  tex: THREE.CanvasTexture;
  draw: (phase: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (phase: number) => {
    if (!ctx) return;
    // Crisp high-contrast instrument LCD (bright slate-navy screen with crisp teal/amber traces)
    ctx.fillStyle = '#0f2027';
    ctx.fillRect(0, 0, 512, 256);

    // Header bar
    ctx.fillStyle = '#16313b';
    ctx.fillRect(0, 0, 512, 28);
    ctx.fillStyle = '#9be8df';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('VNA CH1: S11 SMITH (50 Ohm)', 14, 18);
    ctx.fillStyle = '#f8c471';
    ctx.fillText('CH2: LOG MAG (dB)  10.0 GHz', 268, 18);

    // Divider
    ctx.strokeStyle = 'rgba(155, 232, 223, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(256, 28);
    ctx.lineTo(256, 256);
    ctx.stroke();

    // Left: Smith Chart
    const cx = 128;
    const cy = 144;
    const R = 92;
    ctx.strokeStyle = 'rgba(130, 196, 190, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Constant resistance circles (r = 1 passes through center)
    ctx.beginPath();
    ctx.arc(cx + R * 0.5, cy, R * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + R * 0.25, cy, R * 0.75, 0, Math.PI * 2);
    ctx.stroke();
    // Horizontal axis
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.stroke();
    // VSWR = 2 circle (|Gamma| = 1/3)
    ctx.strokeStyle = 'rgba(248, 196, 113, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, R / 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Impedance sweep locus curling neatly through the 50 Ohm center
    ctx.strokeStyle = '#38e8d4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    let mx = cx;
    let my = cy;
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const u = (t - 0.5) * Math.PI * 2.6;
      const rad = R * (0.04 + 0.56 * Math.pow(Math.abs(t - 0.5) * 2, 1.35));
      const px = cx + rad * Math.cos(u + 0.8);
      const py = cy + rad * Math.sin(u + 0.8);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      if (Math.abs(t - phase) < 0.015) {
        mx = px;
        my = py;
      }
    }
    ctx.stroke();
    ctx.fillStyle = '#ff9843';
    ctx.beginPath();
    ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Right: S11 Log Mag plot (0 dB to -35 dB)
    const gx0 = 276;
    const gy0 = 46;
    const gw = 218;
    const gh = 186;
    ctx.strokeStyle = 'rgba(130, 196, 190, 0.24)';
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = gy0 + (k / 4) * gh;
      ctx.beginPath();
      ctx.moveTo(gx0, y);
      ctx.lineTo(gx0 + gw, y);
      ctx.stroke();
    }
    // -10 dB matching threshold line
    const y10 = gy0 + (10 / 35) * gh;
    ctx.strokeStyle = 'rgba(248, 196, 113, 0.65)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(gx0, y10);
    ctx.lineTo(gx0 + gw, y10);
    ctx.stroke();
    ctx.setLineDash([]);

    // S11 resonance curve dipping to -30 dB at center
    ctx.strokeStyle = '#ff9843';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    let sx = gx0 + gw * 0.5;
    let sy = gy0 + gh * 0.85;
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const dx = (t - 0.5) / 0.11;
      const dipDb = -2.2 - 28.5 / (1 + dx * dx * dx * dx * 0.55 + dx * dx);
      const px = gx0 + t * gw;
      const py = gy0 + Math.min(1, Math.max(0, -dipDb / 35)) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      if (Math.abs(t - phase) < 0.015) {
        sx = px;
        sy = py;
      }
    }
    ctx.stroke();
    ctx.fillStyle = '#38e8d4';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    tex.needsUpdate = true;
  };

  draw(0.5);
  return { tex, draw };
}

function createSpiralDiscTexture(kind: 'archimedean' | 'equiangular'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm Rogers/F4B ceramic-PTFE substrate
    ctx.fillStyle = '#efe9dc';
    ctx.fillRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;
    ctx.strokeStyle = '#c97132';
    ctx.lineCap = 'round';

    if (kind === 'archimedean') {
      // Self-complementary two-arm Archimedean spiral (constant track width = gap width)
      const turns = 4.2;
      const maxR = 228;
      ctx.lineWidth = 14;
      for (const offset of [0, Math.PI]) {
        ctx.beginPath();
        for (let i = 0; i <= 260; i++) {
          const t = i / 260;
          const phi = t * turns * Math.PI * 2 + offset;
          const r = 10 + t * maxR;
          const x = cx + r * Math.cos(phi);
          const y = cy + r * Math.sin(phi);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // Equiangular (logarithmic) spiral: pure angle-defined arms widening exponentially
      ctx.fillStyle = '#c97132';
      const a = 0.285;
      const r0 = 11;
      const phiMax = Math.log(232 / r0) / a;
      for (const armOffset of [0, Math.PI]) {
        ctx.beginPath();
        const steps = 180;
        for (let i = 0; i <= steps; i++) {
          const phi = (i / steps) * phiMax;
          const r = r0 * Math.exp(a * phi);
          const x = cx + r * Math.cos(phi + armOffset);
          const y = cy + r * Math.sin(phi + armOffset);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = steps; i >= 0; i--) {
          const phi = (i / steps) * phiMax;
          const r = r0 * Math.exp(a * phi);
          const x = cx + r * Math.cos(phi + armOffset + Math.PI * 0.48);
          const y = cy + r * Math.sin(phi + armOffset + Math.PI * 0.48);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Center balanced feed via pads
    ctx.fillStyle = '#e5b94c';
    ctx.beginPath();
    ctx.arc(cx - 7, cy, 5.5, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle outer absorber ring rim
    ctx.strokeStyle = '#404a54';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 246, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * 1. CH03-VNA-METRICS: VNA Bench + Live Smith/S11 LCD + Brass Horn DUT + SOLT
 * ============================================================================ */
export function buildVnaMetricsScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#e6edf2', 0.036);

  const benchTex = createBenchGridTexture('#d9dee2', 'rgba(42, 58, 70, 0.14)');
  const vnaScreen = createVnaScreenTexture();
  disposables.push(benchTex, vnaScreen.tex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d7cab4', roughness: 0.65 });
  const chassisMat = new THREE.MeshStandardMaterial({ color: '#e6e8ec', roughness: 0.42, metalness: 0.25 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: '#394550', roughness: 0.55, metalness: 0.3 });
  const screenMat = new THREE.MeshBasicMaterial({ map: vnaScreen.tex });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb040', roughness: 0.22, metalness: 0.92 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.28, metalness: 0.86 });
  const coaxMat = new THREE.MeshStandardMaterial({ color: '#24313c', roughness: 0.65, metalness: 0.15 });
  const absorberMat = new THREE.MeshStandardMaterial({ color: '#273a52', roughness: 0.92, metalness: 0.02 });
  const woodBoxMat = new THREE.MeshStandardMaterial({ color: '#9c6640', roughness: 0.62, metalness: 0.05 });
  const foamMat = new THREE.MeshStandardMaterial({ color: '#2a343d', roughness: 0.94 });
  disposables.push(
    benchMat, trimMat, chassisMat, bezelMat, screenMat,
    brassMat, alumMat, coaxMat, absorberMat, woodBoxMat, foamMat,
  );

  // ESD Lab Workbench
  const benchGeo = new THREE.BoxGeometry(7.2, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.1);
  bench.receiveShadow = true;
  scene.add(bench);

  const trimGeo = new THREE.BoxGeometry(7.24, 0.23, 0.08);
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.set(0, -0.11, 2.31);
  scene.add(trim);

  // Left: Benchtop Vector Network Analyzer (x = -1.25)
  const vnaGroup = new THREE.Group();
  vnaGroup.position.set(-1.25, 0, -0.35);
  vnaGroup.rotation.y = 0.22;
  scene.add(vnaGroup);

  const bodyGeo = new THREE.BoxGeometry(1.72, 0.88, 1.05);
  const body = new THREE.Mesh(bodyGeo, chassisMat);
  body.position.set(0, 0.46, 0);
  body.castShadow = true;
  vnaGroup.add(body);

  const frontGeo = new THREE.BoxGeometry(1.66, 0.82, 0.04);
  const front = new THREE.Mesh(frontGeo, bezelMat);
  front.position.set(0, 0.46, 0.52);
  vnaGroup.add(front);

  const lcdGeo = new THREE.PlaneGeometry(1.22, 0.62);
  const lcd = new THREE.Mesh(lcdGeo, screenMat);
  lcd.position.set(-0.14, 0.5, 0.545);
  vnaGroup.add(lcd);

  // Right-side rotary knob & brass Port 1 / Port 2 connectors
  const knobGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.05, 18);
  knobGeo.rotateX(Math.PI / 2);
  const knob = new THREE.Mesh(knobGeo, alumMat);
  knob.position.set(0.62, 0.62, 0.55);
  vnaGroup.add(knob);

  const portGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.09, 16);
  portGeo.rotateX(Math.PI / 2);
  const port1 = new THREE.Mesh(portGeo, brassMat);
  port1.position.set(0.56, 0.24, 0.56);
  vnaGroup.add(port1);
  const port2 = new THREE.Mesh(portGeo, brassMat);
  port2.position.set(0.7, 0.24, 0.56);
  vnaGroup.add(port2);

  // Front-center: Open wooden SOLT Calibration Kit Case
  const soltGroup = new THREE.Group();
  soltGroup.position.set(-0.08, 0, 0.92);
  soltGroup.rotation.y = -0.18;
  scene.add(soltGroup);

  const boxBaseGeo = new THREE.BoxGeometry(0.78, 0.1, 0.46);
  const boxBase = new THREE.Mesh(boxBaseGeo, woodBoxMat);
  boxBase.position.y = 0.05;
  boxBase.castShadow = true;
  soltGroup.add(boxBase);

  const foamGeo = new THREE.BoxGeometry(0.72, 0.02, 0.4);
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.position.y = 0.105;
  soltGroup.add(foam);

  const calGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.18, 14);
  calGeo.rotateX(Math.PI / 2);
  for (let c = 0; c < 4; c++) {
    const std = new THREE.Mesh(calGeo, brassMat);
    std.position.set(-0.24 + c * 0.16, 0.135, 0);
    soltGroup.add(std);
  }

  // Right: Brass Pyramidal Horn DUT on lab stand (x = +1.05, facing +Z)
  const dutX = 1.05;
  const dutY = 0.78;
  const standBaseGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.06, 24);
  const standBase = new THREE.Mesh(standBaseGeo, bezelMat);
  standBase.position.set(dutX, 0.03, -0.08);
  standBase.castShadow = true;
  scene.add(standBase);

  const standPostGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.66, 14);
  const standPost = new THREE.Mesh(standPostGeo, alumMat);
  standPost.position.set(dutX, 0.38, -0.08);
  scene.add(standPost);

  const wgGeo = new THREE.BoxGeometry(0.24, 0.14, 0.3);
  const wg = new THREE.Mesh(wgGeo, brassMat);
  wg.position.set(dutX, dutY, -0.14);
  wg.castShadow = true;
  scene.add(wg);

  const hornFlareGeo = buildFlaredHornGeometry(0.24, 0.14, 0.62, 0.44, 0.56);
  const hornMat = new THREE.MeshStandardMaterial({
    color: '#dfb040',
    roughness: 0.24,
    metalness: 0.9,
    side: THREE.DoubleSide,
  });
  const hornMesh = new THREE.Mesh(hornFlareGeo, hornMat);
  hornMesh.position.set(dutX, dutY, 0.01);
  hornMesh.castShadow = true;
  scene.add(hornMesh);

  // Coax phase-stable cable from VNA Port 1 to Horn SMA feed
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.24, 0.16),
    new THREE.Vector3(-0.18, 0.07, 0.24),
    new THREE.Vector3(0.45, 0.12, -0.32),
    new THREE.Vector3(dutX, dutY + 0.1, -0.2),
  ]);
  const cableGeo = new THREE.TubeGeometry(cableCurve, 44, 0.02, 10, false);
  scene.add(new THREE.Mesh(cableGeo, coaxMat));

  // Small Carbon-Loaded Pyramidal Absorber Wall on far right/back to prevent reflections
  const absPanelGeo = new THREE.BoxGeometry(1.55, 1.35, 0.08);
  const absPanel = new THREE.Mesh(absPanelGeo, bezelMat);
  absPanel.position.set(1.05, 0.68, -1.18);
  scene.add(absPanel);

  const pyrGeo = new THREE.ConeGeometry(0.11, 0.26, 4);
  pyrGeo.rotateX(Math.PI / 2);
  pyrGeo.rotateZ(Math.PI / 4);
  const cols = 6;
  const rows = 5;
  const pyrInst = new THREE.InstancedMesh(pyrGeo, absorberMat, cols * rows);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dummy.position.set(1.05 - 0.55 + c * 0.22, 0.22 + r * 0.22, -1.04);
      dummy.updateMatrix();
      pyrInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  pyrInst.instanceMatrix.needsUpdate = true;
  pyrInst.computeBoundingSphere();
  scene.add(pyrInst);

  const vnaShadow = createContactShadow(1.15, 0.22);
  vnaShadow.mesh.position.set(-1.25, 0.006, -0.35);
  scene.add(vnaShadow.mesh);
  const dutShadow = createContactShadow(0.65, 0.22);
  dutShadow.mesh.position.set(dutX, 0.006, 0.0);
  scene.add(dutShadow.mesh);

  // Volumetric 3D radiation lobe radiating from the Brass Horn DUT along +Z
  const pattern = buildPatternLayer('ch03-vna-metrics', 1.55, '#c85a24', disposables);
  pattern.group.position.set(dutX, dutY, 0.54);
  scene.add(pattern.group);

  disposables.push(
    benchGeo, trimGeo, bodyGeo, frontGeo, lcdGeo, knobGeo, portGeo,
    boxBaseGeo, foamGeo, calGeo, standBaseGeo, standPostGeo, wgGeo,
    hornFlareGeo, hornMat, cableGeo, absPanelGeo, pyrGeo, vnaShadow, dutShadow,
  );

  let screenTimer = 0;
  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? (activePartId === 'vna-screen' ? 0.45 : 1.0) : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.58 * b;
    pattern.ribMat.opacity = 0.08 + 0.4 * b;

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.3;
      ring.position.set(0, 0, 0.1 + p * 1.4);
      ring.scale.setScalar(0.32 + p * 0.9);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.52;
    });

    screenTimer += dt;
    if (screenTimer > 0.08) {
      screenTimer = 0;
      vnaScreen.draw(wavePhase);
    }
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 2. MONOPOLE-GROUND (Ch04 §4.2): Quarter-Wave GP Antenna w/ 45° Radials
 * ============================================================================ */
export function buildMonopoleGroundScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#cfe1f2', 0.03);

  const deckMat = new THREE.MeshStandardMaterial({ color: '#d9d6ce', roughness: 0.88, metalness: 0.02 });
  const skyFieldMat = new THREE.MeshStandardMaterial({ color: '#c4d3c0', roughness: 0.94 });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#8d99a3', roughness: 0.4, metalness: 0.75 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0b342', roughness: 0.22, metalness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#e4eaef', roughness: 0.18, metalness: 0.92 });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: '#f7f5ef', roughness: 0.52, metalness: 0.04 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#c85a24', roughness: 0.42, metalness: 0.12 });
  disposables.push(deckMat, skyFieldMat, mastMat, brassMat, steelMat, ptfeMat, tipMat);

  const deckGeo = new THREE.CylinderGeometry(3.1, 3.3, 0.14, 48);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.07;
  deck.receiveShadow = true;
  scene.add(deck);

  const groundGeo = new THREE.PlaneGeometry(60, 60);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, skyFieldMat);
  ground.position.y = -0.15;
  scene.add(ground);

  const feedY = 0.88;
  const mastBaseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.07, 24);
  const mastBase = new THREE.Mesh(mastBaseGeo, mastMat);
  mastBase.position.y = 0.035;
  scene.add(mastBase);

  const mastGeo = new THREE.CylinderGeometry(0.048, 0.056, feedY - 0.08, 18);
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.y = (feedY - 0.08) * 0.5;
  mast.castShadow = true;
  scene.add(mast);

  // Brass mounting hub + PTFE coaxial insulator collar
  const hubGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.12, 24);
  const hub = new THREE.Mesh(hubGeo, brassMat);
  hub.position.y = feedY - 0.04;
  hub.castShadow = true;
  scene.add(hub);

  const ptfeGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.09, 20);
  const ptfe = new THREE.Mesh(ptfeGeo, ptfeMat);
  ptfe.position.y = feedY + 0.05;
  scene.add(ptfe);

  // Quarter-wave vertical stainless-steel radiating whip along +Y
  const whipLen = 1.24;
  const whipGeo = new THREE.CylinderGeometry(0.016, 0.022, whipLen, 16);
  const whip = new THREE.Mesh(whipGeo, steelMat);
  whip.position.y = feedY + 0.09 + whipLen * 0.5;
  whip.castShadow = true;
  scene.add(whip);

  const ballGeo = new THREE.SphereGeometry(0.032, 16, 16);
  const ball = new THREE.Mesh(ballGeo, tipMat);
  ball.position.y = feedY + 0.09 + whipLen;
  scene.add(ball);

  // Four symmetrical 45° drooping λ/4 ground-plane radials (lifts Zin -> 50 Ω)
  const radialLen = 1.18;
  const radialGeo = new THREE.CylinderGeometry(0.014, 0.014, radialLen, 12);
  const rCapGeo = new THREE.SphereGeometry(0.022, 12, 12);
  for (let k = 0; k < 4; k++) {
    const az = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const radGroup = new THREE.Group();
    radGroup.position.set(0, feedY - 0.02, 0);
    radGroup.rotation.y = az;

    const rod = new THREE.Mesh(radialGeo, steelMat);
    // Tilt 45° downward from horizontal (+X outward, -Y downward)
    rod.rotation.z = Math.PI * 0.25;
    const half = radialLen * 0.5;
    rod.position.set(half * Math.SQRT1_2 + 0.08, -half * Math.SQRT1_2, 0);
    rod.castShadow = true;
    radGroup.add(rod);

    const cap = new THREE.Mesh(rCapGeo, tipMat);
    cap.position.set(radialLen * Math.SQRT1_2 + 0.08, -radialLen * Math.SQRT1_2, 0);
    radGroup.add(cap);
    scene.add(radGroup);
  }

  // Subtle horizontal ground-plane mirror ring reference
  const mirrorRingGeo = new THREE.RingGeometry(0.92, 0.96, 48);
  mirrorRingGeo.rotateX(-Math.PI / 2);
  const mirrorRingMat = new THREE.MeshBasicMaterial({
    color: '#0f766e',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const mirrorRing = new THREE.Mesh(mirrorRingGeo, mirrorRingMat);
  mirrorRing.position.y = feedY;
  scene.add(mirrorRing);

  const shadow = createContactShadow(1.15, 0.22);
  shadow.mesh.position.set(0, 0.005, 0);
  scene.add(shadow.mesh);

  // Volumetric 3D upper-hemisphere half-doughnut pattern
  const pattern = buildPatternLayer('monopole-ground', 1.62, '#c85a24', disposables);
  pattern.group.position.set(0, feedY, 0);
  pattern.waveRings.forEach((r) => {
    r.rotation.x = Math.PI / 2;
  });
  scene.add(pattern.group);

  disposables.push(
    deckGeo, groundGeo, mastBaseGeo, mastGeo, hubGeo, ptfeGeo,
    whipGeo, ballGeo, radialGeo, rCapGeo, mirrorRingGeo, mirrorRingMat, shadow,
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

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0.16 + p * 0.12, 0);
      ring.scale.setScalar(0.55 + p * 3.1);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.55;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 3. LOG-PERIODIC (Ch04 §4.6): 10-Element LPDA w/ Sliding Active-Region Glow
 * ============================================================================ */
export function buildLogPeriodicScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#cfe1f2', 0.032);

  const deckMat = new THREE.MeshStandardMaterial({ color: '#d8d5ce', roughness: 0.88, metalness: 0.02 });
  const fieldMat = new THREE.MeshStandardMaterial({ color: '#c4d2bf', roughness: 0.94 });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#8f9aa3', roughness: 0.42, metalness: 0.72 });
  const boomMat = new THREE.MeshStandardMaterial({ color: '#d0d7dd', roughness: 0.26, metalness: 0.88 });
  const darkClampMat = new THREE.MeshStandardMaterial({ color: '#2b343c', roughness: 0.68, metalness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb140', roughness: 0.24, metalness: 0.9 });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.55 });
  disposables.push(deckMat, fieldMat, mastMat, boomMat, darkClampMat, brassMat, ptfeMat);

  const deckGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.14, 48);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.07;
  deck.receiveShadow = true;
  scene.add(deck);

  const groundGeo = new THREE.PlaneGeometry(60, 60);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, fieldMat);
  ground.position.y = -0.15;
  scene.add(ground);

  const boomY = 0.94;
  const mastGeo = new THREE.CylinderGeometry(0.044, 0.052, boomY, 16);
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.set(0, boomY * 0.5, -0.45);
  mast.castShadow = true;
  scene.add(mast);

  // Dual parallel aluminum square feeder booms (upper & lower, separated by PTFE spacers)
  const boomLen = 2.55;
  const boomGeo = new THREE.BoxGeometry(0.048, 0.042, boomLen);
  const topBoom = new THREE.Mesh(boomGeo, boomMat);
  topBoom.position.set(0, boomY + 0.042, 0.06);
  scene.add(topBoom);
  const botBoom = new THREE.Mesh(boomGeo, boomMat);
  botBoom.position.set(0, boomY - 0.042, 0.06);
  scene.add(botBoom);

  const spacerGeo = new THREE.BoxGeometry(0.06, 0.046, 0.06);
  for (const sz of [-1.05, -0.35, 0.35, 1.05]) {
    const sp = new THREE.Mesh(spacerGeo, ptfeMat);
    sp.position.set(0, boomY, sz);
    scene.add(sp);
  }

  // Apex coaxial feed port at shortest-element front end (+Z)
  const apexGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.12, 14);
  apexGeo.rotateX(Math.PI / 2);
  const apex = new THREE.Mesh(apexGeo, brassMat);
  apex.position.set(0, boomY, 1.38);
  scene.add(apex);

  // 10 geometrically scaled horizontal dipoles (tau = 0.86), alternating upper/lower feed rails
  const tau = 0.86;
  const N = 10;
  const dipoleMats: THREE.MeshStandardMaterial[] = [];
  const dipoleZs: number[] = [];
  let halfLen = 1.08;
  let zPos = -1.12;
  let stepZ = 0.36;

  for (let i = 0; i < N; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: '#dce3e9',
      emissive: '#c85a24',
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.86,
    });
    dipoleMats.push(mat);
    disposables.push(mat);
    dipoleZs.push(zPos);

    const armGeo = new THREE.CylinderGeometry(0.013, 0.013, halfLen, 12);
    armGeo.rotateZ(Math.PI / 2);
    disposables.push(armGeo);

    const sign = i % 2 === 0 ? 1 : -1;
    // Left arm mounted on upper/lower rail alternately (180° phase reversal!)
    const leftArm = new THREE.Mesh(armGeo, mat);
    leftArm.position.set(-halfLen * 0.5 - 0.02, boomY + sign * 0.042, zPos);
    leftArm.castShadow = true;
    scene.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, mat);
    rightArm.position.set(halfLen * 0.5 + 0.02, boomY - sign * 0.042, zPos);
    rightArm.castShadow = true;
    scene.add(rightArm);

    halfLen *= tau;
    zPos += stepZ;
    stepZ *= tau;
  }

  const shadow = createContactShadow(1.35, 0.2);
  shadow.mesh.position.set(0, 0.005, 0.05);
  scene.add(shadow.mesh);

  // Volumetric 3D broad end-fire lobe pointing toward shortest element (+Z)
  const pattern = buildPatternLayer('log-periodic', 2.05, '#c85a24', disposables);
  pattern.group.position.set(0, boomY, 0.42);
  scene.add(pattern.group);

  disposables.push(deckGeo, groundGeo, mastGeo, boomGeo, spacerGeo, apexGeo, shadow);

  const updateVisuals = (_activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const target = showPattern ? 1.0 : 0.0;
    pattern.currentBloom += (target - pattern.currentBloom) * damp;
    const b = pattern.currentBloom;
    pattern.group.visible = b > 0.04;
    pattern.group.scale.setScalar(0.25 + 0.75 * b);
    pattern.shellMat.opacity = 0.12 + 0.6 * b;
    pattern.ribMat.opacity = 0.08 + 0.42 * b;

    // Sliding λ/2 active radiation zone sweeping smoothly along the 10-dipole log-periodic array
    const activeIdx = 1.5 + (0.5 + 0.5 * Math.sin(wavePhase * Math.PI * 2)) * (N - 3);
    for (let i = 0; i < N; i++) {
      const dist = Math.abs(i - activeIdx);
      const glow = Math.exp(-dist * dist * 0.55);
      dipoleMats[i].emissiveIntensity = glow * 0.95;
      dipoleMats[i].color.setHex(glow > 0.45 ? 0xf2b379 : 0xdce3e9);
    }

    pattern.waveRings.forEach((ring, k) => {
      const p = (wavePhase + k * 0.5) % 1;
      ring.visible = b > 0.35;
      ring.position.set(0, 0, 0.25 + p * 1.85);
      ring.scale.setScalar(0.34 + p * 1.15);
      pattern.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.55;
    });
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/* ============================================================================
 * 4. PLANAR-SPIRAL (Ch04 §4.6): Archimedean & Equiangular Cavity-Backed Spirals
 * ============================================================================ */
export function buildPlanarSpiralScene(): SpecimenSceneHandle {
  const scene = new THREE.Scene();
  const disposables: Array<{ dispose: () => void }> = [];
  addDaylightRig(scene, '#e6edf2', 0.036);

  const benchTex = createBenchGridTexture('#d8dde1', 'rgba(40, 56, 68, 0.13)');
  const archTex = createSpiralDiscTexture('archimedean');
  const equiTex = createSpiralDiscTexture('equiangular');
  disposables.push(benchTex, archTex, equiTex);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: benchTex, roughness: 0.78, metalness: 0.06 });
  const alumMat = new THREE.MeshStandardMaterial({ color: '#cfd6dd', roughness: 0.26, metalness: 0.88 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#39444e', roughness: 0.56, metalness: 0.38 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0b342', roughness: 0.22, metalness: 0.92 });
  const archFaceMat = new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.34, metalness: 0.28 });
  const equiFaceMat = new THREE.MeshStandardMaterial({ map: equiTex, roughness: 0.34, metalness: 0.28 });
  const cpWaveMat = new THREE.MeshStandardMaterial({
    color: '#0d8a7e',
    emissive: '#0c7a70',
    emissiveIntensity: 0.42,
    roughness: 0.3,
    transparent: true,
    opacity: 0.86,
  });
  disposables.push(benchMat, alumMat, baseMat, brassMat, archFaceMat, equiFaceMat, cpWaveMat);

  const benchGeo = new THREE.BoxGeometry(7.2, 0.22, 4.4);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -0.11, 0.15);
  bench.receiveShadow = true;
  scene.add(bench);

  const discR = 0.56;
  const cavityDepth = 0.34;
  const axisY = 0.94;
  const cavGeo = new THREE.CylinderGeometry(discR, discR, cavityDepth, 48);
  cavGeo.rotateX(Math.PI / 2);
  const faceGeo = new THREE.CircleGeometry(discR * 0.96, 48);
  const standBaseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.06, 24);
  const stemGeo = new THREE.CylinderGeometry(0.036, 0.044, axisY - discR + 0.08, 14);
  const smaGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.12, 16);
  smaGeo.rotateX(Math.PI / 2);

  const buildSpiralUnit = (x: number, faceMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, 0, -0.15);
    scene.add(g);

    const sb = new THREE.Mesh(standBaseGeo, baseMat);
    sb.position.y = 0.03;
    sb.castShadow = true;
    g.add(sb);

    const st = new THREE.Mesh(stemGeo, baseMat);
    st.position.y = (axisY - discR + 0.08) * 0.5 + 0.04;
    g.add(st);

    const cav = new THREE.Mesh(cavGeo, alumMat);
    cav.position.set(0, axisY, -cavityDepth * 0.5);
    cav.castShadow = true;
    g.add(cav);

    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, axisY, 0.005);
    g.add(face);

    const sma = new THREE.Mesh(smaGeo, brassMat);
    sma.position.set(0, axisY, -cavityDepth - 0.05);
    g.add(sma);

    const sh = createContactShadow(0.62, 0.22);
    sh.mesh.position.set(0, 0.005, -0.1);
    g.add(sh.mesh);
    disposables.push(sh);
  };

  buildSpiralUnit(-1.12, archFaceMat);
  buildSpiralUnit(1.12, equiFaceMat);

  // Rotating RHCP corkscrew wave emerging from the right equiangular spiral
  const waveGroup = new THREE.Group();
  waveGroup.position.set(1.12, axisY, 0.05);
  scene.add(waveGroup);
  const cpPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    const ang = t * Math.PI * 5;
    const env = Math.sin(t * Math.PI) * 0.24;
    cpPts.push(new THREE.Vector3(env * Math.cos(ang), env * Math.sin(ang), t * 1.45));
  }
  const cpGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cpPts), 96, 0.014, 8, false);
  const cpMesh = new THREE.Mesh(cpGeo, cpWaveMat);
  cpMesh.renderOrder = 6;
  waveGroup.add(cpMesh);

  // Twin single-hemisphere broad CP radiation domes
  const leftPattern = buildPatternLayer('planar-spiral', 1.28, '#c85a24', disposables);
  leftPattern.group.position.set(-1.12, axisY, -0.1);
  scene.add(leftPattern.group);

  const rightPattern = buildPatternLayer('planar-spiral', 1.28, '#0f766e', disposables);
  rightPattern.group.position.set(1.12, axisY, -0.1);
  scene.add(rightPattern.group);

  disposables.push(benchGeo, cavGeo, faceGeo, standBaseGeo, stemGeo, smaGeo, cpGeo);

  const updateVisuals = (activePartId: string, showPattern: boolean, wavePhase: number, dt: number) => {
    const damp = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    const tLeft = !showPattern ? 0 : activePartId === 'equiangular-disc' ? 0.2 : 1.0;
    const tRight = !showPattern ? 0 : activePartId === 'archimedean-disc' ? 0.2 : 1.0;

    const pairs: Array<[PatternLayer, number]> = [
      [leftPattern, tLeft],
      [rightPattern, tRight],
    ];
    for (const [layer, target] of pairs) {
      layer.currentBloom += (target - layer.currentBloom) * damp;
      const b = layer.currentBloom;
      layer.group.visible = b > 0.04;
      layer.group.scale.setScalar(0.25 + 0.75 * b);
      layer.shellMat.opacity = 0.12 + 0.56 * b;
      layer.ribMat.opacity = 0.08 + 0.38 * b;
      layer.waveRings.forEach((ring, k) => {
        const p = (wavePhase + k * 0.5) % 1;
        ring.visible = b > 0.35;
        ring.position.set(0, 0, 0.15 + p * 1.15);
        ring.scale.setScalar(0.32 + p * 1.15);
        layer.waveRingMats[k].opacity = Math.sin(p * Math.PI) * b * 0.5;
      });
    }

    waveGroup.visible = rightPattern.currentBloom > 0.2;
    waveGroup.rotation.z = -wavePhase * Math.PI * 2;
    cpWaveMat.opacity = rightPattern.currentBloom * 0.86;
  };

  return { scene, updateVisuals, dispose: () => disposables.forEach((d) => d.dispose()) };
}
