import type { ActiveChapter } from '../data/bookCatalog.ts';
import { C0 } from '../kernel/constants.ts';
import { hertzComplexPower } from '../kernel/hertz.ts';
import { effectiveAperture } from '../kernel/metrics/aperture.ts';
import { fsplDb } from '../kernel/metrics/budget.ts';
import { chuQmin } from '../kernel/wire/chu.ts';
import { gratingLobeMaxSpacing } from '../kernel/array/arrayPhysics.ts';
import { ruzeLossDb } from '../kernel/aperture/ruze.ts';
import { designPatch } from '../kernel/patch/tlmodel.ts';
import { farFieldDistanceM } from '../kernel/mimo/range.ts';
import { fresnelRadiusM } from '../kernel/propGround/fresnelzone.ts';
import { specificRain } from '../kernel/propAtmo/rain.ts';
import { rainNoiseTempK } from '../kernel/propAtmo/skynoise.ts';
import { plasmaDispersion, plasmaFreqMhz } from '../kernel/propIono/plasma.ts';
import { maxDopplerHz, coherenceTimeS } from '../kernel/channel/doppler.ts';

export type CounterfactualChoiceId = 'A' | 'B' | 'C' | 'D';

export interface CounterfactualChoice {
  id: CounterfactualChoiceId;
  label: string;
}

export interface CounterfactualEvalResult {
  baselineLabel: string;
  baselineValue: string;
  perturbedLabel: string;
  perturbedValue: string;
  deltaSummary: string;
  kernelSource: string;
}

export interface CounterfactualItem {
  id: string;
  chapter: ActiveChapter;
  section: string;
  title: string;
  scenarioQuestion: string;
  formulaTex: string;
  choices: CounterfactualChoice[];
  correctChoice: CounterfactualChoiceId;
  physicalExplanation: string;
  poeReflectionTemplate: string;
  evaluate: () => CounterfactualEvalResult;
}

/**
 * 12-Chapter Counterfactual Qualitative Question Bank ("如果……会怎样？")
 * Every item computes both Baseline and Perturbed regimes live from the
 * textbook's double-precision physics kernels (no hardcoded mock results).
 */
export const COUNTERFACTUAL_BANK: CounterfactualItem[] = [
  {
    id: 'CF-01',
    chapter: 1,
    section: '1.7',
    title: '频率翻倍对谐振天线几何尺寸的缩放律',
    scenarioQuestion:
      '如果将某无线系统的工作频率从 2.4 GHz 翻倍至 4.8 GHz，欲保持半波对称振子谐振，振子臂总长度与自由空间自由路径损耗（同距离）会如何变化？',
    formulaTex: '\\lambda_0 = \\frac{c_0}{f},\\qquad \\mathrm{FSPL} = 20\\lg\\left(\\frac{4\\pi d}{\\lambda_0}\\right)',
    choices: [
      { id: 'A', label: '振子长度减半，同距离自由空间损耗增加约 6.02 dB' },
      { id: 'B', label: '振子长度减半，同距离自由空间损耗减少约 6.02 dB' },
      { id: 'C', label: '振子长度减半，同距离自由空间损耗保持不变' },
      { id: 'D', label: '振子长度变为 1/4，损耗增加约 3.01 dB' },
    ],
    correctChoice: 'A',
    physicalExplanation:
      '半波振子长度严格按 λ₀/2 缩放，频率翻倍则长度减半；同时理想全向接收天线的有效截获面积 A_e = λ₀²/(4π) 缩为 1/4，导致同距离各向同性自由空间损耗增加 20 lg 2 ≈ 6.02 dB。',
    poeReflectionTemplate:
      '我原本预期频率翻倍主要改变尺寸；内核验证表明同时伴随 +6.02 dB 路径损耗代价，根因在于接收口径 λ²/(4π) 随频率平方缩小。',
    evaluate: () => {
      const l1Mm = (C0 / 2.4e9) * 500;
      const l2Mm = (C0 / 4.8e9) * 500;
      const f1 = fsplDb(2.4e9, 1000);
      const f2 = fsplDb(4.8e9, 1000);
      return {
        baselineLabel: '基准（2.4 GHz, d = 1 km）',
        baselineValue: `λ/2 = ${l1Mm.toFixed(2)} mm · FSPL = ${f1.toFixed(2)} dB`,
        perturbedLabel: '扰动（4.8 GHz, d = 1 km）',
        perturbedValue: `λ/2 = ${l2Mm.toFixed(2)} mm · FSPL = ${f2.toFixed(2)} dB`,
        deltaSummary: `尺寸缩放 ${(l2Mm / l1Mm).toFixed(2)}× · 路损变化 +${(f2 - f1).toFixed(2)} dB`,
        kernelSource: 'kernel/constants.ts + kernel/metrics/budget.ts',
      };
    },
  },
  {
    id: 'CF-02',
    chapter: 2,
    section: '2.4',
    title: '观察距离缩至近场一半时的无功/有功功率剧变',
    scenarioQuestion:
      '对赫兹偶极子而言，如果把观测球面半径从横向电场三项等幅处 kr = 1（r = λ/2π）向内缩减一半至 kr = 0.5，无功储能功率与有功辐射功率之比 |Q|/P 会变为多少倍？',
    formulaTex: '\\frac{|Q|}{P} = \\frac{1}{(kr)^3}',
    choices: [
      { id: 'A', label: '增大为原来的 2 倍' },
      { id: 'B', label: '增大为原来的 4 倍' },
      { id: 'C', label: '增大为原来的 8 倍' },
      { id: 'D', label: '保持不变，因为辐射总功率恒定' },
    ],
    correctChoice: 'C',
    physicalExplanation:
      '感应近场储能按 1/(kr)³ 陡增，而有功辐射功率不随半径变化。因此半径减半时，近场无功与有功之比暴涨 2³ = 8 倍——这也是电小天线品质因数 Q 极高的电磁根源。',
    poeReflectionTemplate:
      '我原本以为距离减半对应 1/r² 的 4 倍关系；内核计算显示 |Q|/P 从 1.00 跳升至 8.00，印证了近场储能按 (kr)⁻³ 演化的物理规律。',
    evaluate: () => {
      const r0 = 1 / (2 * Math.PI);
      const p1 = hertzComplexPower(r0, 1, 0.02);
      const p2 = hertzComplexPower(r0 / 2, 1, 0.02);
      return {
        baselineLabel: '基准（kr = 1.0）',
        baselineValue: `|Q|/P = ${p1.qOverP.toFixed(2)}`,
        perturbedLabel: '扰动（kr = 0.5）',
        perturbedValue: `|Q|/P = ${p2.qOverP.toFixed(2)}`,
        deltaSummary: `无功/有功比放大 ${(p2.qOverP / p1.qOverP).toFixed(2)}×（2³ = 8）`,
        kernelSource: 'kernel/hertz.ts::hertzComplexPower',
      };
    },
  },
  {
    id: 'CF-03',
    chapter: 3,
    section: '3.5',
    title: '高增益天线是“功率放大器”吗？口径翻倍增益变几 dB？',
    scenarioQuestion:
      '如果将一座理想无耗圆抛物面天线的直径 D 翻倍（工作频率与口径效率不变），它的辐射总功率 P_rad 与峰值方向性增益 D₀ 分别如何变化？',
    formulaTex: 'D_0 = \\eta_{\\mathrm{ap}}\\left(\\frac{\\pi D}{\\lambda}\\right)^2,\\qquad \\iint_{4\\pi} U(\\theta,\\varphi)\\,\\mathrm{d}\\Omega = P_{\\mathrm{rad}}',
    choices: [
      { id: 'A', label: '辐射总功率翻倍，增益提高 +3.01 dB' },
      { id: 'B', label: '辐射总功率不变，增益提高 +3.01 dB' },
      { id: 'C', label: '辐射总功率不变，增益提高 +6.02 dB' },
      { id: 'D', label: '辐射总功率变为 4 倍，增益提高 +6.02 dB' },
    ],
    correctChoice: 'C',
    physicalExplanation:
      '无源天线绝不凭空造能，总辐射功率严格守恒；直径 D 翻倍使物理面积 πD²/4 变为 4 倍，在相同口径效率下有效口径 A_e 变为 4 倍，从而将同一份能量压缩至 1/4 立体角，增益精确提升 10 lg 4 = +6.02 dB。',
    poeReflectionTemplate:
      '天线增益不是放大器增功率，而是能量在立体角内的重新聚束；直径翻倍导致面积 4×，所以增益提升 +6.02 dB 而非 +3 dB。',
    evaluate: () => {
      const lam = C0 / 10e9;
      const d1 = 0.65 * Math.pow((Math.PI * 1.0) / lam, 2);
      const d2 = 0.65 * Math.pow((Math.PI * 2.0) / lam, 2);
      const g1 = 10 * Math.log10(d1);
      const g2 = 10 * Math.log10(d2);
      const ae1 = effectiveAperture(d1, lam);
      const ae2 = effectiveAperture(d2, lam);
      return {
        baselineLabel: '基准（D = 1.0 m, 10 GHz）',
        baselineValue: `G = ${g1.toFixed(2)} dBi · Aₑ = ${ae1.toFixed(3)} m²`,
        perturbedLabel: '扰动（D = 2.0 m, 10 GHz）',
        perturbedValue: `G = ${g2.toFixed(2)} dBi · Aₑ = ${ae2.toFixed(3)} m²`,
        deltaSummary: `增益提升 +${(g2 - g1).toFixed(2)} dB · 辐射总功率 Δ = 0 dB`,
        kernelSource: 'kernel/metrics/aperture.ts::effectiveAperture',
      };
    },
  },
  {
    id: 'CF-04',
    chapter: 4,
    section: '4.7',
    title: '电小天线包围球半径减半对 Chu 极限带宽的冲击',
    scenarioQuestion:
      '某物联网终端电小天线的电尺寸原本为 ka = 0.40；若结构团队把天线净空区直径强行压缩一半至 ka = 0.20（保持单模无耗），其 Chu 极限最小品质因数 Q_min 会如何变化？',
    formulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}',
    choices: [
      { id: 'A', label: '增大约 2 倍，可用带宽约减半' },
      { id: 'B', label: '增大约 4 倍，可用带宽缩至约 1/4' },
      { id: 'C', label: '增大近 7 倍以上（趋近 1/(ka)³ 的 8 倍律），带宽断崖式暴跌' },
      { id: 'D', label: '只要使用复杂分形走线即可维持 Q_min 不变' },
    ],
    correctChoice: 'C',
    physicalExplanation:
      '当 ka ≪ 1 时，Chu–McLean 极限由 1/(ka)³ 项主导，几何尺寸缩半会导致 Q_min 从 18.1 暴涨至 130.0（超过 7.1 倍），最大相对带宽相应骤降至不足 1/7，任何无源无耗匹配网络均无法绕过该物理铁律。',
    poeReflectionTemplate:
      '结构尺寸减半不是线性牺牲带宽，而是触发 (ka)⁻³ 立方级恶化，工程上必须在净空体积、带宽与辐射效率三者间权衡。',
    evaluate: () => {
      const q1 = chuQmin(0.4);
      const q2 = chuQmin(0.2);
      return {
        baselineLabel: '基准（ka = 0.40）',
        baselineValue: `Q_min = ${q1.toFixed(2)}`,
        perturbedLabel: '扰动（ka = 0.20）',
        perturbedValue: `Q_min = ${q2.toFixed(2)}`,
        deltaSummary: `Q_min 放大 ${(q2 / q1).toFixed(2)}× · 理论带宽上限缩至 ${((q1 / q2) * 100).toFixed(1)}%`,
        kernelSource: 'kernel/wire/chu.ts::chuQmin',
      };
    },
  },
  {
    id: 'CF-05',
    chapter: 5,
    section: '5.6',
    title: '相控阵大角度扫描时拉大阵元间距的质变',
    scenarioQuestion:
      '某 X 波段相控阵需支持 ±45° 宽角电扫；如果为降低通道成本将阵元间距从 0.50λ 放宽到 0.70λ，方向图会发生什么本质变化？',
    formulaTex: '\\left(\\frac{d}{\\lambda}\\right)_{\\max} = \\frac{1}{1 + |\\sin\\theta_0|}',
    choices: [
      { id: 'A', label: '无栅瓣，仅副瓣电平轻微抬高 1–2 dB' },
      { id: 'B', label: '跨越空间奈奎斯特极限，可见空间内闯入与主瓣等高的寄生栅瓣' },
      { id: 'C', label: '主瓣宽度变宽，但方向性系数增大' },
      { id: 'D', label: '仅在 θ₀ = 0° 法向发射时出现栅瓣' },
    ],
    correctChoice: 'B',
    physicalExplanation:
      'θ₀ = 45° 时无栅瓣最大归一化间距为 1/(1 + sin 45°) = 0.5858λ。0.70λ 已显著越过该临界值，空间采样混叠使第二主极大（栅瓣）落入真实可见区，造成严重方向模糊与能量泄露。',
    poeReflectionTemplate:
      '阵元间距受限于最大扫描角而非 0° 法向条件；超过 0.586λ 后不再是渐进劣化，而是产生空间混叠栅瓣的质变。',
    evaluate: () => {
      const dMax0 = gratingLobeMaxSpacing(0);
      const dMax45 = gratingLobeMaxSpacing(45);
      return {
        baselineLabel: '法向扫描（θ₀ = 0°）',
        baselineValue: `d_max/λ = ${dMax0.toFixed(4)}（0.70λ 安全）`,
        perturbedLabel: '宽角扫描（θ₀ = 45°）',
        perturbedValue: `d_max/λ = ${dMax45.toFixed(4)}（0.70λ 越界！）`,
        deltaSummary: `安全上限收窄 ${((1 - dMax45 / dMax0) * 100).toFixed(1)}% · 0.70λ 超出临界 +${(0.7 - dMax45).toFixed(3)}λ`,
        kernelSource: 'kernel/array/arrayPhysics.ts::gratingLobeMaxSpacing',
      };
    },
  },
  {
    id: 'CF-06',
    chapter: 6,
    section: '6.6',
    title: '面板均方根误差不变时，把反射面推向更高频段的 Ruze 陷阱',
    scenarioQuestion:
      '若一座射电望远镜反射面的面板均方根误差 ε_rms = 2.0 mm 保持不变，将工作频率从 3 GHz 翻倍至 6 GHz，Ruze 表面精度损耗（dB）会如何变化？',
    formulaTex: 'L_{\\mathrm{Ruze}} = 685.8\\left(\\frac{\\varepsilon_{\\mathrm{rms}}}{\\lambda}\\right)^2\\ \\mathrm{dB}',
    choices: [
      { id: 'A', label: '保持不变，因为面板机械精度未变' },
      { id: 'B', label: '损耗 dB 值翻倍（2×）' },
      { id: 'C', label: '损耗 dB 值变为 4 倍（按 f² 增长），高频段存在增益峰值天花板' },
      { id: 'D', label: '损耗减半，因为高频波束更窄' },
    ],
    correctChoice: 'C',
    physicalExplanation:
      '机械误差在电相位上表现为 4πε_rms/λ，而 Ruze 分贝损耗正比于 (ε_rms/λ)² ∝ f²。频率翻倍使分贝损耗精确扩大 4 倍，最终在高频段压倒理想口径的 f² 增益增长，形成最佳上限频率。',
    poeReflectionTemplate:
      '同一套机械公差在不同波长下对应的相位误差截然不同：频率翻倍导致 Ruze 损耗 dB 数精确扩大 4 倍。',
    evaluate: () => {
      const l1 = ruzeLossDb(2.0, 3.0);
      const l2 = ruzeLossDb(2.0, 6.0);
      return {
        baselineLabel: '基准（ε = 2.0 mm, f = 3 GHz）',
        baselineValue: `L_Ruze = ${l1.toFixed(3)} dB`,
        perturbedLabel: '扰动（ε = 2.0 mm, f = 6 GHz）',
        perturbedValue: `L_Ruze = ${l2.toFixed(3)} dB`,
        deltaSummary: `损耗放大 ${(l2 / l1).toFixed(2)}×（+${(l2 - l1).toFixed(3)} dB）`,
        kernelSource: 'kernel/aperture/ruze.ts::ruzeLossDb',
      };
    },
  },
  {
    id: 'CF-07',
    chapter: 7,
    section: '7.5',
    title: '微带贴片换用高介电常数陶瓷基板的代价',
    scenarioQuestion:
      '为缩小 2.45 GHz 贴片尺寸，如果将介质基板从 Rogers (ε_r = 2.2, h = 1.6 mm) 换成高介电陶瓷 (ε_r = 9.8, h = 1.6 mm)，贴片物理长度 L 与相对阻抗带宽会如何演化？',
    formulaTex: 'L_{\\mathrm{eff}} = \\frac{c_0}{2 f_0 \\sqrt{\\varepsilon_{\\mathrm{eff}}}}',
    choices: [
      { id: 'A', label: '贴片长度显著缩短（约一半），同时带宽同步变宽' },
      { id: 'B', label: '贴片长度显著缩短（约一半），但储能 Q 剧增导致带宽急剧变窄' },
      { id: 'C', label: '贴片长度基本不变，仅辐射效率提高' },
      { id: 'D', label: '贴片长度变长，带宽变宽' },
    ],
    correctChoice: 'B',
    physicalExplanation:
      '高介电常数使介质波长按 1/√ε_eff 缩减，贴片长度从约 40 mm 缩至约 19 mm；但电场被更紧密束缚在基板内部，腔体辐射 Q 急剧升高，相对带宽大幅收窄且更易激发介质表面波。',
    poeReflectionTemplate:
      '高 ε_r 基板确实能实现小型化，但绝非免费午餐——必须接受腔体储能 Q 上升带来的窄带与表面波代价。',
    evaluate: () => {
      const pLow = designPatch(2.45, 2.2, 1.6);
      const pHigh = designPatch(2.45, 9.8, 1.6);
      return {
        baselineLabel: '基准（εᵣ = 2.2, h = 1.6 mm）',
        baselineValue: `L = ${pLow.LMm.toFixed(2)} mm · W = ${pLow.WMm.toFixed(2)} mm · ε_eff = ${pLow.epsEff.toFixed(2)}`,
        perturbedLabel: '扰动（εᵣ = 9.8, h = 1.6 mm）',
        perturbedValue: `L = ${pHigh.LMm.toFixed(2)} mm · W = ${pHigh.WMm.toFixed(2)} mm · ε_eff = ${pHigh.epsEff.toFixed(2)}`,
        deltaSummary: `长度缩减 ${((1 - pHigh.LMm / pLow.LMm) * 100).toFixed(1)}% · 束缚场 ε_eff 提升 ${(pHigh.epsEff / pLow.epsEff).toFixed(2)}×`,
        kernelSource: 'kernel/patch/tlmodel.ts::designPatch',
      };
    },
  },
  {
    id: 'CF-08',
    chapter: 8,
    section: '8.1',
    title: '6G XL-MIMO 超大口径阵列使近场距离暴涨',
    scenarioQuestion:
      '在 28 GHz 毫米波基站中，如果将相控阵物理口径从 D = 0.20 m 扩大到 D = 0.60 m（3 倍口径），夫琅禾费远场边界（瑞利距离 R_ff = 2D²/λ）会变为原来的多少倍？',
    formulaTex: 'R_{\\mathrm{ff}} = \\frac{2 D^2}{\\lambda_0}',
    choices: [
      { id: 'A', label: '增大为 3 倍，用户仍几乎全在远场' },
      { id: 'B', label: '增大为 6 倍' },
      { id: 'C', label: '增大为 9 倍（跃升至近 67 m），典型室内/小区用户已落入辐射近场' },
      { id: 'D', label: '随频率升高而缩短' },
    ],
    correctChoice: 'C',
    physicalExplanation:
      '瑞利距离与口径平方 D² 成正比、与波长成反比。28 GHz 波长仅 10.7 mm，口径扩大 3 倍使 R_ff 精确扩大 9 倍（从 7.47 m 飙升至 67.25 m），平面波假设失效，必须改用近场球面波束聚焦。',
    poeReflectionTemplate:
      '高频 + 大口径叠加触发 2D²/λ 平方律，使原本属于“远场”的几十米通信距离转变为辐射近场，驱动了 6G XL-MIMO 球面波建模。',
    evaluate: () => {
      const r1 = farFieldDistanceM(0.2, 28);
      const r2 = farFieldDistanceM(0.6, 28);
      return {
        baselineLabel: '基准（D = 0.20 m @ 28 GHz）',
        baselineValue: `R_ff = ${r1.toFixed(2)} m`,
        perturbedLabel: '扰动（D = 0.60 m @ 28 GHz）',
        perturbedValue: `R_ff = ${r2.toFixed(2)} m`,
        deltaSummary: `瑞利距离放大 ${(r2 / r1).toFixed(2)}×（3² = 9）`,
        kernelSource: 'kernel/mimo/range.ts::farFieldDistanceM',
      };
    },
  },
  {
    id: 'CF-09',
    chapter: 9,
    section: '9.3',
    title: '微波中继站载频升高时，第一菲涅耳区半径如何变化？',
    scenarioQuestion:
      '一条 10 km 山地视距微波链路，如果将载频从 2 GHz 提升至 8 GHz（4 倍频率），链路中点处需要留出的第一菲涅耳椭球净空半径 r₁ 会如何变化？',
    formulaTex: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}}',
    choices: [
      { id: 'A', label: '扩大为原来的 2 倍，对山峰遮挡更敏感' },
      { id: 'B', label: '缩小为原来的一半（0.5×），波束通道更细' },
      { id: 'C', label: '缩小为原来的 1/4' },
      { id: 'D', label: '仅取决于链路距离，与频率无关' },
    ],
    correctChoice: 'B',
    physicalExplanation:
      '第一菲涅耳半径 r₁ ∝ √λ ∝ 1/√f。频率变为 4 倍，波长变为 1/4，中点净空半径严格缩为原来的 1/2（从 19.36 m 缩至 9.68 m），因此在同等净空条件下高频微波更易避开低矮地形障碍（但雨衰会加重）。',
    poeReflectionTemplate:
      '菲涅耳通道宽度按 1/√f 收缩：频率升 4 倍，所需绝对净空半径减半，工程选频需在地形绕射净空与大气雨衰之间权衡。',
    evaluate: () => {
      const r1 = fresnelRadiusM(1, C0 / 2e9, 5000, 5000);
      const r2 = fresnelRadiusM(1, C0 / 8e9, 5000, 5000);
      return {
        baselineLabel: '基准（2 GHz, d₁=d₂=5 km）',
        baselineValue: `r₁ = ${r1.toFixed(2)} m（0.6r₁ = ${(0.6 * r1).toFixed(2)} m）`,
        perturbedLabel: '扰动（8 GHz, d₁=d₂=5 km）',
        perturbedValue: `r₁ = ${r2.toFixed(2)} m（0.6r₁ = ${(0.6 * r2).toFixed(2)} m）`,
        deltaSummary: `第一菲涅耳半径缩放 ${(r2 / r1).toFixed(2)}×（1/√4 = 0.5）`,
        kernelSource: 'kernel/propGround/fresnelzone.ts::fresnelRadiusM',
      };
    },
  },
  {
    id: 'CF-10',
    chapter: 10,
    section: '10.4',
    title: '暴雨加倍时，Ka 频段雨衰与天空噪声温升的联合打击',
    scenarioQuestion:
      '在 20 GHz（Ka 频段水平极化）星地下行链路中，如果降雨率从大雨 R = 25 mm/h 翻倍至暴雨 R = 50 mm/h，单位距离比雨衰 γ_R（dB/km）以及 2 km 有效雨径引起的天线雨致噪声温升 T_rain 会如何变化？',
    formulaTex: '\\gamma_R = k R^{\\alpha},\\qquad T_{\\mathrm{rain}} = T_{\\mathrm{m}}\\left(1 - 10^{-A_{\\mathrm{rain}}/10}\\right)',
    choices: [
      { id: 'A', label: '比雨衰几乎不变，雨致噪声温度翻倍' },
      { id: 'B', label: '比雨衰按幂律略高于 2 倍（α≈1.06），同时噪声温升向物理雨温 275 K 饱和逼近' },
      { id: 'C', label: '比雨衰严格变为 4 倍，噪声温升超过 500 K' },
      { id: 'D', label: '比雨衰仅影响信号功率，不会改变接收机天线噪声温度' },
    ],
    correctChoice: 'B',
    physicalExplanation:
      'ITU-R P.838-3 中 20 GHz 水平极化指数 α_H = 1.0568，雨强翻倍使比雨衰放大 2^{1.0568} ≈ 2.08 倍；同时雨滴既是吸收体也是约 275 K 黑体辐射源，总衰减增大使 T_rain 迅速攀升并向 275 K 饱和，对低噪放卫星终端构成双重 C/N 打击。',
    poeReflectionTemplate:
      '雨衰不仅通过 kR^α 削弱信号，还同步抬高天线噪声温度（逼近 275 K），这是卫星下行链路余量设计最易遗漏的二阶效应。',
    evaluate: () => {
      const g1 = specificRain(20, 25, 'H');
      const g2 = specificRain(20, 50, 'H');
      const t1 = rainNoiseTempK(g1 * 2, 275);
      const t2 = rainNoiseTempK(g2 * 2, 275);
      return {
        baselineLabel: '基准（20 GHz, R = 25 mm/h, 2 km 雨径）',
        baselineValue: `γ = ${g1.toFixed(3)} dB/km · T_rain = ${t1.toFixed(1)} K`,
        perturbedLabel: '扰动（20 GHz, R = 50 mm/h, 2 km 雨径）',
        perturbedValue: `γ = ${g2.toFixed(3)} dB/km · T_rain = ${t2.toFixed(1)} K`,
        deltaSummary: `比雨衰放大 ${(g2 / g1).toFixed(2)}× · 噪声温升 +${(t2 - t1).toFixed(1)} K`,
        kernelSource: 'kernel/propAtmo/rain.ts + skynoise.ts',
      };
    },
  },
  {
    id: 'CF-11',
    chapter: 11,
    section: '11.2',
    title: '短波垂直入射频率越过临界频率 f_c 时的穿透相变',
    scenarioQuestion:
      '已知 F2 层峰值电子密度 N_e = 1.0 × 10¹² m⁻³（对应临界频率 f_c ≈ 8.98 MHz）。如果地面垂测仪发射频率从 7.5 MHz 升高至 10.5 MHz，电波在 F2 层峰值处的折射率实部 n 会发生什么变化？',
    formulaTex: 'f_{\\mathrm{p}} \\approx 8.979\\sqrt{N_{\\mathrm{e}}}\\ \\mathrm{Hz},\\qquad n = \\sqrt{1 - (f_{\\mathrm{p}}/f)^2}',
    choices: [
      { id: 'A', label: '在 7.5 MHz 时发生全反射（n² < 0 截止），升至 10.5 MHz 后折射率变为正实数，电波直接穿透逃逸到外太空' },
      { id: 'B', label: '频率越高反射越强，10.5 MHz 反射信号更强' },
      { id: 'C', label: '两个频率都会被 F2 层反射回地面，只是时延不同' },
      { id: 'D', label: '折射率大于 1，电波向法线偏折' },
    ],
    correctChoice: 'A',
    physicalExplanation:
      '当 f < f_c 时，电波在到达峰值高度前就会遇到 n = 0 反射面而被全反射折返；一旦 f > f_c，全剖面均满足 n > 0（10.5 MHz 峰值处 n ≈ 0.518），垂直入射电波无法折返，直接穿透电离层（这也是卫星通信必须选高于 f_c 的 VHF/UHF/微波的原因）。',
    poeReflectionTemplate:
      '电离层对垂直电波就像一面“高通滤镜”：低于临界频率 f_c 充当镜面反射短波，高于 f_c 则变为透明窗口放卫星信号通过。',
    evaluate: () => {
      const fc = plasmaFreqMhz(1e12);
      const d1 = plasmaDispersion(7.5, fc);
      const d2 = plasmaDispersion(10.5, fc);
      return {
        baselineLabel: `基准（f = 7.5 MHz < f_c = ${fc.toFixed(2)} MHz）`,
        baselineValue: `n² = εᵣ = ${d1.epsR.toFixed(3)}（截止全反射）`,
        perturbedLabel: `扰动（f = 10.5 MHz > f_c = ${fc.toFixed(2)} MHz）`,
        perturbedValue: `n = ${d2.n.toFixed(3)}（透明穿透外太空）`,
        deltaSummary: `临界阈值 f_c = ${fc.toFixed(2)} MHz · 跨越后从反射相变为穿透`,
        kernelSource: 'kernel/propIono/plasma.ts::plasmaDispersion',
      };
    },
  },
  {
    id: 'CF-12',
    chapter: 12,
    section: '12.4',
    title: '高铁提速对 3.5 GHz 5G 移动信道相干时间的挤压',
    scenarioQuestion:
      '在 3.5 GHz 5G 移动通信中，如果终端移动速度从城市道路 v = 60 km/h 提高 5 倍至高铁时速 v = 300 km/h，最大多普勒频移 f_d 与信道相干时间 T_c 会如何变化？',
    formulaTex: 'f_{\\mathrm{d}} = \\frac{v}{\\lambda_0},\\qquad T_{\\mathrm{c}} \\approx \\frac{0.423}{f_{\\mathrm{d}}}',
    choices: [
      { id: 'A', label: '最大多普勒扩大 5 倍，相干时间同步扩大 5 倍' },
      { id: 'B', label: '最大多普勒扩大 5 倍，相干时间压缩为 1/5（降至约 0.43 ms），迫使导频更密' },
      { id: 'C', label: '最大多普勒扩大 √5 倍，相干时间几乎不变' },
      { id: 'D', label: '多普勒频移只取决于载频，与车速无关' },
    ],
    correctChoice: 'B',
    physicalExplanation:
      '多普勒扩展 f_d 与车速成严格正比，提速 5 倍使 f_d 从 194.6 Hz 飙升至 972.9 Hz；依据时频对偶关系，相干时间 T_c ∝ 1/f_d 压缩为原来的 1/5（从 2.17 ms 骤降至 0.43 ms），信道在 1 ms 子帧内已显著时变。',
    poeReflectionTemplate:
      '高速移动把信道快速推向“快衰落区”：f_d × 5 必然导致 T_c ÷ 5，这正是高铁 5G 必须加密 DMRS 导频符号的物理原因。',
    evaluate: () => {
      const fd1 = maxDopplerHz(60 / 3.6, 3.5e9);
      const fd2 = maxDopplerHz(300 / 3.6, 3.5e9);
      const tc1Ms = coherenceTimeS(fd1) * 1e3;
      const tc2Ms = coherenceTimeS(fd2) * 1e3;
      return {
        baselineLabel: '基准（3.5 GHz, v = 60 km/h）',
        baselineValue: `f_d = ${fd1.toFixed(1)} Hz · T_c = ${tc1Ms.toFixed(2)} ms`,
        perturbedLabel: '扰动（3.5 GHz, v = 300 km/h）',
        perturbedValue: `f_d = ${fd2.toFixed(1)} Hz · T_c = ${tc2Ms.toFixed(2)} ms`,
        deltaSummary: `多普勒 ${(fd2 / fd1).toFixed(1)}× · 相干时间缩至 ${((tc2Ms / tc1Ms) * 100).toFixed(0)}%`,
        kernelSource: 'kernel/channel/doppler.ts::maxDopplerHz + coherenceTimeS',
      };
    },
  },
];

const CF_STORAGE_KEY = 'em_book_counterfactual_v1';

export interface CounterfactualProgressRecord {
  picked: CounterfactualChoiceId;
  correct: boolean;
  reflection?: string;
}

export function loadCounterfactualProgress(): Record<string, CounterfactualProgressRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CounterfactualProgressRecord>) : {};
  } catch {
    return {};
  }
}

export function saveCounterfactualProgress(
  map: Record<string, CounterfactualProgressRecord>,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CF_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
