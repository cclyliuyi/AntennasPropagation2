import type {
  DerivationSpec,
  MisconceptionItem,
  MicroCheckSpec,
  WhatIfItem,
} from './ch01Data.ts';
import { specificGas } from '../kernel/propAtmo/index';

// ============================================================
// Chapter 10 Three Cognition Lanes (§1.2)
// ============================================================
export type Ch10LaneId = 'refract' | 'absorb' | 'satlink';

export const CH10_LANES: Array<{ id: Ch10LaneId; label: string; color: string; question: string }> = [
  {
    id: 'refract',
    label: '折射',
    color: 'var(--c-geom)',
    question: '空气为什么让射线拐弯？拐到什么程度会出事？',
  },
  {
    id: 'absorb',
    label: '吸收',
    color: 'var(--c-amp)',
    question: '晴空和雨各拿走多少？为什么偏偏是那几个频率？',
  },
  {
    id: 'satlink',
    label: '星地',
    color: 'var(--c-beam)',
    question: '卫星在动、天气在变——链路预算怎么做？',
  },
];

// ============================================================
// Derivations D1–D6 (Strictly Verbatim from Chapter 10 Spec §7)
// ============================================================
export const CH10_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: 'k_e = 4/3 是从哪来的',
    section: '10.1',
    sandbox: 'S1',
    lo: 'LO1',
    gist: '从气压、温度、水汽压决定空气折射率 N 出发，把折射率随高度递减引起的射线弯曲折算进等效地球半径因子 k_e，并区分四种折射天气。',
    recap: [
      'N = 77.6 P/T + 3.73×10⁵ e/T²；水分子永久电偶极矩让湿项占比远高于水汽压占比。',
      '近水平射线曲率 1/ρ = −(dN/dh)×10⁻⁶；k_e = 1/(1 + a·dN/dh·10⁻⁶)。',
      'k_e = 4/3 只是 dN/dh = −39 N/km 的换算；陡过 −157 N/km 射线弯得比地球还厉害。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'n=1+\\T{N}{N}\\times10^{-6}',
        narration:
          '空气的折射率只比 1 大万分之三左右。为了不整天数小数点后的零，把超出 1 的部分放大一百万倍，叫 N 单位。',
        sandboxPreset: { panel: 'meteo', P: 1013.25, T_c: 15, e: 10.2 },
        sandboxActionLabel: '同步 S1：海平面标准气象',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\T{N_atm}{N}=\\underbrace{77.6\\,\\frac{\\T{P_atm}{P}}{\\T{T_atm}{T}}}_{\\text{干项}}+\\underbrace{3.73\\times10^{5}\\,\\frac{\\T{e_vap}{e}}{\\T{T_atm}{T}^{2}}}_{\\text{湿项}}}\\qquad(\\T{P_atm}{P},\\T{e_vap}{e}:\\ \\mathrm{hPa};\\ \\T{T_atm}{T}:\\ \\mathrm{K})',
        narration:
          '两部分。干项正比于空气的密度；湿项来自水分子——它有永久电偶极矩，在电场里会转向，所以对折射率的贡献格外大，而且随温度下降得更快。',
        why: '海平面标准条件（1013.25 hPa，288.15 K，e=10.2 hPa）：N = 272.9 + 45.8 = 318.7。',
        checkpoint: {
          type: 'mcq',
          prompt: '水汽压只占总气压的 1% 左右，湿项却占了 N 的约 14%。为什么？',
          options: [
            'A. 水分子更重',
            'B. 水分子有永久电偶极矩，极化率远高于氮和氧',
            'C. 水汽温度更高',
          ],
          answer: 'B',
          feedback: {
            A: '水分子分子量 18，反而比氮气 (28) 和氧气 (32) 更轻。',
            B: '正确！水分子具有强永久电偶极矩，外电场下取向极化显著，且服从 1/T 居里定律，故湿项系数极大并按 e/T² 变化。',
            C: '水汽与干空气处于同一热力学温度 T。',
          },
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'N(h)\\approx315\\,\\exp\\!\\Big(-\\frac{h}{7.35\\ \\mathrm{km}}\\Big)\\qquad\\Longrightarrow\\qquad\\frac{dN}{dh}\\Big|_{\\text{近地面}}\\approx-40\\ \\mathrm{N/km}',
        narration:
          '越往高处空气越稀薄、越干燥，N 大致按指数下降。近地面第一个千米内，平均每升高一千米减少约 40 个 N 单位。',
        approx: {
          id: 'A1',
          drop: '真实大气的逐日、逐层变化（逆温层、湿度突变）',
          condition: '长期平均的参考大气',
          meter: 'S1 剖面叠加参考大气虚线',
        },
        sandboxPreset: { preset: 'exponential' },
        sandboxActionLabel: '同步 S1：参考指数大气',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac{1}{\\rho}=-\\frac{dn}{dh}=-\\frac{dN}{dh}\\times10^{-6}',
        narration:
          '折射率上小下大，波前的上沿跑得比下沿快，射线向下弯。近水平传播的射线，曲率就等于折射率梯度的负值。',
        why: '标准梯度 −39 N/km → 曲率半径 25 600 km，约为地球半径的 4 倍。',
        sandboxPreset: { preset: 'linear', gradient: -39 },
        sandboxActionLabel: '同步 S1：标准梯度 −39 N/km',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{k_e=\\frac{1}{1+a\\,\\dfrac{dN}{dh}\\times10^{-6}}}\\qquad\\begin{array}{c|ccccc}dN/dh\\ (\\mathrm{N/km}) & +40 & 0 & -39 & -79 & -157\\\\\\hline k_e & 0.80 & 1 & 1.33 & 2.0 & \\infty\\end{array}',
        narration:
          '把射线的弯曲折算到地球头上，就是第 9 章的等效地球半径因子。三分之四这个数，不过是“每千米 −39”的另一种写法。',
        sandboxPreset: { preset: 'linear', gradient: -157 },
        sandboxActionLabel: '同步 S1：临界平地梯度 −157 N/km',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\begin{array}{l|l}dN/dh>0 & \\text{次折射：射线上翘，视距缩短}\\\\0\\sim-79 & \\text{正常折射}\\\\-79\\sim-157 & \\text{超折射：视距明显延长}\\\\<-157 & \\text{陷获：射线弯得比地球还厉害}\\end{array}',
        narration: '四种天气，四种命运。最后一种，就是大气波导。',
        sandboxPreset: { preset: 'linear', gradient: -300 },
        sandboxActionLabel: '同步 S1：陷获梯度 −300 N/km',
      },
    ],
  },

  D2: {
    id: 'D2',
    title: '射线是怎么被困住的',
    section: '10.1',
    sandbox: 'S1',
    lo: 'LO2',
    gist: '引入把地球曲率吸收进去的修正折射率 M = N + 157h，把地球展平，直接用 dM/dh < 0 判别大气波导并导出陷获临界角与经验截止波长。',
    recap: [
      '修正折射率 M = N + 157 h（h 单位 km），地球展平后 d²h/dx² = 10⁻⁶ dM/dh。',
      'M 随高度减小的层段（dM/dh < 0 ⇔ dN/dh < −157 N/km）构成大气波导。',
      '陷获临界角 θ_c = √(2ΔM×10⁻⁶) 仅零点几度；经验截止波长 λ_max ≈ 2.5 d √(ΔM×10⁻⁶)。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{M}{M}=N+\\frac{h}{a}\\times10^{6}=N+157\\,h\\qquad(h:\\ \\mathrm{km})',
        narration:
          '换一个变量：把地球曲率也折算成折射率的一部分。这样就可以把地球画成平的，射线的弯曲全由 M 的梯度决定。',
        sandboxPreset: { plotMode: 'M', preset: 'exponential' },
        sandboxActionLabel: '同步 S1：切换修正折射率 M 剖面',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\frac{d^{2}h}{dx^{2}}=10^{-6}\\,\\frac{dM}{dh}',
        narration:
          '展平地球之后，近水平射线的高度满足一个极简单的方程——像一个小球在“M 势场”里运动。dM/dh 为正，射线向上弯（离开地面）；为负，向下弯。',
        why: '标准大气 dM/dh = 118 M/km：水平出发的射线 40 km 后离地 94 m——正是 9.2 里半径放大到 4/3 倍的“等效地球”在 40 km 处下沉的量 x²/(2a_e)。',
        approx: {
          id: 'A2',
          drop: '射线仰角的高阶项',
          condition: '仰角 ≲ 几度（对流层传播几乎总成立）',
          meter: 'S1：球面分层斯涅尔定律与抛物线近似核验',
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\frac{dM}{dh}<0\\quad\\Longleftrightarrow\\quad\\frac{dN}{dh}<-157\\ \\mathrm{N/km}',
        narration:
          '只要有一层空气里 M 随高度减小，从这层里近水平出发的射线就会被弯回来——波导形成了。',
        sandboxPreset: { preset: 'evaporation_duct', plotMode: 'M' },
        sandboxActionLabel: '同步 S1：海面蒸发波导',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\theta^{2}(h)=\\theta_0^{2}+2\\,\\big[M(h)-M(h_0)\\big]\\times10^{-6}\\qquad\\Longrightarrow\\qquad\\boxed{\\theta_c=\\sqrt{2\\,\\Delta M\\times10^{-6}}}',
        narration:
          '把上面的方程积分一次，得到“能量守恒”：射线爬升时，M 变小，仰角跟着变小。仰角在到达波导顶之前降到零的射线，就出不去了。ΔM 是波导内 M 的落差。',
        why: 'ΔM = 10 → θ_c = 4.5 mrad = 0.26°；ΔM = 30 → 0.44°。只有几乎水平的射线才会被陷获。',
        checkpoint: {
          type: 'numeric',
          prompt: '某表面波导的 M 落差为 20 个 M 单位。陷获临界角是多少度？（保留两位小数）',
          answer: 0.36,
          tolerance: 0.02,
          feedback: {
            correct: '正确！θ_c = √(2×20×10⁻⁶) rad = 6.325 mrad = 0.362°。',
            wrong: '代入 θ_c = √(2ΔM×10⁻⁶) 先得弧度，再乘以 180/π 换算成度。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\lambda_{\\max}\\approx2.5\\,d\\,\\sqrt{\\Delta M\\times10^{-6}}\\qquad(\\text{表面波导，}d\\text{ 为波导厚度})',
        narration:
          '波导像一根漏的金属波导管：波长太长就关不住。厚 20 米、落差 10 个 M 单位的蒸发波导，只能困住大约 1.9 GHz 以上的波。',
        approx: {
          id: 'A3',
          drop: '模式理论的精确截止与泄漏损耗',
          condition: '经验估计；截止并不陡峭',
          meter: 'S1 截止读数角标“经验式”',
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\text{蒸发波导：海面上方 }5\\text{–}30\\ \\mathrm{m}\\qquad\\text{表面波导：数十至数百米}\\qquad\\text{悬空波导：逆温层，数百米至}\\ 2\\ \\mathrm{km}',
        narration: '三种常见的波导。蒸发波导几乎常年存在于温暖的海面上；另两种与天气系统有关。',
        sandboxPreset: { preset: 'elevated_duct', plotMode: 'M' },
        sandboxActionLabel: '同步 S1：观察悬空波导',
      },
    ],
  },

  D3: {
    id: 'D3',
    title: '为什么偏偏是那几个频率',
    section: '10.2',
    sandbox: 'S2',
    lo: 'LO3',
    gist: '从复折射率虚部出发，经量子转动跃迁、范弗莱克–韦斯科夫压力展宽线型逐线求和，过渡到斜路径等效高度与逐层积分。',
    recap: [
      '比衰减 γ = 0.1820 f N″(f) (dB/km)，折射率虚部把电磁能量变成热。',
      '水汽（电偶极，22.2 / 183.3 GHz）与氧气（磁偶极，50–70 GHz 簇与 118.75 GHz）构成晴空吸收指纹。',
      '压力展宽 Δf ∝ P：海平面 60 GHz 融成高原，20 km 高空分裂成几十条细线；斜路径按 1/sin θ_e 放大。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'N\\ \\longrightarrow\\ N\'(f)-j\\,N\'\'(f)',
        narration:
          '折射率其实是复数。实部决定相速——让射线拐弯；虚部表示吸收。在分子的谐振频率附近，虚部突然变大。',
        sandboxPreset: { mode: 'specific', altitudeKm: 0 },
        sandboxActionLabel: '同步 S2：海平面比衰减谱',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\gamma=0.1820\\,f\\,N\'\'(f)}\\quad\\mathrm{dB/km}\\qquad(f:\\ \\mathrm{GHz})',
        narration: '比衰减与折射率虚部成正比。系数只是把“每米奈培”换成“每千米分贝”。',
        why: '平面波 e^{-jk₀nz}，n 的虚部 −N″×10⁻⁶ 给出幅度衰减 e^{-k₀N″10⁻⁶z}；换算：8.686×(2πf/c)×10⁻⁶×10³ = 0.1820 f(GHz)。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{h_pl}{h}\\,f_0=\\T{efield}{E_{\\text{上}}}-\\T{efield}{E_{\\text{下}}}',
        narration:
          '分子的转动是量子化的，只能待在一级一级的能级上。光子的能量刚好等于两级之差时，才会被吸收。每一对能级，对应一条谱线。',
        why: '水汽：电偶极跃迁，22.235、183.31、325.15 GHz……氧气：磁偶极跃迁，50–70 GHz 的一簇与 118.75 GHz 的一条。',
        sandboxPreset: { freqGhz: 22.235, altitudeKm: 0, zoom60: false },
        sandboxActionLabel: '同步 S2：游标移至 22.235 GHz 水汽峰',
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'N\'\'(f)\\ \\propto\\ \\sum_i S_i\\,\\frac{f}{f_i}\\Big[\\frac{\\Delta f}{(f_i-f)^{2}+\\Delta f^{2}}+\\frac{\\Delta f}{(f_i+f)^{2}+\\Delta f^{2}}\\Big]',
        narration:
          '每条谱线不是无限细的。分子之间不停碰撞，打断吸收过程，谱线被“抹”成一个有宽度的钟形。把所有谱线加起来，就是整条吸收曲线。',
        why: '这是范弗莱克–韦斯科夫线型；S_i 为线强，Δf 为线宽。ITU-R P.676-13 在此基础上加入氧气谱线干涉修正与干空气连续谱。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\Delta f\\ \\propto\\ P\\qquad(\\text{压力展宽})',
        narration:
          '气压越高，碰撞越频繁，谱线越宽。海平面上，氧气 60 GHz 附近的几十条线彼此重叠，融成一座连续的“高原”。',
        sandboxPreset: { altitudeKm: 20, zoom60: true, freqGhz: 60 },
        sandboxActionLabel: '同步 S2：升到 20 km 看 50–70 GHz 裂线',
        checkpoint: {
          type: 'mcq',
          prompt: '在 20 km 高空，60 GHz 附近的吸收曲线变成什么样？',
          options: [
            'A. 整体升高',
            'B. 分裂成许多条又细又尖的线，线与线之间出现低谷',
            'C. 完全消失',
          ],
          answer: 'B',
          feedback: {
            A: '高空氧气密度下降，峰值之外反而迅速跌落。',
            B: '正确！20 km 处气压只有地面的约 5%，碰撞展宽 Δf 缩窄约 20 倍，二十余条独立氧谱线现出原形。',
            C: '20 km 处仍有氧气分子，谱线中心吸收依然尖锐。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'A_{\\text{气体}}=\\frac{\\gamma_o\\,h_o+\\gamma_w\\,h_w}{\\sin\\theta_e}\\qquad(\\theta_e\\gtrsim5^\\circ)',
        narration:
          '星地斜路径穿过的空气厚度随仰角变长——仰角越低，穿过大气层的路程越长，衰减大约按 1/sin θ_e 放大。',
        approx: {
          id: 'A4',
          drop: '大气分层的逐层积分、地球曲率',
          condition: 'θ_e ≳ 5°；等效高度由 ITU-R P.676 附件 2 给出',
          meter: 'S2 的“逐层积分”核验开关',
        },
        sandboxPreset: { mode: 'slant', elevationDeg: 30, zoom60: false },
        sandboxActionLabel: '同步 S2：切换 30° 斜路径模式',
      },
    ],
  },

  D4: {
    id: 'D4',
    title: '一场暴雨拿走多少',
    section: '10.3',
    sandbox: 'S3',
    lo: 'LO4',
    gist: '从 ITU-R P.838-3 幂律比衰减与任意极化组合出发，经零度层雨顶与 P.618 水平/垂直路径缩减，把几何雨程折算为有效路径并缩放至任意超越概率 p%。',
    recap: [
      '雨衰率 γ_R = k_R R^{α_R}（P.838-3），频率过 10 GHz 后急剧增大，且水平极化 > 垂直极化。',
      '强降雨呈胞状分布，必须经 P.618 缩减为有效路径 L_E < L_s（如 7.56 km → 4.33 km，A_0.01 = 9.5 dB）。',
      '任何雨衰数字都必须绑定超越概率 p% 与气候假设；p 放宽 10 倍，A_p 约降到 1/3。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\boxed{\\T{g}{\\gamma_R}=k_R\\,R^{\\,\\alpha_R}}\\quad\\mathrm{dB/km}',
        narration:
          '雨衰率与雨强之间是幂律关系。两个系数随频率和极化变化，由雨滴的尺寸分布和散射计算拟合而来。',
        why: '12 GHz：水平极化 k_R = 0.02386，α_R = 1.1825；垂直极化 0.02455，1.1216（ITU-R P.838-3 拟合式实时计算值）。',
        sandboxPreset: { fGhz: 12, r001: 50, pol: 'H' },
        sandboxActionLabel: '同步 S3：12 GHz 水平极化 50 mm/h',
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'k_R=\\frac{k_H+k_V+(k_H-k_V)\\cos^{2}\\theta_e\\cos2\\tau}{2},\\qquad\\alpha_R=\\frac{k_H\\alpha_H+k_V\\alpha_V+(k_H\\alpha_H-k_V\\alpha_V)\\cos^{2}\\theta_e\\cos2\\tau}{2k_R}',
        narration:
          '任意极化倾角 τ（水平 0°，垂直 90°，圆极化取 45°）和仰角下的系数，由水平、垂直两组系数组合。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'h_R=h_0+0.36\\ \\mathrm{km},\\qquad L_s=\\frac{h_R-h_s}{\\sin\\theta_e}',
        narration:
          '雨只存在于零度层以下——再往上是冰晶，几乎不衰减。由零度层高度得到雨顶高度，再除以仰角的正弦，就是雨区里的斜路径长度。',
        sandboxPreset: { fGhz: 12, r001: 50, pol: 'C', elDeg: 40, h0Km: 4.5 },
        sandboxActionLabel: '同步 S3：40° 仰角斜路径雨顶',
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'A\\ \\ne\\ \\gamma_R\\cdot L_s\\qquad\\Longrightarrow\\qquad\\boxed{A_{0.01}=\\gamma_R\\big(R_{0.01}\\big)\\cdot\\T{le}{L_E}},\\quad L_E=L_s\\times(\\text{水平缩减})\\times(\\text{垂直调整})',
        narration:
          '强降雨是一团一团的雨胞，直径只有几千米。路径越长，越不可能全程都泡在最大雨强里。逐步法用两个经验因子把几何路径折算成“有效路径”。',
        approx: {
          id: 'A5',
          drop: '雨胞的真实空间结构',
          condition: '统计意义上成立；逐步法各式由 ITU-R P.618 给出',
          meter: 'S3 逐步法步骤条',
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '12\\ \\mathrm{GHz},\\ R_{0.01}=50,\\ \\theta_e=40^\\circ:\\qquad\\gamma_R=2.19,\\quad L_s=7.56\\ \\mathrm{km},\\quad L_E=4.33\\ \\mathrm{km},\\quad A_{0.01}=9.5\\ \\mathrm{dB}',
        narration: '贯穿算例。几何路径 7.6 千米，有效路径只有 4.3 千米。',
        checkpoint: {
          type: 'mcq',
          prompt: '如果直接用 γ_R × L_s 估算，会得到 16.6 dB。这个估计是偏大还是偏小？为什么？',
          options: [
            'A. 偏大——暴雨不会铺满整条路径',
            'B. 偏小——没算云',
            'C. 正好',
          ],
          answer: 'A',
          feedback: {
            A: '正确！强对流雨胞直径仅几千米，沿 7.56 km 斜路径的均匀降雨假设严重高估衰减（16.6 vs 9.49 dB）。',
            B: '云衰减在此频段远小于 7 dB 的高估量；朴素乘积明显偏大。',
            C: '朴素乘积忽略了雨胞有限尺度，高估了 75%。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'A_p=A_{0.01}\\Big(\\frac{p}{0.01}\\Big)^{-\\big[0.655+0.033\\ln p-0.045\\ln A_{0.01}-\\beta(1-p)\\sin\\theta_e\\big]}',
        narration:
          '由万分之一时间被超过的衰减，推算其他时间百分比。时间放宽十倍，衰减大约降到三分之一。',
        why: '同例：A_0.1 = 3.26 dB（约 3.3 dB），A_1 = 0.74 dB（ITU-R P.618 逐步法）。',
        sandboxPreset: { p: 0.1 },
        sandboxActionLabel: '同步 S3：切到 p = 0.1% (99.9%)',
      },
    ],
  },

  D5: {
    id: 'D5',
    title: '雨为什么会扭转极化',
    section: '10.3',
    sandbox: 'S4',
    lo: 'LO5',
    gist: '把下落被压扁的雨滴群抽象为双主轴各向异性介质，推导差分衰减与差分相移引起的交叉极化鉴别度（XPD）精确式与小量近似。',
    recap: [
      '雨滴呈扁椭球，长短轴的传输系数 T₁ ≠ T₂，入射极化沿两主轴分解后再合成会产生正交极化分量。',
      '圆极化与 τ = 45° 线极化去极化最严重；严格沿主轴（τ = 0°/90°）理论上不产生交叉极化。',
      '小量近似 XPD_圆 ≈ −20 log₁₀(|Δ|/2)，Δ = (ln 10/20)ΔA + jΔφ。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'T_1=e^{-(a_1+j\\phi_1)},\\qquad T_2=e^{-(a_2+j\\phi_2)}',
        narration:
          '雨滴是扁的。电场沿雨滴长轴（接近水平）的分量，和沿短轴的分量，穿过雨区后衰减不同、相位延迟也不同。把雨区看成有两个主轴的介质，各有各的传输系数。',
        sandboxPreset: { dADb: 1, dPhiDeg: 5, pol: 'linear', tauDeg: 45 },
        sandboxActionLabel: '同步 S4：ΔA=1 dB, Δφ=5°, τ=45°',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\mathbf E_{\\text{入}}=\\hat{\\mathbf e}_1\\cos\\tau+\\hat{\\mathbf e}_2\\sin\\tau\\ \\ \\longrightarrow\\ \\ \\mathbf E_{\\text{出}}=\\hat{\\mathbf e}_1T_1\\cos\\tau+\\hat{\\mathbf e}_2T_2\\sin\\tau',
        narration:
          '一个线极化波，与主轴成 τ 角入射。把它沿两个主轴拆开，各自乘上传输系数，再合起来。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'E_{\\text{同}}=T_1\\cos^{2}\\tau+T_2\\sin^{2}\\tau,\\qquad E_{\\text{交}}=(T_1-T_2)\\sin\\tau\\cos\\tau',
        narration:
          '把出射场投影回原来的极化方向和与它正交的方向。只要 T₁≠T₂ 且 τ 不是 0° 或 90°，就会产生交叉极化分量。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\mathrm{XPD}_{\\text{线}}=20\\log_{10}\\left|\\frac{T_1\\cos^{2}\\tau+T_2\\sin^{2}\\tau}{(T_1-T_2)\\sin\\tau\\cos\\tau}\\right|}\\qquad\\boxed{\\mathrm{XPD}_{\\text{圆}}=20\\log_{10}\\left|\\frac{T_1+T_2}{T_1-T_2}\\right|}',
        narration:
          '交叉极化鉴别度。线极化最坏的情形是 τ = 45°——恰好与圆极化的结果相同。',
        checkpoint: {
          type: 'mcq',
          prompt: '一个严格水平极化的波穿过主轴恰好水平/竖直的雨区，会产生交叉极化分量吗？',
          options: [
            'A. 会',
            'B. 不会——它只沿一个主轴，没有东西可“拆”',
            'C. 只在大雨时会',
          ],
          answer: 'B',
          feedback: {
            A: 'sin(0°)cos(0°) = 0，正交分量严格为零。',
            B: '正确！实际雨滴受侧风影响有几度的倾斜角分布，所以真实系统仍有少量去极化。',
            C: '无论雨多大，只要电场严格重合单一主轴，理想双轴模型就不产生交叉分量。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\mathrm{XPD}_{\\text{圆}}\\approx-20\\log_{10}\\frac{|\\Delta|}{2},\\qquad\\Delta=\\frac{\\ln10}{20}\\,\\Delta A_{\\mathrm{dB}}+j\\,\\Delta\\phi_{\\mathrm{rad}}',
        narration: '差别不大时的近似：XPD 只取决于差分衰减和差分相移合成的那个小复数。',
        why: 'ΔA = 1 dB、Δφ = 5°：|Δ| = 0.1445，XPD = 22.8 dB（精确式同为 22.83 dB）。',
        approx: {
          id: 'A6',
          drop: 'Δ 的二阶项；雨滴倾角分布',
          condition: '|Δ| ≲ 0.5',
          meter: 'S4 精确式 vs 近似式核验卡',
        },
        sandboxPreset: { dADb: 1, dPhiDeg: 5, pol: 'rhcp' },
        sandboxActionLabel: '同步 S4：圆极化核验',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\mathrm{XPD}_p\\approx U-V\\log_{10}A_p',
        narration:
          '工程上的经验关系：雨衰越大，XPD 越差，二者在对数坐标下近似线性。U、V 与频率、仰角、极化倾角有关。',
        why: '系数表见 ITU-R P.618 去极化一节，工程计算须按建议书原文录入。',
      },
    ],
  },

  D6: {
    id: 'D6',
    title: '一张会动的链路预算',
    section: '10.4',
    sandbox: 'S5',
    lo: 'LO6',
    gist: '把圆轨道运动学、斜距随仰角变化、多普勒频移、含大气与扫描损失的动态 C/N₀ 方程以及雨致噪声温升整合为随时间起伏的星地预算与可用度准则。',
    recap: [
      'LEO 550 km 轨道速度 7.59 km/s，25° 仰角斜距 1123 km（90° 的 2.04 倍），单次过顶 C/N 摆幅 10.8 dB。',
      '降雨对下行链路存在双重影响：总载噪比劣化 M_雨(p) = A_p + 10 log₁₀[(T_晴 + T_m(1−10^{−A_p/10})) / T_晴]。',
      '可用度 1 − p ⇔ 链路余量 ≥ M_雨(p)；三个九到四个九，中断差 10 倍，Ku 余量多付 7.6 dB。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'v=\\sqrt{\\frac{\\T{mu_gm}{\\mu}}{a+\\T{H}{H}}},\\qquad T=2\\pi\\sqrt{\\frac{(a+\\T{H}{H})^{3}}{\\T{mu_gm}{\\mu}}}\\qquad(\\T{mu_gm}{\\mu}=3.986\\times10^{14}\\ \\mathrm{m^3/s^2})',
        narration:
          '圆轨道上，引力提供向心力。550 千米高度：每秒 7.59 千米，95.5 分钟绕地球一圈。',
        sandboxPreset: { hKm: 550, maxElDeg: 90, tMode: 'zenith' },
        sandboxActionLabel: '同步 S5：LEO 550 km 天顶时刻',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\T{d}{d_s}=\\sqrt{(a+H)^{2}-a^{2}\\cos^{2}\\theta_e}-a\\sin\\theta_e}',
        narration:
          '斜距由仰角决定。卫星在头顶时最近，就是轨道高度；仰角 25° 时已是两倍多。',
        why: 'H = 550 km：90° → 550 km；40° → 812 km；25° → 1123 km；10° → 1815 km。',
        sandboxPreset: { hKm: 550, maxElDeg: 90, tMode: 'el25' },
        sandboxActionLabel: '同步 S5：跳到 25° 仰角看斜距加倍',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{fd}{f_D}=-\\frac{f}{c}\\,\\frac{d\\,d_s}{dt}=\\pm\\frac{f}{c}\\,v\\,\\frac{a}{a+H}\\cos\\theta_e\\qquad(\\text{过天顶的轨道})',
        narration:
          '斜距在变，就有多普勒。卫星飞来时频率偏高，飞走时偏低；正在头顶时斜距不变，频移为零——但那一刻变化得最快。',
        approx: {
          id: 'A7',
          drop: '地球自转、轨道倾角、非过顶轨道的侧向分量',
          condition: '圆轨道、非旋转地球；非过顶轨道由精确地心角投影模型计算',
          meter: 'S5 简化轨道模型角标（典型自转修正约 ±5%）',
        },
        checkpoint: {
          type: 'mcq',
          prompt: '一次过顶中，多普勒频移的绝对值在什么时候最大？',
          options: [
            'A. 卫星在头顶时',
            'B. 卫星刚升起或即将落下（低仰角）时',
            'C. 始终不变',
          ],
          answer: 'B',
          feedback: {
            A: '过顶瞬间视线垂直于速度方向，频移为零，但变化率 |df_D/dt| 最大！',
            B: '正确！|f_D| ∝ cos θ_e，低仰角时径向速度分量最大（550 km、12 GHz、25° 处达 ±253 kHz）。',
            C: '径向速度分量随仰角连续变化。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\frac{C}{N_0}=\\mathrm{EIRP}-L_{\\mathrm{fs}}(d_s)-A_{\\text{气体}}(\\theta_e)-A_{\\text{雨}}+G_r(\\theta_e)-10\\log_{10}T_{\\mathrm{sys}}+228.6}\\quad\\mathrm{dBHz}',
        narration:
          '链路预算，每一项后面都跟着一个仰角。自由空间损耗随斜距变；大气路径随 1/sin θ 变；平板终端的增益随扫描角变。',
        why: '228.6 = −10 log₁₀ k_B。参见 3.6 节弗里斯传输方程与 5.5 节扫描损失。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\Delta T=\\T{tm}{T_m}\\big(1-10^{-A/10}\\big),\\qquad T_{\\mathrm{sys}}=T_{\\text{晴}}+\\Delta T',
        narration:
          '降雨的另一项热噪声效应：有耗吸收介质同时也是热辐射体，它在衰减信号的同时，就以自己的温度（约 275 K）向天线辐射多少噪声。',
        why: 'A = 3 dB → ΔT = 137 K；晴空 120 K 的系统噪声升到 257 K，G/T 降 3.3 dB。↩ 3.5。',
        sandboxPreset: { rainMode: 'fixed', fixedRainDb: 3, tMode: 'el25' },
        sandboxActionLabel: '同步 S5：25° 仰角下 3 dB 雨',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\boxed{M_{\\text{雨}}(p)=A_p+10\\log_{10}\\frac{T_{\\text{晴}}+T_m\\big(1-10^{-A_p/10}\\big)}{T_{\\text{晴}}}}',
        narration:
          '因此，下行链路设计必须同时计入雨致衰减与雨致噪声温升两项劣化。对于低噪声地面站，后者所引起的载噪比下降常与前者相当。',
        checkpoint: {
          type: 'numeric',
          prompt: '晴空系统噪声 120 K，雨衰 3 dB（T_m = 275 K）。下行 C/N 一共下降多少 dB？',
          answer: 6.3,
          tolerance: 0.15,
          feedback: {
            correct: '正确！衰减 3.0 dB + 噪声升高 3.31 dB = 6.31 dB。',
            wrong: '不可遗漏雨致噪声温升项：ΔT = 275×(1−10⁻⁰·³) = 137.2 K，10 log₁₀((120+137.2)/120) = 3.31 dB，再加 3 dB 衰减。',
          },
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{可用度}=1-p\\quad\\Longleftrightarrow\\quad M_{\\text{雨}}(p)\\le\\text{链路余量}',
        narration:
          '可用度设计，就是在超越概率曲线上找一个点：余量够付到哪个 p，一年里就有 p 那么多时间会断。',
        sandboxPreset: { sandbox: 'S6', targetAvail: 99.9 },
        sandboxActionLabel: '跳转到 S6：99.9% 可用度设计',
      },
    ],
  },
};

// ============================================================
// Misconceptions M1–M9 (Spec §10.6; live kernel binding for gas)
// ============================================================
const LIVE_O2_60_DB_KM = specificGas(60, 1013.25, 288.15, 7.5).total;

export const CH10_MISCONCEPTIONS: Record<'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9', MisconceptionItem> = {
  M1: {
    id: 'M1',
    myth: '“k_e = 4/3 是大气的固有性质。”',
    truth:
      '它只是 dN/dh = −39 N/km 这一标准梯度的换算。梯度 +40 时 k_e = 0.80；−157 时无穷大；更陡时射线被陷获成波导。',
    question: '在 S1 里拖动梯度滑块：k_e 等于 4/3 的那一刻，折射率梯度读数是多少？',
    targetSandbox: 'S1',
    preset: { preset: 'linear', gradient: -39 },
    actionLabel: '在 S1 拖动梯度验证 k_e',
  },
  M2: {
    id: 'M2',
    myth: '“晴天的空气对微波没有损耗。”',
    truth: `气体吸收始终存在，且在吸收峰处很大（海平面 60 GHz 实时计算值 ${LIVE_O2_60_DB_KM.toFixed(1)} dB/km）；低仰角斜路径还会按 1/sin θ_e 成倍放大。`,
    question: '天上一滴雨都没有，把 S2 游标移到 60 GHz，读数是零吗？',
    targetSandbox: 'S2',
    preset: { freqGhz: 60, rainRate: 0, altitudeKm: 0, mode: 'specific' },
    actionLabel: '在 S2 看晴空 60 GHz 吸收',
  },
  M3: {
    id: 'M3',
    myth: '“60 GHz 传不远是因为水汽。”',
    truth:
      '60 GHz 是氧气吸收带（永久磁偶极跃迁）；水汽的峰在 22.2 和 183.3 GHz。把水汽密度调到 0，60 GHz 的高原几乎基本保持不变。',
    question: '把 S2 的水汽密度拉到 0 g/m³：哪座峰塌了？哪座峰没动？',
    targetSandbox: 'S2',
    preset: { freqGhz: 60, rhoGm3: 0, altitudeKm: 0, zoom60: false },
    actionLabel: '在 S2 清零水汽做对照',
  },
  M4: {
    id: 'M4',
    myth: '“吸收峰附近的频段没有用。”',
    truth:
      '传不远恰恰是工程优势：室内/短距超高速（WiGig）、密集频率复用、天然抗窃听；在大气层外的星间链路使用 60 GHz 则完全免受地面干扰。',
    question: '如果你不想让信号传到隔壁大楼造成同频干扰，该选大气窗口还是吸收峰？',
    targetSandbox: 'S2',
    preset: { freqGhz: 60, mode: 'horizontal', pathKm: 1, altitudeKm: 0 },
    actionLabel: '在 S2 查看 60 GHz 1 km 隔离度',
  },
  M5: {
    id: 'M5',
    myth: '“雨衰 = 雨衰率 × 路径长度。”',
    truth:
      '强降雨呈胞状分布，有效路径明显短于几何路径：12 GHz 贯穿算例中几何路径 7.56 km → 有效路径仅 4.33 km，朴素估计 16.6 dB，逐步法仅 9.49 dB。',
    question: '在 S3 里并排看“朴素估计 γ_R·L_s”与“P.618 A_0.01”：两个数差了多少？',
    targetSandbox: 'S3',
    preset: { fGhz: 12, r001: 50, elDeg: 40, pol: 'C', p: 0.01 },
    actionLabel: '在 S3 对比朴素估计与有效路径',
  },
  M6: {
    id: 'M6',
    myth: '“雨只是让信号变弱。”',
    truth:
      '下行链路还存在第二项劣化：雨区以约 275 K 的等效介质温度向天线辐射热噪声。3 dB 雨衰让晴空 120 K 系统噪声迅速升至 257 K，G/T 再掉 3.31 dB，合计损失 6.31 dB。',
    question: '在 S6 里对比“仅衰减”与“衰减 + 噪声”两条曲线：同样 3.3 dB 余量，可用度从 99.9% 掉到多少？',
    targetSandbox: 'S6',
    preset: { direction: 'downlink', availableMarginDb: 3.26, targetAvail: 99.9 },
    actionLabel: '在 S6 查看漏算噪声的后果',
  },
  M7: {
    id: 'M7',
    myth: '“圆极化不受雨的影响。”',
    truth:
      '圆极化（与 45° 线极化）恰恰是雨致去极化最严重的情形：ΔA = 1 dB、Δφ = 5° 时 XPD 仅 22.83 dB，而与主轴成 10° 的线极化高达 32.61 dB。',
    question: '在 S4 里切换圆极化与 τ = 0° 线极化：哪一个的出射极化椭圆发生了变形？',
    targetSandbox: 'S4',
    preset: { dADb: 1, dPhiDeg: 5, pol: 'rhcp' },
    actionLabel: '在 S4 对比圆极化与线极化 XPD',
  },
  M8: {
    id: 'M8',
    myth: '“低轨卫星离得近，链路预算轻松而且固定。”',
    truth:
      '一圈过顶内 C/N 剧烈摆动 10.8 dB（斜距增损 6.2 + 平板扫描损失 4.5 + 大气路径放大），多普勒 ±253 kHz 且快速滑移，单星可用时间仅 4–5 分钟。',
    question: '在 S5 播放一次过顶：头顶 90° 与 25° 仰角的 C/N 差多少？哪一项贡献最大？',
    targetSandbox: 'S5',
    preset: { hKm: 550, maxElDeg: 90, minElDeg: 25, terminalType: 'flat_array', rainMode: 'none', play: true },
    actionLabel: '在 S5 播放 LEO 过顶动态预算',
  },
  M9: {
    id: 'M9',
    myth: '“99.99% 比 99.9% 只高了 0.09%，差不多。”',
    truth:
      '全年中断时间差整整 10 倍（8.77 小时 → 52.6 分钟），Ku 下行所需总雨衰余量从 6.70 dB 涨到 14.31 dB（需额外增加 7.6 dB 余量）；Ka 20 GHz 更从 14.74 dB 大幅增至 31.06 dB。',
    question: '在 S6 把目标可用度从 99.9% 切到 99.99%：多付的 7.6 dB 换成天线口径面积要增大几倍？',
    targetSandbox: 'S6',
    preset: { fGhz: 12, targetAvail: 99.99, direction: 'downlink' },
    actionLabel: '在 S6 比较三个九与四个九代价',
  },
};

// ============================================================
// 6 Preset What-If Buttons (Spec §10.6)
// ============================================================
export const CH10_WHATIFS: WhatIfItem[] = [
  {
    id: 'wi10-1',
    question: '如果空气又湿又热？',
    phenomenon: '30 ℃、水汽压 30 hPa 时，折射率 N 从 318.7 跃升到 380.3，其中湿项从 45.8 大幅增至 121.8！',
    why: '水分子的永久电偶极矩让湿项按 3.73×10⁵ e/T² 变化，水汽压的小幅上升远超气压变化的影响。',
    tradeoff: '海面高温高湿环境常产生陡峭的垂直湿度梯度，极易催生蒸发波导。',
    targetSandbox: 'S1',
    preset: { P: 1010, T_c: 30, e: 30 },
  },
  {
    id: 'wi10-2',
    question: '如果海面上有蒸发波导？',
    phenomenon: '20 m 厚、ΔM = 10 的蒸发波导把仰角小于 0.26° 的 10 GHz 射线有效陷获于海面，射程远超第 9 章视距！',
    why: '海面蒸发使湿度在几十米内骤降，dN/dh < −157 N/km，M 曲线向左折回形成“势阱”。',
    tradeoff: '海上雷达获得超视距探测，但波导顶上方出现“无线电空洞”，且沿海低频微波易受远方同频串扰。',
    targetSandbox: 'S1',
    preset: { preset: 'evaporation_duct', plotMode: 'M', freqGhz: 10 },
  },
  {
    id: 'wi10-3',
    question: '如果飞到 20 km 高空？',
    phenomenon: '海平面 60 GHz 连续的氧气吸收高原瞬间裂开成 20 余条针状细峰，峰与峰之间露出低衰减窄缝！',
    why: '20 km 高度气压仅海平面的约 5%，分子碰撞大幅减少，压力展宽 Δf 缩窄约 20 倍。',
    tradeoff: '高空无人机或临近空间平台在 60 GHz 的衰减结构与地面截然不同，频谱规划必须按气压重算。',
    targetSandbox: 'S2',
    preset: { altitudeKm: 20, zoom60: true, freqGhz: 60 },
  },
  {
    id: 'wi10-4',
    question: '如果换成 Ka 频段？',
    phenomenon: '同样 40° 仰角、R_0.01 = 50 mm/h：20 GHz 下行 A_0.01 飙到 25.9 dB（含噪声 31.1 dB），30 GHz 上行高达 50.4 dB！',
    why: '波长缩短到 1 cm 级，与雨滴直径（1–5 mm）相当，吸收与米氏散射急剧增强。',
    tradeoff: 'Ka 频段带宽宽、口径小，但 99.99% 可用度不能仅靠提升发射功率补偿，必须上 ACM 或站点分集。',
    targetSandbox: 'S3',
    preset: { fGhz: 20, r001: 50, elDeg: 40, pol: 'C', p: 0.01 },
  },
  {
    id: 'wi10-5',
    question: '如果卫星只从 40° 高的地方掠过？',
    phenomenon: '可见时长从过顶的 269 s 缩到 214 s，最近斜距也从 550 km 增至 812 km，天顶峰值 C/N 消失。',
    why: '非过顶轨道最小地心角 β > 0，仰角永远达不到 90°，自由空间损耗与平板扫描损失基线全面抬升。',
    tradeoff: '低轨星座必须按多颗卫星的统计仰角分布设计，而不能只看“正头顶”的乐观峰值。',
    targetSandbox: 'S5',
    preset: { hKm: 550, maxElDeg: 40, minElDeg: 25 },
  },
  {
    id: 'wi10-6',
    question: '如果要四个九？',
    phenomenon: '从 99.9% 升到 99.99%，全年中断从 8.77 小时压到 52.6 分钟，但 Ku 下行总雨衰余量从 6.7 dB 大幅增至 14.3 dB！',
    why: '超越概率曲线在极小 p 处陡峭抬升：为了买最后那 0.09% 的极端暴雨核心，发射功率或天线面积要翻近 6 倍。',
    tradeoff: '工程上通常用 ACM 降速不断线或两站分集替代昂贵的纯功率余量。',
    targetSandbox: 'S6',
    preset: { fGhz: 12, targetAvail: 99.99, direction: 'downlink' },
  },
];

// ============================================================
// Micro-Checks MC-1 ~ MC-16 (Spec §11.1)
// ============================================================
export const CH10_MICROCHECKS: MicroCheckSpec[] = [
  // §10.1 (MC-1 ~ MC-5)
  {
    id: 'MC-1',
    section: '10.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '湿热天气里折射率 N 明显升高（例如 319 → 380），主要来自公式中的哪一项？',
    options: [
      'A. 干项 77.6 P/T',
      'B. 湿项 3.73×10⁵ e/T²',
      'C. 地球半径修正项 157 h',
      'D. 干项和湿项各占一半',
    ],
    answer: 'B',
    feedback: {
      A: '升温反而使干项略微下降（1/T 减小），干项不是升高的主因。',
      B: '正确！水分子永久电偶极矩带来极大的湿项系数，水汽压从 10.2 升到 30 hPa 使湿项从 45.8 迅速升至 121.8。',
      C: '157 h 是修正折射率 M 的高度项，不是地面 N 的组成部分。',
      D: '夏季高温下干项反而下降，几乎全部增量都来自湿项。',
    },
    explanation: 'N = 77.6 P/T + 3.73×10⁵ e/T²。湿热天气中 e 显著增大，湿项主导折射率上升。',
  },
  {
    id: 'MC-2',
    section: '10.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '当近地面折射率梯度 dN/dh = −79 N/km 时，等效地球半径因子 k_e 等于多少？',
    answer: 2.0,
    tolerance: 0.05,
    unit: '',
    misconceptionId: 'M1',
    explanation:
      'k_e = 1 / (1 + 6371 × (−79) × 10⁻⁶) = 1 / (1 − 0.5033) ≈ 2.01（约 2.0）。这正处于正常折射与超折射的分界线上。',
  },
  {
    id: 'MC-3',
    section: '10.1',
    lo: 'LO1',
    kind: 'pair',
    prompt: '把下列折射率梯度 dN/dh (N/km) 与对应的折射类型一一配对：',
    pairItems: [
      { left: '+40 N/km', right: '次折射（射线上翘，k_e = 0.80）' },
      { left: '−39 N/km', right: '标准折射（k_e ≈ 4/3）' },
      { left: '−100 N/km', right: '超折射（视距延长，k_e = 2.76）' },
      { left: '−200 N/km', right: '陷获（大气波导，dM/dh < 0）' },
    ],
    explanation: '梯度以 0、−79、−157 N/km 为界依次划分为次折射、正常折射、超折射与陷获。',
  },
  {
    id: 'MC-4',
    section: '10.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '判断大气中是否存在波导层，最直观的图形判据是？',
    options: [
      'A. N–高度剖面中 N 为正值',
      'B. M–高度剖面中出现 M 随高度减小的层（曲线向左折回）',
      'C. N–高度剖面呈线性下降',
      'D. 温度随高度单调下降',
    ],
    answer: 'B',
    feedback: {
      A: '空气折射率 N 永远为正（约 200–400），不能判别波导。',
      B: '正确！修正折射率 M = N + 157 h 把地球曲率折算进去，dM/dh < 0 等价于 dN/dh < −157 N/km，图形上就是 M 曲线向左折回。',
      C: '只有斜率陡过 −157 N/km 才形成波导，普通线性下降（如 −39 N/km）只是正常折射。',
      D: '逆温层（温度随高度上升）或湿度骤降才容易形成波导。',
    },
    explanation: '在 M–h 图中，dM/dh < 0（曲线向左弯折）一目了然地标出了大气波导层。',
  },
  {
    id: 'MC-5',
    section: '10.1',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '一个 20 m 厚、ΔM = 10 的海面蒸发波导，对 300 MHz（波长 1 m）的无线电信号会产生什么效果？',
    options: [
      'A. 完美陷获并超视距传播数百千米',
      'B. 关不住——信号波长超过该波导的截止波长（约 0.16 m），能量迅速泄漏',
      'C. 将信号完全吸收转化为热能',
      'D. 只陷获垂直极化，不陷获水平极化',
    ],
    answer: 'B',
    feedback: {
      A: '20 m 波导经验截止波长 λ_max ≈ 2.5×20×√(10⁻⁵) ≈ 0.158 m（约 1.9 GHz），300 MHz 波长 1 m 远超截止波长。',
      B: '正确！就像波导管太细传不过长波，20 m 蒸发波导主要影响微波（S/C/X 频段以上），对 VHF/UHF 关不住。',
      C: '波导是折射陷获现象，不涉及分子吸收。',
      D: '截止波长由波导厚度与 ΔM 决定，300 MHz 两种极化都无法被有效陷获。',
    },
    explanation: '经验截止公式 λ_max ≈ 2.5 d √(ΔM×10⁻⁶) 给出 0.158 m（f_min ≈ 1.9 GHz），300 MHz 信号无法被 20 m 蒸发波导陷获。',
  },

  // §10.2 (MC-6 ~ MC-8)
  {
    id: 'MC-6',
    section: '10.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '晴空下，星地链路的仰角从 90°（正天顶）降到 30°，大气气体总衰减大约变为天顶值的多少倍？',
    options: [
      'A. 始终为 0 dB',
      'B. 约 1.41 倍',
      'C. 约 2 倍（1 / sin 30°）',
      'D. 约 4 倍',
    ],
    answer: 'C',
    misconceptionId: 'M2',
    feedback: {
      A: '晴空气体吸收绝不是零，且随仰角降低显著增长。',
      B: '1.41 倍对应 45° 仰角（1/sin 45°）。',
      C: '正确！平分层近似下斜路径长度按 1/sin θ_e 放大，sin 30° = 0.5，故气体衰减约翻倍。',
      D: '4 倍大约对应 14.5° 仰角。',
    },
    explanation: '根据 ITU-R P.676 等效高度法，A_gas(θ_e) = A_zenith / sin θ_e，θ_e = 30° 时恰好为天顶值的 2 倍。',
  },
  {
    id: 'MC-7',
    section: '10.2',
    lo: 'LO3',
    kind: 'pair',
    prompt: '把 1–300 GHz 内的四个标志性吸收峰与产生它们的分子配对：',
    pairItems: [
      { left: '22.235 GHz（弱峰）', right: '水汽 H₂O（电偶极跃迁）' },
      { left: '60 GHz（50–70 GHz 吸收带）', right: '氧气 O₂（磁偶极谱线簇）' },
      { left: '118.75 GHz（孤立峰）', right: '氧气 O₂（磁偶极单线）' },
      { left: '183.31 GHz（强峰）', right: '水汽 H₂O（强电偶极跃迁）' },
    ],
    misconceptionId: 'M3',
    explanation: '主要吸收谱线位置：水汽位于 22.235 GHz 与 183.31 GHz（电偶极跃迁），氧气位于 60 GHz 吸收带与 118.75 GHz（磁偶极跃迁）。',
  },
  {
    id: 'MC-8',
    section: '10.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '从海平面升到 20 km 高空，60 GHz 附近的氧气吸收高原分裂成几十条细尖谱线的物理原因是？',
    options: [
      'A. 高空没有水汽',
      'B. 气压大幅降低，分子碰撞变少，压力展宽 Δf 缩窄',
      'C. 太阳紫外线把氧气全部变成了臭氧',
      'D. 地球磁场在高空完全消失',
    ],
    answer: 'B',
    feedback: {
      A: '60 GHz 吸收带本身是氧气而非水汽引起的。',
      B: '正确！线宽 Δf ∝ P。海平面高气压把相邻氧谱线“抹宽”连成高原；20 km 气压仅 55 hPa，每条谱线缩窄约 20 倍而各自显现。',
      C: '20 km 处氧气仍是主要成分，且臭氧谱线与 60 GHz 氧簇不同。',
      D: '地磁场在 20 km 几乎未减弱，且塞曼分裂仅在 50 km 以上才起主导。',
    },
    explanation: '压力展宽正比于总气压 P。海拔越高，碰撞频率越低，谱线 Q 值越高、线宽越窄。',
  },

  // §10.3 (MC-9 ~ MC-13)
  {
    id: 'MC-9',
    section: '10.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '同样一场 50 mm/h 的暴雨（水平极化），30 GHz 与 6 GHz 的雨衰率 γ_R 大约相差多少？',
    options: [
      'A. 几乎相等',
      'B. 约 2 倍',
      'C. 约 5 倍',
      'D. 数十倍（0.36 dB/km 对 9.82 dB/km，约 27 倍）',
    ],
    answer: 'D',
    feedback: {
      A: '频率过 10 GHz 后，波长接近雨滴尺寸，雨衰率剧烈攀升。',
      B: '差距远不止 2 倍。',
      C: '差距远不止 5 倍。',
      D: '正确！按 ITU-R P.838-3，50 mm/h 水平极化下 6 GHz 仅 0.355 dB/km，而 30 GHz 高达 9.82 dB/km（约 28 倍）。',
    },
    explanation: '6 GHz（C 频段）几乎不怕雨，30 GHz（Ka 频段）则是暴雨重灾区，雨衰率高出近 28 倍。',
  },
  {
    id: 'MC-10',
    section: '10.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '在 ITU-R P.618 斜路径雨衰计算中，为什么有效路径长度 L_E 明显短于雨区几何斜路径 L_s？',
    options: [
      'A. 电磁波在雨区里折射缩短了距离',
      'B. 强降雨呈胞状分布、空间不均匀，暴雨核心不会铺满整条斜路径',
      'C. 高空雨滴全变成了水蒸气',
      'D. 天线增益抵消了一半路径',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    feedback: {
      A: '折射对几千米斜路径的几何长度改变微乎其微。',
      B: '正确！强对流雨胞直径通常只有几千米，路径越长平均雨强越低于点雨强 R_0.01，需经水平缩减 r_0.01 与垂直调整 v_0.01 折算。',
      C: '零度层高度 h_R 已经把液态雨区的顶高截断出来了。',
      D: '天线增益与雨区有效路径长度无关。',
    },
    explanation: '贯穿算例中 L_s = 7.56 km，经 P.618 水平与垂直调整后 L_E = 4.33 km，避免朴素乘积高估 75%。',
  },
  {
    id: 'MC-11',
    section: '10.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '10–100 GHz 频段暴雨中，水平极化与垂直极化哪一种雨衰更大？为什么？',
    options: [
      'A. 水平极化更大——下落的大雨滴被空气阻力压扁，长轴接近水平',
      'B. 垂直极化更大——雨滴下落被拉成细长泪滴状',
      'C. 两者严格相等——雨滴是完美球体',
      'D. 取决于发射功率大小',
    ],
    answer: 'A',
    feedback: {
      A: '正确！下落大雨滴底部被气流托平呈扁椭球，水平电场沿长轴激励出更强的偶极矩，12 GHz 50 mm/h 下水平 2.44 vs 垂直 1.98 dB/km。',
      B: '漫画里的泪滴形是错觉，真实大雨滴是“汉堡包”一样的扁椭球。',
      C: '只有极小雾滴近似球体；毫米级雨滴明显扁平。',
      D: '雨衰是线性介质传播效应，与发射功率无关。',
    },
    explanation: '下落雨滴呈扁椭球，长轴近水平，因此 10–100 GHz 频段水平极化衰减始终大于垂直极化。',
  },
  {
    id: 'MC-12',
    section: '10.3',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '穿过同一片扁雨滴组成的雨区，下列哪种入射极化的交叉极化鉴别度（XPD）最差？',
    options: [
      'A. 严格沿主轴的水平极化（τ = 0°）',
      'B. 与主轴夹角 10° 的线极化',
      'C. 圆极化（以及 τ = 45° 的线极化）',
      'D. 严格沿主轴的垂直极化（τ = 90°）',
    ],
    answer: 'C',
    misconceptionId: 'M7',
    feedback: {
      A: '理想零倾角下正交分量为零，XPD 最好。',
      B: 'τ = 10° 时 XPD 仍比圆极化好近 10 dB（如 32.6 dB 对 22.8 dB）。',
      C: '正确！圆极化与 45° 线极化在两主轴上等幅分解，对差分衰减和差分相移最敏感，XPD 最低。',
      D: '理想 90° 倾角下正交分量为零，XPD 最好。',
    },
    explanation: '圆极化与 τ = 45° 线极化具有完全相同的最差 XPD（见 D5-s4）。',
  },
  {
    id: 'MC-13',
    section: '10.3',
    lo: 'LO5',
    kind: 'numeric',
    prompt: '雨衰 A = 3 dB，雨区介质等效温度 T_m = 275 K，则雨致天线噪声温升 ΔT 约是多少 K？',
    answer: 137.2,
    tolerance: 3.0,
    unit: 'K',
    misconceptionId: 'M6',
    explanation: 'ΔT = T_m (1 − 10^{−A/10}) = 275 × (1 − 10^{−0.3}) ≈ 137.2 K。若晴空 T_sys = 120 K，总噪声升至 257.2 K（+3.31 dB）。',
  },

  // §10.4 (MC-14 ~ MC-16)
  {
    id: 'MC-14',
    section: '10.4',
    lo: 'LO6',
    kind: 'numeric',
    prompt: '轨道高度 H = 550 km 的低轨卫星，在 25° 仰角处的斜距 d_s 约为轨道高度的多少倍？（保留两位小数）',
    answer: 2.04,
    tolerance: 0.05,
    unit: '倍',
    misconceptionId: 'M8',
    explanation: 'd_s(25°) = 1123.3 km，1123.3 / 550 = 2.042 倍。仅斜距拉长一项就让自由空间损耗多出 6.20 dB！',
  },
  {
    id: 'MC-15',
    section: '10.4',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '低轨卫星从正头顶（90° 仰角）飞过的那一瞬间，多普勒频移 f_D 与其变化率 |df_D/dt| 分别处于什么状态？',
    options: [
      'A. 频移最大，变化率为零',
      'B. 频移为零，变化率最大',
      'C. 两者同时为零',
      'D. 两者同时最大',
    ],
    answer: 'B',
    feedback: {
      A: '恰好说反了：低仰角时频移最大、变化率较小。',
      B: '正确！头顶瞬间斜距取极小值（d(d_s)/dt = 0），故 f_D = 0；但速度方向正快速由靠近转为远离，变化率达峰值（550 km、12 GHz 处 3.86 kHz/s）。',
      C: '接收机锁相环最考验动态跟踪能力的位置正是过顶瞬间，变化率绝非零。',
      D: '频移按 cos θ_e 变化，在 90° 处严格过零。',
    },
    explanation: '过顶瞬间径向速度过零（f_D = 0），但径向加速度最大，导致多普勒变化率 |df_D/dt| 达到整圈峰值。',
  },
  {
    id: 'MC-16',
    section: '10.4',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '通信系统标称可用度 99.99%（“四个九”），对应全年允许中断时间大约是多少分钟？（按 365.25 天计）',
    answer: 52.6,
    tolerance: 1.0,
    unit: 'min',
    misconceptionId: 'M9',
    explanation: 'p = 0.01% = 10⁻⁴，全年 365.25 × 24 × 60 = 525 960 min，乘以 10⁻⁴ 恰好是 52.6 分钟。',
  },
];

// ============================================================
// SRS Flashcards SRS-01 ~ SRS-10 (Spec §11.2)
// ============================================================
export interface Ch10SrsCard {
  id: string;
  conceptId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH10_SRS_CARDS: Ch10SrsCard[] = [
  {
    id: 'SRS-01',
    conceptId: 'c.refractivity',
    front: '对流层折射率 N 的公式与地面典型值？',
    back: 'N = 77.6 P/T + 3.73×10⁵ e/T²（P, e 为 hPa，T 为 K）；海平面标准条件约 319，湿热夏季可达 380–400。',
  },
  {
    id: 'SRS-02',
    conceptId: 'c.gradient',
    front: '等效地球半径因子 k_e 与折射率梯度 dN/dh 的换算关系？',
    back: 'k_e = 1 / (1 + a·dN/dh·10⁻⁶)。−39 N/km → 4/3；−79 → 2.0；−157 → ∞（等效平地）；+40 → 0.80。',
  },
  {
    id: 'SRS-03',
    conceptId: 'c.duct',
    front: '大气波导的判定条件与陷获临界角公式？',
    back: 'dM/dh < 0（⇔ dN/dh < −157 N/km）；陷获临界角 θ_c = √(2ΔM×10⁻⁶)，典型值仅零点几度（ΔM=10 → 0.26°）。',
  },
  {
    id: 'SRS-04',
    conceptId: 'c.gas',
    front: '1–300 GHz 内四个主要气体吸收峰及其对应分子？',
    back: '22.235 GHz（水汽弱峰）、60 GHz 吸收带（氧气）、118.75 GHz（氧气单线）、183.31 GHz（水汽强峰）。',
    contrastPair: ['水汽 H₂O：永久电偶极跃迁', '氧气 O₂：永久磁偶极跃迁'],
  },
  {
    id: 'SRS-05',
    conceptId: 'c.lineshape',
    front: '压力展宽（Δf ∝ P）带来什么直观谱形变化？',
    back: '气压越高分子碰撞越密、线宽越宽。海平面 60 GHz 氧线重叠成连续高原；20 km 高空压力降到 5%，裂成 20 余条细尖谱线。',
  },
  {
    id: 'SRS-06',
    conceptId: 'c.rainspecific',
    front: '雨衰率幂律公式与频率、极化趋势？',
    back: 'γ_R = k_R R^{α_R} (dB/km)。10 GHz 以上随频率急剧增大；因下落雨滴呈扁椭球，水平极化衰减大于垂直极化。',
  },
  {
    id: 'SRS-07',
    conceptId: 'c.effpath',
    front: '为什么斜路径雨衰 A ≠ γ_R · L_s？',
    back: '强降雨呈胞状分布（直径仅数千米），不会铺满整条斜路径，必须按 P.618 折算为有效路径 L_E < L_s（如 7.56 → 4.33 km）。',
  },
  {
    id: 'SRS-08',
    conceptId: 'c.rainnoise',
    front: '下行链路中降雨造成载噪比劣化的两项物理贡献是什么？',
    back: '第一项：路径信号衰减 A；第二项：雨区热辐射引入的天线噪声温升 ΔT = T_m(1−10^{−A/10})。晴空 120 K 系统遇 3 dB 雨衰共损失 6.31 dB。',
  },
  {
    id: 'SRS-09',
    conceptId: 'c.satgeom',
    front: '圆轨道卫星的斜距 d_s 与过顶多普勒频移 f_D？',
    back: 'd_s = √((a+H)² − a²cos²θ_e) − a sin θ_e；f_D = ±(f/c)v(a/(a+H))cos θ_e。头顶频移为零但变化率最大。',
  },
  {
    id: 'SRS-10',
    conceptId: 'c.availability',
    front: '三个常见超越概率 p 对应的全年中断时间？',
    back: 'p = 1%（99%）≈ 87.7 小时；p = 0.1%（99.9%）≈ 8.77 小时（526 分钟）；p = 0.01%（99.99%）≈ 52.6 分钟。',
  },
];

// ============================================================
// Approximation Ledger A1–A7 (Spec §7.7)
// ============================================================
export const CH10_APPROX_LEDGER = [
  {
    id: 'A1',
    source: 'D1-s3',
    drop: '真实大气的逐日变化（逆温层、湿度突变）',
    condition: '长期平均的参考大气',
    meter: 'S1 剖面编辑器叠加“参考大气”虚线',
  },
  {
    id: 'A2',
    source: 'D2-s2',
    drop: '射线仰角的高阶项',
    condition: '仰角 ≲ 几度',
    meter: 'S1 精确球面分层斯涅尔定律与抛物线近似核验',
  },
  {
    id: 'A3',
    source: 'D2-s5',
    drop: '模式理论精确截止与泄漏损耗',
    condition: '量级估计（截止并不陡峭）',
    meter: 'S1 截止读数加“经验式”角标',
  },
  {
    id: 'A4',
    source: 'D3-s6',
    drop: '大气分层的逐层积分与地球曲率',
    condition: 'θ_e ≳ 5°；等效高度由 P.676 给出',
    meter: 'S2 “逐层积分”核验开关',
  },
  {
    id: 'A5',
    source: 'D4-s4',
    drop: '雨胞的真实三维空间结构',
    condition: '统计意义上成立（ITU-R P.618 逐步法）',
    meter: 'S3 步骤条逐项显示 r_0.01 与 v_0.01',
  },
  {
    id: 'A6',
    source: 'D5-s5',
    drop: '复差分量 Δ 的二阶项与雨滴倾角分布',
    condition: '|Δ| ≲ 0.5',
    meter: 'S4 精确式 vs 近似式核验卡',
  },
  {
    id: 'A7',
    source: 'D6-s3',
    drop: '地球自转、轨道倾角、非过顶侧向分量',
    condition: '圆轨道、非旋转地球',
    meter: 'S5 角标“简化轨道模型”（典型自转修正 ±5%）',
  },
] as const;

// ============================================================
// Knowledge Graph (32 Nodes, 34 Edges — Verbatim Spec §6.1–6.2)
// ============================================================
export interface Ch10KgNode {
  id: string;
  label: string;
  type: 'external' | 'theorem' | 'concept' | 'method' | 'engineering' | 'application';
  lane: Ch10LaneId;
  section?: string;
  derivation?: string;
  sandbox?: string;
  ref?: string;
  col: number;
  row: number;
}

export interface Ch10KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'analogy' | 'applies' | 'tradeoff' | 'forward';
  note?: string;
}

export const CH10_KG_NODES: Ch10KgNode[] = [
  // External prerequisites (6)
  { id: 'ext.ch09.ke', label: '等效地球半径因子', type: 'external', ref: 'ch09.c.ke', lane: 'refract', col: 0, row: 0 },
  { id: 'ext.ch03.plf', label: '极化失配', type: 'external', ref: 'ch03.c.plf', lane: 'absorb', col: 2, row: 0 },
  { id: 'ext.ch03.noise', label: '天线噪声温度与 G/T', type: 'external', ref: 'ch03.c.noise', lane: 'absorb', col: 3, row: 0 },
  { id: 'ext.ch09.fspl', label: '自由空间损耗', type: 'external', ref: 'ch09.c.fspl', lane: 'satlink', col: 4, row: 0 },
  { id: 'ext.ch03.friis', label: '链路预算', type: 'external', ref: 'ch03.c.friis', lane: 'satlink', col: 5, row: 0 },
  { id: 'ext.ch05.scan', label: '阵列扫描损失', type: 'external', ref: 'ch05.c.scan', lane: 'satlink', col: 5, row: 1 },

  // Lane 1: Refract (5)
  { id: 'c.refractivity', label: '折射率 N 与干湿项', type: 'theorem', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 1, row: 1 },
  { id: 'c.gradient', label: '折射率梯度与 k_e 的来历', type: 'concept', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 0, row: 2 },
  { id: 'c.refclass', label: '次折射 / 标准 / 超折射 / 陷获', type: 'concept', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 0, row: 3 },
  { id: 'c.modref', label: '修正折射率 M', type: 'method', section: '10.1', derivation: 'D2', sandbox: 'S1', lane: 'refract', col: 1, row: 3 },
  { id: 'c.duct', label: '大气波导：陷获角与截止波长', type: 'theorem', section: '10.1', derivation: 'D2', sandbox: 'S1', lane: 'refract', col: 1, row: 4 },

  // Lane 2: Absorb (10)
  { id: 'c.gas', label: '气体吸收谱：水汽与氧气', type: 'concept', section: '10.2', derivation: 'D3', sandbox: 'S2', lane: 'absorb', col: 2, row: 1 },
  { id: 'c.lineshape', label: '谱线线型与压力展宽', type: 'concept', section: '10.2', derivation: 'D3', sandbox: 'S2', lane: 'absorb', col: 3, row: 1 },
  { id: 'c.window', label: '大气窗口与吸收带的用途', type: 'engineering', section: '10.2', sandbox: 'S2', lane: 'absorb', col: 2, row: 2 },
  { id: 'c.slantgas', label: '斜路径气体衰减', type: 'method', section: '10.2', derivation: 'D3', sandbox: 'S2', lane: 'absorb', col: 3, row: 2 },
  { id: 'c.rainspecific', label: '雨衰率 γ_R = k_R R^α', type: 'theorem', section: '10.3', derivation: 'D4', sandbox: 'S3', lane: 'absorb', col: 2, row: 3 },
  { id: 'c.cloud', label: '云、雾、雪、冰', type: 'concept', section: '10.3', lane: 'absorb', col: 3, row: 3 },
  { id: 'c.effpath', label: '有效路径与逐步法', type: 'method', section: '10.3', derivation: 'D4', sandbox: 'S3', lane: 'absorb', col: 2, row: 4 },
  { id: 'c.xpd', label: '雨致去极化与 XPD', type: 'theorem', section: '10.3', derivation: 'D5', sandbox: 'S4', lane: 'absorb', col: 3, row: 4 },
  { id: 'c.exceedance', label: '超越概率 A_p', type: 'concept', section: '10.3', derivation: 'D4', sandbox: 'S3', lane: 'absorb', col: 2, row: 5 },
  { id: 'c.rainnoise', label: '雨致噪声温升', type: 'theorem', section: '10.3', derivation: 'D6', sandbox: 'S6', lane: 'absorb', col: 3, row: 5 },

  // Lane 3: Satlink (6)
  { id: 'c.satgeom', label: '轨道几何：斜距、仰角、过顶时间', type: 'method', section: '10.4', derivation: 'D6', sandbox: 'S5', lane: 'satlink', col: 4, row: 1 },
  { id: 'c.doppler', label: '卫星多普勒', type: 'theorem', section: '10.4', derivation: 'D6', sandbox: 'S5', lane: 'satlink', col: 4, row: 2 },
  { id: 'c.satlink', label: '星地 C/N₀ 预算（动态）', type: 'method', section: '10.4', derivation: 'D6', sandbox: 'S5', lane: 'satlink', col: 5, row: 2 },
  { id: 'c.availability', label: '可用度与雨衰余量', type: 'engineering', section: '10.4', sandbox: 'S6', lane: 'satlink', col: 4, row: 4 },
  { id: 'c.fmt', label: '对抗手段：余量 / 站点分集 / ACM', type: 'engineering', section: '10.4', sandbox: 'S6', lane: 'satlink', col: 5, row: 4 },
  { id: 'c.atmoslot', label: '链路预算的「大气与雨」项', type: 'engineering', section: '10.W', sandbox: 'S5', lane: 'satlink', col: 5, row: 5 },

  // Forward links (5)
  { id: 'fwd.ch11.iono', label: '电离层：另一种折射', type: 'application', ref: 'ch11.c.plasma', lane: 'refract', col: 0, row: 6 },
  { id: 'fwd.ch12.fading', label: '波导与多径引起的衰落', type: 'application', ref: 'ch12.c.rayleigh', lane: 'refract', col: 1, row: 6 },
  { id: 'fwd.ch12.mmwave', label: '毫米波与太赫兹信道', type: 'application', ref: 'ch12.c.mmwave', lane: 'absorb', col: 2, row: 6 },
  { id: 'fwd.ch11.faraday', label: '法拉第旋转（星地极化的另一位对手）', type: 'application', ref: 'ch11.c.faraday', lane: 'absorb', col: 3, row: 6 },
  { id: 'fwd.ch12.e2e', label: '端到端系统设计', type: 'application', ref: 'ch12.c.e2e', lane: 'satlink', col: 5, row: 6 },
];

export const CH10_KG_EDGES: Ch10KgEdge[] = [
  { from: 'ext.ch09.ke', to: 'c.gradient', type: 'prereq', note: '9.2 欠下的解释' },
  { from: 'c.refractivity', to: 'c.gradient', type: 'derives' },
  { from: 'c.gradient', to: 'c.refclass', type: 'derives' },
  { from: 'c.gradient', to: 'c.modref', type: 'derives' },
  { from: 'c.modref', to: 'c.duct', type: 'derives' },
  { from: 'c.refclass', to: 'c.duct', type: 'explains', note: '梯度陡过 −157 N/km' },
  { from: 'c.refractivity', to: 'c.gas', type: 'analogy', note: '折射率的实部与虚部' },
  { from: 'c.gas', to: 'c.lineshape', type: 'explains' },
  { from: 'c.gas', to: 'c.window', type: 'derives' },
  { from: 'c.gas', to: 'c.slantgas', type: 'derives' },
  { from: 'c.window', to: 'c.rainspecific', type: 'explains', note: '窗口里最大的敌人是雨' },
  { from: 'c.rainspecific', to: 'c.effpath', type: 'derives' },
  { from: 'c.effpath', to: 'c.exceedance', type: 'derives' },
  { from: 'c.rainspecific', to: 'c.cloud', type: 'analogy' },
  { from: 'ext.ch03.plf', to: 'c.xpd', type: 'prereq' },
  { from: 'c.rainspecific', to: 'c.xpd', type: 'explains', note: '雨滴不是球' },
  { from: 'ext.ch03.noise', to: 'c.rainnoise', type: 'prereq' },
  { from: 'c.exceedance', to: 'c.rainnoise', type: 'derives', note: '衰减多少，就辐射多少' },
  { from: 'ext.ch09.fspl', to: 'c.satgeom', type: 'prereq' },
  { from: 'c.satgeom', to: 'c.doppler', type: 'derives' },
  { from: 'ext.ch03.friis', to: 'c.satlink', type: 'prereq' },
  { from: 'ext.ch05.scan', to: 'c.satlink', type: 'applies' },
  { from: 'c.satgeom', to: 'c.satlink', type: 'derives' },
  { from: 'c.slantgas', to: 'c.satlink', type: 'applies' },
  { from: 'c.exceedance', to: 'c.availability', type: 'derives' },
  { from: 'c.rainnoise', to: 'c.availability', type: 'derives', note: '雨致噪声温升' },
  { from: 'c.availability', to: 'c.fmt', type: 'tradeoff', note: '余量 ↔ 成本' },
  { from: 'c.satlink', to: 'c.atmoslot', type: 'applies' },
  { from: 'c.availability', to: 'c.atmoslot', type: 'applies' },
  { from: 'c.refclass', to: 'fwd.ch11.iono', type: 'forward' },
  { from: 'c.xpd', to: 'fwd.ch11.faraday', type: 'forward' },
  { from: 'c.duct', to: 'fwd.ch12.fading', type: 'forward' },
  { from: 'c.window', to: 'fwd.ch12.mmwave', type: 'forward' },
  { from: 'c.atmoslot', to: 'fwd.ch12.e2e', type: 'forward' },
];

// ============================================================
// Workshop Official Cases W1–W3 (Spec §10.7.3)
// ============================================================
export interface Ch10WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  tag: string;
  brief: string;
  fGhz: number;
  pol: 'H' | 'V' | 'C';
  elDeg: number;
  latDeg: number;
  hsKm: number;
  h0Km: number;
  r001: number;
  tClearK: number;
  direction: 'downlink' | 'uplink';
  targetAvailPct: number;
  isLeo: boolean;
  orbitHKm: number;
  minElDeg: number;
  climateSource: string;
  defaultMitigation: string;
  referenceSummary: string;
}

export const CH10_WORKSHOP_CASES: Ch10WorkshopCase[] = [
  {
    id: 'W1',
    title: 'W1 · 低轨 Ku 用户终端下行',
    tag: '贯穿链路 · LEO 550 km',
    brief:
      'H = 550 km，12 GHz，EIRP = 36 dBW，平板终端 33 dBi（n = 1.2），T_晴 = 120 K，带宽 240 MHz，门限 C/N = 8 dB；要求在 3 dB 雨衰下整段可用时间内不掉线。',
    fGhz: 12,
    pol: 'C',
    elDeg: 25,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    r001: 50,
    tClearK: 120,
    direction: 'downlink',
    targetAvailPct: 99.9,
    isLeo: true,
    orbitHKm: 550,
    minElDeg: 25,
    climateSource: '本书亚热带示意预设（实际工程取 ITU-R P.837 / P.839 数字地图）',
    defaultMitigation: 'ACM 自适应降档 + 仰角门限提升至 27.6° 或终端增益加至 34.1 dBi',
    referenceSummary:
      '晴空：天顶 24.07 dB，25° 处 13.24 dB（摆幅 10.83 dB）。25° 遇 3 dB 雨跌至 6.93 dB（低于 8 dB 门限）。方案 A：终端增益增至 34.1 dBi（面积 +28%）；方案 B：最低工作仰角升至 27.6°（可用时长 269 s → 246 s）；方案 C：ACM 降档不断线。',
  },
  {
    id: 'W2',
    title: 'W2 · 地球静止卫星 Ka 关口站',
    tag: 'Ka 暴雨重灾区 · GEO',
    brief:
      '上行 30 GHz、下行 20 GHz，仰角 40°，亚热带（R_0.01 = 50 mm/h 示意预设），目标可用度 99.99%（全年中断 ≤ 52.6 min）。',
    fGhz: 20,
    pol: 'C',
    elDeg: 40,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    r001: 50,
    tClearK: 120,
    direction: 'downlink',
    targetAvailPct: 99.99,
    isLeo: false,
    orbitHKm: 35786,
    minElDeg: 40,
    climateSource: '本书亚热带示意预设（实际工程取 ITU-R P.837 / P.839）',
    defaultMitigation: '上行功率控制 (ULPC ~15 dB) + 两站站点分集（相距 25–40 km）+ ACM',
    referenceSummary:
      '下行 20 GHz：A_0.01 = 25.89 dB，含噪声温升总恶化 31.06 dB；上行 30 GHz：A_0.01 = 50.44 dB（十万倍！）。单靠功放完全不可行，必须组合 ULPC（扛中雨）+ 站点分集（躲避暴雨核心）+ ACM（极端时刻降速保连通）。',
  },
  {
    id: 'W3',
    title: 'W3 · 80 GHz、3 km 城域回传',
    tag: 'E 频段窗口 · 地面微波',
    brief:
      'E 频段 80 GHz、距离 3 km，两端各 45 dBi 抛物面；与第 9 章 6 GHz、40 km 微波接力对比（两者自由空间损耗同为 140.05 dB）。',
    fGhz: 80,
    pol: 'H',
    elDeg: 40,
    latDeg: 31,
    hsKm: 0,
    h0Km: 4.5,
    r001: 50,
    tClearK: 290,
    direction: 'uplink',
    targetAvailPct: 99.9,
    isLeo: false,
    orbitHKm: 0,
    minElDeg: 5,
    climateSource: '本书亚热带示意预设（地面回传实际取 ITU-R P.530 + P.837）',
    defaultMitigation: '缩短单跳距离 + 6/18 GHz 低频链路热备份（混合回传）',
    referenceSummary:
      'FSPL 140.05 dB 与 6 GHz 40 km 完全相同（fd 乘积相等），第一菲涅耳半径仅 1.68 m。但 80 GHz 在 25/50 mm/h 暴雨下比衰减高达 11.6 / 18.9 dB/km，3 km 路径上界 34.7 / 56.8 dB，而 6 GHz 40 km 上界仅 14 dB——毫米波回传距离由雨而非自由空间决定。',
  },
];
