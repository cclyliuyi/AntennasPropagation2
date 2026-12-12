import * as THREE from 'three';
import {
  ch01ScaleFromLogFreq,
  ch02HertzMetrics,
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
    coreColor: 0xd8b26e,
    rimColor: 0xf4d58d,
    lightCoreColor: 0xe9dec6,
    lightRimColor: 0x9c7428,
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
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0x93c5fd,
      lightRimColor: 0x1e40af,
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
    coreColor: 0x60a5fa,
    rimColor: 0xdbeafe,
    lightCoreColor: 0xbfdbfe,
    lightRimColor: 0x1d4ed8,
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
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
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
    coreColor: 0x818cf8,
    rimColor: 0xc4b5fd,
    lightCoreColor: 0x6366f1,
    lightRimColor: 0x4338ca,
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

/* ============================================================================
 * 1. CHAPTER 01 — 9-Order-of-Magnitude Electromagnetic Scale Triptych
 *    Sculptural Museum Architecture + Blown-Glass Harmonic Standing-Wave Caliper
 * ========================================================================== */
export const buildCh01Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-1.86, 5.6));
  const stage = new THREE.Group();
  stage.position.y = -1.82;
  scene.add(stage);

  const buildPedestal = (x: number, rTop: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rTop + 0.08, 0.11, 48),
      palette.obsidian,
    );
    plinth.position.y = 0.055;
    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(rTop + 0.01, 0.014, 12, 48),
      palette.gold,
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.11;
    g.add(plinth, brassTrim);
    stage.add(g);
    return g;
  };

  // --- LEFT PEDESTAL: Precision Antenna Archetypes ---
  const antRoot = buildPedestal(-1.62, 0.96);

  // Archetype A: Architectural Lattice Radio Mast (VLF / MF 1 MHz)
  const towerGrp = new THREE.Group();
  towerGrp.position.y = 0.11;
  const ceramicBase = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), palette.ceramic);
  ceramicBase.position.y = 0.12;
  towerGrp.add(ceramicBase);

  const LEVELS = 6;
  const bracePts: THREE.Vector3[] = [];
  for (let lv = 0; lv < LEVELS; lv++) {
    const y0 = 0.22 + lv * 0.42;
    const y1 = y0 + 0.42;
    const r0 = 0.34 * (1 - lv * 0.125);
    const r1 = 0.34 * (1 - (lv + 1) * 0.125);
    const frameRing = new THREE.Mesh(new THREE.TorusGeometry(r0, 0.012, 8, 4), palette.gold);
    frameRing.rotation.x = Math.PI / 2;
    frameRing.rotation.z = Math.PI / 4;
    frameRing.position.y = y0;
    towerGrp.add(frameRing);

    for (let c = 0; c < 4; c++) {
      const a = (c * Math.PI) / 2 + Math.PI / 4;
      const aNext = ((c + 1) * Math.PI) / 2 + Math.PI / 4;
      const p0 = new THREE.Vector3(Math.cos(a) * r0, y0, Math.sin(a) * r0);
      const p1 = new THREE.Vector3(Math.cos(a) * r1, y1, Math.sin(a) * r1);
      const pDiag = new THREE.Vector3(Math.cos(aNext) * r1, y1, Math.sin(aNext) * r1);
      bracePts.push(p0, p1, p0, pDiag);
    }
  }
  const mastLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(bracePts),
    new THREE.LineBasicMaterial({ color: 0xc97a57, transparent: true, opacity: 0.85 }),
  );
  const mastSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.038, 2.65, 16), palette.copper);
  mastSpire.position.y = 1.52;
  const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 20), palette.amberGlow);
  mastBeacon.position.y = 2.86;
  const capHat = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 10, 32), palette.gold);
  capHat.rotation.x = Math.PI / 2;
  capHat.position.y = 2.74;
  towerGrp.add(mastLines, mastSpire, mastBeacon, capHat);
  antRoot.add(towerGrp);

  // Archetype B: Streamlined Aerodynamic Vehicle Canopy + Tapered Brass Whip (VHF / UHF)
  const carGrp = new THREE.Group();
  carGrp.position.y = 0.11;
  const carProfile = new THREE.Shape();
  carProfile.moveTo(-0.82, 0.16);
  carProfile.quadraticCurveTo(-0.84, 0.44, -0.48, 0.48);
  carProfile.bezierCurveTo(-0.26, 0.78, 0.24, 0.8, 0.46, 0.5);
  carProfile.quadraticCurveTo(0.82, 0.45, 0.84, 0.16);
  carProfile.lineTo(-0.82, 0.16);
  const carBodyGeo = new THREE.ExtrudeGeometry(carProfile, {
    depth: 0.64,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 24,
  });
  carBodyGeo.translate(0, 0, -0.32);
  const carShell = new THREE.Mesh(
    carBodyGeo,
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0x93c5fd,
      lightCoreColor: 0x94a3b8,
      lightRimColor: 0x1e3a8a,
      opacity: 0.38,
      rimPower: 1.9,
    }),
  );
  carGrp.add(carShell);
  for (const wx of [-0.48, 0.48]) {
    for (const wz of [-0.35, 0.35]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 12, 24), palette.obsidian);
      rim.position.set(wx, 0.17, wz);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), palette.titanium);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.17, wz);
      carGrp.add(rim, hub);
    }
  }
  const springMount = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.12, 16), palette.copper);
  springMount.position.set(0.05, 0.8, 0);
  const whipRod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.026, 1.72, 16), palette.gold);
  whipRod.position.set(0.05, 1.68, 0);
  const whipBall = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 16), palette.amberGlow);
  whipBall.position.set(0.05, 2.55, 0);
  carGrp.add(springMount, whipRod, whipBall);
  antRoot.add(carGrp);

  // Archetype C: Translucent Emerald-Glass Wafer IC & Gold Microstrip Patch Array (GHz / mmWave)
  const phoneGrp = new THREE.Group();
  phoneGrp.position.y = 0.11;
  const phoneFrame = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.54, 1.05, 8, 24),
    palette.titanium,
  );
  phoneFrame.scale.set(1, 1, 0.14);
  phoneFrame.position.y = 1.15;
  const glassSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 1.88, 0.11),
    createBlownGlassMaterial({
      coreColor: 0x10b981,
      rimColor: 0x6ee7b7,
      lightCoreColor: 0x34d399,
      lightRimColor: 0x065f46,
      opacity: 0.45,
      rimPower: 1.85,
    }),
  );
  glassSlab.position.y = 1.15;
  phoneGrp.add(phoneFrame, glassSlab);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const px = -0.19 + c * 0.38;
      const py = 1.48 + r * 0.34;
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.135), palette.gold);
      patch.position.set(px, py, 0);
      phoneGrp.add(patch);
    }
  }
  // Precision copper meander PIFA feed network
  const meanderPts = [
    new THREE.Vector3(-0.28, 0.65, 0.068),
    new THREE.Vector3(-0.28, 1.12, 0.068),
    new THREE.Vector3(0.0, 1.12, 0.068),
    new THREE.Vector3(0.0, 1.38, 0.068),
  ];
  const feedTrace = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(meanderPts, false, 'catmullrom', 0.05), 32, 0.02, 10, false),
    palette.copper,
  );
  phoneGrp.add(feedTrace);
  antRoot.add(phoneGrp);

  // --- CENTER MONUMENT: Quarter-Wavelength (lambda_0 / 4) Blown-Glass Resonator Caliper ---
  const rulerGroup = new THREE.Group();
  rulerGroup.position.set(0, 0.08, 0);
  stage.add(rulerGroup);

  const rulerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 16), palette.gold);
  rulerShaft.position.y = 1.2;
  const rulerBotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 32), palette.gold);
  const rulerTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 32), palette.gold);
  rulerTopCap.position.y = 2.4;
  rulerGroup.add(rulerShaft, rulerBotCap, rulerTopCap);

  // Translucent blown-glass quarter-wave standing-wave spindle envelope
  const spindlePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const r = 0.04 + 0.3 * Math.cos(u * Math.PI * 0.5);
    spindlePts.push(new THREE.Vector2(r, u * 2.4));
  }
  const spindleShell = new THREE.Mesh(
    new THREE.LatheGeometry(spindlePts, 36),
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0x7dd3fc,
      lightCoreColor: 0x60a5fa,
      lightRimColor: 0x1d4ed8,
      opacity: 0.34,
      rimPower: 2.1,
    }),
  );
  rulerGroup.add(spindleShell);

  // Dual orthogonal E & H harmonic standing-wave tubes along caliper
  const WAVE_N = 40;
  const eWaveGeo = new THREE.BufferGeometry();
  eWaveGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WAVE_N * 3), 3));
  const eWaveLine = new THREE.Line(
    eWaveGeo,
    new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.92 }),
  );
  const iWaveGeo = new THREE.BufferGeometry();
  iWaveGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WAVE_N * 3), 3));
  const iWaveLine = new THREE.Line(
    iWaveGeo,
    new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.92 }),
  );
  rulerGroup.add(eWaveLine, iWaveLine);

  // --- RIGHT PEDESTAL: Museum Scale Reference Sculptures ---
  const refRoot = buildPedestal(1.62, 0.86);
  const refStage = new THREE.Group();
  refStage.position.y = 0.11;
  refRoot.add(refStage);

  // 1) Everest Crystalline Alpine Massif + Glacier Glass Cap (VLF 8849 m)
  const mountainSculpt = new THREE.Group();
  const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(0.76, 2.22, 7), palette.titanium);
  mainPeak.position.y = 1.11;
  const westRidge = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.48, 6), palette.obsidian);
  westRidge.position.set(-0.34, 0.74, 0.16);
  const eastRidge = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.32, 6), palette.obsidian);
  eastRidge.position.set(0.36, 0.66, -0.14);
  const snowCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.95, 7),
    createBlownGlassMaterial({
      coreColor: 0xe0f2fe,
      rimColor: 0x7dd3fc,
      lightCoreColor: 0xffffff,
      lightRimColor: 0x0284c7,
      opacity: 0.55,
      rimPower: 1.7,
    }),
  );
  snowCap.position.y = 1.76;
  mountainSculpt.add(westRidge, eastRidge, mainPeak, snowCap);
  refStage.add(mountainSculpt);

  // 2) Architectural Sapphire-Glass High-Rise Tower (MF 75 m)
  const buildingSculpt = new THREE.Group();
  const towerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 2.12, 0.58),
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0x93c5fd,
      lightRimColor: 0x1e40af,
      opacity: 0.45,
      rimPower: 1.9,
    }),
  );
  towerGlass.position.y = 1.06;
  buildingSculpt.add(towerGlass);
  for (let f = 0; f < 8; f++) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.62), palette.gold);
    mullion.position.y = 0.22 + f * 0.26;
    buildingSculpt.add(mullion);
  }
  const crownSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.09, 0.35, 8), palette.copper);
  crownSpire.position.y = 2.28;
  buildingSculpt.add(crownSpire);
  refStage.add(buildingSculpt);

  // 3) Vitruvian Museum Bronze Silhouette & Proportion Ring (1.70 m Human Scale)
  const humanSculpt = new THREE.Group();
  const vitruvianRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.014, 12, 64), palette.gold);
  vitruvianRing.position.y = 1.08;
  // Classical sculpted lathe bust/column silhouette (graceful art piece, never a stick figure)
  const figPts = [
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.14, 0.08),
    new THREE.Vector2(0.11, 0.72),
    new THREE.Vector2(0.16, 1.12),
    new THREE.Vector2(0.11, 1.38),
    new THREE.Vector2(0.24, 1.62),
    new THREE.Vector2(0.09, 1.76),
    new THREE.Vector2(0.14, 1.94),
    new THREE.Vector2(0.11, 2.1),
    new THREE.Vector2(0.0, 2.15),
  ];
  const bronzeFig = new THREE.Mesh(new THREE.LatheGeometry(figPts, 32), palette.copper);
  humanSculpt.add(vitruvianRing, bronzeFig);
  refStage.add(humanSculpt);

  // 4) Precision Milled Champagne-Brass Numismatic Medallion (25 mm Coin)
  const coinSculpt = new THREE.Group();
  const coinDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.085, 48), palette.gold);
  coinDisc.rotation.x = Math.PI / 2;
  coinDisc.position.y = 1.06;
  const coinBezel = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.042, 16, 48), palette.copper);
  coinBezel.position.y = 1.06;
  const coinInner = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.018, 12, 48), palette.titanium);
  coinInner.position.set(0, 1.06, 0.045);
  coinSculpt.add(coinDisc, coinBezel, coinInner);
  refStage.add(coinSculpt);

  // Propagating Blown-Glass Spherical Wavefront Shells from Left Antenna
  const shellMat = createBlownGlassMaterial({
    coreColor: 0x38bdf8,
    rimColor: 0xbae6fd,
    lightCoreColor: 0x60a5fa,
    lightRimColor: 0x1d4ed8,
    opacity: 0.28,
    rimPower: 2.3,
  });
  const shells: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 32, 20, 0, Math.PI * 0.72, Math.PI * 0.18, Math.PI * 0.64),
      shellMat,
    );
    s.position.set(-1.62, 1.45, 0);
    s.rotation.y = -Math.PI * 0.36;
    stage.add(s);
    shells.push(s);
  }

  return {
    update: (elapsed, _dt, param) => {
      const m = ch01ScaleFromLogFreq(param);

      towerGrp.visible = m.archetype === 'vlf' || m.archetype === 'tower';
      carGrp.visible = m.archetype === 'whip' || m.archetype === 'handset';
      phoneGrp.visible = m.archetype === 'pcb' || m.archetype === 'mmwave';

      mountainSculpt.visible = m.archetype === 'vlf';
      buildingSculpt.visible = m.archetype === 'tower';
      humanSculpt.visible = m.archetype === 'whip' || m.archetype === 'handset';
      coinSculpt.visible = m.archetype === 'pcb' || m.archetype === 'mmwave';

      const maxPhys = Math.max(m.quarterLambda, m.refMeters);
      const rulerH = Math.max(0.32, Math.min(2.72, (m.quarterLambda / maxPhys) * 2.52));
      const refH = Math.max(0.32, Math.min(2.72, (m.refMeters / maxPhys) * 2.52));

      rulerShaft.scale.y = rulerH / 2.4;
      rulerShaft.position.y = rulerH / 2;
      rulerTopCap.position.y = rulerH;
      spindleShell.scale.set(1, rulerH / 2.4, 1);
      refStage.scale.setScalar(refH / 2.15);

      // Quarter-wave standing current I(y) = cos(pi/2 * u)*cos(wt) & voltage V(y) = sin(pi/2 * u)*sin(wt)
      const iPos = iWaveGeo.attributes.position as THREE.BufferAttribute;
      const ePos = eWaveGeo.attributes.position as THREE.BufferAttribute;
      const cosWt = Math.cos(elapsed * 3.8);
      const sinWt = Math.sin(elapsed * 3.8);
      for (let i = 0; i < WAVE_N; i++) {
        const u = i / (WAVE_N - 1);
        const y = u * rulerH;
        const iAmp = Math.cos(u * Math.PI * 0.5) * 0.32 * cosWt;
        const vAmp = Math.sin(u * Math.PI * 0.5) * 0.32 * sinWt;
        iPos.setXYZ(i, iAmp, y, 0);
        ePos.setXYZ(i, 0, y, vAmp);
      }
      iPos.needsUpdate = true;
      ePos.needsUpdate = true;

      // Wavefront shells compress spatially & accelerate gently with log(frequency)
      const normF = (param - Math.log10(20e3)) / (Math.log10(300e9) - Math.log10(20e3));
      const waveRate = 0.42 + normF * 0.95;
      const maxSpan = 3.2 - normF * 1.15;
      for (let i = 0; i < shells.length; i++) {
        const cyc = (elapsed * waveRate + i / shells.length) % 1;
        const sc = 0.28 + cyc * maxSpan;
        shells[i].scale.setScalar(sc);
      }

      antRoot.rotation.y = Math.sin(elapsed * 0.3) * 0.16;
      refStage.rotation.y = -Math.sin(elapsed * 0.26) * 0.16;
    },
  };
};

/* ============================================================================
 * 2. CHAPTER 02 — Hertzian Dipole Near-Field Breathing vs kr = 1 Loop Detachment
 *    True Kidney-Shaped Closed Maxwell E-Field Contours & Orthogonal H-Rings
 * ========================================================================== */
export const buildCh02Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.32, 5.5));
  const root = new THREE.Group();
  scene.add(root);

  // Central Rose-Copper Hertzian Dipole with Oscillating Charge Caps
  const topPole = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 24), palette.amberGlow);
  topPole.position.y = 0.48;
  const botPole = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 24), palette.cyanGlow);
  botPole.position.y = -0.48;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.84, 20), palette.copper);
  const feedRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 12, 24), palette.ceramic);
  feedRing.rotation.x = Math.PI / 2;
  root.add(topPole, botPole, stem, feedRing);

  // Critical Radian Sphere kr = 1 (r = lambda / 2*pi -> 1.32 world units)
  const KR1_R = 1.32;
  const critSphere = new THREE.Mesh(
    new THREE.SphereGeometry(KR1_R, 48, 32),
    createBlownGlassMaterial({
      coreColor: 0xa78bfa,
      rimColor: 0xddd6fe,
      lightCoreColor: 0xc4b5fd,
      lightRimColor: 0x6d28d9,
      opacity: 0.28,
      rimPower: 2.25,
      pulseSpeed: 1.5,
    }),
  );
  root.add(critSphere);

  const critEquator = new THREE.Mesh(
    new THREE.TorusGeometry(KR1_R, 0.015, 12, 72),
    palette.violetGlow,
  );
  critEquator.rotation.x = Math.PI / 2;
  root.add(critEquator);

  // Interactive Champagne-Brass Probe Sphere Gimbal (tracks slider kr smoothly)
  const probeGimbal = new THREE.Group();
  const probeEq = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.022, 14, 80), palette.gold);
  probeEq.rotation.x = Math.PI / 2;
  const probeMer = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.012, 10, 80), palette.copper);
  probeGimbal.add(probeEq, probeMer);
  root.add(probeGimbal);

  // Build authentic kidney/crescent-shaped dipole closed E-field contour TubeGeometry!
  const makeKidneyContourGeo = (tubeRadius = 0.02) => {
    const pts: THREE.Vector3[] = [];
    const N = 56;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      // Parametric dipole stream-function closed loop centered around (r_0, 0):
      // bends concavely around the spherical wavefront (r = 1 + 0.34*cos(t), theta = pi/2 + 0.68*sin(t))
      const r = 1.0 + 0.32 * Math.cos(t);
      const theta = Math.PI * 0.5 + 0.66 * Math.sin(t) * (0.85 + 0.15 * Math.cos(t));
      pts.push(new THREE.Vector3(r * Math.sin(theta), r * Math.cos(theta), 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return new THREE.TubeGeometry(curve, 56, tubeRadius, 10, true);
  };

  // Near-Field Bound Dipole Loops (anchored near poles, breathing reactively inside kr = 1)
  const nearArcGeo = (() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const th = 0.16 + (i / 36) * (Math.PI - 0.32);
      const r = 0.92 * Math.pow(Math.sin(th), 2);
      pts.push(new THREE.Vector3(r * Math.sin(th), 0.45 * Math.cos(th) + r * Math.cos(th) * 0.65, 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.018, 10, false);
  })();
  const nearGlassMat = createBlownGlassMaterial({
    coreColor: 0xc084fc,
    rimColor: 0xf3e8ff,
    lightCoreColor: 0xa855f7,
    lightRimColor: 0x6b21a8,
    opacity: 0.62,
    rimPower: 1.6,
  });
  const nearLoops: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(nearArcGeo, nearGlassMat);
    m.rotation.y = (i / 6) * Math.PI * 2;
    root.add(m);
    nearLoops.push(m);
  }

  // Far-Field Detached Kidney E-Field Loops propagating radially across 6 meridian planes
  const kidneyGeo = makeKidneyContourGeo(0.02);
  const farLoops: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; az: number; phaseOffset: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const ringMat = createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0x2563eb,
      lightRimColor: 0x1e3a8a,
      opacity: 0.65,
      rimPower: 1.55,
    });
    for (let azIdx = 0; azIdx < 6; azIdx++) {
      const az = (azIdx / 6) * Math.PI * 2;
      const mesh = new THREE.Mesh(kidneyGeo, ringMat);
      mesh.rotation.y = az;
      root.add(mesh);
      farLoops.push({ mesh, mat: ringMat, az, phaseOffset: k / 3 });
    }
  }

  // Interlocked Orthogonal Azimuthal Magnetic H_phi Rings in Equatorial Plane
  const hRings: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; phaseOffset: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const hMat = createBlownGlassMaterial({
      coreColor: 0x2dd4bf,
      rimColor: 0x99f6e4,
      lightCoreColor: 0x14b8a6,
      lightRimColor: 0x0f766e,
      opacity: 0.58,
      rimPower: 1.6,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.019, 12, 72), hMat);
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    hRings.push({ mesh: ring, mat: hMat, phaseOffset: (i + 0.5) / 3 });
  }

  return {
    update: (elapsed, _dt, param) => {
      const m = ch02HertzMetrics(param);
      const probeR = Math.max(0.38, Math.min(3.85, m.kr * 0.68 + 0.52));
      probeGimbal.scale.setScalar(probeR);
      probeMer.rotation.y = elapsed * 0.35;

      // Oscillating +/- dipole charges
      const osc = Math.sin(elapsed * 3.2);
      topPole.material.emissiveIntensity = 0.25 + Math.max(0, osc) * 0.95;
      botPole.material.emissiveIntensity = 0.25 + Math.max(0, -osc) * 0.95;

      // Reactive near-field breathing (90 deg quadrature storage inside kr = 1)
      const breathe = 0.52 + Math.abs(Math.cos(elapsed * 3.2)) * 0.72;
      for (const nl of nearLoops) {
        nl.scale.set(breathe, 0.82 + breathe * 0.28, breathe);
      }

      // Detached kidney E-field loops pinch off at kr = 1 and expand linearly into the far field
      for (const fl of farLoops) {
        const cyc = (elapsed * 0.38 + fl.phaseOffset) % 1;
        const rScale = KR1_R * 0.86 + cyc * 2.45;
        fl.mesh.scale.setScalar(rScale);
        fl.mat.uniforms.uOpacity.value = Math.sin(cyc * Math.PI) * 0.72;
      }

      // Interlocked H_phi equatorial rings propagate in phase with far-field E_theta
      for (const hr of hRings) {
        const cyc = (elapsed * 0.38 + hr.phaseOffset) % 1;
        const rScale = KR1_R * 0.86 + cyc * 2.45;
        hr.mesh.scale.setScalar(rScale);
        hr.mat.uniforms.uOpacity.value = Math.sin(cyc * Math.PI) * 0.62;
      }

      root.rotation.y = elapsed * 0.12;
    },
  };
};

/* ============================================================================
 * 3. CHAPTER 03 — Energy-Conserving Pattern Sculpture & Dual-Component Polarization
 *    Constant-Power Reference Sphere + Orthogonal Ey/Ez Waves + 3D Helix Tube
 * ========================================================================== */
export const buildCh03Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.16, 5.6));
  const root = new THREE.Group();
  scene.add(root);

  // Left: Brass Armillary Gimbal & Isotropic Constant-Power Glass Reference Sphere (0 dBi)
  const armillary = new THREE.Group();
  armillary.position.set(-1.68, 0.18, 0);
  root.add(armillary);

  const isoSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 40, 28),
    createBlownGlassMaterial({
      coreColor: 0x94a3b8,
      rimColor: 0xe2e8f0,
      lightCoreColor: 0xcbd5e1,
      lightRimColor: 0x64748b,
      opacity: 0.16,
      rimPower: 2.5,
    }),
  );
  armillary.add(isoSphere);

  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.011, 10, 80),
      i === 0 ? palette.gold : palette.titanium,
    );
    if (i === 0) ring.rotation.x = Math.PI / 2;
    if (i === 1) ring.rotation.y = Math.PI / 2;
    armillary.add(ring);
  }

  const feedCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), palette.copper);
  armillary.add(feedCrystal);

  // Sculpted 3D Blown-Glass Directional Radiation Lobe firing along +X
  const pattern = createParametricPatternSurface(60, 42, { opacity: 0.82, waveSpeed: 2.8 });
  pattern.mesh.rotation.z = -Math.PI / 2;
  armillary.add(pattern.mesh);

  // Right: Optical Propagation Axis + Orthogonal Ey (Teal) & Ez (Amber) Component Traces + 3D Helix
  const benchY = 0.18;
  const xStart = -0.1;
  const xEnd = 3.72;
  const propAxis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, xEnd - xStart + 0.25, 12),
    palette.titanium,
  );
  propAxis.rotation.z = Math.PI / 2;
  propAxis.position.set((xStart + xEnd) * 0.5, benchY, 0);
  root.add(propAxis);

  const HELIX_PTS = 96;
  const eyGeo = new THREE.BufferGeometry();
  eyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HELIX_PTS * 3), 3));
  const eyLine = new THREE.Line(
    eyGeo,
    new THREE.LineBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.72 }),
  );

  const ezGeo = new THREE.BufferGeometry();
  ezGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HELIX_PTS * 3), 3));
  const ezLine = new THREE.Line(
    ezGeo,
    new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.72 }),
  );
  root.add(eyLine, ezLine);

  // Luminous Resultant Polarization Helix Beads + Vector Arrows (smooth thick 3D curve without per-frame TubeGeometry GC!)
  const VEC_COUNT = 38;
  const shaftGeo = new THREE.CylinderGeometry(0.013, 0.013, 1, 10);
  shaftGeo.translate(0, 0.5, 0);
  const needleInst = new THREE.InstancedMesh(shaftGeo, palette.cyanGlow, VEC_COUNT);
  root.add(needleInst);

  const tipBeadInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 12, 12),
    palette.gold,
    HELIX_PTS,
  );
  root.add(tipBeadInst);

  // Far-Right Optical Polarization Analyzer Reticle Screen (x = xEnd)
  const screenGroup = new THREE.Group();
  screenGroup.position.set(xEnd, benchY, 0);
  root.add(screenGroup);

  const analyzerGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96, 0.96, 0.025, 48),
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0xe2e8f0,
      lightRimColor: 0x1e40af,
      opacity: 0.25,
      rimPower: 1.8,
    }),
  );
  analyzerGlass.rotation.z = Math.PI / 2;
  const analyzerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.022, 14, 64), palette.gold);
  analyzerBezel.rotation.y = Math.PI / 2;
  screenGroup.add(analyzerGlass, analyzerBezel);

  // Reticle crosshairs on analyzer disc
  const crossPts = [
    new THREE.Vector3(0, -0.9, 0),
    new THREE.Vector3(0, 0.9, 0),
    new THREE.Vector3(0, 0, -0.9),
    new THREE.Vector3(0, 0, 0.9),
  ];
  screenGroup.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(crossPts),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4 }),
    ),
  );

  const ellipseGeo = new THREE.BufferGeometry();
  ellipseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(65 * 3), 3));
  const ellipseLine = new THREE.Line(
    ellipseGeo,
    new THREE.LineBasicMaterial({ color: 0x14b8a6 }),
  );
  const liveTipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), palette.amberGlow);
  screenGroup.add(ellipseLine, liveTipOrb);

  const dummyMat = new THREE.Matrix4();
  const upVec = new THREE.Vector3(0, 1, 0);
  const dirVec = new THREE.Vector3();
  const posVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scaleVec = new THREE.Vector3();

  let currentOrder = -1;

  return {
    update: (elapsed, dt, param, mode) => {
      const m = ch03PolarizationMetrics(param, mode);
      const deltaRad = (param * Math.PI) / 180;

      // Smoothly damp focus-order morphing when switching beam directivity modes!
      if (currentOrder < 0) currentOrder = m.order;
      else if (Math.abs(m.order - currentOrder) > 1e-3) {
        const step = dt > 0 ? 1 - Math.exp(-dt * 9.0) : 0.28;
        currentOrder += (m.order - currentOrder) * step;
      }

      const p = currentOrder;
      const peakGainScale = 1.18 + Math.log10(p + 1) * 1.15;
      pattern.updateSurface((theta) => {
        const main = theta < Math.PI / 2 ? Math.pow(Math.max(0, Math.cos(theta)), p) : 0;
        const sidelobe = 0.12 * Math.abs(Math.sin(theta * (2.6 + p * 0.35))) * Math.exp(-theta * 0.75);
        const norm = Math.min(1, main + sidelobe);
        return { r: 0.12 + norm * peakGainScale, norm };
      });

      const amp = 0.76;
      const k = 3.35;
      const wt = elapsed * 3.1;
      const eyAttr = eyGeo.attributes.position as THREE.BufferAttribute;
      const ezAttr = ezGeo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < HELIX_PTS; i++) {
        const x = xStart + (i / (HELIX_PTS - 1)) * (xEnd - xStart);
        const phase = k * x - wt;
        const ey = amp * Math.cos(phase);
        const ez = amp * Math.cos(phase + deltaRad);
        eyAttr.setXYZ(i, x, benchY + ey, 0);
        ezAttr.setXYZ(i, x, benchY, ez);

        dummyMat.makeTranslation(x, benchY + ey, ez);
        tipBeadInst.setMatrixAt(i, dummyMat);
      }
      eyAttr.needsUpdate = true;
      ezAttr.needsUpdate = true;
      tipBeadInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < VEC_COUNT; i++) {
        const x = xStart + (i / (VEC_COUNT - 1)) * (xEnd - xStart);
        const phase = k * x - wt;
        const ey = amp * Math.cos(phase);
        const ez = amp * Math.cos(phase + deltaRad);
        const len = Math.max(0.02, Math.hypot(ey, ez));
        dirVec.set(0, ey / len, ez / len);
        quat.setFromUnitVectors(upVec, dirVec);
        posVec.set(x, benchY, 0);
        scaleVec.set(1, len, 1);
        dummyMat.compose(posVec, quat, scaleVec);
        needleInst.setMatrixAt(i, dummyMat);
      }
      needleInst.instanceMatrix.needsUpdate = true;

      // Update polarization ellipse & rotating tip jewel on analyzer screen
      const eAttr = ellipseGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        eAttr.setXYZ(i, 0, amp * Math.cos(a), amp * Math.cos(a + deltaRad));
      }
      eAttr.needsUpdate = true;

      const screenPhase = k * xEnd - wt;
      liveTipOrb.position.set(0, amp * Math.cos(screenPhase), amp * Math.cos(screenPhase + deltaRad));
    },
  };
};

/* ============================================================================
 * 4. CHAPTER 04 — Wire Antenna Family: Standing-Wave Current & Traveling-Wave Helix
 *    Live Sinusoidal Current Envelope I(z), Coupled Yagi Directors & Axial Vortex
 * ========================================================================== */
export const buildCh04Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.12, 5.5));
  const root = new THREE.Group();
  scene.add(root);

  // --- MODE 0: Center-Fed Dipole + Glowing 3D Sinusoidal Current Distribution I(z) ---
  const dipoleGrp = new THREE.Group();
  const dUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 1.25, 8, 18), palette.copper);
  const dLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 1.25, 8, 18), palette.copper);
  const dBalun = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 24), palette.ceramic);
  const dSpark = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 16), palette.amberGlow);
  const dMast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.9, 16), palette.obsidian);
  dMast.rotation.z = Math.PI / 2;
  dMast.position.set(-1.02, 0, 0);
  dipoleGrp.add(dUpper, dLower, dBalun, dSpark, dMast);

  // Standing-wave current beads along dipole arms (color-coded by current polarity!)
  const I_SAMPLES = 44;
  const curInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.11, 0.015, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    I_SAMPLES,
  );
  dipoleGrp.add(curInst);
  root.add(dipoleGrp);

  // --- MODE 1: Precision 5-Element Yagi-Uda Directional Array ---
  const yagiGrp = new THREE.Group();
  const yBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 4.3, 18), palette.titanium);
  yBoom.rotation.z = Math.PI / 2;
  yBoom.position.x = 0.25;
  yagiGrp.add(yBoom);

  const yagiSpecs = [
    { baseX: -1.45, len: 2.28, mat: palette.titanium }, // Reflector
    { baseX: -0.68, len: 2.02, mat: palette.gold },     // Driven dipole
    { baseX: 0.15, len: 1.78, mat: palette.copper },    // Director 1
    { baseX: 0.95, len: 1.68, mat: palette.copper },    // Director 2
    { baseX: 1.75, len: 1.58, mat: palette.copper },    // Director 3
  ];
  const yagiRods: THREE.Mesh[] = [];
  const yagiClamps: THREE.Mesh[] = [];
  const yagiHalos: THREE.Mesh[] = [];
  for (const ys of yagiSpecs) {
    const rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, ys.len, 8, 16), ys.mat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(ys.baseX, 0, 0);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.14), palette.obsidian);
    clamp.position.set(ys.baseX, 0, 0);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.016, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
    );
    halo.rotation.y = Math.PI / 2;
    halo.position.set(ys.baseX, 0, 0);
    yagiGrp.add(rod, clamp, halo);
    yagiRods.push(rod);
    yagiClamps.push(clamp);
    yagiHalos.push(halo);
  }
  root.add(yagiGrp);

  // --- MODE 2: Axial-Mode Helical Antenna + Circularly Polarized Traveling Vortex ---
  const helixGrp = new THREE.Group();
  const groundCup = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.1, 48), palette.titanium);
  groundCup.rotation.z = Math.PI / 2;
  groundCup.position.x = -1.68;
  const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.026, 14, 48), palette.gold);
  cupRim.rotation.y = Math.PI / 2;
  cupRim.position.x = -1.63;
  const dielectricCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 3.3, 24),
    createBlownGlassMaterial({
      coreColor: 0x94a3b8,
      rimColor: 0xe2e8f0,
      lightCoreColor: 0xe2e8f0,
      lightRimColor: 0x64748b,
      opacity: 0.2,
      rimPower: 2.0,
    }),
  );
  dielectricCore.rotation.z = Math.PI / 2;
  dielectricCore.position.x = 0.02;
  helixGrp.add(groundCup, cupRim, dielectricCore);

  // Instanced copper coil segments so turn count N morphs smoothly without geometry rebuilds!
  const COIL_SEGS = 150;
  const coilInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.044, 12, 12),
    palette.copper,
    COIL_SEGS,
  );
  const vortexInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.032, 10, 10),
    palette.cyanGlow,
    64,
  );
  helixGrp.add(coilInst, vortexInst);
  root.add(helixGrp);

  // Synchronized 3D Blown-Glass Radiation Lobe Surface
  const lobe = createParametricPatternSurface(60, 42, { opacity: 0.78, waveSpeed: 2.9 });
  root.add(lobe.mesh);

  const dummy = new THREE.Matrix4();
  const cPos = new THREE.Color(0x0ea5e9);
  const cNeg = new THREE.Color(0xe11d48);
  const cTmp = new THREE.Color();
  let lastKey = '';

  return {
    update: (elapsed, _dt, param, mode) => {
      dipoleGrp.visible = mode === 0;
      yagiGrp.visible = mode === 1;
      helixGrp.visible = mode === 2;

      const m = ch04WireMetrics(param, mode);

      if (mode === 0) {
        const lLam = Math.max(0.2, Math.min(1.5, param));
        const halfVisual = 0.55 + lLam * 1.15;
        dUpper.scale.set(1, halfVisual / 1.33, 1);
        dUpper.position.y = 0.08 + halfVisual * 0.5;
        dLower.scale.set(1, halfVisual / 1.33, 1);
        dLower.position.y = -(0.08 + halfVisual * 0.5);
        lobe.mesh.rotation.set(0, 0, 0);

        // Standing-wave current distribution I(z) = sin(2*pi*(L/2 - |z|)/lambda) * cos(wt)
        const kh = Math.PI * lLam;
        const osc = Math.cos(elapsed * 3.5);
        for (let i = 0; i < I_SAMPLES; i++) {
          const u = -1 + (2 * i) / (I_SAMPLES - 1); // -1..1 along dipole total length
          const y = u * (halfVisual + 0.06);
          const env = Math.sin(kh * (1 - Math.abs(u)));
          const instVal = env * osc;
          const radScale = 0.42 + Math.abs(instVal) * 2.1;
          dummy.makeRotationX(Math.PI / 2);
          dummy.scale(new THREE.Vector3(radScale, radScale, 1));
          dummy.setPosition(0, y, 0);
          curInst.setMatrixAt(i, dummy);
          cTmp.copy(instVal >= 0 ? cPos : cNeg);
          curInst.setColorAt(i, cTmp);
        }
        curInst.instanceMatrix.needsUpdate = true;
        if (curInst.instanceColor) curInst.instanceColor.needsUpdate = true;
      } else if (mode === 1) {
        lobe.mesh.rotation.set(0, 0, -Math.PI / 2);
        // Smoothly stretch director spacing d/lambda
        const stretch = 0.78 + ((param - 0.2) / 1.05) * 0.55;
        for (let i = 2; i < yagiRods.length; i++) {
          const x = -0.68 + (i - 1) * 0.82 * stretch;
          yagiRods[i].position.x = x;
          yagiClamps[i].position.x = x;
          yagiHalos[i].position.x = x;
        }
        for (let i = 0; i < yagiHalos.length; i++) {
          const ph = (elapsed * 3.2 - i * 0.85) % (Math.PI * 2);
          const pulse = 0.5 + 0.5 * Math.sin(ph);
          yagiHalos[i].scale.setScalar(0.8 + pulse * 0.9);
          (yagiHalos[i].material as THREE.MeshBasicMaterial).opacity = 0.25 + pulse * 0.65;
        }
      } else {
        lobe.mesh.rotation.set(0, 0, -Math.PI / 2);
        const turns = 4 + Math.max(0, Math.min(1, (param - 0.15) / 0.85)) * 6;
        for (let i = 0; i < COIL_SEGS; i++) {
          const u = i / (COIL_SEGS - 1);
          const ang = u * turns * Math.PI * 2;
          dummy.makeTranslation(-1.58 + u * 3.25, Math.cos(ang) * 0.54, Math.sin(ang) * 0.54);
          coilInst.setMatrixAt(i, dummy);
        }
        coilInst.instanceMatrix.needsUpdate = true;

        // Traveling circularly polarized wave vortex emerging along +X
        for (let i = 0; i < 64; i++) {
          const u = i / 63;
          const x = -1.45 + u * 4.55;
          const ang = u * turns * Math.PI * 2 - elapsed * 4.5;
          const r = 0.52 * (1 - u * 0.25);
          dummy.makeTranslation(x, Math.cos(ang) * r, Math.sin(ang) * r);
          vortexInst.setMatrixAt(i, dummy);
        }
        vortexInst.instanceMatrix.needsUpdate = true;
      }

      const key = `${mode}:${param.toFixed(3)}`;
      if (key !== lastKey) {
        lastKey = key;
        if (mode === 0) {
          const kh = Math.PI * Math.max(0.2, param);
          // True normalization search across theta so multi-lobe 1.25*lambda patterns scale accurately
          let peak = 0.1;
          for (let s = 1; s < 45; s++) {
            const th = (s / 45) * Math.PI;
            const v = Math.abs((Math.cos(kh * Math.cos(th)) - Math.cos(kh)) / Math.sin(th));
            if (v > peak) peak = v;
          }
          lobe.updateSurface((theta) => {
            const sinT = Math.sin(theta);
            if (sinT < 1e-4) return { r: 0.05, norm: 0.02 };
            const raw = Math.abs((Math.cos(kh * Math.cos(theta)) - Math.cos(kh)) / sinT);
            const norm = Math.min(1, raw / peak);
            return { r: 0.12 + norm * 2.25, norm };
          });
        } else if (mode === 1) {
          const focus = 3.2 + (m.gainDbi - 9) * 0.48;
          lobe.updateSurface((theta) => {
            const main = theta < Math.PI / 2 ? Math.pow(Math.max(0, Math.cos(theta)), focus) : 0;
            const side = 0.12 * Math.abs(Math.sin(theta * 3.8)) * Math.exp(-theta * 0.8);
            const back = theta > Math.PI * 0.68 ? 0.15 * Math.pow(-Math.cos(theta), 2.2) : 0;
            const norm = Math.min(1, main + side + back);
            return { r: 0.14 + norm * 2.8, norm };
          });
        } else {
          const turns = 4 + Math.max(0, Math.min(1, (param - 0.15) / 0.85)) * 6;
          const focus = 3.4 + (turns - 4) * 0.42;
          lobe.updateSurface((theta) => {
            const main = theta < Math.PI / 2 ? Math.pow(Math.max(0, Math.cos(theta)), focus) : 0;
            const side = 0.11 * Math.abs(Math.sin(theta * 4.4)) * Math.exp(-theta * 0.9);
            const norm = Math.min(1, main + side);
            return { r: 0.14 + norm * 2.88, norm };
          });
        }
      }

      root.rotation.y = Math.sin(elapsed * 0.25) * 0.18;
    },
  };
};

/* ============================================================================
 * 5. CHAPTER 05 — 8×8 Active Phased Array Spatial Fourier & Grating-Lobe Alert
 *    Phase-Piston AESA Tile + Equiphase Wavefronts + Blown-Glass Grating Lobe
 * ========================================================================== */
export const buildCh05Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-1.96, 5.8));
  const root = new THREE.Group();
  root.position.y = -1.12;
  scene.add(root);

  // Precision Anodized AESA Backplane, Sapphire Substrate & Champagne-Brass Bezel
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.16, 3.96), palette.titanium);
  frame.position.y = -0.22;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.78, 0.18, 3.78), palette.obsidian);
  chassis.position.y = -0.14;
  const rogersSlab = new THREE.Mesh(
    new THREE.BoxGeometry(3.66, 0.08, 3.66),
    createBlownGlassMaterial({
      coreColor: 0x0ea5e9,
      rimColor: 0x7dd3fc,
      lightCoreColor: 0xbae6fd,
      lightRimColor: 0x0369a1,
      opacity: 0.36,
      rimPower: 1.9,
    }),
  );
  rogersSlab.position.y = -0.02;
  root.add(frame, chassis, rogersSlab);

  const N = 8;
  const patchInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.29, 0.045, 0.29),
    palette.gold,
    N * N,
  );
  const ringInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.088, 0.088, 0.032, 18),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    N * N,
  );
  root.add(patchInst, ringInst);

  // High-Resolution 3D Blown-Glass Array Factor Surface
  const afSurface = createParametricPatternSurface(68, 48, { opacity: 0.84, waveSpeed: 3.1 });
  afSurface.mesh.position.y = 0.08;
  root.add(afSurface.mesh);

  // Steered Boresight Axis & Marching Planar Equiphase Wavefront Rings
  const beamRig = new THREE.Group();
  beamRig.position.y = 0.08;
  const boresightSpine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 3.45, 12),
    palette.gold,
  );
  boresightSpine.position.y = 1.72;
  beamRig.add(boresightSpine);

  const phaseRings: THREE.Mesh[] = [];
  const phaseRingMat = createBlownGlassMaterial({
    coreColor: 0x38bdf8,
    rimColor: 0xbae6fd,
    lightCoreColor: 0x2563eb,
    lightRimColor: 0x1e40af,
    opacity: 0.5,
    rimPower: 1.6,
  });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 10, 48), phaseRingMat);
    r.rotation.x = Math.PI / 2;
    beamRig.add(r);
    phaseRings.push(r);
  }
  root.add(beamRig);

  const dummy = new THREE.Matrix4();
  const cTmp = new THREE.Color();
  let lastKey = '';

  return {
    update: (elapsed, _dt, param, mode) => {
      const m = ch05ArrayMetrics(param, mode);
      const steerRad = (param * Math.PI) / 180;
      const spacingVisual = mode === 0 ? 0.39 : mode === 1 ? 0.435 : 0.465;

      let idx = 0;
      for (let ix = 0; ix < N; ix++) {
        const phase = elapsed * 3.5 - 2 * Math.PI * m.dLambda * ix * Math.sin(steerRad);
        const s = Math.sin(phase);
        const normP = (s + 1) * 0.5;
        const pistonY = s * 0.022; // Subtle physical phase-wavefront piston motion!
        cTmp.setHSL(0.57 - normP * 0.44, 0.88, 0.54);

        for (let iz = 0; iz < N; iz++) {
          const x = (ix - (N - 1) / 2) * spacingVisual;
          const z = (iz - (N - 1) / 2) * spacingVisual;
          dummy.makeTranslation(x, 0.03 + pistonY, z);
          patchInst.setMatrixAt(idx, dummy);
          dummy.makeTranslation(x, 0.065 + pistonY, z);
          ringInst.setMatrixAt(idx, dummy);
          ringInst.setColorAt(idx, cTmp);
          idx++;
        }
      }
      patchInst.instanceMatrix.needsUpdate = true;
      ringInst.instanceMatrix.needsUpdate = true;
      if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;

      beamRig.rotation.z = -steerRad;
      for (let i = 0; i < phaseRings.length; i++) {
        const cyc = (elapsed * 0.65 + i / phaseRings.length) % 1;
        phaseRings[i].position.y = 0.65 + cyc * 2.45;
        phaseRings[i].scale.setScalar(0.55 + cyc * 0.95);
      }

      // Smooth continuous beam morphing (no integer degree snapping!)
      const key = `${param.toFixed(2)}:${mode}`;
      if (key !== lastKey) {
        lastKey = key;
        afSurface.updateSurface((theta, phi) => {
          if (theta > Math.PI * 0.52) return { r: 0.04, norm: 0.01 };
          const ux = Math.sin(theta) * Math.cos(phi);
          const uz = Math.sin(theta) * Math.sin(phi);
          const tx = Math.asin(Math.max(-1, Math.min(1, ux)));
          const tz = Math.asin(Math.max(-1, Math.min(1, uz)));
          const afX = computeArrayFactor(8, m.dLambda, tx, steerRad);
          const afZ = computeArrayFactor(8, 0.5, tz, 0);
          const val = afX * afZ * Math.pow(Math.max(0, Math.cos(theta)), 0.3);
          const isGrating =
            m.hasGrating &&
            val > 0.28 &&
            Math.abs(ux - Math.sin(steerRad)) > 0.36;
          return { r: 0.14 + val * 3.15, norm: val, isGrating };
        });
      }
    },
  };
};

/* ============================================================================
 * 6. CHAPTER 06 — Parabolic Reflector Equal-Path-Length Proof & True Airy Beam
 *    Synchronized Focal-to-Aperture Photon Wavefront + Bessel J1(x)/x Lobe
 * ========================================================================== */
export const buildCh06Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.16, 5.6));
  const root = new THREE.Group();
  root.position.set(-1.42, 0.12, 0);
  scene.add(root);

  const focalLen = 1.45;
  const maxDishR = 1.92;
  const rimX = (maxDishR * maxDishR) / (4 * focalLen);

  // Precision Parabolic Reflector Shell + 12 Rear Structural Ribs + Az-El Yoke Pedestal
  const dishAssembly = new THREE.Group();
  root.add(dishAssembly);

  const dishPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 32; i++) {
    const r = (i / 32) * maxDishR;
    dishPts.push(new THREE.Vector2(r, (r * r) / (4 * focalLen)));
  }
  const dishMesh = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 64), palette.titanium);
  dishMesh.rotation.z = -Math.PI / 2;
  dishAssembly.add(dishMesh);

  // Champagne-brass rolled aperture rim + rear structural hub & 12 radial ribs
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(maxDishR, 0.032, 16, 64), palette.gold);
  rimRing.rotation.y = Math.PI / 2;
  rimRing.position.x = rimX;
  const rearHub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 32), palette.obsidian);
  rearHub.rotation.z = Math.PI / 2;
  rearHub.position.x = -0.14;
  dishAssembly.add(rimRing, rearHub);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ribPts: THREE.Vector3[] = [];
    for (let s = 2; s <= 12; s++) {
      const r = (s / 12) * maxDishR;
      const x = (r * r) / (4 * focalLen) - 0.035;
      ribPts.push(new THREE.Vector3(x, Math.cos(a) * r, Math.sin(a) * r));
    }
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 12, 0.016, 6, false),
      palette.obsidian,
    );
    dishAssembly.add(rib);
  }

  // Ground mount mast under rear hub
  const mountMast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 2.15, 24), palette.obsidian);
  mountMast.position.set(-0.22, -1.2, 0);
  root.add(mountMast);

  // Tripod Feed Struts & Corrugated Brass Feed Horn at Exact Focus (x = focalLen)
  const feedGroup = new THREE.Group();
  feedGroup.position.set(focalLen, 0, 0);
  const feedHorn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 28, 1, true), palette.copper);
  feedHorn.rotation.z = -Math.PI / 2;
  const feedThroat = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 20), palette.gold);
  feedThroat.rotation.z = Math.PI / 2;
  feedThroat.position.x = 0.16;
  const focalSpark = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 16), palette.amberGlow);
  feedGroup.add(feedHorn, feedThroat, focalSpark);
  dishAssembly.add(feedGroup);

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.35;
    const pRim = new THREE.Vector3(rimX, Math.cos(a) * (maxDishR * 0.96), Math.sin(a) * (maxDishR * 0.96));
    const pFeed = new THREE.Vector3(focalLen + 0.12, Math.cos(a) * 0.08, Math.sin(a) * 0.08);
    const strut = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.LineCurve3(pRim, pFeed), 2, 0.018, 8, false),
      palette.titanium,
    );
    dishAssembly.add(strut);
  }

  // Equal-Path-Length (FP + PA = const) Optical Rays & Synchronized Photon Beads!
  const RAY_RINGS = [0.62, 1.18, 1.68];
  const rayData: {
    pFocus: THREE.Vector3;
    pDish: THREE.Vector3;
    pExit: THREE.Vector3;
    len1: number;
    totalLen: number;
  }[] = [];
  const rayMat = new THREE.LineBasicMaterial({ color: 0xdcb872, transparent: true, opacity: 0.45 });
  const xExit = 4.35;

  for (let ri = 0; ri < RAY_RINGS.length; ri++) {
    const r = RAY_RINGS[ri];
    const count = ri === 0 ? 4 : 6;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + ri * 0.35;
      const hx = (r * r) / (4 * focalLen);
      const y = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const pFocus = new THREE.Vector3(focalLen, 0, 0);
      const pDish = new THREE.Vector3(hx, y, z);
      const pExit = new THREE.Vector3(xExit, y, z);
      dishAssembly.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pFocus, pDish, pExit]), rayMat));
      // By paraboloid definition: |F - P| = f + hx, and |P_exit - P| = xExit - hx => sum = f + xExit (IDENTICAL for all rays!!)
      const len1 = pFocus.distanceTo(pDish);
      const totalLen = len1 + (xExit - hx);
      rayData.push({ pFocus, pDish, pExit, len1, totalLen });
    }
  }

  const photonInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.042, 12, 12),
    palette.amberGlow,
    rayData.length,
  );
  dishAssembly.add(photonInst);

  // Marching Translucent Blown-Glass Equiphase Planar Wavefront Discs
  const planeGlassMat = createBlownGlassMaterial({
    coreColor: 0x38bdf8,
    rimColor: 0xbae6fd,
    lightCoreColor: 0x60a5fa,
    lightRimColor: 0x1d4ed8,
    opacity: 0.28,
    rimPower: 1.6,
  });
  const planes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.12, maxDishR * 0.94, 56), planeGlassMat);
    disc.rotation.y = Math.PI / 2;
    dishAssembly.add(disc);
    planes.push(disc);
  }

  // Exact Bessel 2*J1(x)/x Far-Field Airy Diffraction Beam Sculpture
  const airySurface = createParametricPatternSurface(60, 44, { opacity: 0.8, waveSpeed: 3.0 });
  airySurface.mesh.rotation.z = -Math.PI / 2;
  airySurface.mesh.position.x = 1.35;
  root.add(airySurface.mesh);

  const dummy = new THREE.Matrix4();
  const tmpPt = new THREE.Vector3();
  let lastKey = '';

  return {
    update: (elapsed, _dt, param, mode) => {
      const m = ch06ApertureMetrics(param, mode);
      const dishScale = 0.72 + ((m.dLambda - 4) / 20) * 0.4;
      dishAssembly.scale.setScalar(dishScale);

      // Equal-path-length photon burst: emanates radially from Focus, hits dish, exits as flat plane!
      const travelDist = ((elapsed * 0.55) % 1) * rayData[0].totalLen;
      for (let i = 0; i < rayData.length; i++) {
        const rd = rayData[i];
        if (travelDist <= rd.len1) {
          tmpPt.lerpVectors(rd.pFocus, rd.pDish, travelDist / rd.len1);
        } else {
          tmpPt.lerpVectors(rd.pDish, rd.pExit, (travelDist - rd.len1) / (rd.totalLen - rd.len1));
        }
        dummy.makeTranslation(tmpPt.x, tmpPt.y, tmpPt.z);
        photonInst.setMatrixAt(i, dummy);
      }
      photonInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < planes.length; i++) {
        const cyc = (elapsed * 0.55 + i / planes.length) % 1;
        planes[i].position.x = focalLen * 0.65 + cyc * 3.4;
      }

      const key = `${m.dLambda.toFixed(2)}:${mode}`;
      if (key !== lastKey) {
        lastKey = key;
        const taperFactor = mode === 1 ? 0.82 : 1.0;
        const sllBoost = mode === 1 ? 0.55 : 1.0;
        airySurface.updateSurface((theta) => {
          if (theta > Math.PI * 0.5) return { r: 0.03, norm: 0.01 };
          // True circular aperture Airy argument u = pi * (D/lambda) * sin(theta) (scaled mildly so pencil beam & Airy rings stay legible at D=24lambda)
          const effD = 3.2 + (m.dLambda - 4) * 0.34 * taperFactor;
          const u = Math.PI * effD * Math.sin(theta);
          const airy = u < 1e-4 ? 1 : Math.abs((2 * besselJ1(u)) / u);
          // Boost delicate Airy sidelobe rings slightly for visual legibility in 3D glass
          const vis = u < 3.8317 ? Math.pow(airy, 0.82) : Math.min(0.32, Math.pow(airy, 0.72) * 1.35 * sllBoost);
          const norm = Math.min(1, vis * Math.max(0, Math.cos(theta)));
          return { r: 0.1 + norm * (2.25 + m.dLambda * 0.055), norm };
        });
      }

      root.rotation.y = Math.sin(elapsed * 0.2) * 0.14;
    },
  };
};
