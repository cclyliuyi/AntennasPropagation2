// Complete structured content data for Chapter 8 (strictly verbatim to Chapter 8 Spec v1.0)
import { openingTitles } from './openingTitles.ts';
import {
  DerivationSpec,
  MicroCheckSpec,
  MisconceptionItem,
  WhatIfItem,
} from './ch01Data.ts';

export type Ch08MainlineKey = 'multi' | 'simulate' | 'measure';

export interface Ch08SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: Ch08MainlineKey;
  duration: string;
}

export const CH08_SECTIONS: Ch08SectionMeta[] = [
  { id: 's8-0', num: '8.0', shortTitle: '开篇：多天线技术与现代研发流程', title: '开篇：多天线技术与现代研发流程', duration: '约 2 分钟' },
  {
    id: 's8-1',
    num: '8.1',
    shortTitle: 'MIMO 空间复用、分集与包络相关系数 ECC',
    title: 'MIMO 空间复用、分集与包络相关系数 ECC',
    mainline: 'multi',
    duration: '约 12 分钟',
  },
  {
    id: 's8-2',
    num: '8.2',
    shortTitle: '自适应波束形成（MVDR 与 LMS）',
    title: '自适应波束形成（MVDR 与 LMS）',
    mainline: 'multi',
    duration: '约 8 分钟',
  },
  {
    id: 's8-3',
    num: '8.3',
    shortTitle: '计算电磁学（FDTD、MoM 与 FEM）',
    title: '计算电磁学（FDTD、MoM 与 FEM）',
    mainline: 'simulate',
    duration: '约 9 分钟',
  },
  {
    id: 's8-4',
    num: '8.4',
    shortTitle: openingTitles['8.4'],
    title: openingTitles['8.4'],
    mainline: 'measure',
    duration: '约 9 分钟',
  },
  {
    id: 's8-5',
    num: '8.5',
    shortTitle: '物理引导的阵流形反演',
    title: '物理引导的阵流形反演',
    mainline: 'simulate',
    duration: '约 8 分钟',
  },
  {
    id: 's8-6',
    num: '8.6',
    shortTitle: '增益比较与三天线法',
    title: '增益比较与三天线法',
    mainline: 'measure',
    duration: '约 7 分钟',
  },
  {
    id: 'vna-lab',
    num: '8.7',
    shortTitle: 'VNA 校准实验台',
    title: 'VNA 校准实验台',
    mainline: 'measure',
    duration: '约 6 分钟',
  },
  {
    id: 's8-w',
    num: '8.8',
    shortTitle: '天线验证计划与方案复核',
    title: '天线验证计划与方案复核',
    mainline: 'measure',
    duration: '15–30 分钟',
  },
  { id: 's8-r', num: '8.9', shortTitle: '本章回顾与上篇知识总图', title: '本章回顾与上篇知识总图', duration: '约 3 分钟' },
];

// ============================================================
// Derivations D1 - D7 (verbatim from Spec §7.1 - §7.7)
// ============================================================
export const CH08_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '把混合信号分到正交通道',
    gist: '对信道矩阵做奇异值分解，把耦合的多天线链路变成几条独立并行通道，每条各用一次香农公式。',
    section: '8.1',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\mathbf y=\\T{H}{\\mathbf H}\\,\\mathbf x+\\mathbf n,\\qquad \\mathbf H\\in\\mathbb C^{N_r\\times N_t}',
        narration: '每根发射天线到每根接收天线都有一条路。把这些路的复增益排成矩阵，就是信道。',
        sandboxActionLabel: '同步 S1：2×2 单位阵 (20 dB)',
        sandboxPreset: { nt: 2, nr: 2, mode: 'identity', snrDb: 20 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\mathbf H=\\mathbf U\\,\\mathrm{diag}(\\T{sv}{\\sigma_1,\\sigma_2,\\dots})\\,\\mathbf V^{H}',
        narration: '奇异值分解：用 V 和 U 作发射、接收的正交基，得到互不干扰的通道。每条通道的幅度增益是奇异值，功率增益是它的平方。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\boxed{C=\\sum_{i}\\log_2\\!\\Big(1+\\frac{\\rho}{N_t}\\sigma_i^{2}\\Big)=\\log_2\\det\\!\\Big(\\mathbf I+\\frac{\\rho}{N_t}\\mathbf H\\mathbf H^{H}\\Big)}',
        narration: '等功率输入下，每个发射端口分得总功率的 1/N_t。对每个正交通道分别使用香农公式，再相加。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\mathbf H=\\mathbf I_2:\\ \\ C=2\\log_2\\!\\big(1+\\tfrac{\\rho}{2}\\big)=11.34 \\qquad \\mathbf H=\\begin{bmatrix}1&1\\\\1&1\\end{bmatrix}:\\ \\ C=\\log_2(1+2\\rho)=7.65 \\qquad(\\rho=20\\ \\mathrm{dB})',
        narration: '单位阵有两条相同的正交通道。S1 的全 1 矩阵只有一个非零奇异值 2。它没有除以根号二，所以比本节开头的同相算例多了 3 dB 接收功率，频谱效率从 6.66 升到 7.65 bit/s/Hz。',
        sandboxActionLabel: '同步 S1：切到全 1 秩亏信道',
        sandboxPreset: { nt: 2, nr: 2, mode: 'ones', snrDb: 20 },
        checkpoint: {
          type: 'mcq',
          prompt: '全 1 信道（纯视距、天线紧挨）下，2×2 比 1×1 多出来的容量来自哪里？',
          options: [
            'A. 第二条并行数据流',
            'B. 接收端合并带来的 3 dB 信噪比（阵列增益）',
            'C. 更宽的带宽',
          ],
          answer: 'B',
          feedback: {
            A: '秩为 1，只有一条管道，并没有第二条并行流。',
            B: '正确！σ₁ = 2、σ₂ = 0，功率等效加倍（+3 dB），所以容量从 6.66 仅升到 7.65 bit/s/Hz。',
            C: '频谱效率的单位是 bit/s/Hz，带宽保持不变。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{高信噪比：}\\quad C\\approx\\min(N_t,N_r)\\cdot\\log_2\\rho+\\text{常数}',
        narration: '当所有非零通道的信噪比都很高时，总信噪比每翻一倍，每条通道增加约 1 bit/s/Hz。上式给出满秩情形。',
        sandboxActionLabel: '同步 S1：4×4 瑞利散射信道',
        sandboxPreset: { nt: 4, nr: 4, mode: 'rician', kDb: -50, snrDb: 20 },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\text{视距 MIMO：}\\quad d_t\\,d_r=\\frac{\\lambda R}{N}\\ \\ \\Longrightarrow\\ \\ \\mathbf H\\ \\text{各列正交}',
        narration: '纯视距也能满秩——只要天线拉得足够开，使各路径的相位差凑成正交。60 GHz、100 米的 2×2 链路需要两端各间隔 0.5 米。',
        why: '两端平行、等间距且正对的 N 元线阵，在近轴近似下，相邻两列的相位差每跨一个接收阵元改变 2πd_t d_r/(λR)。取 2π/N 就能使相位沿圆周均匀分布，内积为零。',
        sandboxActionLabel: '同步 S1：60 GHz 视距正交几何',
        sandboxPreset: { nt: 2, nr: 2, mode: 'los_geom', losSpacingM: 0.5, snrDb: 20 },
      },
    ],
    recap: [
      'SVD 给出至多 min(N_t, N_r) 条非零正交通道。每条的功率增益是 σ_i²。',
      '非零奇异值的个数决定空间复用的理论上限。有限信噪比下，还要检查较弱通道是否可用。',
    ],
  },

  D2: {
    id: 'D2',
    title: '两根天线够不够“不同”',
    gist: '从方向图重叠积分定义 ECC，在无耗条件下导出 S 参数法，并拆解互耦吞噬的辐射效率与分集增益。',
    section: '8.1',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{rho}{\\rho_e}=\\frac{\\Big|\\displaystyle\\oint\\mathbf F_1\\cdot\\mathbf F_2^{*}\\,d\\Omega\\Big|^{2}}{\\displaystyle\\oint|\\mathbf F_1|^{2}d\\Omega\\ \\oint|\\mathbf F_2|^{2}d\\Omega}',
        narration: '来波从四面八方均匀到达时，两根天线收到的信号有多像？答案只取决于它们的（复）方向图有多重叠。这个量叫包络相关系数。',
        sandboxActionLabel: '同步 S2：d = 0.5λ 无耗振子',
        sandboxPreset: { dLambda: 0.5, lossOhm: 0, matchMode: 'conjugate', scattering: '3d' },
        approx: {
          id: 'A1',
          drop: '真实环境的非均匀来波分布（角度功率谱）与交叉极化比',
          condition: '各向同性均匀散射、两极化等功率',
          meter: 'S2 来波模型切换',
        },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{理想点天线，间距}\\ d:\\qquad \\rho_c=\\frac{\\sin kd}{kd}\\ \\ (\\text{三维均匀}),\\qquad \\rho_c=J_0(kd)\\ \\ (\\text{水平面均匀})',
        narration: '最简单的情形：两根各向同性天线。相关系数只是间距的函数——第一个零点在半波长（三维）或 0.38 波长（二维）。',
        why: 'ρ_e = |ρ_c|²。d = λ/4 时三维模型 ρ_e = 0.4053，二维模型 ρ_e = 0.2228。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\boxed{\\rho_e=\\frac{\\big|S_{11}^{*}S_{12}+S_{21}^{*}S_{22}\\big|^{2}}{\\big(1-|S_{11}|^{2}-|S_{21}|^{2}\\big)\\big(1-|S_{22}|^{2}-|S_{12}|^{2}\\big)}}',
        narration: '对无耗天线，能量守恒把方向图的重叠积分和端口的 S 参数绑在了一起——不用测方向图，只用网络分析仪就能得到 ECC。',
        sandboxActionLabel: '同步 S2：打开 30 Ω 损耗验证 A2 失效',
        sandboxPreset: { dLambda: 0.1, lossOhm: 30, matchMode: 'conjugate', scattering: '3d' },
        approx: {
          id: 'A2',
          drop: '天线自身的欧姆/介质损耗',
          condition: '辐射效率接近 100%；有耗时此式可严重低估 ECC（0.011 vs 0.525）',
          meter: 'S2 加入损耗开关与核验卡',
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\T{eta}{\\eta_{\\mathrm{tot},1}}=1-|S_{11}|^{2}-|S_{21}|^{2}',
        narration: '这里假设天线无耗，端口 2 接匹配负载。端口 1 输入的功率扣掉反射和另一个端口的输出后，剩余功率才全部用于辐射。若有发热，还得扣掉这部分。',
        checkpoint: {
          type: 'numeric',
          prompt: '天线无耗，另一端口匹配。S₁₁ 和 S₂₁ 电平分别为 −10 dB、−6 dB。总效率是百分之多少？（直接输入百分数，如 64.9）',
          answer: 64.9,
          tolerance: 0.5,
          feedback: {
            correct: '1 − 0.100 − 0.251 = 0.649（64.9%）。耦合拿走的（25%）比反射拿走的（10%）多得多。',
            wrong: '注意先把 dB 换算成线性能量比：|S11|² = 10^(-10/10) = 0.100，|S21|² = 10^(-6/10) ≈ 0.251。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{array}{c|ccc} d/\\lambda & |S_{21}|/\\mathrm{dB} & \\eta_{\\mathrm{tot}} & \\rho_e\\\\\\hline 0.50 & -13.4 & 0.952 & 0.0001\\\\ 0.25 & -9.1 & 0.862 & 0.0064\\\\ 0.10 & -4.7 & 0.585 & 0.290\\\\ 0.05 & -3.8 & 0.475 & 0.727 \\end{array}',
        narration: '两根并排的半波振子（各自匹配）。靠近时，相关系数涨得并不快——真正先垮掉的是效率。',
        sandboxActionLabel: '同步 S2：d = 0.25λ 观察效率与 ECC',
        sandboxPreset: { dLambda: 0.25, lossOhm: 0, matchMode: 'conjugate', scattering: '3d' },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'P_{\\text{中断}}(x)=\\begin{cases}1-e^{-x}&\\text{单天线}\\\\(1-e^{-x})^{2}&\\text{两路选择合并}\\\\1-e^{-x}(1+x)&\\text{两路最大比合并}\\end{cases}\\qquad x=\\frac{\\gamma_{\\text{门限}}}{\\bar\\gamma}',
        narration: '分集的回报。瑞利衰落里，单天线的信号掉到平均值以下 20 dB 的概率是 1%；两根不相关的天线同时掉下去的概率小得多。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: 'P=1\\%:\\quad -19.98\\ \\mathrm{dB}\\ \\ \\to\\ \\ -9.77\\ \\mathrm{dB}\\ (\\mathrm{SC})\\ \\ \\to\\ \\ -8.28\\ \\mathrm{dB}\\ (\\mathrm{MRC})',
        narration: '同样 1% 的中断概率，两路分集省下 10 到 12 dB 的衰落余量。天线相关时，该分集增益将按近似因子 √(1−ρ_e) 衰减：ρ_e=0.5 时少 1.5 dB。',
        why: '折损因子 √(1−ρ_e) 为常用工程近似；ρ_e < 0.5 通常视为可接受，< 0.3 为良好，< 0.1 为严苛手机指标。',
      },
    ],
    recap: [
      'S 参数 ECC 公式仅对无耗天线成立；串入 30 Ω 损耗会把端口“伪隔离”，让 S 参数法从真值 0.525 错算成 0.011。',
      '无耗双振子训练里，总效率 η = 1 − |S₁₁|² − |S₂₁|²。从 0.140λ 逐档增大间距，ECC 先满足要求，到 0.200λ 总效率才首次合格。',
    ],
  },

  D3: {
    id: 'D3',
    title: '让阵列自己找零点',
    gist: '用协方差矩阵求解 MVDR 的无失真约束问题。再换用训练序列，通过 LMS 减小均方误差，检查特征值分布对步长的限制。',
    section: '8.2',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\mathbf x(n)=\\mathbf a(\\theta_s)\\,s(n)+\\sum_{k}\\mathbf a(\\theta_k)\\,i_k(n)+\\mathbf n(n),\\qquad y(n)=\\mathbf w^{H}\\mathbf x(n)',
        narration: '阵列每个时刻收到一组数据：期望信号、若干干扰、噪声，各带各的导向矢量。输出是它们的加权和。',
        sandboxActionLabel: '同步 S3：常规波束（INR 30 dB）',
        sandboxPreset: { algo: 'conventional', inrDb: 30, intfTheta: 20 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\mathbf R=E\\big[\\mathbf x\\mathbf x^{H}\\big]=\\sigma_s^{2}\\mathbf a_s\\mathbf a_s^{H}+\\underbrace{\\sum_k\\sigma_k^{2}\\mathbf a_k\\mathbf a_k^{H}+\\sigma_n^{2}\\mathbf I}_{\\mathbf R_{in}}',
        narration: '协方差矩阵把“谁从哪个方向来、有多强”全记了下来——而且可以直接从数据里估计，不需要事先知道干扰在哪。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\min_{\\mathbf w}\\ \\mathbf w^{H}\\mathbf R\\,\\mathbf w\\quad\\text{s.t.}\\quad\\mathbf w^{H}\\mathbf a_s=1',
        narration: 'MVDR 的想法：保证期望方向的响应是 1，在此前提下让输出总功率最小。期望信号被约束保住了，能被压掉的只有干扰和噪声。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\mathbf w_{\\mathrm{MVDR}}=\\frac{\\mathbf R^{-1}\\mathbf a_s}{\\mathbf a_s^{H}\\mathbf R^{-1}\\mathbf a_s}}',
        narration: '拉格朗日乘子法给出闭式解。R 的逆会自动在强干扰的方向上“用力”——那里出现深零点。',
        sandboxActionLabel: '同步 S3：切换 MVDR 自动置零',
        sandboxPreset: { algo: 'mvdr', inrDb: 30, intfTheta: 20 },
        checkpoint: {
          type: 'mcq',
          prompt: '8 个阵元的自适应阵列，在保住主瓣的同时最多能独立置零几个干扰？',
          options: ['A. 8 个', 'B. 7 个', 'C. 无限多'],
          answer: 'B',
          feedback: {
            A: '一个自由度被“期望方向响应为 1”的约束用掉了。',
            B: '正确！N 个阵元共有 N − 1 个自由度用于置零干扰。',
            C: '复权矢量只有 N 个独立参数。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'N=8,\\ \\theta_i=20^\\circ,\\ \\mathrm{INR}=30\\ \\mathrm{dB}:\\quad \\mathrm{SINR}_{\\text{常规}}=-17.0\\ \\mathrm{dB}\\ \\to\\ \\mathrm{SINR}_{\\mathrm{MVDR}}=+8.81\\ \\mathrm{dB}',
        narration: '常规波束被 20° 强干扰灌进第一副瓣（−13 dB），信干噪比崩到 −17 dB；MVDR 在 20° 挖出 −90 dB 深零点，SINR 逼近无干扰上限 9.03 dB。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\boxed{\\mathbf w(n+1)=\\mathbf w(n)+\\T{mu}{\\mu}\\,e^{*}(n)\\,\\mathbf x(n)}',
        narration: '求逆太贵时，用 LMS 一步步逼近：每来一组数据，看看输出和参考信号差多少，沿着能减小误差的方向把权值挪一小步。',
        sandboxActionLabel: '同步 S3：切到 LMS（INR 20 dB，μ=1e-4）',
        sandboxPreset: { algo: 'lms', inrDb: 20, mu: 1e-4 },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '0<\\mu<\\frac{2}{\\lambda_{\\max}(\\mathbf R)},\\qquad \\tau_k\\approx\\frac{1}{\\mu\\,\\lambda_k}',
        narration: '在独立性近似下，这是平均权误差收敛的步长上界。每一维步长与特征值的乘积远小于 1 时，收敛时间才近似与对应特征值成反比。',
        approx: {
          id: 'A3',
          drop: '梯度噪声引起的失调与随机发散',
          condition: '均值收敛条件；实际稳定步长还要小 3–10 倍（约 2/(3·tr R)）',
          meter: 'S3 步长滑块标线',
        },
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\frac{\\lambda_{\\max}}{\\lambda_{\\min}}\\approx 1+N\\cdot\\mathrm{INR}',
        narration: '干扰越强，特征值越分散，LMS 越为难：迭代步长受最大特征值严格限制，导致小特征值对应方向的收敛速度显著变慢。INR 从 20 dB 升到 30 dB，同样的迭代次数下结果差得多。',
      },
    ],
    recap: [
      'MVDR 用协方差逆阵自动在干扰处挖深零点，但 N 元阵最多只有 N − 1 个自由度。',
      'LMS 步长受特征值分散制约：强干扰会大幅压低稳定步长上限，实用步长约 2/(3·tr R)，远小于理论均值界 2/λ_max。',
    ],
  },

  D4: {
    id: 'D4',
    title: '时间步不能迈太大，网格不能画太粗',
    gist: '一维 Yee 格式给出精确的 CFL 稳定极限与二阶色散关系，由此推导出三维仿真内存与计算量随网格加密呈立方与四次方增长的复杂度规律。',
    section: '8.3',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\begin{aligned} H_z^{\\,n+\\frac12}\\big(i+\\tfrac12\\big)&=H_z^{\\,n-\\frac12}\\big(i+\\tfrac12\\big)-\\frac{\\Delta t}{\\mu_0\\Delta x}\\Big[E_y^{\\,n}(i+1)-E_y^{\\,n}(i)\\Big]\\\\ E_y^{\\,n+1}(i)&=E_y^{\\,n}(i)-\\frac{\\Delta t}{\\varepsilon_0\\Delta x}\\Big[H_z^{\\,n+\\frac12}\\big(i+\\tfrac12\\big)-H_z^{\\,n+\\frac12}\\big(i-\\tfrac12\\big)\\Big] \\end{aligned}',
        narration: 'Yee 格式：电场和磁场在空间上错开半格、时间上错开半步，交替更新。这正是第 1 章“麦克斯韦接力”的离散版本。',
        sandboxActionLabel: '同步 S4②：Nλ = 20，S = 0.5',
        sandboxPreset: { tab: 'fdtd', nLambda: 20, courant: 0.5 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{S\\equiv\\frac{c\\,\\Delta t}{\\Delta x}\\le 1}\\ \\ (\\text{一维}),\\qquad S\\le\\frac{1}{\\sqrt3}\\ \\ (\\text{三维立方网格})',
        narration: '稳定条件：一个时间步内，波不能跑过一个网格。否则数值误差会指数增长。',
        sandboxActionLabel: '同步 S4②：设 S = 1.01 看真实爆炸',
        sandboxPreset: { tab: 'fdtd', nLambda: 10, courant: 1.01 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\sin\\frac{\\omega\\Delta t}{2}=S\\,\\sin\\frac{\\tilde k\\,\\Delta x}{2}',
        narration: '把一列平面波代进差分格式，得到网格上的色散关系。数值波数 k̃ 不等于真实的 ω/c——波在网格上跑的速度与真空中略有不同。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{\\T{v}{\\tilde v_p}}{c}=\\frac{\\pi}{N_\\lambda\\,\\arcsin\\!\\Big[\\dfrac{1}{S}\\sin\\dfrac{\\pi S}{N_\\lambda}\\Big]}',
        narration: '数值相速只取决于每波长的网格数和库朗数。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{array}{c|cccc} N_\\lambda\\ (S=0.5) & 5 & 10 & 20 & 40\\\\\\hline \\tilde v_p/c-1 & -5.69\\% & -1.27\\% & -0.31\\% & -0.08\\%\\\\ \\text{每 }10\\lambda\\text{ 相位误差} & 217^\\circ & 46^\\circ & 11^\\circ & 2.8^\\circ \\end{array} \\qquad S=1:\\ \\tilde v_p=c',
        narration: '误差按网格密度的平方下降。每波长 10 格时相速慢 1.3%，看着不多——但传播 10 个波长就累积了 46° 的相位误差。',
        checkpoint: {
          type: 'mcq',
          prompt: '把每波长网格数从 10 加到 20，色散误差约缩小到原来的多少？',
          options: ['A. 1/2', 'B. 1/4', 'C. 1/8'],
          answer: 'B',
          feedback: {
            A: 'Yee 中心差分是二阶精度格式，误差 ∝ (Δx)²。',
            B: '正确！Nλ 加倍，色散误差缩小到 1/4（但三维计算时间大幅增至 16 倍）。',
            C: '1/8 是三维网格数增长的倒数。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\text{体网格（FDTD/FEM）：}\\ N\\propto\\Big(\\frac{L}{\\lambda}N_\\lambda\\Big)^{3}\\qquad \\text{面网格（MoM）：}\\ N\\propto\\Big(\\frac{L}{\\lambda}N_\\lambda\\Big)^{2},\\ \\ \\text{内存}\\propto N^{2}',
        narration: '均匀体网格的未知量按电尺寸的立方增长。表面积分方程的矩量法只离散表面，未知量按电尺寸平方增长。若直接存储稠密矩阵，内存又按未知量的平方增长。',
        why: '例：10λ 立方体、λ/20 网格的 FDTD 约 8×10⁶ 格；同一物体的 MoM 表面网格约 1.8×10⁵ 个未知量，稠密矩阵约 518 GB——所以电大问题要用快速算法（MLFMA）。',
        approx: {
          id: 'A4',
          drop: '各软件的具体基函数、预条件与快速算法差异',
          condition: '量级估计，用于选型而非报价',
          meter: 'S4① 资源估算器',
        },
      },
    ],
    recap: [
      'CFL 稳定条件并非精度折衷而是数值稳定的严格界限：一维 S > 1、三维 S > 0.5774 会指数爆炸。',
      '数值色散随传播距离累积；电大结构里 λ/10 只是起步价，必须做网格收敛检验。',
    ],
  },

  D5: {
    id: 'D5',
    title: '测试场本身的两笔误差',
    gist: '有限测量距离会在口径面上引入球面波二次相位误差（先毁零点与副瓣），残余墙面反射则在静区制造相干波纹。',
    section: '8.4',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\Delta\\phi_{\\text{边缘}}=\\frac{\\pi D_a^{2}}{4\\lambda R}=22.5^\\circ\\times\\frac{2D_a^{2}/\\lambda}{R}',
        narration: '源天线在有限距离 R 处，到达被测天线口径的是球面波：口径边缘比中心落后的相位，和测试距离成反比。',
        sandboxActionLabel: '同步 S5 · 换 0.30 m 方口径，10 GHz，测距 6 m',
        sandboxPreset: { mode: 'far_field', aut: 'uniform', freqGhz: 10, daM: 0.3, sourceBwDeg: 180, rangeM: 6.0, reflDb: -100 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{实测方向图}=\\mathcal F\\Big\\{E_a(x\')\\,e^{-jk x\'^{2}/2R}\\Big\\}',
        narration: '于是暗室里测到的，是“口径场乘上一个二次相位”的傅里叶变换——和第 6 章张得太急的喇叭是同一个数学。',
        why: '由互易性，把被测天线当发射、在距离 R 处观察，与“球面波照射”完全等价。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\begin{array}{c|ccc} R & 2D_a^{2}/\\lambda & D_a^{2}/\\lambda & D_a^{2}/2\\lambda\\\\\\hline \\Delta\\phi_{\\text{边缘}} & 22.5^\\circ & 45^\\circ & 90^\\circ\\\\ \\text{增益偏低（均匀方口径）} & 0.12\\ \\mathrm{dB} & 0.48\\ \\mathrm{dB} & 1.93\\ \\mathrm{dB}\\\\ \\text{第一零点处电平（主切面）} & -22.0\\ \\mathrm{dB} & -15.9\\ \\mathrm{dB} & -9.5\\ \\mathrm{dB} \\end{array}',
        narration: '距离不够的后果：增益读低，零点被填平，副瓣和主瓣糊在一起。在 2D²/λ 处测，零点已经只有 −22 dB 深——要测 −40 dB 的低副瓣，得站得更远。',
        approx: {
          id: 'A5',
          drop: '源天线自身的方向图锥削、幅度随口径位置的变化',
          condition: '源天线波束远宽于被测口径张角',
          meter: 'S5 源天线波束宽度滑块',
        },
        checkpoint: {
          type: 'mcq',
          prompt: '在 2D²/λ 距离测低至 −40 dB 的副瓣时，按前面的均匀方口径估计，需要警惕什么？',
          options: [
            'A. 完全准确',
            'B. 增益几乎准确，但近区副瓣和零点会被明显抬高',
            'C. 增益误差超过 3 dB',
          ],
          answer: 'B',
          feedback: {
            A: '22.5° 的相位误差足以把深零点填到 −22 dB 量级。',
            B: '正确！增益只低约 0.12 dB，但深零点和 −40 dB 副瓣会被二次相位严重抬高。',
            C: '在 2D²/λ 处增益误差仅约 0.12 dB（方口径）。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{直射波}\\ 1\\ +\\ \\text{反射波}\\ 10^{R_{\\mathrm{dB}}/20}\\,e^{j\\varphi}\\ \\ \\Longrightarrow\\ \\ \\text{波纹}=20\\log_{10}\\big(1\\pm 10^{R_{\\mathrm{dB}}/20}\\big)',
        narration: '第二笔误差：吸波墙不完美。残余反射波和直射波在被测天线处一会儿相长、一会儿相消，方向图上出现波纹。',
        why: '反射率 −40 dB → ±0.087 dB（峰峰 0.17 dB）；−30 dB → +0.27/−0.28 dB；−50 dB → ±0.03 dB。',
        sandboxActionLabel: '同步 S5 · 0.30 m 方口径，测距 6 m，墙面反射 −40 dB',
        sandboxPreset: { mode: 'far_field', aut: 'uniform', freqGhz: 10, daM: 0.3, sourceBwDeg: 180, rangeM: 6.0, reflDb: -40 },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{测 }-L\\ \\mathrm{dB}\\text{ 的副瓣且误差}\\le 1\\ \\mathrm{dB}\\ \\ \\Rightarrow\\ \\ \\text{静区反射率}\\lesssim-(L+19.27)\\ \\mathrm{dB}',
        narration: '杂散场对低电平影响更大。要把 −30 dB 副瓣的相长和相消误差都控制在 1 dB 以内，杂散电平需约 −49.27 dB 或更低。',
        why: '相长时 r ≤ 10^(1/20) − 1 ≈ 0.1220。相消时 r ≤ 1 − 10^(−1/20) ≈ 0.1087。取较小者，得到杂散电平上限 −L − 19.27 dB。',
      },
    ],
    recap: [
      '2D²/λ 不是“完全无误”，而是 22.5° 二次相位误差的工程折中：增益偏差 ~0.12 dB，但第一零点已抬升至 −22 dB。',
      '测 −30 dB 副瓣，若要把单条相干反射路径的误差限制在 ±1 dB，静区杂散电平要低至约 −49.27 dB。',
    ],
  },

  D6: {
    id: 'D6',
    title: '站得不够远，就站得很近',
    gist: '平面近场扫描借二维傅里叶变换还原平面波谱；采样受 λ/2 奈奎斯特限制，视角受扫描面截断几何限制。',
    section: '8.4',
    sandbox: 'S6',
    lo: 'LO6',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{在}\\ z=d\\ \\text{平面上测量切向场：}\\ E_x(x,y,d),\\ E_y(x,y,d)\\quad(\\text{幅度与相位})',
        narration: '换一种思路：干脆贴着天线，用一个小探头在几个波长外的平面上逐点扫描，把幅度和相位都记下来。',
        sandboxActionLabel: '同步 S6：默认 Δ = 0.5λ 扫描',
        sandboxPreset: { spacingLambda: 0.5, scanLambda: 26, probeDistLambda: 4, autPreset: 'uniform_sq', daLambda: 6, beamDeg: 0, edgeWindow: false, phaseLost: false },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'A(k_x,k_y)=\\iint E(x,y,d)\\,e^{\\,j(k_xx+k_yy)}\\,dx\\,dy',
        narration: '对这张“近场照片”做二维傅里叶变换，得到平面波谱——把场分解成朝各个方向传播的平面波。',
        why: '任何无源区域内的场都可表示为平面波的叠加；每个 (k_x, k_y) 对应一个传播方向 u = k_x/k，v = k_y/k。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'F(u,v)\\ \\propto\\ \\cos\\theta\\cdot A(ku,kv)\\,e^{\\,jk d\\cos\\theta},\\qquad u^{2}+v^{2}\\le 1',
        narration: '远场方向图就是平面波谱在可见区内的那一部分——又是第 6 章的傅里叶对偶，只不过这次是“测”出来再变换。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\Delta x,\\ \\Delta y\\le\\frac{\\lambda}{2}}',
        narration: '采样间隔。传播的平面波谱被限制在 |k_x| ≤ k 以内；探头离天线几个波长后，消逝波已衰减殆尽——信号是带限的，奈奎斯特间隔正好是半波长。',
        sandboxActionLabel: '同步 S6：把采样放宽到 λ 看混叠假瓣',
        sandboxPreset: { spacingLambda: 1.0, scanLambda: 26, probeDistLambda: 4, autPreset: 'uniform_sq', daLambda: 6, beamDeg: 0, edgeWindow: false, phaseLost: false },
        checkpoint: {
          type: 'mcq',
          prompt: '把采样间隔放宽到一个波长，变换出的远场会出现什么？',
          options: ['A. 分辨率下降', 'B. 混叠——可见区内出现假波瓣', 'C. 没有影响'],
          answer: 'B',
          feedback: {
            A: '角度分辨率由扫描面大小 L 决定。',
            B: '正确！采样不足使频谱周期延拓副本叠进可见区，与第 5 章阵列的栅瓣是同一个数学。',
            C: '违反奈奎斯特采样定理会导致严重假瓣。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\theta_v=\\arctan\\frac{L-D_a}{2d}}',
        narration: '扫描面有限。边缘场被截去后，斜向误差往往更大。用最外侧的射线估计可用角域，再用测量检查截断误差。',
        approx: {
          id: 'A6',
          drop: '扫描面截断处的吉布斯波纹、探头方向图影响',
          condition: '|θ| ≤ θ_v；宽波束天线应改用球面近场',
          meter: 'S6 有效角度边界灰显区',
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: 'D_a=1.2\\ \\mathrm{m},\\ f=12\\ \\mathrm{GHz},\\ d=15\\ \\mathrm{cm},\\ \\theta_v=\\pm 30^\\circ:\\quad L=1.37\\ \\mathrm{m},\\quad 111\\times 111=12\\,321\\ \\text{点}',
        narration: '例如：远场条件需 115 m 才能测量的抛物面天线，采用近场扫描可在边长不足 1.4 m 的扫描架上完成测试。',
      },
    ],
    recap: [
      '平面近场扫描把 115 米远场暗室搬进不到 1.4 米的扫描架，核心是二维 FFT 平面波谱。',
      '传播谱可按 Δ ≤ λ/2 采样。几何有效角 θ_v = arctan((L−D_a)/(2d)) 给出可用角域的估计，边界附近还需检验。',
    ],
  },

  D7: {
    id: 'D7',
    title: '把仪器自己的影响减掉',
    gist: '用三项单端口误差模型描述仪器与电缆，接三件标准件反解误差项。最后回到 8.6，核对增益和不确定度。',
    section: '8.7',
    sandbox: 'S7',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\Gamma_m=\\T{e00}{e_{00}}+\\frac{\\T{et}{e_{10}e_{01}}\\ \\Gamma}{1-\\T{e11}{e_{11}}\\,\\Gamma}',
        narration: '仪器读到的反射系数 Γ_m 不是被测件的真值 Γ。三个误差项：定向耦合器的泄漏（方向性）、测试端口自身的失配、以及电缆和通道带来的幅相变化（跟踪）。',
        sandboxActionLabel: '同步 S7：清除校准看原始偏差',
        sandboxPreset: { calibrated: false, dutMag: 0.2, dutPhaseDeg: 40 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\Gamma=-1\\ (\\text{短路}),\\quad\\Gamma=+1\\ (\\text{开路}),\\quad\\Gamma=0\\ (\\text{匹配负载})\\ \\ \\Longrightarrow\\ \\ \\text{解出}\\ e_{00},\\ e_{11},\\ e_{10}e_{01}',
        narration: '三个未知数，就接三个已知的标准件，各读一次。负载直接给出 e₀₀；短路和开路的两个读数联立解出另外两个。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\boxed{\\Gamma=\\frac{\\Gamma_m-e_{00}}{e_{10}e_{01}+e_{11}\\,(\\Gamma_m-e_{00})}}',
        narration: '在相同频点、参考面和电缆姿态下反解误差模型。校准件偏差、连接重复性和噪声仍会影响结果。',
        sandboxActionLabel: '同步 S7：完成 SOL 三步校准',
        sandboxPreset: { calibrated: true, dutMag: 0.2, dutPhaseDeg: 40 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{真值}\\ 0.200\\angle 40.0^\\circ\\ (-13.98\\ \\mathrm{dB})\\qquad\\text{原始读数}\\ 0.236\\angle 9.5^\\circ\\ (-12.53\\ \\mathrm{dB})',
        narration: '一个算例（误差项为典型量级）：不校准，回波损耗读错 1.45 dB，相位错 30°——史密斯圆图上落在完全不同的位置。',
        checkpoint: {
          type: 'mcq',
          prompt: '校准完成后，把测试电缆弯折了一下再测。结果还可信吗？',
          options: [
            'A. 可信，校准一次终身有效',
            'B. 不可信，电缆的相位变了，跟踪误差项已与校准时不同',
            'C. 只有幅度不可信',
          ],
          answer: 'B',
          feedback: {
            A: '校准只修正“校准那一刻”的系统状态。',
            B: '正确！电缆弯折改变传输相位，使校准时的 e₁₀e₀₁ 失效。',
            C: '相位漂移往往比幅度变化更剧烈。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{G_{\\mathrm{AUT}}=G_{\\mathrm{SGH}}+\\big(P_{\\mathrm{AUT}}-P_{\\mathrm{SGH}}\\big)}\\quad(\\mathrm{dB})',
        narration: '增益比较法：用一只增益已知的标准喇叭当“砝码”。同样的位置、同样的源，换上被测天线，接收功率高几个 dB，增益就高几个 dB。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\begin{aligned} G_A+G_B&=|S_{21}|_{AB}+\\mathrm{FSPL}\\\\ G_A+G_C&=|S_{21}|_{AC}+\\mathrm{FSPL}\\\\ G_B+G_C&=|S_{21}|_{BC}+\\mathrm{FSPL} \\end{aligned}\\qquad(\\mathrm{dB})',
        narration: '三天线法：三副都不知道增益的天线两两互测，每次都是一个弗里斯公式。三个方程，三个未知数。',
        why: '解：G_A = ½[(AB) + (AC) − (BC) + FSPL]，其余轮换。前提：远场、极化匹配、端口匹配（或修正失配）。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: 'u_c=\\sqrt{u_{\\mathrm{SGH}}^{2}+u_{\\text{失配}}^{2}+u_{\\text{距离}}^{2}+u_{\\text{反射}}^{2}+u_{\\text{对准}}^{2}+u_{\\text{重复性}}^{2}}',
        narration: '最后，给结果配上不确定度：把各项独立误差的标准差按平方和开方合成。一个没有不确定度的测量值，等于没说完的话。',
      },
    ],
    recap: [
      'VNA 未校准读数混进了方向性、源失配和电缆跟踪三项误差；SOL 校准只对校准参考面及当下电缆姿态有效。',
      '报告增益时需注明不确定度。贡献互不相关时可以按平方和开方合成，有相关项时要计入协方差。报告扩展不确定度还要注明覆盖因子。',
    ],
  },
};

// ============================================================
// Misconceptions M1 - M9 (verbatim from Spec §10.6)
// ============================================================
export const CH08_MISCONCEPTIONS: MisconceptionItem[] = [
  {
    id: 'M1',
    section: '8.1',
    myth: '“天线数加倍，容量就加倍。”',
    truth: '满秩也不能保证容量恰好翻倍，还要看每个奇异值和可用功率。总信噪比 20 dB 时，未归一化的 4×4 全 1 矩阵只有一条非零通道，频谱效率约 8.65 bit/s/Hz。',
    question: '把 S1 的 4×4 信道从富散射切换到全 1 矩阵，还能保留几条独立通道？',
    targetSandbox: 'S1',
    actionLabel: '在 S1 查看全 1 视距极限',
    preset: { nt: 4, nr: 4, mode: 'ones', snrDb: 20 },
  },
  {
    id: 'M2',
    section: '8.1',
    myth: '“两根天线的隔离度（S₂₁）足够低，它们就不相关；隔离度差就一定相关。”',
    truth: 'ECC 由方向图的重叠决定。并排振子在 d = 0.25λ 时 S₂₁ 只有 −9.1 dB，ECC 却是 0.0064；反之，隔离很好但方向图相同的两根天线仍可高度相关。',
    question: '看 S2 在 d = 0.25λ：隔离度 9 dB 算差吧？ECC 是多少？两个嵌入方向图长得像吗？',
    targetSandbox: 'S2',
    actionLabel: '在 S2 看 d = 0.25λ',
    preset: { dLambda: 0.25, lossOhm: 0, matchMode: 'conjugate', scattering: '3d' },
  },
  {
    id: 'M3',
    section: '8.1',
    myth: '“ECC 用 S 参数公式算一下就行了。”',
    truth: '该式假设天线无耗。串入 30 Ω 损耗后，d = 0.1λ 的 S 参数法结果从 0.290 “改善”到 0.011，而方向图法（真值）是 0.525。',
    question: '打开 S2 的“加入损耗”开关：哪个数变好了？天线真的变得更“不同”了吗？',
    targetSandbox: 'S2',
    actionLabel: '在 S2 打开 30 Ω 损耗核验',
    preset: { dLambda: 0.1, lossOhm: 30, matchMode: 'conjugate', scattering: '3d' },
  },
  {
    id: 'M4',
    section: '8.2',
    myth: '“自适应阵列可以消除任意多个干扰。”',
    truth: 'N 元阵只有 N − 1 个自由度；干扰落入主瓣时置零还会同时毁掉期望信号。',
    question: '在 S3 的 8 元阵里放进 8 个干扰，SINR 还剩多少？权值有几个可调？',
    targetSandbox: 'S3',
    actionLabel: '在 S3 塞满 8 个干扰',
    preset: { algo: 'mvdr', overload8: true },
  },
  {
    id: 'M5',
    section: '8.3',
    myth: '“仿真软件算出来的就是真值；网格加密到 λ/10 就够了。”',
    truth: '数值色散随传播距离累积（Nλ = 10：每 10λ 错 46°，20λ 错 93°）；此外还有材料参数、边界、馈电模型的不确定性。结果须做收敛检验与对照验证。',
    question: '看 S4② 在 Nλ = 10 传播 20λ：脉冲比解析解晚到了多少？',
    targetSandbox: 'S4',
    actionLabel: '在 S4② 看 λ/10 色散滞后',
    preset: { tab: 'fdtd', nLambda: 10, courant: 0.5 },
  },
  {
    id: 'M6',
    section: '8.3',
    myth: '“FDTD 的时间步取大一点，算得更快，只是精度差点。”',
    truth: '超过 CFL 上限不是“精度差”，而是数值爆炸；一维 S > 1、三维立方网格 S > 1/√3 即发散。',
    question: '把 S4② 的库朗数调到 S = 1.01：它是慢慢变差，还是突然爆掉？',
    targetSandbox: 'S4',
    actionLabel: '在 S4② 触发 S = 1.01 爆炸',
    preset: { tab: 'fdtd', nLambda: 10, courant: 1.01 },
  },
  {
    id: 'M7',
    section: '8.4',
    myth: '“暗室是‘自由空间’，测出来的就是天线的真实方向图。”',
    truth: '有限测试距离填平零点（2D²/λ 处第一零点只剩 −22 dB）；墙面残余反射造成波纹（−40 dB → ±0.09 dB）；还有电缆、支架、对准误差。',
    question: '换成 0.30 m 方口径、10 GHz。把测试距离从约 6 m 缩短到 3 m，第一零点去哪了？',
    targetSandbox: 'S5',
    actionLabel: '在 S5 换 0.30 m 方口径，测距 3 m',
    preset: { mode: 'far_field', aut: 'uniform', freqGhz: 10, daM: 0.3, sourceBwDeg: 180, rangeM: 3.0, reflDb: -40 },
  },
  {
    id: 'M8',
    section: '8.7',
    myth: '“VNA 屏幕上的 S₁₁ 就是天线的 S₁₁。”',
    truth: '未校准时包含方向性、源失配与电缆的影响（例：真值 −13.98 dB 读成 −12.53 dB，相位错 30°）；校准后仍受参考面位置与电缆稳定性影响。',
    question: '取消 S7 校准：史密斯圆图上的点挪到哪了？',
    targetSandbox: 'S7',
    actionLabel: '在 S7 看未校准原始读数',
    preset: { calibrated: false, dutMag: 0.2, dutPhaseDeg: 40 },
  },
  {
    id: 'M9',
    section: '8.W',
    myth: '“仿真和实测的 S₁₁ 对上了，说明这副天线性能好。”',
    truth: 'S₁₁ 只说明端口匹配（↩ 3.3 / 7.3）；效率、方向图、ECC 都须另测。仿真与实测一致只说明模型可信，不代表辐射效率高。',
    question: 'S₁₁ 对上了——耦合至相邻端口负载消耗的 14% 功率或 30 Ω 导体欧姆损耗，S₁₁ 看得见吗？',
    targetSandbox: 'S2',
    actionLabel: '在 S2 对比 S₁₁ 与总效率',
    preset: { dLambda: 0.1, lossOhm: 30, matchMode: 'conjugate', scattering: '3d' },
  },
];

// ============================================================
// What-If Strip (6 presets from Spec §10.6)
// ============================================================
export const CH08_WHAT_IF: WhatIfItem[] = [
  {
    id: 'wi1',
    question: '如果四发四收的视距信道恰好同相？',
    targetSandbox: 'S1',
    preset: { nt: 4, nr: 4, mode: 'ones', snrDb: 20 },
    phenomenon: '总信噪比 20 dB，等功率输入时，4×4 独立瑞利信道的平均频谱效率约 22 bit/s/Hz。把信道换成全 1 矩阵，只剩一条独立通道，约 8.65 bit/s/Hz。',
    why: '这个视距极限中，各列完全相同，信道矩阵退化为秩 1。其他视距几何也可能有独立通道。',
    tradeoff: '在两端正对、近轴且等间距的方阵信道算例中，可把两端阵元间距取作 √(λR/N)。60 GHz、100 m、四发四收时约 0.35 m。',
  },
  {
    id: 'wi2',
    question: '如果两根天线只隔 5 mm（3.5 GHz）？',
    targetSandbox: 'S2',
    preset: { dLambda: 0.058, lossOhm: 0, matchMode: 'conjugate', scattering: '3d' },
    phenomenon: 'd ≈ 0.058λ：|S₂₁| 恶化到 −3.9 dB，总效率骤降至约 49%，ECC 迅速升至 ~0.64。',
    why: '强近场互耦让大量激励功率直接灌入邻近端口负载，同时方向图趋同。',
    tradeoff: '紧凑终端必须引入正交极化、去耦网络或地板开槽，代价是结构复杂度与带宽收窄。',
  },
  {
    id: 'wi3',
    question: '如果干扰强 10 dB（INR = 30 dB）？',
    targetSandbox: 'S3',
    preset: { algo: 'lms', inrDb: 30, mu: 1e-4 },
    phenomenon: '同样的 800–1000 次迭代窗口里，LMS 平均 SINR 从 ~7.5 dB 骤降至 ~1.7 dB，步长稍大即发散。',
    why: '特征值分散度 λ_max/λ_min 激增 10 倍，强干扰严格限制了最大允许步长，导致期望信号方向的权值收敛极慢。',
    tradeoff: '高动态干扰环境应改用 NLMS、RLS 或带对角加载的样本协方差 MVDR，换取额外算力开销。',
  },
  {
    id: 'wi4',
    question: '如果网格粗一倍（Nλ = 10）？',
    targetSandbox: 'S4',
    preset: { tab: 'fdtd', nLambda: 10, courant: 0.5 },
    phenomenon: '相速误差扩大 4 倍（−1.27%），传播 20λ 累积相位滞后高达 93°，脉冲拖出明显色散振铃。',
    why: 'Yee 格式为二阶精度，色散误差按 (Δx)² 放大。',
    tradeoff: '省下 16 倍三维仿真时间，却换来相位完全失真的大阵列/长路径结果。',
  },
  {
    id: 'wi5',
    question: '0.30 m 方口径、10 GHz，测距从 6 m 缩到 3 m 会怎样？',
    targetSandbox: 'S5',
    preset: { mode: 'far_field', aut: 'uniform', freqGhz: 10, daM: 0.3, sourceBwDeg: 180, rangeM: 3.0, reflDb: -40 },
    phenomenon: '边缘二次相位跳到 45°，第一零点被填到 −15.9 dB，第一副瓣与主瓣连成“肩膀”，增益偏低 0.48 dB。',
    why: '球面波波前弯曲在口径边缘引入 45° 滞后，破坏了远场平面波假设。',
    tradeoff: '缩短暗室土建成本，就必须改用紧缩场反射面或平面近场扫描架。',
  },
  {
    id: 'wi6',
    question: '如果负载标准件是坏的（RL = 20 dB）？',
    targetSandbox: 'S7',
    preset: { calibrated: true, loadRlDb: 20, dutMag: 0.2, dutPhaseDeg: 40 },
    phenomenon: '即使做完 SOL 三步校准，结果仍绕真值出现系统偏差（残余方向性误差约 −20 dB）。',
    why: '把实际反射系数幅度 0.1 的负载当成理想负载，求出的 e₀₀ 就混入了经跟踪与源失配修饰的反射项。',
    tradeoff: '校准件本身就是量值的源头，高精度测量必须定期送检计量级校准件。',
  },
];

// ============================================================
// Micro-Checks MC-1 ~ MC-16 (verbatim from Spec §11.1)
// ============================================================
export const CH08_MICRO_CHECKS: MicroCheckSpec[] = [
  {
    id: 'MC-1',
    section: '8.1',
    lo: 'LO1',
    kind: 'pair',
    prompt: '把三种多天线“红利”与其核心物理效果一一配对：',
    pairItems: [
      { left: '阵列增益（Array Gain）', right: '相干合并使平均 SNR 提高' },
      { left: '分集增益（Diversity Gain）', right: '独立支路使深衰落变浅' },
      { left: '复用增益（Multiplexing Gain）', right: '满秩信道开出多条并行数据流' },
    ],
    explanation: '阵列增益提升均值 SNR，分集增益压低中断概率，复用增益让容量随 min(Nt, Nr) 线性翻倍。',
  },
  {
    id: 'MC-2',
    section: '8.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '2×2 信道矩阵全为 1，它有几条可用的并行空间通道？',
    options: ['A. 1 条（秩为 1）', 'B. 2 条', 'C. 4 条'],
    answer: 'A',
    feedback: {
      A: '正确！全 1 矩阵秩为 1，第二奇异值为 0，只剩 1 条通道和 3 dB 阵列增益。',
      B: '常见误区 M1：信道矩阵两行完全线性相关，秩退化为 1，无法支持第二条独立空间数据流。',
      C: '信道矩阵有 4 个元素，但独立管道数最多为 rank(H) ≤ min(Nt, Nr)。',
    },
    explanation: '全 1 矩阵秩为 1，仅能支撑 1 条空间数据流。',
  },
  {
    id: 'MC-3',
    section: '8.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '高信噪比下 4×4 独立瑞利信道，平均 SNR 每翻一倍（+3 dB），容量大约增加多少？',
    options: ['A. 1 bit/s/Hz', 'B. 2 bit/s/Hz', 'C. 4 bit/s/Hz'],
    answer: 'C',
    feedback: {
      A: '那是单天线（1×1）的斜率。',
      B: '那是 2×2 满秩信道的斜率。',
      C: '正确！高 SNR 斜率为 min(Nt, Nr) = 4 bit/s/Hz 每倍 SNR。',
    },
    explanation: '满秩 4×4 信道拥有 4 个空间自由度。',
  },
  {
    id: 'MC-4',
    section: '8.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '包络相关系数（ECC）从根本上取决于什么？',
    options: [
      'A. 两端口之间的隔离度 |S₂₁|',
      'B. 两根天线复方向图在空间中的重叠积分',
      'C. 两根天线的回波损耗 |S₁₁|',
    ],
    answer: 'B',
    feedback: {
      A: '常见误区 M2：隔离度仅反映端口间功率耦合，低隔离时方向图仍可能各自歪向两边而几乎不相关。',
      B: '正确！ECC 定义即 ∮ F₁·F₂* dΩ 的归一化模平方。',
      C: '|S₁₁| 描述端口阻抗匹配，不决定空间相关性。',
    },
    explanation: 'ECC 的物理本质是复方向图在来波分布下的重叠程度。',
  },
  {
    id: 'MC-5',
    section: '8.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '用 S 参数公式直接计算 ECC 必须满足的关键前提是？',
    options: ['A. 两天线必须正交极化', 'B. 天线近似无耗（高辐射效率）', 'C. 间距大于半波长'],
    answer: 'B',
    feedback: {
      A: 'S 参数公式不限制极化方向。',
      B: '正确！能量守恒导出 S 参数式时忽略了欧姆/介质损耗；有耗天线的损耗会伪造低 ECC（M3）。',
      C: '间距本身不能保证无耗与三维均匀散射这两个前提。',
    },
    explanation: 'Blanch (2003) 公式建立在无耗能量守恒基础上，低效率天线必须改用方向图法。',
  },
  {
    id: 'MC-6',
    section: '8.1',
    lo: 'LO2',
    kind: 'numeric',
    prompt: '某无耗双端口天线在工作频点测得 |S₁₁|² = 0.05，|S₂₁|² = 0.20，总效率是多少？',
    answer: 75,
    tolerance: 1,
    unit: '%',
    explanation: 'η_tot = 1 − |S₁₁|² − |S₂₁|² = 1 − 0.05 − 0.20 = 0.75（75%）。',
  },
  {
    id: 'MC-7',
    section: '8.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '6 元自适应线阵在保住主瓣指向不变的同时，最多能独立置零几个方向不同的干扰？',
    options: ['A. 6 个', 'B. 5 个', 'C. 3 个'],
    answer: 'B',
    feedback: {
      A: '常见误区 M4：主瓣无失真约束（w^H a_s = 1）消耗了 1 个自由度。',
      B: '正确！N 元阵共有 N − 1 = 5 个可用自由度。',
      C: '每个复权值贡献 1 个复自由度，共 N − 1 = 5 个。',
    },
    explanation: '自适应阵列可用自由度为 N − 1。',
  },
  {
    id: 'MC-8',
    section: '8.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: 'LMS 算法中，步长 μ 过大与过小分别会带来什么后果？',
    options: [
      'A. 过大：发散失稳；过小：收敛极慢',
      'B. 过大：精度更高；过小：发散失稳',
      'C. 步长只影响收敛速度，绝不会发散',
    ],
    answer: 'A',
    feedback: {
      A: '正确！超过稳定界会导致权值指数爆炸；过小则受小特征值拖累迟迟到不了最优解。',
      B: '正好说反了。',
      C: '步长受 2/λ_max（实用约 2/(3·tr R)）硬上限约束。',
    },
    explanation: '步长 μ 必须在收敛速度与梯度噪声稳定性之间折中。',
  },
  {
    id: 'MC-9',
    section: '8.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '三维均匀立方网格 FDTD 的 CFL 库朗数上限是多少？',
    options: ['A. 1.000', 'B. 1/√3 ≈ 0.577', 'C. 2.000'],
    answer: 'B',
    feedback: {
      A: '1.000 是一维网格的上限；三维立方体对角线长 √3 Δx，上限缩小到 1/√3。',
      B: '正确！三维 FDTD 必须满足 S ≤ 1/√3 ≈ 0.5774，超过则指数爆炸（M6）。',
      C: '任何维度的显式 Yee FDTD 都不允许 S > 1。',
    },
    explanation: '三维立方网格的 CFL 稳定界为 cΔt/Δx ≤ 1/√3 ≈ 0.5774。',
  },
  {
    id: 'MC-10',
    section: '8.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '保持库朗数不变，把三维 FDTD 的每波长网格数 Nλ 加倍，数值相速误差与计算时间分别约变为原来的？',
    options: [
      'A. 误差变为 1/2，时间变为 4 倍',
      'B. 误差变为 1/4，时间变为 16 倍',
      'C. 误差变为 1/8，时间变为 8 倍',
    ],
    answer: 'B',
    feedback: {
      A: 'Yee 格式是二阶精度（误差 ∝ 1/Nλ²），三维时空总量按 Nλ⁴ 增长。',
      B: '正确！空间三轴各加倍（×8），CFL 要求时间步也减半（×2），总计算量 ×16，误差降至 1/4（M5）。',
      C: '×8 仅是网格内存倍数，还忘了时间步数翻倍。',
    },
    explanation: '三维 FDTD 网格加倍带来 8× 内存与 16× 时间成本，换取 1/4 色散误差。',
  },
  {
    id: 'MC-11',
    section: '8.3',
    lo: 'LO4',
    kind: 'pair',
    prompt: '把三类典型天线仿真问题与最合适的计算电磁学方法配对：',
    pairItems: [
      { left: '装在大型金属飞机机身 上的线天线', right: 'MoM（矩量法：只离散金属表面）' },
      { left: '含复杂非均匀人头与手部模型的宽带手机', right: 'FDTD（时域体素网格 + 一次宽带）' },
      { left: '介质加载、精细封装的高 Q 滤波天线', right: 'FEM（四面体贴体网格 + 频域直接求解）' },
    ],
    explanation: '没有万能求解器：金属电大用 MoM，非均匀人体宽带用 FDTD，精细高 Q 介质用 FEM。',
  },
  {
    id: 'MC-12',
    section: '8.4',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '口径 D_a = 0.5 m、工作频率 f = 6 GHz 的天线，满足远场条件 2D_a²/λ 至少需要多远的测试距离？',
    answer: 10.0,
    tolerance: 0.3,
    unit: 'm',
    explanation: 'λ = c/f ≈ 0.05 m，R_ff = 2 × 0.5² / 0.05 ≈ 10.01 m。',
  },
  {
    id: 'MC-13',
    section: '8.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '暗室测试距离不足（R < 2D_a²/λ）时，最先毁掉方向图的哪一部分？',
    options: [
      'A. 零点深度与近区副瓣（零点被填平，增益起初只略降）',
      'B. 增益立刻急剧下降 10 dB，但零点保持完好',
      'C. 极化轴比变为无穷大',
    ],
    answer: 'A',
    feedback: {
      A: '正确！在 2D²/λ 处增益仅低 0.12 dB，但第一零点已被填到 −22 dB；缩到一半时第一零点 −15.9 dB，副瓣连成肩膀（M7）。',
      B: '恰恰相反：零点与深副瓣对二次相位最敏感。',
      C: '二次相位畸变主要破坏方向图幅度聚焦与零点相消。',
    },
    explanation: '二次相位误差最先破坏深零点与低副瓣。',
  },
  {
    id: 'MC-14',
    section: '8.4',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '平面近场扫描的采样间隔上限及其物理原因是？',
    options: [
      'A. λ/10，防止探头碰撞',
      'B. λ/2，因为传播平面波谱带限于 |k_x| ≤ k（奈奎斯特采样）',
      'C. 2λ，因为远场波束很窄',
    ],
    answer: 'B',
    feedback: {
      A: 'λ/10 是网格经验法则，近场采样间隔只需 ≤ λ/2。',
      B: '正确！探头距口径几个波长后消逝波衰减殆尽，空间频谱带限于 ±k，奈奎斯特间隔恰为 λ/2。',
      C: '大于 λ/2 会产生频谱混叠，在可见区内产生虚假波瓣（与阵列栅瓣同源）。',
    },
    explanation: '平面近场 Δx, Δy ≤ λ/2 是空间采样定理在全书中的第三次现身。',
  },
  {
    id: 'MC-15',
    section: '8.7',
    lo: 'LO7',
    kind: 'mcq',
    prompt: 'VNA 单端口 SOL 校准为什么要依次接短路、开路、负载三个标准件？',
    options: [
      'A. 用来给被测天线充电预热',
      'B. 三个已知反射系数联立解出方向性、源失配、跟踪三个未知误差项',
      'C. 取三次读数的平均值降低随机噪声',
    ],
    answer: 'B',
    feedback: {
      A: '校准件都是无源精密标准器。',
      B: '正确！单端口系统误差模型含 e₀₀、e₁₁、e₁₀e₀₁ 三个复未知数，需三个独立标准件精确求解（M8）。',
      C: 'SOL 是求解系统误差模型，降随机噪声靠中频带宽（IFBW）与迹线平均。',
    },
    explanation: '三个已知标准件对应三个线性方程，把仪器与电缆的影响从参考面处精确剥离。',
  },
  {
    id: 'MC-16',
    section: '8.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '标准增益喇叭的增益为 15.0 dBi。原位换上被测天线，接收功率低了 2.5 dB。已知两者失配损耗相同，被测天线增益为多少？',
    answer: 12.5,
    tolerance: 0.1,
    unit: 'dBi',
    explanation: 'G_AUT = G_SGH + (P_AUT − P_SGH) = 15.0 + (−2.5) = 12.5 dBi（实测报告须附带 ± u_c dB 不确定度）。',
  },
];

// ============================================================
// SRS Cards SRS-01 ~ SRS-10 (verbatim from Spec §11.2)
// ============================================================
export interface Ch08SrsCard {
  id: string;
  nodeId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH08_SRS_CARDS: Ch08SrsCard[] = [
  {
    id: 'SRS-01',
    nodeId: 'c.capacity',
    front: '等功率分配、接收端已知信道时的 MIMO 容量公式？',
    back: 'C = Σ log₂(1 + (ρ / N_t) σ_i²) = log₂ det(I + (ρ / N_t) H H^H)（bit/s/Hz）。',
  },
  {
    id: 'SRS-02',
    nodeId: 'c.dof',
    front: '阵列增益、分集增益、复用增益三种多天线红利有什么区别？',
    back: '阵列增益提升平均 SNR；分集增益靠独立支路让深衰落变浅；复用增益来自多个可用的正交通道，可用数不会超过信道秩。',
    contrastPair: ['阵列增益', '复用增益'],
  },
  {
    id: 'SRS-03',
    nodeId: 'c.ecc',
    front: '计算 ECC 的两种算法与各自成立前提是什么？',
    back: '复方向图积分要采用与来波分布相应的权重。简单的 S 参数式另需无耗、三维均匀散射等前提。',
  },
  {
    id: 'SRS-04',
    nodeId: 'c.coupling',
    front: '两副天线间距过近时，互耦会带来哪两方面的性能恶化？',
    back: '① 方向图重叠导致相关性 ECC 上升；② 激励功率被邻居端口负载吸收，总效率跌至 η_tot = 1 − |S₁₁|² − |S₂₁|²（往往更先成为瓶颈）。',
  },
  {
    id: 'SRS-05',
    nodeId: 'c.mvdr',
    front: 'MVDR 最优权矢量公式是什么？N 元阵最多几个自由度？',
    back: 'w_MVDR = R⁻¹ a_s / (a_s^H R⁻¹ a_s)；保住期望方向增益为 1 消耗 1 个自由度，剩余 N − 1 个自由度用于置零。',
  },
  {
    id: 'SRS-06',
    nodeId: 'c.lms',
    front: 'LMS 权值更新式与步长上限是什么？',
    back: 'w(n+1) = w(n) + μ e*(n) x(n)；理论均值界 0 < μ < 2/λ_max，但受梯度噪声影响实际稳定界约 2/(3·tr R)（小 3–10 倍）。',
  },
  {
    id: 'SRS-07',
    nodeId: 'c.cfl',
    front: 'FDTD 的 CFL 稳定条件在一维和三维立方网格下各是多少？',
    back: '一维 S = cΔt/Δx ≤ 1；三维立方网格 S ≤ 1/√3 ≈ 0.5774。超过上限不是精度变差，而是指数数值爆炸。',
  },
  {
    id: 'SRS-08',
    nodeId: 'c.cem',
    front: 'MoM、FEM、FDTD 三类 CEM 方法各离散什么、擅长什么？',
    back: 'MoM 离散表面（稠密矩阵，擅长开放电大金属）；FEM 离散体积四面体（稀疏矩阵，擅长精细高 Q 介质）；FDTD 离散立方体素（无矩阵时域步进，一次得宽带、擅长非均匀人体）。',
  },
  {
    id: 'SRS-09',
    nodeId: 'c.farrange',
    front: '暗室测试距离不足最先毁掉什么？距离不够时有哪两条出路？',
    back: '最先填平零点、抬高近区副瓣、增益略降。两条出路：紧缩场（抛物反射面拍平球面波）与平面近场扫描（Δ ≤ λ/2，二维 FFT 变换）。',
  },
  {
    id: 'SRS-10',
    nodeId: 'c.gainmeas',
    front: '增益比较法与三天线法的计算式分别是什么？实测结果缺什么不行？',
    back: '比较法 G_AUT = G_SGH + ΔP；三天线法两两互测列三个弗里斯方程解三未知数。要注明不确定度和所用的覆盖因子，合成时需检查相关项。',
  },
];

// ============================================================
// Knowledge Graph Nodes & Edges (exact from Spec §6.1 & §6.2)
// ============================================================
export interface Ch08KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'theorem' | 'engineering' | 'method' | 'application';
  lane: 'multi' | 'simulate' | 'measure';
  section?: string;
  ref?: string;
  derivation?: string;
  sandbox?: string;
}

export interface Ch08KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'tradeoff' | 'applies' | 'analogy' | 'forward';
  note?: string;
}

export const CH08_KG_NODES: Ch08KgNode[] = [
  { id: 'ext.linalg', label: '奇异值分解 SVD', type: 'external', lane: 'multi', ref: '先修' },
  { id: 'ext.ch04.mutual', label: '互阻抗 (↩ 4.4)', type: 'external', lane: 'multi', ref: 'ch04' },
  { id: 'ext.ch05.null', label: '零陷控制 (↩ 5.11)', type: 'external', lane: 'multi', ref: 'ch05' },
  { id: 'ext.ch05.ff', label: '远场 2D²/λ (↩ 2.3/5.1)', type: 'external', lane: 'measure', ref: 'ch05' },
  { id: 'ext.ch06.ft', label: '傅里叶对偶 (↩ 6.2)', type: 'external', lane: 'measure', ref: 'ch06' },
  { id: 'ext.ch06.sgh', label: '标准增益喇叭 (↩ 6.3)', type: 'external', lane: 'measure', ref: 'ch06' },
  { id: 'ext.ch03.gamma', label: 'S₁₁ 与史密斯圆图 (↩ 3.3)', type: 'external', lane: 'measure', ref: 'ch03' },
  { id: 'ext.ch03.friis', label: '弗里斯公式 (↩ 3.6)', type: 'external', lane: 'measure', ref: 'ch03' },

  { id: 'c.mimomodel', label: 'MIMO 信道矩阵', type: 'concept', lane: 'multi', section: '8.1', derivation: 'D1', sandbox: 'S1' },
  { id: 'c.dof', label: '奇异值与空间自由度', type: 'concept', lane: 'multi', section: '8.1', derivation: 'D1', sandbox: 'S1' },
  { id: 'c.capacity', label: 'MIMO 容量', type: 'theorem', lane: 'multi', section: '8.1', derivation: 'D1' },
  { id: 'c.losmimo', label: '视距 MIMO 与秩亏', type: 'concept', lane: 'multi', section: '8.1', sandbox: 'S1' },
  { id: 'c.ecc', label: '包络相关系数 ECC', type: 'theorem', lane: 'multi', section: '8.1', derivation: 'D2', sandbox: 'S2' },
  { id: 'c.coupling', label: '互耦、隔离度与总效率', type: 'engineering', lane: 'multi', section: '8.1', derivation: 'D2', sandbox: 'S2' },
  { id: 'c.diversity', label: '分集增益（SC / MRC）', type: 'concept', lane: 'multi', section: '8.1', derivation: 'D2' },
  { id: 'c.mvdr', label: 'MVDR 波束形成', type: 'method', lane: 'multi', section: '8.2', derivation: 'D3', sandbox: 'S3' },
  { id: 'c.lms', label: 'LMS 与收敛条件', type: 'method', lane: 'multi', section: '8.2', derivation: 'D3', sandbox: 'S3' },
  { id: 'c.adof', label: '自适应自由度 N−1', type: 'concept', lane: 'multi', section: '8.2' },

  { id: 'c.cem', label: 'MoM / FEM / FDTD 选型', type: 'engineering', lane: 'simulate', section: '8.3', sandbox: 'S4' },
  { id: 'c.cfl', label: 'CFL 稳定条件', type: 'theorem', lane: 'simulate', section: '8.3', derivation: 'D4', sandbox: 'S4' },
  { id: 'c.dispersion', label: '数值色散与网格密度', type: 'concept', lane: 'simulate', section: '8.3', derivation: 'D4', sandbox: 'S4' },
  { id: 'c.convergence', label: '网格收敛与验证', type: 'method', lane: 'simulate', section: '8.3' },

  { id: 'c.farrange', label: '远场测试距离与误差', type: 'concept', lane: 'measure', section: '8.4', derivation: 'D5', sandbox: 'S5' },
  { id: 'c.quietzone', label: '暗室反射与静区', type: 'engineering', lane: 'measure', section: '8.4', derivation: 'D5', sandbox: 'S5' },
  { id: 'c.catr', label: '紧缩场 CATR', type: 'engineering', lane: 'measure', section: '8.4', sandbox: 'S5' },
  { id: 'c.nfff', label: '平面近场与 NF–FF', type: 'method', lane: 'measure', section: '8.4', derivation: 'D6', sandbox: 'S6' },
  { id: 'c.vnacal', label: 'VNA 误差与 SOL 校准', type: 'method', lane: 'measure', section: '8.7', derivation: 'D7', sandbox: 'S7' },
  { id: 'c.gainmeas', label: '比较法与三天线法', type: 'method', lane: 'measure', section: '8.6', derivation: 'D9' },
  { id: 'c.uncertainty', label: '测量不确定度预算', type: 'engineering', lane: 'measure', section: '8.6', sandbox: 'S5' },

  { id: 'fwd.ch12.fading', label: '瑞利/莱斯衰落 (▶ 12.2)', type: 'application', lane: 'multi', ref: 'ch12' },
  { id: 'fwd.ch12.div', label: '对抗衰落：分集与 MIMO (▶ 12)', type: 'application', lane: 'multi', ref: 'ch12' },
  { id: 'fwd.ch12.e2e', label: '端到端无线链路设计 (▶ 12)', type: 'application', lane: 'measure', ref: 'ch12' },
];

export const CH08_KG_EDGES: Ch08KgEdge[] = [
  { from: 'ext.linalg', to: 'c.dof', type: 'prereq' },
  { from: 'c.mimomodel', to: 'c.dof', type: 'derives' },
  { from: 'c.dof', to: 'c.capacity', type: 'derives' },
  { from: 'c.dof', to: 'c.losmimo', type: 'explains', note: '视距 → 秩 1' },
  { from: 'c.capacity', to: 'c.ecc', type: 'explains', note: '相关 → 奇异值分散' },
  { from: 'ext.ch04.mutual', to: 'c.coupling', type: 'prereq' },
  { from: 'c.coupling', to: 'c.ecc', type: 'explains', note: '互耦改变嵌入方向图' },
  { from: 'c.coupling', to: 'c.capacity', type: 'tradeoff', note: '间距 ↔ 效率与相关' },
  { from: 'c.ecc', to: 'c.diversity', type: 'derives' },
  { from: 'ext.ch05.null', to: 'c.mvdr', type: 'prereq' },
  { from: 'c.mvdr', to: 'c.lms', type: 'derives', note: '迭代逼近' },
  { from: 'c.mvdr', to: 'c.adof', type: 'derives' },
  { from: 'c.cem', to: 'c.cfl', type: 'derives' },
  { from: 'c.cfl', to: 'c.dispersion', type: 'derives' },
  { from: 'c.dispersion', to: 'c.convergence', type: 'derives' },
  { from: 'c.coupling', to: 'c.cem', type: 'applies', note: '公式到头，交给全波仿真' },
  { from: 'ext.ch05.ff', to: 'c.farrange', type: 'prereq' },
  { from: 'c.farrange', to: 'c.quietzone', type: 'explains' },
  { from: 'c.farrange', to: 'c.catr', type: 'derives', note: '距离不够时' },
  { from: 'c.farrange', to: 'c.nfff', type: 'derives', note: '距离不够时' },
  { from: 'ext.ch06.ft', to: 'c.nfff', type: 'prereq' },
  { from: 'ext.ch03.gamma', to: 'c.vnacal', type: 'prereq' },
  { from: 'ext.ch06.sgh', to: 'c.gainmeas', type: 'prereq' },
  { from: 'ext.ch03.friis', to: 'c.gainmeas', type: 'prereq' },
  { from: 'c.quietzone', to: 'c.uncertainty', type: 'derives' },
  { from: 'c.vnacal', to: 'c.uncertainty', type: 'derives' },
  { from: 'c.gainmeas', to: 'c.uncertainty', type: 'derives' },
  { from: 'c.convergence', to: 'c.uncertainty', type: 'analogy', note: '仿真也有“不确定度”' },
  { from: 'c.mimomodel', to: 'fwd.ch12.fading', type: 'forward' },
  { from: 'c.diversity', to: 'fwd.ch12.div', type: 'forward' },
  { from: 'c.capacity', to: 'fwd.ch12.e2e', type: 'forward' },
];

// Unified Antenna Volume Map (Chapters 1 - 8 cross-chapter chains for §8.R)
export interface VolumeNode {
  id: string;
  ch: number;
  label: string;
  x: number;
  y: number;
  clickableCh?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}

export const ANTENNA_VOLUME_NODES: VolumeNode[] = [
  { id: 'v1.maxwell', ch: 1, label: 'Ch1 麦克斯韦方程与 1/r 辐射', x: 75, y: 65, clickableCh: 1 },
  { id: 'v1.scale', ch: 1, label: 'Ch1 波长与电尺寸 ℓ/λ', x: 75, y: 155, clickableCh: 1 },
  { id: 'v2.ff', ch: 2, label: 'Ch2 远场条件 2D²/λ', x: 205, y: 65, clickableCh: 2 },
  { id: 'v3.smith', ch: 3, label: 'Ch3 S₁₁ · 史密斯 · 弗里斯', x: 205, y: 155, clickableCh: 3 },
  { id: 'v4.mutual', ch: 4, label: 'Ch4 振子与互阻抗 Z₁₂', x: 340, y: 110, clickableCh: 4 },
  { id: 'v5.array', ch: 5, label: 'Ch5 阵因子 · 栅瓣 · 零陷', x: 475, y: 65, clickableCh: 5 },
  { id: 'v6.ft', ch: 6, label: 'Ch6 傅里叶对偶 · 喇叭 · 抛物面', x: 475, y: 155, clickableCh: 6 },
  { id: 'v7.patch', ch: 7, label: 'Ch7 微带腔模 · Q 值与带宽极限', x: 615, y: 155, clickableCh: 7 },
  { id: 'v8.mimo', ch: 8, label: 'Ch8 MIMO · ECC · 自适应', x: 760, y: 50, clickableCh: 8 },
  { id: 'v8.cem', ch: 8, label: 'Ch8 CEM 仿真 · Yee FDTD', x: 760, y: 120, clickableCh: 8 },
  { id: 'v8.meas', ch: 8, label: 'Ch8 暗室 · 近场 · VNA · ±u_c', x: 760, y: 190, clickableCh: 8 },
];

export const ANTENNA_VOLUME_EDGES: Array<{ from: string; to: string; label?: string }> = [
  { from: 'v1.maxwell', to: 'v2.ff' },
  { from: 'v1.maxwell', to: 'v8.cem', label: '离散接力 → Yee FDTD' },
  { from: 'v1.scale', to: 'v3.smith' },
  { from: 'v1.scale', to: 'v7.patch' },
  { from: 'v2.ff', to: 'v5.array' },
  { from: 'v2.ff', to: 'v8.meas', label: '22.5° 远场门槛' },
  { from: 'v3.smith', to: 'v4.mutual' },
  { from: 'v3.smith', to: 'v8.meas', label: 'SOL 校准 & 弗里斯三天线' },
  { from: 'v4.mutual', to: 'v5.array' },
  { from: 'v4.mutual', to: 'v8.mimo', label: '互耦 → 效率与 ECC' },
  { from: 'v5.array', to: 'v8.mimo', label: '零陷 → MVDR / LMS' },
  { from: 'v5.array', to: 'v6.ft', label: '离散 → 连续口径' },
  { from: 'v6.ft', to: 'v8.meas', label: '傅里叶 → NF–FF / SGH / CATR' },
  { from: 'v7.patch', to: 'v8.cem', label: '封装与损耗 → 全波仿真' },
  { from: 'v8.mimo', to: 'v8.cem' },
  { from: 'v8.cem', to: 'v8.meas', label: '仿真 vs 实测核验' },
];

// ============================================================
// Workshop Cases W1 - W3 (Spec §10.7.3)
// ============================================================
export interface Ch08WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  name: string;
  brief: string;
  freqGhz: number;
  daM: number;
  sizeLambda: number;
  defaultRangeM: number;
  defaultEfficiency: number;
  defaultCem: 'MoM' | 'FEM' | 'FDTD';
  defaultNLambda: number;
  defaultTestRange: 'far_field' | 'catr' | 'planar_nf' | 'spherical_nf';
  defaultEccMethod: 'pattern' | 's_param' | 'na';
  defaultGainMethod: 'comparison' | 'three_antenna' | 'ota_substitution';
  keyTradeoffs: string[];
}

export const CH08_WORKSHOP_CASES: Ch08WorkshopCase[] = [
  {
    id: 'W1',
    name: '手机 3.5 GHz 2×2 MIMO 天线对',
    brief: 'λ = 85.7 mm；两天线中心距最多 20 mm（0.233λ）；要求 ECC ≤ 0.1、总效率 ≥ 60%，含整机外壳与电池。',
    freqGhz: 3.5,
    daM: 0.15,
    sizeLambda: 1.75,
    defaultRangeM: 3.0,
    defaultEfficiency: 0.35,
    defaultCem: 'FDTD',
    defaultNLambda: 20,
    defaultTestRange: 'spherical_nf',
    defaultEccMethod: 'pattern',
    defaultGainMethod: 'ota_substitution',
    keyTradeoffs: [
      '20 mm（0.233λ）参照模型 ECC ≈ 0.01、效率 ≈ 84%；若压缩到 10 mm（0.117λ）则 ECC ≈ 0.2、效率 ≈ 62%，需正交极化或去耦网络。',
      '含外壳、电池与人手模型 → 选 FDTD 或 FEM；不可只算自由空间振子。',
      '有耗小天线（如效率 35%）绝不可用 S 参数法测 ECC（会触发 M3 伪低值），须球面近场或多探头测三维方向图积分。',
    ],
  },
  {
    id: 'W2',
    name: '28 GHz 8×8 封装天线阵列（AiP）',
    brief: '口径 42.8 mm 见方（对角 60.6 mm）；扫描 ±60°；端口在芯片内部无法直接接 VNA，需测 EIRP、波束指向与副瓣。',
    freqGhz: 28,
    daM: 0.0606,
    sizeLambda: 5.66,
    defaultRangeM: 1.5,
    defaultEfficiency: 0.85,
    defaultCem: 'FEM',
    defaultNLambda: 20,
    defaultTestRange: 'far_field',
    defaultEccMethod: 'na',
    defaultGainMethod: 'ota_substitution',
    keyTradeoffs: [
      '远场距离 2D²/λ = 0.685 m —— 一间小型毫米波远场暗室或紧缩场即可满足。',
      '端口封在芯片内无法接同轴校准件 → 只能做 OTA 辐射测试，用标准喇叭 + 功率计替代法标定 EIRP。',
      '多层封装精细结构 → 选 FEM（单元周期边界估扫描盲点，再做有限阵验证），差异归因按 ε_r 公差 → 层间对位 → 芯片幅相误差排查。',
    ],
  },
  {
    id: 'W3',
    name: '1.2 m Ku 波段抛物面反射面',
    brief: '12 GHz；增益约 41.5 dBi（η_ap ≈ 0.63）；需测准 −30 dB 副瓣（误差 ≤ 1 dB），增益合成标准不确定度 ≤ 0.3 dB。',
    freqGhz: 12,
    daM: 1.2,
    sizeLambda: 48,
    defaultRangeM: 10.0,
    defaultEfficiency: 0.96,
    defaultCem: 'MoM',
    defaultNLambda: 10,
    defaultTestRange: 'planar_nf',
    defaultEccMethod: 'na',
    defaultGainMethod: 'comparison',
    keyTradeoffs: [
      '远场距离高达 115.3 m！若置于 10 m 远场暗室中，口径边缘二次相位误差高达 259°（触发物理约束校验）。',
      '方案 A：平面近场（d = 15 cm，±30° 有效角需 1.37 m 扫描面、111×111 = 12 321 点）；方案 B：紧缩场（静区 > 1.2 m，反射面 ≳ 2.5 m）。',
      '测 −30 dB 副瓣时，若相长和相消误差都不超过 1 dB，单条相干杂散路径的电平上限约 −49.27 dB。48λ 电大金属结构可选加速矩量法或物理光学法。',
    ],
  },
];
