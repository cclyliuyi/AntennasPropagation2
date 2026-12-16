import * as THREE from 'three';
import { machinedParts, instrumentPost, fieldStroke, fieldSheet } from './instrumentParts.ts';
import {
  ch04Geometry,
  ch03PolarizationMetrics,
  ch04WireMetrics,
  ch05ArrayMetrics,
  ch06ApertureMetrics,
  computeArrayFactor,
} from '../../utils/heroStagePhysics.ts';
import {
  createBlownGlassMaterial,
  createObservatoryFloor,
  createParametricPatternSurface,
  type HeroSceneBuilder,
} from './threeRuntime.ts';

/** First-order Bessel J1(x) rational/series approximation for true circular-aperture Airy patterns. */
function besselJ1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-6) return 0.5 * x;
  if (ax < 8.0) {
    const y = x * x;
    const ans1 =
      x *
      (72362614232.0 +
        y *
          (-7895059235.0 +
            y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const ans2 =
      144725228442.0 +
      y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return ans1 / ans2;
  }
  const z = 8.0 / ax;
  const y = z * z;
  const xx = ax - 2.356194491;
  const ans1 =
    1.0 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const ans2 =
    0.04687499995 +
    y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const res = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * ans1 - z * Math.sin(xx) * ans2);
  return x < 0 ? -res : res;
}

/* ============================================================================
 * 0. BOOK COVER — Unified Blown-Glass Dipole × Phased Array × Earth-Ionosphere
 *    Directly echoes the iconic Unified Cover Plate artwork in living 3D!
 * ========================================================================== */
export const buildCoverScene: HeroSceneBuilder = (scene, palette) => {
  const root = new THREE.Group();
  scene.add(root);
  scene.add(createObservatoryFloor(-2.38, 5.8));

  // 1. Lower Champagne-Brass Earth Horizon Limb & Subtle Geodesic Rings
  const earthRadius = 5.5;
  const earthCenterY = -6.72;
  const earthGlassMat = createBlownGlassMaterial({
    coreColor: 0xcf773d,
    rimColor: 0xffb47d,
    lightCoreColor: 0xe9dec6,
    lightRimColor: 0xa74a1f,
    opacity: 0.34,
    rimPower: 2.3,
  });
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius, 56, 28, 0, Math.PI * 2, 0, 0.72),
    earthGlassMat,
  );
  earthMesh.position.y = earthCenterY;
  root.add(earthMesh);

  // Precision champagne-gold horizon arc ring
  const horizonArc = new THREE.Mesh(
    new THREE.TorusGeometry(earthRadius * Math.sin(0.56), 0.024, 14, 96),
    palette.gold,
  );
  horizonArc.rotation.x = Math.PI / 2;
  horizonArc.position.y = earthCenterY + earthRadius * Math.cos(0.56);
  root.add(horizonArc);

  // 2. Seafoam-Emerald Blown-Glass F2 Ionosphere Dome Shell
  const ionoMat = createBlownGlassMaterial({
    coreColor: 0x14b8a6,
    rimColor: 0x5eead4,
    lightCoreColor: 0x5eead4,
    lightRimColor: 0x0f766e,
    opacity: 0.28,
    rimPower: 2.2,
    pulseSpeed: 1.8,
  });
  const ionoShell = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius + 1.08, 56, 24, 0, Math.PI * 2, 0, 0.68),
    ionoMat,
  );
  ionoShell.position.y = earthCenterY;
  root.add(ionoShell);

  // Multi-hop skywave curved trajectory ribbon between Earth & F2 Dome
  const skyArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.45, -1.78, 0.32),
    new THREE.Vector3(-1.15, -0.58, 0.24),
    new THREE.Vector3(0.0, -0.36, 0.18),
    new THREE.Vector3(1.15, -0.58, 0.24),
    new THREE.Vector3(2.45, -1.78, 0.32),
  ]);
  const skyArcMesh = new THREE.Mesh(
    new THREE.TubeGeometry(skyArcCurve, 64, 0.018, 12, false),
    palette.emeraldGlow,
  );
  root.add(skyArcMesh);

  const skyPulses: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), palette.gold);
    root.add(orb);
    skyPulses.push(orb);
  }

  // 3. Central Vertical Brushed Rose-Copper Half-Wave Dipole (L = lambda/2)
  const centerY = 0.28;
  const dipoleGroup = new THREE.Group();
  dipoleGroup.position.set(0, centerY, 0);
  root.add(dipoleGroup);

  const armGeo = new THREE.CapsuleGeometry(0.052, 0.78, 10, 20);
  const upperArm = new THREE.Mesh(armGeo, palette.copper);
  upperArm.position.y = 0.52;
  const lowerArm = new THREE.Mesh(armGeo, palette.copper);
  lowerArm.position.y = -0.52;
  const feedCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.16, 24), palette.ceramic);
  const feedSpark = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 20), palette.amberGlow);
  dipoleGroup.add(upperArm, lowerArm, feedCollar, feedSpark);

  // Cutaway Ice-Sapphire Blown-Glass Dipole Toroidal Shell (270° cutaway reveals inner dipole!)
  const torusPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 36; i++) {
    const th = (i / 36) * Math.PI;
    const r = 1.48 * Math.pow(Math.sin(th), 1.05);
    const y = 1.48 * Math.cos(th) * Math.sin(th) * 1.28;
    torusPts.push(new THREE.Vector2(Math.max(0.08, r), y));
  }
  const dipoleGlassShell = new THREE.Mesh(
    new THREE.LatheGeometry(torusPts, 52, Math.PI * 0.32, Math.PI * 1.52),
    createBlownGlassMaterial({
      coreColor: 0x2ea89a,
      rimColor: 0xa8eee2,
      lightCoreColor: 0x80ead9,
      lightRimColor: 0x133f40,
      opacity: 0.34,
      rimPower: 2.0,
      pulseSpeed: 2.2,
    }),
  );
  dipoleGroup.add(dipoleGlassShell);

  // 4. Split Horizontal Glass Phased-Array Waveguide Bars & 8 Rose-Copper Coupling Rings
  //    Cleanly parted around the central dipole so zero geometry intersects!
  const arrayGroup = new THREE.Group();
  arrayGroup.position.set(0, centerY, 0);
  root.add(arrayGroup);

  const barGlassMat = createBlownGlassMaterial({
    coreColor: 0x3cb3a6,
    rimColor: 0xd4f6f0,
    lightCoreColor: 0xb5f0e6,
    lightRimColor: 0x133f40,
    opacity: 0.42,
    rimPower: 1.85,
  });
  const barGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.86, 24);
  barGeo.rotateZ(Math.PI / 2);
  const leftBar = new THREE.Mesh(barGeo, barGlassMat);
  leftBar.position.x = -1.24;
  const rightBar = new THREE.Mesh(barGeo, barGlassMat);
  rightBar.position.x = 1.24;

  const rodSpineGeo = new THREE.CylinderGeometry(0.016, 0.016, 2.22, 12);
  rodSpineGeo.rotateZ(Math.PI / 2);
  const leftSpine = new THREE.Mesh(rodSpineGeo, palette.titanium);
  leftSpine.position.x = -1.32;
  const rightSpine = new THREE.Mesh(rodSpineGeo, palette.titanium);
  rightSpine.position.x = 1.32;
  arrayGroup.add(leftBar, rightBar, leftSpine, rightSpine);

  const elemX = [-1.96, -1.5, -1.04, -0.58, 0.58, 1.04, 1.5, 1.96];
  const phaseDiscs: THREE.Mesh[] = [];
  for (let i = 0; i < elemX.length; i++) {
    const x = elemX[i];
    const copperRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.022, 14, 32),
      palette.copper,
    );
    copperRing.rotation.y = Math.PI / 2;
    copperRing.position.x = x;
    arrayGroup.add(copperRing);

    const discMat = new THREE.MeshStandardMaterial({
      color: 0x2ea89a,
      emissive: 0x1fa396,
      emissiveIntensity: 0.55,
      metalness: 0.3,
      roughness: 0.25,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.028, 20), discMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = x;
    arrayGroup.add(disc);
    phaseDiscs.push(disc);
  }

  // 5. Steerable Blown-Glass 3D Array Interference Beam + Traveling Wavefront Arcs
  const beamSurface = createParametricPatternSurface(68, 46, { opacity: 0.84, waveSpeed: 3.0 });
  beamSurface.mesh.position.set(0, centerY + 0.04, 0);
  root.add(beamSurface.mesh);

  const beamRig = new THREE.Group();
  beamRig.position.set(0, centerY + 0.04, 0);
  root.add(beamRig);

  const waveArcMat = createBlownGlassMaterial({
    coreColor: 0x4ca69c,
    rimColor: 0xffb985,
    lightCoreColor: 0x2c7873,
    lightRimColor: 0x1b4d4d,
    opacity: 0.52,
    rimPower: 1.7,
  });
  const waveArcs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.022, 12, 48, Math.PI * 0.52),
      waveArcMat,
    );
    // Center the 0.52*PI arc symmetrically around +Y axis
    arc.rotation.z = Math.PI * 0.5 - Math.PI * 0.26;
    beamRig.add(arc);
    waveArcs.push(arc);
  }

  // Subtle engraved equatorial compass halo behind sculpture
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.008, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.26 }),
  );
  haloRing.position.y = centerY;
  root.add(haloRing);

  let lastSteer = NaN;
  const tmpColor = new THREE.Color();
  const tmpPt = new THREE.Vector3();

  return {
    update: (elapsed, _dt, param) => {
      const steerDeg = param;
      const steerRad = (steerDeg * Math.PI) / 180;

      root.rotation.y = Math.sin(elapsed * 0.22) * 0.14;
      dipoleGlassShell.rotation.y = -0.35 + Math.sin(elapsed * 0.35) * 0.08;

      if (!Number.isFinite(lastSteer) || Math.abs(steerDeg - lastSteer) > 0.04) {
        lastSteer = steerDeg;
        beamSurface.updateSurface((theta, phi) => {
          if (theta > Math.PI * 0.52) return { r: 0.04, norm: 0.01 };
          const ux = Math.sin(theta) * Math.cos(phi);
          const uz = Math.sin(theta) * Math.sin(phi);
          const thetaEff = Math.asin(Math.max(-1, Math.min(1, ux)));
          const af = computeArrayFactor(8, 0.5, thetaEff, steerRad);
          const crossFocus = Math.exp(-uz * uz * 6.4);
          const elevWeight = Math.pow(Math.max(0, Math.cos(theta)), 0.28);
          const val = af * crossFocus * elevWeight;
          return { r: 0.14 + val * 2.92, norm: val };
        });
      }

      beamRig.rotation.z = -steerRad;

      // Progressive phase wave across the 8 array couplers
      for (let i = 0; i < phaseDiscs.length; i++) {
        const ph = elapsed * 3.1 - i * Math.PI * Math.sin(steerRad);
        const s = 0.5 + 0.5 * Math.sin(ph);
        tmpColor.setHSL(0.58 - s * 0.16, 0.85, 0.48 + s * 0.18);
        const m = phaseDiscs[i].material as THREE.MeshStandardMaterial;
        m.color.copy(tmpColor);
        m.emissive.copy(tmpColor);
        m.emissiveIntensity = 0.25 + s * 0.65;
      }

      // Outward-gliding curved wavefront arcs along the steered beam
      for (let i = 0; i < waveArcs.length; i++) {
        const cyc = (elapsed * 0.52 + i / waveArcs.length) % 1;
        const rScale = 0.72 + cyc * 1.45;
        waveArcs[i].position.y = 0.45 + cyc * 1.35;
        waveArcs[i].scale.setScalar(rScale);
      }

      // Multi-hop skywave photons gliding along the ionospheric reflection arc
      for (let i = 0; i < skyPulses.length; i++) {
        const u = (elapsed * 0.28 + i / skyPulses.length) % 1;
        skyArcCurve.getPoint(u, tmpPt);
        skyPulses[i].position.copy(tmpPt);
        skyPulses[i].scale.setScalar(0.75 + 0.45 * Math.sin(u * Math.PI));
      }
    },
  };
};

export { buildCh01Scene, buildCh02Scene } from './radiationScenes.ts';

// Radiation diagrams describe angular strength, not travelling wavefronts.
// Keep their contours stationary. Only the measured fields and currents move.
function angularPlot(...args: Parameters<typeof createParametricPatternSurface>) {
  const plot = createParametricPatternSurface(...args);
  plot.mat.fragmentShader = `
    uniform float uIsLight, uOpacity;
    varying vec3 vWorldPos, vWorldNormal;
    varying vec2 vUv;
    varying float vGain, vGrating;

    float contour(float value) {
      float dx = max(0.0001, fwidth(value));
      float d = abs(fract(value + 0.5) - 0.5);
      return (1.0 - smoothstep(0.1, 0.95, d / dx)) * (1.0 - smoothstep(0.15, 0.45, dx));
    }
    void main() {
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 N = vWorldNormal / max(1.0e-6, length(vWorldNormal));
      float view = clamp(abs(dot(N, V)), 0.0, 1.0);
      float rim = pow(1.0 - view, 2.4);
      float g = clamp(vGain, 0.0, 1.0);
      float isoline = contour(5.0 * g) * smoothstep(0.02, 0.12, g) * (1.0 - smoothstep(0.97, 1.0, g));
      float meridian = contour(12.0 * vUv.x);
      float grid = max(isoline, 0.65 * meridian) * smoothstep(0.10, 0.45, g);
      vec3 teal = mix(vec3(0.12, 0.57, 0.63), vec3(0.00, 0.45, 0.47), uIsLight);
      vec3 peak = mix(vec3(0.45, 1.0, 0.85), vec3(0.01, 0.30, 0.34), uIsLight);
      vec3 ink = mix(teal, peak, g);
      vec3 amber = mix(vec3(1.0, 0.64, 0.30), vec3(0.84, 0.34, 0.08), uIsLight);
      ink = mix(ink, amber, vGrating);
      float diffuse = dot(N, normalize(vec3(0.45, 0.83, 0.36)));
      ink *= 1.0 - 0.16 * diffuse;
      float alpha = 0.10 + 0.19 * g + 0.78 * rim + 0.27 * grid + 0.24 * vGrating;
      gl_FragColor = vec4(ink, min(0.93, alpha * uOpacity));
    }
  `;
  return plot;
}

/** 3. A dual-polarized feed and a fixed transverse sampling plane. */
export const buildCh03Scene: HeroSceneBuilder = (scene, palette) => {
  const start = -0.35, end = 3.1;
  const bench = new THREE.Group();
  bench.position.y = 0.16;
  scene.add(bench, createObservatoryFloor(-1.8, 5.4));

  const body = machinedParts(bench);
  instrumentPost(body, palette, -2.98, -1.96, -0.11);
  instrumentPost(body, palette, end, -1.96, -1.09);
  body.block([0.65, 0.38, 0.38], [-2.99, 0, 0], palette.titanium, 0.04);
  body.block([0.09, 0.58, 0.58], [-3.29, 0, 0], palette.obsidian, 0.04);
  body.block([0.06, 0.54, 0.54], [-2.72, 0, 0], palette.gold, 0.03);
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      body.shaft([-3.36, sign * 0.215, side * 0.215], [-3.31, sign * 0.215, side * 0.215], 0.037, palette.titanium, 6);
    }
    body.shaft([-3.48, sign * 0.11, 0], [-3.33, sign * 0.11, 0], 0.061, palette.gold, 6);
    body.pipe([[-3.48, sign * 0.11, 0], [-3.75, sign * 0.12, 0], [-3.77, -0.54, 0.12 * sign],
      [-3.16, -1.3, 0.08 * sign], [-3.09, -1.85, 0.08 * sign]], 0.025, palette.obsidian);
  }

  // Open square horn, with distinct inside and outside faces and a rolled lip.
  const flare = (r1: number, r2: number) => {
    const g = new THREE.CylinderGeometry(r1 * Math.SQRT2, r2 * Math.SQRT2, 0.7, 4, 1, true, Math.PI / 4);
    return g.rotateZ(-Math.PI / 2);
  };
  body.part(flare(0.48, 0.17), palette.copper, -2.35);
  const lining = palette.gold.clone();
  lining.side = THREE.BackSide;
  body.part(flare(0.456, 0.148), lining, -2.35);
  body.block([0.012, 0.3, 0.3], [-2.68, 0, 0], palette.obsidian);
  for (const s of [-1, 1]) {
    body.block([0.06, 0.04, 0.98], [-2, 0.47 * s, 0], palette.gold, 0.01);
    body.block([0.06, 0.90, 0.04], [-2, 0, 0.47 * s], palette.gold, 0.01);
  }

  // Reticle is fixed to the laboratory, so the locus can be read even with playback paused.
  body.part(new THREE.TorusGeometry(1.115, 0.052, 12, 96).rotateY(Math.PI / 2), palette.obsidian, end);
  body.part(new THREE.TorusGeometry(1.108, 0.015, 8, 96).rotateY(Math.PI / 2), palette.titanium, end + 0.047);
  const ticks: THREE.Vector3[] = [];
  for (let i = 0; i < 72; i++) {
    const a = i * Math.PI / 36;
    for (const r of [i % 18 === 0 ? 0 : i % 6 === 0 ? 0.96 : 1.035, 1.08]) {
      ticks.push(new THREE.Vector3(end, r * Math.cos(a), r * Math.sin(a)));
    }
  }
  ticks.push(new THREE.Vector3(-2, 0, 0), new THREE.Vector3(end, 0, 0));
  bench.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks),
    new THREE.LineBasicMaterial({ color: 0x69898a, transparent: true, opacity: 0.68 })));
  body.finish();
  const screen = new THREE.Mesh(new THREE.CircleGeometry(1.11, 80), createBlownGlassMaterial({
    opacity: 0.35, rimPower: 2.8, coreColor: 0x628688, lightCoreColor: 0x467071, specularIntensity: 0.15,
  }));
  screen.rotation.y = Math.PI / 2;
  screen.position.x = end - 0.008;
  bench.add(screen);

  const pattern = angularPlot(72, 68, {
    maxTheta: Math.PI / 2, opacity: 0.78, waveSpeed: 0,
  });
  pattern.mesh.rotation.z = -Math.PI / 2;
  pattern.mesh.position.x = -2;
  bench.add(pattern.mesh);

  const count = 144;
  const amp = 0.69;
  const sheet = fieldSheet(bench, count, 0x16897e);
  const wave = fieldStroke(bench, count, 0.018, 0x11776f);
  const ellipse = fieldStroke(bench, count, 0.019, 0xd46b26);
  const period = 8;
  const vectors = new THREE.BufferAttribute(new Float32Array((count / period) * 6), 3);
  const samples = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', vectors),
    new THREE.LineBasicMaterial({ color: 0x22958d, transparent: true, opacity: 0.42 }));
  samples.frustumCulled = false;
  bench.add(samples);
  const traces = [0x218d88, 0xc47a4d].map((color) => {
    const positions = new THREE.BufferAttribute(new Float32Array((count + 1) * 3), 3);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', positions),
      new THREE.LineBasicMaterial({ color, opacity: 0.78, transparent: true }));
    line.frustumCulled = false;
    bench.add(line);
    return positions;
  });
  const vector = new THREE.Group();
  vector.position.set(end + 0.033, 0, 0);
  const arrow = new THREE.MeshBasicMaterial({ color: 0xe1782b, toneMapped: false });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 10).translate(0, 0.5, 0), arrow);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 1, 16).translate(0, -0.5, 0), arrow);
  vector.add(stem, tip);
  bench.add(vector);
  const vertical = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const componentTip = new THREE.Vector3();
  let lastMode = -1;
  let lastAngle = -1;
  return {
    anchor: (id) => id === 'ortho' ? componentTip : undefined,
    update: (elapsed, _dt, param, mode, light) => {
      if (mode !== lastMode) {
        lastMode = mode;
        const { order } = ch03PolarizationMetrics(param, mode);
        pattern.updateSurface((theta) => {
          const norm = Math.max(0, Math.cos(theta)) ** order;
          return { r: 1.63 * norm, norm };
        });
      }
      const delta = param * Math.PI / 180;
      wave.mat.color.setHex(light ? 0x0a746f : 0x6aeede);
      ellipse.mat.color.setHex(light ? 0xb65114 : 0xffb772);
      const phase = elapsed * 2.45;
      // E_z lags E_y by delta. The textbook +y axis points along Three's -Z.
      for (let i = 0; i <= count; i++) {
        const u = i / count;
        const x = start + (end - start) * u;
        const a = phase - 3.6 * Math.PI * u;
        const ey = -amp * Math.cos(a);
        const ez = amp * Math.cos(a - delta);
        traces[0].setXYZ(i, x, 0, ey);
        traces[1].setXYZ(i, x, ez, 0);
        if (i === count / 3) componentTip.set(x, ez + bench.position.y, 0);
        sheet.sample(i, x, 0, 0, 0, ez, ey);
        wave.point(i, x, ez, ey);
        if (i < count && i % period === 0) {
          const j = 2 * i / period;
          vectors.setXYZ(j, x, 0, 0);
          vectors.setXYZ(j + 1, x, ez, ey);
        }
        if (param !== lastAngle) {
          const b = u * 2 * Math.PI;
          ellipse.point(i, end + 0.02, amp * Math.cos(b - delta), -amp * Math.cos(b));
        }
        if (i === count) {
          dir.set(0, ez, ey);
          const length = dir.length();
          vector.visible = length > 0.02;
          vector.quaternion.setFromUnitVectors(vertical, dir.normalize());
          tip.position.y = length;
          tip.scale.y = Math.min(0.16, length * 0.36);
          stem.scale.y = length - tip.scale.y;
        }
      }
      lastAngle = param;
      vectors.needsUpdate = true;
      for (const trace of traces) trace.needsUpdate = true;
    },
  };
};

/** 4. The feed, axes and supports stay put when playback is paused or a dimension changes. */
export const buildCh04Scene: HeroSceneBuilder = (scene, palette) => {
  const dipole = new THREE.Group(), yagi = new THREE.Group(), helix = new THREE.Group();
  const lobe = angularPlot(96, 112, { opacity: 0.62, waveSpeed: 0 });
  scene.add(dipole, yagi, helix, lobe.mesh, createObservatoryFloor(-2.12, 5.2));

  // Insulated centre feed with two independent telescopic arms and a coaxial cable.
  const feed = machinedParts(dipole);
  instrumentPost(feed, palette, -2.18, -2.12, -0.03);
  feed.shaft([-2.26, 0, 0], [-0.52, 0, 0], 0.043, palette.obsidian);
  feed.shaft([-0.62, 0, 0], [-0.07, 0, 0], 0.082, palette.titanium);
  feed.shaft([-0.69, 0, 0], [-0.57, 0, 0], 0.092, palette.gold, 6);
  feed.pipe([[-2.26, 0, 0], [-2.48, -0.05, 0], [-2.55, -0.34, 0],
    [-2.31, -1.11, 0.04], [-2.32, -1.99, 0.04]], 0.027, palette.obsidian);
  feed.shaft([0, -0.11, 0], [0, 0.11, 0], 0.106, palette.ceramic);
  const arms = [-1, 1].map((sign) => {
    feed.shaft([0, 0.085 * sign, 0], [0, 0.183 * sign, 0], 0.09, palette.gold, 6);
    feed.shaft([0, 0.183 * sign, 0], [0, 0.39 * sign, 0], 0.065, palette.titanium);
    feed.shaft([0, 0.355 * sign, 0], [0, 0.4 * sign, 0], 0.073, palette.obsidian);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1, 24), palette.copper);
    const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.03, 5, 16), palette.obsidian);
    dipole.add(arm, cap);
    return { arm, cap, sign };
  });
  feed.finish();
  const samples = 80;
  const current = fieldStroke(dipole, samples, 0.02, 0x0a756d);
  const profile = fieldSheet(dipole, samples, 0x0a756d);

  // One folded, centre-fed element and four parasitic elements. The boom telescopes
  // as the directors slide, while reflector and driven element retain their separation.
  const yoke = machinedParts(yagi);
  instrumentPost(yoke, palette, -0.58, -2.12, -0.055);
  yoke.block([0.25, 0.2, 0.22], [-0.58, -0.08, 0], palette.titanium, 0.03);
  yoke.block([1.62, 0.098, 0.1], [-1.32, -0.06, 0], palette.titanium, 0.014);
  yoke.block([0.32, 0.19, 0.29], [-1.15, -0.02, 0], palette.obsidian, 0.04);
  yoke.shaft([-1.11, -0.23, 0.05], [-1.11, -0.09, 0.05], 0.065, palette.gold, 6);
  yoke.pipe([[-1.11, -0.23, 0.05], [-1.06, -0.42, 0.05],
    [-0.72, -0.55, 0.03], [-0.69, -1.99, 0.03]], 0.023, palette.obsidian);
  // A real gap between the folded element terminals.
  yoke.pipe([[-1.04, 0.07, 0.07], [-1.04, 0.07, 0.90], [-1.07, 0.07, 0.98],
    [-1.15, 0.07, 1.01], [-1.23, 0.07, 0.98], [-1.26, 0.07, 0.90],
    [-1.26, 0.07, -0.90], [-1.23, 0.07, -0.98], [-1.15, 0.07, -1.01],
    [-1.07, 0.07, -0.98], [-1.04, 0.07, -0.90], [-1.04, 0.07, -0.07]], 0.031, palette.copper, 96);
  yoke.finish();
  const boom = new THREE.Mesh(new THREE.BoxGeometry(1, 0.077, 0.08), palette.titanium);
  yagi.add(boom);
  const rods = [1.12, 0.92, 0.88, 0.85].map((half) => {
    const rod = new THREE.Group();
    const clamp = machinedParts(rod);
    clamp.shaft([0, 0.06, -half], [0, 0.06, half], 0.035, palette.titanium);
    clamp.block([0.156, 0.17, 0.21], [0, 0.02, 0], palette.obsidian, 0.026);
    for (const s of [-1, 1]) {
      clamp.shaft([0, 0.06, half * s], [0, 0.06, (half + 0.055) * s], 0.042, palette.obsidian);
      clamp.shaft([0, 0.10, 0.063 * s], [0, 0.128, 0.063 * s], 0.025, palette.gold, 6);
    }
    clamp.finish();
    yagi.add(rod);
    return rod;
  });
  rods[0].position.x = -1.95;
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.04, 0.155), palette.amberGlow.clone());
  terminal.position.set(-1.04, 0.08, 0);
  yagi.add(terminal);

  // Axial-mode helix. C = λ and S = λ/4. A fixed pitch makes the extra turns
  // lengthen the antenna, instead of squeezing more turns into the same cylinder.
  const back = machinedParts(helix);
  const pitch = 0.47;
  const radius = (4 * pitch) / (2 * Math.PI);
  const startX = -1.94;
  instrumentPost(back, palette, -2.11, -2.12, -0.86);
  back.shaft([-2.16, 0, 0], [-2.05, 0, 0], 0.91, palette.titanium, 64);
  back.part(new THREE.TorusGeometry(0.91, 0.033, 10, 64).rotateY(Math.PI / 2), palette.obsidian, -2.09);
  back.shaft([-2.35, 0, 0], [-2.16, 0, 0], 0.17, palette.obsidian);
  back.shaft([-2.46, 0, 0], [-2.31, 0, 0], 0.12, palette.gold, 6);
  back.shaft([-2.05, 0, 0], [-2.01, 0, 0], 0.09, palette.ceramic);
  back.pipe([[-2.01, 0, 0], [-1.98, 0.14, 0], [startX, radius, 0]], 0.033, palette.copper);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const y = 0.81 * Math.cos(a), z = 0.81 * Math.sin(a);
    back.shaft([-2.05, y, z], [-2.02, y, z], 0.035, palette.obsidian, 6);
  }
  back.finish();
  const spacers = new THREE.Group();
  const support = machinedParts(spacers);
  for (let i = 0; i < 3; i++) {
    const a = 2 * i * Math.PI / 3;
    const y = (radius - 0.043) * Math.cos(a), z = (radius - 0.043) * Math.sin(a);
    support.shaft([0, y, z], [1, y, z], 0.017, palette.ceramic, 10);
  }
  support.finish();
  spacers.position.x = -2.05;
  helix.add(spacers);

  // Precompute a ten-turn tube and reveal only complete turns. A moving highlight
  // represents the guided current on the conductor, not a vortex in free space.
  const perTurn = 48, sides = 12;
  class Coil extends THREE.Curve<THREE.Vector3> {
    constructor() { super(); }
    getPoint(t: number, out = new THREE.Vector3()) {
      const a = 20 * Math.PI * t;
      return out.set(startX + pitch * 10 * t, radius * Math.cos(a), radius * Math.sin(a));
    }
  }
  const winding = new THREE.TubeGeometry(new Coil(), 10 * perTurn, 0.034, sides);
  const wire = palette.copper.clone();
  wire.vertexColors = true;
  const colors = new THREE.BufferAttribute(new Float32Array(winding.attributes.position.count * 3), 3)
    .setUsage(THREE.DynamicDrawUsage);
  winding.setAttribute('color', colors);
  const endCap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 8), palette.copper);
  helix.add(new THREE.Mesh(winding, wire), endCap);

  let lastParam = NaN, lastMode = -1;
  return {
    update: (elapsed, _dt, param, mode, light) => {
      dipole.visible = mode === 0;
      yagi.visible = mode === 1;
      helix.visible = mode === 2;
      const { dLam, turns } = ch04Geometry(param);
      const half = 0.49 + 1.18 * param;
      const kh = Math.PI * param;
      if (mode === 0) {
        const phase = Math.cos(elapsed * 2.6);
        current.mat.color.setHex(light ? 0x005653 : 0x7df7d9);
        for (let i = 0; i <= samples; i++) {
          const u = 2 * i / samples - 1;
          const value = 0.64 * Math.sin(kh * (1 - Math.abs(u))) * phase;
          profile.sample(i, 0, u * half, 0.11, value, 0, 0);
          current.point(i, value, u * half, 0.11);
        }
      } else if (mode === 1) {
        terminal.material.emissiveIntensity = 0.5 + 0.44 * Math.cos(elapsed * 2.6);
      } else {
        for (let i = 0; i <= turns * perTurn; i++) {
          const gain = 1 + 1.8 * Math.max(0, Math.cos(2 * Math.PI * i / perTurn - elapsed * 3.4)) ** 4;
          for (let k = 0; k <= sides; k++) colors.setXYZ(i * (sides + 1) + k, gain, gain, gain);
        }
        colors.needsUpdate = true;
      }
      if (param === lastParam && lastMode === mode) return;
      lastParam = param;
      lastMode = mode;
      lobe.mesh.rotation.z = mode === 0 ? 0 : -Math.PI / 2;
      lobe.mesh.position.x = mode === 0 ? 0 : mode === 1 ? -1.15 : startX;
      if (mode === 0) {
        for (const { arm, cap, sign } of arms) {
          arm.scale.y = half - 0.4;
          arm.position.y = sign * (0.4 + arm.scale.y / 2);
          cap.position.y = sign * (half - 0.042);
        }
        const magnitude = (theta: number) => Math.sin(theta) < 1e-6 ? 0 :
          Math.abs((Math.cos(kh * Math.cos(theta)) - Math.cos(kh)) / Math.sin(theta));
        let peak = 0;
        for (let i = 1; i <= 128; i++) peak = Math.max(peak, magnitude(i * Math.PI / 256));
        lobe.updateSurface((theta) => {
          const norm = Math.min(1, magnitude(theta) / peak);
          return { r: 2.45 * norm, norm };
        });
      } else {
        if (mode === 1) {
          for (let i = 1; i < rods.length; i++) rods[i].position.x = -1.15 + i * 4 * dLam;
          const endX = rods[3].position.x + 0.16;
          boom.scale.x = endX + 0.58;
          boom.position.set((endX - 0.58) / 2, -0.06, 0);
        } else {
          winding.setDrawRange(0, turns * perTurn * sides * 6);
          spacers.scale.x = pitch * turns + 0.17;
          endCap.position.set(startX + pitch * turns, radius, 0);
        }
        // Qualitative end-fire envelope only. No mutual impedance model is assumed.
        const { gainDbi } = ch04WireMetrics(param, mode);
        const order = (10 ** (gainDbi / 10) / 2 - 1) / 2;
        lobe.updateSurface((theta) => {
          const norm = Math.max(0, Math.cos(theta)) ** order;
          return { r: (mode === 1 ? 4.4 : 5.15) * norm, norm };
        });
      }
    },
  };
};

/** 5. A stationary patch array. Only the horizontal pitch and feed phase change. */
export const buildCh05Scene: HeroSceneBuilder = (scene, palette) => {
  const table = new THREE.Group();
  table.position.y = -0.45;
  scene.add(table, createObservatoryFloor(-1.12, 5.8));
  const n = 8, wavelength = 0.67, dz = wavelength / 2;
  const depth = (n - 1) * dz + 0.78;
  const base = new THREE.Group();
  table.add(base);
  const parts = machinedParts(base);
  const laminate = new THREE.MeshStandardMaterial({ color: 0x16534d, roughness: 0.54, metalness: 0.09 });
  parts.block([depth - 0.16, 0.23, depth - 0.16], [0, -0.24, 0], palette.obsidian, 0.07);
  parts.block([depth, 0.115, depth], [0, -0.11, 0], palette.titanium, 0.045);
  parts.block([depth - 0.25, 0.08, depth - 0.25], [0, -0.02, 0], laminate, 0.012);
  for (let i = -6; i <= 6; i++) {
    parts.block([depth - 0.38, 0.18, 0.046], [0, -0.43, 0.21 * i], palette.obsidian);
  }
  parts.finish();
  // Keep the machined fasteners circular as the panel width changes.
  const brackets = [-1, 1].map(() => {
    const group = new THREE.Group();
    const mounting = machinedParts(group);
    for (const t of [-1, 1]) {
      const z = t * (depth / 2 - 0.2);
      mounting.shaft([0, -0.67, z], [0, -0.35, z], 0.082, palette.obsidian);
      mounting.shaft([0, -0.54, z], [0, -0.51, z], 0.085, palette.titanium);
      mounting.shaft([0, 0.02, z], [0, 0.05, z], 0.054, palette.titanium);
      mounting.shaft([0, 0.05, z], [0, 0.052, z], 0.03, palette.obsidian, 6);
    }
    mounting.finish();
    table.add(group);
    return group;
  });

  const foil = new THREE.InstancedMesh(new THREE.BoxGeometry(0.23, 0.014, 0.209), palette.gold, n * n);
  const pin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12), palette.copper, n * n);
  const phase = new THREE.InstancedMesh(new THREE.BoxGeometry(0.195, 0.006, 0.106),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * n);
  const vias = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.01, 0.004, 6), palette.gold, 4 * n * n);
  table.add(foil, pin, phase, vias);
  const mat = new THREE.Matrix4();
  const cold = new THREE.Color(0x147d82), hot = new THREE.Color(0xfa8834);
  const neutral = new THREE.Color(0xffedd2);
  const color = new THREE.Color();

  // Show the normalized upper-hemisphere array factor. No element pattern is
  // applied, so a repeated maximum on the horizon remains visible at threshold.
  const af = angularPlot(144, 112, {
    maxTheta: Math.PI / 2, waveSpeed: 0, opacity: 0.88, showPrincipalCuts: false,
  });
  af.mesh.position.y = 0.07;
  table.add(af.mesh);
  const orders = [0, -1, 1, -2, 2];
  const axes = orders.map((order) => {
    const color = order === 0 ? 0x18877e : 0xdc6122;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(), new THREE.Vector3(0, 3.18, 0),
    ]), new THREE.LineBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.8 }));
    line.position.y = 0.07;
    table.add(line);
    return line;
  });
  let lastMode = -1, lastAngle = NaN;
  return {
    update: (elapsed, _dt, param, mode) => {
      const { dLambda, betaDeg } = ch05ArrayMetrics(param, mode);
      if (mode !== lastMode) {
        const dx = wavelength * dLambda;
        base.scale.x = ((n - 1) * dx + 0.78) / depth;
        brackets[0].position.x = -(depth / 2 - 0.2) * base.scale.x;
        brackets[1].position.x = -brackets[0].position.x;
        for (let i = 0; i < n * n; i++) {
          const x = (Math.floor(i / n) - 3.5) * dx, z = (i % n - 3.5) * dz;
          foil.setMatrixAt(i, mat.makeTranslation(x, 0.027, z));
          pin.setMatrixAt(i, mat.makeTranslation(x, 0.036, z + 0.064));
          phase.setMatrixAt(i, mat.makeTranslation(x, 0.037, z - 0.033));
          for (let j = 0; j < 4; j++) {
            vias.setMatrixAt(4 * i + j, mat.makeTranslation(
              x + (j % 2 === 0 ? -0.135 : 0.135), 0.021, z + (j < 2 ? -0.116 : 0.116),
            ));
          }
        }
        for (const layer of [foil, pin, phase, vias]) {
          layer.instanceMatrix.needsUpdate = true;
          layer.computeBoundingSphere();
        }
      }
      // A bipolar scale for instantaneous excitation: lag accumulates by beta per column.
      for (let i = 0; i < n; i++) {
        const signed = Math.cos(elapsed * 2.75 + betaDeg * Math.PI / 180 * i);
        color.copy(neutral).lerp(signed < 0 ? cold : hot, Math.abs(signed));
        for (let j = 0; j < n; j++) phase.setColorAt(n * i + j, color);
      }
      if (phase.instanceColor) phase.instanceColor.needsUpdate = true;
      if (param === lastAngle && mode === lastMode) return;
      lastAngle = param;
      lastMode = mode;
      const steer = param * Math.PI / 180;
      const u0 = Math.sin(steer);
      for (let i = 0; i < axes.length; i++) {
        const u = u0 + orders[i] / dLambda;
        axes[i].visible = Math.abs(u) <= 1 + 1e-10;
        axes[i].rotation.z = -Math.asin(THREE.MathUtils.clamp(u, -1, 1));
      }
      af.updateSurface((theta, phi) => {
        const ux = Math.sin(theta) * Math.cos(phi);
        const uz = Math.sin(theta) * Math.sin(phi);
        const norm = computeArrayFactor(n, dLambda, Math.asin(ux), steer)
          * computeArrayFactor(n, 0.5, Math.asin(uz), 0);
        const order = Math.round((ux - u0) * dLambda);
        const isGrating = order !== 0 && Math.abs(u0 + order / dLambda) <= 1 + 1e-10 &&
          Math.abs((ux - u0) * dLambda - order) < 1 / n && Math.abs(uz) < 2 / n;
        return { r: norm * 3.18, norm, isGrating };
      });
    },
  };
};

/** 6. Prime-focus reflector, equal-path front and a separate far-field plot. */
export const buildCh06Scene: HeroSceneBuilder = (scene, palette) => {
  const root = new THREE.Group();
  root.position.set(-1.95, 0.15, 0);
  scene.add(root, createObservatoryFloor(-2.13, 5.4));
  const f = 1.45, radius = 1.88, exitX = 2.71;
  const depth = (r: number) => r * r / (4 * f);
  const rimX = depth(radius);
  const hardware = machinedParts(root);
  const shell = palette.titanium.clone();
  shell.side = THREE.DoubleSide;
  shell.roughness = 0.48;
  shell.metalness = 0.62;
  const profile = Array.from({ length: 37 }, (_, i) => {
    const r = radius * i / 36;
    return new THREE.Vector2(r, depth(r));
  });
  hardware.part(new THREE.LatheGeometry(profile, 96).rotateZ(-Math.PI / 2), shell);
  hardware.part(new THREE.TorusGeometry(radius, 0.039, 12, 96).rotateY(Math.PI / 2), palette.titanium, rimX);
  hardware.part(new THREE.TorusGeometry(radius - 0.061, 0.012, 8, 96).rotateY(Math.PI / 2),
    palette.obsidian, depth(radius - 0.061));
  const seams: THREE.Vector3[] = [];
  for (let j = 0; j < 12; j++) {
    const a = Math.PI * j / 6;
    const rib: [number, number, number][] = [];
    for (let i = 0; i <= 18; i++) {
      const r = 0.28 + (radius - 0.28) * i / 18;
      const y = r * Math.cos(a), z = r * Math.sin(a);
      rib.push([depth(r) - 0.037, y, z]);
      const front = new THREE.Vector3(depth(r) + 0.005, y, z);
      if (i > 0) seams.push(front);
      if (i < 18) seams.push(front);
    }
    hardware.pipe(rib, 0.033, palette.titanium, 18);
  }
  root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seams),
    new THREE.LineBasicMaterial({ color: 0x304849, transparent: true, opacity: 0.28 })));

  // The elevation axis runs through the hub. The support rods meet the rim at x(r).
  hardware.shaft([-0.33, 0, 0], [0, 0, 0], 0.24, palette.obsidian, 36, 0.37);
  hardware.shaft([-0.28, 0, -0.49], [-0.28, 0, 0.49], 0.115, palette.titanium);
  for (const side of [-1, 1]) {
    hardware.block([0.23, 0.69, 0.09], [-0.28, -0.26, side * 0.38], palette.titanium, 0.04);
    hardware.shaft([-0.28, 0, side * 0.48], [-0.28, 0, side * 0.51], 0.089, palette.gold, 6);
  }
  hardware.block([0.32, 0.14, 0.93], [-0.28, -0.56, 0], palette.titanium, 0.032);
  hardware.shaft([-0.28, -2.18, 0], [-0.28, -0.56, 0], 0.205, palette.obsidian, 32, 0.108);
  hardware.shaft([-0.28, -2.28, 0], [-0.28, -2.13, 0], 0.41, palette.titanium, 40, 0.34);
  hardware.shaft([-0.28, -0.8, 0], [-0.28, -0.62, 0], 0.21, palette.titanium, 32);

  // The horn aperture faces the reflector. Its phase centre lies at the focus.
  hardware.shaft([f + 0.13, 0, 0], [f + 0.42, 0, 0], 0.115, palette.titanium);
  hardware.shaft([f, 0, 0], [f + 0.26, 0, 0], 0.21, palette.copper, 40, 0.08);
  hardware.shaft([f - 0.004, 0, 0], [f, 0, 0], 0.179, palette.obsidian, 40);
  for (let j = 0; j < 5; j++) {
    const ring = new THREE.TorusGeometry(0.226 - j * 0.023, 0.018, 8, 48).rotateY(Math.PI / 2);
    hardware.part(ring, palette.gold, f + j * 0.044);
  }
  for (let j = 0; j < 3; j++) {
    const a = 2 * j * Math.PI / 3 + 0.25;
    const y = Math.cos(a), z = Math.sin(a);
    hardware.shaft([rimX, radius * y, radius * z], [f + 0.29, 0.08 * y, 0.08 * z],
      0.024, palette.obsidian, 10);
    hardware.shaft([rimX - 0.065, radius * y, radius * z], [rimX + 0.07, radius * y, radius * z],
      0.055, palette.titanium, 6);
    if (j === 2) {
      hardware.pipe([[f + 0.42, 0, 0], [f + 0.48, 0.12 * y, 0.12 * z],
        [rimX + 0.13, 1.87 * y, 1.87 * z], [rimX, 1.99 * y, 1.99 * z],
        [rimX - 0.15, 1.93 * y, 1.93 * z], [0.08, 1.04 * y, 1.04 * z],
        [-0.14, 0.36 * y, 0.36 * z]], 0.018, palette.copper);
    }
  }
  hardware.finish();

  const incoming: THREE.Vector3[] = [], outgoing: THREE.Vector3[] = [];
  for (const r of [0.76, 1.64]) {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.6;
      const hit = new THREE.Vector3(depth(r), r * Math.cos(a), r * Math.sin(a));
      incoming.push(new THREE.Vector3(f, 0, 0), hit);
      outgoing.push(hit, new THREE.Vector3(exitX, hit.y, hit.z));
    }
  }
  function rays(pts: THREE.Vector3[], color: number) {
    const m = new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false });
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), m));
    return m;
  }
  const feedRays = rays(incoming, 0xbb5e1c);
  const reflectedRays = rays(outgoing, 0x147e73);

  // Along every ray |FP| = f + x(P). Before impact the front is spherical;
  // afterwards its axial coordinate is travelled distance minus f, independent of P.
  // Clip both pieces at the reflector itself so the centre emerges first.
  const cap = new THREE.SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, 2 * Math.atan(radius / (2 * f)))
    .rotateZ(Math.PI / 2);
  const plane = new THREE.CircleGeometry(radius, 72).rotateY(Math.PI / 2);
  function wavefront(geometry: THREE.BufferGeometry, scattered: boolean) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        origin: { value: root.position },
        focalLength: { value: f },
        radius: { value: radius },
        alpha: { value: 1 },
        taper: { value: 0 },
        uIsLight: { value: 0 },
      },
      vertexShader: `
        uniform vec3 origin;
        varying vec3 local;
        void main() {
          local = (modelMatrix * vec4(position, 1.0)).xyz - origin;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float focalLength, radius, alpha, taper, uIsLight;
        varying vec3 local;
        void main() {
          float r2 = dot(local.yz, local.yz);
          float clearance = local.x - r2 / (4.0 * focalLength);
          if (clearance < 0.0) discard;
          float rho2 = r2 / (radius * radius);
          float strength = (1.0 - taper * rho2) * (1.0 - smoothstep(0.84, 1.0, rho2));
          float contact = 1.0 - smoothstep(0.0, 0.055, clearance);
          vec3 tint = ${scattered
            ? 'mix(vec3(0.36, 0.98, 0.89), vec3(0.015, 0.46, 0.43), uIsLight)'
            : 'mix(vec3(1.0, 0.69, 0.38), vec3(0.87, 0.42, 0.10), uIsLight)'};
          gl_FragColor = vec4(tint, alpha * (0.32 + 0.55 * contact) * strength);
        }
      `,
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
    });
    material.userData.isHeroGlass = true;
    material.forceSinglePass = true;
    const mesh = new THREE.Mesh(geometry, material);
    root.add(mesh);
    return mesh;
  }
  const incident = wavefront(cap, false);
  const reflected = wavefront(plane, true);
  incident.position.x = f;

  const far = angularPlot(64, 160, {
    maxTheta: Math.PI / 2, opacity: 0.84, waveSpeed: 0, showPrincipalCuts: false,
  });
  far.mesh.rotation.z = -Math.PI / 2;
  far.mesh.position.x = exitX + 0.12;
  root.add(far.mesh);
  let lastMode = -1, lastParam = NaN;
  return {
    update: (elapsed, _dt, param, mode, light) => {
      const travel = ((0.59 + elapsed * 0.32) % 1) * (f + exitX);
      incident.scale.setScalar(travel);
      incident.visible = travel < f + rimX;
      reflected.position.x = travel - f;
      reflected.visible = travel > f;
      incident.material.uniforms.alpha.value = Math.min(1, travel / 0.24);
      reflected.material.uniforms.alpha.value = (mode === 2 ? 1.25 : 1) * Math.min(1, (exitX + f - travel) / 0.38);
      reflected.material.uniforms.taper.value = mode === 1 ? 0.97 : 0;
      feedRays.color.setHex(light ? 0x92430e : 0xffb672);
      reflectedRays.color.setHex(light ? 0x0a6f68 : 0x7ae8d6);
      feedRays.opacity = 0.59;
      reflectedRays.opacity = mode === 1 ? 0.23 : mode === 2 ? 0.6 : 0.42;
      if (lastMode === mode && lastParam === param) return;
      lastMode = mode;
      lastParam = param;
      const { dLambda } = ch06ApertureMetrics(param, mode);
      // Uniform circular aperture, or amplitude 1-aρ². The latter has a first
      // sidelobe near -24.6 dB for a=0.97. Evaluate just once per polar row.
      const taper = mode === 1 ? 0.97 : 0;
      let prevAngle = NaN;
      let row = { r: 0, norm: 0 };
      far.updateSurface((theta) => {
        if (theta === prevAngle) return row;
        prevAngle = theta;
        const u = Math.PI * dLambda * Math.sin(theta / 2.5);
        let norm = 1;
        if (u > 1e-5) {
          const j1 = besselJ1(u);
          // J₂ = J₁/u − J₁′. Central differences suffice away from the axis.
          const j2 = j1 / u - (besselJ1(u + 1e-4) - besselJ1(u - 1e-4)) / 2e-4;
          const value = ((1 - taper) * 2 * j1 / u + 4 * taper * j2 / (u * u)) / (1 - taper / 2);
          norm = Math.min(1, Math.abs(value));
        }
        const level = Math.max(0, 1 + 20 * Math.log10(Math.max(norm, 1e-6)) / 32);
        row = { r: 2.53 * level * (1 - THREE.MathUtils.smoothstep(theta, 1.48, Math.PI / 2)), norm };
        return row;
      });
    },
  };
};
