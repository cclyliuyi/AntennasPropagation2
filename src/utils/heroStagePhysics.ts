import { specificRain } from '../kernel/propAtmo/rain.ts';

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

// All times in the model are physical. The animation clock is slowed down separately.
export function oscillationMetrics(mhz: number) {
  const hz = mhz * 1e6;
  return { periodNs: 1e9 / hz, angularSpeed: 2 * Math.PI * hz, delayNs: 6e9 / C0_EXACT };
}

// Transverse phasors in the equatorial plane of a Hertzian current element.
// Common factor exp(jωt − jkr)/r. Magnetic field is scaled by η₀.
export function transverseField(kr: number) {
  const inv = 1 / kr;
  return { real: inv, electricImag: 1 - inv * inv, magneticImag: 1 };
}

export function probeX(kr: number) {
  return -2.86 + 0.39 * kr;
}

/** Ch02: Hertzian dipole normalized reactive-to-radiated power ratio & wave impedance. */
export function ch02HertzMetrics(kr: number) {
  const safeKr = Math.max(0.12, kr);
  const qOverP = 1 / Math.pow(safeKr, 3);
  const { real, electricImag, magneticImag } = transverseField(safeKr);
  const waveImpedance = ETA0_EXACT * Math.hypot(real, electricImag) / Math.hypot(real, magneticImag);
  const regime = safeKr === 1 ? '三项等幅，场连续变化' : safeKr < 1 ? '准静态项较强' : '辐射项较强';
  return { kr: safeKr, rLambda: safeKr / (2 * Math.PI), qOverP, waveImpedance, regime };
}

/** Ch03: Polarization axial ratio and beam directivity from phase deltaDeg & focus order. */
export function ch03PolarizationMetrics(deltaDeg: number, focusMode: number) {
  const rad = (Math.max(0, Math.min(90, deltaDeg)) * Math.PI) / 180;
  // Equal-amplitude orthogonal components.
  const arLinear = rad === 0 ? Infinity : Math.max(1, 1 / Math.tan(rad / 2));
  const arDb = 20 * Math.log10(arLinear);
  const order = focusMode === 0 ? 1.2 : focusMode === 1 ? 3.5 : 8.0;
  // Forward hemisphere power pattern cos^order(theta).
  const directivityLinear = 2 * (order + 1);
  const directivityDbi = 10 * Math.log10(directivityLinear);
  const hpbwDeg = (2 * Math.acos(Math.pow(0.5, 1 / order)) * 180) / Math.PI;
  const polLabel = deltaDeg === 0 ? '线极化' : deltaDeg === 90 ? '圆极化' : '椭圆极化';
  return { arLinear, arDb, directivityDbi, hpbwDeg, order, polLabel };
}

// Ch04 uses one slider. Each configuration has its own physical scale.
export function ch04Geometry(param: number) {
  const t = Math.max(0, Math.min(1, (param - 0.2) / 1.05));
  return { dLam: 0.15 + 0.2 * t, turns: Math.round(4 + 6 * t) };
}

export function ch04WireMetrics(param: number, mode: number) {
  const { dLam, turns } = ch04Geometry(param);
  if (mode === 1) {
    // Beam shape only. Mutual coupling and feed impedance are not solved here.
    return { gainDbi: 9.4 + 4.5 * Math.sin(((dLam - 0.15) / 0.2) * Math.PI * 0.72) };
  }
  if (mode === 2) return { gainDbi: 10 * Math.log10(3 * turns) };

  // Integrate the thin-wire pattern using u = cos θ. At an exact feed node
  // the feed-current reference for the resistance is undefined.
  const a = Math.PI * param;
  let integral = 0, peak = 0;
  const samples = 512;
  for (let i = 0; i < samples; i++) {
    const u = (i + 0.5) / samples;
    const power = (Math.cos(a * u) - Math.cos(a)) ** 2 / (1 - u * u);
    integral += power / samples;
    peak = Math.max(peak, power);
  }
  return {
    gainDbi: 10 * Math.log10(peak / integral),
    resistance: Math.abs(Math.sin(a)) < 1e-8 ? undefined : ETA0_EXACT / Math.PI * integral / Math.sin(a) ** 2,
  };
}

/** Ch05: 8x8 planar phased array steering & grating-lobe threshold. */
export function ch05ArrayMetrics(steerDeg: number, spacingMode: number) {
  const dLambda = spacingMode === 0 ? 0.5 : spacingMode === 1 ? 0.85 : 1.15;
  const steerRad = (steerDeg * Math.PI) / 180;
  const betaDeg = -360 * dLambda * Math.sin(steerRad);
  const dMax = 1 / (1 + Math.abs(Math.sin(steerRad)));
  const hasGrating = dLambda >= dMax - 1e-10;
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
  const subName = ['FR-4', 'RT/duroid 5880', '氧化铝陶瓷'][subMode];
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
  const isNearField = safeRatio < 1;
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
  const state = clearanceRatio >= 0.6 ? '达到净空参考值' : clearanceRatio >= 0 ? '山脊进入第一菲涅耳区' : '直达路径受阻';
  return { r1M, nu, lossDb: Math.max(0, lossDb), clearanceRatio, state };
}

// Circular polarization, uniform rain over a fixed path. No availability forecast.
export function ch10AtmoMetrics(rainRateMmH: number, bandMode: number) {
  const fGhz = [4, 12, 30][bandMode];
  const rainRate = Math.max(0, Math.min(100, rainRateMmH));
  const gammaR = specificRain(fGhz, rainRate, 'C', 35);
  const rainAttenDb = gammaR * 5.2;
  return { fGhz, rainRate, gammaR, rainAttenDb };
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
  // One hop, flat ground, fixed equivalent reflection height.
  const skipKm = escapesAtVertical
    ? 2 * hmKm * Math.sqrt(Math.max(0, ratio * ratio - 1))
    : 0;
  return { fcMhz, hmKm, freqMhz, ratio, maxRefractElevDeg, skipKm };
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

// Formulas and slider values are TeX. Dollar pairs delimit math in Chinese labels.
export const HERO_STAGE_SPECS: Record<HeroStageId, HeroStageSpec> = {
  cover: {
    id: 'cover', plateCode: '全书总览', title: '从加速电荷到星地电波传播',
    philosophy: '沿着一次传输，追踪电流怎样成为远处可辨认的信号。',
    formulaLabel: '\\beta=-kd\\sin\\theta_0', paramLabel: '扫描角 $\\theta_0$',
    paramMin: -45, paramMax: 45, paramStep: 1, defaultParam: 30, defaultMode: 0,
    paramFormat: angle,
    presets: [
      { id: 'c-0', label: '正射', param: 0 },
      { id: 'c-30', label: '$30^\\circ$', param: 30 },
      { id: 'c-neg', label: '$-35^\\circ$', param: -35 },
    ],
    cameraPos: [0, 2.9, 8.6], cameraTarget: [0, 0.2, 0],
  },
  ch01: {
    id: 'ch01', plateCode: '实验 01 · 电子振荡与辐射', title: '电子振荡与电磁辐射',
    philosophy: '切换到导线，观察电子在原处附近往复运动，电场的变化向远处传播。',
    formulaLabel: 'T=1/f', paramLabel: '振荡频率 $f$',
    paramMin: 50, paramMax: 200, paramStep: 1, defaultParam: 100, defaultMode: 0,
    paramFormat: v => v + '\\,\\mathrm{MHz}',
    modeLabels: ['单个电子', '导线中的电子'],
    presets: [
      { id: 'low', label: '$50\\,\\mathrm{MHz}$', param: 50 },
      { id: 'middle', label: '$100\\,\\mathrm{MHz}$', param: 100 },
      { id: 'high', label: '$200\\,\\mathrm{MHz}$', param: 200 },
    ],
    cameraPos: [1.3, 1.7, 7.6], cameraTarget: [0, 0, 0],
  },
  ch02: {
    id: 'ch02', plateCode: '实验 02 · 电场与磁场', title: '电流元侧面的电场与磁场',
    philosophy: '青色表示电场，铜色表示磁场。让探针远离电流元，观察两者逐渐同步。',
    formulaLabel: 'k=2\\htmlClass{h3d-constant}{\\pi}/\\lambda', paramLabel: '电距离 $kr$',
    paramMin: .2, paramMax: 16, paramStep: .05, defaultParam: 7, defaultMode: 0,
    paramFormat: v => v.toFixed(2),
    presets: [
      { id: 'near', label: '近处 $kr=0.35$', param: .35 },
      { id: 'equal', label: '三项等幅 $kr=1$', param: 1 },
      { id: 'far', label: '远处 $kr=14$', param: 14 },
    ],
    cameraPos: [2.6, 4.25, 6.2], cameraTarget: [.18, -.12, 0],
  },
  ch03: {
    id: 'ch03', plateCode: '实验 03 · 方向与极化', title: '波束宽度与极化椭圆',
    philosophy: '调节等幅分量的相位差，观察电场端点的轨迹。再切换波束，比较方向图。',
    formulaLabel: '\\mathrm{AR}=\\cot(\\delta/2)', paramLabel: '相位差 $\\delta$',
    paramMin: 0, paramMax: 90, paramStep: 1, defaultParam: 65, defaultMode: 1,
    paramFormat: angle,
    modeLabels: ['宽波束', '中等波束', '窄波束'],
    presets: [
      { id: 'lp', label: '线极化', param: 0 },
      { id: 'ep', label: '椭圆极化', param: 45 },
      { id: 'cp', label: '圆极化', param: 90 },
    ],
    cameraPos: [5.75, 1.65, 5.9], cameraTarget: [.7, -.32, 0],
  },
  ch04: {
    id: 'ch04', plateCode: '实验 04 · 线天线', title: '振子、八木天线与螺旋天线',
    philosophy: '比较三种导线结构的辐射方向。拖动滑块，分别改变振子全长、引向器间距或螺旋匝数。',
    formulaLabel: 'L=2h', paramLabel: '振子全长 $L$',
    paramMin: .2, paramMax: 1.25, paramStep: .05, defaultParam: .5, defaultMode: 0,
    paramFormat: (v,mode) => mode === 2 ? String(ch04Geometry(v).turns)
      : (mode === 1 ? ch04Geometry(v).dLam.toFixed(3) : v.toFixed(2)) + '\\lambda',
    modeLabels: ['对称振子', '五元八木', '轴向螺旋'],
    presets: [
      { id: 'half', label: '半波振子', param: .5, mode: 0 },
      { id: 'yagi', label: '八木定向阵', param: .65, mode: 1 },
      { id: 'helix', label: '螺旋天线', param: .7, mode: 2 },
    ],
    cameraPos: [3.8, 3.1, 5.8], cameraTarget: [0, -.08, 0],
  },
  ch05: {
    id: 'ch05', plateCode: '实验 05 · 相控阵扫描', title: '相控阵的扫描与栅瓣',
    philosophy: '保持扫描角不变，增大阵元的列间距。观察其他方向是否出现等高的峰。',
    formulaLabel: '\\beta=-kd\\sin\\theta_0', paramLabel: '扫描角 $\\theta_0$',
    paramMin: -55, paramMax: 55, paramStep: 1, defaultParam: 28, defaultMode: 0,
    paramFormat: angle,
    modeLabels: ['$d=0.50\\lambda$', '$d=0.85\\lambda$', '$d=1.15\\lambda$'],
    presets: [
      { id: 'broad', label: '正射', param: 0 },
      { id: 'steer', label: '$+28^\\circ$', param: 28 },
      { id: 'grate', label: '观察栅瓣', param: 42, mode: 2 },
    ],
    cameraPos: [2.4, 3.85, 7.55], cameraTarget: [0, .45, 0],
  },
  ch06: {
    id: 'ch06', plateCode: '实验 06 · 抛物面天线', title: '口径与波束宽度',
    philosophy: '观察反射后的平面波。增大口径与波长之比，比较右侧主瓣的宽度。',
    formulaLabel: 'G=\\eta_{\\mathrm{a}}(\\htmlClass{h3d-constant}{\\pi} D/\\lambda)^2', paramLabel: '口径比 $D/\\lambda$',
    paramMin: 4, paramMax: 24, paramStep: .5, defaultParam: 10, defaultMode: 0,
    paramFormat: v => v.toFixed(1),
    modeLabels: ['均匀照明', '边缘减弱', '高效率'],
    presets: [
      { id: 'small', label: '$5\\lambda$', param: 5 },
      { id: 'mid', label: '$10\\lambda$', param: 10 },
      { id: 'deep', label: '$22\\lambda$', param: 22 },
    ],
    cameraPos: [2.9, 1.6, 7.1], cameraTarget: [.3, .1, 0],
  },
  ch07: {
    id: 'ch07', plateCode: '实验 07 · 微带贴片', title: '贴片天线的分层结构与边缘场',
    philosophy: '拉开各层，观察贴片两侧的边缘电场。切换基板，比较相同频率下的贴片长度。',
    formulaLabel: 'L+2\\Delta L\\approx\\lambda_0/(2\\sqrt{\\varepsilon_{\\mathrm{eff}}})',
    paramLabel: '分层程度',
    paramMin: 0, paramMax: 100, paramStep: 2, defaultParam: 54, defaultMode: 0,
    paramFormat: v => v + '\\,\\%',
    modeLabels: ['FR-4', 'RT/duroid 5880', '陶瓷'],
    presets: [
      { id: 'closed', label: '合拢', param: 0 },
      { id: 'exp', label: '展开', param: 54 },
      { id: 'cer', label: '完全分层', param: 100 },
    ],
    cameraPos: [4.3, 3.5, 6.3], cameraTarget: [0, 0, 0],
  },
  ch08: {
    id: 'ch08', plateCode: '实验 08 · 阵面聚焦', title: '阵列聚焦与多用户分束',
    philosophy: '沿轨道移动接收端，比较从阵面边缘和中心传来的电波之间的相位差。',
    formulaLabel: 'R_{\\mathrm{R}}=2D^2/\\lambda', paramLabel: '距离比 $r/R_{\\mathrm{R}}$',
    paramMin: .18, paramMax: 1.8, paramStep: .02, defaultParam: .42, defaultMode: 0,
    paramFormat: v => v.toFixed(2),
    modeLabels: ['轴向聚焦', '多用户分束'],
    presets: [
      { id: 'focus', label: '近处', param: .3 },
      { id: 'ray', label: '瑞利距离', param: 1 },
      { id: 'beyond', label: '远处', param: 1.5 },
    ],
    cameraPos: [3.1, 2.25, 7.5], cameraTarget: [0, -.22, 0],
  },
  ch09: {
    id: 'ch09', plateCode: '实验 09 · 地形与绕射', title: '山脊与第一菲涅耳区',
    philosophy: '减小净空，让山脊逐渐靠近直视线。观察绕射损耗怎样变化。',
    formulaLabel: 'r_1=\\sqrt{\\lambda d_1d_2/(d_1+d_2)}', paramLabel: '净空比 $h/r_1$',
    paramMin: -.75, paramMax: 1.15, paramStep: .05, defaultParam: .6, defaultMode: 0,
    paramFormat: v => v.toFixed(2),
    presets: [
      { id: 'clear', label: '净空充足', param: .6 },
      { id: 'graze', label: '擦过山顶', param: 0 },
      { id: 'block', label: '山峰遮挡', param: -.55 },
    ],
    cameraPos: [2.4, 2.2, 9.1], cameraTarget: [0, -.42, 0],
  },
  ch10: {
    id: 'ch10', plateCode: '实验 10 · 星地雨衰', title: '不同频段的星地链路雨衰',
    philosophy: '保持雨强不变，依次切换三个频段，比较电波穿过雨区后剩下的场幅。',
    formulaLabel: '\\gamma_{\\mathrm{R}}=kR^\\alpha', paramLabel: '雨强 $R$',
    paramMin: 0, paramMax: 100, paramStep: 1, defaultParam: 32, defaultMode: 2,
    paramFormat: v => v + '\\,\\mathrm{mm/h}',
    modeLabels: ['C 波段', 'Ku 波段', 'Ka 波段'],
    presets: [
      { id: 'clear', label: '无雨', param: 0 },
      { id: 'rain', label: '$35\\,\\mathrm{mm/h}$', param: 35 },
      { id: 'storm', label: '$80\\,\\mathrm{mm/h}$', param: 80 },
    ],
    cameraPos: [1.4, 2.5, 8.9], cameraTarget: [0, -.05, 0],
  },
  ch11: {
    id: 'ch11', plateCode: '实验 11 · 天波折返', title: '电离层的临界频率与跳距',
    philosophy: '逐步提高工作频率，观察高仰角射线何时穿透电离层，再找出第一条返回地面的射线。',
    formulaLabel: 'f=f_{\\mathrm{c}}\\sec\\varphi', paramLabel: '频率比 $f/f_{\\mathrm{c}}$',
    paramMin: .85, paramMax: 3.2, paramStep: .05, defaultParam: 1.85, defaultMode: 0,
    paramFormat: v => v.toFixed(2),
    modeLabels: ['白天', '夜间'],
    presets: [
      { id: 'nvis', label: '垂直返回', param: .9 },
      { id: 'hf', label: '斜射返回', param: 1.85 },
      { id: 'pierce', label: '更高频率', param: 3.05 },
    ],
    cameraPos: [1.45, 1.55, 8.8], cameraTarget: [0, -.28, 0],
  },
  ch12: {
    id: 'ch12', plateCode: '实验 12 · 移动与多径', title: '街道中的多径传播与移动接收',
    philosophy: '调节车速，比较相干时间。开启智能反射面，观察新增的反射路径。',
    formulaLabel: 'f_{\\mathrm{D,max}}=vf_{\\mathrm{c}}/c', paramLabel: '车速 $v$',
    paramMin: 3, paramMax: 120, paramStep: 1, defaultParam: 36, defaultMode: 1,
    paramFormat: v => v + '\\,\\mathrm{km/h}',
    modeLabels: ['自然多径', '开启反射面'],
    presets: [
      { id: 'slow', label: '慢行', param: 5 },
      { id: 'urban', label: '市区', param: 36 },
      { id: 'fast', label: '高速', param: 108 },
    ],
    cameraPos: [3.727, 5.709, 9.53], cameraTarget: [.344, -.573, 1.532],
  },
};

function angle(v: number) {
  return v.toFixed(0) + '^\\circ';
}

function metric(label: string, value: string, unit = '', accent: HeroReadout['accent'] = 'cyan'): HeroReadout {
  return { label, value, unit, accent };
}

export function computeHeroStageReadouts(id: HeroStageId, param: number, mode: number): HeroStageComputed {
  switch (id) {
    case 'cover':
    case 'ch05': {
      const m = ch05ArrayMetrics(param, mode);
      return {
        readouts: [
          metric('列间距 $d$', m.dLambda.toFixed(2) + '\\lambda'),
          metric('临界间距', m.dMax.toFixed(3) + '\\lambda', '', 'gold'),
          metric('相邻列相移 $\\beta$', m.betaDeg.toFixed(1) + '^\\circ'),
        ],
        statusLine: m.hasGrating ? '可见区中出现栅瓣，铜色标出重复的峰。' : '扫描平面内只有一个最高峰。阵面颜色表示激励相位。',
      };
    }
    case 'ch01': {
      const m = oscillationMetrics(param);
      return {
        readouts: [
          metric('振荡周期 $T$', m.periodNs.toFixed(2), 'ns'),
          metric('传播距离', '6', 'm', 'gold'),
          metric('传播用时', m.delayNs.toFixed(2), 'ns'),
        ],
        statusLine: (mode ? '电流与电子运动方向相反。' : '电子旁的箭头表示速度。') + '位移放大，辐射波形省略衰减。',
      };
    }
    case 'ch02': {
      const m = ch02HertzMetrics(param);
      const phasor = transverseField(param);
      const lag = Math.atan2(1, phasor.real) - Math.atan2(phasor.electricImag, phasor.real);
      return {
        readouts: [
          metric('距离 $r/\\lambda$', m.rLambda.toFixed(3)),
          metric('电场滞后角', (lag * 180 / Math.PI).toFixed(2) + '^\\circ', '', 'gold'),
          metric('波阻抗 $|Z_{\\mathrm{w}}|$', m.waveImpedance.toFixed(1), '\\Omega'),
        ],
        statusLine: m.regime + '。两条波带各按当地峰值归一化，用于比较相位。',
      };
    }
    case 'ch03': {
      const m = ch03PolarizationMetrics(param, mode);
      return {
        readouts: [
          metric('轴比 $\\mathrm{AR}$', Number.isFinite(m.arDb) ? m.arDb.toFixed(1) : '\\infty', 'dB'),
          metric('方向性系数 $D$', m.directivityDbi.toFixed(1), 'dBi', 'gold'),
          metric('半功率波束宽', m.hpbwDeg.toFixed(1) + '^\\circ'),
        ],
        statusLine: m.polLabel + '。方向图取前半空间的余弦幂功率模型。',
      };
    }
    case 'ch04': {
      const { dLam, turns } = ch04Geometry(param);
      if (mode === 1) return {
        readouts: [metric('总单元数', '5'), metric('引向器间距', dLam.toFixed(3) + '\\lambda', '', 'gold'), metric('引向器数', '3')],
        statusLine: '八木天线沿引向器一侧辐射。方向图为示意，未求解互耦。',
      };
      if (mode === 2) return {
        readouts: [metric('螺旋匝数 $N$', String(turns)), metric('周长 $C$', '\\lambda', '', 'gold'), metric('螺距 $S$', '0.25\\lambda')],
        statusLine: '轴向模螺旋天线沿轴线辐射。波束形状为示意。',
      };
      const m = ch04WireMetrics(param, mode);
      return {
        readouts: [
          metric('全长 $L$', param.toFixed(2) + '\\lambda'),
          metric('辐射电阻', m.resistance === undefined ? '\\text{—}' : m.resistance.toFixed(1), m.resistance === undefined ? '' : '\\Omega', 'gold'),
          metric('方向性系数', m.gainDbi.toFixed(2), 'dBi'),
        ],
        statusLine: m.resistance === undefined ? '正弦电流模型的馈点电流为零，无法据此折算电阻。' : '细线正弦电流近似。曲面表示归一化场幅。',
      };
    }
    case 'ch06': {
      const m = ch06ApertureMetrics(param, mode);
      return {
        readouts: [
          metric('估算增益 $G$', m.gainDbi.toFixed(1), 'dBi', 'gold'),
          metric('半功率波束宽', m.hpbwDeg.toFixed(1) + '^\\circ'),
          metric('第一副瓣电平', m.sllDb.toFixed(1), 'dB'),
        ],
        statusLine: '分贝方向图的极角放大 $2.5$ 倍。口径效率取 $' + (m.etaA * 100).toFixed(0) + '\\,\\%$，波束宽度为估算值。',
      };
    }
    case 'ch07': {
      const m = ch07MicrostripMetrics(param, mode);
      return {
        readouts: [
          metric('贴片长 $L$', m.patchLengthMm.toFixed(1), 'mm', 'gold'),
          metric('贴片宽 $W$', m.patchWidthMm.toFixed(1), 'mm'),
          metric('有效介电常数', m.epsEff.toFixed(2)),
        ],
        statusLine: '谐振频率 $2.45\\,\\mathrm{GHz}$，基板厚 $1.6\\,\\mathrm{mm}$。分层间隙仅供观察。',
      };
    }
    case 'ch08': {
      const m = ch08XlMimoMetrics(param, mode);
      return {
        readouts: [
          metric('瑞利距离', m.rayleighM.toFixed(1), 'm'),
          metric('轴向距离', m.distM.toFixed(1), 'm', 'gold'),
          metric('轴上相位差', m.phaseErrorDeg.toFixed(1) + '^\\circ'),
        ],
        statusLine: '轴向距离压缩。口径 $0.55\\,\\mathrm{m}$，频率 $28\\,\\mathrm{GHz}$，颜色表示相位。',
      };
    }
    case 'ch09': {
      const m = ch09FresnelMetrics(param);
      return {
        readouts: [
          metric('区半径 $r_1$', m.r1M.toFixed(1), 'm'),
          metric('净空 $h$', (param * m.r1M).toFixed(1), 'm', 'gold'),
          metric('绕射损耗', m.lossDb.toFixed(1), 'dB'),
        ],
        statusLine: m.state + '。全程 $10\\,\\mathrm{km}$，频率 $2\\,\\mathrm{GHz}$，纵向放大。',
      };
    }
    case 'ch10': {
      const m = ch10AtmoMetrics(param, mode);
      return {
        readouts: [
          metric('频率 $f$', String(m.fGhz), 'GHz'),
          metric('比雨衰', m.gammaR.toFixed(3), 'dB/km'),
          metric('雨衰', m.rainAttenDb.toFixed(2), 'dB', 'gold'),
        ],
        statusLine: '只画圆极化波的一个电场分量。雨区斜程 $5.2\\,\\mathrm{km}$。波长仅作示意。',
      };
    }
    case 'ch11': {
      const m = ch11IonoMetrics(param, mode);
      return {
        readouts: [
          metric('工作频率 $f$', m.freqMhz.toFixed(2), 'MHz', 'gold'),
          metric('首跳距离', String(Math.round(m.skipKm)), 'km'),
          metric('临界仰角', m.maxRefractElevDeg.toFixed(1) + '^\\circ'),
        ],
        statusLine: '平地等效反射模型，纵向放大。临界频率 $' + m.fcMhz + '\\,\\mathrm{MHz}$，反射高度 $' + m.hmKm + '\\,\\mathrm{km}$。',
      };
    }
    case 'ch12': {
      const m = ch12ChannelMetrics(param, mode);
      return {
        readouts: [
          metric('最大频移', m.fdHz.toFixed(1), 'Hz'),
          metric('相干时间', m.coherenceMs.toFixed(1), 'ms'),
          metric('增益示例', m.snrGainDb.toFixed(1), 'dB', 'gold'),
        ],
        statusLine: '载频 $3.5\\,\\mathrm{GHz}$。反射增益与深衰落概率 $' + m.deepFadeProbPct + '\\,\\%$ 均为预设示例。',
      };
    }
  }
}
