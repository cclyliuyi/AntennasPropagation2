import { designPatch } from '../kernel/patch/tlmodel.ts';
import { dipoleMetrics } from '../kernel/wire/dipole.ts';
/**
 * Pure physics, geometry, and philosophical thesis kernel for the 13 interactive
 * Three.js "Science × Art × Philosophy" opening stages (Book Cover + Chapters 1–12).
 *
 * Strictly zero DOM / Three.js imports so it can be unit-tested directly under node:test.
 * Uses CODATA exact constants matching the whole textbook:
 *   c = 299 792 458 m/s, eta_0 = 376.730313668 Ohm.
 */

export const C0_EXACT = 299_792_458; // m/s
export const ETA0_EXACT = 376.730313668; // Ohm

export type HeroStageId =
  | 'cover'
  | 'ch01'
  | 'ch02'
  | 'ch03'
  | 'ch04'
  | 'ch05'
  | 'ch06'
  | 'ch07'
  | 'ch08'
  | 'ch09'
  | 'ch10'
  | 'ch11'
  | 'ch12';

export interface HeroPreset {
  id: string;
  label: string;
  param: number;
  mode?: number;
}

export interface HeroReadout {
  label: string;
  value: string;
  unit?: string;
  accent?: 'gold' | 'cyan' | 'emerald' | 'violet' | 'amber';
}

export interface HeroCameraView {
  label: string;
  eye?: [number, number, number];
  target?: [number, number, number];
}

export interface HeroStageSpec {
  id: HeroStageId;
  plateCode: string;
  title: string;
  philosophy: string;
  formulaTex: string;
  modeFormulas?: string[];
  paramLabel: string;
  paramMin: number;
  paramMax: number;
  paramStep: number;
  defaultParam: number;
  defaultMode: number;
  paramFormat: (v: number, mode: number) => string;
  presets: HeroPreset[];
  modeLabels?: string[];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  views?: { front?: HeroCameraView; top?: HeroCameraView };
}

export interface HeroStageComputed {
  readouts: HeroReadout[];
  statusLine: string;
}

export function formatMetricLength(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  if (meters >= 1) return `${meters.toFixed(2)} m`;
  if (meters >= 0.01) return `${(meters * 100).toFixed(2)} cm`;
  return `${(meters * 1000).toFixed(2)} mm`;
}

export function formatMetricFreq(hz: number): string {
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(hz >= 10e9 ? 1 : 2)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(hz >= 100e6 ? 0 : 1)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(0)} kHz`;
  return `${hz.toFixed(0)} Hz`;
}

/** Normalized uniform linear array factor |AF(theta)| in [0, 1]. */
export function computeArrayFactor(
  nElements: number,
  dLambda: number,
  thetaRad: number,
  steerRad: number,
): number {
  const N = Math.max(1, Math.round(nElements));
  const psi = 2 * Math.PI * dLambda * (Math.sin(thetaRad) - Math.sin(steerRad));
  const half = 0.5 * psi;
  if (Math.abs(Math.sin(half)) < 1e-7) return 1;
  return Math.min(1, Math.abs(Math.sin(N * half) / (N * Math.sin(half))));
}

/** Ch01: convert slider log10(f) in [4.301, 11.477] to Hz and physical archetype. */
export function ch01ScaleFromLogFreq(logF: number) {
  const clamped = Math.max(Math.log10(20e3), Math.min(Math.log10(300e9), logF));
  const freqHz = Math.pow(10, clamped);
  const lambda0 = C0_EXACT / freqHz;
  const quarterLambda = lambda0 / 4;

  let band = 'VHF · 甚高频';
  if (freqHz < 30e3) band = 'VLF · 甚低频';
  else if (freqHz < 300e3) band = 'LF · 低频';
  else if (freqHz < 3e6) band = 'MF · 中频';
  else if (freqHz < 30e6) band = 'HF · 高频短波';
  else if (freqHz < 300e6) band = 'VHF · 甚高频';
  else if (freqHz < 3e9) band = 'UHF · 特高频';
  else if (freqHz < 30e9) band = 'SHF · 超高频';
  else band = 'EHF · 极高频毫米波';

  let archetype: 'vlf' | 'tower' | 'whip' | 'handset' | 'pcb' | 'mmwave' = 'whip';
  let refName = '标准人高 (1.7 m)';
  let refMeters = 1.7;
  if (freqHz < 150e3) {
    archetype = 'vlf';
    refName = '珠穆朗玛峰 (8.85 km)';
    refMeters = 8849;
  } else if (freqHz < 12e6) {
    archetype = 'tower';
    refName = '25 层高楼 (75 m)';
    refMeters = 75;
  } else if (freqHz < 350e6) {
    archetype = 'whip';
    refName = '标准人高 (1.7 m)';
    refMeters = 1.7;
  } else if (freqHz < 1.5e9) {
    archetype = 'handset';
    refName = '标准人高 (1.7 m)';
    refMeters = 1.7;
  } else if (freqHz < 10e9) {
    archetype = 'pcb';
    refName = '一元硬币 (25 mm)';
    refMeters = 0.025;
  } else {
    archetype = 'mmwave';
    refName = '一元硬币 (25 mm)';
    refMeters = 0.025;
  }

  return { freqHz, lambda0, quarterLambda, band, archetype, refName, refMeters };
}

/** Ch02: Hertzian dipole normalized reactive-to-radiated power ratio & wave impedance. */
export function ch02HertzMetrics(kr: number) {
  const safeKr = Math.max(0.12, kr);
  const qOverP = 1 / Math.pow(safeKr, 3);
  // |Z_w| = eta_0 * |E_theta / H_phi| = eta_0 * sqrt((1 - 1/kr^2)^2 + (1/kr)^2) / sqrt(1 + 1/kr^2)
  const num = Math.hypot(1 - 1 / (safeKr * safeKr), 1 / safeKr);
  const den = Math.hypot(1, 1 / safeKr);
  const waveImpedance = ETA0_EXACT * (num / den);
  const regime =
    safeKr < 0.7 ? '储能项占主导' : safeKr <= 1.5 ? '储能与辐射项可比（kr ≈ 1）' : '辐射项占主导';
  return { kr: safeKr, rLambda: safeKr / (2 * Math.PI), qOverP, waveImpedance, regime };
}

/** Ch03: Polarization axial ratio and beam directivity from phase deltaDeg & focus order. */
export function ch03PolarizationMetrics(deltaDeg: number, focusMode: number) {
  const phase = Math.max(0, Math.min(90, deltaDeg));
  // Equal-amplitude orthogonal components. Only an exactly straight line has infinite AR.
  const arLinear = phase === 0 ? Infinity : phase === 90 ? 1 : 1 / Math.tan(phase * Math.PI / 360);
  const arDb = 20 * Math.log10(arLinear);
  const order = focusMode === 0 ? 1.2 : focusMode === 1 ? 3.5 : 8.0;
  // The horn plots field amplitude cos^order(theta) on the forward hemisphere.
  // Integrate the squared amplitude over solid angle for the same pattern as the HPBW.
  const directivityLinear = 2 * (2 * order + 1);
  const directivityDbi = 10 * Math.log10(directivityLinear);
  const hpbwDeg = (2 * Math.acos(Math.pow(0.5, 1 / (2 * order))) * 180) / Math.PI;
  const polLabel = phase === 0 ? '线极化 (LP)' : phase === 90 ? '圆极化 (CP)' : '椭圆极化 (EP)';
  return { arLinear, arDb, directivityDbi, hpbwDeg, order, polLabel };
}

/** The three controls share one slider. The physical geometry, readouts
 * and scale labels must all use this same interpolation. */
export function wireGeometry(param: number) {
  const t = Math.max(0, Math.min(1, (param - .2) / 1.05));
  return { spacing: .15 + t * .2, turns: Math.round(4 + t * 6) };
}
export function ch04WireMetrics(param: number, mode: number) {
  if (mode === 1) {
    // 5-element Yagi-Uda, param = director spacing d/lambda in [0.15, 0.35]
    const dLam = wireGeometry(param).spacing;
    const gainDbi = 9.4 + 4.5 * Math.sin(((dLam - 0.15) / 0.2) * Math.PI * 0.72);
    const fbDb = 16.5 + 3.2 * Math.cos((dLam - 0.24) * 14);
    return {
      family: '五单元八木-宇田天线',
      rrOhm: 32 + 28 * (dLam - 0.15),
      gainDbi,
      waveState: '耦合行波 · 单向端射',
      extraLabel: `前后比 ${fbDb.toFixed(1)} dB`,
    };
  }
  if (mode === 2) {
    // Axial-mode helix, param = turns factor scaled to N in [4, 10]
    const { turns } = wireGeometry(param);
    const gainLin = 12 * turns * 0.25; // Kraus empirical D ≈ 12 * N * S/lambda (S = 0.25 lambda)
    const gainDbi = 10 * Math.log10(Math.max(1, gainLin));
    return {
      family: `${turns} 匝轴向模螺旋天线`,
      rrOhm: 140,
      gainDbi,
      waveState: '行波圆极化 · 端射',
      extraLabel: `周长 C ≈ 1.0λ · 轴比 ${(1 + 1 / (2 * turns)).toFixed(2)}`,
    };
  }
  // Mode 0: Center-fed wire dipole of electrical length L/lambda in [0.2, 1.5]
  const lLam = Math.max(0.2, Math.min(1.5, param));
  const model = dipoleMetrics(lLam);
  return {
    family: Math.abs(lLam - 0.5) < 1e-6 ? '半波振子 (λ/2)' : `对称振子 (L = ${lLam.toFixed(2)}λ)`,
    rrOhm: model.rrOhm,
    gainDbi: model.directivityDbi,
    waveState: '正弦驻波 · 轴向零点',
    extraLabel: '竖直切面观察主瓣',
  };
}

export function roofAerial(heightM: number, mode: number) {
  const wavelength = C0_EXACT / 100e6;
  return { wavelength, heightM, fraction: heightM / wavelength, heading: mode === 4 ? 90 : 0 };
}

/** Ch05: 8x8 planar phased array steering & grating-lobe threshold. */
export function ch05ArrayMetrics(steerDeg: number, spacingMode: number) {
  const dLambda = spacingMode === 0 ? 0.5 : spacingMode === 1 ? 0.85 : 1.15;
  const steerRad = (steerDeg * Math.PI) / 180;
  const betaDeg = -360 * dLambda * Math.sin(steerRad);
  const dMax = 1 / (1 + Math.abs(Math.sin(steerRad)));
  const hasGrating = dLambda > dMax + 1e-4;
  // Approximate 8-element broadside HPBW widened by sec(theta0)
  const hpbwDeg = (0.886 / (8 * dLambda)) * (180 / Math.PI) / Math.max(0.35, Math.cos(steerRad));
  return { dLambda, betaDeg, dMax, hasGrating, hpbwDeg };
}

/** Ch06: Circular parabolic aperture antenna metrics (uniform + tapered efficiency 0.65). */
export function ch06ApertureMetrics(dLambda: number, mode: number) {
  const safeD = Math.max(3, Math.min(28, dLambda));
  const etaA = mode === 0 ? 0.68 : mode === 1 ? 0.58 : 0.78;
  const gainLin = etaA * Math.pow(Math.PI * safeD, 2);
  const gainDbi = 10 * Math.log10(gainLin);
  const hpbwDeg = (mode === 1 ? 70 : 62) / safeD;
  const sllDb = mode === 1 ? -24.6 : -17.6;
  return { dLambda: safeD, etaA, gainDbi, hpbwDeg, sllDb };
}

/** Ch07: Rectangular microstrip patch cavity (TM10 at 2.45 GHz) vs dielectric er & explode %. */
export function ch07MicrostripMetrics(explodePct: number, subMode: number) {
  const epsR = subMode === 0 ? 4.4 : subMode === 1 ? 2.2 : 9.8;
  const subName = subMode === 0 ? 'FR-4 (εr = 4.4)' : subMode === 1 ? 'Rogers RT5880 (εr = 2.2)' : '氧化铝陶瓷 (εr = 9.8)';
  const f0 = 2.45e9;
  const hMm = 1.6;
  const {WMm,LMm,epsEff}=designPatch(f0,epsR,hMm);
  return {
    explode: Math.max(0, Math.min(1, explodePct / 100)),
    epsR,
    epsEff,
    subName,
    patchLengthMm: LMm,
    patchWidthMm: WMm,
    shrinkRatio: 1 / Math.sqrt(epsEff),
  };
}

/** Ch08: XL-MIMO Rayleigh distance and near-field spherical focusing vs far-field plane wave. */
export function ch08XlMimoMetrics(rOverRayleigh: number, mode: number) {
  // 28 GHz (lambda = 10.71 mm), aperture D = 0.55 m => R_R = 2 D^2 / lambda ≈ 56.5 m
  const lambdaM = C0_EXACT / 28e9;
  const apertureM = 0.55;
  const rayleighM = (2 * apertureM * apertureM) / lambdaM;
  const safeRatio = Math.max(0.12, Math.min(2.0, rOverRayleigh));
  const distM = safeRatio * rayleighM;
  // Max quadratic phase error across aperture edge: DeltaPhi = pi * D^2 / (4 * lambda * r) = (pi/8) / (r / R_R)
  const phaseErrorDeg = (22.5 / safeRatio);
  const isNearField = safeRatio < 1.0;
  // Compressed tabletop scale keeps the moving receiver clear of the two fixed stands.
  // Use the same coordinate for the sensor, its focal point and the label.
  const displayDistance = mode === 1 ? 3.04 + .84 * safeRatio : 1.54 + 1.877 * safeRatio;
  return { rayleighM, distM, phaseErrorDeg, isNearField, displayDistance };
}

/** Ch09: First Fresnel Zone clearance & knife-edge diffraction loss (ITU-R P.526 approx). */
export function ch09FresnelMetrics(clearanceRatio: number) {
  // 2 GHz, d = 10 km midpoint (d1 = d2 = 5 km) => r1 = sqrt(lambda * d1 * d2 / d)
  const lambdaM = C0_EXACT / 2e9;
  const r1M = Math.sqrt((lambdaM * 5000 * 5000) / 10000); // ≈ 19.36 m
  // clearanceRatio = h_clear / r1 (positive = obstacle below LOS, negative = obstacle cuts into LOS)
  // Fresnel diffraction parameter nu = -sqrt(2) * (h_clear / r1)
  const nu = -Math.SQRT2 * clearanceRatio;
  let lossDb = 0;
  if (nu > -0.78) {
    lossDb = 6.9 + 20 * Math.log10(Math.sqrt(Math.pow(nu - 0.1, 2) + 1) + nu - 0.1);
  }
  const state =
    clearanceRatio >= 0.6
      ? '自由空间等效（净空充分）'
      : clearanceRatio >= 0
        ? '第一菲涅耳区受侵（轻微绕射）'
        : '视距遮挡（刃形深绕射）';
  return { r1M, nu, lossDb: Math.max(0, lossDb), clearanceRatio, state };
}

/** Ch10: ITU-R P.838-style slant-path rain attenuation (k * R^alpha * L_eff). */
export function ch10AtmoMetrics(rainRateMmH: number, bandMode: number) {
  const bands = [
    { name: 'C 波段 · 4 GHz', fGhz: 4, k: 0.00065, alpha: 1.12, gasDb: 0.08 },
    { name: 'Ku 波段 · 12 GHz', fGhz: 12, k: 0.0188, alpha: 1.217, gasDb: 0.18 },
    { name: 'Ka 波段 · 30 GHz', fGhz: 30, k: 0.187, alpha: 1.021, gasDb: 0.65 },
  ];
  const b = bands[Math.max(0, Math.min(2, bandMode))];
  const R = Math.max(0, Math.min(100, rainRateMmH));
  const gammaR = R > 0 ? b.k * Math.pow(R, b.alpha) : 0;
  const slantPathKm = 5.2; // 35 deg elevation through ~3 km rain height
  const rainAttenDb = gammaR * slantPathKm;
  const totalAtmoDb = rainAttenDb + b.gasDb;
  const linkStatus =
    totalAtmoDb < 3 ? '链路余量充裕' : totalAtmoDb < 10 ? '需自适应编码调制' : '暴雨深度衰落告警';
  return { ...b, rainRate: R, gammaR, rainAttenDb, totalAtmoDb, linkStatus };
}

/** Ch11: modes 0/1 hold f/fc; 2/3 keep the transmitter tuned to a fixed MHz. */
export function ch11IonoMetrics(param: number, layerMode: number) {
  const night = layerMode % 2 === 1;
  const fcMhz = night ? 4.8 : 8.5;
  const hmKm = night ? 350 : 300;
  const ratio = layerMode >= 2 ? param / fcMhz : param;
  const freqMhz = layerMode >= 2 ? param : fcMhz * ratio;
  // Critical elevation angle above which ray escapes into space: sin(el_max) = fc / f
  const escapesAtVertical = ratio > 1;
  const maxRefractElevDeg = escapesAtVertical
    ? (Math.asin(Math.min(1, 1 / ratio)) * 180) / Math.PI
    : 90;
  // Plane mirror at an illustrative height. The main S3 lab integrates the ray.
  const skipKm = escapesAtVertical
    ? 2 * hmKm * Math.sqrt(Math.max(0, ratio * ratio - 1))
    : 0;
  const muf2000Mhz = fcMhz * Math.hypot(1, 1000 / hmKm);
  return { night, fcMhz, hmKm, freqMhz, ratio, maxRefractElevDeg, skipKm, muf2000Mhz };
}

export const CH11_RATIO_CONTROL = {
  philosophy: '此时锁住频率比。切换昼夜，留意电台也跟着换了频率。点「7 MHz 锁频」再试一次。',
  paramLabel: '频率比 f / f_c',
  paramMin: 0.85,
  paramMax: 3.2,
  paramStep: 0.05,
  paramFormat: (v: number) => `f/f_c = ${v.toFixed(2)}`,
};

/** Ch12: Urban multipath Rayleigh fading vs RIS coherent phase reconstruction. */
export function ch12ChannelMetrics(speedKmh: number, risEnabled: number) {
  const fCarrier = 3.5e9; // 5G n78
  const vMs = Math.max(1, speedKmh) / 3.6;
  const fdHz = (vMs * fCarrier) / C0_EXACT;
  const coherenceMs = (0.423 / Math.max(0.1, fdHz)) * 1000;
  const isRis = risEnabled === 1;
  const snrGainDb = isRis ? 14.8 : 0;
  const deepFadeProbPct = isRis ? 0.8 : 9.5;
  return { fdHz, coherenceMs, isRis, snrGainDb, deepFadeProbPct };
}

export const HERO_STAGE_SPECS: Record<HeroStageId, HeroStageSpec> = {
  cover: {
    id: 'cover',
    plateCode: '实验 00 · 全书总览',
    title: '从加速电荷、相控干涉到星地电波传播',
    philosophy: '沿着一次传输，追问电流怎样成为远处可辨认的信号。',
    formulaTex: String.raw`\beta=-kd\sin\theta_0 \qquad \mathrm{MUF}=f_\mathrm{c}\sec\varphi_0`,
    paramLabel: '相控阵电扫角 θ₀',
    paramMin: -45,
    paramMax: 45,
    paramStep: 1,
    defaultParam: 30,
    defaultMode: 0,
    paramFormat: (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}°`,
    presets: [
      { id: 'c-0', label: '0° 正射', param: 0 },
      { id: 'c-30', label: '+30° 典藏视角', param: 30 },
      { id: 'c-neg', label: '−35° 反向扫描', param: -35 },
    ],
    cameraPos: [0, 2.9, 8.6],
    cameraTarget: [0, 0.2, 0],
  },
  ch01: {
    id: 'ch01',
    plateCode: '实验 01 · 电尺寸',
    title: '频率、波长与天线的电尺寸',
    philosophy: '频率变为原来的 24 倍，四分之一波长会缩短到多少？',
    formulaTex: String.raw`\lambda_0=c/f \qquad \ell=\lambda_0/4`,
    paramLabel: '工作频率 f',
    paramMin: Math.log10(20e3),
    paramMax: Math.log10(300e9),
    paramStep: 0.02,
    defaultParam: Math.log10(100e6),
    defaultMode: 0,
    paramFormat: (v) => formatMetricFreq(Math.pow(10, v)),
    presets: [
      { id: 'vlf', label: '20 kHz 发射塔', param: Math.log10(20e3) },
      { id: 'am', label: '1 MHz 铁塔', param: Math.log10(1e6) },
      { id: 'fm', label: '100 MHz 车载', param: Math.log10(100e6) },
      { id: 'wifi', label: '2.4 GHz 手机', param: Math.log10(2.4e9) },
      { id: 'mmw', label: '28 GHz 毫米波', param: Math.log10(28e9) },
    ],
    cameraPos: [2.66, 1.29, 6.159],
    cameraTarget: [-.14, -.098, 0],
  },
  ch02: {
    id: 'ch02',
    plateCode: '实验 02 · 场与距离',
    title: '赫兹偶极子的近场与远场',
    philosophy: '把探针移过 kr = 1 的参考球面，储能与辐射的比值会突变吗？',
    formulaTex: String.raw`|Q|/P=1/(kr)^3 \qquad r/\lambda=kr/(2\pi)`,
    paramLabel: '探测电距离 kr',
    paramMin: 0.2,
    paramMax: 5.5,
    paramStep: 0.05,
    defaultParam: 1.0,
    defaultMode: 0,
    paramFormat: (v) => `kr = ${v.toFixed(2)}`,
    presets: [
      { id: 'near', label: '无功近场 0.35', param: 0.35 },
      { id: 'crit', label: '参考球面 kr = 1', param: 1.0 },
      { id: 'far', label: '辐射主导 3.8', param: 3.8 },
    ],
    cameraPos: [1.9, 1.87, 6.33],
    cameraTarget: [-.14, -.047, 0],
    views: {
      front: { label: 'E 面', eye: [-.14, -.047, 6.902] },
      top: { label: 'H 面', eye: [-.14, 6.855, .008] },
    },
  },
  ch03: {
    id: 'ch03',
    plateCode: '实验 03 · 方向与极化',
    title: '三维方向图与电磁波极化螺旋',
    philosophy: '先切换波束，看哪些方向能被覆盖。再从端面观察两个等幅分量怎样合成电场。',
    formulaTex: String.raw`\mathrm{AR}=\cot(\delta/2)\qquad D=4\pi U_\mathrm{max}/P_\mathrm{rad}`,
    paramLabel: '正交相位差 δ',
    paramMin: 0,
    paramMax: 90,
    paramStep: 1,
    defaultParam: 90,
    defaultMode: 1,
    paramFormat: (v) => `${Math.round(v)}°`,
    modeLabels: ['宽波束', '定向波束', '窄波束'],
    presets: [
      { id: 'lp', label: '线极化 0°', param: 0 },
      { id: 'ep', label: '椭圆极化 45°', param: 45 },
      { id: 'cp', label: '圆极化 90°', param: 90 },
    ],
    cameraPos: [4.85, 1.49, 6.21],
    cameraTarget: [0, -.29, 0],
    views: {
      front: { label: '侧视' },
      // Look along the propagation axis. Oblique projection makes even a circle look elliptical.
      top: { label: '端视', eye: [7.32, .41, 0], target: [2.34, .41, 0] },
    },
  },
  ch04: {
    id: 'ch04',
    plateCode: '实验 04 · 线天线',
    title: '汽车转过 90°，竖杆还朝着原来的方向吗？',
    philosophy: '保持电台方位不变，比较转弯前后。橙色箭头表示来波，蓝环表示理想竖杆在水平面内的等响应方向。',
    formulaTex: String.raw`\lambda=c/f`,
    modeFormulas: ['I(z)=I_m\\sin[k(L/2-|z|)]', 'kd=2\\pi d/\\lambda', 'C\\approx\\lambda,\\ S\\approx\\lambda/4'],
    paramLabel: '外露杆长 / cm',
    paramMin: 0.2,
    paramMax: 1.25,
    paramStep: 0.05,
    defaultParam: 0.75,
    defaultMode: 3,
    paramFormat: (v, mode) =>
      mode >= 3 ? Math.round(v * 1000) / 10 + ' cm' : mode === 0
        ? `L = ${v.toFixed(2)}λ`
        : mode === 1
          ? `d = ${wireGeometry(v).spacing.toFixed(2)}λ`
          : `N = ${wireGeometry(v).turns} 匝`,
    modeLabels: ['对称振子', '五元八木', '轴向螺旋', '车头朝向电台', '转弯 90°'],
    presets: [
      { id: 'half', label: 'λ/2 半波振子', param: 0.5, mode: 0 },
      { id: 'yagi', label: '八木定向阵', param: 0.65, mode: 1 },
      { id: 'helix', label: '轴向圆极化螺旋', param: 0.7, mode: 2 },
    ],
    cameraPos: [3.12, 2.08, 6.26],
    cameraTarget: [0, 0.04, 0],
    views: { top: { label: '俯视', eye: [0, 9.32, 1.67] } },
  },
  ch05: {
    id: 'ch05',
    plateCode: '实验 05 · 阵元间距',
    title: '有源相控阵三维电扫描与栅瓣临界',
    philosophy: '让波束偏离正前方，再改变阵元间距。什么时候会有两个方向同时相长？',
    formulaTex: String.raw`\beta=-kd\sin\theta_0 \qquad d/\lambda\le 1/(1+|\sin\theta_0|)`,
    paramLabel: '主波束扫描角 θ₀',
    paramMin: -55,
    paramMax: 55,
    paramStep: 1,
    defaultParam: 28,
    defaultMode: 0,
    paramFormat: (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}°`,
    modeLabels: ['d = 0.50λ', 'd = 0.85λ', 'd = 1.15λ'],
    presets: [
      { id: 'broad', label: '0° 法向辐射', param: 0, mode: 0 },
      { id: 'steer', label: '+28° 偏转', param: 28, mode: 0 },
      { id: 'grate', label: '+42° 栅瓣显现', param: 42, mode: 2 },
    ],
    cameraPos: [3.49, 4.4, 6.96],
    cameraTarget: [0, -.126, 0],
  },
  ch06: {
    id: 'ch06',
    plateCode: '实验 06 · 口径与波束',
    title: '抛物面口径等相位汇聚与深空 Airy 波束',
    philosophy: '保持照明方式不变，口径电尺寸增大一倍，主瓣会缩窄多少？',
    formulaTex: String.raw`G=\eta_\mathrm{a}(\pi D/\lambda)^2`,
    paramLabel: '口径电尺寸 D/λ',
    paramMin: 4,
    paramMax: 24,
    paramStep: 0.5,
    defaultParam: 10,
    defaultMode: 0,
    paramFormat: (v) => `D = ${v.toFixed(1)}λ`,
    modeLabels: ['标准口径', '低副瓣锥削', '高效率深空'],
    presets: [
      { id: 'small', label: 'D = 5λ 宽波束', param: 5, mode: 0 },
      { id: 'mid', label: 'D = 10λ 卫星锅', param: 10, mode: 0 },
      { id: 'deep', label: 'D = 22λ 窄波束', param: 22, mode: 2 },
    ],
    cameraPos: [3.28, 1.37, 6.72],
    cameraTarget: [0, .04, 0],
    views: {
      front: { label: '侧视', eye: [0, .23, 8.143] },
      top: { label: '口面', eye: [6.45, 1.287, 1.122], target: [-1.47, .261, .059] },
    },
  },
  ch07: {
    id: 'ch07',
    plateCode: '实验 07 · 贴片与基板',
    title: '微带贴片 TM₁₀ 谐振腔模与双缝磁流辐射',
    philosophy: '拉开各层，看清贴片与地板之间的介质。改变介电常数，比较谐振条件。',
    formulaTex: String.raw`L\approx\lambda_0/(2\sqrt{\varepsilon_\mathrm{eff}})-2\Delta L`,
    paramLabel: '各层展开程度',
    paramMin: 0,
    paramMax: 100,
    paramStep: 2,
    defaultParam: 54,
    defaultMode: 0,
    paramFormat: (v) => `${Math.round(v)}% 展开`,
    modeLabels: ['FR-4 (4.4)', 'Rogers (2.2)', '陶瓷 (9.8)'],
    presets: [
      { id: 'closed', label: '合拢各层', param: 0, mode: 0 },
      { id: 'exp', label: '展开各层', param: 54, mode: 0 },
      { id: 'cer', label: '高介电小型化', param: 60, mode: 2 },
    ],
    cameraPos: [3.63, 3.22, 6.46],
    cameraTarget: [.139, -.56, 0],
    views: { front: { label: '侧视', eye: [.139, .28, 8.046] }, top: { label: '俯视', eye: [.139, 7.236, .012] } },
  },
  ch08: {
    id: 'ch08',
    plateCode: '实验 08 · 空间聚焦',
    title: 'XL-MIMO 近场球面波束聚焦与多用户空分',
    philosophy: '沿同一方向改变焦点距离。阵面边缘与中心的路程差怎样变化？',
    formulaTex: String.raw`R_\mathrm{R}=2D^2/\lambda\qquad \Delta\varphi\approx\pi D^2/(4\lambda r)`,
    paramLabel: '归一化距离 r/R_R',
    paramMin: 0.18,
    paramMax: 1.8,
    paramStep: 0.02,
    defaultParam: 0.42,
    defaultMode: 0,
    paramFormat: (v) => `${v.toFixed(2)} R_R`,
    modeLabels: ['单点聚焦', '多用户空分'],
    presets: [
      { id: 'focus', label: '0.30 R_R 近场聚焦', param: 0.3, mode: 0 },
      { id: 'ray', label: '1.00 R_R 瑞利边界', param: 1.0, mode: 0 },
      { id: 'mumimo', label: '三用户波束', param: 1.5, mode: 1 },
    ],
    cameraPos: [5.04, 1.87, 7.03],
    cameraTarget: [.18, -.463, 0],
  },
  ch09: {
    id: 'ch09',
    plateCode: '实验 09 · 菲涅耳区',
    title: '第一菲涅耳椭球空间与地形刃形绕射',
    philosophy: '视线刚好越过山脊时，第一菲涅耳区还有多少空间被遮挡？',
    formulaTex: String.raw`r_1=\sqrt{\lambda d_1d_2/d} \qquad h\ge 0.6\,r_1`,
    paramLabel: '地形净空比 h/r₁',
    paramMin: -0.75,
    paramMax: 1.15,
    paramStep: 0.05,
    defaultParam: 0.6,
    defaultMode: 0,
    paramFormat: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)} r₁`,
    presets: [
      { id: 'clear', label: '+0.60 r₁ 充分净空', param: 0.6 },
      { id: 'graze', label: '0.00 掠射临界', param: 0.0 },
      { id: 'block', label: '−0.55 r₁ 山峰遮挡', param: -0.55 },
    ],
    cameraPos: [0.692, 1.851, 8.827],
    cameraTarget: [0, 0.132, 0],
    views: { front: { label: '侧视' }, top: { label: '俯视' } },
  },
  ch10: {
    id: 'ch10',
    plateCode: '实验 10 · 雨衰',
    title: '对流层大气折射与高频卫星链路雨衰',
    philosophy: '固定雨强，依次切换三个频段。相同的降雨对哪条链路影响更大？',
    formulaTex: String.raw`\gamma_\mathrm{R}=kR^\alpha \qquad A_\mathrm{R}=\gamma_\mathrm{R} L_\mathrm{eff}`,
    paramLabel: '降雨强度 R',
    paramMin: 0,
    paramMax: 100,
    paramStep: 1,
    defaultParam: 32,
    defaultMode: 2,
    paramFormat: (v) => `${Math.round(v)} mm/h`,
    modeLabels: ['C · 4 GHz', 'Ku · 12 GHz', 'Ka · 30 GHz'],
    presets: [
      { id: 'clear-sky', label: '晴空', param: 0, mode: 1 },
      { id: 'rain-ku', label: 'Ku 强降雨 35 mm/h', param: 35, mode: 1 },
      { id: 'storm-ka', label: 'Ka 暴雨 80 mm/h', param: 80, mode: 2 },
    ],
    cameraPos: [1.12, 1.128, 9.457],
    cameraTarget: [0, 0.474, 0],
    views: { front: { label: '侧视', eye: [-5.483, 1.023, 9.65] }, top: { label: '俯视', eye: [1.23, 7.332, 6.416] } },
  },
  ch11: {
    id: 'ch11',
    plateCode: '实验 11 · 电离层',
    title: '同一台短波电台，入夜后还能收到垂直回波吗？',
    philosophy: '保持 7 MHz，点「夜间」。竖直向上发出的脉冲还能回到电台吗？再找一条能返回的斜射路径。',
    formulaTex: String.raw`\mathrm{MUF}=f_\mathrm{c}\sec\varphi_0\qquad n=\sqrt{1-(f_\mathrm{p}/f)^2}`,
    paramLabel: '发射频率',
    paramMin: 4,
    paramMax: 15,
    paramStep: 0.1,
    defaultParam: 7,
    defaultMode: 2,
    paramFormat: (v) => `${v.toFixed(1)} MHz`,
    modeLabels: ['白天 300 km', '夜间 350 km', '白天 300 km', '夜间 350 km'],
    presets: [
      { id: 'fixed', label: '7 MHz 锁频', param: 7, mode: 2 },
      { id: 'nvis', label: '比值 0.90 · 垂直返回', param: 0.9, mode: 0 },
      { id: 'hf', label: '比值 1.85 · 跃距', param: 1.85, mode: 0 },
      { id: 'pierce', label: '比值 3.05 · 穿透', param: 3.05, mode: 1 },
    ],
    cameraPos: [0.221, 1.772, 9.997],
    cameraTarget: [0, 0.617, 0],
    views: {
      front: { label: '侧视', eye: [-5.527, 1.327, 10.122], target: [0, .637, 2.294] },
      top: { label: '俯视', eye: [0, 8.437, 7.121], target: [0, .64, 2.294] },
    },
  },
  ch12: {
    id: 'ch12',
    plateCode: '实验 12 · 多径与运动',
    title: '城市多径瑞利衰落与 RIS 智能超表面重构',
    philosophy: '提高移动速度，观察多径信号的变化速度与相干时间。',
    formulaTex: String.raw`f_\mathrm{d}=vf_\mathrm{c}/c \qquad T_\mathrm{c}\approx 0.423/f_\mathrm{d}`,
    paramLabel: '终端移动速度 v',
    paramMin: 3,
    paramMax: 120,
    paramStep: 1,
    defaultParam: 30,
    defaultMode: 0,
    paramFormat: (v) => `${Math.round(v)} km/h`,
    modeLabels: ['多径传播', '开启 RIS 超表面'],
    presets: [
      { id: 'walk-chaos', label: '慢行 5 km/h', param: 5, mode: 0 },
      { id: 'ris-on', label: '绕障 36 km/h', param: 36, mode: 1 },
      { id: 'fast-car', label: '高速 108 km/h', param: 108, mode: 1 },
    ],
    cameraPos: [3.727, 5.709, 9.53],
    cameraTarget: [.344, -.573, 1.532],
    views: { front: { label: '街景', eye: [.316, 2.95, 10.177], target: [0, -.18, .435] }, top: { label: '俯视', eye: [.344, 11.234, 2.83], target: [.344, -.573, .83] } },
  },
};

export function computeHeroStageReadouts(
  id: HeroStageId,
  param: number,
  mode: number,
): HeroStageComputed {
  switch (id) {
    case 'cover': {
      const m = ch05ArrayMetrics(param, 0);
      const muf = 8.5 / Math.max(0.25, Math.cos((Math.min(72, Math.abs(param) + 32) * Math.PI) / 180));
      return {
        readouts: [
          { label: '相移梯度 β', value: `${m.betaDeg.toFixed(1)}°`, accent: 'cyan' },
          { label: '半功率波束宽', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'gold' },
          { label: '电离层等效 MUF', value: `${muf.toFixed(1)}`, unit: 'MHz', accent: 'emerald' },
        ],
        statusLine: `八单元相控阵正以 ${param >= 0 ? '+' : ''}${Math.round(param)}° 扫描，下方同步联动 F2 电离层折射穹顶`,
      };
    }
    case 'ch01': {
      const m = ch01ScaleFromLogFreq(param);
      return {
        readouts: [
          { label: '自由空间波长 λ₀', value: formatMetricLength(m.lambda0), accent: 'cyan' },
          { label: '谐振尺标 λ₀/4', value: formatMetricLength(m.quarterLambda), accent: 'gold' },
          { label: 'ITU 频段', value: m.band.split(' · ')[0], unit: m.band.split(' · ')[1], accent: 'emerald' },
        ],
        statusLine: `等比例参照：${m.refName} · 四分之一波长标尺`,
      };
    }
    case 'ch02': {
      const m = ch02HertzMetrics(param);
      return {
        readouts: [
          { label: '归一化距离 r/λ', value: m.rLambda.toFixed(3), unit: 'λ', accent: 'cyan' },
          { label: '无功/有功比 |Q|/P', value: m.qOverP >= 100 ? m.qOverP.toFixed(0) : m.qOverP.toFixed(2), accent: 'violet' },
          { label: '波阻抗 |Z_w|', value: `${m.waveImpedance.toFixed(0)}`, unit: 'Ω', accent: 'gold' },
        ],
        statusLine: m.regime,
      };
    }
    case 'ch03': {
      const m = ch03PolarizationMetrics(param, mode);
      return {
        readouts: [
          { label: '极化轴比 AR', value: !Number.isFinite(m.arDb) ? '∞ (线极化)' : `${m.arDb.toFixed(1)} dB`, accent: 'cyan' },
          { label: '方向性系数 D', value: `${m.directivityDbi.toFixed(1)}`, unit: 'dBi', accent: 'gold' },
          { label: '半功率波束宽', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'emerald' },
        ],
        statusLine: `${m.polLabel} · 观察橙色电场端点的轨迹`,
      };
    }
    case 'ch04': {
      if (mode >= 3) {
        const h = roofAerial(param, mode);
        return {
          readouts: [
            { label: '电台频率', value: '100', unit: 'MHz', accent: 'gold' },
            { label: '自由空间波长', value: h.wavelength.toFixed(2), unit: 'm', accent: 'cyan' },
            { label: '杆长 / 波长', value: h.fraction.toFixed(3), accent: 'emerald' },
          ],
          statusLine: '转角 ' + h.heading + '° · 理想水平面方向图，未计车身散射',
        };
      }
      const m = ch04WireMetrics(param, mode);
      return {
        readouts: [
          { label: mode === 0 ? '波腹辐射电阻' : '电阻示意值', value: m.rrOhm.toFixed(1), unit: 'Ω', accent: 'gold' },
          { label: mode === 0 ? '方向性系数 D' : '方向性估计', value: `${m.gainDbi.toFixed(2)}`, unit: 'dBi', accent: 'cyan' },
          { label: '激励波态', value: m.waveState.split(' · ')[0], accent: 'emerald' },
        ],
        statusLine: `${m.family} · ${m.extraLabel}`,
      };
    }
    case 'ch05': {
      const m = ch05ArrayMetrics(param, mode);
      return {
        readouts: [
          { label: '阵元间距 d', value: `${m.dLambda.toFixed(2)}`, unit: 'λ', accent: 'cyan' },
          { label: '无栅瓣上限', value: `${m.dMax.toFixed(2)}`, unit: 'λ', accent: m.hasGrating ? 'amber' : 'emerald' },
          { label: '半功率波束宽', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'gold' },
        ],
        statusLine: m.hasGrating
          ? '出现栅瓣 · 橙色波束也指向同相叠加的方向'
          : '当前阵元间距和扫描角下没有栅瓣',
      };
    }
    case 'ch06': {
      const m = ch06ApertureMetrics(param, mode);
      return {
        readouts: [
          { label: '口径增益 G', value: `${m.gainDbi.toFixed(1)}`, unit: 'dBi', accent: 'gold' },
          { label: '波束宽度 θ_3dB', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'cyan' },
          { label: '第一副瓣 SLL', value: `${m.sllDb.toFixed(1)}`, unit: 'dB', accent: 'emerald' },
        ],
        statusLine: `口径效率 η_a = ${(m.etaA * 100).toFixed(0)}% · 反射后的波沿轴向平行传播`,
      };
    }
    case 'ch07': {
      const m = ch07MicrostripMetrics(param, mode);
      return {
        readouts: [
          { label: '谐振贴片长 L', value: `${m.patchLengthMm.toFixed(1)}`, unit: 'mm', accent: 'gold' },
          { label: '有效介电 ε_eff', value: m.epsEff.toFixed(2), accent: 'cyan' },
          { label: '波长缩短比', value: `${(m.shrinkRatio * 100).toFixed(0)}%`, accent: 'emerald' },
        ],
        statusLine: `${m.subName} · 谐振频率 2.45 GHz`,
      };
    }
    case 'ch08': {
      const m = ch08XlMimoMetrics(param, mode);
      return {
        readouts: [
          { label: '瑞利距离 R_R', value: `${m.rayleighM.toFixed(1)}`, unit: 'm', accent: 'cyan' },
          { label: mode === 1 ? '中间终端距离 r' : '目标距离 r', value: `${m.distM.toFixed(1)}`, unit: 'm', accent: 'gold' },
          { label: '口径球面相位差', value: `${m.phaseErrorDeg.toFixed(0)}°`, accent: m.phaseErrorDeg > 22.5 ? 'violet' : 'emerald' },
        ],
        statusLine:
          mode === 1
            ? '中间终端沿阵面法线移动，两侧终端保持原位'
            : param === 1
              ? '瑞利距离处，阵面边缘与中心的相位差约为 22.5°'
              : m.isNearField
                ? '探头在瑞利距离以内，注意波前的弯曲程度'
                : '探头越过瑞利距离，波前逐渐接近平面',
      };
    }
    case 'ch09': {
      const m = ch09FresnelMetrics(param);
      return {
        readouts: [
          { label: '中点半径 r₁', value: `${m.r1M.toFixed(1)}`, unit: 'm', accent: 'cyan' },
          { label: '菲涅耳参数 ν', value: m.nu.toFixed(2), accent: 'violet' },
          { label: '刃形绕射损耗', value: `${m.lossDb.toFixed(1)}`, unit: 'dB', accent: m.lossDb > 6 ? 'amber' : 'emerald' },
        ],
        statusLine: m.state,
      };
    }
    case 'ch10': {
      const m = ch10AtmoMetrics(param, mode);
      return {
        readouts: [
          { label: '比雨衰 γ_R', value: `${m.gammaR.toFixed(2)}`, unit: 'dB/km', accent: 'cyan' },
          { label: '斜路径总衰减', value: `${m.totalAtmoDb.toFixed(1)}`, unit: 'dB', accent: m.totalAtmoDb > 10 ? 'amber' : 'gold' },
          { label: '工作频段', value: `${m.fGhz}`, unit: 'GHz', accent: 'emerald' },
        ],
        statusLine: `${m.name} · ${m.linkStatus}`,
      };
    }
    case 'ch11': {
      const m = ch11IonoMetrics(param, mode);
      return {
        readouts: [
          { label: '工作频率 f', value: `${m.freqMhz.toFixed(1)}`, unit: 'MHz', accent: 'gold' },
          { label: '垂直临界频率 f_c', value: m.fcMhz.toFixed(1), unit: 'MHz', accent: 'cyan' },
          { label: '跃距 · 平面估计', value: `${Math.round(m.skipKm)}`, unit: 'km', accent: 'emerald' },
        ],
        statusLine:
          m.ratio === 1
            ? '正处于垂直临界点，微小变化就能改变回波'
            : m.ratio < 1
              ? '频率低于垂直临界频率，仰角达到 90° 也能折回'
              : `垂直波穿透，仰角低于约 ${m.maxRefractElevDeg.toFixed(1)}° 的斜射波仍可折回`,
      };
    }
    case 'ch12': {
      const m = ch12ChannelMetrics(param, mode);
      return {
        readouts: [
          { label: '最大多普勒 f_d', value: `${m.fdHz.toFixed(1)}`, unit: 'Hz', accent: 'cyan' },
          { label: '相干时间 T_c', value: `${m.coherenceMs.toFixed(1)}`, unit: 'ms', accent: 'violet' },
          { label: 'RIS 假设增益', value: m.isRis ? `+${m.snrGainDb.toFixed(1)}` : '0.0', unit: 'dB', accent: m.isRis ? 'gold' : 'amber' },
        ],
        statusLine: m.isRis
          ? `RIS 开启 · 青色反射路径绕过遮挡建筑`
          : `RIS 关闭 · 比较车辆移动时各条反射路径的长度`,
      };
    }
  }
}
