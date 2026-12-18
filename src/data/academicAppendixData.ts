import type { ActiveChapter, BookVolumeId } from './bookCatalog.ts';

export interface ReferenceItem {
  id: string;
  category: 'monograph' | 'standard' | 'paper';
  citation: string;
  chapters: ActiveChapter[];
  note: string;
}

export interface GlossaryEntry {
  id: string;
  abbr?: string;
  zh: string;
  en: string;
  symbolTex?: string;
  definition: string;
  chapter: ActiveChapter;
  section: string;
  volume: BookVolumeId;
}

/**
 * 附录 D：遵循 GB/T 7714—2015《信息与文献 参考文献著录规则》的权威参考文献与国际/国家标准对照表
 */
export const APPENDIX_D_REFERENCES: ReferenceItem[] = [
  // 1. 经典教材与专著（10 部）
  {
    id: 'ref-m01',
    category: 'monograph',
    citation: 'BALANIS C A. Antenna theory: analysis and design[M]. 4th ed. Hoboken: John Wiley & Sons, 2016.',
    chapters: [1, 2, 3, 4, 5, 6, 7, 8],
    note: '天线基础理论、振子、阵列、口径与微带贴片的国际通用权威教材。',
  },
  {
    id: 'ref-m02',
    category: 'monograph',
    citation: 'STUTZMAN W L, THIELE G A. Antenna theory and design[M]. 3rd ed. Hoboken: John Wiley & Sons, 2012.',
    chapters: [2, 3, 4, 5, 6, 7],
    note: '侧重物理图像与工程设计方法，涵盖阵列综合与计算电磁学入门。',
  },
  {
    id: 'ref-m03',
    category: 'monograph',
    citation: 'KRAUS J D, MARHEFKA R J. Antennas for all applications[M]. 3rd ed. New York: McGraw-Hill, 2002.',
    chapters: [1, 2, 3, 4, 6],
    note: '螺旋天线、射电天文大口径反射面与直观辐射物理阐释经典之作。',
  },
  {
    id: 'ref-m04',
    category: 'monograph',
    citation: 'MAILLOUX R J. Phased array antenna handbook[M]. 3rd ed. Norwood: Artech House, 2018.',
    chapters: [5, 8],
    note: '有源相控阵扫描盲点、互耦、量化副瓣与宽带真时延工程专著。',
  },
  {
    id: 'ref-m05',
    category: 'monograph',
    citation: 'POZAR D M. Microwave engineering[M]. 4th ed. Hoboken: John Wiley & Sons, 2011.',
    chapters: [3, 7, 8],
    note: '传输线理论、史密斯圆图、二端口散射参数与微波网络校准经典教材。',
  },
  {
    id: 'ref-m06',
    category: 'monograph',
    citation: 'RAPPAPORT T S. Wireless communications: principles and practice[M]. 2nd ed. Upper Saddle River: Prentice Hall, 2002.',
    chapters: [9, 12],
    note: '近地双径、绕射损耗、对数正态阴影与移动多径统计信道经典参考。',
  },
  {
    id: 'ref-m07',
    category: 'monograph',
    citation: 'GOLDSMITH A. Wireless communications[M]. Cambridge: Cambridge University Press, 2005.',
    chapters: [8, 12],
    note: 'MIMO 信道容量、注水定理、分集接收与自适应调制编码理论专著。',
  },
  {
    id: 'ref-m08',
    category: 'monograph',
    citation: '魏文元, 宫德明, 陈必森. 天线原理[M]. 北京: 国防工业出版社, 1985.',
    chapters: [1, 2, 3, 4, 5, 6],
    note: '国内天线理论奠基性经典教材，推导严谨、符号体系清晰。',
  },
  {
    id: 'ref-m09',
    category: 'monograph',
    citation: '宋铮, 张建华, 黄冶. 天线与电波传播[M]. 第 2 版. 西安: 西安电子科技大学出版社, 2011.',
    chapters: [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12],
    note: '国内电子信息类广泛采用的“天线 + 电波传播”一体化课程教材。',
  },
  {
    id: 'ref-m10',
    category: 'monograph',
    citation: '谢处方, 饶克谨. 电磁场与电磁波[M]. 第 5 版. 北京: 高等教育出版社, 2019.',
    chapters: [1, 2, 9],
    note: '麦克斯韦方程、波动方程与平面波反射折射先修课程国家规划教材。',
  },

  // 2. 国际与国家工程标准（11 项）
  {
    id: 'ref-s01',
    category: 'standard',
    citation: 'IEEE. IEEE standard for definitions of terms for antennas: IEEE Std 145—2013[S]. New York: IEEE, 2014.',
    chapters: [3, 4, 5, 6, 7, 8],
    note: '方向性系数、增益、极化轴比、有效口径等天线术语国际标准定义。',
  },
  {
    id: 'ref-s02',
    category: 'standard',
    citation: 'ITU-R. Calculation of free-space attenuation: Recommendation ITU-R P.525-4[S]. Geneva: ITU, 2019.',
    chapters: [3, 9],
    note: '自由空间传输损耗与电场强度换算标准建议书。',
  },
  {
    id: 'ref-s03',
    category: 'standard',
    citation: 'ITU-R. Propagation by diffraction: Recommendation ITU-R P.526-15[S]. Geneva: ITU, 2019.',
    chapters: [9],
    note: '单刃峰、多刃峰与光滑球面绕射损耗计算标准模型。',
  },
  {
    id: 'ref-s04',
    category: 'standard',
    citation: 'ITU-R. The radio refractive index: its formula and refractivity data: Recommendation ITU-R P.453-14[S]. Geneva: ITU, 2019.',
    chapters: [9, 10],
    note: '大气折射率 N 与等效地球半径因子 k = 4/3 标准公式。',
  },
  {
    id: 'ref-s05',
    category: 'standard',
    citation: 'ITU-R. Attenuation by atmospheric gases and related effects: Recommendation ITU-R P.676-13[S]. Geneva: ITU, 2022.',
    chapters: [10],
    note: '22.235 GHz 水汽峰与 60 GHz 氧气吸收带逐线计算标准。',
  },
  {
    id: 'ref-s06',
    category: 'standard',
    citation: 'ITU-R. Specific attenuation model for rain for use in prediction methods: Recommendation ITU-R P.838-3[S]. Geneva: ITU, 2005.',
    chapters: [10],
    note: '降雨特征衰减幂律系数 k 与 α（水平/垂直极化）标准表。',
  },
  {
    id: 'ref-s07',
    category: 'standard',
    citation: 'ITU-R. Propagation data and prediction methods required for the design of Earth-space telecommunication systems: Recommendation ITU-R P.618-13[S]. Geneva: ITU, 2017.',
    chapters: [10],
    note: '星地链路雨衰统计、可用度预算、去极化与天空噪声温度综合建议书。',
  },
  {
    id: 'ref-s08',
    category: 'standard',
    citation: 'ITU-R. Ionospheric propagation data and prediction methods required for the design of satellite services and systems: Recommendation ITU-R P.531-14[S]. Geneva: ITU, 2019.',
    chapters: [11],
    note: '电离层群延迟、法拉第旋转与闪烁统计预测标准。',
  },
  {
    id: 'ref-s09',
    category: 'standard',
    citation: '3GPP. Study on channel model for frequencies from 0.5 to 100 GHz: 3GPP TR 38.901 V17.0.0[S]. Sophia Antipolis: 3GPP, 2022.',
    chapters: [8, 12],
    note: '5G/毫米波城市宏/微小区路径损耗、阴影方差与空间稀疏信道模型。',
  },
  {
    id: 'ref-s10',
    category: 'standard',
    citation: '中华人民共和国环境保护部. 电磁环境控制限值: GB 8702—2014[S]. 北京: 中国环境科学出版社, 2014.',
    chapters: [1, 7],
    note: '我国公众电磁暴露电场、磁场与等效功率密度强制控制限值标准。',
  },
  {
    id: 'ref-s11',
    category: 'standard',
    citation: '国家技术监督局. 物理科学和技术中使用的数学符号: GB/T 3102.11—1993[S]. 北京: 中国标准出版社, 1994.',
    chapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    note: '全书数学常数正体、标量物理量斜体与矢量矩阵黑斜体的排版依据。',
  },

  // 3. 里程碑原始论文（5 篇）
  {
    id: 'ref-p01',
    category: 'paper',
    citation: 'FRIIS H T. A note on a simple transmission formula[J]. Proceedings of the IRE, 1946, 34(5): 254-256.',
    chapters: [3, 9],
    note: '建立自由空间弗里斯传输公式与有效接收面积基本关系。',
  },
  {
    id: 'ref-p02',
    category: 'paper',
    citation: 'DOLPH C L. A current distribution for broadside arrays which optimizes the relationship between beam width and side-lobe level[J]. Proceedings of the IRE, 1946, 34(6): 335-348.',
    chapters: [5],
    note: '提出切比雪夫等副瓣阵列综合的最优折衷定理。',
  },
  {
    id: 'ref-p03',
    category: 'paper',
    citation: 'CHU L J. Physical limitations of omni-directional antennas[J]. Journal of Applied Physics, 1948, 19(12): 1163-1175.',
    chapters: [4, 7],
    note: '奠定电小天线最小品质因数 Q 与体积带宽物理极限。',
  },
  {
    id: 'ref-p04',
    category: 'paper',
    citation: 'RUZE J. Antenna tolerance theory—a review[J]. Proceedings of the IEEE, 1966, 54(4): 633-640.',
    chapters: [6],
    note: '导出反射面随机加工误差与增益衰落的经典 Ruze 公式。',
  },
  {
    id: 'ref-p05',
    category: 'paper',
    citation: 'CLARKE R H. A statistical theory of mobile-radio reception[J]. Bell System Technical Journal, 1968, 47(6): 957-1000.',
    chapters: [12],
    note: '建立移动多径接收瑞利包络统计与经典 U 形多普勒功率谱模型。',
  },
];

/**
 * 附录 E：全国科学技术名词审定委员会规范中英文术语与缩略语速查表（54 条，覆盖全书 12 章）
 */
export const APPENDIX_E_GLOSSARY: GlossaryEntry[] = [
  // Ch 1
  { id: 'gl-esize', zh: '电尺寸', en: 'Electrical Size', symbolTex: '\\ell/\\lambda', definition: '物理几何尺度与工作波长之无量纲比值，决定电路集总域与电磁波动域的边界。', chapter: 1, section: '1.7', volume: 'antenna' },
  { id: 'gl-fdtd', abbr: 'FDTD', zh: '时域有限差分法', en: 'Finite-Difference Time-Domain Method', definition: '在 Yee 交错时空网格上离散求解麦克斯韦旋度方程的显式时域数值方法。', chapter: 1, section: '1.3', volume: 'antenna' },
  { id: 'gl-sar', abbr: 'SAR', zh: '比吸收率', en: 'Specific Absorption Rate', symbolTex: '\\mathrm{SAR}', definition: '单位质量生物组织吸收的射频电磁功率（单位 W/kg），用于衡量近场热效应安全。', chapter: 1, section: '1.8', volume: 'antenna' },
  // Ch 2
  { id: 'gl-mvp', zh: '推迟磁矢量位', en: 'Retarded Magnetic Vector Potential', symbolTex: '\\boldsymbol{A}(\\boldsymbol{r})', definition: '由体电流分布与推迟格林函数卷积构造的辅助势函数，是连接源与场的桥梁。', chapter: 2, section: '2.2', volume: 'antenna' },
  { id: 'gl-hertz', zh: '赫兹偶极子', en: 'Hertzian Dipole', symbolTex: 'I\\,\\mathrm{d}l', definition: '长度远小于波长且电流均匀分布的理想无穷小线电流辐射元胞。', chapter: 2, section: '2.3', volume: 'antenna' },
  { id: 'gl-farfield', zh: '夫琅禾费远场区', en: 'Fraunhofer Far-Field Region', symbolTex: 'R_{\\mathrm{ff}} = 2D^2/\\lambda', definition: '口径边缘最大二次球面相位误差不超过 π/8（22.5°）的平面波近似辐射区。', chapter: 2, section: '2.6', volume: 'antenna' },
  { id: 'gl-poynting', zh: '复坡印廷矢量', en: 'Complex Poynting Vector', symbolTex: '\\boldsymbol{S} = \\tfrac{1}{2}\\boldsymbol{E}\\times\\boldsymbol{H}^*', definition: '其实部表征平均有功功率流密度，虚部与近场中周期交换的无功功率有关。', chapter: 2, section: '2.4', volume: 'antenna' },
  { id: 'gl-duality', zh: '电磁对偶原理', en: 'Electromagnetic Duality Principle', definition: '利用麦克斯韦方程对称性，互换电/磁场与电/磁流源即可直接导出对偶结构场解。', chapter: 2, section: '2.5', volume: 'antenna' },
  { id: 'gl-reciprocity', zh: '洛伦兹互易定理', en: 'Lorentz Reciprocity Theorem', definition: '在线性各向同性介质中，互易天线发射与接收的归一化方向图一致。', chapter: 3, section: '3.5', volume: 'antenna' },
  // Ch 3
  { id: 'gl-hpbw', abbr: 'HPBW', zh: '半功率波束宽度', en: 'Half-Power Beamwidth', symbolTex: '\\theta_{3\\,\\mathrm{dB}}', definition: '主瓣方向图功率下降至峰值一半（−3 dB）的两个方向之间的夹角。', chapter: 3, section: '3.1', volume: 'antenna' },
  { id: 'gl-sll', abbr: 'SLL', zh: '副瓣电平', en: 'Side-Lobe Level', symbolTex: '\\mathrm{SLL}', definition: '最高副瓣峰值功率相对于主瓣峰值功率的对数比值（通常为负 dB 值）。', chapter: 3, section: '3.1', volume: 'antenna' },
  { id: 'gl-dir', zh: '方向性系数', en: 'Directivity', symbolTex: 'D', definition: '最大辐射强度与全空间平均辐射强度之比，反映天线集中辐射功率的几何能力。', chapter: 3, section: '3.2', volume: 'antenna' },
  { id: 'gl-gain', zh: '天线增益', en: 'Antenna Gain', symbolTex: 'G = \\eta_{\\mathrm{rad}} D', definition: '方向性系数与辐射效率的乘积，计入天线导体与介质欧姆损耗。', chapter: 3, section: '3.2', volume: 'antenna' },
  { id: 'gl-ar', abbr: 'AR', zh: '极化轴比', en: 'Axial Ratio', symbolTex: '\\mathrm{AR}', definition: '极化椭圆长轴与短轴之比；圆极化理想值为 1（0 dB），线极化趋于无穷大。', chapter: 3, section: '3.4', volume: 'antenna' },
  { id: 'gl-plf', abbr: 'PLF', zh: '极化失配因子', en: 'Polarization Loss Factor', symbolTex: '\\mathrm{PLF}', definition: '来波极化与接收天线极化矢量内积模平方，表征极化不一致引起的功率损失。', chapter: 3, section: '3.4', volume: 'antenna' },
  { id: 'gl-vswr', abbr: 'VSWR', zh: '电压驻波比', en: 'Voltage Standing Wave Ratio', symbolTex: '\\mathrm{VSWR}', definition: '馈线上驻波波腹电压与波节电压之比，等于 (1+|Γ|)/(1−|Γ|)。', chapter: 3, section: '3.3', volume: 'antenna' },
  { id: 'gl-ae', zh: '有效接收面积', en: 'Effective Aperture', symbolTex: 'A_{\\mathrm{e}} = \\frac{\\lambda^2}{4\\pi}G', definition: '接收天线从入射平面波中截获功率的等效面积，与工作波长平方及增益成正比。', chapter: 3, section: '3.5', volume: 'antenna' },
  { id: 'gl-friis', zh: '弗里斯传输公式', en: 'Friis Transmission Equation', symbolTex: 'P_{\\mathrm{r}}/P_{\\mathrm{t}}', definition: '定量关联发射功率、收发天线增益、波长与传播距离的自由空间基本链路方程。', chapter: 3, section: '3.6', volume: 'antenna' },
  { id: 'gl-rcs', abbr: 'RCS', zh: '雷达散射截面', en: 'Radar Cross Section', symbolTex: '\\sigma_{\\mathrm{rcs}}', definition: '表征目标向雷达接收方向散射电磁波能力的等效截面积（单位 m² 或 dBsm）。', chapter: 3, section: '3.7', volume: 'antenna' },
  // Ch 4
  { id: 'gl-rrad', zh: '辐射电阻', en: 'Radiation Resistance', symbolTex: 'R_{\\mathrm{r}}', definition: '将天线向自由空间辐射的有功功率折算为端口等效电阻；半波振子精确基准为 73.08 Ω。', chapter: 4, section: '4.1', volume: 'antenna' },
  { id: 'gl-yagi', zh: '八木—宇田天线', en: 'Yagi-Uda Antenna', definition: '由有源振子、反射器与若干引向器通过互阻抗耦合构成的高增益端射寄生阵列。', chapter: 4, section: '4.4', volume: 'antenna' },
  { id: 'gl-image', zh: '镜像原理', en: 'Image Theory', definition: '用等效镜像电流源替代理想导电平面边界，将半空间辐射问题化为自由空间叠加。', chapter: 4, section: '4.2', volume: 'antenna' },
  { id: 'gl-chu', zh: '电小天线 Chu 极限', en: 'Chu Limit for Electrically Small Antennas', symbolTex: 'Q_{\\min}', definition: '包围球半径满足 ka ≪ 1 时由近场储能锁定的最小辐射品质因数与带宽上限。', chapter: 4, section: '4.7', volume: 'antenna' },
  // Ch 5
  { id: 'gl-af', abbr: 'AF', zh: '阵因子', en: 'Array Factor', symbolTex: '\\mathrm{AF}(\\psi)', definition: '各向同性点源按给定空间排布与复权值叠加形成的空间干涉因子。', chapter: 5, section: '5.2', volume: 'antenna' },
  { id: 'gl-pattern-mult', zh: '方向图乘积定理', en: 'Pattern Multiplication Theorem', symbolTex: 'F = f_{\\mathrm{e}}\\cdot\\mathrm{AF}', definition: '相似且取向一致的阵元组成阵列时，总远场方向图等于单元方向图与阵因子之积。', chapter: 5, section: '5.2', volume: 'antenna' },
  { id: 'gl-vis', zh: '可见区', en: 'Visible Region', symbolTex: '|u| = |\\sin\\theta| \\le 1', definition: '对应真实空间实角度 θ ∈ [−90°, 90°] 的阵因子相位变量映射区间。', chapter: 5, section: '5.4', volume: 'antenna' },
  { id: 'gl-grating', zh: '栅瓣', en: 'Grating Lobe', definition: '阵元间距过大导致空间混叠，在可见区内出现与主瓣等高的寄生辐射波束。', chapter: 5, section: '5.6', volume: 'antenna' },
  { id: 'gl-cheby', zh: '切比雪夫加权', en: 'Dolph-Chebyshev Weighting', definition: '在给定等副瓣电平约束下获得最窄主瓣宽度的最优一维阵列幅度加权方法。', chapter: 5, section: '5.8', volume: 'antenna' },
  { id: 'gl-squint', zh: '波束斜视', en: 'Beam Squint', definition: '宽带相控阵采用固定移相器而非真时延时，波束指向随工作频率发生偏移的现象。', chapter: 5, section: '5.10', volume: 'antenna' },
  // Ch 6
  { id: 'gl-huygens', zh: '惠更斯等效原理', en: 'Huygens Equivalence Principle', definition: '闭合面外的电磁场可完全由闭合面上的等效切向面电流与面磁流辐射产生。', chapter: 6, section: '6.1', volume: 'antenna' },
  { id: 'gl-ap-eff', zh: '口径效率', en: 'Aperture Efficiency', symbolTex: '\\eta_{\\mathrm{ap}}', definition: '口径天线实际有效面积与物理几何面积之比，综合反映照射、溢漏、遮挡与公差损耗。', chapter: 6, section: '6.4', volume: 'antenna' },
  { id: 'gl-ruze', zh: 'Ruze 表面误差公式', en: 'Ruze Surface Tolerance Formula', symbolTex: '\\eta_{\\mathrm{rms}}', definition: '定量刻画大口径反射面均方根加工误差 σ 引起增益指数衰落的统计公式。', chapter: 6, section: '6.6', volume: 'antenna' },
  { id: 'gl-cassegrain', zh: '卡塞格伦双反射面', en: 'Cassegrain Dual-Reflector Antenna', definition: '采用抛物面主镜与双曲面副镜的经典大口径构型，具等效长焦与低溢漏噪声优势。', chapter: 6, section: '6.7', volume: 'antenna' },
  // Ch 7
  { id: 'gl-eeff', zh: '有效介电常数', en: 'Effective Permittivity', symbolTex: '\\varepsilon_{\\mathrm{eff}}', definition: '折衷微带贴片上方空气与下方介质基片边缘场分布的等效均匀介电常数。', chapter: 7, section: '7.2', volume: 'antenna' },
  { id: 'gl-pifa', abbr: 'PIFA', zh: '平面倒 F 天线', en: 'Planar Inverted-F Antenna', definition: '通过短路壁/短路针将半波贴片折叠为四分之一波长的紧凑型终端平面天线。', chapter: 7, section: '7.6', volume: 'antenna' },
  { id: 'gl-aip', abbr: 'AiP', zh: '封装天线', en: 'Antenna-in-Package', definition: '将毫米波微带贴片阵列直接集成于射频芯片封装基板以大幅缩短馈线损耗的技术。', chapter: 7, section: '7.6', volume: 'antenna' },
  // Ch 8
  { id: 'gl-mimo', abbr: 'MIMO', zh: '多输入多输出', en: 'Multiple-Input Multiple-Output', definition: '收发两端配置多副天线，利用空间自由度实现空间复用、分集或波束成形。', chapter: 8, section: '8.1', volume: 'antenna' },
  { id: 'gl-svd', abbr: 'SVD', zh: '奇异值分解', en: 'Singular Value Decomposition', symbolTex: '\\boldsymbol{H}=\\boldsymbol{U}\\boldsymbol{\\Sigma}\\boldsymbol{V}^{\\mathrm{H}}', definition: '将耦合多天线信道矩阵对角化为若干独立并行标量子信道的核心线性代数工具。', chapter: 8, section: '8.1', volume: 'antenna' },
  { id: 'gl-ecc', abbr: 'ECC', zh: '包络相关系数', en: 'Envelope Correlation Coefficient', symbolTex: '\\rho_{\\mathrm{e}}', definition: '衡量多天线辐射方向图或端口散射参数独立程度的指标，工程通常要求低于 0.5。', chapter: 8, section: '8.1', volume: 'antenna' },
  { id: 'gl-mvdr', abbr: 'MVDR', zh: '最小方差无失真响应', en: 'Minimum Variance Distortionless Response', definition: '保持期望信号方向增益恒定为 1 的前提下最小化总输出干扰噪声功率的自适应波束形成器。', chapter: 8, section: '8.2', volume: 'antenna' },
  { id: 'gl-vna', abbr: 'VNA', zh: '矢量网络分析仪', en: 'Vector Network Analyzer', definition: '精确测量射频与天线端口复散射参数（幅度和相位 S 参数）的核心微波仪器。', chapter: 8, section: '8.7', volume: 'antenna' },
  // Ch 9
  { id: 'gl-fspl', abbr: 'FSPL', zh: '自由空间路径损耗', en: 'Free-Space Path Loss', symbolTex: 'L_{\\mathrm{fs}}', definition: '无遮挡自由空间中全向参考收发天线之间的功率扩散衰减比 (4πR/λ)²。', chapter: 9, section: '9.2', volume: 'propagation' },
  { id: 'gl-fresnel', zh: '第一菲涅耳区', en: 'First Fresnel Zone', symbolTex: 'r_1', definition: '收发连线周围绕射程差不超过半波长的旋转椭球区域，通常需保持 60% 以上无遮挡余隙。', chapter: 9, section: '9.3', volume: 'propagation' },
  { id: 'gl-brewster', zh: '布儒斯特角', en: 'Brewster Angle', symbolTex: '\\theta_{\\mathrm{B}}', definition: '平行（垂直于地面）极化波斜入射理想介质界面时反射系数降为零的特定入射角。', chapter: 9, section: '9.4', volume: 'propagation' },
  { id: 'gl-tworay', zh: '双径断点距离', en: 'Two-Ray Breakpoint Distance', symbolTex: 'd_{\\mathrm{b}} = 4h_{\\mathrm{t}}h_{\\mathrm{r}}/\\lambda', definition: '理想掠射双径模型中程差约为半个波长、相对自由空间出现最后一个增强峰的距离。更远处损耗斜率逐渐趋近 40 dB/dec。', chapter: 9, section: '9.4', volume: 'propagation' },
  // Ch 10
  { id: 'gl-refract', zh: '大气折射度', en: 'Atmospheric Refractivity', symbolTex: 'N = (n-1)\\times 10^6', definition: '表征对流层折射率偏离真空 1 的百万分率标度，决定射线弯曲与大气波导形成。', chapter: 10, section: '10.1', volume: 'propagation' },
  { id: 'gl-rain', zh: '降雨特征衰减', en: 'Specific Rain Attenuation', symbolTex: '\\gamma_{\\mathrm{R}} = k R^\\alpha', definition: '单位降雨路径上的功率衰减率（dB/km），随频率高于 10 GHz 后急剧攀升。', chapter: 10, section: '10.3', volume: 'propagation' },
  { id: 'gl-xpd', abbr: 'XPD', zh: '交叉极化鉴别率', en: 'Cross-Polarization Discrimination', definition: '同极化接收分量与非球形雨滴引起的正交交叉极化泄漏分量之功率比（dB）。', chapter: 10, section: '10.3', volume: 'propagation' },
  // Ch 11
  { id: 'gl-fof2', abbr: 'foF2', zh: 'F2 层临界频率', en: 'Critical Frequency of F2 Layer', symbolTex: 'f_{\\mathrm{o}}F_2', definition: '垂直入射电波能被电离层 F2 层折返的最高频率，由峰值电子密度决定。', chapter: 11, section: '11.2', volume: 'propagation' },
  { id: 'gl-muf', abbr: 'MUF', zh: '最高可用频率', en: 'Maximum Usable Frequency', symbolTex: '\\mathrm{MUF} = f_{\\mathrm{c}}\\sec\\phi_0', definition: '给定收发跨距与电离层状态下天波能够斜入射折返的最高工作频率。', chapter: 11, section: '11.3', volume: 'propagation' },
  { id: 'gl-tec', abbr: 'TEC', zh: '电子总含量', en: 'Total Electron Content', symbolTex: '\\mathrm{TEC}', definition: '沿电波传播路径单位截面积柱体内的自由电子总数（1 TECU = 10¹⁶ el/m²）。', chapter: 11, section: '11.5', volume: 'propagation' },
  { id: 'gl-faraday', zh: '法拉第旋转', en: 'Faraday Rotation', definition: '地磁场导致电离层呈磁化各向异性，使穿越其中的线极化波极化面按 f⁻² 持续旋转。', chapter: 11, section: '11.4', volume: 'propagation' },
  // Ch 12
  { id: 'gl-rayleigh', zh: '瑞利与莱斯衰落', en: 'Rayleigh & Rician Fading', definition: '无主导直射径时的多径随机相量包络服从瑞利分布；存在强直射径时由莱斯 K 因子刻画。', chapter: 12, section: '12.2', volume: 'propagation' },
  { id: 'gl-bc-tc', zh: '相干带宽与相干时间', en: 'Coherence Bandwidth & Coherence Time', symbolTex: 'B_{\\mathrm{c}},\\ T_{\\mathrm{c}}', definition: '分别与均方根时延扩展及最大多普勒频移成反比，界定频率选择性与快慢衰落边界。', chapter: 12, section: '12.3', volume: 'propagation' },
  { id: 'gl-ris', abbr: 'RIS', zh: '智能超表面', en: 'Reconfigurable Intelligent Surface', definition: '由大量亚波长可编程反射单元组成的近无源平面阵列，可动态重构无线传播环境。', chapter: 12, section: '12.5', volume: 'propagation' },
  { id: 'gl-xlmimo', abbr: 'XL-MIMO', zh: '超大规模多输入多输出阵列', en: 'Extremely Large-Scale MIMO', symbolTex: 'R_{\\mathrm{ff}} = 2D^2/\\lambda', definition: '电口径极大的 6G 阵列系统，其夫琅禾费远场边界推至数十米，终端普遍处于辐射近场。', chapter: 8, section: '8.1', volume: 'antenna' },
  { id: 'gl-beamfocus', zh: '近场球面波束聚焦', en: 'Near-Field Spherical Beam Focusing', definition: '利用精确球面波相位共轭在辐射近场实现三维空间点聚焦，解锁同角度距离维复用。', chapter: 8, section: '8.1', volume: 'antenna' },
  { id: 'gl-pginv', zh: '物理引导阵流形反演', en: 'Physics-Guided Array Manifold Inversion', symbolTex: '(\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{A}+\\lambda\\boldsymbol{I})^{-1}\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{y}', definition: '将麦克斯韦空间采样阵流形作为硬约束嵌入反演与代理模型，确保盲区外推满足功率守恒。', chapter: 8, section: '8.5', volume: 'antenna' },
  { id: 'gl-isac', abbr: 'ISAC', zh: '通感一体化', en: 'Integrated Sensing and Communication', definition: '通信基站与雷达感知共用硬件阵列、频谱与波形资源，实现香农容量与测距精度联合优化。', chapter: 12, section: '12.5', volume: 'propagation' },
  { id: 'gl-crlb', abbr: 'CRLB', zh: '克拉美—罗下界', en: 'Cramér-Rao Lower Bound', symbolTex: '\\sigma_R = \\frac{c_0}{4\\pi B_{\\mathrm{rms}}\\sqrt{2\\,\\mathrm{SNR}_{\\mathrm{echo}}}}', definition: '无偏参数估计方差的理论下限，用于量化通感一体化雷达测距精度的物理极限。', chapter: 12, section: '12.5', volume: 'propagation' },
  // Newly added antenna & propagation glossary entries (P1)
  { id: 'gl-spiral', zh: '平面螺旋天线', en: 'Planar Spiral Antenna', symbolTex: 'r = a\\varphi,\\ r = r_0\\mathrm{e}^{a\\varphi}', definition: '包括阿基米德与等角（对数）螺旋两类自互补印刷宽带结构，依赖活动区滑动实现超宽带圆极化。', chapter: 4, section: '4.6', volume: 'antenna' },
  { id: 'gl-wgslot', zh: '波导宽边纵缝阵', en: 'Longitudinal Slotted Waveguide Array', symbolTex: 'g_n \\propto \\sin^2(\\pi x_n/a)', definition: '沿矩形波导宽边中轴左右交替偏置半波纵缝以补偿导波反相，并用偏置量实现泰勒低副瓣加权。', chapter: 7, section: '7.1', volume: 'antenna' },
  { id: 'gl-ra-ta', zh: '平面反射阵与透射阵', en: 'Reflectarray & Transmitarray', symbolTex: '\\Delta\\phi_{mn}', definition: '空间馈电与平面移相单元结合的高增益薄型口径，靠单元尺寸或转角逐点补偿球面波程差。', chapter: 6, section: '6.5', volume: 'antenna' },
  { id: 'gl-radar77', zh: '车载 77 GHz 串馈微带 MIMO 阵', en: '77 GHz Automotive Series-Fed MIMO Radar Array', symbolTex: 'N_{\\mathrm{virt}} = N_{\\mathrm{T}} N_{\\mathrm{R}}', definition: '采用低损耗高频基板串馈锥削贴片列与非对称收发阵列（如 3T4R），合成虚拟大孔径用于前向防撞。', chapter: 7, section: '7.2', volume: 'antenna' },
  { id: 'gl-ifa-frame', abbr: 'IFA', zh: '金属边框倒 F 天线', en: 'Metal-Frame Inverted-F Antenna', definition: '利用智能手机 CNC 金属中框分段与纳米注塑断缝构建多频四分之一波长谐振与 4×4 MIMO 解耦。', chapter: 7, section: '7.6', volume: 'antenna' },
  { id: 'gl-luneburg', zh: '龙伯透镜天线', en: 'Luneburg Lens Antenna', symbolTex: 'n(r) = \\sqrt{2-(r/R)^2}', definition: '折射率沿球半径渐变的多波束球形介质透镜，常用于高铁 5G 走廊低切换高增益视距覆盖。', chapter: 9, section: '9.2', volume: 'propagation' },
  { id: 'gl-hfswr', abbr: 'HFSWR', zh: '高频地波超视距雷达', en: 'High-Frequency Surface Wave Radar', definition: '工作于 3–30 MHz 的垂直极化岸基阵列，利用海面高电导率激发诺顿表面波探测超视距舰船。', chapter: 9, section: '9.6', volume: 'propagation' },
  { id: 'gl-tropo', zh: '对流层散射通信', en: 'Tropospheric Scatter Communication', definition: 'C 波段大口径抛物面以低仰角照射共视对流层湍流公共散射体，实现百公里级无中继超视距通信。', chapter: 10, section: '10.1', volume: 'propagation' },
  { id: 'gl-skipzone', zh: '天波寂静区与起飞仰角', en: 'Skywave Skip Zone & Takeoff Angle', symbolTex: '\\sin\\Delta \\approx \\lambda/(4h)', definition: '地波衰减殆尽而首跳天波尚未落地的环状盲区，其内径由短波水平架高线阵起飞仰角与电离层高度决定。', chapter: 11, section: '11.3', volume: 'propagation' },
  { id: 'gl-multipath-canyon', zh: '城市峡谷多径簇', en: 'Urban Canyon Multipath Cluster', definition: '由直达径、建筑幕墙镜面反射、屋顶刃形绕射与街面粗糙散射在移动台共同合成的随机相量集合。', chapter: 12, section: '12.2', volume: 'propagation' },
  { id: 'gl-msa', abbr: 'MSA', zh: '变容二极管动态超表面天线', en: 'Varactor-Loaded Metasurface Antenna', definition: '在亚波长漏波导超材料单元加载微米级变容二极管，通过直流偏压调谐表面阻抗实现全电子扫束。', chapter: 12, section: '12.5', volume: 'propagation' },
];
