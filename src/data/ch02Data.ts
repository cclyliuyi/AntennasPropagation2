// Complete structured content data for Chapter 2 (strictly verbatim to Chapter 2 Spec v1.0)
import { openingTitles } from './openingTitles.ts';
import type {
  DerivationSpec,
  MisconceptionItem,
  WhatIfItem,
  MicroCheckSpec,
  SrsCardItem,
} from './ch01Data.ts';

export type Ch02MainlineKey = 'potential' | 'zones' | 'power';

export interface Ch02SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: Ch02MainlineKey;
  duration: string;
}

export const CH02_LANES: Record<Ch02MainlineKey, { label: string; color: string; summary: string }> = {
  potential: {
    label: '① 势的主线',
    color: 'var(--c-current)',
    summary: '时谐麦克斯韦方程 → 矢量位 A → 洛伦茨规范 → 滞后势 → A → H → E',
  },
  zones: {
    label: '② 分区主线',
    color: 'var(--c-geom)',
    summary: '三项分解 → 静态/远场极限 → 波阻抗 → 0.62√(D³ₐ/λ) 与 2D²ₐ/λ',
  },
  power: {
    label: '③ 功率主线',
    color: 'var(--c-beam)',
    summary: '复坡印廷矢量 → 有功/无功 → P_rad → R_r → D = 1.5 → 远场通用配方',
  },
};

export const CH02_SECTIONS: Ch02SectionMeta[] = [
  { id: 's2-0', num: '2.0', shortTitle: '开篇：源与场之间的桥梁', title: '开篇：源与场之间的桥梁', duration: '约 2 分钟' },
  { id: 's2-1', num: '2.1', shortTitle: '时谐电磁场、推迟势与矢量磁位', title: '时谐电磁场、推迟势与矢量磁位', mainline: 'potential', duration: '约 8 分钟' },
  { id: 's2-2', num: '2.2', shortTitle: openingTitles['2.2'], title: openingTitles['2.2'], mainline: 'potential', duration: '约 10 分钟' },
  { id: 's2-3', num: '2.3', shortTitle: '三区划分与远场判据 2D²/λ', title: '三区划分与远场判据 2D²/λ', mainline: 'zones', duration: '约 9 分钟' },
  { id: 's2-4', num: '2.4', shortTitle: '小电流环与电磁对偶原理', title: '小电流环与电磁对偶原理', mainline: 'potential', duration: '约 6 分钟' },
  { id: 's2-5', num: '2.5', shortTitle: '复坡印廷矢量、辐射电阻与远场近似', title: '复坡印廷矢量、辐射电阻与远场近似', mainline: 'power', duration: '约 10 分钟' },
  { id: 's2-w', num: '2.6', shortTitle: '综合设计实验（2.W）· 近场还是远场？', title: '综合设计实验（2.W）· 近场还是远场？', mainline: 'zones', duration: '15–25 分钟' },
  { id: 's2-r', num: '2.7', shortTitle: '本章回顾与知识图谱（2.R）', title: '本章回顾与知识图谱（2.R）', duration: '约 3 分钟' },
];

export const CH02_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '矢量位与滞后势',
    gist: '引入矢量位 A 与洛伦茨规范，把纠缠的 6 分量方程解耦成 3 个独立亥姆霍兹方程，并得到滞后势积分。',
    section: '2.1',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\nabla\\times\\mathbf E=-j\\omega\\mu\\mathbf H,\\qquad \\nabla\\times\\mathbf H=\\mathbf J+j\\omega\\varepsilon\\mathbf E,\\qquad \\nabla\\cdot\\mathbf H=0',
        narration: '在单频简谐时变条件下，对时间求导转化为乘以因子 jω，由此将麦克斯韦方程组化为频域形式。',
        why: '第四条方程 ∇·(εE)=ρ 可由第二条取散度并结合电流连续性 ∇·J=−jωρ 得到，不独立。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\nabla\\cdot\\mathbf H=0\\ \\Longrightarrow\\ \\boxed{\\mathbf H=\\frac{1}{\\mu}\\nabla\\times\\T{Avec}{\\mathbf A}}',
        narration: '无散的场一定是某个矢量的旋度。把这个矢量叫作矢量位 A。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\nabla\\times\\big(\\mathbf E+j\\omega\\T{Avec}{\\mathbf A}\\big)=0\\ \\Longrightarrow\\ \\mathbf E=-j\\omega\\T{Avec}{\\mathbf A}-\\nabla\\Phi',
        narration: '代回法拉第定律：括号里的量无旋，所以是某个标量的梯度。电场由两部分组成——A 的时间变化，和电位的坡度。',
      },
      {
        id: 's4',
        depth: 'detail',
        tex: '\\nabla\\times\\nabla\\times\\mathbf A=\\mu\\mathbf J+j\\omega\\mu\\varepsilon\\big(-j\\omega\\mathbf A-\\nabla\\Phi\\big)\\ \\Longrightarrow\\ \\nabla(\\nabla\\cdot\\mathbf A)-\\nabla^{2}\\mathbf A=\\mu\\mathbf J+k^{2}\\mathbf A-j\\omega\\mu\\varepsilon\\nabla\\Phi',
        narration: '代入安培–麦克斯韦定律，用恒等式展开双旋度。k² = ω²με。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{取}\\ \\ \\T{gauge}{\\nabla\\cdot\\mathbf A=-j\\omega\\mu\\varepsilon\\,\\Phi}\\ \\ \\Longrightarrow\\ \\ \\boxed{\\nabla^{2}\\mathbf A+k^{2}\\mathbf A=-\\mu\\,\\mathbf J}',
        narration: 'A 的散度还没有被规定——这是我们的自由。洛伦茨的选择让两个梯度项正好抵消，剩下三个互不纠缠的标量方程。',
        checkpoint: {
          type: 'mcq',
          prompt: '这个方程最妙的地方是什么？',
          options: [
            'A. A 的每个直角分量只由 J 的同一个分量决定',
            'B. 它不再含有频率',
            'C. 它说明 A 与 J 处处平行',
          ],
          answer: 'A',
          feedback: {
            A: '正确！直角坐标系下 ∇²A_x + k²A_x = −μJ_x，三个分量完全解耦；z 向电流只产生 z 向的 A。',
            B: 'k = ω√(με) 里还藏着频率。',
            C: '只有分量一一对应；整体方向在源外未必平行，但 z 向电流只产生 z 向的 A——下一节马上用到。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\big(\\nabla^{2}+k^{2}\\big)G=-\\delta(\\mathbf r-\\mathbf r\')\\ \\Longrightarrow\\ G=\\frac{e^{-jkR}}{4\\pi R},\\qquad R=|\\mathbf r-\\mathbf r\'|',
        narration: '先看一个点源。它激起的是一圈圈向外扩散的球面波：幅度按 1/R 衰减，相位落后 kR。',
        why: '球对称时 ∇²G = (1/R)d²(RG)/dR²，代入可验证 R≠0 处齐次方程成立；R→0 时退化为静态格林函数 1/(4πR)。',
        sandboxActionLabel: '同步到 S1：点源等相位钟环',
        sandboxPreset: { sources: 1, retardation: true, showTimeTrace: false },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\boxed{\\T{Avec}{\\mathbf A}(\\mathbf r)=\\frac{\\mu}{4\\pi}\\int_{V\'}\\mathbf J(\\mathbf r\')\\,\\frac{e^{-jkR}}{R}\\,dV\'}',
        narration: '任意电流分布是无数点源的叠加。每一小块电流都向四周广播自己，广播的内容到达场点时晚了 R/c。',
        sandboxActionLabel: '同步到 S1：打开时间域延迟对照',
        sandboxPreset: { sources: 1, retardation: true, showTimeTrace: true },
        checkpoint: {
          type: 'mcq',
          prompt: '因子 e^(−jkR) 回到时间域对应什么？',
          options: ['A. 幅度衰减', 'B. 时间延迟 R/c', 'C. 频率降低'],
          answer: 'B',
          feedback: {
            A: '衰减是 1/R 管的。',
            B: '正确！e^{j(ωt−kR)} = e^{jω(t−R/c)}，恰好是源电流信号晚到了 R/c。',
            C: '频率处处相同；变的是相位。',
          },
        },
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\mathbf J\\ \\xrightarrow{\\ \\text{上式}\\ }\\ \\T{Avec}{\\mathbf A}\\ \\xrightarrow{\\ \\frac1\\mu\\nabla\\times\\ }\\ \\mathbf H\\ \\xrightarrow{\\ \\frac{1}{j\\omega\\varepsilon}\\nabla\\times\\ }\\ \\mathbf E\\qquad(\\text{源外})',
        narration: '配方到手：积分一次求 A，求两次旋度得 H 和 E。下一节就拿最简单的源来试。',
      },
    ],
    recap: [
      '洛伦茨规范 ∇·A = −jωμεΦ 解耦了 A 与 Φ，物理场 E、H 在规范变换下严格不变。',
      '滞后势把 A 写成了“迟到 R/c 并按 1/R 稀释的电流”，e^(−jkR) 是传播延迟的相量记法。',
      '源外求场的通用三步配方：J → A（滞后积分）→ H = (1/μ)∇×A → E = (1/jωε)∇×H。',
    ],
  },

  D2: {
    id: 'D2',
    title: '赫兹偶极子：从 A 到 E',
    gist: '把三步配方套在 z 向电基本振子上，逐项算出全部三个非零场分量，且每一步都能在当前探针处实时验算核验。',
    section: '2.2',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{源：}\\ \\T{current}{I}\\,\\hat{\\mathbf z}\\ \\text{分布在}\\ |z\'|\\le\\tfrac{\\T{geom}{\\ell}}{2},\\qquad \\T{geom}{\\ell}\\ll\\lambda,\\ \\ \\T{geom}{\\ell}\\ll r',
        narration: '一段沿 z 轴的短电流，电流处处相同。两端堆积着等量异号的电荷，随电流涨落。',
        evalKey: 'D2-s1',
        sandboxActionLabel: '同步 S2：显示源与探针 (0.6λ, 60°)',
        sandboxPreset: { showE: false, showH: false, showARings: false, showAProj: false, probeR: 0.6, probeThetaDeg: 60 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\T{Avec}{\\mathbf A}=\\hat{\\mathbf z}\\,\\frac{\\mu I\\ell}{4\\pi}\\,\\frac{e^{-jkr}}{r}',
        narration: '源太短了：对整段电流而言 R≈r，积分只是乘以长度 ℓ。A 只有 z 分量。',
        approx: { id: 'A1', drop: '源上各点到场点的距离差异（幅度与相位）', condition: 'ℓ ≪ λ 且 ℓ ≪ r', meter: 'S7' },
        evalKey: 'D2-s2',
        sandboxActionLabel: '同步 S2：显示 A_z 等相位圆',
        sandboxPreset: { showARings: true, showAProj: false, showH: false, showE: false },
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'A_r=A_z\\cos\\theta,\\qquad A_\\theta=-A_z\\sin\\theta,\\qquad A_\\varphi=0',
        narration: '换到球坐标——波是球面波，用球坐标求旋度最省事。',
        evalKey: 'D2-s3',
        sandboxActionLabel: '同步 S2：画出探针处 A_z → (A_r, A_θ) 投影',
        sandboxPreset: { showARings: true, showAProj: true },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\mathbf H=\\frac1\\mu\\nabla\\times\\mathbf A=\\hat{\\boldsymbol\\varphi}\\,\\frac{1}{\\mu r}\\left[\\frac{\\partial}{\\partial r}\\big(rA_\\theta\\big)-\\frac{\\partial A_r}{\\partial\\theta}\\right]',
        narration: 'A 与 φ 无关，旋度只剩 φ 分量：磁场绕着振子轴转圈。',
        evalKey: 'D2-s4',
        curlRow: 3,
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: '\\frac{\\partial}{\\partial r}(rA_\\theta)=jk\\,\\frac{\\mu I\\ell}{4\\pi}\\sin\\theta\\,e^{-jkr},\\qquad -\\frac{\\partial A_r}{\\partial\\theta}=\\frac{\\mu I\\ell}{4\\pi r}\\sin\\theta\\,e^{-jkr}',
        narration: '第一项来自相位随 r 的变化，第二项来自 A 的方向随 θ 的变化。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\T{hfield}{H_\\varphi}=\\frac{jkI\\ell\\,\\sin\\theta}{4\\pi r}\\Big[\\T{rad}{1}+\\T{ind}{\\frac{1}{jkr}}\\Big]e^{-jkr}}',
        narration: '磁场有两项：一项按 1/r 衰减，一项按 1/r² 衰减。',
        evalKey: 'D2-s5',
        sandboxActionLabel: '同步 S2：点亮磁场 ⊙/⊗ 点阵',
        sandboxPreset: { showH: true, showARings: false, showAProj: false },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\mathbf E=\\frac{1}{j\\omega\\varepsilon}\\nabla\\times\\big(H_\\varphi\\hat{\\boldsymbol\\varphi}\\big)=\\frac{1}{j\\omega\\varepsilon}\\left[\\hat{\\mathbf r}\\,\\frac{1}{r\\sin\\theta}\\frac{\\partial}{\\partial\\theta}\\big(\\sin\\theta\\,H_\\varphi\\big)-\\hat{\\boldsymbol\\theta}\\,\\frac1r\\frac{\\partial}{\\partial r}\\big(rH_\\varphi\\big)\\right]',
        narration: '再求一次旋度。电场躺在过轴的平面内，有径向和极向两个分量。',
        evalKey: 'D2-s6',
        curlRow: 1,
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\boxed{\\T{efield}{E_r}=\\frac{\\eta\\,I\\ell\\,\\cos\\theta}{2\\pi r^{2}}\\Big[\\T{ind}{1}+\\T{qs}{\\frac{1}{jkr}}\\Big]e^{-jkr}}',
        narration: '径向电场：没有 1/r 项。它不参与远方的辐射。',
        why: '用到 k/(ωε)=η。整体的 1/r² 乘方括号内两项，对应 1/r² 与 1/r³。',
        evalKey: 'D2-s7',
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\boxed{\\T{efield}{E_\\theta}=\\frac{j\\eta kI\\ell\\,\\sin\\theta}{4\\pi r}\\Big[\\T{rad}{1}+\\T{ind}{\\frac{1}{jkr}}-\\T{qs}{\\frac{1}{(kr)^{2}}}\\Big]e^{-jkr}}',
        narration: '极向电场：三项俱全。第 1 章预告的那个式子，已由麦克斯韦方程组严格推导得出。',
        evalKey: 'D2-s8',
        sandboxActionLabel: '同步 S2：点亮全部电场线并播放脱壳',
        sandboxPreset: { showE: true, showH: true, showARings: false, showAProj: false, termShown: 'all', playing: true },
      },
      {
        id: 's9',
        depth: 'core',
        tex: 'E_\\varphi=H_r=H_\\theta=0',
        narration: '六个分量里只有三个不为零。E 与 H 处处垂直。',
        evalKey: 'D2-s9',
        checkpoint: {
          type: 'mcq',
          prompt: '在振子轴线上（θ=0），哪些场分量不为零？',
          options: ['A. 只有 E_r', 'B. E_θ 与 H_φ', 'C. 全部为零', 'D. 三个都不为零'],
          answer: 'A',
          feedback: {
            A: '正确！E_r ∝ cosθ 在轴线上最大，但只含 1/r² 与 1/r³ 项，走不到远场。',
            B: '它们都含 sinθ，在轴上为零。',
            C: 'E_r ∝ cosθ，在轴上最大——但它没有 1/r 项，走不远。',
            D: 'E_θ 和 H_φ 都含 sinθ，在 θ=0 时严格为零。',
          },
        },
      },
    ],
    recap: [
      'z 向短电流只产生 A_z，投影到球坐标后两次旋度给出非零三分量：H_φ（两项）、E_r（两项）、E_θ（三项）。',
      '每一步都可在探针处做四阶数值差分核验：s5 与 (1/μ)∇×A、s7/s8 与 (1/jωε)∇×H 残差均小于 10⁻⁶。',
      '轴向（θ=0）只有近场径向电场 E_r，没有 1/r 辐射分量。',
    ],
  },

  D3: {
    id: 'D3',
    title: '三项场分量的物理意义',
    gist: '用无量纲电距离 kr 把三项拆成两个物理极限（静电偶极子+毕奥–萨伐尔 vs 球面 TEM 波）并定义随距离演化的波阻抗 Z_w。',
    section: '2.3',
    sandbox: 'S4',
    lo: 'LO3 / LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'E_\\theta\\ \\propto\\ \\T{rad}{\\frac{1}{r}}\\ ,\\ \\ \\T{ind}{\\frac{1}{r^{2}}}\\ ,\\ \\ \\T{qs}{\\frac{1}{r^{3}}}\\qquad\\Big(\\text{相对大小由}\\ \\T{phase}{kr}=2\\pi\\tfrac{r}{\\lambda}\\ \\text{决定}\\Big)',
        narration: '三项的比例是 1 : 1/(kr) : 1/(kr)²。谁当家，取决于你离源有几个波长。',
        sandboxActionLabel: '同步 S4：游标置 kr = 1（三项相等）',
        sandboxPreset: { kr: 1.0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'kr\\ll1:\\quad E_\\theta\\approx\\frac{q\\ell\\,\\sin\\theta}{4\\pi\\varepsilon r^{3}},\\qquad E_r\\approx\\frac{q\\ell\\,\\cos\\theta}{2\\pi\\varepsilon r^{3}}',
        narration: '贴近源：只剩 1/r³ 项。用 I=jωq 换成电荷——这正是静电学里电偶极子的场。',
        why: '−jηIℓ/(4πk r³) = ηωqℓ/(4πk r³) = qℓ/(4πε r³)，用到 ηω/k = 1/ε。e^{−jkr}≈1。',
        sandboxActionLabel: '同步 S4：查看 kr = 0.05 静态极限对照',
        sandboxPreset: { kr: 0.05, showStatic: true },
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'kr\\ll1:\\quad H_\\varphi\\approx\\frac{I\\ell\\,\\sin\\theta}{4\\pi r^{2}}',
        narration: '磁场只剩 1/r² 项——毕奥–萨伐尔定律。近场 = 静电偶极子 + 恒定电流的磁场，只是整体在随时间振荡。',
        approx: { id: 'A2', drop: '辐射项与感应项（滞后效应）', condition: 'kr ≤ 0.32（幅度偏差 ≤ 5%）', meter: 'S4' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'kr\\ll1:\\quad E_\\theta\\ \\propto\\ -j\\,I,\\qquad H_\\varphi\\ \\propto\\ I\\ \\ \\Longrightarrow\\ \\ \\text{时间上相差}\\ 90^\\circ',
        narration: '近场的 E 与 H 一个按 sin 变、一个按 cos 变。它们的乘积在一个周期内正负相抵——能量被借出去，又被收回来。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'kr\\gg1:\\quad E_\\theta=\\frac{j\\eta kI\\ell\\,\\sin\\theta}{4\\pi r}\\,e^{-jkr},\\qquad H_\\varphi=\\frac{E_\\theta}{\\eta},\\qquad E_r\\approx0',
        narration: '远离源：只剩 1/r 项。E 与 H 同相、互相垂直、都垂直于传播方向，比值恰为 η——一个局部看来像平面波的球面波。',
        approx: { id: 'A3', drop: '感应项与准静态项、径向电场', condition: 'kr ≫ 1（r=1.12λ 时幅度误差 1%）', meter: 'S7' },
        sandboxActionLabel: '同步 S4：滑到远场 kr = 30',
        sandboxPreset: { kr: 30 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\T{amp}{Z_w}\\equiv\\frac{E_\\theta}{H_\\varphi}=\\eta\\,\\frac{1+\\dfrac{1}{jkr}-\\dfrac{1}{(kr)^{2}}}{1+\\dfrac{1}{jkr}}',
        narration: '把 E 与 H 的比值叫作波阻抗。它不是常数——随距离从近场值滑向自由空间本征波阻抗 η₀ = 376.73 Ω（≈ 377 Ω）。',
        sandboxActionLabel: '同步 S4：对比电/磁双源波阻抗谱',
        sandboxPreset: { sourceMode: 'both', kr: 1.0 },
      },
      {
        id: 's7',
        depth: 'core',
        tex: 'kr\\ll1:\\quad Z_w\\approx\\frac{\\eta}{jkr}\\qquad\\big(|Z_w|\\gg\\eta,\\ \\text{容性}\\big)',
        narration: '电振子的近场是“高阻抗场”：电场强、磁场弱。kr=0.1 时 |Z_w| 高达 3730 Ω。',
        checkpoint: {
          type: 'numeric',
          prompt: 'kr = 1 时，电振子的 |Z_w| 约为多少欧姆？（提示：方括号分别化简）',
          answer: 266.4,
          tolerance: 3,
          feedback: {
            correct: '分子 = 1−j−1 = −j，分母 = 1−j，Z_w = η(1−j)/2，模为 η/√2 = 266.4 Ω，相角 −45°。',
            wrong: '把 kr=1 代入分子 1+1/j−1 = −j、分母 1+1/j = 1−j，模比值为 1/√2 ≈ 0.7071，乘 η₀=376.73 Ω 得 266.4 Ω。',
          },
        },
      },
      {
        id: 's8',
        depth: 'detail',
        tex: '\\big|E_\\theta\\big|\\,r\\ \\propto\\ \\sqrt{1-\\frac{1}{(kr)^{2}}+\\frac{1}{(kr)^{4}}}\\ ,\\qquad \\min=\\frac{\\sqrt3}{2}\\ \\ \\text{at}\\ \\ kr=\\sqrt2',
        narration: '三项并非同相相加。过渡区里合成幅度会先下探到远场值的 86.6%，再回升。',
        sandboxActionLabel: '同步 S4：定位至 kr = √2 极小值点',
        sandboxPreset: { kr: Math.SQRT2 },
      },
    ],
    recap: [
      'kr ≪ 1 退化为静电偶极子与毕奥–萨伐尔定律，E 与 H 相差 90°，能量纯往返。',
      'kr ≫ 1 只留 1/r 辐射项，E/H = η₀ = 376.73 Ω，构成局部平面波。',
      '过渡区 kr = √2 时三项相干抵消使 |E_θ|·r 跌至远场值的 √3/2 ≈ 0.866。',
    ],
  },

  D4: {
    id: 'D4',
    title: '场区的边界从哪来',
    gist: '对有限尺寸天线做距离二项展开，按最坏边缘相位误差 ≤ π/8 (22.5°) 推出菲涅耳区与远场边界，并给出电小天线三条联合判据。',
    section: '2.3',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'R=\\sqrt{r^{2}-2rz\'\\cos\\theta+z\'^{2}}\\ ,\\qquad |z\'|\\le\\frac{\\T{geom}{D_a}}{2}',
        narration: '真实天线有尺寸。源上一点 z′ 到场点的距离，和场点到天线中心的距离 r 并不相同。',
        sandboxActionLabel: '同步 S5：1 m 抛物面 @ 10 GHz',
        sandboxPreset: { daM: 1.0, freqHz: 10e9 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'R=r-\\T{t1}{z\'\\cos\\theta}+\\T{t2}{\\frac{z\'^{2}\\sin^{2}\\theta}{2r}}+\\T{t3}{\\frac{z\'^{3}\\cos\\theta\\sin^{2}\\theta}{2r^{2}}}+\\cdots',
        narration: '按 z′/r 展开。第一项是平行射线的程差；后面各项依次按 1/r、1/r² 变小。',
        why: '二项式展开 √(1+x)=1+x/2−x²/8+x³/16−…，x=(−2rz′cosθ+z′²)/r²，按 z′ 的幂次合并。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{远场：只留}\\ \\T{t1}{\\text{一次项}}.\\quad \\max_{z\',\\theta}\\ k\\,\\T{t2}{\\frac{z\'^{2}\\sin^{2}\\theta}{2r}}=\\frac{kD_a^{2}}{8r}\\le\\frac{\\pi}{8}\\ \\Longrightarrow\\ \\boxed{r\\ge\\frac{2D_a^{2}}{\\lambda}}',
        narration: '丢掉二次项，最坏情况（天线边缘、侧向观察）的相位误差约定为不超过 π/8，即 22.5°。',
        approx: { id: 'A4', drop: '相位中的二次项 k z′² sin²θ /(2r)', condition: 'r ≥ 2D_a²/λ（相位误差 ≤ 22.5°）', meter: 'S5' },
        checkpoint: {
          type: 'numeric',
          prompt: '口径 1 m 的天线工作在 10 GHz，远场至少从多少米开始？',
          answer: 66.7,
          tolerance: 0.5,
          feedback: {
            correct: 'λ=3 cm，2×1²/0.03 = 66.7 m。所以大天线的方向图很少在“足够远”的地方直接测——见第 8 章。',
            wrong: '先算 λ = c/f = 0.03 m，再代入 2D_a²/λ = 2×1²/0.03 ≈ 66.7 m。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{菲涅耳区：留}\\ \\T{t1}{\\text{一次}}\\ \\text{与}\\ \\T{t2}{\\text{二次项}}.\\quad \\max_{z\',\\theta}\\ k\\,\\T{t3}{\\frac{z\'^{3}\\cos\\theta\\sin^{2}\\theta}{2r^{2}}}\\le\\frac{\\pi}{8}\\ \\Longrightarrow\\ \\boxed{r\\ge0.62\\sqrt{\\frac{D_a^{3}}{\\lambda}}}',
        narration: '再往里走，三次项也不能丢了。同样以 π/8 为限，得到辐射近场的内边界。',
        why: 'cosθ sin²θ 在 θ=54.7° 取最大值 2/(3√3)=0.385；z′=D_a/2。解得 r²=0.385 D_a³/λ。',
        approx: { id: 'A5', drop: '相位中的三次项', condition: 'r ≥ 0.62√(D_a³/λ)', meter: 'S5' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\underbrace{0<r<0.62\\sqrt{D_a^{3}/\\lambda}}_{\\text{感应近场}}\\quad \\underbrace{<r<2D_a^{2}/\\lambda}_{\\text{辐射近场（菲涅耳区）}}\\quad \\underbrace{r>2D_a^{2}/\\lambda}_{\\text{远场（夫琅禾费区）}}',
        narration: '三个区。感应近场里储能占主导；菲涅耳区里已是辐射场，但方向图的形状还在随距离变；到了远场，形状定型，只剩 1/r 的整体衰减。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'D_a\\ll\\lambda:\\qquad r_{\\text{ff}}=\\max\\Big(\\frac{2D_a^{2}}{\\lambda},\\ 1.6\\lambda,\\ 5D_a\\Big)',
        narration: '对电小天线，2D_a²/λ 小得没有意义。此时卡住你的是上一节的 kr≫1。工程上三条一起用：相位、感应项残余、幅度一致性。',
        why: '1.6λ 对应感应项 1/(kr) ≤ 0.1；5D_a 保证 1/R 的幅度差异可忽略。后两条为工程经验门槛。',
        sandboxActionLabel: '同步 S5：切到电小示例 (1 cm @ 100 MHz)',
        sandboxPreset: { daM: 0.01, freqHz: 100e6 },
      },
    ],
    recap: [
      '2D_a²/λ 来自把边缘二次相位误差压到 22.5°（π/8）以内的约定，不是物理突变面。',
      '0.62√(D_a³/λ) 来自把三次相位误差压到 22.5° 以内，划分感应近场与菲涅耳区。',
      '电小天线（D_a < 0.1λ）必须联合使用 max(2D_a²/λ, 1.6λ, 5D_a) 判定远场起点。',
    ],
  },

  D5: {
    id: 'D5',
    title: '把电振子“翻”成小环',
    gist: '利用麦克斯韦方程的电磁对偶性，无需重做旋度计算，直接写出磁基本振子（小电流环）的全部场分量、低阻波阻抗与 (a/λ)⁴ 辐射电阻。',
    section: '2.4',
    sandbox: 'S6',
    lo: 'LO6',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\begin{array}{l}\\nabla\\times\\mathbf E=-j\\omega\\mu\\mathbf H\\ \\T{m}{-\\,\\mathbf M}\\\\\\nabla\\times\\mathbf H=\\ \\ j\\omega\\varepsilon\\mathbf E+\\mathbf J\\end{array}',
        narration: '假想存在磁流 M。两条旋度方程立刻变得对称——差别只在一个负号和 ε、μ 的位置。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\mathbf E\\to\\mathbf H,\\quad \\mathbf H\\to-\\mathbf E,\\quad \\mathbf J\\to\\mathbf M,\\quad \\varepsilon\\leftrightarrow\\mu,\\quad \\eta\\to\\frac1\\eta',
        narration: '做这组替换，方程组变回它自己。于是任何电流源的解，替换后就是对应磁流源的解——不必重新推导。',
        sandboxActionLabel: '同步 S6：半翻转对比电/磁对偶',
        sandboxPreset: { flipped: true },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{小电流环}\\ (I,\\ S=\\pi a^{2})\\ \\ \\Longleftrightarrow\\ \\ \\text{磁流元}\\ \\ I_m\\ell=j\\omega\\mu\\,IS',
        narration: '小电流环在远处看就是一个磁偶极子。它等价于沿环轴线放置的一小段磁流。',
        why: '比较小环的严格解与磁流元的对偶解，二者在 a≪λ 时全空间一致，由此定出等效关系。',
        approx: { id: 'A6', drop: '环上电流的相位变化与环的有限尺寸', condition: '周长 C=2πa < λ/10', meter: 'S6' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\begin{aligned}\\T{efield}{E_\\varphi}&=\\frac{\\eta k^{2}IS\\,\\sin\\theta}{4\\pi r}\\Big[\\T{rad}{1}+\\T{ind}{\\frac{1}{jkr}}\\Big]e^{-jkr}\\\\\\T{hfield}{H_\\theta}&=-\\frac{k^{2}IS\\,\\sin\\theta}{4\\pi r}\\Big[\\T{rad}{1}+\\T{ind}{\\frac{1}{jkr}}-\\T{qs}{\\frac{1}{(kr)^{2}}}\\Big]e^{-jkr}\\\\\\T{hfield}{H_r}&=\\frac{jkIS\\,\\cos\\theta}{2\\pi r^{2}}\\Big[\\T{ind}{1}+\\T{qs}{\\frac{1}{jkr}}\\Big]e^{-jkr}\\end{aligned}',
        narration: '把 D2 的三个式子逐一替换：原来的 H_φ 变成 E_φ，原来的 E_θ、E_r 变成 H_θ、H_r。三项结构原封不动。',
        sandboxActionLabel: '同步 S6：切到小环场图',
        sandboxPreset: { flipped: true },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{方向图：}\\ \\sin\\theta\\qquad\\text{极化：}\\ E_\\varphi\\ (\\text{与电振子正交})\\qquad D=1.5',
        narration: '同样呈圆环面方向图：零陷位于环轴线上，最大辐射位于环所在平面内，区别在于电场极化方向旋转了 90°。',
        checkpoint: {
          type: 'mcq',
          prompt: '水平放置的小环（轴线竖直），在水平面内辐射的是什么极化？',
          options: ['A. 垂直极化', 'B. 水平极化', 'C. 圆极化'],
          answer: 'B',
          feedback: {
            A: '那是竖直电振子的极化。',
            B: '正确！小环只产生沿环切向的 E_φ，水平环的切向电场也在水平面内，故为水平极化。',
            C: '单个小环只有 E_φ 一个分量。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'Z_w=\\frac{E_\\varphi}{-H_\\theta}\\ \\xrightarrow{\\ kr\\ll1\\ }\\ j\\eta\\,kr\\qquad\\big(|Z_w|\\ll\\eta,\\ \\text{感性}\\big)',
        narration: '小环的近场是“低阻抗场”：磁场强、电场弱。kr=0.1 时只有 38 Ω。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\boxed{R_r=\\eta\\,\\frac{8\\pi^{3}}{3}\\Big(\\frac{S}{\\lambda^{2}}\\Big)^{2}N^{2}}\\ \\approx\\ 31149\\Big(\\frac{S}{\\lambda^{2}}\\Big)^{2}N^{2}\\ \\Omega',
        narration: '对偶到辐射功率上，得小环的辐射电阻：正比于面积的平方，也就是尺寸的四次方。N 匝再乘 N²。',
        why: '由 D6 的 P_rad 作对偶替换 Iℓ→I_mℓ=jωμIS、η→1/η 得 P=η(π/3)(k²|I|S/λ)²…，化简即得。',
        checkpoint: {
          type: 'mcq',
          prompt: '单匝小环的半径加倍，辐射电阻变为原来的几倍？',
          options: ['A. 2', 'B. 4', 'C. 8', 'D. 16'],
          answer: 'D',
          feedback: {
            A: '面积按 r² 变大，而 R_r ∝ S² ∝ r⁴。',
            B: '面积变 4 倍，电阻正比于面积的平方。',
            C: '是面积平方，即 4² = 16 倍。',
            D: '正确！a → 2a ⇒ S → 4S ⇒ R_r ∝ S² → 16R_r。',
          },
        },
      },
    ],
    recap: [
      '对偶替换 E→H、H→−E、ε↔μ、η→1/η 让人零推导直接得到磁基本振子全部场。',
      '小环方向图同样是 sinθ（轴向为零），近场波阻抗为低阻感性 jηkr。',
      '小环 R_r ∝ (S/λ²)²N² ∝ (a/λ)⁴N²；小尺寸单匝环电阻极小，因此工程常绕多匝加铁氧体。',
    ],
  },

  D6: {
    id: 'D6',
    title: '数一数走了多少能量',
    gist: '由复坡印廷矢量分离出与 r 无关的辐射有功功率和按 1/r³ 剧增的无功功率，推出 R_r = 789(ℓ/λ)² Ω 与 D = 1.5。',
    section: '2.5',
    sandbox: 'S3',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{beam}{\\mathbf S}=\\tfrac12\\,\\mathbf E\\times\\mathbf H^{*}=\\tfrac12\\big(E_\\theta H_\\varphi^{*}\\,\\hat{\\mathbf r}-E_rH_\\varphi^{*}\\,\\hat{\\boldsymbol\\theta}\\big)',
        narration: '复坡印廷矢量：实部是平均每秒真正流走的功率密度，虚部是来回晃荡的那部分。',
        sandboxActionLabel: '同步 S3：切到时间平均视图 (r = 0.5λ)',
        sandboxPreset: { view: 'average', rLambda: 0.5 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'S_r=\\frac{\\eta}{8}\\left|\\frac{I\\ell}{\\lambda}\\right|^{2}\\frac{\\sin^{2}\\theta}{r^{2}}\\Big[\\T{rad}{1}-\\T{qs}{\\frac{j}{(kr)^{3}}}\\Big]',
        narration: '径向分量：三项乘两项，交叉项竟然全部抵消，只剩一个实的 1 和一个虚的 1/(kr)³。',
        why: '(1−jx−x²)(1+jx)=1−jx³，其中 x=1/(kr)；第二个括号来自 H_φ 的共轭。',
      },
      {
        id: 's2a',
        depth: 'detail',
        tex: '\\tfrac12E_\\theta H_\\varphi^{*}=\\tfrac12\\cdot\\frac{\\eta k^{2}|I\\ell|^{2}\\sin^{2}\\theta}{16\\pi^{2}r^{2}}\\Big(1+\\frac{1}{jkr}-\\frac{1}{(kr)^{2}}\\Big)\\Big(1-\\frac{1}{jkr}\\Big)',
        narration: '逐项相乘验证。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'S_\\theta=\\frac{j\\eta k|I\\ell|^{2}\\cos\\theta\\sin\\theta}{16\\pi^{2}r^{3}}\\Big[1+\\frac{1}{(kr)^{2}}\\Big]',
        narration: '极向分量是纯虚数：能量沿 θ 方向在两极与赤道之间来回倒，平均下来一点不走。',
        sandboxActionLabel: '同步 S3：查看纯振荡 S_θ 环流',
        sandboxPreset: { view: 'oscillating', showThetaFlow: true },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'P=\\oint S_r\\,r^{2}\\sin\\theta\\,d\\theta\\,d\\varphi=\\eta\\,\\frac{\\pi}{3}\\left|\\frac{I\\ell}{\\lambda}\\right|^{2}\\Big[\\T{rad}{1}-\\T{qs}{\\frac{j}{(kr)^{3}}}\\Big]',
        narration: '在整个球面上积分。r² 把 1/r² 消掉了。',
        why: '∮sin²θ dΩ = 8π/3。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\T{beam}{P_{\\mathrm{rad}}}=\\mathrm{Re}\\,P=\\eta\\,\\frac{\\pi}{3}\\left|\\frac{I\\ell}{\\lambda}\\right|^{2}}\\qquad Q=\\mathrm{Im}\\,P=-\\frac{P_{\\mathrm{rad}}}{(kr)^{3}}',
        narration: '实部与 r 无关——能量守恒，一分不少。虚部为负（容性：电场储能占上风），离得越近越大。',
        sandboxActionLabel: '同步 S3：切回瞬时流 + p(t) 曲线',
        sandboxPreset: { view: 'instantaneous', rLambda: 0.159 },
        checkpoint: {
          type: 'mcq',
          prompt: '把观察球面的半径减半，P_rad 和 |Q| 分别如何变化？',
          options: ['A. 都不变', 'B. P_rad 不变，|Q| 变 8 倍', 'C. 都变 4 倍', 'D. P_rad 变 4 倍，|Q| 不变'],
          answer: 'B',
          feedback: {
            A: '|Q| ∝ 1/r³，半径减半会剧增 8 倍。',
            B: '正确！有功功率守恒与 r 无关，而 |Q| = P_rad/(kr)³ ∝ 1/r³。',
            C: '有功功率穿过任何球面都相同。',
            D: '刚好说反了：P_rad 不变，|Q| 变为 8 倍。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\boxed{\\T{beam}{R_r}=\\frac{2P_{\\mathrm{rad}}}{|I|^{2}}=\\eta\\,\\frac{2\\pi}{3}\\Big(\\frac{\\ell}{\\lambda}\\Big)^{2}}\\approx789\\Big(\\frac{\\ell}{\\lambda}\\Big)^{2}\\ \\Omega',
        narration: '从电路端口看，辐射像一只电阻。振子越短，这只电阻越小。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: 'U=r^{2}\\,\\mathrm{Re}\\,S_r=\\frac{\\eta}{8}\\left|\\frac{I\\ell}{\\lambda}\\right|^{2}\\sin^{2}\\theta,\\qquad D=\\frac{4\\pi U_{\\max}}{P_{\\mathrm{rad}}}=\\frac{4\\pi}{8\\pi/3}=\\boxed{1.5}',
        narration: '单位立体角里的功率叫辐射强度。最大方向的强度是“平均撒向四面八方”时的 1.5 倍——方向性系数（1.76 dBi）。',
      },
      {
        id: 's8',
        depth: 'detail',
        tex: '\\text{三角电流分布（真实短振子）：}\\ \\ell_{\\mathrm{eff}}=\\frac{\\ell}{2}\\ \\Longrightarrow\\ R_r=\\eta\\,\\frac{\\pi}{6}\\Big(\\frac{\\ell}{\\lambda}\\Big)^{2}\\approx197\\Big(\\frac{\\ell}{\\lambda}\\Big)^{2}\\ \\Omega',
        narration: '真实短振子两端电流必须为零，电流沿导线近似呈三角形，平均值只有一半，辐射电阻降为四分之一。',
        approx: { id: 'A7', drop: '电流沿振子的变化', condition: '均匀电流仅在两端有电容加载（如顶负载）时近似成立', meter: 'S7' },
      },
      {
        id: 's9',
        depth: 'detail',
        tex: '|I\\ell|=\\omega p\\ \\Longrightarrow\\ P_{\\mathrm{rad}}=\\frac{\\omega^{4}p^{2}}{12\\pi\\varepsilon c^{3}}=\\frac{q^{2}\\langle a^{2}\\rangle}{6\\pi\\varepsilon c^{3}}',
        narration: '换成偶极矩和电荷的加速度——这就是第 1 章的 Larmor 公式对一个周期取平均。两条路走到了同一个地方。',
      },
    ],
    recap: [
      'P_rad 与球面半径 r 严格无关（能量守恒），而无功功率 Q = −P_rad/(kr)³ 在近场占压倒优势。',
      '均匀短振子 R_r = 789.0(ℓ/λ)² Ω（三角电流为 1/4），方向性系数 D = 1.5 (1.76 dBi)，HPBW = 90°。',
      '与第 1 章 Larmor 公式完全等价，两条推导路线汇合于同一物理结果。',
    ],
  },

  D7: {
    id: 'D7',
    title: '一张用到全书结束的公式速查表',
    gist: '把任意电流的远场计算凝练为辐射矢量积分 N 与横向投影 E ≈ −jωA_⊥，这是第 4–7 章全部天线的共同出发点。',
    section: '2.5',
    sandbox: 'S7',
    lo: 'LO8',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{Avec}{\\mathbf A}(\\mathbf r)\\approx\\frac{\\mu\\,e^{-jkr}}{4\\pi r}\\underbrace{\\int_{V\'}\\mathbf J(\\mathbf r\')\\,e^{\\,jk\\,\\hat{\\mathbf r}\\cdot\\mathbf r\'}\\,dV\'}_{\\T{N}{\\mathbf N(\\theta,\\varphi)}}',
        narration: '对任意电流分布，远处的 A 都是“一个球面波 × 一个只和方向有关的矢量”。后者叫辐射矢量。',
        approx: { id: 'A4', drop: '相位中的二次项 k z′² sin²θ /(2r)', condition: 'r ≥ 2D_a²/λ（相位误差 ≤ 22.5°）', meter: 'S5' },
        extraApprox: [{ id: 'A8', drop: '幅度中 1/R 与 1/r 之差', condition: 'r ≫ D_a（工程取 5D_a）', meter: 'S7' }],
        sandboxActionLabel: '同步 S7：打开有限长度 (A1) 误差对比',
        sandboxPreset: { finiteLenOn: true, finiteLenLambda: 0.2 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{E_\\theta\\approx-j\\omega A_\\theta,\\qquad E_\\varphi\\approx-j\\omega A_\\varphi,\\qquad E_r\\approx0,\\qquad \\mathbf H\\approx\\frac{1}{\\eta}\\,\\hat{\\mathbf r}\\times\\mathbf E}',
        narration: '远场里不必再求旋度：把 A 的横向分量乘上 −jω 就是 E；H 由 E 转 90°、除以 η 得到。',
        why: '旋度中对 e^{−jkr} 求导给出 −jk 因子（1/r 项）；对 1/r 及角度求导只产生 1/r² 项，在远场中舍去。',
        approx: { id: 'A3', drop: '感应项、准静态项与径向电场 E_r', condition: 'kr ≫ 1（r=1.12λ 幅度误差 1%，r=1.83λ 相位误差 5°）', meter: 'S7' },
        sandboxActionLabel: '同步 S7：检验 1% / 5° 远场容差',
        sandboxPreset: { finiteLenOn: false, tolAmpPct: 1.0, tolPhaseDeg: 5.0 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{验证（赫兹偶极子）：}\\ A_\\theta=-\\frac{\\mu I\\ell\\,e^{-jkr}}{4\\pi r}\\sin\\theta\\ \\Longrightarrow\\ E_\\theta=\\frac{j\\omega\\mu I\\ell\\,\\sin\\theta}{4\\pi r}e^{-jkr}=\\frac{j\\eta kI\\ell\\,\\sin\\theta}{4\\pi r}e^{-jkr}\\ \\checkmark',
        narration: '和 D3-s5 的远场极限一字不差。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'U(\\theta,\\varphi)=\\frac{\\eta k^{2}}{32\\pi^{2}}\\Big(|N_\\theta|^{2}+|N_\\varphi|^{2}\\Big)',
        narration: '辐射强度只取决于辐射矢量的横向部分。从这里出发，方向图、方向性系数、增益——第 3 章的一切——都只是对 U 做不同的加工。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{array}{l|l}\\text{第 4 章}&\\mathbf J=\\text{导线上的正弦电流}\\\\\\text{第 5 章}&\\mathbf J=\\text{一排离散的点源}\\ \\Rightarrow\\ \\mathbf N\\propto\\text{阵因子}\\\\\\text{第 6 章}&\\mathbf J,\\mathbf M=\\text{口径上的等效面流}\\ \\Rightarrow\\ \\mathbf N\\propto\\text{口径场的傅里叶变换}\\end{array}',
        narration: '后面每一章，都只是往这个积分里放进不同的电流。',
      },
    ],
    recap: [
      '远场只需算出辐射矢量 N(θ, φ) = ∫ J(r′) e^{jk r̂·r′} dV′，无需对球面波再做旋度求导。',
      '横向投影 E_θ ≈ −jωA_θ、E_φ ≈ −jωA_φ、H ≈ (1/η)r̂×E 是全书第 4–7 章统一的远场引擎。',
      '每一条省略都有账可查（A1–A8），可随时在 S4/S5/S6/S7 中量化代价。',
    ],
  },
};

export interface ApproxLedgerRow {
  id: string;
  source: string;
  drop: string;
  condition: string;
  meter: 'S4' | 'S5' | 'S6' | 'S7';
  meterDesc: string;
  preset: Record<string, unknown>;
}

export const CH02_APPROX_LEDGER: ApproxLedgerRow[] = [
  {
    id: 'A1',
    source: 'D2-s2',
    drop: '源上各点到场点的距离差异（点源化）',
    condition: 'ℓ ≪ λ 且 ℓ ≪ r',
    meter: 'S7',
    meterDesc: 'S7：“有限长度”开关（21 段电流元叠加 vs 点源）',
    preset: { finiteLenOn: true, finiteLenLambda: 0.25, triangularOn: false },
  },
  {
    id: 'A2',
    source: 'D3-s3',
    drop: '辐射项与感应项（准静态近似）',
    condition: 'kr ≤ 0.32（幅度偏差 ≤ 5%）',
    meter: 'S4',
    meterDesc: 'S4：全场 vs 静态场叠加曲线',
    preset: { kr: 0.25, showStatic: true },
  },
  {
    id: 'A3',
    source: 'D3-s5、D7-s2',
    drop: '感应项、准静态项与径向电场 E_r（远场近似）',
    condition: 'kr ≫ 1（r=1.12λ 幅度误差 1%，r=1.83λ 相位误差 5°）',
    meter: 'S7',
    meterDesc: 'S7 主视图：三条远场误差曲线与容差求解',
    preset: { finiteLenOn: false, tolAmpPct: 1.0, tolPhaseDeg: 5.0 },
  },
  {
    id: 'A4',
    source: 'D4-s3、D7-s1',
    drop: '相位中的二次项 k z′² sin²θ /(2r)',
    condition: 'r ≥ 2D_a²/λ（边缘相位误差 ≤ 22.5°）',
    meter: 'S5',
    meterDesc: 'S5：夫琅禾费远场边界（第 5 章 S9 可见 22.5° 相位）',
    preset: { daM: 1.0, freqHz: 10e9 },
  },
  {
    id: 'A5',
    source: 'D4-s4',
    drop: '相位中的三次项',
    condition: 'r ≥ 0.62√(D_a³/λ)',
    meter: 'S5',
    meterDesc: 'S5：菲涅耳辐射近场内边界',
    preset: { daM: 1.0, freqHz: 10e9 },
  },
  {
    id: 'A6',
    source: 'D5-s3',
    drop: '环上电流的不均匀与环的有限尺寸',
    condition: '周长 C = 2πa < λ/10',
    meter: 'S6',
    meterDesc: 'S6：周长有效性监控（C > 0.1λ 琥珀色警告）',
    preset: { aLambda: 0.03, turns: 1, flipped: true },
  },
  {
    id: 'A7',
    source: 'D6-s8',
    drop: '电流沿振子的变化（均匀 vs 三角分布）',
    condition: '均匀电流仅在顶负载/极短振子成立',
    meter: 'S7',
    meterDesc: 'S7：“三角电流”开关（21 段三角权重对比）',
    preset: { finiteLenOn: true, finiteLenLambda: 0.15, triangularOn: true },
  },
  {
    id: 'A8',
    source: 'D7-s1',
    drop: '幅度中的 1/R 与 1/r 差异',
    condition: 'r ≫ D_a（工程取 5D_a）',
    meter: 'S5',
    meterDesc: 'S5 第三判据（如 28 GHz 1 cm AiP 由 5D_a = 5 cm 主导）',
    preset: { daM: 0.01, freqHz: 28e9 },
  },
];

export const CH02_MISCONCEPTIONS: Record<string, MisconceptionItem> = {
  M1: {
    id: 'M1',
    section: '2.1',
    myth: '“矢量位只是数学技巧，换一种规范算出的场就不一样了。”',
    truth: '规范变换 A → A + ∇χ、Φ → Φ − jωχ 下，物理场 E 与 H 严格不变；洛伦茨规范只是让方程解耦。A 的物理图像很具体：它是“迟到并被 1/R 稀释的电流”。',
    question: '在 S1 时间域小窗中，下轨的 A(t) 与上轨的 i(t) 是什么关系？',
    targetSandbox: 'S1',
    actionLabel: '去 S1 看 A(t) 与 i(t) 延迟',
    preset: { sources: 1, retardation: true, showTimeTrace: true },
  },
  M2: {
    id: 'M2',
    section: '2.3',
    myth: '“近场区里没有辐射，辐射是到了远场才产生的。”',
    truth: '辐射项 1/r 处处存在，P_rad 穿过任何半径的球面都相同（r = 0.05λ 时仍是 0.1578 W）；近场只是被更大的无功项淹没。',
    question: '在 S3 中把观察球拉到 r = 0.05λ 并切到时间平均视图：无功是有功的 32 倍——那有功功率是零吗？',
    targetSandbox: 'S3',
    actionLabel: '去 S3 看 r = 0.05λ 平均辐射流',
    preset: { view: 'average', rLambda: 0.05 },
  },
  M3: {
    id: 'M3',
    section: '2.3',
    myth: '“一过 2D_a²/λ，近场就突然变成远场。”',
    truth: '边界是 22.5° 相位误差的工程约定，场是连续过渡的；低副瓣测量常要求 4D_a²/λ 甚至更远。',
    question: '如果把容许边缘相位误差收紧一半到 11.25°，远场边界会移到哪里？',
    targetSandbox: 'S5',
    actionLabel: '去 S5 检查三区连续过渡',
    preset: { daM: 1.0, freqHz: 10e9 },
  },
  M4: {
    id: 'M4',
    section: '2.2',
    myth: '“偶极子沿杆的方向辐射最强，像手电筒一样。”',
    truth: 'E_θ 和 H_φ 都正比于 sinθ，在振子轴线（θ = 0°）严格为零；轴线上只剩下按 1/r²、1/r³ 衰减的不辐射径向电场 E_r。',
    question: '把 S2 探针拖到 z 轴上（θ = 0°）：这里哪个分量不为零？它随距离怎么衰减？',
    targetSandbox: 'S2',
    actionLabel: '去 S2 把探针放上 z 轴',
    preset: { probeR: 0.5, probeThetaDeg: 2, showE: true, showH: true },
  },
  M5: {
    id: 'M5',
    section: '2.5',
    myth: '“辐射电阻就是导线的电阻，会发热。”',
    truth: 'R_r 是把辐射出去的电磁功率折算到端口电流的等效电阻，不耗散为热；真正发热的是导线自身的欧姆损耗电阻。',
    question: '如果把天线导线换成零电阻超导体，辐射电阻 R_r 会消失吗？',
    targetSandbox: 'S6',
    actionLabel: '去 S6 查看辐射电阻计',
    preset: { ellLambda: 0.1, linkSize: true },
  },
  M6: {
    id: 'M6',
    section: '2.4',
    myth: '“环形天线沿着环的轴线方向辐射最强。”',
    truth: '小环方向图同样是 sinθ（θ 自环轴起算），轴线方向是零点，最大值在环所在的平面内。（只有周长 C ≈ λ 的大环才沿轴向辐射。）',
    question: '把 S6 拨到小环并观察环轴线方向：那里的 E_φ 是多少？',
    targetSandbox: 'S6',
    actionLabel: '去 S6 对偶翻转看小环',
    preset: { flipped: true, aLambda: 0.05 },
  },
  M7: {
    id: 'M7',
    section: '2.3',
    myth: '“电小天线的 2D_a²/λ 只有几毫米，所以贴着它就是远场。”',
    truth: '对 D_a = 1 cm @ 100 MHz，2D_a²/λ 仅 0.067 mm，但 λ/(2π) = 47.7 cm！电小天线卡脖子的是 kr ≫ 1（感应项残余），远场起点须取 max(2D_a²/λ, 1.6λ, 5D_a) = 4.80 m。',
    question: '距离电小天线 0.067 mm 之外，1/r² 和 1/r³ 项就消失了吗？',
    targetSandbox: 'S5',
    actionLabel: '去 S5 载入电小示例反证',
    preset: { daM: 0.01, freqHz: 100e6 },
  },
  M8: {
    id: 'M8',
    section: '2.3',
    myth: '“空间中处处 E/H = 377 Ω。”',
    truth: '仅在远场成立；在 kr = 0.1 的近场处，电振子波阻抗高达 3730 Ω（高阻容性），而小环低至 38.05 Ω（低阻感性）。',
    question: '把 S4 游标拖到 kr = 0.1：为什么两条波阻抗曲线一上一下差近百倍？',
    targetSandbox: 'S4',
    actionLabel: '去 S4 把游标拉到 kr = 0.1',
    preset: { kr: 0.1, sourceMode: 'both' },
  },
  M9: {
    id: 'M9',
    section: '2.5',
    myth: '“无功功率是被浪费或损耗掉的功率。”',
    truth: '无功功率的时间平均严格为零，能量只是在源与近场之间每半周期往返一次；它不消耗能量，但迫使馈源提供更大的无功电压/电流，拉高 Q 值、压窄带宽。',
    question: '在 S3 瞬时功率 p(t) 曲线里，零线上方和下方两块面积哪块更大？它们的差值是什么？',
    targetSandbox: 'S3',
    actionLabel: '去 S3 看 p(t) 零线上下波形',
    preset: { view: 'instantaneous', rLambda: 0.12 },
  },
};

export const CH02_WHATIFS: WhatIfItem[] = [
  {
    id: 'wi-1',
    question: '如果没有滞后（c → ∞）？',
    targetSandbox: 'S1',
    preset: { retardation: false, showTimeTrace: true },
    phenomenon: '全空间所有相位钟瞬间同步摆动，等相位外扩环彻底消失，下轨 A(t) 与上轨 i(t) 零延迟重合。',
    why: '滞后因子 e^(−jkR) → 1，波动方程退化为泊松方程，电磁扰动以无限速度传递。',
    tradeoff: '没有滞后就没有波的传播与脱壳——这就是第 1 章的准静态集总世界。',
  },
  {
    id: 'wi-2',
    question: '只保留辐射项，场线还会“脱壳”吗？',
    targetSandbox: 'S2',
    preset: { termShown: 'rad', showE: true, showH: false, playing: true },
    phenomenon: '闭合场线不再在源附近出现“掐断脱壳”的鞍点动作，而是从中心直接向外涌出纯粹的同心壳层。',
    why: '脱壳需要 1/r 辐射项与 1/r² 感应项在鞍点处相互抗衡并反号掐断；单留辐射项丢失了近场锚定结构。',
    tradeoff: '只留辐射项虽简化了远场计算，却在 r < λ 处严重违背麦克斯韦近场边界条件。',
  },
  {
    id: 'wi-3',
    question: '把振子换成同样大小的小环？',
    targetSandbox: 'S6',
    preset: { flipped: true, linkSize: true, ellLambda: 0.1, turns: 1 },
    phenomenon: '电场线与磁场点阵完全对调，极化旋转 90°，而同样 0.1λ 尺寸下单匝小环的辐射电阻从 7.89 Ω 骤降至 1.92 Ω。',
    why: '电振子 R_r ∝ (ℓ/λ)²，小环 R_r ∝ (a/λ)⁴——小尺寸时高次幂惩罚极其惨重。',
    tradeoff: '小环虽在人体/金属附近不易受容性失谐，但必须靠多匝 N² 或高 μ 磁芯挽回辐射电阻。',
  },
  {
    id: 'wi-4',
    question: '站到 r = λ/20 处测 E/H？',
    targetSandbox: 'S4',
    preset: { kr: 0.31416, sourceMode: 'both', showShieldCard: true },
    phenomenon: '电振子 |Z_w| 迅速升至 1087 Ω（容性 −87°），小环 |Z_w| 跌至 130.5 Ω（感性 +87°），两者与 377 Ω 判若两物。',
    why: 'kr ≈ 0.314 位于深感应近场，电振子由 1/r³ 电场主导，小环由 1/r³ 磁场主导。',
    tradeoff: '近场 EMC 测量绝不能拿一只探头乘以 377 Ω 换算另一半场量，屏蔽选材更是截然相反。',
  },
  {
    id: 'wi-5',
    question: '如果远场幅度容差收紧到 0.1%？',
    targetSandbox: 'S7',
    preset: { finiteLenOn: false, tolAmpPct: 0.1, tolPhaseDeg: 5.0 },
    phenomenon: '幅度误差 0.1% 所需的最小距离从 1.117λ 猛增至 3.55λ（扩大超 3 倍）。',
    why: '赫兹偶极子远场幅度误差渐近按 1/(2(kr)²) 衰减，容差压缩 10 倍，距离须扩大 √10 ≈ 3.16 倍。',
    tradeoff: '精密计量暗室为了压低零点几 dB 的误差，往往要付出数倍的场地与造价成本。',
  },
];

export const CH02_MICRO_CHECKS: MicroCheckSpec[] = [
  // 2.1 (MC-1..3)
  {
    id: 'MC-1',
    section: '2.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '引入矢量磁位 A 的直接数学依据是哪条麦克斯韦方程？',
    options: ['A. ∇×E = −jωμH', 'B. ∇·H = 0', 'C. ∇×H = J + jωεE', 'D. ∇·(εE) = ρ'],
    answer: 'B',
    feedback: {
      A: '法拉第定律是在引入 A 之后用来引出标量位 Φ 的。',
      B: '正确！任何无散矢量场（∇·B = 0）必可写为另一矢量场的旋度 B = ∇×A。',
      C: '安培–麦克斯韦定律用于导出 A 的波动方程。',
      D: '高斯电通定律在时谐场中可由安培定律和电流连续性推出。',
    },
    explanation: '无散场必为旋度场：∇·H = 0 ⇒ H = (1/μ)∇×A。',
  },
  {
    id: 'MC-2',
    section: '2.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '在推导滞后势时，施加洛伦茨规范 ∇·A = −jωμεΦ 的真正作用是什么？',
    options: [
      'A. 改变磁场 H 的大小，使之更易测量',
      'B. 使 A 的方程与 Φ 解耦成独立的亥姆霍兹方程，且不改变物理场 E、H',
      'C. 消去位移电流项，让方程变为静磁学方程',
      'D. 强制要求电场只有径向分量',
    ],
    answer: 'B',
    misconceptionId: 'M1',
    feedback: {
      A: '警惕 M1 误解！规范变换严格不改变物理场 E 和 H。',
      B: '正确！洛伦茨规范利用了 A 散度的数学自由度，恰好抵消了 ∇(∇·A) 与 −jωμε∇Φ，使方程解耦。',
      C: '恰恰相反，k² = ω²με 完整保留了位移电流与波动效应。',
      D: '规范选择不影响物理电场的方向分布。',
    },
    explanation: '洛伦茨规范消去耦合梯度项，让 A 的三个直角分量各自满足独立的亥姆霍兹方程。',
  },
  {
    id: 'MC-3',
    section: '2.1',
    lo: 'LO1',
    kind: 'clock-drag',
    prompt: '源当前相位为 0°（朝右）。把钟表指针拨到距源 R = 0.75λ 处矢量位 A 应有的相位（逆时针为超前）。',
    targetDeg: 90,
    tolerance: 8,
    explanation: '滞后相位 −kR = −2π×0.75 = −270°，按模 360° 等价于 +90°（12 点钟方向）。',
  },

  // 2.2 (MC-4..6)
  {
    id: 'MC-4',
    section: '2.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '沿 z 轴放置的电基本振子，其矢量磁位 A 在直角坐标系中有哪些非零分量？',
    options: ['A. 只有 A_z', 'B. A_x 和 A_y', 'C. A_x、A_y、A_z 都有', 'D. 只有 A_r'],
    answer: 'A',
    feedback: {
      A: '正确！直角坐标下 A 的每个分量由 J 的对应分量单独积分决定，J 只有 z 分量，故 A 只有 A_z。',
      B: 'J_x = J_y = 0，因此 A_x = A_y = 0。',
      C: '矢量位在直角坐标系下不会凭空混出垂直于源电流的分量。',
      D: 'A_r 是球坐标分量，不是直角坐标分量（球坐标下有 A_r 和 A_θ）。',
    },
    explanation: '滞后积分在直角坐标下按分量线性叠加，z 向电流只产生 A_z。',
  },
  {
    id: 'MC-5',
    section: '2.2',
    lo: 'LO2',
    kind: 'order',
    prompt: '请按源外求解电磁场的标准配方顺序，依次点击排列四个物理量：',
    orderItems: ['电流 J', '矢量位 A', '磁场 H', '电场 E'],
    explanation: '标准三步配方：J →(滞后积分)→ A →((1/μ)∇×)→ H →((1/jωε)∇×)→ E。',
  },
  {
    id: 'MC-6',
    section: '2.2',
    lo: 'LO2',
    kind: 'meridian-click',
    prompt: '在下方子午面圆盘上，点击竖直电基本振子极向电场 |E_θ| 最大的方向：',
    meridianMode: 'dipole-max',
    misconceptionId: 'M4',
    explanation: 'E_θ ∝ sinθ，在垂直于振子轴的赤道面（θ = 90°）取得最大值；轴线方向（θ = 0°）为零。',
  },

  // 2.3 (MC-7..12)
  {
    id: 'MC-7',
    section: '2.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '在电距离 kr = 0.05 处，电基本振子的极向电场 E_θ 由哪一项主导？',
    options: ['A. 辐射项 (1/r)', 'B. 感应项 (1/r²)', 'C. 准静态项 (1/r³)', 'D. 三项一样大'],
    answer: 'C',
    feedback: {
      A: '辐射项权重为 1，而准静态项权重高达 1/(0.05)² = 400。',
      B: '感应项权重为 1/0.05 = 20，仍远小于准静态项的 400。',
      C: '正确！三项比例 1 : 20 : 400，准静态项占绝对统治地位。',
      D: '三项相等只在 kr = 1 处发生。',
    },
    explanation: 'kr = 0.05 时，1 : 1/(kr) : 1/(kr)² = 1 : 20 : 400，准静态项主导。',
  },
  {
    id: 'MC-8',
    section: '2.3',
    lo: 'LO3',
    kind: 'pair',
    prompt: '把赫兹偶极子公式中的三项与其经典物理“前身”准确配对：',
    pairItems: [
      { left: '准静态项 (1/r³)', right: '静电偶极子的库仑电场' },
      { left: 'H_φ 的感应项 (1/r²)', right: '毕奥–萨伐尔恒定电流磁场' },
      { left: '辐射项 (1/r)', right: '第 1 章加速电荷的场线扭结' },
    ],
    explanation: '近场复现静电磁定律，远场兑现第 1 章的 1/r 辐射扭结。',
  },
  {
    id: 'MC-9',
    section: '2.3',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '在感应近场（例如 r = 0.05λ）内，1/r 辐射项是否存在？',
    options: [
      'A. 不存在，辐射是在 kr = 1 处才产生的',
      'B. 存在，只是幅度远小于 1/r² 和 1/r³ 项',
      'C. 只在振子轴线上存在',
      'D. 存在，且比准静态项更大',
    ],
    answer: 'B',
    misconceptionId: 'M2',
    feedback: {
      A: '警惕 M2 误解！1/r 项在全空间处处存在，P_rad 穿过任何球面都相同。',
      B: '正确！辐射项一直都在默默搬运有功功率，只是在近场被庞大的无功项遮住了。',
      C: '轴线上 sinθ = 0，辐射项反而为零。',
      D: 'r = 0.05λ 时 kr = 0.314，1/r³ 项比 1/r 项大约 10 倍。',
    },
    explanation: '辐射项是全空间解析解的一部分，能量守恒保证穿过任何球面的净辐射功率都等于 P_rad。',
  },
  {
    id: 'MC-10',
    section: '2.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '电基本振子在 kr = 0.1 处的波阻抗 Z_w = E_θ/H_φ 量级与性质是什么？',
    options: [
      'A. 约 377 Ω，纯阻性',
      'B. 约 3730 Ω（几千欧），容性高阻',
      'C. 约 38 Ω（几十欧），感性低阻',
      'D. 0 Ω，完全短路',
    ],
    answer: 'B',
    misconceptionId: 'M8',
    feedback: {
      A: '注意常见误区：自由空间波阻抗 376.73 Ω（≈ 377 Ω）只在远场成立，近场由电/磁源性质主导。',
      B: '正确！电振子近场电场极强、磁场相对较弱，|Z_w| ≈ η/(kr) ≈ 3730 Ω，相角 −89.94°（容性）。',
      C: '约 38 Ω 感性低阻是磁基本振子（小环）在 kr = 0.1 处的波阻抗。',
      D: '电振子近场电场很强，阻抗远大于 η₀ 而非 0。',
    },
    explanation: '电振子是高阻抗电场源，kr = 0.1 时 |Z_w| = 3730.0 Ω ∠−89.94°。',
  },
  {
    id: 'MC-11',
    section: '2.3',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '一副最大口径 D_a = 0.5 m 的天线工作在 f = 6 GHz，其夫琅禾费远场起点 2D_a²/λ 是多少米？',
    answer: 10.0,
    tolerance: 0.2,
    unit: 'm',
    explanation: '6 GHz 对应 λ = 0.05 m（5 cm），代入 2D_a²/λ = 2 × 0.25 / 0.05 = 10.0 m（且远大于 1.6λ = 0.08 m 与 5D_a = 2.5 m）。',
  },
  {
    id: 'MC-12',
    section: '2.3',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '对电尺寸 D_a = λ/20 的电小天线，决定远场起点的关键判据是什么？',
    options: [
      'A. 仍用 2D_a²/λ = 0.005λ，紧贴天线就是远场',
      'B. 须满足 kr ≫ 1（工程取 r ≥ 1.6λ），以压低近场感应项',
      'C. 只看 0.62√(D_a³/λ)',
      'D. 任何距离都是远场',
    ],
    answer: 'B',
    misconceptionId: 'M7',
    feedback: {
      A: '此处属于典型 M7 误区：0.005λ 处 kr 仅 0.03，完全处于深感应近场区。',
      B: '正确！电小天线时 2D_a²/λ 失效，须由 max(2D_a²/λ, 1.6λ, 5D_a) 中的 1.6λ 主导。',
      C: '电小时 0.62√(D_a³/λ) 也远小于 λ/(2π)，同样失效。',
      D: '点源在 kr ≲ 1 处仍有极强的 1/r² 与 1/r³ 储能近场。',
    },
    explanation: '电小天线必须联合三条判据：max(2D_a²/λ, 1.6λ, 5D_a)。',
  },

  // 2.4 (MC-13..14)
  {
    id: 'MC-13',
    section: '2.4',
    lo: 'LO6',
    kind: 'meridian-click',
    prompt: '在下方子午面圆盘上，点击水平放置的小电流环（轴线沿 z 轴）方向图的零点方向：',
    meridianMode: 'loop-null',
    misconceptionId: 'M6',
    explanation: '由对偶原理，小环与电振子同为 sinθ 方向图：最大值在水平环面内（θ = 90°），零点在环的轴线（θ = 0° / 180°）上。',
  },
  {
    id: 'MC-14',
    section: '2.4',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '保持小环半径与频率不变（仍满足周长 C < 0.1λ），把绕线匝数从 1 匝增至 10 匝，辐射电阻变为原来的几倍？',
    options: ['A. 10 倍', 'B. 20 倍', 'C. 100 倍', 'D. 10000 倍'],
    answer: 'C',
    feedback: {
      A: '磁矩增为 N 倍，辐射场增为 N 倍，功率与辐射电阻按平方增为 N² 倍。',
      B: '不是线性 2N，而是 N²。',
      C: '正确！R_r ∝ N²，10² = 100 倍。',
      D: '4 次方是针对环半径 a 的，匝数 N 是平方关系。',
    },
    explanation: 'R_r = 31149 (S/λ²)² N² Ω，匝数扩大 10 倍使 R_r 扩大 100 倍。',
  },

  // 2.5 (MC-15..18)
  {
    id: 'MC-15',
    section: '2.5',
    lo: 'LO7',
    kind: 'mcq',
    prompt: 'Re{(1/2) E × H*} 的准确物理含义是什么？',
    options: [
      'A. 某一瞬间的电场能量密度',
      'B. 一个周期内的时间平均功率流密度（有功能流）',
      'C. 在近场来回往返的无功功率峰值',
      'D. 天线的欧姆发热功率',
    ],
    answer: 'B',
    feedback: {
      A: '电场能量密度是 (1/2)ε|E|²，单位 J/m³，而非 W/m²。',
      B: '正确！实部代表真正向外净流走的时间平均能流密度（W/m²），虚部对应无功往返能流。',
      C: '那是虚部 Im{(1/2)E×H*} 表达的量。',
      D: '坡印廷矢量描述空间电磁能流，而非导体欧姆热。',
    },
    explanation: '复坡印廷矢量的实部给出时间平均有功功率流密度，球面积分即为 P_rad。',
  },
  {
    id: 'MC-16',
    section: '2.5',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '均匀电流电基本振子的长度减半，其辐射电阻 R_r 变为原来的多少？这部分电阻会把功率变成热吗？',
    options: [
      'A. 变为 1/2，会发热',
      'B. 变为 1/4，不会发热（能量以电磁波辐射出去）',
      'C. 变为 1/4，会全部变成导线焦耳热',
      'D. 变为 1/16，不会发热',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    feedback: {
      A: 'R_r ∝ (ℓ/λ)²，长度减半应为 1/4，且 R_r 不发热。',
      B: '正确！R_r = 789(ℓ/λ)² 缩为 1/4；且警惕 M5：R_r 代表被辐射带走的功率，不是欧姆发热电阻。',
      C: '警惕 M5 误解！辐射电阻的“阻”体现在端口功率折算，能量变成了空间电磁波而非热量。',
      D: '1/16 是小环半径减半时的规律（四次方），电振子是平方。',
    },
    explanation: 'R_r ∝ (ℓ/λ)² 且为等效辐射消耗，真正损耗发热的是欧姆电阻 R_loss。',
  },
  {
    id: 'MC-17',
    section: '2.5',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '观察球面上的无功功率 Q = −P_rad/(kr)³ 最终去了哪里？',
    options: [
      'A. 被空气吸收变成热量',
      'B. 随电磁波飞到无穷远',
      'C. 在发射源与近场储能空间之间周期性往返，一个周期内平均为零',
      'D. 转化为直流电流留在天线上',
    ],
    answer: 'C',
    misconceptionId: 'M9',
    feedback: {
      A: '警惕 M9 误解！自由空间无耗，无功功率不是损耗。',
      B: '飞到无穷远的只有有功功率 P_rad。',
      C: '正确。无功功率在馈源与近场之间每半周期往返交换一次，平均净流出为零，但会增大端口无功分量。',
      D: '时谐场中能量以 2ω 频率往返振荡，不会转为直流。',
    },
    explanation: '无功功率时间平均为零，代表近场电场/磁场储能与源之间的周期性吞吐。',
  },
  {
    id: 'MC-18',
    section: '2.5',
    lo: 'LO8',
    kind: 'mcq',
    prompt: '在远场区，已知任意电流分布产生的矢量磁位 A，求电场 E 的通用捷径公式是？',
    options: [
      'A. E ≈ −jω A_⊥（取 A 的 θ、φ 横向分量，E_r ≈ 0）',
      'B. E ≈ −∇Φ，只算标量位',
      'C. E ≈ (1/μ) A_r r̂',
      'D. 必须对每个点源重新做两次完整三维旋度',
    ],
    answer: 'A',
    feedback: {
      A: '正确！E_θ ≈ −jωA_θ、E_φ ≈ −jωA_φ、H ≈ (1/η)r̂×E，第 4–7 章全部从它出发。',
      B: '远场由滞后矢量位的横向分量主导，单靠标量位梯度无法给出辐射场。',
      C: '远场横电磁波没有径向电场（E_r ≈ 0）。',
      D: '远场里对 1/r 和角度求导全是 1/r² 高阶小量，可以直接跳过旋度。',
    },
    explanation: 'D7 远场通用配方：先算辐射矢量 N，再取横向分量 E_⊥ ≈ −jωA_⊥。',
  },
];

export const CH02_SRS_CARDS: SrsCardItem[] = [
  { id: 'SRS-01', nodeId: 'c.recipe', front: '由电流求电磁场的三步标准配方？', back: 'J → A（滞后积分）→ H = (1/μ)∇×A → E = (1/jωε)∇×H（源外）。' },
  { id: 'SRS-02', nodeId: 'c.retpot', front: '滞后势核 e^(−jkR)/R 的两个因子各管什么？', back: 'e^(−jkR) 管时间延迟 R/c（相位滞后 kR）；1/R 管球面几何扩散衰减。' },
  { id: 'SRS-03', nodeId: 'c.lorenz', front: '洛伦茨规范的公式与作用？', back: '∇·A = −jωμεΦ；使矢量位 A 与标量位 Φ 解耦为独立亥姆霍兹方程，且不改变物理场 E、H。' },
  { id: 'SRS-04', nodeId: 'c.hertz', front: '赫兹偶极子哪三个分量非零？各含哪些 1/r 幂次？', back: 'H_φ（1/r, 1/r²）；E_r（1/r², 1/r³）；E_θ（1/r, 1/r², 1/r³ 三项俱全）。' },
  { id: 'SRS-05', nodeId: 'c.threeterms', front: '辐射项、感应项、准静态项三者幅度相等的距离在哪里？', back: 'kr = 1，即 r = λ/(2π) ≈ 0.159λ。' },
  { id: 'SRS-06', nodeId: 'c.staticlimit', front: '赫兹偶极子的近场极限（kr ≪ 1）分别对应哪两条“老”定律？', back: '电场对应静电偶极子场（1/r³），磁场对应毕奥–萨伐尔定律（1/r²），二者相位差 90°。' },
  { id: 'SRS-07', nodeId: 'c.waveimp', front: '电振子 vs 小环的近场波阻抗？', back: '电振子 Z_w ≈ η/(jkr)（高阻容性）；小环 Z_w ≈ jηkr（低阻感性）。远场均汇合于 η₀ = 376.73 Ω。', contrastPair: ['电场源', '磁场源'] },
  { id: 'SRS-08', nodeId: 'c.regions', front: '有限尺寸天线的两个场区边界公式（以及电小补丁）？', back: '菲涅耳内界 0.62√(D_a³/λ)；远场边界 2D_a²/λ（边缘相位误差 22.5°）。电小天线须用 max(2D_a²/λ, 1.6λ, 5D_a)。' },
  { id: 'SRS-09', nodeId: 'c.duality', front: '电磁对偶原理的五项替换表？', back: 'E → H，H → −E，J → M，ε ↔ μ，η → 1/η（小环等效磁流元 I_mℓ = jωμIS）。' },
  { id: 'SRS-10', nodeId: 'c.rr', front: '电基本振子与小环的辐射电阻分别与尺寸成几次方？', back: '电振子 R_r = 789.0(ℓ/λ)² Ω（平方）；小环 R_r = 31149(S/λ²)²N² Ω（半径四次方、匝数平方）。', contrastPair: ['电振子 (ℓ/λ)²', '小环 (a/λ)⁴'] },
  { id: 'SRS-11', nodeId: 'c.d15', front: '基本振子（电振子与小环）的 D、dBi、HPBW 分别是？', back: 'D = 1.5（1.76 dBi），半功率波束宽度 HPBW = 90°（sin²θ 功率方向图）。' },
  { id: 'SRS-12', nodeId: 'c.ffrecipe', front: '适用于全书第 4–7 章的远场通用配方？', back: '先算辐射矢量 N = ∫J e^(jk r̂·r′) dV′，再由 E_θ = −jωA_θ、E_φ = −jωA_φ、H = (r̂×E)/η 一步得场。' },
];

export interface Ch02WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  tag: string;
  brief: string;
  defaultParams: {
    sourceType: 'electric' | 'magnetic';
    daM: number;
    freqHz: number;
    rM: number;
    expectedZone: 'reactive' | 'fresnel' | 'far';
    expectedModel: 'quasistatic' | 'full3' | 'farfield';
    expectedMeasure: 'E' | 'H' | 'both-far';
  };
  referenceConclusion: string;
  scalingHint: string;
}

export const CH02_WORKSHOP_CASES: Ch02WorkshopCase[] = [
  {
    id: 'W1',
    title: '开关电源的近场干扰',
    tag: 'EMC / 低阻磁场源',
    brief: '1 MHz 开关变压器的漏磁（大电流回路，D_a ≈ 3 cm）干扰 10 cm 外的敏感走线。请判断场的性质、选定探头与屏蔽思路。',
    defaultParams: {
      sourceType: 'magnetic',
      daM: 0.03,
      freqHz: 1e6,
      rM: 0.1,
      expectedZone: 'reactive',
      expectedModel: 'quasistatic',
      expectedMeasure: 'H',
    },
    referenceConclusion:
      'λ = 300 m，kr = 0.0021（深感应近场）；磁型源 |Z_w| ≈ 0.79 Ω（极低阻抗磁场）。应使用磁场环探头测 H；薄铜箔对低阻磁场的反射损耗极小，需靠高磁导率材料（铁氧体/坡莫合金）磁分流、缩小回路面积或拉开距离（H ∝ 1/r³，距离加倍降 18 dB）。若误判为电型源，|Z_w| 会变成 180 kΩ，对策完全相反。',
    scalingHint: '若距离从 10 cm 拉开 10 倍到 1 m（仍在感应近场），H 降为 1/1000（−60 dB）；若频率升 10 倍到 10 MHz，|Z_w| 升 10 倍至 7.9 Ω，仍属低阻磁场。',
  },
  {
    id: 'W2',
    title: 'NFC 与 UHF RFID 的读取距离',
    tag: '近场耦合 vs 远场反向散射',
    brief: '同一仓库里：13.56 MHz NFC 线圈（D_a = 5 cm）在 4 cm 贴近读取；915 MHz UHF 标签（D_a = 10 cm）在 6 m 读取。先诊断 NFC 侧，再对比 UHF 侧为何距离特性天差地别。',
    defaultParams: {
      sourceType: 'magnetic',
      daM: 0.05,
      freqHz: 13.56e6,
      rM: 0.04,
      expectedZone: 'reactive',
      expectedModel: 'quasistatic',
      expectedMeasure: 'H',
    },
    referenceConclusion:
      'NFC（13.56 MHz @ 4 cm）：λ = 22.1 m，2D_a²/λ 仅 0.23 mm（典型 M7 误区），但 kr = 0.0114 深在感应近场；磁场 ∝ 1/r³，互感耦合功率 ∝ 1/r⁶（距离加倍 −36 dB），天然“贴近才通”正是支付安全的物理基础。UHF（915 MHz @ 6 m）：λ/2π = 5.2 cm，kr = 115 在远场，场 ∝ 1/r、反向散射往返功率 ∝ 1/r⁴（距离加倍 −12 dB）。换频段本质上是换了一种耦合机制。',
    scalingHint: '把 13.56 MHz 读取距离拉远 10 倍到 40 cm，耦合功率骤降 60 dB（百万分之一），彻底断链；而 915 MHz 远场拉远 10 倍仅降 40 dB（反向散射）。',
  },
  {
    id: 'W3',
    title: '给两副天线选测试场',
    tag: '暗室距离 / 2D²/λ 校验',
    brief: '暗室可用测试距离 5 m。A：28 GHz 8×8 封装阵列（对角 D_a = 6.06 cm）；B：3.5 GHz 基站天线（D_a = 1.5 m）。检验 B 在 5 m 处处于什么场区并给出测试方案。',
    defaultParams: {
      sourceType: 'electric',
      daM: 1.5,
      freqHz: 3.5e9,
      rM: 5.0,
      expectedZone: 'reactive',
      expectedModel: 'full3',
      expectedMeasure: 'both-far',
    },
    referenceConclusion:
      'A（28 GHz, 6.06 cm）：2D_a²/λ = 0.685 m ≪ 5 m（✔ 远场绰绰有余）。B（3.5 GHz, 1.5 m）：λ = 8.57 cm，R₁ = 3.90 m，R₂ = 2D_a²/λ = 52.5 m（✘ 5 m 仅在菲涅耳区靠近内界，边缘相位误差高达 22.5° × 52.5/5 = 236°！）。结论：B 不能在 5 m 暗室直接远场测试，必须改用紧缩场（CATR）或近场扫描变换（→ 第 8 章）。',
    scalingHint: '若把 B 的频率降 10 倍到 350 MHz（λ = 0.857 m），2D_a²/λ 缩为 5.25 m（且 5D_a = 7.5 m），刚好接近 5 m 级暗室边界。',
  },
];

// 32-node / 35-edge Chapter 2 Knowledge Graph (verbatim Spec §6.1 & §6.2)
export interface Ch02KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'method' | 'theorem' | 'engineering' | 'application';
  lane: Ch02MainlineKey;
  section?: string;
  derivation?: string;
  sandbox?: string;
  ref?: string;
  chapter?: string;
}

export interface Ch02KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'analogy' | 'tradeoff' | 'applies' | 'forward';
  note?: string;
}

export const CH02_KG_NODES: Ch02KgNode[] = [
  { id: 'ext.vector', label: '矢量分析（球坐标旋度）', type: 'external', lane: 'potential', chapter: '先修' },
  { id: 'ext.ch01.relay', label: 'E-H 相互激发与位移电流', type: 'external', lane: 'potential', ref: 'ch01.c.relay' },
  { id: 'ext.ch01.oneoverr', label: '能量守恒与 1/r', type: 'external', lane: 'zones', ref: 'ch01.c.oneoverr' },
  { id: 'ext.ch01.kink', label: '加速电荷与 sinθ', type: 'external', lane: 'power', ref: 'ch01.c.kink' },

  { id: 'c.maxwell', label: '时谐麦克斯韦方程', type: 'concept', lane: 'potential', section: '2.1', derivation: 'D1' },
  { id: 'c.vecpot', label: '矢量位 A 与标量位 Φ', type: 'concept', lane: 'potential', section: '2.1', derivation: 'D1' },
  { id: 'c.lorenz', label: '洛伦茨规范', type: 'method', lane: 'potential', section: '2.1', derivation: 'D1' },
  { id: 'c.helmholtz', label: '亥姆霍兹方程与格林函数', type: 'theorem', lane: 'potential', section: '2.1', derivation: 'D1' },
  { id: 'c.retpot', label: '滞后势', type: 'theorem', lane: 'potential', section: '2.1', derivation: 'D1', sandbox: 'S1' },
  { id: 'c.recipe', label: 'J→A→H→E 配方', type: 'method', lane: 'potential', section: '2.1' },
  { id: 'c.hertz', label: '电基本振子全场', type: 'theorem', lane: 'potential', section: '2.2', derivation: 'D2', sandbox: 'S2' },

  { id: 'c.threeterms', label: '辐射/感应/准静态三项', type: 'concept', lane: 'zones', section: '2.3', derivation: 'D3', sandbox: 'S4' },
  { id: 'c.staticlimit', label: '静态极限（静电偶极子+毕奥–萨伐尔）', type: 'concept', lane: 'zones', section: '2.3', derivation: 'D3' },
  { id: 'c.farlimit', label: '远场极限（球面 TEM 波）', type: 'concept', lane: 'zones', section: '2.3', derivation: 'D3' },
  { id: 'c.waveimp', label: '波阻抗与电/磁场源', type: 'concept', lane: 'zones', section: '2.3', derivation: 'D3', sandbox: 'S4' },
  { id: 'c.regions', label: '三个场区及其边界', type: 'theorem', lane: 'zones', section: '2.3', derivation: 'D4', sandbox: 'S5' },
  { id: 'c.duality', label: '对偶原理', type: 'theorem', lane: 'zones', section: '2.4', derivation: 'D5' },
  { id: 'c.loop', label: '磁基本振子（小环）', type: 'theorem', lane: 'zones', section: '2.4', derivation: 'D5', sandbox: 'S6' },

  { id: 'c.poynting', label: '复坡印廷矢量与无功功率', type: 'concept', lane: 'power', section: '2.5', derivation: 'D6', sandbox: 'S3' },
  { id: 'c.prad', label: '辐射功率', type: 'theorem', lane: 'power', section: '2.5', derivation: 'D6' },
  { id: 'c.rr', label: '辐射电阻', type: 'theorem', lane: 'power', section: '2.5', derivation: 'D6' },
  { id: 'c.d15', label: '基本振子方向性系数 1.5', type: 'theorem', lane: 'power', section: '2.5', derivation: 'D6' },
  { id: 'c.ffrecipe', label: '远场通用配方 E≈−jωA⊥', type: 'method', lane: 'power', section: '2.5', derivation: 'D7', sandbox: 'S7' },
  { id: 'c.radvec', label: '辐射矢量 N', type: 'concept', lane: 'power', section: '2.5', derivation: 'D7' },

  { id: 'eng.emc', label: '近场屏蔽与 EMC', type: 'engineering', lane: 'zones', section: '2.W' },
  { id: 'eng.nfc', label: '近场耦合（NFC/无线充电）', type: 'engineering', lane: 'zones', section: '2.W' },
  { id: 'eng.range', label: '天线测试距离', type: 'engineering', lane: 'zones', section: '2.W' },

  { id: 'fwd.ch03.pattern', label: '方向图与方向性系数的一般定义', type: 'application', lane: 'power', ref: 'ch03.c.directivity' },
  { id: 'fwd.ch04.dipole', label: '有限长振子', type: 'application', lane: 'power', ref: 'ch04.c.sincurrent' },
  { id: 'fwd.ch05.af', label: '阵因子（离散源的辐射矢量）', type: 'application', lane: 'power', ref: 'ch05.c.afN' },
  { id: 'fwd.ch06.equiv', label: '等效原理与面磁流', type: 'application', lane: 'zones', ref: 'ch06.c.equivalence' },
  { id: 'fwd.ch08.meas', label: '暗室与近场测量', type: 'application', lane: 'zones', ref: 'ch08.c.farrange' },
];

export const CH02_KG_EDGES: Ch02KgEdge[] = [
  { from: 'ext.ch01.relay', to: 'c.maxwell', type: 'prereq' },
  { from: 'ext.vector', to: 'c.vecpot', type: 'prereq' },
  { from: 'c.maxwell', to: 'c.vecpot', type: 'derives', note: '∇·B=0 ⇒ B=∇×A' },
  { from: 'c.vecpot', to: 'c.lorenz', type: 'derives' },
  { from: 'c.lorenz', to: 'c.helmholtz', type: 'derives' },
  { from: 'c.helmholtz', to: 'c.retpot', type: 'derives' },
  { from: 'c.retpot', to: 'c.recipe', type: 'derives' },
  { from: 'c.recipe', to: 'c.hertz', type: 'derives' },
  { from: 'c.hertz', to: 'c.threeterms', type: 'derives' },
  { from: 'ext.ch01.oneoverr', to: 'c.threeterms', type: 'explains', note: '第 1 章的预告在此兑现' },
  { from: 'c.threeterms', to: 'c.staticlimit', type: 'derives', note: 'kr≪1' },
  { from: 'c.threeterms', to: 'c.farlimit', type: 'derives', note: 'kr≫1' },
  { from: 'c.threeterms', to: 'c.waveimp', type: 'derives' },
  { from: 'c.retpot', to: 'c.regions', type: 'derives', note: 'R 的泰勒展开' },
  { from: 'c.farlimit', to: 'c.regions', type: 'explains' },
  { from: 'c.hertz', to: 'c.duality', type: 'prereq' },
  { from: 'c.duality', to: 'c.loop', type: 'derives' },
  { from: 'c.loop', to: 'c.waveimp', type: 'explains', note: '低阻抗磁场源' },
  { from: 'c.hertz', to: 'c.poynting', type: 'derives' },
  { from: 'c.poynting', to: 'c.prad', type: 'derives' },
  { from: 'c.prad', to: 'c.rr', type: 'derives' },
  { from: 'c.prad', to: 'c.d15', type: 'derives' },
  { from: 'ext.ch01.kink', to: 'c.prad', type: 'analogy', note: 'Larmor 公式的时谐形式' },
  { from: 'c.farlimit', to: 'c.ffrecipe', type: 'derives' },
  { from: 'c.retpot', to: 'c.radvec', type: 'derives' },
  { from: 'c.radvec', to: 'c.ffrecipe', type: 'derives' },
  { from: 'c.rr', to: 'c.loop', type: 'tradeoff', note: '(ℓ/λ)² ↔ (a/λ)⁴' },
  { from: 'c.waveimp', to: 'eng.emc', type: 'applies' },
  { from: 'c.staticlimit', to: 'eng.nfc', type: 'applies' },
  { from: 'c.regions', to: 'eng.range', type: 'applies' },
  { from: 'c.d15', to: 'fwd.ch03.pattern', type: 'forward' },
  { from: 'c.ffrecipe', to: 'fwd.ch04.dipole', type: 'forward' },
  { from: 'c.radvec', to: 'fwd.ch05.af', type: 'forward' },
  { from: 'c.duality', to: 'fwd.ch06.equiv', type: 'forward' },
  { from: 'c.regions', to: 'fwd.ch08.meas', type: 'forward' },
];
