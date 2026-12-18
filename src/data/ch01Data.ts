import { introSections } from './ch01Outline.ts';
export type MainlineKey = 'scale' | 'escape' | 'ledger';

export interface SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: MainlineKey;
  duration: string;
}

export const CH01_SECTIONS: SectionMeta[] = introSections.map(([num, title, mainline, minutes]) => ({
  id: 's' + num.replace('.', '-'), num, title, shortTitle: title, mainline, duration: '约 ' + minutes + ' 分钟',
}));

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
    gist: '比较结构长度与波长，估算传播带来的相位变化。',
    section: '1.7',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{lam}{\\lambda_0}=\\frac{c}{\\T{geom}{f}},\\qquad c=299\\,792\\,458\\ \\mathrm{m/s}',
        narration: '波在一个周期内前进的距离就是波长。在真空中，频率越高，周期越短，波长也越短。',
        sandboxActionLabel: '同步到 S1：2.45 GHz 真空',
        sandboxPreset: { freqHz: 2.45e9, mediumOn: false },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'v=\\frac{c}{\\sqrt{\\T{amp}{\\varepsilon_r}}}\\quad\\Longrightarrow\\quad \\boxed{\\T{lam}{\\lambda_d}=\\frac{\\lambda_0}{\\sqrt{\\T{amp}{\\varepsilon_r}}}}',
        narration: '波从真空进入静止、均匀的无耗非磁性介质。频率不变，波速和波长都变为原来的 1/√εr。',
        sandboxActionLabel: '同步到 S1：打开 FR-4 (εr = 4.4)',
        sandboxPreset: { freqHz: 2.45e9, mediumOn: true, epsR: 4.4 },
        checkpoint: {
          type: 'mcq',
          prompt: '2.45 GHz 的波从空气进入静止、无耗的非磁性介质，εr = 4。以下哪一项不变？',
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
        narration: '行波沿传播方向走过距离 ℓ，累积的相位变化为 kℓ，k 是波数。这里用 ℓ/λ 表示电尺寸。导线上若存在反射，实际电流还要看各列波怎样叠加。',
        sandboxActionLabel: '同步到 S1：叠加结构 ℓ = 0.5λ',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.5 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{\\T{geom}{\\ell}}{\\T{lam}{\\lambda}}<0.1\\quad\\Longrightarrow\\quad \\T{phase}{\\Delta\\phi}<36^\\circ',
        narration: '十分之一波长对应 36° 的传播相移。能否忽略它，取决于设计允许的误差。如果相移不可忽略，便要考虑沿线分布的电压和电流。',
        approx: { id: 'A1', drop: '传播相移 kℓ', condition: 'kℓ 小于允许的相位误差（弧度）', meter: 'S1' },
        sandboxActionLabel: '观察 ℓ = 0.05λ 时的相移',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.05 },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{geom}{\\ell}_{\\text{单极子}}\\approx\\frac{\\T{lam}{\\lambda}}{4},\\qquad \\T{geom}{\\ell}_{\\text{对称振子}}\\approx\\frac{\\T{lam}{\\lambda}}{2}',
        narration: '在理想导电平面上方，直立单极子常取约四分之一波长。自由空间中的半波对称振子有两臂，各约四分之一波长。这些尺寸只供初步估算，实际辐射还取决于电流的分布与叠加。',
        sandboxActionLabel: '同步到 S1：谐振尺度 ℓ = 0.25λ',
        sandboxPreset: { showStructure: true, ellOverLambda: 0.25 },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\begin{array}{l|cccccc} f & 1\\,\\mathrm{MHz} & 100\\,\\mathrm{MHz} & 900\\,\\mathrm{MHz} & 2.45\\,\\mathrm{GHz} & 28\\,\\mathrm{GHz} & 300\\,\\mathrm{GHz}\\\\\\hline \\lambda_0 & 299.8\\,\\mathrm m & 2.998\\,\\mathrm m & 33.31\\,\\mathrm{cm} & 12.24\\,\\mathrm{cm} & 10.71\\,\\mathrm{mm} & 0.999\\,\\mathrm{mm}\\\\ \\lambda_0/4 & 74.95\\,\\mathrm m & 74.95\\,\\mathrm{cm} & 8.33\\,\\mathrm{cm} & 3.06\\,\\mathrm{cm} & 2.68\\,\\mathrm{mm} & 0.25\\,\\mathrm{mm} \\end{array}',
        narration: '用 300 除以频率的兆赫数，就能估算自由空间波长的米数。',
        why: '工程常用近似式 λ[m] ≈ 300 / f[MHz]，由 c = 299 792 458 m/s 舍入得到，相对误差仅 0.07%。',
      },
    ],
    recap: [
      '静止、均匀的无耗非磁性介质中，频率由波源决定，波长为自由空间波长的 1/√εr。',
      '用 ℓ/λ 估算传播相移。四分之一波长和半波长是两种常见的天线设计参考长度。',
    ],
  },

  D2: {
    id: 'D2',
    title: '抵消，以及抵消的失败',
    gist: '先找出靠得很近的平衡双线为何很少辐射，再看两臂张开后各方向的场怎样变化。',
    section: '1.6',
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
          prompt: '保持频率和电流分布不变，将双线间距由 s 增至 2s，且 2s ≪ λ。辐射功率约变为原来的几倍？',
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
        narration: '把两臂拉直。电流从一臂流向馈点，再从馈点流入另一臂。两臂上的电流在空间中指向相同，沿垂直于振子轴线的方向观察，它们的远场同相叠加。',
        sandboxActionLabel: '同步到 S2：张开成 180° 半波振子',
        sandboxPreset: { gamma: 180, armLambda: 0.25 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\T{beam}{P_{\\mathrm{rad}}}=\\tfrac12|\\T{current}{I}|^2\\,\\T{rr}{R_{\\mathrm{rad}}}',
        narration: '这里 I 表示馈点电流峰值。定义辐射电阻，使它在同一电流下吸收的平均功率恰好等于天线的总辐射功率。导线发热要另用损耗电阻描述。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\begin{array}{c|ccccccc} \\gamma & 0^\\circ & 30^\\circ & 60^\\circ & 90^\\circ & 120^\\circ & 150^\\circ & 180^\\circ\\\\\\hline R_{\\mathrm{rad}}/\\Omega & 0 & 5.82 & 20.98 & 40.03 & 57.35 & 69.01 & 73.08 \\end{array}',
        narration: '每臂长 λ/4，假设电流沿臂呈正弦分布。表中的 0° 指两臂完全重合的理想极限。实验台在并拢时还允许设置有限间距，因而能看到残余场。',
        why: '将各方向的辐射强度对立体角积分，再由馈点电流求出辐射电阻。取自由空间波阻抗约 376.73 Ω 得 73.08 Ω，取近似值 120π Ω 得 73.13 Ω。',
      },
    ],
    recap: [
      '平衡双线上等大反向的电流相距很近时，远场近乎抵消。间距与波长之比决定路径差能引入多大的相位变化。',
      '两臂张开到 180° 时两臂电流在空间同向，半波振子辐射电阻达 73.08 Ω。',
    ],
  },

  D3: {
    id: 'D3',
    title: 'Thomson 的几何论证',
    gist: '电荷短暂加速后，远处需要多久才能感受到这种变化？用薄壳内外的场线方向，估算低速电荷的辐射场。',
    section: '1.4',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 't<0:\\ \\text{静止}\\qquad 0<t<\\T{phase}{\\tau}:\\ \\text{加速度}\\ \\T{current}{a}\\qquad t>\\T{phase}{\\tau}:\\ \\text{匀速}\\ \\Delta v=\\T{current}{a}\\T{phase}{\\tau}\\ (\\ll c)',
        narration: '电荷先静止，被推了很短的一下，之后匀速前进。',
        sandboxActionLabel: '观察加速开始后的场线（t = 0.2）',
        sandboxPreset: { preset: 'kick', vOverC: 0.05, tau: 0.5, t: 0.2 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'r>ct:\\ \\text{仍为原来的静电场}\\qquad r\\lesssim c(t-\\T{phase}{\\tau}):\\ \\text{近似为匀速运动的场}',
        narration: '以出发点为原点，忽略加速期间很小的位移。球壳之外，观察者还没有收到电荷开始运动的信息。球壳之内，场线已随匀速运动的电荷改变方向。',
        sandboxActionLabel: '同步到 S3：观察光速波前 (t = 5.5)',
        sandboxPreset: { preset: 'kick', vOverC: 0.05, tau: 0.5, t: 5.5 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{壳内外场线错开：}\\ \\T{off}{\\Delta v\\,t\\,\\sin\\theta}\\qquad\\text{壳的厚度：}\\ \\T{thick}{c\\,\\tau}',
        narration: '在速度远小于光速、观察时刻 t 远大于加速时间 τ 时，过渡层厚度约为 cτ。沿与加速度成 θ 角的方向看，新旧场线的横向错位约为 Δv·t·sinθ。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{\\T{efield}{E_\\theta}}{\\T{efield}{E_r}}\\approx\\frac{\\Delta v\\,t\\sin\\theta}{c\\,\\T{phase}{\\tau}}=\\frac{\\T{current}{a}\\,t\\sin\\theta}{c}\\ \\approx\\ \\frac{\\T{current}{a}\\,r\\sin\\theta}{c^{2}}',
        narration: '电场方向与场线相切。把横向错位除以过渡层厚度，可估算横向与径向电场之比。在波前附近，t 约为 r/c。',
        approx: { id: 'A3', drop: '相对论修正与壳厚内的弯曲', condition: 'Δv ≪ c 且 t ≫ τ', meter: 'S3' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{efield}{E_r}\\approx\\frac{q}{4\\pi\\varepsilon_0 r^{2}}\\ \\Longrightarrow\\ \\boxed{\\T{efield}{E_\\theta}\\approx\\frac{q\\,\\T{current}{a}\\,\\sin\\theta}{4\\pi\\varepsilon_0\\,c^{2}\\,r}}',
        narration: '在这一低速近似下，径向场可用库仑场估算。代入上一步的比值，就得到随距离按 1/r 衰减的横向辐射场。其中 a 取发出这段扰动时的加速度。',
        checkpoint: {
          type: 'mcq',
          prompt: '沿着加速度的方向（θ = 0）看过去，横向场是多少？',
          options: ['A. 最大', 'B. 零', 'C. 与 θ = 90° 相同'],
          answer: 'B',
          feedback: {
            A: '正对加速度方向时，新旧位置在视线上重合，场线没有横向错位。',
            B: '正确。沿加速度方向看，横向投影为零。即使电荷在加速，这个方向也测不到它的辐射场。',
            C: 'sinθ 在 0° 为零、在 90° 为一。',
          },
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\T{beam}{S}=\\frac{E_\\theta^{2}}{\\eta_0},\\qquad \\T{beam}{P}=\\oint S\\,r^{2}\\,d\\Omega=\\frac{q^{2}a^{2}}{16\\pi^{2}\\varepsilon_0c^{3}}\\underbrace{\\oint\\sin^{2}\\theta\\,d\\Omega}_{8\\pi/3}=\\boxed{\\frac{q^{2}a^{2}}{6\\pi\\varepsilon_0c^{3}}}',
        narration: '对低速点电荷的辐射能流作球面积分，场强平方中的 1/r² 与面积中的 r² 抵消。这就是拉莫尔公式。对同一电荷，辐射功率与加速度的平方成正比。',
        why: '用到自由空间波阻抗 η₀ = 1/(ε₀c)（瞬时场无 1/2 因子），以及球面积分 ∮sin²θ dΩ = 2π∫₀^π sin³θ dθ = 8π/3。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{辐射场的三个基本特征：}\\quad \\propto \\T{current}{a}\\qquad \\propto \\frac{1}{\\T{geom}{r}}\\qquad \\propto \\sin\\theta',
        narration: '这三条规律描述低速点电荷。分析整副天线时，还要把不同位置电荷产生的场按各自的方向和相位叠加。',
        sandboxActionLabel: '同步到 S3：简谐振荡 + 横向着色',
        sandboxPreset: { preset: 'oscillate', vOverC: 0.3, highlightTransverse: true },
      },
    ],
    recap: [
      '真空中，匀速直线运动的单个电荷不辐射。速度的大小或方向改变时，就有加速度。',
      '低速点电荷的辐射场幅度与加速度大小成正比，按 1/r 衰减，随观察方向按 sinθ 变化。',
    ],
  },

  D4: {
    id: 'D4',
    title: '麦克斯韦耦合机制',
    gist: '从描述电场和磁场变化的两条定律出发，求真空中的波速与电场、磁场的幅度比。',
    section: '1.3',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\frac{\\partial \\T{efield}{E_y}}{\\partial x}=-\\mu_0\\,\\frac{\\partial \\T{hfield}{H_z}}{\\partial t}\\qquad\\text{（法拉第定律：变化磁场激发涡旋电场）}',
        narration: '考察沿 x 轴传播的一维平面波：磁场随时间变化时，电场在空间上产生相应的梯度。',
        sandboxActionLabel: '打开单步模式，观察磁场更新',
        sandboxPreset: { mode: 'stepwise', displacementOn: true, halfStep: 'faraday' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\frac{\\partial \\T{hfield}{H_z}}{\\partial x}=-\\T{disp}{\\varepsilon_0\\,\\frac{\\partial E_y}{\\partial t}}\\qquad\\text{（安培–麦克斯韦定律：变化电场激发涡旋磁场）}',
        narration: '在真空的无源区域，电场的时间变化率乘以 ε₀ 就是位移电流密度。即使没有传导电流，磁场也可以随位置变化。',
        sandboxActionLabel: '打开单步模式，观察电场更新',
        sandboxPreset: { mode: 'stepwise', displacementOn: true, halfStep: 'ampere' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\frac{\\partial^{2}\\T{efield}{E_y}}{\\partial x^{2}}=\\mu_0\\varepsilon_0\\,\\frac{\\partial^{2}\\T{efield}{E_y}}{\\partial t^{2}}',
        narration: '消去磁场，就得到电场满足的波动方程。等号两边分别是对位置和时间的二阶导数，中间的系数决定了传播速度。',
        why: '对第一式求 ∂/∂x，对第二式求 ∂/∂t，两式代入即可消去 H_z。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\T{efield}{E_y}=f(x-ct),\\qquad \\boxed{c=\\frac{1}{\\sqrt{\\mu_0\\varepsilon_0}}}=2.998\\times10^{8}\\ \\mathrm{m/s}',
        narration: '试把一列沿 x 轴正向平移的波代入方程。对时间求两次导数会带出因子 c²，因此 μ₀ε₀c² 须等于 1。解得的传播速度正是光速。',
        sandboxActionLabel: '同步到 S4：单脉冲自由飞行',
        sandboxPreset: { mode: 'run', source: 'pulse', displacementOn: true },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\frac{\\T{efield}{E_y}}{\\T{hfield}{H_z}}=\\sqrt{\\frac{\\mu_0}{\\varepsilon_0}}=\\boxed{\\T{amp}{\\eta_0}=376.73\\ \\Omega}',
        narration: '沿 x 轴正向传播的单列真空平面波中，电场和磁场同相，幅度之比为自由空间波阻抗。加入反射波以后，合成场的幅度比会随位置改变。',
        checkpoint: {
          type: 'numeric',
          prompt: '真空中一列均匀平面行波的电场幅度为 1 V/m，磁场幅度约为多少 mA/m？',
          answer: 2.654,
          tolerance: 0.03,
          feedback: {
            correct: '1 V/m 除以 376.73 Ω 约为 0.002654 A/m，也就是 2.654 mA/m。',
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
        narration: '删去这一项后，方程失去了描述行波的二阶时间导数。作为对照，实验台还画出忽略传播延迟的波形。沿传播方向移动探针，比较两条曲线的相位差。',
        approx: { id: 'A4', drop: '对照图中行波的相位延迟 k|x|', condition: '单频稳态下 k|x| ≪ 1', meter: 'S4' },
        sandboxActionLabel: '比较有无传播延迟的波形',
        sandboxPreset: { mode: 'run', displacementOn: false, overlayBoth: true },
      },
    ],
    recap: [
      '真空中的位移电流密度等于 ε₀ 乘以电场的时间变化率，不需要有带电粒子穿过。',
      '两条场方程共同描述波的传播。计算中交错更新电场与磁场，物理上真空中的单列平面行波仍然是电场和磁场同相。',
    ],
  },

  D5: {
    id: 'D5',
    title: '距离加倍，远区场幅为何减半？',
    gist: '沿同一方向向远处移动，穿过同一束立体角的平均功率保持不变。由此推算远区场幅怎样随距离变化。',
    section: '1.4',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\oint_{S_r} \\T{beam}{\\langle S_r\\rangle}\\,dA=\\T{beam}{P_{\\mathrm{rad}}}',
        narration: '考虑自由空间中的孤立天线。正弦稳态下，取包围整个天线的任一球面，将径向能流密度的周期平均值对球面积分，结果都等于总辐射功率。瞬时能流则可能来回变化。',
        approx: { id: 'A5', drop: '介质损耗', condition: '无耗自由空间（大气吸收见第 10 章）', meter: 'S5' },
        sandboxActionLabel: '同步到 S5：观察球面 r = 2λ',
        sandboxPreset: { rLambda: 2.0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'dA=r^2\\,d\\Omega,\\qquad \\T{beam}{\\langle S_r\\rangle}=\\frac{U(\\theta,\\varphi)}{r^2}',
        narration: '在远区，同一方向的辐射强度 U 已不随距离改变。立体角 dΩ 内的功率为 U dΩ，除以球面上对应的面积 r² dΩ，就得到径向平均功率密度。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{beam}{\\langle S_r\\rangle}=\\frac{|\\T{efield}{E}|^{2}}{2\\eta_0}\\ \\Longrightarrow\\ \\boxed{|\\T{efield}{E}|\\propto\\frac{1}{r}},\\qquad |\\T{hfield}{H}|=\\frac{|E|}{\\eta_0}\\propto\\frac{1}{r}',
        narration: '远区的局部场接近平面行波。以峰值表示场幅，平均功率密度等于电场幅度的平方除以 2η₀。沿同一非零辐射方向，电场和磁场幅度都按 1/r 衰减。',
        checkpoint: {
          type: 'mcq',
          prompt: '在自由空间远区，沿同一非零辐射方向将距离加倍，电场幅度和平均功率密度分别变为原来的多少？',
          options: ['A. 1/2 和 1/4', 'B. 1/4 和 1/16', 'C. 1/2 和 1/2', 'D. 1/4 和 1/4'],
          answer: 'A',
          feedback: {
            A: '正确！辐射电场 ∝ 1/r（减半），功率密度 S ∝ |E|² ∝ 1/r²（降为 1/4，即 −6.02 dB）。',
            B: '1/r² 是远区功率密度的距离规律。求场幅时要开平方。',
            C: '远区平均功率密度与场幅的平方成正比。',
            D: '电场按 1/r 衰减，而非 1/r²。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '|\\T{efield}{E}|\\propto r^{-2},\\quad |\\T{hfield}{H}|\\propto r^{-2}\\quad\\Longrightarrow\\quad \\oint|\\T{beam}{\\mathbf E\\times\\mathbf H}|\\,dA=O(r^{-2})\\to 0',
        narration: '假设电场和磁场都只剩按 1/r² 衰减的项。它们的叉积至多按 1/r⁴ 的量级变化，再乘上球面积，仍会趋于零。因此这类场项无法单独解释远处持续收到的功率。',
        sandboxActionLabel: '同步到 S5：拉入近场 r = 0.05λ',
        sandboxPreset: { rLambda: 0.05, chartMode: 'power' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{efield}{E_\\theta}=\\frac{j\\eta_0 k I\\ell\\,\\sin\\theta}{4\\pi r}\\Big[\\,\\T{t1}{1}+\\T{t2}{\\frac{1}{jkr}}-\\T{t3}{\\frac{1}{(kr)^{2}}}\\Big]e^{-jkr}',
        narration: '赫兹偶极子的横向电场有三项。Iℓ 表示电流元的电流与长度之积，θ 从电流元轴线量起，k = 2π/λ。先看距离的影响，再留意各项相位的差别。',
        why: '方括号外的 1/r 与括号内三项分别相乘，便得到 1/r、1/r²、1/r³ 三种衰减规律。第 2 章将从场方程推导这一结果。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\T{t1}{1}=\\Big|\\T{t2}{\\tfrac{1}{kr}}\\Big|=\\T{t3}{\\tfrac{1}{(kr)^{2}}}\\iff kr=1\\iff \\boxed{r=\\frac{\\lambda}{2\\pi}\\approx0.159\\,\\lambda}',
        narration: '沿非轴向观察时，三项在 kr = 1 处幅度相同，相位却不同。继续远离电流元，感应项和准静态项逐渐减弱，辐射项所占的比重逐渐增大。',
        sandboxActionLabel: '观察三项等幅处 r ≈ 0.159λ',
        sandboxPreset: { rLambda: 0.15915, chartMode: 'terms' },
      },
    ],
    recap: [
      '在无耗自由空间的远区，沿固定方向，辐射场幅度按 1/r 衰减，平均功率密度按 1/r² 衰减。',
      'r = λ/(2π) 是赫兹偶极子横向电场三项等幅的特征距离。实际天线的远场起点还取决于尺寸和允许的误差。',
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

export const MISCONCEPTIONS: Record<'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9', MisconceptionItem> = {
  M1: {
    id: 'M1',
    section: '1.8',
    myth: '“频率越高，信号穿透力越强、传得越远。”',
    truth: '固定收发增益、发射功率和距离，自由空间路径损耗随频率的平方增大。从 2.4 GHz 到 28 GHz，多出约 21.3 dB。这是因为接收天线的有效口径随波长的平方缩小。穿过材料时，还要另算吸收和反射。',
    question: '先记录 2.4 GHz 时的接收功率，再只将频率调到 28 GHz。能否把读数的变化解释成空气吸收？',
    actionLabel: '在 S6 里切到 28 GHz 对比',
    targetSandbox: 'S6',
    preset: { freqHz: 28e9 },
  },
  M2: {
    id: 'M2',
    section: '1.1',
    myth: '“天线把电子发射到空中，电磁波是飞出去的电子。”',
    truth: '普通金属天线工作时，导体内的电子随交变电流往复运动。能量通过变化的电磁场传到接收端，电子无须穿过两部设备之间的空间。',
    question: '在 S3 里看猛推预设：电荷只走了多远？场线上的扭结波前又飞了多远？',
    actionLabel: '在 S3 中高亮电荷轨迹与波前',
    targetSandbox: 'S3',
    preset: { preset: 'kick', vOverC: 0.3, tau: 0.5, showWavefront: true, showGhost: true },
  },
  M3: {
    id: 'M3',
    section: '1.4',
    myth: '“只要有电流就有辐射，直流也会辐射。”',
    truth: '稳定直流电路的宏观电荷和电流分布不随时间改变，因此没有持续的电磁辐射。接通或断开的瞬间，电流发生变化，可能出现短暂辐射。对于单个电荷，即使速率不变，改变运动方向也会产生加速度。',
    question: '先观察匀速直线运动的电荷，再切换到急刹车。两幅图的场线有什么差别？',
    actionLabel: '在 S3 里看匀速电荷',
    targetSandbox: 'S3',
    preset: { preset: 'uniform', vOverC: 0.3 },
  },
  M4: {
    id: 'M4',
    section: '1.6',
    myth: '“传输线不辐射，是因为外面包着屏蔽层或绝缘皮。”',
    truth: '在间距远小于波长的平衡双线上，等大反向电流产生的两路远场近乎抵消。间距为 0.01λ 时，沿间距方向观察，场幅比单根线低约 24 dB。若电流不平衡，或间距不再很小，残余辐射就可能增强。',
    question: '把 S2 保持并拢态，直接将双线间距 s 从 0.01λ 拉到 0.25λ：沿间距方向的远场幅度为什么增大了约 27 dB？',
    actionLabel: '在 S2 里把间距拉到 0.25λ',
    targetSandbox: 'S2',
    preset: { gamma: 0, s: 0.25 },
  },
  M5: {
    id: 'M5',
    section: '1.4',
    myth: '“近场就是离天线近的地方，场也按 1/r 衰减，只是更强一点。”',
    truth: '赫兹偶极子附近的横向电场还包含 1/r² 感应项和 1/r³ 准静态项。取 r = 0.05λ，穿过球面的无功功率绝对值约为有功功率的 32.25 倍。即便如此，向外传输的平均功率仍然存在。',
    question: '把观察球面拉到 0.05λ，切换到复功率图，再逐渐增大距离。有功功率和无功功率的绝对值，哪一项几乎没有变化？',
    actionLabel: '在 S5 里拉到 0.05λ 看复功率',
    targetSandbox: 'S5',
    preset: { rLambda: 0.05, chartMode: 'power' },
  },
  M6: {
    id: 'M6',
    section: '1.2',
    myth: '“位移电流就是有真实电荷穿过真空流过去了。”',
    truth: '真空中，位移电流密度等于 ε₀ 乘以电场的时间变化率。它与传导电流密度都出现在安培–麦克斯韦定律中，即使没有电荷穿过观察面，这一项也可以存在。',
    question: '在起点把曲面从导线换到间隙，再停到 T/4。哪一次板上电荷最多？哪一次电位移通量变得最快？',
    actionLabel: '回到两张曲面，比较起点和 T/4',
    targetSandbox: 'capacitor-surfaces',
    preset: {},
  },
  M9: {
    id: 'M9',
    section: '1.3',
    myth: '“程序先更新磁场再更新电场，所以行波中的两个场总差半步。”',
    truth: '慢动作把两组场量放在交错的时间和空间位置计算。同一地点的真空单向平面波，电场和磁场同时过零。要比较它们的相位，先对齐测量位置和时刻。',
    question: '在 S4 连续执行几个半步，看哪一行更新。再用“定格正弦”回到同一时刻，比较探针处电场和磁场的大小。',
    actionLabel: '在 S4 里单步观察安培半步',
    targetSandbox: 'S4',
    preset: { mode: 'stepwise', displacementOn: true, source:'sine', probeX:2, overlayBoth:false },
  },
  M7: {
    id: 'M7',
    section: '1.6',
    myth: '“天线做得越长，辐射越强，效果一定越好。”',
    truth: '改变振子长度，也会改变沿线的电流分布。在正弦电流模型中，总长超过 λ 的直振子会出现反相电流段，方向图可能分裂出多个波瓣。要判断通信效果，还得看接收机所在的方向。',
    question: '将 S2 中的单臂长度由 0.25λ 增至 0.75λ（总长 1.5λ）：此时方向图是否仍保持光滑的环形（圆环面）形态？',
    actionLabel: '在 S2 里把臂长拉到 0.75λ',
    targetSandbox: 'S2',
    preset: { gamma: 180, armLambda: 0.75 },
  },
  M8: {
    id: 'M8',
    section: '1.7',
    myth: '“手机天线那么小，是因为手机发射功率小。”',
    truth: '固定工作频率，仅降低发射功率，波长并不会缩短。按自由空间四分之一波长估算，150 MHz 对应约 50 cm，2.4 GHz 对应约 3.12 cm。具体尺寸还与结构和周围介质有关。',
    question: '在章首标尺上比较 150 MHz 和 2.4 GHz。改变频率后，四分之一波长缩短了多少倍？',
    actionLabel: '回到章首标尺，先看 150 MHz',
    targetSandbox: 'S0',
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
    phenomenon: '假设波完全在均匀、无耗的非磁性陶瓷中传播，2.45 GHz 的四分之一波长约为 0.97 cm，自由空间中则约为 3.06 cm。',
    why: '频率保持不变，波速降为 c/√εr。同一个周期内，波向前传播的距离便更短了。',
    tradeoff: '真实天线的场还会延伸到空气中。估算缩短量时要看场的分布，设计时还要检查带宽和介质损耗。',
    targetSandbox: 'S1',
    preset: { freqHz: 2.45e9, mediumOn: true, epsR: 10 },
  },
  {
    id: 'wi-2',
    question: '如果平行双线的间距拉到四分之一波长？',
    phenomenon: '沿双线间距方向观察，远场幅度约为单根导线的 1.414 倍，即增加 3.01 dB。沿两线等程的方向，远场仍可相消。',
    why: '沿间距方向，两路波的程差为 λ/4，对应 90° 的传播相位差。再计入电流反向带来的 180°，两路等幅场恰好正交。',
    tradeoff: '设计差分走线时，减小间距有助于抑制辐射。还要检查两路电流的平衡程度与回流路径。',
    targetSandbox: 'S2',
    preset: { gamma: 0, s: 0.25 },
  },
  {
    id: 'wi-3',
    question: '同样的速度增量，用时从 0.3 增至 3 个时间单位会怎样？',
    phenomenon: '低速近似下，辐射脉冲的空间厚度约增至 10 倍。在相同的观察方向和远区距离上，峰值场幅约降到原来的 1/10。',
    why: '相同速度增量 Δv 下，加速时间 τ 拉长 10 倍，加速度 a = Δv/τ 缩小为 1/10，而 Eθ ∝ a。',
    tradeoff: '数字电路的上升沿越短，信号中的高频成分通常越多。适当放慢边沿可以减轻干扰，但必须满足电路的时序要求。',
    targetSandbox: 'S3',
    preset: { preset: 'kick', vOverC: 0.05, tau: 3.0 },
  },
  {
    id: 'wi-4',
    question: '在一维波动模型中，删去位移电流项会怎样？',
    phenomenon: '方程不再支持原来的行波。实验中的对照曲线忽略传播时间，所以同一侧各点的场随源同步变化。',
    why: '安培定律失去 ∂E/∂t 后，波动方程退化为 ∂²E/∂x² = 0，失去时间二阶导数。',
    tradeoff: '当传播相移足够小时，忽略延迟可简化估算。离开这个范围后，模型会漏掉信号到达的先后次序。',
    targetSandbox: 'S4',
    preset: { displacementOn: false, overlayBoth: true },
  },
  {
    id: 'wi-5',
    question: '如果我站到离天线只有 λ/100 的地方？',
    phenomenon: '对赫兹偶极子，kr ≈ 0.0628。非轴向的横向电场中，准静态项幅度约为辐射项的 253 倍。球面无功功率的绝对值约为有功功率的 4031 倍。',
    why: '球面无功功率与有功功率之比的绝对值为 1/(kr)³。这个比值随距离缩短迅速增大，反映了近区场与源之间的储能交换。',
    tradeoff: '近距离线圈耦合要结合线圈尺寸、位置和取向来计算，直接套用远场链路公式会漏掉重要的感应效应。',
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
    id: 'MC-signal', section: '1.1', lo: 'LO1', kind: 'mcq',
    prompt: '导线上某个截面的正弦电流刚达到正峰值。再过半个周期，哪种描述正确？',
    options: ['A. 电子从这一端抵达了基站', 'B. 电流等大反向，电子仍在局部往复漂移', 'C. 电流一定恰好为零'],
    answer: 'B',
    explanation: '相隔半个周期，同一截面的正弦电流等大反向，电子在局部往复漂移。',
    feedback: {
      A: '运动的是导体内的电荷，基站接收的是传播到那里的电磁波。',
      B: '相隔半个周期，相位相差 π。同一截面处电流的符号反转。',
      C: '从正峰值到首次过零需要四分之一周期。',
    },
  },
  {
    id: 'MC-receiver', section: '1.8', lo: 'LO6', kind: 'mcq',
    prompt: '一副短直线接收天线从与入射电场平行转到相反方向，保持其他条件不变。负载功率怎样变化？',
    options: ['A. 终点功率与起点相同', 'B. 终点功率为零', 'C. 终点功率为负值'],
    answer: 'A',
    explanation: '接收振子旋转 180° 后，电压反相，幅度不变，匹配负载得到同样的功率。',
    feedback: {
      A: '电压反相，电压幅度相同，匹配负载上的平均功率也相同。',
      B: '转动到 90° 时才出现理想零点。',
      C: '这里比较平均功率，它与感应电压幅度的平方成正比。',
    },
  },
  {
    id: 'MC-1',
    section: '1.7',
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
    section: '1.7',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '平面波从空气进入静止的低损耗非磁性陶瓷，εr = 9，波长约变为原来的多少？',
    options: ['A. 不变', 'B. 原来的 1/3', 'C. 原来的 1/9', 'D. 原来的 3 倍'],
    answer: 'B',
    feedback: {
      A: '频率不变，但波速和波长都会缩小。',
      B: '正确！λd = λ0 / √εr = λ0 / √9 = λ0 / 3，而频率保持不变。',
      C: '是除以 √εr，不是除以 εr。',
      D: '波在介质中变慢，步子变短而不是变长。',
    },
    explanation: '频率不变，波速和波长都约降至原来的 1/3。',
  },
  {
    id: 'MC-3',
    section: '1.7',
    lo: 'LO1',
    kind: 'sort',
    prompt: '用自由空间波长粗估，以 ℓ/λ = 0.1 为本题的分界值，将四个对象归入集总区或分布区。',
    sortItems: [
      { id: 'grid', label: '50 Hz 的 1 km 输电线', detail: 'λ = 6000 km → 0.00017λ', bucket: 'lumped' },
      { id: 'trace', label: '1 GHz 的 10 cm PCB 走线', detail: 'λ = 30 cm → 0.33λ（真空）', bucket: 'distributed' },
      { id: 'res', label: '100 MHz 的 3 mm 贴片电阻', detail: 'λ = 3 m → 0.001λ', bucket: 'lumped' },
      { id: 'ant', label: '2.4 GHz 的 3 cm 手机天线', detail: 'λ = 12.5 cm → 0.24λ', bucket: 'distributed' },
    ],
    explanation: '50 Hz 时，1 km 仅相当于约 0.00017 个自由空间波长。工程判断还要考虑沿线实际波速和允许的相位误差。',
  },
  {
    id: 'MC-4',
    section: '1.6',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '为什么间距很小、工作在平衡状态的平行双线辐射很弱？',
    options: [
      'A. 外面包裹了塑料绝缘皮，挡住了电磁波',
      'B. 两根线上电流等大反向且间距远小于波长，远场相互抵消',
      'C. 传输线里是直流电流',
      'D. 铜导线电阻太小，无法辐射',
    ],
    answer: 'B',
    misconceptionId: 'M4',
    feedback: {
      A: '即使去掉绝缘层，只要两路电流等大反向且间距很小，远场仍然近乎相消。',
      B: '正确！几何对称 + s ≪ λ 使两路远场几乎完全反相抵消。',
      C: '传输线承载的正是高频交变电流。',
      D: '优良导体恰恰是制作高效天线的材料。',
    },
    explanation: '抵消靠的是反向电流与极小电间距 s ≪ λ。',
  },
  {
    id: 'MC-5',
    section: '1.6',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '在本节的正弦电流模型中，将每臂 λ/4 的半波振子从 180° 折成 90°，辐射电阻大约会怎么变？',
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
      C: '完全相消要求两臂重合、电流处处等大反向。实际双线存在间距，还可能产生残余场。',
      D: '在本例中，折弯后各个方向的场重新分布。对球面积分得到的总功率降低，馈点电流不变，因此辐射电阻也降低。',
    },
    explanation: 'γ = 180° → 73.08 Ω，γ = 90° → 40.03 Ω，γ = 107° 时约为 50.36 Ω。',
  },
  {
    id: 'MC-6',
    section: '1.6',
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
      C: '反射功率沿馈线返回。辐射电阻只对应真正向外辐射的那部分功率。',
      D: '储能对应电抗 X，不消耗有功功率。',
    },
    explanation: '用馈点电流峰值 I 计算平均辐射功率时，P_rad = ½|I|² R_rad。导体的热损耗需另外计算。',
  },
  {
    id: 'MC-7',
    section: '1.4',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '在真空中，以下哪种运动的单个电荷不会产生电磁辐射？',
    options: [
      'A. 沿直线来回简谐振荡的电荷',
      'B. 在磁场中做匀速圆周运动的电子',
      'C. 以 0.8c 恒定速度做匀速直线运动的电荷',
      'D. 从 0.3c 急刹车到静止的电荷',
    ],
    answer: 'C',
    misconceptionId: 'M3',
    feedback: {
      A: '简谐振荡的电荷经过平衡位置时加速度为零，离开平衡位置后又会加速，因此一个周期内的平均辐射功率大于零。',
      B: '匀速圆周运动的速率不变，但速度方向一直在变。电荷有向心加速度，会产生辐射。',
      C: '正确！哪怕速度高达 0.8c，只要加速度为零，场线就保持笔直随电荷前进，没有任何扭结。',
      D: '减速同样属于加速运动（加速度反向），也会激发向外传播的横向扭折脉冲。',
    },
    explanation: '在真空中做匀速直线运动的单个电荷，加速度始终为零，因而不辐射。',
  },
  {
    id: 'MC-8',
    section: '1.5',
    lo: 'LO3',
    kind: 'angle-click',
    prompt: '图中低速电荷沿水平 x 轴向右加速。请在圆盘上点击横向辐射场幅度最大的方向。',
    explanation: '横向场 Eθ ∝ sinθ，在与加速度垂直的上下方向（±90°）达到最强，沿加速度轴线（0° 与 180°）为零。',
  },
  {
    id: 'MC-9',
    section: '1.5',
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
    section: '1.2',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '真空中，位移电流密度的定义是什么？',
    options: [
      'A. 电子穿过真空形成的微弱电流',
      'B. 真空介电常数乘以电场对时间的变化率',
      'C. 导体表面感应出的涡流',
      'D. 磁场对时间的变化率',
    ],
    answer: 'B',
    misconceptionId: 'M6',
    feedback: {
      A: '带电粒子的定向运动产生传导电流。在没有带电粒子的空间中，位移电流项仍然可以存在。',
      B: '正确。把电场的时间变化率乘以 ε₀，就得到了真空中的位移电流密度。',
      C: '涡流存在于导体内，位移电流在真空中同样存在。',
      D: '磁场变化感应电场对应的是法拉第定律。',
    },
    explanation: '真空中的位移电流密度为 ε₀ ∂E/∂t，量纲与传导电流密度相同。',
  },
  {
    id: 'MC-11',
    section: '1.3',
    lo: 'LO4',
    kind: 'numeric',
    prompt: '一列自由空间均匀平面行波的电场与磁场幅度之比 η₀ 约为多少 Ω？',
    answer: 376.73,
    tolerance: 2.0,
    unit: 'Ω',
    explanation: '由 η₀ = √(μ₀/ε₀) 得约 376.73 Ω，工程估算常取 377 Ω。',
  },
  {
    id: 'MC-12',
    section: '1.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '在赫兹偶极子侧面、距离为 λ/100 处，横向电场的三项中哪一项幅度最大？',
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
      D: '三项在 kr = 1 时幅度相同，题中的 kr 约为 0.0628。',
    },
    explanation: '在 kr < 1 时，横向电场中准静态项的幅度最大。随着 kr 进一步减小，它与辐射项的幅度之比按 1/(kr)² 增长。',
  },
  {
    id: 'MC-13',
    section: '1.4',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '以 13.56 MHz 的近场通信为例，自由空间中对应 kr = 1 的特征距离 r = λ/(2π) 约为多少米？',
    answer: 3.52,
    tolerance: 0.3,
    unit: 'm',
    explanation: '自由空间波长约为 22.11 m，因此 λ/(2π) 约为 3.52 m。刷卡时常见的 4 cm 远小于这个尺度。实际通信距离还受线圈尺寸、取向与耦合程度影响。',
  },
  {
    id: 'MC-14',
    section: '1.8',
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
    section: '1.8',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '自由空间远区内，其他条件不变，将收发距离增至原来的 10 倍，接收功率如何变化？',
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
    prompt: '表壳内有 4 cm 的直线空间。按自由空间四分之一波长粗估，下面哪种判断成立？',
    options: [
      'A. 700 MHz 的直线单极子能够直接放入',
      'B. 2.4 GHz 的直线单极子长度符合要求，但仍要检查匹配与辐射效率',
      'C. 1575.42 MHz 的四分之一波长约为 3 cm',
      'D. 只要直线长度超过 4 cm，这个频段就无法使用',
    ],
    answer: 'B',
    feedback: {
      A: '700 MHz 的自由空间四分之一波长约为 10.7 cm，超过了直线空间。',
      B: '正确。2.4 GHz 的四分之一波长约为 3.12 cm。几何尺寸满足要求后，还要检查装配后的电性能。',
      C: '把 1575.42 MHz 换成赫兹，代入 c/(4f)，所得长度约为 4.76 cm。',
      D: '还可以研究弯折、加载或利用表框的方案，再实测带宽与效率。',
    },
    explanation: '先用波长判断直线长度能否放下，再考虑周围介质、机壳、馈电与人体的影响。',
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
  { id: 'SRS-02', nodeId: 'c.medium', front: '进入静止、均匀的无耗非磁性介质后，波长如何变化？', back: '频率保持不变，波速和波长变为真空中相应值的 1/√εr。' },
  { id: 'SRS-03', nodeId: 'c.lumped', front: '怎样估算能否忽略一段导线上的传播延迟？', back: '比较传播相移 2πℓ/λ 与允许的相位误差。ℓ/λ = 0.1 对应 36°，精密电路往往要求更小的相移。' },
  { id: 'SRS-04', nodeId: 'c.cancel', front: '靠得很近的平衡双线为什么很少辐射？', back: '两线电流等大反向，且间距远小于波长，两路远场近乎相消。张开双线后，电流的空间取向和场的叠加随之改变。', contrastPair: ['传输线', '天线'] },
  { id: 'SRS-05', nodeId: 'c.accel', front: '低速点电荷的辐射场幅度有哪些特征？', back: '与加速度的大小成正比，随距离按 1/r 衰减，随方向按 sinθ 变化。θ 从加速度方向量起。' },
  { id: 'SRS-06', nodeId: 'c.kink', front: 'Thomson 扭结处，横向场与径向场之比 Eθ / Er = ？', back: 'Eθ / Er = a·r·sinθ / c²（Δv ≪ c、t ≫ τ 近似）。' },
  { id: 'SRS-07', nodeId: 'c.dispcur', front: '一维真空波动方程中，位移电流项起什么作用？', back: '它将电场的时间变化率与磁场的空间变化联系起来。与法拉第定律联立，可以得到描述有限速度传播的波动方程。' },
  { id: 'SRS-08', nodeId: 'c.c_eta', front: '光速 c 与自由空间波阻抗 η₀ 由哪两个常数决定？', back: 'c = 1/√(μ₀ε₀) = 299 792 458 m/s；η₀ = √(μ₀/ε₀) = 376.73 Ω。' },
  { id: 'SRS-09', nodeId: 'c.oneoverr', front: '自由空间远区的辐射场幅度为何按 1/r 衰减？', back: '同一立体角内的平均功率不变，面积随 r² 增大，平均功率密度按 1/r² 衰减。由场幅平方与平均功率密度成正比，得场幅按 1/r 衰减。' },
  { id: 'SRS-10', nodeId: 'c.nearfar', front: '对赫兹偶极子，距离 λ/(2π) 的意义是什么？', back: '在非轴向，横向电场的三项在 kr = 1 处幅度相同。它们的相位不同。真实天线的远场起点还需考虑尺寸与误差要求。', contrastPair: ['NFC/无线充电', 'Wi-Fi'] },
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
    summary: '300 GHz 对应约 1 mm 的自由空间波长。这为在芯片封装内集成多个辐射单元提供了空间。能用多宽的频带，还要看天线、收发电路和传播环境。',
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
    summary: '设地面接收点位于发射阵正下方，距离 R 为 35 786 km。若圆形口径直径 D 为 1 km、照明均匀且同相，用 2.44λR/D 估算，5.8 GHz 波束在地面的第一零点圆直径约为 4.51 km。',
    metricHighlight: '5.8 GHz，直径 1 km 的圆形口径，第一零点圆直径约 4.51 km',
  },
  {
    id: 'fr-nfc',
    title: '近场通信（NFC）与无线充电',
    updated: '2026-04',
    conceptRef: '关联 1.5　特征距离 λ/(2π)',
    forwardRef: '→ 第 2 章近场能量耦合',
    summary: '13.56 MHz 的近场通信中，4 cm 的刷卡距离远小于 λ/(2π)，读写器与卡片主要通过线圈之间的磁场耦合。感应式无线充电也利用这一原理，两组线圈的间距和对准程度都会影响效果。',
    metricHighlight: '13.56 MHz: λ/(2π) = 3.519 m',
    actionLabel: '观察近区的有功与无功功率',
    targetSandbox: 'S5',
    preset: { rLambda: 0.02, chartMode: 'power' },
  },
  {
    id: 'fr-small',
    title: '超材料与电小天线极限',
    updated: '2026-04',
    conceptRef: '关联：电尺寸 ℓ/λ (1.1 / 1.7)',
    forwardRef: '→ 第 4 章 4.7 Chu 极限',
    summary: '减小天线尺寸以后，可以用介质或加载结构调整谐振频率。但当包围天线的最小球半径 a 远小于波长时，辐射品质因数 Q 的下限会升高。设计高效率、宽带天线便更加困难。',
    metricHighlight: '电小天线的尺寸常用 ka 表示，k = 2π/λ',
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
  { id: 'c.wavelength', label: '频率与波长', type: 'concept', section: '1.7', mainline: 'scale', x: 130, y: 120, note: '自由空间中 λ₀ = c/f。' },
  { id: 'c.medium', label: '介质波长缩短', type: 'concept', section: '1.7', mainline: 'scale', x: 65, y: 205, note: '静止、均匀的无耗非磁性介质中，频率不变，λd = λ₀/√εr。' },
  { id: 'c.esize', label: '电尺寸 ℓ/λ', type: 'concept', section: '1.7', mainline: 'scale', x: 190, y: 205, note: '决定相位差 Δφ = 2πℓ/λ 与工作体制。' },
  { id: 'c.lumped', label: '集总/分布判据', type: 'concept', section: '1.7', mainline: 'scale', x: 190, y: 295, note: 'ℓ/λ = 0.1 对应 36° 的传播相移。是否可以忽略它取决于允许的误差。' },
  { id: 'fr.thz', label: '太赫兹通信', type: 'frontier', section: '1.8', mainline: 'scale', x: 80, y: 385, note: '亚毫米波长让天线进入芯片封装。' },
  { id: 'fr.sbsp', label: '太空太阳能输电', type: 'frontier', section: '1.8', mainline: 'scale', x: 190, y: 455, note: '在 35 786 km 处，直径 1 km 的均匀圆形口径在 5.8 GHz 下的第一零点圆直径约为 4.51 km。' },

  // Escape mainline (Center band)
  { id: 'c.cancel', label: '反向电流抵消', type: 'concept', section: '1.6', mainline: 'escape', x: 340, y: 120, note: '平衡双线沿间距方向的远场幅度与单线之比为 2|sin(πs/λ)|。' },
  { id: 'c.open', label: '双线张开成振子', type: 'concept', section: '1.6', mainline: 'escape', x: 340, y: 205, note: '两臂张开至 180°，空间电流同向相加。' },
  { id: 'c.rrad', label: '辐射电阻', type: 'concept', section: '1.6', mainline: 'escape', x: 340, y: 295, note: 'I 取馈点电流峰值时，P_rad = ½|I|² R_rad。理想细线半波振子约为 73.08 Ω。' },
  { id: 'c.accel', label: '加速电荷的辐射', type: 'theorem', section: '1.4', mainline: 'escape', x: 475, y: 120, note: '真空中，单个电荷做匀速直线运动时不辐射，速度方向变化也会产生加速度。' },
  { id: 'c.kink', label: '场线扭结与横向场', type: 'concept', section: '1.4', mainline: 'escape', x: 475, y: 205, note: 'Thomson 几何：Eθ ∝ a·sinθ / r。' },
  { id: 'c.sintheta', label: 'sinθ 与轴向哑区', type: 'concept', section: '1.5', mainline: 'escape', x: 430, y: 295, note: '沿加速度方向横向错位为零，振子两端是哑区。' },
  { id: 'c.larmor', label: 'Larmor 公式', type: 'theorem', section: '1.4', mainline: 'escape', x: 525, y: 295, note: '低速点电荷的总辐射功率 P = q²a²/(6πε₀c³)。' },
  { id: 'c.dispcur', label: '位移电流', type: 'concept', section: '1.2', mainline: 'escape', x: 640, y: 120, note: '真空中的位移电流密度等于 ε₀ 乘以电场的时间变化率。' },
  { id: 'c.relay', label: '电场与磁场的耦合', type: 'concept', section: '1.3', mainline: 'escape', x: 640, y: 205, note: '联立法拉第定律和安培–麦克斯韦定律可得到波动方程。' },
  { id: 'c.c_eta', label: '波速 c 与波阻抗 η₀', type: 'theorem', section: '1.3', mainline: 'escape', x: 640, y: 295, note: 'c = 1/√(μ₀ε₀)，η₀ = √(μ₀/ε₀) = 376.73 Ω。' },
  { id: 'c.retard', label: '滞后效应', type: 'concept', section: '1.4', mainline: 'escape', x: 560, y: 385, note: '场的变化以有限光速传播，t_r = t − r/c。' },

  // Ledger mainline (Right-center column)
  { id: 'c.oneoverr', label: '能量守恒与 1/r', type: 'theorem', section: '1.4', mainline: 'ledger', x: 790, y: 120, note: '在自由空间远区，沿固定方向，平均功率密度按 1/r² 衰减，辐射场幅度按 1/r 衰减。' },
  { id: 'c.nearfar', label: '三项等幅处 λ/(2π)', type: 'concept', section: '1.4', mainline: 'ledger', x: 790, y: 215, note: '赫兹偶极子横向电场的三项在非轴向、kr = 1 处等幅。球面复功率满足 |Q|/P = 1/(kr)³。' },
  { id: 'c.db', label: 'dB 与 dBm 定量核算', type: 'method', section: '1.8', mainline: 'ledger', x: 790, y: 310, note: '乘法变加法：+10 dB = ×10，0 dBm = 1 mW。' },
  { id: 'c.chain', label: '无线系统能量旅程', type: 'concept', section: '1.8', mainline: 'ledger', x: 790, y: 395, note: '从发射机经馈线、天线、空间到达接收机的完整链路。' },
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
  { from: 'c.esize', to: 'c.cancel', type: 'explains', note: 's ≪ λ 的平衡双线远场近乎相消' },
  { from: 'c.cancel', to: 'c.open', type: 'derives' },
  { from: 'c.open', to: 'c.rrad', type: 'derives' },
  { from: 'ext.coulomb', to: 'c.accel', type: 'prereq' },
  { from: 'c.retard', to: 'c.kink', type: 'explains', note: '消息以光速传播' },
  { from: 'c.accel', to: 'c.kink', type: 'derives' },
  { from: 'c.kink', to: 'c.sintheta', type: 'derives' },
  { from: 'c.kink', to: 'c.larmor', type: 'derives' },
  { from: 'c.open', to: 'c.accel', type: 'explains', note: '振子上的交变电流涉及电荷的往复运动' },
  { from: 'ext.faraday', to: 'c.dispcur', type: 'prereq' },
  { from: 'c.dispcur', to: 'c.relay', type: 'derives' },
  { from: 'c.relay', to: 'c.c_eta', type: 'derives' },
  { from: 'c.relay', to: 'c.retard', type: 'explains' },
  { from: 'c.dispcur', to: 'c.lumped', type: 'explains', note: '集总模型可忽略很小的传播延迟，仍能用电容描述位移电流' },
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

