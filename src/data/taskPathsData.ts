import {
  BOOK_CHAPTERS,
  getChapterMeta,
  type ActiveChapter,
  type BookReaderState,
} from './bookCatalog.ts';
import {
  classifySectionPedagogyTier,
  type LearningDepthMode,
  type PedagogyTier,
} from '../utils/learningDepth.ts';

export type TaskAudienceFilter = 'all' | 'undergrad' | 'grad';

export interface TaskPathStep {
  id: string;
  chapter: ActiveChapter;
  section: string;
  roleTitle: string;
  whyNeeded: string;
  prerequisiteNote: string;
  keyFormulaTex: string;
  estimatedMin: number;
}

export interface CrossChapterTaskPath {
  id: string;
  title: string;
  shortTitle: string;
  audience: 'undergrad' | 'grad' | 'both';
  primaryTier: PedagogyTier;
  domainTag: string;
  problemStatement: string;
  deliverableSummary: string;
  steps: TaskPathStep[];
}

export const CROSS_CHAPTER_TASK_PATHS: CrossChapterTaskPath[] = [
  {
    id: 'ka-satcom-link',
    title: '设计 Ka 频段高通量卫星星地测控链路',
    shortTitle: 'Ka 星地测控链路',
    audience: 'both',
    primaryTier: 'grad-ext',
    domainTag: '星地通信 · 20/30 GHz',
    problemStatement:
      '在 99.9% 年可用度约束下，统筹地面大口径抛物面天线、馈源照射效率、对流层降雨衰减与天空噪声温升，闭合星地链路载噪比余量。',
    deliverableSummary:
      '产出地面站口径与 G/T 选型、降雨衰减统计余量及 ACM 自适应调制切换门限。',
    steps: [
      {
        id: 'ka-1',
        chapter: 3,
        section: '3.7',
        roleTitle: '建立 G/T 品质因数与热噪声底',
        whyNeeded: '卫星下行接收受限于系统噪声温度 T_sys，必须先掌握天线噪声温度与有效口径换算。',
        prerequisiteNote: '前置：§3.2 方向性系数与增益',
        keyFormulaTex: '(G/T)_{\\rm dB/K} = G_{\\mathrm{dBi}} - 10\\lg(T_{\\mathrm{sys}}/1\\,\\mathrm{K})',
        estimatedMin: 12,
      },
      {
        id: 'ka-2',
        chapter: 6,
        section: '6.4',
        roleTitle: '确定抛物面反射面口径与照射/溢漏权衡',
        whyNeeded: '在边缘锥削 −10 dB 附近取得口径效率极大值，同时核校 Ruze 面板精度损耗。',
        prerequisiteNote: '前置：§6.2 口径二维傅里叶变换',
        keyFormulaTex: 'G = \\eta_{\\mathrm{ap}}\\left(\\frac{\\pi D}{\\lambda}\\right)^2 \\exp\\!\\left[-\\left(\\frac{4\\pi\\varepsilon}{\\lambda}\\right)^2\\right]',
        estimatedMin: 15,
      },
      {
        id: 'ka-3',
        chapter: 10,
        section: '10.3',
        roleTitle: '评估 Ka 频段雨衰与天空噪声双重恶化',
        whyNeeded: '降雨不仅带来 ITU-R P.838/P.618 路径衰减，还使天线视向亮温跃升，双重压低 C/N0。',
        prerequisiteNote: '前置：§10.2 氧气与水汽吸收窗口',
        keyFormulaTex: 'T_{\\mathrm{rain}} = T_{\\mathrm{m}}\\left(1 - 10^{-A_{\\mathrm{r}}/10}\\right)',
        estimatedMin: 16,
      },
      {
        id: 'ka-4',
        chapter: 10,
        section: '10.6',
        roleTitle: '星地链路可用度预算与 ACM 编码余量',
        whyNeeded: '将晴空余量、雨衰分布与自适应调制编码联动，验证 99.9% 可用度闭合。',
        prerequisiteNote: '前置：§3.6 弗里斯传输公式',
        keyFormulaTex: '\\frac{C}{N_0} = \\mathrm{EIRP} - L_{\\mathrm{fs}} - L_{\\mathrm{atmo}} + \\frac{G}{T_{\\mathrm{sys}}} - k_{\\mathrm{B}}',
        estimatedMin: 14,
      },
      {
        id: 'ka-5',
        chapter: 12,
        section: '12.7',
        roleTitle: '端到端无线系统综合指标校核',
        whyNeeded: '在全书综合设计台中联调发端 EIRP、信道损耗与收端解调门限，导出工程报告。',
        prerequisiteNote: '前置：§12.1 大尺度路径损耗',
        keyFormulaTex: 'M_{\\mathrm{link}} = P_{\\mathrm{r}} - P_{\\mathrm{sens}} \\ge M_{\\mathrm{req}}',
        estimatedMin: 18,
      },
    ],
  },
  {
    id: 'mmwave-phased-array',
    title: '设计 28 GHz 毫米波相控阵雷达与 5G 终端前端',
    shortTitle: '28 GHz 毫米波相控阵',
    audience: 'grad',
    primaryTier: 'frontier',
    domainTag: '相控阵 · 毫米波 AiP',
    problemStatement:
      '面向 ±45° 宽角电扫描与低副瓣需求，解决无栅瓣阵元间距约束、微带封装贴片带宽瓶颈、超大规模近场球面失配与毫米波路径遮挡。',
    deliverableSummary:
      '产出阵元间距与切比雪夫加权表、AiP 贴片基板方案及近场聚焦/RIS 补盲评估。',
    steps: [
      {
        id: 'mm-1',
        chapter: 5,
        section: '5.6',
        roleTitle: '锁定无栅瓣最大阵元间距判据',
        whyNeeded: '大角度扫描时空间采样混叠会引入与主瓣等高的栅瓣，先用可见区界定 d/λ 上限。',
        prerequisiteNote: '前置：§5.3 N 元均匀直线阵与 §5.4 可见区',
        keyFormulaTex: '\\frac{d}{\\lambda} < \\frac{1}{1 + |\\sin\\theta_0|}',
        estimatedMin: 14,
      },
      {
        id: 'mm-2',
        chapter: 5,
        section: '5.8',
        roleTitle: '切比雪夫/泰勒低副瓣加权与口径效率折衷',
        whyNeeded: '把副瓣压低至 −25 dB 以下，并量化主瓣展宽与口径效率下降的帕累托代价。',
        prerequisiteNote: '前置：§5.5 电子扫描与波束展宽',
        keyFormulaTex: '\\eta_{\\mathrm{t}} = \\frac{\\left(\\sum_n |w_n|\\right)^2}{N\\sum_n |w_n|^2}',
        estimatedMin: 15,
      },
      {
        id: 'mm-3',
        chapter: 7,
        section: '7.6',
        roleTitle: '微带贴片腔模与毫米波 AiP 封装宽带化',
        whyNeeded: '结合传输线模型与高/低介电基板权衡，避免高 Q 窄带与表面波激发。',
        prerequisiteNote: '前置：§7.1 有效介电常数与 §7.5 基片权衡',
        keyFormulaTex: 'L_{\\mathrm{eff}} = \\frac{c_0}{2 f_0 \\sqrt{\\varepsilon_{\\mathrm{eff}}}}',
        estimatedMin: 14,
      },
      {
        id: 'mm-4',
        chapter: 8,
        section: '8.1',
        roleTitle: '核校 XL-MIMO 瑞利距离与近场球面聚焦',
        whyNeeded: '28 GHz 大口径阵列瑞利距离可达数十米，平面波假设失效时需改用球面相位补偿。',
        prerequisiteNote: '前置：§2.6 远场判据 2D²/λ',
        keyFormulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda}',
        estimatedMin: 15,
      },
      {
        id: 'mm-5',
        chapter: 12,
        section: '12.6',
        roleTitle: '评估毫米波遮挡与智能超表面 RIS 级联补盲',
        whyNeeded: '理解 RIS 级联路径损耗乘积律（1/d₁²d₂²）及其面积增益平衡点。',
        prerequisiteNote: '前置：§12.1 毫米波路径损耗',
        keyFormulaTex: 'P_{\\mathrm{r,RIS}} \\propto \\frac{N_{\\mathrm{RIS}}^2}{d_1^2 d_2^2}',
        estimatedMin: 15,
      },
    ],
  },
  {
    id: 'hf-skywave-2000km',
    title: '规划 2000 km 短波电离层天波应急通信链路',
    shortTitle: '2000 km 短波天波链路',
    audience: 'undergrad',
    primaryTier: 'ug-core',
    domainTag: '短波天波 · 3–30 MHz',
    problemStatement:
      '无卫星与光纤依托下，利用高空电离层 F2 层折返实现 2000 km 跨省通信，合理选择架设高度、工作频率窗口（LUF–MUF）并规避寂静区。',
    deliverableSummary:
      '产出昼夜双频段选频方案、天线架设仰角与 2000 km 一跳链路可行性报告。',
    steps: [
      {
        id: 'hf-1',
        chapter: 4,
        section: '4.2',
        roleTitle: '利用地面镜像确定水平振子起飞仰角',
        whyNeeded: '短波水平半波振子距地高度直接决定主瓣仰角，从而匹配 2000 km 一跳入射角。',
        prerequisiteNote: '前置：§4.1 半波振子 73.08 Ω',
        keyFormulaTex: 'F_{\\mathrm{g}}(\\Delta) = 2\\sin(kh\\sin\\Delta)',
        estimatedMin: 12,
      },
      {
        id: 'hf-2',
        chapter: 11,
        section: '11.1',
        roleTitle: '掌握查普曼电离层 D/E/F1/F2 昼夜演化',
        whyNeeded: '白天 D 层吸收剧增、夜间 F2 层电子密度回落，同一频率无法昼夜通用。',
        prerequisiteNote: '前置：§1.7 频谱与波长尺标',
        keyFormulaTex: 'N_e(z,\\chi) = N_m \\exp\\!\\left[\\tfrac{1}{2}(1 - z - \\sec\\chi\\,\\mathrm{e}^{-z})\\right]',
        estimatedMin: 12,
      },
      {
        id: 'hf-3',
        chapter: 11,
        section: '11.2',
        roleTitle: '推导冷等离子体折射率色散与临界频率',
        whyNeeded: '明确为何频率高于临界频率 f_c 时垂直入射波会穿透电离层进入深空。',
        prerequisiteNote: '前置：§11.1 电离层分层',
        keyFormulaTex: 'n = \\sqrt{1 - \\left(\\frac{f_p}{f}\\right)^2},\\quad f_p \\approx 8.979\\sqrt{N_e}',
        estimatedMin: 14,
      },
      {
        id: 'hf-4',
        chapter: 11,
        section: '11.3',
        roleTitle: '计算正割律 MUF、D 层吸收 LUF 与寂静区',
        whyNeeded: '在“高于 MUF 穿透”与“低于 LUF 被 D 层吸干”之间锁定最佳可用频率 FOT。',
        prerequisiteNote: '前置：§11.3 射线追踪与跳距',
        keyFormulaTex: '\\mathrm{MUF} = f_c \\sec\\varphi_0',
        estimatedMin: 15,
      },
    ],
  },
  {
    id: 'handset-mimo-verify',
    title: '手机多天线（MIMO）小型化布局与暗室实测验证',
    shortTitle: '手机 MIMO 与暗室验证',
    audience: 'both',
    primaryTier: 'grad-ext',
    domainTag: '终端天线 · 测量工程',
    problemStatement:
      '在毫米级手机净空内布置多副天线，权衡 Chu 物理尺寸极限、S11 匹配与辐射效率陷阱、互耦 ECC 失真，并设计严谨的暗室与 VNA 测量流程。',
    deliverableSummary:
      '产出终端净空带宽上界评估、方向图积分 ECC 核验与 VNA SOL 校准不确定度清单。',
    steps: [
      {
        id: 'hm-1',
        chapter: 3,
        section: '3.3',
        roleTitle: '区分回波损耗 S11 匹配与真实辐射效率',
        whyNeeded: '避免把 50 Ω 欧姆耗散误判为天线辐射良好，建立史密斯圆图与 VSWR 带宽基准。',
        prerequisiteNote: '前置：§3.2 辐射效率与增益',
        keyFormulaTex: '\\eta_{\\mathrm{tot}} = (1 - |\\Gamma|^2)\\,\\eta_{\\mathrm{rad}}',
        estimatedMin: 12,
      },
      {
        id: 'hm-2',
        chapter: 4,
        section: '4.7',
        roleTitle: '用 Chu–McLean 极限评估终端净空带宽物理上限',
        whyNeeded: '任何无源单模小型化设计都无法绕开包围球尺寸 ka 决定的最小储能 Q 值。',
        prerequisiteNote: '前置：§3.3 输入阻抗与匹配',
        keyFormulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}',
        estimatedMin: 14,
      },
      {
        id: 'hm-3',
        chapter: 8,
        section: '8.1',
        roleTitle: '识破有耗天线 S 参数计算 ECC 的经典陷阱',
        whyNeeded: '当终端天线效率偏低时，S 参数公式会给出虚假的低相关性，必须改用嵌入方向图积分。',
        prerequisiteNote: '前置：§8.1 MIMO SVD 与信道容量',
        keyFormulaTex: '\\rho_e = \\frac{\\left|\\iint \\mathbf{E}_1 \\cdot \\mathbf{E}_2^*\\,\\mathrm{d}\\Omega\\right|^2}{\\iint |\\mathbf{E}_1|^2\\,\\mathrm{d}\\Omega \\iint |\\mathbf{E}_2|^2\\,\\mathrm{d}\\Omega}',
        estimatedMin: 15,
      },
      {
        id: 'hm-4',
        chapter: 8,
        section: '8.7',
        roleTitle: '执行 VNA 单端口 SOL 校准与暗室增益比对',
        whyNeeded: '剔除测试线缆与定向耦合器系统误差，并按 RSS 合成测量不确定度预算。',
        prerequisiteNote: '前置：§8.4 暗室静区与远场条件',
        keyFormulaTex: '\\Gamma_{\\mathrm{meas}} = e_{00} + \\frac{e_{10}e_{01}\\Gamma_{\\mathrm{true}}}{1 - e_{11}\\Gamma_{\\mathrm{true}}}',
        estimatedMin: 14,
      },
    ],
  },
  {
    id: 'terrain-microwave-relay',
    title: '复杂山地微波中继站与低空视距链路净空勘察',
    shortTitle: '山地微波中继净空勘察',
    audience: 'undergrad',
    primaryTier: 'ug-core',
    domainTag: '近地传播 · 微波中继',
    problemStatement:
      '在跨山谷微波中继链路中，结合地球曲率隆起、第一菲涅耳区 0.6r₁ 净空准则、地面双径干涉断点与山脊刃形绕射损耗，确定最优铁塔架设高度。',
    deliverableSummary:
      '产出铁塔最小架高方案、转折距离风险评估与山峰侵入绕射损耗预算。',
    steps: [
      {
        id: 'mr-1',
        chapter: 9,
        section: '9.2',
        roleTitle: '计算自由空间基准路损与几何视距极限',
        whyNeeded: '建立链路无遮挡基准，明确地球曲率在十公里级链路上的隆起高度量级。',
        prerequisiteNote: '前置：§3.6 弗里斯传输公式',
        keyFormulaTex: 'L_{\\mathrm{fs}} = 20\\lg\\!\\left(\\frac{4\\pi d}{\\lambda}\\right)',
        estimatedMin: 10,
      },
      {
        id: 'mr-2',
        chapter: 9,
        section: '9.3',
        roleTitle: '核校第一菲涅耳区半径与 0.6r₁ 净空准则',
        whyNeeded: '肉眼光学直视并不代表无绕射损耗，必须为电磁波留出至少 60% 第一菲涅耳椭球净空。',
        prerequisiteNote: '前置：§9.2 等效地球半径 k=4/3',
        keyFormulaTex: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}}',
        estimatedMin: 12,
      },
      {
        id: 'mr-3',
        chapter: 9,
        section: '9.4',
        roleTitle: '分析地面反射与双径断点距离 d⁻⁴ 滚降',
        whyNeeded: '预测接收信号随距离的深衰落谷点，避免中继站恰好落在反相抵消零点。',
        prerequisiteNote: '前置：§9.4 菲涅耳反射系数与布儒斯特角',
        keyFormulaTex: 'd_{\\mathrm{b}} \\approx \\frac{4 h_{\\mathrm{t}} h_{\\mathrm{r}}}{\\lambda}',
        estimatedMin: 13,
      },
      {
        id: 'mr-4',
        chapter: 9,
        section: '9.5',
        roleTitle: '用刃形绕射与科纽螺线定量评估山峰遮挡损耗',
        whyNeeded: '当无法无限增高铁塔时，通过菲涅耳–基尔霍夫参数 v 精确核算额外绕射衰减。',
        prerequisiteNote: '前置：§9.3 第一菲涅耳区',
        keyFormulaTex: 'v = h\\sqrt{\\frac{2(d_1 + d_2)}{\\lambda d_1 d_2}}',
        estimatedMin: 14,
      },
    ],
  },
  {
    id: 'ai-physics-isac',
    title: '物理引导 AI 电磁反演与通感一体化（ISAC）前沿专题',
    shortTitle: 'AI 物理反演与 ISAC 前沿',
    audience: 'grad',
    primaryTier: 'frontier',
    domainTag: '6G 前沿 · AI4EM',
    problemStatement:
      '打通口径傅里叶对偶、物理先验正则化反演与通信-感知联合帕累托前沿，理解如何用麦克斯韦物理约束防止纯黑箱 AI 外推崩溃。',
    deliverableSummary:
      '产出正则化阵流形反演对比结论及带宽–功率联合资源分配下的 ISAC 权衡边界。',
    steps: [
      {
        id: 'ai-1',
        chapter: 2,
        section: '2.6',
        roleTitle: '掌握辐射矢量与源-场线性积分算子结构',
        whyNeeded: '一切电磁反演问题的数学本质，都是辐射积分算子的病态逆问题求解。',
        prerequisiteNote: '前置：§2.3 赫兹偶极子与 §2.6 远场近似',
        keyFormulaTex: '\\mathbf{E}(\\theta,\\phi) \\propto \\iiint \\mathbf{J}(\\mathbf{r}\')\\,\\mathrm{e}^{\\mathrm{j}k\\hat{\\mathbf{r}}\\cdot\\mathbf{r}\'}\\,\\mathrm{d}V\'',
        estimatedMin: 14,
      },
      {
        id: 'ai-2',
        chapter: 6,
        section: '6.2',
        roleTitle: '理解口径场与远场方向图的傅里叶同构',
        whyNeeded: '揭示空间分辨率与口径宽度的测不准极限，奠定阵流形先验与超分辨物理边界。',
        prerequisiteNote: '前置：§6.1 惠更斯等效原理',
        keyFormulaTex: 'f(u,v) = \\iint E_a(x\',y\')\\,\\mathrm{e}^{\\mathrm{j}k(x\'u+y\'v)}\\,\\mathrm{d}x\'\\mathrm{d}y\'',
        estimatedMin: 14,
      },
      {
        id: 'ai-3',
        chapter: 8,
        section: '8.5',
        roleTitle: '对比黑箱代理外推失稳与 Tikhonov 物理引导反演',
        whyNeeded: '在强噪声窄角采样下，验证物理先验如何守住能量守恒与旁瓣物理一致性。',
        prerequisiteNote: '前置：§8.2 自适应波束形成',
        keyFormulaTex: '\\hat{\\mathbf{w}} = \\arg\\min_{\\mathbf{w}} \\|\\mathbf{A}\\mathbf{w} - \\mathbf{y}\\|_2^2 + \\lambda_{\\mathrm{reg}}\\|\\mathbf{L}\\mathbf{w}\\|_2^2',
        estimatedMin: 16,
      },
      {
        id: 'ai-4',
        chapter: 12,
        section: '12.5',
        roleTitle: '剖析 ISAC 通信容量与测距 CRLB 帕累托前沿',
        whyNeeded: '量化带宽 B 对测距克拉美–罗下界的 √B 改进律，以及通信与感知的功率分配折衷。',
        prerequisiteNote: '前置：§12.3 时延扩展与相干带宽',
        keyFormulaTex: '\\sigma_R \\ge \\frac{c_0}{2\\sqrt{8\\pi^2\\,\\mathrm{SNR}\\,\\beta_{\\mathrm{rms}}^2}}',
        estimatedMin: 16,
      },
    ],
  },
];

export function filterTaskPaths(
  audienceFilter: TaskAudienceFilter,
  query = '',
): CrossChapterTaskPath[] {
  const q = query.trim().toLowerCase();
  return CROSS_CHAPTER_TASK_PATHS.filter((path) => {
    if (audienceFilter === 'undergrad' && path.audience === 'grad') return false;
    if (audienceFilter === 'grad' && path.audience === 'undergrad') return false;
    if (!q) return true;
    const hay = [
      path.title,
      path.shortTitle,
      path.domainTag,
      path.problemStatement,
      path.deliverableSummary,
      ...path.steps.map((s) => `${s.section} ${s.roleTitle} ${s.whyNeeded}`),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

export function getTaskPathMetrics(
  path: CrossChapterTaskPath,
  readerState?: Pick<BookReaderState, 'visitedChapters' | 'completedChapters'>,
): {
  totalMinutes: number;
  uniqueChapters: ActiveChapter[];
  visitedStepCount: number;
  completedStepCount: number;
  tierCounts: Record<PedagogyTier, number>;
} {
  const uniqueSet = new Set<ActiveChapter>();
  let totalMinutes = 0;
  let visitedStepCount = 0;
  let completedStepCount = 0;
  const tierCounts: Record<PedagogyTier, number> = {
    'ug-core': 0,
    'grad-ext': 0,
    frontier: 0,
  };

  for (const step of path.steps) {
    uniqueSet.add(step.chapter);
    totalMinutes += step.estimatedMin;
    const tier = classifySectionPedagogyTier(step.chapter, step.section);
    tierCounts[tier] += 1;
    if (readerState?.visitedChapters.includes(step.chapter)) {
      visitedStepCount += 1;
    }
    if (readerState?.completedChapters.includes(step.chapter)) {
      completedStepCount += 1;
    }
  }

  return {
    totalMinutes,
    uniqueChapters: Array.from(uniqueSet).sort((a, b) => a - b),
    visitedStepCount,
    completedStepCount,
    tierCounts,
  };
}

export function getRecommendedPathsForDepth(depthMode: LearningDepthMode): CrossChapterTaskPath[] {
  return filterTaskPaths(depthMode === 'undergrad' ? 'undergrad' : 'grad');
}

export function validateTaskPathAnchors(): Array<{
  pathId: string;
  stepId: string;
  reason: string;
}> {
  const issues: Array<{ pathId: string; stepId: string; reason: string }> = [];
  for (const path of CROSS_CHAPTER_TASK_PATHS) {
    for (const step of path.steps) {
      const ch = BOOK_CHAPTERS.find((c) => c.id === step.chapter);
      if (!ch) {
        issues.push({ pathId: path.id, stepId: step.id, reason: `Unknown chapter ${step.chapter}` });
        continue;
      }
      const sec = ch.sections.find((s) => s.num === step.section);
      if (!sec) {
        issues.push({
          pathId: path.id,
          stepId: step.id,
          reason: `Section ${step.section} not found in Chapter ${step.chapter} (${getChapterMeta(step.chapter).title})`,
        });
      }
    }
  }
  return issues;
}
