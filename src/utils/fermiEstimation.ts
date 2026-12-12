import type { ActiveChapter } from '../data/bookCatalog.ts';
import { C0 } from '../kernel/constants.ts';
import { fsplDb } from '../kernel/metrics/budget.ts';
import { chuQmin } from '../kernel/wire/chu.ts';
import { designPatch } from '../kernel/patch/tlmodel.ts';
import { farFieldDistanceM } from '../kernel/mimo/range.ts';
import { fresnelRadiusM } from '../kernel/propGround/fresnelzone.ts';
import { specificRain } from '../kernel/propAtmo/rain.ts';
import { plasmaFreqMhz } from '../kernel/propIono/plasma.ts';

export type FermiScaleMode = 'linear' | 'db';

export type FermiGradeTier = 'bullseye' | 'order-ok' | 'off-order';

export interface FermiChallenge {
  id: string;
  chapter: ActiveChapter;
  section: string;
  title: string;
  prompt: string;
  unit: string;
  scaleMode: FermiScaleMode;
  placeholder: string;
  hintFormulaTex: string;
  mentalSteps: string[];
  computeExact: () => number;
}

export interface FermiEvaluation {
  exactValue: number;
  userValue: number;
  tier: FermiGradeTier;
  tierLabel: string;
  errorSummary: string;
}

/**
 * 8 Classic Order-of-Magnitude ("Fermi Estimation") RF, Antenna & Propagation Challenges
 * Every ground truth is computed dynamically from CODATA constants & textbook kernels.
 */
export const FERMI_CHALLENGES: FermiChallenge[] = [
  {
    id: 'FERMI-01',
    chapter: 3,
    section: '3.6',
    title: '同步卫星 Ka 频段（20 GHz）下行自由空间损耗',
    prompt:
      '地球静止轨道卫星距地面约 d = 36 000 km，工作在 20 GHz。不动笔细算，请直接估算自由空间路径损耗 FSPL 大约是多少 dB？',
    unit: 'dB',
    scaleMode: 'db',
    placeholder: '例如 205',
    hintFormulaTex: '\\mathrm{FSPL} = 32.45 + 20\\lg f_{\\mathrm{MHz}} + 20\\lg d_{\\mathrm{km}}',
    mentalSteps: [
      '20 GHz = 2×10⁴ MHz → 20 lg(20 000) ≈ 20 × 4.3 = 86 dB',
      '36 000 km ≈ 3.6×10⁴ km → 20 lg(36 000) ≈ 20 × 4.56 = 91.1 dB',
      '相加再加常数 32.45 dB：32.5 + 86 + 91.1 ≈ 209.6 dB（约 210 dB 级！）',
    ],
    computeExact: () => fsplDb(20e9, 36_000_000),
  },
  {
    id: 'FERMI-02',
    chapter: 6,
    section: '6.5',
    title: 'FAST 300 m 有效口径在 1.42 GHz（氢谱线）的波束宽度',
    prompt:
      '“中国天眼”FAST 瞬时照明有效口径 D = 300 m，观测 1.42 GHz 中性氢谱线（λ ≈ 21 cm）。请心算它的主瓣半功率波束宽度（HPBW ≈ 1.22 λ/D 换算为角分 arcmin）大约是多少角分？',
    unit: '角分 (′)',
    scaleMode: 'linear',
    placeholder: '例如 3.0',
    hintFormulaTex: '\\mathrm{HPBW} \\approx 1.22\\frac{\\lambda}{D}\\ \\mathrm{rad} \\times \\frac{180\\times 60}{\\pi}',
    mentalSteps: [
      '1.42 GHz 波长 λ = c₀/f ≈ 0.211 m',
      '角宽度 1.22 × 0.211 / 300 ≈ 8.6 × 10⁻⁴ rad ≈ 0.049°',
      '乘以 60 换算为角分：0.049 × 60 ≈ 2.95′（不到满月直径 30′ 的十分之一！）',
    ],
    computeExact: () => {
      const lam = C0 / 1.42e9;
      return (1.22 * lam / 300) * (180 / Math.PI) * 60;
    },
  },
  {
    id: 'FERMI-03',
    chapter: 3,
    section: '3.2',
    title: '手机满功率发射（23 dBm）在 1 米处的功率密度',
    prompt:
      '一部 5G 手机以典型最大功率 23 dBm（0.2 W）经全向天线（G = 0 dBi）辐射，请估算距手机 r = 1 m 处自由空间的电磁波功率密度 S 大约是多少 mW/m²？',
    unit: 'mW/m²',
    scaleMode: 'linear',
    placeholder: '例如 16',
    hintFormulaTex: 'S = \\frac{P_{\\mathrm{t}} G_{\\mathrm{t}}}{4\\pi r^2}',
    mentalSteps: [
      '23 dBm 对应发射功率 P_t = 10^{(23-30)/10} ≈ 0.200 W = 200 mW',
      '半径 1 m 的球面积 4πr² ≈ 12.57 m²',
      '功率密度 S ≈ 200 / 12.57 ≈ 15.9 mW/m²（远低于国标公众暴露限值 400 mW/m²）',
    ],
    computeExact: () => (200 / (4 * Math.PI * 1 * 1)),
  },
  {
    id: 'FERMI-04',
    chapter: 7,
    section: '7.1',
    title: '2.45 GHz FR-4 基板微带贴片谐振长度',
    prompt:
      'Wi-Fi 2.45 GHz 常用 FR-4 基板（ε_r = 4.4，厚 1.6 mm）制作矩形微带贴片天线。不查表，请心算贴片物理谐振长度 L 大约是多少毫米？',
    unit: 'mm',
    scaleMode: 'linear',
    placeholder: '例如 30',
    hintFormulaTex: 'L \\approx \\frac{\\lambda_0}{2\\sqrt{\\varepsilon_{\\mathrm{eff}}}} - 2\\Delta L',
    mentalSteps: [
      '2.45 GHz 自由空间半波长 λ₀/2 ≈ 61.2 mm',
      '有效介电常数略小于 4.4（约 4.08），√ε_eff ≈ 2.02 → 约 30.3 mm',
      '扣除两端边缘场等效伸长 2ΔL ≈ 1.5 mm → 最终物理长度约 28.8 mm',
    ],
    computeExact: () => designPatch(2.45, 4.4, 1.6).LMm,
  },
  {
    id: 'FERMI-05',
    chapter: 4,
    section: '4.7',
    title: '超紧凑电小天线（ka = 0.1）的 Chu 极限品质因数',
    prompt:
      '若把一颗传感器天线塞进半径仅 a ≈ λ/63（即电尺寸 ka = 0.10）的极小空间内，其单模无耗 Chu 极限最小品质因数 Q_min 大约在什么量级？',
    unit: '（无量纲）',
    scaleMode: 'linear',
    placeholder: '例如 1000',
    hintFormulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}',
    mentalSteps: [
      'ka = 0.1 = 10⁻¹，立方项 1/(ka)³ = 10³ = 1000',
      '一次项 1/(ka) = 10',
      '合计 Q_min = 1010，意味着无耗相对带宽被铁律锁死在 ~0.1% 级',
    ],
    computeExact: () => chuQmin(0.1),
  },
  {
    id: 'FERMI-06',
    chapter: 8,
    section: '8.1',
    title: '28 GHz 毫米波 0.5 m 口径阵列的远场瑞利距离',
    prompt:
      '一块物理口径 D = 0.50 m 的 28 GHz 毫米波相控阵，在微波暗室中做远场方向图测试至少需要多大静区距离 R_ff = 2D²/λ？',
    unit: 'm',
    scaleMode: 'linear',
    placeholder: '例如 45',
    hintFormulaTex: 'R_{\\mathrm{ff}} = \\frac{2 D^2}{\\lambda_0}',
    mentalSteps: [
      '28 GHz 波长 λ₀ ≈ 3×10⁸ / (2.8×10¹⁰) ≈ 0.0107 m（约 1 cm）',
      '2D² = 2 × 0.25 = 0.50 m²',
      'R_ff ≈ 0.50 / 0.0107 ≈ 46.7 m（所以毫米波大口径必须用紧缩场或近远场变换！）',
    ],
    computeExact: () => farFieldDistanceM(0.5, 28),
  },
  {
    id: 'FERMI-07',
    chapter: 9,
    section: '9.6',
    title: '20 km 6 GHz 视距微波链路的中点第一菲涅耳半径',
    prompt:
      '两座相距 20 km 的 6 GHz（λ = 5 cm）微波接力塔，链路正中点（d₁ = d₂ = 10 km）处第一菲涅耳椭球半径 r₁ 大约是多少米？',
    unit: 'm',
    scaleMode: 'linear',
    placeholder: '例如 16',
    hintFormulaTex: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}} = \\frac{1}{2}\\sqrt{\\lambda d}',
    mentalSteps: [
      '6 GHz 波长 λ = 0.05 m，总距 d = 20 000 m',
      '乘积 λd = 0.05 × 20 000 = 1000 m² → √1000 ≈ 31.6 m',
      '除以 2 得到中点半径 r₁ ≈ 15.8 m（只需保留 0.6r₁ ≈ 9.5 m 即可基本无绕射损耗）',
    ],
    computeExact: () => fresnelRadiusM(1, C0 / 6e9, 10_000, 10_000),
  },
  {
    id: 'FERMI-08',
    chapter: 11,
    section: '11.3',
    title: '2000 km 短波单跳 F2 层（f_c = 8 MHz）等效 MUF',
    prompt:
      '白天 F2 层虚高约 h′ = 300 km、临界频率 f_c = 8.0 MHz（对应电子密度约 7.94×10¹¹ m⁻³），欲进行 d = 2000 km 平面近似单跳短波通信，估算最高可用频率 MUF = f_c sec φ₀ 大约是多少 MHz？',
    unit: 'MHz',
    scaleMode: 'linear',
    placeholder: '例如 28',
    hintFormulaTex: '\\mathrm{MUF} = f_{\\mathrm{c}} \\sec\\varphi_0 = f_{\\mathrm{c}} \\sqrt{1 + \\left(\\frac{d}{2 h\'}\\right)^2}',
    mentalSteps: [
      '半跨距 d/2 = 1000 km，虚高 h′ = 300 km → 比值 tan φ₀ = 10/3 ≈ 3.33',
      'sec φ₀ = √(1 + 3.33²) ≈ √12.11 ≈ 3.48',
      'MUF ≈ 8.0 × 3.48 ≈ 27.8 MHz（刚好落在 10 米短波/28 MHz 业余电台波段！）',
    ],
    computeExact: () => {
      const fc = plasmaFreqMhz(7.9378e11); // ≈ 8.00 MHz
      const ratio = 1000 / 300;
      return fc * Math.sqrt(1 + ratio * ratio);
    },
  },
];

// Keep specificRain imported & used in a quick sanity helper if needed, or add a 9th rain Fermi challenge!
export const FERMI_RAIN_BONUS: FermiChallenge = {
  id: 'FERMI-09',
  chapter: 10,
  section: '10.3',
  title: '暴雨（50 mm/h）在 28 GHz 毫米波上的每公里比衰减',
  prompt:
    '28 GHz 毫米波回传链路遭遇 50 mm/h 暴雨（水平极化），请估算每公里比雨衰 γ_R 大约是多少 dB/km？',
  unit: 'dB/km',
  scaleMode: 'linear',
  placeholder: '例如 8',
  hintFormulaTex: '\\gamma_R = k_H R^{\\alpha_H}\\quad (\\text{ITU-R P.838-3})',
  mentalSteps: [
    '30 GHz 附近每 10 mm/h 降雨大约带来 ~2 dB/km 级衰减',
    '50 mm/h 暴雨按近线性指数 α ≈ 0.97 放大约 5 倍 → 约 8–10 dB/km',
    '这就是 28 GHz 城域毫米波单跳距离通常限制在 1–2 km 以内的核心原因',
  ],
  computeExact: () => specificRain(28, 50, 'H'),
};

export const ALL_FERMI_CHALLENGES: FermiChallenge[] = [
  ...FERMI_CHALLENGES,
  FERMI_RAIN_BONUS,
];

/**
 * Evaluate a student's order-of-magnitude Fermi estimate against the exact kernel truth.
 */
export function evaluateFermiEstimate(
  challenge: FermiChallenge,
  userValue: number,
): FermiEvaluation {
  const exactValue = challenge.computeExact();

  if (challenge.scaleMode === 'db') {
    const absDiff = Math.abs(userValue - exactValue);
    let tier: FermiGradeTier;
    let tierLabel: string;
    if (absDiff <= 3.0) {
      tier = 'bullseye';
      tierLabel = '精准命中（±3 dB 内）';
    } else if (absDiff <= 10.0) {
      tier = 'order-ok';
      tierLabel = '量级准确（±10 dB 内）';
    } else {
      tier = 'off-order';
      tierLabel = '量级偏离（>10 dB）';
    }
    const sign = userValue >= exactValue ? '+' : '−';
    return {
      exactValue,
      userValue,
      tier,
      tierLabel,
      errorSummary: `偏差 ${sign}${absDiff.toFixed(2)} dB`,
    };
  }

  // Linear scale: judge by multiplicative ratio / relative error
  const safeExact = Math.max(Math.abs(exactValue), 1e-12);
  const relErrPct = (Math.abs(userValue - exactValue) / safeExact) * 100;
  const ratio = userValue > 0 ? Math.max(userValue / safeExact, safeExact / userValue) : Infinity;

  let tier: FermiGradeTier;
  let tierLabel: string;
  if (relErrPct <= 25) {
    tier = 'bullseye';
    tierLabel = '工程精准（误差 ≤ 25%）';
  } else if (ratio <= 2.2) {
    tier = 'order-ok';
    tierLabel = '量级靠谱（2 倍以内）';
  } else {
    tier = 'off-order';
    tierLabel = '量级偏离（超过 2 倍）';
  }

  return {
    exactValue,
    userValue,
    tier,
    tierLabel,
    errorSummary:
      Number.isFinite(ratio)
        ? `相对误差 ${relErrPct.toFixed(1)}%（比值 ${ratio.toFixed(2)}×）`
        : '请输入正实数估算值',
  };
}
