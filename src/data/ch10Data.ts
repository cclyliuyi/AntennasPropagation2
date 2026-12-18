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
// Detailed derivations, with measured quantities and model limits at each step.
// ============================================================
export const CH10_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'D8', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '从两支气象探头推到等效地球半径 4/3',
    section: '10.1',
    sandbox: 'S1',
    lo: 'LO1',
    gist: '把气象读数换成相速，再找出射线和地面谁弯得更快。最后用同一座山检查两种画法的余隙。',
    recap: [
      '折射率 n 决定当地相速。两点折射度 N 的差与高度差之比，给出这层空气的平均梯度 G。',
      '水平分层、近水平传播时，向下的射线曲率约为 −G × 10⁻⁶ km⁻¹。这里高度用 km。',
      '等效图保留地球与射线的相对曲率。标准折射取 kₑ = 4/3，改变气象剖面就要重新检验。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'v_\\mathrm{p}=\\frac{c}{n},\\qquad \\T{N}{N}=10^6(n-1)',
        narration: '在微波大气窗口，先忽略吸收，考虑同一频率的相位波前。相同时间内，折射率 n 越大，波前推进越短。',
        why: '两支探头可能只差百万分之几。用折射度 N 记录这个差别，读数 318.7 对应 n = 1.0003187。',
        sandboxPreset: { panel: 'meteo', P: 1013.25, T_c: 15, e: 10.2 },
        sandboxActionLabel: '同步 S1：海平面标准气象',
      },
      {
        id: 's2a',
        depth: 'detail',
        tex: '\\T{ch10_N_refract}{N}=77.6\\frac{\\T{ch10_P_atmo}{P}-\\T{ch10_e_vapor}{e}}{T}+72\\frac{e}{T}+3.75\\times10^5\\frac{e}{T^2}',
        narration: '先从总压 P 中扣掉水汽分压 e，得到干空气分压。气体密度随分压与绝对温度之比变化，水分子还有显著的取向极化贡献。',
        why: '这是 ITU-R P.453 的气象关系。系数来自实验，气压用 hPa，温度用 K。只知道相对湿度时，先用 e = (RH/100) eₛ(T) 换算，eₛ(T) 是饱和水汽压。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\T{N_atm}{N}\\approx 77.6\\frac{\\T{P_atm}{P}}{\\T{T_atm}{T}}+3.73\\times10^5\\frac{\\T{e_vap}{e}}{\\T{T_atm}{T}^2}}',
        narration: '合并两个 1/T 项还剩 −5.6e/T。把它与最后一项合并，常温下系数 375000 − 5.6T 近似取 373000。实验按这个简式计算。',
        why: '地面 P = 1013.25 hPa、T = 288.15 K、e = 10.2 hPa，算得 272.9 + 45.8 ≈ 318.7。这里第一项用总压，不能当作严格分离的干空气贡献。',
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
        id: 'gradient',
        depth: 'core',
        tex: '\\begin{aligned} \\T{ch10_dN_dh}{G}&=\\frac{dN}{dh}\\approx\\frac{N_2-N_1}{h_2-h_1}\\\\ &\\approx\\frac{314.475-318.694}{0.100}\\approx-42.2\\ \\mathrm{N/km} \\end{aligned}',
        narration: '把第二支探头升到 100 m，给定 1001.25 hPa、287.50 K、9.8 hPa。相对地面依次只改气压、温度、水汽压，N 分别改变约 −3.23、+0.82、−1.81。降温抵消了部分降压效果。',
        why: '上面这次降温保持 e 不变。若改成固定相对湿度，降温还会降低饱和水汽压。两种实验的控制条件不同。',
      },
      {
        id: 's3',
        depth: 'detail',
        tex: '\\begin{aligned} N(h)&=315\\,e^{-h/7.35}\\\\ \\bar \\T{ch10_dN_dh}{G}_{0\\to1}&=\\frac{N(1)-N(0)}{1\\ \\mathrm{km}}\\approx-40.1\\ \\mathrm{N/km} \\end{aligned}',
        narration: '没有探空资料时，可以先用参考指数大气查看量级。这里 h 的数值用 km 表示。',
        why: '第一千米的平均梯度和地面处的导数有差别。后者为 −315/7.35 ≈ −42.9 N/km。参考大气无法重现某天的一层逆温。',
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
        id: 'snell',
        depth: 'core',
        tex: 'n_1\\sin i_1=n_2\\sin i_2\\quad\\Rightarrow\\quad n(h)\\cos\\T{ch10_theta_e}{\\theta}=\\text{常量}',
        narration: '在很短的一段路上，把相邻两层空气的界面看成平面。斯涅尔定律的入射角 i 从竖直法线量起，仰角 θ 从固定水平线量起，故 sin i = cos θ。',
        why: '让空气层越来越薄，折线趋向光滑射线。这里先求射线本身如何转向，地表曲率下一步再算。',
      },
      {
        id: 'turn',
        depth: 'detail',
        tex: '\\begin{aligned} 0&=\\frac{d}{ds}(n\\cos\\T{ch10_theta_e}{\\theta})\\\\ &=\\frac{dn}{dh}\\frac{dh}{ds}\\cos\\T{ch10_theta_e}{\\theta}-n\\sin\\T{ch10_theta_e}{\\theta}\\frac{d\\T{ch10_theta_e}{\\theta}}{ds}\\\\ \\frac{dh}{ds}&=\\sin\\T{ch10_theta_e}{\\theta} \\end{aligned}',
        narration: '沿射线弧长 s 求导，因为曲率衡量的是每前进一小段，方向改变多少。仰角向上为正，弧长的竖直投影就是高度变化。',
        why: '在仰角非零的一段约去 sin θ，再由连续性取水平极限，这样不会在 θ = 0 时除以零。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\frac1{\\T{ch10_rho_ray}{\\rho}}\\equiv-\\frac{d\\T{ch10_theta_e}{\\theta}}{ds}=-\\frac{\\cos\\T{ch10_theta_e}{\\theta}}{n}\\frac{dn}{dh}\\approx-10^{-6}\\T{ch10_dN_dh}{G}',
        narration: '把向下转弯的曲率定义为正。仰角很小且 n 接近 1，因此 cos θ/n 近似为 1。上层 n 较小，波前上沿更快，射线向下转。',
        why: 'G = −39 N/km 时，ρ 约为 25600 km。若各层 n 一同增加相同的量，时延会改变，近水平射线曲率却几乎不变。',
        sandboxPreset: { preset: 'linear', gradient: -39 },
        sandboxActionLabel: '在 S1 看近标准梯度 −39 N/km',
      },
      {
        id: 'sag',
        depth: 'detail',
        tex: '\\T{ch10_sagitta}{b(r)}=r-\\sqrt{r^2-(D/2)^2}\\approx\\frac{D^2}{8r}',
        narration: '把两端连起来，量出圆弧中点高出弦的距离 b。对半径 r 的圆用勾股定理，再将根式有理化，分母 r + √(r² − D²/4) 近似为 2r。',
        why: '塔距 D 远小于两个曲率半径，且这段路的梯度近似恒定。连接两塔的向下弯曲射线，中点也在它自己的弦上方。',
      },
      {
        id: 'relative',
        depth: 'core',
        tex: '\\begin{aligned} \\frac{D^2}{8a_e}&=\\frac{D^2}{8a}-\\frac{D^2}{8\\T{ch10_rho_ray}{\\rho}}\\\\ \\frac1{a_e}&=\\frac1a-\\frac1{\\T{ch10_rho_ray}{\\rho}}\\approx\\frac1a+10^{-6}\\T{ch10_dN_dh}{G} \\end{aligned}',
        narration: '山顶余隙只取决于地球凸起减去射线拱高。把射线拉直，就必须让地球凸起少掉相同的高度，才能保留原来的余隙。',
        why: '沿途任意一点，把 D²/8 换成到两端距离乘积的一半，公共因子仍可消去。因此同一变换适用于整条近水平路径。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{k_e=\\frac{a_e}{a}\\approx\\frac{1}{1+a\\T{ch10_dN_dh}{G}\\,10^{-6}}}\\quad (a=6371\\ \\mathrm{km})',
        narration: '两边同乘实际地球半径 a，再取倒数。取标准近似使射线向下曲率为地球曲率的四分之一，剩下四分之三，等效半径就变为 4/3 倍。',
        why: '反解得 G = −10⁶/(4a) ≈ −39.24 N/km。用整数 −39 代入得 1.3306。临界净空验算时保留原来的 4/3，避免显示舍入改变结果。',
      },
      {
        id: 'verify',
        depth: 'detail',
        tex: '\\begin{aligned} b(a_e)&\\approx31.39-7.85=23.54\\ \\mathrm m\\\\ h_c&\\approx57-20-23.54=13.46\\ \\mathrm m \\end{aligned}',
        narration: '回到第九章的两座等高塔。40 km 链路中点，真实地球凸起 31.39 m，射线拱高 7.85 m。改用等效地球，中点净空仍为 13.46 m。',
        why: '6 GHz 时，六成第一菲涅耳半径约 13.41 m。余隙只多约 4 cm，不能据此保证全年可用。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\frac1{a_e}\\to0\\quad\\Longleftrightarrow\\quad \\T{ch10_dN_dh}{G}\\to-\\frac{10^6}{a}\\approx-157\\ \\mathrm{N/km}',
        narration: '不计折射时 G = 0，等效半径就是 a。若 G = +40，射线上翘，kₑ 约 0.80。若 G = −100，射线更向下弯，kₑ 约 2.76。',
        why: '继续调到临界附近，地球和射线几乎同样弯，等效图趋近平面。越过临界后，改看局部剖面和实际射线，不能据此推断通信距离无限远。',
        sandboxPreset: { preset: 'linear', gradient: -1e6 / 6371 },
        sandboxActionLabel: '在 S1 检验相对曲率接近零',
      },
    ],
  },

  D2: {
    id: 'D2',
    title: '有了向下弯曲的射线，何时才可能形成波导？',
    section: '10.1',
    sandbox: 'S1',
    lo: 'LO2',
    gist: '用相对地面的高度跟踪一条射线，检查它能否在离开湿层前转向。',
    recap: [
      '修正折射度 M ≈ N + 157h 把地球曲率也算进去，h 以 km 计。',
      'M 随高度下降的层里，近水平射线相对地面向下弯。能否折回还要看发射高度与方向。',
      '陷获角约为 √(2ΔM × 10⁻⁶) 弧度。能否有效导波还要另查波长、层厚和边界损耗。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{M}{M}=N+\\frac{10^6h}{a}\\approx N+157h',
        narration: '把上一条推导中的相对曲率乘 10⁶，得到 G + 10⁶/a。这恰好是 M 对高度 h 的导数。',
        why: '地球半径 a 和高度 h 都用 km。若剖面纵轴用 m，读图时每升高 1 m 只增加约 0.157 个 M 单位。',
        sandboxPreset: { plotMode: 'M', preset: 'exponential' },
        sandboxActionLabel: '在 S1 对照参考大气的 M 剖面',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\frac{d^2 h}{dx^2}\\approx \\frac1a+10^{-6}\\frac{dN}{dh}=10^{-6}\\frac{dM}{dh}',
        narration: 'x 为沿地面的距离，h 为射线离地高度。地表向下弯使 h 增大，射线向下弯使 h 减小。两项相加就得到相对地面的弯曲。',
        why: '近标准梯度下水平出发，40 km 后射线相对出发高度升高约 94 m。这里固定发射方向，使用 x²/(2aₑ)。两塔中点凸起用 D²/(8aₑ)，二者基准不同。',
        approx: {
          id: 'A2',
          drop: '射线仰角的高阶项',
          condition: '射线接近水平，仰角至多几度',
          meter: 'S1：球面分层斯涅尔定律与抛物线近似核验',
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\frac{dM}{dh}<0\\quad\\Longleftrightarrow\\quad \\T{ch10_dN_dh}{G}<-\\frac{10^6}{a}',
        narration: '即使射线相对空间向下转，也可能赶不上地表向下弯的速度。只有这一层里 M 随高度下降，射线才相对地面向下弯。',
        why: '把 S1 发射高度移到层外再看一次。图中有负梯度层，只说明存在陷获条件，不能据此判定所有射线都留在层内。',
        sandboxPreset: { preset: 'evaporation_duct', plotMode: 'M' },
        sandboxActionLabel: '在 S1 查看海面蒸发波导',
      },
      {
        id: 'slope',
        depth: 'detail',
        tex: '\\begin{aligned}\\T{ch10_theta_e}{\\theta}&\\approx\\frac{dh}{dx}\\\\\\frac{1}{2}\\frac{d\\T{ch10_theta_e}{\\theta}^2}{dx}&=\\T{ch10_theta_e}{\\theta}\\frac{d\\T{ch10_theta_e}{\\theta}}{dx}\\approx10^{-6}\\frac{dM}{dh}\\frac{dh}{dx}=10^{-6}\\frac{dM}{dx}\\end{aligned}',
        narration: '用小角度近似把相对地面的仰角 θ 写成斜率，单位是弧度。在高度方程两边同乘 dh/dx。',
        why: '这样做以后，两边同时变成沿 x 的全导数。只知道起点和终点的 M 也能计算仰角变化。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_theta_e}{\\theta}^2(h)&\\approx\\T{ch10_theta_e}{\\theta_0}^2+2[M(h)-M(h_0)]10^{-6}\\\\ \\boxed{\\T{ch10_theta_e}{\\theta}_c}&\\approx\\sqrt{2\\,\\Delta M\\,10^{-6}}\\end{aligned}',
        narration: '从发射点积到转向点，令末端仰角为零。ΔM 取发射点到上方最低 M 的可用落差。初始仰角大于临界角时，射线穿出这个单调层。',
        why: 'ΔM = 10 得 4.47 mrad，约 0.26°。发射点升高后，可用落差未必仍是整个波导的落差。还要有下边界反射或另一个转向层，才可能持续陷获。',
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
        tex: '\\T{ch10_lambda_duct}{\\lambda_{\\max}}\\approx2.5\\,d\\,\\sqrt{\\Delta M\\,10^{-6}},\\qquad f_{\\min}\\approx c/\\T{ch10_lambda_duct}{\\lambda_{\\max}}',
        narration: '几何光学忽略了波长。对表面波导，再用经验式估算能被有效约束的最长波长。d 用 m 计，此处 ΔM 取整层落差。',
        why: 'd = 20 m、ΔM = 10 给出约 0.158 m，折合 1.90 GHz。把频率调低时，几何射线仍可能转弯，截止读数却提示导波能力减弱。',
        approx: {
          id: 'A3',
          drop: '模式理论的精确截止与泄漏损耗',
          condition: '表面波导的量级估计，截止并不陡峭',
          meter: 'S1 截止读数角标“经验式”',
        },
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\T{ch10_dN_dh}{G}=-300\\ \\mathrm{N/km}\\ \\Rightarrow\\ \\frac{dM}{dh}\\approx-143\\ \\mathrm{M/km}',
        narration: '先在均匀负梯度中观察转向，再换成有上下边界的剖面。蒸发波导紧贴海面，表面波导可依赖地面反射，悬空波导的下界可以离开地面。',
        why: '比较同一发射高度，哪一层真正覆盖了天线？图中射线的条数和绘图的最远距离都不能当作接收功率或通信范围。',
        sandboxPreset: { preset: 'linear', gradient: -300 },
        sandboxActionLabel: '在 S1 试验 −300 N/km',
      },
      {
        id: 'raised',
        depth: 'detail',
        tex: '\\T{ch10_h_duct_tx}{h_\\text{发射}}\\in [h_\\text{底},h_\\text{顶}]',
        narration: '把天线移入悬空层，检查向上的小仰角射线能否折回。',
        why: '同时检查向下的一支。如果它能直接穿过下边界，上方的一次折回仍无法保证连续导波。',
        sandboxPreset: { preset: 'elevated_duct', plotMode: 'M' },
        sandboxActionLabel: '在 S1 观察悬空波导',
      },
    ],
  },

  D3: {
    id: 'D3',
    title: '频谱上的峰，怎样变成一条链路的损耗？',
    section: '10.2',
    sandbox: 'S2',
    lo: 'LO3',
    gist: '先算一公里同样的空气吸收多少，再把各高度上的局部损耗相加。',
    recap: [
      '相位的滞后给出实部，吸收使场幅随距离指数衰减。换算到功率分贝，γ = 0.1820 f N″，f 用 GHz。',
      '水汽在 22.235 和 183.31 GHz 附近有吸收峰。氧气在 60 GHz 附近有谱线簇，在 118.75 GHz 附近有单峰。',
      '水平匀质路径用 γL。星地路径要对高度变化积分，平行分层近似下才可以用天顶损耗除以 sin θₑ。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\widetilde n=1+10^{-6}(N\'-j\\T{ch10_N_double_prime}{N\'\'})',
        narration: '沿用前一节的折射度单位。取时间因子 exp(jωt)，沿 +z 传播，约定 N″ ≥ 0 表示损耗。',
        why: 'N′ 决定相位如何推进。要描述相同距离后场幅减小多少，还需要 N″。',
        sandboxPreset: { mode: 'specific', altitudeKm: 0 },
        sandboxActionLabel: '在 S2 查看海平面比衰减谱',
      },
      {
        id: 'field',
        depth: 'detail',
        tex: '\\begin{aligned} E(z)&=E_0e^{-jk_0\\widetilde n z}\\\\|E(z)|&=|E_0|e^{-k_0 N\'\'10^{-6}z}\\\\P(z)/P(0)&=e^{-2k_0 N\'\'10^{-6}z}\\end{aligned}',
        narration: '代入复折射率。由于 (−j)(−j) = −1，虚部留下负实指数。功率正比于场幅的平方，所以指数再乘 2。',
        why: '这里比较同一介质中的局部平面波，已剔除球面波的几何扩散。后面计算自由空间损耗时不会把它算两次。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\begin{aligned}\\gamma&=10\\log_{10}\\frac{P(0)}{P(1000\\ \\mathrm m)}\\\\ &=\\frac{20}{\\ln 10}\\,\\frac{2\\pi f\\,10^9}{c}\\,10^{-6}\\T{ch10_N_double_prime}{N\'\'}\\times10^3\\\\ &\\approx \\boxed{0.1820\\,f\\,\\T{ch10_N_double_prime}{N\'\'}}\\quad\\mathrm{dB/km}\\end{aligned}',
        narration: '把 1 km 的功率比换成 dB。f 的数值用 GHz，乘 10⁹ 换成 Hz，乘 10³ 是把一千米换成米。',
        why: '系数 0.1820 来自单位换算。即使 f 升高，N″ 若下降得够快，每公里的气体损耗也会下降。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{ch10_h_planck}{h_{\\mathrm P}}f_i=E_{\\mathrm{上}}-E_{\\mathrm{下}}',
        narration: '分子的转动能级是分立的。跃迁能量决定吸收线的中心频率，hₚ 是普朗克常量。',
        why: '水汽的电偶极跃迁产生 22.235 和 183.31 GHz 等谱线，氧气的磁偶极跃迁形成 60 GHz 附近的谱线簇及 118.75 GHz 的吸收峰。',
        sandboxPreset: { freqGhz: 22.235, altitudeKm: 0, zoom60: false },
        sandboxActionLabel: '在 S2 定位 22.235 GHz 水汽峰',
      },
      {
        id: 's4',
        depth: 'detail',
        tex: '\\begin{aligned}F_i(u)&=\\frac{\\Delta f_i}{u^2+\\Delta f_i^2}\\\\N\'\'&\\propto\\sum_i S_i\\frac{f}{f_i}\\left[F_i(f_i-f)+F_i(f_i+f)\\right]\\end{aligned}',
        narration: '一次碰撞会扰动分子振荡，有限的相干时间使一条线有了宽度。先用半宽 Δfᵢ 和线强 Sᵢ 描述一条，再把不同跃迁的贡献相加。',
        why: '这里写出简化的范弗莱克–韦斯科夫线型。P.676 逐线模型还包括氧气谱线干涉及连续吸收项，谱线参数须由数据确定。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\Delta f_\\text{碰撞}\\propto P\\qquad (T,\\ e/P\\ \\text{固定})',
        narration: '单位时间内的碰撞次数随分子密度增加。在温度和组分给定时，压力越高，碰撞展宽越显著。',
        why: '海平面上相邻氧气谱线重叠。升高到 20 km，气压明显降低，再沿 50–70 GHz 逐条观察。',
        sandboxPreset: { altitudeKm: 20, zoom60: true, freqGhz: 60 },
        sandboxActionLabel: '在 S2 升到 20 km 分辨氧气谱线',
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
        id: 'integral',
        depth: 'core',
        tex: '\\T{ch10_A_gas}{A_\\mathrm{gas}}=\\int_L(\\gamma_o+\\gamma_w)\\,ds\\approx\\sum_i(\\gamma_{o,i}+\\gamma_{w,i})\\Delta s_i',
        narration: '各段的线性功率比连乘，转成分贝后相加。沿水平匀质路径可直接乘距离，仰望卫星时每层气压、温度和水汽密度都在变。',
        why: '逐层计算时，先用本层的气象条件求比衰减，再乘射线在本层走过的路程。飞出稠密大气后的真空段只贡献几何扩散。',
      },
      {
        id: 'shell',
        depth: 'detail',
        tex: '\\begin{aligned} b&=(a+h_s)\\cos\\theta_e\\\\\\Delta s_i&\\approx\\frac{\\Delta h_i}{\\sqrt{1-[b/(a+h_i)]^2}}\\end{aligned}',
        narration: '若暂按直线穿过同心球壳，地心到直线的垂距 b 不变。局部仰角的余弦为 b/(a+hᵢ)，把层厚除以该仰角的正弦就得到穿越长度。',
        why: 'hₛ 为台站高度，hᵢ 为该层中点高度。S2 分层数值核验近似到 40 km，忽略射线本身的折射弯曲。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\begin{aligned}h_j&\\equiv\\frac{\\int\\gamma_j(h)\\,dh}{\\gamma_j(h_s)}\\qquad(j=o,w)\\\\A_{\\mathrm{gas}}&\\approx\\frac{\\gamma_o(h_s)h_o+\\gamma_w(h_s)h_w}{\\sin\\theta_e}\\end{aligned}',
        narration: '若各层仰角都近似等于地面仰角，就可把 1/sin θₑ 提到积分外。再用两根等效高度分别表示氧气和水汽的天顶积分。',
        why: '当某组分完全没有吸收时，直接把它的贡献记为零。30° 仰角约为天顶损耗的两倍，接近地平线时应回到分层模型。',
        approx: {
          id: 'A4',
          drop: '大气分层的逐层积分、地球曲率',
          condition: '仰角至少 5°，S2 使用等效高度近似',
          meter: 'S2 的“逐层积分”核验开关',
        },
        sandboxPreset: { mode: 'slant', elevationDeg: 30, zoom60: false },
        sandboxActionLabel: '在 S2 切换 30° 斜路径',
      },
    ],
  },

  D4: {
    id: 'D4',
    title: '从雨强到全年超越概率，哪段路径真的在下雨？',
    section: '10.3',
    sandbox: 'S3',
    lo: 'LO4',
    gist: '已知台站气候、频率、极化和仰角，逐步算出一年中被超过 p% 时间的雨衰。',
    recap: [
      'P.838 的幂律把雨强换成每公里损耗。系数由频率、传播方向和极化共同决定。',
      'P.618 先算星地几何雨程，再用雨胞分布的统计修正得到有效雨程。12 GHz 示例从 7.56 km 变为 4.33 km。',
      '衰减值必须与时间百分数、路径和气候一起解释。p = 0.01 表示 0.01%，并非 1%。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\boxed{\\gamma_R=k_R R^{\\alpha_R}}\\quad\\mathrm{dB/km}',
        narration: '先看一小段雨强相同的路径。ITU-R P.838 用幂律拟合雨滴吸收和散射的综合作用。雨强 R 用 mm/h，系数随频率和极化而变。',
        why: '取对数得 lg γᵣ = lg kᵣ + αᵣ lg R。雨强加倍，衰减率乘以 2 的 αᵣ 次方。12 GHz 水平传播的水平、垂直极化系数分别约为 (0.02386, 1.1825) 和 (0.02455, 1.1216)。',
        sandboxPreset: { fGhz: 12, r001: 50, pol: 'H' },
        sandboxActionLabel: '在 S3 试 12 GHz 水平极化及 50 mm/h',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\begin{aligned} q&=\\cos^2\\theta_e\\,\\cos 2\\T{ch10_tau_rain}{\\tau},\\qquad w=(1+q)/2\\\\k_R&=w k_H+(1-w)k_V\\\\\\alpha_R&=\\frac{w k_H\\alpha_H+(1-w)k_V\\alpha_V}{k_R}\\end{aligned}',
        narration: '倾角 τ 从水平方向量起。水平、垂直分别取 0°、90°，圆极化在这个衰减模型里等效取 45°。仰角也会改变两种分量的权重。',
        why: '检查两个极限。水平传播且 τ = 0° 时只剩水平系数，天顶时 q = 0，两种权重相同。指数按 k 加权，不能直接取算术平均。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\begin{aligned} h_R&=h_0+0.36\\ \\mathrm{km}\\\\L_s&=\\frac{h_R-h_s}{\\sin\\theta_e},\\qquad L_G=L_s\\cos\\theta_e\\end{aligned}',
        narration: '只取射线穿过液态降水区的部分。h₀ 为零度层高度，hᵣ 是经验雨顶高度。台站高度 hₛ 与二者使用同一海拔基准。',
        why: '仰角至少 5° 时用这组几何式。若台站已在雨顶以上或 R₀.₀₁ 为零，模型直接返回零雨衰。地面回传要另用地面雨程。',
        sandboxPreset: { fGhz: 12, r001: 50, pol: 'C', elDeg: 40, h0Km: 4.5, latDeg: 31, hsKm: 0, p: 0.01 },
        sandboxActionLabel: '在 S3 载入 12 GHz、40° 圆极化算例',
      },
      {
        id: 'climate',
        depth: 'detail',
        tex: '\\begin{aligned}R_{0.01}&=50\\ \\mathrm{mm/h}\\\\\\gamma_R&=0.02420\\times50^{1.1516}\\approx2.19\\ \\mathrm{dB/km}\\end{aligned}',
        narration: '取纬度 31°、海拔 0 km，零度层高 4.5 km，仰角 40°，12 GHz 圆极化。R₀.₀₁ 表示长期统计中全年有 0.01% 的时间超过的 1 分钟平均雨强。',
        why: '上一步得到 Lₛ = 7.56 km、水平投影 Lɢ = 5.79 km。若整条斜路径同时下这么大的雨，总衰减会达 16.56 dB。这个假设需要检验。',
      },
      {
        id: 'horizontal',
        depth: 'detail',
        tex: 'r_{0.01}=\\left[1+0.78\\sqrt{\\frac{L_G\\gamma_R}{f}}-0.38(1-e^{-2L_G})\\right]^{-1}',
        narration: '强降雨的水平范围有限，先在水平投影上修正。P.618 对统计资料的拟合给出 r₀.₀₁，f 用 GHz，各距离用 km。',
        why: '代入算例得到 r₀.₀₁ ≈ 0.7033。这个系数修正长度，不代表雨强变为原来的 70%。',
      },
      {
        id: 'adjust',
        depth: 'detail',
        tex: '\\begin{aligned}\\zeta &=\\arctan\\frac{h_R-h_s}{L_G r_{0.01}}\\\\L_R&=\\begin{cases}L_G r_{0.01}/\\cos\\theta_e,&\\zeta>\\theta_e\\\\L_s,&\\zeta\\le\\theta_e\\end{cases}\\end{aligned}',
        narration: '把修正后的水平距离投回斜线。如果先到雨顶，就只走到雨顶。垂直入射时直接取 Lᵣ = Lₛ。',
        why: '在本例中 ζ ≈ 50.03° 大于 40°，因此 Lᵣ ≈ 5.32 km。',
      },
      {
        id: 'vertical',
        depth: 'detail',
        tex: '\\begin{aligned}\\T{ch10_chi_rain}{\\chi}&=\\max(36-|\\T{ch10_phi_site}{\\varphi}|,0)\\\\U&=31(1-e^{-\\theta_e/(1+\\T{ch10_chi_rain}{\\chi})})\\frac{\\sqrt{L_R\\gamma_R}}{f^2}\\\\v_{0.01}&=[1+\\sqrt{\\sin\\theta_e}(U-0.45)]^{-1}\\end{aligned}',
        narration: '各高度遇到同样雨强的机会不同，再做垂直统计修正。纬度 φ 和指数中的仰角 θₑ 代入度数，三角函数也按相应角度计算。',
        why: '纬度 31° 给出 χ = 5，算得 v₀.₀₁ ≈ 0.8147。垂直调整因子依赖场景，不能预设所有修正因子都小于 1。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\T{ch10_L_E_rain}{L_E}=L_R v_{0.01},\\qquad\\boxed{A_{0.01}=\\gamma_R \\T{ch10_L_E_rain}{L_E}}',
        narration: '用有效路径表示非均匀雨区的统计衰减。它相当于用一段均匀雨区重现相同衰减，无法反推某一场雨的真实边界。',
        why: '这一组修正以气候统计为输入。若已经知道某一时刻沿途的完整降雨分布，可直接对局部比衰减沿路径积分。',
        approx: {
          id: 'A5',
          drop: '雨胞的真实空间结构',
          condition: '星地斜路径的长期统计，采用 ITU-R P.618 逐步法',
          meter: 'S3 逐步法步骤条',
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_L_E_rain}{L_E}&\\approx5.317\\times0.8147=4.33\\ \\mathrm{km}\\\\A_{0.01}&\\approx2.1898\\times4.332=9.49\\ \\mathrm{dB}\\end{aligned}',
        narration: '比较同一雨强下的两种估算。逐步法得到 9.49 dB，全路径均匀降雨得到 16.56 dB。',
        why: '相差约 7.07 dB。若把多估的损耗全部交给发射机补偿，需要的功率约为原来的 5.1 倍。',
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
        id: 'beta',
        depth: 'detail',
        tex: '\\begin{aligned} b&=0.005(36-|\\T{ch10_phi_site}{\\varphi}|)\\\\ \\T{ch10_beta_rain}{\\beta}&=\\begin{cases}0,&p\\ge1\\ \\text{或}\\ |\\T{ch10_phi_site}{\\varphi}|\\ge36^\\circ\\\\ b,&\\text{其余且}\\ \\theta_e\\ge25^\\circ\\\\ b+1.8-4.25\\sin\\theta_e,&\\text{其他}\\end{cases}\\end{aligned}',
        narration: '需要另一个超越概率时，先按纬度、仰角以及所选 p 计算修正系数。p 输入百分数的数值，0.1% 直接输入 0.1。',
        why: '本例 p = 0.1 时 β = 0.025。只改变要保证的时间比例，沿途的几何条件没有变。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\begin{aligned}m&=0.655+0.033\\ln p-0.045\\ln A_{0.01}\\\\ &\\quad-\\T{ch10_beta_rain}{\\beta}(1-p)\\sin\\theta_e\\\\A_p&=A_{0.01}(p/0.01)^{-m}\\end{aligned}',
        narration: '将 A₀.₀₁ 的分贝数值代入经验换算，适用于 0.001% 至 5% 的时间比例。取 p = 0.01 可直接回到原结果。',
        why: '同一算例中，A₀.₁ ≈ 3.26 dB，A₁ ≈ 0.74 dB。放宽允许超限的时间，就降低了需要抵抗的雨衰。',
        sandboxPreset: { p: 0.1 },
        sandboxActionLabel: '在 S3 改为超越时间 0.1%',
      },
    ],
  },

  D5: {
    id: 'D5',
    title: '两条主轴怎样把信号送进另一极化？',
    section: '10.3',
    sandbox: 'S4',
    lo: 'LO5',
    gist: '沿雨滴群的两条主轴分解电场，分别传播，再把到达场投影到接收天线的两个极化端口。',
    recap: [
      '同样衰减并且同样延迟时，两个分量的比例不变，交叉极化为零。',
      '线极化沿任一主轴时也不会串到另一端口。在给定双轴模型中，45° 线极化和圆极化给出的 XPD 相同。',
      'XPD 是同极化功率与交叉极化功率的分贝比。差分衰减和相移较小时，可用一个复数的模快速估算。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'T_i=e^{-a_i-j\\phi_i},\\qquad T_2/T_1=e^{-\\Delta a-j\\Delta\\phi}',
        narration: '两个主轴对应不同的衰减 aᵢ 和相位延迟 φᵢ。用第二轴减去第一轴定义两个差量。',
        why: '共同损耗改变接收功率，但在两个输出的比值中消去。S4 以第一轴为参考，令 T₁ = 1。',
        sandboxPreset: { dADb: 1, dPhiDeg: 5, pol: 'linear', tauDeg: 45 },
        sandboxActionLabel: '在 S4 试 1 dB、5° 的差异与 45° 线极化',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\begin{pmatrix}\\cos\\T{ch10_tau_rain}{\\tau}\\\\\\sin\\T{ch10_tau_rain}{\\tau}\\end{pmatrix}\\longrightarrow\\begin{pmatrix}T_1\\cos\\T{ch10_tau_rain}{\\tau}\\\\T_2\\sin\\T{ch10_tau_rain}{\\tau}\\end{pmatrix}',
        narration: '以第一主轴为零度，入射线极化的倾角为 τ。沿主轴分量各自乘以复传输系数，同时改变幅度和相位。',
        why: '若两个系数相同，出射向量只是入射向量乘一个复数。即使信号很弱，极化状态也不变。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\begin{aligned}E_{\\parallel}&=T_1\\cos^2\\T{ch10_tau_rain}{\\tau}+T_2\\sin^2\\T{ch10_tau_rain}{\\tau}\\\\ E_{\\perp}&=(T_1-T_2)\\sin\\T{ch10_tau_rain}{\\tau}\\cos\\T{ch10_tau_rain}{\\tau}\\end{aligned}',
        narration: '把出射场分别点乘 (cos τ, sin τ) 和 (sin τ, −cos τ)。前者是原接收极化，后者与它正交。',
        why: '把 τ 调到 0° 或 90°，正交投影都为零。只要场沿一根主轴，两个主轴即使有差异也不会在这个理想模型里造成泄漏。',
      },
      {
        id: 'round',
        depth: 'detail',
        tex: '\\begin{aligned}\\T{ch10_circular_basis}{\\mathbf u_\\pm}&=(1,\\pm j)^\\mathsf{T}/\\sqrt2\\\\ \\mathbf u_+^\\mathsf{H}\\mathbf E_\\mathrm{out}&=(T_1+T_2)/2\\\\ \\mathbf u_-^\\mathsf{H}\\mathbf E_\\mathrm{out}&=(T_1-T_2)/2\\end{aligned}',
        narration: '改用一对旋向相反的单位圆极化向量，设入射向量为 u₊。复向量投影要对接收向量取共轭转置，所以两个输出分别得到和与差。',
        why: '把 τ = 45° 代入上一步，两个线极化端口恰好也给出相同的和与差。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\begin{aligned}\\mathrm{XPD}&=10\\log_{10}\\frac{P_\\parallel}{P_\\perp}=20\\log_{10}\\left|\\frac{E_\\parallel}{E_\\perp}\\right|\\\\\\mathrm{XPD}_\\text{圆}&=20\\log_{10}\\left|\\frac{T_1+T_2}{T_1-T_2}\\right|\\end{aligned}',
        narration: '两个端口取相同参考阻抗，功率与场幅平方成正比。因此场幅比用 20 倍常用对数。',
        why: '正交分量严格为零且同极化分量非零时，理想 XPD 为正无穷。实际接收机受隔离度和噪声底限制。',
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
        id: 'delta',
        depth: 'detail',
        tex: '\\begin{aligned}\\Delta&=\\frac{\\ln 10}{20}\\Delta A_{\\rm dB}+j\\Delta\\phi_{\\rm rad}\\\\ \\frac{T_2}{T_1}&=e^{-\\Delta}\\approx1-\\Delta\\end{aligned}',
        narration: '差分衰减给的是分贝，要换回场幅指数。相位差先把度换成弧度。两种影响分别成为 Δ 的实部和虚部。',
        why: '当 |Δ| 远小于 1 时，指数展开只取一阶。将圆极化公式的分子、分母同除 T₁，分子约为 2，分母约为 Δ。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{aligned}\\mathrm{XPD}_\\text{圆}&\\approx-20\\log_{10}(|\\Delta|/2)\\\\ \\mathrm{XPD}_\\text{线}&\\approx-20\\log_{10}(|\\Delta\\sin 2\\T{ch10_tau_rain}{\\tau}|/2)\\end{aligned}',
        narration: '线极化多了一个投影因子。在小差异近似下，45° 线极化泄漏最强。精确比值的最小点还受同极化幅度变化影响。',
        why: 'ΔA = 1 dB、Δφ = 5° 时 |Δ| ≈ 0.1445。圆极化 XPD 的近似值和精确值都约为 22.83 dB。把差异增大，再检查两者何时分开。',
        approx: {
          id: 'A6',
          drop: 'Δ 的高阶项与雨滴倾角分布',
          condition: '|Δ| ≲ 0.5',
          meter: 'S4 精确式 vs 近似式核验卡',
        },
        sandboxPreset: { dADb: 1, dPhiDeg: 5, pol: 'rhcp' },
        sandboxActionLabel: '在 S4 改用圆极化核验',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: '\\mathrm{XPD}_p\\approx U-V\\log_{10} A_p',
        narration: '只有雨衰统计而没有双轴参数时，可在指定气候、频率和极化条件下估计交叉极化。这里给出工程经验关系的简化形式。',
        why: 'U、V 依赖具体条件，不能由一组 S4 读数定出。详细的适用范围和校正见 ITU-R P.618 去极化部分。',
      },
    ],
  },

  D6: {
    id: 'D6',
    title: '从接收口径到解调门限，余量怎么算？',
    section: '10.4',
    sandbox: '固定站收支实验',
    lo: 'LO6',
    gist: '先把链路固定在同一仰角、同一时刻。求载波功率和接收带宽内的噪声功率，再问增加多少口径能弥补余量缺口。',
    recap: [
      '发射端给出 EIRP，沿途扣除几何扩散与大气损耗，接收增益把到达场换成载波功率。',
      'C/N₀ 用 dB·Hz，扣除以 Hz 计的等效噪声带宽后得到 C/N，再扣除解调门限得到余量。',
      '固定效率和系统噪温时，接收口径扩大到原来的两倍，余量约增加 6.02 dB。',
    ],
    steps: [
      {
        id: 'power',
        depth: 'core',
        tex: '\\begin{aligned}S&=\\frac{P_tG_t}{4\\pi d_s^2}\\\\C&=S A_e\\,10^{-(A_\\mathrm{gas}+A_R)/10}\\end{aligned}',
        narration: '沿主瓣方向，发射功率和线性发射增益的乘积就是等效全向辐射功率。先把它分摊到半径为斜距 dₛ 的球面，再乘接收有效面积。',
        why: 'S 单位为 W/m²，Aₑ 用 m²。气体和降雨损耗用正分贝表示，所以要把负分贝数换回功率透过率。这里假定远区、极化对准、端口匹配。',
      },
      {
        id: 'aperture',
        depth: 'core',
        tex: 'A_e=\\T{ch10_eta_a}{\\eta}\\frac{\\pi D^2}{4}=\\frac{G_r\\lambda^2}{4\\pi}\\quad\\Rightarrow\\quad G_r=\\T{ch10_eta_a}{\\eta}\\left(\\frac{\\pi D}{\\lambda}\\right)^2',
        narration: '调用第六章圆口径结果。效率 η 表示几何面积中可等效用于接收的比例，把等式整理成增益，就能直接和其他链路参数相加减。',
        why: '静止站示例的频率为 20 GHz，波长约 15 mm。直径 0.9 m、效率 60% 时，线性增益取 10 倍常用对数，得 43.29 dBi。',
      },
      {
        id: 'carrier',
        depth: 'core',
        tex: '\\begin{aligned}L_\\mathrm{fs}&=20\\log_{10}(4\\pi d_s/\\lambda)\\\\ C_\\mathrm{dBW}&=\\mathrm{EIRP}+G_{r,\\mathrm{dBi}}\\\\ &\\quad-L_\\mathrm{fs}-A_\\mathrm{gas}-A_R\\end{aligned}',
        narration: '把有效面积换成增益后，所有含 dₛ 和 λ 的因子合成自由空间损耗。dₛ 和 λ 必须使用同一长度单位，EIRP 在此行以 dBW 计。',
        why: '仰角 40°，斜距约 37778 km。W2 晴空用 EIRP 54 dBW，扣除约 210.01 dB 几何损耗和 0.39 dB 气体损耗，再加接收增益，得到约 −113.11 dBW。',
      },
      {
        id: 'noise',
        depth: 'detail',
        tex: 'N_0=k_B \\T{ch10_T_sys}{T_\\mathrm{sys}},\\quad N=N_0B,\\quad k_B=1.380649\\times10^{-23}\\ \\mathrm{J/K}',
        narration: '同样的接收功率，在不同带宽下可能有不同结果。用白噪声近似，单位带宽内可用噪声功率为 kᵦT，乘以等效噪声带宽 B 得到噪声功率。',
        why: 'N₀ 用 W/Hz，B 用 Hz。这里的 N 指噪声功率，与 10.1 的折射度符号同名，单位和物理含义不同。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\begin{aligned}(C/N_0)_\\mathrm{dB\\,Hz}&=C_\\mathrm{dBW}-10\\log_{10}\\T{ch10_T_sys}{T_\\mathrm{sys}}+228.60\\\\(C/N)_\\mathrm{dB}&=(C/N_0)_\\mathrm{dB\\,Hz}-10\\log_{10} B\\end{aligned}',
        narration: '载波功率先除以噪声功率谱密度，再除以带宽。转成分贝，除法变成减法。常数 228.60 来自 −10 lg kᵦ，温度用 K。',
        why: '取晴空噪声温度 120 K，得到约 94.70 dB·Hz。带宽 240 MHz 换成 240 × 10⁶ Hz，扣除约 83.80 dB，得 C/N 约 10.89 dB。各项显示值经独立舍入。',
      },
      {
        id: 'margin',
        depth: 'core',
        tex: '\\boxed{\\T{ch10_M_cn}{M}=(C/N)_\\mathrm{dB}-(C/N)_\\mathrm{min,dB}}',
        narration: '余量回答的是在触及门限之前还可以承受多少额外劣化。W2 门限 8 dB，晴空余量约 2.89 dB。',
        why: '切到固定 3 dB 雨衰。实验还计入 10.6 要解释的噪声温升，余量变为 −3.42 dB，先用这个模拟读数尝试补救。',
        sandboxPreset: {},
        sandboxActionLabel: '在固定站收支实验中核对余量',
      },
      {
        id: 'inverse',
        depth: 'detail',
        tex: '\\begin{aligned}\\T{ch10_M_cn}{M}\'&=\\T{ch10_M_cn}{M}+20\\log_{10}(D\'/D)\\\\D\'_{\\min}&=D\\,10^{-\\T{ch10_M_cn}{M}/20}\\end{aligned}',
        narration: '锁住频率、效率、噪声温度及其他损耗，把增益变化写成口径比。令新余量等于零，反解刚好跨过门限的口径。',
        why: '从 0.9 m 起算，雨中需约 1.33 m。若口径只按 5 cm 递增，应向上选 1.35 m。换用更大口径时，实际工程还要重查指向精度。',
      },
    ],
  },

  D7: {
    id: 'D7',
    title: '同一仰角为何出现两次，频移却反号？',
    section: '10.5',
    sandbox: 'S5',
    lo: 'LO6',
    gist: '在固定地球的圆轨道模型中，先把仰角换成斜距，再给同一距离标上时间，区分卫星正在接近还是远离。',
    recap: [
      '过顶时斜距等于轨道高度。偏离天顶后，斜距、传播时延和自由空间损耗一起增加。',
      '频移取决于斜距变化率。接近时为正，离开时为负，最接近时过零。',
      '提高最低仰角能避开低仰角的损耗，但也压缩了过境可用时长。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\begin{aligned}\\frac{\\T{ch10_mu_grav}{\\mu}}{r^2}&=\\frac{v^2}{r},\\qquad r=a+H\\\\v&=\\sqrt{\\T{ch10_mu_grav}{\\mu}/r},\\quad \\T{ch10_omega_sat}{\\omega}=\\frac vr,\\quad T=\\frac{2\\pi}{\\T{ch10_omega_sat}{\\omega}}\\end{aligned}',
        narration: '引力提供圆周运动所需的向心加速度。角速度把卫星的几何位置换成经过的秒数，是计算可用时长的第一步。',
        why: '地球半径 a = 6371 km。若用 μ = 3.986 × 10¹⁴ m³/s²，先把半径转成 m。高度 550 km 时，v ≈ 7.59 km/s，周期约 95.5 min。',
        sandboxPreset: { hKm: 550, maxElDeg: 90, tMode: 'zenith' },
        sandboxActionLabel: '在 S5 查看 550 km 轨道的天顶时刻',
      },
      {
        id: 'project',
        depth: 'core',
        tex: '\\begin{aligned} r^2&=(a+\\T{ch10_d_s_slant}{d_s}\\sin\\theta_e)^2+(\\T{ch10_d_s_slant}{d_s}\\cos\\theta_e)^2\\\\ &=a^2+2a\\T{ch10_d_s_slant}{d_s}\\sin\\theta_e+\\T{ch10_d_s_slant}{d_s}^2\\end{aligned}',
        narration: '以站点的竖直方向为第一坐标轴。站点距地心 a，斜距的竖直分量加上 a 就是卫星相对地心的第一坐标，另一坐标是斜距的水平分量。',
        why: '勾股定理给出二次方程。这里算卫星位置，使用真实地球半径。不能把 10.1 的近地等效半径套到整段星地路径上。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\begin{aligned}(\\T{ch10_d_s_slant}{d_s}+a\\sin\\theta_e)^2&=r^2-a^2\\cos^2\\theta_e\\\\ \\boxed{\\T{ch10_d_s_slant}{d_s}}&=\\sqrt{r^2-a^2\\cos^2\\theta_e}-a\\sin\\theta_e\\end{aligned}',
        narration: '对二次方程配方。斜距为正，只取正根。天顶处公式给出 r − a = H，说明仰角确实是从水平面量起。',
        why: 'H = 550 km 时，90°、40°、25°、10° 依次对应约 550、812、1123、1815 km。25° 时单程时延约 3.75 ms。',
        sandboxPreset: { hKm: 550, maxElDeg: 90, tMode: 'el25' },
        sandboxActionLabel: '在 S5 跳到 25° 仰角核对斜距',
      },
      {
        id: 'phase',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_phi_rx}{\\phi}(t)&=2\\pi f[t-\\T{ch10_d_s_slant}{d_s}(t)/c]\\\\ f_D&=\\frac1{2\\pi}\\frac{d\\T{ch10_phi_rx}{\\phi}}{dt}-f=-\\frac{f}{c}\\frac{d\\T{ch10_d_s_slant}{d_s}}{dt}\\end{aligned}',
        narration: '接收机看到的是较早发出的相位。对相位求导得到接收频率，再减去原载频，就只剩传播时延变化引入的偏移。',
        why: '一阶近似下，斜距在缩短，导数为负，接收频率偏高。把同一条斜距曲线左右翻转，斜距读数一样，导数却反号。',
      },
      {
        id: 'center',
        depth: 'detail',
        tex: '\\begin{aligned}\\T{ch10_d_s_slant}{d_s}^2&=a^2+r^2-2ar\\cos\\T{ch10_psi_sat}{\\psi}\\\\ \\frac{d\\T{ch10_d_s_slant}{d_s}}{dt}&=\\frac{ar\\sin\\T{ch10_psi_sat}{\\psi}}{\\T{ch10_d_s_slant}{d_s}}\\,\\frac{d\\T{ch10_psi_sat}{\\psi}}{dt}\\\\ r\\sin\\T{ch10_psi_sat}{\\psi}&=\\T{ch10_d_s_slant}{d_s}\\cos\\theta_e\\end{aligned}',
        narration: 'ψ 是站点与卫星相对于地心的夹角。对余弦定理求导，再用卫星沿地平线的投影消掉 sin ψ。',
        why: '过顶圆轨道在最接近前后分别有 dψ/dt = −ω、+ω。两次经过同一仰角时，视线方向上的速度分量相反。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'f_D=\\begin{cases}+(f/c)\\,v(a/r)\\cos\\theta_e,&\\text{接近}\\\\-(f/c)\\,v(a/r)\\cos\\theta_e,&\\text{远离}\\end{cases}',
        narration: '将地心角的变化率代回频移公式。550 km 过顶轨道、12 GHz 载频、25° 仰角时，两次分别约为 +253 kHz 和 −253 kHz。',
        why: '最接近时斜距达到极小值，频移过零。斜距变化率此刻却变得最快，接收机仍需跟踪频率的快速变化。',
        approx: {
          id: 'A7',
          drop: '地球自转、轨道倾角、非过顶轨道的侧向分量',
          condition: '圆轨道、非旋转地球；非过顶轨道由精确地心角投影模型计算',
          meter: 'S5 对照过顶与非过顶轨道',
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
        id: 'time',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_psi_sat}{\\psi}(\\T{ch10_theta_e}{\\theta})&=\\arccos\\!\\left(\\frac ar\\cos\\T{ch10_theta_e}{\\theta}\\right)-\\T{ch10_theta_e}{\\theta}\\\\ \\T{ch10_pass_seconds}{\\Delta t}_\\text{过顶}&=2\\T{ch10_psi_sat}{\\psi}(\\T{ch10_theta_e}{\\theta}_{\\min})/\\T{ch10_omega_sat}{\\omega}\\end{aligned}',
        narration: '地心、地面站和卫星构成的三角形中，地面站内角为 90° + θ。用正弦定理求卫星处的内角，再用内角和求 ψ。',
        why: '对称过顶的前后两段各扫过一次 ψ，计算时间时角度换成弧度。550 km 高度、最低仰角 25° 时可用约 269 s。',
      },
      {
        id: 'offaxis',
        depth: 'detail',
        tex: '\\begin{aligned}\\cos\\T{ch10_psi_sat}{\\psi}(t)&=\\cos\\T{ch10_beta_sat}{\\beta}\\,\\cos(\\T{ch10_omega_sat}{\\omega} t)\\\\ \\T{ch10_pass_seconds}{\\Delta t}&=\\frac2\\T{ch10_omega_sat}{\\omega}\\arccos\\frac{\\cos\\T{ch10_psi_sat}{\\psi}(\\theta_{\\min})}{\\cos\\T{ch10_beta_sat}{\\beta}}\\end{aligned}',
        narration: '若轨道从侧面经过，最小地心角 β = ψ(θₘₐₓ)。站点单位向量在轨道平面的投影长 cos β，与卫星单位向量点乘得到第一行。',
        why: '令 ψ 达到最低仰角对应的边界，求经过边界的时刻再乘 2。最高仰角降到 40°，同一窗口只有约 214 s。若最高仰角都未超过门限，可用时长为零。',
        sandboxPreset: { hKm: 550, maxElDeg: 40, minElDeg: 25 },
        sandboxActionLabel: '在 S5 试最高仰角 40° 的过境',
      },
      {
        id: 'loss',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_extra_fspl}{\\Delta L_\\mathrm{fs}}&=20\\log_{10}(\\T{ch10_d_s_slant}{d_s}/H)\\\\L_\\mathrm{scan}&=-10m\\log_{10}(\\sin\\theta_e)\\end{aligned}',
        narration: '把轨道每个时刻的斜距送回 10.4。平放阵列还要扫描，若相对增益近似为扫描角余弦的 m 次方，扫描角为 90° − θₑ。',
        why: 'W1 的 m = 1.2。25° 对比天顶，自由空间损耗多 6.20 dB，扫描多约 4.49 dB。取天顶气体损耗 0.10 dB 时，再多约 0.14 dB，晴空总差约 10.83 dB。',
      },
    ],
  },

  D8: {
    id: 'D8',
    title: '补回载波之后，还差多少余量？',
    section: '10.6',
    sandbox: 'S6',
    lo: 'LO7',
    gist: '先比较同一台接收机晴天和雨中的载噪比，再用全年超越概率回答可用度问题。',
    recap: [
      '下行雨层减弱载波，同时向地面天线贡献热噪声。晴空系统越冷，同样的温升占比越大。',
      '在本节简化模型中，晴空系统 120 K、雨层 275 K 时，3 dB 雨衰令载噪比下降约 6.31 dB。',
      '全年中断取决于损耗超过可用余量的时间比例。过境时长和全年可用度使用不同的统计范围。',
    ],
    steps: [
      {
        id: 'transmission',
        depth: 'core',
        tex: '\\T{ch10_q_rain}{q}=\\frac{C_\\text{雨}}{C_\\text{晴}}=10^{-A/10}',
        narration: '先把正的雨衰分贝数 A 转成剩余功率比例 q。雨衰 3 dB 时，约有 50.1% 的载波功率通过。',
        why: '这里是功率比，用 10 作分母。若只恢复载波，发射功率应乘以 1/q。接下来要检查噪声是否也恢复了。',
        sandboxPreset: { sandbox: 'S5', hKm: 550, maxElDeg: 90, rainMode: 'fixed', fixedRainDb: 3, tMode: 'el25' },
        sandboxActionLabel: '回到 S5 核对 25° 仰角下的 3 dB 雨衰',
      },
      {
        id: 'balance',
        depth: 'core',
        tex: '\\begin{aligned}\\T{ch10_T_m_atmo}{T_m}&=\\T{ch10_q_rain}{q}\\T{ch10_T_m_atmo}{T_m}+T_\\text{层}\\\\T_\\text{层}&=\\T{ch10_T_m_atmo}{T_m}(1-\\T{ch10_q_rain}{q})\\end{aligned}',
        narration: '把雨层近似为一个等温、无反射的被动衰减器。若前面的背景也恰好处于相同温度 Tₘ，热平衡要求输出仍为 Tₘ。',
        why: '背景经雨层只剩 qTₘ，其余必须由雨层自身的热辐射补足。这给出等效亮温，并不要求被散射走的信号全部变成热。',
      },
      {
        id: 'background',
        depth: 'detail',
        tex: '\\begin{aligned}T_\\text{雨天方向}&=\\T{ch10_q_rain}{q}T_\\text{背景}+(1-\\T{ch10_q_rain}{q})\\T{ch10_T_m_atmo}{T_m}\\\\ \\Delta T_A&=(1-\\T{ch10_q_rain}{q})(\\T{ch10_T_m_atmo}{T_m}-T_\\text{背景})\\end{aligned}',
        narration: '换成真实天空。雨层既发出噪声，又削弱背后的天空噪声。用雨天亮温减去原有天空亮温，才是净增加量。',
        why: 'T背景只代表雨层背后的亮温。接收机自身噪声和地面溢出等项不穿过这片雨层，不能把整个晴空系统温度代入这个位置。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{aligned}\\Delta T_A&\\approx \\T{tm}{T_m}(1-10^{-A/10})\\\\\\T{ch10_T_sys}{T_\\mathrm{sys}}&\\approx T_\\text{晴}+\\Delta T_A\\end{aligned}',
        narration: '本节算例假定背景远冷于雨层，波束由等效雨层填满，其他噪声来源保持不变。晴空系统噪温 T晴 已包括接收机噪声。',
        why: '代入 A = 3 dB、Tₘ = 275 K 得 ΔTₐ ≈ 137.17 K。原来 120 K 的系统变成 257.17 K。真实云雨的温度剖面和散射会使估算有偏差。',
      },
      {
        id: 'ratio',
        depth: 'core',
        tex: '\\begin{aligned}\\frac{(C/N)_\\text{雨}}{(C/N)_\\text{晴}}&=\\frac{\\T{ch10_q_rain}{q}C/(k_B \\T{ch10_T_sys}{T_\\mathrm{sys}}B)}{C/(k_B T_\\text{晴}B)}\\\\ &=\\T{ch10_q_rain}{q}\\frac{T_\\text{晴}}{\\T{ch10_T_sys}{T_\\mathrm{sys}}}\\end{aligned}',
        narration: '固定带宽和接收增益，把两次载噪比相除。共同的载波基准、玻尔兹曼常数和带宽都抵消了。',
        why: '把发射功率乘以 1/q 只能消去第一个因子，剩下的温度比仍小于 1。这就是补回 3 dB 还不够的原因。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\boxed{\\T{ch10_M_rain_fade}{M_\\text{雨}}(p)=A_p+10\\log_{10}\\frac{T_\\text{晴}+\\Delta T_A(A_p)}{T_\\text{晴}}}',
        narration: '把上一步的比值取负的 10 倍常用对数，得到正的载噪比损失。若关心全年，代入 10.3 所求的 Aₚ。',
        why: '先用 3 dB 单次事件检查。噪声项约 3.31 dB，载波项 3 dB。换成 300 K 的晴空系统，同样温升的相对影响会减小。',
        checkpoint: {
          type: 'numeric',
          prompt: '晴空系统噪声 120 K，雨衰 3 dB（T_m = 275 K）。下行 C/N 一共下降多少 dB？',
          answer: 6.3,
          tolerance: 0.15,
          feedback: {
            correct: '正确！衰减 3.0 dB + 噪声升高 3.31 dB = 6.31 dB。',
            wrong: '还要算雨致噪声温升。ΔT = 275×(1−10⁻⁰·³) = 137.2 K，10 log₁₀((120+137.2)/120) = 3.31 dB，再加 3 dB 衰减。',
          },
        },
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\begin{aligned} M_\\text{晴}\\ge \\T{ch10_M_rain_fade}{M_\\text{雨}}(p)&\\ \\Rightarrow\\ \\T{ch10_avail_link}{U}\\ge1-\\frac p{100}\\\\t_\\text{超限}&=\\frac p{100}\\,T_\\text{年}\\end{aligned}',
        narration: '在固定几何、固定门限且只统计雨致中断时，余量达到相应分位点就满足目标可用度。U 是 0 到 1 的比例，p 填百分数的数值。',
        why: '99.9% 对应 p = 0.1。按 S6 的 365.25 天平均年计，全年允许超限 525.96 min。99.99% 时缩至 52.596 min。单次低轨过境的秒数不能直接换算成年中断时间。',
        sandboxPreset: { sandbox: 'S6', targetAvail: 99.9, fGhz: 12, direction: 'downlink' },
        sandboxActionLabel: '在 S6 比较 12 GHz 下行的两项余量',
      },
      {
        id: 'inverse',
        depth: 'detail',
        tex: '\\T{ch10_M_rain_fade}{M_\\text{雨}}(p_*)=M_\\text{晴},\\quad \\T{ch10_avail_link}{U}\\approx1-p_*/100',
        narration: '反过来，若设备已定，在本节下降的余量曲线上找与可用余量相交的 p。可以在对数坐标中反复二分，缩小交点所在的区间。',
        why: '用 10.3 的 12 GHz 圆极化算例，晴空系统 120 K，99.9% 约需 6.71 dB，99.99% 约需 14.31 dB。若交点超出模型有效范围，只给界限。',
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
      '标准折射取 G 约 −39 N/km。若 G 为 +40 N/km，kₑ 约为 0.80。接近 −157 N/km 时，相对曲率趋于零，需要检查实际剖面和天线高度。',
    question: '在 S1 改变梯度。kₑ 最接近 4/3 时，每上升 100 m，折射度大约减少多少？',
    targetSandbox: 'S1',
    preset: { preset: 'linear', gradient: -39 },
    actionLabel: '在 S1 拖动梯度验证 k_e',
  },
  M2: {
    id: 'M2',
    myth: '“晴天的空气对微波没有损耗。”',
    truth: `即使没有降雨，空气中的分子仍会吸收能量。标准海平面条件下，60 GHz 约为 ${LIVE_O2_60_DB_KM.toFixed(1)} dB/km。降低仰角还会加长路径。`,
    question: '天上一滴雨都没有，把 S2 游标移到 60 GHz，读数是零吗？',
    targetSandbox: 'S2',
    preset: { freqGhz: 60, rainRate: 0, altitudeKm: 0, mode: 'specific' },
    actionLabel: '在 S2 看晴空 60 GHz 吸收',
  },
  M3: {
    id: 'M3',
    myth: '“60 GHz 传不远是因为水汽。”',
    truth:
      '60 GHz 是氧气吸收带（永久磁偶极跃迁）；水汽的峰在 22.2 和 183.3 GHz。把水汽密度调到 0，60 GHz 的高原仍然清晰可见。',
    question: '把 S2 的水汽密度拉到 0 g/m³：哪座峰塌了？哪座峰没动？',
    targetSandbox: 'S2',
    preset: { freqGhz: 60, rhoGm3: 0, altitudeKm: 0, zoom60: false },
    actionLabel: '在 S2 清零水汽做对照',
  },
  M4: {
    id: 'M4',
    myth: '“吸收峰附近的频段没有用。”',
    truth:
      '空气吸收会降低相距较远的同频设备之间的干扰，有利于室内短距通信和密集频率复用。星间链路若全程在大气层外，便不再承担同样的气体吸收。',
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
    preset: { fGhz: 12, r001: 50, elDeg: 40, pol: 'C', p: 0.01, latDeg: 31, hsKm: 0, h0Km: 4.5 },
    actionLabel: '在 S3 对比朴素估计与有效路径',
  },
  M6: {
    id: 'M6',
    myth: '“雨只是让信号变弱。”',
    truth:
      '雨层还会向地面接收天线辐射热噪声。取雨层等效温度 275 K，3 dB 雨衰使 120 K 晴空系统升至约 257 K，G/T 再降低 3.31 dB，载噪比合计下降 6.31 dB。',
    question: '在 S6 里对比“仅衰减”与“衰减 + 噪声”两条曲线：同样 3.3 dB 余量，可用度从 99.9% 掉到多少？',
    targetSandbox: 'S6',
    preset: { direction: 'downlink', availableMarginDb: 3.3, targetAvail: 99.9 },
    actionLabel: '在 S6 查看漏算噪声的后果',
  },
  M7: {
    id: 'M7',
    myth: '“圆极化不受雨的影响。”',
    truth:
      '在双轴模型里，ΔA = 1 dB、Δφ = 5° 时，圆极化与 45° 线极化的 XPD 同为 22.83 dB。改为距主轴 10° 的线极化，XPD 升到 32.61 dB。',
    question: '在 S4 里切换圆极化与 τ = 0° 线极化：哪一个的出射极化椭圆发生了变形？',
    targetSandbox: 'S4',
    preset: { dADb: 1, dPhiDeg: 5, pol: 'rhcp' },
    actionLabel: '在 S4 对比圆极化与线极化 XPD',
  },
  M8: {
    id: 'M8',
    myth: '“低轨卫星离得近，链路预算轻松而且固定。”',
    truth:
      'W1 默认的 550 km、12 GHz 过顶轨道，仰角从 90° 降到 25°，晴空载噪比下降约 10.8 dB。两次经过 25° 多普勒频移分别约为 +253 和 −253 kHz。',
    question: '在 S5 播放一次过顶：头顶 90° 与 25° 仰角的 C/N 差多少？哪一项贡献最大？',
    targetSandbox: 'S5',
    preset: { hKm: 550, maxElDeg: 90, minElDeg: 25, terminalType: 'flat_array', rainMode: 'none', play: true },
    actionLabel: '在 S5 播放 LEO 过顶动态预算',
  },
  M9: {
    id: 'M9',
    myth: '“99.99% 比 99.9% 只高了 0.09 个百分点，差不多。”',
    truth:
      '全年中断时间差整整 10 倍（8.77 小时 → 52.6 分钟），Ku 下行所需总雨衰余量从 6.71 dB 涨到 14.31 dB（需额外增加 7.6 dB 余量）；Ka 20 GHz 更从 14.74 dB 大幅增至 31.06 dB。',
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
    phenomenon: '30 ℃、水汽压 30 hPa 时，折射度 N 从 318.7 跃升到 380.3，其中湿项从 45.8 大幅增至 121.8！',
    why: '水分子的永久电偶极矩让湿项按 3.73×10⁵ e/T² 变化，水汽压的小幅上升远超气压变化的影响。',
    tradeoff: '海面高温高湿环境常产生陡峭的垂直湿度梯度，极易催生蒸发波导。',
    targetSandbox: 'S1',
    preset: { P: 1010, T_c: 30, e: 30 },
  },
  {
    id: 'wi10-2',
    question: '如果海面上有蒸发波导？',
    phenomenon: '20 m 厚、整层落差为 10 个 M 单位的蒸发波导，底部发射的临界角约为 0.26°。把 10 GHz 天线升高，观察能折回的射线还剩几条。',
    why: '海面蒸发使湿度在几十米内骤降，dN/dh < −157 N/km，M 曲线向左折回形成“势阱”。',
    tradeoff: '沿海链路可能收到远方的同频信号。波导上方却可能变弱，单看射线数量无法判定通信质量。',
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
    tradeoff: '在可用功率和天线口径受限时，可比较降低传输速率和引入站点分集各自的代价。',
    targetSandbox: 'S3',
    preset: { fGhz: 20, r001: 50, elDeg: 40, pol: 'C', p: 0.01, latDeg: 31, hsKm: 0, h0Km: 4.5 },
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
// Micro-Checks MC-1 ~ MC-19 (Spec §11.1)
// ============================================================
export const CH10_MICROCHECKS: MicroCheckSpec[] = [
  // §10.1 (MC-1 ~ MC-5)
  {
    id: 'MC-1',
    section: '10.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '湿热天气里折射度 N 明显升高（例如 319 → 380），主要来自公式中的哪一项？',
    options: [
      'A. 总压项 77.6 P/T',
      'B. 湿项 3.73×10⁵ e/T²',
      'C. 地球半径修正项 157 h',
      'D. 总压项和湿项各占一半',
    ],
    answer: 'B',
    feedback: {
      A: '总压基本不变时，升温使第一项略微下降。',
      B: '正确！水分子永久电偶极矩带来极大的湿项系数，水汽压从 10.2 升到 30 hPa 使湿项从 45.8 迅速升至 121.8。',
      C: '157 h 是修正折射度 M 的高度项，不是地面 N 的组成部分。',
      D: '第一项略降，主要增量来自水汽分压增加。',
    },
    explanation: 'N = 77.6 P/T + 3.73×10⁵ e/T²。湿热天气中 e 显著增大，湿项主导折射度上升。',
  },
  {
    id: 'MC-2',
    section: '10.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '当近地面折射度梯度 dN/dh = −79 N/km 时，等效地球半径因子 k_e 等于多少？',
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
    prompt: '把下列折射度梯度 dN/dh (N/km) 与对应的折射类型一一配对：',
    pairItems: [
      { left: '+40 N/km', right: '次折射（射线上翘，k_e = 0.80）' },
      { left: '−39 N/km', right: '标准折射（k_e ≈ 4/3）' },
      { left: '−100 N/km', right: '超折射（视距延长，k_e ≈ 2.76）' },
      { left: '−200 N/km', right: '具备陷获条件（dM/dh < 0）' },
    ],
    explanation: '梯度以 0、−79、−157 N/km 为界依次划分为次折射、正常折射、超折射与可能陷获的范围。实际陷获还取决于剖面和射线。',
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
      A: '近地 N 通常为正，判断能否陷获要比较它随高度下降的速率。',
      B: '正确！修正折射度 M = N + 157 h 把地球曲率折算进去，dM/dh < 0 等价于 dN/dh < −157 N/km，图形上就是 M 曲线向左折回。',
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

  {
    id: 'MC-17',
    section: '10.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '两次探空相隔 100 m。地面与上层的折射度从 319、315 同时升到 339、335。在近水平、弱折射近似下，射线怎样变化？',
    options: [
      'A. 两层的折射度都升高了，向下弯得更厉害',
      'B. 弯曲程度几乎不变，相同几何路程的相位滞后增加',
      'C. 上层折射度升高，射线改向上弯',
    ],
    answer: 'B',
    feedback: {
      A: '再算一次上层减下层，两次都是 −4。梯度几乎相同。',
      B: '两次梯度都是 −40 N/km，曲率几乎一样。折射率的绝对值上升会降低相速。',
      C: '重新比较上下两层，上层 N 仍比下层小。要使射线向上转，需要正梯度。',
    },
    explanation: '若只观察山顶余隙，难以发现共同增加的 20 个 N 单位。再量相位延迟，就能区分这两种剖面。',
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

  // §10.3 (MC-9 ~ MC-12)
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
    prompt: '在 12 GHz、50 mm/h、水平传播的条件下，水平极化与垂直极化哪一种雨衰更大？为什么？',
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
    explanation: '本例中雨滴长轴接近水平，水平电场沿长轴激励的极化响应更强。把仰角改成 90°，再比较两种极化的雨衰率。',
  },
  {
    id: 'MC-12',
    section: '10.3',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '雨滴主轴固定，ΔA = 1 dB、Δφ = 5°。下列选项中哪种入射极化的交叉极化鉴别度（XPD）最低？',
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
      C: '正确！圆极化与 45° 线极化在两主轴上等幅分解，在这四项中 XPD 最低。',
      D: '理想 90° 倾角下正交分量为零，XPD 最好。',
    },
    explanation: '圆极化与 45° 线极化的两个端口都给出传输系数的半和与半差，XPD 相同。',
  },
  // §10.4 固定链路
  {
    id: 'MC-18',
    section: '10.4',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '晴空下固定接收载波功率和系统噪声温度，等效噪声带宽从 120 MHz 增至 240 MHz。载噪比怎样变化？',
    options: [
      'A. 降低约 3 dB',
      'B. 降低约 6 dB',
      'C. 不变，因为 C/N₀ 没变',
    ],
    answer: 'A',
    feedback: {
      A: '带宽加倍，噪声功率也加倍，10 lg 2 ≈ 3.01 dB。可在固定站实验中仅改变带宽复核。',
      B: '噪声功率与带宽成正比。这里取功率比的 10 倍常用对数。',
      C: '频谱密度没变，积分区间却加倍了。对比两次 C/N₀ 和 C/N 的读数。',
    },
    explanation: '即使两次接收的载波功率相同，改变带宽也会改变余量。判断是否达标还需要知道解调门限。',
  },

  // §10.5–10.6 过境几何与可用度
  {
    id: 'MC-14',
    section: '10.5',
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
    section: '10.5',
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
    id: 'MC-13',
    section: '10.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '雨衰 A = 3 dB，雨区介质等效温度 T_m = 275 K，则雨致天线噪声温升 ΔT 约是多少 K？',
    answer: 137.2,
    tolerance: 3.0,
    unit: 'K',
    misconceptionId: 'M6',
    explanation: 'ΔT = T_m (1 − 10^{−A/10}) = 275 × (1 − 10^{−0.3}) ≈ 137.2 K。若晴空 T_sys = 120 K，总噪声升至 257.2 K（+3.31 dB）。',
  },

  {
    id: 'MC-16',
    section: '10.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '通信系统标称可用度 99.99%（“四个九”），对应全年允许中断时间大约是多少分钟？（按 365.25 天计）',
    answer: 52.6,
    tolerance: 1.0,
    unit: 'min',
    misconceptionId: 'M9',
    explanation: 'p = 0.01% = 10⁻⁴，全年 365.25 × 24 × 60 = 525 960 min，乘以 10⁻⁴ 恰好是 52.6 分钟。',
  },
  {
    id: 'MC-19',
    section: '10.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '3 dB 的雨衰已全部用发射功率补回。若晴空系统噪温改为 300 K，雨层仍为 275 K，按本节简式，载噪比还差多少 dB？',
    answer: 1.64,
    tolerance: 0.04,
    unit: 'dB',
    explanation: '额外噪温仍约 137.17 K，载波已恢复，只需算 10 lg[(300 + 137.17)/300] ≈ 1.64 dB。对照 120 K 算例，比较两次温升占原系统温度的比例。',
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
    front: '对流层折射度 N 的公式与地面典型值？',
    back: 'N = 77.6 P/T + 3.73×10⁵ e/T²（P, e 为 hPa，T 为 K）；海平面标准条件约 319，湿热夏季可达 380–400。',
  },
  {
    id: 'SRS-02',
    conceptId: 'c.gradient',
    front: '等效地球半径因子 k_e 与折射度梯度 dN/dh 的换算关系？',
    back: 'k_e = 1 / (1 + a·dN/dh·10⁻⁶)。−39 N/km 时约为 4/3，−79 时约为 2.0，+40 时约为 0.80。接近 −157 N/km 时等效地面趋平。',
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
    back: 'γ_R = k_R R^{α_R} (dB/km)。在 6 到 30 GHz 的示例中随频率显著增大。极化差异与频率、雨强及仰角有关。',
  },
  {
    id: 'SRS-07',
    conceptId: 'c.effpath',
    front: '为什么斜路径雨衰 A ≠ γ_R · L_s？',
    back: '强降雨呈胞状分布（直径仅数千米），不会铺满整条斜路径，星地链路可用 P.618 估算有效路径。本节算例从 7.56 km 调整为 4.33 km。',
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
    source: 'D7-s3',
    drop: '地球自转、轨道倾角、非过顶侧向分量',
    condition: '圆轨道、非旋转地球',
    meter: 'S5 对照过顶与非过顶轨道',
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
  { id: 'c.refractivity', label: '气压、温度、水汽与折射度 N', type: 'theorem', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 1, row: 1 },
  { id: 'c.gradient', label: '折射度梯度与 k_e 的来历', type: 'concept', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 0, row: 2 },
  { id: 'c.refclass', label: '次折射 / 标准 / 超折射 / 陷获', type: 'concept', section: '10.1', derivation: 'D1', sandbox: 'S1', lane: 'refract', col: 0, row: 3 },
  { id: 'c.modref', label: '修正折射度 M', type: 'method', section: '10.1', derivation: 'D2', sandbox: 'S1', lane: 'refract', col: 1, row: 3 },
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
  { id: 'c.rainnoise', label: '雨致噪声温升', type: 'theorem', section: '10.6', derivation: 'D8', sandbox: 'S6', lane: 'satlink', col: 3, row: 5 },

  // Lane 3: Satlink (6)
  { id: 'c.satgeom', label: '轨道几何：斜距、仰角、过顶时间', type: 'method', section: '10.5', derivation: 'D7', sandbox: 'S5', lane: 'satlink', col: 4, row: 1 },
  { id: 'c.doppler', label: '卫星多普勒', type: 'theorem', section: '10.5', derivation: 'D7', sandbox: 'S5', lane: 'satlink', col: 4, row: 2 },
  { id: 'c.satlink', label: '星地载噪比与余量', type: 'method', section: '10.4', derivation: 'D6', sandbox: '固定站收支实验', lane: 'satlink', col: 5, row: 2 },
  { id: 'c.availability', label: '可用度与雨衰余量', type: 'engineering', section: '10.6', derivation: 'D8', sandbox: 'S6', lane: 'satlink', col: 4, row: 4 },
  { id: 'c.fmt', label: '对抗手段：余量 / 站点分集 / ACM', type: 'engineering', section: '10.6', derivation: 'D8', sandbox: 'S6', lane: 'satlink', col: 5, row: 4 },
  { id: 'c.atmoslot', label: '链路预算的「大气与雨」项', type: 'engineering', section: '10.7', sandbox: 'W1–W3', lane: 'satlink', col: 5, row: 5 },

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
  { from: 'c.window', to: 'c.rainspecific', type: 'explains', note: '气体吸收很小，雨衰仍可能很大' },
  { from: 'c.rainspecific', to: 'c.effpath', type: 'derives' },
  { from: 'c.effpath', to: 'c.exceedance', type: 'derives' },
  { from: 'c.rainspecific', to: 'c.cloud', type: 'analogy' },
  { from: 'ext.ch03.plf', to: 'c.xpd', type: 'prereq' },
  { from: 'c.rainspecific', to: 'c.xpd', type: 'explains', note: '雨滴不是球' },
  { from: 'ext.ch03.noise', to: 'c.rainnoise', type: 'prereq' },
  { from: 'c.exceedance', to: 'c.rainnoise', type: 'derives', note: '等温雨层的热辐射' },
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
