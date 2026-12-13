/**
 * Pure physics, 3D radiation pattern math, and cinematic choreography for
 * Chapter 1's Multi-Scale Antenna Workbench ("跨频段天线尺度谱").
 *
 * Zero DOM/Three.js dependencies so all radiation equations, beamwidths,
 * sidelobe physics, and camera orbit trajectories are unit-tested with node:test.
 */

export type Ch01AntennaId = 'am-tower' | 'vhf-dipole' | 'uhf-patch' | 'mmwave-aip';

export type Ch01ViewPreset = 'cinema' | 'front' | 'oblique' | 'top';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraOrbitPose {
  /** Azimuth in degrees (0 = +Z front view, + = right side, - = left side) */
  azimuthDeg: number;
  /** Elevation in degrees above horizontal workbench plane */
  elevationDeg: number;
  /** Distance from look target in scene units */
  distance: number;
  /** Orbit look-at target in scene coordinates */
  target: Vec3Tuple;
}

export interface Ch01AntennaSpec {
  id: Ch01AntennaId;
  order: number;
  shortLabel: string;
  nameZh: string;
  nameEn: string;
  frequencyLabel: string;
  wavelengthLabel: string;
  physicalSizeLabel: string;
  electricalScaleLabel: string;
  patternTitle: string;
  patternSummary: string;
  gainLabel: string;
  beamwidthLabel: string;
  /** Phase center in 3D workbench coordinates (y = 0 is desk surface) */
  phaseCenter: Vec3Tuple;
  /** Visual radius scaling for the 3D volumetric radiation lobe */
  lobeRadius: number;
  /** Primary boresight / axis indicator direction */
  boresight: Vec3Tuple;
  /** Whether the pattern points primarily along +Z (screen normal), requiring oblique view */
  facesFrontNormal: boolean;
  /** Signature oblique camera pose that clearly reveals the 3D volumetric shape */
  focusCamera: CameraOrbitPose;
  /** Secondary sweep end azimuth (deg) during the cinematic beat */
  sweepDeltaAzimuthDeg: number;
  /** Accent hex color for UI indicators */
  accentHex: string;
}

export const CH01_CINEMA_DURATION_SEC = 9.2;

/**
 * Dipole horizontal rod orientation unit vector (slight 18° desk angle matching the Ch01 plate).
 */
export const VHF_DIPOLE_YAW_RAD = (18 * Math.PI) / 180;
export const VHF_DIPOLE_AXIS: Vec3Tuple = {
  x: Math.cos(VHF_DIPOLE_YAW_RAD),
  y: 0,
  z: -Math.sin(VHF_DIPOLE_YAW_RAD),
};

export const CH01_ANTENNA_SPECS: readonly Ch01AntennaSpec[] = [
  {
    id: 'am-tower',
    order: 1,
    shortLabel: 'AM 铁塔',
    nameZh: '中波 AM 广播铁塔单极子',
    nameEn: 'MF Quarter-Wave Monopole Tower',
    frequencyLabel: '≈ 1 MHz',
    wavelengthLabel: 'λ ≈ 300 m',
    physicalSizeLabel: '塔高 ≈ 75 m',
    electricalScaleLabel: 'L ≈ λ/4',
    patternTitle: '贴地半球环形（半甜甜圈）',
    patternSummary: '大地构成镜像面，能量贴近地平面 360° 全向辐射，塔顶正上方存在零点。',
    gainLabel: '≈ 5.15 dBi',
    beamwidthLabel: '水平 360° · 仰角主瓣贴地',
    phaseCenter: { x: -0.38, y: 0.22, z: -3.75 },
    lobeRadius: 1.48,
    boresight: { x: 0, y: 1, z: 0 },
    facesFrontNormal: false,
    focusCamera: {
      azimuthDeg: 24,
      elevationDeg: 15,
      distance: 7.6,
      target: { x: -0.25, y: 0.85, z: -1.55 },
    },
    sweepDeltaAzimuthDeg: -22,
    accentHex: '#c84b28',
  },
  {
    id: 'vhf-dipole',
    order: 2,
    shortLabel: 'VHF 偶极子',
    nameZh: 'VHF 铜管对称半波偶极子',
    nameEn: 'VHF Half-Wave Dipole',
    frequencyLabel: '≈ 300 MHz',
    wavelengthLabel: 'λ ≈ 1.0 m',
    physicalSizeLabel: '全长 ≈ 48 cm',
    electricalScaleLabel: 'L ≈ λ/2',
    patternTitle: '绕振子轴的立体甜甜圈',
    patternSummary: '垂直于铜管振子的赤道面全向等强辐射，沿两臂金属棒轴线方向形成深零点。',
    gainLabel: '≈ 2.15 dBi',
    beamwidthLabel: 'E 面 78° · H 面 360°',
    phaseCenter: { x: -1.85, y: 0.38, z: 0.28 },
    lobeRadius: 1.02,
    boresight: VHF_DIPOLE_AXIS,
    facesFrontNormal: false,
    focusCamera: {
      azimuthDeg: -38,
      elevationDeg: 26,
      distance: 4.55,
      target: { x: -1.78, y: 0.24, z: 0.25 },
    },
    sweepDeltaAzimuthDeg: 28,
    accentHex: '#0f766e',
  },
  {
    id: 'uhf-patch',
    order: 3,
    shortLabel: '3.5 GHz 贴片',
    nameZh: '3.5 GHz 微带贴片天线',
    nameEn: '3.5 GHz Microstrip Patch',
    frequencyLabel: '3.5 GHz',
    wavelengthLabel: 'λ ≈ 8.6 cm',
    physicalSizeLabel: '贴片边长 ≈ 2.6 cm',
    electricalScaleLabel: 'L ≈ λg/2',
    patternTitle: '法向半球宽主瓣（正面朝外）',
    patternSummary: '背面金属地板屏蔽后向辐射，能量集中沿贴片法向（+Z）向前凸出形成单侧半球瓣；需侧转视角方见立体厚度。',
    gainLabel: '≈ 6.5 dBi',
    beamwidthLabel: 'HPBW ≈ 72°',
    phaseCenter: { x: 0.42, y: 0.56, z: 0.14 },
    lobeRadius: 1.18,
    boresight: { x: 0, y: 0, z: 1 },
    facesFrontNormal: true,
    focusCamera: {
      azimuthDeg: 54,
      elevationDeg: 24,
      distance: 4.3,
      target: { x: 0.42, y: 0.34, z: 0.46 },
    },
    sweepDeltaAzimuthDeg: -26,
    accentHex: '#b8541c',
  },
  {
    id: 'mmwave-aip',
    order: 4,
    shortLabel: '毫米波 AiP',
    nameZh: '28/77 GHz 毫米波 4×4 封装阵列',
    nameEn: '28/77 GHz 4×4 AiP Array',
    frequencyLabel: '28 / 77 GHz',
    wavelengthLabel: 'λ ≈ 10.7 / 3.9 mm',
    physicalSizeLabel: '模组 ≈ 10 × 10 mm',
    electricalScaleLabel: '4×4 · d = λ/2',
    patternTitle: '高增益细铅笔主瓣 + 立体旁瓣花冠',
    patternSummary: '16 单元毫米波芯片同相叠加，沿晶片法向（+Z）射出锐利窄波束并伴随对称立体旁瓣；侧视可见完整波束纵深。',
    gainLabel: '≈ 14.5 dBi',
    beamwidthLabel: 'HPBW ≈ 26° · SLL −13 dB',
    phaseCenter: { x: 1.92, y: 0.46, z: 0.42 },
    lobeRadius: 1.38,
    boresight: { x: 0, y: 0, z: 1 },
    facesFrontNormal: true,
    focusCamera: {
      azimuthDeg: -54,
      elevationDeg: 25,
      distance: 4.4,
      target: { x: 1.92, y: 0.22, z: 0.72 },
    },
    sweepDeltaAzimuthDeg: 24,
    accentHex: '#c27a12',
  },
] as const;

export const CH01_ANTENNA_MAP: Record<Ch01AntennaId, Ch01AntennaSpec> = {
  'am-tower': CH01_ANTENNA_SPECS[0],
  'vhf-dipole': CH01_ANTENNA_SPECS[1],
  'uhf-patch': CH01_ANTENNA_SPECS[2],
  'mmwave-aip': CH01_ANTENNA_SPECS[3],
};

export const CH01_VIEW_PRESETS: Record<Exclude<Ch01ViewPreset, 'cinema'>, CameraOrbitPose> = {
  front: {
    azimuthDeg: 6,
    elevationDeg: 17,
    distance: 7.4,
    target: { x: 0.08, y: 0.36, z: -0.15 },
  },
  oblique: {
    azimuthDeg: 40,
    elevationDeg: 24,
    distance: 7.2,
    target: { x: 0.22, y: 0.34, z: 0.05 },
  },
  top: {
    azimuthDeg: 14,
    elevationDeg: 58,
    distance: 7.8,
    target: { x: 0.1, y: 0.24, z: -0.1 },
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Normalized 4-element uniform linear array factor |sin(N*psi/2) / (N*sin(psi/2))| for N = 4.
 */
export function evaluateUla4Factor(psi: number): number {
  const half = 0.5 * psi;
  const denom = Math.sin(half);
  if (Math.abs(denom) < 1e-6) {
    return 1.0;
  }
  return clamp(Math.abs(Math.sin(2.0 * psi) / (4.0 * denom)), 0, 1);
}

/**
 * Evaluates the normalized far-field electric-field magnitude F(θ, φ) ∈ [0, 1]
 * for any 3D unit direction (dx, dy, dz) in world coordinates.
 */
export function evaluateAntennaGain3D(
  id: Ch01AntennaId,
  dx: number,
  dy: number,
  dz: number,
): number {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-8) return 0;
  const nx = dx / len;
  const ny = dy / len;
  const nz = dz / len;

  switch (id) {
    case 'am-tower': {
      // Quarter-wave vertical monopole over perfect ground plane (y >= 0).
      if (ny < 0) return 0;
      const cosTheta = clamp(ny, 0, 1);
      const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
      if (sinTheta < 1e-4) return 0; // zenith null
      const f = Math.abs(Math.cos((Math.PI * 0.5) * cosTheta) / sinTheta);
      return clamp(f, 0, 1);
    }

    case 'vhf-dipole': {
      // Half-wave dipole centered on horizontal rod axis VHF_DIPOLE_AXIS.
      const cosAlpha = clamp(
        nx * VHF_DIPOLE_AXIS.x + ny * VHF_DIPOLE_AXIS.y + nz * VHF_DIPOLE_AXIS.z,
        -1,
        1,
      );
      const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
      if (sinAlpha < 1e-4) return 0; // axial nulls along both copper arms
      const f = Math.abs(Math.cos((Math.PI * 0.5) * cosAlpha) / sinAlpha);
      return clamp(f, 0, 1);
    }

    case 'uhf-patch': {
      // Broadside rectangular microstrip patch over ground plane facing +Z.
      if (nz <= 0) return 0;
      // Subtle E-plane (Y) vs H-plane (X) cavity radiation width difference
      const broadside = Math.pow(nz, 1.38);
      const planeFactor = 0.92 + 0.08 * (1 - ny * ny);
      return clamp(broadside * planeFactor, 0, 1);
    }

    case 'mmwave-aip': {
      // 4×4 Uniform Planar Array (d = λ/2) of patch elements facing +Z.
      if (nz <= 0) return 0;
      const psiX = Math.PI * nx;
      const psiY = Math.PI * ny;
      const afX = evaluateUla4Factor(psiX);
      const afY = evaluateUla4Factor(psiY);
      const elementPattern = Math.pow(nz, 0.72);
      return clamp(afX * afY * elementPattern, 0, 1);
    }
  }
}

/**
 * Converts physical linear field gain [0, 1] into visual radial amplitude for 3D mesh
 * rendering. Preserves strict monotonicity while making -13 dB mmWave sidelobes clearly
 * visible in 3D space.
 */
export function gainToVisualRadius(id: Ch01AntennaId, physicalGain: number): number {
  const g = clamp(physicalGain, 0, 1);
  if (g <= 1e-5) return 0;
  if (id === 'mmwave-aip') {
    // Gentle root compression lifts 0.22 first sidelobes to ~0.37 radius so the 3D sidelobe petals read crisply
    return Math.pow(g, 0.66);
  }
  return g;
}

/**
 * Editorial scientific color ramp for 3D radiation pattern vertices:
 * Deep pine-teal (low) → vibrant teal-emerald (mid) → warm copper-orange (high) → sunlit amber-gold (peak).
 */
export function gainToHeatmapRgb(normGain: number): [number, number, number] {
  const t = clamp(normGain, 0, 1);
  // High-contrast daylight-calibrated scientific ramp: deep teal-sapphire -> vivid emerald -> fiery vermilion-copper -> rich sunlit amber
  const stops: ReadonlyArray<[number, number, number, number]> = [
    [0.0, 0.04, 0.26, 0.36],   // deep marine-pine
    [0.32, 0.05, 0.52, 0.54],  // rich cerulean-teal (sidelobes)
    [0.64, 0.85, 0.33, 0.10],  // vibrant vermilion-copper
    [1.0, 0.96, 0.56, 0.11],   // rich luminous amber-orange peak
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, r0, g0, b0] = stops[i];
    const [t1, r1, g1, b1] = stops[i + 1];
    if (t <= t1) {
      const f = (t - t0) / Math.max(t1 - t0, 1e-6);
      return [lerp(r0, r1, f), lerp(g0, g1, f), lerp(b0, b1, f)];
    }
  }
  return [0.96, 0.56, 0.11];
}

export interface CinemaBeatState {
  /** Normalized loop progress [0, 1) across the 9.2s cycle */
  cycleProgress: number;
  /** Currently spotlighted antenna ID */
  activeId: Ch01AntennaId;
  /** Index 0..3 */
  activeIndex: number;
  /** Per-antenna bloom weights in [0, 1] */
  bloomWeights: Record<Ch01AntennaId, number>;
  /** Smoothly interpolated orbital camera pose */
  camera: CameraOrbitPose;
  /** Wavefront propagation phase [0, 1) */
  wavePhase: number;
}

/**
 * Computes the continuous 9.2-second cinematic reel state.
 * Smoothly cycles through all 4 antennas (~2.3s per beat), orbiting the camera to
 * oblique angles so broadside (+Z) lobes are clearly seen protruding in 3D space.
 */
export function evaluateCinemaState(
  elapsedSec: number,
  durationSec: number = CH01_CINEMA_DURATION_SEC,
): CinemaBeatState {
  const safeDuration = Math.max(durationSec, 1);
  const wrapped = ((elapsedSec % safeDuration) + safeDuration) % safeDuration;
  const cycleProgress = wrapped / safeDuration;
  const count = CH01_ANTENNA_SPECS.length;
  const scaled = cycleProgress * count;
  const activeIndex = Math.floor(scaled) % count;
  const nextIndex = (activeIndex + 1) % count;
  const beatT = scaled - Math.floor(scaled); // [0, 1) within this beat

  const curr = CH01_ANTENNA_SPECS[activeIndex];
  const next = CH01_ANTENNA_SPECS[nextIndex];

  // Camera glides smoothly across the beat, then blends cleanly into the next beat in the final 18%
  const handoff = smoothstep(0.82, 1.0, beatT);

  const currAz =
    curr.focusCamera.azimuthDeg +
    curr.sweepDeltaAzimuthDeg * (smoothstep(0.0, 0.86, beatT) - 0.35);
  const currEl =
    curr.focusCamera.elevationDeg + Math.sin(beatT * Math.PI) * 3.5;

  const nextStartAz =
    next.focusCamera.azimuthDeg + next.sweepDeltaAzimuthDeg * -0.35;
  const nextStartEl = next.focusCamera.elevationDeg;

  const camera: CameraOrbitPose = {
    azimuthDeg: lerp(currAz, nextStartAz, handoff),
    elevationDeg: lerp(currEl, nextStartEl, handoff),
    distance: lerp(curr.focusCamera.distance, next.focusCamera.distance, handoff),
    target: {
      x: lerp(curr.focusCamera.target.x, next.focusCamera.target.x, handoff),
      y: lerp(curr.focusCamera.target.y, next.focusCamera.target.y, handoff),
      z: lerp(curr.focusCamera.target.z, next.focusCamera.target.z, handoff),
    },
  };

  // Bloom weights: active antenna rises crisply and stays full until handoff, next starts emerging during handoff
  const bloomWeights: Record<Ch01AntennaId, number> = {
    'am-tower': 0.14,
    'vhf-dipole': 0.14,
    'uhf-patch': 0.14,
    'mmwave-aip': 0.14,
  };
  const currBloom =
    0.14 + 0.86 * smoothstep(0.0, 0.16, beatT) * (1 - 0.72 * handoff);
  const nextBloom = 0.14 + 0.52 * handoff;
  bloomWeights[curr.id] = clamp(currBloom, 0.14, 1);
  bloomWeights[next.id] = Math.max(bloomWeights[next.id], clamp(nextBloom, 0.14, 1));

  return {
    cycleProgress,
    activeId: curr.id,
    activeIndex,
    bloomWeights,
    camera,
    wavePhase: (elapsedSec * 0.55) % 1,
  };
}

/**
 * Converts spherical camera orbit pose to Cartesian world position.
 */
export function orbitPoseToCartesian(pose: CameraOrbitPose): Vec3Tuple {
  const az = (pose.azimuthDeg * Math.PI) / 180;
  const el = (pose.elevationDeg * Math.PI) / 180;
  const horiz = pose.distance * Math.cos(el);
  return {
    x: pose.target.x + horiz * Math.sin(az),
    y: pose.target.y + pose.distance * Math.sin(el),
    z: pose.target.z + horiz * Math.cos(az),
  };
}
