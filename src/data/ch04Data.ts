/**
 * Complete structured content, derivations (D1–D7), misconceptions (M1–M9),
 * micro-checks (MC-1..20), SRS cards (SRS-01..12), Knowledge Graph (35 nodes / 37 edges),
 * Workshop cases (W1–W3), and Lineage data for Chapter 4 ("第 4 章 线天线：从半波振子到宽带与小型化").
 * Strictly verbatim to Chapter 4 Spec v1.0.
 */

import type {
  DerivationSpec,
  MicroCheckSpec,
  MisconceptionItem,
  WhatIfItem,
} from './ch01Data.ts';

export type Ch04LaneKey = 'current' | 'neighbor' | 'geometry';

export interface Ch04SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  problemSolved?: string; // Iron Rule #3: Every section 4.1-4.6 must have a one-liner "它解决的问题"
  lane?: Ch04LaneKey;
  duration: string;
}

export const CH04_SECTIONS: Ch04SectionMeta[] = [
  {
    id: 's4-0',
    num: '4.0',
    shortTitle: '开篇：线天线的基本结构与演进',
    title: '开篇：线天线的基本结构与演进',
    duration: '约 2 分钟',
  },
  {
    id: 's4-1',
    num: '4.1',
    shortTitle: '任意长度对称振子与半波辐射电阻',
    title: '任意长度对称振子与半波辐射电阻',
    problemSolved: '最简单、最常用的谐振天线；一切线天线的基准。',
    lane: 'current',
    duration: '约 10 分钟',
  },
  {
    id: 's4-2',
    num: '4.2',
    shortTitle: '地面镜像与四分之一波长单极天线',
    title: '地面镜像与四分之一波长单极天线',
    problemSolved: '只用一半的结构；以及——天线总是架在地面上方，地面会做什么？',
    lane: 'neighbor',
    duration: '约 7 分钟',
  },
  {
    id: 's4-3',
    num: '4.3',
    shortTitle: '折合振子与平衡馈电',
    title: '折合振子与平衡馈电',
    problemSolved: '阻抗太低怎么办；同轴线接对称天线会怎样。',
    lane: 'neighbor',
    duration: '约 6 分钟',
  },
  {
    id: 's4-4',
    num: '4.4',
    shortTitle: '八木—宇田天线与寄生耦合',
    title: '八木—宇田天线与寄生耦合',
    problemSolved: '只馈一根振子，却得到十几 dBi 的增益。',
    lane: 'neighbor',
    duration: '约 9 分钟',
  },
  {
    id: 's4-5',
    num: '4.5',
    shortTitle: '环形天线与轴向模螺旋天线',
    title: '环形天线与轴向模螺旋天线',
    problemSolved: '怎样用一根导线得到圆极化与宽带。',
    lane: 'geometry',
    duration: '约 7 分钟',
  },
  {
    id: 's4-6',
    num: '4.6',
    shortTitle: '对数周期与平面螺旋天线',
    title: '对数周期与平面螺旋天线',
    problemSolved: '怎样覆盖十倍频带宽；以及自互补宽带圆极化如何实现。',
    lane: 'geometry',
    duration: '约 7 分钟',
  },
  {
    id: 'chu-limit',
    num: '4.7',
    shortTitle: '电小天线与 Chu 物理极限',
    title: '电小天线与 Chu 物理极限',
    problemSolved: '天线能小到什么程度，以及尺寸与带宽的硬墙。',
    lane: 'geometry',
    duration: '约 6 分钟',
  },
  {
    id: 's4-w',
    num: '4.8',
    shortTitle: '线天线综合设计实验',
    title: '线天线综合设计实验',
    duration: '15–30 分钟',
  },
  {
    id: 's4-r',
    num: '4.9',
    shortTitle: '本章回顾与知识图谱',
    title: '本章回顾与知识图谱',
    duration: '约 3 分钟',
  },
];

export const CH04_LANES: Array<{
  key: Ch04LaneKey;
  label: string;
  coreQuestion: string;
  color: string;
}> = [
  {
    key: 'current',
    label: '① 电流主线',
    coreQuestion: '导线上的电流长什么样？它如何决定方向图与阻抗？',
    color: 'var(--c-current)',
  },
  {
    key: 'neighbor',
    label: '② 邻居主线',
    coreQuestion: '旁边的导体（地面、另一根线）如何改变它？',
    color: 'var(--c-beam)',
  },
  {
    key: 'geometry',
    label: '③ 几何塑形主线',
    coreQuestion: '换一种绕法能换来什么？极限在哪？',
    color: 'var(--c-geom)',
  },
];

export interface WireLineageStage {
  id: 'dipole' | 'monopole' | 'folded' | 'yagi' | 'loop' | 'helix' | 'lpda';
  index: number;
  name: string;
  tagline: string; // Spec 4.0 "它解决的问题"
  sectionId: string;
  sandboxId: string;
  keyStats: { D: string; Zin: string; BW: string; pol: string };
  geometryNote: string;
}

export const CH04_LINEAGE: WireLineageStage[] = [
  {
    id: 'dipole',
    index: 0,
    name: '半波对称振子',
    tagline: '基准',
    sectionId: 's4-1',
    sandboxId: 'S1',
    keyStats: { D: '2.15 dBi', Zin: '73 + j42.5 Ω', BW: '≈ 10%', pol: '线极化' },
    geometryNote: '末端开路驻波，全长 λ/2（谐振剪短 3%–7%）',
  },
  {
    id: 'monopole',
    index: 1,
    name: 'λ/4 单极子',
    tagline: '省一半、借地面',
    sectionId: 's4-2',
    sandboxId: 'S2',
    keyStats: { D: '5.16 dBi', Zin: '36.5 + j21.3 Ω', BW: '≈ 10%', pol: '垂直线极化' },
    geometryNote: '砍掉下半臂立在导电地上，靠镜像补全上半空间场',
  },
  {
    id: 'folded',
    index: 2,
    name: '折合振子',
    tagline: '阻抗 ×4',
    sectionId: 's4-3',
    sandboxId: 'S4',
    keyStats: { D: '2.15 dBi', Zin: '≈ 292 Ω (谐振 256 Ω)', BW: '略宽于振子', pol: '线极化' },
    geometryNote: '把导线对折并联，辐射方向图不变，端口阻抗翻两番',
  },
  {
    id: 'yagi',
    index: 3,
    name: '八木-宇田天线',
    tagline: '镜像反射增益',
    sectionId: 's4-4',
    sandboxId: 'S5',
    keyStats: { D: '8.9–11.6 dBi', Zin: '31–38 Ω', BW: '5%–10% (窄带)', pol: '线极化' },
    geometryNote: '身后再放长杆（反射器），身前摆短杆（引向器），全靠互耦感应',
  },
  {
    id: 'loop',
    index: 4,
    name: '一波长环',
    tagline: '磁场天线',
    sectionId: 's4-5',
    sandboxId: 'S6',
    keyStats: { D: '≈ 3.4 dBi', Zin: '≈ 100–120 Ω', BW: '≈ 10%', pol: '线极化' },
    geometryNote: '把导线弯成一波长圆环，最大辐射从侧向翻到轴向',
  },
  {
    id: 'helix',
    index: 5,
    name: '轴向模螺旋',
    tagline: '圆极化',
    sectionId: 's4-5',
    sandboxId: 'S6',
    keyStats: { D: '11.6–16.6 dBi', Zin: '≈ 140 Ω', BW: '≈ 1.8:1 (宽带)', pol: 'RHCP / LHCP' },
    geometryNote: '把一波长环拉成弹簧，行波自动满足汉森-伍德亚德端射条件',
  },
  {
    id: 'lpda',
    index: 6,
    name: '对数周期振子阵',
    tagline: '十倍频带宽',
    sectionId: 's4-6',
    sandboxId: 'S7',
    keyStats: { D: '7–10 dBi', Zin: '50–100 Ω (平坦)', BW: '3:1 ~ 10:1', pol: '线极化' },
    geometryNote: '一排按比例 τ 缩放的振子，交叉馈电，活动区随频率平滑移动',
  },
];

// Verbatim D1–D7 Derivations from Chapter 4 Spec §7.1–7.7
export const CH04_DERIVATIONS: Record<string, DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '把无数个基本振子排成一根线',
    gist: '假设正弦驻波电流，把每小段基本振子的远场叠加积分，得到方向图函数 F(θ) 与波瓣裂变机理。',
    section: '4.1',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{Iz}{I(z)}=I_m\\,\\sin\\!\\big[k\\,(l-|z|)\\big],\\qquad |z|\\le l=\\tfrac{L}{2}',
        narration: '假设导线上的电流和末端开路的传输线一样：两端为零，按正弦规律向中间增长。',
        sandboxActionLabel: '同步 S1：L = 0.5λ（显示电流）',
        sandboxPreset: { L: 0.5, currentMode: 'envelope' },
        approx: {
          id: 'A1',
          drop: '真实电流与正弦分布的偏差（含馈电点附近与导线粗细的影响）',
          condition: 'a/λ ≤ 0.01；L 不接近 λ 的整数倍时输入端量可信',
          meter: 'S3',
        },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'dE_\\theta=\\frac{j\\eta k\\,\\T{Iz}{I(z)}\\,dz}{4\\pi R}\\,\\sin\\theta\\;e^{-jkR}',
        narration: '导线上每一小段 dz 都是一个第 2 章的基本振子。整根线的远场，就是把它们全部加起来。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'R\\approx r-z\\cos\\theta\\ \\ (\\text{相位}),\\qquad R\\approx r\\ \\ (\\text{幅度})',
        narration: '远场近似：各小段到观察点的射线平行，程差为 z·cosθ。',
        approx: {
          id: 'ch02.A4/A8',
          drop: '远场相位二次项、幅度差异',
          condition: 'r ≥ 2L²/λ',
          meter: 'ch02',
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'E_\\theta=\\frac{j\\eta k\\,e^{-jkr}}{4\\pi r}\\sin\\theta\\int_{-l}^{l}I_m\\sin\\!\\big[k(l-|z|)\\big]\\,e^{\\,jkz\\cos\\theta}\\,dz',
        narration: '积分号里：电流分布乘上每段的相位因子。这正是第 2 章的辐射矢量。',
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: '\\int_{-l}^{l}\\sin\\!\\big[k(l-|z|)\\big]e^{\\,jkz\\cos\\theta}dz=2\\int_{0}^{l}\\sin\\!\\big[k(l-z)\\big]\\cos(kz\\cos\\theta)\\,dz=\\frac{2\\big[\\cos(kl\\cos\\theta)-\\cos kl\\big]}{k\\,\\sin^{2}\\theta}',
        narration: '被积函数关于 z 偶对称，虚部抵消；剩下的实积分用积化和差完成。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{E_\\theta=\\frac{j\\eta I_m\\,e^{-jkr}}{2\\pi r}\\cdot\\underbrace{\\frac{\\cos(kl\\cos\\theta)-\\cos kl}{\\sin\\theta}}_{F(\\theta)}}',
        narration: '方向图函数 F(θ)：分子来自电流分布的干涉，分母里的 sinθ 是每个小振子自己的方向性约掉一次后剩下的。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'L=\\frac{\\lambda}{2}:\\qquad F(\\theta)=\\frac{\\cos\\!\\big(\\frac{\\pi}{2}\\cos\\theta\\big)}{\\sin\\theta},\\qquad \\mathrm{HPBW}=78.08^\\circ,\\quad D=1.641',
        narration: '半波振子。比基本振子的 sinθ 略瘦一点（90° → 78°），方向性从 1.5 升到 1.64。',
        sandboxActionLabel: '同步 S1：半波振子 0.5λ',
        sandboxPreset: { L: 0.5 },
        checkpoint: {
          type: 'mcq',
          prompt: '半波振子在轴向（θ=0）的辐射是多少？',
          options: ['A. 最大', 'B. 零', 'C. 最大值的一半'],
          answer: 'B',
          feedback: {
            A: '每个小振子在自己的轴向都不辐射，加起来还是零。',
            B: '正确！轴向既无单个电流元的辐射分量，由洛必达法则也得 F(0) = 0。',
            C: '用洛必达法则可验证 F(0)=0。',
          },
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\begin{array}{c|ccccc}L/\\lambda & 0.5 & 1.0 & 1.25 & 1.27 & 1.5\\\\\\hline D & 1.641 & 2.411 & 3.283 & 3.296 & 2.226\\\\ \\text{主瓣方向} & 90^\\circ & 90^\\circ & 90^\\circ & 90^\\circ & 42.6^\\circ,\\ 137.4^\\circ\\end{array}',
        narration: '把导线拉长，侧向波束先变窄、增益上升；到 1.27 个波长见顶；再长，主瓣就分裂了。',
        sandboxActionLabel: '同步 S1：查看 L = 1.27λ 峰值',
        sandboxPreset: { L: 1.27 },
      },
      {
        id: 's8',
        depth: 'core',
        tex: 'l>\\frac{\\lambda}{2}\\ \\Longrightarrow\\ \\text{导线上出现反相电流段}',
        narration: '裂变的原因就在电流上：臂长超过半个波长，靠近馈电点的一段电流掉了头。侧向观察时所有电流元等距——同相段和反相段直接相减。',
        sandboxActionLabel: '同步 S1：L = 1.5λ 看反相斜线段',
        sandboxPreset: { L: 1.5 },
      },
    ],
    recap: [
      '对称振子方向图 F(θ) = [cos(kl cosθ) − cos(kl)] / sinθ（l = L/2）',
      '半波振子 HPBW = 78.08°，D = 1.641 (2.15 dBi)',
      'L = 1.27λ 时侧向增益最高 (3.30 / 5.18 dBi)；更长后反相电流导致主瓣裂变',
    ],
  },

  D2: {
    id: 'D2',
    title: '从馈线看过去',
    gist: '由总辐射功率得到归算到波腹的辐射电阻 R_r，再折算到馈电点得到输入阻抗 Z_in 与缩短谐振规律。',
    section: '4.1',
    sandbox: 'S3',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'P_{\\mathrm{rad}}=\\oint U\\,d\\Omega=\\frac{\\eta|I_m|^{2}}{4\\pi}\\int_0^{\\pi}\\frac{\\big[\\cos(kl\\cos\\theta)-\\cos kl\\big]^{2}}{\\sin\\theta}\\,d\\theta\\ \\equiv\\ \\tfrac12|I_m|^{2}\\,\\T{rr}{R_r}',
        narration: '把方向图在球面上积分得到辐射功率，折算到电流波腹，定义辐射电阻。',
      },
      {
        id: 's2',
        depth: 'detail',
        tex: 'R_r=\\frac{\\eta}{2\\pi}\\Big\\{C_E+\\ln(kL)-\\mathrm{Ci}(kL)+\\tfrac12\\sin(kL)\\big[\\mathrm{Si}(2kL)-2\\,\\mathrm{Si}(kL)\\big]+\\tfrac12\\cos(kL)\\big[C_E+\\ln\\tfrac{kL}{2}+\\mathrm{Ci}(2kL)-2\\,\\mathrm{Ci}(kL)\\big]\\Big\\}',
        narration: '积分可用正弦积分 Si、余弦积分 Ci 写成闭式（C_E=0.5772 为欧拉常数）。计算引擎同时实现闭式解析与数值积分并相互校核。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'L=\\frac{\\lambda}{2}:\\qquad R_r=\\frac{\\eta}{4\\pi}\\,\\mathrm{Cin}(2\\pi)=\\frac{376.73}{4\\pi}\\times2.4377=\\boxed{73.08\\ \\Omega}',
        narration: '半波振子：73 欧姆。比第 2 章的短振子（零点几欧姆）大了两个数量级——这才是一副“好用”的天线。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\tfrac12|I_{\\mathrm{in}}|^{2}R_{\\mathrm{in}}=\\tfrac12|I_m|^{2}R_r,\\quad I_{\\mathrm{in}}=I_m\\sin kl\\ \\Longrightarrow\\ \\boxed{R_{\\mathrm{in}}=\\frac{R_r}{\\sin^{2}kl}}',
        narration: '馈线接在中点，那里的电流不一定是波腹。同样的功率用更小的电流送进来，看到的电阻就更大。',
        approx: {
          id: 'A1',
          drop: '正弦电流在 L = nλ 处的馈电点为零，导致分母归零发散',
          condition: 'min_n |L/λ − n| ≥ 0.08 且 a/λ ≤ 0.01',
          meter: 'S3',
        },
        checkpoint: {
          type: 'mcq',
          prompt: '全长恰为一个波长的振子（L=λ），按此公式输入电阻是多少？这合理吗？',
          options: ['A. 199 Ω，合理', 'B. 无穷大；说明正弦电流模型在此失效', 'C. 零'],
          answer: 'B',
          feedback: {
            A: '199 Ω 是归算到波腹的 R_r；但馈电点正好是电流节点，sin kl=0。',
            B: '正确！模型分母归零给出无穷大，真实全波振子此处输入阻抗很高（上千欧）但有限，取决于导线粗细。',
            C: '相反，是分母为零。真实天线此处输入阻抗很高（上千欧）但有限，取决于导线粗细。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'L=\\frac{\\lambda}{2}:\\qquad Z_{\\mathrm{in}}=73.08+j\\,42.52\\ \\Omega',
        narration: '还有虚部。近场储能不平衡留下 42.5 欧姆的感抗——正好半波长时，振子并不谐振。',
        sandboxActionLabel: '同步 S3：L = 0.50λ, a = 0.001λ',
        sandboxPreset: { L: 0.5, a: 0.001 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'X_{\\mathrm{in}}(L)=0\\ \\Longrightarrow\\ L_{\\mathrm{res}}\\approx0.47\\text{–}0.49\\,\\lambda',
        narration: '剪短一点，感抗变成零——谐振。导线越粗，要剪得越多。',
        sandboxActionLabel: '同步 S3：剪短至谐振 0.4775λ',
        sandboxPreset: { L: 0.4775, a: 0.001 },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\begin{array}{c|cccc}a/\\lambda & 10^{-5} & 10^{-4} & 10^{-3} & 5\\times10^{-3}\\\\\\hline L_{\\mathrm{res}}/\\lambda & 0.4883 & 0.4846 & 0.4775 & 0.4665\\\\ R_{\\mathrm{in}}/\\Omega & 68.2 & 66.7 & 64.0 & 59.9\\\\ \\mathrm{VSWR}\\!\\le\\!2\\ \\text{带宽} & - & 7.0\\% & 9.8\\% & 13.7\\%\\end{array}',
        narration: '粗振子电抗随频率变化更平缓，带宽更宽。这就是宽带振子为什么做成粗管、笼形或蝶形。',
        why: '带宽按“以谐振电阻为参考阻抗、频率扫描时 L/λ 与 a/λ 同比例变化”计算。',
        sandboxActionLabel: '同步 S3：加粗到 a = 0.005λ',
        sandboxPreset: { L: 0.4665, a: 0.005 },
      },
    ],
    recap: [
      '半波振子恰为 λ/2 时 Z_in = 73.08 + j42.52 Ω，并非纯电阻',
      '谐振需缩短 2%–7%，导线越粗缩短越多、带宽越宽',
      'L 接近 λ 整数倍时正弦模型失效，必须看失效警告',
    ],
  },

  D3: {
    id: 'D3',
    title: '地面是一面镜子',
    gist: '利用镜像边界条件导出 λ/4 单极子的阻抗减半/方向性加倍，以及架设高度导致的仰角波瓣裂变。',
    section: '4.2',
    sandbox: 'S2',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{理想导体表面：}\\ E_{\\text{切向}}=0',
        narration: '理想导体不允许表面有切向电场。满足这个条件最简单的办法：在导体另一侧放一个“像”，让两者的切向电场在界面上处处抵消。',
        sandboxActionLabel: '同步 S2：垂直短振子 h = 0.25λ',
        sandboxPreset: { type: 'vertical_short', h: 0.25 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{垂直电流元：像电流}\\ \\T{same}{同向}\\qquad\\text{水平电流元：像电流}\\ \\T{opp}{反向}',
        narration: '正电荷的像是负电荷。把电流看成“上正下负”的一对电荷，镜像之后，垂直电流方向不变，水平电流掉头。',
        checkpoint: {
          type: 'mcq',
          prompt: '一根水平导线贴着理想导电地面（h→0）放置，它的辐射会怎样？',
          options: ['A. 加倍', 'B. 几乎为零', 'C. 不变'],
          answer: 'B',
          feedback: {
            A: '那是垂直电流的情形。',
            B: '正确！水平像电流与原电流反向且几乎重合——回到了第 1 章“并拢的双线”，辐射相互抵消。',
            C: '像电流反向且几乎重合——回到了第 1 章“并拢的双线”。',
          },
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\tfrac{\\lambda}{4}\\ \\text{单极子}+\\text{像}=\\tfrac{\\lambda}{2}\\ \\text{振子（上半空间）}',
        narration: '把四分之一波长的导线竖在地面上。连同它的像，上半空间的场与半波振子一模一样。',
        sandboxActionLabel: '同步 S2：切换 λ/4 单极子',
        sandboxPreset: { type: 'monopole_qwave', h: 0 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'Z_{\\mathrm{in}}^{\\text{单极}}=\\tfrac12Z_{\\mathrm{in}}^{\\text{振子}}=36.54+j21.26\\ \\Omega,\\qquad D^{\\text{单极}}=2\\,D^{\\text{振子}}=3.28\\ (5.16\\ \\mathrm{dBi})',
        narration: '同样的电流，电压只有一半（只跨了半个间隙），所以阻抗减半。同样的场，只辐射到半个空间，总功率减半——方向性反而加倍。',
        why: '输入功率 P=½|I|²R 减半而上半空间的辐射强度不变，故 D=4πU/P 加倍。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{水平振子，高度}\\ h:\\qquad F_{\\text{地}}(\\Delta)=\\big|1-e^{-j2kh\\sin\\Delta}\\big|=2\\,\\big|\\sin(kh\\sin\\Delta)\\big|',
        narration: '对一般高度：天线和它的像构成一个二元阵。两者到仰角 Δ 方向的程差是 2h·sinΔ；水平电流的像反相，于是出现一个负号。',
        sandboxActionLabel: '同步 S2：水平半波振子 h = 0.5λ',
        sandboxPreset: { type: 'horizontal_halfwave', h: 0.5 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\text{波瓣峰：}\\ \\sin\\Delta=\\frac{(2m+1)\\lambda}{4h}\\qquad\\text{零点：}\\ \\sin\\Delta=\\frac{m\\lambda}{2h}\\qquad(m=0,1,2,\\dots)',
        narration: '地平线方向（Δ=0）永远是零点。架得越高，波瓣越多、最低的那个越贴近地平线。',
        checkpoint: {
          type: 'numeric',
          prompt: '水平振子架高一个波长，最低的波瓣指向多少度仰角？',
          answer: 14.48,
          tolerance: 0.2,
          feedback: {
            correct: 'sinΔ=1/4，Δ=14.48°。第二个波瓣在 48.59°，中间 30° 处是零点。',
          },
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{垂直电流元，高度}\\ h:\\qquad F_{\\text{地}}(\\Delta)=2\\,\\big|\\cos(kh\\sin\\Delta)\\big|',
        narration: '垂直极化时像电流同相，负号变正号：地平线方向成为最大。——但这只对理想导电地成立。',
        sandboxActionLabel: '同步 S2：垂直短振子 h = 0.5λ',
        sandboxPreset: { type: 'vertical_short', h: 0.5 },
        approx: {
          id: 'A2',
          drop: '真实地面的有限电导率与介电常数（反射系数不是 ±1）',
          condition: '理想导电地；海水对中短波近似成立',
          meter: 'S2（真实地面开关）',
        },
      },
    ],
    recap: [
      '垂直像同向、水平像反向；λ/4 单极子阻抗减半 (36.5+j21.3 Ω)、方向性加倍 (5.16 dBi)',
      '水平振子地平线恒为零，架高 h 决定仰角波瓣：sinΔ = (2m+1)λ/(4h)',
      '真实有耗地面在低仰角会削弱垂直极化（第 9 章菲涅耳反射）',
    ],
  },

  D4: {
    id: 'D4',
    title: '对折一下，阻抗翻两番',
    gist: '把不对称馈电拆解为传输线模与天线模，直白解释折合振子阻抗 ×4 而方向图不变的原因。',
    section: '4.3',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'V\\ \\text{加在左导线中点}\\;=\\;\\underbrace{\\big(+\\tfrac{V}{2},\\,-\\tfrac{V}{2}\\big)}_{\\text{传输线模}}+\\underbrace{\\big(+\\tfrac{V}{2},\\,+\\tfrac{V}{2}\\big)}_{\\text{天线模}}',
        narration: '两根靠得很近的导线。把“只在左边加电压 V”拆成两种激励的叠加：两线反相各 V/2，和两线同相各 V/2。',
        sandboxActionLabel: '同步 S4：查看叠加态',
        sandboxPreset: { tab: 'modes', mode: 'both' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{传输线模：}\\ I_t=\\frac{V/2}{Z_t},\\qquad Z_t=jZ_0\\tan(kl)\\ \\xrightarrow{\\ l=\\lambda/4\\ }\\ \\infty',
        narration: '反相激励时，它是两段末端短路的传输线。四分之一波长的短路线，输入端相当于开路——没有电流。',
        sandboxActionLabel: '同步 S4：仅看传输线模',
        sandboxPreset: { tab: 'modes', mode: 'tl' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{天线模：}\\ I_a=\\frac{V/2}{Z_d},\\qquad\\text{每根导线分得}\\ \\frac{I_a}{2}',
        narration: '同相激励时，两根线并在一起就是一根（稍粗的）普通振子，阻抗 Z_d。总电流平分给两根线。',
        sandboxActionLabel: '同步 S4：仅看天线模',
        sandboxPreset: { tab: 'modes', mode: 'antenna' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'I_{\\mathrm{in}}=I_t+\\frac{I_a}{2}=\\frac{V}{4Z_d}\\ \\Longrightarrow\\ \\boxed{Z_{\\mathrm{in}}=4\\,Z_d}\\approx4\\times73=292\\ \\Omega',
        narration: '馈电点只看到天线模电流的一半，而电压是全部——阻抗是普通振子的四倍。',
        checkpoint: {
          type: 'mcq',
          prompt: '折合振子与普通半波振子相比，方向图和增益如何？',
          options: ['A. 增益高 6 dB', 'B. 相同', 'C. 增益低 6 dB'],
          answer: 'B',
          feedback: {
            A: '辐射只由天线模决定，它就是一根普通振子。变的只是端口阻抗。',
            B: '正确！传输线模在远场正反抵消不辐射，天线模与普通振子相同，因此方向图与增益不变。',
            C: '不会降低，辐射方向图与增益保持不变。',
          },
        },
      },
      {
        id: 's5',
        depth: 'detail',
        tex: 'Z_{\\mathrm{in}}=\\frac{4Z_tZ_d}{Z_t+2Z_d}\\qquad(\\text{一般长度})',
        narration: '偏离半波长时，传输线模的电抗并上来。它与振子自身电抗的变化方向相反，部分抵消——折合振子因此比普通振子略宽带。',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\text{两根导线半径不等：}\\ Z_{\\mathrm{in}}=(1+c)^{2}Z_d',
        narration: '两线粗细不同时电流分配不均，变换比可在约 2 到 10 之间调节（c 为电流分配比，由半径与间距决定）——八木天线常用这一招做匹配。',
      },
    ],
    recap: [
      '折合振子 = 传输线模（半波开路）+ 天线模（两线平分电流）',
      '端口阻抗变为 4 Z_d（或不等径 (1+c)² Z_d），但方向图与增益完全不变',
      '偏离谐振时传输线模电抗自动部分补偿振子电抗，略微展宽带宽',
    ],
  },

  D5: {
    id: 'D5',
    title: '不接电的金属杆为什么有用',
    gist: '用互阻抗矩阵 [Z][I] = [V] 揭示寄生单元如何靠互耦感应电流，以及“长感性反射、短容性引向”的物理机理。',
    section: '4.4',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\begin{aligned}V_1&=Z_{11}I_1+\\T{z12}{Z_{12}}I_2\\\\ 0&=\\T{z12}{Z_{21}}I_1+Z_{22}I_2\\end{aligned}',
        narration: '两根靠近的振子像一对耦合的电路。1 号接馈线，2 号中点短接——它两端没有电压，但会被 1 号感应出电流。',
        sandboxActionLabel: '同步 S5：有源 + 反射器',
        sandboxPreset: { preset: 'with_reflector' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\frac{I_2}{I_1}=-\\frac{Z_{12}}{Z_{22}}}',
        narration: '寄生电流的大小和相位，由互阻抗和它自己的自阻抗之比决定。改变它的长度就改变了 Z₂₂ 的相角；改变间距就改变了 Z₁₂。',
      },
      {
        id: 's3',
        depth: 'detail',
        tex: 'Z_{21}=-\\frac{1}{I_{1,\\mathrm{in}}\\,I_{2,\\mathrm{in}}}\\int_{-l_2}^{l_2}E_{z}^{(1)}(z)\\,I_2(z)\\,dz',
        narration: '互阻抗的定义：1 号振子在 2 号导线位置产生的轴向电场，以 2 号的电流分布为权重积分。自阻抗是同一个公式，把间距取为导线半径。',
        why: 'E_z^(1) 对正弦电流有闭式：−jηI_m/(4π)·[e^(−jkR₁)/R₁+e^(−jkR₂)/R₂−2cos(kl₁)e^(−jkr)/r]，R₁、R₂ 为到 1 号两端的距离，r 为到其中心的距离。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{寄生单元较长}\\ (L_2>L_{\\mathrm{res}})\\ \\Rightarrow\\ Z_{22}\\ \\text{感性}\\ \\Rightarrow\\ \\text{电流相位使辐射}\\ \\T{refl}{背离}\\ \\text{它}\\quad\\text{（反射器）}',
        narration: '比谐振长度长一点：自阻抗呈感性。算出来的电流相位，恰好让两根振子的辐射在“背离寄生单元”的方向同相叠加。',
        why: '计算值：I₂/I₁ = 0.543∠115.4°，D = 5.68 dBi，F/B = 9.43 dB。',
        sandboxActionLabel: '同步 S5：切到 ＋反射器',
        sandboxPreset: { preset: 'with_reflector' },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{寄生单元较短}\\ (L_2<L_{\\mathrm{res}})\\ \\Rightarrow\\ Z_{22}\\ \\text{容性}\\ \\Rightarrow\\ \\text{辐射}\\ \\T{dir}{朝向}\\ \\text{它}\\quad\\text{（引向器）}',
        narration: '短一点：容性。电流相位反过来，辐射被“引”向寄生单元一侧。',
        why: '计算值：I₂/I₁ = 0.566∠−174.3°，D = 5.06 dBi。',
        sandboxActionLabel: '同步 S5：切到 ＋引向器',
        sandboxPreset: { preset: 'with_director' },
        checkpoint: {
          type: 'mcq',
          prompt: '想让一根寄生杆充当反射器，它应该比有源振子：',
          options: ['A. 略长', 'B. 略短', 'C. 一样长'],
          answer: 'A',
          feedback: {
            A: '正确！略长于谐振长度呈感性，感应电流相位使辐射背离它。',
            B: '略短呈容性，是引向器。',
            C: '一样长时相位滞后不足以形成强反射。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '[\\mathbf Z]\\,[\\mathbf I]=[\\mathbf V],\\qquad \\mathbf V=(0,\\dots,V_{\\text{有源}},\\dots,0)^{T}',
        narration: 'N 个单元：同一个方程写成矩阵。解出全部电流，再按各自位置把辐射叠加，就得到整副八木的方向图。',
        sandboxActionLabel: '同步 S5：切到三单元八木',
        sandboxPreset: { preset: 'yagi3' },
      },
      {
        id: 's7',
        depth: 'core',
        tex: 'Z_{\\mathrm{in}}=\\frac{V_1}{I_1}=Z_{11}-\\frac{Z_{12}^{2}}{Z_{22}}-\\cdots',
        narration: '代价：寄生单元把一部分“负载”反射回来，输入阻抗被拉低。三单元时只剩 31+j25 欧姆。',
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\begin{array}{l|ccc} & D/\\mathrm{dBi} & \\mathrm{F/B}/\\mathrm{dB} & Z_{\\mathrm{in}}/\\Omega\\\\\\hline\\text{单振子}\\ 0.47\\lambda & 2.15 & 0 & 61.2-j2.7\\\\ \\text{＋反射器} & 5.68 & 9.43 & 65.4+j21.8\\\\ \\text{三单元} & 8.85 & 9.94 & 31.3+j25.0\\\\ \\text{六单元（臂长 }1.4\\lambda) & 11.59 & 14.25 & 38.5+j19.1\\end{array}',
        narration: '每多一根引向器，增益再涨一点，但越涨越慢。经验上臂长每加倍约多 2–3 dB。',
        sandboxActionLabel: '同步 S5：切到六单元八木',
        sandboxPreset: { preset: 'yagi6' },
        approx: {
          id: 'A3',
          drop: '各单元电流偏离正弦分布、单元粗细对互耦的影响',
          condition: '细导线、单元长度 0.4–0.55λ；与全波解相比增益误差约 ±0.5 dB、阻抗误差较大',
          meter: 'S5',
        },
      },
    ],
    recap: [
      '寄生单元不接电却有强感应电流 I₂/I₁ = −Z₁₂/Z₂₂',
      '反射器略长（感性，背离它辐射），引向器略短（容性，朝向它辐射）',
      '增加增益的代价是输入阻抗被拉低、带宽变窄，常配合折合有源振子补偿',
    ],
  },

  D6: {
    id: 'D6',
    title: '把导线卷起来',
    gist: '从螺旋几何三角形出发，区分法向模与轴向模，揭示电流行波自动满足汉森-伍德亚德条件的圆极化端射机理。',
    section: '4.5',
    sandbox: 'S6',
    lo: 'LO6',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'C=\\pi D_h,\\qquad \\tan\\alpha=\\frac{S}{C},\\qquad L_0=\\sqrt{C^{2}+S^{2}}',
        narration: '螺旋的三个几何量：周长 C、螺距 S、升角 α。把一圈展开，是一个直角三角形，斜边 L₀ 是一圈导线的长度。',
        sandboxActionLabel: '同步 S6：轴向模并展开一圈',
        sandboxPreset: { cLambda: 1.0, alphaDeg: 13, turns: 10, showUnrolled: true },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'C\\ll\\lambda\\ (\\text{法向模}):\\quad \\text{每圈}=\\text{小环}\\ (E_\\varphi)+\\text{短振子}\\ (E_\\theta),\\qquad \\mathrm{AR}=\\frac{|E_\\theta|}{|E_\\varphi|}=\\frac{2S\\lambda}{C^{2}}',
        narration: '螺旋很细时，每一圈可拆成一个小环和一小段轴向电流。两者的场天然相差 90°，最大辐射在侧向。C=√(2Sλ) 时恰为圆极化——但一般只是椭圆。',
        sandboxActionLabel: '同步 S6：切到法向模 (C = 0.2λ)',
        sandboxPreset: { cLambda: 0.2, alphaDeg: 5.7, turns: 8 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\tfrac34<\\frac{C}{\\lambda}<\\tfrac43,\\quad \\alpha\\approx12^\\circ\\text{–}14^\\circ,\\quad N>3\\qquad(\\text{轴向模})',
        narration: '周长接近一个波长时，情况完全不同：电流以行波沿导线前进，每一圈都像一个一波长环，沿轴向辐射圆极化波。',
        sandboxActionLabel: '同步 S6：切回标准轴向模',
        sandboxPreset: { cLambda: 1.0, alphaDeg: 13, turns: 10 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\psi=k\\,S\\cos\\theta-\\frac{k\\,L_0}{p},\\qquad p=\\frac{v}{c}',
        narration: '把 N 圈看成一个 N 元端射阵。相邻两圈的相位差：空间程差 kS·cosθ，减去电流沿一圈导线走过的相位 kL₀/p。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\psi(\\theta=0)=-\\Big(2\\pi+\\frac{\\pi}{N}\\Big)\\ \\Longrightarrow\\ p=\\frac{L_0/\\lambda}{S/\\lambda+\\dfrac{2N+1}{2N}}',
        narration: '实测发现导线上的相速会自动调整，使轴向满足“汉森–伍德亚德”增强方向性条件。N=10、C=λ、α=13° 时 p=0.80——电流波比光慢两成。',
        why: '多出的 π/N 即 HW 条件（第 5 章 5.4）；普通端射只需 −2π。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'F(\\theta)=\\sin\\!\\Big(\\frac{\\pi}{2N}\\Big)\\cos\\theta\\;\\frac{\\sin(N\\psi/2)}{\\sin(\\psi/2)}',
        narration: '单圈方向图近似取 cosθ，乘以阵因子。计算引擎据此模型求解方向图、波束宽度与方向性系数。',
        approx: {
          id: 'A4',
          drop: '单圈真实方向图、末端反射波、接地板尺寸',
          condition: '轴向模工作区内；副瓣与后瓣仅供定性',
          meter: 'S6',
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\mathrm{HPBW}\\approx\\frac{52^\\circ}{C_\\lambda\\sqrt{N S_\\lambda}},\\qquad D\\approx15\\,N\\,C_\\lambda^{2}S_\\lambda,\\qquad \\mathrm{AR}=\\frac{2N+1}{2N},\\qquad R_{\\mathrm{in}}\\approx140\\,C_\\lambda\\ \\Omega',
        narration: 'Kraus 的经验公式。圈数越多波束越窄、轴比越接近 1。增益公式偏乐观——实测值通常低 2–4 dB，仿真实验中同步给出数值积分结果以便对照。',
        checkpoint: {
          type: 'numeric',
          prompt: 'N=10 的轴向模螺旋，轴向轴比约为多少 dB？',
          answer: 0.42,
          tolerance: 0.03,
          feedback: {
            correct: 'AR=21/20=1.05，即 0.42 dB。圈数越多越圆。',
          },
        },
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\text{右手螺旋}\\ \\Rightarrow\\ \\mathrm{RHCP}\\qquad\\text{左手螺旋}\\ \\Rightarrow\\ \\mathrm{LHCP}',
        narration: '旋向由绕向决定，与从哪端馈电无关。收发两端的螺旋必须同旋向。',
      },
    ],
    recap: [
      'C ≪ λ 为法向模（侧向、类似缩短单极子）；0.75 < C/λ < 1.33 为轴向模（端射、圆极化）',
      '轴向模相速 p ≈ 0.80 自动满足 HW 端射条件，AR = (2N+1)/(2N)',
      'Kraus 经验增益偏乐观，工程留余量时应并列对照模型积分值',
    ],
  },

  D7: {
    id: 'D7',
    title: '带宽的两端：无限与极限',
    gist: '一面是用自相似几何换取超宽带的对数周期振子阵，另一面是电尺寸严格受限时不可逾越的 Chu 物理极限。',
    section: '4.6',
    sandbox: 'S8',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\frac{L_{n+1}}{L_n}=\\frac{x_{n+1}}{x_n}=\\T{tau}{\\tau}<1',
        narration: '对数周期振子阵：每个单元的长度和到顶点的距离，都是前一个的 τ 倍。整个结构放大 1/τ 倍后与自己重合。',
        sandboxActionLabel: '同步 S7：τ = 0.90, σ = 0.16',
        sandboxPreset: { sandbox: 'S7', tau: 0.9, sigma: 0.16 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{性能在}\\ f,\\ \\tau f,\\ \\tau^{2}f,\\dots\\ \\text{上相同}\\ \\Longrightarrow\\ \\text{关于}\\ \\ln f\\ \\text{以}\\ \\ln(1/\\tau)\\ \\text{为周期}',
        narration: '麦克斯韦方程没有内禀的长度尺度：结构缩小 τ 倍、频率提高 1/τ 倍，一切照旧。τ 接近 1 时，两个“相同点”之间的起伏很小——近似与频率无关。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\sigma=\\frac{d_n}{2L_n},\\qquad \\tan\\alpha=\\frac{1-\\tau}{4\\sigma}',
        narration: '再加一个间隔因子 σ，就定下了整个几何。τ=0.9、σ=0.16 时半顶角 α=8.88°。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{活动区：}\\ L_n\\approx\\frac{\\lambda}{2}\\ \\text{的几个单元}',
        narration: '任一频率下，只有长度接近半波长的那几根振子电流大——“活动区”。更短的太容性，几乎不吸电流；更长的被挡在后面。频率升高，活动区滑向短的一端。',
      },
      {
        id: 's5',
        depth: 'detail',
        tex: 'B_{ar}=1.1+7.7(1-\\tau)^{2}\\cot\\alpha,\\qquad B_s=B\\cdot B_{ar},\\qquad N=1+\\frac{\\ln B_s}{\\ln(1/\\tau)}',
        narration: 'Carrel 的设计式：活动区自身占去一段带宽 B_ar，结构带宽要比工作带宽 B 更大。3:1 带宽、τ=0.9、σ=0.16 时需约 16 个单元。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\text{天线被半径}\\ a_s\\ \\text{的球包住}:\\qquad \\boxed{Q\\ \\ge\\ Q_{\\min}=\\frac{1}{(ka_s)^{3}}+\\frac{1}{ka_s}}',
        narration: '反之，当物理尺寸严格受限时，天线所能达到的最大带宽是多少？Chu 证明了一个与具体结构无关的下限——球外的最低阶场模式本身就储存了这么多能量。',
        why: '单一最低阶模、线极化、无耗；McLean (1996) 给出的精确形式。',
        sandboxActionLabel: '同步 S8：定位 ka = 0.5',
        sandboxPreset: { sandbox: 'S8', ka: 0.5 },
        approx: {
          id: 'A5',
          drop: '高阶模、圆极化（Q 可减半）、有耗',
          condition: '单模线极化无耗',
          meter: 'S8（圆极化与效率开关）',
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\mathrm{FBW}_{\\max}\\approx\\frac{1}{Q_{\\min}\\sqrt2}\\quad(\\mathrm{VSWR}\\le2),\\qquad Q_{\\text{有耗}}=\\eta_{\\mathrm{rad}}\\,Q',
        narration: '带宽与 Q 成反比（第 3 章）。想突破这条线只有一个办法：加损耗——拿效率换带宽。',
        checkpoint: {
          type: 'numeric',
          prompt: 'ka=0.5 的无耗电小天线，VSWR≤2 的带宽上限约为百分之几？',
          answer: 7.07,
          tolerance: 0.2,
          feedback: {
            correct: 'Q_min=8+2=10，带宽上限 1/(10·√2)=7.07%。',
          },
        },
      },
      {
        id: 's8',
        depth: 'core',
        tex: '\\begin{array}{c|cccc}ka_s & 1.0 & 0.5 & 0.3 & 0.1\\\\\\hline Q_{\\min} & 2 & 10 & 40.4 & 1010\\\\ \\mathrm{FBW}_{\\max} & 35\\% & 7.1\\% & 1.75\\% & 0.07\\%\\end{array}',
        narration: '尺寸缩到三分之一，带宽上限缩到四十分之一。“小、宽带、高效”三者不可兼得。',
      },
    ],
    recap: [
      'LPDA 用几何自相似把宽带变成“不同频率启用不同单元的活动区”',
      'Chu 极限 Q_min = 1/(ka)³ + 1/(ka) 严格制约了电小天线的最大可用带宽',
      '“小尺寸、宽带宽、高效率”是不可能三角，突破无耗上限只能牺牲效率',
    ],
  },
};

export const CH04_APPROX_LEDGER = [
  {
    id: 'A1',
    where: 'D1-s1、D2-s4',
    drop: '真实电流与正弦分布的偏差（含馈电点附近与导线粗细的影响）',
    condition: 'a/λ ≤ 0.01；L 不在 λ, 2λ 附近（min_n |L/λ − n| ≥ 0.08）',
    meter: 'S3 琥珀色失效带',
  },
  {
    id: 'A2',
    where: 'D3-s7',
    drop: '地面的有限电导率与介电常数（反射系数不是 ±1）',
    condition: '理想导电地（海水对中短波近似成立）',
    meter: 'S2 真实地面开关（第 9 章反射模型）',
  },
  {
    id: 'A3',
    where: 'D5-s8',
    drop: '寄生单元电流形状偏离正弦、粗细对互耦的影响',
    condition: '细导线、单元长度 0.4–0.55λ（增益约 ±0.5 dB，阻抗误差较大）',
    meter: 'S5 模型徽标与 P6 功率守恒表',
  },
  {
    id: 'A4',
    where: 'D6-s6',
    drop: '单圈真实方向图、末端反射波、有限接地板尺寸',
    condition: '轴向模工作区内（0.75 ≤ C/λ ≤ 1.33）；副瓣与后瓣仅供定性',
    meter: 'S6 模型积分值 vs Kraus 经验式并列',
  },
  {
    id: 'A5',
    where: 'D7-s6',
    drop: '高阶模、双模圆极化（Q 减半）、欧姆损耗',
    condition: '单模线极化无耗电小天线',
    meter: 'S8 圆极化与效率开关',
  },
];

// High-frequency Misconceptions M1–M9 (Spec §10.6)
export const CH04_MISCONCEPTIONS: Record<string, MisconceptionItem> = {
  M1: {
    id: 'M1',
    myth: '“振子越长，增益越高。”',
    truth: '侧向方向性在 L = 1.27λ 达最大 3.30（5.18 dBi）；L = 1.5λ 时主瓣分裂，侧向只剩小瓣，D 降到 2.23。',
    question: '过了 1.27λ 之后，导线上多出来的那段电流方向如何？',
    actionLabel: '在 S1 中扫掠到 1.5λ 看裂变',
    targetSandbox: 'S1',
    preset: { L: 1.5, currentMode: 'envelope' },
  },
  M2: {
    id: 'M2',
    myth: '“半波振子的输入阻抗是 73 Ω 纯电阻。”',
    truth: '恰为 λ/2 时 Z_in = 73.08 + j42.52 Ω（感性）；谐振需缩短 2%–7%，谐振电阻约 60–68 Ω。',
    question: '电抗曲线在哪里过零？那时电阻还是 73 Ω 吗？',
    actionLabel: '在 S3 中把 L 从 0.50 缩到 0.4775λ',
    targetSandbox: 'S3',
    preset: { L: 0.4775, a: 0.001 },
  },
  M3: {
    id: 'M3',
    myth: '“单极子只有半副天线，增益比振子低 3 dB。”',
    truth: '单极子只向上半空间辐射同样的场，输入功率减半，方向性系数 D 反而加倍：5.16 dBi vs 2.15 dBi。',
    question: '场强没变，功率少了一半——D = 4πU/P 怎么变？',
    actionLabel: '在 S2 中切到 λ/4 单极子看读数',
    targetSandbox: 'S2',
    preset: { type: 'monopole_qwave', h: 0 },
  },
  M4: {
    id: 'M4',
    myth: '“天线架得越高，信号越好。”',
    truth: '高度改变的是仰角波瓣结构：h = 1.0λ 时 30° 仰角恰为零点。合适的高度取决于通信需要的仰角。',
    question: '把高度从 0.5λ 拉到 1.0λ，30° 探针处的场怎么从最大变成了零？',
    actionLabel: '在 S2 中设 h = 1.0λ、探针 30°',
    targetSandbox: 'S2',
    preset: { type: 'horizontal_halfwave', h: 1.0, probeElev: 30 },
  },
  M5: {
    id: 'M5',
    myth: '“折合振子把辐射加倍，增益是普通振子的四倍。”',
    truth: '变的只是端口阻抗（×4）；辐射由天线模决定，方向图与增益与普通半波振子完全相同。',
    question: '打开“折合”后，史密斯圆图与方向图哪张变了、哪张没变？',
    actionLabel: '在 S3 中打开折合开关 (Z₀ = 300 Ω)',
    targetSandbox: 'S3',
    preset: { L: 0.4775, a: 0.001, folded: true, z0: 300 },
  },
  M6: {
    id: 'M6',
    myth: '“巴伦只是个阻抗变换器；阻抗对得上就可以不用。”',
    truth: '巴伦的首要作用是阻断同轴屏蔽层外表面的共模电流；否则馈线参与辐射，方向图畸变、读数随手持姿态变化。',
    question: '把共模电流拉到 0.5，方向图的零点还在吗？多出来的辐射来自哪根导体？',
    actionLabel: '在 S4② 中设 I_cm = 0.5',
    targetSandbox: 'S4',
    preset: { tab: 'balun', icmRatio: 0.5 },
  },
  M7: {
    id: 'M7',
    myth: '“寄生单元没接馈线，上面没有电流，只是‘挡’一下电波。”',
    truth: '寄生单元上有相当大的感应电流（三单元八木中反射器 0.46∠139°、引向器 0.67∠−160°，相对有源振子）；方向性来自这些电流的再辐射。',
    question: '看三单元八木的相量表盘：引向器上的电流是有源振子的百分之多少？',
    actionLabel: '在 S5 中加载三单元预设看相量表盘',
    targetSandbox: 'S5',
    preset: { preset: 'yagi3' },
  },
  M8: {
    id: 'M8',
    myth: '“对讲机上的短螺旋天线是圆极化的；螺旋天线都辐射圆极化。”',
    truth: '那是法向模螺旋（C ≪ λ），侧向辐射、近似线极化；只有 C ≈ λ 的轴向模才是轴向圆极化。',
    question: '把周长 C 拖到 0.15λ，模式指示带跳到了哪一格？最大辐射还在轴向吗？',
    actionLabel: '在 S6 中设 C = 0.15λ',
    targetSandbox: 'S6',
    preset: { cLambda: 0.15, alphaDeg: 6, turns: 8 },
  },
  M9: {
    id: 'M9',
    myth: '“只要匹配网络做得好，再小的天线性能也一样。”',
    truth: '无耗匹配改变不了天线自身的 Q；ka = 0.3 时带宽上限仅 1.75%，想更宽只能牺牲辐射效率。',
    question: '在 ka = 0.3 处把带宽拉到 10%，图上提示效率最高只能剩多少？',
    actionLabel: '在 S8 中定位 ka = 0.3、带宽 10%',
    targetSandbox: 'S8',
    preset: { ka: 0.3, userFbwPct: 10, etaRad: 1 },
  },
};

export const CH04_WHATIFS: WhatIfItem[] = [
  {
    id: 'wi-1',
    question: '如果把半波振子拉长到一个半波长？',
    phenomenon: '侧向主瓣被反相电流段抵消，最大辐射方向分裂至 42.6° 与 137.4°，方向性跌至 2.23 (3.48 dBi)。',
    why: '每臂长 0.75λ 超过半波长，靠近馈电点的一段电流反向，在 θ = 90° 处直接与外段电流相减。',
    tradeoff: '并非越长增益越高——侧向增益在 L = 1.27λ 即见顶。',
    targetSandbox: 'S1',
    preset: { L: 1.5, currentMode: 'envelope' },
  },
  {
    id: 'wi-2',
    question: '如果导线粗十倍？',
    phenomenon: 'a/λ 从 0.0005 增到 0.005 时，谐振长度从 0.481λ 缩到 0.4665λ，VSWR≤2 带宽拓宽至 13.7%。',
    why: '粗导线表面分布电容增大、特性阻抗降低，电抗随频率的斜率变缓，Q 值下降。',
    tradeoff: '带宽更宽，但迎风面积与重量显著增加——工程上常用笼形或蝶形近似粗管。',
    targetSandbox: 'S3',
    preset: { L: 0.4665, a: 0.005 },
  },
  {
    id: 'wi-3',
    question: '如果把水平振子从半波高降到四分之一波高？',
    phenomenon: '唯一波瓣从 30° 仰角抬升到 90° 正天顶（NVIS 高仰角），方向性 7.48 dBi。',
    why: 'h = 0.25λ 时，天顶方向程差 2h = λ/2 加上水平镜像反相 π，正好同相叠加。',
    tradeoff: '适合近距离越障通信（NVIS），但地平线与低仰角远程通信极弱。',
    targetSandbox: 'S2',
    preset: { type: 'horizontal_halfwave', h: 0.25 },
  },
  {
    id: 'wi-4',
    question: '如果把反射器换成和引向器一样短？',
    phenomenon: '后方 −0.20λ 的短杆变成引向器，主波束反转向 −x，前后比跌成负值（−3.25 dB）。',
    why: '寄生杆短于谐振长度时自阻抗呈容性，感应电流相角翻转，把辐射“拉”向它所在的一侧。',
    tradeoff: '八木单元长度对方向性极为敏感，误差 2%–3% 就可能让前后比崩塌。',
    targetSandbox: 'S5',
    preset: { preset: 'gate_g3' },
  },
  {
    id: 'wi-5',
    question: '如果螺旋只绕 3 圈？',
    phenomenon: '波束变宽至约 61°，增益降到 ~9.6 dBi，轴比恶化到 1.31 dB（AR = 7/6）。',
    why: '轴向模螺旋本质是 N 元端射阵，圈数越少阵因子越宽、轴比 (2N+1)/(2N) 越偏离 1。',
    tradeoff: '轴长很短便于携带，但圆极化纯度与增益都显著下降。',
    targetSandbox: 'S6',
    preset: { cLambda: 1.0, alphaDeg: 13, turns: 3 },
  },
  {
    id: 'wi-6',
    question: '如果把天线尺寸再缩一半？',
    phenomenon: 'ka 减半（如 0.5 → 0.25），无耗 Q_min 从 10 大幅增至 68（近 7–8 倍），带宽上限跌至 1.04%。',
    why: 'Chu 极限由 1/(ka)³ 主导，尺寸每减半，近场储能与辐射之比按立方律急剧恶化。',
    tradeoff: '尺寸减半若还想维持原带宽，只能引入欧姆损耗，把大量发射功率变成热量。',
    targetSandbox: 'S8',
    preset: { ka: 0.25, userFbwPct: 5, etaRad: 1 },
  },
];

// Micro-Checks MC-1 ~ MC-20 (Spec §11.1)
export const CH04_MICRO_CHECKS: MicroCheckSpec[] = [
  {
    id: 'MC-1',
    section: '4.1',
    lo: 'LO1',
    kind: 'wire-current-drag',
    prompt: '在半波振子上画出正弦电流包络（调节三个控制点，末端已固定为零）：',
    explanation: '半波振子两端开路电流为零，馈电点正中达到波腹最大，整体呈半个正弦波 I(z) = I_m cos(kz)。',
  },
  {
    id: 'MC-2',
    section: '4.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '半波振子的 E 面半功率波束宽度（HPBW）约为？',
    options: ['A. 90°', 'B. 78°', 'C. 48°', 'D. 33°'],
    answer: 'B',
    feedback: {
      A: '90° 是无限短的基本振子（sinθ）的波束宽度。',
      B: '正确！精确值 78.08°，比基本振子的 90° 略窄，方向性从 1.50 升至 1.64。',
      C: '48° 是全波振子（L = λ）的 HPBW。',
      D: '33° 是 L = 1.25λ 振子的 HPBW。',
    },
    explanation: '半波振子 HPBW = 78.08°（D = 1.641 = 2.15 dBi），比基本振子的 90° 略窄。',
  },
  {
    id: 'MC-3',
    section: '4.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '对称振子全长从 1.25λ 增到 1.5λ，侧向（θ = 90°）辐射如何变化？',
    options: ['A. 继续增强，增益更高', 'B. 保持不变', 'C. 主瓣分裂，侧向变弱', 'D. 变成全向球面辐射'],
    answer: 'C',
    misconceptionId: 'M1',
    feedback: {
      A: '触发误解 M1！超过 1.27λ 后，导线上出现足够长的反相电流段，侧向相消。',
      B: '方向图发生剧烈裂变。',
      C: '正确！L = 1.5λ 时主瓣分裂到 42.6° 和 137.4°，侧向退化为小瓣，D 降到 2.23。',
      D: '轴向始终为零，不可能全向。',
    },
    explanation: '反相电流段在侧向与外段抵消，导致主瓣分裂。',
  },
  {
    id: 'MC-4',
    section: '4.1',
    lo: 'LO1',
    kind: 'dipole-pattern-match',
    prompt: '把 4 张对称振子 E 面方向图与对应的电长度 L/λ = 0.5 / 1.0 / 1.25 / 1.5 配对：',
    explanation: '0.5λ 主瓣较宽 → 1.0λ 主瓣收窄 → 1.25λ 主瓣极窄并出现 −10.3 dB 副瓣 → 1.5λ 侧向出现零陷，方向图分裂为四瓣。',
  },
  {
    id: 'MC-5',
    section: '4.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '全长恰为 λ/2 的细对称振子，其输入阻抗呈现什么性质？',
    options: ['A. 73 Ω 纯电阻', 'B. 感性（约 73 + j42.5 Ω）', 'C. 容性（约 73 − j42.5 Ω）', 'D. 开路无穷大'],
    answer: 'B',
    misconceptionId: 'M2',
    feedback: {
      A: '触发误解 M2！恰半波时存在 +42.52 Ω 感抗，必须剪短 2%–7% 才能谐振。',
      B: '正确！精确值 73.08 + j42.52 Ω（细线模型与半径 a 无关）。',
      C: '比谐振长度更短时才呈容性。',
      D: '全长恰为 1λ（全波）时正弦模型才发散。',
    },
    explanation: '半波振子恰在 λ/2 时有 +42.52 Ω 感抗，工程上必须缩短到约 0.47–0.49λ 实现谐振。',
  },
  {
    id: 'MC-6',
    section: '4.1',
    lo: 'LO2',
    kind: 'numeric',
    prompt: '14 MHz 业余短波段的半波振子，考虑谐振缩短后，实际全长大约是多少米？（工程估算式 143/f）',
    answer: 10.2,
    tolerance: 0.3,
    unit: 'm',
    explanation: '按 143 / 14 ≈ 10.21 m（自由空间理论 λ/2 = 150 / 14 = 10.71 m，实际缩短约 4.5%）。',
  },
  {
    id: 'MC-7',
    section: '4.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '把半波振子的导线加粗（a/λ 增大），它的阻抗带宽与谐振长度如何变化？',
    options: ['A. 带宽变窄，谐振长度变长', 'B. 带宽变宽，谐振长度变短', 'C. 带宽变宽，谐振长度不变', 'D. 两者都不变'],
    answer: 'B',
    feedback: {
      A: '刚好相反：粗导线 Q 更低、端部效应更明显。',
      B: '正确！例如 a/λ 从 10⁻⁴ 增至 5×10⁻³，VSWR≤2 带宽从 7.0% 增到 13.7%，谐振长度从 0.4846λ 缩至 0.4665λ。',
      C: '粗导线需要剪得更短才能抵消感抗。',
      D: '线径直接决定了振子的 Q 值与谐振缩短率。',
    },
    explanation: '加粗导线降低特性阻抗、平缓电抗斜率，使带宽变宽且谐振长度更短。',
  },
  {
    id: 'MC-8',
    section: '4.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '理想导电地上的 λ/4 单极子，与自由空间半波振子相比：',
    options: [
      'A. 阻抗减半、方向性系数减半',
      'B. 阻抗加倍、方向性系数加倍',
      'C. 阻抗减半、方向性系数加倍',
      'D. 两者完全相同',
    ],
    answer: 'C',
    misconceptionId: 'M3',
    feedback: {
      A: '触发误解 M3！功率只辐射进上半空间，相同场强只需一半功率，D 反而加倍。',
      B: '单极子馈电电压只有振子的一半，阻抗减半。',
      C: '正确！Z_in = 36.54 + j21.26 Ω（½），D = 3.28 = 5.16 dBi（×2）。',
      D: '空间减半导致功率减半，阻抗与方向性均变化 2 倍。',
    },
    explanation: '单极子仅向上半空间辐射，电压和辐射功率均减半，故阻抗减半、方向性系数加倍。',
  },
  {
    id: 'MC-9',
    section: '4.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '理想导电平面上方一根水平电流元，其镜像电流的方向与原电流：',
    options: ['A. 同向', 'B. 反向', 'C. 垂直', 'D. 不存在镜像'],
    answer: 'B',
    feedback: {
      A: '垂直电流元的镜像才同向。',
      B: '正确！水平电流的两端异号电荷镜像后极性翻转，故水平像电流反向（确保地面切向电场为零）。',
      C: '镜像与原电流平行但反向。',
      D: '理想导体边界必然产生等效镜像电流。',
    },
    explanation: '垂直电流元镜像同向，水平电流元镜像反向。',
  },
  {
    id: 'MC-10',
    section: '4.2',
    lo: 'LO3',
    kind: 'numeric',
    prompt: '水平半波振子架在理想导电地上方 h = 0.5λ 处，最大辐射指向多少度仰角？',
    answer: 30,
    tolerance: 1,
    unit: '°',
    explanation: '由 sinΔ = λ / (4h) = 1 / 2，得 Δ = 30.0°；同时 0° 与 90° 为零点。',
  },
  {
    id: 'MC-11',
    section: '4.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '等半径折合半波振子相对普通半波振子改变了什么？',
    options: [
      'A. 增益提高 6 dB，阻抗不变',
      'B. 输入阻抗约 ×4，方向图与增益不变',
      'C. 输入阻抗减半，变成圆极化',
      'D. 方向图变成单向定向',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    feedback: {
      A: '触发误解 M5！两根线平分天线模电流，总辐射与普通振子相同，增益不变。',
      B: '正确！端口电流减半而电压不变，阻抗变为 4 Z_d ≈ 292 Ω（谐振 256 Ω），辐射方向图不变。',
      C: '阻抗是放大 4 倍而非减半，仍为线极化。',
      D: '折合振子本身仍是双向全向（H 面圆）。',
    },
    explanation: '折合振子本质是内置 4:1 阻抗变换器，不增加方向性增益。',
  },
  {
    id: 'MC-12',
    section: '4.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '把同轴线直接接到对称振子两端（不加巴伦），最主要的问题是？',
    options: [
      'A. 同轴线会被烧断',
      'B. 屏蔽层外表面出现共模电流，馈线参与辐射导致方向图畸变',
      'C. 频率会发生偏移一倍',
      'D. 没有任何问题，只要驻波比低就行',
    ],
    answer: 'B',
    misconceptionId: 'M6',
    feedback: {
      A: '小功率下不会烧毁，但辐射特性已被破坏。',
      B: '正确！对称振子接不平衡同轴线会产生第三条通路（外皮共模电流），使馈线也成了天线。',
      C: '频率不会翻倍。',
      D: '触发误解 M6！即使驻波比看似不错，外皮共模电流也会填平零点、随手握位置漂移。',
    },
    explanation: '巴伦的核心职责是扼制同轴外皮共模电流，保持对称电流平衡。',
  },
  {
    id: 'MC-13',
    section: '4.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '八木天线的寄生单元（反射器与引向器）没接馈线，它们上面有电流吗？',
    options: [
      'A. 没有电流，只是像金属板一样物理遮挡电波',
      'B. 有，由互耦感应出幅值可观的电流并再辐射',
      'C. 只有微弱噪声电流，可忽略',
    ],
    answer: 'B',
    misconceptionId: 'M7',
    feedback: {
      A: '触发误解 M7！三单元八木中反射器感应电流达有源振子的 46%，引向器更达 67%。',
      B: '正确！I_2/I_1 = −Z_12/Z_22，八木的方向性正来自这些感应电流按特定相位相干叠加。',
      C: '感应电流幅值通常是有源电流的 40%–70%，绝非微弱。',
    },
    explanation: '寄生单元上的互耦感应电流是八木定向辐射的直接来源。',
  },
  {
    id: 'MC-14',
    section: '4.4',
    lo: 'LO5',
    kind: 'yagi-director-drag',
    prompt: '拖动右侧寄生杆的长度（位于 x = +0.25λ），使其成为引向器（最大辐射指向它所在的 +x 一侧）：',
    explanation: '寄生杆短于谐振长度（约 ≤ 0.445λ）时呈容性，把波束引向它一侧。',
  },
  {
    id: 'MC-15',
    section: '4.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '给八木天线增加引向器或拉近单元间距以提高增益，输入阻抗通常如何变化？',
    options: [
      'A. 急剧升高到上千欧',
      'B. 保持 73 Ω 不变',
      'C. 明显下降，常需用折合有源振子或匹配节补偿',
    ],
    answer: 'C',
    feedback: {
      A: '互耦反射阻抗会把实部拉低而非拉高。',
      B: '三单元时输入电阻已跌至约 31 Ω。',
      C: '正确！增益与输入电阻在拔河，所以实用八木常把有源振子做成折合振子（×4）。',
    },
    explanation: '寄生耦合降低了有源振子的输入电阻，工程上常配合折合振子或伽马匹配。',
  },
  {
    id: 'MC-16',
    section: '4.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '想让螺旋天线工作在端射圆极化的“轴向模”，单圈周长 C 应约为？',
    options: ['A. C ≪ λ（如 0.1λ）', 'B. 一个波长（0.75λ – 1.33λ）', 'C. 2λ 以上'],
    answer: 'B',
    misconceptionId: 'M8',
    feedback: {
      A: '触发误解 M8！C ≪ λ 是对讲机常见的法向模，侧向辐射且近似线极化。',
      B: '正确！0.75 < C/λ < 1.33、升角 12°–14°、N > 3 时工作于轴向圆极化端射模。',
      C: 'C/λ > 1.33 后进入高阶圆锥模，轴向主瓣裂开。',
    },
    explanation: '轴向模要求每圈周长接近一个波长（0.75–1.33λ），使行波电流沿轴向同相叠加。',
  },
  {
    id: 'MC-17',
    section: '4.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '一根右手绕制的轴向模螺旋天线，辐射的圆极化旋向是？',
    options: [
      'A. RHCP（右旋），且与从哪一端馈电无关',
      'B. LHCP（左旋）',
      'C. 取决于从底端还是顶端馈电',
    ],
    answer: 'A',
    feedback: {
      A: '正确！螺旋的旋向完全由物理绕向决定，右手螺旋必然辐射 RHCP，收发两端需同旋向。',
      B: '左手绕制才是 LHCP。',
      C: '从另一端反向看，右手螺旋依然是右手螺旋，旋向不变。',
    },
    explanation: '右手螺旋辐射 RHCP，左手螺旋辐射 LHCP，与馈电端无关。',
  },
  {
    id: 'MC-18',
    section: '4.6',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '对数周期振子阵（LPDA）在某一工作频率下，主要由哪些单元负责辐射？',
    options: [
      'A. 所有单元均匀等幅辐射',
      'B. 只有最长的那根单元',
      'C. 长度约为半波长的那几个单元（活动区）',
    ],
    answer: 'C',
    feedback: {
      A: '短单元呈高容抗几乎不吸电流，长单元被活动区截断能量。',
      B: '最长单元只在最低工作频率附近处于活动区。',
      C: '正确！频率升高时，活动区沿天线向短单元一侧平滑滑动。',
    },
    explanation: 'LPDA 通过“活动区”随频率自动迁移实现超宽带平坦性能。',
  },
  {
    id: 'MC-19',
    section: '4.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '比例因子 τ = 0.90、间隔因子 σ = 0.16 的对数周期振子阵，其半顶角 α 是多少度？',
    answer: 8.88,
    tolerance: 0.2,
    unit: '°',
    explanation: '由 tanα = (1 − τ) / (4σ) = 0.10 / 0.64 = 0.15625，得 α = arctan(0.15625) = 8.88°。',
  },
  {
    id: 'MC-20',
    section: '4.6',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '把一副电小天线的最大尺寸缩小一半（ka 减半，ka ≪ 1），Chu 极限给出的最小 Q 值大约变为原来的多少倍？',
    options: ['A. 约 2 倍', 'B. 约 4 倍', 'C. 约 8 倍（∝ 1/(ka)³）', 'D. 不变，可用匹配网络补偿'],
    answer: 'C',
    misconceptionId: 'M9',
    feedback: {
      A: '线性项 1/(ka) 在电小区远小于立方项 1/(ka)³。',
      B: '不是平方律，而是立方律。',
      C: '正确！Q_min = 1/(ka)³ + 1/(ka)，ka 减半使 Q_min 暴增约 8 倍，带宽上限缩为约 1/8。',
      D: '触发误解 M9！无耗匹配网络无法降低天线自身的辐射 Q。',
    },
    explanation: '电小区的 Chu 极限由 1/(ka)³ 主导，尺寸减半导致带宽上限骤降约 8 倍。',
  },
];

// SRS Cards SRS-01 ~ SRS-12 (Spec §11.2)
export interface Ch04SrsCard {
  id: string;
  conceptId: string;
  q: string;
  a: string;
  contrastPair?: [string, string];
}

export const CH04_SRS: Ch04SrsCard[] = [
  { id: 'SRS-01', conceptId: 'c.dipolepattern', q: '对称振子方向图函数？', a: '[cos(kl cosθ) − cos(kl)] / sinθ，其中 l = L/2 为臂长。' },
  { id: 'SRS-02', conceptId: 'c.halfwave', q: '半波振子的 D、HPBW、Z_in？', a: 'D = 1.641（2.15 dBi）、HPBW = 78.08°、Z_in = 73.08 + j42.52 Ω。' },
  { id: 'SRS-03', conceptId: 'c.lobesplit', q: '侧向增益最大的振子长度？之后为何分裂？', a: 'L = 1.27λ（D = 3.30 / 5.18 dBi）；再长后导线上出现反相电流段，侧向相消。' },
  { id: 'SRS-04', conceptId: 'c.rr_rin', q: '辐射电阻 R_r 与输入电阻 R_in 的关系？', a: 'R_in = R_r / sin²(kl)；L = λ/2 时二者相等（73.08 Ω）；L = nλ 时模型失效。' },
  { id: 'SRS-05', conceptId: 'c.resonance', q: '为什么“半波”振子要剪短？剪多少？', a: '恰半波时有 +42.52 Ω 感抗；需缩短 2%–7%（导线越粗缩短越多），常用工程估算式为 143 / f(MHz)。' },
  { id: 'SRS-06', conceptId: 'c.monopole', q: '单极子 vs 振子的阻抗与方向性？', a: '单极子阻抗减半（36.5 + j21.3 Ω），方向性系数 D 加倍（3.28 / 5.16 dBi）。', contrastPair: ['单极子', '振子'] },
  { id: 'SRS-07', conceptId: 'c.height', q: '水平振子架高 h 的波瓣峰与零点？', a: '峰：sinΔ = (2m+1)λ/(4h)；零：sinΔ = mλ/(2h)；地平线 Δ = 0 恒为零。' },
  { id: 'SRS-08', conceptId: 'c.folded', q: '折合振子阻抗为何 ×4？', a: '馈电点只见天线模电流的一半，而电压为全部；传输线模在半波时呈开路。' },
  { id: 'SRS-09', conceptId: 'c.parasitic', q: '反射器与引向器各偏长还是偏短？', a: '反射器偏长（感性，背离它辐射）；引向器偏短（容性，朝向它辐射）。', contrastPair: ['反射器', '引向器'] },
  { id: 'SRS-10', conceptId: 'c.helixaxial', q: '轴向模螺旋的三个条件与轴比？', a: '0.75 < C/λ < 1.33、α ≈ 12°–14°、N > 3；轴向轴比 AR = (2N+1) / (2N)。' },
  { id: 'SRS-11', conceptId: 'c.lpda', q: 'LPDA 的两个设计参数与半顶角？', a: '比例因子 τ、间隔因子 σ；tanα = (1 − τ) / (4σ)。' },
  { id: 'SRS-12', conceptId: 'c.chu', q: '电小天线的 Chu 极限？', a: 'Q_min = 1/(ka)³ + 1/(ka)；无耗带宽受限，突破带宽上限只能牺牲效率。' },
];

// Knowledge Graph: 35 Nodes & 37 Edges (Spec §6.1 & §6.2 verbatim)
export interface Ch04KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'theorem' | 'method' | 'engineering' | 'application';
  lane: Ch04LaneKey;
  section?: string;
  derivation?: string;
  sandbox?: string;
  ref?: string;
}

export const CH04_KG_NODES: Ch04KgNode[] = [
  // External prerequisites (7)
  { id: 'ext.ch01.open', label: '双线张开成振子', type: 'external', lane: 'current', ref: 'ch01.c.open' },
  { id: 'ext.ch02.hertz', label: '基本振子的场', type: 'external', lane: 'current', ref: 'ch02.c.hertz' },
  { id: 'ext.ch02.ff', label: '远场通用配方', type: 'external', lane: 'current', ref: 'ch02.c.ffrecipe' },
  { id: 'ext.ch02.loop', label: '小环（磁偶极子）', type: 'external', lane: 'geometry', ref: 'ch02.c.loop' },
  { id: 'ext.ch03.dir', label: '方向性系数与方向图参数', type: 'external', lane: 'current', ref: 'ch03.c.directivity' },
  { id: 'ext.ch03.gamma', label: '反射系数与带宽', type: 'external', lane: 'current', ref: 'ch03.c.bandwidth' },
  { id: 'ext.ch03.pol', label: '极化椭圆', type: 'external', lane: 'geometry', ref: 'ch03.c.polellipse' },
  // Chapter 4 core nodes (21)
  { id: 'c.sincurrent', label: '正弦电流假设', type: 'concept', lane: 'current', section: '4.1', derivation: 'D1' },
  { id: 'c.dipolepattern', label: '对称振子方向图函数', type: 'theorem', lane: 'current', section: '4.1', derivation: 'D1', sandbox: 'S1' },
  { id: 'c.halfwave', label: '半波振子', type: 'concept', lane: 'current', section: '4.1', derivation: 'D1', sandbox: 'S1' },
  { id: 'c.lobesplit', label: '电长度与波瓣裂变', type: 'concept', lane: 'current', section: '4.1', sandbox: 'S1' },
  { id: 'c.rr_rin', label: '辐射电阻与输入电阻', type: 'theorem', lane: 'current', section: '4.1', derivation: 'D2' },
  { id: 'c.resonance', label: '谐振缩短与线径-带宽', type: 'concept', lane: 'current', section: '4.1', derivation: 'D2', sandbox: 'S3' },
  { id: 'c.image', label: '镜像原理', type: 'theorem', lane: 'neighbor', section: '4.2', derivation: 'D3', sandbox: 'S2' },
  { id: 'c.monopole', label: '四分之一波长单极子', type: 'concept', lane: 'neighbor', section: '4.2', derivation: 'D3' },
  { id: 'c.height', label: '架设高度与仰角波瓣', type: 'concept', lane: 'neighbor', section: '4.2', derivation: 'D3', sandbox: 'S2' },
  { id: 'c.folded', label: '折合振子', type: 'concept', lane: 'neighbor', section: '4.3', derivation: 'D4', sandbox: 'S4' },
  { id: 'c.balun', label: '巴伦与共模电流', type: 'engineering', lane: 'neighbor', section: '4.3', sandbox: 'S4' },
  { id: 'c.mutual', label: '互阻抗（感应电动势法）', type: 'method', lane: 'neighbor', section: '4.4', derivation: 'D5' },
  { id: 'c.parasitic', label: '寄生单元：引向与反射', type: 'concept', lane: 'neighbor', section: '4.4', derivation: 'D5', sandbox: 'S5' },
  { id: 'c.yagi', label: '八木-宇田天线', type: 'concept', lane: 'neighbor', section: '4.4', derivation: 'D5', sandbox: 'S5' },
  { id: 'c.bigloop', label: '一波长环', type: 'concept', lane: 'geometry', section: '4.5' },
  { id: 'c.helixnormal', label: '法向模螺旋', type: 'concept', lane: 'geometry', section: '4.5', derivation: 'D6', sandbox: 'S6' },
  { id: 'c.helixaxial', label: '轴向模螺旋', type: 'concept', lane: 'geometry', section: '4.5', derivation: 'D6', sandbox: 'S6' },
  { id: 'c.selfsimilar', label: '自相似与非频变原理', type: 'concept', lane: 'geometry', section: '4.6', derivation: 'D7' },
  { id: 'c.lpda', label: '对数周期振子阵与活动区', type: 'concept', lane: 'geometry', section: '4.6', derivation: 'D7', sandbox: 'S7' },
  { id: 'c.esa', label: '电小天线', type: 'concept', lane: 'geometry', section: '4.6' },
  { id: 'c.chu', label: 'Chu 极限', type: 'theorem', lane: 'geometry', section: '4.6', derivation: 'D7', sandbox: 'S8' },
  // Forward links (7)
  { id: 'fwd.ch05.af', label: '阵因子与二元阵', type: 'application', lane: 'neighbor', ref: 'ch05.c.af2' },
  { id: 'fwd.ch05.hw', label: '汉森-伍德亚德端射', type: 'application', lane: 'geometry', ref: 'ch05.c.endfire' },
  { id: 'fwd.ch05.elem', label: '作为阵元的振子', type: 'application', lane: 'current', ref: 'ch05.c.patmult' },
  { id: 'fwd.ch07.pifa', label: 'PIFA / IFA', type: 'application', lane: 'neighbor', ref: 'ch07.c.pifa' },
  { id: 'fwd.ch08.coupling', label: '互耦、ECC 与 MoM', type: 'application', lane: 'neighbor', ref: 'ch08.c.ecc' },
  { id: 'fwd.ch09.ground', label: '真实地面的反射', type: 'application', lane: 'neighbor', ref: 'ch09.c.groundrefl' },
  { id: 'fwd.ch11.hf', label: '短波天波通信的仰角要求', type: 'application', lane: 'neighbor', ref: 'ch11.c.muf' },
];

export interface Ch04KgEdge {
  from: string;
  to: string;
  type: 'explains' | 'prereq' | 'derives' | 'applies' | 'tradeoff' | 'forward';
  note?: string;
}

export const CH04_KG_EDGES: Ch04KgEdge[] = [
  { from: 'ext.ch01.open', to: 'c.sincurrent', type: 'explains', note: '开路线上的驻波' },
  { from: 'ext.ch02.hertz', to: 'c.dipolepattern', type: 'prereq' },
  { from: 'ext.ch02.ff', to: 'c.dipolepattern', type: 'prereq' },
  { from: 'c.sincurrent', to: 'c.dipolepattern', type: 'derives' },
  { from: 'c.dipolepattern', to: 'c.halfwave', type: 'derives' },
  { from: 'c.dipolepattern', to: 'c.lobesplit', type: 'derives' },
  { from: 'c.sincurrent', to: 'c.lobesplit', type: 'explains', note: '反相电流段' },
  { from: 'ext.ch03.dir', to: 'c.halfwave', type: 'prereq' },
  { from: 'c.dipolepattern', to: 'c.rr_rin', type: 'derives' },
  { from: 'c.rr_rin', to: 'c.resonance', type: 'derives' },
  { from: 'ext.ch03.gamma', to: 'c.resonance', type: 'prereq' },
  { from: 'c.halfwave', to: 'c.image', type: 'prereq' },
  { from: 'c.image', to: 'c.monopole', type: 'derives' },
  { from: 'c.image', to: 'c.height', type: 'derives' },
  { from: 'c.rr_rin', to: 'c.folded', type: 'derives', note: '×4' },
  { from: 'c.folded', to: 'c.balun', type: 'explains' },
  { from: 'c.rr_rin', to: 'c.mutual', type: 'derives', note: '同一种方法：感应电动势' },
  { from: 'c.mutual', to: 'c.parasitic', type: 'derives' },
  { from: 'c.parasitic', to: 'c.yagi', type: 'derives' },
  { from: 'c.folded', to: 'c.yagi', type: 'applies', note: '补偿被拉低的输入阻抗' },
  { from: 'c.yagi', to: 'c.rr_rin', type: 'tradeoff', note: '增益 ↔ 输入阻抗' },
  { from: 'ext.ch02.loop', to: 'c.bigloop', type: 'prereq' },
  { from: 'c.bigloop', to: 'c.helixaxial', type: 'derives', note: '一圈 ≈ 一波长环' },
  { from: 'ext.ch02.loop', to: 'c.helixnormal', type: 'derives', note: '小环 + 短振子' },
  { from: 'ext.ch03.pol', to: 'c.helixaxial', type: 'prereq' },
  { from: 'c.selfsimilar', to: 'c.lpda', type: 'derives' },
  { from: 'c.halfwave', to: 'c.lpda', type: 'prereq', note: '活动区内约半波谐振' },
  { from: 'c.resonance', to: 'c.esa', type: 'explains', note: '尺寸↓ → Q↑' },
  { from: 'c.esa', to: 'c.chu', type: 'derives' },
  { from: 'c.lpda', to: 'c.chu', type: 'tradeoff', note: '尺寸 ↔ 带宽' },
  { from: 'c.image', to: 'fwd.ch05.af', type: 'forward', note: '天线+镜像=二元阵' },
  { from: 'c.helixaxial', to: 'fwd.ch05.hw', type: 'forward' },
  { from: 'c.halfwave', to: 'fwd.ch05.elem', type: 'forward' },
  { from: 'c.monopole', to: 'fwd.ch07.pifa', type: 'forward' },
  { from: 'c.mutual', to: 'fwd.ch08.coupling', type: 'forward' },
  { from: 'c.height', to: 'fwd.ch09.ground', type: 'forward' },
  { from: 'c.height', to: 'fwd.ch11.hf', type: 'forward' },
];

// Official Workshop Capstone Cases W1–W3 (Spec §10.7.3)
export interface Ch04WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  freqMinMhz: number;
  freqMaxMhz: number;
  centerFreqMhz: number;
  targetGainDbi: number;
  polarization: 'linear-H' | 'linear-V' | 'circular';
  coverage: 'directional' | 'omni';
  sizeLimitM: number;
  targetElevDeg?: number;
  z0Ohm: number;
  brief: string;
  referenceConclusion: string;
  defaultCandidates: [string, string];
}

export const CH04_WORKSHOP_CASES: Ch04WorkshopCase[] = [
  {
    id: 'W1',
    title: '调频广播室外接收天线',
    freqMinMhz: 88,
    freqMaxMhz: 108,
    centerFreqMhz: 98,
    targetGainDbi: 7.5,
    polarization: 'linear-H',
    coverage: 'directional',
    sizeLimitM: 2.5,
    z0Ohm: 75,
    brief: '88–108 MHz（相对带宽 20.4%）；希望有方向性以抑制多径反射；馈线为 75 Ω 同轴电缆。',
    referenceConclusion:
      '中心 98 MHz，λ = 3.06 m。粗振子 (a/λ=0.005) VSWR≤2 带宽 13.7% 仍不够；三单元八木 D = 8.85 dBi 但 Z_in = 31+j25 Ω 且更窄。推荐：折合有源振子（×4 ≈ 125 Ω 并略展宽带）+ 4:1 半波 U 形巴伦接 75 Ω（接受带边 VSWR≈3）；若必须全带 VSWR<2，改用 τ≈0.9 的对数周期振子阵。',
    defaultCandidates: ['yagi', 'lpda'],
  },
  {
    id: 'W2',
    title: '14.2 MHz 业余电台',
    freqMinMhz: 14.0,
    freqMaxMhz: 14.35,
    centerFreqMhz: 14.2,
    targetGainDbi: 5.0,
    polarization: 'linear-H',
    coverage: 'omni',
    sizeLimitM: 12,
    targetElevDeg: 15,
    z0Ohm: 50,
    brief: '14.2 MHz（λ = 21.11 m）；场地仅有一根 12 m 桅杆；目标：远距离天波通信，辐射仰角越低越好。',
    referenceConclusion:
      '水平半波振子（实长 ≈ 143/14.2 = 10.07 m）架在 12 m 处：h = 0.568λ，最低波瓣仰角 26.1° 偏高；若想压到 15° 需 20.4 m 高塔。备选 λ/4 垂直单极子（5.28 m）+ 地网：理想地时最大辐射在地平线（5.16 dBi），但真实土壤上低仰角被削弱且依赖地网铺设质量。',
    defaultCandidates: ['dipole', 'monopole'],
  },
  {
    id: 'W3',
    title: '435 MHz 卫星测控地面天线',
    freqMinMhz: 430,
    freqMaxMhz: 440,
    centerFreqMhz: 435,
    targetGainDbi: 12.0,
    polarization: 'circular',
    coverage: 'directional',
    sizeLimitM: 1.8,
    z0Ohm: 50,
    brief: '435 MHz（λ = 68.92 cm）；圆极化；增益 ≥ 12 dBi；带宽 ±5 MHz（2.3%）；可手持或三脚架架设。',
    referenceConclusion:
      '轴向模螺旋：C = λ = 68.9 cm（直径 21.9 cm），α = 13°，N = 10 时轴长 2.31λ = 1.59 m，模型增益 14.2 dBi（Kraus 15.4 dBi），AR = 0.42 dB，带宽充裕；N = 5 时仅 0.80 m 但模型 11.6 dBi 略低于要求。备选：正交交叉八木 + 90° 移相网络（更轻，但需匹配馈电网络）。',
    defaultCandidates: ['helix', 'yagi'],
  },
];

// Chapter 4 Symbols Reference Drawer (Spec §3.2 & §3.3)
export const CH04_SYMBOLS = [
  { sym: 'L, l', name: '振子全长 L 与臂长 l = L/2', unit: 'λ', note: 'Balanis 以 l 记全长；国内以 2l 记全长' },
  { sym: 'a', name: '导线半径（细线条件 a/λ ≤ 0.01）', unit: 'λ', note: '与 Chu 包围球半径 a_s 区分' },
  { sym: 'I(z), I_m, I_in', name: '驻波电流、波腹电流、馈电点电流', unit: 'A', note: 'I_in = I_m sin(kl)' },
  { sym: 'R_r, R_in, X_in', name: '辐射电阻（波腹）、输入电阻、输入电抗', unit: 'Ω', note: 'R_in = R_r / sin²(kl)，半波 73.08+j42.52 Ω' },
  { sym: 'h, Δ', name: '架设高度与仰角（自地平线起算）', unit: 'λ, °', note: 'Δ = 90° − θ；4.2 专用' },
  { sym: 'Z_mn, d', name: '互阻抗（感应电动势法）与单元间距', unit: 'Ω, λ', note: '与第 8 章共用统一的互阻抗计算模型' },
  { sym: 'C, S, α, N, p', name: '螺旋周长、螺距、升角、圈数、相对相速 v/c', unit: 'λ, °, —', note: 'L_0 = √(C²+S²)，轴向模 p ≈ 0.80' },
  { sym: 'τ, σ, α', name: '对数周期比例因子、间隔因子、半顶角', unit: '—, °', note: 'tanα = (1−τ)/(4σ)' },
  { sym: 'ka_s, Q_min', name: '包围球电尺寸与 Chu-McLean 品质因数下限', unit: 'rad, —', note: 'Q_min = 1/(ka_s)³ + 1/(ka_s)' },
];
