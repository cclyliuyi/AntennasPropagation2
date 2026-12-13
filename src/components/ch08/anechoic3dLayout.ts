/**
 * Pure geometry, kinematics, and instancing math for the 3D Virtual Microwave
 * Anechoic Chamber in Chapter 8 §8.4 (Far-Field & Planar Near-Field systems).
 * Decoupled from WebGL/DOM so all spatial invariants are unit-tested in Node.
 */

export interface ChamberDimensions {
  width: number;  // X span (propagation axis)
  height: number; // Y span (vertical)
  depth: number;  // Z span (horizontal cross-range)
}

export const CHAMBER_DIMS: ChamberDimensions = {
  width: 12.4,
  height: 5.2,
  depth: 6.4,
};

export interface AbsorberInstanceSpec {
  x: number;
  y: number;
  z: number;
  /** Euler rotation [rx, ry, rz] pointing pyramid apex inward toward chamber center. */
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleY: number;
  /** Normalized tint variation in [-1, 1] for subtle realistic foam shading. */
  tintOffset: number;
}

export interface FarField3DLayout {
  txX: number;
  autX: number;
  centerY: number;
  quietZoneRadius: number;
  /** 0 = flat plane wave (CATR or deep far-field), 1 = strong spherical curvature. */
  waveCurvature: number;
  isNearDistorted: boolean;
  /** Specular bounce point on the rear-upper absorber surface. */
  bouncePoint: [number, number, number];
  /** Visual opacity [0.12..0.95] of the wall reflection ray based on reflDb. */
  reflectionOpacity: number;
  /** Glare factor [0..1] modulating absorber sheen when reflectivity worsens. */
  absorberGlare: number;
}

export interface NearField3DLayout {
  autX: number;
  scanX: number;
  centerY: number;
  autHalfSize: number;
  scanHalfSize: number;
  probeX: number;
  probeY: number;
  probeZ: number;
  /** Half-size of the valid-angle frustum cross-section at the far projection plane. */
  frustumEndX: number;
  frustumEndHalfSize: number;
}

export interface CameraPreset3D {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const FAR_FIELD_CAMERA_PRESETS: readonly CameraPreset3D[] = [
  {
    id: 'iso',
    label: '立体总览',
    position: [0.9, 3.55, 9.7],
    target: [0.1, -0.35, -0.15],
  },
  {
    id: 'top',
    label: '俯视测距',
    position: [0.1, 9.8, 2.3],
    target: [0.1, -0.1, -0.2],
  },
  {
    id: 'aut',
    label: '转台特写',
    position: [0.95, 1.45, 4.75],
    target: [3.45, -0.42, 0.0],
  },
  {
    id: 'tx',
    label: '极化视角',
    position: [-1.0, 1.65, 4.2],
    target: [-3.5, 0.1, 0.0],
  },
];

export const NEAR_FIELD_CAMERA_PRESETS: readonly CameraPreset3D[] = [
  {
    id: 'iso',
    label: '立体总览',
    position: [1.9, 3.45, 9.3],
    target: [-0.2, -0.35, -0.1],
  },
  {
    id: 'side',
    label: '侧面距角',
    position: [0.0, 0.65, 9.8],
    target: [-0.2, -0.15, 0.0],
  },
  {
    id: 'probe',
    label: '探头特写',
    position: [2.8, 1.6, 4.5],
    target: [0.6, 0.1, 0.0],
  },
  {
    id: 'front',
    label: '扫描正面',
    position: [5.4, 1.85, 3.6],
    target: [-0.9, 0.05, 0.0],
  },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Compute normalized 3D coordinates and wave optics visualization metrics for
 * the Far-Field / CATR anechoic chamber.
 */
export function computeFarField3DLayout(params: {
  rangeM: number;
  ffDistM: number;
  daM: number;
  reflDb: number;
  catrMode: boolean;
}): FarField3DLayout {
  const { rangeM, ffDistM, daM, reflDb, catrMode } = params;
  const safeFf = Math.max(ffDistM, 0.05);
  const ratio = rangeM / safeFf;
  const isNearDistorted = !catrMode && rangeM < safeFf * 0.99;

  // Map physical separation dynamically slightly while keeping both fixtures well inside the chamber
  const logSpan = clamp((Math.log10(Math.max(0.5, rangeM)) - Math.log10(0.5)) / (Math.log10(150) - Math.log10(0.5)), 0, 1);
  const txX = catrMode ? -3.95 : -2.65 - logSpan * 1.45;
  const autX = 3.45;
  const centerY = 0.25;

  const quietZoneRadius = clamp(0.88 + (daM - 0.1) * 0.48, 0.85, 1.48);

  // Spherical wavefront bowing: near-zero in CATR or deep far-field, prominent when R < Rff
  const waveCurvature = catrMode
    ? 0.04
    : clamp(0.12 + (1 / Math.max(ratio, 0.16)) * 0.28, 0.08, 1.0);

  const midX = (txX + autX) * 0.5;
  const bouncePoint: [number, number, number] = [midX, centerY + 1.65, -CHAMBER_DIMS.depth * 0.42];
  const reflectionOpacity = clamp((reflDb + 82) / 56, 0.12, 0.95);
  const absorberGlare = clamp((reflDb + 75) / 55, 0, 1);

  return {
    txX,
    autX,
    centerY,
    quietZoneRadius,
    waveCurvature,
    isNearDistorted,
    bouncePoint,
    reflectionOpacity,
    absorberGlare,
  };
}

/**
 * Compute 3D positions for stationary AUT, XY gantry scan plane, OEWG probe tip,
 * and valid-angle frustum in the Planar Near-Field anechoic chamber.
 */
export function computeNearField3DLayout(params: {
  daLambda: number;
  probeDistLambda: number;
  scanLambda: number;
  probeNormX: number; // [-1, 1] along horizontal Z of scan plane
  probeNormY: number; // [-1, 1] along vertical Y of scan plane (+1 = top or bottom depending on gantry)
}): NearField3DLayout {
  const { daLambda, probeDistLambda, scanLambda, probeNormX, probeNormY } = params;
  const autX = -2.85;
  const centerY = 0.25;

  const gap3D = 1.45 + clamp((probeDistLambda - 2) / 6, 0, 1) * 2.55;
  const scanX = autX + gap3D;

  const autHalfSize = clamp(0.55 + ((daLambda - 4) / 8) * 0.58, 0.52, 1.15);
  const scanHalfSize = clamp(0.95 + ((scanLambda - 8) / 20) * 0.95, 0.92, 1.92);

  // Probe moves on the Y-Z plane located at scanX
  const safeNormX = clamp(probeNormX, -1, 1);
  const safeNormY = clamp(probeNormY, -1, 1);
  const probeZ = safeNormX * (scanHalfSize - 0.14);
  const probeY = centerY - safeNormY * (scanHalfSize - 0.14);
  const probeX = scanX;

  const frustumExtend = 1.85;
  const slope = Math.max(0.05, (scanHalfSize - autHalfSize) / Math.max(gap3D, 0.5));
  const frustumEndX = scanX + frustumExtend;
  const frustumEndHalfSize = clamp(scanHalfSize + frustumExtend * slope, scanHalfSize, 2.35);

  return {
    autX,
    scanX,
    centerY,
    autHalfSize,
    scanHalfSize,
    probeX,
    probeY,
    probeZ,
    frustumEndX,
    frustumEndHalfSize,
  };
}

/**
 * Deterministic generator for pyramidal carbon-loaded polyurethane absorber wedges
 * lining the cutaway 3D chamber interior:
 *   - Rear wall (-Z): tips point +Z
 *   - Left wall (-X): tips point +X
 *   - Right wall (+X): tips point -X
 *   - Floor (-Y): tips point +Y (with clean clearance islands around pedestals/gantry)
 *   - Upper cornice strip (+Y rear half): tips point -Y so top-front stays open for orbiting!
 */
export function generateAbsorberPyramidInstances(
  dims: ChamberDimensions = CHAMBER_DIMS,
  pitch = 0.62,
): AbsorberInstanceSpec[] {
  const instances: AbsorberInstanceSpec[] = [];
  const halfW = dims.width * 0.5;
  const halfH = dims.height * 0.5;
  const halfD = dims.depth * 0.5;
  const wallInset = 0.24;

  let seed = 42084;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const makeVar = () => ({
    scaleY: 0.92 + nextRand() * 0.16,
    tintOffset: (nextRand() - 0.5) * 2,
  });

  const nx = Math.max(4, Math.floor((dims.width - 0.4) / pitch));
  const ny = Math.max(3, Math.floor((dims.height - 0.4) / pitch));
  const nz = Math.max(3, Math.floor((dims.depth - 0.4) / pitch));

  // 1. Rear wall (-Z), pointing +Z (cone default apex is +Y => rotateX +PI/2)
  for (let ix = 0; ix < nx; ix++) {
    const x = -halfW + 0.52 + (ix + 0.5) * ((dims.width - 1.04) / nx);
    for (let iy = 0; iy < ny; iy++) {
      const y = -halfH + 0.48 + (iy + 0.5) * ((dims.height - 0.96) / ny);
      const v = makeVar();
      instances.push({
        x,
        y,
        z: -halfD + wallInset,
        rotX: Math.PI / 2,
        rotY: 0,
        rotZ: 0,
        scaleY: v.scaleY,
        tintOffset: v.tintOffset,
      });
    }
  }

  // 2. Left wall (-X), pointing +X (rotateZ -PI/2)
  for (let iz = 0; iz < nz; iz++) {
    const z = -halfD + 0.52 + (iz + 0.5) * ((dims.depth - 1.04) / nz);
    for (let iy = 0; iy < ny; iy++) {
      const y = -halfH + 0.48 + (iy + 0.5) * ((dims.height - 0.96) / ny);
      const v = makeVar();
      instances.push({
        x: -halfW + wallInset,
        y,
        z,
        rotX: 0,
        rotY: 0,
        rotZ: -Math.PI / 2,
        scaleY: v.scaleY,
        tintOffset: v.tintOffset,
      });
    }
  }

  // 3. Right wall (+X), pointing -X (rotateZ +PI/2)
  for (let iz = 0; iz < nz; iz++) {
    const z = -halfD + 0.52 + (iz + 0.5) * ((dims.depth - 1.04) / nz);
    for (let iy = 0; iy < ny; iy++) {
      const y = -halfH + 0.48 + (iy + 0.5) * ((dims.height - 0.96) / ny);
      const v = makeVar();
      instances.push({
        x: halfW - wallInset,
        y,
        z,
        rotX: 0,
        rotY: 0,
        rotZ: Math.PI / 2,
        scaleY: v.scaleY,
        tintOffset: v.tintOffset,
      });
    }
  }

  // 4. Floor (-Y), pointing +Y (leave clean raised walkway corridor along Z in [-1.05, 1.05] so pedestals & tracks sit flush)
  for (let ix = 0; ix < nx; ix++) {
    const x = -halfW + 0.52 + (ix + 0.5) * ((dims.width - 1.04) / nx);
    for (let iz = 0; iz < nz; iz++) {
      const z = -halfD + 0.52 + (iz + 0.5) * ((dims.depth - 1.04) / nz);
      if (Math.abs(z) < 1.15 && x > -4.6 && x < 4.6) continue; // Equipment deck clearance
      const v = makeVar();
      instances.push({
        x,
        y: -halfH + wallInset,
        z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleY: v.scaleY * 0.88,
        tintOffset: v.tintOffset,
      });
    }
  }

  // 5. Rear-half ceiling absorber canopy (+Y, pointing -Y) for authentic enclosure depth without blocking top-down view
  const rearCeilingRows = Math.max(2, Math.floor(nz * 0.42));
  for (let ix = 0; ix < nx; ix++) {
    const x = -halfW + 0.52 + (ix + 0.5) * ((dims.width - 1.04) / nx);
    for (let iz = 0; iz < rearCeilingRows; iz++) {
      const z = -halfD + 0.52 + (iz + 0.5) * ((dims.depth - 1.04) / nz);
      const v = makeVar();
      instances.push({
        x,
        y: halfH - wallInset,
        z,
        rotX: Math.PI,
        rotY: 0,
        rotZ: 0,
        scaleY: v.scaleY * 0.85,
        tintOffset: v.tintOffset,
      });
    }
  }

  return instances;
}
