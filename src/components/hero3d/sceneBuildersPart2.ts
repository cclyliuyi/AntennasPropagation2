import * as THREE from 'three';
import {
  ch07MicrostripMetrics,
  ch08XlMimoMetrics,
  ch09FresnelMetrics,
  ch10AtmoMetrics,
  ch11IonoMetrics,
  ch12ChannelMetrics,
} from '../../utils/heroStagePhysics.ts';
import {
  createBlownGlassMaterial,
  createObservatoryFloor,
  createParametricPatternSurface,
  type HeroSceneBuilder,
} from './threeRuntime.ts';

/* ============================================================================
 * 7. CHAPTER 07 — Microstrip Patch TM10 Cavity Mode & Fringing Radiating Slots
 *    True Inset-Fed Copper Patch + Blown-Glass Dielectric + Curved Fringing E-Arcs
 * ========================================================================== */
export const buildCh07Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.02, 5.5));
  const root = new THREE.Group();
  scene.add(root);

  // Layer 1: Brushed Satin-Titanium Ground Plane + 4 Brass Alignment Guide Pins
  const groundGroup = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.1, 3.24), palette.titanium);
  groundGroup.add(ground);
  for (const gx of [-1.76, 1.76]) {
    for (const gz of [-1.44, 1.44]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.95, 12), palette.gold);
      pin.position.set(gx, 0.96, gz);
      groundGroup.add(pin);
    }
  }
  root.add(groundGroup);

  // Layer 2: Translucent Blown-Glass Dielectric Substrate Slab (FR-4 / Rogers / Ceramic)
  const subGlassMat = createBlownGlassMaterial({
    coreColor: 0x10b981,
    rimColor: 0x6ee7b7,
    lightCoreColor: 0x34d399,
    lightRimColor: 0x047857,
    opacity: 0.46,
    rimPower: 1.85,
  });
  const substrate = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.36, 3.16), subGlassMat);
  root.add(substrate);

  // Layer 3: True Inset-Fed Rectangular Copper/Gold Microstrip Patch (extruded with inset notches!)
  const patchGroup = new THREE.Group();
  const patchShape = new THREE.Shape();
  // Half-length L/2 = 1.02, half-width W/2 = 1.18, inset depth = 0.44, notch gap = 0.24
  patchShape.moveTo(-1.02, -1.18);
  patchShape.lineTo(1.02, -1.18);
  patchShape.lineTo(1.02, -0.26);
  patchShape.lineTo(0.56, -0.26);
  patchShape.lineTo(0.56, -0.11);
  patchShape.lineTo(1.88, -0.11);
  patchShape.lineTo(1.88, 0.11);
  patchShape.lineTo(0.56, 0.11);
  patchShape.lineTo(0.56, 0.26);
  patchShape.lineTo(1.02, 0.26);
  patchShape.lineTo(1.02, 1.18);
  patchShape.lineTo(-1.02, 1.18);
  patchShape.closePath();

  const patchGeo = new THREE.ExtrudeGeometry(patchShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  patchGeo.rotateX(Math.PI / 2);
  const patchMesh = new THREE.Mesh(patchGeo, palette.gold);

  // SMA Edge-Launch Coaxial Port Collar at x = 1.9
  const smaBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 20), palette.copper);
  smaBody.rotation.z = Math.PI / 2;
  smaBody.position.set(1.98, -0.02, 0);
  patchGroup.add(patchMesh, smaBody);
  root.add(patchGroup);

  // Instanced TM10 Standing E-Field Pillars Inside Cavity (9x5 grid: cos(pi*x/L) nodal line at x=0!)
  const NX = 9;
  const NZ = 5;
  const pillarGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.0, 12);
  const pillarMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, NX * NZ);
  root.add(pillars);

  // Twin Glowing Fringing Magnetic-Current Slot Bars + Curved Fringing E-Field Arcs!
  const slotL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 2.36), palette.cyanGlow);
  const slotR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 2.36), palette.cyanGlow);
  root.add(slotL, slotR);

  // 5 Fringing E-field semicircular tubes per radiating edge (showing +Ex in-phase addition!)
  const fringeGroupL = new THREE.Group();
  const fringeGroupR = new THREE.Group();
  const fringeArcGeo = new THREE.TorusGeometry(0.32, 0.016, 10, 28, Math.PI);
  for (let i = 0; i < 5; i++) {
    const z = -0.88 + i * 0.44;
    const arcL = new THREE.Mesh(fringeArcGeo, palette.amberGlow);
    arcL.rotation.z = Math.PI / 2;
    arcL.position.z = z;
    fringeGroupL.add(arcL);

    const arcR = new THREE.Mesh(fringeArcGeo, palette.cyanGlow);
    arcR.rotation.z = -Math.PI / 2;
    arcR.position.z = z;
    fringeGroupR.add(arcR);
  }
  root.add(fringeGroupL, fringeGroupR);

  // Broadside Parametric 3D Blown-Glass Cavity-Model Twin-Slot Radiation Pattern (upper hemisphere)
  const patchPattern = createParametricPatternSurface(56, 32, {
    maxTheta: Math.PI * 0.5,
    opacity: 0.68,
    waveSpeed: 2.6,
  });
  root.add(patchPattern.mesh);
  let lastPatchMode = -1;

  const updatePatchPattern = (mode: number) => {
    const er = mode === 0 ? 4.4 : mode === 1 ? 2.2 : 9.8;
    const erEff = (er + 1) * 0.5 + ((er - 1) * 0.5) / Math.sqrt(1 + 12 * 0.04);
    const k0LeHalf = Math.PI / (2 * Math.sqrt(erEff));
    const k0WHalf = Math.PI / Math.sqrt(2 * (er + 1));

    patchPattern.updateSurface((theta, phi) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const eSlot = Math.cos(k0LeHalf * sinT * cosP);
      const argH = k0WHalf * sinT * sinP;
      const sincH = Math.abs(argH) < 1e-5 ? 1 : Math.sin(argH) / argH;
      const eTheta = Math.abs(eSlot * cosP);
      const ePhi = Math.abs(sincH * cosT * sinP);
      const mag = Math.min(1, Math.hypot(eTheta, ePhi) * Math.pow(Math.max(0, cosT), 0.25));
      return { r: 0.18 + mag * 1.98, norm: mag };
    });
  };
  updatePatchPattern(0);

  const dummy = new THREE.Matrix4();
  const cPos = new THREE.Color(0xf59e0b);
  const cNeg = new THREE.Color(0x0ea5e9);
  const cTmp = new THREE.Color();

  return {
    update: (elapsed, _dt, param, mode) => {
      const m = ch07MicrostripMetrics(param, mode);
      const exp = m.explode;

      // Update blown-glass substrate tint for FR-4 (emerald), Rogers (ice-sapphire), Alumina (amethyst)
      if (mode === 0) {
        subGlassMat.uniforms.uCoreDark.value.setHex(0x10b981);
        subGlassMat.uniforms.uRimDark.value.setHex(0x6ee7b7);
        subGlassMat.uniforms.uCoreLight.value.setHex(0x34d399);
        subGlassMat.uniforms.uRimLight.value.setHex(0x047857);
      } else if (mode === 1) {
        subGlassMat.uniforms.uCoreDark.value.setHex(0x38bdf8);
        subGlassMat.uniforms.uRimDark.value.setHex(0xbae6fd);
        subGlassMat.uniforms.uCoreLight.value.setHex(0x93c5fd);
        subGlassMat.uniforms.uRimLight.value.setHex(0x1d4ed8);
      } else {
        subGlassMat.uniforms.uCoreDark.value.setHex(0xa855f7);
        subGlassMat.uniforms.uRimDark.value.setHex(0xe9d5ff);
        subGlassMat.uniforms.uCoreLight.value.setHex(0xc4b5fd);
        subGlassMat.uniforms.uRimLight.value.setHex(0x6d28d9);
      }

      const scaleL = Math.max(0.56, Math.min(1.24, m.patchLengthMm / 28.8));
      patchGroup.scale.x = scaleL;

      const yGround = -0.32 - exp * 0.86;
      const ySub = 0.0;
      const yPatch = 0.28 + exp * 0.92;
      groundGroup.position.y = yGround;
      substrate.position.y = ySub;
      patchGroup.position.y = yPatch;

      slotL.position.set(-1.03 * scaleL, yPatch - 0.03, 0);
      slotR.position.set(1.03 * scaleL, yPatch - 0.03, 0);

      const yMid = (yPatch + yGround) * 0.5;
      const cavitySpan = Math.max(0.24, yPatch - yGround - 0.12);
      const wt = elapsed * 3.3;
      const cosWt = Math.cos(wt);
      const fringeAmp = 0.35 + 0.75 * Math.abs(cosWt);

      fringeGroupL.position.set(-1.03 * scaleL, yMid, 0);
      fringeGroupL.scale.set(fringeAmp, cavitySpan * 1.35, 1);
      fringeGroupR.position.set(1.03 * scaleL, yMid, 0);
      fringeGroupR.scale.set(fringeAmp, cavitySpan * 1.35, 1);

      patchPattern.mesh.position.y = yPatch + 0.04;
      if (mode !== lastPatchMode) {
        lastPatchMode = mode;
        updatePatchPattern(mode);
      }

      // TM10 standing E-field inside dielectric cavity: E_z(x, t) = cos(pi * u) * cos(wt)
      let idx = 0;
      for (let ix = 0; ix < NX; ix++) {
        const u = ix / (NX - 1);
        const x = (u - 0.5) * 1.88 * scaleL;
        const field = Math.cos(u * Math.PI) * cosWt;
        for (let iz = 0; iz < NZ; iz++) {
          const z = (iz / (NZ - 1) - 0.5) * 2.02;
          const h = Math.max(0.03, Math.abs(field) * cavitySpan * 0.9);
          dummy.makeScale(1, h, 1);
          dummy.setPosition(x, yMid, z);
          pillars.setMatrixAt(idx, dummy);
          cTmp.copy(field >= 0 ? cPos : cNeg);
          pillars.setColorAt(idx, cTmp);
          idx++;
        }
      }
      pillars.instanceMatrix.needsUpdate = true;
      if (pillars.instanceColor) pillars.instanceColor.needsUpdate = true;

      const pulse = 0.5 + 0.5 * Math.abs(cosWt);
      patchPattern.mat.opacity = 0.52 + pulse * 0.24;
      root.rotation.y = Math.sin(elapsed * 0.22) * 0.22;
    },
  };
};

/* ============================================================================
 * 8. CHAPTER 08 — XL-MIMO Near-Field Spherical Focusing vs Far-Field SDMA
 *    Concave Fresnel Phase Wall + Rayleigh Boundary Disc + 3D Focal Waist
 * ========================================================================== */
export const buildCh08Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.12, 5.8));
  const root = new THREE.Group();
  scene.add(root);

  // Left Wall: Precision 8x8 ELAA Aperture Frame (x = -2.55)
  const arrayX = -2.45;
  const outerBezel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.16, 3.16), palette.titanium);
  outerBezel.position.set(arrayX - 0.14, 0.2, 0);
  const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.98, 2.98), palette.obsidian);
  panelFrame.position.set(arrayX - 0.08, 0.2, 0);
  root.add(outerBezel, panelFrame);

  const elemInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.055, 0.23, 0.23),
    palette.gold,
    64,
  );
  const phaseHaloInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    64,
  );
  root.add(elemInst, phaseHaloInst);

  const elemCoords: THREE.Vector3[] = [];
  const dummy = new THREE.Matrix4();
  const rotZ = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  for (let iy = 0; iy < 8; iy++) {
    for (let iz = 0; iz < 8; iz++) {
      const y = -1.02 + iy * 0.35;
      const z = -1.22 + iz * 0.35;
      elemCoords.push(new THREE.Vector3(arrayX, y, z));
    }
  }

  // Rayleigh Boundary Plane Disc at r / R_R = 1.0 (x = -1.1 + ((1.0 - 0.18)/1.62)*4.2 = 1.026)
  const rayleighX = -1.1 + ((1.0 - 0.18) / (1.8 - 0.18)) * 4.2;
  const rayleighGroup = new THREE.Group();
  rayleighGroup.position.set(rayleighX, 0.2, 0);
  const rayleighRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.014, 12, 72),
    palette.violetGlow,
  );
  rayleighRing.rotation.y = Math.PI / 2;
  const rayleighDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.52, 48),
    createBlownGlassMaterial({
      coreColor: 0xa78bfa,
      rimColor: 0xddd6fe,
      lightCoreColor: 0xc4b5fd,
      lightRimColor: 0x6d28d9,
      opacity: 0.14,
      rimPower: 2.2,
    }),
  );
  rayleighDisc.rotation.y = Math.PI / 2;
  rayleighGroup.add(rayleighRing, rayleighDisc);
  root.add(rayleighGroup);

  // --- MODE 0: Near-Field Spherical Focusing Envelope + Concave Wavefronts + 3D Focal Waist ---
  const focusGroup = new THREE.Group();
  root.add(focusGroup);

  // Blown-glass 3D finite-depth-of-focus focal spot ellipsoid (pinches tightly when r << R_R!)
  const focalEllipsoid = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 32, 24),
    createBlownGlassMaterial({
      coreColor: 0xf59e0b,
      rimColor: 0xfef08a,
      lightCoreColor: 0xfbbf24,
      lightRimColor: 0xb45309,
      opacity: 0.62,
      rimPower: 1.5,
      pulseSpeed: 3.0,
    }),
  );
  const focalCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), palette.amberGlow);
  const focalGimbal = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 12, 48), palette.gold);
  focusGroup.add(focalEllipsoid, focalCore, focalGimbal);

  // Translucent Blown-Glass Converging Cone Shell between Array & Focal Spot
  const coneGlassMat = createBlownGlassMaterial({
    coreColor: 0x38bdf8,
    rimColor: 0xbae6fd,
    lightCoreColor: 0x60a5fa,
    lightRimColor: 0x1d4ed8,
    opacity: 0.26,
    rimPower: 1.9,
  });
  const coneGeo = new THREE.CylinderGeometry(0.12, 1.42, 1.0, 40, 1, true);
  coneGeo.translate(0, 0.5, 0);
  coneGeo.rotateZ(-Math.PI / 2);
  const focusCone = new THREE.Mesh(coneGeo, coneGlassMat);
  focusCone.position.set(arrayX, 0.2, 0);
  focusGroup.add(focusCone);

  // Converging Concave Spherical Wavefront Caps shrinking into the 3D Focus!
  const capMat = createBlownGlassMaterial({
    coreColor: 0x0ea5e9,
    rimColor: 0x7dd3fc,
    lightCoreColor: 0x3b82f6,
    lightRimColor: 0x1e40af,
    opacity: 0.45,
    rimPower: 1.65,
  });
  const waveCaps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 32, 20, 0, Math.PI * 2, 0, 0.52),
      capMat,
    );
    // Point spherical cap back toward array (-X) so concave face converges toward focus (+X)
    cap.rotation.z = Math.PI / 2;
    focusGroup.add(cap);
    waveCaps.push(cap);
  }

  // Synchronized converging photons from 16 outer/inner elements to exact focal point
  const focusPhotonIdx = [0, 7, 56, 63, 3, 4, 24, 31, 32, 39, 59, 60, 18, 21, 42, 45];
  const focusPhotons = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    palette.gold,
    focusPhotonIdx.length,
  );
  focusGroup.add(focusPhotons);

  // --- MODE 1: Multi-User Far-Field Spatial Multiplexing (3 Blown-Glass Array Beams + Data Streams) ---
  const muGroup = new THREE.Group();
  root.add(muGroup);
  const muTargets = [
    { pos: new THREE.Vector3(2.85, 1.32, -1.2), color: 0x38bdf8 },
    { pos: new THREE.Vector3(3.05, 0.18, 0.08), color: 0xdcb872 },
    { pos: new THREE.Vector3(2.75, -0.78, 1.28), color: 0xa855f7 },
  ];
  const muUsers: THREE.Mesh[] = [];
  const muPackets = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.045, 12, 12),
    palette.amberGlow,
    9,
  );
  muGroup.add(muPackets);

  const arrayOrigin = new THREE.Vector3(arrayX + 0.05, 0.2, 0);
  for (const b of muTargets) {
    const dir = new THREE.Vector3().subVectors(b.pos, arrayOrigin);
    const len = dir.length();
    const beamSurf = createParametricPatternSurface(44, 32, {
      maxTheta: Math.PI * 0.52,
      opacity: 0.62,
      waveSpeed: 3.2,
    });
    const N = 8;
    beamSurf.updateSurface((theta) => {
      const psi = Math.PI * Math.sin(theta);
      const af =
        Math.abs(psi) < 1e-5 ? 1 : Math.abs(Math.sin((N * psi) / 2) / (N * Math.sin(psi / 2)));
      const norm = Math.pow(af * Math.max(0, Math.cos(theta)), 0.82);
      return { r: 0.08 + norm * len * 0.96, norm };
    });
    beamSurf.mesh.position.copy(arrayOrigin);
    beamSurf.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    muGroup.add(beamSurf.mesh);

    const userNode = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.17, 1),
      new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.72,
        metalness: 0.3,
        roughness: 0.2,
      }),
    );
    userNode.position.copy(b.pos);
    const userRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 10, 32), palette.gold);
    userNode.add(userRing);
    muGroup.add(userNode);
    muUsers.push(userNode);
  }

  const cTmp = new THREE.Color();
  const tmpPt = new THREE.Vector3();
  const focalVec = new THREE.Vector3();

  return {
    update: (elapsed, _dt, param, mode) => {
      ch08XlMimoMetrics(param, mode);
      focusGroup.visible = mode === 0;
      muGroup.visible = mode === 1;

      const focusX = -1.1 + ((param - 0.18) / (1.8 - 0.18)) * 4.2;
      const focusY = 0.2 + Math.sin(elapsed * 0.75) * 0.1;
      focalVec.set(focusX, focusY, 0);

      // Update 64 ELAA element phase colors (concave spherical Fresnel lens rings in Mode 0!)
      for (let i = 0; i < 64; i++) {
        const ec = elemCoords[i];
        dummy.makeTranslation(ec.x, ec.y, ec.z);
        elemInst.setMatrixAt(i, dummy);

        dummy.copy(rotZ);
        dummy.setPosition(ec.x + 0.04, ec.y, ec.z);
        phaseHaloInst.setMatrixAt(i, dummy);

        const dist = mode === 0 ? ec.distanceTo(focalVec) : (ec.y + ec.z) * 0.65;
        const ph = elapsed * 3.6 + dist * 5.2;
        const norm = 0.5 + 0.5 * Math.sin(ph);
        cTmp.setHSL(0.58 - norm * 0.45, 0.88, 0.54);
        phaseHaloInst.setColorAt(i, cTmp);
      }
      elemInst.instanceMatrix.needsUpdate = true;
      phaseHaloInst.instanceMatrix.needsUpdate = true;
      if (phaseHaloInst.instanceColor) phaseHaloInst.instanceColor.needsUpdate = true;

      if (mode === 0) {
        const spanX = Math.max(0.4, focusX - arrayX);
        focalCore.position.copy(focalVec);
        focalEllipsoid.position.copy(focalVec);
        // Depth of focus elongates quadratically with r/R_R!
        const axialStretch = 0.75 + param * 1.65;
        focalEllipsoid.scale.set(axialStretch, 0.72 + param * 0.25, 0.72 + param * 0.25);

        focalGimbal.position.copy(focalVec);
        focalGimbal.rotation.y = elapsed * 1.3;
        focalGimbal.rotation.x = elapsed * 0.65;

        focusCone.scale.set(spanX, 1, 1);

        // Concave spherical caps shrink onto focalVec
        for (let i = 0; i < waveCaps.length; i++) {
          const cyc = (elapsed * 0.58 + i / waveCaps.length) % 1;
          const rem = Math.max(0.22, (1 - cyc) * spanX);
          waveCaps[i].position.copy(focalVec);
          waveCaps[i].scale.setScalar(rem);
        }

        for (let i = 0; i < focusPhotonIdx.length; i++) {
          const u = (elapsed * 0.58 + (i % 4) * 0.25) % 1;
          tmpPt.lerpVectors(elemCoords[focusPhotonIdx[i]], focalVec, u);
          dummy.makeTranslation(tmpPt.x, tmpPt.y, tmpPt.z);
          focusPhotons.setMatrixAt(i, dummy);
        }
        focusPhotons.instanceMatrix.needsUpdate = true;
      } else {
        for (let i = 0; i < muUsers.length; i++) {
          muUsers[i].rotation.y = elapsed * 1.4 + i;
          for (let p = 0; p < 3; p++) {
            const u = (elapsed * 0.65 + p / 3 + i * 0.15) % 1;
            tmpPt.lerpVectors(arrayOrigin, muTargets[i].pos, u);
            dummy.makeTranslation(tmpPt.x, tmpPt.y, tmpPt.z);
            muPackets.setMatrixAt(i * 3 + p, dummy);
          }
        }
        muPackets.instanceMatrix.needsUpdate = true;
      }
    },
  };
};

/* ============================================================================
 * 9. CHAPTER 09 — First Fresnel Zone Ellipsoid & Topographic Knife-Edge Diffraction
 *    3D Sculpted Terrain Ridge + Midpoint Clearance Ring + Huygens Diffracted Rays
 * ========================================================================== */
export const buildCh09Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.06, 6.2));
  const root = new THREE.Group();
  scene.add(root);

  const losY = 0.54;
  const txX = -3.45;
  const rxX = 3.45;
  const FRESNEL_B = 1.08;

  // Sculpted 3D Topographic Valley & Movable Central Mountain Ridge (60 x 24 heightfield)
  const TX_SEGS = 60;
  const TZ_SEGS = 24;
  const terrainGeo = new THREE.PlaneGeometry(8.6, 3.0, TX_SEGS, TZ_SEGS);
  terrainGeo.rotateX(-Math.PI / 2);
  const baseTerrainY = -1.94;
  const terrainMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    roughness: 0.68,
    metalness: 0.22,
    clearcoat: 0.15,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  root.add(terrainMesh);

  // Brass Knife-Edge Crest Horizon Line across the ridge peak (x = 0)
  const crestGeo = new THREE.BufferGeometry();
  crestGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((TZ_SEGS + 1) * 3), 3));
  const crestLine = new THREE.Line(
    crestGeo,
    new THREE.LineBasicMaterial({ color: 0xdcb872, transparent: true, opacity: 0.78 }),
  );
  root.add(crestLine);

  // Precision Lattice Microwave Relay Towers with Parabolic Drum Dishes
  const buildRelayTower = (x: number, facingSign: number) => {
    const g = new THREE.Group();
    g.position.set(x, baseTerrainY, 0);
    const towerH = losY - baseTerrainY;
    for (let c = 0; c < 4; c++) {
      const a = (c * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.028, towerH, 8),
        palette.titanium,
      );
      leg.position.set(Math.cos(a) * 0.11, towerH * 0.5, Math.sin(a) * 0.11);
      leg.rotation.z = -Math.cos(a) * 0.055;
      leg.rotation.x = Math.sin(a) * 0.055;
      g.add(leg);
    }
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 24), palette.obsidian);
    platform.position.y = towerH - 0.14;
    const drumDish = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.12, 24), palette.gold);
    drumDish.rotation.z = -facingSign * (Math.PI / 2);
    drumDish.position.set(facingSign * 0.08, towerH, 0);
    const radome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), palette.ceramic);
    radome.rotation.z = -facingSign * (Math.PI / 2);
    radome.position.set(facingSign * 0.13, towerH, 0);
    g.add(platform, drumDish, radome);
    return g;
  };
  root.add(buildRelayTower(txX, 1), buildRelayTower(rxX, -1));

  // Direct Geometric LOS Line + Midpoint r1 Fresnel Cross-Section Clearance Gauge Ring!
  const losLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, rxX - txX, 12),
    palette.gold,
  );
  losLine.rotation.z = Math.PI / 2;
  losLine.position.y = losY;
  root.add(losLine);

  const midRingR1 = new THREE.Mesh(
    new THREE.TorusGeometry(FRESNEL_B, 0.016, 12, 64),
    palette.cyanGlow,
  );
  midRingR1.rotation.y = Math.PI / 2;
  midRingR1.position.set(0, losY, 0);

  // Inner 0.6 * r1 Mandatory Engineering Clearance Circle!
  const midRing06 = new THREE.Mesh(
    new THREE.TorusGeometry(FRESNEL_B * 0.6, 0.013, 10, 64),
    palette.gold,
  );
  midRing06.rotation.y = Math.PI / 2;
  midRing06.position.set(0, losY, 0);
  root.add(midRingR1, midRing06);

  // Translucent Blown-Glass First Fresnel Zone Ellipsoid + Outer Subtle n=2 Zone Shell
  const fresnelGlassMat = createBlownGlassMaterial({
    coreColor: 0x14b8a6,
    rimColor: 0x5eead4,
    lightCoreColor: 0x38bdf8,
    lightRimColor: 0x0284c7,
    opacity: 0.34,
    rimPower: 2.05,
    pulseSpeed: 2.0,
  });
  const fresnelShell = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 32), fresnelGlassMat);
  fresnelShell.position.y = losY;
  fresnelShell.scale.set(3.45, FRESNEL_B, FRESNEL_B);
  root.add(fresnelShell);

  const zone2Shell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 44, 24),
    createBlownGlassMaterial({
      coreColor: 0x818cf8,
      rimColor: 0xc4b5fd,
      lightCoreColor: 0xa5b4fc,
      lightRimColor: 0x4f46e5,
      opacity: 0.11,
      rimPower: 2.5,
    }),
  );
  zone2Shell.position.y = losY;
  zone2Shell.scale.set(3.45, FRESNEL_B * Math.SQRT2, FRESNEL_B * Math.SQRT2);
  root.add(zone2Shell);

  // Huygens Knife-Edge Diffracted Ray Path (Tx -> Ridge Tip -> Rx) & Ground-Reflected Path
  const diffGeo = new THREE.BufferGeometry();
  diffGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 3), 3));
  const diffLine = new THREE.Line(
    diffGeo,
    new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 }),
  );
  root.add(diffLine);

  // Traveling Wavefront Photon Beads along LOS & Diffracted Path
  const losPulses: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), palette.gold);
    root.add(p);
    losPulses.push(p);
  }

  let lastRidgeParam = NaN;

  return {
    update: (elapsed, _dt, param, _mode, isLight) => {
      const m = ch09FresnelMetrics(param);
      const tipY = losY - param * FRESNEL_B;
      const ridgeHeight = Math.max(0.18, tipY - baseTerrainY);

      terrainMat.color.setHex(isLight ? 0x8c96a6 : 0x29374d);

      if (!Number.isFinite(lastRidgeParam) || Math.abs(param - lastRidgeParam) > 0.002) {
        lastRidgeParam = param;
        const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
        const cPos = crestGeo.attributes.position as THREE.BufferAttribute;
        let crestIdx = 0;

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          // Smooth central Gaussian mountain ridge + subtle lateral foothillsaddle
          const xBell = Math.exp(-(x * x) / 0.82);
          const zSaddle = 1.0 - 0.16 * (z * z) + 0.08 * Math.cos(z * 2.6);
          const valleyRoll = 0.06 * Math.sin(x * 1.4) * (1 - xBell);
          const y = baseTerrainY + ridgeHeight * xBell * Math.max(0.45, zSaddle) + valleyRoll;
          pos.setY(i, y);

          if (Math.abs(x) < 1e-4 && crestIdx <= TZ_SEGS) {
            cPos.setXYZ(crestIdx++, 0, y + 0.015, z);
          }
        }
        pos.needsUpdate = true;
        cPos.needsUpdate = true;
        terrainGeo.computeVertexNormals();

        const dAttr = diffGeo.attributes.position as THREE.BufferAttribute;
        dAttr.setXYZ(0, txX, losY, 0);
        dAttr.setXYZ(1, 0, tipY + 0.02, 0);
        dAttr.setXYZ(2, rxX, losY, 0);
        dAttr.needsUpdate = true;
      }

      // Fresnel ellipsoid blown-glass color responds to clearance criterion h / r1 >= 0.6
      if (param >= 0.6) {
        fresnelGlassMat.uniforms.uCoreDark.value.setHex(0x14b8a6);
        fresnelGlassMat.uniforms.uRimDark.value.setHex(0x5eead4);
        fresnelGlassMat.uniforms.uCoreLight.value.setHex(0x2dd4bf);
        fresnelGlassMat.uniforms.uRimLight.value.setHex(0x0f766e);
      } else if (param >= 0) {
        fresnelGlassMat.uniforms.uCoreDark.value.setHex(0x38bdf8);
        fresnelGlassMat.uniforms.uRimDark.value.setHex(0xbae6fd);
        fresnelGlassMat.uniforms.uCoreLight.value.setHex(0x60a5fa);
        fresnelGlassMat.uniforms.uRimLight.value.setHex(0x1d4ed8);
      } else {
        fresnelGlassMat.uniforms.uCoreDark.value.setHex(0xf97316);
        fresnelGlassMat.uniforms.uRimDark.value.setHex(0xfdba74);
        fresnelGlassMat.uniforms.uCoreLight.value.setHex(0xfb923c);
        fresnelGlassMat.uniforms.uRimLight.value.setHex(0xc2410c);
      }

      const attenScale = Math.max(0.28, 1 - m.lossDb / 22);
      for (let i = 0; i < losPulses.length; i++) {
        const u = (elapsed * 0.36 + i / losPulses.length) % 1;
        const px = txX + u * (rxX - txX);
        // When LOS is blocked (param < 0), wave packets diffract up over the knife-edge tip!
        const py =
          param < 0
            ? u < 0.5
              ? losY + (tipY + 0.03 - losY) * (u * 2)
              : tipY + 0.03 + (losY - (tipY + 0.03)) * ((u - 0.5) * 2)
            : losY;
        losPulses[i].position.set(px, py, 0);
        losPulses[i].scale.setScalar(u > 0.5 ? attenScale : 1.0);
      }
    },
  };
};

/* ============================================================================
 * 10. CHAPTER 10 — Tropospheric Refraction & Satellite Ka/Ku/C Rain Attenuation
 *     Spacecraft Bus + Parabolic Gateway + Blown-Glass Storm Cell & Wavefront Decay
 * ========================================================================== */
export const buildCh10Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.36, 6.0));
  const root = new THREE.Group();
  scene.add(root);

  // Curved Earth Limb & Translucent Blown-Glass Troposphere Shell
  const earthR = 5.6;
  const earthCY = -6.92;
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(earthR, 56, 28, 0, Math.PI * 2, 0, 0.7),
    createBlownGlassMaterial({
      coreColor: 0x1e3a5f,
      rimColor: 0x7dd3fc,
      lightCoreColor: 0xd6d3c9,
      lightRimColor: 0x64748b,
      opacity: 0.42,
      rimPower: 2.1,
    }),
  );
  earth.position.y = earthCY;
  root.add(earth);

  const tropo = new THREE.Mesh(
    new THREE.SphereGeometry(earthR + 0.92, 48, 22, 0, Math.PI * 2, 0, 0.68),
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0x93c5fd,
      lightRimColor: 0x0284c7,
      opacity: 0.2,
      rimPower: 2.35,
    }),
  );
  tropo.position.y = earthCY;
  root.add(tropo);

  const gwPos = new THREE.Vector3(-2.45, -1.48, 0.15);
  const satPos = new THREE.Vector3(2.48, 2.08, -0.15);
  const linkDir = new THREE.Vector3().subVectors(gwPos, satPos).normalize();

  // Ground Satcom Gateway Parabolic Dish on Pedestal (aimed directly along -linkDir!)
  const gwGroup = new THREE.Group();
  gwGroup.position.copy(gwPos);
  const gwPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.34, 16), palette.obsidian);
  gwPedestal.position.y = -0.16;
  gwGroup.add(gwPedestal);

  const gwDishRig = new THREE.Group();
  const dishLathePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const r = (i / 12) * 0.38;
    dishLathePts.push(new THREE.Vector2(r, (r * r) / 0.85));
  }
  const gwReflector = new THREE.Mesh(new THREE.LatheGeometry(dishLathePts, 32), palette.titanium);
  const gwRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.015, 10, 32), palette.gold);
  gwRim.rotation.x = Math.PI / 2;
  gwRim.position.y = (0.38 * 0.38) / 0.85;
  const gwFeed = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), palette.amberGlow);
  gwFeed.position.y = 0.24;
  gwDishRig.add(gwReflector, gwRim, gwFeed);
  gwDishRig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), linkDir.clone().negate());
  gwGroup.add(gwDishRig);
  root.add(gwGroup);

  // Detailed Orbiting LEO/Ka-Band Satellite Model at Top-Right
  const satGroup = new THREE.Group();
  satGroup.position.copy(satPos);
  const satBus = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 8), palette.gold);
  const satDish = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, 0.9), palette.copper);
  satDish.position.set(-0.22, -0.16, 0);
  satDish.rotation.z = -0.65;
  const wingGlassMat = createBlownGlassMaterial({
    coreColor: 0x2563eb,
    rimColor: 0x93c5fd,
    lightCoreColor: 0x3b82f6,
    lightRimColor: 0x1e3a8a,
    opacity: 0.68,
    rimPower: 1.5,
  });
  for (const side of [-1, 1]) {
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 8), palette.titanium);
    yoke.rotation.x = Math.PI / 2;
    yoke.position.z = side * 0.75;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 1.05), wingGlassMat);
    panel.position.z = side * 0.88;
    satGroup.add(yoke, panel);
  }
  satGroup.add(satBus, satDish);
  root.add(satGroup);

  // Slant Satellite Link Core Spine + Propagating Wavefront Rings (visibly attenuating through storm!)
  const midStorm = new THREE.Vector3(-0.38, 0.06, 0.02);
  const upperBeam = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.LineCurve3(satPos, midStorm), 10, 0.026, 10, false),
    palette.cyanGlow,
  );
  const lowerMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.9,
  });
  const lowerBeam = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.LineCurve3(midStorm, gwPos), 10, 0.026, 10, false),
    lowerMat,
  );
  root.add(upperBeam, lowerBeam);

  // 7 Marching Wavefront Rings from Satellite to Ground Gateway
  const wfRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), linkDir);
  for (let i = 0; i < 7; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 10, 36), mat);
    r.quaternion.copy(ringQuat);
    root.add(r);
    wfRings.push({ mesh: r, mat });
  }

  // Translucent Blown-Glass Storm Cloud Cell + 140 Falling Rain Streaks
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(-0.52, 0.52, 0.04);
  const cloudGlassMat = createBlownGlassMaterial({
    coreColor: 0x64748b,
    rimColor: 0xcbd5e1,
    lightCoreColor: 0x94a3b8,
    lightRimColor: 0x334155,
    opacity: 0.42,
    rimPower: 1.85,
  });
  for (const [cx, cy, cz, sx, sy, sz] of [
    [-0.48, 0.02, 0.02, 0.55, 0.36, 0.46],
    [0.04, 0.18, 0.06, 0.68, 0.44, 0.54],
    [0.54, -0.01, -0.04, 0.52, 0.34, 0.44],
    [-0.18, -0.06, -0.22, 0.58, 0.32, 0.42],
  ]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), cloudGlassMat);
    puff.position.set(cx, cy, cz);
    puff.scale.set(sx, sy, sz);
    cloudGroup.add(puff);
  }
  root.add(cloudGroup);

  const DROP_COUNT = 140;
  const dropGeo = new THREE.CylinderGeometry(0.008, 0.011, 0.24, 6);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, DROP_COUNT);
  root.add(drops);

  const dropSeeds: { x: number; z: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < DROP_COUNT; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = Math.sqrt((i + 0.5) / DROP_COUNT) * 0.98;
    dropSeeds.push({
      x: -0.52 + Math.cos(a) * r,
      z: 0.04 + Math.sin(a) * r * 0.62,
      phase: (i * 0.173) % 1,
      speed: 0.85 + (i % 5) * 0.15,
    });
  }
  const dummy = new THREE.Matrix4();
  const tmpPt = new THREE.Vector3();

  return {
    update: (elapsed, _dt, param, mode) => {
      const m = ch10AtmoMetrics(param, mode);
      const rainFrac = Math.max(0, Math.min(1, param / 100));

      cloudGlassMat.uniforms.uOpacity.value = 0.08 + rainFrac * 0.52;
      dropMat.opacity = rainFrac > 0.02 ? 0.22 + rainFrac * 0.64 : 0;

      const visibleDrops = Math.round(rainFrac * DROP_COUNT);
      for (let i = 0; i < DROP_COUNT; i++) {
        if (i >= visibleDrops) {
          dummy.makeScale(0, 0, 0);
        } else {
          const s = dropSeeds[i];
          const cyc = (elapsed * s.speed + s.phase) % 1;
          dummy.makeTranslation(s.x, 0.42 - cyc * 2.02, s.z);
        }
        drops.setMatrixAt(i, dummy);
      }
      drops.instanceMatrix.needsUpdate = true;

      // ITU-R P.838 frequency-dependent rain attenuation visual proof!
      const attenFactor = Math.max(0.12, Math.exp(-m.totalAtmoDb * 0.11));
      const isDeepFade = m.totalAtmoDb > 10;
      lowerMat.opacity = 0.18 + attenFactor * 0.82;
      lowerMat.emissiveIntensity = 0.16 + attenFactor * 0.92;
      lowerMat.color.setHex(isDeepFade ? 0xf97316 : 0x38bdf8);
      lowerMat.emissive.setHex(isDeepFade ? 0xea580c : 0x0ea5e9);

      for (let i = 0; i < wfRings.length; i++) {
        const u = (elapsed * 0.46 + i / wfRings.length) % 1;
        tmpPt.lerpVectors(satPos, gwPos, u);
        wfRings[i].mesh.position.copy(tmpPt);
        // Storm cell sits roughly at u in [0.52, 0.95]
        const stormPass = Math.max(0, Math.min(1, (u - 0.5) / 0.42));
        const localAmp = 1 - stormPass * (1 - attenFactor);
        wfRings[i].mesh.scale.setScalar((0.7 + u * 0.55) * (0.45 + 0.55 * localAmp));
        wfRings[i].mat.opacity = Math.sin(u * Math.PI) * (0.2 + 0.65 * localAmp);
        wfRings[i].mat.color.setHex(stormPass > 0.3 && isDeepFade ? 0xf97316 : 0x0ea5e9);
      }

      satGroup.position.y = satPos.y + Math.sin(elapsed * 0.85) * 0.07;
      satGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.18;
    },
  };
};

/* ============================================================================
 * 11. CHAPTER 11 — Ionospheric Plasma Aurora Dome, Skip Zone & Escape Rays
 *     Snell Plasma Ray Fan + Synchronized Wave Packets + Annular Skip Shadow
 * ========================================================================== */
export const buildCh11Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.36, 6.0));
  const root = new THREE.Group();
  scene.add(root);

  const earthR = 5.4;
  const earthCY = -6.72;
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(earthR, 56, 28, 0, Math.PI * 2, 0, 0.78),
    createBlownGlassMaterial({
      coreColor: 0x172b46,
      rimColor: 0x93c5fd,
      lightCoreColor: 0xd9d4c7,
      lightRimColor: 0x64748b,
      opacity: 0.45,
      rimPower: 2.1,
    }),
  );
  earth.position.y = earthCY;
  root.add(earth);

  // Subtle Lower E-Layer Veil + Shimmering Blown-Glass F2 Plasma Dome
  const eLayer = new THREE.Mesh(
    new THREE.SphereGeometry(earthR + 0.85, 48, 20, 0, Math.PI * 2, 0, 0.74),
    createBlownGlassMaterial({
      coreColor: 0x38bdf8,
      rimColor: 0xbae6fd,
      lightCoreColor: 0x93c5fd,
      lightRimColor: 0x0284c7,
      opacity: 0.11,
      rimPower: 2.5,
    }),
  );
  eLayer.position.y = earthCY;
  root.add(eLayer);

  const f2GlassMat = createBlownGlassMaterial({
    coreColor: 0x14b8a6,
    rimColor: 0x5eead4,
    lightCoreColor: 0x2dd4bf,
    lightRimColor: 0x0f766e,
    opacity: 0.3,
    rimPower: 2.15,
    pulseSpeed: 1.6,
  });
  const f2Dome = new THREE.Mesh(
    new THREE.SphereGeometry(earthR + 1.85, 56, 26, 0, Math.PI * 2, 0, 0.76),
    f2GlassMat,
  );
  f2Dome.position.y = earthCY;
  root.add(f2Dome);

  // HF Transmitter Mast & Expanding Beacon Ring on Western Earth Limb
  const txAngle = -0.46;
  const txPos = new THREE.Vector3(
    Math.sin(txAngle) * earthR,
    earthCY + Math.cos(txAngle) * earthR,
    0,
  );
  const txMast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.045, 0.34, 12), palette.gold);
  txMast.position.copy(txPos).add(new THREE.Vector3(Math.sin(txAngle) * 0.16, Math.cos(txAngle) * 0.16, 0));
  txMast.rotation.z = -txAngle;
  const txBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), palette.amberGlow);
  txBeacon.position.copy(txPos).add(new THREE.Vector3(Math.sin(txAngle) * 0.34, Math.cos(txAngle) * 0.34, 0));
  root.add(txMast, txBeacon);

  const launchOrigin = txBeacon.position.clone();

  // 9 Elevation-Angle Skywave Trajectories (12 deg to 78 deg) + Synchronized Gliding Wave Packets!
  const RAY_COUNT = 9;
  const RAY_SAMPLES = 44;
  const rayMeshes: {
    line: THREE.Line;
    mat: THREE.LineBasicMaterial;
    elevDeg: number;
    pts: Float32Array;
  }[] = [];

  for (let i = 0; i < RAY_COUNT; i++) {
    const elevDeg = 12 + i * 8.25;
    const pts = new Float32Array(RAY_SAMPLES * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.86 });
    const line = new THREE.Line(geo, mat);
    root.add(line);
    rayMeshes.push({ line, mat, elevDeg, pts });
  }

  const rayPhotons = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.052, 12, 12),
    palette.gold,
    RAY_COUNT,
  );
  root.add(rayPhotons);

  // Sculpted Skip-Zone Annular Ground Ribbon (highlights silent dead zone between Tx & MUF landing!)
  const skipPts = new Float32Array(32 * 3);
  const skipGeo = new THREE.BufferGeometry();
  skipGeo.setAttribute('position', new THREE.BufferAttribute(skipPts, 3));
  const skipLine = new THREE.Line(
    skipGeo,
    new THREE.LineBasicMaterial({ color: 0xea580c }),
  );
  const mufLandingRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.022, 12, 32),
    palette.gold,
  );
  root.add(skipLine, mufLandingRing);

  const dummy = new THREE.Matrix4();
  let lastKey = '';

  return {
    update: (elapsed, _dt, param, mode) => {
      const m = ch11IonoMetrics(param, mode);
      const domeOffset = mode === 0 ? 1.76 : 2.12;
      f2Dome.scale.setScalar((earthR + domeOffset) / (earthR + 1.85));

      if (mode === 0) {
        f2GlassMat.uniforms.uCoreDark.value.setHex(0x14b8a6);
        f2GlassMat.uniforms.uRimDark.value.setHex(0x5eead4);
        f2GlassMat.uniforms.uCoreLight.value.setHex(0x2dd4bf);
        f2GlassMat.uniforms.uRimLight.value.setHex(0x0f766e);
      } else {
        f2GlassMat.uniforms.uCoreDark.value.setHex(0x8b5cf6);
        f2GlassMat.uniforms.uRimDark.value.setHex(0xddd6fe);
        f2GlassMat.uniforms.uCoreLight.value.setHex(0xc4b5fd);
        f2GlassMat.uniforms.uRimLight.value.setHex(0x6d28d9);
      }

      const key = `${param.toFixed(3)}:${mode}`;
      if (key !== lastKey) {
        lastKey = key;
        let nearestLandAngle = 0.88;
        let anyRefracted = false;

        for (const rm of rayMeshes) {
          const escapes = rm.elevDeg > m.maxRefractElevDeg + 0.4;
          const pos = rm.line.geometry.attributes.position as THREE.BufferAttribute;
          const elRad = (rm.elevDeg * Math.PI) / 180;
          // Local tangent/normal frame at Tx on curved Earth
          const tangX = Math.cos(txAngle);
          const tangY = -Math.sin(txAngle);
          const normX = Math.sin(txAngle);
          const normY = Math.cos(txAngle);
          const dirX = tangX * Math.cos(elRad) + normX * Math.sin(elRad);
          const dirY = tangY * Math.cos(elRad) + normY * Math.sin(elRad);

          if (escapes) {
            // Steep ray pierces F2 plasma dome with slight upward refractive bend into space
            rm.mat.color.setHex(0xf97316);
            rm.mat.opacity = 0.72;
            for (let s = 0; s < RAY_SAMPLES; s++) {
              const u = s / (RAY_SAMPLES - 1);
              const bend = 0.14 * Math.sin(u * Math.PI);
              pos.setXYZ(
                s,
                launchOrigin.x + dirX * u * 5.0 + bend * 0.4,
                launchOrigin.y + dirY * u * 5.0,
                0,
              );
            }
          } else {
            anyRefracted = true;
            const isMufCritical = rm.elevDeg > m.maxRefractElevDeg - 9.0;
            rm.mat.color.setHex(isMufCritical ? 0xd97706 : 0x0284c7);
            rm.mat.opacity = isMufCritical ? 0.96 : 0.82;

            const hopSpan = Math.max(
              0.24,
              Math.min(1.06, 0.2 + (1 / Math.max(0.24, Math.tan(elRad))) * 0.27 * (domeOffset / 1.76)),
            );
            const landAngle = txAngle + hopSpan;
            if (landAngle < nearestLandAngle) nearestLandAngle = landAngle;

            const midAngle = txAngle + hopSpan * 0.5;
            const penetration = 0.7 + 0.28 * (rm.elevDeg / Math.max(18, m.maxRefractElevDeg));
            const apexR = earthR + domeOffset * penetration;
            const p1x = Math.sin(midAngle) * apexR;
            const p1y = earthCY + Math.cos(midAngle) * apexR;
            const p2x = Math.sin(landAngle) * earthR;
            const p2y = earthCY + Math.cos(landAngle) * earthR;

            for (let s = 0; s < RAY_SAMPLES; s++) {
              const t = s / (RAY_SAMPLES - 1);
              const inv = 1 - t;
              pos.setXYZ(
                s,
                inv * inv * launchOrigin.x + 2 * inv * t * p1x + t * t * p2x,
                inv * inv * launchOrigin.y + 2 * inv * t * p1y + t * t * p2y,
                0,
              );
            }
          }
          pos.needsUpdate = true;
        }

        const sPos = skipGeo.attributes.position as THREE.BufferAttribute;
        const endAng = anyRefracted ? nearestLandAngle : txAngle + 0.88;
        for (let i = 0; i < 32; i++) {
          const a = txAngle + (i / 31) * (endAng - txAngle);
          sPos.setXYZ(i, Math.sin(a) * (earthR + 0.05), earthCY + Math.cos(a) * (earthR + 0.05), 0.03);
        }
        sPos.needsUpdate = true;

        mufLandingRing.visible = anyRefracted && m.skipKm > 10;
        mufLandingRing.position.set(
          Math.sin(nearestLandAngle) * (earthR + 0.04),
          earthCY + Math.cos(nearestLandAngle) * (earthR + 0.04),
          0,
        );
        mufLandingRing.rotation.set(Math.PI / 2, 0, -nearestLandAngle);
      }

      // Animate synchronized HF wave-packet photons racing along all 9 trajectories!
      for (let i = 0; i < RAY_COUNT; i++) {
        const u = (elapsed * 0.42 + i * 0.035) % 1;
        const fIdx = u * (RAY_SAMPLES - 1);
        const i0 = Math.min(RAY_SAMPLES - 2, Math.floor(fIdx));
        const frac = fIdx - i0;
        const arr = rayMeshes[i].pts;
        const x = arr[i0 * 3] * (1 - frac) + arr[(i0 + 1) * 3] * frac;
        const y = arr[i0 * 3 + 1] * (1 - frac) + arr[(i0 + 1) * 3 + 1] * frac;
        dummy.makeTranslation(x, y, 0);
        rayPhotons.setMatrixAt(i, dummy);
      }
      rayPhotons.instanceMatrix.needsUpdate = true;
    },
  };
};

/* ============================================================================
 * 12. CHAPTER 12 — Urban Multipath Rayleigh Fading & Phase-Encoded RIS Metasurface
 *     Blown-Glass City Canyon + High-Res Doppler Standing Wave + Holographic RIS
 * ========================================================================== */
export const buildCh12Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-1.86, 6.2));
  const root = new THREE.Group();
  root.position.y = -1.76;
  scene.add(root);

  // 1. High-Resolution Smooth 3D Rayleigh Standing-Wave Interference Field (44 x 34)
  const GX = 44;
  const GZ = 34;
  const fieldGeo = new THREE.PlaneGeometry(6.9, 5.3, GX, GZ);
  fieldGeo.rotateX(-Math.PI / 2);
  const fCount = fieldGeo.attributes.position.count;
  fieldGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(fCount * 3), 3));
  const fieldMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.68,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.45,
    side: THREE.DoubleSide,
  });
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.position.y = 0.18;
  root.add(fieldMesh);

  // 2. Sculptural Blown-Glass Architectural City Canyon Towers + Brass Roofline Frames
  const bldgGlassMat = createBlownGlassMaterial({
    coreColor: 0x334155,
    rimColor: 0x93c5fd,
    lightCoreColor: 0xcbd5e1,
    lightRimColor: 0x334155,
    opacity: 0.42,
    rimPower: 1.95,
  });
  const bldgs: [number, number, number, number, number][] = [
    [-0.22, 0.22, 1.32, 2.38, 1.32], // Central NLOS blocker skyscraper
    [-2.38, -1.52, 0.98, 1.88, 0.98],
    [2.12, -1.55, 1.18, 2.16, 1.1],
    [-2.08, 1.65, 1.02, 1.54, 0.94],
    [0.58, -1.86, 0.94, 1.72, 0.88],
  ];
  for (const [bx, bz, bw, bh, bd] of bldgs) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgGlassMat);
    tower.position.set(bx, bh / 2, bz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.03, 0.04, bd + 0.03), palette.titanium);
    cap.position.set(bx, bh + 0.02, bz);
    root.add(tower, cap);
  }

  // 3. 5G Macro Base Station Mast (Left) & Shadowed Mobile Receiver Crystal (Right-Front)
  const bsPos = new THREE.Vector3(-2.62, 1.98, 0.35);
  const bsMast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 1.96, 14), palette.titanium);
  bsMast.position.set(bsPos.x, 0.98, bsPos.z);
  const bsSector = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.22), palette.gold);
  bsSector.position.copy(bsPos);
  const bsGlow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), palette.cyanGlow);
  bsGlow.position.copy(bsPos).add(new THREE.Vector3(0.09, 0, 0));
  root.add(bsMast, bsSector, bsGlow);

  const rxPos = new THREE.Vector3(2.35, 0.62, 0.96);
  const rxGroup = new THREE.Group();
  rxGroup.position.copy(rxPos);
  const rxOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 1), palette.emeraldGlow);
  const rxHalo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.016, 10, 36), palette.gold);
  rxHalo.rotation.x = Math.PI / 2;
  rxGroup.add(rxOrb, rxHalo);
  root.add(rxGroup);

  // 4. Phase-Gradient Reconfigurable Intelligent Surface (RIS 8x4 = 32 Individually Coded Cells!)
  const risPos = new THREE.Vector3(1.52, 1.48, -1.0);
  const risGroup = new THREE.Group();
  risGroup.position.copy(risPos);
  risGroup.rotation.y = -0.38;
  const risFrame = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.88, 0.07), palette.obsidian);
  const risBezel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.94, 0.04), palette.gold);
  risBezel.position.z = -0.02;
  risGroup.add(risBezel, risFrame);

  const RIS_COLS = 8;
  const RIS_ROWS = 4;
  const risCells = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.13, 0.16, 0.045),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.72 }),
    RIS_COLS * RIS_ROWS,
  );
  const dummy = new THREE.Matrix4();
  let ri = 0;
  for (let r = 0; r < RIS_ROWS; r++) {
    for (let c = 0; c < RIS_COLS; c++) {
      dummy.makeTranslation(-0.525 + c * 0.15, -0.27 + r * 0.18, 0.04);
      risCells.setMatrixAt(ri++, dummy);
    }
  }
  risCells.instanceMatrix.needsUpdate = true;
  risGroup.add(risCells);
  root.add(risGroup);

  // 5. Chaotic Multipath Scattered Trajectories + Gliding Scatter Beads
  const scatterPaths: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([bsPos, new THREE.Vector3(-0.9, 1.25, 0.22), new THREE.Vector3(-1.55, 0.92, 1.28), rxPos], false, 'catmullrom', 0.04),
    new THREE.CatmullRomCurve3([bsPos, new THREE.Vector3(0.55, 1.12, -1.38), rxPos], false, 'catmullrom', 0.04),
    new THREE.CatmullRomCurve3([bsPos, new THREE.Vector3(-0.22, 2.44, 0.22), rxPos], false, 'catmullrom', 0.04),
    new THREE.CatmullRomCurve3([bsPos, new THREE.Vector3(-1.95, 1.15, -1.02), new THREE.Vector3(0.25, 0.85, -1.35), rxPos], false, 'catmullrom', 0.04),
  ];
  for (const curve of scatterPaths) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.46 }),
    );
    root.add(line);
  }
  const scatterBeads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    palette.cyanGlow,
    scatterPaths.length,
  );
  root.add(scatterBeads);

  // 6. Coherent Blown-Glass RIS Anomalous Reflection Cones & Photon Stream (BS -> RIS -> Shadowed Rx)
  const risBeamGroup = new THREE.Group();
  const risGlassMat = createBlownGlassMaterial({
    coreColor: 0xf59e0b,
    rimColor: 0xfef08a,
    lightCoreColor: 0xfbbf24,
    lightRimColor: 0xb45309,
    opacity: 0.46,
    rimPower: 1.7,
    pulseSpeed: 2.8,
  });

  // Incident collimated tube BS -> RIS + Focused blown-glass cone RIS -> Rx!
  const incLen = bsPos.distanceTo(risPos);
  const incCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.06, incLen, 24, 1, true),
    risGlassMat,
  );
  incCone.position.copy(bsPos).lerp(risPos, 0.5);
  incCone.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3().subVectors(risPos, bsPos).normalize(),
  );

  const reflLen = risPos.distanceTo(rxPos);
  const reflCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.28, reflLen, 24, 1, true),
    risGlassMat,
  );
  reflCone.position.copy(risPos).lerp(rxPos, 0.5);
  reflCone.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3().subVectors(rxPos, risPos).normalize(),
  );

  const risPhotons: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), palette.amberGlow);
    risBeamGroup.add(p);
    risPhotons.push(p);
  }
  risBeamGroup.add(incCone, reflCone);
  root.add(risBeamGroup);

  const cDeepDark = new THREE.Color(0x1e1b4b);
  const cMidDark = new THREE.Color(0x0ea5e9);
  const cPeakDark = new THREE.Color(0xfde68a);

  const cDeepLight = new THREE.Color(0xc7d2fe);
  const cMidLight = new THREE.Color(0x2563eb);
  const cPeakLight = new THREE.Color(0xd97706);

  const cTmp = new THREE.Color();
  const tmpPt = new THREE.Vector3();

  return {
    update: (elapsed, _dt, param, mode, isLight) => {
      const m = ch12ChannelMetrics(param, mode);
      const dopplerRate = 0.55 + (param / 120) * 2.85;

      risBeamGroup.visible = m.isRis;
      risGroup.scale.setScalar(m.isRis ? 1.06 : 0.82);

      // Animate RIS unit-cell anomalous reflection phase gradient!
      let cellIdx = 0;
      for (let r = 0; r < RIS_ROWS; r++) {
        for (let c = 0; c < RIS_COLS; c++) {
          if (m.isRis) {
            const ph = elapsed * 3.8 - c * 0.65 - r * 0.28;
            const norm = 0.5 + 0.5 * Math.sin(ph);
            cTmp.setHSL(0.11 + norm * 0.06, 0.92, 0.45 + norm * 0.28);
          } else {
            cTmp.setHex(0x475569);
          }
          risCells.setColorAt(cellIdx++, cTmp);
        }
      }
      if (risCells.instanceColor) risCells.instanceColor.needsUpdate = true;

      // Animate smooth 3D Rayleigh multipath standing-wave interference terrain
      const posAttr = fieldGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = fieldGeo.attributes.color as THREE.BufferAttribute;
      const cD = isLight ? cDeepLight : cDeepDark;
      const cM = isLight ? cMidLight : cMidDark;
      const cP = isLight ? cPeakLight : cPeakDark;

      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const w1 = Math.sin(x * 1.65 + elapsed * dopplerRate);
        const w2 = Math.cos(z * 1.95 - elapsed * dopplerRate * 0.82);
        const w3 = Math.sin((x + z) * 1.28 + elapsed * dopplerRate * 0.58);
        const w4 = Math.cos((x - z) * 1.42 - elapsed * dopplerRate * 0.45);
        let amp = Math.abs(w1 + w2 + w3 + w4) * 0.28;

        if (m.isRis) {
          const dRx = Math.hypot(x - rxPos.x, z - rxPos.z);
          amp = Math.min(1, amp * 0.6 + 0.62 * Math.exp(-dRx * dRx * 0.42));
        }

        posAttr.setY(i, amp * 0.54);
        if (amp < 0.48) cTmp.copy(cD).lerp(cM, amp / 0.48);
        else cTmp.copy(cM).lerp(cP, Math.min(1, (amp - 0.48) / 0.52));
        colAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      fieldGeo.computeVertexNormals();

      // Gliding scattered multipath beads
      for (let i = 0; i < scatterPaths.length; i++) {
        const u = (elapsed * (0.42 + i * 0.06) + i * 0.25) % 1;
        scatterPaths[i].getPoint(u, tmpPt);
        dummy.makeTranslation(tmpPt.x, tmpPt.y, tmpPt.z);
        scatterBeads.setMatrixAt(i, dummy);
      }
      scatterBeads.instanceMatrix.needsUpdate = true;

      // Coherent photon stream BS -> RIS -> Shadowed Rx
      if (m.isRis) {
        for (let i = 0; i < risPhotons.length; i++) {
          const u = (elapsed * 0.58 + i / risPhotons.length) % 1;
          if (u < 0.5) risPhotons[i].position.lerpVectors(bsPos, risPos, u * 2);
          else risPhotons[i].position.lerpVectors(risPos, rxPos, (u - 0.5) * 2);
        }
        rxGroup.scale.setScalar(1.12 + Math.sin(elapsed * 4.2) * 0.08);
        rxHalo.rotation.z = elapsed * 1.8;
      } else {
        rxGroup.scale.setScalar(0.76 + Math.abs(Math.sin(elapsed * dopplerRate * 1.8)) * 0.24);
      }
    },
  };
};
