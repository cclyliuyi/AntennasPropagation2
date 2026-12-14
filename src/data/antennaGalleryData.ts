export type AntennaSceneSvgId =
  | 'ch01-scale-scene'
  | 'ch03-vna-scene'
  | 'dipole-hardware'
  | 'dipole-scene'
  | 'monopole-scene'
  | 'yagi-scene'
  | 'helical-hardware'
  | 'helical-scene'
  | 'lpda-scene'
  | 'planar-spiral-hardware'
  | 'planar-spiral-scene'
  | 'aesa-scene'
  | 'horn-scene'
  | 'dish-optics'
  | 'offset-dish-scene'
  | 'slot-waveguide-scene'
  | 'reflectarray-scene'
  | 'patch-scene'
  | 'pifa-hardware'
  | 'pifa-scene'
  | 'mimo-scene'
  | 'chamber-scene'
  | 'ris-scene'
  | 'prop-los-scene'
  | 'prop-ground-wave-scene'
  | 'prop-troposcatter-scene'
  | 'prop-skywave-scene'
  | 'prop-multipath-scene';

export interface AntennaVisualPlate {
  /** Plate role label, e.g. '工程示意', '实物渲染' or '应用场景' */
  role: '工程示意' | '实物渲染' | '结构剖视' | '应用场景' | '工程实测';
  /** Editorial figure index, e.g. '图 4.A' */
  figureCode: string;
  /** Short title of this plate */
  title: string;
  /** Detailed engineering caption explaining physical structure or deployment scene */
  caption: string;
  /** Render source type */
  kind: 'image' | 'svg';
  /** Exact generated asset path under /src/assets/images/ when kind === 'image' */
  imageSrc?: string;
  /** Accessible alt text */
  alt: string;
  /** Companion engineering SVG identifier when kind === 'svg' (or schematic toggle / fallback for image) */
  svgId: AntennaSceneSvgId;
  /** When true on an image plate, offers a subtle inline toggle to view the companion schematic SVG */
  hasSchematicToggle?: boolean;
}

export interface AntennaDistinctiveSpec {
  /** Typical operating frequency band */
  band: string;
  /** Typical realized gain range */
  gain: string;
  /** Dominant polarization */
  polarization: string;
  /** One-sentence signature physical insight ("单独特色") */
  signature: string;
  /** Key engineering strengths (2-3 concise items) */
  strengths: string[];
  /** Physical trade-off / design boundary (1-2 concise items) */
  tradeoff: string;
}

export interface AntennaVideoChapter {
  /** Timestamp in seconds */
  timeSec: number;
  /** Short chapter title (4–12 chars) */
  label: string;
  /** Concise physical takeaway (1 line) */
  detail: string;
  /** Optional chapter section anchor for cross-linking (e.g. '§5.5') */
  sectionRef?: string;
}

export interface AntennaVideoExplainerSpec {
  /** Editorial title of the micro-lecture */
  title: string;
  /** Short 1-line subtitle/hook */
  subtitle: string;
  /** Static path relative to public/, resolved via withBaseUrl */
  videoSrc: string;
  /** Poster image path relative to public/, resolved via withBaseUrl */
  posterSrc: string;
  /** Optional WebVTT subtitle path relative to public/ */
  subtitlesSrc?: string;
  /** Exact duration in seconds */
  durationSec: number;
  /** Speaker/narration tag, e.g. '教师原声讲解' */
  speakerTag: string;
  /** Structured timed beats for click-to-seek and live highlight */
  chapters: AntennaVideoChapter[];
}

export interface AntennaShowcaseEntry {
  id: string;
  chapter: number;
  /** Exact section number string passed to onSelectChapter(chapter, sectionAnchor) */
  sectionAnchor: string;
  sectionRef: string;
  /** Pedagogical family group for the front-matter atlas */
  family: '基本辐射源' | '线天线与宽带阵' | '相控阵与口径天线' | '平面终端与现代系统' | '电波传播场景';
  nameZh: string;
  nameEn: string;
  /** Short editorial bridge tying this hardware showcase directly to the adjacent simulation/derivation */
  readingGuide: string;
  /** Optional custom headings for the 3-column spec strip (defaults to band/gain/polarization) */
  specLabels?: [string, string, string];
  /** Exactly 2 or more complementary figures: hardware/structure + application scene */
  plates: [AntennaVisualPlate, AntennaVisualPlate, ...AntennaVisualPlate[]];
  /** Structured distinctive engineering profile ("单独特色") */
  distinctive: AntennaDistinctiveSpec;
  /** Optional companion micro-lecture video explainer */
  videoExplainer?: AntennaVideoExplainerSpec;
}

export const ANTENNA_GALLERY_CATALOG: Record<string, AntennaShowcaseEntry> = {
  'ch01-electrical-scale': {
    id: 'ch01-electrical-scale',
    chapter: 1,
    sectionAnchor: '1.1',
    sectionRef: '§1.1',
    family: '基本辐射源',
    nameZh: '跨六个数量级的电磁波长与天线电尺寸实物对照',
    nameEn: 'Multi-Decade Electromagnetic Wavelength & Antenna Electrical Scale Comparison',
    readingGuide: '先在图中直观感受同一工作台上从 100 m 中波铁塔到 10 mm 毫米波封装天线的尺度跨越，再拖动下方 S1 三层频谱标尺验证 ℓ/λ ≥ 1/10 的辐射分界线。',
    specLabels: ['覆盖频段跨度', '物理波长跨度', '典型代表形态'],
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 1.A',
        title: '射频实验室工作台跨频段实物对照：VHF 偶极子、3.5 GHz 微带贴片、28/77 GHz 芯片封装天线与窗外中波铁塔',
        caption:
          '同一视角横跨六个数量级电磁波长：窗外远山矗立百米级中波 AM 拉线发射铁塔（λ ~ 300 m）；实验室桌面上依次陈列约 50 cm 的 VHF 铜管偶极子、约 4 cm 的 3.5 GHz FR-4 微带贴片阵列，以及被游标卡尺精密夹持的约 10 mm 毫米波 28/77 GHz 芯片级封装天线（AiP）——天线物理尺寸迥异，但其核心辐射电尺寸始终锚定在 λ/4 至 λ/2 量级。',
        kind: 'image',
        imageSrc: '/src/assets/images/ch01_electrical_scale_1796787275879.webp',
        svgId: 'ch01-scale-scene',
        alt: '射频实验室工作台跨频段天线尺度实物对照图，展示 VHF 铜管偶极子、3.5 GHz 微带贴片、游标卡尺中的毫米波封装天线与窗外百米中波发射铁塔',
      },
      {
        role: '结构剖视',
        figureCode: '图 1.B',
        title: '电尺寸判据图解：集总电路（ℓ ≪ λ/10）与分布辐射体（ℓ ≥ λ/10）及介质缩短效应',
        caption:
          '左栏按对数尺度对照 AM、VHF、5G Sub-6 与毫米波的波长及对应天线长度；右栏刻画决定“用基尔霍夫电路还是麦克斯韦电磁场”的唯一判据——电尺寸 ℓ/λ，并给出高介电常数基板使导波波长按 λg = λ₀/√εr 缩短的工程缩尺原理。',
        kind: 'svg',
        svgId: 'ch01-scale-scene',
        alt: '跨频段六阶数量级物理波长与天线尺寸标尺、集总电路与分布辐射分界判据及介质波长缩短示意图',
      },
    ],
    distinctive: {
      band: '1 MHz（AM 中波）— 77 GHz（车载毫米波）',
      gain: 'λ = 300 m → 3.9 mm（跨 5 个数量级）',
      polarization: '铁塔单极子 · 铜偶极子 · 微带贴片 · 毫米波 AiP',
      signature: '电磁世界没有绝对的“长”与“短”——决定一根导体是普通导线还是高效辐射天线的唯一标尺，是物理长度与波长的比值（电尺寸 ℓ/λ）。',
      strengths: [
        '建立从百米广播塔到毫米级芯片封装的统一物理直觉，打通频谱、波长与天线结构形态的底层联系',
        '阐明介质缩短（1/√εr）为何能将手机 Wi-Fi / 蓝牙 / 5G 天线压缩至厘米乃至毫米空间内',
      ],
      tradeoff: '强行把物理尺寸压缩至远小于 λ/10（电小天线）虽可节省空间，但会触发高 Q 储能、低辐射电阻与极窄带宽的刚性物理代价（见第 3 章 Chu 极限）。',
    },
  },

  'dipole-loop': {
    id: 'dipole-loop',
    chapter: 2,
    sectionAnchor: '2.4',
    sectionRef: '§2.2 · §2.4',
    family: '基本辐射源',
    nameZh: '对称电偶极子与屏蔽小磁环',
    nameEn: 'Electric Dipole & Shielded Small Magnetic Loop',
    readingGuide: '对照下方 D5 电磁对偶推导与 S6 对偶翻转台：左侧铜振子以交变线电流激励电场，右侧开缝铜管磁环则以闭合环流耦合磁场。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 2.A',
        title: '中心聚四氟乙烯绝缘馈电对称半波振子与开缝静电屏蔽小磁环实物',
        caption:
          '左为裸铜管加工的对称半波振子，两根 λ/4 振子臂由白色 PTFE 聚四氟乙烯绝缘块严格隔离（绝不短接），底部接入黄铜 SMA 同轴馈口；右为顶端开缝的静电屏蔽小磁环与底部内耦合小环，外铜管屏蔽近区杂散电场，仅让垂直穿过环面的交变磁通感应电流。',
        kind: 'image',
        imageSrc: '/src/assets/images/dipole_loop_accurate_1796733039780.webp',
        svgId: 'dipole-hardware',
        alt: '白色 PTFE 绝缘块隔离的铜质对称半波偶极子振子与顶端开缝静电屏蔽铜管小磁环天线实物渲染图',
      },
      {
        role: '应用场景',
        figureCode: '图 2.B',
        title: '典型应用场景：野外无线电测向（RDF）小磁环监测站与架设水平对称振子',
        caption:
          '野外高地实景中，前景非金属木质三脚架上的开缝屏蔽铜磁环连接便携频谱仪：环所在平面（E 面）呈全向圆，而水平方位面（H 面）呈“8 字形”并在垂直于环面的法向形成锐利零深（Null），借此在复杂环境中精确测定来波方位；左侧便携桅杆同步架设水平对称线振子以兼顾宽覆盖接收。',
        kind: 'image',
        imageSrc: '/src/assets/images/dipole_scene_rdf_1796736407032.webp',
        svgId: 'dipole-scene',
        hasSchematicToggle: true,
        alt: '野外高地无线电测向站木质三脚架上的屏蔽铜管小磁环、便携频谱仪与背景水平对称振子实景照片',
      },
    ],
    distinctive: {
      band: 'LF / HF / VHF（kHz–300 MHz）',
      gain: '1.5 – 2.15 dBi',
      polarization: '线极化（电偶极子 E ∥ 轴；磁环 H ∥ 轴）',
      signature: '电磁辐射最本源的“双生基元”，严格遵循 E ↔ H 对偶律，小磁环具备独特的近区抗电场干扰能力。',
      strengths: [
        '小磁环零深极其尖锐，适合高精度无线电测向与室内低噪声接收',
        '电偶极子辐射效率高、结构最简，是几乎所有线天线与阵列单元的理论母体',
      ],
      tradeoff: '电小尺寸下（L ≪ λ）辐射电阻骤降而储能电抗剧增，带宽极窄且需精密高 Q 电容调谐。',
    },
  },

  'ch03-vna-metrics': {
    id: 'ch03-vna-metrics',
    chapter: 3,
    sectionAnchor: '3.4',
    sectionRef: '§3.4',
    family: '基本辐射源',
    nameZh: '矢量网络分析仪（VNA）实测史密斯圆图与 S₁₁ 回波损耗',
    nameEn: 'Vector Network Analyzer (VNA) Smith Chart & S11 Return-Loss Bench',
    readingGuide: '在进入下方 S5 交互式史密斯圆图实验台之前，先看清真实射频实验台上如何用 SOLT 校准件消除电缆误差，并从 VNA 屏幕同时读出复反射系数轨迹与 −10 dB 阻抗带宽。',
    specLabels: ['实测核心仪器', '典型合格判据', '校准与接口标准'],
    plates: [
      {
        role: '工程实测',
        figureCode: '图 3.A',
        title: '射频测试台实景：台式矢量网络分析仪（VNA）同屏显示史密斯圆图、−30 dB 谐振 S₁₁ 曲线与黄铜喇叭待测件',
        caption:
          '防静电实验台上，台式矢量网络分析仪经低损耗柔性稳相同轴线连接支架上的 X 波段黄铜角锥喇叭待测天线（口面对准黑色尖劈吸波海绵消除桌面反射），屏幕左侧显示紧贴 50 Ω 圆心的史密斯圆图阻抗轨迹，右侧显示深度达 −30 dB 的 |S₁₁| 谐振回波损耗深谷；前景木盒内陈列用于建立端口参考面的镀金 SOLT（短路/开路/负载/直通）机械校准件。',
        kind: 'image',
        imageSrc: '/src/assets/images/ch03_vna_bench_1796787276898.webp',
        svgId: 'ch03-vna-scene',
        alt: '射频测试台上台式矢量网络分析仪 VNA 屏幕同时显示史密斯圆图与负 30 dB S11 回波损耗曲线，前端经同轴线连接对准吸波海绵的黄铜角锥喇叭与前景镀金 SOLT 校准件盒',
      },
      {
        role: '结构剖视',
        figureCode: '图 3.B',
        title: '端口测量原理：史密斯圆图 VSWR ≤ 2 匹配圆、SOLT 校准参考面与 −10 dB 阻抗带宽读取',
        caption:
          '左图将复平面归一化阻抗映射到单位反射圆内：轨迹落入中心半径 |Γ| = 1/3 的绿色虚线圆即等价于 VSWR ≤ 2 与 |S₁₁| ≤ −10 dB（≥ 90% 功率成功馈入天线）；右图给出单端口反射测量拓扑与 SOLT 参考面意义，说明为何不先做端面校准就无法测准天线真实复阻抗。',
        kind: 'svg',
        svgId: 'ch03-vna-scene',
        alt: '史密斯圆图复反射系数匹配边界与矢量网络分析仪 SOLT 校准面及 S11 负 10 dB 阻抗带宽读取原理图',
      },
    ],
    distinctive: {
      band: '台式 VNA 典型覆盖 100 kHz – 67 GHz',
      gain: '|S₁₁| ≤ −10 dB（VSWR ≤ 2.0，90% 功率馈入）',
      polarization: '50 Ω 同轴端口 · SOLT（短/开/载/通）校准参考面',
      signature: '矢量网络分析仪是天线工程师的“听诊器”——它同时测出反射波的幅度与相位，把抽象的复阻抗 Z = R + jX 实时投影为直观的史密斯圆图轨迹与 S₁₁ 谐振深谷。',
      strengths: [
        '史密斯圆图一眼区分感性（上半圆）与容性（下半圆）失配，直接指导串联/并联 L-C 匹配元件选型',
        '经 SOLT 校准把测试参考面精确推至待测天线 SMA 接头端面，彻底剥离电缆衰减与电长度相移干扰',
      ],
      tradeoff: 'S₁₁ 良好仅代表“能量进去了、没有弹回馈线”，并不能证明能量真的辐射出去了（50 Ω 纯电阻假负载同样拥有 −40 dB 的 S₁₁），辐射效率必须结合第 8 章暗室方向图实测验证。',
    },
  },

  'monopole-ground': {
    id: 'monopole-ground',
    chapter: 4,
    sectionAnchor: '4.2',
    sectionRef: '§4.2',
    family: '线天线与宽带阵',
    nameZh: '四分之一波长镜像单极子（GP 天线）',
    nameEn: 'Quarter-Wave Ground-Plane Monopole Antenna',
    readingGuide: '结合下方 S2 镜像干涉实验台观察：金属底板与 45° 下倾地网不仅构成“半个偶极子”的镜面，还把 36.5 Ω 阻抗抬升至接近 50 Ω。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 4.A',
        title: '全长 λ/4 垂直不锈钢单极子、PTFE 绝缘套筒与四根 45° 下倾辐射地网（GP 天线）',
        caption:
          '全长约 λ/4 的垂直不锈钢辐射振子经白色 PTFE 聚四氟乙烯绝缘套筒穿出中心黄铜馈电座，底座对称伸出四根呈 45° 下倾角悬空的 λ/4 不锈钢地网杆：既构建下半空间电磁镜像面，又将理想水平地网下的 36.5 Ω 输入电阻精确抬升至接近 50 Ω。',
        kind: 'image',
        imageSrc: '/src/assets/images/monopole_gp_accurate_1796733042625.webp',
        svgId: 'monopole-scene',
        alt: '全长不锈钢四分之一波长垂直单极子天线、白色 PTFE 绝缘套筒与四根 45 度下倾辐射地网杆实物渲染图',
      },
      {
        role: '应用场景',
        figureCode: '图 4.B',
        title: '典型应用场景：应急通信指挥车金属车顶 λ/4 垂直全向单极子鞭状天线',
        caption:
          '平坦的钢制车顶平台天然充当高电导电磁镜像面，仅需半波振子一半物理高度的垂直不锈钢鞭状杆，即可向四周海岸与山路提供 360° 水平无盲区垂直极化覆盖，并因能量折返上半空间而额外获得约 3 dB 增益提升。',
        kind: 'image',
        imageSrc: '/src/assets/images/monopole_scene_vehicle_1796736403757.webp',
        svgId: 'monopole-scene',
        hasSchematicToggle: true,
        alt: '沿海公路应急通信指挥车金属车顶中央安装的垂直四分之一波长 VHF 鞭状单极子天线实景照片',
      },
    ],
    distinctive: {
      band: 'MF / HF / VHF / UHF（0.5 MHz – 2.5 GHz）',
      gain: '2.15 – 5.16 dBi（随地网尺寸与倾角变化）',
      polarization: '垂直线极化（利于地表面波传播）',
      signature: '借导电大地或金属机体充当电磁“镜子”，用一半物理高度复刻对称半波振子的上半空间辐射，是移动通信最经济的垂直全向架构。',
      strengths: [
        '同轴电缆可直接底部不平衡馈电，天然省去平衡-不平衡变换器（Balun）',
        '单根垂直杆风阻小、造价低，水平面 360° 无盲区覆盖移动目标',
      ],
      tradeoff: '有限尺寸地网边缘衍射会令最大波束上翘离地，降低低仰角水平通信距离；车体或大地电导率不足时地损耗显著上升。',
    },
  },

  'yagi-dipole': {
    id: 'yagi-dipole',
    chapter: 4,
    sectionAnchor: '4.4',
    sectionRef: '§4.3 · §4.4',
    family: '线天线与宽带阵',
    nameZh: '折合半波振子与八木-宇田定向阵',
    nameEn: 'Folded Half-Wave Dipole & Yagi-Uda Array',
    readingGuide: '进入下方 S5 八木旗舰设计台拖动每根寄生杆长度，亲眼验证反射器感性滞后与引向器容性超前如何形成端射行波。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 4.C',
        title: '五单元精准渐变长度铝合金八木-宇田定向阵与紫铜折合有源振子',
        caption:
          '沿铝合金方管主梁由后向前严格排布：末端最长的铝质反射器（L > λ/2）、居中经黑色绝缘馈电盒与后走线同轴巴伦馈电的紫铜折合有源振子（阻抗约 292 Ω 变换至 50 Ω），以及前端三根逐级缩短的铝质引向器，清晰体现反射器感性滞后与引向器容性超前的行波端射机理。',
        kind: 'image',
        imageSrc: '/src/assets/images/yagi_uda_accurate_1796733035132.webp',
        svgId: 'yagi-scene',
        alt: '五单元铝合金八木-宇田定向天线实物渲染图，后置最长反射器、中置紫铜折合有源振子与前置三根逐级缩短引向器',
      },
      {
        role: '应用场景',
        figureCode: '图 4.D',
        title: '典型应用：高山点对点中继、数字电视接收与业余卫星追踪',
        caption:
          '单一馈电端口无需复杂功分馈网，即可沿主梁端射方向形成 10–16 dBi 强定向波束与优异前后比，广泛部署于屋顶广播接收、野外 VHF/UHF 应急中继与低轨卫星地面跟踪站。',
        kind: 'svg',
        svgId: 'yagi-scene',
        alt: '高山中继塔点对点通信与屋顶八木天线定向接收应用场景图',
      },
    ],
    distinctive: {
      band: 'VHF / UHF（50 MHz – 2.4 GHz）',
      gain: '9 – 18 dBi（随引向器数增长）',
      polarization: '线极化（交叉双八木可合成圆极化）',
      signature: '仅需单端口馈电，依靠寄生单元互耦感性/容性相位梯度自发形成行波端射，是性价比最高的经典高增益线天线。',
      strengths: [
        '免去复杂馈电网络，结构轻巧抗风载，前后比（F/B）可达 15–25 dB',
        '采用折合振子可抵消多引向器互耦引起的输入电阻塌陷，改善宽带匹配',
      ],
      tradeoff: '谐振耦合决定相对带宽较窄（通常 5%–10%）；单元超过 15 节后增益增长显著饱和。',
    },
  },

  'helical-axial': {
    id: 'helical-axial',
    chapter: 4,
    sectionAnchor: '4.5',
    sectionRef: '§4.5',
    family: '线天线与宽带阵',
    nameZh: '轴向模圆极化螺旋天线',
    nameEn: 'Axial-Mode Circularly Polarized Helical Antenna',
    readingGuide: '在下方 S6 螺旋天线沙盒开启 3D 行波电流动画，对比周长 C ≈ 1λ 的轴向模端射圆极化与电小法向模的物理差异。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 4.E',
        title: '圆形铝质反射底板与六匝紫铜管轴向模右旋圆极化（RHCP）螺旋',
        caption:
          '抛光紫铜管绕制于低损耗透明 PTFE 支架上，单匝周长 C ≈ 1.0λ、螺距 S ≈ 0.25λ，底部配直径约 0.8λ 的拉丝铝反射底板与镀金 SMA 同轴馈电口，绕向直接决定右旋或左旋圆极化。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_helical_axial_1796729115408.webp',
        svgId: 'helical-hardware',
        alt: '金属圆形反射底板与六匝铜管绕制的轴向模右旋圆极化螺旋天线实物渲染图',
      },
      {
        role: '应用场景',
        figureCode: '图 4.F',
        title: '典型应用场景：科研楼顶双轴低轨卫星（LEO）圆极化轴向模螺旋测控站',
        caption:
          '架设于楼顶双轴伺服跟踪云台的双螺旋阵面斜指高空，轴向模螺旋天生发射宽带纯圆极化端射波束，穿越电离层发生法拉第旋转或卫星高速过境翻滚时几乎无极化失配损耗，是低轨遥测与深空测控的经典地面站构型。',
        kind: 'image',
        imageSrc: '/src/assets/images/helical_scene_satcom_1796736408736.webp',
        svgId: 'helical-scene',
        hasSchematicToggle: true,
        alt: '高校科研楼顶混凝土台座上双轴跟踪云台搭载的双副铜管轴向模螺旋卫星测控天线实景照片',
      },
    ],
    distinctive: {
      band: 'UHF / L / S 频段（300 MHz – 3 GHz）',
      gain: '10 – 16 dBic（随圈数 N 增长）',
      polarization: '纯圆极化（RHCP / LHCP，轴比 AR < 1.5 dB）',
      signature: '依靠汉森-伍德亚德行波相速自平衡条件，单根铜管绕成螺旋即可稳定输出近 1.7:1 倍频程宽带纯圆极化端射波束。',
      strengths: [
        '圆极化天然免疫电离层法拉第旋转及卫星姿态翻滚带来的极化损耗',
        '行波电流机制使输入阻抗在宽频带内稳定于纯阻约 140 Ω，调试容差极大',
      ],
      tradeoff: '高增益螺旋需较长轴向长度（L = NS），在低频段（< 300 MHz）机械体积、支架刚度与风阻偏大。',
    },
  },

  'log-periodic': {
    id: 'log-periodic',
    chapter: 4,
    sectionAnchor: '4.6',
    sectionRef: '§4.6',
    family: '线天线与宽带阵',
    nameZh: '对数周期偶极子阵（LPDA）',
    nameEn: 'Log-Periodic Dipole Array (LPDA)',
    readingGuide: '在下方 S7 LPDA 扫频沙盒点击“自动扫频”，直观查看不同频率下沿等比振子列滑动的“λ/2 活动辐射区”。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 4.G',
        title: '阳极氧化铝合金双馈杆阶梯式对数周期偶极子天线（LPDA）',
        caption:
          '两根平行铝方管兼作交叉倒相集合馈线，沿轴线按固定比例因子 τ = Lₙ₊₁ / Lₙ 依次排布从长到短的偶极子振子，射频信号由前端最短振子顶端的镀金 SMA 端口馈入。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_log_periodic_1796729116678.webp',
        svgId: 'lpda-scene',
        alt: '精密铝合金双馈杆阶梯式对数周期偶极子阵 LPDA 实物渲染图，展示等比缩短振子与前端镀金接口',
      },
      {
        role: '应用场景',
        figureCode: '图 4.H',
        title: '典型应用场景：3 米法半电波暗室 EMC 宽带辐射骚扰全频段扫频测试',
        caption:
          '墙顶铺满深蓝尖劈吸波泡棉、地面保留金属反射地板的 3 米法 EMC 半暗室内，非金属玻璃钢三脚架上的阶梯 LPDA 对准木质转台上的待测设备（EUT）；借助随频率沿振子列自动滑动的“λ/2 活动区”，单副天线即可连续完成 30 MHz–3 GHz 扫频认证。',
        kind: 'image',
        imageSrc: '/src/assets/images/lpda_scene_emc_1796736411381.webp',
        svgId: 'lpda-scene',
        hasSchematicToggle: true,
        alt: '3米法半电波暗室内玻璃钢三脚架架设的对数周期偶极子天线 LPDA 对准转台待测设备 EUT 进行 EMC 扫频测试实景照片',
      },
    ],
    distinctive: {
      band: 'HF / VHF / UHF / 微波（30 MHz – 6 GHz，单只可达 10:1）',
      gain: '7 – 11 dBi（全频段高度平坦）',
      polarization: '线极化（交叉双 LPDA 支持双极化）',
      signature: '以几何“自相似缩放”突破单频谐振枷锁——频率变化时辐射活动区在阵列上平移而非失配，实现跨倍频程近乎恒定的方向图与驻波。',
      strengths: [
        '单副天线覆盖数个倍频程，免去频繁更换测试天线，EMC 认证与频谱监测效率极高',
        '全频带增益与驻波比（VSWR < 2.0）波动极小，前后比稳定',
      ],
      tradeoff: '同一时刻仅局部振子参与辐射，口径利用率低于同尺寸八木天线，故峰值增益适中；且相位中心随频率沿轴线移动，超宽带脉冲存在色散。',
    },
  },

  'planar-spiral': {
    id: 'planar-spiral',
    chapter: 4,
    sectionAnchor: '4.6',
    sectionRef: '§4.6',
    family: '线天线与宽带阵',
    nameZh: '阿基米德螺旋与等角（对数）螺旋天线',
    nameEn: 'Archimedean & Equiangular Planar Spiral Antennas',
    readingGuide: '结合上方 S7 LPDA 活动区平移思想，对比阿基米德螺旋（等距等宽 r = aφ）与等角螺旋（自互补按角展宽 r = r₀ exp(aφ)）如何用 1λ 环形辐射带实现 10:1 超宽带圆极化。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 4.I',
        title: 'F4B 聚四氟乙烯基板蚀刻紫铜阿基米德螺旋（r = aφ）与等角螺旋（r = r₀ exp(aφ)）实物',
        caption:
          '在淡米白色编织玻纤聚四氟乙烯（F4B-2）微波高频介质圆盘上直接光刻蚀刻出的两副经典非频变平面螺旋：左为等距等宽紧密绕制的双臂阿基米德螺旋，铜带与介质缝宽比 1:1 呈自互补结构（输入阻抗接近 Babinet 理论值 η₀/2 ≈ 188.5 Ω）；右为严格满足拉姆齐纯角度原理的等角（对数）螺旋，双铜臂宽度随半径按指数展宽。两者均由中心宽带巴伦反相馈电，并常配吸波背腔实现单向圆极化辐射。',
        kind: 'image',
        imageSrc: '/src/assets/images/spiral_f4b_exact_1796780117434.webp',
        svgId: 'planar-spiral-hardware',
        hasSchematicToggle: true,
        alt: 'F4B 聚四氟乙烯微波介质圆盘上精确蚀刻的紫铜双臂阿基米德螺旋与 90 度自互补等角对数螺旋天线俯视微距实物图',
      },
      {
        role: '应用场景',
        figureCode: '图 4.J',
        title: '典型应用场景：外场四单元宽带螺旋电子侦察（EW）与比相测向干涉阵',
        caption:
          '四只配吸波背腔的圆柱形铝壳宽带平面螺旋沿精密铝质基线杆等距排布于野战测试三脚架上，透过前端 F4B 介质窗可见蚀刻铜螺旋阵面，背部等长同轴线直连便携频谱测向接收机；依靠随频率内外滑动的 C ≈ 1λ 活动辐射环，整阵无需机械切换即可覆盖多倍频程任意极化来波侦察与高精度比相测向。',
        kind: 'image',
        imageSrc: '/src/assets/images/spiral_scene_ew_df_1796778268962.webp',
        svgId: 'planar-spiral-scene',
        hasSchematicToggle: true,
        alt: '阳光明媚的外场机场测试场上三脚架架设的四单元宽带圆柱铝背腔平面螺旋电子侦察与比相测向干涉阵及便携频谱仪实景照片',
      },
    ],
    distinctive: {
      band: 'L – Ka 超宽带（0.5 – 40 GHz，单只可达 10:1 – 20:1）',
      gain: '2 – 5 dBic（带吸波背腔单向宽波束；不加背腔为双向辐射）',
      polarization: '超宽带纯圆极化（全频段轴比 AR < 2 dB，左右旋由绕向决定）',
      signature: '严格践行拉姆齐非频变角度原理与巴比涅自互补定理，单副超薄平面圆盘即可横跨十倍频程稳定输出纯圆极化与恒定输入阻抗。',
      strengths: [
        '自互补双臂结构使全频段输入阻抗几乎恒定在 ~188 Ω（配介质基板约 120 Ω），宽带巴伦一次匹配即可覆盖 2–18 GHz',
        '圆周长 C = 1λ 的“活动辐射环”随频率无缝内外缩放，轴比与 70°–80° 宽波束宽度在倍频程内高度一致',
      ],
      tradeoff: '单向辐射须加装吸波材料背腔，会吸收约 50% 背向能量导致辐射效率下降约 3 dB；低频下限受限于外径（Dmax ≥ λmax/π），高频上限受限于中心馈电区加工精度。',
    },
  },

  'phased-array': {
    id: 'phased-array',
    chapter: 5,
    sectionAnchor: '5.9',
    sectionRef: '§5.5 · §5.9',
    family: '相控阵与口径天线',
    nameZh: '瓦片式有源相控阵天线（AESA）',
    nameEn: 'Active Electronically Scanned Array (AESA)',
    readingGuide: '结合下方 D10 推导与 S7 u-v 空间可见区、S5 16×16 平面阵沙盒，观察阵元间距如何锁死 ±60° 无栅瓣扫描锥。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 5.A',
        title: 'X 波段模块化瓦片式有源相控阵子阵与背板散热鳍片',
        caption:
          '精密金属框体内部按半波长网格集成多通道陶瓷微带辐射瓦片，每单元背后直连独立的氮化镓（GaN）T/R 收发与数字移相芯片，底部配高密度液/风冷散热鳍片与波控合路背板。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_phased_array_1796728138931.webp',
        svgId: 'aesa-scene',
        alt: 'X 波段模块化瓦片式有源相控阵 AESA 子阵实物渲染图，展示均匀镀金陶瓷辐射网格与散热鳍片',
      },
      {
        role: '应用场景',
        figureCode: '图 5.B',
        title: '典型应用场景：远洋科考船无机械转动平板式低轨卫星（LEO）有源相控阵终端',
        caption:
          '固定安装于远洋船舷护栏上的超薄固态平板有源相控阵终端，在船体随海浪纵横摇摆时无需任何机械转台，微秒级动态刷新阵面相位梯度即可在 ±60° 扫描锥内持续死锁过境低轨宽带卫星，实现高速海上回传。',
        kind: 'image',
        imageSrc: '/src/assets/images/aesa_scene_radar_1796736411178.webp',
        svgId: 'aesa-scene',
        hasSchematicToggle: true,
        alt: '远洋科考船上层甲板安装的白色超薄固态平板有源相控阵 AESA 低轨卫星宽带通信终端实景照片',
      },
    ],
    distinctive: {
      band: 'S / C / X / Ku / Ka 频段（2 – 40 GHz）',
      gain: '22 – 42 dBi（随单元数 N 线性增长）',
      polarization: '双线极化 / 电控可重构圆极化',
      signature: '以“数字移相”取代“机械转动”，将波束切换速度压缩至微秒级，并赋予阵面同时多波束、自适应零陷抗干扰与优雅降级能力。',
      strengths: [
        '微秒级波束捷变与时空资源动态调度，一部阵面可同时执行搜索、跟踪与通信',
        '分布式 T/R 放大器架构避免高压行波管单点故障，10% 单元失效仍可维持工作',
      ],
      tradeoff: '单元间距受 d ≤ λ/(1 + sin θmax) 栅瓣约束导致高密度热流集中，且大扫描角下投影口径余弦衰减与有源驻波恶化。',
    },
    videoExplainer: {
      title: '阵面不转，波束怎么转？— 相控阵与 256 元瓦片拆解',
      subtitle: '38 秒一口气看懂相位电扫、幅度压副瓣，以及 16 块瓦片背面的 T/R 组件与散热架构',
      videoSrc: 'videos/phased-array-explainer.mp4',
      posterSrc: 'videos/phased-array-explainer-poster.jpg',
      subtitlesSrc: 'videos/phased-array-explainer.vtt',
      durationSec: 38,
      speakerTag: '教师原声讲解',
      chapters: [
        {
          timeSec: 0,
          label: '相位差电扫',
          detail: '阵面纹丝不动，靠阵元相位梯度偏转主瓣',
          sectionRef: '§5.5',
        },
        {
          timeSec: 7.2,
          label: '幅度压副瓣',
          detail: '调低边缘阵元幅度：副瓣压低，主瓣略展宽',
          sectionRef: '§5.8',
        },
        {
          timeSec: 14.3,
          label: '256 元瓦片剖视',
          detail: '16 块瓦片 + 背面 T/R 收发、射频基带与供电散热',
          sectionRef: '§5.9',
        },
      ],
    },
  },

  'pyramidal-horn': {
    id: 'pyramidal-horn',
    chapter: 6,
    sectionAnchor: '6.3',
    sectionRef: '§6.3',
    family: '相控阵与口径天线',
    nameZh: '标准增益角锥 / 脊波导喇叭天线',
    nameEn: 'Standard-Gain Pyramidal & Ridged Horn Antenna',
    readingGuide: '在下方 S3 喇叭设计台切至 G2 固定长度模式，验证为什么盲目张大喇叭口面会因边缘二次相位滞后反而导致增益掉头向下。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 6.A',
        title: '全封闭 CNC 精加工黄铜 WR-90 标准增益角锥喇叭与波导-同轴转换器',
        caption:
          '四壁完全封闭无缝的黄铜角锥渐扩腔体由矩形波导喉部平滑张开至前方标准矩形口径，尾端经四螺栓方形标准法兰衔接 WR-90 波导-同轴转换器，顶部宽壁垂直激励的镀金 SMA 接口将 50 Ω 导行波平滑过渡为 377 Ω 自由空间波。',
        kind: 'image',
        imageSrc: '/src/assets/images/pyramidal_horn_accurate_1796733037275.webp',
        svgId: 'horn-scene',
        alt: '全封闭四壁 CNC 精密加工黄铜 WR-90 标准增益角锥喇叭与四螺栓法兰、宽壁垂直 SMA 波导同轴转换器实物渲染图',
      },
      {
        role: '应用场景',
        figureCode: '图 6.B',
        title: '典型应用：微波暗室绝对增益标定、EMC 辐射测试与大口径初级馈源',
        caption:
          '标准角锥喇叭凭借可由菲涅耳积分精确解析计算的增益曲线，作为各国计量院与微波暗室比较法测量待测天线（AUT）的黄金基准，同时广泛用作大型抛物面初级馈源。',
        kind: 'svg',
        svgId: 'horn-scene',
        alt: '角锥喇叭天线用于暗室增益比对校准与照明抛物面反射面的应用场景示意图',
      },
    ],
    distinctive: {
      band: 'L – W 频段（1 – 110 GHz）',
      gain: '10 – 25 dBi（标定精度可达 ±0.2 dB）',
      polarization: '高纯度线极化（交叉极化隔离 > 30 dB）',
      signature: '全金属无介质谐振结构带来近 100% 辐射效率与极高解析可预测性，是微波计量界的“增益基准尺”。',
      strengths: [
        '加脊喇叭单只即可覆盖 10:1 超宽倍频程，适配宽带扫频与 EMC 认证测试',
        '无脆弱介质基板，承受千瓦级峰值脉冲功率，口径相位中心极其稳定',
      ],
      tradeoff: '为抑制口径边缘二次相位误差（s ≤ 0.25，t ≤ 0.375），欲突破 25 dBi 增益时喇叭轴向长度会呈平方级暴增，须改用反射面或透镜。',
    },
  },

  'parabolic-dish': {
    id: 'parabolic-dish',
    chapter: 6,
    sectionAnchor: '6.4',
    sectionRef: '§6.4 · §6.5',
    family: '相控阵与口径天线',
    nameZh: '抛物面与卡塞格伦双反射面天线',
    nameEn: 'Parabolic & Cassegrain Reflector Antenna',
    readingGuide: '结合下方 S4 抛物面六环效率链与 6.5 节 S6 双反射面追迹，定量平衡溢漏效率与照射效率的 −11 dB 黄金锥削点。',
    plates: [
      {
        role: '结构剖视',
        figureCode: '图 6.C',
        title: '卡塞格伦双反射面（主抛物面 + 副双曲面）等光程射线光学剖面',
        caption:
          '位于主面顶点的波纹馈源先照射焦点处的双曲面副反射器，再经主抛物面反射为严格等相平面波；所有路径满足几何等光程（F₁P + PQ = 常数），并显著缩短后端低噪放馈线。',
        kind: 'svg',
        svgId: 'dish-optics',
        alt: '卡塞格伦双反射面主抛物面、副双曲面与波纹喇叭馈源的等光程射线光学示意图',
      },
      {
        role: '应用场景',
        figureCode: '图 6.D',
        title: '实际应用实景：高海拔射电天文与深空测控卡塞格伦大口径天线',
        caption:
          '高海拔干燥空气极大削减毫米波水汽吸收，大型分块精密铝合金反射面仰望深空，以 50–70 dBi 极高增益和超低系统噪声温度捕捉数亿公里外深空探测器的微弱遥测信号。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_parabolic_dish_1796728140899.webp',
        svgId: 'dish-optics',
        alt: '高海拔山脊射电天文台白色大型卡塞格伦抛物面反射面天线实景照片',
      },
    ],
    distinctive: {
      band: 'L / S / X / Ku / Ka / 毫米波（1 – 300 GHz）',
      gain: '30 – 75 dBi（HPBW 可窄至 0.05°）',
      polarization: '由初级馈源决定（双线 / 双圆极化兼容）',
      signature: '依托纯几何光学无源聚焦，以极低单位口径造价轻松跨越 50 dBi 超高增益门槛，是深空测控与射电天文的不可替代主力。',
      strengths: [
        '卡塞格伦倒置光路让溢出能量朝向冷天空（~3 K）而非暖大地（~290 K），极大提升 G/T 品质因数',
        '重型制冷接收机可直接安放于主面背部机舱，免除高损耗长波导与副撑杆承重难题',
      ],
      tradeoff: '副面与撑杆遮挡会抬高近轴第一旁瓣；面形均方根误差必须控制在 λ/20 以内（鲁兹公式），否则高频效率急剧崩塌。',
    },
  },

  'offset-parabolic': {
    id: 'offset-parabolic',
    chapter: 6,
    sectionAnchor: '6.5',
    sectionRef: '§6.5',
    family: '相控阵与口径天线',
    nameZh: '偏置抛物面卫星接收天线',
    nameEn: 'Offset Parabolic Reflector Antenna',
    readingGuide: '在下方 S6 双反射面与偏置光路追迹台中切至“偏置抛物面”，验证截去母抛物面一角如何让遮挡效率 ηb 直接回归 100%。',
    plates: [
      {
        role: '应用场景',
        figureCode: '图 6.E',
        title: '实际应用实景：屋顶 Ku 频段零遮挡偏置抛物面与下悬臂 LNB 馈源',
        caption:
          '从完整母抛物面中截取上方非对称椭圆区域作为反射面，单一弯曲下悬臂将 Ku 频段低噪声下变频馈源（LNB）支承于出射波束正下方，完全消除中心三脚撑杆与馈源阴影遮挡，且碟面近乎直立不易积雪积水。',
        kind: 'image',
        imageSrc: '/src/assets/images/offset_parabolic_dish_1796733940023.webp',
        svgId: 'offset-dish-scene',
        alt: '城市天台安装的白色 Ku 频段偏置抛物面卫星接收天线实景照片，展示零遮挡单下悬臂 LNB 馈源结构',
      },
      {
        role: '结构剖视',
        figureCode: '图 6.F',
        title: '几何机理与部署：母抛物面截角零遮挡光路与卫星广播 / VSAT 链路',
        caption:
          '虚线所示的母抛物面下半部被截去，馈源位于母抛物面焦点 F 却完全避开平行出射平面波束，不仅让中小口径天线免受遮挡效率损失，也将第一旁瓣大幅压低 4–6 dB，满足严苛的卫星轨道邻星干扰规范。',
        kind: 'svg',
        svgId: 'offset-dish-scene',
        alt: '偏置抛物面母面截角零遮挡光学原理与 Ku/Ka 卫星广播接收部署示意图',
      },
    ],
    distinctive: {
      band: 'C / Ku / Ka 频段（4 – 40 GHz）',
      gain: '32 – 48 dBi（中小口径 0.6 – 2.4 m 效率极高）',
      polarization: '双线极化 / 圆极化（需关注偏置引入的轻微交叉极化）',
      signature: '以巧妙的非对称母抛物面截角彻底清零馈源与撑杆遮挡（ηb = 100%），成为家用卫星锅、VSAT 站及微波紧缩场反射面的绝对主流。',
      strengths: [
        '中小口径下彻底避免馈源遮挡引起的增益跌落与近轴旁瓣抬升，驻波回波也显著降低',
        '高仰角接收卫星时反射面仍近似竖直，天然抗积雪、冰冻与雨水滞留，机械维护简单',
      ],
      tradeoff: '非对称几何会在主平面外诱发一定交叉极化瓣（线极化下呈对称双瓣，圆极化下表现为轻微波束斜视），需用多模/波纹馈源抑制。',
    },
  },

  'reflectarray-transmitarray': {
    id: 'reflectarray-transmitarray',
    chapter: 6,
    sectionAnchor: '6.5',
    sectionRef: '§6.5',
    family: '相控阵与口径天线',
    nameZh: '平面反射阵与透射阵天线',
    nameEn: 'Planar Reflectarray & Transmitarray Antennas',
    readingGuide: '对比上方曲面抛物面与第 5 章有源相控阵：反射阵/透射阵以空间馈电免除高损耗微带功分网，又用印刷平面移相单元取代昂贵双曲面模具。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 6.G',
        title: 'X/Ka 波段双环移相单元平面反射阵（Reflectarray）与标准黄铜角锥喇叭馈源',
        caption:
          '平直白色 Rogers 高频介质板上按周期网格独立印刷彼此无连线的镀金同心双环/开口双环移相单元，各单元靠环宽与开口方位角渐变实现连续 360° 反射相位补偿 Φₘₙ = k₀(Rₘₙ − r⃗ₘₙ·û₀)；前方刚性铝型材支臂托举真实 CNC 精加工黄铜标准增益角锥喇叭与四螺栓波导法兰，以无损空间馈电将球面波准直为高增益平面波束。',
        kind: 'image',
        imageSrc: '/src/assets/images/reflectarray_double_ring_1796744791127.webp',
        svgId: 'reflectarray-scene',
        alt: 'X 与 Ka 波段白色 Rogers 介质板镀金独立双环移相单元平面反射阵与刚性铝支架托举的实心黄铜标准增益角锥喇叭馈源实物渲染图',
      },
      {
        role: '应用场景',
        figureCode: '图 6.H',
        title: '典型应用场景：洁净室深空 6U 立方星可折叠三联板平面反射阵在轨展开测试',
        caption:
          '洁净室总装台上的 6U 深空微小卫星工程样机（NASA MarCO 架构）：三块印制镀金双环移相单元的白色 Rogers 平面反射阵板经精密弹簧铰链在星体一侧平整展开，配偏置黄铜角锥喇叭空间馈电，发射前可像书页一样紧贴星体折叠收拢，释放出远超星体包络的高增益深空通信口径。',
        kind: 'image',
        imageSrc: '/src/assets/images/reflectarray_scene_cubesat_1796778272364.webp',
        svgId: 'reflectarray-scene',
        hasSchematicToggle: true,
        alt: '航天洁净室内 6U 深空立方星工程样机侧翼经弹簧铰链展开的三联块白色镀金双环平面反射阵、偏置黄铜喇叭馈源与蓝黑色太阳能翼板实景照片',
      },
    ],
    distinctive: {
      band: 'X / Ku / Ka / 毫米波与太赫兹（8 – 300 GHz）',
      gain: '25 – 45 dBi（平面高增益，支持多波束与赋形波束）',
      polarization: '单/双线极化、双圆极化或极化扭转复用',
      signature: '融合“抛物面无损空间馈电”与“平面 PCB 低成本印刷移相”的双重红利，既规避了毫米波馈电网络插损，又可按平板块轻松折叠发射与加载变容/PIN 管电扫。',
      strengths: [
        '全平面结构无需高精度曲面模具，可与卫星太阳翼共面折叠展开，且可通过单元相位综合轻松生成异形赋形波束（如覆盖特定国土轮廓）',
        '透射阵将馈源置于背侧，实现 100% 无遮挡口径，结合多层相移单元可实现紧凑高增益准直',
      ],
      tradeoff: '微带谐振单元的非线性相位曲线叠加口径空间波程差色散，导致传统单层反射阵相对带宽受限（约 5%–10%），须采用多谐振子波长单元或真时延结构展宽。',
    },
  },

  'slotted-waveguide': {
    id: 'slotted-waveguide',
    chapter: 7,
    sectionAnchor: '7.1',
    sectionRef: '§7.1',
    family: '平面终端与现代系统',
    nameZh: 'WR-90 波导宽边偏置纵缝阵列天线',
    nameEn: 'WR-90 Offset Broad-Wall Longitudinal Slotted Waveguide Array',
    readingGuide: '观察图中每条金属纵缝如何绕中心线左右交替偏置并改变偏心距实现泰勒幅度加权，再在下方缝隙实验台中偏离 10 GHz 观察色散频扫。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 7.A',
        title: 'CNC 精铣铝合金 WR-90 波导宽边单排交替偏置纵缝（±xₙ）泰勒幅度加权阵列',
        caption:
          '矩形波导宽壁中轴线处横向壁电流为零、严禁开缝；图中 CNC 精铣的 8 条窄长圆角纵缝均严格平行于波导传输轴线，并沿轴向每半波导波长 λg/2 单排上下交替偏置（+x₁, −x₂, +x₃, −x₄, …，绝非上下成对对称开缝）以精确抵消相邻缝间的 180° 反相；同时两端偏心距小、中部偏心距大（辐射电导 gₙ ∝ sin²(πxₙ/a)）直接完成低副瓣泰勒幅度加权，左配四螺栓标准 UG-39/U 法兰，右端接金属短路板。',
        kind: 'image',
        imageSrc: '/src/assets/images/waveguide_slot_alternating_1796780120325.webp',
        svgId: 'slot-waveguide-scene',
        alt: 'CNC 精铣铝合金 WR-90 矩形波导宽边沿传输轴线单排上下交替偏置的 8 单元泰勒加权纵缝阵列实物微距图，展示两端小中部大的偏心距与左端四螺栓波导法兰',
      },
      {
        role: '应用场景',
        figureCode: '图 7.B',
        title: '典型应用场景：远洋船舶驾驶台桅杆 X 波段旋转扁条波导缝隙导航雷达',
        caption:
          '远洋科考船与商船主桅杆顶端最具辨识度的白色修长水平旋转“扁条”天线罩内部，正是一根长约 1.8 米的 X 波段宽边偏置纵缝波导行波/驻波线阵：以极低风阻在水平面形成 1°–2° 锐利方位扇形波束，360° 连续扫描精确分辨航道浮标、礁石与周边船只。',
        kind: 'image',
        imageSrc: '/src/assets/images/waveguide_scene_marine_1796778271242.webp',
        svgId: 'slot-waveguide-scene',
        hasSchematicToggle: true,
        alt: '远洋船舶驾驶台白色钢桅杆顶部安装的水平旋转 X 波段开放式扁条波导缝隙航海导航雷达实景照片',
      },
    ],
    distinctive: {
      band: 'X / Ku / Ka / W 波段（8 – 94 GHz）',
      gain: '15 – 35 dBi（线阵扇形波束 / 平面缝隙阵铅笔波束）',
      polarization: '极高纯度线极化（E 场垂直于纵缝长边）',
      signature: '把“低损传输波导”与“偏置幅度加权辐射单元”融为一体，无需任何介质基板或功分网络，靠精密控制每条纵缝的偏心距 xₙ 即可雕琢 −35 dB 超低副瓣。',
      strengths: [
        '全金属空腔传输损耗极低，辐射效率轻松超过 85%，可承受数千瓦脉冲雷达功率',
        '每条缝隙的辐射电导 gₙ ∝ sin²(πxₙ/a) 由偏心距精确解析控制，轻松实现泰勒 / 切比雪夫低副瓣加权',
      ],
      tradeoff: '谐振式驻波缝隙阵带宽较窄（通常 2%–5%），且波导强烈色散会使长阵在大带宽信号下出现明显波束斜视（Beam Squint）。',
    },
  },

  'microstrip-patch': {
    id: 'microstrip-patch',
    chapter: 7,
    sectionAnchor: '7.2',
    sectionRef: '§7.2 · §7.3',
    family: '平面终端与现代系统',
    nameZh: '车载 77 GHz 防撞雷达微带贴片阵列（非对称 MIMO 串馈阵）',
    nameEn: '77 GHz Automotive FMCW Radar Asymmetric Series-Fed Microstrip Patch Array',
    readingGuide: '结合下方 D2 传输线推导与 S1 微带贴片设计器，观察量产车载毫米波雷达如何把串联微带贴片宽度渐变加权与非对称 3T4R 收发布局做到一张 Rogers PCB 上。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 7.C',
        title: '正俯视量产级 77 GHz 汽车防撞雷达 3T4R 非对称串馈微带贴片阵列 PCB',
        caption:
          '90° 正俯视无畸变微距下的白色 Rogers RO3003 毫米波雷达印制板：左侧为 2d 宽间距排布的 3 列发射阵（TX，形成橙色宽波束前向照明），右侧为 0.5λ 密间距排布的 4 列接收阵（RX，合成蓝色窄波束实现高角分辨接收），正中以双排金属化接地过孔墙隔离，构成典型的“宽发窄收”非对称 MIMO 阵。每列均由 8 片实心矩形沉金微带贴片经中心窄微带线首尾串联而成，贴片宽度呈“中间宽、两端窄”的道尔夫-切比雪夫渐变以压低俯仰旁瓣，底部中央由单颗 77 GHz QFN 毫米波雷达 MMIC 芯片经 45° 切角微带线直馈。',
        kind: 'image',
        imageSrc: '/src/assets/images/auto_77g_radar_series_patch_1796781120001.webp',
        svgId: 'patch-scene',
        alt: '90 度正俯视无畸变的 77 GHz 汽车防撞毫米波雷达白底 Rogers RO3003 PCB 实物图，展示左侧 3 列宽间距 TX、中部双排接地过孔墙、右侧 4 列密间距 RX 的实心渐变宽度串馈微带贴片阵及底部黑色 MMIC 芯片',
      },
      {
        role: '应用场景',
        figureCode: '图 7.D',
        title: '典型应用场景：汽车 ADAS 标定工位前保险杠 77 GHz 毫米波防撞雷达实装调试',
        caption:
          '现代汽车研发标定工位中，拆开前格栅可见紧凑掌心大小的黑色封装 77 GHz 毫米波雷达模块紧固于车头防撞梁中央调平支架上（近景工作台展示拆去黑色透波罩的压铸铝壳体与白底沉金 3T4R 实心串馈微带贴片阵实物及车规密封接插件），右侧立有标准金属三面角反射器标定靶；工作时左侧 TX 宽发波束（橙色）覆盖前向多车道、右侧 RX 窄收波束（蓝色）高分辨锁定目标，用于在真实车头构型下校验 AEB 自动紧急制动与 ACC 测角精度。',
        kind: 'image',
        imageSrc: '/src/assets/images/radar77g_scene_adas_real_1796781119785.webp',
        svgId: 'patch-scene',
        hasSchematicToggle: true,
        alt: '现代汽车 ADAS 研发标定工位实景照片，工程师在车头防撞梁中央支架调校黑色封装 77 GHz 毫米波雷达，近景工作台展示开盖的掌心大小压铸铝壳与精确 3T4R 串馈微带贴片阵 PCB，右侧立有三面角反射器校准靶',
      },
    ],
    distinctive: {
      band: '车载 24 GHz / 76–81 GHz 毫米波雷达（工业与通信覆盖 1–100 GHz）',
      gain: '单串馈列 13 – 16 dBi；非对称 MIMO 虚拟合成高角分辨',
      polarization: '垂直或 ±45° 斜线极化（抑制对向来车雷达互扰）',
      signature: '以单层 PCB 光刻同步实现“串联贴片宽度切比雪夫加权”与“非对称收发 MIMO 虚拟大孔径”，是当今全球装车量最大的毫米波平面微带阵列典范。',
      strengths: [
        '串馈梳状阵省去冗长并馈功分网损耗，调节各节贴片物理宽度即可无额外器件实现 −20 dB 以下俯仰低副瓣',
        '3T4R / 4T4R 非对称收发阵把物理通道数乘积放大为 Nₜ × Nᵣ 虚拟阵元，大幅压缩 77 GHz 射频芯片与车头安装空间成本',
      ],
      tradeoff: '串联馈电属行波/驻波谐振结构，频率变化会引起列内轻微俯仰波束斜视，且 77 GHz 下基板厚度公差与铜箔粗糙度损耗须严控在微米级。',
    },
  },

  'pifa-terminal': {
    id: 'pifa-terminal',
    chapter: 7,
    sectionAnchor: '7.6',
    sectionRef: '§7.5 · §7.6',
    family: '平面终端与现代系统',
    nameZh: '旗舰手机灵犀多频金属边框与倒 F（IFA / PIFA）天线',
    nameEn: 'Flagship Smartphone Lingxi Metal-Frame Bezel & IFA/PIFA Antenna',
    readingGuide: '在下方 S7 终端前沿实验台调节净空区与短路脚位置，结合华为旗舰级星环透明剖视图中清晰可见的钛金属中框注塑断点、环绕星环与侧边的铜金 FPC 灵犀天线带及弹片馈点，理解现代旗舰手机如何把整圈边框变成多频辐射体。',
    plates: [
      {
        role: '工程示意',
        figureCode: '图 7.E',
        title: '旗舰手机星环后盖剖视：灵犀多频边框天线、铜金 FPC 馈线与主板屏蔽布局',
        caption:
          '参照当代华为旗舰机架构的整机透明剖视示意：钛金属中框经四周白色纳米注塑断缝切分为独立多频辐射臂，顶部与双侧内沿铺设高导电铜金 FPC/LDS 灵犀天线带并经多组金色馈电弹片排直连深绿射频主板；中上部居中星环多摄模组、银色 EMI 屏蔽罩、石墨电池与圆形无线充电铜线圈共同构成高集成 5G / 卫星通信终端腔体。',
        kind: 'image',
        imageSrc: '/src/assets/images/huawei_flagship_antenna_1797164115614.jpg',
        svgId: 'pifa-hardware',
        alt: '华为旗舰风格星环后盖透明剖视：钛金属中框断缝、铜金 FPC 灵犀多频天线、射频屏蔽罩与无线充电线圈工程示意图',
      },
      {
        role: '应用场景',
        figureCode: '图 7.F',
        title: '系统布局与机理：全金属中框 4×4 MIMO 分段复用、灵犀调谐与低 SAR 屏蔽',
        caption:
          '全面屏时代天线净空区被压缩至不足 1.5 mm，旗舰机型将四周金属中框沿注塑断点划分为 6–10 根多频段独立/共享辐射臂，配合可调孔径调谐器（Aperture Tuner）实时补偿手握失谐，并借主板地平面屏蔽背向辐射以严控头部 SAR。',
        kind: 'svg',
        svgId: 'pifa-scene',
        alt: '5G 全面屏旗舰手机全金属边框多天线 MIMO 分集布局与人体头部低 SAR 屏蔽示意图',
      },
    ],
    distinctive: {
      band: '5G Sub-6 GHz / Wi-Fi 7 / 蓝牙 / 双频北斗 / 卫星通信（0.7 – 6 GHz）',
      gain: '−1 – +3 dBi（以总辐射效率 TRP 与弱网全向覆盖为核心指标）',
      polarization: '混合极化与空间/模式分集（适应横竖屏与单双手握持）',
      signature: '化“金属屏蔽障碍”为“边框辐射主体”——用纳米注塑断缝切割 CNC 金属中框，借弹片馈点与接地短柱将其激励为多频倒 F / 缝隙天线，兼顾旗舰结构强度与极限净空通信效率。',
      strengths: [
        '将外露金属中框直接作为辐射枝节，在 1–2 mm 超窄净空内释放出最高辐射口径与 5G 4×4 MIMO 隔离度',
        '配合主板参考地背向屏蔽与射频开关孔径调谐，同时压低人脑 SAR 吸收并抵抗手掌紧握引起的频率偏移',
      ],
      tradeoff: '金属边框上紧密排布 6–10 副天线极易产生强地电流互耦，需综合特征模分析（CMA）、中和线、解耦电容与智能天线切换算法确保包络相关系数 ECC < 0.1。',
    },
  },

  'massive-mimo': {
    id: 'massive-mimo',
    chapter: 8,
    sectionAnchor: '8.1',
    sectionRef: '§8.1',
    family: '平面终端与现代系统',
    nameZh: '5G 64T64R Massive MIMO 有源基站（AAU）',
    nameEn: '5G 64T64R Massive MIMO Active Antenna Unit',
    readingGuide: '结合下方 D1 奇异值分解与 S1 MIMO 空间管道实验台，左看拆去天线罩后的 64 元 ±45° 双极化阵面真容，右看楼顶三扇区 AAU 如何向城市三维空间发射多用户窄波束。',
    plates: [
      {
        role: '结构剖视',
        figureCode: '图 8.A',
        title: '内部阵列透视特写：紧凑竖立式商用 5G 3.5 GHz 64T64R 升起金属反射腔与 8×12 密排双极化阵面',
        caption:
          '移除白色玻璃钢天线罩后的商用 5G 3.5 GHz 64T64R AAU 实比例竖向整机（高约 80 cm、宽约 42 cm，与右图楼顶扇区天线真实比例一致）：一体成型铝合金反射背板起筋构成 8 道窄槽升起金属反射腔与列间隔离墙，槽内按约 0.5λ（~43 mm）半波长紧凑间距密排 8 列 × 12 行带顶部方形寄生引向片的宽带 ±45° 冲压金属双极化偶极子单元，紧贴背板之后为轻薄深色压铸铝散热鳍片与 64 路 T/R 有源模块。',
        kind: 'image',
        imageSrc: '/src/assets/images/mimo_64t64r_compact_portrait_1796780121725.webp',
        svgId: 'mimo-scene',
        alt: '通信实验室测试台上的紧凑竖立式商用 5G 3.5 GHz 64T64R Massive MIMO AAU 拆罩实景图，展示 8 道升起金属反射腔窄槽、0.5 波长密排的 8 列 12 行带寄生引向片宽带双极化偶极子单元与后部深色压铸散热壳体',
      },
      {
        role: '应用场景',
        figureCode: '图 8.B',
        title: '城市实景部署：高楼天台 5G 三扇区 64T64R Massive MIMO AAU 宏基站',
        caption:
          '三面白色玻璃钢天线罩封装的一体化有源天线单元（AAU）以 120° 扇区角架设于楼顶钢塔，根据上行信道估计矩阵 H 实时计算三维预编码权值，同频同时隙向高楼室内、中层办公区与街道车联网终端发射互不串扰的 3D 窄波束。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_mimo_tower_1796729117971.webp',
        svgId: 'mimo-scene',
        hasSchematicToggle: true,
        alt: '城市楼顶钢塔部署的三扇区白色 5G 64T64R Massive MIMO 有源天线单元 AAU 宏基站实景照片',
      },
    ],
    distinctive: {
      band: '5G n78 / n79 / 毫米波（3.5 GHz、4.9 GHz、28 GHz）',
      gain: '单单元 ~7 dBi；64T 赋形业务波束 24 – 26 dBi',
      polarization: '±45° 双极化正交分集',
      signature: '将 64 元 ±45° 双极化阵面、校准网络、射频功放与数字波束赋形集成于一体（AAU），把基站辐射从“平面扇区广播”升级为“面向每个用户的三维精准空分波束”。',
      strengths: [
        '64 通道 ±45° 正交双极化充分挖掘空间自由度，多用户空分复用（MU-MIMO）令单小区频谱效率提升 5–10 倍',
        '列间隔离挡板与背板实时耦合校准链路保障幅相一致性，水平与俯仰二维三维赋形彻底消除高楼“灯下黑”',
      ],
      tradeoff: '高密度数字基带与功放带来百瓦级功耗与自然散热重量挑战，且导频污染与大阵列近场球面波失配（XL-MIMO）需要更高阶信道估计算法。',
    },
  },

  'anechoic-chamber': {
    id: 'anechoic-chamber',
    chapter: 8,
    sectionAnchor: '8.4',
    sectionRef: '§8.4 · §8.5',
    family: '平面终端与现代系统',
    nameZh: '微波全电波暗室与多体制 OTA 天线测量',
    nameEn: 'Full Anechoic Chamber & Multi-Range OTA Measurement',
    readingGuide: '对照下方 D5/D6 与 S5 暗室静区、S6 平面近场 2D FFT 扫描台，比较远场、紧缩场与近场变换三种工程测试体制。',
    plates: [
      {
        role: '工程实测',
        figureCode: '图 8.C',
        title: '实测实景：全电波暗室尖劈吸波材料与转台 64T64R 阵面 OTA 标定',
        caption:
          '脱去天线罩的 64T64R ±45° 双极化阵面架设于低散射精密二维转台中心，四周深蓝碳载尖劈吸波泡棉将壁面反射压低至 −45 dB 以下，精确空口（OTA）标定 EIRP、三维方向图与 TRP。',
        kind: 'image',
        imageSrc: '/src/assets/images/antenna_mimo_chamber_1796728141527.webp',
        svgId: 'chamber-scene',
        alt: '微波全电波暗室尖劈吸波材料与转台上 5G Massive MIMO 64T64R 双极化阵列 OTA 实测实景照片',
      },
      {
        role: '应用场景',
        figureCode: '图 8.D',
        title: '三大暗室测量体制对比：远场（2D²/λ）、紧缩场（CATR）与平面近场扫描',
        caption:
          '小口径天线直接采用 R ≥ 2D²/λ 远场暗室；大口径高频天线则改用锯齿边抛物反射面（CATR）在数米内生成平面波静区，或用近场探头扫描 3–5λ 处的复电场再经 2D FFT 反演远场。',
        kind: 'svg',
        svgId: 'chamber-scene',
        alt: '微波暗室远场测量、紧缩场抛物面准直静区与平面近场扫描三种天线测量体制对比拓扑图',
      },
    ],
    distinctive: {
      band: '全微波至太赫兹频段（100 MHz – 300 GHz）',
      gain: '静区反射电平 −40 至 −60 dB（测量不确定度 ±0.3 dB）',
      polarization: '全极化矢量幅度与相位同步标定',
      signature: '用电磁吸波尖劈在室内“复刻无限自由空间”，将无源端口测不出的整机有源阵列方向图与总辐射功率（TRP/EIS）精准定标。',
      strengths: [
        '有源一体化天线（AAU / 手机 AiP）已无外露 50 Ω 射频接口，暗室 OTA 是唯一法定整机验收手段',
        '平面/球面近场扫描配合二维傅里叶变换，可在紧凑实验室高精度重建百米级远场方向图',
      ],
      tradeoff: '低频段吸波尖劈厚度需 ≥ λ/4（可达数米），且紧缩场大型精密反射面与高精度探头导轨造价极高。',
    },
  },

  'prop-los-hsr': {
    id: 'prop-los-hsr',
    chapter: 9,
    sectionAnchor: '9.2',
    sectionRef: '§9.2 · §9.3',
    family: '电波传播场景',
    nameZh: '视距传播（LOS）：常规基站中继与高铁龙伯透镜球形基站',
    nameEn: 'Line-of-Sight (LOS) Propagation: Macro Relay & HSR Luneburg Lens Base Station',
    readingGuide: '结合下方 S2 地球曲率视距与 S3 第一菲涅耳区 0.6 r₁ 余隙实验台，对比常规扇区/微波中继与高铁沿线龙伯透镜窄波束如何高效掌控视距能量通道。',
    specLabels: ['工作频段与体制', '典型视距范围', '典型天线与极化'],
    plates: [
      {
        role: '应用场景',
        figureCode: '图 9.A',
        title: '常规视距（LOS）宏基站与点对点微波中继：第一菲涅耳椭球与地面双径反射',
        caption:
          '山脊铁塔顶部同时架设垂直 ±45° 双极化板状蜂窝基站天线与带防风罩的点对点微波抛物面中继天线。收发两塔之间并非“一条几何细线”，而是以半透明青色椭球标示的第一菲涅耳区（须保留 ≥ 0.6 r₁ 净空余隙避开山丘树冠）；同时可见一束浅金色地面反射波经平坦谷底公路折返至接收端，与直射波共同构成 §9.4 的双径干涉模型。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_los_base_station_1796781585552.webp',
        svgId: 'prop-los-scene',
        hasSchematicToggle: true,
        alt: '山脊通信铁塔板状基站天线与点对点微波抛物面中继视距传播场景，可视化第一菲涅耳区青色椭球余隙通道与谷底公路双径反射射线',
      },
      {
        role: '应用场景',
        figureCode: '图 9.B',
        title: '高铁 5G 视距条状覆盖：龙伯透镜（Luneburg Lens）渐变折射率球形多波束基站',
        caption:
          '针对时速 350 km 高铁高架桥狭长条状走廊与车体金属玻璃高穿透损耗，沿线单管塔顶部署两只白色球形渐变折射率介质龙伯透镜天线（背侧贴合紧凑馈源阵列）。球透镜将电磁能量汇聚为沿高架铁路双向延伸的超远高增益窄笔形波束，单站纵向视距覆盖距离较传统板状扇区天线大幅延伸，显著减少高铁沿线建站密度与高频切换掉话。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_los_hsr_luneburg_1796781587766.webp',
        svgId: 'prop-los-scene',
        hasSchematicToggle: true,
        alt: '高铁高架桥旁单管塔顶安装两只白色球形龙伯透镜天线，沿铁路双向发射高增益蓝色窄笔形波束覆盖疾驰高速动车组的实景可视化图',
      },
    ],
    distinctive: {
      band: 'VHF / UHF / 5G Sub-6G / 微波中继（0.7 – 40 GHz）',
      gain: '典型 1 – 50 km（受地球等效视距 d ≈ 4.12(√hₜ + √hᵣ) km 制约）',
      polarization: '±45° 双极化板状阵 / 微波抛物面 / 龙伯球形多波束介质透镜',
      signature: '以直射空间波为主导，链路通不通不仅看“肉眼是否可见”，更取决于是否保住第一菲涅耳椭球 0.6 r₁ 余隙以及天线波束形态是否贴合走廊几何。',
      strengths: [
        '频段宽、衰落平稳、传输速率最高，是蜂窝接入、高铁专网与微波干线回传的主力传播方式',
        '高铁龙伯透镜借径向渐变折射率 n(r) = √(2−r²/R²) 实现无源多波束高增益聚焦，精准匹配狭长线状轨道并穿透车厢衰减',
      ],
      tradeoff: '严格受限于地球曲率与山体建筑遮挡；一旦距离超过破折点 dᵦ = 4hₜhᵣ/λ，直射与地面反相反射波相消导致损耗骤增至 d⁴ 规律。',
    },
  },

  'prop-ground-wave': {
    id: 'prop-ground-wave',
    chapter: 9,
    sectionAnchor: '9.5',
    sectionRef: '§9.5',
    family: '电波传播场景',
    nameZh: '地波传播与高频地波超视距雷达（HFSWR）',
    nameEn: 'Ground Surface-Wave Propagation & Coastal HFSWR Over-the-Horizon Radar',
    readingGuide: '结合下方 D6 与 S7 诺顿地表面波衰减实验台，观察为何地波天线必须竖直架设（垂直极化）且沿海面高电导率传播最远。',
    specLabels: ['工作频段与体制', '典型超视距范围', '天线布设与极化'],
    plates: [
      {
        role: '应用场景',
        figureCode: '图 9.C',
        title: '海岸高频地波超视距雷达（HFSWR）：垂直单极子阵与贴海面曲率绕射可视化',
        caption:
          '海岸沙滩一线整齐竖立 10 根细长垂直单极子发射/接收阵列（底部铺设铜线径向地网以降低接地损耗）。激发的垂直极化高频地表面波（3–30 MHz）电场垂直于高电导率海水表面、不会被海面短路，因而紧贴地球弧面绕射弯曲前行；白色虚线标示直冲天空的光学视距边界，而在视距盲区之外的远洋，弯曲贴海面波前仍可清晰探测到地平线外货轮与超低空飞行器并返回回波。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_ground_wave_hfswr_1796781590167.webp',
        svgId: 'prop-ground-wave-scene',
        alt: '海岸沙滩直线排布的 10 根垂直单极子高频地波雷达阵列与铜地网，青色垂直极化地表面波紧贴弯曲海面越过白色光学视距虚线探测远洋货轮与低空巡逻机的可视化图',
      },
      {
        role: '结构剖视',
        figureCode: '图 9.D',
        title: '传播机理剖视：为何地波必须采用垂直极化、波前前倾与中长波广播塔布设',
        caption:
          '左图对比极化边界条件：水平极化电场切向贴近导电大地/海水时迅速感应反向电流而被“短路”吞噬；垂直极化电场垂直表面并因有限电导率微微前倾，源源不断向海面耦合能量实现超视距绕射。右图对比中长波拉线垂直单极子广播塔（0.1–1.6 MHz，靠垂直塔身与埋地辐射地网全向覆盖陆地百公里）与海岸多单元垂直单极子地波雷达阵。',
        kind: 'svg',
        svgId: 'prop-ground-wave-scene',
        alt: '地表面波垂直极化与水平极化在导电海面边界条件对比、波前前倾物理机理以及中长波拉线垂直发射塔与海岸地波雷达阵列对比图解',
      },
    ],
    distinctive: {
      band: '长波 / 中波 AM / 高频地波雷达（30 kHz – 30 MHz）',
      gain: '海面 200 – 400 km（200 海里专属经济区全覆盖）；陆地 30 – 150 km',
      polarization: '严格垂直极化（竖直单极子阵 / 垂直拉线铁塔 + 底部金属地网）',
      signature: '紧贴导电大地与海水表面沿地球曲率绕射前行，无需依赖多变的电离层，全天候 24 小时穿透视距屏障监测地平线外舰船与低空目标。',
      strengths: [
        '海水高电导率（σ ≈ 4–5 S/m）使 3–10 MHz 垂直极化地波损耗极低，且天然克服超低空目标与海面隐身舰艇的常规微波雷达视距盲区',
        '相位与幅度全天候极其稳定，不存在天波的电离层扰动与昼夜选频中断问题，是中波广播、航海授时（罗兰）与海防预警的基石',
      ],
      tradeoff: '频率越高表面波衰减越剧烈（f > 30 MHz 基本失效），且干燥陆地/山地电导率低导致衰耗远大于海面；受海浪布拉格散射强杂波影响，需数百米海岸大孔径阵与数字波束赋形提取目标多普勒。',
    },
  },

  'prop-troposcatter': {
    id: 'prop-troposcatter',
    chapter: 10,
    sectionAnchor: '10.1',
    sectionRef: '§10.1',
    family: '电波传播场景',
    nameZh: '对流层散射超视距通信（Troposcatter · C 波段双分集抛物面）',
    nameEn: 'Tropospheric Scatter (Troposcatter) Beyond-Line-of-Sight Communication',
    readingGuide: '对比上方 S1 大气正常折射与蒸发波导：当没有波导且群山阻断视线时，高功率 C 波段抛物面窄波束照亮 2–4 km 高空湍流公共散射体，把微量前向散射波送达百公里之外。',
    specLabels: ['工作频段与体制', '典型跨距与损耗', '天线形态与分集'],
    plates: [
      {
        role: '应用场景',
        figureCode: '图 10.A',
        title: 'C 波段（4.4–5.0 GHz）双分集抛物面阵对流层散射跨山超视距通信实景',
        caption:
          '左侧高原机动站并排架设两副 3 米级高增益白底 C 波段抛物面反射面天线（空间双分集），以极低仰角（约 1°–3°）掠过巍峨山脊发射百瓦至千瓦级高功率窄波束；两束波在对流层 2–4 km 高度的湍流大气折射率不均匀区（公共散射体）发生微弱前向散射，仅极小比例能量折返降落至群山与地球曲率彻底遮挡的 150–250 km 外双抛物面接收站。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_troposcatter_cband_1796781594766.webp',
        svgId: 'prop-troposcatter-scene',
        alt: 'C 波段 4.4 至 5.0 GHz 对流层散射通信场景可视化，左侧双分集白色抛物面天线掠过山脊照亮对流层湍流公共散射体，微弱前向散射波束跨越山脉抵达右侧视距受阻双抛物面接收站',
      },
      {
        role: '结构剖视',
        figureCode: '图 10.B',
        title: '传播机理剖视：公共散射体几何、散射角 θₛ、超巨额路径损耗与四重分集接收',
        caption:
          '左图给出对流层散射几何：收发窄波束切线交汇构成高空公共散射体 V，散射功率随散射角 θₛ 的高次幂急剧衰减，故必须贴地平线低仰角发射以压缩 θₛ；全程路径损耗高达 190–230 dB（散射效率极低），因此工程上强制组合“大口径高增益抛物面天线（35–48 dBi）+ 大功率功放 + 空间/极化/频率多重分集”对抗湍流引发的快瑞利衰落。',
        kind: 'svg',
        svgId: 'prop-troposcatter-scene',
        alt: '对流层散射公共散射体几何、散射角与 190 至 230 dB 巨额路径损耗链路预算及双抛物面空间极化四重分集抗衰落原理剖视图',
      },
    ],
    distinctive: {
      band: '主力 C 波段 4.4–5.0 GHz（亦含 S 波段 2 GHz 与 5–8 GHz 战术频段）',
      gain: '单跳 80 – 300 km（典型路径损耗 190 – 230 dB，散射效率极低）',
      polarization: '大口径高增益抛物面反射面天线（1.8–4.5 m 机动 / 9–18 m 固定），双空间 + 双极化四重分集',
      signature: '无需卫星中继、也不依赖易受太阳风暴干扰的电离层，直接利用低空对流层大气湍流介质完成 100–300 km 跨山跨海抗摧毁超视距宽带干线通信。',
      strengths: [
        '单跳直接跨越 100–300 km 高山、荒漠、海岛与战区盲区，时延远低于同步卫星且无星体被摧毁风险',
        'C 波段 4.4–5.0 GHz 兼顾较高天线增益与适度湍流散射截面，配合双抛物面空间/极化分集与现代数字均衡可提供数十 Mbps 高可靠宽带链路',
      ],
      tradeoff: '仅极微量入射能量被湍流向前散射，传输效率极低（路径损耗比同距自由空间高出 60–90 dB），必须付出大口径抛物面天线、百瓦至千瓦级高功放与多重分集接收的沉重系统代价。',
    },
  },

  'prop-skywave-hf': {
    id: 'prop-skywave-hf',
    chapter: 11,
    sectionAnchor: '11.3',
    sectionRef: '§11.3',
    family: '电波传播场景',
    nameZh: '短波天波传播与高频超视距探测（HF Skywave / OTH）',
    nameEn: 'HF Shortwave Skywave Ionospheric Propagation & Over-the-Horizon Detection',
    readingGuide: '先在图中看清短波拉线铁塔如何把水平极化线阵架高至高度 h 以控制低起飞仰角，再在下方 S3 RK4 射线追踪与 S4 选频台中实测 MUF、LUF 与寂静区。',
    specLabels: ['工作频段与体制', '典型一跳/多跳距离', '天线布设与极化'],
    plates: [
      {
        role: '应用场景',
        figureCode: '图 11.A',
        title: '短波（3–30 MHz）拉线架高水平线阵斜射电离层 F2 层与超视距舰船/飞机探测',
        caption:
          '开阔平地上耸立由斜向钢绞线拉线与混凝土地锚稳固的格构铁塔，将多单元水平极化宽带线阵（水平振子幕/对数周期线阵，带陶瓷绝缘子与双线馈线）悬挂于离地高度 h ≈ 0.5λ–1.0λ 处，借地面镜像反射精确塑形 10°–20° 低起飞仰角波束。金色短波波束斜射进入高空电离层 F2 层后平滑折射折返，越过中间宽阔寂静区（Skip Zone），照亮 1000–3000 km 地球弧度之外的远洋货轮与高空航行飞机，并将微弱回波经电离层反射回传。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_skywave_hf_oth_1796781596106.webp',
        svgId: 'prop-skywave-scene',
        alt: '短波 3 至 30 MHz 拉线铁塔架高水平极化多线阵天线斜射高空电离层 F2 层折射，越过寂静区在弯曲地球远洋识别超视距货轮与高空飞机的空间传播可视化图',
      },
      {
        role: '结构剖视',
        figureCode: '图 11.B',
        title: '天线架设高度与电离层几何：水平阵拉线布局、仰角 Δ 调控、寂静区与 MUF',
        caption:
          '短波天波天线的“架设高度 h”直接决定你能打多远：水平极化天线与大地镜像反相叠加，主波束起飞仰角满足 sin Δ ≈ λ/(4h)——架高 h ≈ 0.75λ–1λ（15–30 m）压低仰角专打 2000–3500 km 洲际远程一跳；架低 h ≈ 0.25λ 则高仰角直打头顶（NVIS）消除近区寂静区。右图给出电离层 F2 层折射、寂静区边界 Dskip 与临界频率 MUF = fc sec φ₀ 几何关系。',
        kind: 'svg',
        svgId: 'prop-skywave-scene',
        alt: '短波水平极化线天线拉线架设高度 h 控制起飞仰角 Δ 的地面镜像波瓣原理及电离层 F2 层单跳折射、寂静区与超视距目标探测几何剖面图',
      },
    ],
    distinctive: {
      band: '短波 HF 频段（3 – 30 MHz，波长 λ = 10 – 100 m）',
      gain: '单跳 500 – 3 500 km；多跳可达全球 10 000+ km 跨洋通信与预警',
      polarization: '以水平极化架高线阵为主（水平偶极子/菱形/对数周期/幕形阵，配拉线铁塔与陶瓷绝缘子；入电离层后因地磁场旋为椭圆极化）',
      signature: '借高空电离层这面“天然球面折射镜”实现数千公里单跳超视距通信与舰机探测，架设高度 h 与工作频率选频（LUF < f < MUF）共同决定落点与寂静区。',
      strengths: [
        '无需中继站与卫星即可实现跨大洲、跨大洋远程通联与 1000–3000 km 超视距舰船/战机早期预警（OTH-B 雷达）',
        '水平极化线阵在大地反射效率高且架高至 0.5λ–1.0λ 时极易形成低仰角强波瓣，适合拉线铁塔在广袤平地低成本部署大口径阵面',
      ],
      tradeoff: '电离层受昼夜、季节与太阳黑子剧烈起伏，必须实时垂直/斜向探测选频（高于 MUF 穿透太空，低于 LUF 被 D 层吸收）；存在数百公里近距寂静区与多径法拉第衰落。',
    },
  },

  'prop-urban-multipath': {
    id: 'prop-urban-multipath',
    chapter: 12,
    sectionAnchor: '12.2',
    sectionRef: '§12.1 · §12.2',
    family: '电波传播场景',
    nameZh: '城市复杂移动无线信道：多径反射、绕射与散射汇聚',
    nameEn: 'Urban Mobile Multipath Channel: Direct, Specular Reflection, Diffraction & Scattering',
    readingGuide: '观察图中楼顶板状扇区基站发出的青/橙/绿/紫四类传播路径如何同时抵达街头车辆与手机，再到下方 S2 随机相量实验台亲眼见证移动 λ/2 引发 20 dB 深衰落。',
    specLabels: ['工作频段与体制', '典型小区半径', '基站/终端天线'],
    plates: [
      {
        role: '应用场景',
        figureCode: '图 12.A',
        title: '现代都市峡谷 4G/5G 宏基站多径传播空间分布：直射、幕墙反射、屋顶绕射与街道散射',
        caption:
          '左上楼顶抱杆架设机械/电下倾的白色 ±45° 双极化板状扇区基站天线，向繁华城市峡谷街道辐射：青色半透明路径为掠过楼角的主直射/微阴影径，暖橙色为经高楼玻璃幕墙多次镜面反射的强多径，翠绿色为翻越建筑屋顶棱边的刃形绕射径，浅紫色为经行道树与路灯杆散射的弥散分量。多路不同时延与相位的电波在行驶轿车与行人手机处叠加干涉，构成移动通信的瑞利/莱斯衰落与时延扩展根源。',
        kind: 'image',
        imageSrc: '/src/assets/images/prop_urban_multipath_1796781596255.webp',
        svgId: 'prop-multipath-scene',
        alt: '阳光明媚的现代都市峡谷中，楼顶白色定向板状扇区基站向行驶轿车与行人手机发射直射、玻璃幕墙反射、屋顶绕射及树木散射四类彩色可视化多径波束的场景图',
      },
      {
        role: '结构剖视',
        figureCode: '图 12.B',
        title: '信道统计机理：随机相量叠加（半波长深衰落）、功率时延谱（PDP）与双弥散对偶',
        caption:
          '左图将街道上四面八方到达的多径拆解为复平面随机相量求和：无直射时落点服从瑞利分布，终端仅移动 λ/2（3.5 GHz 仅 4.3 cm）即可滑入 −20 dB 相消深谷；右图展示多径到达时间差刻画出的功率时延谱（均方根时延扩展 τrms），经傅里叶对偶决定频域相干带宽 Bc 与 OFDM 循环前缀（CP）长度。',
        kind: 'svg',
        svgId: 'prop-multipath-scene',
        alt: '城市多径随机相量叠加引起半波长 20 dB 深衰落、瑞利与莱斯包络分布以及功率时延谱与频域相干带宽傅里叶对偶原理图解',
      },
    ],
    distinctive: {
      band: '4G LTE / 5G Sub-6 GHz / 车联网 C-V2X（700 MHz – 6 GHz）',
      gain: '城市宏站 0.3 – 3 km（密集市区微站 100 – 300 m）',
      polarization: '楼顶下倾 ±45° 双极化定向扇区板状阵 / AAU ↔ 手机全向金属边框 MIMO / 车顶鲨鱼鳍',
      signature: '没有单一干净的射线——接收场是直射、建筑反射、屋顶绕射与植被散射相干叠加的统计随机场，既带来 20 dB 深衰落陷阱，也孕育了 MIMO 空间复用的丰富自由度。',
      strengths: [
        '高楼林立形成的丰富多径散射环境反而降低了信道矩阵 H 的相关性，使第 8 章 64T64R Massive MIMO 能够稳定并行传输多路独立数据流',
        '结合下倾定向板状天线控区、OFDM 循环前缀抗时延扩展、交织编码与多天线分集，在非视距（NLOS）城市峡谷内仍可保障百兆至千兆移动速率',
      ],
      tradeoff: '无视距路径下快衰落深达 20–30 dB、高速移动诱发多普勒频移扩展（相干时间 Tc 缩短），须在链路预算中预留 10–20 dB 阴影与快衰落余量，或借助 §12.5 毫米波 RIS 绕开遮挡。',
    },
  },

  'ris-metasurface': {
    id: 'ris-metasurface',
    chapter: 12,
    sectionAnchor: '12.5',
    sectionRef: '§12.5',
    family: '平面终端与现代系统',
    nameZh: '变容二极管动态超表面天线（MSA）与智能超表面（RIS）',
    nameEn: 'Varactor-Loaded Dynamic Metasurface Antenna (Echodyne / Kymeta Style) & RIS',
    readingGuide: '结合下方 S7 毫米波与超表面级联实验台，理解新一代变容二极管加载的波导馈电动态超表面（如 Echodyne MESA / Kymeta 架构）如何以零移相器实现连续全息电扫与无线环境重构。',
    plates: [
      {
        role: '实物渲染',
        figureCode: '图 12.C',
        title: '新一代微米级变容二极管加载波导动态超表面天线（Echodyne / Kymeta 架构）特写',
        caption:
          '仅约 10 mm 厚的 CNC 缎面铝平面波导馈电腔体由侧边单只黄铜 2.92 mm / SMA 接口馈入导行参考波，另一侧开槽引出琥珀色 Kapton 柔性偏压排线（FPC）；顶部镜面平整的白色 Rogers 高频介质口径上精密蚀刻 16×16 亚波长镀金互补电谐振超材料缝隙（cELC），每道缝隙电容微隙处桥接的是亚毫米/微米级倒装裸片硅/砷化镓变容二极管结（仅呈极细微银色半导体微点，绝无笨重黑塑封装），施加连续模拟反偏压 Vbias 即可无移相器合成全息漏波电扫波束。',
        kind: 'image',
        imageSrc: '/src/assets/images/msa_micron_varactor_1796778267607.webp',
        svgId: 'ris-scene',
        alt: '新一代 Echodyne MESA 与 Kymeta 风格波导馈电动态超表面天线微距实物渲染图，展示薄型铝波导腔体、侧边黄铜 SMA 接口、琥珀色 FPC 偏压排线以及平整镀金亚波长 cELC 超材料口径上的微米级变容二极管半导体结',
      },
      {
        role: '应用场景',
        figureCode: '图 12.D',
        title: '物理机理与前沿应用：变容连续全息漏波电扫（卫星/反无人机雷达）与 6G RIS 补盲',
        caption:
          '与传统 AESA 为每个单元配备昂贵 T/R 移相器不同，动态超表面（DMA/MSA）仅靠单路波导馈电 + 低功耗变容二极管矩阵连续调制表面阻抗实现全息波束扫描（广泛用于 Kymeta 动中通平板星载终端与 Echodyne 低成本相控雷达）；将同一可调变容超表面贴装于建筑立面，即化身为连续相位无源 RIS，打通 6G 毫米波拐角盲区。',
        kind: 'svg',
        svgId: 'ris-scene',
        alt: '新一代变容二极管动态超表面波导全息漏波电扫原理及星地动中通、反无人机雷达与 6G 拐角 RIS 补盲应用场景示意图',
      },
    ],
    distinctive: {
      band: 'X / Ku / Ka / 28 GHz 毫米波（8 – 40 GHz）',
      gain: '主动波导馈电 MSA 20 – 35 dBi；无源立面 RIS 遵循级联乘积律 N²',
      polarization: '单/双线极化、电控圆极化与全息多波束重构',
      signature: '以“亚波长 cELC 谐振缝 + 连续可调变容二极管矩阵”取代成百上千颗昂贵 T/R 移相芯片，将有源相控阵的电子扫描与 6G 智能传播环境重构压进一块轻薄低功耗平板之中。',
      strengths: [
        '反偏变容二极管几乎无直流导通电流，整面数百上千单元的偏压调谐功耗低至毫瓦/瓦级，比同口径 AESA 成本与重量骤降一个量级',
        '相比 1-bit PIN 开关（固有 3.92 dB 量化损耗与镜像栅瓣），变容二极管提供连续模拟相位调谐，显著压低副瓣并支持精细波束指向与全息多波束',
      ],
      tradeoff: '变容二极管在高频毫米波下的串联寄生电阻 Rₛ 与谐振型超原子窄带特性会引入一定插损和瞬时带宽制约，且大温差下需闭环校准偏压-电容漂移；用于无源 RIS 时仍须服从 (A / 4πd₁d₂)² 乘积路径衰减律。',
    },
  },
};

export const ANTENNA_GALLERY_LIST: AntennaShowcaseEntry[] = Object.values(ANTENNA_GALLERY_CATALOG);

export const ANTENNA_FAMILIES = [
  '基本辐射源',
  '线天线与宽带阵',
  '相控阵与口径天线',
  '平面终端与现代系统',
  '电波传播场景',
] as const;

export function getAntennasByChapter(chapter: number): AntennaShowcaseEntry[] {
  return ANTENNA_GALLERY_LIST.filter((entry) => entry.chapter === chapter);
}

export function getAntennaById(id: string): AntennaShowcaseEntry | undefined {
  return ANTENNA_GALLERY_CATALOG[id];
}

export function getPrimaryImagePlate(entry: AntennaShowcaseEntry): AntennaVisualPlate {
  return entry.plates.find((p) => p.kind === 'image' && p.imageSrc) ?? entry.plates[0];
}

export function hasAntennaVideo(id: string): boolean {
  return Boolean(ANTENNA_GALLERY_CATALOG[id]?.videoExplainer);
}
