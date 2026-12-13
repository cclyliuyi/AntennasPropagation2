/**
 * Pure analytical electromagnetic far-field radiation pattern engine.
 * Computes physically grounded normalized field patterns F(θ), inner -3 dB cores,
 * 3D wireframe latitude/longitude ribs, boresight axes, HPBW wedges, polar
 * reference grids, and 3D head-on broadside aperture projections calibrated to the
 * exact physical pose and phase center of every antenna plate in the textbook.
 */

export type PatternPresetKind =
  | 'scale-compare'
  | 'dipole-halfwave'
  | 'magnetic-loop-rdf'
  | 'monopole-gp'
  | 'yagi-endfire'
  | 'helical-rhcp'
  | 'lpda-wideband'
  | 'planar-spiral-cp'
  | 'aesa-steered'
  | 'pyramidal-horn'
  | 'parabolic-dish'
  | 'offset-parabolic'
  | 'slotted-waveguide'
  | 'reflectarray'
  | 'patch-77g-radar'
  | 'pifa-smartphone'
  | 'massive-mimo-3d'
  | 'ota-dual-plane'
  | 'los-macro-relay'
  | 'luneburg-dual'
  | 'ground-wave-hfswr'
  | 'troposcatter-cband'
  | 'skywave-hf-oth'
  | 'urban-downtilt'
  | 'ris-holographic';

export type PatternPaletteId = 'rf-cyan' | 'rf-amber' | 'rf-emerald' | 'rf-violet';

/**
 * Head-on 90° planar aperture projection modes for photographs shot perpendicular
 * to a broadside radiating face (radiation emerges along +z out of the screen).
 */
export type BroadsideHeadOnMode =
  | 'circular-cp'
  | 'fan-vertical'
  | 'fan-horizontal'
  | 'mimo-3d-front'
  | 'loop-eh-dual';

export interface RadiationPatternProfile {
  /** Key matching ANTENNA_GALLERY_CATALOG id */
  id: string;
  /** Analytical physics preset */
  kind: PatternPresetKind;
  /** Concise Chinese title shown in the micro-HUD */
  labelZh: string;
  /** Peak gain readout */
  gainText: string;
  /** Half-power beamwidth readout */
  hpbwText: string;
  /** Polarization / lobe characteristic tag */
  featureText: string;
  /** Color palette tuned to antenna class */
  palette: PatternPaletteId;
  /** Normalized phase-center origin inside the 4:3 viewBox (0..1) */
  originX: number;
  originY: number;
  /** Maximum lobe radius relative to min(width, height) */
  radiusScale: number;
  /** Main beam pointing angle in SVG degrees (0 = right, -90 = up, 180 = left, 90 = down) */
  boresightDeg: number;
  /** Approximate -3 dB full beamwidth in degrees (used for HPBW wedge markers) */
  hpbwDeg: number;
  /** Optional scan sector half-angle in degrees (for electronically steered arrays) */
  scanSectorDeg?: number;
  /** Optional physical surface-normal angle (SVG deg) that centers the scan sector arc */
  scanCenterDeg?: number;
  /** Optional head-on +z broadside aperture projection mode (for 90° top-down / front-on photos) */
  broadsideHeadOn?: BroadsideHeadOnMode;
  /** Optional figure-specific multi-antenna / dual-origin layout tag */
  figureTag?: string;
  /** Whether to draw ground-plane / sea-surface horizon reference line */
  showGroundHorizon?: boolean;
  /** Whether to draw circular-polarization helical swirl cue */
  showCpSwirl?: boolean;
  /** Whether pattern is symmetric bidirectional (draws opposing boresight cue) */
  isBidirectional?: boolean;
  /** Optional custom label next to the primary phase-center / beam */
  primaryLabel?: string;
  /** Optional secondary color dot shown in the HUD alongside the primary palette dot (e.g. dual TX/RX beams) */
  secondaryDotColor?: string;
  /** Optional custom top-left badge text (overrides default single/dual beam label) */
  topBadgeText?: string;
}

export interface SecondaryLobeGeometry {
  path: string;
  corePath: string;
  stroke: string;
  fill: string;
  dashed?: boolean;
  label?: string;
  /** Optional custom text anchor position for the secondary beam label */
  labelPos?: { x: number; y: number };
  /** Render this secondary lobe on top of the primary lobe (e.g. narrow RX beam nested inside wide TX fan) */
  renderOnTop?: boolean;
  /** Optional independent phase center (for dual-antenna photos such as 图 2.A, 图 4.F, 图 4.I, 图 8.B) */
  cx?: number;
  cy?: number;
  /** Optional independent boresight arrow tip */
  boresightEnd?: { x: number; y: number };
  /** Whether this secondary origin radiates head-on out of screen (+z) */
  isOutOfPlane?: boolean;
}

export interface RadiationPatternSvgData {
  profile: RadiationPatternProfile;
  width: number;
  height: number;
  cx: number;
  cy: number;
  maxR: number;
  /** Primary normalized far-field contour path */
  primaryPath: string;
  /** Inner -3 dB hot-core contour path for volumetric depth */
  corePath: string;
  /** 3D pseudo-volumetric wireframe rib paths inside the main lobe */
  volumeRibPaths: string[];
  /** Optional secondary beams / orthogonal cuts / companion antennas */
  secondaryLobes: SecondaryLobeGeometry[];
  /** Polar dB reference circles (0 dB, -10 dB, -20 dB) */
  gridRings: Array<{ r: number; dbLabel: string }>;
  /** Boresight vector line end point */
  boresightEnd: { x: number; y: number };
  /** -3 dB HPBW sector wedge path (when directional in-plane) */
  hpbwWedgePath: string | null;
  /** Optional electronic scan sector arc path (for AESA / RIS / Radar) */
  scanSectorPath: string | null;
  /** True when the primary aperture radiates +z out of the screen (suppresses flat side arrow) */
  isHeadOnBroadside: boolean;
  /** Maximum normalized amplitude achieved (for verification) */
  peakNormalized: number;
  /** Sampled polar amplitudes in [0, 1] */
  samples: number[];
}

const DEG_TO_RAD = Math.PI / 180;

function clamp01(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function sinc(x: number): number {
  if (Math.abs(x) < 1e-6) return 1;
  return Math.sin(x) / x;
}

/**
 * First-order Bessel-like Airy pattern 2*J1(u)/u using series + asymptotic form.
 */
function airyPattern(u: number): number {
  const au = Math.abs(u);
  if (au < 1e-4) return 1;
  if (au < 3.0) {
    const u2 = au * au;
    return Math.abs(
      1 - u2 / 8 + (u2 * u2) / 192 - (u2 * u2 * u2) / 9216 + (u2 * u2 * u2 * u2) / 737280,
    );
  }
  const j1 = Math.sqrt(2 / (Math.PI * au)) * Math.cos(au - (3 * Math.PI) / 4);
  return Math.min(1, Math.abs((2 * j1) / au));
}

function buildEllipsePath(cx: number, cy: number, rx: number, ry: number, steps = 72): string {
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = cx + rx * Math.cos(t);
    const y = cy + ry * Math.sin(t);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

function buildRotatedEllipsePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotRad: number,
  steps = 64,
): string {
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const u = rx * Math.cos(t);
    const v = ry * Math.sin(t);
    const x = cx + u * cosR - v * sinR;
    const y = cy + u * sinR + v * cosR;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

/**
 * Evaluates physically grounded normalized radiation field amplitude F(deltaRad) in [0, 1],
 * where deltaRad = 0 aligns with the antenna's primary boresight axis.
 */
export function evaluateNormalizedPattern(kind: PatternPresetKind, deltaRad: number): number {
  const a = Math.atan2(Math.sin(deltaRad), Math.cos(deltaRad));
  const absA = Math.abs(a);

  switch (kind) {
    case 'dipole-halfwave': {
      // Exact half-wave dipole: |cos((pi/2)*cos(theta)) / sin(theta)|
      // a = 0 is broadside peak (theta = pi/2); a = ±pi/2 is along dipole wire axis (exact null = 0)
      const theta = Math.PI / 2 - a;
      const sinT = Math.sin(theta);
      if (Math.abs(sinT) < 1e-4) return 0;
      return clamp01(Math.abs(Math.cos((Math.PI / 2) * Math.cos(theta)) / sinT));
    }

    case 'magnetic-loop-rdf': {
      // Small magnetic loop: |cos(a)| figure-8 with razor-sharp null perpendicular to loop plane
      return clamp01(Math.abs(Math.cos(a)));
    }

    case 'scale-compare': {
      // Vertical broadcast tower half-wave dipole broadside envelope
      const theta = Math.PI / 2 - a;
      const sinT = Math.sin(theta);
      if (Math.abs(sinT) < 1e-4) return 0;
      return clamp01(Math.abs(Math.cos((Math.PI / 2) * Math.cos(theta)) / sinT));
    }

    case 'monopole-gp': {
      // Upper-hemisphere quarter-wave GP monopole: boresightDeg = -90 (whip axis = zenith null)
      // Toroidal lobes peak at ~70 deg from zenith (~20 deg above horizon) with ground cutoff below
      const zenithAngle = absA;
      if (zenithAngle > Math.PI * 0.56) {
        const sub = Math.exp(-((zenithAngle - Math.PI * 0.56) * 6));
        return clamp01(0.11 * sub);
      }
      const peakZ = 70 * DEG_TO_RAD;
      const lobe =
        Math.pow(Math.sin(zenithAngle), 1.35) * Math.exp(-0.45 * Math.pow(zenithAngle - peakZ, 2));
      return clamp01(lobe / 0.92);
    }

    case 'yagi-endfire': {
      // 5-element Yagi-Uda: strong forward endfire lobe (~38 deg HPBW) toward directors, high F/B
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 1.15)), 4.2) * (absA < Math.PI * 0.44 ? 1 : 0);
      const side1 = 0.24 * Math.exp(-Math.pow((absA - 1.12) / 0.24, 2));
      const side2 = 0.14 * Math.exp(-Math.pow((absA - 1.95) / 0.26, 2));
      const back = 0.15 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 5);
      return clamp01(Math.max(main, side1, side2, back));
    }

    case 'helical-rhcp': {
      // 6-turn axial-mode RHCP helix: endfire circularly polarized cone along helix coil axis
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 1.18)), 4.6) * (absA < Math.PI * 0.42 ? 1 : 0);
      const side = 0.2 * Math.exp(-Math.pow((absA - 1.05) / 0.23, 2));
      const back = 0.08 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4);
      return clamp01(Math.max(main, side, back));
    }

    case 'lpda-wideband': {
      // Wideband LPDA: constant-beamwidth directional lobe firing toward the short-element feed apex
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 0.85)), 2.8) * (absA < Math.PI * 0.56 ? 1 : 0);
      const side = 0.16 * Math.exp(-Math.pow((absA - 1.48) / 0.28, 2));
      const back = 0.11 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4);
      return clamp01(Math.max(main, side, back));
    }

    case 'planar-spiral-cp': {
      // Cavity-backed wideband planar spiral: smooth wide CP dome (~75 deg HPBW)
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 0.68)), 2.1) * (absA < Math.PI * 0.68 ? 1 : 0);
      const back = 0.1 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 3);
      return clamp01(Math.max(main, back));
    }

    case 'aesa-steered': {
      // X-band AESA electronically steered narrow pencil beam + low sidelobes
      const u = 6.2 * Math.sin(absA);
      if (absA > Math.PI * 0.55) {
        return clamp01(0.05 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4));
      }
      const af = Math.abs(sinc(u));
      const main = Math.exp(-Math.pow(absA / 0.17, 2));
      const sidelobes = 0.16 * Math.pow(af, 0.85) * Math.exp(-absA * 1.15);
      return clamp01(Math.max(main, sidelobes));
    }

    case 'pyramidal-horn': {
      // WR-90 pyramidal horn: crisp main lobe (~24 deg HPBW) out of the flared mouth
      if (absA > Math.PI * 0.62) {
        return clamp01(0.06 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4));
      }
      const main = Math.exp(-Math.pow(absA / 0.28, 2));
      const side1 = 0.19 * Math.exp(-Math.pow((absA - 0.72) / 0.17, 2));
      const side2 = 0.1 * Math.exp(-Math.pow((absA - 1.24) / 0.2, 2));
      return clamp01(Math.max(main, side1, side2));
    }

    case 'parabolic-dish': {
      // High-gain Cassegrain dish: razor-sharp Airy pencil beam along dish optical axis
      if (absA > Math.PI * 0.52) {
        return clamp01(0.04 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 5));
      }
      const u = 11.5 * Math.sin(absA);
      const airy = airyPattern(u);
      const main = Math.exp(-Math.pow(absA / 0.11, 2));
      const rings = 0.22 * airy * Math.exp(-absA * 1.6);
      return clamp01(Math.max(main, rings));
    }

    case 'offset-parabolic': {
      // Offset zero-blockage parabolic dish: ultra-low sidelobes (-26 dB) cleared above LNB
      if (absA > Math.PI * 0.52) {
        return clamp01(0.03 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 5));
      }
      const main = Math.exp(-Math.pow(absA / 0.13, 2));
      const u = 9.5 * Math.sin(absA);
      const lowSide = 0.12 * airyPattern(u) * Math.exp(-absA * 1.9);
      return clamp01(Math.max(main, lowSide));
    }

    case 'slotted-waveguide': {
      // WR-90 Taylor-weighted slotted waveguide array: razor-sharp beam with -30 dB Taylor sidelobes
      if (absA > Math.PI * 0.55) {
        return clamp01(0.03 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 6));
      }
      const main = Math.exp(-Math.pow(absA / 0.1, 2));
      const taylorSide = 0.095 * Math.abs(sinc(10.5 * Math.sin(absA))) * Math.exp(-absA * 1.8);
      return clamp01(Math.max(main, taylorSide));
    }

    case 'reflectarray': {
      // Collimated planar reflectarray pencil beam normal to reflecting aperture
      if (absA > Math.PI * 0.58) {
        return clamp01(0.05 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4));
      }
      const main = Math.exp(-Math.pow(absA / 0.16, 2));
      const side1 = 0.15 * Math.exp(-Math.pow((absA - 0.45) / 0.13, 2));
      const side2 = 0.09 * Math.exp(-Math.pow((absA - 0.88) / 0.16, 2));
      return clamp01(Math.max(main, side1, side2));
    }

    case 'patch-77g-radar': {
      // 77 GHz 8-element Chebyshev series-fed patch array
      if (absA > Math.PI * 0.55) {
        return clamp01(0.04 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4));
      }
      const main = Math.exp(-Math.pow(absA / 0.19, 2));
      const cheb =
        0.13 * Math.abs(Math.cos(7.5 * absA)) * Math.exp(-absA * 1.45) * (absA > 0.24 ? 1 : 0);
      return clamp01(Math.max(main, cheb));
    }

    case 'pifa-smartphone': {
      // Metal-frame IFA/PIFA smartphone: quasi-omnidirectional cardioid radiating outward away from PCB ground
      const cardioid = 0.68 + 0.32 * Math.cos(a);
      const subtleRipple = 0.07 * Math.cos(3 * a);
      return clamp01(cardioid + subtleRipple);
    }

    case 'massive-mimo-3d': {
      // Narrow MU-MIMO user beam (secondary beams added in builder)
      if (absA > Math.PI * 0.55) return 0.04;
      const main = Math.exp(-Math.pow(absA / 0.14, 2));
      const side = 0.13 * Math.abs(sinc(8.2 * Math.sin(absA))) * Math.exp(-absA * 1.6);
      return clamp01(Math.max(main, side));
    }

    case 'ota-dual-plane': {
      // Calibrated OTA E-plane cut inside anechoic chamber
      const main = Math.exp(-Math.pow(absA / 0.22, 2));
      const side1 = 0.21 * Math.exp(-Math.pow((absA - 0.62) / 0.14, 2));
      const side2 = 0.12 * Math.exp(-Math.pow((absA - 1.12) / 0.17, 2));
      const back = 0.07 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4);
      return clamp01(Math.max(main, side1, side2, back));
    }

    case 'los-macro-relay': {
      // LOS macro sector (~65 deg) + narrow microwave dish relay beam (added as secondary)
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 0.92)), 3.2) * (absA < Math.PI * 0.54 ? 1 : 0);
      const side = 0.15 * Math.exp(-Math.pow((absA - 1.35) / 0.25, 2));
      const back = 0.08 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4);
      return clamp01(Math.max(main, side, back));
    }

    case 'luneburg-dual': {
      // HSR Luneburg lens: bidirectional ultra-narrow corridor beams along rail track
      const fwd = Math.exp(-Math.pow(absA / 0.13, 2));
      const rev = Math.exp(-Math.pow((Math.PI - absA) / 0.13, 2));
      const side =
        0.11 * Math.exp(-Math.pow((absA - 0.42) / 0.12, 2)) +
        0.11 * Math.exp(-Math.pow((Math.PI - absA - 0.42) / 0.12, 2));
      return clamp01(Math.max(fwd, rev, side));
    }

    case 'ground-wave-hfswr': {
      // Coastal HFSWR vertical monopole array: grazing sea-skimming surface-wave lobe
      if (a > 0.24) {
        return clamp01(0.08 * Math.exp(-(a - 0.24) * 8));
      }
      const main = Math.exp(-Math.pow((a + 0.04) / 0.24, 2));
      const upperSide = 0.18 * Math.exp(-Math.pow((a + 0.7) / 0.2, 2));
      const back = 0.11 * Math.exp(-Math.pow((absA - Math.PI) / 0.35, 2));
      return clamp01(Math.max(main, upperSide, back));
    }

    case 'troposcatter-cband': {
      // C-band troposcatter dish: narrow high-gain beam illuminating common scattering volume
      if (absA > Math.PI * 0.5) return 0.03;
      const main = Math.exp(-Math.pow(absA / 0.105, 2));
      const side = 0.14 * airyPattern(11 * Math.sin(absA)) * Math.exp(-absA * 1.8);
      return clamp01(Math.max(main, side));
    }

    case 'skywave-hf-oth': {
      // HF elevated horizontal array (h ~ 0.75 lambda): ground-image sculpted takeoff lobe + higher lobe
      if (a > 0.52) {
        return clamp01(0.05 * Math.exp(-(a - 0.52) * 7));
      }
      const main = Math.exp(-Math.pow(a / 0.22, 2));
      const highLobe = 0.54 * Math.exp(-Math.pow((a + 0.62) / 0.24, 2));
      const back = 0.13 * Math.exp(-Math.pow((absA - Math.PI) / 0.32, 2));
      return clamp01(Math.max(main, highLobe, back));
    }

    case 'urban-downtilt': {
      // Rooftop 5G urban sector antenna: downtilted 65 deg canyon beam + suppressed upper sidelobe
      if (absA > Math.PI * 0.65) {
        return clamp01(0.07 * Math.pow(Math.max(0, Math.cos(Math.PI - absA)), 4));
      }
      const main =
        Math.pow(Math.max(0, Math.cos(absA * 0.9)), 2.8) * (absA < Math.PI * 0.56 ? 1 : 0);
      const underNullFill = 0.32 * Math.exp(-Math.pow((a - 0.52) / 0.25, 2));
      const upperSide = 0.12 * Math.exp(-Math.pow((a + 0.66) / 0.18, 2));
      return clamp01(Math.max(main, underNullFill, upperSide));
    }

    case 'ris-holographic': {
      // Dynamic metasurface / RIS electronically steered leaky-wave pencil beam
      if (absA > Math.PI * 0.52) return 0.04;
      const main = Math.exp(-Math.pow(absA / 0.135, 2));
      const side = 0.14 * Math.abs(sinc(8.8 * Math.sin(absA))) * Math.exp(-absA * 1.55);
      return clamp01(Math.max(main, side));
    }
  }
}

/**
 * Calibrated primary profiles for all 24 ANTENNA_GALLERY_CATALOG IDs (aligned to Plate A's
 * exact hardware pose & phase center). Plate B overrides follow in PLATE_FIGURE_OVERRIDES.
 */
export const ANTENNA_PATTERN_PROFILES: Record<string, RadiationPatternProfile> = {
  'ch01-electrical-scale': {
    id: 'ch01-electrical-scale',
    kind: 'scale-compare',
    labelZh: 'AM 垂直发射塔水平全向 + 前景微带贴片法向辐射',
    gainText: '2.15 → 7.5 dBi',
    hpbwText: '全向 / 边射',
    featureText: '电尺寸 ℓ/λ 决定波束汇聚',
    palette: 'rf-cyan',
    originX: 0.495,
    originY: 0.36,
    radiusScale: 0.34,
    boresightDeg: 0,
    hpbwDeg: 78,
    isBidirectional: true,
    figureTag: '图 1.A',
  },
  'dipole-loop': {
    id: 'dipole-loop',
    kind: 'dipole-halfwave',
    labelZh: '水平半波振子垂直 8 字主瓣 + 右侧小磁环对照',
    gainText: '2.15 / 1.76 dBi',
    hpbwText: 'HPBW 78°',
    featureText: '沿振子轴向零点 · 垂直振子最强',
    palette: 'rf-cyan',
    originX: 0.32,
    originY: 0.55,
    radiusScale: 0.35,
    boresightDeg: -94,
    hpbwDeg: 78,
    isBidirectional: true,
    figureTag: '图 2.A',
  },
  'ch03-vna-metrics': {
    id: 'ch03-vna-metrics',
    kind: 'pyramidal-horn',
    labelZh: 'X 波段角锥喇叭待测件（DUT）主瓣',
    gainText: '15.2 dBi',
    hpbwText: 'HPBW 30°',
    featureText: '正对吸波墙 · S₁₁ ≤ −30 dB 谐振辐射',
    palette: 'rf-emerald',
    originX: 0.79,
    originY: 0.5,
    radiusScale: 0.27,
    boresightDeg: -14,
    hpbwDeg: 30,
    figureTag: '图 3.A',
  },
  'monopole-ground': {
    id: 'monopole-ground',
    kind: 'monopole-gp',
    labelZh: 'λ/4 GP 垂直单极子上翘环面方向图',
    gainText: '5.16 dBi',
    hpbwText: '水平 360°',
    featureText: '鞭状轴向零点 · 地网镜像上半空间',
    palette: 'rf-cyan',
    originX: 0.5,
    originY: 0.5,
    radiusScale: 0.44,
    boresightDeg: -90,
    hpbwDeg: 45,
    showGroundHorizon: true,
    figureTag: '图 4.A',
  },
  'yagi-dipole': {
    id: 'yagi-dipole',
    kind: 'yagi-endfire',
    labelZh: '五单元八木-宇田沿引向器端射方向图',
    gainText: '13.5 dBi',
    hpbwText: 'HPBW 38°',
    featureText: '顺引向器前射 · F/B > 18 dB',
    palette: 'rf-amber',
    originX: 0.45,
    originY: 0.46,
    radiusScale: 0.48,
    boresightDeg: 21,
    hpbwDeg: 38,
    figureTag: '图 4.C',
  },
  'helical-axial': {
    id: 'helical-axial',
    kind: 'helical-rhcp',
    labelZh: '六匝直立轴向模右旋圆极化（RHCP）波束',
    gainText: '13.2 dBic',
    hpbwText: 'HPBW 36°',
    featureText: '沿螺旋轴直指天顶 · AR < 1.5 dB',
    palette: 'rf-violet',
    originX: 0.5,
    originY: 0.52,
    radiusScale: 0.46,
    boresightDeg: -90,
    hpbwDeg: 36,
    showCpSwirl: true,
    figureTag: '图 4.E',
  },
  'log-periodic': {
    id: 'log-periodic',
    kind: 'lpda-wideband',
    labelZh: '对数周期阵（LPDA）朝向短振子尖端宽带波束',
    gainText: '9.5 dBi',
    hpbwText: 'HPBW 58°',
    featureText: '背向辐射 · 指向前端 SMA 馈电顶点',
    palette: 'rf-emerald',
    originX: 0.53,
    originY: 0.49,
    radiusScale: 0.46,
    boresightDeg: 35,
    hpbwDeg: 58,
    figureTag: '图 4.G',
  },
  'planar-spiral': {
    id: 'planar-spiral',
    kind: 'planar-spiral-cp',
    labelZh: '阿基米德 / 等角双平面螺旋垂直板面圆极化波束',
    gainText: '4.2 dBic',
    hpbwText: 'HPBW 75°',
    featureText: '+z 垂直纸面主瓣 · 自互补圆极化',
    palette: 'rf-violet',
    originX: 0.26,
    originY: 0.5,
    radiusScale: 0.25,
    boresightDeg: -90,
    hpbwDeg: 75,
    broadsideHeadOn: 'circular-cp',
    showCpSwirl: true,
    figureTag: '图 4.I',
  },
  'phased-array': {
    id: 'phased-array',
    kind: 'aesa-steered',
    labelZh: 'X 波段有源相控阵（AESA）法向电扫笔形波束',
    gainText: '32 dBi',
    hpbwText: 'HPBW 8.5°',
    featureText: '阵面中心起射 · ±55° 无栅瓣电扫',
    palette: 'rf-cyan',
    originX: 0.49,
    originY: 0.43,
    radiusScale: 0.46,
    boresightDeg: -54,
    scanCenterDeg: -62,
    hpbwDeg: 14,
    scanSectorDeg: 55,
    figureTag: '图 5.A',
  },
  'pyramidal-horn': {
    id: 'pyramidal-horn',
    kind: 'pyramidal-horn',
    labelZh: 'WR-90 标准增益角锥喇叭口面法向主瓣',
    gainText: '18.5 dBi',
    hpbwText: 'HPBW 24°',
    featureText: '由左侧张开口面起射 · 低交叉极化',
    palette: 'rf-amber',
    originX: 0.42,
    originY: 0.5,
    radiusScale: 0.44,
    boresightDeg: 176,
    hpbwDeg: 24,
    figureTag: '图 6.A',
  },
  'parabolic-dish': {
    id: 'parabolic-dish',
    kind: 'parabolic-dish',
    labelZh: '卡塞格伦大口径抛物面沿副面光轴超高增益波束',
    gainText: '56 dBi',
    hpbwText: 'HPBW 0.8°',
    featureText: '沿光轴直指深空 · 艾里环低旁瓣',
    palette: 'rf-cyan',
    originX: 0.51,
    originY: 0.44,
    radiusScale: 0.52,
    boresightDeg: -60,
    hpbwDeg: 10,
    figureTag: '图 6.D',
  },
  'offset-parabolic': {
    id: 'offset-parabolic',
    kind: 'offset-parabolic',
    labelZh: '偏置抛物面越过 LNB 零遮挡反射波束',
    gainText: '39 dBi',
    hpbwText: 'HPBW 2.1°',
    featureText: '零遮挡 ηb=100% · −26 dB 旁瓣',
    palette: 'rf-cyan',
    originX: 0.6,
    originY: 0.4,
    radiusScale: 0.54,
    boresightDeg: -154,
    hpbwDeg: 12,
    figureTag: '图 6.E',
  },
  'slotted-waveguide': {
    id: 'slotted-waveguide',
    kind: 'slotted-waveguide',
    labelZh: 'WR-90 水平波导缝隙阵 +z 垂直纸面窄扇形波束',
    gainText: '26 dBi',
    hpbwText: '方位 1.8° × 俯仰 22°',
    featureText: '傅里叶对偶：水平长口径 → 竖直窄扇面',
    palette: 'rf-amber',
    originX: 0.5,
    originY: 0.5,
    radiusScale: 0.42,
    boresightDeg: -90,
    hpbwDeg: 10,
    broadsideHeadOn: 'fan-vertical',
    figureTag: '图 7.A',
  },
  'reflectarray-transmitarray': {
    id: 'reflectarray-transmitarray',
    kind: 'reflectarray',
    labelZh: '双环平面反射阵法向准直反射波束',
    gainText: '31 dBi',
    hpbwText: 'HPBW 5.2°',
    featureText: '垂直阵面向右前方准直反射',
    palette: 'rf-amber',
    originX: 0.47,
    originY: 0.48,
    radiusScale: 0.48,
    boresightDeg: 6,
    hpbwDeg: 15,
    figureTag: '图 6.G',
  },
  'microstrip-patch': {
    id: 'microstrip-patch',
    kind: 'patch-77g-radar',
    labelZh: '77 GHz 3T4R 宽发窄收双方向图（左橙 TX 宽发 · 右蓝 RX 窄收）',
    gainText: 'TX 宽发 ±45°',
    hpbwText: 'RX 窄收高分辨',
    featureText: '左 3 列宽发照明 · 右 4 列窄收测角（+z 垂直板面）',
    palette: 'rf-amber',
    secondaryDotColor: '#38bdf8',
    originX: 0.31,
    originY: 0.42,
    radiusScale: 0.39,
    boresightDeg: -90,
    hpbwDeg: 18,
    broadsideHeadOn: 'fan-horizontal',
    primaryLabel: 'TX 宽发 (+z)',
    figureTag: '图 7.C',
  },
  'pifa-terminal': {
    id: 'pifa-terminal',
    kind: 'pifa-smartphone',
    labelZh: '旗舰手机星环灵犀边框 IFA 外向低 SAR 方向图',
    gainText: '1.8 dBi',
    hpbwText: '外向近全向',
    featureText: '铜金 FPC 弹片馈电 · 背向主板地网屏蔽',
    palette: 'rf-emerald',
    originX: 0.62,
    originY: 0.34,
    radiusScale: 0.34,
    boresightDeg: -34,
    hpbwDeg: 120,
    figureTag: '图 7.E',
  },
  'massive-mimo': {
    id: 'massive-mimo',
    kind: 'massive-mimo-3d',
    labelZh: '64T64R Massive MIMO 阵面正前三维多用户赋形束',
    gainText: '25 dBi',
    hpbwText: '3D 多波束',
    featureText: '阵面中心 +z 向前多用户空分赋形',
    palette: 'rf-cyan',
    originX: 0.5,
    originY: 0.48,
    radiusScale: 0.42,
    boresightDeg: -52,
    hpbwDeg: 14,
    broadsideHeadOn: 'mimo-3d-front',
    figureTag: '图 8.A',
  },
  'anechoic-chamber': {
    id: 'anechoic-chamber',
    kind: 'ota-dual-plane',
    labelZh: '全电波暗室转台阵面法向 OTA 双平面标定图',
    gainText: '±0.3 dB',
    hpbwText: 'E / H 双切面',
    featureText: '沿阵面朝向指向暗室静区',
    palette: 'rf-cyan',
    originX: 0.53,
    originY: 0.41,
    radiusScale: 0.42,
    boresightDeg: 10,
    hpbwDeg: 22,
    figureTag: '图 8.C',
  },
  'prop-los-hsr': {
    id: 'prop-los-hsr',
    kind: 'los-macro-relay',
    labelZh: '铁塔微波抛物面与扇区沿第一菲涅耳区视距主瓣',
    gainText: '18 / 36 dBi',
    hpbwText: '65° + 2.5°',
    featureText: '由左侧发射天线起射 · 锁定远端塔',
    palette: 'rf-cyan',
    originX: 0.2,
    originY: 0.41,
    radiusScale: 0.62,
    boresightDeg: -5,
    hpbwDeg: 46,
    figureTag: '图 9.A',
  },
  'prop-ground-wave': {
    id: 'prop-ground-wave',
    kind: 'ground-wave-hfswr',
    labelZh: '海岸十元垂直单极子阵掠海低仰角地波主瓣',
    gainText: '14 dBi',
    hpbwText: '掠海 0°–15°',
    featureText: '垂直极化 · 贴海面曲率绕射超视距',
    palette: 'rf-emerald',
    originX: 0.25,
    originY: 0.52,
    radiusScale: 0.58,
    boresightDeg: -15,
    hpbwDeg: 24,
    showGroundHorizon: true,
    figureTag: '图 9.C',
  },
  'prop-troposcatter': {
    id: 'prop-troposcatter',
    kind: 'troposcatter-cband',
    labelZh: 'C 波段山脊双抛物面直指对流层散射体窄波束',
    gainText: '40 dBi',
    hpbwText: '仰角 1°–3°',
    featureText: '4.4–5.0 GHz · 锁定公共散射体',
    palette: 'rf-amber',
    originX: 0.17,
    originY: 0.58,
    radiusScale: 0.6,
    boresightDeg: -22,
    hpbwDeg: 10,
    showGroundHorizon: true,
    figureTag: '图 10.A',
  },
  'prop-skywave-hf': {
    id: 'prop-skywave-hf',
    kind: 'skywave-hf-oth',
    labelZh: '短波架高水平阵（h≈0.75λ）低起飞仰角天波瓣',
    gainText: '12–16 dBi',
    hpbwText: '起飞 Δ≈18°',
    featureText: '水平极化 · 地面镜像塑形直指 F2 层',
    palette: 'rf-amber',
    originX: 0.23,
    originY: 0.51,
    radiusScale: 0.56,
    boresightDeg: -31,
    hpbwDeg: 24,
    showGroundHorizon: true,
    figureTag: '图 11.A',
  },
  'prop-urban-multipath': {
    id: 'prop-urban-multipath',
    kind: 'urban-downtilt',
    labelZh: '楼顶 5G 电下倾定向扇区向街谷覆盖波束',
    gainText: '17.5 dBi',
    hpbwText: '电下倾 −8°',
    featureText: '由楼顶面板起射 · 控区覆盖峡谷',
    palette: 'rf-cyan',
    originX: 0.2,
    originY: 0.21,
    radiusScale: 0.58,
    boresightDeg: 35,
    hpbwDeg: 50,
    figureTag: '图 12.A',
  },
  'ris-metasurface': {
    id: 'ris-metasurface',
    kind: 'ris-holographic',
    labelZh: '水平变容动态超表面（MSA）法向上方全息电扫束',
    gainText: '28 dBi',
    hpbwText: 'HPBW 6.5°',
    featureText: '阵面中心起射 · ±55° 无移相器电扫',
    palette: 'rf-violet',
    originX: 0.49,
    originY: 0.47,
    radiusScale: 0.46,
    boresightDeg: -66,
    scanCenterDeg: -90,
    hpbwDeg: 13,
    scanSectorDeg: 55,
    figureTag: '图 12.C',
  },
};

/**
 * Plate-B (and distinct scene-plate) physical pose & phase-center calibration overrides.
 * Every single Plate B photograph in ANTENNA_GALLERY_LIST with its own scene geometry is calibrated here.
 */
export const PLATE_FIGURE_OVERRIDES: Record<string, Partial<RadiationPatternProfile>> = {
  '图 2.B': {
    kind: 'magnetic-loop-rdf',
    labelZh: '小磁环 E 面全向圆（蓝）× 水平 H 面 8 字测向（橙）',
    gainText: '1.76 dBi',
    hpbwText: 'E 面全向 · H 面零深 > 30 dB',
    featureText: '环面内等幅成圆 · 垂直环面（⊙）为锐利测向零点',
    palette: 'rf-cyan',
    secondaryDotColor: '#fbbf24',
    topBadgeText: 'E/H 双切面方向图 · 环心法向零点',
    originX: 0.612,
    originY: 0.28,
    radiusScale: 0.3,
    boresightDeg: 0,
    broadsideHeadOn: 'loop-eh-dual',
    primaryLabel: '⊙ 零点 Null（垂直环面）',
    isBidirectional: false,
    figureTag: '图 2.B',
  },
  '图 4.B': {
    labelZh: '车载金属车顶 λ/4 垂直鞭状单极子环面方向图',
    originX: 0.5,
    originY: 0.51,
    radiusScale: 0.44,
    boresightDeg: -90,
    showGroundHorizon: true,
    figureTag: '图 4.B',
  },
  '图 4.F': {
    labelZh: '楼顶 V 形双轴向螺旋星地追踪双向 RHCP 波束',
    gainText: '13.2 dBic × 2',
    hpbwText: 'HPBW 36°',
    featureText: '左右双螺旋各自沿轴向斜指卫星仰角',
    originX: 0.67,
    originY: 0.39,
    radiusScale: 0.42,
    boresightDeg: -48,
    showCpSwirl: true,
    figureTag: '图 4.F',
  },
  '图 4.H': {
    labelZh: 'EMC 暗室三脚架对数周期阵水平正对被测件波束',
    originX: 0.4,
    originY: 0.48,
    radiusScale: 0.44,
    boresightDeg: -6,
    figureTag: '图 4.H',
  },
  '图 4.J': {
    labelZh: '四元螺旋干涉仪横向阵前向超宽带圆极化波束',
    gainText: '4.2 dBic / 元',
    hpbwText: 'HPBW 75°',
    featureText: '沿顶杆阵元朝前右方向宽角测向',
    originX: 0.51,
    originY: 0.21,
    radiusScale: 0.44,
    boresightDeg: 22,
    broadsideHeadOn: undefined,
    showCpSwirl: true,
    figureTag: '图 4.J',
  },
  '图 5.B': {
    labelZh: '舰载倾斜平板 AESA 终端法向电扫笔形波束',
    originX: 0.47,
    originY: 0.37,
    radiusScale: 0.46,
    boresightDeg: -52,
    scanCenterDeg: -52,
    scanSectorDeg: 52,
    figureTag: '图 5.B',
  },
  '图 6.H': {
    labelZh: '6U 立方星三折展开反射阵法向高增益深空波束',
    originX: 0.29,
    originY: 0.5,
    radiusScale: 0.48,
    boresightDeg: -8,
    figureTag: '图 6.H',
  },
  '图 7.B': {
    labelZh: '船桅旋转水平波导缝隙雷达水平扇形扫描波束',
    gainText: '26 dBi',
    hpbwText: '方位 1.8° · 360° 扫描',
    featureText: '由船桅转轴起射 · 水平窄笔束全向扫海',
    originX: 0.5,
    originY: 0.29,
    radiusScale: 0.46,
    boresightDeg: 12,
    broadsideHeadOn: undefined,
    figureTag: '图 7.B',
  },
  '图 7.D': {
    labelZh: '车头 77 GHz 雷达宽发窄收双波束（橙 TX 宽发 · 蓝 RX 窄收）',
    gainText: 'TX 宽发照明',
    hpbwText: 'RX 窄收锁定',
    featureText: '宽波束覆盖前向多车道 · 窄波束高分辨锁定角反射靶',
    palette: 'rf-amber',
    secondaryDotColor: '#38bdf8',
    originX: 0.48,
    originY: 0.57,
    radiusScale: 0.46,
    boresightDeg: -24,
    hpbwDeg: 52,
    scanCenterDeg: -24,
    scanSectorDeg: 44,
    broadsideHeadOn: undefined,
    primaryLabel: 'TX 宽发',
    figureTag: '图 7.D',
  },
  '图 8.B': {
    labelZh: '楼顶三扇区 5G Massive MIMO 双向倾角多用户波束',
    gainText: '25 dBi',
    hpbwText: '三扇区 3D 赋形',
    featureText: '左右 AAU 阵面分别向城区电下倾发射',
    originX: 0.68,
    originY: 0.34,
    radiusScale: 0.34,
    boresightDeg: 8,
    broadsideHeadOn: undefined,
    figureTag: '图 8.B',
  },
  '图 9.B': {
    kind: 'luneburg-dual',
    labelZh: '高铁龙伯双球介质透镜沿铁路线双向极窄走廊波束',
    gainText: '21 dBi',
    hpbwText: '双向 ±7°',
    featureText: '由双龙伯球心起射 · 沿动车轨道双发',
    palette: 'rf-cyan',
    originX: 0.79,
    originY: 0.29,
    radiusScale: 0.6,
    boresightDeg: 169,
    hpbwDeg: 14,
    isBidirectional: true,
    figureTag: '图 9.B',
  },
};

export function getPatternProfileForPlate(
  antennaId: string,
  figureCode?: string,
): RadiationPatternProfile {
  const base = ANTENNA_PATTERN_PROFILES[antennaId] ?? ANTENNA_PATTERN_PROFILES['dipole-loop'];
  if (figureCode && PLATE_FIGURE_OVERRIDES[figureCode]) {
    return {
      ...base,
      ...PLATE_FIGURE_OVERRIDES[figureCode],
    };
  }
  return base;
}

function buildPolarPath(
  cx: number,
  cy: number,
  maxR: number,
  boresightRad: number,
  evalFn: (deltaRad: number) => number,
  steps = 180,
  scaleFactor = 1,
): { path: string; samples: number[]; peak: number } {
  const samples: number[] = [];
  let peak = 0;
  const pts: string[] = [];

  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const delta = t - boresightRad;
    const amp = clamp01(evalFn(delta));
    samples.push(amp);
    if (amp > peak) peak = amp;
    const r = amp * maxR * scaleFactor;
    const x = cx + r * Math.cos(t);
    const y = cy + r * Math.sin(t);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push('Z');
  return { path: pts.join(' '), samples, peak };
}

/**
 * Generates subtle pseudo-3D latitude / meridian wireframe arcs rotated to match
 * the antenna's exact physical boresight orientation.
 */
function buildVolumeRibs(
  cx: number,
  cy: number,
  maxR: number,
  boresightRad: number,
  kind: PatternPresetKind,
): string[] {
  const ribs: string[] = [];

  if (kind === 'dipole-halfwave' || kind === 'magnetic-loop-rdf' || kind === 'scale-compare') {
    // 3D perspective equatorial torus aligned with the broadside plane (major axis = boresightRad)
    ribs.push(buildRotatedEllipsePath(cx, cy, maxR * 0.94, maxR * 0.25, boresightRad, 72));
    // Secondary perspective meridian contour offset slightly along dipole/loop axis
    const axisX = -Math.sin(boresightRad);
    const axisY = Math.cos(boresightRad);
    ribs.push(
      buildRotatedEllipsePath(
        cx - axisX * maxR * 0.14,
        cy - axisY * maxR * 0.14,
        maxR * 0.72,
        maxR * 0.17,
        boresightRad,
        60,
      ),
    );
    return ribs;
  }

  if (kind === 'monopole-gp') {
    // 3D horizontal omnidirectional perspective ellipse hugging the upper lobe peak
    ribs.push(buildEllipsePath(cx, cy - maxR * 0.28, maxR * 0.88, maxR * 0.22, 72));
    return ribs;
  }

  // Directional beams: elliptical 3D cross-sectional rings at 42% and 72% along the main beam axis
  const fractions = [0.42, 0.72];
  const cosB = Math.cos(boresightRad);
  const sinB = Math.sin(boresightRad);
  const perpX = -sinB;
  const perpY = cosB;

  for (const frac of fractions) {
    let halfAng = 0.08;
    for (let deg = 2; deg <= 75; deg += 2) {
      const rad = deg * DEG_TO_RAD;
      if (evaluateNormalizedPattern(kind, rad) >= frac) {
        halfAng = rad;
      } else {
        break;
      }
    }
    const dist = maxR * frac;
    const halfW = Math.max(4.5, dist * Math.sin(halfAng));
    const depth = halfW * 0.34;
    const midX = cx + dist * cosB;
    const midY = cy + dist * sinB;

    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const phi = (i / 48) * Math.PI * 2;
      const u = Math.cos(phi) * halfW;
      const v = Math.sin(phi) * depth;
      const x = midX + u * perpX + v * cosB;
      const y = midY + u * perpY + v * sinB;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    ribs.push(pts.join(' '));
  }

  return ribs;
}

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  centerRad: number,
  halfAngleRad: number,
): string {
  const a1 = centerRad - halfAngleRad;
  const a2 = centerRad + halfAngleRad;
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2);
  const y2 = cy + r * Math.sin(a2);
  const largeArc = halfAngleRad * 2 > Math.PI ? 1 : 0;
  return `M${cx.toFixed(1)},${cy.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 ${largeArc},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
}

function buildArcPath(
  cx: number,
  cy: number,
  r: number,
  centerRad: number,
  halfAngleRad: number,
): string {
  const a1 = centerRad - halfAngleRad;
  const a2 = centerRad + halfAngleRad;
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2);
  const y2 = cy + r * Math.sin(a2);
  const largeArc = halfAngleRad * 2 > Math.PI ? 1 : 0;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 ${largeArc},1 ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

/**
 * Builds head-on +z broadside aperture radiation geometry for 90° top-down / front-on photos
 * (图 4.I dual planar spirals, 图 7.A horizontal slotted waveguide, 图 7.C 77 GHz vertical patch columns,
 * 图 8.A front-on 64T64R Massive MIMO AAU).
 */
function buildBroadsideHeadOnData(
  profile: RadiationPatternProfile,
  width: number,
  height: number,
  cx: number,
  cy: number,
  maxR: number,
): RadiationPatternSvgData {
  const mode = profile.broadsideHeadOn!;
  const gridRings = [
    { r: maxR * 0.36, dbLabel: '−3 dB' },
    { r: maxR * 0.68, dbLabel: '−10 dB' },
    { r: maxR * 1.0, dbLabel: '−20 dB' },
  ];
  const samples = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return clamp01(0.55 + 0.45 * Math.abs(Math.cos(a)));
  });

  if (mode === 'circular-cp') {
    // 图 4.I: Left Archimedean spiral at (cx, cy) + Right Equiangular spiral at (0.74*width, 0.50*height)
    const primaryPath = buildEllipsePath(cx, cy, maxR, maxR, 72);
    const corePath = buildEllipsePath(cx, cy, maxR * 0.58, maxR * 0.58, 56);
    const volumeRibPaths = [
      buildEllipsePath(cx, cy, maxR * 0.8, maxR * 0.8, 60),
      buildEllipsePath(cx, cy, maxR * 0.94, maxR * 0.32, 56),
      buildEllipsePath(cx, cy, maxR * 0.32, maxR * 0.94, 56),
    ];
    const cx2 = width * 0.74;
    const cy2 = height * 0.5;
    const secondaryLobes: SecondaryLobeGeometry[] = [
      {
        path: buildEllipsePath(cx2, cy2, maxR, maxR, 72),
        corePath: buildEllipsePath(cx2, cy2, maxR * 0.58, maxR * 0.58, 56),
        stroke: '#7dd3fc',
        fill: 'rgba(56, 189, 248, 0.42)',
        cx: cx2,
        cy: cy2,
        isOutOfPlane: true,
      },
    ];
    return {
      profile,
      width,
      height,
      cx,
      cy,
      maxR,
      primaryPath,
      corePath,
      volumeRibPaths,
      secondaryLobes,
      gridRings,
      boresightEnd: { x: cx, y: cy },
      hpbwWedgePath: null,
      scanSectorPath: null,
      isHeadOnBroadside: true,
      peakNormalized: 1.0,
      samples,
    };
  }

  if (mode === 'fan-vertical') {
    // 图 7.A: Horizontal 8-slot WR-90 waveguide -> Fourier duality: narrow horizontal azimuth x wide vertical elevation fan
    const rx = maxR * 0.24;
    const ry = maxR * 0.98;
    const primaryPath = buildEllipsePath(cx, cy, rx, ry, 72);
    const corePath = buildEllipsePath(cx, cy, rx * 0.58, ry * 0.62, 56);
    const volumeRibPaths = [
      buildEllipsePath(cx, cy, rx * 0.8, ry * 0.82, 56),
      `M${(cx - rx * 1.15).toFixed(1)},${cy.toFixed(1)} L${(cx + rx * 1.15).toFixed(1)},${cy.toFixed(1)}`,
      `M${cx.toFixed(1)},${(cy - ry * 1.04).toFixed(1)} L${cx.toFixed(1)},${(cy + ry * 1.04).toFixed(1)}`,
    ];
    const sideOffset = maxR * 0.44;
    const secondaryLobes: SecondaryLobeGeometry[] = [
      {
        path: buildEllipsePath(cx - sideOffset, cy, maxR * 0.085, ry * 0.56, 48),
        corePath: '',
        stroke: 'rgba(253, 186, 116, 0.78)',
        fill: 'rgba(251, 146, 60, 0.22)',
        dashed: true,
      },
      {
        path: buildEllipsePath(cx + sideOffset, cy, maxR * 0.085, ry * 0.56, 48),
        corePath: '',
        stroke: 'rgba(253, 186, 116, 0.78)',
        fill: 'rgba(251, 146, 60, 0.22)',
        dashed: true,
      },
    ];
    return {
      profile,
      width,
      height,
      cx,
      cy,
      maxR,
      primaryPath,
      corePath,
      volumeRibPaths,
      secondaryLobes,
      gridRings,
      boresightEnd: { x: cx, y: cy },
      hpbwWedgePath: null,
      scanSectorPath: null,
      isHeadOnBroadside: true,
      peakNormalized: 1.0,
      samples,
    };
  }

  if (mode === 'fan-horizontal') {
    // 图 7.C: 77 GHz 3T4R Asymmetric PCB — Left 3-col TX wide fan beam (warm amber) + Right 4-col RX narrow high-res beam (cool cyan)
    const txRx = maxR * 0.78;
    const txRy = maxR * 0.25;
    const primaryPath = buildEllipsePath(cx, cy, txRx, txRy, 72);
    const corePath = buildEllipsePath(cx, cy, txRx * 0.6, txRy * 0.56, 56);
    const volumeRibPaths = [
      buildEllipsePath(cx, cy, txRx * 0.82, txRy * 0.78, 56),
      `M${(cx - txRx * 1.04).toFixed(1)},${cy.toFixed(1)} L${(cx + txRx * 1.04).toFixed(1)},${cy.toFixed(1)}`,
      `M${cx.toFixed(1)},${(cy - txRy * 1.25).toFixed(1)} L${cx.toFixed(1)},${(cy + txRy * 1.25).toFixed(1)}`,
    ];

    const rxCx = width * 0.69;
    const rxCy = cy;
    const rxRx = maxR * 0.34;
    const rxRy = maxR * 0.24;
    const sideOffset = maxR * 0.44;

    const secondaryLobes: SecondaryLobeGeometry[] = [
      // Left TX weak elevation sidelobes (warm amber dashed)
      {
        path: buildEllipsePath(cx, cy - sideOffset, txRx * 0.56, maxR * 0.085, 48),
        corePath: '',
        stroke: 'rgba(253, 186, 116, 0.75)',
        fill: 'rgba(251, 146, 60, 0.18)',
        dashed: true,
      },
      {
        path: buildEllipsePath(cx, cy + sideOffset, txRx * 0.56, maxR * 0.085, 48),
        corePath: '',
        stroke: 'rgba(253, 186, 116, 0.75)',
        fill: 'rgba(251, 146, 60, 0.18)',
        dashed: true,
      },
      // Right 4-col RX narrow azimuth main lobe (cool cyan, independent phase center over right 4 RX columns)
      {
        path: buildEllipsePath(rxCx, rxCy, rxRx, rxRy, 64),
        corePath: buildEllipsePath(rxCx, rxCy, rxRx * 0.58, rxRy * 0.56, 48),
        stroke: '#7dd3fc',
        fill: 'rgba(14, 165, 233, 0.52)',
        cx: rxCx,
        cy: rxCy,
        isOutOfPlane: true,
        label: 'RX 窄收 (+z)',
        labelPos: { x: rxCx - 28, y: rxCy - rxRy - 10 },
      },
      // Right RX subtle elevation sidelobes (cool cyan dashed)
      {
        path: buildEllipsePath(rxCx, rxCy - sideOffset, rxRx * 0.66, maxR * 0.08, 40),
        corePath: '',
        stroke: 'rgba(125, 211, 252, 0.72)',
        fill: 'rgba(56, 189, 248, 0.18)',
        dashed: true,
      },
      {
        path: buildEllipsePath(rxCx, rxCy + sideOffset, rxRx * 0.66, maxR * 0.08, 40),
        corePath: '',
        stroke: 'rgba(125, 211, 252, 0.72)',
        fill: 'rgba(56, 189, 248, 0.18)',
        dashed: true,
      },
    ];
    return {
      profile,
      width,
      height,
      cx,
      cy,
      maxR,
      primaryPath,
      corePath,
      volumeRibPaths,
      secondaryLobes,
      gridRings,
      boresightEnd: { x: cx, y: cy },
      hpbwWedgePath: null,
      scanSectorPath: null,
      isHeadOnBroadside: true,
      peakNormalized: 1.0,
      samples,
    };
  }

  if (mode === 'loop-eh-dual') {
    // 图 2.B: Face-on vertical small magnetic loop (loop plane = screen = E-plane omnidirectional circle;
    // horizontal ground plane = H-plane perspective figure-8 with sharp RDF nulls perpendicular to loop ⊙)
    const R = maxR * 0.82;
    const perspY = 0.34;
    const primaryPath = buildEllipsePath(cx, cy, R, R, 72);
    const corePath = buildEllipsePath(cx, cy, R * 0.66, R * 0.66, 56);

    // 3D perspective horizontal ground-plane figure-8: r(phi) = |cos(phi)| projected with y-foreshortening
    const buildPerspFig8 = (scale: number, steps: number): string => {
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const phi = (i / steps) * Math.PI * 2;
        const amp = Math.abs(Math.cos(phi));
        const r = R * scale * amp;
        const x = cx + r * Math.cos(phi);
        const y = cy + r * perspY * Math.sin(phi);
        pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return `${pts.join(' ')} Z`;
    };

    const hPlaneOuter = buildPerspFig8(1.0, 128);
    const hPlaneCore = buildPerspFig8(0.68, 96);

    const volumeRibPaths = [
      // Horizontal H-plane reference ellipse cutting the equator of the vertical E-plane circle
      buildEllipsePath(cx, cy, R * 1.0, R * perspY, 72),
      // Horizontal maxima axis along the loop plane (left <-> right)
      `M${(cx - R * 1.08).toFixed(1)},${cy.toFixed(1)} L${(cx + R * 1.08).toFixed(1)},${cy.toFixed(1)}`,
    ];

    const secondaryLobes: SecondaryLobeGeometry[] = [
      // Subtle E-plane outer contour ring carrying the E-plane label
      {
        path: buildEllipsePath(cx, cy, R, R, 72),
        corePath: '',
        stroke: 'rgba(125, 211, 252, 0.88)',
        fill: 'none',
        dashed: true,
        label: 'E 面（环面）：全向圆',
        labelPos: { x: Math.max(12, cx - R * 2.08), y: Math.max(18, cy - R * 0.76) },
      },
      // Warm amber 3D-perspective horizontal H-plane figure-8 rendered cleanly on top
      {
        path: hPlaneOuter,
        corePath: hPlaneCore,
        stroke: '#fbbf24',
        fill: 'rgba(245, 158, 11, 0.44)',
        renderOnTop: true,
        label: 'H 面（水平）：8 字测向',
        labelPos: { x: cx + 12, y: cy + 29 },
      },
    ];

    const loopGridRings = [
      { r: R * 0.42, dbLabel: '' },
      { r: R * 0.72, dbLabel: '' },
      { r: R * 1.0, dbLabel: '0 dB' },
    ];

    return {
      profile,
      width,
      height,
      cx,
      cy,
      maxR: R,
      primaryPath,
      corePath,
      volumeRibPaths,
      secondaryLobes,
      gridRings: loopGridRings,
      boresightEnd: { x: cx + R * 1.06, y: cy },
      hpbwWedgePath: null,
      scanSectorPath: null,
      isHeadOnBroadside: true,
      peakNormalized: 1.0,
      samples: Array.from({ length: 72 }, () => 1.0),
    };
  }

  // mode === 'mimo-3d-front' (图 8.A): 3D foreshortened MU-MIMO user beams projecting forward toward viewer
  const primaryRad = profile.boresightDeg * DEG_TO_RAD;
  const primary = buildPolarPath(
    cx,
    cy,
    maxR * 0.94,
    primaryRad,
    (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
    144,
  );
  const core = buildPolarPath(
    cx,
    cy,
    maxR * 0.68,
    primaryRad,
    (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
    120,
  );
  const volumeRibPaths = [
    ...buildVolumeRibs(cx, cy, maxR * 0.94, primaryRad, 'massive-mimo-3d'),
    // Central broadside +z aperture reference contour
    buildEllipsePath(cx, cy, maxR * 0.34, maxR * 0.44, 56),
  ];

  const userBeams = [
    { deg: -140, stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.44)', scale: 0.88 },
    { deg: 26, stroke: '#c084fc', fill: 'rgba(192, 132, 252, 0.44)', scale: 0.84 },
  ];
  const secondaryLobes: SecondaryLobeGeometry[] = userBeams.map((b) => {
    const rad = b.deg * DEG_TO_RAD;
    const lobe = buildPolarPath(
      cx,
      cy,
      maxR * b.scale,
      rad,
      (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
      144,
    );
    const inner = buildPolarPath(
      cx,
      cy,
      maxR * b.scale * 0.66,
      rad,
      (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
      110,
    );
    return {
      path: lobe.path,
      corePath: inner.path,
      stroke: b.stroke,
      fill: b.fill,
      boresightEnd: {
        x: cx + maxR * b.scale * 1.05 * Math.cos(rad),
        y: cy + maxR * b.scale * 1.05 * Math.sin(rad),
      },
    };
  });

  return {
    profile,
    width,
    height,
    cx,
    cy,
    maxR,
    primaryPath: primary.path,
    corePath: core.path,
    volumeRibPaths,
    secondaryLobes,
    gridRings: [
      { r: maxR * 0.35, dbLabel: '−20 dB' },
      { r: maxR * 0.68, dbLabel: '−10 dB' },
      { r: maxR * 1.0, dbLabel: '0 dB' },
    ],
    boresightEnd: {
      x: cx + maxR * 0.98 * Math.cos(primaryRad),
      y: cy + maxR * 0.98 * Math.sin(primaryRad),
    },
    hpbwWedgePath: null,
    scanSectorPath: null,
    isHeadOnBroadside: true,
    peakNormalized: primary.peak,
    samples: primary.samples,
  };
}

/**
 * Builds the complete SVG geometry bundle for rendering a 50%-translucent
 * scientific radiation pattern overlay calibrated to an antenna photo.
 */
export function buildRadiationPatternSvgData(
  profile: RadiationPatternProfile,
  width = 400,
  height = 300,
): RadiationPatternSvgData {
  const cx = width * profile.originX;
  const cy = height * profile.originY;
  const maxR = Math.min(width, height) * profile.radiusScale;

  if (profile.broadsideHeadOn) {
    return buildBroadsideHeadOnData(profile, width, height, cx, cy, maxR);
  }

  const boresightRad = profile.boresightDeg * DEG_TO_RAD;

  const primary = buildPolarPath(
    cx,
    cy,
    maxR,
    boresightRad,
    (d) => evaluateNormalizedPattern(profile.kind, d),
    180,
    1.0,
  );

  // Inner -3 dB hot-core contour for volumetric depth
  const core = buildPolarPath(
    cx,
    cy,
    maxR,
    boresightRad,
    (d) => {
      const amp = evaluateNormalizedPattern(profile.kind, d);
      return amp > 0.32 ? amp * 0.72 : amp * 0.45;
    },
    144,
    1.0,
  );

  const volumeRibPaths = buildVolumeRibs(cx, cy, maxR, boresightRad, profile.kind);

  // Secondary lobes / companion antennas calibrated to exact photo geometry
  const secondaryLobes: SecondaryLobeGeometry[] = [];

  if (profile.figureTag === '图 1.A') {
    // Foreground 3.5 GHz microstrip patch on bench at (0.57, 0.68): +z broadside dome
    const px = width * 0.57;
    const py = height * 0.68;
    const pr = Math.min(width, height) * 0.16;
    secondaryLobes.push({
      path: buildEllipsePath(px, py, pr, pr * 0.78, 56),
      corePath: buildEllipsePath(px, py, pr * 0.55, pr * 0.43, 44),
      stroke: '#fbbf24',
      fill: 'rgba(251, 191, 36, 0.42)',
      cx: px,
      cy: py,
      isOutOfPlane: true,
    });
  } else if (profile.figureTag === '图 2.A') {
    // Right vertical copper magnetic loop at (0.76, 0.36): loop-plane omnidirectional ring
    const lx = width * 0.76;
    const ly = height * 0.36;
    const lr = Math.min(width, height) * 0.21;
    secondaryLobes.push({
      path: buildEllipsePath(lx, ly, lr, lr, 64),
      corePath: buildEllipsePath(lx, ly, lr * 0.58, lr * 0.58, 48),
      stroke: '#fbbf24',
      fill: 'rgba(251, 191, 36, 0.34)',
      dashed: true,
      cx: lx,
      cy: ly,
    });
  } else if (profile.figureTag === '图 4.F') {
    // Left rooftop V-shaped axial helix at (0.35, 0.39) shooting UP-LEFT along coil (-132 deg)
    const lx = width * 0.35;
    const ly = height * 0.39;
    const leftRad = -132 * DEG_TO_RAD;
    const leftLobe = buildPolarPath(
      lx,
      ly,
      maxR,
      leftRad,
      (d) => evaluateNormalizedPattern('helical-rhcp', d),
      144,
    );
    const leftCore = buildPolarPath(
      lx,
      ly,
      maxR * 0.7,
      leftRad,
      (d) => evaluateNormalizedPattern('helical-rhcp', d),
      110,
    );
    secondaryLobes.push({
      path: leftLobe.path,
      corePath: leftCore.path,
      stroke: '#7dd3fc',
      fill: 'rgba(56, 189, 248, 0.42)',
      cx: lx,
      cy: ly,
      boresightEnd: {
        x: lx + maxR * 1.06 * Math.cos(leftRad),
        y: ly + maxR * 1.06 * Math.sin(leftRad),
      },
    });
  } else if (profile.figureTag === '图 7.B') {
    // Shipboard rotating marine radar bar: subtle 360 deg horizontal sweep halo centered on mast hub
    volumeRibPaths.push(buildEllipsePath(cx, cy, maxR * 0.96, maxR * 0.26, 72));
  } else if (profile.figureTag === '图 7.D') {
    // Automotive 77 GHz bumper radar: override primary into wider TX illumination fan (amber)
    // and superimpose sharp RX narrow receive beam (cool cyan) locking onto the right-hand corner reflector target
    const txWide = buildPolarPath(
      cx,
      cy,
      maxR * 0.84,
      boresightRad,
      (d) => {
        const absA = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        const main = Math.exp(-Math.pow(absA / 0.54, 2.2));
        const side = 0.08 * Math.exp(-Math.pow((absA - 1.15) / 0.26, 2));
        return clamp01(Math.max(main, side));
      },
      144,
    );
    const txCore = buildPolarPath(
      cx,
      cy,
      maxR * 0.56,
      boresightRad,
      (d) => {
        const absA = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        return clamp01(Math.exp(-Math.pow(absA / 0.5, 2.2)));
      },
      110,
    );
    primary.path = txWide.path;
    primary.peak = txWide.peak;
    primary.samples = txWide.samples;
    core.path = txCore.path;

    const rxNarrow = buildPolarPath(
      cx,
      cy,
      maxR * 1.14,
      boresightRad,
      (d) => {
        const absA = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        const main = Math.exp(-Math.pow(absA / 0.145, 2));
        const s1 = 0.14 * Math.exp(-Math.pow((absA - 0.36) / 0.08, 2));
        return clamp01(Math.max(main, s1));
      },
      160,
    );
    const rxNarrowCore = buildPolarPath(
      cx,
      cy,
      maxR * 0.82,
      boresightRad,
      (d) => {
        const absA = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        return clamp01(Math.exp(-Math.pow(absA / 0.13, 2)));
      },
      120,
    );
    const rxTipX = cx + maxR * 1.18 * Math.cos(boresightRad);
    const rxTipY = cy + maxR * 1.18 * Math.sin(boresightRad);
    secondaryLobes.push({
      path: rxNarrow.path,
      corePath: rxNarrowCore.path,
      stroke: '#7dd3fc',
      fill: 'rgba(14, 165, 233, 0.58)',
      boresightEnd: { x: rxTipX, y: rxTipY },
      label: 'RX 窄收',
      labelPos: { x: rxTipX - 42, y: rxTipY - 12 },
      renderOnTop: true,
    });
  } else if (profile.figureTag === '图 8.B') {
    // Rooftop 3-sector 5G AAU: right panel 2 additional MU-MIMO beams (-10 deg & +26 deg)
    // + independent-origin left panel at (0.36, 0.34) shooting LEFT-DOWNTILT (+172 deg)
    const rightExtras = [
      { deg: -10, stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.42)', scale: 0.9 },
      { deg: 26, stroke: '#c084fc', fill: 'rgba(192, 132, 252, 0.42)', scale: 0.86 },
    ];
    for (const b of rightExtras) {
      const rad = b.deg * DEG_TO_RAD;
      const lobe = buildPolarPath(
        cx,
        cy,
        maxR * b.scale,
        rad,
        (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
        128,
      );
      const inner = buildPolarPath(
        cx,
        cy,
        maxR * b.scale * 0.66,
        rad,
        (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
        96,
      );
      secondaryLobes.push({
        path: lobe.path,
        corePath: inner.path,
        stroke: b.stroke,
        fill: b.fill,
      });
    }
    const lx = width * 0.36;
    const ly = height * 0.34;
    const leftRad = 172 * DEG_TO_RAD;
    const leftLobe = buildPolarPath(
      lx,
      ly,
      maxR,
      leftRad,
      (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
      128,
    );
    const leftCore = buildPolarPath(
      lx,
      ly,
      maxR * 0.68,
      leftRad,
      (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
      96,
    );
    secondaryLobes.push({
      path: leftLobe.path,
      corePath: leftCore.path,
      stroke: '#38bdf8',
      fill: 'rgba(56, 189, 248, 0.44)',
      cx: lx,
      cy: ly,
      boresightEnd: {
        x: lx + maxR * 1.06 * Math.cos(leftRad),
        y: ly + maxR * 1.06 * Math.sin(leftRad),
      },
    });
  } else if (profile.kind === 'massive-mimo-3d') {
    const beams = [
      { offsetDeg: -26, stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.44)', scale: 0.88 },
      { offsetDeg: 26, stroke: '#c084fc', fill: 'rgba(192, 132, 252, 0.44)', scale: 0.84 },
    ];
    for (const b of beams) {
      const rad = (profile.boresightDeg + b.offsetDeg) * DEG_TO_RAD;
      const lobe = buildPolarPath(
        cx,
        cy,
        maxR * b.scale,
        rad,
        (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
        144,
      );
      const inner = buildPolarPath(
        cx,
        cy,
        maxR * b.scale * 0.68,
        rad,
        (d) => evaluateNormalizedPattern('massive-mimo-3d', d),
        120,
      );
      secondaryLobes.push({
        path: lobe.path,
        corePath: inner.path,
        stroke: b.stroke,
        fill: b.fill,
      });
    }
  } else if (profile.kind === 'ota-dual-plane') {
    // Orthogonal H-plane calibrated cut superimposed in warm amber
    const hCut = buildPolarPath(
      cx,
      cy,
      maxR * 0.92,
      boresightRad,
      (d) => {
        const absA = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        const main = Math.exp(-Math.pow(absA / 0.34, 2));
        const side = 0.14 * Math.exp(-Math.pow((absA - 0.85) / 0.22, 2));
        return clamp01(Math.max(main, side));
      },
      144,
    );
    secondaryLobes.push({
      path: hCut.path,
      corePath: '',
      stroke: '#fbbf24',
      fill: 'rgba(251, 191, 36, 0.24)',
      dashed: true,
    });
  } else if (profile.kind === 'los-macro-relay') {
    // Companion narrow microwave dish relay beam aligned straight along First Fresnel Zone
    const relay = buildPolarPath(
      cx,
      cy,
      maxR * 1.12,
      boresightRad,
      (d) => evaluateNormalizedPattern('parabolic-dish', d),
      144,
    );
    secondaryLobes.push({
      path: relay.path,
      corePath: '',
      stroke: '#fbbf24',
      fill: 'rgba(251, 191, 36, 0.44)',
    });
  }

  const gridRings = [
    { r: maxR * 0.35, dbLabel: '−20 dB' },
    { r: maxR * 0.68, dbLabel: '−10 dB' },
    { r: maxR * 1.0, dbLabel: '0 dB' },
  ];

  const boresightLen = maxR * 1.08;
  const boresightEnd = {
    x: cx + boresightLen * Math.cos(boresightRad),
    y: cy + boresightLen * Math.sin(boresightRad),
  };

  const isOmni =
    profile.kind === 'dipole-halfwave' ||
    profile.kind === 'magnetic-loop-rdf' ||
    profile.kind === 'monopole-gp' ||
    profile.kind === 'pifa-smartphone' ||
    profile.kind === 'scale-compare';

  const hpbwWedgePath = !isOmni
    ? buildWedgePath(cx, cy, maxR * 0.98, boresightRad, profile.hpbwDeg * 0.5 * DEG_TO_RAD)
    : null;

  const scanCenterRad = (profile.scanCenterDeg ?? profile.boresightDeg) * DEG_TO_RAD;
  const scanSectorPath = profile.scanSectorDeg
    ? buildArcPath(cx, cy, maxR * 1.04, scanCenterRad, profile.scanSectorDeg * DEG_TO_RAD)
    : null;

  return {
    profile,
    width,
    height,
    cx,
    cy,
    maxR,
    primaryPath: primary.path,
    corePath: core.path,
    volumeRibPaths,
    secondaryLobes,
    gridRings,
    boresightEnd,
    hpbwWedgePath,
    scanSectorPath,
    isHeadOnBroadside: false,
    peakNormalized: primary.peak,
    samples: primary.samples,
  };
}
