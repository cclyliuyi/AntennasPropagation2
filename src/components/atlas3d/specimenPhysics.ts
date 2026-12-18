/**
 * Pure far-field 3D radiation pattern physics and cinematic camera choreography
 * for flagship Antenna Atlas 3D specimens:
 * - dipole-loop    (Ch02 §2.5: Symmetric Electric Dipole & Shielded Small Magnetic Loop)
 * - yagi-dipole    (Ch04 §4.4: Folded Half-Wave Dipole & 6-Element Yagi-Uda Array)
 * - helical-axial  (Ch04 §4.5: Axial-Mode Circularly Polarized Helical Antenna)
 * - parabolic-dish (Ch06 §6.4: Parabolic & Cassegrain Dual-Reflector Antenna)
 *
 * Zero DOM/Three.js dependencies so every pattern equation and camera sweep
 * can be verified deterministically via node:test.
 */

import {
  gainToHeatmapRgb,
  orbitPoseToCartesian,
  type CameraOrbitPose,
  type Vec3Tuple,
} from './ch01ScalePhysics';

import {
  EXTENDED_SPECIMEN_3D_CONFIGS,
  type ExtendedSpecimen3DId,
} from './specimenCatalogExtended';

export { gainToHeatmapRgb, orbitPoseToCartesian };
export type { CameraOrbitPose, Vec3Tuple, ExtendedSpecimen3DId };

export type Specimen3DId =
  | 'dipole-loop'
  | 'yagi-dipole'
  | 'helical-axial'
  | 'parabolic-dish'
  | ExtendedSpecimen3DId;

export type SpecimenViewPreset = 'cinema' | 'oblique' | 'front' | 'top';

export interface SpecimenFocusPart {
  id: string;
  label: string;
  title: string;
  metric: string;
  description: string;
  accentHex: string;
  camera: CameraOrbitPose;
  sweepDeltaAzimuthDeg: number;
}

export interface Specimen3DConfig {
  id: Specimen3DId;
  nameZh: string;
  nameEn: string;
  chapterRef: string;
  frequencyLabel: string;
  gainLabel: string;
  polarizationLabel: string;
  beamwidthLabel: string;
  patternTitle: string;
  cinemaDurationSec: number;
  facesFrontNormal: boolean;
  isPropagationScene?: boolean;
  viewPresets: Record<Exclude<SpecimenViewPreset, 'cinema'>, CameraOrbitPose>;
  parts: readonly SpecimenFocusPart[];
}

const CORE_SPECIMEN_3D_CONFIGS: Record<
  'dipole-loop' | 'yagi-dipole' | 'helical-axial' | 'parabolic-dish',
  Specimen3DConfig
> = {
  'dipole-loop': {
    id: 'dipole-loop',
    nameZh: '对称电偶极子与屏蔽小磁环',
    nameEn: 'Half-Wave Electric Dipole & Shielded Magnetic Loop',
    chapterRef: '第 2 章 · §2.5',
    frequencyLabel: 'HF / VHF · 30–300 MHz',
    gainLabel: '偶极子 2.15 dBi · 磁环 1.76 dBi',
    polarizationLabel: '竖直 E 场 vs 环面 H 场对偶',
    beamwidthLabel: '双源正交立体甜甜圈',
    patternTitle: '电偶极子 / 磁偶极子对偶立体方向图',
    cinemaDurationSec: 8.4,
    facesFrontNormal: false,
    viewPresets: {
      oblique: {
        azimuthDeg: 34,
        elevationDeg: 22,
        distance: 6.4,
        target: { x: 0, y: 0.72, z: 0 },
      },
      front: {
        azimuthDeg: 4,
        elevationDeg: 14,
        distance: 6.5,
        target: { x: 0, y: 0.72, z: 0 },
      },
      top: {
        azimuthDeg: 18,
        elevationDeg: 62,
        distance: 6.8,
        target: { x: 0, y: 0.55, z: 0 },
      },
    },
    parts: [
      {
        id: 'electric-dipole',
        label: '电偶极子',
        title: '对称半波电偶极子（竖直振子）',
        metric: 'D = 2.15 dBi · 水平面 360° 全向 · 顶底轴向零点',
        description:
          '电流沿竖直铜管振荡，最大辐射集中在水平赤道面，形成环绕振子轴的水平立体甜甜圈，两端顶底方向存在严格零点。',
        accentHex: '#c85a24',
        camera: {
          azimuthDeg: -34,
          elevationDeg: 24,
          distance: 4.5,
          target: { x: -1.18, y: 0.88, z: 0 },
        },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'magnetic-loop',
        label: '屏蔽小磁环',
        title: '莫比乌斯屏蔽小磁环（磁偶极子）',
        metric: 'D = 1.76 dBi · 环面内全向 · 法向轴线零点',
        description:
          '顶部开缝的铜管外屏蔽层抑制共模电场干扰，磁流等效沿环面法向（+Z），辐射方向图绕法向轴呈竖直立体甜甜圈，与左方电偶极子严格电磁对偶。',
        accentHex: '#0f766e',
        camera: {
          azimuthDeg: 46,
          elevationDeg: 22,
          distance: 4.4,
          target: { x: 1.18, y: 0.85, z: 0 },
        },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'duality-compare',
        label: '双源对偶对照',
        title: '电场源与磁场源立体方向图正交对比',
        metric: 'E ↔ H 麦克斯韦对偶性 · 正交零点定位',
        description:
          '同台观察两副基本辐射源：电偶极子零点沿竖直导线，小磁环零点沿环孔轴线；旋转视角可清晰分辨两者在三维空间中的正交环状包络。',
        accentHex: '#133f40',
        camera: {
          azimuthDeg: 28,
          elevationDeg: 26,
          distance: 6.3,
          target: { x: 0, y: 0.76, z: 0 },
        },
        sweepDeltaAzimuthDeg: -38,
      },
    ],
  },

  'yagi-dipole': {
    id: 'yagi-dipole',
    nameZh: '折合半波振子与八木-宇田定向阵',
    nameEn: 'Folded Dipole & 6-Element Yagi-Uda Directional Array',
    chapterRef: '第 4 章 · §4.4',
    frequencyLabel: 'VHF / UHF · 50–900 MHz',
    gainLabel: '≈ 11.2 dBi（6 单元）',
    polarizationLabel: '水平线极化 · 端射行波',
    beamwidthLabel: 'HPBW ≈ 46° · F/B ≈ 16 dB',
    patternTitle: '前向端射水滴主瓣 + 后瓣抑制',
    cinemaDurationSec: 8.4,
    facesFrontNormal: true,
    viewPresets: {
      oblique: {
        azimuthDeg: 48,
        elevationDeg: 22,
        distance: 6.2,
        target: { x: 0, y: 0.92, z: 0.45 },
      },
      front: {
        azimuthDeg: 10,
        elevationDeg: 16,
        distance: 6.2,
        target: { x: 0, y: 0.92, z: 0.25 },
      },
      top: {
        azimuthDeg: 28,
        elevationDeg: 64,
        distance: 6.5,
        target: { x: 0, y: 0.72, z: 0.45 },
      },
    },
    parts: [
      {
        id: 'endfire-beam',
        label: '前向端射主瓣',
        title: '引向器行波聚焦与立体端射主瓣',
        metric: '4 根引向器（L ≈ 0.44λ）· 前向增益 11.2 dBi',
        description:
          '四根略短于半波长的寄生引向器呈容性耦合，将电磁能量沿主梁前向（+Z）逐级引导叠加，形成修长饱满的前向三维定向主瓣。',
        accentHex: '#c85a24',
        camera: {
          azimuthDeg: 54,
          elevationDeg: 22,
          distance: 5.5,
          target: { x: 0, y: 0.92, z: 0.75 },
        },
        sweepDeltaAzimuthDeg: -26,
      },
      {
        id: 'folded-feed',
        label: '折合振子馈电',
        title: '折合半波有源振子（阻抗升压 4 倍）',
        metric: 'Rin ≈ 4 × 73 Ω ≈ 292 Ω → 互耦下拉至 50–75 Ω',
        description:
          '唯一接馈线的闭合环形折合振子将自由空间阻抗抬升 4 倍，正好抵消寄生阵元强互耦带来的阻抗骤降，使端口易于宽带匹配。',
        accentHex: '#0f766e',
        camera: {
          azimuthDeg: -42,
          elevationDeg: 28,
          distance: 4.4,
          target: { x: 0, y: 0.95, z: -0.45 },
        },
        sweepDeltaAzimuthDeg: 24,
      },
      {
        id: 'reflector-fb',
        label: '反射器抑后瓣',
        title: '加长反射器与前后比（F/B）抑制',
        metric: '反射器 L ≈ 0.52λ（感性）· 后向抑制 ≈ 16 dB',
        description:
          '置于有源振子后方的较长反射杆呈感性感应电流，在 -Z 后向与主辐射反相抵消，将尾部后瓣大幅压低。',
        accentHex: '#133f40',
        camera: {
          azimuthDeg: -130,
          elevationDeg: 24,
          distance: 5.4,
          target: { x: 0, y: 0.92, z: -0.15 },
        },
        sweepDeltaAzimuthDeg: 34,
      },
    ],
  },

  'helical-axial': {
    id: 'helical-axial',
    nameZh: '轴向模圆极化螺旋天线',
    nameEn: 'Axial-Mode Circularly Polarized Helical Antenna',
    chapterRef: '第 4 章 · §4.5',
    frequencyLabel: 'UHF / L / S 波段 · 0.4–3 GHz',
    gainLabel: '≈ 12.6 dBi（6 匝轴向模）',
    polarizationLabel: '右旋圆极化（RHCP · 轴比 < 1.5 dB）',
    beamwidthLabel: 'HPBW ≈ 38° · 宽带 1.7:1',
    patternTitle: '轴向端射锥形主瓣 + 螺旋旋转圆极化波',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: {
        azimuthDeg: 52,
        elevationDeg: 21,
        distance: 5.6,
        target: { x: 0, y: 0.92, z: 0.65 },
      },
      front: {
        azimuthDeg: 8,
        elevationDeg: 14,
        distance: 5.8,
        target: { x: 0, y: 0.92, z: 0.35 },
      },
      top: {
        azimuthDeg: 24,
        elevationDeg: 62,
        distance: 6.0,
        target: { x: 0, y: 0.72, z: 0.65 },
      },
    },
    parts: [
      {
        id: 'axial-beam',
        label: '轴向锥形主瓣',
        title: '满足汉森-伍德亚德条件的端射主瓣',
        metric: '周长 C ≈ 1.0λ · 螺距 S ≈ 0.25λ · 6 匝增益 ≈ 12.6 dBi',
        description:
          '当单匝周长接近一个波长时，行波沿铜螺旋向前推进，各匝辐射沿螺旋轴向（+Z）同相叠加，形成高增益锥形主瓣与对称小旁瓣。',
        accentHex: '#c85a24',
        camera: {
          azimuthDeg: 56,
          elevationDeg: 20,
          distance: 5.3,
          target: { x: 0, y: 0.92, z: 0.85 },
        },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'rhcp-wave',
        label: '圆极化旋转波',
        title: '右旋圆极化（RHCP）螺旋行进波前',
        metric: '电场矢量每前进 λ 旋转 360° · 抗卫星法拉第旋转',
        description:
          '从侧前视角可直观看到绿色电场螺旋波前沿 +Z 轴一边前进一边旋转，星地链路即使卫星姿态翻滚也不会发生极化失配。',
        accentHex: '#0f766e',
        camera: {
          azimuthDeg: -48,
          elevationDeg: 24,
          distance: 5.1,
          target: { x: 0, y: 0.92, z: 0.95 },
        },
        sweepDeltaAzimuthDeg: 26,
      },
      {
        id: 'reflector-cup',
        label: '反射杯与馈电',
        title: '圆形金属反射腔底板与同轴馈电匹配',
        metric: '杯径 ≈ 0.9λ · 输入阻抗自然宽带稳定 ≈ 140 Ω',
        description:
          '后方带翻边的圆形金属反射杯屏蔽后向泄漏并提升前向增益，三根低损耗介质支撑条精确定位螺旋几何螺距。',
        accentHex: '#133f40',
        camera: {
          azimuthDeg: -115,
          elevationDeg: 24,
          distance: 4.8,
          target: { x: 0, y: 0.88, z: -0.1 },
        },
        sweepDeltaAzimuthDeg: 32,
      },
    ],
  },

  'parabolic-dish': {
    id: 'parabolic-dish',
    nameZh: '抛物面与卡塞格伦双反射面天线',
    nameEn: 'Parabolic & Cassegrain Dual-Reflector Antenna',
    chapterRef: '第 6 章 · §6.4',
    frequencyLabel: 'X / Ku / Ka 深空与卫星测控',
    gainLabel: '30–75 dBi（超高口径增益）',
    polarizationLabel: '双线 / 双圆极化馈源可选',
    beamwidthLabel: '极窄艾里铅笔波束 + 同心旁瓣裙',
    patternTitle: '口径傅里叶艾里铅笔主瓣 + 同心圆旁瓣',
    cinemaDurationSec: 8.8,
    facesFrontNormal: true,
    viewPresets: {
      oblique: {
        azimuthDeg: 52,
        elevationDeg: 20,
        distance: 6.5,
        target: { x: 0, y: 1.38, z: 0.65 },
      },
      front: {
        azimuthDeg: 10,
        elevationDeg: 14,
        distance: 6.6,
        target: { x: 0, y: 1.38, z: 0.25 },
      },
      top: {
        azimuthDeg: 28,
        elevationDeg: 58,
        distance: 6.9,
        target: { x: 0, y: 1.05, z: 0.65 },
      },
    },
    parts: [
      {
        id: 'airy-pencil',
        label: '艾里铅笔主瓣',
        title: '圆形口径衍射铅笔主瓣与同心旁瓣环',
        metric: 'F(θ) = 2J₁(ka sinθ) / (ka sinθ) · 第一旁瓣 −17.6 dB',
        description:
          '大口径抛物面将球面波校准为等相平面波，经远场二维傅里叶变换汇聚成极窄铅笔主瓣，并伴随清晰的同心圆立体旁瓣裙。',
        accentHex: '#c85a24',
        camera: {
          azimuthDeg: 58,
          elevationDeg: 18,
          distance: 6.0,
          target: { x: 0, y: 1.38, z: 0.95 },
        },
        sweepDeltaAzimuthDeg: -26,
      },
      {
        id: 'cassegrain-optics',
        label: '卡塞格伦光路',
        title: '主抛物面 + 双曲面副反射面折叠光路',
        metric: '顶点波纹喇叭 → 副反射面 → 主抛物面 → 平行出射',
        description:
          '馈源喇叭置于主面顶点中心，缩短低噪声放大器馈线损耗；四根细长撑杆架设双曲面副反射面，把波束均匀照亮整个主口径。',
        accentHex: '#0f766e',
        camera: {
          azimuthDeg: -48,
          elevationDeg: 22,
          distance: 4.8,
          target: { x: 0, y: 1.42, z: 0.45 },
        },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'pedestal-structure',
        label: '俯仰方位基座',
        title: '双轴跟踪转台与主面背筋桁架',
        metric: '方位 360° × 俯仰 0–90° · 精密面形保持 < λ/20',
        description:
          '主反射面背后布设放射状加强筋确保风载下抛物面精度，双轴机械基座带动整副大口径碟面精确追踪低轨或深空目标。',
        accentHex: '#133f40',
        camera: {
          azimuthDeg: -124,
          elevationDeg: 22,
          distance: 6.1,
          target: { x: 0, y: 1.32, z: 0.05 },
        },
        sweepDeltaAzimuthDeg: 34,
      },
    ],
  },
};

export const SPECIMEN_3D_CONFIGS: Record<Specimen3DId, Specimen3DConfig> = {
  ...CORE_SPECIMEN_3D_CONFIGS,
  ...EXTENDED_SPECIMEN_3D_CONFIGS,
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

function sinc(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-5) return 1.0;
  return Math.sin(ax) / ax;
}

/**
 * Accurate Bessel function of the first kind J1(x) via power series (small x)
 * and Hankel asymptotic expansion (large x), accurate to < 1e-5 for all x >= 0.
 */
export function besselJ1(xRaw: number): number {
  const x = Math.abs(xRaw);
  if (x < 1e-8) return 0;
  if (x < 8.0) {
    // Alternating Taylor series: sum_{k=0}^16 (-1)^k (x/2)^(2k+1) / (k! (k+1)!)
    const half = x * 0.5;
    const halfSq = half * half;
    let term = half;
    let sum = term;
    for (let k = 1; k <= 18; k++) {
      term *= -halfSq / (k * (k + 1));
      sum += term;
      if (Math.abs(term) < 1e-10) break;
    }
    return xRaw < 0 ? -sum : sum;
  }
  // Asymptotic expansion for x >= 8
  const z = 8.0 / x;
  const z2 = z * z;
  const p1 = 1 + 0.183105e-2 * z2 - 0.3516396496e-4 * z2 * z2;
  const q1 = 0.04687499995 - 0.2002690873e-3 * z2;
  const phase = x - 2.356194491; // x - 3*pi/4
  const val = Math.sqrt(0.636619772 / x) * (p1 * Math.cos(phase) - z * q1 * Math.sin(phase));
  return xRaw < 0 ? -val : val;
}

/**
 * Normalized Airy pattern |2 J1(u) / u| ∈ [0, 1] for circular aperture diffraction.
 */
export function evaluateAiryPattern(u: number): number {
  const au = Math.abs(u);
  if (au < 1e-5) return 1.0;
  return clamp(Math.abs((2.0 * besselJ1(au)) / au), 0, 1);
}

/**
 * Normalized N-element uniform linear array factor along one direction cosine u ∈ [-1, 1]
 * with spacing d = 0.5λ (kd = π).
 */
function evaluateUlaFactor(N: number, u: number, kd = Math.PI): number {
  const psi = kd * u;
  const denom = Math.sin(0.5 * psi);
  if (Math.abs(denom) < 1e-6) return 1.0;
  return clamp(Math.abs(Math.sin(0.5 * N * psi) / (N * denom)), 0, 1);
}

/**
 * Evaluates the physical far-field electric field magnitude F(θ, φ) ∈ [0, 1]
 * for any 3D unit direction (dx, dy, dz).
 */
export function evaluateSpecimenGain3D(
  id: Specimen3DId,
  dx: number,
  dy: number,
  dz: number,
  variant: 'primary' | 'secondary' = 'primary',
): number {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-8) return 0;
  const nx = dx / len;
  const ny = dy / len;
  const nz = dz / len;

  switch (id) {
    case 'dipole-loop': {
      if (variant === 'primary') {
        // Vertical half-wave electric dipole along Y-axis: max in horizontal XZ plane, null at ±Y
        const cosT = clamp(ny, -1, 1);
        const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
        if (sinT < 1e-4) return 0;
        return clamp(Math.abs(Math.cos((Math.PI * 0.5) * cosT) / sinT), 0, 1);
      }
      // Shielded small magnetic loop lying in XY plane (magnetic dipole moment along Z-axis):
      // F(α) = sin(α) where cos(α) = nz -> max in XY loop plane, deep null along ±Z loop axis!
      const sinA = Math.sqrt(Math.max(0, 1 - nz * nz));
      return clamp(sinA, 0, 1);
    }

    case 'monopole-ground': {
      // Quarter-wave vertical monopole over ground plane: strictly upper hemisphere (ny >= 0),
      // horizontal 360° omnidirectional peak, strict zenith null along +Y!
      if (ny < 0) return 0;
      const cosT = clamp(ny, 0, 1);
      const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
      if (sinT < 1e-4) return 0;
      return clamp(Math.abs(Math.cos((Math.PI * 0.5) * cosT) / sinT), 0, 1);
    }

    case 'yagi-dipole': {
      // 6-element Yagi-Uda end-fire array along +Z (elements oriented horizontally along X)
      const sinEx = Math.sqrt(Math.max(0, 1 - nx * nx));
      const elemFactor =
        sinEx < 1e-4 ? 0 : clamp(Math.abs(Math.cos((Math.PI * 0.5) * nx) / sinEx), 0, 1);
      const N = 6;
      const kd = Math.PI * 0.5;
      const psi = kd * (nz - 1.0) - Math.PI / (N * 1.15);
      const denom = Math.sin(0.5 * psi);
      const afRaw =
        Math.abs(denom) < 1e-6 ? 1.0 : Math.abs(Math.sin(0.5 * N * psi) / (N * denom));
      const psi0 = -Math.PI / (N * 1.15);
      const peak0 = Math.abs(Math.sin(0.5 * N * psi0) / (N * Math.sin(0.5 * psi0)));
      const afNorm = clamp(afRaw / Math.max(peak0, 1e-5), 0, 1);
      const backWeight = nz >= 0 ? 1.0 : 0.34 + 0.66 * Math.pow(1 + nz, 1.4);
      return clamp(elemFactor * afNorm * backWeight, 0, 1);
    }

    case 'log-periodic': {
      // Broadband LPDA end-fire toward shortest dipole (+Z): smooth ~58° HPBW + rear reflector suppression
      const sinEx = Math.sqrt(Math.max(0, 1 - nx * nx));
      const elemFactor =
        sinEx < 1e-4 ? 0 : clamp(Math.abs(Math.cos((Math.PI * 0.5) * nx) / sinEx), 0, 1);
      if (nz >= 0) {
        const fwd = Math.pow(0.5 * (1 + nz), 2.2) * (0.2 + 0.8 * Math.pow(nz, 0.7));
        return clamp(elemFactor * fwd, 0, 1);
      }
      // Small suppressed rear lobe
      const back = 0.14 * Math.pow(Math.max(0, 1 + nz), 1.2) + 0.08 * Math.pow(-nz, 2.2);
      return clamp(elemFactor * back, 0, 1);
    }

    case 'helical-axial': {
      // 6-turn axial-mode helical antenna along +Z (Kraus pattern with ground cup shielding -Z)
      if (nz <= -0.15) return 0;
      const cosT = clamp(nz, 0, 1);
      const N = 6;
      const psi = Math.PI * 0.5 * (cosT - 1.0) - Math.PI / N;
      const denom = Math.sin(0.5 * psi);
      const afRaw =
        Math.abs(denom) < 1e-6 ? 1.0 : Math.abs(Math.sin(0.5 * N * psi) / (N * denom));
      const psi0 = -Math.PI / N;
      const peak0 = Math.abs(Math.sin(0.5 * N * psi0) / (N * Math.sin(0.5 * psi0)));
      const afNorm = afRaw / Math.max(peak0, 1e-5);
      const cupFactor = nz <= 0 ? 0 : Math.pow(cosT, 0.85);
      return clamp(afNorm * cupFactor, 0, 1);
    }

    case 'planar-spiral': {
      // Cavity-backed planar spiral: broad single-hemisphere circularly polarized dome along +Z
      if (nz <= 0) return 0;
      return clamp(Math.pow(nz, 1.15), 0, 1);
    }

    case 'ch03-vna-metrics':
    case 'pyramidal-horn': {
      // Rectangular WR-90 pyramidal horn aperture along +Z (TE10 cosine H-plane × uniform E-plane sinc)
      if (nz <= 0) return 0;
      const ux = 6.2 * nx; // H-plane aperture width
      const uy = 4.6 * ny; // E-plane aperture height
      // TE10 cosine illumination in H-plane has lower sidelobes: cos(ux/2) / (1 - (ux/π)²)
      const denomH = 1 - (ux / Math.PI) * (ux / Math.PI);
      const fH =
        Math.abs(denomH) < 1e-4 ? Math.PI * 0.25 : Math.abs(Math.cos(ux * 0.5) / denomH);
      const fE = Math.abs(sinc(uy));
      const obliq = 0.5 * (1 + nz);
      return clamp(fH * fE * obliq, 0, 1);
    }

    case 'phased-array': {
      // 8×8 uniform planar tile AESA along +Z (steered dynamically via group rotation in scene)
      if (nz <= 0) return 0;
      const afX = evaluateUlaFactor(8, nx, Math.PI);
      const afY = evaluateUlaFactor(8, ny, Math.PI);
      const elem = Math.pow(nz, 0.65);
      return clamp(afX * afY * elem, 0, 1);
    }

    case 'parabolic-dish': {
      // High-gain circular aperture parabolic reflector facing +Z: Airy diffraction pattern
      if (nz <= 0) return 0;
      const sinT = Math.sqrt(Math.max(0, 1 - nz * nz));
      const airy = evaluateAiryPattern(12.8 * sinT);
      const obliquity = 0.5 * (1 + nz);
      return clamp(airy * obliquity, 0, 1);
    }

    case 'offset-parabolic': {
      // Zero-blockage offset paraboloid: sharper Airy main beam & cleaner tapered sidelobes
      if (nz <= 0) return 0;
      const sinT = Math.sqrt(Math.max(0, 1 - nz * nz));
      const airy = evaluateAiryPattern(13.6 * sinT);
      // Tapered Gaussian edge illumination lowers near-in sidelobes cleanly
      const taper = 0.55 + 0.45 * Math.pow(nz, 1.8);
      return clamp(airy * taper * 0.5 * (1 + nz), 0, 1);
    }

    case 'reflectarray-transmitarray': {
      // Flat 9×9 double-ring reflectarray collimated circular/square aperture pencil beam
      if (nz <= 0) return 0;
      const sinT = Math.sqrt(Math.max(0, 1 - nz * nz));
      const airy = evaluateAiryPattern(11.4 * sinT);
      return clamp(airy * 0.5 * (1 + nz), 0, 1);
    }

    case 'slotted-waveguide': {
      // 8-slot linear waveguide along X: RAZOR-NARROW azimuth (X) × WIDE elevation (Y) fan blade!
      if (nz <= 0) return 0;
      const afAz = evaluateUlaFactor(8, nx, Math.PI);
      // Taylor low-sidelobe envelope softens secondary azimuth sidelobes while preserving narrow main blade
      const taylorAz = Math.pow(afAz, 1.15);
      // Single longitudinal slot is wide in elevation (Y)
      const elevWide = Math.pow(Math.max(0, 1 - 0.45 * ny * ny), 0.7) * Math.pow(nz, 0.35);
      return clamp(taylorAz * elevWide, 0, 1);
    }

    case 'microstrip-patch': {
      // 77 GHz Automotive 3T4R series-fed patch array:
      // primary = TX wide azimuth × narrow Chebyshev elevation (Y)
      // secondary = RX narrow azimuth (X) × narrow elevation (Y)
      if (nz <= 0) return 0;
      const elevNarrow = Math.pow(evaluateUlaFactor(6, ny, Math.PI * 0.92), 1.15);
      if (variant === 'primary') {
        // Wide multi-lane TX azimuth fan
        const azWide = Math.pow(Math.max(0, 1 - 0.55 * nx * nx), 0.75) * Math.pow(nz, 0.45);
        return clamp(elevNarrow * azWide, 0, 1);
      }
      // Narrow high-resolution RX angular estimation beam
      const azNarrow = evaluateUlaFactor(4, nx, Math.PI * 0.95);
      return clamp(elevNarrow * azNarrow * Math.pow(nz, 0.5), 0, 1);
    }

    case 'pifa-terminal': {
      // Smartphone bezel IFA/PIFA: quasi-omnidirectional coverage biased away from front screen (-Z) for low SAR
      const rearBias = 0.62 + 0.38 * smoothstep(-0.85, 0.75, nz);
      const verticalMod = 0.76 + 0.24 * Math.sqrt(Math.max(0, 1 - 0.62 * ny * ny));
      const cornerRipple = 0.92 + 0.08 * Math.cos(3 * Math.atan2(nx, nz));
      return clamp(rearBias * verticalMod * cornerRipple, 0, 1);
    }

    case 'massive-mimo': {
      // Single 64T64R MU-MIMO steered narrow beamlet along +Z (scene instantiates 3 users simultaneously)
      if (nz <= 0) return 0;
      const afX = evaluateUlaFactor(6, nx, Math.PI);
      const afY = evaluateUlaFactor(6, ny, Math.PI);
      return clamp(afX * afY * Math.pow(nz, 0.75), 0, 1);
    }

    case 'anechoic-chamber': {
      // Directive AUT test pattern (e.g. 4-element patch array under test on turntable)
      if (nz <= 0) return 0;
      const afX = evaluateUlaFactor(4, nx, Math.PI * 0.9);
      const afY = evaluateUlaFactor(3, ny, Math.PI * 0.9);
      return clamp(afX * afY * Math.pow(nz, 0.6), 0, 1);
    }

    case 'ris-metasurface': {
      // Dynamic holographic leaky-wave metasurface pencil beam along +Z (sweeps dynamically in scene)
      if (nz <= 0) return 0;
      const sinT = Math.sqrt(Math.max(0, 1 - nz * nz));
      const airy = evaluateAiryPattern(10.8 * sinT);
      return clamp(airy * Math.pow(nz, 0.55), 0, 1);
    }

    case 'prop-los-hsr':
    case 'prop-ground-wave':
    case 'prop-troposcatter':
    case 'prop-skywave-hf':
    case 'prop-urban-multipath': {
      // Smooth forward reference propagation envelope (scenes render bespoke 3D Fresnel/wavefront/ray dioramas)
      if (nz <= 0) return 0;
      return clamp(Math.pow(nz, 1.5), 0, 1);
    }
  }
}

/**
 * Perceptual radial scaling so subtle -13 to -20 dB 3D sidelobes remain cleanly
 * legible in 3D geometry while preserving exact peak/null/sidelobe hierarchy.
 */
export function specimenGainToVisualRadius(id: Specimen3DId, gain: number): number {
  const g = clamp(gain, 0, 1);
  if (g <= 1e-5) return 0;
  if (
    id === 'parabolic-dish' ||
    id === 'offset-parabolic' ||
    id === 'reflectarray-transmitarray' ||
    id === 'phased-array' ||
    id === 'massive-mimo' ||
    id === 'ris-metasurface'
  ) {
    return Math.pow(g, 0.58);
  }
  if (
    id === 'helical-axial' ||
    id === 'yagi-dipole' ||
    id === 'slotted-waveguide' ||
    id === 'microstrip-patch' ||
    id === 'pyramidal-horn' ||
    id === 'ch03-vna-metrics' ||
    id === 'anechoic-chamber'
  ) {
    return Math.pow(g, 0.76);
  }
  return g;
}

export interface SpecimenCinemaState {
  cycleProgress: number;
  activePartIndex: number;
  activePartId: string;
  camera: CameraOrbitPose;
  wavePhase: number;
}

/**
 * Smooth 8.4–8.8s cinematic camera reel cycling through the specimen's key
 * observation angles so front-facing (+Z) beams are always inspected obliquely in 3D.
 */
export function evaluateSpecimenCinema(
  id: Specimen3DId,
  elapsedSec: number,
): SpecimenCinemaState {
  const cfg = SPECIMEN_3D_CONFIGS[id];
  const dur = Math.max(cfg.cinemaDurationSec, 1);
  const wrapped = ((elapsedSec % dur) + dur) % dur;
  const cycleProgress = wrapped / dur;
  const count = cfg.parts.length;
  const scaled = cycleProgress * count;
  const activePartIndex = Math.floor(scaled) % count;
  const nextPartIndex = (activePartIndex + 1) % count;
  const beatT = scaled - Math.floor(scaled);

  const curr = cfg.parts[activePartIndex];
  const next = cfg.parts[nextPartIndex];
  const handoff = smoothstep(cfg.isPropagationScene ? 0.56 : 0.8, 1.0, beatT);

  const currAz =
    curr.camera.azimuthDeg +
    curr.sweepDeltaAzimuthDeg * (smoothstep(0.0, 0.85, beatT) - 0.35);
  const currEl = curr.camera.elevationDeg + Math.sin(beatT * Math.PI) * 3.2;
  const nextStartAz = next.camera.azimuthDeg + next.sweepDeltaAzimuthDeg * -0.35;

  const camera: CameraOrbitPose = {
    azimuthDeg: lerp(currAz, nextStartAz, handoff),
    elevationDeg: lerp(currEl, next.camera.elevationDeg, handoff),
    distance: lerp(curr.camera.distance, next.camera.distance, handoff),
    target: {
      x: lerp(curr.camera.target.x, next.camera.target.x, handoff),
      y: lerp(curr.camera.target.y, next.camera.target.y, handoff),
      z: lerp(curr.camera.target.z, next.camera.target.z, handoff),
    },
  };

  return {
    cycleProgress,
    activePartIndex,
    activePartId: curr.id,
    camera,
    wavePhase: (elapsedSec * 0.62) % 1,
  };
}
