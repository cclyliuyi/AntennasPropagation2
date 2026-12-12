// Pattern Library (Spec §9.1–9.2): isotropic, hertz, halfwave, cosq, uniformLine, uniformCircular, custom CSV
// Angles in radians: theta in [0, pi], phi in [0, 2*pi].
// Placement: 'wire' (axis along z, peak at theta=pi/2) or 'aperture' (normal along +z, peak at theta=0).

import { besselJ } from '../core/special.ts';

export type PatternPresetId =
  | 'isotropic'
  | 'hertz'
  | 'halfwave'
  | 'cosq'
  | 'uniformLine'
  | 'uniformCircular'
  | 'csv';

export type PlacementMode = 'wire' | 'aperture';

export interface PatternSpec {
  id: PatternPresetId;
  /** Exponent q for cos^q(theta) power pattern (half-space), default 2 */
  q?: number;
  /** L/lambda for uniform line source, default 4 */
  lengthLambda?: number;
  /** Da/lambda for uniform circular aperture, default 10 */
  diamLambda?: number;
  /** Optional custom CSV grid: normalized field |F(theta, phi)| */
  csvSamples?: { thetaDeg: number; phiDeg: number; gainDb: number }[];
  /** Override placement mode */
  placement?: PlacementMode;
}

export interface PatternMeta {
  id: PatternPresetId;
  name: string;
  defaultPlacement: PlacementMode;
  formulaTex: string;
  note: string;
}

export const PATTERN_LIBRARY_META: Record<PatternPresetId, PatternMeta> = {
  isotropic: {
    id: 'isotropic',
    name: '各向同性点源',
    defaultPlacement: 'wire',
    formulaTex: 'F(\\theta,\\varphi)=1',
    note: '物理上不存在，但是 dBi 的零点参照。',
  },
  hertz: {
    id: 'hertz',
    name: '基本振子（赫兹偶极子）',
    defaultPlacement: 'wire',
    formulaTex: 'F(\\theta)=|\\sin\\theta|',
    note: '第 2 章结果：D = 1.5 (1.76 dBi)，E 面 HPBW = 90°。',
  },
  halfwave: {
    id: 'halfwave',
    name: '半波振子',
    defaultPlacement: 'wire',
    formulaTex: 'F(\\theta)=\\left|\\dfrac{\\cos(\\frac{\\pi}{2}\\cos\\theta)}{\\sin\\theta}\\right|',
    note: 'dBd 的参照：D = 1.6409 (2.15 dBi)，E 面 HPBW = 78.08°。',
  },
  cosq: {
    id: 'cosq',
    name: 'cos^q θ 定向模型（前半空间）',
    defaultPlacement: 'aperture',
    formulaTex: '|F(\\theta)|^2=\\cos^q\\theta\\quad(\\theta\\le 90^\\circ)',
    note: '精确闭式：D = 2(q+1)，HPBW = 2 arccos(0.5^(1/q))。',
  },
  uniformLine: {
    id: 'uniformLine',
    name: '均匀线源（sinc 方向图）',
    defaultPlacement: 'wire',
    formulaTex: 'F(\\theta)=\\left|\\mathrm{sinc}\\!\\left(\\dfrac{L}{\\lambda}\\cos\\theta\\right)\\right|',
    note: '第一副瓣恒为 −13.26 dB，主瓣功率占比约 90.3%。',
  },
  uniformCircular: {
    id: 'uniformCircular',
    name: '均匀圆口径（Airy 方向图）',
    defaultPlacement: 'aperture',
    formulaTex: 'F(\\theta)=\\left|\\dfrac{2J_1(\\pi\\frac{D_a}{\\lambda}\\sin\\theta)}{\\pi\\frac{D_a}{\\lambda}\\sin\\theta}\\right|',
    note: '第一副瓣 −17.57 dB，主瓣波束效率 83.8%（前半空间）。',
  },
  csv: {
    id: 'csv',
    name: '自定义 CSV 导入',
    defaultPlacement: 'aperture',
    formulaTex: 'F_{\\mathrm{CSV}}(\\theta,\\varphi)',
    note: '前端本地解析（≤ 361×181 点），支持实测或仿真切面。',
  },
};

export function defaultPlacementFor(id: PatternPresetId): PlacementMode {
  return PATTERN_LIBRARY_META[id].defaultPlacement;
}

/** Normalized sinc(x) = sin(pi*x)/(pi*x) */
export function normSinc(x: number): number {
  if (Math.abs(x) < 1e-10) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

/**
 * Evaluate normalized field pattern |F(theta, phi)| in [0, 1] in its native frame,
 * then map if placement differs from defaultPlacement (rotation by 90 deg in xz plane:
 * swapping +z and +x so peak at theta=pi/2,phi=0 <-> peak at theta=0).
 */
export function evaluatePatternField(spec: PatternSpec, theta: number, phi: number): number {
  const defP = defaultPlacementFor(spec.id);
  const targetP = spec.placement ?? defP;

  let th = theta;
  let ph = phi;
  if (targetP !== defP) {
    // Rotate coordinate frame by 90° around y-axis: (x, y, z) -> (z, y, -x) or (-z, y, x)
    // So wire peak (theta=pi/2, phi=0 => x=1,y=0,z=0) maps to aperture peak (theta=0 => z=1)
    const st = Math.sin(theta);
    const x = st * Math.cos(phi);
    const y = st * Math.sin(phi);
    const z = Math.cos(theta);
    // Rotation: new_x = -z, new_y = y, new_z = x  (inverse when going back)
    const nx = targetP === 'aperture' ? -z : z;
    const ny = y;
    const nz = targetP === 'aperture' ? x : -x;
    th = Math.acos(Math.max(-1, Math.min(1, nz)));
    ph = Math.atan2(ny, nx);
    if (ph < 0) ph += 2 * Math.PI;
  }

  return evaluateNativeField(spec, th, ph);
}

function evaluateNativeField(spec: PatternSpec, theta: number, phi: number): number {
  switch (spec.id) {
    case 'isotropic':
      return 1;
    case 'hertz':
      return Math.abs(Math.sin(theta));
    case 'halfwave': {
      const s = Math.sin(theta);
      if (Math.abs(s) < 1e-9) return 0;
      return Math.abs(Math.cos(0.5 * Math.PI * Math.cos(theta)) / s);
    }
    case 'cosq': {
      const q = Math.max(0.1, spec.q ?? 2);
      const c = Math.cos(theta);
      if (c <= 0) return 0;
      return Math.pow(c, 0.5 * q);
    }
    case 'uniformLine': {
      const L = Math.max(0.5, spec.lengthLambda ?? 4);
      // Peak at broadside theta = pi/2
      return Math.abs(normSinc(L * Math.cos(theta)));
    }
    case 'uniformCircular': {
      const Da = Math.max(0.5, spec.diamLambda ?? 10);
      // Forward hemisphere for aperture radiator (back hemisphere shadowed)
      if (theta > Math.PI * 0.5 + 1e-12) return 0;
      const x = Math.PI * Da * Math.sin(theta);
      if (Math.abs(x) < 1e-10) return 1;
      return Math.abs((2 * besselJ(1, x)) / x);
    }
    case 'csv': {
      const samples = spec.csvSamples;
      if (!samples || samples.length === 0) return Math.abs(Math.sin(theta));
      // Nearest neighbor in thetaDeg (or 2D if phi varies)
      const thDeg = (theta * 180) / Math.PI;
      const phDeg = (((phi * 180) / Math.PI) % 360 + 360) % 360;
      let bestDist = Infinity;
      let bestDb = -40;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const dTh = s.thetaDeg - thDeg;
        const dPhRaw = Math.abs(s.phiDeg - phDeg);
        const dPh = Math.min(dPhRaw, 360 - dPhRaw);
        const dist = dTh * dTh + 0.1 * dPh * dPh;
        if (dist < bestDist) {
          bestDist = dist;
          bestDb = s.gainDb;
        }
      }
      return Math.pow(10, Math.min(0, bestDb) / 20);
    }
  }
}

/** Normalized power pattern |F(theta, phi)|^2 in [0, 1] */
export function evaluatePatternPower(spec: PatternSpec, theta: number, phi: number): number {
  const f = evaluatePatternField(spec, theta, phi);
  return f * f;
}

/** Exact closed-form q for cos^q power pattern given desired HPBW in degrees */
export function cosqExponentFromHpbw(hpbwDeg: number): number {
  const clamped = Math.max(2, Math.min(179, hpbwDeg));
  const halfRad = ((clamped * 0.5) * Math.PI) / 180;
  const c = Math.cos(halfRad);
  if (c <= 1e-9) return 0.1;
  return Math.log(0.5) / Math.log(c);
}

/** Exact closed-form HPBW (deg) for cos^q power pattern */
export function cosqHpbwDeg(q: number): number {
  return (2 * Math.acos(Math.pow(0.5, 1 / Math.max(0.1, q))) * 180) / Math.PI;
}

/** Parse CSV text (theta_deg, phi_deg, dB or theta_deg, dB). Limit <= 361*181 rows. */
export function parsePatternCsv(
  text: string,
): { samples: { thetaDeg: number; phiDeg: number; gainDb: number }[]; error?: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  if (lines.length === 0) return { samples: [], error: 'CSV 为空' };
  const maxRows = 361 * 181;
  const raw: { thetaDeg: number; phiDeg: number; gainDb: number }[] = [];
  for (let i = 0; i < Math.min(lines.length, maxRows); i++) {
    const parts = lines[i].split(/[,\s;]+/).map(Number);
    if (parts.some((n) => Number.isNaN(n))) continue;
    if (parts.length >= 3) {
      raw.push({ thetaDeg: parts[0], phiDeg: parts[1], gainDb: parts[2] });
    } else if (parts.length === 2) {
      raw.push({ thetaDeg: parts[0], phiDeg: 0, gainDb: parts[1] });
    }
  }
  if (raw.length < 3) return { samples: [], error: '有效数据行少于 3 行，格式应为 theta(deg),dB 或 theta,phi,dB' };
  const maxDb = Math.max(...raw.map((r) => r.gainDb));
  const normalized = raw.map((r) => ({ ...r, gainDb: r.gainDb - maxDb }));
  return { samples: normalized };
}
