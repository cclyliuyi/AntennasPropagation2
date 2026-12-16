import type { ActiveChapter } from './bookCatalog.ts';
import type {
  ChapterMethodologySpec,
  CoreMethodology,
  SourceCourseMeta,
} from '../utils/methodologyTransfer.ts';

export const EE_SOURCE_COURSES: SourceCourseMeta[] = [
  {
    id: 'circuits',
    name: '电路分析与模拟电子技术',
    shortName: '电路与模电',
    coreObjects: '集总电路、复功率、串联谐振 Q 值、互感耦合矩阵',
  },
  {
    id: 'signals-dsp',
    name: '信号与系统 / 数字信号处理',
    shortName: '信号与 DSP',
    coreObjects: '冲激响应与卷积、DTFT/2D-FT、奈奎斯特采样、窗函数与 FIR 滤波',
  },
  {
    id: 'em-microwave',
    name: '电磁场与微波技术',
    shortName: '电磁与微波',
    coreObjects: '麦克斯韦方程、传输线与史密斯圆图、谐振腔本征模、二端口 S 参数',
  },
  {
    id: 'comm-info',
    name: '通信原理与信息论',
    shortName: '通信与信息论',
    coreObjects: '级联噪声与信噪比、香农容量与注水定理、OFDM 与分集抗衰落',
  },
  {
    id: 'prob-stochastic',
    name: '概率论与随机过程',
    shortName: '随机过程',
    coreObjects: '中心极限定理、特征函数、维纳—辛钦定理、极值超越概率',
  },
  {
    id: 'linalg-opt',
    name: '线性代数与最优化方法',
    shortName: '线代与优化',
    coreObjects: '奇异值分解 SVD、特征值微扰、拉格朗日约束最小二乘、子空间投影',
  },
  {
    id: 'optics-thermo',
    name: '物理光学与热力学统计物理',
    shortName: '光学与热统计',
    coreObjects: '菲涅耳衍射与双光束干涉、双折射、基尔霍夫热辐射与热噪声',
  },
  {
    id: 'control-comp',
    name: '自动控制原理与计算方法',
    shortName: '控制与计算',
    coreObjects: '闭环自适应 LMS、CFL 数值稳定性、系统误差校准与差分抵消',
  },
];

export const CORE_METHODOLOGIES: CoreMethodology[] = [
  {
    id: 'T1',
    name: 'T1 源与环境怎样共同决定观测结果',
    shortName: '源、环境与系统响应',
    metaQuestion: '固定电流，改变反射面的位置，原来的观测点还能收到同样的场吗？',
    essence:
      '在线性介质中，把各处电流经格林函数传到观测点的贡献相加。若系统具有空间平移不变性，核只依赖位置差 $\\mathbf r-\\mathbf r^\\prime$，这时可写成空间卷积。一般边界下，核分别依赖源点和观测点。自由空间中的 $R/c$ 是传播延迟，系统对不同历史输入赋予何种权重则由冲激响应决定。',
    sourceCourses: ['em-microwave', 'signals-dsp', 'optics-thermo', 'comm-info'],
    mathSkeletonTex:
      '\\boldsymbol{A}(\\boldsymbol{r},t) = \\frac{\\mu_0}{4\\pi}\\iiint \\frac{\\boldsymbol{J}(\\boldsymbol{r}\',\\,t-R/c)}{R}\\,\\mathrm{d}V\',\\quad y(t) = \\int_0^t x(\\tau)\\,h(t-\\tau)\\,\\mathrm{d}\\tau',
    aiEraValue:
      '比较两个预测模型时，分别改变输入和传播条件，检验输出差异来自哪里。“人与环境共同塑造经历”是一种类比，人的反馈也会改变环境。',
    frontierDomains: ['电磁环境工程与超表面 RIS', '物理神经算子格林函数学习', '雷达与医学逆散射成像'],
  },
  {
    id: 'T2',
    name: 'T2 同一方向上，各路波怎样相加',
    shortName: '相干叠加与干涉',
    metaQuestion: '保持每路波到达探针的幅度不变，仅改变相位，探针读数会怎样变化？',
    essence:
      '固定观测点和极化分量，把每路场幅归一为 1。$N$ 路同相时，合成场幅为 $N$，模平方为 $N^2$。若各路相位独立且在整周均匀分布，模平方的期望为 $N$。偶数路等幅波两两反相时，该点的合成场为零。全空间辐射功率需要对辐射强度作立体角积分。',
    sourceCourses: ['signals-dsp', 'optics-thermo', 'comm-info', 'em-microwave'],
    mathSkeletonTex: 'I_P=\\left|\\sum_{n=1}^{N}\\mathrm e^{\\mathrm j\\phi_n(P)}\\right|^2,\\qquad 0\\le I_P\\le N^2',
    aiEraValue:
      '评价波束合成结果时，追问算法优化的是哪个方向的读数、总输入功率是否固定，以及其他方向发生了什么。',
    frontierDomains: ['相控阵与激光相干合成', '智能超表面相位控制', '多径信道建模'],
  },
  {
    id: 'T3',
    name: 'T3 用相对尺度选模型，用合适的坐标看变化',
    shortName: '无量纲化与坐标变换',
    metaQuestion: '比较输电线与芯片走线，除了米数还要看什么？研究阻抗变化时，哪个量沿无耗线保持不变？',
    essence:
      '把线长除以介质波长，$\\ell/\\lambda$ 给出传播时间占一个周期的比例。能否忽略沿线相位变化，取决于允许的误差。另一种做法是更换变量。把归一化阻抗 $z$ 映到反射系数 $\\Gamma$，沿均匀无耗线移动时，模不变，只有相角变化。',
    sourceCourses: ['em-microwave', 'circuits', 'optics-thermo', 'control-comp'],
    mathSkeletonTex: '\\tilde{\\ell} = \\frac{\\ell}{\\lambda},\\quad \\Gamma = \\frac{z-1}{z+1},\\quad \\frac{1}{R_{\\mathrm{eff}}}=\\frac{1}{R_{\\mathrm{e}}}-\\frac{1}{R_{\\mathrm{ray}}}',
    aiEraValue:
      '把训练样本按电尺寸重新分组，再检查模型能否跨频段预测。还要比较材料损耗、几何比例和边界条件。',
    frontierDomains: ['高速芯片互连 SI/PI 工程', '物理信息神经网络无量纲化', '变换光学与隐身超材料'],
  },
  {
    id: 'T4',
    name: 'T4 从口径到远场，从脉冲到频谱',
    shortName: '傅里叶变换与尺度',
    metaQuestion: '把口径照明分布等比例拉宽，远场主瓣怎样变？如果改动边缘的形状呢？',
    essence:
      '在标量远场近似下，口径分布与远场角谱通过傅里叶变换联系，空间频率为 $u=\\sin\\theta/\\lambda$。与时间和频率相似，保持形状作尺度变换时，两个域的宽度反向缩放。改变窗形会改变主瓣与旁瓣。电磁对偶则依赖麦克斯韦方程的对称性，应与傅里叶关系区分。',
    sourceCourses: ['signals-dsp', 'optics-thermo', 'em-microwave', 'comm-info'],
    mathSkeletonTex: 'g(x/a)\\;\\xleftrightarrow{\\mathcal F}\\;aF(au),\\qquad a>0',
    aiEraValue:
      '把信号处理里的窗函数用于波束设计时，先对应自变量和单位，再比较各自的可观测范围和宽度定义。',
    frontierDomains: ['合成孔径雷达 SAR 成像', '计算光学与衍射极限', '频域神经算子 FNO 与卷积核设计'],
  },
  {
    id: 'T5',
    name: 'T5 区分方向性、物理极限与热噪声',
    shortName: '守恒与物理约束',
    metaQuestion: '主瓣变强时，总辐射功率也增加了吗？评价小天线带宽或雨中链路时，还要检查哪些条件？',
    essence:
      '方向性系数 $D$ 的全空间平均值按定义为 1。在总辐射功率固定时，某些方向增强意味着另一些方向减弱。另有两种约束需要分别处理。电小天线的最低阶单模 Chu 界限制品质因数。有耗介质在热平衡下的吸收率与发射率相等，分析雨衰时还需计入介质自身的热辐射。',
    sourceCourses: ['circuits', 'optics-thermo', 'comm-info'],
    mathSkeletonTex: '\\frac{1}{4\\pi}\\iint_{4\\pi} D\\,\\mathrm d\\Omega=1,\\qquad Q_{\\mathrm{Chu}}=(ka)^{-3}+(ka)^{-1}',
    aiEraValue:
      '审核自动生成的设计时，先检查归一化基准、适用的物理界限和遗漏的噪声项，再比较性能。',
    frontierDomains: ['低噪射电天文与量子测控', '微型可穿戴与植入式天线', '物理约束强化学习与安全边界'],
  },
  {
    id: 'T6',
    name: 'T6 在可行方案中寻找帕累托前沿',
    shortName: '帕累托边界与折衷',
    metaQuestion: '两个设计相比，能否把一项指标做得更好，同时让其他指标都不变差？',
    essence:
      '如果一个可行方案在全部指标上都不差于另一个，并至少有一项更好，它就支配后者。保留下来、没有被其他可行方案支配的点构成帕累托前沿。可用主瓣宽度与副瓣电平、反射面截获效率与照射效率练习比较。前沿随可选方案与约束变化。',
    sourceCourses: ['signals-dsp', 'linalg-opt', 'comm-info', 'em-microwave'],
    mathSkeletonTex: '\\min_{\\boldsymbol{w}} J_1(\\boldsymbol{w})\\;\\text{s.t.}\\; J_2(\\boldsymbol{w})\\le\\epsilon,\\quad \\eta_{\\mathrm{tot}}=\\eta_{\\mathrm{ill}}\\cdot\\eta_{\\mathrm{sp}}',
    aiEraValue:
      '给优化程序明确的目标和约束，检查候选方案能否继续改进。前沿上的取舍由任务需求决定。',
    frontierDomains: ['多目标贝叶斯天线综合', '芯片面积—功耗—延迟 PPA 前沿', '6G 通感一体化 ISAC 权衡'],
  },
  {
    id: 'T7',
    name: 'T7 通过正交分解识别可用的空间通道',
    shortName: '正交解耦与自由度',
    metaQuestion: '同样是四发四收，改变空间相关性后，为什么适合同时发送的数据流数会不同？',
    essence:
      '对已知的窄带线性信道矩阵 $\\mathbf H$ 作奇异值分解，可在相应的收发基底下得到正交子信道。非零奇异值的个数给出矩阵秩，奇异值的集中程度反映有效秩。可用几路还取决于噪声、功率预算和分配方式。',
    sourceCourses: ['linalg-opt', 'comm-info', 'em-microwave'],
    mathSkeletonTex: '\\boldsymbol{H}=\\boldsymbol{U}\\boldsymbol{\\Sigma}\\boldsymbol{V}^{\\mathrm{H}},\\quad C=\\sum_{i=1}^{r}\\log_2\\!\\left(1+\\frac{P_i\\sigma_i^2}{N_0}\\right)',
    aiEraValue:
      '比较多天线信道与低秩模型时，先看奇异值谱，再验证舍弃小奇异值会损失多少容量或预测精度。',
    frontierDomains: ['6G Massive MIMO 与近场聚焦', '大模型低秩适配 LoRA 与剪枝', '多模光学与硅光正交复用'],
  },
  {
    id: 'T8',
    name: 'T8 从独立分集与表面误差看统计假设',
    shortName: '随机性与可靠性',
    metaQuestion: '多条支路可能同时失效吗？同一面反射天线换到更高频段，原有加工误差还可忽略吗？',
    essence:
      '若 $M$ 条支路相互独立且各自中断概率为 $p$，全部中断的概率为 $p^M$。最大比合并要判断各路信噪比之和是否低于门限，判据不同。另一个例子是 Ruze 公式，在小尺度随机高斯面形误差模型下，相干效率随均方根误差与波长之比下降。',
    sourceCourses: ['prob-stochastic', 'control-comp', 'comm-info'],
    mathSkeletonTex: 'P(\\text{全部中断})=p^M,\\qquad \\eta_{\\mathrm{Ruze}}=\\mathrm e^{-(4\\pi\\sigma/\\lambda)^2}',
    aiEraValue:
      '模型给出很低的失效概率时，核对样本是否独立、失效如何定义、共同干扰是否被计入。',
    frontierDomains: ['5G/6G 多天线分集与抗雨衰余量', '自动驾驶雷达恶劣天气鲁棒性', '扩散模型与统计误差预算'],
  },
];

export const CHAPTER_METHODOLOGIES: Record<ActiveChapter, ChapterMethodologySpec> = {
  1: {
    chapter: 1,
    chapterTitle: '导论与电磁辐射',
    methodIds: ['T3', 'T8'],
    guidingQuestion: '为什么“电路定律何时失效”不是由频率高低决定，而是由无量纲电尺寸决定的？',
    thesis:
      '第 1 章把《电路分析》里的集总参数假设与《计算方法》里的网格离散推演统一到“波长标尺”之下，打通“路”与“场”的第一道认知壁垒。',
    mappings: [
      {
        id: 'm1-circuits',
        courseId: 'circuits',
        courseName: '电路分析',
        sourceConcept: '集总参数假设与基尔霍夫定律（KCL/KVL）',
        sourceFormula: '\\sum i = 0,\\quad \\Delta t_{\\text{prop}} = \\frac{\\ell}{v} \\ll T',
        sharedSkeleton: '比较线路长度与介质波长。$\\ell/\\lambda\\ll 1$ 时可考虑集总近似，能否采用还要检验相位误差。',
        chapterCaseTitle: '50 Hz 5000 km 特高压电网 vs 5 GHz 10 cm PCB 走线',
        chapterCaseDetail:
          '50 Hz 特高压输电线因物理长度达 $0.83\\lambda$ 必须按分布参数波动处理，而桌面 1 m 充电线仅 $1.7\\times 10^{-7}\\lambda$ 满足集总电路。',
        chapterSection: '1.1',
        methodId: 'T3',
      },
      {
        id: 'm1-comp',
        courseId: 'control-comp',
        courseName: '计算方法 / 偏微分方程数值解',
        sourceConcept: '显式有限差分蛙跳格式与 CFL 稳定性条件',
        sourceFormula: 'S = \\frac{c\\,\\Delta t}{\\Delta x} \\le 1',
        sharedSkeleton: '在一维真空显式差分中，时间步和空间步需满足无量纲条件 $c\\Delta t/\\Delta x\\le 1$。',
        chapterCaseTitle: '一维 FDTD 麦克斯韦双向接力推演',
        chapterCaseDetail:
          '电场与磁场在时空网格上半步交错更新（法拉第半步 → 位移电流半步），魔数 $S=1$ 时恰好精确复现真空行波无色散传播。',
        chapterSection: '1.4',
        methodId: 'T3',
      },
    ],
    protocol: {
      caseName: '从集总电路判据迁移到“传输线张开成天线”',
      sourcePrototype:
        '在《电路分析》中，我们习惯默认同一根导线各处电流瞬时相等、导线间不向外界漏能；只要频率看着“不高”，就套用 KCL/KVL。',
      migrationIntoChapter:
        '先用 $\\ell/\\lambda$ 比较不同频率下的电尺寸（§1.1）。再把平行双线逐渐张开，观察原本近似抵消的两路辐射怎样随电流分布和方向改变（§1.2）。',
      breakPoint:
        '类比在“开放端口”处断开：闭合回路里的损耗电阻把电能变成焦耳热，而天线的辐射电阻 $R_{\\mathrm{rad}}=73.08\\ \\Omega$ 并不发热，而是把功率以横电磁波送进无穷远自由空间。',
      frontierTransfer:
        '同套无量纲化与时空因果网格思维可直接迁移至高速服务器主板/芯片互连（SI/PI 信号完整性分析）以及物理信息神经网络（PINN）的偏微分方程尺度归一化。',
    },
    selfCheck: {
      id: 'tc-ch01',
      scenarioTitle: '迁移思辨 · 高速芯片互连与 SI 工程',
      prompt:
        '某 AI 加速卡基板（$\\varepsilon_{\\mathrm{r}} = 4$）上有一段 3 cm 的高速差分走线，传输信号的有效最高谐波频率为 10 GHz。按 T3 无量纲尺度法判断，它属于哪一类物理对象？',
      options: [
        '尺寸只有 3 cm 很小，可直接按集总电路用普通导线等效',
        '介质中波长 $\\lambda_{\\mathrm{d}} = 1.5\\ \\mathrm{cm}$，电尺寸达 $2\\lambda_{\\mathrm{d}}$，已进入强波动区，必须按传输线控阻抗并防拐角/不对称意外辐射',
        '只要频率低于 30 GHz 就不需要考虑电磁波传播时延',
      ],
      correctIndex: 1,
      explanation:
        '真空中 10 GHz 波长为 3 cm，进入 $\\varepsilon_{\\mathrm{r}}=4$ 介质后缩短为 $\\lambda_{\\mathrm{d}} = \\lambda_0/\\sqrt{4} = 1.5\\ \\mathrm{cm}$。3 cm 走线的电尺寸已达 $2\\lambda_{\\mathrm{d}} \\gg 0.1\\lambda$，与 §1.1 的 PCB 走线案例完全同构，必须严控传输线匹配与差分对称性。',
    },
    relatedChapters: [2, 3, 4],
  },

  2: {
    chapter: 2,
    chapterTitle: '电磁辐射基础',
    methodIds: ['T1', 'T4', 'T5'],
    guidingQuestion: '电流元在远处产生的场，怎样体现传播延迟与环境的作用？',
    thesis:
      '第 2 章把《信号与系统》的冲激响应、线性叠加与《电路分析》的复功率、对偶性升级为三维推迟格林函数、复坡印廷定理与电磁对偶原理。',
    mappings: [
      {
        id: 'm2-signals',
        courseId: 'signals-dsp',
        courseName: '信号与系统',
        sourceConcept: 'LTI 系统的冲激响应 $h(t)$ 与卷积积分',
        sourceFormula: 'y(t) = \\int x(\\tau)\\,h(t-\\tau)\\,\\mathrm{d}\\tau',
        sharedSkeleton: '先求单位激励的响应，再按源分布加权叠加。平移不变时，响应核取决于坐标差，叠加积分可写成卷积。',
        chapterCaseTitle: '推迟磁矢位与格林函数',
        chapterCaseDetail:
          '自由空间中，各源点对磁矢位 $\\mathbf A(\\mathbf r,t)$ 的贡献取决于 $t-R/c$ 时的电流，还要乘以与距离相关的权重。加入导体后，格林函数一般还依赖源点和观测点相对边界的位置。',
        chapterSection: '2.1',
        methodId: 'T1',
      },
      {
        id: 'm2-circuits',
        courseId: 'circuits',
        courseName: '电路分析',
        sourceConcept: '交流复功率 $S = P + \\mathrm{j}Q$ 与电压—电流对偶',
        sourceFormula: 'S = \\frac{1}{2}UI^* = P + \\mathrm{j}Q',
        sharedSkeleton: '复功率的实部给出平均有功功率，虚部反映无功交换。把这一区分用于判断电磁场中的能量传递。',
        chapterCaseTitle: '复坡印廷矢量与电偶极子 ↔ 小磁环对偶',
        chapterCaseDetail:
          '复坡印廷矢量 $\\boldsymbol S=\\frac12\\boldsymbol E\\times\\boldsymbol H^*$ 的实部表示平均能流密度。对包围源的曲面求通量，可考察净输出功率（§2.4）。电偶极子与小磁环的电磁对偶另见 §2.6。',
        chapterSection: '2.4',
        methodId: 'T5',
      },
    ],
    protocol: {
      caseName: '从 LTI 冲激响应与交流复功率迁移到赫兹偶极子三项场',
      sourcePrototype:
        '线性时不变系统在零初始条件下可由冲激响应与输入的卷积求得输出。交流电路中，复功率的实部和虚部分别反映有功与无功。',
      migrationIntoChapter:
        '先求单个赫兹电流元的场，再按电流的幅相与方向叠加。精确解中有 $1/r$、$1/r^2$ 和 $1/r^3$ 项。对包围源的曲面积分复坡印廷矢量，可进一步研究净辐射功率。',
      breakPoint:
        '传播推迟 $R/c$ 与系统的记忆要分开。固定距离的纯延迟只把波形后移，多条路径或有记忆的系统则可能让不同时刻的输入共同影响此刻的输出。',
      frontierTransfer:
        '格林函数点源叠加与互易定理直接通向医学超声/CT 反演成像、地震波逆时偏移以及探地雷达（GPR）近场目标重构。',
    },
    selfCheck: {
      id: 'tc-ch02',
      scenarioTitle: '迁移思辨 · 对偶与互易的快速推理',
      prompt:
        '在自由空间中，已知一对天线从 A 到 B 的传输参数，也已知短电偶极子的远场。要分别推断反向传输参数和同轴小磁环的远场极化，应调用哪些原理？',
      options: [
        '都依赖傅里叶变换的尺度展宽性质',
        '由互易性判断交换收发端口后的传输参数。由电磁对偶性推断同轴小磁环的远场极化和归一化方向图',
        '只能重新建立三维有限元网格进行全波数值仿真',
      ],
      correctIndex: 1,
      explanation:
        '在互易系统中，参考阻抗相同时 $S_{21}=S_{12}$（§2.7）。短电偶极子与同轴小磁环在远场有相同的归一化 $\\sin\\theta$ 方向图，极化相互正交（§2.6）。电磁对偶与傅里叶变换是不同的关系。',
    },
    relatedChapters: [1, 4, 6],
  },

  3: {
    chapter: 3,
    chapterTitle: '天线的度量衡',
    methodIds: ['T2', 'T3', 'T5'],
    guidingQuestion: '微波网络的反射映射与通信原理的热噪声级联，怎样拼出无线链路的完整定量标尺？',
    thesis:
      '第 3 章将《微波技术》的阻抗共形映射、《通信原理》的级联噪声系统与《热力学》热噪声底统一为天线指标体系与弗里斯传输方程。',
    mappings: [
      {
        id: 'm3-microwave',
        courseId: 'em-microwave',
        courseName: '微波技术与射频电路',
        sourceConcept: '复反射系数 $\\Gamma$ 与莫比乌斯双线性共形映射',
        sourceFormula: '\\Gamma = \\frac{Z_{\\mathrm{L}} - Z_0}{Z_{\\mathrm{L}} + Z_0},\\quad \\mathrm{VSWR} = \\frac{1+|\\Gamma|}{1-|\\Gamma|}',
        sharedSkeleton: '对正实参考阻抗，归一化阻抗右半平面映到 $|\\Gamma|\\le 1$。沿均匀无耗线移动时，反射系数在等模圆上旋转。',
        chapterCaseTitle: '天线输入阻抗匹配、史密斯圆图与回波损耗',
        chapterCaseDetail:
          '将天线复输入阻抗 $Z_{\\mathrm{in}}$ 映射到史密斯圆图上，直观读取失配效率 $1-|\\Gamma|^2$ 并设计串并联匹配元件（§3.4）。',
        chapterSection: '3.4',
        methodId: 'T3',
      },
      {
        id: 'm3-comm',
        courseId: 'comm-info',
        courseName: '通信原理 / 统计物理',
        sourceConcept: '热噪声谱密度 $k_{\\mathrm{B}}T_0$ 与级联噪声系数 Friis 公式',
        sourceFormula: 'N_0 = k_{\\mathrm{B}} T_{\\mathrm{sys}},\\quad T_{\\mathrm{sys}} = T_{\\mathrm{a}} + T_{\\mathrm{r}}',
        sharedSkeleton: '把发射功率、收发增益和传播损耗逐项计入链路预算，再由系统噪声温度估算信噪比。',
        chapterCaseTitle: '天线噪声温度、弗里斯传输公式与雷达方程',
        chapterCaseDetail:
          '将发射功率、收发增益、极化失配、自由空间扩散损耗与系统噪声底 $-173.98\\ \\mathrm{dBm/Hz}$ 串成一条端到端信噪比链路（§3.5–3.7）。',
        chapterSection: '3.6',
        methodId: 'T5',
      },
    ],
    protocol: {
      caseName: '从二端口微波匹配与级联噪声迁移到端到端弗里斯无线链路',
      sourcePrototype:
        '在《电路与微波》中，源与负载之间只有一段有线馈线，关注共轭匹配与端口回波损耗；在《通信原理》中，接收机前端噪声温度决定最小可检测灵敏度。',
      migrationIntoChapter:
        '第 3 章把自由空间视作一个巨大的开放二端口网络：端口失配用史密斯圆图处理（§3.4），空间耦合用有效口径 $A_{\\mathrm{e}} = \\frac{\\lambda^2}{4\\pi}G$ 联系发射与接收（§3.5–3.6），并用方向性系数的全空间平均值检查归一化（§3.2）。',
      breakPoint:
        '类比在“开放空间频率依赖”处断开：有线衰减器损耗通常随频率缓变，而固定增益天线的自由空间路径损耗含 $(4\\pi R/\\lambda)^2$——这并非空气吸收随频率变大，而是固定增益对应有效接收面积 $A_{\\mathrm{e}}\\propto \\lambda^2$ 随高频缩小。',
      frontierTransfer:
        '这套“有效口径 + 级联 dB 预算 + 噪声温度”方法论可零门槛迁移到自由空间激光通信（FSO）、车载激光雷达（LiDAR）测距方程以及射电天文接收机 $G/T$ 优值评估。',
    },
    selfCheck: {
      id: 'tc-ch03',
      scenarioTitle: '迁移思辨 · 车载激光雷达与微波雷达方程同构',
      prompt:
        '从第 3 章弗里斯公式与雷达方程迁移到车载毫米波雷达（77 GHz）设计时，若将雷达探测距离 $R$ 提升到原来的 2 倍，且收发天线增益与目标 RCS 不变，发射功率至少需要提高多少倍？',
      options: [
        '提高到 4 倍（+6 dB），因为球面扩散是 $1/R^2$',
        '提高到 16 倍（+12 dB），因为去程照明与回波散射构成两次球面扩散，总衰减按 $1/R^4$ 级联',
        '提高到 2 倍（+3 dB），只要接收机带宽减半即可完全抵消',
      ],
      correctIndex: 1,
      explanation:
        '在自由空间远场中，单程通信链路是 $1/R^2$（弗里斯公式），而雷达包含“发射→目标”与“目标散射→接收”两段自由空间传播，级联后回波功率正比于 $1/R^4$，距离翻倍需功率增大 $2^4=16$ 倍（+12 dB，§3.7）。',
    },
    relatedChapters: [5, 10, 12],
  },

  4: {
    chapter: 4,
    chapterTitle: '线天线',
    methodIds: ['T1', 'T5', 'T6'],
    guidingQuestion: '电路里的 RLC 谐振品质因数、互感矩阵和偶奇模对称，如何支配真实金属导线的辐射与小型化极限？',
    thesis:
      '第 4 章把《电路与模电》的谐振 $Q$ 值、互耦合网络与对称边界镜像转化为线天线家族（振子、八木、单极、宽带螺旋与电小天线 Chu 极限）。',
    mappings: [
      {
        id: 'm4-circuits-q',
        courseId: 'circuits',
        courseName: '电路分析 / 模拟电子技术',
        sourceConcept: 'RLC 谐振品质因数 $Q = \\omega_0 W_{\\text{stored}}/P$ 与带宽反比关系',
        sourceFormula: '\\mathrm{FBW} \\propto \\frac{1}{Q}',
        sharedSkeleton: '在单谐振近似和给定匹配要求下，品质因数 $Q$ 越高，相对带宽通常越窄。',
        chapterCaseTitle: '电小天线 Chu 物理极限与增益—带宽—尺寸三角折衷',
        chapterCaseDetail:
          '对最低阶单模电小天线，$ka\\ll 1$ 时，Chu 界 $Q_{\\min}=1/(ka)^3+1/(ka)$ 由三次项主导，可估计阻抗带宽随尺寸变化的趋势（§4.7）。',
        chapterSection: '4.7',
        methodId: 'T5',
      },
      {
        id: 'm4-coupled',
        courseId: 'em-microwave',
        courseName: '电路与微波网络',
        sourceConcept: '多端口互阻抗矩阵 $[Z]\\boldsymbol{I}=\\boldsymbol{V}$ 与对称面镜像奇偶模',
        sourceFormula: 'V_m = \\sum_{n=1}^N Z_{mn} I_n',
        sharedSkeleton: '耦合网络无需外接导线即可靠场耦合传递激励；利用对称边界镜像把半空间问题折叠为自由空间等效问题',
        chapterCaseTitle: '八木—宇田寄生耦合与导电地镜像单极天线',
        chapterCaseDetail:
          '八木天线的反射器与引向器端口短路（$V_n=0$），完全靠互阻抗 $Z_{mn}$ 激发恰当相位形成高增益端射（§4.3–4.4）；理想导电地则把 $\\lambda/4$ 单极子镜像成半波振子，阻抗减半至 $36.54\\ \\Omega$（§4.5）。',
        chapterSection: '4.4',
        methodId: 'T1',
      },
    ],
    protocol: {
      caseName: '从电路 RLC 谐振与 Bode–Fano 约束迁移到电小天线 Chu 极限',
      sourcePrototype:
        '在《模拟电子/电路》里，提高谐振回路 $Q$ 值会让选频更尖锐，但通带变窄；在《微波》里，Bode–Fano 定理表明固定储能负载的宽带匹配面积有严格上限。',
      migrationIntoChapter:
        '第 4 章把整个电小天线装进半径为 $a$ 的最小包围球（Chu 球），将球外展开为球面波模式电路等效，直接导出 $Q_{\\min} = 1/(ka)^3 + 1/(ka)$（§4.7），定量解释手机/物联网终端缩小天线的根本瓶颈。',
      breakPoint:
        '类比在“有耗妥协”处断开：电路里人为串电阻也能压低 $Q$ 值展宽带宽，但对天线而言，靠增加导体欧姆损耗压低 $Q$ 只会白白牺牲辐射效率 $\\eta_{\\mathrm{rad}}$；真正的宽带需靠结构自相似（如对数周期天线 §4.6）而非耗散发热。',
      frontierTransfer:
        '互阻抗耦合矩阵与微型化 $Q$ 值约束可直接迁移至多线圈磁耦合无线充电（WPT）系统调谐、MEMS 压电微谐振器设计以及植入式生物医疗微天线评估。',
    },
    selfCheck: {
      id: 'tc-ch04',
      scenarioTitle: '迁移思辨 · 无线充电与物联网终端小型化',
      prompt:
        '一款可穿戴设备的天线封装尺寸缩小为原来的一半（$ka$ 减半，且仍处于 $ka \\ll 1$ 区域），若保持辐射效率不变，按 T5 物理极限约束（Chu 极限）估算其理论最大可用带宽大约变为原来的多少？',
      options: [
        '大约变为原来的 1/2，带宽与尺寸成线性关系',
        '大约变为原来的 1/8，因为电小区域 $Q_{\\min}$ 主导项按 $(ka)^{-3}$ 急剧上升，相对带宽近似与体积 $(ka)^3$ 成正比',
        '只要外加无源 LC 匹配网络就能突破该限制，带宽不变',
      ],
      correctIndex: 1,
      explanation:
        '当 $ka \\ll 1$ 时，$Q_{\\min} \\approx 1/(ka)^3$，半径减半导致最小品质因数飙升 8 倍，无损匹配的相对带宽相应压缩约 8 倍（§4.7）。无源匹配网络不能突破由近场储能决定的物理极限。',
    },
    relatedChapters: [2, 3, 7],
  },

  5: {
    chapter: 5,
    chapterTitle: '阵列天线',
    methodIds: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
    guidingQuestion: '为什么相控阵、数字 FIR 滤波器与光学衍射光栅本质上是同一个离散傅里叶求和？',
    thesis:
      '在第 5 章，用数字信号处理的采样与窗函数、物理光学的光栅干涉解释同一张阵列方向图。比较不同课程的变量和适用条件。',
    mappings: [
      {
        id: 'm5-dsp',
        courseId: 'signals-dsp',
        courseName: '数字信号处理 (DSP)',
        sourceConcept: 'FIR 滤波器频率响应、奈奎斯特采样混叠与切比雪夫窗函数',
        sourceFormula: 'H(\\mathrm{e}^{\\mathrm{j}\\omega}) = \\sum_{n=0}^{N-1} h[n]\\,\\mathrm{e}^{-\\mathrm{j}n\\omega}',
        sharedSkeleton: '离散序列的复指数加权求和（DTFT）：时间采样间隔 $\\Delta t \\leftrightarrow$ 阵元间距 $d$，频谱混叠 $\\leftrightarrow$ 空间栅瓣，窗函数旁瓣抑制 $\\leftrightarrow$ 阵列低副瓣加权',
        chapterCaseTitle: 'N 元阵因子、空间栅瓣条件与切比雪夫/泰勒综合',
        chapterCaseDetail:
          '将 $u=\\sin\\theta$ 视作空间频率，阵元激励 $a_n$ 即 FIR 抽头；无栅瓣条件 $d/\\lambda < 1/(1+|\\sin\\theta_{\\max}|)$ 正是空间域奈奎斯特判据（§5.6），切比雪夫加权对应等波纹窗设计（§5.8）。',
        chapterSection: '5.6',
        methodId: 'T4',
      },
      {
        id: 'm5-optics',
        courseId: 'optics-thermo',
        courseName: '物理光学',
        sourceConcept: '多缝衍射光栅方程与色散分光',
        sourceFormula: 'd(\\sin\\theta_m - \\sin\\theta_0) = m\\lambda',
        sharedSkeleton: '周期性相干散射体满足等程差相长条件；波长变化引起主级次角度漂移',
        chapterCaseTitle: '光栅衍射级次 ↔ 阵列栅瓣，光学色散 ↔ 宽带波束斜视',
        chapterCaseDetail:
          '宽带相控阵用固定移相器替代真时延会产生波束斜视（§5.10），在数学上与光学光栅分光完全同一方程——通信中要消除的“弊”，恰是光谱仪所利用的“利”（§5.13）。',
        chapterSection: '5.13',
        methodId: 'T3',
      },
      {
        id: 'm5-linalg',
        courseId: 'linalg-opt',
        courseName: '线性代数与多项式理论',
        sourceConcept: '复平面单位圆多项式根与正交子空间投影',
        sourceFormula: '\\mathrm{AF}(z) = \\sum_{n=0}^{N-1} a_n z^n = a_{N-1}\\prod_{m=1}^{N-1}(z - z_m)',
        sharedSkeleton: '$N$ 维复权向量提供 $N-1$ 个独立自由度，每个单位圆零点精确压制一个干扰方向',
        chapterCaseTitle: '谢昆诺夫单位圆零点与约束零陷控制',
        chapterCaseDetail:
          '通过调整多项式根位置或子空间投影，在强干扰方向放置深零陷，同时定量核算主瓣增益代价（§5.8, §5.11）。',
        chapterSection: '5.11',
        methodId: 'T7',
      },
    ],
    protocol: {
      caseName: '从 DSP FIR 滤波与光学光栅迁移到相控阵综合与跨界反推',
      sourcePrototype:
        '在《数字信号处理》中，我们用加窗抑制 FIR 阻带旁瓣、用 $f_{\\mathrm{s}} > 2B$ 防止频谱混叠、用线性相位移动带通中心频率。',
      migrationIntoChapter:
        '只需把“时间 $nT_{\\mathrm{s}}$”换成“阵元坐标 $nd$”、把“角频率 $\\omega$”换成“空间相移 $\\psi=kd\\sin\\theta+\\beta$”，整套 DSP 工具便直接变成相控阵电扫描（§5.5）、防栅瓣（§5.6）与低副瓣综合（§5.8）。',
      breakPoint:
        '类比在三处断开：① 实时滤波器受因果律约束（只能用过去样本，必有时延），空间阵列无先后因果；② 阵因子存在物理可见区 $|u|\\le 1$，超出该范围对应非辐射储能模；③ 物理阵元之间存在互耦，激励权值不能完全独立设定。',
      frontierTransfer:
        '这套空域采样与傅里叶求和骨架可直接反推至医学超声相控阵成像、智能音箱麦克风语音阵列、射电天文 VLBI 综合孔径，并用于批判性辨析深度学习位置编码与频谱混叠问题。',
    },
    selfCheck: {
      id: 'tc-ch05',
      scenarioTitle: '迁移思辨 · 智能音箱麦克风阵列的跨学科边界',
      prompt:
        '将第 5 章均匀直线阵方法迁移到桌面智能音箱 6 麦克风语音阵列（覆盖 300 Hz—4 kHz，声速 343 m/s）时，相比窄带雷达相控阵，类比最先在哪个工程维度上“断开”？',
      options: [
        '声波不满足线性叠加原理，因此完全不能用阵因子分析',
        '相对带宽横跨 3 个以上倍频程：按 4 kHz 防栅瓣设定的小间距，在 300 Hz 低频时总口径远小于波长导致几乎无方向性，且人距音箱常落入近场区',
        '麦克风阵列不存在栅瓣，因为声音频率比电磁波低得多',
      ],
      correctIndex: 1,
      explanation:
        '窄带雷达相对带宽常仅数个百分点，而语音横跨多个倍频程：固定间距在高频受栅瓣限制（$d\\le\\lambda_{\\min}/2$），在低频却因电口径过小丧失指向性，且室内混响与近场球面波进一步打破窄带远场平面波假设（§5.13 X3）。',
    },
    relatedChapters: [6, 8, 12],
  },

  6: {
    chapter: 6,
    chapterTitle: '口径天线',
    methodIds: ['T4', 'T6', 'T8'],
    guidingQuestion: '离散阵元密布成连续口径后，二维傅里叶变换和概率特征函数怎样统一刻画喇叭、抛物面与加工误差？',
    thesis:
      '第 6 章把《信号与系统/光学》的二维连续傅里叶衍射与《概率论》的高斯随机特征函数结合，完成从离散阵列（Ch05）到连续大口径天线的跃升。',
    mappings: [
      {
        id: 'm6-ft2d',
        courseId: 'signals-dsp',
        courseName: '信号与系统 / 物理光学',
        sourceConcept: '二维空间傅里叶变换与夫琅禾费衍射点扩散函数（PSF）',
        sourceFormula: 'f(u,v) = \\iint_A E_{\\mathrm{a}}(x\',y\')\\,\\mathrm{e}^{\\mathrm{j}k(x\'u+y\'v)}\\,\\mathrm{d}x\'\\mathrm{d}y\'',
        sharedSkeleton: '矩形窗 $\\leftrightarrow \\mathrm{sinc}$、圆孔 $\\leftrightarrow$ 艾里斑 $2J_1(\\rho)/\\rho$；口径越宽主瓣越窄，边缘越平滑旁瓣衰减越快',
        chapterCaseTitle: '矩形/圆形口径辐射与角锥喇叭二次相位误差',
        chapterCaseDetail:
          '将第 5 章离散求和取连续极限即得口径 2D 傅里叶变换（§6.2）；喇叭口面因球面波前引入二次相位项 $\\mathrm{e}^{-\\mathrm{j}kx\'^2/(2R)}$，相当于光学离焦像差（§6.4）。',
        chapterSection: '6.2',
        methodId: 'T4',
      },
      {
        id: 'm6-prob',
        courseId: 'prob-stochastic',
        courseName: '概率论与数理统计',
        sourceConcept: '高斯随机变量的特征函数 $\\mathbb{E}[\\mathrm{e}^{\\mathrm{j}tX}] = \\mathrm{e}^{-\\sigma^2 t^2/2}$',
        sourceFormula: '\\eta_{\\mathrm{rms}} = \\left|\\mathbb{E}\\!\\left[\\mathrm{e}^{\\mathrm{j}\\Delta\\phi}\\right]\\right|^2 = \\exp\\!\\left[-\\left(\\frac{4\\pi\\sigma}{\\lambda}\\right)^2\\right]',
        sharedSkeleton: '在高斯随机相位误差模型中，以相位因子均值的模平方估计相干功率保留比例。',
        chapterCaseTitle: '大口径抛物面反射面 Ruze 表面精度公式',
        chapterCaseDetail:
          '反射面均方根加工误差 $\\sigma$ 引起双向光程相位误差 $\\Delta\\phi = 4\\pi\\delta/\\lambda$，套用特征函数一步导出 Ruze 增益损耗公式（§6.6）。',
        chapterSection: '6.6',
        methodId: 'T8',
      },
    ],
    protocol: {
      caseName: '从光学衍射与高斯特征函数迁移到大型抛物面天线设计',
      sourcePrototype:
        '在《物理光学》中，圆孔衍射极限决定望远镜角分辨率 $1.22\\lambda/D$；在《概率论》中，高斯变量的特征函数 $\\mathbb{E}[\\mathrm{e}^{\\mathrm{j}\\Delta\\phi}] = \\mathrm{e}^{-\\sigma_\\phi^2/2}$ 是极常用的解析工具。',
      migrationIntoChapter:
        '第 6 章用惠更斯等效原理将口径辐射转为 2D 傅里叶变换（§6.1–6.2），在照射均匀度与边缘溢漏之间寻找最佳馈源边缘照射（约 $-10$ 至 $-12\\ \\mathrm{dB}$，§6.5），再用特征函数导出 Ruze 误差公式指导深空站与 FAST 射电望远镜公差预算（§6.6）。',
      breakPoint:
        '类比在“空间相关长度与遮挡”处断开：Ruze 简化公式假设表面误差空间相关尺度适中且独立于馈源遮挡；当大面积面板发生整体重力变形（系统低阶像差而非白噪声误差）时，主瓣会偏移和展宽，不能仅按随机底噪估计。',
      frontierTransfer:
        '2D 傅里叶口径与 Ruze/Strehl 比公式可直接迁移到天文自适应光学成像、合成孔径雷达（SAR）方位聚焦压缩、半导体光刻机投影物镜波像差分析与超表面透镜设计。',
    },
    selfCheck: {
      id: 'tc-ch06',
      scenarioTitle: '迁移思辨 · 光学望远镜与毫米波反射面精度对标',
      prompt:
        '一台工作在 30 GHz（$\\lambda = 10\\ \\mathrm{mm}$）的星地抛物面天线要求由面形误差引起的 Ruze 增益损耗不超过 1 dB；若未来升级到 90 GHz（$\\lambda = 3.33\\ \\mathrm{mm}$）且保持相同的增益损耗上限，反射面均方根加工精度 $\\sigma$ 必须如何调整？',
      options: [
        '只需缩小到原来的 $1/\\sqrt{3}$，因为损耗与 $\\sigma/\\lambda$ 成线性关系',
        '必须提高（缩小 $\\sigma$）到原来的 $1/3$，因为 Ruze 损耗取决于电尺寸比 $\\sigma/\\lambda$，频率翻三倍要求公差严格缩至三分之一',
        '增大反射面直径 $D$ 即可自动抵消面形误差损耗，无需提高加工精度',
      ],
      correctIndex: 1,
      explanation:
        '由 Ruze 公式 $\\eta_{\\mathrm{rms}} = \\exp[-(4\\pi\\sigma/\\lambda)^2]$（§6.6）可知，面形精度损耗完全由无量纲比 $\\sigma/\\lambda$ 控制（T3+T8）。频率升高 3 倍、波长缩至 $1/3$，必须同步将 $\\sigma$ 压至原来的 $1/3$，这正是太赫兹与光学镜面造价指数飙升的根源。',
    },
    relatedChapters: [5, 8, 10],
  },

  7: {
    chapter: 7,
    chapterTitle: '缝隙天线和微带天线',
    methodIds: ['T2', 'T6', 'T7'],
    guidingQuestion: '巴比涅电磁对偶、微波传输线降维与“简并特征值微扰”，如何从显性波导缝隙一步步贯通到平面微带圆极化天线？',
    thesis:
      '第 7 章展示工程师如何以《电磁场》巴比涅磁流对偶与《微波技术》传输线/腔模降维打通波导缝隙与微带双缝，并把《线性代数/量子力学》的简并模微扰直接做成圆极化微带天线。',
    mappings: [
      {
        id: 'm7-microwave',
        courseId: 'em-microwave',
        courseName: '微波技术（波导、传输线与谐振腔）',
        sourceConcept: '巴比涅缝隙对偶、波导壁电流与开路微带谐振线段',
        sourceFormula: 'L_{\\mathrm{eff}} = L + 2\\Delta L \\approx \\frac{\\lambda_0}{2\\sqrt{\\varepsilon_{\\mathrm{eff}}}}',
        sharedSkeleton: '用一维等效电路参数（$g_n, \\varepsilon_{\\mathrm{eff}}, \\Delta L, G_{\\mathrm{r}}$）吸收三维开缝与边缘场复杂性，实现快速闭式初设计',
        chapterCaseTitle: '波导偏置纵缝阵、微带贴片双辐射缝与 50 Ω 嵌入式馈电',
        chapterCaseDetail:
          '先由巴比涅对偶与波导壁电流导出交替偏置纵缝阵（§7.1），再将矩形贴片等效为两道同相磁流缝与薄腔模（§7.2–7.3），并沿余弦平方阻抗曲线精准定位 $50\\ \\Omega$ 馈点（§7.4）。',
        chapterSection: '7.1',
        methodId: 'T2',
      },
      {
        id: 'm7-linalg',
        courseId: 'linalg-opt',
        courseName: '线性代数 / 物理本征模理论',
        sourceConcept: '对称系统简并特征值在微扰下的分裂（Degenerate Perturbation）',
        sourceFormula: '|E_1|=|E_2|,\\qquad \\angle(E_1/E_2)=\\pm 90^\\circ',
        sharedSkeleton: '方形贴片的一对正交模式可具有相同谐振频率。适当切角使两者分裂，频差、馈电与工作频率共同决定幅相。',
        chapterCaseTitle: '单馈切角圆极化微带贴片天线',
        chapterCaseDetail:
          '在方形贴片的对角处切去小三角形，调节频差与馈点，使两正交模在设计频率等幅且相差 $90^\\circ$，可获得圆极化（§7.5）。',
        chapterSection: '7.5',
        methodId: 'T7',
      },
    ],
    protocol: {
      caseName: '从对称腔模简并微扰迁移到单馈切角圆极化贴片',
      sourcePrototype:
        '对称结构可以存在同频的独立模式。扰动对两模的影响不同时，原来的简并频率可能分裂。',
      migrationIntoChapter:
        '在两模等强馈电、品质因数相同的模型中，调节切角使频差接近 $f_0/Q$。在中心频率观察轴比，再把频率移开作对照（§7.5）。',
      breakPoint:
        '类比在“宽带与厚基片表面波”处断开：简并微扰依赖高 $Q$ 陡峭相频斜率凑出 $90^\\circ$ 相差，因此 3 dB 轴比带宽极窄（常不足 1%）；且若试图通过加厚高 $\\varepsilon_{\\mathrm{r}}$ 基片展宽带宽，会激发介质表面波模态，导致辐射效率暴跌并破坏简单腔模假设（§7.4–7.5）。',
      frontierTransfer:
        '简并模微扰与等效电路降维思维广泛用于双模介质滤波器、声表面波（SAW/BAW）射频滤波器、硅光子微环谐振器偏振调控以及毫米波片上封装天线（AiP）设计。',
    },
    selfCheck: {
      id: 'tc-ch07',
      scenarioTitle: '迁移思辨 · 基片选型中的多目标折衷',
      prompt:
        '工程师为 28 GHz 毫米波封装天线（AiP）挑选介质基板，若盲目选用极高介电常数（如 $\\varepsilon_{\\mathrm{r}} = 10.2$）且较厚的基板以缩小贴片面积，按 T6 折衷与 T7 模态规律会出现什么主要问题？',
      options: [
        '贴片变小的同时带宽和辐射效率都会同步大幅提升',
        '高 $\\varepsilon_{\\mathrm{r}}$ 增强电场束缚使谐振 $Q$ 升高（阻抗带宽变窄），且厚高介电基板易激发表面波带走功率，降低辐射效率并加剧阵元间互耦',
        '高介电常数会使贴片物理长度变长，导致封装放不下',
      ],
      correctIndex: 1,
      explanation:
        '这是典型的 T6 工程折衷（§7.4–7.5）：高 $\\varepsilon_{\\mathrm{r}}$ 虽按 $1/\\sqrt{\\varepsilon_{\\mathrm{eff}}}$ 缩小了贴片尺寸，却提高了腔体储能 $Q$ 压缩带宽，并降低表面波激励阈值，使能量滞留基板内传播而非辐射向自由空间。',
    },
    relatedChapters: [4, 5, 8],
  },

  8: {
    chapter: 8,
    chapterTitle: '现代天线工程',
    methodIds: ['T7', 'T6', 'T8'],
    guidingQuestion: '线性代数 SVD、凸优化、自适应控制与仪器计量校准，如何共同铸就现代 MIMO 与智能天线工程？',
    thesis:
      '第 8 章是跨课程融合的工程高地：用《线性代数》《信息论》《自动控制》打通 MIMO 与自适应阵列算法，再用《数值计算》《测试计量》贯通全波仿真与暗室实测验证。',
    mappings: [
      {
        id: 'm8-linalg-info',
        courseId: 'linalg-opt',
        courseName: '线性代数与信息论',
        sourceConcept: '奇异值分解（SVD）与凸优化注水定理（Water-Filling）',
        sourceFormula: '\\boldsymbol{H} = \\boldsymbol{U}\\boldsymbol{\\Sigma}\\boldsymbol{V}^{\\mathrm{H}},\\quad C = \\sum_{i=1}^{r}\\log_2\\!\\left(1 + \\frac{P_i \\sigma_i^2}{N_0}\\right)',
        sharedSkeleton: '通过酉矩阵旋转将强耦合多输入多输出系统对角化为 $r$ 条独立标量通道，把有限功率优先分配给信噪比更高的本征模',
        chapterCaseTitle: 'MIMO 空间复用容量与包络相关系数 ECC 制约',
        chapterCaseDetail:
          '对多天线信道矩阵 $\\mathbf H$ 作奇异值分解，非零奇异值个数给出可用空间维度的上限。信噪比有限时，要结合各个奇异值的大小判断可用几路（§8.1–8.2）。',
        chapterSection: '8.1',
        methodId: 'T7',
      },
      {
        id: 'm8-opt-ctrl',
        courseId: 'control-comp',
        courseName: '最优化理论 / 自动控制原理',
        sourceConcept: '拉格朗日约束最小方差优化与随机梯度下降（LMS）',
        sourceFormula: '\\boldsymbol{w}_{\\mathrm{MVDR}} = \\frac{\\boldsymbol{R}^{-1}\\boldsymbol{a}(\\theta_0)}{\\boldsymbol{a}^{\\mathrm{H}}(\\theta_0)\\boldsymbol{R}^{-1}\\boldsymbol{a}(\\theta_0)}',
        sharedSkeleton: '在“期望方向无失真”硬约束下最小化总输出能量；实时环境下用负梯度迭代步进逼近维纳最优解',
        chapterCaseTitle: '自适应波束形成（MVDR 与 LMS）实时抗干扰',
        chapterCaseDetail:
          '无需预知干扰方位，仅凭接收协方差矩阵 $\\boldsymbol{R}$ 或参考误差信号，即可自动在未知干扰来向形成深零陷（§8.3）。',
        chapterSection: '8.2',
        methodId: 'T6',
      },
      {
        id: 'm8-metrology',
        courseId: 'em-microwave',
        courseName: '计算方法与测试计量学',
        sourceConcept: '网格离散误差（FDTD/MoM/FEM）与系统误差盒反嵌校准',
        sourceFormula: '\\boldsymbol{S}_{\\text{DUT}} = \\mathcal{C}^{-1}(\\boldsymbol{S}_{\\text{meas}};\\text{SOLT})',
        sharedSkeleton: '测量系统自身也是带误差的线性网络；先用已知标准件解出系统误差模型，再从实测数据中数学反演出真实被测件',
        chapterCaseTitle: '全波仿真选型、近远场平面波谱变换与 VNA SOLT 校准',
        chapterCaseDetail:
          '根据电尺寸与介质复杂度在 FDTD/MoM/FEM 间选型（§8.3），在暗室中借近远场变换与 SOLT 校准剥离馈缆与夹具误差（§8.4、§8.6–8.7）。',
        chapterSection: '8.7',
        methodId: 'T8',
      },
    ],
    protocol: {
      caseName: '从线性代数 SVD 与约束优化迁移到 5G/6G MIMO 与抗干扰阵列',
      sourcePrototype:
        '在《线性代数》中，SVD 看似只是矩阵分解技巧；在《最优化》中，拉格朗日乘子法用于求二次型极值；在《自动控制》中，梯度迭代实现闭环跟踪。',
      migrationIntoChapter:
        '第 8 章赋予它们真实的物理生命：SVD 的每个奇异值 $\\sigma_i$ 就是一条物理电磁波空间子信道（§8.1），拉格朗日二次优化解出的就是 MVDR 抗干扰权向量（§8.2），而 VNA 校准则是误差矩阵求逆在工程计量中的经典落地（§8.7）。',
      breakPoint:
        '类比在“物理互耦与估计误差”处断开：纯数学上把更多天线塞进手机即可提高矩阵维度，但物理上间距缩小时端口互耦 $|S_{21}|$ 与方向图相关性 ECC 剧增，导致信道矩阵病态、条件数暴涨；同样，MVDR 若遭遇指向误差（导向矢量失配），会把有用信号当干扰一起消除。',
      frontierTransfer:
        'SVD 低秩本征分解与约束优化直接通向大模型低秩微调（LoRA）与权重压缩、多传感器阵列雷达/声纳抗干扰，以及神经网络训练中的自适应梯度优化器。',
    },
    selfCheck: {
      id: 'tc-ch08',
      scenarioTitle: '迁移思辨 · 矩阵秩与现代 AI / 通信系统同构',
      prompt:
        '在自由空间空旷视距（无多径散射体）环境下，把一部 $4\\times 4$ 紧凑型 MIMO 天线与基站拉远到远场通信，按 T7（SVD 模态分析）判断其信道矩阵 $\\boldsymbol{H}$ 的有效秩与空间复用能力会怎样？',
      options: [
        '只要有 4 根天线就一定能获得 4 倍空间复用速率',
        '远场无散射时各阵元只看到同一平面波方向，信道矩阵退化为近似秩 1（仅有一个主奇异值），只能获得波束赋形阵列增益，无法实现 4 流空间复用',
        '信道矩阵秩会变成 0，完全无法通信',
      ],
      correctIndex: 1,
      explanation:
        '空间复用要求丰富的散射多径（或足够大的近场孔径）撑起多个可观奇异值（§8.1）。自由空间远场单径信道 $\\boldsymbol{H} \\propto \\boldsymbol{a}_{\\mathrm{r}}\\boldsymbol{a}_{\\mathrm{t}}^{\\mathrm{H}}$ 是外积秩 1 矩阵，这一“数据/通道秩塌缩”直觉在 MIMO 与深度学习表示学习中完全共通。',
    },
    relatedChapters: [5, 6, 12],
  },

  9: {
    chapter: 9,
    chapterTitle: '自由空间与近地传播',
    methodIds: ['T3', 'T1', 'T8'],
    guidingQuestion: '光学里的菲涅耳衍射、薄膜双光束干涉和等效几何变换，怎样统一几十公里的近地无线链路？',
    thesis:
      '第 9 章将《物理光学》的惠更斯—菲涅耳半波带与双光束干涉完整迁移至微波中继、车联网与低空无线电波的近地传播建模。',
    mappings: [
      {
        id: 'm9-optics-fresnel',
        courseId: 'optics-thermo',
        courseName: '物理光学',
        sourceConcept: '菲涅耳半波带、直边衍射与科纽螺线（Cornu Spiral）',
        sourceFormula: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}},\\quad \\nu = h\\sqrt{\\frac{2(d_1+d_2)}{\\lambda d_1 d_2}}',
        sharedSkeleton: '波并非沿零宽度几何光线传播，而是占据相位差在 $\\pi$ 以内的能量通道；遮挡该通道即截断相量积分（科纽螺线）',
        chapterCaseTitle: '第一菲涅耳区 60% 净空判据与山峰刃形绕射',
        chapterCaseDetail:
          '工程视距链路要求保留 $\\ge 0.6 r_1$ 净空以接近自由空间传播（§9.3）；当山脊恰好触及视距线（$\\nu=0$）时，科纽螺线对称截去一半场强，带来精确约 6 dB 绕射损耗（§9.6）。',
        chapterSection: '9.3',
        methodId: 'T8',
      },
      {
        id: 'm9-tworay',
        courseId: 'signals-dsp',
        courseName: '物理光学 / 波动干涉',
        sourceConcept: '双光束薄膜干涉与掠射半波损失（$\\pi$ 相移）',
        sourceFormula: 'd_{\\mathrm{b}} = \\frac{4 h_{\\mathrm{t}} h_{\\mathrm{r}}}{\\lambda},\\quad P_{\\mathrm{r}} \\propto \\frac{h_{\\mathrm{t}}^2 h_{\\mathrm{r}}^2}{d^4}\\ (d \\gg d_{\\mathrm{b}})',
        sharedSkeleton: '直射波与反相反射波程差趋近于零时发生相消干涉，将原本 $d^{-2}$ 衰减陡化为 $d^{-4}$ 滚降',
        chapterCaseTitle: '近地双径干涉、布儒斯特角与 $d^{-4}$ 断点距离',
        chapterCaseDetail:
          '掠射角很小时水平/垂直极化反射系数均趋近 $-1$，超过断点 $d_{\\mathrm{b}}$ 后路径损耗斜率由 20 dB/dec 骤增至 40 dB/dec（§9.4–9.5）。',
        chapterSection: '9.4',
        methodId: 'T1',
      },
      {
        id: 'm9-geom',
        courseId: 'em-microwave',
        courseName: '几何光学与微分几何',
        sourceConcept: '相对曲率不变变换（拉直弯曲射线）',
        sourceFormula: '\\frac{1}{R_{\\mathrm{eff}}} = \\frac{1}{R_{\\mathrm{e}}} - \\frac{1}{R_{\\mathrm{ray}}},\\quad k = \\frac{R_{\\mathrm{eff}}}{R_{\\mathrm{e}}} \\approx \\frac{4}{3}',
        sharedSkeleton: '只关心射线与地表的相对高度差时，可把射线曲率吸收到地球半径里，化曲线求交为直线几何',
        chapterCaseTitle: '等效地球半径 $k=4/3$ 地形剖面设计',
        chapterCaseDetail:
          '标准大气下将地球半径放大为 $4/3$ 倍后，折射弯曲的电波射线直接变成直线，可一把直尺量净空（§9.2）。',
        chapterSection: '9.2',
        methodId: 'T3',
      },
    ],
    protocol: {
      caseName: '从光学菲涅耳衍射与双光束干涉迁移到近地微波与车联网链路',
      sourcePrototype:
        '在《物理光学》里，一束光绕过刀片边缘会在阴影区产生明暗条纹，能量来自未被遮挡的菲涅耳半波带；两束相干光随光程差交替相长相消。',
      migrationIntoChapter:
        '把纳米级光波换成厘米/分米级无线电波后，第一菲涅耳半径 $r_1$ 放大到数米乃至数十米（§9.3），车顶或基站与地面形成的双径干涉在几百米处制造出剧烈衰落坑与 $d^{-4}$ 断点（§9.5），山丘则化身宏伟的“巨型刀片”（§9.6）。',
      breakPoint:
        '类比在“地表粗糙度与极化差异”处断开：光滑平面镜像假设仅在瑞利粗糙度判据满足时成立；当地面起伏接近波长量级时，镜面反射退化为漫散射，双径深坑变浅；此外垂直极化在布儒斯特角附近反射骤降，行为与标量声波/光波有别。',
      frontierTransfer:
        '菲涅耳通道与双径干涉模型可直接迁移到水下声纳（海面/海底双径 Lloyd 镜效应）、低空无人机图传防遮挡规划以及激光测距多径误差抑制。',
    },
    selfCheck: {
      id: 'tc-ch09',
      scenarioTitle: '迁移思辨 · 低空无人机图传与车联网高度设计',
      prompt:
        '在开阔平坦道路上进行车联网（V2X）远距离测试（已远超双径断点距离 $d \\gg d_{\\mathrm{b}}$），若将车顶接收天线离地高度 $h_{\\mathrm{r}}$ 抬高为原来的 2 倍，按 T1 近地双径模型，接收信号功率大约会增加多少？',
      options: [
        '几乎不变，因为自由空间距离 $d$ 没变',
        '大约增加 6 dB（变为 4 倍），因为远距双径接收功率正比于 $h_{\\mathrm{t}}^2 h_{\\mathrm{r}}^2 / d^4$',
        '增加 2 dB，因为路径只缩短了一点点',
      ],
      correctIndex: 1,
      explanation:
        '超过断点距离后，直射波与反相地面反射波近乎抵消，净场强正比于程差相位 $\\Delta\\phi \\propto h_{\\mathrm{t}}h_{\\mathrm{r}}/(\\lambda d)$，功率因而正比于 $(h_{\\mathrm{t}}h_{\\mathrm{r}})^2/d^4$（§9.5）。抬高天线本质是拉开双径程差、减轻相消干涉，在水声与微波通信中完全同构。',
    },
    relatedChapters: [3, 10, 12],
  },

  10: {
    chapter: 10,
    chapterTitle: '大气、对流层与星地传播',
    methodIds: ['T5', 'T6', 'T8'],
    guidingQuestion: '热力学“吸收体即辐射体”定律和概率论“尾部超越概率”，如何支配毫米波与卫星互联网的全天候设计？',
    thesis:
      '第 10 章把《热力学统计物理》的基尔霍夫热辐射定律与《概率论》的极端事件统计分布引入星地链路，揭示雨衰下的“信噪比双重打击”与可用度折衷。',
    mappings: [
      {
        id: 'm10-thermo',
        courseId: 'optics-thermo',
        courseName: '热力学与统计物理',
        sourceConcept: '基尔霍夫热辐射定律（吸收率等于发射率）与涨落—耗散直觉',
        sourceFormula: 'T_{\\mathrm{sky}} = T_{\\mathrm{m}}\\left(1 - \\frac{1}{L}\\right) + \\frac{T_{\\mathrm{cosmic}}}{L}',
        sharedSkeleton: '热平衡下，同一频率、方向和极化的吸收率与发射率相等。分析有耗介质时，要考虑背景亮温与介质自身热辐射。',
        chapterCaseTitle: '降雨衰减同步推高天空亮温与系统噪声温度',
        chapterCaseDetail:
          'Ka 频段暴雨导致 10 dB 雨衰（$L=10$）时，不仅信号跌 10 dB，天空噪声温度也从晴空 ~30 K 飙升至 ~245 K，给低噪卫星接收机带来额外数 dB 的 $C/N_0$ 恶化（§10.4）。',
        chapterSection: '10.4',
        methodId: 'T5',
      },
      {
        id: 'm10-prob',
        courseId: 'prob-stochastic',
        courseName: '概率论与数理统计',
        sourceConcept: '尾部分布超越概率 $P(A > A_p) = p$ 与风险—成本折衷',
        sourceFormula: '\\text{Availability} = 1 - p,\\quad \\gamma_R = k R^\\alpha',
        sharedSkeleton: '面对重尾随机自然事件（暴雨），放弃不切实际的 100% 最坏设计，按年度时间百分比 $p\\%$ 定量配置余量或闭环速率适配',
        chapterCaseTitle: 'ITU-R P.618 雨衰统计可用度与自适应编码调制（ACM）',
        chapterCaseDetail:
          '将可用度从 99.9% 推到 99.99%（全年中断从 8.8 小时压到 53 分钟）常需暴增十余 dB 功率余量；现代高通量卫星改用 ACM 动态降阶调制换取弹性可用度（§10.6）。',
        chapterSection: '10.6',
        methodId: 'T8',
      },
    ],
    protocol: {
      caseName: '从基尔霍夫热辐射与统计超越概率迁移到 Ka 频段星地链路预算',
      sourcePrototype:
        '在《热力学》中，黑体吸收一切入射光也最强地发射热辐射；在《概率论》与可靠性工程中，工程余量由允许失效的尾部概率 $p$ 决定。',
      migrationIntoChapter:
        '第 10 章将两者联手应用于星地链路：雨滴与大气气体既是分子/米氏散射吸收体（§10.2–10.3），又是 275 K 的温热噪声辐射源（§10.4）；再结合低轨卫星过顶仰角时间轴（§10.5）与超越概率统计，构成现代低轨星座（LEO）自适应链路预算（§10.6）。',
      breakPoint:
        '类比在“非球形雨滴去极化与空间相关性”处断开：下落的大雨滴受空气阻力压成扁椭球，导致水平与垂直极化衰减和相移不同，引发交叉极化干扰（XPD），双极化复用系统不能把雨衰当标量衰减处理；此外暴雨团具有局域空间尺度，相隔数十公里的地面站可通过站址分集打破单点统计瓶颈。',
      frontierTransfer:
        '“吸收即产噪 + 尾部超越概率 + 闭环速率适配”方法论可直接迁移至自由空间光通信（FSO）云雾链路、自动驾驶毫米波雷达雨雪穿透性能验证，以及电网/算力中心的极端气象可靠性设计。',
    },
    selfCheck: {
      id: 'tc-ch10',
      scenarioTitle: '迁移思辨 · 低噪接收系统雨衰“双重打击”',
      prompt:
        '一套极低噪声地面卫星接收站（接收机自身噪声温度 $T_{\\mathrm{r}} = 50\\ \\mathrm{K}$，晴空天线温度 $T_{\\mathrm{a}} = 30\\ \\mathrm{K}$）遭遇中雨，大气路径衰减 $L = 3\\ \\mathrm{dB}$（功率衰减一半，介质等效温度 $T_{\\mathrm{m}} = 275\\ \\mathrm{K}$）。按 T5 热辐射守恒估算，链路载噪比 $C/N_0$ 的恶化量与 3 dB 相比如何？',
      options: [
        '恰好恶化 3 dB，因为雨只把信号功率衰减了一半',
        '远大于 3 dB（超过 6 dB），因为衰减 3 dB 的同时天空噪声温度跳升约 138 K，使总系统噪声温度几乎翻倍以上',
        '小于 3 dB，因为雨水衰减了宇宙背景噪声',
      ],
      correctIndex: 1,
      explanation:
        '晴空总噪声温度 $T_{\\mathrm{sys,0}} = 30 + 50 = 80\\ \\mathrm{K}$；3 dB 衰减（$L=2$）使天空亮温升至 $T_{\\mathrm{sky}} \\approx 275(1-1/2) \\approx 138\\ \\mathrm{K}$，总噪声升至 ~188 K（约 +3.7 dB），叠加信号衰减 3 dB，总载噪比恶化达 ~6.7 dB（§10.4）。这一规律在射电天文、微波遥感与深空通信中普遍成立。',
    },
    relatedChapters: [3, 9, 11],
  },

  11: {
    chapter: 11,
    chapterTitle: '电离层与天波传播',
    methodIds: ['T3', 'T7', 'T8'],
    guidingQuestion: '信号与系统里的“群时延色散”、光学晶体“双折射”和仪表“双频差分消误差”，怎样统一短波天波与北斗导航？',
    thesis:
      '第 11 章用《信号与系统》色散群速、《物理光学》各向异性双折射和《测控计量》差分消除法，把高空稀薄等离子体的折射、极化旋转与导航误差一网打尽。',
    mappings: [
      {
        id: 'm11-dispersion',
        courseId: 'signals-dsp',
        courseName: '信号与系统 / 光纤通信',
        sourceConcept: '色散介质中的相速 $v_{\\mathrm{p}}$、群速 $v_{\\mathrm{g}} = \\mathrm{d}\\omega/\\mathrm{d}k$ 与群时延',
        sourceFormula: 'n(f) = \\sqrt{1 - \\frac{f_{\\mathrm{p}}^2}{f^2}},\\quad v_{\\mathrm{p}} v_{\\mathrm{g}} = c^2',
        sharedSkeleton: '折射率依赖频率时，载波相位超前（$v_{\\mathrm{p}}>c$）而信息包络滞后（$v_{\\mathrm{g}}<c$），脉冲产生展宽与码距附加时延',
        chapterCaseTitle: '冷等离子体色散、临界频率 $f_{\\mathrm{o}}F_2$ 与 GNSS 群时延',
        chapterCaseDetail:
          '低于 $f_{\\mathrm{o}}F_2$ 时折射率归零触发天波折返（§11.2–11.3）；穿透电离层的 GNSS 信号则承受与 $1/f^2$ 成正比的附加群时延（§11.5）。',
        chapterSection: '11.2',
        methodId: 'T3',
      },
      {
        id: 'm11-biref-diff',
        courseId: 'control-comp',
        courseName: '物理光学 / 精密测控与差分消除',
        sourceConcept: '各向异性双折射特征波与双观测线性消元',
        sourceFormula: '\\Delta\\tau_{\\mathrm{iono}} \\propto \\frac{\\mathrm{TEC}}{f^2} \\implies \\rho_{\\mathrm{IF}} = \\frac{f_1^2\\rho_1 - f_2^2\\rho_2}{f_1^2 - f_2^2}',
        sharedSkeleton: '利用电离层一阶误差随 $1/f^2$ 变化的规律，将两路同步观测作线性组合，消去这一阶误差。',
        chapterCaseTitle: '地磁场法拉第旋转（O/X 特征波）与双频 GNSS 电离层消除',
        chapterCaseDetail:
          '外加地磁场打破各向同性，将线极化波拆成相速略异的左右旋特征波导致极化面旋转；卫星导航则用 L1/L2 双频线性组合一键剥离电离层一阶测距误差（§11.5）。',
        chapterSection: '11.4',
        methodId: 'T7',
      },
    ],
    protocol: {
      caseName: '从色散群时延与双频差分消元迁移到电离层天波与北斗厘米级定位',
      sourcePrototype:
        '在《信号与系统》里，非线性相位响应带来群时延畸变；在《检测与传感器》里，当干扰按已知规律随某参数变化时，用双通道差分即可把未知环境漂移彻底消掉。',
      migrationIntoChapter:
        '第 11 章用同一个冷等离子体色散关系 $n=\\sqrt{1-f_{\\mathrm{p}}^2/f^2}$ 同时解释了短波跨洋折返（§11.3–11.4）与 GNSS 测距偏差，并用双频线性消元展示如何把数十米电离层误差压缩到厘米级（§11.5）。',
      breakPoint:
        '类比在“太阳风暴剧烈不均匀体与高频闪烁”处断开：射线追踪与连续折返依赖 WKB 慢变介质近似（电子密度在单波长内变化极缓）；当磁暴引发小尺度电子密度泡时，波前发生随机相位衍射闪烁（§11.6），双频平滑消元会因载波失锁与高阶项失效。',
      frontierTransfer:
        '色散群时延补偿、特征偏振模分裂与双频差分消元可直接迁移至长距光纤通信（色度色散 CD 与偏振模色散 PMD 补偿）、脉冲压缩雷达以及双波长医学光谱/激光干涉测距。',
    },
    selfCheck: {
      id: 'tc-ch11',
      scenarioTitle: '迁移思辨 · 双频差分法与光纤色散同构',
      prompt:
        '双频 GNSS 接收机通过线性组合 $\\rho_{\\mathrm{IF}} = (f_1^2\\rho_1 - f_2^2\\rho_2)/(f_1^2 - f_2^2)$ 能几乎完全消除电离层一阶群时延，却**不能**用同一公式消除对流层中性大气延迟，根本原因是什么？',
      options: [
        '对流层海拔太低，信号在其中传播时间太短',
        '电离层是强色散介质（延迟严格按 $1/f^2$ 随频率变化），而微波频段的对流层是非色散介质（延迟与频率无关），频率差分无法把与频率无关的公共项分离出来',
        '对流层只影响信号幅度，不引入任何传播时延',
      ],
      correctIndex: 1,
      explanation:
        '差分消元的前提是“期望量与干扰量对观测参数（频率）具有不同的函数依赖”（T7/T8）。对流层湿/干延迟在微波段近乎与频率无关，和真实几何距离一样表现为非色散项，必须依靠气象模型或天顶延迟参数估计分离（衔接 Ch10 与 Ch11）。',
    },
    relatedChapters: [9, 10, 12],
  },

  12: {
    chapter: 12,
    chapterTitle: '复杂环境与移动无线信道',
    methodIds: ['T2', 'T4', 'T8'],
    guidingQuestion: '把第 5 章确定性相量叠加的相位变成随机变量后，概率论与随机过程如何直接长出 5G/6G 移动无线通信架构？',
    thesis:
      '第 12 章用《概率论与随机过程》收束全书：将确定性电磁场升级为统计无线信道，并借维纳—辛钦对偶把物理传播参数直接翻译为 OFDM、分集与 RIS 系统设计法则。',
    mappings: [
      {
        id: 'm12-clt',
        courseId: 'prob-stochastic',
        courseName: '概率论与随机过程',
        sourceConcept: '中心极限定理（CLT）与二维独立高斯模长分布',
        sourceFormula: 'h = \\sum_{i=1}^{N} a_i \\mathrm{e}^{\\mathrm{j}\\phi_i} \\to \\mathcal{CN}(0,\\sigma^2),\\; |h| \\sim \\mathrm{Rayleigh}',
        sharedSkeleton: '大量弱散射分量相位独立且在整周均匀分布时，合成场的实部与虚部可近似为独立同方差的零均值高斯变量，包络近似服从瑞利分布。加入稳定直射分量可得到莱斯模型。',
        chapterCaseTitle: '从第 5 章相控相量链到第 12 章瑞利/莱斯小尺度衰落',
        chapterCaseDetail:
          '第 5 章使相量在指定方向同相叠加。城市多径在某个观测点的相位各异，可能相长也可能相消（§12.2）。',
        chapterSection: '12.2',
        methodId: 'T2',
      },
      {
        id: 'm12-wiener',
        courseId: 'signals-dsp',
        courseName: '随机过程 / 通信原理',
        sourceConcept: '维纳—辛钦定理（自相关 ↔ 功率谱傅里叶对偶）与 OFDM 参数设计',
        sourceFormula: 'B_{\\mathrm{c}} \\propto \\frac{1}{\\sigma_\\tau},\\quad T_{\\mathrm{c}} \\propto \\frac{1}{f_{\\mathrm{D}}},\\quad T_{\\mathrm{CP}} > \\tau_{\\max}',
        sharedSkeleton: '时延域扩展越大，频域相关越窄（频率选择性）；多普勒频移展宽越大，时域相关越短（快衰落）',
        chapterCaseTitle: '功率延迟分布 PDP ↔ 相干带宽，克拉克谱 ↔ 相干时间',
        chapterCaseDetail:
          '物理信道的时延扩展 $\\sigma_\\tau$ 直接定出 5G OFDM 循环前缀长度与子载波间隔，最大多普勒 $f_{\\mathrm{D}}$ 则定出导频插入密度（§12.3–12.4）。',
        chapterSection: '12.3',
        methodId: 'T4',
      },
      {
        id: 'm12-system',
        courseId: 'comm-info',
        courseName: '通信原理与系统工程',
        sourceConcept: '多尺度级联建模与独立支路分集抗中断',
        sourceFormula: 'P(\\text{全部中断})=\\prod_{m=1}^{M} P_{\\mathrm{out},m},\\quad \\gamma_{\\mathrm{MRC}}=\\sum_{m=1}^M\\gamma_m',
        sharedSkeleton: '支路中断事件独立时，可按乘积计算全部中断的概率。最大比合并则要用各路信噪比之和与门限比较。',
        chapterCaseTitle: '三级信道分解、分集增益、RIS 确定性重构与端到端 S8 预算',
        chapterCaseDetail:
          '以“路径损耗 + 阴影衰落 + 小尺度衰落”三级串联整本书 12 章物理模型（§12.1, §12.5, §12.7），并用智能超表面 RIS 把随机相位重新拉回相干同相（§12.6）。',
        chapterSection: '12.7',
        methodId: 'T8',
      },
    ],
    protocol: {
      caseName: '从中心极限定理与维纳—辛钦定理迁移到 5G/6G 无线信道与 RIS',
      sourcePrototype:
        '在《概率论》中，中心极限定理描述大量独立随机变量之和趋于正态；在《随机过程》中，平稳过程的自相关函数与功率谱构成傅里叶变换对。',
      migrationIntoChapter:
        '第 12 章让两条数学定理直接驱动移动通信工程：散射体随机相量求和给出瑞利衰落与分集阶数 $M$（§12.2, §12.5），PDP 与多普勒谱的对偶关系直接定出 OFDM 波形框架（§12.3–12.4），而智能超表面 RIS 则反向应用第 5 章相位调控，在随机环境中主动重构确定性相长路径（§12.6）。',
      breakPoint:
        '类比在“毫米波/太赫兹稀疏信道”处断开：高频毫米波绕射弱、反射路径寥寥无几（有效散射径 $N$ 仅 2–5 条），中心极限定理“大量独立同分布项”前提不再成立，信道不再服从传统瑞利模型，而必须转向稀疏几何信道与压缩感知/波束追踪建模（§12.6）。',
      frontierTransfer:
        '随机相量叠加、多尺度波动分解与稀疏恢复思维可直接迁移至雷达海/地杂波恒虚警检测（CFAR）、扩散生成模型（Diffusion）的渐进加噪与去噪直觉，以及复杂时空网络的异常检测。',
    },
    selfCheck: {
      id: 'tc-ch12',
      scenarioTitle: '迁移思辨 · 高铁 5G 与毫米波通信波形权衡',
      prompt:
        '一列时速 350 km/h 的高铁在多径丰富的城市郊区运行，为避免信道同时陷入“频率选择性衰落”和“快衰落”困境，按 T4 双对偶关系（$B_{\\mathrm{c}}\\propto 1/\\sigma_\\tau$，$T_{\\mathrm{c}}\\propto 1/f_{\\mathrm{D}}$），OFDM 单个子载波的符号持续时间 $T_{\\mathrm{s}}$ 应满足什么夹逼窗口？',
      options: [
        '$T_{\\mathrm{s}}$ 越长越好，可以同时抵抗时延扩展和多普勒频移',
        '满足 $\\sigma_\\tau \\ll T_{\\mathrm{s}} \\ll T_{\\mathrm{c}}$：既要远大于时延扩展以保持子载波内平坦衰落，又要远小于相干时间以防高速多普勒破坏子载波正交性',
        '$T_{\\mathrm{s}}$ 越短越好，短到小于时延扩展 $\\sigma_\\tau$ 最抗干扰',
      ],
      correctIndex: 1,
      explanation:
        '这正是 T4 时频双对偶与 T6 折衷的经典工程夹逼（§12.3–12.4）：符号太短则子载波带宽 $1/T_{\\mathrm{s}} > B_{\\mathrm{c}}$ 引发频率选择性失真；符号太长则 $T_{\\mathrm{s}} > T_{\\mathrm{c}}$ 导致信道在单符号内剧变引发载波间干扰（ICI）。5G NR 可变参数集（Numerology）正是为适配不同场景的 $(\\sigma_\\tau, f_{\\mathrm{D}})$ 夹逼窗口而设计。',
    },
    relatedChapters: [3, 5, 8],
  },
};
