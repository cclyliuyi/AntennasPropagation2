import type { ActiveChapter } from './bookCatalog.ts';

export type EngineeringCaseId = 'E1' | 'E2' | 'E3' | 'E4' | 'E5';

export interface EngineeringMetricItem {
  label: string;
  value: string;
  formulaTex?: string;
}

export interface EngineeringCaseSpec {
  id: EngineeringCaseId;
  chapter: ActiveChapter;
  section: string;
  categoryLabel: string;
  standardRef: string;
  title: string;
  summary: string;
  physicsBridge: string;
  ethicsOrEngineeringTakeaway: string;
  metrics: EngineeringMetricItem[];
  formulaTex: string;
  presetLabel?: string;
}

export const ENGINEERING_CASES: Record<EngineeringCaseId, EngineeringCaseSpec> = {
  E1: {
    id: 'E1',
    chapter: 1,
    section: '1.8',
    categoryLabel: '工程伦理与电磁安全规范',
    standardRef: 'GB 8702—2014 · 无线电频率划分规定',
    title: '公众电磁暴露限值（SAR / GB 8702）与频谱资源合规使用',
    summary:
      '无线通信工作在非电离射频频段，其生物物理效应主要为介质吸收引起的热效应，而非 X 射线式的电离键断裂。我国强制标准 GB 8702—2014 规定 30 MHz–3 GHz 公众暴露电场有效值限值为 $E_{\\mathrm{rms}} \\le 12\\ \\mathrm{V/m}$（等效平面波功率密度限值 $0.4\\ \\mathrm{W/m}^2$），远严于国际非电离辐射防护委员会（ICNIRP）参考值；手持移动终端局部比吸收率须满足 $\\mathrm{SAR} \\le 2.0\\ \\mathrm{W/kg}$（任意 10 g 连续组织均值）。',
    physicsBridge:
      '在远场平面波区，功率密度与电场有效值满足精确关系 $S = E_{\\mathrm{rms}}^2 / \\eta_0 = |E_0|^2 / (2\\eta_0)$。将 $E_{\\mathrm{rms}} = 12\\ \\mathrm{V/m}$ 与 CODATA 精确波阻抗 $\\eta_0 = 376.7303\\ \\Omega$ 代入，得 $S = 0.3822\\ \\mathrm{W/m}^2$，与国标 $0.4\\ \\mathrm{W/m}^2$ 限值严密对应。',
    ethicsOrEngineeringTakeaway:
      '无线电频谱属于国家稀缺战略资源。射频工程师在追求覆盖距离与发射功率的同时，必须恪守核准频段、杂散发射抑制与公众暴露安全红线，避免对航空导航、射电天文与公众健康造成有害干扰。',
    metrics: [
      { label: '公众电场限值（30 MHz–3 GHz）', value: '12 V/m (RMS)' },
      { label: '对应远场功率密度', value: '0.3822 W/m²（国标 ≤ 0.4）' },
      { label: '终端 SAR 限值（10 g 均值）', value: '≤ 2.0 W/kg' },
    ],
    formulaTex:
      'S = \\frac{E_{\\mathrm{rms}}^2}{\\eta_0} = \\frac{|E_0|^2}{2\\eta_0}, \\qquad \\mathrm{SAR} = \\frac{\\sigma |E_{\\mathrm{rms}}|^2}{\\rho_{\\mathrm{tissue}}}',
  },

  E2: {
    id: 'E2',
    chapter: 5,
    section: '5.9',
    categoryLabel: '国家重大工程 · 空天地信息网络',
    standardRef: '3GPP NTN · Ka 频段相控阵体制',
    title: '低轨卫星互联网与 5G-A 毫米波 $K_{\\mathrm{a}}$ 频段大规模相控阵',
    summary:
      '低轨（LEO）宽带卫星以约 7.5 km/s 掠过头顶，可见过顶窗口往往不足 10 分钟；传统机械伺服抛物面难以同时实现毫秒级多星无缝切换与低剖面车载/机载安装，因此现代星地终端普遍采用工作在 $K_{\\mathrm{a}}$ 频段（如 $28\\ \\mathrm{GHz}$）的二维平面有源相控阵。',
    physicsBridge:
      '在 $f = 28\\ \\mathrm{GHz}$ 下，自由空间波长 $\\lambda = 10.7069\\ \\mathrm{mm}$，半波长阵元间距仅 $d = 5.3534\\ \\mathrm{mm}$。$16\\times 16$ 平面阵（256 单元）在 $\\pm 60^\\circ$ 大角电扫时，须同时满足无栅瓣条件 $d/\\lambda < 1/(1+|\\sin 60^\\circ|) = 0.5359$，并承担投影口径收缩与单元方向图带来的扫描增益损失（$\\cos^{1.2}\\theta_0$ 约 $-3.6\\ \\mathrm{dB}$）。',
    ethicsOrEngineeringTakeaway:
      '低轨星座在赤道面上空需严格控制指向静止轨道（GEO）卫星弧段的副瓣辐射，通过切比雪夫/泰勒加权与实时零陷控制履行《无线电规则》空间频率协调义务。',
    metrics: [
      { label: '典型工作频率 / 波长', value: '28 GHz / 10.71 mm' },
      { label: '半波长阵元间距', value: '5.35 mm（256 单元）' },
      { label: '±60° 无栅瓣间距上限', value: '0.5359 λ' },
    ],
    formulaTex:
      '\\frac{d}{\\lambda} < \\frac{1}{1 + |\\sin\\theta_{\\max}|} \\approx 0.5359 \\quad (\\theta_{\\max} = 60^\\circ)',
  },

  E3: {
    id: 'E3',
    chapter: 6,
    section: '6.4',
    categoryLabel: '国家重大科技基础设施 · 射电天文',
    standardRef: 'FAST 500 m 口径球面射电望远镜',
    title: '“中国天眼” FAST 主动反射面与 Ruze 表面精度极限',
    summary:
      '位于贵州平塘的 500 m 口径球面射电望远镜（FAST）是全球最大的单口径射电望远镜。其主反射面由 4450 块三角形单元面板拼成，观测时通过底部 2225 台液压促动器实时下拉变形，在球面上动态形成口径 $D_{\\mathrm{eff}} = 300\\ \\mathrm{m}$ 的瞬时抛物面以跟踪天体。',
    physicsBridge:
      '在 FAST 最高工作频率 $f = 3\\ \\mathrm{GHz}$（CODATA 精确波长 $\\lambda = 99.9308\\ \\mathrm{mm}$）下，主动控制将 300 m 瞬时抛物面的面形均方根误差控制在 $\\sigma = 5.0\\ \\mathrm{mm}$（约 $\\lambda/20$）。代入 Ruze 公式得 $\\eta_{\\mathrm{rms}} = \\exp[-(4\\pi\\sigma/\\lambda)^2] = 0.6735$，对应增益损耗仅 $1.72\\ \\mathrm{dB}$；若无主动促动器致误差升至 $10\\ \\mathrm{mm}$，损耗将骤增至 $6.87\\ \\mathrm{dB}$。',
    ethicsOrEngineeringTakeaway:
      '射电天文台站周围设立严格电磁宁静区（保护半径达数公里至数十公里），每一台附近基站与电子设备的杂散发射控制，都是守护深空微弱脉冲星信号的工程底线。',
    metrics: [
      { label: '瞬时有效抛物面口径', value: '300 m（全口径 500 m）' },
      { label: '3 GHz 主动面形精度', value: 'σ = 5.0 mm (≈ λ/20)' },
      { label: 'Ruze 效率与损耗', value: 'η_R = 67.35% (−1.72 dB)' },
    ],
    formulaTex:
      '\\eta_{\\mathrm{rms}} = \\exp\\!\\left[-\\left(\\frac{4\\pi\\sigma}{\\lambda}\\right)^2\\right] = \\exp(-0.3953) \\approx 0.6735',
    presetLabel: '在 S5 载入 FAST 300 m @ 3 GHz 预设',
  },

  E4: {
    id: 'E4',
    chapter: 7,
    section: '7.5',
    categoryLabel: '终端硬件工程与人体电磁安全',
    standardRef: 'YD/T 1644 · 3GPP 终端射频合规',
    title: '手持终端人体介电加载、低 SAR 设计与绿色低功耗辐射',
    summary:
      '贴近人体使用的手机与可穿戴设备天线并非工作在理想自由空间：人头与手掌组织在蜂窝频段具有高相对介电常数（$\\varepsilon_{\\mathrm{r}} \\approx 40$）与显著电导率（$\\sigma \\approx 1.0\\text{--}1.8\\ \\mathrm{S/m}$），一方面使 PIFA/微带谐振频率向下漂移，另一方面吸收大量近场无功与辐射能量。',
    physicsBridge:
      '近场强电场区域紧贴人体会同时造成两项恶化：辐射效率 $\\eta_{\\mathrm{rad}}$ 下降 3–8 dB（导致基站功控迫使手机抬高发射功率、加剧耗电），且局部比吸收率 $\\mathrm{SAR}$ 攀升。工程上通过将金属地平面置于天线与人头之间形成屏蔽反射、优化净空区分布以及采用毫米波 AiP 相控阵波束背向人体成形来协同控制。',
    ethicsOrEngineeringTakeaway:
      '优秀的终端天线设计不仅看暗室自由空间 $S_{11}$ 指标，更要将人手/人头模体测试与低 SAR、低整机功耗纳入第一优先级，体现以人为本的工程伦理。',
    metrics: [
      { label: '人体组织等效介电常数', value: 'ε_r ≈ 40（2 GHz 附近）' },
      { label: '手握/贴耳典型效率损耗', value: '3 — 8 dB' },
      { label: '终端本地 SAR 限值', value: '≤ 2.0 W/kg（10 g）' },
    ],
    formulaTex:
      'f_{\\mathrm{r,loaded}} < f_{\\mathrm{r,0}}, \\qquad \\eta_{\\mathrm{total}} = (1 - |S_{11}|^2)\\,\\eta_{\\mathrm{rad}}\\,\\eta_{\\mathrm{body}}',
  },

  E5: {
    id: 'E5',
    chapter: 11,
    section: '11.5',
    categoryLabel: '国家重大工程 · 卫星导航定位',
    standardRef: 'BDS-SIS-ICD-B1C / B2a · 北斗三号公开服务',
    title: '北斗三号（BDS-3）B1C + B2a 双频无电离层精密定位',
    summary:
      '我国自主建成的北斗三号全球卫星导航系统向全球用户免费提供多频公开服务信号，包括 $f_{\\mathrm{B1C}} = 1575.42\\ \\mathrm{MHz}$、$f_{\\mathrm{B2a}} = 1176.45\\ \\mathrm{MHz}$ 与 $f_{\\mathrm{B3I}} = 1268.52\\ \\mathrm{MHz}$。电离层电子总含量（TEC）引起的色散群延迟是卫星导航最大的单点定位误差源之一。',
    physicsBridge:
      '依据冷等离子体色散关系，一阶电离层伪距群延迟为 $\\Delta L_{\\mathrm{iono}} = \\frac{40.3}{f^2}\\,\\mathrm{TEC}$（$f$ 单位 $\\mathrm{Hz}$，$\\mathrm{TEC}$ 单位 $\\mathrm{el/m}^2$）。在 $\\mathrm{TEC} = 50\\ \\mathrm{TECU}$、天顶方向下，$\\mathrm{B1C}$ 单频误差达 $8.12\\ \\mathrm{m}$，$\\mathrm{B2a}$ 单频误差达 $14.56\\ \\mathrm{m}$；利用无电离层线性组合系数 $a_1 = 2.2606$、$a_2 = -1.2606$，可将一阶电离层延迟精确消去至 $0.000\\ \\mathrm{m}$。',
    ethicsOrEngineeringTakeaway:
      '国家导航基础设施的频点规划（如 B1C/B2a 与国际频段兼容互操作）体现了电磁色散物理规律、精密时间同步与开放共赢标准体系的深度融合。',
    metrics: [
      { label: '北斗三号公开频点', value: 'B1C 1575.42 / B2a 1176.45 MHz' },
      { label: '50 TECU 单频群延迟', value: '8.12 m (B1C) / 14.56 m (B2a)' },
      { label: '双频无电离层组合系数', value: 'a₁ = +2.261, a₂ = −1.261' },
    ],
    formulaTex:
      "\\begin{gathered}\\Delta L_{\\rm iono}\\simeq\\frac{40.31}{f^2}\\,\\mathrm{STEC}\\\\[4pt]\\rho_{\\mathrm{IF}}=\\frac{f_1^2\\rho_1-f_2^2\\rho_2}{f_1^2-f_2^2}\\end{gathered}",
    presetLabel: '在 S6 载入北斗三号 B1C+B2a（50 TECU）预设',
  },
};
