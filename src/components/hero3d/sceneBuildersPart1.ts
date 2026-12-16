import * as THREE from 'three';
import { computeArrayFactor } from '../../utils/heroStagePhysics.ts';
import {
  createBlownGlassMaterial,
  createObservatoryFloor,
  createParametricPatternSurface,
  type HeroSceneBuilder,
} from './threeRuntime.ts';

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

export { buildCh01Scene } from './scaleModels.ts';

export { buildCh02Scene } from './fieldBench.ts';

export { buildCh03Scene } from './polarization.ts';

export { buildCh04Scene } from './wireAerials.ts';

export { buildCh05Scene } from './phasedArray.ts';

export { buildCh06Scene } from './aperture.ts';
