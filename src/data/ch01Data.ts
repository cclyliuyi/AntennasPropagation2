import { openingTitles } from './openingTitles.ts';

export type MainlineKey = 'scale' | 'escape' | 'ledger';

export interface SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: MainlineKey;
  duration: string;
}

export const CH01_SECTIONS: SectionMeta[] = [
  { id: 's1-0', num: '1.0', shortTitle: '开篇：从电子振荡到电磁辐射', title: '开篇：从电子振荡到电磁辐射', duration: '约 2 分钟' },
  { id: 's1-1', num: '1.1', shortTitle: '频谱、波长与电尺寸', title: '频谱、波长与电尺寸', mainline: 'scale', duration: '约 5 分钟' },
  { id: 's1-2', num: '1.2', shortTitle: openingTitles['1.2'], title: openingTitles['1.2'], mainline: 'escape', duration: '约 5 分钟' },
  { id: 's1-3', num: '1.3', shortTitle: openingTitles['1.3'], title: openingTitles['1.3'], mainline: 'escape', duration: '约 6 分钟' },
  { id: 's1-4', num: '1.4', shortTitle: openingTitles['1.4'], title: openingTitles['1.4'], mainline: 'escape', duration: '约 4 分钟' },
  { id: 's1-5', num: '1.5', shortTitle: openingTitles['1.5'], title: openingTitles['1.5'], mainline: 'ledger', duration: '约 5 分钟' },
  { id: 's1-6', num: '1.6', shortTitle: '从发射端到接收端的能量传递', title: '从发射端到接收端的能量传递', mainline: 'ledger', duration: '约 4 分钟' },
  { id: 's1-7', num: '1.7', shortTitle: '工程选频与尺度综合设计实验', title: '工程选频与尺度综合设计实验', mainline: 'scale', duration: '15–25 分钟' },
  { id: 's1-8', num: '1.8', shortTitle: '从太赫兹到太空太阳能输电', title: '从太赫兹到太空太阳能输电', duration: '约 3 分钟' },
  { id: 's1-9', num: '1.9', shortTitle: '本章回顾与全书地图', title: '本章回顾与全书地图', duration: '约 3 分钟' },
];

export interface DerivationCheckpoint {
  type: 'mcq' | 'numeric';
  prompt: string;
  options?: string[];
  answer: string | number;
  tolerance?: number;
  feedback: Record<string, string>;
}

export interface DerivationStep {
  id: string;
  depth: 'core' | 'detail';
  tex: string;
  narration: string;
  why?: string;
  approx?: { id: string; drop: string; condition: string; meter: string };
  extraApprox?: Array<{ id: string; drop: string; condition: string; meter: string }>;
  checkpoint?: DerivationCheckpoint;
  sandboxActionLabel?: string;
  sandboxPreset?: Record<string, unknown>;
  evalKey?: string;
  curlRow?: 1 | 2 | 3;
}

export interface DerivationSpec {
  id: string;
  title: string;
  gist: string;
  section: string;
  sandbox: string;
  lo: string;
  steps: DerivationStep[];
  recap: string[];
}

export const DERIVATIONS: Record<DerivationSpec['id'], DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '一把尺子：波长与电尺寸',
    gist: '用波长量结构，才知道该用电路还是用电磁场。',
    section: '1.1',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{lam}{\\lambda_0}=\\frac{c}{\\T{geom}{f}},\\qquad c=299\\,792\\,458\\ \\mathrm{m/s}',
        narration: '波在一个周期 1/f 内前进的距离就是波长。频率越高，步子越小。',
        sandboxActionLabel: '同步到 S1：2.45 GHz 真空',
        sandboxPreset: { freqHz: 2.45e9, mediumOn: false },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'v=\\frac{c}{\\sqrt{\\T{amp}{\\varepsilon_r}}}\\quad\\Longrightarrow\\quad \\boxed{\\T{lam}{\\lambda_d}=\\frac{\\lambda_0}{\\sqrt{\\T{amp}{\\varepsilon_r}}}}',
        narration: '进入介质，波跑得慢了，频率却不变——于是每一步被压短了 √εr 倍。',
        sandboxActionLabel: '同步到 S1：打开 FR-4 (εr = 4.4)',
        sandboxPreset: { freqHz: 2.45e9, mediumOn: true, epsR: 4.4 },
        checkpoint: {
          type: 'mcq',
          prompt: '2.45 GHz 的波从空气进入 εr = 4 的介质。下列哪一项不变？',
          options: ['A. 波长', 'B. 传播速度', 'C. 频率', 'D. 三者都变'],
          answer: 'C',
          feedback: {
            A: '波长缩短为原来的一半（1/√4）。',
            B: '传播速度降为 c/2。',
            C: '正确！边界两侧的场必须每时每刻对得上，所以两侧的振荡节拍（频率）必须一致。',
            D: '边界两侧的场必须每时每刻对得上，所以两侧的振荡节拍（频率）必须一致。',
          },
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{phase}{\\Delta\\phi}=k\\,\\T{geom}{\\ell}=2\\pi\\,\\frac{\\T{geom}{\\ell}}{\\T{lam}{\\lambda}}',
        narration: '一段长 ℓ 的导线，两端“听到”的波相差 2π·ℓ/λ 的相位。ℓ/λ 就是它的电尺寸。',
        sandboxActionLabel: '同步到 S1：叠加结构 ℓ = 0.5λ',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.5 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{\\T{geom}{\\ell}}{\\T{lam}{\\lambda}}<0.1\\ \\Longrightarrow\\ \\T{phase}{\\Delta\\phi}<36^\\circ\\ \\Longrightarrow\\ \\text{整段导线近似“同时”涨落（集总）}',
        narration: '电尺寸很小时，导线上处处同相，基尔霍夫定律够用；一旦 ℓ 与 λ 可比，必须用场来描述。',
        approx: { id: 'A1', drop: '导线上的相位差 kℓ', condition: 'ℓ/λ < 0.1（精密场合取 0.05）', meter: 'S1' },
        sandboxActionLabel: '同步到 S1：集总区 ℓ = 0.05λ',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.05 },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{要辐射得好：}\\ \\T{geom}{\\ell}\\sim\\frac{\\T{lam}{\\lambda}}{4}\\ \\text{到}\\ \\frac{\\T{lam}{\\lambda}}{2}',
        narration: '反过来，天线恰恰需要“明显的相位差”——所以它的尺寸注定与波长同量级。这回答了开篇的问题。',
        sandboxActionLabel: '同步到 S1：谐振尺度 ℓ = 0.25λ',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.25 },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\begin{array}{l|cccccc} f & 1\\,\\mathrm{MHz} & 100\\,\\mathrm{MHz} & 900\\,\\mathrm{MHz} & 2.45\\,\\mathrm{GHz} & 28\\,\\mathrm{GHz} & 300\\,\\mathrm{GHz}\\\\\\hline \\lambda_0 & 299.8\\,\\mathrm m & 2.998\\,\\mathrm m & 33.31\\,\\mathrm{cm} & 12.24\\,\\mathrm{cm} & 10.71\\,\\mathrm{mm} & 0.999\\,\\mathrm{mm}\\\\ \\lambda_0/4 & 74.95\\,\\mathrm m & 74.95\\,\\mathrm{cm} & 8.33\\,\\mathrm{cm} & 3.06\\,\\mathrm{cm} & 2.68\\,\\mathrm{mm} & 0.25\\,\\mathrm{mm} \\end{array}',
        narration: '把这张表记在手上：300 除以兆赫数，就是米。',
        why: '工程常用近似式 λ[m] ≈ 300 / f[MHz]，由 c = 299 792 458 m/s 舍入得到，相对误差仅 0.07%。',
      },
    ],
    recap: [
      '频率进介质不变，波长与波速同缩 √εr 倍。',
      'ℓ/λ < 0.1 可用集总电路近似；天线则必须做到 λ/4 ~ λ/2 同量级。',
    ],
  },

  D2: {
    id: 'D2',
    title: '抵消，以及抵消的失败',
    gist: '平衡双线的反向电流会使远场近乎相消。把双线张开，观察不同方向上场的叠加。',
    section: '1.2',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{导线 1：}+\\T{current}{I}\\ \\text{位于}\\ z=+\\tfrac{\\T{geom}{s}}{2},\\qquad \\text{导线 2：}-\\T{current}{I}\\ \\text{位于}\\ z=-\\tfrac{\\T{geom}{s}}{2}',
        narration: '两根平行导线相距 s，电流等大反向。我们站在很远的地方，沿与 z 轴成 ξ 角的方向看过去。',
        sandboxActionLabel: '同步到 S2：并拢态 γ = 0°, s = 0.01λ',
        sandboxPreset: { gamma: 0, s: 0.01 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\T{efield}{E}\\ \\propto\\ \\T{current}{I}\\,e^{\\,jk\\frac{\\T{geom}{s}}{2}\\cos\\xi}-\\T{current}{I}\\,e^{-jk\\frac{\\T{geom}{s}}{2}\\cos\\xi}=2j\\T{current}{I}\\,\\sin\\!\\Big(\\frac{k\\T{geom}{s}}{2}\\cos\\xi\\Big)',
        narration: '两根线到观察点的路程相差 s·cosξ。两路场一正一负，差的只是这点路程带来的相位。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{geom}{s}\\ll\\lambda:\\qquad |\\T{efield}{E}|\\ \\propto\\ \\T{current}{I}\\cdot\\T{small}{k s}=\\T{current}{I}\\cdot 2\\pi\\frac{\\T{geom}{s}}{\\lambda}',
        narration: '沿间距方向观察（ξ = 0），残余场幅与单线场幅之比近似为 ks。其他方向还要计入 cos ξ。',
        approx: { id: 'A2', drop: 'sin(x) ≈ x 的高阶项', condition: 's/λ < 0.1（误差 < 1.7%）', meter: 'S2' },
        checkpoint: {
          type: 'mcq',
          prompt: 's ≪ λ 时，把间距 s 加倍，漏出去的辐射功率变为原来的几倍？',
          options: ['A. 2 倍', 'B. 4 倍', 'C. 不变', 'D. 1/2'],
          answer: 'B',
          feedback: {
            A: '场强加倍，而辐射功率正比于场强的平方。',
            B: '正确！残余场强 ∝ s，功率 ∝ |E|² ∝ s²，所以漏出的辐射功率变为 4 倍（+6 dB）。',
            C: '抵消的残余正比于间距 s。',
            D: '间距变大只会让抵消变差，辐射功率增大。',
          },
        },
      },
      {
        id: 's4',
        depth: 'detail',
        tex: 's=0.01\\lambda:\\quad 2\\sin(\\pi\\cdot0.01)=0.0628\\ \\Rightarrow\\ 20\\log_{10}0.0628=-24.0\\ \\mathrm{dB}\\ (\\text{相对单根导线})',
        narration: '沿 z 轴观察，间距为百分之一波长时，场幅约为单线的 6.28%，该方向上的辐射强度不到单线的千分之四。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{张开}\\ \\T{geom}{\\gamma}=180^\\circ:\\qquad \\text{上臂}\\ +\\T{current}{I}\\hat{\\mathbf z},\\quad\\text{下臂}\\ +\\T{current}{I}\\hat{\\mathbf z}',
        narration: '把两臂掰直。沿导线看，电流仍是“一进一出”；但在空间里，两臂的电流箭头指向了同一个方向——抵消变成了相加。',
        sandboxActionLabel: '同步到 S2：张开成 180° 半波振子',
        sandboxPreset: { gamma: 180, armLambda: 0.25 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\T{beam}{P_{\\mathrm{rad}}}=\\tfrac12|\\T{current}{I}|^2\\,\\T{rr}{R_{\\mathrm{rad}}}',
        narration: '从馈源端口看，向外辐射的功率可等效为被一只电阻吸收；该等效“电阻”并不产生焦耳热，而是表征向远场空间辐射的能量。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\begin{array}{c|ccccccc} \\gamma & 0^\\circ & 30^\\circ & 60^\\circ & 90^\\circ & 120^\\circ & 150^\\circ & 180^\\circ\\\\\\hline R_{\\mathrm{rad}}/\\Omega & 0 & 5.82 & 20.98 & 40.03 & 57.35 & 69.01 & 73.08 \\end{array}',
        narration: '每臂长 λ/4，按正弦电流分布由数值积分求得；严格解析推导见第 4 章。',
        why: '数值由内置双精度线天线物理内核 64×128 数值积分实时算出（采用精确 CODATA 常数 η₀ = 376.7303 Ω，因此半波振子为 73.08 Ω 而非用 120π 粗略值算出的 73.13 Ω）。',
      },
    ],
    recap: [
      '传输线不辐射靠的是几何抵消（s ≪ λ），不是屏蔽皮。',
      '两臂张开到 180° 时两臂电流在空间同向，半波振子辐射电阻达 73.08 Ω。',
    ],
  },

  D3: {
    id: 'D3',
    title: 'Thomson 的几何论证',
    gist: '光速有限迫使加速电荷的场线出现横向“扭结”——辐射场的三个基本特征直接源于几何关系。',
    section: '1.3',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 't<0:\\ \\text{静止}\\qquad 0<t<\\T{phase}{\\tau}:\\ \\text{加速度}\\ \\T{current}{a}\\qquad t>\\T{phase}{\\tau}:\\ \\text{匀速}\\ \\Delta v=\\T{current}{a}\\T{phase}{\\tau}\\ (\\ll c)',
        narration: '电荷先静止，被推了很短的一下，之后匀速前进。',
        sandboxActionLabel: '同步到 S3：猛推预设 (t = 0)',
        sandboxPreset: { preset: 'kick', vOverC: 0.3, tau: 0.5, t: 0.2 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'r>ct:\\ \\text{场线指向旧位置}\\qquad r<c(t-\\T{phase}{\\tau}):\\ \\text{场线指向新位置}',
        narration: '“被推了一下”这个消息以光速向外传。消息没到的地方，场线还以为电荷待在原地。',
        sandboxActionLabel: '同步到 S3：观察光速波前 (t = 5.5)',
        sandboxPreset: { preset: 'kick', vOverC: 0.3, tau: 0.5, t: 5.5 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{壳内外场线错开：}\\ \\T{off}{\\Delta v\\,t\\,\\sin\\theta}\\qquad\\text{壳的厚度：}\\ \\T{thick}{c\\,\\tau}',
        narration: '两段直线必须连起来（场线不会凭空断掉）。连接段横跨一层厚 cτ 的薄壳，横向错开了 Δv·t·sinθ。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{\\T{efield}{E_\\theta}}{\\T{efield}{E_r}}=\\frac{\\Delta v\\,t\\sin\\theta}{c\\,\\T{phase}{\\tau}}=\\frac{\\T{current}{a}\\,t\\sin\\theta}{c}\\ \\overset{t=r/c}{=}\\ \\frac{\\T{current}{a}\\,r\\sin\\theta}{c^{2}}',
        narration: '场线的走向就是电场的方向。连接段“横着走”与“竖着走”之比，就是横向场与径向场之比。',
        approx: { id: 'A3', drop: '相对论修正与壳厚内的弯曲', condition: 'Δv ≪ c 且 t ≫ τ', meter: 'S3' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{efield}{E_r}=\\frac{q}{4\\pi\\varepsilon_0 r^{2}}\\ \\Longrightarrow\\ \\boxed{\\T{efield}{E_\\theta}=\\frac{q\\,\\T{current}{a}\\,\\sin\\theta}{4\\pi\\varepsilon_0\\,c^{2}\\,r}}',
        narration: '径向场就是库仑场（高斯定律保证它穿过薄壳时不变）。代进去——横向场出来了：正比于加速度，按 1/r 衰减，按 sinθ 分布。',
        checkpoint: {
          type: 'mcq',
          prompt: '沿着加速度的方向（θ = 0）看过去，横向场是多少？',
          options: ['A. 最大', 'B. 零', 'C. 与 θ = 90° 相同'],
          answer: 'B',
          feedback: {
            A: '正对加速度方向时，新旧位置在视线上重合，场线没有横向错位。',
            B: '正确！sin(0°) = 0，顺着晃动方向看没有任何横向扭结——振子两端是“哑”的。',
            C: 'sinθ 在 0° 为零、在 90° 为一。',
          },
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\T{beam}{S}=\\frac{E_\\theta^{2}}{\\eta_0},\\qquad \\T{beam}{P}=\\oint S\\,r^{2}\\,d\\Omega=\\frac{q^{2}a^{2}}{16\\pi^{2}\\varepsilon_0c^{3}}\\underbrace{\\oint\\sin^{2}\\theta\\,d\\Omega}_{8\\pi/3}=\\boxed{\\frac{q^{2}a^{2}}{6\\pi\\varepsilon_0c^{3}}}',
        narration: '将瞬时能流密度在整个球面上积分，距离 r 恰好消去，即得拉莫尔（Larmor）公式：总辐射功率只取决于加速度平方，与观测距离无关。',
        why: '用到自由空间波阻抗 η₀ = 1/(ε₀c)（瞬时场无 1/2 因子），以及球面积分 ∮sin²θ dΩ = 2π∫₀^π sin³θ dθ = 8π/3。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{辐射场的三个基本特征：}\\quad \\propto \\T{current}{a}\\qquad \\propto \\frac{1}{\\T{geom}{r}}\\qquad \\propto \\sin\\theta',
        narration: '这三条规律贯穿全书：后续各章的各类天线，本质上都是通过几何结构组织大量电荷的加速运动。',
        sandboxActionLabel: '同步到 S3：简谐振荡 + 横向着色',
        sandboxPreset: { preset: 'oscillate', vOverC: 0.3, highlightTransverse: true },
      },
    ],
    recap: [
      '只有加速运动的电荷才会激发向外传播的横向场线扭折；匀速运动电荷携带径向电场随行，不产生电磁辐射。',
      '辐射场的三个基本特征：正比于加速度 a、按 1/r 衰减、按 sinθ 方向分布。',
    ],
  },

  D4: {
    id: 'D4',
    title: '麦克斯韦耦合机制',
    gist: '联立两条描述电场和磁场如何变化的定律，看看传播速度 c 和波阻抗 η₀ 从哪里来。',
    section: '1.4',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\frac{\\partial \\T{efield}{E_y}}{\\partial x}=-\\mu_0\\,\\frac{\\partial \\T{hfield}{H_z}}{\\partial t}\\qquad\\text{（法拉第定律：变化磁场激发涡旋电场）}',
        narration: '考察沿 x 轴传播的一维平面波：磁场随时间变化时，电场在空间上产生相应的梯度。',
        sandboxActionLabel: '同步到 S4：慢动作法拉第半步',
        sandboxPreset: { mode: 'stepwise', halfStep: 'faraday' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\frac{\\partial \\T{hfield}{H_z}}{\\partial x}=-\\T{disp}{\\varepsilon_0\\,\\frac{\\partial E_y}{\\partial t}}\\qquad\\text{（安培–麦克斯韦定律：变化电场激发涡旋磁场）}',
        narration: '反过来，电场在变，磁场也有了坡度。右边这一项就是麦克斯韦补上的位移电流——没有任何电荷在流动。',
        sandboxActionLabel: '同步到 S4：慢动作安培半步',
        sandboxPreset: { mode: 'stepwise', halfStep: 'ampere' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\frac{\\partial^{2}\\T{efield}{E_y}}{\\partial x^{2}}=\\mu_0\\varepsilon_0\\,\\frac{\\partial^{2}\\T{efield}{E_y}}{\\partial t^{2}}',
        narration: '把两式套在一起，磁场被消掉了：电场的空间弯曲，等于它的时间加速度乘一个常数。这是波动方程。',
        why: '对第一式求 ∂/∂x，对第二式求 ∂/∂t，两式代入即可消去 H_z。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\T{efield}{E_y}=f(x-ct),\\qquad \\boxed{c=\\frac{1}{\\sqrt{\\mu_0\\varepsilon_0}}}=2.998\\times10^{8}\\ \\mathrm{m/s}',
        narration: '任何形状的扰动都以同一个速度平移。这个速度只由两个电学常数决定——而它恰好是光速。',
        sandboxActionLabel: '同步到 S4：单脉冲自由飞行',
        sandboxPreset: { mode: 'run', source: 'pulse', displacementOn: true },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\frac{\\T{efield}{E_y}}{\\T{hfield}{H_z}}=\\sqrt{\\frac{\\mu_0}{\\varepsilon_0}}=\\boxed{\\T{amp}{\\eta_0}=376.73\\ \\Omega}',
        narration: '行进的波里，电场和磁场同步涨落，比值固定——自由空间的“波阻抗”。',
        checkpoint: {
          type: 'numeric',
          prompt: '某处电场幅度为 1 V/m 的平面波，磁场幅度约为多少 mA/m？',
          answer: 2.654,
          tolerance: 0.03,
          feedback: {
            correct: '1 / 376.73 = 2.654 mA/m。电场的“伏每米”看着大，磁场的“安每米”看着小，其实它们各背一半能量。',
            wrong: '提示：H = E / η₀ = 1 / 376.73 A/m，换算成 mA/m 乘以 1000。',
          },
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\T{efield}{E_y}=E_0\\,e^{\\,j(\\omega t-kx)},\\qquad k=\\frac{\\omega}{c}=\\frac{2\\pi}{\\lambda}',
        narration: '单一频率时，f(x − ct) 就是全书通用的写法：时间因子 e^{jωt}，沿 +x 传播的空间因子 e^{−jkx}。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{若去掉}\\ \\T{disp}{\\varepsilon_0\\,\\partial E_y/\\partial t}:\\qquad \\frac{\\partial H_z}{\\partial x}=0\\ \\Longrightarrow\\ \\frac{\\partial^{2}E_y}{\\partial x^{2}}=0',
        narration: '关掉位移电流，方程里就没有“时间的二阶导数”了——场不再传播，而是全空间同时响应。这就是准静态近似，也就是电路理论。',
        approx: { id: 'A4', drop: '位移电流 ε₀∂E/∂t（即滞后 e^{-jk|x|}）', condition: '|x| ≪ λ/2π', meter: 'S4' },
        sandboxActionLabel: '同步到 S4：关掉位移电流（准静态）',
        sandboxPreset: { mode: 'run', displacementOn: false },
      },
    ],
    recap: [
      '位移电流是变化的电场本身，不是电荷流过真空。',
      '没有位移电流就没有滞后与波动；在 |x| ≪ λ/2π 内，全波解退化为准静态电路理论。',
    ],
  },

  D5: {
    id: 'D5',
    title: '辐射场为什么按 1/r 衰减？',
    gist: '把同一束能量分摊到越来越大的球面上，先算平均功率密度，再反推远区的场幅。',
    section: '1.5',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\oint_{S_r}\\langle\\T{beam}{\\mathbf{S}}\\rangle\\cdot\\hat{\\mathbf r}\\,dA=\\T{beam}{P_{\\mathrm{rad}}}',
        narration: '在无耗自由空间里，取包住源的两个同心球面。能量在两面之间来回流动，稳态下每个周期结束时储能回到原值。两面向外的净功率取周期平均后相等。',
        approx: { id: 'A5', drop: '介质损耗', condition: '无耗自由空间（大气吸收见第 10 章）', meter: 'S5' },
        sandboxActionLabel: '同步到 S5：观察球面 r = 2λ',
        sandboxPreset: { rLambda: 2.0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'dA=r^2\\,d\\Omega,\\qquad\\langle\\T{beam}{S_r}\\rangle=\\frac{U(\\theta,\\varphi)}{r^2}',
        narration: '在远区固定一个很小的立体角。穿过这束方向的平均功率为 U dΩ，U 是该方向的辐射强度。距离加倍，这块球面面积就增至四倍，平均功率密度只剩四分之一。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\langle\\T{beam}{S_r}\\rangle=\\frac{|\\T{efield}{E}|^{2}}{2\\eta_0}\\ \\Longrightarrow\\ \\boxed{|\\T{efield}{E}|\\propto\\frac{1}{r}},\\qquad |\\T{hfield}{H}|=\\frac{|E|}{\\eta_0}\\propto\\frac{1}{r}',
        narration: '远区电场和磁场同相，场幅之比约等于自由空间波阻抗。用电场峰值表示平均功率密度，再开平方，就得到幅度随距离的变化。',
        checkpoint: {
          type: 'mcq',
          prompt: '离天线的距离加倍，辐射场的电场幅度和功率密度分别变为？',
          options: ['A. 1/2 和 1/4', 'B. 1/4 和 1/16', 'C. 1/2 和 1/2', 'D. 1/4 和 1/4'],
          answer: 'A',
          feedback: {
            A: '正确！辐射电场 ∝ 1/r（减半），功率密度 S ∝ |E|² ∝ 1/r²（降为 1/4，即 −6.02 dB）。',
            B: '1/r² 描述这里的平均功率密度。要得到辐射场幅度，还得开平方。',
            C: '远区平均功率密度正比于场幅的平方，场幅减半就要把功率密度除以四。',
            D: '电场按 1/r 衰减，而非 1/r²。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '|E_2|\\propto r^{-2},\\quad |H_1|\\propto r^{-1}\\quad\\Rightarrow\\quad r^2|E_2H_1^*|\\propto r^{-1}\\to0',
        narration: '近处必须用电场和磁场一起求能流。即使让感应电场与衰减最慢的辐射磁场相乘，再乘球面面积，这项贡献的上限也随距离趋于零。其他含高次衰减项的乘积同样如此。',
        sandboxActionLabel: '同步到 S5：拉入近场 r = 0.05λ',
        sandboxPreset: { rLambda: 0.05, chartMode: 'power' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{efield}{E_\\theta}=\\frac{j\\eta_0 k I\\ell\\,\\sin\\theta}{4\\pi r}\\Big[\\,\\T{t1}{1}+\\T{t2}{\\frac{1}{jkr}}-\\T{t3}{\\frac{1}{(kr)^{2}}}\\Big]e^{-jkr}',
        narration: '回到开场的探针。电流元的横向电场里，括号外有共同的 1/r。把它乘进去，从左到右依次得到辐射项、感应项和准静态项。第 2 章会从场方程推出这个式子。',
        why: '这里取简谐稳态，时间因子为 exp(jωt)。在电流元侧面，θ = 90°，横向电场就是该点的全部电场。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\T{t1}{1}=\\Big|\\T{t2}{\\tfrac{1}{kr}}\\Big|=\\T{t3}{\\tfrac{1}{(kr)^{2}}}\\iff kr=1\\iff \\boxed{r=\\frac{\\lambda}{2\\pi}\\approx0.159\\,\\lambda}',
        narration: '在 kr = 1 处，三个相量一样长。取辐射项为 1，就得到 1、−j、−1。合成后只剩 −j。再往外走，感应项和准静态项相对于辐射项连续减小。',
        sandboxActionLabel: '同步到 S5：跳到等幅点 r = 0.159λ',
        sandboxPreset: { rLambda: 1 / (2 * Math.PI), chartMode: 'terms' },
      },
    ],
    recap: [
      '远区同一方向的平均功率密度按 1/r² 衰减，辐射场幅度按 1/r 衰减。',
      '在 r = λ/(2π) ≈ 0.159λ 处，电流元的三项横向电场幅度相等。',
    ],
  },
};

export interface MisconceptionItem {
  id: string;
  section?: string;
  myth: string;
  truth: string;
  question: string;
  actionLabel: string;
  targetSandbox: string;
  preset: Record<string, unknown>;
}

export const MISCONCEPTIONS: Record<'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8', MisconceptionItem> = {
  M1: {
    id: 'M1',
    section: '1.6',
    myth: '“频率越高，信号穿透力越强、传得越远。”',
    truth: '同样增益的天线，自由空间路径损耗随 f² 增大（2.4 GHz → 28 GHz 多掉 21.3 dB）；介质穿透通常也随频率变差（海水趋肤深度 20 kHz 为 1.78 m，1 MHz 只有 0.25 m）。高频的优势在于带宽大、天线小。',
    question: '在 S6 里固定其余参数把频率从 2.4 GHz 拉到 28 GHz：接收功率掉了多少 dB？这些 dB 是空气“吃”掉的吗？',
    actionLabel: '在 S6 里切到 28 GHz 对比',
    targetSandbox: 'S6',
    preset: { freqHz: 28e9 },
  },
  M2: {
    id: 'M2',
    section: '1.3',
    myth: '“天线把电子发射到空中，电磁波是飞出去的电子。”',
    truth: '电荷始终留在金属导体上，只在很小的范围内来回晃动；离开天线飞向无穷远的，是电磁场的扰动（扭结）。',
    question: '在 S3 里看猛推预设：电荷只走了多远？场线上的扭结波前又飞了多远？',
    actionLabel: '在 S3 中高亮电荷轨迹与波前',
    targetSandbox: 'S3',
    preset: { preset: 'kick', vOverC: 0.3, tau: 0.5, showWavefront: true, showGhost: true },
  },
  M3: {
    id: 'M3',
    section: '1.3',
    myth: '“只要有电流就有辐射，直流也会辐射。”',
    truth: '辐射需要电荷加速。稳恒电流中电荷匀速漂移，场线笔直跟随电荷运动，不产生扭结。旁注：回旋加速器里的电子做匀速圆周运动——速率不变但方向在变，仍然是加速，所以有同步辐射。',
    question: '切换到 S3 匀速预设：笔直的场线上，有任何横着走的扭结线段吗？',
    actionLabel: '在 S3 里看匀速电荷',
    targetSandbox: 'S3',
    preset: { preset: 'uniform', vOverC: 0.3 },
  },
  M4: {
    id: 'M4',
    section: '1.2',
    myth: '“传输线不辐射，是因为外面包着屏蔽层或绝缘皮。”',
    truth: '裸露无屏蔽的平行双线同样几乎不辐射，根本原因是两根线上电流反向且间距 s ≪ λ，远场彼此抵消（s = 0.01λ 时沿间距方向比单根线低 24.0 dB）。一旦间距与波长可比，没有加任何屏蔽，传输线自己就会变成天线——高速 PCB 的 EMI 问题正是如此。',
    question: '把 S2 保持并拢态，直接将双线间距 s 从 0.01λ 拉到 0.25λ：沿间距方向的远场幅度为什么增大了约 27 dB？',
    actionLabel: '在 S2 里把间距拉到 0.25λ',
    targetSandbox: 'S2',
    preset: { gamma: 0, s: 0.25 },
  },
  M5: {
    id: 'M5',
    section: '1.5',
    myth: '“近场就是离天线近的地方，场也按 1/r 衰减，只是更强一点。”',
    truth: '在电流元侧面，离源足够近时，电场的 1/r³ 项与磁场的 1/r² 项分别占主导，两场的相位差接近 90°。r = 0.05λ 时，无功功率的大小约为有功功率的 32.25 倍，仍有净能量向外传递。',
    question: '把 S5 的观察球面拉到 0.05λ，切到复功率图，再拉远。代表有功的实线和代表无功幅值的虚线，哪一条保持不变？',
    actionLabel: '在 S5 里拉到 0.05λ 看复功率',
    targetSandbox: 'S5',
    preset: { rLambda: 0.05, chartMode: 'power' },
  },
  M6: {
    id: 'M6',
    section: '1.4',
    myth: '“位移电流就是有真实电荷穿过真空流过去了。”',
    truth: '位移电流 ε₀ ∂E/∂t 是随时间变化的电场本身，真空中没有任何电荷在移动；它与传导电流的共同点在于二者均能在周围激发涡旋磁场。',
    question: '切到 S4 慢动作单步，点一下安培–麦克斯韦半步：两排箭头之间的真空里，有任何带电粒子跑过去吗？',
    actionLabel: '在 S4 里单步观察安培半步',
    targetSandbox: 'S4',
    preset: { mode: 'stepwise', displacementOn: true },
  },
  M7: {
    id: 'M7',
    section: '1.2',
    myth: '“天线做得越长，辐射越强，效果一定越好。”',
    truth: '决定辐射形态的是电尺寸 ℓ/λ 而非物理长度。在正弦电流模型中，总长超过 λ 的直振子会出现反相电流段，方向图可分裂出多个波瓣（→ 4.1）。',
    question: '将 S2 中的单臂长度由 0.25λ 增至 0.75λ（总长 1.5λ）：此时方向图是否仍保持光滑的环形（圆环面）形态？',
    actionLabel: '在 S2 里把臂长拉到 0.75λ',
    targetSandbox: 'S2',
    preset: { gamma: 180, armLambda: 0.75 },
  },
  M8: {
    id: 'M8',
    section: '1.1',
    myth: '“手机天线那么小，是因为手机发射功率小。”',
    truth: '天线尺寸由波长决定，与功率毫无关系：5 W 的 150 MHz 对讲机天线约 50 cm，而 0.2 W 的 2.4 GHz 模块天线仅约 3 cm。',
    question: '回到 1.1 节，把频率拖到 150 MHz 再拖回 2.4 GHz：滑块改变的是发射功率吗？',
    actionLabel: '回 1.1 节对比 150 MHz 与 2.4 GHz',
    targetSandbox: 'S1',
    preset: { freqHz: 150e6 },
  },
};

export interface WhatIfItem {
  id: string;
  question: string;
  phenomenon: string;
  why: string;
  tradeoff: string;
  targetSandbox: string;
  preset: Record<string, unknown>;
}

export const WHAT_IF_CARDS: WhatIfItem[] = [
  {
    id: 'wi-1',
    question: '如果把手机天线埋进 εr = 10 的陶瓷里？',
    phenomenon: '2.45 GHz 下的 λd/4 从 3.06 cm 缩到 0.97 cm（缩小 √10 ≈ 3.16 倍），可紧凑集成于小型封装内。',
    why: '进入高介电常数介质后，频率不变、波速降为 c/√εr，波峰被压密。',
    tradeoff: '物理缩小换来的是更窄的带宽与更高的介质损耗（→ 第 4 章 Chu 极限）。',
    targetSandbox: 'S1',
    preset: { freqHz: 2.45e9, mediumOn: true, epsR: 10 },
  },
  {
    id: 'wi-2',
    question: '如果平行双线的间距拉到四分之一波长？',
    phenomenon: '抵消彻底失效，相对单根导线的场强反而升到 1.414 倍（+3.01 dB），传输线变成了天线。',
    why: '两线间距达到 λ/4 时，某些方向的程差凑齐了额外相位，使反相电流不再抵消。',
    tradeoff: '高速电路板若不严格控制差分线间距（s ≪ λ），电磁干扰（EMI）会迅速超标。',
    targetSandbox: 'S2',
    preset: { gamma: 0, s: 0.25 },
  },
  {
    id: 'wi-3',
    question: '如果电荷被推得慢十倍（τ × 10）？',
    phenomenon: '光速波前壳层变厚 10 倍，扭结变得平缓，探针测到的横向辐射场 Eθ 降至原来的 1/10。',
    why: '相同速度增量 Δv 下，加速时间 τ 拉长 10 倍，加速度 a = Δv/τ 缩小为 1/10，而 Eθ ∝ a。',
    tradeoff: '数字信号边沿上升时间越陡（τ 越小），高频辐射越剧烈——这是硬件工程师加串阻降边沿的物理根源。',
    targetSandbox: 'S3',
    preset: { preset: 'kick', vOverC: 0.3, tau: 3.0 },
  },
  {
    id: 'wi-4',
    question: '如果世界上没有位移电流？',
    phenomenon: '电流片一接通，整个空间的场瞬间同时起伏，不存在光速波前，也没有相位滞后 k|x|。',
    why: '安培定律失去 ∂E/∂t 后，波动方程退化为 ∂²E/∂x² = 0，失去时间二阶导数。',
    tradeoff: '人类将拥有完美的基尔霍夫电路，但失去光、无线电与一切远距离无线通信。',
    targetSandbox: 'S4',
    preset: { displacementOn: false, overlayBoth: true },
  },
  {
    id: 'wi-5',
    question: '如果我站到离天线只有 λ/100 的地方？',
    phenomenon: 'kr = 0.0628，准静态 1/r³ 项比辐射 1/r 项强 253 倍，无功功率是有功功率的 4031 倍！',
    why: '穿过球面的无功功率按 1/(kr)³ 急剧增大，能量像弹簧一样在天线周围剧烈吞吐。',
    tradeoff: '这正是无线充电和 NFC 靠耦合传能的黄金区域，但在此处套用远场自由空间损耗公式会完全算错。',
    targetSandbox: 'S5',
    preset: { rLambda: 0.01, chartMode: 'terms' },
  },
];

export interface MicroCheckSpec {
  id: string;
  section: string;
  lo: string;
  kind:
    | 'mcq'
    | 'multiselect'
    | 'numeric'
    | 'sort'
    | 'triple'
    | 'angle-click'
    | 'pair'
    | 'uv-click'
    | 'patch-edge-click'
    | 'mode-match'
    | 'feed-drag'
    | 'clock-drag'
    | 'order'
    | 'meridian-click'
    | 'hpbw-click'
    | 'pol-delta-drag'
    | 'wire-current-drag'
    | 'dipole-pattern-match'
    | 'yagi-director-drag';
  prompt: string;
  options?: string[];
  answer?: string | number;
  multiAnswers?: string[];
  tolerance?: number;
  unit?: string;
  feedback?: Record<string, string>;
  explanation: string;
  misconceptionId?: string;
  sortItems?: Array<{ id: string; label: string; detail: string; bucket: 'lumped' | 'distributed' }>;
  tripleItems?: Array<{ prompt: string; answer: string; options: string[] }>;
  pairItems?: Array<{ left: string; right: string }>;
  orderItems?: string[];
  targetDeg?: number;
  meridianMode?: 'dipole-max' | 'loop-null';
}

export const MICRO_CHECKS: MicroCheckSpec[] = [
  {
    id: 'MC-1',
    section: '1.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '调频广播 100 MHz 在自由空间中的波长大约是多少米？',
    answer: 3.0,
    tolerance: 0.1,
    unit: 'm',
    explanation: '精确值 2.9979 m ≈ 3 m。工程近似式：λ[m] ≈ 300 / f[MHz] = 300 / 100 = 3 m。',
  },
  {
    id: 'MC-2',
    section: '1.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '电磁波从空气进入相对介电常数 εr = 9 的陶瓷介质，波长变为原来的多少？',
    options: ['A. 不变', 'B. 原来的 1/3', 'C. 原来的 1/9', 'D. 原来的 3 倍'],
    answer: 'B',
    feedback: {
      A: '频率不变，但波速和波长都会缩小。',
      B: '正确！λd = λ0 / √εr = λ0 / √9 = λ0 / 3，而频率保持不变。',
      C: '是除以 √εr，不是除以 εr。',
      D: '波在介质中变慢，步子变短而不是变长。',
    },
    explanation: '进入介质后频率不变，波长缩短 √εr = 3 倍。',
  },
  {
    id: 'MC-3',
    section: '1.1',
    lo: 'LO1',
    kind: 'sort',
    prompt: '点击把下面 4 个工程对象归入“集总区 (ℓ/λ < 0.1)”或“分布区 (ℓ/λ ≥ 0.1)”：',
    sortItems: [
      { id: 'grid', label: '50 Hz 的 1 km 输电线', detail: 'λ = 6000 km → 0.00017λ', bucket: 'lumped' },
      { id: 'trace', label: '1 GHz 的 10 cm PCB 走线', detail: 'λ = 30 cm → 0.33λ（真空）', bucket: 'distributed' },
      { id: 'res', label: '100 MHz 的 3 mm 贴片电阻', detail: 'λ = 3 m → 0.001λ', bucket: 'lumped' },
      { id: 'ant', label: '2.4 GHz 的 3 cm 手机天线', detail: 'λ = 12.5 cm → 0.24λ', bucket: 'distributed' },
    ],
    explanation: '判断电路还是场，看的永远不是米数，而是电尺寸 ℓ/λ。1 km 输电线在 50 Hz 下反而是集总的！',
  },
  {
    id: 'MC-4',
    section: '1.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '平行双线传输线几乎不辐射的根本原因是什么？',
    options: [
      'A. 外面包裹了塑料绝缘皮，挡住了电磁波',
      'B. 两根线上电流等大反向且间距远小于波长，远场相互抵消',
      'C. 传输线里是直流电流',
      'D. 铜导线电阻太小，无法辐射',
    ],
    answer: 'B',
    misconceptionId: 'M4',
    feedback: {
      A: '塑料绝缘皮对无线电波几乎透明，无屏蔽裸线同样不辐射（参见 M4）。',
      B: '正确！几何对称 + s ≪ λ 使两路远场几乎完全反相抵消。',
      C: '传输线承载的正是高频交变电流。',
      D: '优良导体恰恰是制作高效天线的材料。',
    },
    explanation: '抵消靠的是反向电流与极小电间距 s ≪ λ。',
  },
  {
    id: 'MC-5',
    section: '1.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '把每臂 λ/4 的半波振子从张角 180° 折成 90° 的 V 形，辐射电阻大约会怎么变？',
    options: [
      'A. 几乎不变，仍在 73 Ω 附近',
      'B. 降到一半多一点（约 40 Ω）',
      'C. 直接掉到 0 Ω',
      'D. 增大到 146 Ω',
    ],
    answer: 'B',
    feedback: {
      A: '两臂在水平方向的分量开始反向抵消，辐射电阻会明显下降。',
      B: '正确。数值积分给出 γ = 90° 时 R_rad = 40.03 Ω（约为 73.08 Ω 的 54.8%）。',
      C: '只有完全并拢（γ = 0°）时两臂才完全抵消。',
      D: '折弯减弱而非增强辐射。',
    },
    explanation: 'γ = 180° → 73.08 Ω，γ = 90° → 40.03 Ω，γ = 107° 时约为 50.36 Ω。',
  },
  {
    id: 'MC-6',
    section: '1.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '辐射电阻 R_rad 上“消耗”的功率最终去了哪里？',
    options: [
      'A. 变成导线的焦耳热',
      'B. 以电磁波的形式辐射离开天线',
      'C. 反射回发射机内部',
      'D. 永久储存在天线附近的电容里',
    ],
    answer: 'B',
    feedback: {
      A: '发热对应的是欧姆损耗电阻，不是辐射电阻。',
      B: '正确！辐射电阻是发射机看到的一个等效模型，它代表的功率全部变成了奔向远方的电磁波。',
      C: '失配才会反射，匹配时辐射电阻吸收的功率全部辐射出去。',
      D: '储能对应电抗 X，不消耗有功功率。',
    },
    explanation: 'P_rad = ½|I|² R_rad，这只“虚拟电阻”把电能搬运到自由空间。',
  },
  {
    id: 'MC-7',
    section: '1.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '下列哪种运动的电荷【不】会产生电磁辐射？',
    options: [
      'A. 沿直线来回简谐振荡的电荷',
      'B. 在磁场中做匀速圆周运动的电子',
      'C. 以 0.8c 恒定速度做匀速直线运动的电荷',
      'D. 从 0.3c 急刹车到静止的电荷',
    ],
    answer: 'C',
    misconceptionId: 'M3',
    feedback: {
      A: '简谐振荡处处有加速度，持续辐射。',
      B: '匀速圆周运动速率不变但速度方向在变，存在向心加速度，会产生同步辐射！',
      C: '正确！哪怕速度高达 0.8c，只要加速度为零，场线就保持笔直随电荷前进，没有任何扭结。',
      D: '减速同样属于加速运动（加速度反向），也会激发向外传播的横向扭折脉冲。',
    },
    explanation: '加速才辐射；速度再高只要不加速，就不辐射。',
  },
  {
    id: 'MC-8',
    section: '1.3',
    lo: 'LO3',
    kind: 'angle-click',
    prompt: '右图电荷正沿水平 x 轴向右加速：请在圆盘上点击横向辐射场 |Eθ| 最强的方向！',
    explanation: '横向场 Eθ ∝ sinθ，在与加速度垂直的上下方向（±90°）达到最强，沿加速度轴线（0° 与 180°）为零。',
  },
  {
    id: 'MC-9',
    section: '1.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '根据 Larmor 公式，如果电荷的加速度加倍，辐射总功率变为原来的几倍？',
    options: ['A. 2 倍', 'B. 4 倍', 'C. 8 倍', 'D. 不变'],
    answer: 'B',
    feedback: {
      A: '横向电场 Eθ ∝ a 加倍，但功率流正比于电场平方。',
      B: '正确！P = q²a² / (6πε₀c³) ∝ a²，加速度加倍，功率变为 4 倍。',
      C: '功率与 a² 成正比，不是 a³。',
      D: '加速度直接决定辐射功率。',
    },
    explanation: 'Larmor 公式给出 P ∝ a²。',
  },
  {
    id: 'MC-10',
    section: '1.4',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '真空中位移电流 ε₀ ∂E/∂t 的物理本质是什么？',
    options: [
      'A. 电子穿过真空形成的微弱电流',
      'B. 随时间变化的电场本身',
      'C. 导体表面感应出的涡流',
      'D. 磁场随空间的变化率',
    ],
    answer: 'B',
    misconceptionId: 'M6',
    feedback: {
      A: '真空中没有任何电荷流动（参见 M6）。',
      B: '正确！它不是电荷的移动，而是随时间变化的电场，却与传导电流一样能够在周围激发涡旋磁场。',
      C: '涡流存在于导体内，位移电流在真空中同样存在。',
      D: '磁场变化感应电场对应的是法拉第定律。',
    },
    explanation: '在真空中，位移电流密度等于电场对时间的变化率乘以 ε₀。它把电场的变化与磁场的旋度联系起来。',
  },
  {
    id: 'MC-11',
    section: '1.4',
    lo: 'LO4',
    kind: 'numeric',
    prompt: '自由空间平面波的波阻抗 η₀ = E / H 约等于多少 Ω？',
    answer: 376.73,
    tolerance: 2.0,
    unit: 'Ω',
    explanation: '精确 CODATA 值为 η₀ = √(μ₀/ε₀) = 376.7303 Ω（工程口算常记作 377 Ω）。',
  },
  {
    id: 'MC-12',
    section: '1.5',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '在距离天线仅 λ/100 的极近处，赫兹偶极子三项场中哪一项占绝对主导？',
    options: [
      'A. 1/r 辐射项',
      'B. 1/r² 感应项',
      'C. 1/r³ 准静态项',
      'D. 三项完全一样大',
    ],
    answer: 'C',
    misconceptionId: 'M5',
    feedback: {
      A: '1/r 项在远场 kr ≫ 1 才占主导。',
      B: 'kr = 2π/100 ≈ 0.0628，1/kr ≈ 15.9，而 1/(kr)² ≈ 253 更大！',
      C: '正确！在 kr = 0.0628 处，准静态 1/r³ 项比辐射项大 253 倍（参见 M5）。',
      D: '三项的幅度只在 kr = 1（r = λ/2π）处相等。',
    },
    explanation: 'kr < 1 时幂次越高（1/r³）越占主导。',
  },
  {
    id: 'MC-13',
    section: '1.5',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '手机刷卡（NFC）采用 13.56 MHz 时，自由空间中的参考距离 λ/(2π) 约是多少米？',
    answer: 3.52,
    tolerance: 0.3,
    unit: 'm',
    explanation: 'λ = 299.79 / 13.56 = 22.11 m，λ/(2π) = 3.519 m。所以 4 cm 的刷卡距离深深落在近场“弹簧区”里。',
  },
  {
    id: 'MC-14',
    section: '1.6',
    lo: 'LO6',
    kind: 'triple',
    prompt: '分贝（dB）换算快速练习：',
    tripleItems: [
      { prompt: '+30 dB 对应功率放大多少倍？', answer: '×1000', options: ['×30', '×100', '×1000'] },
      { prompt: '−3 dB 对应功率大约乘以多少？', answer: '×0.5', options: ['×0.5', '×0.3', '×0.1'] },
      { prompt: '0 dBm 等于多少毫瓦？', answer: '1 mW', options: ['0 mW', '1 mW', '10 mW'] },
    ],
    explanation: '记住三把钥匙：×10 是 +10 dB，×2 约 +3 dB，0 dBm = 1 mW，所有乘除全变加减。',
  },
  {
    id: 'MC-15',
    section: '1.6',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '自由空间中，把发射机与接收机的距离增加到原来的 10 倍，接收功率会如何变化？',
    options: ['A. 下降 10 dB', 'B. 下降 20 dB', 'C. 下降 30 dB', 'D. 下降 6 dB'],
    answer: 'B',
    feedback: {
      A: '功率密度按 1/r² 衰减，距离 ×10 时功率变为 1/100。',
      B: '正确！距离 ×10 → 面积 ×100 → 功率 ÷100，即下降 20 dB（每翻倍降 6.02 dB）。',
      C: '−30 dB 对应功率除以 1000。',
      D: '−6.02 dB 对应距离翻倍（×2）。',
    },
    explanation: 'FSPL = 20 log10(4πd/λ)，距离 ×10 增加 20 dB 损耗。',
  },
  {
    id: 'MC-16',
    section: '1.7',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '对潜通信为什么要忍受几公里长的巨型天线、使用甚低频（VLF），而不用微波？',
    options: [
      'A. 甚低频天线更容易做得小巧轻便',
      'B. 海水是良导体，频率越低趋肤深度越大、穿透衰减越小',
      'C. 甚低频的可用带宽远大于微波',
      'D. 微波在真空中无法传播',
    ],
    answer: 'B',
    feedback: {
      A: '恰恰相反，20 kHz 的 λ/4 长达 3.75 km，天线建造极度昂贵。',
      B: '正确！20 kHz 海水趋肤深度 1.78 m，而 1 MHz 仅 0.25 m；其代价是天线物理尺寸庞大且可用带宽极窄，二者存在严格的物理折衷。',
      C: '甚低频带宽极窄，只能发每秒几十比特的简短电文。',
      D: '微波在真空中传播极佳（卫星通信正是微波）。',
    },
    explanation: '选频永远是在穿透深度、天线尺度、路径损耗与带宽之间做权衡。',
  },
];

export interface SrsCardItem {
  id: string;
  nodeId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const SRS_CARDS: SrsCardItem[] = [
  { id: 'SRS-01', nodeId: 'c.wavelength', front: '波长 λ [m] 的常用工程近似换算式？', back: 'λ[m] ≈ 300 / f[MHz]（误差 0.07%，来自 c = 299 792 458 m/s）。' },
  { id: 'SRS-02', nodeId: 'c.medium', front: '电磁波进入介质后，什么变、什么不变？', back: '波长 λ 与波速 v 同缩 √εr 倍；频率 f 严格不变。' },
  { id: 'SRS-03', nodeId: 'c.lumped', front: '集总电路理论成立的判据是什么？', back: '电尺寸 ℓ/λ < 0.1（相位差 < 36°）；物理上等价于忽略位移电流与滞后。' },
  { id: 'SRS-04', nodeId: 'c.cancel', front: '传输线 vs 天线，根本区别在电流还是在几何？', back: '在几何！两者都有高频交变电流；反向电流间距 s ≪ λ 则远场抵消，张开后抵消失效即辐射。', contrastPair: ['传输线', '天线'] },
  { id: 'SRS-05', nodeId: 'c.accel', front: '电磁辐射场的三个基本特征是什么？', back: '① 正比于加速度 a；② 按 1/r 衰减；③ 按 sinθ 分布（轴向为零）。' },
  { id: 'SRS-06', nodeId: 'c.kink', front: 'Thomson 扭结处，横向场与径向场之比 Eθ / Er = ？', back: 'Eθ / Er = a·r·sinθ / c²（Δv ≪ c、t ≫ τ 近似）。' },
  { id: 'SRS-07', nodeId: 'c.dispcur', front: '如果麦克斯韦方程中没有位移电流，世界会失去什么？', back: '失去滞后效应与电磁波；场变为全空间瞬时响应的准静态场。' },
  { id: 'SRS-08', nodeId: 'c.c_eta', front: '光速 c 与自由空间波阻抗 η₀ 由哪两个常数决定？', back: 'c = 1/√(μ₀ε₀) = 299 792 458 m/s；η₀ = √(μ₀/ε₀) = 376.73 Ω。' },
  { id: 'SRS-09', nodeId: 'c.oneoverr', front: '为什么只有 1/r 的场能把能量送到无穷远？', back: '球面面积 ∝ r²，能量守恒要求 S ∝ 1/r²，又 S ∝ |E|²，故 |E| 必 ∝ 1/r。' },
  { id: 'SRS-10', nodeId: 'c.nearfar', front: '小电流元的三项横向电场在什么距离处等幅？', back: 'r = λ/(2π) ≈ 0.159λ（即 kr = 1）。各项相位不同。远场近似的精度还要单独判断。', contrastPair: ['NFC/无线充电', 'Wi-Fi'] },
];

export interface FrontierCardItem {
  id: string;
  title: string;
  updated: string;
  conceptRef: string;
  forwardRef: string;
  summary: string;
  metricHighlight: string;
  actionLabel?: string;
  targetSandbox?: string;
  preset?: Record<string, unknown>;
}

export const FRONTIER_CARDS: FrontierCardItem[] = [
  {
    id: 'fr-thz',
    title: '太赫兹通信（0.1–1 THz）',
    updated: '2026-04',
    conceptRef: '关联：电尺寸 ℓ/λ (1.1)',
    forwardRef: '→ 第 10 章大气分子吸收',
    summary: '在 300 GHz 下自由空间波长已短至 0.999 mm，四分之一波长只有 0.25 mm——整副天线阵列可以直接刻进芯片封装里，换取数十 GHz 超大带宽。',
    metricHighlight: '300 GHz: λ₀ = 0.999 mm，λ₀/4 = 0.25 mm',
    actionLabel: '在 S1 中跳转 300 GHz',
    targetSandbox: 'S1',
    preset: { freqHz: 300e9, mediumOn: false },
  },
  {
    id: 'fr-sbsp',
    title: '太空太阳能无线输电（SBSP）',
    updated: '2026-04',
    conceptRef: '关联：波长与尺度 (1.1)',
    forwardRef: '→ 第 6 章口径衍射极限',
    summary: '地球同步轨道（35 786 km）上一面直径 1 km 的 5.8 GHz 发射阵，打到地面的主瓣光斑直径 2.44λR/D 仍达 4.513 km。天线口径与波束覆盖尺度始终受工作波长严格制约。',
    metricHighlight: '5.8 GHz, D = 1 km → 地面光斑 4.513 km',
  },
  {
    id: 'fr-nfc',
    title: '近场通信（NFC）与无线充电',
    updated: '2026-04',
    conceptRef: '关联：参考距离 λ/2π (1.5)',
    forwardRef: '→ 第 2 章近场能量耦合',
    summary: '在 13.56 MHz 下，λ/(2π) 约为 3.52 m。手机离读卡器只有几厘米，主要靠两个线圈之间的磁耦合交换能量。',
    metricHighlight: '13.56 MHz: λ/(2π) = 3.519 m',
    actionLabel: '在 S5 中看近场弹簧区',
    targetSandbox: 'S5',
    preset: { rLambda: 0.02, chartMode: 'power' },
  },
  {
    id: 'fr-small',
    title: '超材料与电小天线极限',
    updated: '2026-04',
    conceptRef: '关联：电尺寸 ℓ/λ (1.1 / 1.7)',
    forwardRef: '→ 第 4 章 4.6 Chu 极限',
    summary: '能否把 ℓ/λ 做到 0.01 又同时保持高效率与宽频带？高介电陶瓷和超材料能帮天线实现谐振，但电磁场储能在近场弹簧里的 Q 值存在物理铁壁。',
    metricHighlight: 'ℓ/λ < 0.05 → 带宽与效率受 Chu 极限约束',
  },
];

export interface KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'theorem' | 'method' | 'engineering' | 'frontier' | 'application';
  section?: string;
  chapter?: string;
  mainline: 'prereq' | 'scale' | 'escape' | 'ledger' | 'forward';
  x: number;
  y: number;
  note: string;
}

export interface KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'tradeoff' | 'applies' | 'forward';
  note?: string;
}

export const KG_NODES: KgNode[] = [
  // Prereqs (top strip)
  { id: 'ext.phasor', label: '正弦量与相量', type: 'external', chapter: '先修', mainline: 'prereq', x: 130, y: 42, note: '大学物理/电路先修：用复振幅表达正弦稳态量。' },
  { id: 'ext.coulomb', label: '库仑定律与场线', type: 'external', chapter: '先修', mainline: 'prereq', x: 420, y: 42, note: '静止电荷的径向 1/r² 场与高斯定律。' },
  { id: 'ext.faraday', label: '法拉第/安培定律', type: 'external', chapter: '先修', mainline: 'prereq', x: 640, y: 42, note: '电磁感应与稳恒电流产生磁场的积分规律。' },

  // Scale mainline (Left column)
  { id: 'c.wavelength', label: '频率与波长', type: 'concept', section: '1.1', mainline: 'scale', x: 130, y: 120, note: 'λ₀ = c/f，无线世界里唯一的一把尺子。' },
  { id: 'c.medium', label: '介质波长缩短', type: 'concept', section: '1.1', mainline: 'scale', x: 65, y: 205, note: '频率不变，λd = λ₀/√εr。' },
  { id: 'c.esize', label: '电尺寸 ℓ/λ', type: 'concept', section: '1.1', mainline: 'scale', x: 190, y: 205, note: '决定相位差 Δφ = 2πℓ/λ 与工作体制。' },
  { id: 'c.lumped', label: '集总/分布判据', type: 'concept', section: '1.1', mainline: 'scale', x: 190, y: 295, note: 'ℓ/λ < 0.1 时近似同相，电路定律成立。' },
  { id: 'fr.thz', label: '太赫兹通信', type: 'frontier', section: '1.8', mainline: 'scale', x: 80, y: 385, note: '亚毫米波长让天线进入芯片封装。' },
  { id: 'fr.sbsp', label: '太空太阳能输电', type: 'frontier', section: '1.8', mainline: 'scale', x: 190, y: 455, note: '5.8 GHz 1 km 口径的地面光斑达 4.51 km。' },

  // Escape mainline (Center band)
  { id: 'c.cancel', label: '反向电流抵消', type: 'concept', section: '1.2', mainline: 'escape', x: 340, y: 120, note: 's ≪ λ 时平行双线远场相消，因子 2sin(πs/λ)。' },
  { id: 'c.open', label: '双线张开成振子', type: 'concept', section: '1.2', mainline: 'escape', x: 340, y: 205, note: '两臂张开至 180°，空间电流同向相加。' },
  { id: 'c.rrad', label: '辐射电阻', type: 'concept', section: '1.2', mainline: 'escape', x: 340, y: 295, note: 'P_rad = ½|I|² R_rad，半波振子 73.08 Ω。' },
  { id: 'c.accel', label: '加速电荷才辐射', type: 'theorem', section: '1.3', mainline: 'escape', x: 475, y: 120, note: '匀速电荷不辐射，加速度是辐射的唯一源头。' },
  { id: 'c.kink', label: '场线扭结与横向场', type: 'concept', section: '1.3', mainline: 'escape', x: 475, y: 205, note: 'Thomson 几何：Eθ ∝ a·sinθ / r。' },
  { id: 'c.sintheta', label: 'sinθ 与轴向哑区', type: 'concept', section: '1.3', mainline: 'escape', x: 430, y: 295, note: '沿加速度方向横向错位为零，振子两端是哑区。' },
  { id: 'c.larmor', label: 'Larmor 公式', type: 'theorem', section: '1.3', mainline: 'escape', x: 525, y: 295, note: 'P = q²a²/(6πε₀c³)，辐射总功率与距离无关。' },
  { id: 'c.dispcur', label: '位移电流', type: 'concept', section: '1.4', mainline: 'escape', x: 640, y: 120, note: 'ε₀∂E/∂t，随时间变化的电场本身可激发涡旋磁场。' },
  { id: 'c.relay', label: '电场与磁场耦合', type: 'concept', section: '1.4', mainline: 'escape', x: 640, y: 205, note: '两条旋度方程联立可得到波动方程。' },
  { id: 'c.c_eta', label: '波速 c 与波阻抗 η₀', type: 'theorem', section: '1.4', mainline: 'escape', x: 640, y: 295, note: 'c = 1/√(μ₀ε₀)，η₀ = √(μ₀/ε₀) = 376.73 Ω。' },
  { id: 'c.retard', label: '滞后效应', type: 'concept', section: '1.3', mainline: 'escape', x: 560, y: 385, note: '场的变化以有限光速传播，t_r = t − r/c。' },

  // Ledger mainline (Right-center column)
  { id: 'c.oneoverr', label: '能量守恒与 1/r', type: 'theorem', section: '1.5', mainline: 'ledger', x: 790, y: 120, note: '球面面积 ∝ r² 逼出 S ∝ 1/r²、|E| ∝ 1/r。' },
  { id: 'c.nearfar', label: '三项等幅 λ/2π', type: 'concept', section: '1.5', mainline: 'ledger', x: 790, y: 215, note: 'kr = 1 处三项平手，|Q|/P = 1/(kr)³。' },
  { id: 'c.db', label: 'dB 与 dBm 定量核算', type: 'method', section: '1.6', mainline: 'ledger', x: 790, y: 310, note: '乘法变加法：+10 dB = ×10，0 dBm = 1 mW。' },
  { id: 'c.chain', label: '无线系统能量旅程', type: 'concept', section: '1.6', mainline: 'ledger', x: 790, y: 395, note: '从发射机经馈线、天线、空间到达接收机的完整链路。' },
  { id: 'c.freqsel', label: '工程选频权衡', type: 'engineering', section: '1.7', mainline: 'ledger', x: 690, y: 465, note: '在天线尺寸、路径损耗、带宽与穿透深度之间做决策。' },

  // Forward exit column (Rightmost)
  { id: 'fwd.ch02', label: '▶ 第 2 章 滞后势与基本振子', type: 'application', chapter: '第 2 章', mainline: 'forward', x: 990, y: 105, note: '从麦克斯韦方程严格推出赫兹偶极子三项精确场。' },
  { id: 'fwd.ch03', label: '▶ 第 3 章 增益与弗里斯公式', type: 'application', chapter: '第 3 章', mainline: 'forward', x: 990, y: 180, note: '为方向图、增益、匹配和链路瀑布每格建立严格定义。' },
  { id: 'fwd.ch04', label: '▶ 第 4 章 半波振子与线天线', type: 'application', chapter: '第 4 章', mainline: 'forward', x: 990, y: 255, note: '拉长、折叠、八木天线，以及电小天线 Chu 极限。' },
  { id: 'fwd.ch05', label: '▶ 第 5 章 干涉与阵列天线', type: 'application', chapter: '第 5 章', mainline: 'forward', x: 990, y: 330, note: '与双线反向抵消相对，利用多阵元相长干涉可实现灵活的电子波束扫描与赋形。' },
  { id: 'fwd.ch09', label: '▶ 第 9 章 自由空间与近地传播', type: 'application', chapter: '第 9 章', mainline: 'forward', x: 990, y: 405, note: '路径损耗、菲涅耳余隙、双径反射与地形绕射。' },
  { id: 'fwd.ch10', label: '▶ 第 10 章 大气吸收与雨衰', type: 'application', chapter: '第 10 章', mainline: 'forward', x: 990, y: 480, note: '水汽/氧气谱线吸收、雨衰统计与星地链路可用度。' },
];

export const KG_EDGES: KgEdge[] = [
  { from: 'ext.phasor', to: 'c.wavelength', type: 'prereq' },
  { from: 'c.wavelength', to: 'c.medium', type: 'derives' },
  { from: 'c.wavelength', to: 'c.esize', type: 'derives' },
  { from: 'c.esize', to: 'c.lumped', type: 'explains', note: 'ℓ/λ < 0.1 时相位差 < 36°' },
  { from: 'c.esize', to: 'c.cancel', type: 'explains', note: 's ≪ λ → 抵消彻底' },
  { from: 'c.cancel', to: 'c.open', type: 'derives' },
  { from: 'c.open', to: 'c.rrad', type: 'derives' },
  { from: 'ext.coulomb', to: 'c.accel', type: 'prereq' },
  { from: 'c.retard', to: 'c.kink', type: 'explains', note: '消息以光速传播' },
  { from: 'c.accel', to: 'c.kink', type: 'derives' },
  { from: 'c.kink', to: 'c.sintheta', type: 'derives' },
  { from: 'c.kink', to: 'c.larmor', type: 'derives' },
  { from: 'c.open', to: 'c.accel', type: 'explains', note: '电流 = 来回加速的电荷' },
  { from: 'ext.faraday', to: 'c.dispcur', type: 'prereq' },
  { from: 'c.dispcur', to: 'c.relay', type: 'derives' },
  { from: 'c.relay', to: 'c.c_eta', type: 'derives' },
  { from: 'c.relay', to: 'c.retard', type: 'explains' },
  { from: 'c.dispcur', to: 'c.lumped', type: 'explains', note: '忽略位移电流 = 准静态' },
  { from: 'c.kink', to: 'c.oneoverr', type: 'explains', note: '横向场 ∝ r·(1/r²)' },
  { from: 'c.oneoverr', to: 'c.nearfar', type: 'derives' },
  { from: 'c.nearfar', to: 'c.chain', type: 'explains' },
  { from: 'c.db', to: 'c.chain', type: 'prereq' },
  { from: 'c.wavelength', to: 'c.freqsel', type: 'tradeoff', note: '天线尺寸 ↔ 路径损耗' },
  { from: 'c.chain', to: 'c.freqsel', type: 'applies' },
  { from: 'c.esize', to: 'fr.thz', type: 'applies' },
  { from: 'c.wavelength', to: 'fr.sbsp', type: 'applies' },
  { from: 'c.oneoverr', to: 'fwd.ch02', type: 'forward' },
  { from: 'c.nearfar', to: 'fwd.ch02', type: 'forward' },
  { from: 'c.chain', to: 'fwd.ch03', type: 'forward' },
  { from: 'c.open', to: 'fwd.ch04', type: 'forward' },
  { from: 'c.cancel', to: 'fwd.ch05', type: 'forward', note: '抵消的反面是相长' },
  { from: 'c.chain', to: 'fwd.ch09', type: 'forward' },
  { from: 'fr.thz', to: 'fwd.ch10', type: 'forward' },
];

