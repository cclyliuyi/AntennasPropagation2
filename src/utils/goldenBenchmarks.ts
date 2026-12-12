import { BOOK_IMPRINT, type ActiveChapter } from '../data/bookCatalog.ts';
import { C0, EPS0, ETA0, MU0 } from '../kernel/constants.ts';
import { hertzComplexPower, hertzTerms } from '../kernel/hertz.ts';
import { effectiveAperture, gOverT } from '../kernel/metrics/aperture.ts';
import { fsplDb } from '../kernel/metrics/budget.ts';
import { chuQmin } from '../kernel/wire/chu.ts';
import { dipoleRrClosed, dipoleResonantLength } from '../kernel/wire/dipole.ts';
import { monopoleOverPec } from '../kernel/wire/ground.ts';
import {
  dolphChebyshevWeights,
  gratingLobeMaxSpacing,
  quantizationLossDb,
  taperEfficiency,
} from '../kernel/array/arrayPhysics.ts';
import { lineTaperEfficiency } from '../kernel/aperture/line.ts';
import { ruzeLossDb, ruzePeakFreqGhz } from '../kernel/aperture/ruze.ts';
import { optimumFOverD } from '../kernel/aperture/reflector.ts';
import { designPatch, effectivePermittivity } from '../kernel/patch/tlmodel.ts';
import { feedPointForR } from '../kernel/patch/resonator.ts';
import { eccIsotropic3D } from '../kernel/mimo/correlation.ts';
import { farFieldDistanceM } from '../kernel/mimo/range.ts';
import { freeSpacePathLossDb } from '../kernel/mimo/gainmeas.ts';
import { fresnelRadiusM } from '../kernel/propGround/fresnelzone.ts';
import { horizonDistanceKm, earthBulgeM } from '../kernel/propGround/horizon.ts';
import { propFsplDb } from '../kernel/propGround/fspl.ts';
import { refractivityN, keFromGradient } from '../kernel/propAtmo/refractivity.ts';
import { rainNoiseTempK } from '../kernel/propAtmo/skynoise.ts';
import { specificRain } from '../kernel/propAtmo/rain.ts';
import { plasmaFreqMhz, plasmaDispersion } from '../kernel/propIono/plasma.ts';
import { faradayFromTec } from '../kernel/propIono/faraday.ts';
import { gnssSingleFreq, ionoFreeCombo } from '../kernel/propIono/gnss.ts';
import { maxDopplerHz, coherenceTimeS } from '../kernel/channel/doppler.ts';
import { fadeMarginDb } from '../kernel/channel/fading.ts';
import { risQuantLossDb } from '../kernel/channel/ris.ts';
import { rowsToCsv, toPrettyJson } from './dataExport.ts';

export interface GoldenBenchmarkEntry {
  id: string;
  chapter: ActiveChapter;
  section: string;
  name: string;
  inputsSummary: string;
  formulaTex: string;
  computedValue: number;
  referenceValue: number;
  unit: string;
  tolerance: number;
  toleranceUnit: string;
  computedText: string;
  referenceText: string;
  deviationText: string;
  passed: boolean;
  sourceRef: string;
  modelNote: string;
}

export interface GoldenBenchmarkSuiteSummary {
  liveEntries: GoldenBenchmarkEntry[];
  livePassedCount: number;
  liveTotalCount: number;
  totalCatalogChecks: number;
  computedAtIso: string;
}

function makeEntry(spec: {
  id: string;
  chapter: ActiveChapter;
  section: string;
  name: string;
  inputsSummary: string;
  formulaTex: string;
  computedValue: number;
  referenceValue: number;
  unit: string;
  digits: number;
  tolerance: number;
  sourceRef: string;
  modelNote: string;
}): GoldenBenchmarkEntry {
  const diff = Math.abs(spec.computedValue - spec.referenceValue);
  const passed = Number.isFinite(spec.computedValue) && diff <= spec.tolerance;
  const relPct =
    Math.abs(spec.referenceValue) > 1e-12
      ? (diff / Math.abs(spec.referenceValue)) * 100
      : 0;
  const computedText = `${spec.computedValue.toFixed(spec.digits)}${spec.unit ? ` ${spec.unit}` : ''}`;
  const referenceText = `${spec.referenceValue.toFixed(spec.digits)}${spec.unit ? ` ${spec.unit}` : ''}`;
  const deviationText =
    diff < 1e-9
      ? '0（精确吻合）'
      : `Δ=${diff.toExponential(2)}${spec.unit ? ` ${spec.unit}` : ''} (${relPct.toFixed(3)}%)`;

  return {
    id: spec.id,
    chapter: spec.chapter,
    section: spec.section,
    name: spec.name,
    inputsSummary: spec.inputsSummary,
    formulaTex: spec.formulaTex,
    computedValue: spec.computedValue,
    referenceValue: spec.referenceValue,
    unit: spec.unit,
    tolerance: spec.tolerance,
    toleranceUnit: spec.unit,
    computedText,
    referenceText,
    deviationText,
    passed,
    sourceRef: spec.sourceRef,
    modelNote: spec.modelNote,
  };
}

let cachedLiveSuite: GoldenBenchmarkSuiteSummary | null = null;

/**
 * Execute 36 representative live double-precision kernel benchmarks across all 12 chapters
 * (3 core invariants per chapter) for transparent graduate & undergraduate verification.
 */
export function runLiveGoldenBenchmarks(forceRecompute = false): GoldenBenchmarkSuiteSummary {
  if (cachedLiveSuite && !forceRecompute) {
    return cachedLiveSuite;
  }

  const entries: GoldenBenchmarkEntry[] = [];

  // ---- Chapter 1: Constants, Wavelength & Electrical Size ----
  entries.push(
    makeEntry({
      id: 'CH01-G01',
      chapter: 1,
      section: '1.1',
      name: '自由空间波阻抗精确基准 η₀',
      inputsSummary: 'μ₀ = 4π×10⁻⁷ H/m, c₀ = 299 792 458 m/s',
      formulaTex: '\\eta_0 = \\mu_0 c_0 = \\sqrt{\\frac{\\mu_0}{\\varepsilon_0}}',
      computedValue: ETA0,
      referenceValue: 376.730313668,
      unit: 'Ω',
      digits: 6,
      tolerance: 1e-4,
      sourceRef: 'CODATA 2018/2022 精确定义（非 120π≈376.99 近似）',
      modelNote: '全书 12 章禁用 120π 近似，确保半波振子辐射电阻为 73.08 Ω。',
    }),
    makeEntry({
      id: 'CH01-G02',
      chapter: 1,
      section: '1.1',
      name: '2.4 GHz 自由空间半波长尺度',
      inputsSummary: 'f = 2.400 GHz',
      formulaTex: '\\frac{\\lambda_0}{2} = \\frac{c_0}{2 f}',
      computedValue: (C0 / 2.4e9) * 500,
      referenceValue: 62.456762,
      unit: 'mm',
      digits: 3,
      tolerance: 1e-2,
      sourceRef: 'SI 定义光速 c₀ = 299 792 458 m/s',
      modelNote: '决定 ISM 2.4 GHz Wi-Fi/蓝牙半波振子与贴片基本电尺寸基准。',
    }),
    makeEntry({
      id: 'CH01-G03',
      chapter: 1,
      section: '1.4',
      name: '真空介电常数 ε₀ 与光速自洽校验',
      inputsSummary: '1 / √(μ₀ ε₀)',
      formulaTex: 'c_0 = \\frac{1}{\\sqrt{\\mu_0 \\varepsilon_0}}',
      computedValue: 1 / Math.sqrt(MU0 * EPS0),
      referenceValue: 299_792_458,
      unit: 'm/s',
      digits: 1,
      tolerance: 1e-3,
      sourceRef: 'Maxwell 波动方程精确恒等式',
      modelNote: '检验内核浮点常数体系内部完全闭环无截断漂移。',
    }),
  );

  // ---- Chapter 2: Hertzian Dipole & Field Regions ----
  const hertzAtBoundary = hertzTerms(1 / (2 * Math.PI));
  const hertzPwr = hertzComplexPower(1 / (2 * Math.PI), 1, 0.02);
  entries.push(
    makeEntry({
      id: 'CH02-G01',
      chapter: 2,
      section: '2.2',
      name: '赫兹偶极子辐射/感应场交界点（kr = 1）',
      inputsSummary: 'r/λ = 1/(2π) ≈ 0.159155',
      formulaTex: '\\frac{|E_{\\mathrm{ind}}|}{|E_{\\mathrm{rad}}|} = \\frac{1}{kr}',
      computedValue: hertzAtBoundary.term2,
      referenceValue: 1.0,
      unit: '',
      digits: 5,
      tolerance: 1e-6,
      sourceRef: 'Balanis §4.2 精确球面三项场解析解',
      modelNote: 'kr = 1（r = λ/2π）处辐射项、感应项与准静项幅度严格相等。',
    }),
    makeEntry({
      id: 'CH02-G02',
      chapter: 2,
      section: '2.4',
      name: '赫兹偶极子有功辐射功率（CODATA η₀）',
      inputsSummary: 'I = 1 A, l/λ = 0.02',
      formulaTex: 'P_{\\mathrm{rad}} = \\frac{\\pi \\eta_0}{3}\\left(\\frac{l}{\\lambda}\\right)^2 |I|^2',
      computedValue: hertzPwr.pRealW,
      referenceValue: 0.1578044,
      unit: 'W',
      digits: 6,
      tolerance: 1e-5,
      sourceRef: '复坡印廷矢量球面积分解析解',
      modelNote: '对应辐射电阻 R_rad = 80π²(l/λ)²(η₀/120π)，体现 CODATA 精确常数差异。',
    }),
    makeEntry({
      id: 'CH02-G03',
      chapter: 2,
      section: '2.4',
      name: '近场无功与有功功率比 |Q|/P（kr = 1 处）',
      inputsSummary: 'r = λ/(2π), kr = 1',
      formulaTex: '\\frac{|Q|}{P} = \\frac{1}{(kr)^3}',
      computedValue: hertzPwr.qOverP,
      referenceValue: 1.0,
      unit: '',
      digits: 5,
      tolerance: 1e-6,
      sourceRef: 'Balanis §4.2 复功率虚实部比值',
      modelNote: '当 kr < 1 时无功能量按 (kr)⁻³ 剧烈抬升，对应高储能 Q 值。',
    }),
  );

  // ---- Chapter 3: Metrics, Aperture & Friis ----
  const aeHalfWave = effectiveAperture(1.6409, C0 / 1e9);
  const fspl1G1km = fsplDb(1e9, 1000);
  const gtSample = gOverT(38.0, 120.0);
  entries.push(
    makeEntry({
      id: 'CH03-G01',
      chapter: 3,
      section: '3.5',
      name: '半波振子在 1 GHz 的有效接收口径 A_e',
      inputsSummary: 'D = 1.6409 (2.15 dBi), f = 1 GHz',
      formulaTex: 'A_{\\mathrm{e}} = \\frac{\\lambda^2}{4\\pi} G',
      computedValue: aeHalfWave * 1e4,
      referenceValue: 117.367,
      unit: 'cm²',
      digits: 3,
      tolerance: 0.05,
      sourceRef: 'IEEE Std 145—2013 有效面积定义',
      modelNote: '证明极细金属丝的电磁截获面积由 λ² 决定，远大于其几何投影面积。',
    }),
    makeEntry({
      id: 'CH03-G02',
      chapter: 3,
      section: '3.6',
      name: '自由空间路径损耗 FSPL（1 GHz, 1 km）',
      inputsSummary: 'f = 1 GHz, d = 1000 m',
      formulaTex: 'L_{\\mathrm{fs}} = 20\\lg\\!\\left(\\frac{4\\pi d}{\\lambda}\\right)',
      computedValue: fspl1G1km,
      referenceValue: 92.4478,
      unit: 'dB',
      digits: 4,
      tolerance: 0.01,
      sourceRef: 'ITU-R P.525-4 精确常数 32.4478 dB',
      modelNote: '采用精确 c₀ 计算，常数项为 32.4478 dB（工程速算常取 32.45 dB）。',
    }),
    makeEntry({
      id: 'CH03-G03',
      chapter: 3,
      section: '3.5',
      name: '地面站接收品质因数 G/T',
      inputsSummary: 'G = 38.0 dBi, T_sys = 120 K',
      formulaTex: 'G/T = G_{\\mathrm{dBi}} - 10\\lg T_{\\mathrm{sys}}',
      computedValue: gtSample,
      referenceValue: 17.2082,
      unit: 'dB/K',
      digits: 4,
      tolerance: 0.005,
      sourceRef: '卫星地球站品质因数标准定义',
      modelNote: '连接第 3 章热噪声温度与第 10 章星地链路预算的核心指标。',
    }),
  );

  // ---- Chapter 4: Wire Antennas & Chu Limit ----
  const rrHalfWave = dipoleRrClosed(0.5);
  const resLen = dipoleResonantLength(1e-3);
  const monoHalf = monopoleOverPec(0.25, 1e-3);
  const chu05 = chuQmin(0.5, 'linear');
  entries.push(
    makeEntry({
      id: 'CH04-G01',
      chapter: 4,
      section: '4.2',
      name: '半波对称振子精确辐射电阻 R_r',
      inputsSummary: 'L/λ = 0.500, CODATA η₀',
      formulaTex: 'R_{\\mathrm{r}} = \\frac{\\eta_0}{4\\pi}\\operatorname{Cin}(2\\pi)',
      computedValue: rrHalfWave,
      referenceValue: 73.0793,
      unit: 'Ω',
      digits: 4,
      tolerance: 0.01,
      sourceRef: '感应电动势法精确余弦积分（Balanis §4.6 用 120π 得 73.13 Ω）',
      modelNote: `CODATA 精准值 73.08 Ω；理想 PEC 地上 λ/4 单极子为 ${monoHalf.zin.re.toFixed(2)} Ω，谐振缩短至 ${resLen.lRes.toFixed(4)}λ。`,
    }),
    makeEntry({
      id: 'CH04-G02',
      chapter: 4,
      section: '4.5',
      name: '理想地平面 λ/4 单极子辐射电阻',
      inputsSummary: 'h/λ = 0.25, 理想导电地 PEC',
      formulaTex: 'Z_{\\mathrm{mono}} = \\tfrac{1}{2} Z_{\\mathrm{dipole}}',
      computedValue: monoHalf.zin.re,
      referenceValue: 36.5396,
      unit: 'Ω',
      digits: 4,
      tolerance: 0.02,
      sourceRef: '镜像原理半空间功率减半定理',
      modelNote: '上半空间场分布相同、辐射功率减半，输入阻抗严格为对称振子一半。',
    }),
    makeEntry({
      id: 'CH04-G03',
      chapter: 4,
      section: '4.7',
      name: '电小天线 Chu–McLean 单模最小 Q 值（ka = 0.5）',
      inputsSummary: 'ka = 0.50, 线极化单模',
      formulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}',
      computedValue: chu05,
      referenceValue: 10.0,
      unit: '',
      digits: 4,
      tolerance: 1e-6,
      sourceRef: 'McLean (IEEE TAP 1996) 精确解析界',
      modelNote: '当 ka < 0.5 时 Q 随 (ka)⁻³ 暴涨，无源天线带宽存在不可逾越的物理天花板。',
    }),
  );

  // ---- Chapter 5: Phased Arrays & Spatial Sampling ----
  const dMax30 = gratingLobeMaxSpacing(30);
  const chebW = dolphChebyshevWeights(16, 30);
  const chebEta = taperEfficiency(chebW);
  const quant3b = quantizationLossDb(3);
  entries.push(
    makeEntry({
      id: 'CH05-G01',
      chapter: 5,
      section: '5.6',
      name: '30° 扫描角无栅瓣最大归一化间距 (d/λ)_max',
      inputsSummary: 'θ₀ = 30° (sin θ₀ = 0.5)',
      formulaTex: '\\left(\\frac{d}{\\lambda}\\right)_{\\max} = \\frac{1}{1 + |\\sin\\theta_0|}',
      computedValue: dMax30,
      referenceValue: 2 / 3,
      unit: 'λ',
      digits: 5,
      tolerance: 1e-6,
      sourceRef: '空间奈奎斯特采样判据（Mailloux §1.2）',
      modelNote: '超过 0.6667λ 后第一栅瓣必然跨入可见区，造成主波束能量泄露。',
    }),
    makeEntry({
      id: 'CH05-G02',
      chapter: 5,
      section: '5.8',
      name: '16 元 −30 dB 道尔夫–切比雪夫阵列口径效率 η_t',
      inputsSummary: 'N = 16, SLL = −30 dB',
      formulaTex: '\\eta_{\\mathrm{t}} = \\frac{(\\sum w_n)^2}{N\\sum w_n^2}',
      computedValue: chebEta,
      referenceValue: 0.858,
      unit: '',
      digits: 4,
      tolerance: 0.015,
      sourceRef: 'Dolph (1946) / Balanis §6.8 切比雪夫加权效率',
      modelNote: '压低副瓣 16.8 dB 的代价是口径效率由 1.00 降至 ~0.86 且主瓣展宽。',
    }),
    makeEntry({
      id: 'CH05-G03',
      chapter: 5,
      section: '5.10',
      name: '3 位数字移相器平均相位量化增益损失',
      inputsSummary: 'B = 3 bit（最小步进 45°）',
      formulaTex: 'L_{\\mathrm{q}} = -10\\lg\\!\\left[\\operatorname{sinc}^2\\!\\left(\\frac{1}{2^B}\\right)\\right]',
      computedValue: quant3b,
      referenceValue: 0.2254,
      unit: 'dB',
      digits: 4,
      tolerance: 0.005,
      sourceRef: 'Mailloux 相控阵量化误差理论（π²/(3·2²ᴮ) 精确展开）',
      modelNote: '3 bit 仅损失约 0.23 dB 主瓣增益，但会抬高寄生量化副瓣电平。',
    }),
  );

  // ---- Chapter 6: Aperture, Reflector & Ruze ----
  const cosLineEta = lineTaperEfficiency('cosine');
  const ruzeFast = ruzeLossDb(2.2, 1.4);
  const ruzePeak = ruzePeakFreqGhz(2.2);
  const optFd = optimumFOverD(2);
  entries.push(
    makeEntry({
      id: 'CH06-G01',
      chapter: 6,
      section: '6.3',
      name: '一维余弦锥削线口径幅度效率 η_t',
      inputsSummary: 'E_a(x) = cos(πx/L)',
      formulaTex: '\\eta_{\\mathrm{t}} = \\frac{8}{\\pi^2}',
      computedValue: cosLineEta,
      referenceValue: 8 / (Math.PI * Math.PI),
      unit: '',
      digits: 5,
      tolerance: 1e-5,
      sourceRef: '连续口径傅里叶积分精确解析值 8/π² ≈ 0.81057',
      modelNote: '首副瓣由 −13.26 dB 降至 −23.0 dB，口径效率降至 81.1%。',
    }),
    makeEntry({
      id: 'CH06-G02',
      chapter: 6,
      section: '6.6',
      name: 'FAST 反射面在 1.4 GHz 的 Ruze 表面精度损耗',
      inputsSummary: 'ε_rms = 2.2 mm, f = 1.4 GHz (λ = 214.1 mm)',
      formulaTex: 'L_{\\mathrm{Ruze}} = 685.8\\left(\\frac{\\varepsilon}{\\lambda}\\right)^2\\ \\mathrm{dB}',
      computedValue: ruzeFast,
      referenceValue: 0.0724,
      unit: 'dB',
      digits: 4,
      tolerance: 0.002,
      sourceRef: `Ruze (Proc. IEEE 1966)；该精度最优峰值频点 ≈ ${ruzePeak.toFixed(1)} GHz`,
      modelNote: 'L 波段损耗极小（<0.08 dB），而工作频率越高，误差按 f² 急剧放大。',
    }),
    makeEntry({
      id: 'CH06-G03',
      chapter: 6,
      section: '6.5',
      name: '抛物面反射面最优口径效率（cos²θ 馈源模型）',
      inputsSummary: 'n = 2 馈源方向图，扫描最优 F/D',
      formulaTex: '\\eta_{\\mathrm{ap}} = \\eta_{\\mathrm{s}} \\cdot \\eta_{\\mathrm{i}}',
      computedValue: optFd.etaProduct,
      referenceValue: 0.815,
      unit: '',
      digits: 4,
      tolerance: 0.02,
      sourceRef: `Silver / Balanis §15.4（最优 F/D ≈ ${optFd.fOverD.toFixed(2)}）`,
      modelNote: '溢漏效率与照射效率互为消长，无遮挡理想抛物面乘积极大值约 81.5%。',
    }),
  );

  // ---- Chapter 7: Microstrip Patch Antennas ----
  const patch245 = designPatch(2.45e9, 4.4, 1.6);
  const epsEffRef = effectivePermittivity(patch245.WMm, 1.6, 4.4);
  const inset50 = feedPointForR(200, patch245.LMm, 50);
  entries.push(
    makeEntry({
      id: 'CH07-G01',
      chapter: 7,
      section: '7.1',
      name: '2.45 GHz FR-4 微带贴片推荐辐射宽 W',
      inputsSummary: 'f₀ = 2.45 GHz, ε_r = 4.4, h = 1.6 mm',
      formulaTex: 'W = \\frac{c_0}{2 f_0}\\sqrt{\\frac{2}{\\varepsilon_{\\mathrm{r}} + 1}}',
      computedValue: patch245.WMm,
      referenceValue: 37.259,
      unit: 'mm',
      digits: 3,
      tolerance: 0.05,
      sourceRef: 'Balanis §14.2 传输线模型解析式',
      modelNote: `有效介电常数 ε_eff = ${epsEffRef.toFixed(3)}，边缘延伸 ΔL = ${patch245.dLMm.toFixed(3)} mm。`,
    }),
    makeEntry({
      id: 'CH07-G02',
      chapter: 7,
      section: '7.1',
      name: '2.45 GHz FR-4 微带贴片物理谐振长度 L',
      inputsSummary: 'f₀ = 2.45 GHz, ε_r = 4.4, h = 1.6 mm',
      formulaTex: 'L = \\frac{c_0}{2 f_0 \\sqrt{\\varepsilon_{\\mathrm{eff}}}} - 2\\Delta L',
      computedValue: patch245.LMm,
      referenceValue: 28.83,
      unit: 'mm',
      digits: 2,
      tolerance: 0.15,
      sourceRef: 'Hammerstad 边缘电容修正传输线模型',
      modelNote: '若忽略 2ΔL 边缘效应，谐振频率将系统性偏低约 4%–6%。',
    }),
    makeEntry({
      id: 'CH07-G03',
      chapter: 7,
      section: '7.3',
      name: '凹槽内嵌馈电 50 Ω 匹配深度比 x₀/L（R_edge = 200 Ω）',
      inputsSummary: 'R_edge = 200 Ω → R_in = 50 Ω',
      formulaTex: 'R_{\\mathrm{in}}(x_0) = R_{\\mathrm{edge}}\\cos^2\\!\\left(\\frac{\\pi x_0}{L}\\right)',
      computedValue: inset50 / patch245.LMm,
      referenceValue: 1 / 3,
      unit: '',
      digits: 5,
      tolerance: 1e-4,
      sourceRef: 'cos²(π/3) = 1/4 精确匹配解析解',
      modelNote: '从贴片边缘向中心内嵌 L/3 处，输入电阻正好降至边缘阻抗的 1/4。',
    }),
  );

  // ---- Chapter 8: MIMO, ECC & Measurement ----
  const eccHalf = eccIsotropic3D(0.5);
  const ff28G = farFieldDistanceM(0.2, 28);
  const fsplMeas = freeSpacePathLossDb(10, 10);
  entries.push(
    makeEntry({
      id: 'CH08-G01',
      chapter: 8,
      section: '8.2',
      name: '三维各向同性散射场半波长间距包络相关系数 ECC',
      inputsSummary: 'd/λ = 0.50（理想无耦双天线）',
      formulaTex: '\\rho_e = \\operatorname{sinc}^2\\!\\left(\\frac{2d}{\\lambda}\\right)',
      computedValue: eccHalf.rhoE,
      referenceValue: 0.0,
      unit: '',
      digits: 6,
      tolerance: 1e-6,
      sourceRef: 'Clarke/Jakes 三维均匀角谱理论零点',
      modelNote: 'd = 0.5λ 是首个理论零相关点；但真实手机有耗互耦下必须用方向图积分核校。',
    }),
    makeEntry({
      id: 'CH08-G02',
      chapter: 8,
      section: '8.5',
      name: '28 GHz 口径 D = 20 cm 阵列夫琅禾费远场距离 R_ff',
      inputsSummary: 'D = 0.20 m, f = 28 GHz (λ = 10.71 mm)',
      formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda}',
      computedValue: ff28G,
      referenceValue: 7.4718,
      unit: 'm',
      digits: 4,
      tolerance: 0.01,
      sourceRef: 'IEEE Std 149 暗室远场 π/8 相位误差判据',
      modelNote: '毫米波大口径阵列极易落入近场区，推动近远场变换与 XL-MIMO 球面聚焦研究。',
    }),
    makeEntry({
      id: 'CH08-G03',
      chapter: 8,
      section: '8.6',
      name: '10 GHz 10 m 微波暗室自由空间传输损耗',
      inputsSummary: 'f = 10 GHz, R = 10 m',
      formulaTex: 'L_{\\mathrm{fs}} = 20\\lg\\!\\left(\\frac{4\\pi R}{\\lambda}\\right)',
      computedValue: fsplMeas,
      referenceValue: 72.4478,
      unit: 'dB',
      digits: 4,
      tolerance: 0.01,
      sourceRef: '三两天线绝对增益法 Friis 校准基准',
      modelNote: '精确扣除路径损耗是三两天线法标定标准增益喇叭的关键环节。',
    }),
  );

  // ---- Chapter 9: Ground, Fresnel & Horizon ----
  const r1Mid = fresnelRadiusM(1, C0 / 2.4e9, 5000, 5000);
  const hor100m = horizonDistanceKm(100, 4 / 3);
  const bulge10km = earthBulgeM(5, 5, 4 / 3);
  const propFspl = propFsplDb(900e6, 10000);
  entries.push(
    makeEntry({
      id: 'CH09-G01',
      chapter: 9,
      section: '9.3',
      name: '2.4 GHz 10 km 链路中点第一菲涅耳区半径 r₁',
      inputsSummary: 'f = 2.4 GHz, d₁ = d₂ = 5 km',
      formulaTex: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}}',
      computedValue: r1Mid,
      referenceValue: 17.6716,
      unit: 'm',
      digits: 4,
      tolerance: 0.02,
      sourceRef: 'ITU-R P.526 菲涅耳椭球解析式（0.6r₁ 净空 ≈ 10.60 m）',
      modelNote: `同链路 900 MHz 自由空间损耗基准为 ${propFspl.toFixed(2)} dB。`,
    }),
    makeEntry({
      id: 'CH09-G02',
      chapter: 9,
      section: '9.2',
      name: '标准大气 k = 4/3 下 100 m 铁塔无线电视距 d_h',
      inputsSummary: 'h = 100 m, k_e = 4/3 (a_e = 8494.7 km)',
      formulaTex: 'd_{\\mathrm{h}} = \\sqrt{2 k_{\\mathrm{e}} R_{\\mathrm{E}} h}',
      computedValue: hor100m,
      referenceValue: 41.218,
      unit: 'km',
      digits: 3,
      tolerance: 0.05,
      sourceRef: '4.12√h(m) 标准无线电视距基准',
      modelNote: '因标准大气向上变稀引起射线微向下弯，无线电视距比几何视距多约 15%。',
    }),
    makeEntry({
      id: 'CH09-G03',
      chapter: 9,
      section: '9.2',
      name: '10 km 链路中点等效地球曲率隆起高度（k = 4/3）',
      inputsSummary: 'd₁ = d₂ = 5 km, k_e = 4/3',
      formulaTex: 'h_{\\mathrm{b}} = \\frac{d_1 d_2}{2 k_{\\mathrm{e}} R_{\\mathrm{E}}}',
      computedValue: bulge10km,
      referenceValue: 1.4715,
      unit: 'm',
      digits: 4,
      tolerance: 0.01,
      sourceRef: '抛物线球面地球隆起解析近似',
      modelNote: '在微波中继净空核算中，地球隆起与山峰高程共同占用第一菲涅耳余隙。',
    }),
  );

  // ---- Chapter 10: Troposphere, Gas & Rain ----
  const nStd = refractivityN(1013.25, 288.15, 10.1);
  const keStd = keFromGradient(-39.2);
  const tRain3dB = rainNoiseTempK(3.0103, 275);
  const rain20G = specificRain(20, 25, 'H');
  entries.push(
    makeEntry({
      id: 'CH10-G01',
      chapter: 10,
      section: '10.1',
      name: '海平面标准大气折射率 N（ITU-R P.453）',
      inputsSummary: 'P = 1013.25 hPa, T = 288.15 K, e = 10.1 hPa',
      formulaTex: 'N = 77.6\\frac{P}{T} + 3.7325\\times 10^5 \\frac{e}{T^2}',
      computedValue: nStd,
      referenceValue: 318.23,
      unit: 'N-unit',
      digits: 2,
      tolerance: 0.3,
      sourceRef: `ITU-R P.453-14 标准海平面参考大气（dN/dh=−39.2 → k_e=${keStd.toFixed(3)}）`,
      modelNote: '干项约占 85%，湿项随温度与水汽压剧烈变化并主导大气波导形成。',
    }),
    makeEntry({
      id: 'CH10-G02',
      chapter: 10,
      section: '10.4',
      name: '3 dB 降雨衰减引起的附加天空噪声温度',
      inputsSummary: 'A_r = 3.0103 dB (损耗因子 2), T_m = 275 K',
      formulaTex: 'T_{\\mathrm{rain}} = T_{\\mathrm{m}}(1 - 10^{-A_{\\mathrm{r}}/10})',
      computedValue: tRain3dB,
      referenceValue: 137.5,
      unit: 'K',
      digits: 2,
      tolerance: 0.05,
      sourceRef: '基尔霍夫辐射吸收平衡方程（T_m/2 精确值）',
      modelNote: '3 dB 雨衰不仅削弱信号 3 dB，还把低噪接收系统的噪声底抬高数倍。',
    }),
    makeEntry({
      id: 'CH10-G03',
      chapter: 10,
      section: '10.3',
      name: '20 GHz 中雨（25 mm/h 水平极化）比衰减 γ_R',
      inputsSummary: 'f = 20 GHz, R = 25 mm/h, 水平极化 H',
      formulaTex: '\\gamma_{\\mathrm{R}} = k R^{\\alpha}',
      computedValue: rain20G,
      referenceValue: 2.751,
      unit: 'dB/km',
      digits: 3,
      tolerance: 0.01,
      sourceRef: 'ITU-R P.838-3 精确幂律表（20 GHz: k_H=0.09164, α_H=1.0568）',
      modelNote: '水平扁椭球雨滴对水平极化衰减大于垂直极化，引发雨致交叉极化 XPD 恶化。',
    }),
  );

  // ---- Chapter 11: Ionosphere, Faraday & GNSS ----
  const fp1e12 = plasmaFreqMhz(1e12);
  const disp10 = plasmaDispersion(10, fp1e12);
  const faraday435 = faradayFromTec(435, 50, 40);
  const gnssL1 = gnssSingleFreq(1575.42, 50);
  const ifCombo = ionoFreeCombo(1575.42, 1227.6);
  entries.push(
    makeEntry({
      id: 'CH11-G01',
      chapter: 11,
      section: '11.2',
      name: '电子密度 N_e = 10¹² m⁻³ 对应等离子体频率 f_p',
      inputsSummary: 'N_e = 1.0 × 10¹² m⁻³',
      formulaTex: 'f_p = \\frac{1}{2\\pi}\\sqrt{\\frac{N_e e^2}{\\varepsilon_0 m_e}}',
      computedValue: fp1e12,
      referenceValue: 8.9787,
      unit: 'MHz',
      digits: 4,
      tolerance: 0.002,
      sourceRef: `CODATA 基本电荷/电子质量精确值（10 MHz 时 n = ${disp10.n.toFixed(4)}）`,
      modelNote: '短波垂测临界频率 foF2 直接由 F2 层峰值电子密度 N_mF2 决定。',
    }),
    makeEntry({
      id: 'CH11-G02',
      chapter: 11,
      section: '11.5',
      name: '435 MHz 卫星下行法拉第极化旋转角（50 TECU）',
      inputsSummary: 'f = 435 MHz, STEC = 50 TECU, B_L = 40 μT',
      formulaTex: '\\Omega = \\frac{2.365\\times 10^4}{f^2} B_L \\cdot \\mathrm{STEC}',
      computedValue: faraday435.omegaDeg,
      referenceValue: 143.21,
      unit: '°',
      digits: 2,
      tolerance: 0.25,
      sourceRef: 'ITU-R P.531 磁离子法拉第旋转解析解',
      modelNote: 'UHF/VHF 线极化波极易旋转 90° 导致完全正交失配，故卫星通信普遍选用圆极化。',
    }),
    makeEntry({
      id: 'CH11-G03',
      chapter: 11,
      section: '11.5',
      name: 'GNSS L1 单频电离层群延迟（50 TECU）',
      inputsSummary: 'f_L1 = 1575.42 MHz, STEC = 50 TECU',
      formulaTex: '\\Delta R_{\\mathrm{iono}} = \\frac{40.3\\,\\mathrm{STEC}}{f^2}',
      computedValue: gnssL1.codeDelayM,
      referenceValue: 8.12,
      unit: 'm',
      digits: 3,
      tolerance: 0.01,
      sourceRef: `GPS/北斗双频消电离层基准（L1/L2 无电离层组合噪声放大 ${ifCombo.noiseAmp.toFixed(3)}×）`,
      modelNote: '单频定位米级主误差源；双频组合可消除一阶 1/f² 延迟，代价是热噪声放大 ~2.98×。',
    }),
  );

  // ---- Chapter 12: Mobile Fading Channels & RIS ----
  const fm120 = maxDopplerHz(120, 2.4e9);
  const tc120 = coherenceTimeS(fm120, 'geom');
  const rayleigh99 = fadeMarginDb(0.01, -Infinity);
  const ris1bit = risQuantLossDb(1);
  entries.push(
    makeEntry({
      id: 'CH12-G01',
      chapter: 12,
      section: '12.4',
      name: '高铁/高速 120 km/h 在 2.4 GHz 的最大多普勒频移 f_m',
      inputsSummary: 'v = 120 km/h (33.33 m/s), f = 2.4 GHz',
      formulaTex: 'f_m = \\frac{v}{\\lambda} = \\frac{v f}{c_0}',
      computedValue: fm120,
      referenceValue: 266.851,
      unit: 'Hz',
      digits: 3,
      tolerance: 0.05,
      sourceRef: `Rappaport §5.1 多普勒基准（几何平均相干时间 T_c ≈ ${(tc120 * 1e3).toFixed(2)} ms）`,
      modelNote: '相干时间仅约 1.6 ms，决定了 5G NR 导频密度与信道估计更新速率。',
    }),
    makeEntry({
      id: 'CH12-G02',
      chapter: 12,
      section: '12.2',
      name: '瑞利衰落信道 99% 可用度（1% 中断）所需衰落余量',
      inputsSummary: 'P_out = 0.01, Rayleigh (K = −∞ dB)',
      formulaTex: 'M_{\\mathrm{Rayleigh}} = -10\\lg\\!\\left[-\\ln(1 - P_{\\mathrm{out}})\\right]',
      computedValue: rayleigh99,
      referenceValue: 19.978,
      unit: 'dB',
      digits: 3,
      tolerance: 0.02,
      sourceRef: '指数分布精确分位数（工程口诀“每降一个数量级多 10 dB 余量”）',
      modelNote: '无分集单天线对抗 1% 深度衰落需耗费 ~20 dB 发射余量，凸显 MIMO 分集价值。',
    }),
    makeEntry({
      id: 'CH12-G03',
      chapter: 12,
      section: '12.6',
      name: '1-bit 二值相位量化智能超表面（RIS）波束增益损失',
      inputsSummary: 'B = 1 bit（0 / π 两态相移）',
      formulaTex: 'L_{\\mathrm{RIS,1bit}} = -10\\lg\\!\\left(\\frac{4}{\\pi^2}\\right)',
      computedValue: ris1bit,
      referenceValue: 3.9224,
      unit: 'dB',
      digits: 4,
      tolerance: 0.01,
      sourceRef: '1-bit 相位量化相干叠加解析损耗（2/π 幅度因子平方 = 4/π²）',
      modelNote: '1-bit RIS 硬件成本极低但损失 ~3.92 dB 反射增益，2-bit 即可把损失压至 ~0.91 dB。',
    }),
  );

  const livePassedCount = entries.filter((e) => e.passed).length;
  cachedLiveSuite = {
    liveEntries: entries,
    livePassedCount,
    liveTotalCount: entries.length,
    totalCatalogChecks: BOOK_IMPRINT.totalGoldenChecks,
    computedAtIso: new Date().toISOString(),
  };
  return cachedLiveSuite;
}

export function exportBenchmarksCsv(entries: readonly GoldenBenchmarkEntry[]): string {
  const headers = [
    '基准编号',
    '章节',
    '小节',
    '基准项目',
    '输入工况',
    '内核实时计算值',
    '解析/文献参考值',
    '偏差',
    '状态',
    'LaTeX 公式',
    '权威出处',
  ];
  const rows = entries.map((e) => [
    e.id,
    `第 ${e.chapter} 章`,
    `§${e.section}`,
    e.name,
    e.inputsSummary,
    e.computedText,
    e.referenceText,
    e.deviationText,
    e.passed ? '通过' : '超差',
    e.formulaTex,
    e.sourceRef,
  ]);
  return rowsToCsv(headers, rows);
}

export function exportBenchmarksJson(summary: GoldenBenchmarkSuiteSummary): string {
  return toPrettyJson({
    book: BOOK_IMPRINT.title,
    conventions: BOOK_IMPRINT.conventions,
    computedAt: summary.computedAtIso,
    totalCatalogChecks: summary.totalCatalogChecks,
    liveVerifiedCount: summary.liveTotalCount,
    livePassedCount: summary.livePassedCount,
    benchmarks: summary.liveEntries.map((e) => ({
      id: e.id,
      chapter: e.chapter,
      section: e.section,
      name: e.name,
      inputs: e.inputsSummary,
      formulaTex: e.formulaTex,
      computedValue: e.computedValue,
      referenceValue: e.referenceValue,
      unit: e.unit,
      tolerance: e.tolerance,
      passed: e.passed,
      sourceRef: e.sourceRef,
      modelNote: e.modelNote,
    })),
  });
}
