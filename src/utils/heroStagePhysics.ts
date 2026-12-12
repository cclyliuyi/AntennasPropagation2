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

export interface HeroStageSpec {
  id: HeroStageId;
  plateCode: string;
  title: string;
  philosophy: string;
  formulaLabel: string;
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
    safeKr < 0.7 ? '无功近场主导（储能呼吸）' : safeKr <= 1.5 ? '近远场临界剥离区 (kr ≈ 1)' : '辐射远场主导（自由行波）';
  return { kr: safeKr, rLambda: safeKr / (2 * Math.PI), qOverP, waveImpedance, regime };
}

/** Ch03: Polarization axial ratio and beam directivity from phase deltaDeg & focus order. */
export function ch03PolarizationMetrics(deltaDeg: number, focusMode: number) {
  const rad = (Math.max(0, Math.min(90, deltaDeg)) * Math.PI) / 180;
  // Equal-amplitude orthogonal E_x, E_y with phase lag delta:
  // AR = cot(delta/2) >= 1
  const tanHalf = Math.tan(Math.max(0.015, rad / 2));
  const arLinear = Math.min(100, 1 / Math.max(0.01, tanHalf));
  const arDb = 20 * Math.log10(arLinear);
  const order = focusMode === 0 ? 1.2 : focusMode === 1 ? 3.5 : 8.0;
  // Approximate directivity D ≈ 2 * (order + 1) for cos^order(theta) hemisphere / bipolar lobe
  const directivityLinear = 2 * (order + 1);
  const directivityDbi = 10 * Math.log10(directivityLinear);
  const hpbwDeg = (2 * Math.acos(Math.pow(0.5, 1 / (2 * order))) * 180) / Math.PI;
  const polLabel = deltaDeg < 12 ? '线极化 (LP)' : deltaDeg > 78 ? '圆极化 (CP)' : '椭圆极化 (EP)';
  return { arLinear, arDb, directivityDbi, hpbwDeg, order, polLabel };
}

/** Ch04: Wire antenna family (0 = half-wave dipole, 1 = 5-el Yagi, 2 = 6-turn axial helix). */
export function ch04WireMetrics(param: number, mode: number) {
  if (mode === 1) {
    // 5-element Yagi-Uda, param = director spacing d/lambda in [0.15, 0.35]
    const dLam = Math.max(0.15, Math.min(0.35, param));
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
    const turns = Math.round(4 + Math.max(0, Math.min(1, (param - 0.15) / 0.85)) * 6);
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
  const rrOhm =
    lLam < 0.65
      ? 73.08 * Math.pow(lLam / 0.5, 2.2)
      : 73.08 + 125 * Math.pow(Math.sin(Math.PI * (lLam - 0.5)), 2);
  const gainDbi = lLam <= 1.25 ? 1.76 + 0.39 * Math.min(1, lLam / 0.5) + Math.max(0, (lLam - 0.5) * 2.1) : 2.9;
  return {
    family: Math.abs(lLam - 0.5) < 0.04 ? '标准半波对称振子 (λ/2)' : `对称线振子 (L = ${lLam.toFixed(2)}λ)`,
    rrOhm,
    gainDbi,
    waveState: '正弦驻波 · 全向环面',
    extraLabel: Math.abs(lLam - 0.5) < 0.04 ? '全书基准 73.08 Ω · 2.15 dBi' : `电长度 ${lLam.toFixed(2)}λ`,
  };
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
  const wM = (C0_EXACT / (2 * f0)) * Math.sqrt(2 / (epsR + 1));
  const epsEff = (epsR + 1) / 2 + ((epsR - 1) / 2) * Math.pow(1 + (12 * (hMm / 1000)) / wM, -0.5);
  const lEffM = C0_EXACT / (2 * f0 * Math.sqrt(epsEff));
  const lMm = Math.max(8, lEffM * 1000 - 1.4);
  return {
    explode: Math.max(0, Math.min(1, explodePct / 100)),
    epsR,
    epsEff,
    subName,
    patchLengthMm: lMm,
    patchWidthMm: wM * 1000,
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
  const isNearField = mode === 0 || safeRatio < 1.0;
  return { rayleighM, distM, phaseErrorDeg, isNearField };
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

/** Ch11: Ionospheric HF skywave secant law MUF & skip distance. */
export function ch11IonoMetrics(fOverFc: number, layerMode: number) {
  // Daytime F2 fc = 8.5 MHz, hm = 300 km; Nighttime F2 fc = 4.8 MHz, hm = 350 km
  const fcMhz = layerMode === 0 ? 8.5 : 4.8;
  const hmKm = layerMode === 0 ? 300 : 350;
  const ratio = Math.max(0.8, Math.min(3.4, fOverFc));
  const freqMhz = fcMhz * ratio;
  // Critical elevation angle above which ray escapes into space: sin(el_max) = fc / f
  const escapesAtVertical = ratio > 1;
  const maxRefractElevDeg = escapesAtVertical
    ? (Math.asin(Math.min(1, 1 / ratio)) * 180) / Math.PI
    : 90;
  // Flat/curved approximate skip distance when f > fc
  const skipKm = escapesAtVertical
    ? 2 * hmKm * Math.sqrt(Math.max(0, ratio * ratio - 1)) * 0.92
    : 0;
  // Standard 2000 km MUF factor ≈ 3.05 * fc
  const muf2000Mhz = fcMhz * 3.05;
  return { fcMhz, hmKm, freqMhz, ratio, maxRefractElevDeg, skipKm, muf2000Mhz };
}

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
    plateCode: 'PLATE I · 全书总纲',
    title: '从加速电荷、相控干涉到星地电波传播',
    philosophy: '一粒加速电荷的微颤，经阵列相干汇聚，终在地球曲率与电离层穹顶间编织无形之网。',
    formulaLabel: 'β = −kd sin θ₀ · MUF = f_c sec φ₀',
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
    plateCode: 'CH 01 · 尺度即命运',
    title: '电磁波的电尺寸与九个数量级频谱变形',
    philosophy: '75 米广播铁塔与 2.7 毫米芯片铜片在做同一件事——决定形态的，只是频率与波长之比。',
    formulaLabel: 'λ₀ = c / f · ℓ / λ₀',
    paramLabel: '工作频率 f',
    paramMin: Math.log10(20e3),
    paramMax: Math.log10(300e9),
    paramStep: 0.02,
    defaultParam: Math.log10(100e6),
    defaultMode: 0,
    paramFormat: (v) => formatMetricFreq(Math.pow(10, v)),
    presets: [
      { id: 'vlf', label: '20 kHz 对潜', param: Math.log10(20e3) },
      { id: 'am', label: '1 MHz 铁塔', param: Math.log10(1e6) },
      { id: 'fm', label: '100 MHz 车鞭', param: Math.log10(100e6) },
      { id: 'wifi', label: '2.4 GHz 手机', param: Math.log10(2.4e9) },
      { id: 'mmw', label: '28 GHz 毫米波', param: Math.log10(28e9) },
    ],
    cameraPos: [0.2, 2.2, 7.6],
    cameraTarget: [0, 0.4, 0],
  },
  ch02: {
    id: 'ch02',
    plateCode: 'CH 02 · 脱离束缚的一瞬',
    title: '赫兹偶极子近场储能与远场辐射剥离',
    philosophy: '在 kr = 1 之内，能量紧贴导体呼吸往复；越过临界球面，闭合场环便永恒挣脱源的羁绊。',
    formulaLabel: '|Q| / P = 1 / (kr)³ · r = λ / 2π',
    paramLabel: '探测电距离 kr',
    paramMin: 0.2,
    paramMax: 5.5,
    paramStep: 0.05,
    defaultParam: 1.0,
    defaultMode: 0,
    paramFormat: (v) => `kr = ${v.toFixed(2)}`,
    presets: [
      { id: 'near', label: '无功近场 0.35', param: 0.35 },
      { id: 'crit', label: '临界球面 kr = 1', param: 1.0 },
      { id: 'far', label: '自由远场 3.8', param: 3.8 },
    ],
    cameraPos: [0.3, 2.5, 7.8],
    cameraTarget: [0, 0, 0],
  },
  ch03: {
    id: 'ch03',
    plateCode: 'CH 03 · 能量守恒的雕塑',
    title: '三维方向图雕塑与电磁波极化螺旋',
    philosophy: '天线从不凭空造能——高增益，不过是把守恒的球面辐射功率雕琢成刺向深空的光锥。',
    formulaLabel: 'D = 4π U_max / P_rad · AR = cot(δ/2)',
    paramLabel: '正交相位差 δ',
    paramMin: 0,
    paramMax: 90,
    paramStep: 1,
    defaultParam: 90,
    defaultMode: 1,
    paramFormat: (v) => `${Math.round(v)}°`,
    modeLabels: ['宽波束', '定向雕塑', '高增益笔形'],
    presets: [
      { id: 'lp', label: '线极化 0°', param: 0, mode: 1 },
      { id: 'ep', label: '椭圆极化 45°', param: 45, mode: 1 },
      { id: 'cp', label: '圆极化 90°', param: 90, mode: 2 },
    ],
    cameraPos: [4.2, 2.7, 6.2],
    cameraTarget: [0.6, 0.1, 0],
  },
  ch04: {
    id: 'ch04',
    plateCode: 'CH 04 · 行波与驻波的交响',
    title: '线天线谱系：对称振子、八木-宇田与轴向螺旋',
    philosophy: '一根金属导线的剪裁、耦合与盘绕，便足以在驻波与行波之间谱写出千变万化的辐射交响。',
    formulaLabel: 'I(z) = I₀ sin k(h − |z|) · R_r = 73.08 Ω',
    paramLabel: '几何调谐参数',
    paramMin: 0.2,
    paramMax: 1.25,
    paramStep: 0.05,
    defaultParam: 0.5,
    defaultMode: 0,
    paramFormat: (v, mode) =>
      mode === 0
        ? `L = ${v.toFixed(2)}λ`
        : mode === 1
          ? `d = ${(0.15 + Math.min(1, Math.max(0, (v - 0.2) / 1.05)) * 0.2).toFixed(2)}λ`
          : `N = ${Math.round(4 + Math.min(1, Math.max(0, (v - 0.2) / 1.05)) * 6)} 匝`,
    modeLabels: ['对称振子', '五元八木', '轴向螺旋'],
    presets: [
      { id: 'half', label: 'λ/2 半波振子', param: 0.5, mode: 0 },
      { id: 'yagi', label: '八木定向阵', param: 0.65, mode: 1 },
      { id: 'helix', label: '轴向圆极化螺旋', param: 0.7, mode: 2 },
    ],
    cameraPos: [3.8, 2.4, 6.4],
    cameraTarget: [0, 0.2, 0],
  },
  ch05: {
    id: 'ch05',
    plateCode: 'CH 05 · 众声合唱的空间傅里叶',
    title: '有源相控阵三维电扫描与栅瓣临界',
    philosophy: '阵面纹丝不动，跨越苍穹追踪星辰的，只是六十四个阵元之间精确排布的相位数字。',
    formulaLabel: 'AF(u) = Σ e^{jn(kd u + β)} · d/λ ≤ 1/(1+|sin θ₀|)',
    paramLabel: '主波束扫描角 θ₀',
    paramMin: -55,
    paramMax: 55,
    paramStep: 1,
    defaultParam: 28,
    defaultMode: 0,
    paramFormat: (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}°`,
    modeLabels: ['d = 0.50λ 安全', 'd = 0.85λ 临界', 'd = 1.15λ 栅瓣'],
    presets: [
      { id: 'broad', label: '0° 法向汇聚', param: 0, mode: 0 },
      { id: 'steer', label: '+28° 精准电扫', param: 28, mode: 0 },
      { id: 'grate', label: '+42° 栅瓣显现', param: 42, mode: 2 },
    ],
    cameraPos: [3.6, 3.2, 6.6],
    cameraTarget: [0, 0.8, 0],
  },
  ch06: {
    id: 'ch06',
    plateCode: 'CH 06 · 几何与衍射的握手',
    title: '抛物面口径等相位汇聚与深空 Airy 波束',
    philosophy: '当离散阵元密至无隙，求和升华为积分；抛物面把点源球面波抚平为直指深空的平面波前。',
    formulaLabel: 'G = η_a (πD / λ)² · θ_3dB ≈ 62° λ / D',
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
      { id: 'deep', label: 'D = 22λ 深空笔束', param: 22, mode: 2 },
    ],
    cameraPos: [4.2, 2.3, 6.5],
    cameraTarget: [0.4, 0.2, 0],
  },
  ch07: {
    id: 'ch07',
    plateCode: 'CH 07 · 毫米薄片间的囚禁与释放',
    title: '微带贴片 TM₁₀ 谐振腔模与双缝磁流辐射',
    philosophy: '囚禁在毫米薄基板间的驻波，从铜片边缘的开放缝隙同相逸出，铸就移动时代的轻薄羽翼。',
    formulaLabel: 'L ≈ λ₀ / (2√ε_eff) − 2ΔL · TM₁₀ 腔模',
    paramLabel: '叠层爆炸透视度',
    paramMin: 0,
    paramMax: 100,
    paramStep: 2,
    defaultParam: 54,
    defaultMode: 0,
    paramFormat: (v) => `${Math.round(v)}% 展开`,
    modeLabels: ['FR-4 (4.4)', 'Rogers (2.2)', '陶瓷 (9.8)'],
    presets: [
      { id: 'closed', label: '装配实体态', param: 8, mode: 0 },
      { id: 'exp', label: '腔模透视态', param: 54, mode: 0 },
      { id: 'cer', label: '高介电小型化', param: 60, mode: 2 },
    ],
    cameraPos: [4.3, 3.1, 5.6],
    cameraTarget: [0, 0.4, 0],
  },
  ch08: {
    id: 'ch08',
    plateCode: 'CH 08 · 超越远场平面波',
    title: 'XL-MIMO 近场球面波束聚焦与多用户空分',
    philosophy: '当阵列大到跨越瑞利距离，电磁波不再只是指向方向的射线，而能如光学透镜般在三维空间定点聚焦。',
    formulaLabel: 'R_R = 2D² / λ · 球面波束聚焦',
    paramLabel: '焦点归一化距离 r/R_R',
    paramMin: 0.18,
    paramMax: 1.8,
    paramStep: 0.04,
    defaultParam: 0.42,
    defaultMode: 0,
    paramFormat: (v) => `${v.toFixed(2)} R_R`,
    modeLabels: ['近场球面聚焦', '多用户远场空分'],
    presets: [
      { id: 'focus', label: '0.30 R_R 极近场聚焦', param: 0.3, mode: 0 },
      { id: 'ray', label: '1.00 R_R 瑞利边界', param: 1.0, mode: 0 },
      { id: 'mumimo', label: '多用户三波束空分', param: 1.5, mode: 1 },
    ],
    cameraPos: [3.6, 2.7, 6.8],
    cameraTarget: [0.4, 0.2, 0],
  },
  ch09: {
    id: 'ch09',
    plateCode: 'CH 09 · 大地是半面巨镜',
    title: '第一菲涅耳椭球空间与地形刃形绕射',
    philosophy: '电波从不只沿几何直线奔跑——它需要一整颗菲涅耳椭球的呼吸空间，并与大地镜像共舞。',
    formulaLabel: 'r₁ = √(λ d₁ d₂ / d) · 净空准则 h ≥ 0.6 r₁',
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
    cameraPos: [0.2, 2.3, 8.2],
    cameraTarget: [0, 0.3, 0],
  },
  ch10: {
    id: 'ch10',
    plateCode: 'CH 10 · 穿越风暴的星地微光',
    title: '对流层大气折射与高频卫星链路雨衰',
    philosophy: '在毫米波的微观视野里，每一粒下坠的雨滴都是折射与吞噬能量的晶莹微透镜。',
    formulaLabel: 'γ_R = k R^α (dB/km) · ITU-R P.838',
    paramLabel: '降雨强度 R',
    paramMin: 0,
    paramMax: 100,
    paramStep: 2,
    defaultParam: 32,
    defaultMode: 2,
    paramFormat: (v) => `${Math.round(v)} mm/h`,
    modeLabels: ['C 波段 4G', 'Ku 波段 12G', 'Ka 波段 30G'],
    presets: [
      { id: 'clear-sky', label: '晴空星地链', param: 0, mode: 1 },
      { id: 'rain-ku', label: 'Ku 强降雨 35 mm/h', param: 35, mode: 1 },
      { id: 'storm-ka', label: 'Ka 暴雨 80 mm/h', param: 80, mode: 2 },
    ],
    cameraPos: [1.4, 2.6, 8.2],
    cameraTarget: [0, 0.5, 0],
  },
  ch11: {
    id: 'ch11',
    plateCode: 'CH 11 · 天穹作镜的跃距奇迹',
    title: '电离层等离子体折射、跃距盲区与穿透极限',
    philosophy: '三百公里高空被日光点亮的稀薄电离层，为人类撑起一面跨越地球曲率的天然回音穹顶。',
    formulaLabel: 'MUF = f_c sec φ₀ · n = √(1 − (f_p / f)²)',
    paramLabel: '频率比 f / f_c',
    paramMin: 0.85,
    paramMax: 3.2,
    paramStep: 0.05,
    defaultParam: 1.85,
    defaultMode: 0,
    paramFormat: (v) => `f/f_c = ${v.toFixed(2)}`,
    modeLabels: ['正午强电离层', '深夜高稀薄层'],
    presets: [
      { id: 'nvis', label: '0.90 近垂直全反射', param: 0.9, mode: 0 },
      { id: 'hf', label: '1.85 黄金跨洋跃距', param: 1.85, mode: 0 },
      { id: 'pierce', label: '3.05 超 MUF 穿透', param: 3.05, mode: 1 },
    ],
    cameraPos: [0.3, 2.5, 8.4],
    cameraTarget: [0, 0.5, 0],
  },
  ch12: {
    id: 'ch12',
    plateCode: 'CH 12 · 在混沌中重构秩序',
    title: '城市多径瑞利衰落与 RIS 智能超表面重构',
    philosophy: '钢铁森林把电波打碎成随机混沌，而智能超表面以亚波长相位编码，在暗角重建相干秩序。',
    formulaLabel: 'f_d = v f_c / c · T_c ≈ 0.423 / f_d',
    paramLabel: '终端移动速度 v',
    paramMin: 3,
    paramMax: 120,
    paramStep: 1,
    defaultParam: 36,
    defaultMode: 1,
    paramFormat: (v) => `${Math.round(v)} km/h`,
    modeLabels: ['传统多径混沌', '开启 RIS 超表面'],
    presets: [
      { id: 'walk-chaos', label: '步行多径深衰落', param: 5, mode: 0 },
      { id: 'ris-on', label: 'RIS 绕障相干聚焦', param: 36, mode: 1 },
      { id: 'fast-car', label: '高速多普勒 108 km/h', param: 108, mode: 1 },
    ],
    cameraPos: [5.2, 3.1, 6.8],
    cameraTarget: [0, -0.55, 0],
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
        statusLine: `等比例参照：${m.refName} · 同一方程横跨 9 个数量级`,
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
          { label: '极化轴比 AR', value: m.arDb > 30 ? '∞ (线极化)' : `${m.arDb.toFixed(1)} dB`, accent: 'cyan' },
          { label: '方向性系数 D', value: `${m.directivityDbi.toFixed(1)}`, unit: 'dBi', accent: 'gold' },
          { label: '半功率波束宽', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'emerald' },
        ],
        statusLine: `${m.polLabel} · 主瓣收窄必然伴随峰值增益提升（4π 立体角守恒）`,
      };
    }
    case 'ch04': {
      const m = ch04WireMetrics(param, mode);
      return {
        readouts: [
          { label: '辐射电阻 R_r', value: `${m.rrOhm.toFixed(1)}`, unit: 'Ω', accent: 'gold' },
          { label: '方向性增益 D', value: `${m.gainDbi.toFixed(2)}`, unit: 'dBi', accent: 'cyan' },
          { label: '激励波态', value: m.waveState.split(' · ')[0], accent: 'emerald' },
        ],
        statusLine: `${m.family} · ${m.extraLabel}`,
      };
    }
    case 'ch05': {
      const m = ch05ArrayMetrics(param, mode);
      return {
        readouts: [
          { label: '阵元间距 d/λ', value: `${m.dLambda.toFixed(2)}`, unit: 'λ', accent: 'cyan' },
          { label: '无栅瓣上限', value: `${m.dMax.toFixed(2)}`, unit: 'λ', accent: m.hasGrating ? 'amber' : 'emerald' },
          { label: '半功率波束宽', value: `${m.hpbwDeg.toFixed(1)}°`, accent: 'gold' },
        ],
        statusLine: m.hasGrating
          ? '已越过空间采样临界：红琥珀色寄生栅瓣现身可见区'
          : '满足空间无混叠条件：能量集中于单一相控主瓣',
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
        statusLine: `口径效率 η_a = ${(m.etaA * 100).toFixed(0)}% · 抛物面将焦点球面波转化为等相平面波`,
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
        statusLine: `${m.subName} · 2.45 GHz TM₁₀ 腔模双缝同相磁流辐射`,
      };
    }
    case 'ch08': {
      const m = ch08XlMimoMetrics(param, mode);
      return {
        readouts: [
          { label: '瑞利距离 R_R', value: `${m.rayleighM.toFixed(1)}`, unit: 'm', accent: 'cyan' },
          { label: '目标距离 r', value: `${m.distM.toFixed(1)}`, unit: 'm', accent: 'gold' },
          { label: '口径球面相位差', value: `${m.phaseErrorDeg.toFixed(0)}°`, accent: m.phaseErrorDeg > 22.5 ? 'violet' : 'emerald' },
        ],
        statusLine:
          mode === 1
            ? '多用户远场空分复用（MU-MIMO）：三束独立正交波束并发'
            : m.phaseErrorDeg > 22.5
              ? '进入近场菲涅耳区：球面波相位差 > 22.5°，实现三维定点聚焦'
              : '越过瑞利距离：波前趋近平面波，退化为角度域波束赋形',
      };
    }
    case 'ch09': {
      const m = ch09FresnelMetrics(param);
      return {
        readouts: [
          { label: '第一菲涅耳半径 r₁', value: `${m.r1M.toFixed(1)}`, unit: 'm', accent: 'cyan' },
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
          { label: '跃距盲区 D_skip', value: m.skipKm < 1 ? '无盲区' : `${Math.round(m.skipKm)} km`, accent: 'cyan' },
          { label: '可折射最大仰角', value: `${m.maxRefractElevDeg.toFixed(0)}°`, accent: 'emerald' },
        ],
        statusLine:
          m.ratio <= 1
            ? '低于临界频率 f_c：全部仰角电波均被电离层全反射回地面'
            : `高于临界频率：仰角 > ${m.maxRefractElevDeg.toFixed(0)}° 的射线刺穿穹顶进入深空`,
      };
    }
    case 'ch12': {
      const m = ch12ChannelMetrics(param, mode);
      return {
        readouts: [
          { label: '最大多普勒 f_d', value: `${m.fdHz.toFixed(1)}`, unit: 'Hz', accent: 'cyan' },
          { label: '信道相干时间 T_c', value: `${m.coherenceMs.toFixed(1)}`, unit: 'ms', accent: 'violet' },
          { label: 'RIS 相干增益', value: m.isRis ? `+${m.snrGainDb.toFixed(1)}` : '0.0', unit: 'dB', accent: m.isRis ? 'gold' : 'amber' },
        ],
        statusLine: m.isRis
          ? `RIS 超表面已接管相位编码：盲区深衰落概率降至 ${m.deepFadeProbPct}%`
          : `自由散射多径态：瑞利深衰落概率 ${m.deepFadeProbPct}%`,
      };
    }
  }
}
