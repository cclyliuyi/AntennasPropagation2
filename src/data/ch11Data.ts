import type {
  DerivationSpec,
  MisconceptionItem,
  MicroCheckSpec,
  WhatIfItem,
} from './ch01Data.ts';

// ============================================================
// Chapter 11 Three Cognition Lanes (§1.2)
// ============================================================
export type Ch11LaneId = 'mirror' | 'hop' | 'through';

export const CH11_LANES: Array<{ id: Ch11LaneId; label: string; color: string; question: string }> = [
  {
    id: 'mirror',
    label: '折返',
    color: 'var(--c-phase)',
    question: '自由电子怎样改变电波的传播方向？',
  },
  {
    id: 'hop',
    label: '跳传',
    color: 'var(--c-beam)',
    question: '斜着打上去能用多高的频率？落在多远？什么时候不灵？',
  },
  {
    id: 'through',
    label: '穿透',
    color: 'var(--c-efield)',
    question: '穿过去的信号被动了什么手脚？',
  },
];

export interface Ch11SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  lane?: Ch11LaneId;
  duration: string;
}

export const CH11_SECTIONS: Ch11SectionMeta[] = [
  { id: 's11-0', num: '11.0', shortTitle: '开篇：科考队的短波电台与导航手表', title: '开篇：科考队的短波电台与导航手表', duration: '约 2 分钟' },
  { id: 's11-1', num: '11.1', shortTitle: '查普曼电离层与 D/E/F1/F2 昼夜分层', title: '查普曼电离层与 D/E/F1/F2 昼夜分层', lane: 'mirror', duration: '约 7 分钟' },
  { id: 's11-2', num: '11.2', shortTitle: '冷等离子体色散与临界频率 foF2', title: '冷等离子体色散与临界频率 foF2', lane: 'mirror', duration: '约 9 分钟' },
  { id: 's11-3', num: '11.3', shortTitle: '电离层射线追踪、寂静区与 MUF/LUF', title: '电离层射线追踪、寂静区与 MUF/LUF', lane: 'hop', duration: '约 13 分钟' },
  { id: 's11-4', num: '11.4', shortTitle: '地磁场与法拉第旋转', title: '地磁场与法拉第旋转', lane: 'through', duration: '约 8 分钟' },
  { id: 's11-5', num: '11.5', shortTitle: '电离层色散与双频 GNSS 校正', title: '电离层色散与双频 GNSS 校正', lane: 'through', duration: '约 8 分钟' },
  { id: 'scintillation', num: '11.6', shortTitle: '电离层闪烁与空间天气影响', title: '电离层闪烁与空间天气影响', lane: 'through', duration: '约 6 分钟' },
  { id: 's11-w', num: '11.7', shortTitle: '短波通信与卫星链路综合设计', title: '短波通信与卫星链路综合设计', lane: 'hop', duration: '15–30 分钟' },
  { id: 's11-r', num: '11.8', shortTitle: '本章回顾与知识图谱', title: '本章回顾与知识图谱', duration: '约 3 分钟' },
];

// ============================================================
// Derivations D1–D6 (core steps and expanded working)
// ============================================================
export const CH11_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '为什么电子密度会有一个峰',
    section: '11.1',
    sandbox: 'S1',
    lo: 'LO1',
    gist: '高处辐射强但气体稀，低处气体稠但辐射已被吸收殆尽——两者相乘在中间高度形成查普曼峰值，并随太阳天顶角 χ 升降。',
    recap: [
      '电离产生率 q(z, χ) = q_m exp(1 − z − sec χ · e^{−z})，下沿陡峭、上沿平缓。',
      '复合平衡 q = α N_e² 导出查普曼层 N_e(z, χ) = N_m exp[½(1 − z − sec χ · e^{−z})]。',
      '太阳偏斜时峰高抬升 H ln(sec χ)、峰值降为 N_m √(cos χ)；正午整层 VTEC = 4.13 N_m H。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'q(h)\\ \\propto\\ \\underbrace{n_{\\text{气}}(h)}_{\\text{越低越稠}}\\times\\underbrace{I(h)}_{\\text{越低越弱}}',
        narration:
          '电离的快慢，等于“有多少气体分子可以被电离”乘以“还剩多少电离辐射”。阳光从上往下照：高处辐射强但气体稀，低处气体稠但辐射已被上面吸收殆尽。两头都不行——中间某个高度最合适。',
        sandboxActionLabel: '同步 S1：单层 F2 产生率视角',
        sandboxPreset: { singleF2: true, driveMode: 'manual', chiDeg: 0 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "\\tau(h)=\\sec\\chi\\int_h^\\infty \\sigma n_{\\rm gas}(u)\\,du=\\sigma H n_{\\rm gas}(h)\\sec\\chi",
        narration: '辐射先穿过高度 h 上方的气体。用吸收截面 σ 乘粒子柱含量得到无量纲光学厚度。取等温指数大气，积分恰好等于该处密度乘标高 H。斜入射以正割因子延长路径。',
      },
      {
        id: 's1b',
        depth: 'detail',
        tex: "I=I_\\infty e^{-\\tau},\\quad \\sigma H n_{\\rm gas}(h_m)=1",
        narration: '每层截去与当地强度成比例的辐射，累积后得到指数衰减。取直射时光学厚度为 1 的高度作原点，下面就能把未知的密度系数约掉。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: "\\begin{gathered}z=(h-h_m)/\\T{H_sc}{H},\\quad n_{\\rm gas}\\propto e^{-z}\\\\[3pt]I=I_\\infty\\exp(-\\sec\\chi\\,e^{-z})\\end{gathered}",
        narration:
          '气体密度随高度指数下降，标高 H 是它降到 1/e 的距离。辐射沿斜路径穿过大气被吸收，太阳越斜（天顶角 χ 越大），路越长，吸收越多。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'q(z,\\chi)=q_m\\exp\\!\\big(1-z-\\sec\\chi\\;e^{-z}\\big)',
        narration: '两者相乘，得到查普曼产生率函数：下沿陡峭，上沿平缓。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: "\\begin{gathered}q=\\alpha_r N_e^2,\\quad N_m=\\sqrt{q_m/\\alpha_r}\\\\[3pt]\\boxed{\\T{medium}{N_e}=N_m\\exp\\!\\left[\\tfrac{1-z-\\sec\\chi\\,e^{-z}}{2}\\right]}\\end{gathered}",
        narration:
          '电子产生得多快，就复合得多快。复合需要一个电子碰上一个离子，速率正比于密度的平方——所以电子密度是产生率的平方根。',
        approx: {
          id: 'A1',
          drop: '扩散、输运、多种离子成分',
          condition: 'E 层与 F1 层符合较好；F2 层受扩散控制，不服从此式（夜间也不消失）',
          meter: 'S1 的“F2 夜间保持”开关',
        },
        sandboxActionLabel: '同步 S1：正午单层 F2 剖面 (χ=0°)',
        sandboxPreset: { singleF2: true, driveMode: 'manual', chiDeg: 0 },
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: "\\frac{d\\ln q}{dz}=-1+\\sec\\chi\\,e^{-z}=0\\quad\\Rightarrow\\quad z_{\\max}=\\ln\\sec\\chi",
        narration: '指数函数单调，求对数的极大点更简单。二阶导数在这里为负，代回密度式便得到斜照时的新峰值。只适用于有太阳直射的理想平面层。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'h_{\\text{峰}}=h_m+H\\ln\\sec\\chi,\\qquad N_{\\text{峰}}=N_m\\sqrt{\\cos\\chi}',
        narration: '太阳偏斜时，峰值升高、变弱。',
        why: 'χ=60°：峰值密度降到 71%，峰高抬升 0.69H（H=50 km 时为 35 km）；临界频率按 cos^{1/4}χ 变化——降到 84%。',
        sandboxActionLabel: '同步 S1：把太阳天顶角调到 χ = 60°',
        sandboxPreset: { singleF2: true, driveMode: 'manual', chiDeg: 60 },
        checkpoint: {
          type: 'mcq',
          prompt: '太阳天顶角从 0° 变到 60°，查普曼层的临界频率变为原来的多少？',
          options: ['A. 50%', 'B. 71%', 'C. 84%'],
          answer: 'C',
          feedback: {
            A: 'cos 60° = 0.50，但峰值密度按 √(cos χ) 变化，临界频率还要再开一次平方根。',
            B: '那是峰值电子密度的比例（√0.5 = 70.7%）。临界频率正比于密度的平方根。',
            C: '正确！(cos 60°)^{1/4} = 0.5^{0.25} ≈ 0.841（84%）。',
          },
        },
      },
      {
        id: 's5a',
        depth: 'detail',
        tex: "\\begin{gathered}u=e^{-z},\\qquad dh=-H\\,du/u\\\\[3pt]\\int N_e\\,dh\\simeq N_m H\\sqrt{e}\\int_0^\\infty \\frac{e^{-u/2}}{\\sqrt{u}}\\,du\\end{gathered}",
        narration: '取直射情形。地面离层峰足够远时，把下限向下延伸，多算的尾部可忽略。令 u 等于指数项，积分化为高斯积分，值为 √(2π)。H 要换成米。',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: "\\begin{gathered}\\mathrm{VTEC}=\\int_0^\\infty N_e\\,dh\\quad(\\chi=0)\\\\[3pt]\\simeq\\sqrt{2\\pi\\mathrm e}\\,N_mH\\simeq4.13N_mH\\end{gathered}",
        narration:
          '把整层电子从下到上数一遍，就是垂直总电子含量。N_m=10¹² m⁻³、H=50 km 时为 20.7 TECU（峰下 6.56、峰上 14.11，约三分之二在峰值以上）。',
      },
    ],
  },

  D2: {
    id: 'D2',
    title: '自由电子怎样把折射率变得小于 1',
    section: '11.2',
    sandbox: 'S2',
    lo: 'LO2',
    gist: '自由电子的振荡电流与位移电流反相，把等效介电常数拉到 1 以下；垂直入射在截止处折返，群速度减慢使虚高偏大。',
    recap: [
      'f_p = 8.98 √N_e Hz（f_p² = 80.62 N_e）；n = √(1 − f_p²/f²) < 1。',
      'v_p = c/n > c，v_g = c·n < c，恒满足 v_p·v_g = c²；信息与能量按群速传播。',
      '垂直入射在 f_p(h) = f 处折回；超过峰值 f_oF_2 即穿透；因接近折返点群速变慢，虚高 h′ > 真高 h_r。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'm_e\\frac{d\\mathbf v}{dt}=-e\\,\\mathbf E\\qquad\\xrightarrow{\\ e^{j\\omega t}\\ }\\qquad\\mathbf v=\\frac{j\\,e}{\\omega m_e}\\,\\mathbf E',
        narration:
          '电波的电场推着电子晃。电子很轻，也没有恢复力拉着它；频率越低，每个周期里它被推得越远、晃得越厉害。',
        sandboxActionLabel: '同步 S2：设探测频率 15 MHz',
        sandboxPreset: { freqMhz: 15, profileMode: 'singleF2' },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "\\mathbf v=-\\frac{e\\mathbf E}{j\\omega m_e},\\quad \\mathbf x=\\frac{\\mathbf v}{j\\omega}=\\frac{e\\mathbf E}{m_e\\omega^2}",
        narration: '对受迫稳态，每求一次时间导数就乘 jω。负电荷的加速度与电场反向，位移又与加速度反向。场幅一定时，频率加倍，速度振幅减半，位移振幅减至四分之一。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\mathbf J=-N_e e\\,\\mathbf v=-j\\,\\frac{N_e e^{2}}{\\omega m_e}\\,\\mathbf E\\qquad\\Longrightarrow\\qquad j\\omega\\varepsilon_0\\mathbf E+\\mathbf J=j\\omega\\varepsilon_0\\Big(1-\\frac{N_e e^{2}}{\\varepsilon_0m_e\\omega^{2}}\\Big)\\mathbf E',
        narration:
          '晃动的电子形成电流。把它和位移电流合在一起看——电子电流与位移电流正好反相，抵掉了一部分。等效介电常数比真空小。',
        why: '↩ 1.4：位移电流 jωε₀E 是“麦克斯韦接力”的关键一环；自由电子削弱了它。',
      },
      {
        id: 's2a',
        depth: 'detail',
        tex: "\\frac{\\mathbf J\\cdot\\hat e}{j\\omega\\varepsilon_0\\mathbf E\\cdot\\hat e}=-\\frac{N_e e^2}{m_e\\varepsilon_0\\omega^2}=-\\frac{\\omega_p^2}{\\omega^2}",
        narration: '沿电场方向取分量再相比，负号解释图中两支箭头为何相反。把密度与常数合成一个角频率的平方，电流等幅相抵的条件就成了 ω = ωₚ。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: "\\begin{gathered}\\boxed{\\T{phase}{f_p}=\\frac{1}{2\\pi}\\sqrt{\\frac{N_e e^2}{m_e\\varepsilon_0}}}\\\\[3pt]\\simeq8.98\\sqrt{N_e}\\ {\\rm Hz},\\quad\\varepsilon_r=1-f_p^2/f^2\\end{gathered}",
        narration:
          '括号里那个频率只由电子密度决定，叫等离子体频率。每立方米 10¹² 个电子：8.98 MHz。',
        checkpoint: {
          type: 'numeric',
          prompt: '电子密度降到原来的四分之一，等离子体频率变为原来的百分之多少？',
          answer: 50,
          tolerance: 1,
          feedback: {
            ok: '正确！f_p ∝ √N_e，密度变为 1/4，f_p 变为 √(1/4) = 1/2 = 50%。',
          },
        },
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: "\\nabla\\times\\nabla\\times\\mathbf E=-j\\omega\\mu_0(j\\omega\\varepsilon_0\\varepsilon_r\\mathbf E)=k_0^2\\varepsilon_r\\mathbf E",
        narration: '怎样从电流读出波数？在局部均匀的小区域内，对法拉第方程再取一次旋度，用刚求得的总电流消去磁场。',
      },
      {
        id: 's3b',
        depth: 'detail',
        tex: "\\nabla\\cdot\\mathbf E=0,\\quad -\\nabla^2\\mathbf E=k^2\\mathbf E\\quad\\Rightarrow\\quad k^2=k_0^2\\varepsilon_r",
        narration: '取局部横向平面波，散度为零，旋度的旋度化为负拉普拉斯。代入空间因子 exp(−jkz)，两次求导带来 −k²。再用 k₀ = ω/c，即可定义 n = k/k₀。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\T{medium}{n}=\\sqrt{1-\\frac{f_p^{2}}{f^{2}}}=\\sqrt{1-X}}',
        narration:
          '折射率小于 1。频率越接近等离子体频率，它越小；频率很高时趋于 1——电子电流相对变小，仍可能积累出可测时延。',
        sandboxActionLabel: '同步 S2：设 f = 10 MHz（n = 0.44）',
        sandboxPreset: { freqMhz: 10, profileMode: 'singleF2' },
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: "k^2c^2=\\omega^2-\\omega_p^2,\\qquad 2c^2k\\,dk=2\\omega\\,d\\omega",
        narration: '把折射率中的频率分母消去。固定观察地点，电子密度不变，ωₚ 是常量。对相邻两个频率求差，才能得到波包的速度。',
      },
      {
        id: 's4b',
        depth: 'detail',
        tex: "\\begin{gathered}\\Delta\\omega\\, t-\\Delta k\\,x=\\mathrm{const.}\\\\[3pt]v_g=\\lim_{\\Delta k\\to0}\\frac{\\Delta\\omega}{\\Delta k}=\\frac{c^2 k}{\\omega}\\end{gathered}",
        narration: '叠加相邻频率的两个波，包络峰对应固定相位差。让这道峰随时间移动，得到群速。单个等相位点则满足 ωt − kx 为常数，移动速度为 ω/k。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'v_p=\\frac{c}{n}>c,\\qquad v_g=c\\,n<c,\\qquad\\boxed{v_p\\,v_g=c^{2}}',
        narration:
          '相速——等相位面移动的速度——大于光速；群速——波包、能量、信息移动的速度——小于光速。两者的乘积恒为 c²。',
        why: '色散关系 ω² = ω_p² + c²k²；v_g = dω/dk。相位面不携带信息，超光速不违反相对论。',
        approx: {
          id: 'A2',
          drop: '电子碰撞（吸收）与地磁场（双折射）',
          condition: '无碰撞、无磁场的冷等离子体；吸收见 D4，磁场见 D5',
          meter: 'S2 的“地磁场 O/X”开关',
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'f<f_p:\\ \\ n^{2}<0\\ \\ \\Rightarrow\\ \\ \\text{局部为倏逝场}\\qquad\\quad\\text{垂直入射：在}\\ f_p(h)=f\\ \\text{处折回}',
        narration:
          '低于当地等离子体频率，波数变为虚数，场仍可进入一小段距离并迅速衰减。垂直向上发射的波一路爬升，电子越来越密，直到某个高度那里的等离子体频率等于它自己的频率。',
        sandboxActionLabel: '同步 S2：5 MHz 垂直探测（220 km 折回）',
        sandboxPreset: { freqMhz: 5, profileMode: 'singleF2' },
      },
      {
        id: 's6a',
        depth: 'detail',
        tex: "\\tau_g=2\\int_0^{h_r}\\frac{dh}{v_g(h)},\\qquad h^\\prime=c\\tau_g/2",
        narration: '垂直回波沿同一路径返回，积分乘 2。仪器按真空光速测高，因而把群速的减慢读成了额外高度。孤立转向点附近的倒平方根奇性可积，普通回波不会耗时无限长。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: "\\begin{gathered}\\boxed{f_oF_2\\simeq8.98\\sqrt{N_m}\\ {\\rm Hz}}\\\\[3pt]h^\\prime(f)=\\int_0^{h_r}\\frac{dh}{n(h)}>h_r\\end{gathered}",
        narration:
          '如果频率比整层的最大等离子体频率还高，就没有地方能让它折回——它穿透了。这个门槛就是临界频率。另外，脉冲越接近折返点走得越慢；按光速折算回波时间得到的“虚高”，总比真实高度大。',
        why: '例（单层查普曼，N_m=10¹² m⁻³）：5 MHz 真高 220 km、虚高 249 km；8.9 MHz 真高 287 km、虚高 456 km。',
        sandboxActionLabel: '同步 S2：8.9 MHz 临界尖峰（h′=456 km）',
        sandboxPreset: { freqMhz: 8.9, profileMode: 'singleF2' },
      },
    ],
  },

  D3: {
    id: 'D3',
    title: '斜着打，能用多高的频率',
    section: '11.3',
    sandbox: 'S3',
    lo: 'LO3',
    gist: '分层介质的斯涅尔定律给出正割定律 f_斜 = f_垂 sec φ₀；超过临界频率后，陡角射线穿透，地面留出一圈寂静区。',
    recap: [
      '射线在 n = sin φ₀ 处掉头 → 正割定律 f_斜 = f_垂 sec φ₀。',
      'MUF(d) = f_oF_2 sec φ₀(d)；地球弯曲限制单跳最远约 3836 km（h′=300 km）；工程取 FOT = 0.85 MUF。',
      '当地波覆盖范围小于最小跳距，两者之间才有寂静区。本算例中厚层射线追踪的 MUF 低于固定虚高估计。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'n(h)\\,\\sin\\phi(h)=\\sin\\T{geom}{\\phi_0}',
        narration:
          '把电离层切成许多水平薄层，每过一层用一次斯涅尔定律。射线与竖直方向的夹角 φ 随折射率变小而变大——射线被一点点掰向水平。φ₀ 是进入电离层时的入射角。',
        approx: {
          id: 'A3',
          drop: '地球曲率对层内折射的影响',
          condition: '层厚 ≪ 地球半径；精确球面形式为布格定律 n·r·cosβ = 常数（计算引擎采用）',
          meter: 'S3 核验卡',
        },
        sandboxActionLabel: '同步 S3：15 MHz、20° 探针射线',
        sandboxPreset: { freqMhz: 15, probeElevDeg: 20 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "k_x=k_0\\sin\\phi_0=k_0\\cos\\alpha,\\qquad k_z^2=k_0^2n^2-k_x^2",
        narration: '每个水平界面上相位须在所有横坐标处接续，因此水平波数不变。仰角 α 从水平面起量，φ₀ 从法线起量，这两个角互余。',
      },
      {
        id: 's1b',
        depth: 'detail',
        tex: "\\frac{k_z^2}{k_0^2}=1-\\frac{f_p^2}{f^2}-\\cos^2\\alpha=\\sin^2\\alpha-\\frac{f_p^2}{f^2}",
        narration: '向上进入更密的电子层，能分配给竖直方向的波数越来越小。到零时射线变为水平。继续向上的解会衰减，返回支取负的竖直波数。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: "\\begin{gathered}\\phi=90^\\circ\\ \\Rightarrow\\ n=\\sin\\phi_0\\\\[3pt]\\sqrt{1-f_p^2/f^2}=\\sin\\phi_0\\end{gathered}",
        narration: '射线变成水平的那一刻就是最高点。那里的折射率恰好等于入射角的正弦——不必降到零。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'f_p=f\\cos\\phi_0\\qquad\\Longleftrightarrow\\qquad\\boxed{f_{\\text{斜}}=f_{\\text{垂}}\\,\\sec\\phi_0}',
        narration:
          '正割定律。频率 f 以入射角 φ₀ 斜射，与频率 f·cosφ₀ 垂直射，在同一个高度折返。斜着打，能用的频率更高。',
        checkpoint: {
          type: 'mcq',
          prompt: '临界频率 9 MHz 的电离层，射线以 φ₀ = 60° 斜入射。能被反射的最高频率是多少？',
          options: ['A. 4.5 MHz', 'B. 9 MHz', 'C. 18 MHz'],
          answer: 'C',
          feedback: {
            A: '那是 9 × cos 60°；斜入射能反射更高的频率，要乘 sec φ₀。',
            B: '9 MHz 是垂直入射临界频率。',
            C: '正确！sec 60° = 1 / cos 60° = 2，9 × 2 = 18 MHz。',
          },
        },
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: "\\delta=d/(2a),\\qquad \\tan\\phi_0=\\frac{a\\sin\\delta}{a+h^\\prime-a\\cos\\delta}",
        narration: '估一条已知距离的单跳路径时，先在球面弧段的中点上方放一个虚拟反射点。从那里看发射站，水平距离为分子，沿当地铅垂方向的高度差为分母。这里 φ₀ 取反射点处的入射角，和地面仰角不再严格互余。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: "\\begin{gathered}\\boxed{\\T{beam}{\\mathrm{MUF}}(d)\\approx f_oF_2\\sec\\phi_0}\\\\[3pt]\\tan\\phi_0=\\frac{\\sin\\delta}{1+h^\\prime/a-\\cos\\delta},\\quad \\delta=\\frac{d}{2a}\\end{gathered}",
        narration:
          '给定通信距离 d，把反射等效成在虚高 h′ 处的一面镜子，由球面几何得到入射角，再乘上临界频率，就是这条链路的最高可用频率。',
        why: 'h′=300 km：d=1000 km → sec φ₀=1.86；2000 km → 2.82；3000 km → 3.28。地球是圆的，φ₀ 有上限（射线贴地发射时）：h′=300 km 时 sec φ₀ ≤ 3.37，单跳最远约 3836 km。',
        approx: {
          id: 'A4',
          drop: '反射高度随频率与仰角的变化',
          condition: '薄层/固定虚高；厚层中 MUF 偏低（本例 25.3 → 22.3 MHz）',
          meter: 'S3 核验卡：镜面模型 vs 射线追踪',
        },
        sandboxActionLabel: '同步 S3：打开镜面模型对照（2000 km）',
        sandboxPreset: { targetKm: 2000, showMirrorCompare: true },
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: "\\begin{gathered}f\\cos\\phi_0=f_oF_2,\\quad d=2h^\\prime\\tan\\phi_0\\\\[3pt]\\tan^2\\phi_0=\\sec^2\\phi_0-1\\end{gathered}",
        narration: '回到平地、固定虚高的估计。临界方向给出能返回的最陡一条射线。消去 φ₀ 得到跳距。平滑厚层的最小跳距应在返回射线中搜索。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: "\\begin{gathered}f\\cos\\phi_0>f_oF_2\\ \\Rightarrow\\ \\text{穿透}\\\\[3pt]\\T{geom}{d_{\\rm skip}}\\approx2h^\\prime\\sqrt{(f/f_oF_2)^2-1}\\end{gathered}",
        narration:
          '频率一旦超过临界频率，太“陡”的射线就留不住了。能返回的射线里，最陡的那条落得最近——比它更近的地方，天波到不了。',
        why: '平地镜面估计（h′=300 km）：10 / 15 / 20 MHz → 294 / 803 / 1194 km；同一查普曼剖面的射线追踪：443 / 1087 / 1686 km。',
        sandboxActionLabel: '同步 S3：20 MHz 跳距 1686 km',
        sandboxPreset: { freqMhz: 20, targetKm: 2000 },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\mathrm{FOT}=0.85\\,\\mathrm{MUF}',
        narration: '电离层每天、每小时都在起伏。工程上取月中值 MUF 的 85% 作为工作频率，保证绝大多数日子都通。',
      },
    ],
  },

  D4: {
    id: 'D4',
    title: '为什么频率不能太低',
    section: '11.3',
    sandbox: 'S4',
    lo: 'LO4',
    gist: '低空 D 层中性分子稠密、碰撞频繁，电子把电波能量撞成热；吸收按 1/f² 随频率降低而急剧增大，圈出白天可用窗口的下沿 LUF。',
    recap: [
      '碰撞吸收 κ ∝ N_e ν / (ω² + ν²)；在短波段 ω ≫ ν，故吸收近似与 f² 成反比。',
      'F 层电子多但几乎无碰撞，D 层电子少但碰撞频率高出上千倍，N_e ν 乘积在 D 层最大。',
      'D 层只在白天存在：白天 MUF 与 LUF 都高；夜里 D 层消退 LUF 趋近零，MUF 也大幅下滑。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: "\\begin{gathered}m_e\\,d\\mathbf v/dt=-e\\mathbf E-m_e\\nu\\mathbf v\\\\[3pt]n^2=1-\\frac{X}{1-jZ},\\quad Z=\\frac{\\nu}{\\omega}\\end{gathered}",
        narration:
          '在低处，空气还比较稠。电子晃不了几下就撞上一个中性分子，把从电波那里得来的动能交出去变成热。运动方程里多一项摩擦力，折射率就有了虚部。',
        sandboxActionLabel: '同步 S4：正午 12:00 D 层强吸收',
        sandboxPreset: { localTimeH: 12, workFreqMhz: 5 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "\\begin{gathered}\\mathbf J=\\frac{N_e e^2}{m_e(\\nu+j\\omega)}\\mathbf E\\\\[3pt]\\Re\\sigma=\\frac{N_e e^2\\nu}{m_e(\\nu^2+\\omega^2)}\\end{gathered}",
        narration: '碰撞相当于与速度成正比的阻力。通分后取电导率的实部，只有与电场同相的电流才在一个周期内净吸收能量。',
      },
      {
        id: 's1b',
        depth: 'detail',
        tex: "\\langle P_v\\rangle=\\tfrac12\\Re\\sigma |E|^2,\\quad S\\simeq |E|^2/(2\\eta_0),\\quad 2\\kappa S=\\langle P_v\\rangle",
        narration: '场幅按 exp(−κs) 衰减，功率的指数要乘 2。取弱吸收且 n 接近 1，用平面波功率流密度除去未知场幅，得到 κ ≈ η₀ Re σ / 2。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\kappa=\\frac{e^{2}}{2\\varepsilon_0m_ec}\\cdot\\frac{N_e\\,\\nu}{\\omega^{2}+\\nu^{2}}\\quad\\mathrm{Np/m}\\qquad\\Big(=4.61\\times10^{-2}\\,\\frac{N_e\\nu}{\\omega^{2}+\\nu^{2}}\\ \\ \\mathrm{dB/km}\\Big)',
        narration: '折射率接近 1 的地方（电子不太密），吸收系数是这个样子：正比于电子密度乘碰撞频率。',
        approx: {
          id: 'A5',
          drop: '折射率偏离 1 的修正（“偏移吸收”，发生在反射点附近）',
          condition: 'X ≪ 1，即 D 层内对短波成立',
          meter: 'S4 读数旁“非偏移吸收”角标',
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\omega\\gg\\nu:\\qquad\\boxed{\\kappa\\ \\propto\\ \\frac{N_e\\,\\nu}{f^{2}}}',
        narration: '短波频段，电波的角频率远高于碰撞频率。吸收与频率的平方成反比——频率减半，分贝数乘四。',
        why: '例：N_e=10⁹ m⁻³、ν=10⁶ s⁻¹：5 MHz 时 0.047 dB/km；2.5 MHz 时 0.19 dB/km；1 MHz 时 1.14 dB/km。',
        checkpoint: {
          type: 'mcq',
          prompt: '同一条路径上，10 MHz 的 D 层吸收是 6 dB。换成 5 MHz 大约是多少？',
          options: ['A. 3 dB', 'B. 12 dB', 'C. 24 dB'],
          answer: 'C',
          feedback: {
            A: '频率越低电子摆幅越大，碰撞耗能反而更严重。',
            B: '不是线性反比，而是与频率平方 f² 成反比。',
            C: '正确！频率减半，1/f² 增大到 4 倍，6 × 4 = 24 dB。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: "\\begin{gathered}\\text{D 层}\\quad \\nu\\sim10^6\\text{–}10^7\\ {\\rm s}^{-1}\\\\[3pt]\\text{F 层}\\quad \\nu\\sim10^3\\ {\\rm s}^{-1}\\end{gathered}",
        narration:
          'F 层电子多，但那里几乎是真空，电子很少碰撞。D 层电子少得多，可碰撞频率高出上千倍——乘积反而最大。吸收主要发生在 D 层。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'L_{\\text{吸}}\\approx A_0\\,\\frac{(\\cos\\chi)^{0.75}\\,\\sec\\phi_D}{(f+f_H)^{2}}\\quad\\mathrm{dB/跳}',
        narration:
          '一个便于估算的教学模型：与太阳高度有关（D 层只在白天存在），斜穿时路径拉长 sec φ_D 倍，随频率平方反比下降。A₀ 是可调的吸收指数。',
        why: '本章计算模型默认 A₀=430 dB·MHz²、f_H=1.4 MHz（教学取值，非标准预报模型）；f 以 MHz 计。正午垂直入射 5 MHz：10.5 dB/跳。',
        approx: {
          id: 'A6',
          drop: '季节与太阳活动依赖、冬季异常、突然电离层骚扰',
          condition: '教学模型；工程预报用 ITU-R P.533',
          meter: 'S4 的 A₀ 滑块',
        },
      },
      {
        id: 's5a',
        depth: 'detail',
        tex: "\\begin{gathered}B=A_0(\\cos\\chi)^{0.75}\\sec\\phi_D\\\\[3pt]f_{\\rm LUF}\\simeq\\max(0,\\sqrt{B/L_{\\max}}-f_H)\\end{gathered}",
        narration: '白天把一跳吸收设为允许损耗，移项开方取正根。这里用经验式的 MHz 和 dB。夜间 D 层项趋零只表示这一项不再限制工作频率，仍有噪声、频段和路径约束。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: "\\begin{gathered}L_{\\rm abs}(f_{\\rm LUF})=L_{\\max}\\\\[3pt]\\boxed{\\T{warn}{\\mathrm{LUF}}\\le f\\le\\mathrm{MUF}}\\end{gathered}",
        narration:
          '频率低到吸收超过链路能承受的上限，就是最低可用频率。可用的只是 LUF 与 MUF 之间的一个窗口——白天上下沿都高，夜里上沿降下来、下沿几乎落到零。',
        sandboxActionLabel: '同步 S4：午夜 00:00 窗口下移',
        sandboxPreset: { localTimeH: 0, workFreqMhz: 18 },
      },
    ],
  },

  D5: {
    id: 'D5',
    title: '极化面为什么会转',
    section: '11.4',
    sandbox: 'S5',
    lo: 'LO5',
    gist: '地磁场让左旋与右旋圆极化波感受到不同的折射率；两路分量走完电离层后相位错开，重新合成的线极化面转过 Ω ∝ B_L·TEC/f²。',
    recap: [
      '洛伦兹力使电子有天然回旋频率 f_H = eB₀/(2πm_e)（50 μT 时 1.40 MHz），左/右圆极化折射率差 n₊ − n₋ ≈ X Y_L。',
      '线极化 = 左旋圆 + 右旋圆；两路相位错开 Δφ 使合成线极化面旋转 Ω = Δφ/2 = (K/f²)∫N_e B_L ds。',
      '137 MHz 转 4 圈、1575 MHz 仅 10.9°、12 GHz 仅 0.19°；同旋向圆发圆收完全免疫法拉第旋转（PLF = 1）。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'm_e\\frac{d\\mathbf v}{dt}=-e\\big(\\mathbf E+\\mathbf v\\times\\mathbf B_0\\big)',
        narration:
          '加上地磁场。电子被电场推动的同时，洛伦兹力让它绕着磁力线打转——有一个天然偏爱的旋转方向。',
        sandboxActionLabel: '同步 S5：435 MHz、50 TECU',
        sandboxPreset: { freqMhz: 435, tecTecu: 50, bLMicroT: 40 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "\\begin{gathered}v_\\pm=v_x\\mp jv_y,\\quad E_\\pm=E_x\\mp jE_y\\\\[3pt]j(\\omega\\pm eB_L/m_e)v_\\pm=-eE_\\pm/m_e\\end{gathered}",
        narration: '沿传播方向取 z 轴，保留纵向磁场。把横向两条耦合的速度方程相加减，圆分量各自成为一条独立方程。这里明确旋向记号，交换记号会反转旋转角的正方向。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: "\\begin{gathered}n_\\pm^2=1-\\frac{X}{1\\pm Y_L}\\\\[3pt]Y_L=\\frac{f_H}{f}\\cos\\theta_B,\\quad \\T{phase}{f_H}=\\frac{eB_0}{2\\pi m_e}\\end{gathered}",
        narration:
          '于是，沿磁场方向传播的圆极化波，旋向与电子回旋方向相同或相反，感受到的折射率不同。这是准纵向近似下的两个特征波：寻常波与非常波。',
        why: 'B₀=50 μT 时 f_H=1.40 MHz。完整的阿普尔顿–哈特里方程已内置于计算引擎。',
        approx: {
          id: 'A7',
          drop: '磁场横向分量的二阶效应',
          condition: '准纵向：传播方向不太接近垂直于磁场，且 f ≫ f_H',
          meter: 'S5：θ_B > 80° 时灰显并提示',
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: "\\begin{gathered}n_\\pm\\approx1-\\tfrac12 X(1\\mp Y_L)\\\\[3pt]n_+-n_-\\approx X Y_L\\quad(X,\\lvert Y_L\\rvert\\ll 1)\\end{gathered}",
        narration: '甚高频以上，X 很小，展开到一阶。两个圆极化波的折射率只差一点点——137 MHz 时差十万分之几。',
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: "\\mathbf E=A(\\hat x+j\\hat y)e^{-j\\varphi_+}+A(\\hat x-j\\hat y)e^{-j\\varphi_-}",
        narration: '线极化可拆为两个等幅圆分量。提出共同相位后，余下的两项互为共轭，横向投影分别正比于相位半差的余弦与正弦。',
      },
      {
        id: 's3b',
        depth: 'detail',
        tex: "|\\Omega|=\\frac12|\\varphi_+-\\varphi_-|,\\quad \\varphi_\\pm=\\frac{2\\pi f}{c}\\int n_\\pm ds",
        narration: '相位差除以二得到轴的转角。以下按正磁场投影产生正旋转来记号，翻转磁场反转旋向，失配功率还取决于接收轴。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{线极化}=\\text{左旋圆}+\\text{右旋圆}\\qquad\\Longrightarrow\\qquad\\Omega=\\frac12\\,\\Delta\\varphi=\\frac{\\pi f}{c}\\int(n_+-n_-)\\,ds',
        narration:
          '一个线极化波可以拆成两个旋向相反的圆极化波。它们以不同的相速前进，走完全程后相位错开 Δφ；重新合成的线极化，极化面转过了 Δφ 的一半。',
        why: '↩ 3.4：线极化与圆极化的等价分解。',
        sandboxActionLabel: '同步 S5：显示左/右双螺旋分量',
        sandboxPreset: { showHelices: true },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\T{phase}{\\Omega}=\\frac{K}{f^{2}}\\int N_e\\,B_L\\,ds\\ \\approx\\ \\frac{K\\,\\bar B_L}{f^{2}}\\,\\mathrm{TEC}},\\qquad K=\\frac{e^{3}}{8\\pi^{2}\\varepsilon_0m_e^{2}c}=2.365\\times10^{4}',
        narration: '代入 X 和 Y_L。旋转角正比于沿途的电子总数和磁场纵向分量，反比于频率的平方。',
        checkpoint: {
          type: 'mcq',
          prompt: '频率提高到 3 倍，其余不变，法拉第旋转角变为原来的？',
          options: ['A. 1/3', 'B. 1/9', 'C. 1/27'],
          answer: 'B',
          feedback: {
            A: '旋转角与频率平方成反比，而非一次方。',
            B: '正确！Ω ∝ 1/f²，频率 ×3 → 旋转角变为 1/3² = 1/9。',
            C: '那是 1/f³ 的高阶色散项。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: "\\begin{gathered}\\mathrm{STEC}=50\\ {\\rm TECU},\\quad B_L=40\\ \\mu{\\rm T}\\\\[3pt]\\begin{array}{crrrr}f/{\\rm MHz}&137&435&1575&12000\\\\\\Omega/{}^\\circ&1444&143&10.9&0.19\\end{array}\\end{gathered}",
        narration: '数一数。甚高频转好几圈；L 波段十度左右；到了 Ku 波段，可以当它不存在。',
        sandboxActionLabel: '同步 S5：切到 137 MHz（转 4.0 圈）',
        sandboxPreset: { freqMhz: 137, tecTecu: 50, bLMicroT: 40 },
      },
      {
        id: 's7',
        depth: 'core',
        tex: "\\begin{gathered}\\text{线发线收}\\quad\\mathrm{PLF}=\\cos^2(\\Omega-\\beta)\\\\[3pt]\\text{同旋向圆发圆收}\\quad\\mathrm{PLF}=1\\end{gathered}",
        narration:
          'β 是接收振子相对原发射极化方向的转角。转到 β = Ω，投影恢复最大。理想圆极化在此近似下保持旋向，仍会积累传播相位。',
        why: '↩ 3.4 极化失配因子。',
        sandboxActionLabel: '同步 S5：切为圆发圆收（0 dB 免疫）',
        sandboxPreset: { txPol: 'rhcp', rxPol: 'rhcp' },
      },
    ],
  },

  D6: {
    id: 'D6',
    title: '把电离层从测距里消掉',
    section: '11.5',
    sandbox: 'S6',
    lo: 'LO6',
    gist: '高频下测距码群时延 +40.31·TEC/f² 与载波相位超前 −40.31·TEC/f² 等大反向；利用已知的 1/f² 比例，两频点线性组合即可精确消去一阶误差。',
    recap: [
      '一阶距离误差 Δρ = +40.31 TEC / f²（码迟到、伪距偏长），相位距离提前 −40.31 TEC / f²（码相分歧 = 2Δρ）。',
      'L1/L2 无电离层组合 ρ_IF = 2.546 ρ₁ − 1.546 ρ₂ 精确消去一阶项，代价是噪声放大 2.98 倍。',
      '反过来，TEC = 9.52 (ρ₂ − ρ₁) TECU/m；薄壳映射把斜路径 STEC 折算回垂直 VTEC。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'f\\gg f_p:\\qquad n=\\sqrt{1-\\frac{f_p^{2}}{f^{2}}}\\approx1-\\frac{40.31\\,N_e}{f^{2}}',
        narration: '导航信号的频率比等离子体频率高一百多倍。折射率只比 1 小十万分之几，展开到一阶。',
        why: 'f_p² = 80.62 N_e；一半是 40.31。L1 频点、N_e=10¹² m⁻³：n = 1 − 1.6×10⁻⁵。',
        approx: {
          id: 'A8',
          drop: '1/f³（地磁场）与 1/f⁴ 高阶项、射线弯曲',
          condition: 'f ≳ 1 GHz；被忽略的项折合距离为厘米量级',
          meter: 'S6 的“高阶项”提示',
        },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: "k=\\frac{2\\pi f}{c}n,\\qquad \\frac{c}{v_g}=c\\frac{dk}{d\\omega}=n+f\\frac{dn}{df}",
        narration: '接收机用码的相关峰计时，要先从相折射率换算群折射率。频率变化时 n 也变，必须对乘积求导。',
      },
      {
        id: 's1b',
        depth: 'detail',
        tex: "n=1-Af^{-2},\\quad f\\,dn/df=2Af^{-2},\\quad n_g=1+Af^{-2}",
        narration: '这里 A = 40.31 Nₑ。求导产生的正项是负项的两倍，符号因此反转。码的群时延和载波的相位距离改正在一阶近似下等大反向。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'n_g=\\frac{c}{v_g}=\\frac{d(nf)}{df}\\approx1+\\frac{40.31\\,N_e}{f^{2}}',
        narration: '测距码以群速传播。群折射率比 1 大，大出的量与相折射率小于 1 的量正好相等。',
      },
      {
        id: 's2a',
        depth: 'detail',
        tex: "c\\,d(\\Delta t)=c\\left(\\frac{ds}{v_g}-\\frac{ds}{c}\\right)=(n_g-1)ds",
        narration: '对同一小段路，先减去无电子时的传播时间。把各段相加才得到整段额外时间。积分沿射线取，下面式中的 TEC 均指 STEC。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: "\\begin{gathered}\\boxed{\\T{amp}{\\Delta\\rho}=\\int(n_g-1)\\,ds\\simeq\\frac{40.31\\,\\mathrm{STEC}}{f^2}}\\\\[3pt]\\Delta\\rho_{\\rm phase}\\simeq-\\frac{40.31\\,\\mathrm{STEC}}{f^2}\\end{gathered}",
        narration: '沿路径积分。测距码被推迟，伪距偏长；载波相位被“提前”，相位距离偏短。大小相同，符号相反。',
        why: '1 TECU 对应 L1 上 0.162 m、L2 上 0.267 m。50 TECU：L1 8.12 m（27.1 ns）。',
        sandboxActionLabel: '同步 S6：天顶 50 TECU（L1 +8.12 m）',
        sandboxPreset: { vtecTecu: 50, elevDeg: 90 },
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: "\\begin{gathered}\\mathrm{STEC}=M(E)\\,\\mathrm{VTEC}\\\\[3pt]M(E)=\\left[1-\\left(\\frac{a\\cos E}{a+h_s}\\right)^2\\right]^{-1/2}\\end{gathered}",
        narration: '把电离层压到高度 hₛ 的薄壳。直线路径到地心的垂距是 a cos E，也等于壳半径乘入射角的正弦。垂直薄层厚度除以入射角余弦就是斜穿距离。天顶时 M = 1。',
      },
      {
        id: 's3b',
        depth: 'detail',
        tex: "\\Delta P_1=\\frac{40.31(50\\times10^{16})}{(1575.42\\times10^6)^2}\\ {\\rm m}\\simeq 8.12\\ {\\rm m}",
        narration: '把 TECU 换成电子数每平方米，把 MHz 换成 Hz。用伪距增量除以真空光速得到约 27.1 ns。这是单程测距，不像垂直测高那样再除以二。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: "\\begin{gathered}\\rho_1=\\rho+K/f_1^2,\\quad\\rho_2=\\rho+K/f_2^2\\\\[3pt]K=40.31\\,\\mathrm{STEC}\\end{gathered}",
        narration: '在两个频率上各测一次。两个方程，两个未知数——真实距离和 TEC。',
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: "f_1^2\\rho_1-f_2^2\\rho_2=(f_1^2-f_2^2)\\rho+K-K",
        narration: '同一时刻、同一卫星的两路码近似经过同一电子柱。每式乘本频率的平方再相减，消去相同的 K。共同的几何距离和钟差等项仍保留。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: "\\begin{gathered}\\boxed{\\rho_{\\rm IF}=\\frac{f_1^2\\rho_1-f_2^2\\rho_2}{f_1^2-f_2^2}}\\\\[3pt]\\simeq 2.546\\rho_1-1.546\\rho_2\\quad(\\mathrm{L1/L2})\\end{gathered}",
        narration: '消去 TEC，得到无电离层组合。一阶电离层误差被精确抵消，不需要知道 TEC 是多少。',
        checkpoint: {
          type: 'mcq',
          prompt: '无电离层组合能成立，依赖电离层时延的哪个性质？',
          options: ['A. 它很小', 'B. 它与频率的平方成反比（比例关系已知）', 'C. 它不随时间变化'],
          answer: 'B',
          feedback: {
            A: '强太阳活动或低仰角时误差可达二三十米，并不小。',
            B: '正确！正是因为两个频点误差的比值严格等于 f₂² : f₁²，才能在不知道 TEC 的情况下消元。',
            C: 'TEC 随昼夜和太阳活动剧烈变化，但双频组合无需预先知道它。',
          },
        },
      },
      {
        id: 's5a',
        depth: 'detail',
        tex: "\\begin{gathered}Q=aP_1+bP_2\\\\[3pt]\\operatorname{Var}(Q)=a^2\\sigma_1^2+b^2\\sigma_2^2\\\\[3pt]{}+2ab\\,\\operatorname{Cov}(P_1,P_2)\\end{gathered}",
        narration: '只有两路独立、标准差相同，才能略去协方差并提出共同方差。系数 a 与 b 一正一负，平方后却都增加噪声功率。相关多径不能直接套 2.98 倍。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\sigma_{\\mathrm{IF}}=\\sqrt{2.546^{2}+1.546^{2}}\\;\\sigma=2.98\\,\\sigma',
        narration: '代价。两个测量值一加一减，系数都大于 1，各自的噪声和多径被放大了近三倍。',
        sandboxActionLabel: '同步 S6：开启噪声样本对比 ×2.98',
        sandboxPreset: { showNoise: true, applyIf: true },
      },
      {
        id: 's6a',
        depth: 'detail',
        tex: "P_2-P_1=40.31\\,\\mathrm{STEC}\\left(f_2^{-2}-f_1^{-2}\\right)",
        narration: '反过来要测电子柱，就保留电离层项并消去两路共用的距离。实际反演还需校正频间硬件偏差，结果除以 10¹⁶ 才是 TECU。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: "\\begin{gathered}\\mathrm{STEC}=\\frac{f_1^2 f_2^2(\\rho_2-\\rho_1)}{40.31(f_1^2-f_2^2)}\\\\[3pt]\\simeq9.52\\,{\\rm TECU/m}\\times(\\rho_2-\\rho_1)\\end{gathered}",
        narration: '反过来，两个伪距之差直接给出 TEC。全球上千台双频接收机，就这样一刻不停地给电离层“量体温”。',
        why: '斜路径与垂直 TEC 的换算（薄壳模型，壳高 350 km）：STEC = VTEC / √(1 − (a cosθ_e/(a+350))²)；仰角 30° 为 1.75 倍，10° 为 2.79 倍。',
        sandboxActionLabel: '同步 S6：30° 仰角（映射 ×1.75）',
        sandboxPreset: { vtecTecu: 50, elevDeg: 30 },
      },
    ],
  },
};

// ============================================================
// Misconceptions M1–M9 (Spec §10.6)
// ============================================================
export const CH11_MISCONCEPTIONS: Record<'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9', MisconceptionItem> = {
  M1: {
    id: 'M1',
    myth: '“电离层是一面固定高度的‘壳’或硬镜子。”',
    truth: '它是随高度连续变化的电子密度分布，反射高度随频率与仰角变（5 MHz 垂直入射在 220 km 折回，8.9 MHz 在 287 km）；且随昼夜、季节、太阳活动剧烈变化。',
    question: '在 S2 扫频看一看：5 MHz 和 8.9 MHz 是在同一个高度折回的吗？',
    actionLabel: '在 S2 扫频验证不同频率的折返高度',
    targetSandbox: 'S2',
    preset: { freqMhz: 8.9, profileMode: 'singleF2' },
  },
  M2: {
    id: 'M2',
    myth: '“折射率不可能小于 1；相速超过光速违反相对论。”',
    truth: '冷等离子体中 n = √(1 − f_p²/f²) < 1，相速 v_p = c/n > c，但波包与能量走的是群速 v_g = c·n < c，且恒有 v_p·v_g = c²；等相位面不携带信息，毫不违反相对论。',
    question: '在 S2 看波包动画：脉冲是跑得比 c 快还是比 c 慢？回波时间对应哪个速度？',
    actionLabel: '在 S2 观察 10 MHz（v_p = 2.27c，v_g = 0.44c）',
    targetSandbox: 'S2',
    preset: { freqMhz: 10, profileMode: 'singleF2' },
  },
  M3: {
    id: 'M3',
    myth: '“频率越高，越容易被电离层反射。”',
    truth: '正好相反！n = √(1 − f_p²/f²)，频率越高电子越跟不上电场振荡，电离层越像真空。超过 MUF 即穿透——这正是卫星通信必须使用甚高频以上的原因。',
    question: '把 S3 的频率从 10 MHz 拖到 26 MHz：返回地面的射线是变多了还是变少了？',
    actionLabel: '在 S3 切到 26 MHz 看射线纷纷穿透',
    targetSandbox: 'S3',
    preset: { freqMhz: 26, targetKm: 2000 },
  },
  M4: {
    id: 'M4',
    myth: '“信号穿透了电离层？加大发射功率就能弹回来。”',
    truth: '反射与否只由频率、入射角和电子密度剖面决定（n = sin φ₀），方程里根本没有功率。高于 MUF，再把发射机功率放大十倍也只是更强地射向太空。',
    question: '检查正割定律与布格定律的每一项：决定射线能否折返的公式里，哪里出现过发射功率？',
    actionLabel: '在 S3 验证 26 MHz 穿透（无功率参数）',
    targetSandbox: 'S3',
    preset: { freqMhz: 26, targetKm: 2000 },
  },
  M5: {
    id: 'M5',
    myth: '“离发射台越近，短波信号越强。”',
    truth: '当 f > f_oF_2 时存在寂静区：单层剖面下 15 MHz 的天波最近落在 1087 km；其内除了几十千米的地波，整个几百千米环形区天波完全不可达。',
    question: '在 S3 选 15 MHz：看看 500 km 处有没有一条射线落地？',
    actionLabel: '在 S3 设 15 MHz 观察 1087 km 寂静区',
    targetSandbox: 'S3',
    preset: { freqMhz: 15, targetKm: 600 },
  },
  M6: {
    id: 'M6',
    myth: '“夜里电离层更‘好’（收音机能收更多台），所以夜间应该用更高的频率。”',
    truth: '夜间 F₂ 层电子密度下降，参考路径的 MUF 从约 24 降到 11.5 MHz，原来的高频可能失效。D 层吸收减弱又有利于中波和短波低端。',
    question: '在 S4 把 18 MHz 的工作频率线拖到午夜 0:00：它落在可用窗口的哪一侧？',
    actionLabel: '在 S4 把 18 MHz 拖到午夜 0:00',
    targetSandbox: 'S4',
    preset: { localTimeH: 0, workFreqMhz: 18 },
  },
  M7: {
    id: 'M7',
    myth: '“卫星用圆极化只是因为卫星在天上会翻滚。”',
    truth: '另一关键原因是法拉第旋转：435 MHz 在 TEC 10–50 TECU 间旋转 29°–143°，线极化接收失配在 0 dB 到完全失配间剧烈跳动；同旋向圆极化则完全免疫。10 GHz 以上旋转可忽略，那里选极化主要看雨（↩ 10.3）。',
    question: '在 S5 切换线收 ⇄ 圆收并拖动 TEC：哪一种的失配读数基本保持不变？',
    actionLabel: '在 S5 对比 435 MHz 线极化与圆极化',
    targetSandbox: 'S5',
    preset: { freqMhz: 435, tecTecu: 50, txPol: 'linear', rxPol: 'linear' },
  },
  M8: {
    id: 'M8',
    myth: '“电离层里相速大于 c，所以卫星测距会偏短。”',
    truth: '测距伪随机码（PRN）携带信息，以群速 v_g < c 传播，所以伪距偏长（L1、50 TECU：+8.12 m）；偏短的是载波相位距离（−8.12 m），两者等大反向。',
    question: '看 S6 的“码”与“相位”两把尺子：哪一把向右变长，哪一把向左变短？',
    actionLabel: '在 S6 查看码相分歧（+8.12 m vs −8.12 m）',
    targetSandbox: 'S6',
    preset: { vtecTecu: 50, elevDeg: 90 },
  },
  M9: {
    id: 'M9',
    myth: '“双频无电离层组合可以无代价地消除一切电离层误差。”',
    truth: '三大局限：① 测量噪声与多径被放大 2.98 倍（L1/L2）；② 只消去 1/f² 一阶项（高阶项残留厘米级）；③ 对电离层闪烁引起的深衰落和接收机失锁无能为力。',
    question: '打开 S6 的“噪声样本”开关：组合前后的散点宽度差了几倍？',
    actionLabel: '在 S6 打开噪声样本看 ×2.98 放大',
    targetSandbox: 'S6',
    preset: { vtecTecu: 50, elevDeg: 90, showNoise: true, applyIf: true },
  },
};

// ============================================================
// 6 Preset What-If Buttons (Spec §10.6)
// ============================================================
export const CH11_WHATIFS: WhatIfItem[] = [
  {
    id: 'WI-1',
    question: '如果是午夜（00:00）？',
    phenomenon: 'D 层与 F1 层消失，E 层降到 1%，F2 层靠缓慢复合“存货”降到 ~4.1 MHz 但不消失；MUF 从 24 MHz 跌至 11.5 MHz，LUF 跌到零。',
    why: '太阳落山后低空稠密区电子迅速复合，高空 F2 区空气稀薄复合极慢。',
    tradeoff: '白天好用的 18 MHz 夜里直接穿透太空；夜里必须降频到 7–10 MHz，但中波与低频短波反而敞开了。',
    targetSandbox: 'GLOBAL',
    preset: { localTimeH: 0 },
  },
  {
    id: 'WI-2',
    question: '如果是太阳活动高年？',
    phenomenon: 'F2 峰值电子密度翻倍（示意模型 ×2.0），f_oF_2 提升 √2 倍至 ~12 MHz，VTEC 同步倍增。',
    why: '太阳黑子 11 年周期高峰期，极紫外辐射增强，高层大气电离更充分。',
    tradeoff: '短波高频段（21/28 MHz）迎来“好年景”，但卫星导航的电离层时延与 VHF 法拉第旋转也成倍加重。',
    targetSandbox: 'S1',
    preset: { activity: 1.0, driveMode: 'diurnal' },
  },
  {
    id: 'WI-3',
    question: '如果频率超过 MUF（26 MHz）？',
    phenomenon: '高仰角与中仰角射线全部穿透，跳距推远到 2600 km 以上，2000 km 目标站完全落入寂静区内。',
    why: '在任意允许到达 2000 km 的仰角下，最大电子密度都不足以令射线弯曲到水平。',
    tradeoff: '加大发射功率毫无用处（M4），只能降低工作频率到 FOT 以下。',
    targetSandbox: 'S3',
    preset: { freqMhz: 26, targetKm: 2000 },
  },
  {
    id: 'WI-4',
    question: '如果只通 300 km（NVIS）？',
    phenomenon: '仰角抬高到 62° 以上，sec φ₀ 仅 1.12；必须将工作频率降至 f_oF_2 以下以消除寂静区。',
    why: '近垂直入射天波（NVIS）几乎把电波直直打向头顶再弹回周围 0–300 km 山谷。',
    tradeoff: '可用频率很低（白天 5–7 MHz、夜间 2–3.5 MHz），天线也必须低架（0.1–0.25λ）让波束朝天。',
    targetSandbox: 'S4',
    preset: { distanceKm: 300, workFreqMhz: 6 },
  },
  {
    id: 'WI-5',
    question: '如果换成 137 MHz 气象卫星？',
    phenomenon: '50 TECU、40 μT 下法拉第旋转迅速升至 1444°（4.01 整圈），每变化 1 TECU 极化面就偏转 28.9°！',
    why: '法拉第旋转按 1/f² 增长，从 L1 降到 137 MHz 旋转角放大 (1575/137)² ≈ 132 倍。',
    tradeoff: '线极化天线等于抽奖（随时撞上 90° 彻底失配），气象卫星下行可采用圆极化（如 QFH 螺旋天线）。',
    targetSandbox: 'S5',
    preset: { freqMhz: 137, tecTecu: 50, bLMicroT: 40 },
  },
  {
    id: 'WI-6',
    question: '如果卫星只有 10° 低仰角？',
    phenomenon: '薄壳映射系数跳到 2.79 倍，50 TECU 垂直电离层变成 139.5 TECU 斜路径，L1 单频测距误差飙至 22.65 m！',
    why: '低仰角斜穿电离层的路径长度几乎是天顶垂直穿过的三倍。',
    tradeoff: '低仰角既放大电离层时延，也放大对流层延迟与多径，接收机通常设 10°–15° 截止仰角。',
    targetSandbox: 'S6',
    preset: { vtecTecu: 50, elevDeg: 10 },
  },
];

// ============================================================
// Keep MC-1 – MC-16 IDs for readers with saved progress.
// ============================================================
export const CH11_MICRO_CHECKS: MicroCheckSpec[] = [
  // §11.1 (MC-1 ~ MC-3)
  {
    id: 'MC-1',
    section: '11.1',
    lo: 'LO1',
    kind: 'pair',
    prompt: '把电离层 D / E / F2 三层与它们对电波的主要角色配对：',
    pairItems: [
      { left: 'D 层（60–90 km）', right: '白天吸收中波与短波低端，夜间基本消失' },
      { left: 'E 层（90–140 km）', right: '白天反射中短波，夜间大幅减弱' },
      { left: 'F2 层（210–500 km）', right: '昼夜都在，远距离短波的主反射层' },
    ],
    explanation: 'D 层管吸收（白天）、E 层管中短距反射、F2 层密度最高且整夜保持，是远距离短波通信的脊梁。',
  },
  {
    id: 'MC-2',
    section: '11.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '查普曼层的电子密度为什么会随高度先增后减、出现一个峰？',
    options: [
      'A. 地球磁场只把电子约束在 300 km 高度',
      'B. 高处太阳辐射强但气体稀薄，低处气体稠密但辐射已被上方吸收殆尽，产生率在中间最大',
      'C. 300 km 处温度最高，空气受热自发电离',
    ],
    answer: 'B',
    feedback: {
      A: '峰值高度由大气标高与电离辐射吸收截面共同决定，不是磁场束缚。',
      B: '正确！q(h) ∝ n_气(h) × I(h)，一降一升的乘积必然在中间形成查普曼峰。',
      C: '热电离在此温度下极微弱，主导机制是太阳极紫外与 X 射线光电离。',
    },
    explanation: '查普曼机制的核心就是“越低气体越稠 × 越低辐射越弱”的乘积取极大。',
  },
  {
    id: 'MC-3',
    section: '11.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '入夜后，电离层中哪一层基本消失、哪一层虽然减弱但仍整夜存在？',
    options: [
      'A. F2 层消失；D 层整夜存在',
      'B. D 层基本消失；F2 层减弱但整夜保留',
      'C. 所有分层一起消失，夜间无法天波通信',
    ],
    answer: 'B',
    misconceptionId: 'M1',
    feedback: {
      A: '恰好说反了：D 层低而稠密复合极快，日落即散；F2 层高而稀薄靠“存货”撑过整夜。',
      B: '正确！正是因为 D 层消失 + F2 层保留，夜间中波和低频短波反而能传到千里之外。',
      C: '若全部消失，夜间短波与中波天波就彻底断绝了（参见 M1）。',
    },
    explanation: '高处空气太稀，电子找不到离子复合，所以 F2 层整夜留存；低处 D 层日落即消散。',
  },

  // §11.2 (MC-4 ~ MC-6)
  {
    id: 'MC-4',
    section: '11.2',
    lo: 'LO2',
    kind: 'numeric',
    prompt: '电子密度 N_e = 4 × 10¹¹ m⁻³ 对应的等离子体频率 f_p 是多少 MHz？',
    answer: 5.68,
    tolerance: 0.1,
    unit: 'MHz',
    misconceptionId: 'M3',
    explanation: 'f_p = 8.979 × √(4×10¹¹) Hz = 8.979 × 6.325 × 10⁵ Hz = 5.68 MHz。',
  },
  {
    id: 'MC-5',
    section: '11.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '无碰撞等离子体中，当工作频率 f = 2 f_p 时，相速 v_p 与群速 v_g 分别为？',
    options: [
      'A. v_p = 0.866 c，v_g = 1.155 c',
      'B. v_p = 1.155 c，v_g = 0.866 c',
      'C. v_p = 0.500 c，v_g = 2.000 c',
    ],
    answer: 'B',
    misconceptionId: 'M2',
    feedback: {
      A: '写反了！n = √(1 − 1/4) = 0.866，v_p = c/n > c，v_g = c·n < c（信息不能超光速）。',
      B: '正确！n = √0.75 = 0.8660，故 v_p = c/0.866 = 1.155 c，v_g = 0.866 c，且 v_p·v_g = c²（参见 M2）。',
      C: 'n = √(1 − (f_p/f)²) = √(1 − 0.25) = 0.866，不是 0.5。',
    },
    explanation: 'n = √(1 − 1/4) = √3/2 ≈ 0.866；v_p = c/n = 1.155 c > c，v_g = cn = 0.866 c < c。',
  },
  {
    id: 'MC-6',
    section: '11.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '电离图上的迹线在接近临界频率 f_oF_2 时陡然向上翘起（尖角），这说明什么？',
    options: [
      'A. 电离层高度突然剧烈抬升到了 600 km',
      'B. 波包接近峰值处群速趋于零，回波延迟激增导致虚高发散；再高就穿透了',
      'C. 测高仪发射功率不足，回波变弱',
    ],
    answer: 'B',
    feedback: {
      A: '真实折返高度只逼近 300 km 峰值，真正发散的是按光速折算的虚高 h′。',
      B: '正确！接近峰顶处电子密度梯度变平缓、n 长期接近 0，波包几乎“停滞”，使 ∫dh/n 急剧增大。',
      C: '与发射功率无关，这是群速减慢的色散效应。',
    },
    explanation: '真高停在峰高 300 km，但群速 v_g = cn → 0 使脉冲来回耗时剧增，虚高 h′ 在 f_oF_2 处发散。',
  },

  {
    id: 'MC-17', section: '11.2', lo: 'LO2', kind: 'mcq',
    prompt: '在同一地点保持电场幅度不变，频率加倍。自由电子电流与位移电流的振幅比怎样变？',
    options: ['A. 减到一半', 'B. 减到四分之一', 'C. 增到两倍'],
    answer: 'B',
    feedback: {
      A: '电子速度确实减半，分母还要算位移电流的变化。比较 7 MHz 和 14 MHz。',
      B: '电子电流减半，位移电流加倍，两者的比值减到四分之一。',
      C: '加倍的是位移电流。回到电子响应图，在相同时间位置比较下面三行。',
    },
    explanation: '在同一电子密度下，两者振幅之比为 (fₚ/f)²。这也是导航频率下电子响应很弱的原因。',
  },

  // §11.3 (MC-7 ~ MC-11)
  {
    id: 'MC-7',
    section: '11.3',
    lo: 'LO3',
    kind: 'numeric',
    prompt: '已知 f_oF_2 = 6.0 MHz，某 2000 km 链路的镜面几何因子 sec φ₀ = 2.82，镜面模型 MUF 是多少 MHz？',
    answer: 16.92,
    tolerance: 0.2,
    unit: 'MHz',
    explanation: 'MUF = f_oF_2 × sec φ₀ = 6.0 × 2.82 = 16.92 MHz（工程 FOT = 0.85 × 16.92 ≈ 14.4 MHz）。',
  },
  {
    id: 'MC-8',
    section: '11.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '当短波工作频率高于垂直临频、最近的天波落点又超出地波覆盖时，两者之间会出现什么现象？',
    options: [
      'A. 信号处处增强，离台越近越强',
      'B. 出现一圈“寂静区”——跳距以内天波不可达，超出地波范围就收不到',
      'C. 所有仰角的射线全部垂直弹回',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    feedback: {
      A: '高仰角射线已穿透，地波仅几十千米，中间数百千米范围将形成寂静区（参见常见误区 M5）。',
      B: '正确！cos φ₀ < f_oF_2/f 的陡角射线全部穿向太空，最近能返回的落点就是跳距。',
      C: '只有 f < f_oF_2 时垂直射线才会返回。',
    },
    explanation: 'f > f_oF_2 时高仰角射线穿透，地面留出跳距以内的寂静区。',
  },
  {
    id: 'MC-9',
    section: '11.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '在低于 MUF 的范围内提高工作频率，单跳的跳距 d_skip 会如何变化？',
    options: ['A. 减小', 'B. 不变', 'C. 增大'],
    answer: 'C',
    feedback: {
      A: '频率越高需要更斜的入射角才能折返，落点只会越推越远。',
      B: 'd_skip 随 f/f_oF_2 显著增大。',
      C: '正确！例如 G-07 单层剖面：10 → 15 → 20 MHz，跳距从 443 → 1087 → 1686 km。',
    },
    explanation: '频率越高，更多高仰角射线穿透，能返回的射线更贴近地平线，跳距增大。',
  },
  {
    id: 'MC-10',
    section: '11.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '短波频段中，D 层碰撞吸收的分贝数大致随频率如何变化？',
    options: [
      'A. 约与 f² 成正比（频率越高吸收越大）',
      'B. 约与 f² 成反比（频率越低吸收越大）',
      'C. 与频率基本无关',
    ],
    answer: 'B',
    feedback: {
      A: '那是高频大气雨衰/气体吸收的趋势，不是电离层 D 层碰撞吸收。',
      B: '正确！ω ≫ ν 时 κ ∝ N_e ν / f²，频率减半吸收翻四倍，迫使白天短波不能用太低频率。',
      C: '频率差 2 倍，吸收分贝差 4 倍，依赖极强。',
    },
    explanation: '短波低端电子在电场推动下摆幅更大、碰撞耗能更多，因此吸收按 1/f² 急剧增大。',
  },
  {
    id: 'MC-11',
    section: '11.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '同一条 2000 km 短波链路，从正午过渡到午夜，工作频率通常应如何调整？',
    options: [
      'A. 提高频率，因为夜间电离层“更通透”',
      'B. 降低频率，因为夜间 F2 层变薄导致 MUF 下降，同时 D 层消失使 LUF 也下降',
      'C. 保持不变即可全年全天畅通',
    ],
    answer: 'B',
    misconceptionId: 'M6',
    feedback: {
      A: '夜间“更好”是指 D 层吸收消失，但 F2 层镜子变薄了，高频反而会穿透（参见 M6）。',
      B: '正确！白天窗口高（如 7–24 MHz 用 18 MHz），夜间窗口整体下移（如 0–11.5 MHz 换用 7 MHz）。',
      C: '白天 18 MHz 到了午夜远高于 11.5 MHz 的 MUF，会彻底断链。',
    },
    explanation: '昼夜选频基本原则：日间适当提高频率以减弱 D 层吸收，夜间降低频率以防止电波穿透 F2 层。',
  },

  {
    id: 'MC-18', section: '11.3', lo: 'LO3', kind: 'mcq',
    prompt: '平面分层，垂直临频 7 MHz。将 12 MHz 射线的地面仰角从 30° 提到 45°，结果怎样？',
    options: ['A. 两次都折返', 'B. 两次都穿透', 'C. 先折返，后穿透'],
    answer: 'C',
    feedback: {
      A: '把 45° 代入转向条件。需要遇到约 8.49 MHz，剖面的峰值够吗？',
      B: '直接用 12 和 7 比较，只适用于垂直方向。看波矢图中的水平分量。',
      C: '两次需要的局部等离子体频率分别是 6 和 8.49 MHz，只有第一次能达到。',
    },
    explanation: '发射频率没变。仰角增大，初始竖直分量增大，需要更高的电子密度才能把它减到零。',
  },

  // §11.4 (MC-12 ~ MC-13)
  {
    id: 'MC-12',
    section: '11.4',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '某卫星链路在 435 MHz 处法拉第旋转角为 143.2°。保持路径与 TEC 不变，改用 1305 MHz（3 倍频）时旋转角约为多少度？',
    answer: 15.9,
    tolerance: 0.5,
    unit: '°',
    explanation: 'Ω ∝ 1/f²，频率提高到 3 倍，旋转角降为 143.2° / 9 = 15.91°。',
  },
  {
    id: 'MC-13',
    section: '11.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '对 VHF/UHF 卫星下行链路，消除法拉第旋转极化失配最直接的工程办法是什么？',
    options: [
      'A. 把发射机功率提高 10 dB',
      'B. 收发均采用同旋向圆极化天线',
      'C. 改用更长的半波偶极子天线',
    ],
    answer: 'B',
    misconceptionId: 'M7',
    feedback: {
      A: '当旋转恰好撞上 90° 正交点时，理论失配无穷大，加功率救不回来。',
      B: '正确！圆极化波是电离层的本征模式，穿过后旋向不变，同旋向接收 PLF 恒为 1（0 dB 失配，参见 M7）。',
      C: '偶极子仍是线极化，依然会随 TEC 变化遭遇极化衰落。',
    },
    explanation: '圆极化是准纵向磁离子介质的本征极化，穿过电离层只多一个全局相位，不产生极化失配。',
  },

  // §11.5–11.6 (MC-14 ~ MC-16)
  {
    id: 'MC-14',
    section: '11.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '电离层使卫星导航（GNSS）的伪距（测距码）和载波相位距离分别如何变化？',
    options: [
      'A. 两者都偏长相同距离',
      'B. 两者都偏短相同距离',
      'C. 伪距偏长（群时延），载波相位距离偏短（相位超前），大小相等',
    ],
    answer: 'C',
    misconceptionId: 'M8',
    feedback: {
      A: '只有测距码走群速变慢而偏长；载波相位走相速大于 c 反而“超前”。',
      B: '伪距绝不会偏短——能量和测距码跑不过光速 c（参见 M8）。',
      C: '正确！Δρ_码 = +40.31 TEC/f²，Δρ_相 = −40.31 TEC/f²，即著名的“码相分歧”。',
    },
    explanation: '群速 v_g < c 让码迟到（伪距偏长），相速 v_p > c 让载波相位超前（相位距离偏短），等大反向。',
  },
  {
    id: 'MC-15',
    section: '11.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '使用 GPS L1/L2 双频无电离层组合消去一阶电离层延迟的主要工程代价是什么？',
    options: [
      'A. 会引入更大的电离层二阶误差',
      'B. 两路独立等方差码噪声的标准差被放大约 2.98 倍',
      'C. 无法再用于反演 TEC',
    ],
    answer: 'B',
    misconceptionId: 'M9',
    feedback: {
      A: '组合反而大幅消去了米级一阶误差，二阶残留仅厘米级。',
      B: '正确！√(2.546² + 1.546²) = 2.978 ≈ 3 倍（参见 M9）。',
      C: '恰恰相反，两频伪距之差 ρ₂ − ρ₁ 直接就能反演 TEC（9.52 TECU/m）。',
    },
    explanation: 'ρ_IF = 2.546 ρ₁ − 1.546 ρ₂ 系数绝对值均大于 1，独立噪声方差叠加使标准差放大 2.98 倍。',
  },
  {
    id: 'MC-19', section: '11.5', lo: 'LO6', kind: 'mcq',
    prompt: '单层、太阳直射。峰值密度减半，标高加倍，峰高不变。天顶 L1 的一阶码延迟与垂直临界频率如何变化？',
    options: ['A. 两者都减半', 'B. 码延迟近似不变，临频降至约 71%', 'C. 码延迟加倍，临频不变'],
    answer: 'B',
    feedback: {
      A: '只考虑了峰值。把曲线拉宽后，阴影面积会怎样？',
      B: '电子柱含量正比于峰值密度乘标高。两项抵消，峰值频率却按密度的平方根下降。',
      C: '这是只把标高加倍时的结果。回到 S1 再把峰值密度减半。',
    },
    explanation: '试用 S1 对比 10¹² m⁻³、25 km 与 5×10¹¹ m⁻³、50 km 两组参数，保持卫星在天顶。',
  },
  {
    id: 'MC-16',
    section: '11.6',
    lo: 'LO7',
    kind: 'multiselect',
    prompt: '关于电离层闪烁（Scintillation），以下哪些说法是正确的？',
    options: [
      'A. 由电离层中尺度从米到千米的电子密度不规则体散射/衍射引起',
      'B. 赤道两侧（日落后）与高纬极区最为严重',
      'C. 随工作频率升高而减弱（幅度闪烁大致按 f^{−1.5} 下降）',
      'D. 使用双频无电离层组合可以彻底消除闪烁造成的接收机失锁',
    ],
    multiAnswers: ['A', 'B', 'C'],
    explanation: 'A、B、C 全部正确；D 错误——剧烈幅相抖动会导致载波跟踪环失锁，双频组合对此无能为力。',
  },
];

// ============================================================
// SRS Flashcards SRS-01 ~ SRS-10 (Spec §11.2)
// ============================================================
export interface Ch11SrsCard {
  id: string;
  conceptId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH11_SRS_CARDS: Ch11SrsCard[] = [
  {
    id: 'SRS-01',
    conceptId: 'c.layers',
    front: '电离层四层（D / E / F1 / F2）的高度范围与昼夜特点？',
    back: 'D 层 60–90 km（白天吸收、夜消失）；E 层 90–140 km（夜大减）；F1 层 140–210 km（白天、夜并入 F2）；F2 层 210–500 km（昼夜都在、主反射层）。',
  },
  {
    id: 'SRS-02',
    conceptId: 'c.chapman',
    front: '查普曼层峰值密度、临界频率与峰高如何随太阳天顶角 χ 变化？',
    back: 'N_峰 = N_m √(cos χ)；临界频率 f_o ∝ (cos χ)^{1/4}；峰高抬升 H ln(sec χ)。正午 χ=0 时 VTEC = √(2πe) N_m H = 4.13 N_m H。',
  },
  {
    id: 'SRS-03',
    conceptId: 'c.plasma',
    front: '等离子体频率 f_p 与无碰撞折射率 n 的公式？',
    back: 'f_p = 8.98 √N_e Hz（f_p² = 80.62 N_e）；n = √(1 − f_p²/f²) = √(1 − X)。N_e = 10¹² m⁻³ 对应 8.98 MHz。',
  },
  {
    id: 'SRS-04',
    conceptId: 'c.vpvg',
    front: '冷等离子体中的相速 v_p、群速 v_g 及二者守恒关系？',
    back: 'v_p = c / n > c，v_g = c · n < c，恒满足 v_p · v_g = c²；信息与能量按群速传播，不违反相对论。',
    contrastPair: ['相速 v_p = c/n > c（相位面）', '群速 v_g = c·n < c（能量与信息）'],
  },
  {
    id: 'SRS-05',
    conceptId: 'c.secant',
    front: '斜入射正割定律、MUF 与 FOT 公式？',
    back: 'f_斜 = f_垂 sec φ₀；MUF = f_oF_2 sec φ₀（h′=300 km、2000 km 处 sec φ₀ = 2.82）；工程取 FOT = 0.85 MUF。',
  },
  {
    id: 'SRS-06',
    conceptId: 'c.skip',
    front: '寂静区（Skip Zone）何时出现？跳距随频率如何变？',
    back: '当 f > f_oF_2 时陡角射线穿透，地面形成跳距以内的寂静区；频率越高，跳距越大（单层剖面 10/15/20 MHz → 443/1087/1686 km）。',
  },
  {
    id: 'SRS-07',
    conceptId: 'c.luf',
    front: '短波可用频率窗口的上沿与下沿分别由什么决定？',
    back: '上沿 MUF 由 F 层峰值电子密度与几何决定；下沿 LUF 由白天 D 层碰撞吸收决定（∝ 1/f²，夜间 D 层消失 LUF 趋近零）。',
  },
  {
    id: 'SRS-08',
    conceptId: 'c.faraday',
    front: '法拉第旋转角公式与最直接的工程对策？',
    back: 'Ω = 2.365×10⁴ B_L TEC / f²（SI，rad）；137 MHz 转 4 圈、1575 MHz 仅 10.9°。对策：收发采用同旋向圆极化（PLF = 1）。',
  },
  {
    id: 'SRS-09',
    conceptId: 'c.groupdelay',
    front: '电离层一阶测距误差公式及码相符号差异？',
    back: 'Δρ = 40.31 TEC / f²（米）；L1 上 1 TECU = 0.162 m（50 TECU = 8.12 m）。测距码为正（偏长），载波相位为负（偏短）。',
  },
  {
    id: 'SRS-10',
    conceptId: 'c.ifcombo',
    front: '双频无电离层组合公式、L1/L2 系数与代价？',
    back: 'ρ_IF = (f₁²ρ₁ − f₂²ρ₂)/(f₁² − f₂²) = 2.546 ρ₁ − 1.546 ρ₂；精确消去一阶项，代价是测量噪声放大 2.98 倍。',
  },
];

// ============================================================
// Approximation Ledger A1–A8 (Spec §7.7)
// ============================================================
export const CH11_APPROX_LEDGER = [
  { id: 'A1', source: 'D1-s4', drop: '扩散、输运、多种离子成分', condition: 'E、F1 层符合较好；F2 层夜间靠扩散保持', meter: 'S1 “F2 夜间保持”开关' },
  { id: 'A2', source: 'D2-s5', drop: '电子碰撞（吸收）与地磁场（双折射）', condition: '冷、无碰撞、无磁场等离子体', meter: 'S2 “地磁场 O/X”开关' },
  { id: 'A3', source: 'D3-s1', drop: '层内的地球曲率', condition: '层厚 ≪ 地球半径；计算引擎采用精确球面布格定律', meter: 'S3 核验卡：平面斯涅尔 vs 布格定律' },
  { id: 'A4', source: 'D3-s4', drop: '反射高度随频率、仰角的变化', condition: '固定虚高薄层；厚层中真实 MUF 偏低', meter: 'S3 核验卡：镜面模型 vs RK4 射线追踪' },
  { id: 'A5', source: 'D4-s2', drop: '折射率偏离 1 的修正（偏移吸收）', condition: 'X ≪ 1，即 D 层内对短波成立', meter: 'S4 读数旁“非偏移吸收”角标' },
  { id: 'A6', source: 'D4-s5', drop: '季节、太阳活动、突发骚扰 (SID)', condition: '教学模型（实际预报用 ITU-R P.533）', meter: 'S4 的 A₀ 滑块与“教学模型”角标' },
  { id: 'A7', source: 'D5-s2', drop: '地磁场横向分量的二阶效应', condition: '准纵向传播且 f ≫ f_H', meter: 'S5：θ_B > 80° 时读数灰显并提示' },
  { id: 'A8', source: 'D6-s1', drop: '1/f³、1/f⁴ 高阶项与射线弯曲', condition: 'f ≳ 1 GHz（残差厘米量级）', meter: 'S6 “高阶项”提示条' },
] as const;

// ============================================================
// Knowledge Graph (29 Nodes, 35 Edges — Verbatim Spec §6.1–6.2)
// ============================================================
export interface Ch11KgNode {
  id: string;
  label: string;
  type: 'external' | 'theorem' | 'concept' | 'method' | 'engineering' | 'application';
  lane: Ch11LaneId;
  section?: string;
  derivation?: string;
  sandbox?: string;
  ref?: string;
  col: number;
  row: number;
}

export interface Ch11KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'analogy' | 'applies' | 'tradeoff' | 'forward';
  note?: string;
}

export const CH11_KG_NODES: Ch11KgNode[] = [
  // External prerequisites (7)
  { id: 'ext.ch10.refractivity', label: '折射率与射线弯曲', type: 'external', ref: 'ch10.c.refractivity', lane: 'mirror', col: 1, row: 0 },
  { id: 'ext.ch04.height', label: '天线架高与仰角波瓣', type: 'external', ref: 'ch04.c.height', lane: 'hop', col: 2, row: 0 },
  { id: 'ext.ch09.groundwave', label: '地表面波', type: 'external', ref: 'ch09.c.groundwave', lane: 'hop', col: 3, row: 0 },
  { id: 'ext.ch03.polellipse', label: '极化与圆极化分解', type: 'external', ref: 'ch03.c.polellipse', lane: 'through', col: 4, row: 0 },
  { id: 'ext.ch03.plf', label: '极化失配', type: 'external', ref: 'ch03.c.plf', lane: 'through', col: 5, row: 0 },
  { id: 'ext.ch10.xpd', label: '雨致去极化', type: 'external', ref: 'ch10.c.xpd', lane: 'through', col: 5, row: 2 },
  { id: 'ext.ch10.satlink', label: '星地链路预算', type: 'external', ref: 'ch10.c.satlink', lane: 'through', col: 5, row: 4 },

  // Lane 1: Mirror (7)
  { id: 'c.layers', label: '电离层分层（D/E/F1/F2）', type: 'concept', section: '11.1', sandbox: 'S1', lane: 'mirror', col: 0, row: 1 },
  { id: 'c.chapman', label: '查普曼层', type: 'theorem', section: '11.1', derivation: 'D1', sandbox: 'S1', lane: 'mirror', col: 0, row: 2 },
  { id: 'c.variation', label: '昼夜、季节与太阳活动周期', type: 'concept', section: '11.1', sandbox: 'S1', lane: 'mirror', col: 0, row: 3 },
  { id: 'c.plasma', label: '等离子体频率与折射率', type: 'theorem', section: '11.2', derivation: 'D2', sandbox: 'S2', lane: 'mirror', col: 1, row: 1 },
  { id: 'c.vpvg', label: '相速、群速与色散', type: 'concept', section: '11.2', derivation: 'D2', sandbox: 'S2', lane: 'mirror', col: 1, row: 2 },
  { id: 'c.critical', label: '临界频率与垂直探测', type: 'theorem', section: '11.2', derivation: 'D2', sandbox: 'S2', lane: 'mirror', col: 1, row: 3 },
  { id: 'c.ionogram', label: '虚高与电离图', type: 'method', section: '11.2', sandbox: 'S2', lane: 'mirror', col: 1, row: 4 },

  // Lane 2: Hop (6)
  { id: 'c.secant', label: '正割定律', type: 'theorem', section: '11.3', derivation: 'D3', sandbox: 'S3', lane: 'hop', col: 2, row: 1 },
  { id: 'c.muf', label: '最高可用频率 MUF 与 FOT', type: 'engineering', section: '11.3', derivation: 'D3', sandbox: 'S4', lane: 'hop', col: 2, row: 2 },
  { id: 'c.skip', label: '跳距与寂静区', type: 'concept', section: '11.3', derivation: 'D3', sandbox: 'S3', lane: 'hop', col: 2, row: 3 },
  { id: 'c.multihop', label: '多跳与高/低射线', type: 'concept', section: '11.3', sandbox: 'S3', lane: 'hop', col: 2, row: 4 },
  { id: 'c.absorption', label: 'D 层吸收（∝1/f²）', type: 'theorem', section: '11.3', derivation: 'D4', sandbox: 'S4', lane: 'hop', col: 3, row: 2 },
  { id: 'c.luf', label: '最低可用频率 LUF 与频率窗口', type: 'engineering', section: '11.3', derivation: 'D4', sandbox: 'S4', lane: 'hop', col: 3, row: 3 },

  // Lane 3: Through (6)
  { id: 'c.magnetoionic', label: '地磁场与双折射（O/X 波）', type: 'concept', section: '11.4', derivation: 'D5', sandbox: 'S5', lane: 'through', col: 4, row: 1 },
  { id: 'c.faraday', label: '法拉第旋转', type: 'theorem', section: '11.4', derivation: 'D5', sandbox: 'S5', lane: 'through', col: 4, row: 2 },
  { id: 'c.tec', label: '总电子含量 TEC', type: 'concept', section: '11.5', derivation: 'D6', sandbox: 'S6', lane: 'through', col: 4, row: 3 },
  { id: 'c.groupdelay', label: '群时延与相位超前', type: 'theorem', section: '11.5', derivation: 'D6', sandbox: 'S6', lane: 'through', col: 4, row: 4 },
  { id: 'c.ifcombo', label: '双频无电离层组合', type: 'method', section: '11.5', derivation: 'D6', sandbox: 'S6', lane: 'through', col: 4, row: 5 },
  { id: 'c.scint', label: '电离层闪烁', type: 'concept', section: '11.6', sandbox: 'S7', lane: 'through', col: 5, row: 5 },

  // Forward links (3)
  { id: 'fwd.ch12.doppler', label: '多普勒扩展与相干时间', type: 'application', ref: 'ch12.c.doppler', lane: 'mirror', col: 0, row: 6 },
  { id: 'fwd.ch12.e2e', label: '端到端系统设计', type: 'application', ref: 'ch12.c.e2e', lane: 'hop', col: 2, row: 6 },
  { id: 'fwd.ch12.fading', label: '多径与衰落的统计描述', type: 'application', ref: 'ch12.c.rayleigh', lane: 'through', col: 4, row: 6 },
];

export const CH11_KG_EDGES: Ch11KgEdge[] = [
  { from: 'c.layers', to: 'c.chapman', type: 'explains' },
  { from: 'c.chapman', to: 'c.variation', type: 'derives', note: '峰值 ∝ √cos χ' },
  { from: 'c.layers', to: 'c.plasma', type: 'explains', note: '有多少电子 → 多高的 f_p' },
  { from: 'ext.ch10.refractivity', to: 'c.plasma', type: 'analogy', note: '同是折射率，这次小于 1' },
  { from: 'c.plasma', to: 'c.vpvg', type: 'derives' },
  { from: 'c.plasma', to: 'c.critical', type: 'derives' },
  { from: 'c.vpvg', to: 'c.ionogram', type: 'explains', note: '群速变慢 → 虚高大于真高' },
  { from: 'c.critical', to: 'c.ionogram', type: 'derives' },
  { from: 'ext.ch10.refractivity', to: 'c.secant', type: 'prereq', note: '分层介质的斯涅尔定律' },
  { from: 'c.critical', to: 'c.secant', type: 'derives' },
  { from: 'c.secant', to: 'c.muf', type: 'derives' },
  { from: 'c.secant', to: 'c.skip', type: 'derives' },
  { from: 'c.skip', to: 'c.multihop', type: 'explains' },
  { from: 'ext.ch04.height', to: 'c.muf', type: 'applies', note: '低仰角需要高架天线' },
  { from: 'c.plasma', to: 'c.absorption', type: 'derives', note: '加入碰撞' },
  { from: 'c.variation', to: 'c.absorption', type: 'explains', note: 'D 层只在白天' },
  { from: 'c.absorption', to: 'c.luf', type: 'derives' },
  { from: 'c.muf', to: 'c.luf', type: 'tradeoff', note: '窗口的上沿与下沿' },
  { from: 'ext.ch09.groundwave', to: 'c.luf', type: 'analogy', note: '中波：白天地波，夜间天波' },
  { from: 'c.plasma', to: 'c.magnetoionic', type: 'derives', note: '加入地磁场' },
  { from: 'ext.ch03.polellipse', to: 'c.faraday', type: 'prereq' },
  { from: 'c.magnetoionic', to: 'c.faraday', type: 'derives' },
  { from: 'ext.ch03.plf', to: 'c.faraday', type: 'applies' },
  { from: 'ext.ch10.xpd', to: 'c.faraday', type: 'analogy', note: '两种去极化，频率依赖相反' },
  { from: 'c.chapman', to: 'c.tec', type: 'derives' },
  { from: 'c.faraday', to: 'c.tec', type: 'explains', note: 'Ω ∝ TEC' },
  { from: 'c.vpvg', to: 'c.groupdelay', type: 'derives' },
  { from: 'c.tec', to: 'c.groupdelay', type: 'derives' },
  { from: 'c.groupdelay', to: 'c.ifcombo', type: 'derives' },
  { from: 'ext.ch10.satlink', to: 'c.groupdelay', type: 'applies' },
  { from: 'c.layers', to: 'c.scint', type: 'explains', note: '不规则体' },
  { from: 'c.scint', to: 'fwd.ch12.fading', type: 'forward' },
  { from: 'c.multihop', to: 'fwd.ch12.fading', type: 'forward', note: '多条天波路径 → 衰落' },
  { from: 'c.variation', to: 'fwd.ch12.doppler', type: 'forward' },
  { from: 'c.muf', to: 'fwd.ch12.e2e', type: 'forward' },
];

// ============================================================
// Workshop Official Cases W1–W3 (Spec §10.7.3)
// ============================================================
export interface Ch11WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  tag: string;
  mode: 'reflect' | 'through';
  brief: string;
  distanceKm: number;
  dayFreqMhz: number;
  nightFreqMhz: number;
  satFreqMhz: number;
  elevDeg: number;
  tecTecu: number;
  bLMicroT: number;
  txPol: 'linear' | 'rhcp';
  rxPol: 'linear' | 'rhcp';
  ionoAssumptionSource: string;
  antennaNote: string;
  fallbackPlan: string;
  referenceSummary: string;
}

export const CH11_WORKSHOP_CASES: Ch11WorkshopCase[] = [
  {
    id: 'W1',
    title: 'W1 · 2000 km 短波点对点链路',
    tag: '贯穿链路 · 反射型',
    mode: 'reflect',
    brief: '全天 24 小时保持 2000 km 联络；可用频点 5、7、10、14、18、21 MHz；采用水平半波振子天线。',
    distanceKm: 2000,
    dayFreqMhz: 18,
    nightFreqMhz: 7,
    satFreqMhz: 435,
    elevDeg: 11.8,
    tecTecu: 21,
    bLMicroT: 40,
    txPol: 'linear',
    rxPol: 'linear',
    ionoAssumptionSource: '教学示意昼夜模型（春秋分 30°N，fd=9 / fn=4 MHz；实际业务须查实时测高仪或 ITU-R P.533）',
    antennaNote: '发射仰角 11.8° 需水平振子架高 ~1.22λ（14 MHz 约 26 m，↩ 4.2）',
    fallbackPlan: '电离层暴导致 f_oF_2 下滑 30% 时：白天由 18 MHz 退至 14/10 MHz，夜间由 7 MHz 退至 5 MHz',
    referenceSummary:
      '镜面模型（h′=300 km）：sec φ₀ = 2.816，仰角 11.8°。示意昼夜模型 12/18/0/5 时 MUF = 24.0 / 20.4 / 11.5 / 12.1 MHz，推荐 18 / 14 / 7 / 10 MHz；正午 LUF 7.3 MHz。核验：f_oF_2 = 8.98 MHz 下 RK4 射线追踪 MUF 仅 22.3 MHz（镜面 25.3）——切忌贴着 MUF 用。',
  },
  {
    id: 'W2',
    title: 'W2 · 300 km 内山区应急通信（NVIS）',
    tag: '近垂直入射 · 无寂静区',
    mode: 'reflect',
    brief: '山区地形，地波与视距均不可用；要求 0–300 km 全区域无寂静区连续覆盖。',
    distanceKm: 300,
    dayFreqMhz: 6,
    nightFreqMhz: 3,
    satFreqMhz: 435,
    elevDeg: 62.2,
    tecTecu: 21,
    bLMicroT: 40,
    txPol: 'linear',
    rxPol: 'linear',
    ionoAssumptionSource: '教学示意昼夜模型假设值（白天 f_oF_2≈8.5 MHz，夜间 ≈4.0 MHz；实际须查本地垂测站）',
    antennaNote: '低架水平半波振子（0.10–0.25λ），主瓣朝天 60°–90° 仰角——与 W1 高架完全相反（↩ 4.2）',
    fallbackPlan: '白天若 D 层骚扰吸收加重则切至 7 MHz；凌晨 f_oF_2 跌破 3.5 MHz 时降到 2.5 MHz 频点',
    referenceSummary:
      '无寂静区覆盖的必要条件为 f < f_oF_2（300 km 处 sec φ₀ 仅 1.117）。白天选 5–7 MHz（正午 χ=30° 垂直吸收 5 MHz 约 9.4 dB、7 MHz 约 5.5 dB）；夜间必须降到 2–3.5 MHz。天线低架 0.1–0.25λ 使波束直指天顶。',
  },
  {
    id: 'W3',
    title: 'W3 · 435 MHz 立方星下行 + 星载导航',
    tag: '穿透型 · 极化与双频',
    mode: 'through',
    brief: '435 MHz 低轨立方星发射线极化，要求地面站稳定接收；同时评估 30° 仰角下星载 GNSS 导航误差。',
    distanceKm: 550,
    dayFreqMhz: 18,
    nightFreqMhz: 7,
    satFreqMhz: 435,
    elevDeg: 30,
    tecTecu: 50,
    bLMicroT: 40,
    txPol: 'linear',
    rxPol: 'rhcp',
    ionoAssumptionSource: '中低纬白天高值假设 VTEC = 50 TECU、B_L = 40 μT（实际须参照 IRI / IGS 全球电离层图）',
    antennaNote: '地面站改用圆极化八木/螺旋（理想线发圆收失配约 3.0 dB，不随极化轴转动而改变）；若星上也改同旋向圆极化则 0 dB',
    fallbackPlan: '用双频组合减小一阶码偏差。遇到强闪烁还需监测跟踪质量、剔除失锁观测并准备重捕获',
    referenceSummary:
      '435 MHz 在 TEC 10→50 TECU 间旋转 28.6°→143.2°，在 31 TECU（90°）附近线极化完全失配；改用圆极化接收恒为 3.0 dB。线极化失配 ≤ 0.5 dB 需最低 1186 MHz。地面接收 L1 时，仰角 30°、VTEC 为 50 TECU 的 350 km 薄壳估计约为 14.2 m。星载接收机仅穿过轨道上方的电子柱，须按实际高度分段积分。',
  },
];
