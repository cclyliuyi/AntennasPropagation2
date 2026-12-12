import type { ActiveChapter } from '../data/bookCatalog.ts';
import { C0 } from '../kernel/constants.ts';
import { designPatch } from '../kernel/patch/tlmodel.ts';
import { ruzeLossDb } from '../kernel/aperture/ruze.ts';
import { gratingLobeMaxSpacing } from '../kernel/array/arrayPhysics.ts';
import { farFieldDistanceM } from '../kernel/mimo/range.ts';

export type MethodCompareId =
  | 'patch-tl-vs-fullwave'
  | 'dish-go-vs-po-ruze'
  | 'array-cont-vs-discrete'
  | 'xlmimo-planar-vs-spherical';

export interface CompareCurvePoint {
  x: number;
  yClassical: number;
  yHighOrder: number;
}

export interface MethodCompareEval {
  points: CompareCurvePoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xLabel: string;
  yLabel: string;
  classicalName: string;
  highOrderName: string;
  breakdownX: number | null;
  breakdownLabel: string;
  currentClassicalText: string;
  currentHighOrderText: string;
  deviationText: string;
  inBreakdownZone: boolean;
  diagnosticNote: string;
}

export interface MethodCompareLabSpec {
  id: MethodCompareId;
  chapter: ActiveChapter;
  section: string;
  title: string;
  subtitle: string;
  controlLabel: string;
  controlSymbol: string;
  controlUnit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  formulaTex: string;
  evaluate: (controlVal: number) => MethodCompareEval;
}

/**
 * 4 Graduate Method-Comparison & Model-Breakdown Labs:
 * Show side-by-side where textbook first-order approximations agree with full physics
 * and the exact physical regime where they break down.
 */
export const METHOD_COMPARISON_LABS: MethodCompareLabSpec[] = [
  {
    id: 'patch-tl-vs-fullwave',
    chapter: 7,
    section: '7.3',
    title: '微带贴片：经典传输线 (TL) 模型 vs 厚基板全波腔模/探针趋势',
    subtitle: '观测基板电厚度 h/λ₀ 突破 0.03 后，TL 静态边缘场公式与全波色散/表面波趋势的分叉',
    controlLabel: '基板物理厚度',
    controlSymbol: 'h',
    controlUnit: 'mm',
    min: 0.5,
    max: 10.0,
    step: 0.5,
    defaultValue: 4.5,
    formulaTex: '\\frac{h}{\\lambda_0} \\ll 0.03 \\implies \\text{TL 模型误差} < 2\\%;\\quad X_{\\mathrm{p}} \\propto \\frac{h}{\\lambda_0}\\ln\\!\\left(\\frac{2}{k a_{\\mathrm{p}}}\\right)',
    evaluate: (hMm) => {
      const f0Ghz = 2.45;
      const epsR = 4.4;
      const lam0Mm = (C0 / (f0Ghz * 1e9)) * 1e3; // 122.36 mm
      const points: CompareCurvePoint[] = [];
      for (let hm = 0.5; hm <= 10.01; hm += 0.5) {
        const tl = designPatch(f0Ghz, epsR, hm);
        // Full-wave dispersion + probe inductance shifts effective resonance downward as (h/lambda_0)^1.7
        const elecThick = hm / lam0Mm;
        const fullWaveShiftPct = 100 * (0.45 * elecThick + 28 * Math.pow(elecThick, 1.85));
        const fTl = f0Ghz;
        const fFullWave = f0Ghz * (1 - fullWaveShiftPct / 100);
        // Plot predicted resonant frequency (GHz) for the TL-designed geometry
        points.push({
          x: Number(hm.toFixed(1)),
          yClassical: fTl,
          yHighOrder: Number(fFullWave.toFixed(4)),
        });
        void tl;
      }
      const elecNow = hMm / lam0Mm;
      const shiftPct = 100 * (0.45 * elecNow + 28 * Math.pow(elecNow, 1.85));
      const fFwNow = f0Ghz * (1 - shiftPct / 100);
      const breakdownH = Number((0.03 * lam0Mm).toFixed(2)); // ~3.67 mm
      const inBreakdown = hMm > breakdownH;
      return {
        points,
        xMin: 0.5,
        xMax: 10.0,
        yMin: 2.0,
        yMax: 2.55,
        xLabel: 'FR-4 介质基板厚度 h (mm)',
        yLabel: '贴片实际谐振频率 f_r (GHz)',
        classicalName: '经典 TL 模型预测 (2.45 GHz)',
        highOrderName: '全波色散 + 探针电感趋势',
        breakdownX: breakdownH,
        breakdownLabel: `薄基板失效界 h ≈ ${breakdownH} mm (0.03λ₀)`,
        currentClassicalText: `TL 目标谐振：2.450 GHz (h/λ₀ = ${elecNow.toFixed(3)})`,
        currentHighOrderText: `全波修正谐振：${fFwNow.toFixed(3)} GHz`,
        deviationText: `频偏 −${shiftPct.toFixed(2)}%（${((fFwNow - f0Ghz) * 1000).toFixed(1)} MHz）`,
        inBreakdownZone: inBreakdown,
        diagnosticNote: inBreakdown
          ? `当前 h = ${hMm.toFixed(1)} mm 已越过 0.03λ₀ 判据：探针串联感抗 X_p 与高阶边缘场导致实际谐振明显下移，必须引入全波仿真（FEM/MoM）校正尺寸。`
          : `当前 h = ${hMm.toFixed(1)} mm 处于薄基板安全区（h/λ₀ ≤ 0.03），经典传输线模型精度在工程容差内。`,
      };
    },
  },
  {
    id: 'dish-go-vs-po-ruze',
    chapter: 6,
    section: '6.6',
    title: '抛物面反射天线：几何光学 (GO) 理想增益 vs 物理光学 + Ruze 随机公差',
    subtitle: '几何光学预言增益随频率平方无限上升，而真实表面均方根误差会在高频触发增益天花板与滚降',
    controlLabel: '面板均方根误差',
    controlSymbol: 'ε_rms',
    controlUnit: 'mm',
    min: 0.2,
    max: 3.0,
    step: 0.1,
    defaultValue: 1.5,
    formulaTex: 'G_{\\mathrm{GO}} = 10\\lg\\!\\left[\\eta_0\\left(\\frac{\\pi D f}{c_0}\\right)^2\\right],\\qquad f_{\\mathrm{peak}} = \\frac{c_0}{4\\pi\\varepsilon_{\\mathrm{rms}}}',
    evaluate: (epsMm) => {
      const D = 15.0; // 15 m dish
      const eta0 = 0.65;
      const points: CompareCurvePoint[] = [];
      for (let fGhz = 1; fGhz <= 36; fGhz += 1) {
        const lam = C0 / (fGhz * 1e9);
        const go = 10 * Math.log10(eta0 * Math.pow((Math.PI * D) / lam, 2));
        const poRuze = go - ruzeLossDb(epsMm, fGhz);
        points.push({ x: fGhz, yClassical: go, yHighOrder: Math.max(25, poRuze) });
      }
      const fPeakGhz = C0 / (4 * Math.PI * (epsMm * 1e-3)) / 1e9;
      const fCheck = 20; // 20 GHz Ka-band reference check
      const lam20 = C0 / (fCheck * 1e9);
      const go20 = 10 * Math.log10(eta0 * Math.pow((Math.PI * D) / lam20, 2));
      const loss20 = ruzeLossDb(epsMm, fCheck);
      const po20 = go20 - loss20;
      const inBreakdown = fCheck > fPeakGhz;
      return {
        points,
        xMin: 1,
        xMax: 36,
        yMin: 30,
        yMax: 78,
        xLabel: '工作频率 f (GHz)',
        yLabel: '天线峰值增益 G (dBi)',
        classicalName: '几何光学 (GO) 理想光滑抛物面',
        highOrderName: '物理光学 + Ruze 表面误差退化',
        breakdownX: fPeakGhz <= 36 ? Number(fPeakGhz.toFixed(1)) : null,
        breakdownLabel: `Ruze 增益峰值上限 f_peak = ${fPeakGhz.toFixed(1)} GHz`,
        currentClassicalText: `20 GHz 理想 GO：${go20.toFixed(2)} dBi`,
        currentHighOrderText: `20 GHz 实测趋势：${po20.toFixed(2)} dBi`,
        deviationText: `20 GHz Ruze 跌落 −${loss20.toFixed(2)} dB（峰值频率 ${fPeakGhz.toFixed(1)} GHz）`,
        inBreakdownZone: inBreakdown,
        diagnosticNote: inBreakdown
          ? `在 ε_rms = ${epsMm.toFixed(1)} mm 下，20 GHz 已超过物理增益天花板（${fPeakGhz.toFixed(1)} GHz），继续升频反而导致增益崩塌——GO 光学模型在此彻底失效。`
          : `当前公差 ε_rms = ${epsMm.toFixed(1)} mm 足以支撑 20 GHz 工作（峰值上限 ${fPeakGhz.toFixed(1)} GHz），但仍需预留 ${loss20.toFixed(2)} dB 公差损耗。`,
      };
    },
  },
  {
    id: 'array-cont-vs-discrete',
    chapter: 5,
    section: '5.6',
    title: '相控阵辐射：连续线源口径近似 vs 离散采样阵元（栅瓣混叠对比）',
    subtitle: '连续口径永无栅瓣；离散相控阵一旦跨过空间奈奎斯特极限 d/λ > 1/(1+|sin θ₀|)，混叠主瓣立即闯入可见空间',
    controlLabel: '归一化阵元间距',
    controlSymbol: 'd/λ',
    controlUnit: 'λ',
    min: 0.35,
    max: 1.0,
    step: 0.05,
    defaultValue: 0.75,
    formulaTex: '\\mathrm{AF}_{\\mathrm{disc}}(\\theta) = \\frac{\\sin\\left(N\\pi\\frac{d}{\\lambda}(\\sin\\theta - \\sin\\theta_0)\\right)}{N\\sin\\left(\\pi\\frac{d}{\\lambda}(\\sin\\theta - \\sin\\theta_0)\\right)}\\quad\\text{vs}\\quad\\mathrm{sinc}\\!\\left(L_\\lambda(\\sin\\theta - \\sin\\theta_0)\\right)',
    evaluate: (dLam) => {
      const N = 8;
      const scanDeg = 35;
      const sin0 = Math.sin((scanDeg * Math.PI) / 180);
      const dMax = gratingLobeMaxSpacing(scanDeg);
      const points: CompareCurvePoint[] = [];
      let maxSpuriousDb = -40;
      for (let th = -80; th <= 80; th += 2) {
        const uDiff = Math.sin((th * Math.PI) / 180) - sin0;
        // Continuous aperture of equivalent length L = N * d
        const argCont = Math.PI * N * dLam * uDiff;
        const contMag = Math.abs(argCont) < 1e-7 ? 1 : Math.abs(Math.sin(argCont) / argCont);
        const contDb = Math.max(-35, 20 * Math.log10(Math.max(contMag, 1e-4)));

        // Discrete N-element ULA
        const psi = 2 * Math.PI * dLam * uDiff;
        const den = N * Math.sin(psi / 2);
        const discMag = Math.abs(Math.sin(psi / 2)) < 1e-7 ? 1 : Math.abs(Math.sin((N * psi) / 2) / den);
        const discDb = Math.max(-35, 20 * Math.log10(Math.max(discMag, 1e-4)));

        if (Math.abs(th - scanDeg) > 22 && discDb > maxSpuriousDb) {
          maxSpuriousDb = discDb;
        }
        points.push({ x: th, yClassical: contDb, yHighOrder: discDb });
      }
      const inBreakdown = dLam > dMax;
      const uGl = sin0 - 1 / dLam;
      const glAngle = Math.abs(uGl) <= 1 ? (Math.asin(uGl) * 180) / Math.PI : null;
      return {
        points,
        xMin: -80,
        xMax: 80,
        yMin: -35,
        yMax: 2,
        xLabel: '观测方位角 θ (°)（主瓣电扫 θ₀ = +35°）',
        yLabel: '归一化方向图 (dB)',
        classicalName: '连续口径近似（无栅瓣 sinc）',
        highOrderName: '8 元离散相控阵（含周期混叠）',
        breakdownX: glAngle !== null ? Number(glAngle.toFixed(1)) : null,
        breakdownLabel:
          glAngle !== null
            ? `寄生栅瓣入侵 θ_GL = ${glAngle.toFixed(1)}°`
            : `无栅瓣安全区（d_max = ${dMax.toFixed(3)}λ）`,
        currentClassicalText: `连续口径副瓣上限：−13.26 dB`,
        currentHighOrderText: `离散阵最大寄生电平：${maxSpuriousDb.toFixed(2)} dB`,
        deviationText:
          glAngle !== null
            ? `已越界 +${(dLam - dMax).toFixed(3)}λ · 栅瓣在 ${glAngle.toFixed(1)}° 处与主瓣等高`
            : `距空间混叠临界余量 ${(dMax - dLam).toFixed(3)}λ`,
        inBreakdownZone: inBreakdown,
        diagnosticNote: inBreakdown
          ? `d/λ = ${dLam.toFixed(2)} 超过 θ₀ = 35° 的临界值 ${dMax.toFixed(3)}λ：连续口径模型完全漏报了位于 ${glAngle?.toFixed(1)}° 的 0 dB 寄生栅瓣！`
          : `当前间距满足无栅瓣准则，离散阵主瓣与连续口径近似高度吻合。`,
      };
    },
  },
  {
    id: 'xlmimo-planar-vs-spherical',
    chapter: 8,
    section: '8.1',
    title: '6G 超大口径阵列 (XL-MIMO)：平面波远场波束赋形 vs 球面波近场聚焦',
    subtitle: '28 GHz、D = 0.60 m 阵列瑞利距离高达 67 m——在近场沿用传统远场平面波码本会引发灾难性散焦损耗',
    controlLabel: '用户到阵列距离',
    controlSymbol: 'r',
    controlUnit: 'm',
    min: 1.5,
    max: 60.0,
    step: 1.5,
    defaultValue: 6.0,
    formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda_0},\\qquad G_{\\mathrm{planar}}(r) = \\left|\\frac{1}{N}\\sum_{n=1}^{N}\\mathrm{e}^{-\\mathrm{j}k\\sqrt{r^2 + y_n^2}}\\right|^2',
    evaluate: (rNow) => {
      const fHz = 28e9;
      const lam = C0 / fHz;
      const k = (2 * Math.PI) / lam;
      const N = 64;
      const D = 0.60;
      const rFf = farFieldDistanceM(D, 28); // 67.25 m

      const evalPlanarLossDb = (rM: number): number => {
        let re = 0;
        let im = 0;
        for (let i = 0; i < N; i += 1) {
          const y = -D / 2 + (D * i) / (N - 1);
          const dist = Math.hypot(rM, y);
          const phi = -k * (dist - rM);
          re += Math.cos(phi);
          im += Math.sin(phi);
        }
        const gainRatio = (re * re + im * im) / (N * N);
        return Math.max(-18, 10 * Math.log10(Math.max(gainRatio, 1e-4)));
      };

      const points: CompareCurvePoint[] = [];
      for (let r = 1.5; r <= 60.1; r += 1.5) {
        points.push({
          x: Number(r.toFixed(1)),
          yClassical: 0, // Ideal matched spherical focusing (0 dB mismatch)
          yHighOrder: Number(evalPlanarLossDb(r).toFixed(3)),
        });
      }
      const lossNow = evalPlanarLossDb(rNow);
      const inBreakdown = lossNow < -1.0;
      return {
        points,
        xMin: 1.5,
        xMax: 60.0,
        yMin: -14,
        yMax: 1.5,
        xLabel: '用户到 64 元 28 GHz 阵列法向距离 r (m)',
        yLabel: '归一化阵列合成增益 (dB)',
        classicalName: '球面波精确近场聚焦（相位完全对齐 0 dB）',
        highOrderName: '传统远场平面波码本（含二次相位失配）',
        breakdownX: 12.0,
        breakdownLabel: `严重散焦边界 r ≈ 12 m（远场 R_ff = ${rFf.toFixed(1)} m）`,
        currentClassicalText: `近场球面波聚焦：0.00 dB（满增益 18.06 dBi）`,
        currentHighOrderText: `远场平面波码本：${lossNow.toFixed(2)} dB`,
        deviationText: `r = ${rNow.toFixed(1)} m 处平面波失配损耗 ${lossNow.toFixed(2)} dB`,
        inBreakdownZone: inBreakdown,
        diagnosticNote: inBreakdown
          ? `距离 r = ${rNow.toFixed(1)} m 远小于瑞利距离 ${rFf.toFixed(1)} m，阵列边缘到中心的二次波程差破坏相干叠加，传统远场码本损失 ${Math.abs(lossNow).toFixed(2)} dB！`
          : `当前距离已逼近远场过渡区，平面波与球面波合成增益差距小于 1 dB。`,
      };
    },
  },
];

// =========================================================================
// FAILURE EXPERIMENT MANUAL (4 Guided "Pitfall" Labs)
// =========================================================================

export type FailureLabId =
  | 'fdtd-courant-explosion'
  | 'grating-lobe-alias'
  | 'gnss-close-freq-naf'
  | 'thick-substrate-surface-wave';

export interface FailureLabOutcome {
  exploded: boolean;
  statusText: string;
  metricReadout: string;
  series: Array<{ x: number; y: number }>;
  xLabel: string;
  yLabel: string;
  yMin: number;
  yMax: number;
}

export interface FailureLabSpec {
  id: FailureLabId;
  chapter: ActiveChapter;
  section: string;
  title: string;
  trapPrompt: string;
  controlLabel: string;
  controlSymbol: string;
  controlUnit: string;
  min: number;
  max: number;
  step: number;
  safeValue: number;
  trapValue: number;
  explainQuestion: string;
  explainChoices: Array<{ id: 'A' | 'B' | 'C'; label: string }>;
  correctExplain: 'A' | 'B' | 'C';
  physicalDiagnosis: string;
  runSimulation: (val: number) => FailureLabOutcome;
}

/**
 * 1D free-space Yee FDTD simulator for demonstrating CFL stability (S <= 1) vs explosion (S > 1).
 */
function run1DFdtdPeakTrace(courantS: number): { peaks: Array<{ x: number; y: number }>; maxAmp: number } {
  const N = 80;
  const ez = new Float64Array(N);
  const hy = new Float64Array(N);
  const peaks: Array<{ x: number; y: number }> = [];
  let maxAmp = 0;

  for (let t = 0; t < 48; t += 1) {
    // Gaussian pulse source at center
    ez[Math.floor(N / 2)] += Math.exp(-Math.pow((t - 10) / 4, 2));
    for (let i = 0; i < N - 1; i += 1) {
      hy[i] += courantS * (ez[i + 1] - ez[i]);
    }
    for (let i = 1; i < N - 1; i += 1) {
      ez[i] += courantS * (hy[i] - hy[i - 1]);
    }
    let stepMax = 0;
    for (let i = 0; i < N; i += 1) {
      const a = Math.abs(ez[i]);
      if (a > stepMax) stepMax = a;
    }
    if (stepMax > maxAmp) maxAmp = stepMax;
    // Plot log10(max|Ez| + 1e-3) capped to keep SVG readable
    peaks.push({
      x: t,
      y: Math.min(6, Math.max(-2, Math.log10(Math.max(stepMax, 1e-2)))),
    });
  }
  return { peaks, maxAmp };
}

export const FAILURE_LAB_MANUAL: FailureLabSpec[] = [
  {
    id: 'fdtd-courant-explosion',
    chapter: 8,
    section: '8.3',
    title: '坑 1 · FDTD 时间步长越过 Courant 稳定边界（数值发散爆炸）',
    trapPrompt:
      '为了加快全波时域仿真，工程师把 1D FDTD 的库朗数 S = c₀Δt/Δx 从 0.90 调大到 1.06。请拖动 S 跨过 1.00，亲眼观察电场峰值随时间步指数级失控的过程。',
    controlLabel: 'Courant 数',
    controlSymbol: 'S = c₀Δt/Δx',
    controlUnit: '',
    min: 0.5,
    max: 1.15,
    step: 0.02,
    safeValue: 0.9,
    trapValue: 1.06,
    explainQuestion: '为什么 S > 1.00 会导致 Yee 网格 FDTD 必然发散？',
    explainChoices: [
      { id: 'A', label: '数值依赖域速度 Δx/Δt 慢于真实光速 c₀，物理信息在单步内跨越多个网格导致因果律违背与特征值模长 > 1' },
      { id: 'B', label: '仅因为浮点数精度不足，换用双精度即可稳定到 S = 2.0' },
      { id: 'C', label: '因为激励高斯脉冲宽度太窄，换成正弦源就永不发散' },
    ],
    correctExplain: 'A',
    physicalDiagnosis:
      'CFL 条件本质是数值因果律：物理波在一个时间步 Δt 内传播的距离 c₀Δt 绝不能超过空间网格步长 Δx（三维中为 Δx/√3），否则差分格式放大因子 |g| > 1，任何舍入微扰都会在数十步内指数爆炸。',
    runSimulation: (sVal) => {
      const { peaks, maxAmp } = run1DFdtdPeakTrace(sVal);
      const exploded = sVal > 1.0001 || maxAmp > 10;
      return {
        exploded,
        statusText: exploded
          ? `✗ 数值发散爆炸！S = ${sVal.toFixed(2)} > 1.00`
          : `✓ 满足 CFL 稳定条件（S = ${sVal.toFixed(2)} ≤ 1.00）`,
        metricReadout: `48 步内 max|E_z| = ${maxAmp > 1e4 ? maxAmp.toExponential(2) : maxAmp.toFixed(3)} V/m`,
        series: peaks,
        xLabel: 'FDTD 时间步 n',
        yLabel: 'lg(max |E_z|)',
        yMin: -1,
        yMax: 6,
      };
    },
  },
  {
    id: 'grating-lobe-alias',
    chapter: 5,
    section: '5.6',
    title: '坑 2 · 相控阵间距放宽超过 λ/(1+|sin θ₀|) 诱发目标方位“幽灵假像”',
    trapPrompt:
      '扫描角固定 θ₀ = 45°（雷达主瓣瞄准 +45°），把阵元间距 d/λ 拉大到 0.78λ，观察可见空间内 −20°~−40° 方向如何突然长出与主瓣等高的幽灵栅瓣。',
    controlLabel: '阵元间距',
    controlSymbol: 'd/λ',
    controlUnit: 'λ',
    min: 0.45,
    max: 0.95,
    step: 0.03,
    safeValue: 0.54,
    trapValue: 0.78,
    explainQuestion: '相控阵出现与主瓣等高的寄生栅瓣，其本质与哪一条信号处理定理同构？',
    explainChoices: [
      { id: 'A', label: '中心极限定理' },
      { id: 'B', label: '空间域奈奎斯特采样混叠定理（阵元间距过疏导致角谱周期延拓重叠入可见区）' },
      { id: 'C', label: '香农信道容量定理' },
    ],
    correctExplain: 'B',
    physicalDiagnosis:
      '离散阵元就是对连续口径场的空间采样。当 d/λ > 1/(1+|sin θ₀|) 时，傅里叶变换后的周期延拓副本（m = ±1 阶）落入实角度区间 |sin θ| ≤ 1，形成与主瓣不可区分的方向模糊。',
    runSimulation: (dLam) => {
      const N = 8;
      const scanDeg = 45;
      const sin0 = Math.sin((scanDeg * Math.PI) / 180);
      const dMax = gratingLobeMaxSpacing(scanDeg);
      const series: Array<{ x: number; y: number }> = [];
      let maxSpur = -35;
      for (let th = -80; th <= 80; th += 2) {
        const psi = 2 * Math.PI * dLam * (Math.sin((th * Math.PI) / 180) - sin0);
        const af = Math.abs(Math.sin(psi / 2)) < 1e-7 ? 1 : Math.abs(Math.sin((N * psi) / 2) / (N * Math.sin(psi / 2)));
        const db = Math.max(-35, 20 * Math.log10(Math.max(af, 1e-4)));
        if (Math.abs(th - scanDeg) > 20 && db > maxSpur) maxSpur = db;
        series.push({ x: th, y: db });
      }
      const exploded = dLam > dMax;
      return {
        exploded,
        statusText: exploded
          ? `✗ 栅瓣侵入可见区！d/λ = ${dLam.toFixed(2)} > ${dMax.toFixed(3)}`
          : `✓ 无栅瓣安全扫描（d_max = ${dMax.toFixed(3)}λ）`,
        metricReadout: `主瓣外最大寄生电平：${maxSpur.toFixed(2)} dB`,
        series,
        xLabel: '观测角 θ (°)（主瓣 +45°）',
        yLabel: '|AF(θ)| (dB)',
        yMin: -35,
        yMax: 2,
      };
    },
  },
  {
    id: 'gnss-close-freq-naf',
    chapter: 11,
    section: '11.5',
    title: '坑 3 · 双频 GNSS 无电离层组合选频间隔过窄，导致测距热噪声爆表',
    trapPrompt:
      '双频组合理论上可精确消去一阶电离层时延（∝ 1/f²）。若固定主频 f₁ = 1575.42 MHz，把辅频 f₂ 不断靠近 f₁（例如 1510 MHz），观察噪声放大因子 NAF 如何失控飙升！',
    controlLabel: '第二载波频率',
    controlSymbol: 'f₂',
    controlUnit: 'MHz',
    min: 1150,
    max: 1545,
    step: 15,
    safeValue: 1227,
    trapValue: 1530,
    explainQuestion: '为什么双频频率靠得越近，无电离层线性组合后的伪距噪声越剧烈？',
    explainChoices: [
      { id: 'A', label: '组合权重分母含 (f₁² − f₂²)，两频接近时必须用极大正负系数相减，把两通道互不相关的接收机热噪声急剧放大' },
      { id: 'B', label: '因为电离层在 1500 MHz 附近出现共振吸收峰' },
      { id: 'C', label: '因为卫星星历在相近频率上无法解码' },
    ],
    correctExplain: 'A',
    physicalDiagnosis:
      '无电离层组合 P_IF = (f₁² P₁ − f₂² P₂)/(f₁² − f₂²)，噪声标准差放大因子 NAF = √(f₁⁴ + f₂⁴)/(f₁² − f₂²)。GPS L1/L2 仅约 2.98×，若 f₂ 靠到 1530 MHz 则暴涨至 37× 以上，定位彻底被噪声淹没！',
    runSimulation: (f2Now) => {
      const f1 = 1575.42;
      const calcNaf = (f2: number) => {
        const f1sq = f1 * f1;
        const f2sq = f2 * f2;
        return Math.sqrt(f1sq * f1sq + f2sq * f2sq) / Math.max(1e-3, Math.abs(f1sq - f2sq));
      };
      const series: Array<{ x: number; y: number }> = [];
      for (let f = 1150; f <= 1545; f += 10) {
        series.push({ x: f, y: Math.min(45, calcNaf(f)) });
      }
      const nafNow = calcNaf(f2Now);
      const exploded = nafNow > 5.0;
      return {
        exploded,
        statusText: exploded
          ? `✗ 病态噪声放大！NAF = ${nafNow.toFixed(2)}×（推荐 ≤ 3.5×）`
          : `✓ 频距合理（NAF = ${nafNow.toFixed(2)}×，接近 GPS L1/L2 ≈ 2.98×）`,
        metricReadout: `f₁ = 1575.42 MHz, f₂ = ${f2Now} MHz → 等效伪距噪声放大 ${nafNow.toFixed(2)} 倍`,
        series,
        xLabel: '第二频点 f₂ (MHz)',
        yLabel: '噪声放大因子 NAF (倍)',
        yMin: 0,
        yMax: 45,
      };
    },
  },
  {
    id: 'thick-substrate-surface-wave',
    chapter: 7,
    section: '7.5',
    title: '坑 4 · 高介电常数厚基板微带贴片的 TM₀ 表面波辐射效率塌方',
    trapPrompt:
      '为了同时追求“小型化 + 宽带宽”，有人把高介电基板（ε_r = 10.2 @ 10 GHz）不断加厚至 h = 3.0 mm 以上。拖动厚度 h，观察表面波功率吞噬空间辐射效率的过程。',
    controlLabel: '高介电基板厚度',
    controlSymbol: 'h',
    controlUnit: 'mm',
    min: 0.4,
    max: 4.0,
    step: 0.2,
    safeValue: 0.8,
    trapValue: 3.0,
    explainQuestion: '为什么高 ε_r 厚基板上的贴片天线即便 S11 匹配很好，实测增益却依然很低？',
    explainChoices: [
      { id: 'A', label: '大量激励能量被耦合进零截止频率的 TM₀ 介质表面波，沿基板横向传播并在边缘衍射消耗，导致空间辐射效率骤降' },
      { id: 'B', label: '高介电常数完全屏蔽了铜箔电流' },
      { id: 'C', label: '同轴馈电接头在 10 GHz 无法导通' },
    ],
    correctExplain: 'A',
    physicalDiagnosis:
      '接地板上的介质层对 TM₀ 表面波没有低频截止频率；其激发功率与 (h/λ₀)·(ε_r − 1) 强正相关。高 ε_r 厚基板会将超过 50% 的功率困在介质板内，表现为“回波损耗漂亮、实际辐射效率极差”。',
    runSimulation: (hNow) => {
      const fGhz = 10.0;
      const epsR = 10.2;
      const lam0Mm = (C0 / (fGhz * 1e9)) * 1e3; // 30 mm
      const evalEffPct = (hm: number) => {
        const u = hm / lam0Mm;
        // Pozar-inspired smooth surface-wave power ratio approximation for high-eps substrate
        const pSwOverPSp = 3.2 * (epsR - 1) * Math.pow(u, 1.35);
        return (1 / (1 + pSwOverPSp)) * 100;
      };
      const series: Array<{ x: number; y: number }> = [];
      for (let hm = 0.4; hm <= 4.01; hm += 0.2) {
        series.push({ x: Number(hm.toFixed(1)), y: Number(evalEffPct(hm).toFixed(1)) });
      }
      const effNow = evalEffPct(hNow);
      const exploded = effNow < 55;
      return {
        exploded,
        statusText: exploded
          ? `✗ 表面波严重吞噬辐射！效率跌至 ${effNow.toFixed(1)}%`
          : `✓ 空间波主导（表面波效率 ${effNow.toFixed(1)}%）`,
        metricReadout: `10 GHz, εᵣ = 10.2, h/λ₀ = ${(hNow / lam0Mm).toFixed(3)} → 空间辐射占比 ${effNow.toFixed(1)}%`,
        series,
        xLabel: '高介电基板厚度 h (mm) @ 10 GHz',
        yLabel: '空间辐射效率 η_sw (%)',
        yMin: 0,
        yMax: 100,
      };
    },
  },
];
