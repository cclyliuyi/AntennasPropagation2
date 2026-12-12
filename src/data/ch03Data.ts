// Complete structured pedagogy & verbatim Spec v1.0 data for Chapter 3:
// "第 3 章 天线的基本电参数与工程度量体系"

import type {
  DerivationSpec,
  MicroCheckSpec,
  MisconceptionItem,
  WhatIfItem,
} from './ch01Data.ts';

export type Ch03MainlineKey = 'shape' | 'ledger' | 'link';

export interface Ch03SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: Ch03MainlineKey;
  duration: string;
}

export const CH03_SECTIONS: Ch03SectionMeta[] = [
  { id: 's3-0', num: '3.0', shortTitle: '开篇', title: '开篇：二百四十亿公里外的 23 瓦', duration: '约 2 分钟' },
  { id: 's3-1', num: '3.1', shortTitle: '方向图', title: '方向图：E 面、H 面、3D 球面与 dB 刻度', mainline: 'shape', duration: '约 6 分钟' },
  { id: 's3-2', num: '3.2', shortTitle: '方向性与增益', title: '方向性系数、辐射效率与增益：能量守恒的第一课', mainline: 'shape', duration: '约 8 分钟' },
  { id: 's3-3', num: '3.3', shortTitle: '极化与失配', title: '极化：线极化、圆极化、轴比与极化失配损失', mainline: 'ledger', duration: '约 7 分钟' },
  { id: 's3-4', num: '3.4', shortTitle: '阻抗与带宽', title: '输入阻抗、反射系数 S₁₁、VSWR 与阻抗带宽', mainline: 'ledger', duration: '约 7 分钟' },
  { id: 's3-5', num: '3.5', shortTitle: '互易与口径', title: '互易定理与接收天线：有效口径、有效长度与噪声温度', mainline: 'link', duration: '约 6 分钟' },
  { id: 's3-6', num: '3.6', shortTitle: '弗里斯与雷达', title: '弗里斯传输方程与雷达距离方程初探', mainline: 'link', duration: '约 8 分钟' },
  { id: 's3-w', num: '3.W', shortTitle: '链路综合设计实验', title: '综合设计实验：算清一条链路（含 C1–C4 达标设计任务）', mainline: 'link', duration: '15–30 分钟' },
  { id: 's3-r', num: '3.R', shortTitle: '本章回顾', title: '本章回顾：规格书全亮与一页纸换算表', duration: '约 3 分钟' },
];

export const CH03_LANES: Record<Ch03MainlineKey, { label: string; question: string; color: string }> = {
  shape: {
    label: '① 形状主线',
    question: '能量被送往哪些方向？有多集中？',
    color: 'var(--c-beam)',
  },
  ledger: {
    label: '② 能量传输主线',
    question: '从端口到空间，一路丢了多少？',
    color: 'var(--c-amp)',
  },
  link: {
    label: '③ 链路主线',
    question: '另一端能收到多少？够不够用？',
    color: 'var(--c-geom)',
  },
};

// ============================================================
// Spec §1.3 & §3.R "规格书驱动" — Fictional Datasheet Rows
// ============================================================
export interface DatasheetRow {
  id: string;
  sectionId: string;
  sectionNum: string;
  param: string;
  value: string;
  meaning: string;
}

export const CH03_DATASHEET_ROWS: DatasheetRow[] = [
  {
    id: 'ds-pattern',
    sectionId: 's3-1',
    sectionNum: '3.1',
    param: '方向图指标（HPBW / SLL / F/B）',
    value: 'HPBW（E/H）：65° / 90° · SLL：−18 dBc · F/B：25 dB',
    meaning: '主瓣有多宽、副瓣泄露多少、背向抑制多强',
  },
  {
    id: 'ds-gain',
    sectionId: 's3-2',
    sectionNum: '3.2',
    param: '增益与效率',
    value: '增益：8.5 dBi · 辐射效率：> 70%（−1.55 dB）',
    meaning: 'D 管形状、e_cd 管损耗，二者乘积（dB 相加）才叫增益',
  },
  {
    id: 'ds-pol',
    sectionId: 's3-3',
    sectionNum: '3.3',
    param: '极化特性',
    value: '极化：RHCP（右旋圆极化） · 轴比 AR：< 3.0 dB',
    meaning: '电场端点的旋向与圆度，决定对来波的极化失配因子 PLF',
  },
  {
    id: 'ds-vswr',
    sectionId: 's3-4',
    sectionNum: '3.4',
    param: '端口匹配与带宽',
    value: 'VSWR：< 1.5（2400–2484 MHz） · 标称阻抗：50 Ω',
    meaning: '端口弹回多少功率（RL > 14.0 dB，失配损耗 < 0.18 dB）',
  },
  {
    id: 'ds-rx',
    sectionId: 's3-5',
    sectionNum: '3.5',
    param: '接收口径与噪声（互易隐含）',
    value: 'Ae = 84.9 cm² @2.45 GHz · G/T 取决于天空/地面亮温',
    meaning: '规格书不单列"接收增益"，互易定理保证发收同图同增益',
  },
  {
    id: 'ds-link',
    sectionId: 's3-6',
    sectionNum: '3.6',
    param: '端到端系统预算',
    value: 'EIRP / FSPL / SNR / 余量 / 自由空间极限距离',
    meaning: '把上面所有行串进弗里斯与雷达方程，算出到底能不能通',
  },
];

// ============================================================
// Spec §3.4 dB Units Reference Table (Iron Rule #2)
// ============================================================
export const CH03_DB_UNITS = [
  { unit: 'dBi / dBd', ref: '各向同性 / 半波振子（G_dBi = G_dBd + 2.15）', use: '增益、方向性系数' },
  { unit: 'dBic', ref: '理想圆极化各向同性', use: '圆极化天线增益' },
  { unit: 'dBm / dBW', ref: '1 mW / 1 W（dBm = dBW + 30）', use: '绝对功率、EIRP、噪声底' },
  { unit: 'dBc', ref: '载波或主瓣峰值', use: '副瓣电平 SLL、杂散' },
  { unit: 'dB/K', ref: '1 K⁻¹', use: '接收系统品质因数 G/T' },
  { unit: 'dBHz', ref: '1 Hz', use: '载噪比密度 C/N₀' },
  { unit: 'dBsm', ref: '1 m²', use: '雷达截面积 σ（RCS）' },
];

// ============================================================
// Spec §7 Verbatim Derivations D1–D6
// ============================================================
export const CH03_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '能量有多集中：从辐射强度到方向性系数',
    gist: '用波束立体角 Ω_A 丈量方向图占了全球面的几分之几，D = 4π / Ω_A 只关乎形状。',
    section: '3.2',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`U(\theta,\varphi)=r^{2}\,S_r(\theta,\varphi)\quad[\mathrm{W/sr}],\qquad P_{\mathrm{rad}}=\oint U\,d\Omega`,
        narration: '远场功率密度按 1/r² 变稀。乘回 r²，得到一个只和方向有关的量——辐射强度。把它在整个球面上加起来，就是总辐射功率。',
        sandboxActionLabel: '同步 S2：半波振子观察球',
        sandboxPreset: { patternId: 'halfwave' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`U_{\mathrm{iso}}=\frac{P_{\mathrm{rad}}}{4\pi}`,
        narration: '如果同样的功率被均匀地撒向四面八方，每个方向分到的就是总功率除以 4π。',
        sandboxActionLabel: '同步 S2：各向同性参照',
        sandboxPreset: { patternId: 'isotropic' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\boxed{D=\frac{U_{\max}}{U_{\mathrm{iso}}}=\frac{4\pi\,U_{\max}}{P_{\mathrm{rad}}}}`,
        narration: '方向性系数：最强方向比"平均撒"强多少倍。它只和形状有关，不含任何损耗。',
        sandboxActionLabel: '切回半波振子',
        sandboxPreset: { patternId: 'halfwave' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{om}{\Omega_A}\equiv\oint\frac{U}{U_{\max}}\,d\Omega=\oint|F|^{2}\,d\Omega\ \Longrightarrow\ D=\frac{4\pi}{\T{om}{\Omega_A}}`,
        narration: '换个说法：假如所有功率都以峰值强度、从一块立体角里均匀射出，这块立体角有多大？球面一共 4π 球面度，波束占得越少，方向性越高。',
        checkpoint: {
          type: 'numeric',
          prompt: '某天线的波束立体角是全球面的 1%。它的方向性系数是多少 dBi？',
          answer: 20,
          tolerance: 0.1,
          feedback: {
            correct: 'D = 1 / 0.01 = 100，即 10 log₁₀(100) = 20 dBi。',
            wrong: '提示：Ω_A / 4π = 0.01 ⇒ D = 100，换算成 dBi 是 10 log₁₀(100)。',
          },
        },
      },
      {
        id: 's5',
        depth: 'detail',
        tex: String.raw`\text{半波振子：}\ \Omega_A=\oint\Big[\frac{\cos(\frac\pi2\cos\theta)}{\sin\theta}\Big]^{2}d\Omega=7.658\ \mathrm{sr}\ \Longrightarrow\ D=1.641\ (2.15\ \mathrm{dBi})`,
        narration: '由数值积分可得，该环形方向图的波束立体角占全空间立体角的 61%。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\text{窄波束：}\ \Omega_A\approx\theta_{1}\theta_{2}\ \Longrightarrow\ D\approx\frac{4\pi}{\theta_1\theta_2}=\frac{41\,253}{\theta_1^{\circ}\,\theta_2^{\circ}}`,
        narration: '铅笔波束的立体角约等于两个主切面半功率宽度之积。41253 就是 4π 球面度换算成的平方度数。',
        approx: {
          id: 'A1',
          drop: '主瓣的真实形状与全部副瓣功率',
          condition: '单一窄主瓣且副瓣较低；全向环形方向图不适用',
          meter: 'S2',
        },
        sandboxActionLabel: '同步 S2：10° 铅笔波束对比 Kraus',
        sandboxPreset: { patternId: 'cosq', hpbwDeg: 10 },
      },
      {
        id: 's7',
        depth: 'detail',
        tex: String.raw`\theta_1=\theta_2=10^\circ:\quad \text{Kraus}\ 412.5\ (26.15\ \mathrm{dBi})\qquad \cos^{q}\ \text{模型精确值}\ 365.6\ (25.63\ \mathrm{dBi})`,
        narration: '近似偏高约 0.5 dB——它把副瓣和主瓣裙边里的功率当作不存在。有副瓣的真实天线常再打七八折。',
      },
    ],
    recap: [
      '方向性系数 D = 4π/Ω_A 是纯几何量：波束越窄，峰值越高，但全球面总辐射功率守恒。',
      'Kraus 近似 41253/(θ₁°θ₂°) 只适用于低副瓣窄主瓣；全向环形方向图会出现明显偏差（A1）。',
    ],
  },

  D2: {
    id: 'D2',
    title: '形状之外的两处漏水：效率链、增益与 EIRP',
    gist: '区分 D（纯形状）、G（含欧姆/介质损耗）与 G_re（含端口失配），建立严格的功率守恒定量关系。',
    section: '3.2',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`P_{\mathrm{in}}\ \xrightarrow{\ \T{er}{e_r=1-|\Gamma|^{2}}\ }\ P_{\mathrm{acc}}\ \xrightarrow{\ \T{ecd}{e_{cd}}\ }\ P_{\mathrm{rad}}`,
        narration: '发射机送来的功率，先在端口被弹回一部分；进了天线的，又有一部分在导体和介质里变成热。',
        sandboxActionLabel: '同步 S3：典型效率链示例',
        sandboxPreset: { pinDbm: 30, gammaMag: 0.2, ecdLinear: 0.8, dDbi: 6 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\boxed{G=e_{cd}\,D}=\frac{4\pi\,U_{\max}}{P_{\mathrm{acc}}}`,
        narration: '增益的定义和方向性系数只差一个字：分母从"辐射出去的功率"换成"天线接受的功率"。于是欧姆损耗被算了进来。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`G_{\mathrm{re}}=\big(1-|\Gamma|^{2}\big)\,e_{cd}\,D=\frac{4\pi\,U_{\max}}{P_{\mathrm{in}}}`,
        narration: '再把端口失配也算进来，叫实现增益。IEEE 的"增益"不含失配——所以读规格书时要看清楚。',
        checkpoint: {
          type: 'mcq',
          prompt: '把一副天线的导线从铜换成超导体（其余不变），下列哪个量不变？',
          options: ['A. 方向性系数', 'B. 增益', 'C. 辐射效率', 'D. 都会变'],
          answer: 'A',
          feedback: {
            A: '正确！方向性系数只取决于电流分布形状；导线损耗归零只改变 e_cd 和 G。',
            B: '增益 G = e_cd·D 含欧姆损耗，换超导体后会升高。',
            C: '欧姆损耗消失，辐射效率会升到 1。',
            D: '方向性系数与导体电导率无关。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`G_{\mathrm{dBi}}=D_{\mathrm{dBi}}+10\log_{10}e_{cd},\qquad G_{\mathrm{dBd}}=G_{\mathrm{dBi}}-2.15`,
        narration: '换成 dB，乘法变加法。dBd 以半波振子为参照，数值总比 dBi 小 2.15。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\boxed{\mathrm{EIRP}=P_{\mathrm{in}}\,G_{\mathrm{re}}}\qquad \mathrm{EIRP_{dBm}}=P_{\mathrm{in,dBm}}+10\log_{10}(1-|\Gamma|^{2})+10\log_{10}e_{cd}+D_{\mathrm{dBi}}`,
        narration: '等效全向辐射功率：一个假想的各向同性天线要发多大功率，才能在主瓣方向造出同样强的场。法规限制的通常就是它。',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: String.raw`P_{\mathrm{in}}=30\ \mathrm{dBm},\ |\Gamma|=0.2,\ e_{cd}=0.8,\ D=6\ \mathrm{dBi}:\quad 30-0.18-0.97+6=34.85\ \mathrm{dBm}`,
        narration: '逐级相加。天线没有"放大"任何东西：总辐射功率只有 28.85 dBm，比输入还少。',
      },
    ],
    recap: [
      'IEEE 标准中 Gain 不含端口失配，Realized Gain 才同时扣除了端口反射与欧姆损耗。',
      'EIRP 是主瓣方向的等效功率（空心柱），真实总辐射功率永远满足 P_rad ≤ P_in。',
    ],
  },

  D3: {
    id: 'D3',
    title: '两个正弦，一个椭圆：极化椭圆与极化失配',
    gist: '由正交分量幅度比与相位差 δ 唯一决定轴比 AR、倾角 τ、旋向（IEEE 约定）以及失配因子 PLF。',
    section: '3.3',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\mathcal E_x(t)=E_1\cos\omega t,\qquad \mathcal E_y(t)=E_2\cos(\omega t+\T{delta}{\delta})`,
        narration: '在垂直于传播方向的平面里，电场只有两个分量。它们同频，但幅度和相位可以不同。',
        sandboxActionLabel: '同步 S4：等幅同相 45° 线极化',
        sandboxPreset: { ratio: 1.0, deltaDeg: 0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\Big(\frac{\mathcal E_x}{E_1}\Big)^{2}-2\,\frac{\mathcal E_x\mathcal E_y}{E_1E_2}\cos\delta+\Big(\frac{\mathcal E_y}{E_2}\Big)^{2}=\sin^{2}\delta`,
        narration: '消去时间 t。这是一个椭圆的方程——电场矢量的端点永远在一个椭圆上跑。',
        why: '把 E_y/E_2 展开为 cosωt cosδ − sinωt sinδ，利用 E_x/E_1 = cosωt 与 sin²ωt = 1 − cos²ωt 消去 ωt 即得。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\delta=0,\pi:\ \text{线极化}\qquad E_1=E_2,\ \delta=\pm90^\circ:\ \text{圆极化}\qquad\text{其余：椭圆极化}`,
        narration: '两个特例：同相（或反相）退化成直线；等幅且正交相位，成为正圆。',
        sandboxActionLabel: '同步 S4：右旋圆极化 RHCP (δ = −90°)',
        sandboxPreset: { ratio: 1.0, deltaDeg: -90 },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{aligned}\mathrm{OA},\mathrm{OB}&=\sqrt{\tfrac12\Big[E_1^{2}+E_2^{2}\pm\sqrt{E_1^{4}+E_2^{4}+2E_1^{2}E_2^{2}\cos2\delta}\Big]}\\ \T{ar}{\mathrm{AR}}&=\frac{\mathrm{OA}}{\mathrm{OB}}\ge1,\qquad \tan2\tau=\frac{2E_1E_2\cos\delta}{E_1^{2}-E_2^{2}}\end{aligned}`,
        narration: '椭圆的长短半轴、轴比和倾角，都由 E₁、E₂、δ 三个数决定。',
        checkpoint: {
          type: 'numeric',
          prompt: 'E₁ = E₂，δ = −90°。轴比 AR 是多少 dB？',
          answer: 0,
          tolerance: 0.01,
          feedback: {
            correct: '长短轴相等，AR = 1，即 20 log₁₀(1) = 0 dB——完美的圆。',
            wrong: '提示：OA = OB 时 AR = 1，换算成 dB 是 20 log₁₀(1)。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\delta<0\ (y\ \text{滞后}):\ \text{右旋 RH}\qquad\delta>0\ (y\ \text{超前}):\ \text{左旋 LH}\qquad(\text{顺传播方向看，波沿 }+z)`,
        narration: '旋向看谁领先。顺着波飞走的方向看过去，顺时针转是右旋。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\hat{\boldsymbol\rho}_w=\frac{\hat{\mathbf x}E_1+\hat{\mathbf y}E_2e^{j\delta}}{\sqrt{E_1^{2}+E_2^{2}}},\qquad \boxed{\mathrm{PLF}=\big|\hat{\boldsymbol\rho}_a^{\,*}\!\cdot\hat{\boldsymbol\rho}_w\big|^{2}}`,
        narration: '把来波和接收天线的极化各写成一个单位复矢量。它们的内积的模平方，就是天线能收下的功率比例。',
        sandboxActionLabel: '展开 S4 接收端失配面板',
        sandboxPreset: { showReceiver: true },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\begin{array}{l|c}\text{线 对 线，夹角 }\psi & \cos^{2}\psi\\ \text{线 对 圆} & \tfrac12\ (-3.01\ \mathrm{dB})\\ \text{同旋圆对圆} & 1\\ \text{反旋圆对圆} & 0\\ \text{轴比 AR 的椭圆对同旋理想圆} & \tfrac12+\dfrac{\mathrm{AR}}{\mathrm{AR}^{2}+1}\end{array}`,
        narration: '五个最常用的结果。注意最后一行：轴比 3 dB 的"不太圆"的天线，对理想圆极化波只损失 0.125 dB。',
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`\mathrm{XPD}=20\log_{10}\frac{\mathrm{AR}+1}{\mathrm{AR}-1}`,
        narration: '轴比也可以换算成"混入了多少反旋分量"：AR = 3 dB 对应交叉极化鉴别度 15.3 dB，AR = 1 dB 对应 24.8 dB。',
      },
    ],
    recap: [
      'IEEE 约定永远是"顺着波传播方向看，顺时针为右旋 RHCP"，换视角不改变旋向名称。',
      'AR = 3 dB 的圆极化对理想同旋波仅损失 0.125 dB，但若旋向相反则完全正交归零。',
    ],
  },

  D4: {
    id: 'D4',
    title: '端口上的四种说法与带宽：阻抗、反射与 Q',
    gist: '|Γ|、VSWR、RL、失配损耗是同一个物理量的四种方言；谐振 Q 值越高，带宽越窄。',
    section: '3.4',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`Z_A=R_A+jX_A=(R_r+R_L)+jX_A`,
        narration: '天线的输入阻抗：实部里一份是辐射电阻、一份是损耗电阻；虚部是近场储能留下的电抗。',
        sandboxActionLabel: '同步 S5：半波振子 73.08 + j42.52 Ω',
        sandboxPreset: { mode: 'fixed', r: 73.08, x: 42.52 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\boxed{\Gamma=\frac{Z_A-Z_0}{Z_A+Z_0}}\qquad\big(S_{11}=\Gamma\ \text{对单端口天线}\big)`,
        narration: '接在特性阻抗 Z₀ 的馈线上，入射波的一部分被反射。反射系数是个复数，史密斯圆图就是它的复平面。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\mathrm{VSWR}=\frac{1+|\Gamma|}{1-|\Gamma|},\qquad \mathrm{RL}=-20\log_{10}|\Gamma|,\qquad \text{失配损耗}=-10\log_{10}\big(1-|\Gamma|^{2}\big)`,
        narration: '同一个 |Γ| 的三种"方言"：驻波比、回波损耗、失配损耗。',
        checkpoint: {
          type: 'numeric',
          prompt: 'VSWR = 2 时，有百分之多少的功率被反射？',
          answer: 11.1,
          tolerance: 0.3,
          feedback: {
            correct: '|Γ| = (2−1)/(2+1) = 1/3，|Γ|² = 1/9 = 11.1%。真正进入天线的还有 88.9%，只损失 0.51 dB。',
            wrong: '提示：先由 VSWR = 2 求出 |Γ| = 1/3，反射功率占比为 |Γ|² × 100%。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{array}{c|ccccc}|\Gamma| & 0.1 & 0.2 & 1/3 & 0.5 & 0.707\\\hline \mathrm{VSWR} & 1.22 & 1.50 & 2.00 & 3.00 & 5.83\\ \mathrm{RL/dB} & 20.0 & 14.0 & 9.54 & 6.02 & 3.01\\ \text{失配损耗/dB} & 0.044 & 0.177 & 0.512 & 1.249 & 3.010\end{array}`,
        narration: '值得背下来的一张表。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\text{谐振附近：}\quad Z_A(f)\approx R_A\Big[1+jQ\Big(\frac{f}{f_0}-\frac{f_0}{f}\Big)\Big]`,
        narration: '多数天线在工作频率附近像一个串联（或并联）谐振电路。Q 越高，电抗随频率跑得越快。',
        approx: {
          id: 'A2',
          drop: '高阶谐振与 R_A 随频率的变化',
          condition: '单一孤立谐振、|f − f₀|/f₀ ≪ 1',
          meter: 'S5',
        },
        sandboxActionLabel: '同步 S5：串联谐振 R=50 Ω, Q=10',
        sandboxPreset: { mode: 'series_rlc', r: 50, q: 10 },
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\boxed{\mathrm{FBW}=\frac{s-1}{Q\sqrt{s}}}\qquad(\text{谐振处匹配，带内}\ \mathrm{VSWR}\le s)`,
        narration: '于是带宽和 Q 成反比。VSWR ≤ 2 时，相对带宽约为 0.707/Q。',
        checkpoint: {
          type: 'numeric',
          prompt: 'Q = 20 的天线，VSWR ≤ 2 的相对带宽约为百分之几？',
          answer: 3.54,
          tolerance: 0.1,
          feedback: {
            correct: '(2 − 1) / (20 × √2) = 3.54%。',
            wrong: '提示：代入 FBW = (s−1)/(Q√s) = 1/(20√2)，再乘 100%。',
          },
        },
      },
      {
        id: 's7',
        depth: 'detail',
        tex: String.raw`Q=\frac{\omega\,W_{\text{储}}}{P_{\mathrm{rad}}+P_{\text{损}}}`,
        narration: 'Q 是储能与每周期耗能之比。近场储能越多、辐射越弱，Q 越高、带宽越窄——电小天线的宿命。加损耗能降 Q、拓带宽，但效率跟着掉。',
      },
    ],
    recap: [
      'VSWR = 2 对应 |Γ| = 1/3、RL = 9.54 dB、失配损耗仅 0.51 dB，是最通用的工程验收线。',
      '匹配好不等于辐射好（50 Ω 假负载 VSWR = 1）；带宽与 Q 成反比。',
    ],
  },

  D5: {
    id: 'D5',
    title: '从基本振子推出 λ²/4π：有效口径与噪声温度',
    gist: '用互易性与基本振子证明对一切天线普适的 A_e = λ²G/(4π)，并引入天空/地面亮温与系统噪声。',
    section: '3.5',
    sandbox: 'S6',
    lo: 'LO6',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`P_r=\frac{|V_{oc}|^{2}}{8R_A}\qquad(\text{负载共轭匹配}\ Z_L=Z_A^{*})`,
        narration: '接收时，天线是一个带内阻的电压源。负载共轭匹配时拿到的功率最大。',
        why: '共轭匹配时总阻抗为 2R_A，回路电流峰值 I = V_oc/(2R_A)，负载平均功率 P_r = ½|I|²R_A = |V_oc|²/(8R_A)。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\boxed{A_e\equiv\frac{P_r}{S}}`,
        narration: '定义有效口径：收到的功率除以来波的功率密度。量纲是面积——相当于天线从波前上"截"下了多大一块。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\text{基本振子：}\ V_{oc}=E\,\ell,\qquad R_A=R_r=\eta\,\frac{2\pi}{3}\Big(\frac{\ell}{\lambda}\Big)^{2},\qquad S=\frac{|E|^{2}}{2\eta}`,
        narration: '拿第 2 章的基本振子来算（无耗、极化对准）。开路电压就是电场乘长度。',
        sandboxActionLabel: '同步 S6：基本振子捕获区',
        sandboxPreset: { antenna: 'hertz' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`A_e=\frac{|E|^{2}\ell^{2}}{8R_r}\cdot\frac{2\eta}{|E|^{2}}=\frac{\eta\,\ell^{2}}{4R_r}=\frac{3\lambda^{2}}{8\pi}=0.119\,\lambda^{2}`,
        narration: '长度 ℓ 消掉了！无论振子多短，它的有效口径都是 0.119λ²——只要你能把它匹配上。',
        checkpoint: {
          type: 'mcq',
          prompt: '把无耗基本振子的长度减半并重新共轭匹配，有效口径如何变化？',
          options: ['A. 减半', 'B. 变为 1/4', 'C. 不变'],
          answer: 'C',
          feedback: {
            A: '开路电压减半，但辐射电阻同步降为 1/4，V²/R 不变。',
            B: '辐射电阻按 ℓ² 下降，与分子 ℓ² 精确抵消。代价是 Q 剧增、带宽变窄、对损耗极敏感。',
            C: '正确！长度 ℓ 精确消去，A_e 恒为 0.119λ²——真正变难的是带宽与损耗效率。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\frac{A_e}{D}=\frac{3\lambda^{2}/8\pi}{3/2}=\frac{\lambda^{2}}{4\pi}`,
        narration: '除以它的方向性系数 1.5，得到一个不含任何天线细节的常数。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\boxed{A_e=\frac{\lambda^{2}}{4\pi}\,G}`,
        narration: '互易定理与热力学保证这个比值对所有天线相同。发射时的增益和接收时的口径，是同一件事的两种说法。',
        why: '把两副任意天线互为收发，互易性要求 G₁A₂ = G₂A₁，故 A_e/G 为普适常数；用基本振子定出其值为 λ²/4π。含损耗时将 D 替换为 G。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\eta_{ap}=\frac{A_e}{A_{\text{物理}}}\qquad\text{（抛物面}\ 0.5\text{–}0.7\text{；线天线可远大于}\ 1\text{）}`,
        narration: '对口径天线，有效口径比物理面积小——口径效率。对线天线，物理"面积"几乎为零，这个比值没有意义。',
        sandboxActionLabel: '同步 S6：1 m 抛物面口径对比',
        sandboxPreset: { antenna: 'dish_1m' },
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`V_{oc}=\mathbf E\cdot\mathbf h_e,\qquad \text{半波振子}\ h_e=\frac{\lambda}{\pi};\qquad \frac{|V_{oc}|^{2}}{8R_r}=S\,A_e\ \checkmark`,
        narration: '有效长度是同一件事的电压版本。两种方法计算所得接收功率严格相等，可在仿真实验中验证。',
      },
      {
        id: 's9',
        depth: 'core',
        tex: String.raw`T_A=\frac{1}{4\pi}\oint T_B(\theta,\varphi)\,D(\theta,\varphi)\,d\Omega,\qquad T_a=e_{cd}T_A+(1-e_{cd})T_0,\qquad N=k\,T_{\mathrm{sys}}B`,
        narration: '天线看到的"亮温"按方向图加权平均，是天线噪声温度。天线自己的损耗也是噪声源。噪声功率正比于系统噪声温度和带宽。',
      },
    ],
    recap: [
      '关系式 A_e = λ²G/(4π) 贯通了发射增益与接收有效面积；细导线也能拥有远超自身截面的捕获区。',
      '欧姆损耗既衰减信号，又按 (1−e_cd)T₀ 往系统里注入热噪声。',
    ],
  },

  D6: {
    id: 'D6',
    title: '把全章装进一个公式：弗里斯传输方程与雷达方程',
    gist: '发射功率密度乘以接收有效口径即得弗里斯方程；看穿 FSPL 中 f² 的"口径幻觉"，并推广到双向 R⁻⁴ 雷达方程。',
    section: '3.6',
    sandbox: 'S7',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`S=\frac{P_t}{4\pi d^{2}}`,
        narration: '先让发射机接一个各向同性天线：功率均匀铺在半径 d 的球面上。',
        sandboxActionLabel: '同步 S7：Wi-Fi 100 m 预设',
        sandboxPreset: { preset: 'wifi' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`S=\frac{P_t\,\T{gt}{G_t}}{4\pi d^{2}}=\frac{\mathrm{EIRP}}{4\pi d^{2}}`,
        narration: '换成有增益的天线并对准对方：主瓣方向的功率密度提高 G_t 倍。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`P_r=S\cdot A_{er}=\frac{P_tG_t}{4\pi d^{2}}\cdot\frac{\lambda^{2}\,\T{gr}{G_r}}{4\pi}`,
        narration: '接收天线从波前上截下有效口径那么大的一块。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\boxed{\frac{P_r}{P_t}=G_t\,G_r\Big(\frac{\lambda}{4\pi d}\Big)^{2}}`,
        narration: '弗里斯传输方程。',
        checkpoint: {
          type: 'mcq',
          prompt: '其余不变，距离增加到原来的 10 倍，接收功率下降多少？',
          options: ['A. 10 dB', 'B. 20 dB', 'C. 40 dB'],
          answer: 'B',
          feedback: {
            A: '功率密度按距离平方反比衰减，不是一次方。',
            B: '正确！10² = 100 倍，即 −20 dB。',
            C: '40 dB 是雷达方程的往返 R⁻⁴ 规律。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`P_{r,\mathrm{dBm}}=P_{t,\mathrm{dBm}}+G_{t,\mathrm{dBi}}+G_{r,\mathrm{dBi}}-\underbrace{20\log_{10}\frac{4\pi d}{\lambda}}_{\mathrm{FSPL}},\qquad \mathrm{FSPL}=32.45+20\log_{10}f_{\mathrm{MHz}}+20\log_{10}d_{\mathrm{km}}`,
        narration: 'dB 形式：发射功率，加两个增益，减去自由空间路径损耗。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\frac{P_r}{P_t}=\frac{A_{et}\,A_{er}}{\lambda^{2}d^{2}}`,
        narration: '同一个公式的口径形式。FSPL 里的"频率平方"并不是空间在吃高频——它只是把"固定增益"换算成口径时多出来的。口径固定时，频率越高收得越多。',
        sandboxActionLabel: '同步 S7：切换至固定口径模式',
        sandboxPreset: { apertureMode: 'fixed_aperture' },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\frac{P_r}{P_t}=\big(1-|\Gamma_t|^{2}\big)\big(1-|\Gamma_r|^{2}\big)\,\mathrm{PLF}\;G_tG_r\Big(\frac{\lambda}{4\pi d}\Big)^{2}`,
        narration: '进一步计入 3.3 与 3.4 节讨论的两项实际损耗：端口阻抗失配与极化失配。前提仍是远场、自由空间、主瓣对准。',
        approx: {
          id: 'A3',
          drop: '近场效应',
          condition: 'd ≥ 2D_a²/λ（两端天线都满足）',
          meter: 'ch02.S5 / S7',
        },
        extraApprox: [
          {
            id: 'A4',
            drop: '地面反射、遮挡、大气与多径',
            condition: '自由空间',
            meter: 'S7 待解锁槽位（第 9–12 章）',
          },
        ],
      },
      {
        id: 's8',
        depth: 'core',
        tex: String.raw`\mathrm{SNR}=\frac{P_r}{k\,T_{\mathrm{sys}}\,B},\qquad kT_0=-174\ \mathrm{dBm/Hz}`,
        narration: '收到多少不是终点，比噪声高出多少才是。',
      },
      {
        id: 's9',
        depth: 'core',
        tex: String.raw`\boxed{P_r=\frac{P_tG^{2}\lambda^{2}\sigma}{(4\pi)^{3}R^{4}}}`,
        narration: '雷达：功率先飞到目标，被截面积 σ 截下并向四周重新辐射，再飞回来。路径走了两遍，所以是距离的四次方。',
        why: '目标处功率密度 P_t G / (4πR²)；截获功率乘 σ；各向同性再辐射后回到雷达的密度再除以 4πR²；再乘接收口径 λ²G/(4π)。',
        approx: {
          id: 'A5',
          drop: '目标的方向性散射、起伏与杂波',
          condition: '点目标、单基地、自由空间',
          meter: 'S7 雷达模式',
        },
        sandboxActionLabel: '同步 S7：切到 X 波段雷达模式',
        sandboxPreset: { preset: 'x_radar' },
      },
    ],
    recap: [
      '固定增益时高频收得少（接收口径 ∝ λ² 变小），固定口径时高频反而收得多（1/λ² 胜出）。',
      '单程通信距离翻倍丢 6.02 dB；双程雷达距离翻倍丢 12.04 dB，功率须提高 16 倍。',
    ],
  },
};

// ============================================================
// Spec §7.7 Approximation Ledger A1–A5
// ============================================================
export interface Ch03ApproxRow {
  id: string;
  source: string;
  dropped: string;
  condition: string;
  meter: string;
  targetSandbox: string;
  preset: Record<string, unknown>;
}

export const CH03_APPROX_LEDGER: Ch03ApproxRow[] = [
  {
    id: 'A1',
    source: 'D1-s6',
    dropped: '主瓣真实形状与全部副瓣功率（Kraus 近似 41253/θ₁θ₂）',
    condition: '单一窄主瓣且低副瓣（全向环形方向图不适用）',
    meter: 'S2：Kraus 近似 vs 数值积分并列读数',
    targetSandbox: 'S2',
    preset: { patternId: 'halfwave' },
  },
  {
    id: 'A2',
    source: 'D4-s5',
    dropped: '高阶谐振与辐射电阻 R_A(f) 随频率的变化',
    condition: '单一孤立谐振、窄带 |f − f₀|/f₀ ≪ 1',
    meter: 'S5：串联 RLC 模型扫频与带宽对比',
    targetSandbox: 'S5',
    preset: { mode: 'series_rlc', r: 50, q: 10 },
  },
  {
    id: 'A3',
    source: 'D6-s7',
    dropped: '近场电磁耦合与球面波阵面相位差',
    condition: '远场条件 d ≥ 2D_a²/λ（两端均须满足）',
    meter: 'S7：距离低于 2D_a²/λ 时自动触发琥珀色近场警告',
    targetSandbox: 'S7',
    preset: { apertureMode: 'fixed_aperture', txDiamM: 1.5, rxDiamM: 1.5, distanceM: 5, freqHz: 10e9 },
  },
  {
    id: 'A4',
    source: 'D6-s7',
    dropped: '地面反射、绕射遮挡、大气雨衰与多径阴影',
    condition: '理想自由空间',
    meter: 'S7：第 9 / 10 / 12 章"待解锁槽位"',
    targetSandbox: 'S7',
    preset: { preset: 'ble' },
  },
  {
    id: 'A5',
    source: 'D6-s9',
    dropped: '目标的方向性散射（RCS 随姿态起伏）与地海杂波',
    condition: '点目标、单基地、自由空间',
    meter: 'S7：雷达模式',
    targetSandbox: 'S7',
    preset: { preset: 'x_radar' },
  },
];

// ============================================================
// Spec §10.6 Misconception Library M1–M9
// ============================================================
export const CH03_MISCONCEPTIONS: MisconceptionItem[] = [
  {
    id: 'M1',
    section: '3.2',
    myth: '“天线有 10 dBi 增益，所以它把信号放大了 10 倍。”',
    truth: '天线是无源器件，总辐射功率永远不超过输入功率。增益只是把能量从别的不需要的方向"挪"到了主瓣方向。',
    question: '在 S3 里把 D 从 0 dBi 拖到 20 dBi，"辐射功率 P_rad"那根实心柱动了吗？动的是哪一根空心柱？',
    targetSandbox: 'S3',
    preset: { pinDbm: 30, gammaMag: 0, ecdLinear: 1, dDbi: 20 },
    actionLabel: '在 S3 中拉高 D 到 20 dBi 反证',
  },
  {
    id: 'M2',
    section: '3.2',
    myth: '“方向性系数和增益是同一个东西的两种叫法。”',
    truth: 'G = e_cd · D。电小天线（如 ℓ = λ/50 三角电流振子配 0.5 Ω 损耗电阻）可能 D = 1.76 dBi，但效率只有 13.6%（−8.66 dB），增益骤降至 −6.90 dBi。',
    question: '把 S3 的辐射效率拖到 14%，方向图形状（D）变了吗？增益 G 变成了多少？',
    targetSandbox: 'S3',
    preset: { pinDbm: 30, gammaMag: 0, ecdLinear: 0.14, dDbi: 1.76 },
    actionLabel: '在 S3 演示 14% 效率的电小天线',
  },
  {
    id: 'M3',
    section: '3.2',
    myth: '“8 dBd 和 8 dBi 差不多，可以混着用。”',
    truth: '二者相差 2.15 dB（1.64 倍功率）。链路预算里漏掉这 2.15 dB，相当于白白错算了近 40% 的发射功率或 28% 的通信距离。',
    question: '同一副天线，用 dBi 标称是 10.15 dBi，换成 dBd 标称应该是多少？',
    targetSandbox: 'S2',
    preset: { patternId: 'halfwave' },
    actionLabel: '在 S2 查看半波振子 2.15 dBi 参照',
  },
  {
    id: 'M4',
    section: '3.3',
    myth: '“线极化收圆极化要白白丢 3 dB，所以圆极化链路一定不如线极化。”',
    truth: '圆极化拿一端固定 −3.01 dB 换掉了姿态滚转、电离层法拉第旋转导致线对线骤降至 −∞ 的致命风险；且两端同用 RHCP 时 PLF = 1（0 dB 损失）。',
    question: '在 S4 里把接收端设为水平线极化，对比来波为旋转线极化 vs RHCP：哪条 PLF 曲线会直接归零？',
    targetSandbox: 'S4',
    preset: { ratio: 1, deltaDeg: -90, showReceiver: true, rxType: 'linear', rxTiltDeg: 0 },
    actionLabel: '在 S4 对比线对圆 −3.01 dB 稳定性',
  },
  {
    id: 'M5',
    section: '3.4',
    myth: '“VSWR 很低，说明天线性能好、效率高。”',
    truth: 'VSWR 只反映端口是否反射，不关心能量是辐射出去了还是变成了热。一只 50 Ω 假负载电阻的 VSWR = 1.00，但辐射效率为 0%。',
    question: '在 S5 切到 50 Ω 假负载预设：它的 |S₁₁| 是多少？它是好天线吗？',
    targetSandbox: 'S5',
    preset: { mode: 'dummy50' },
    actionLabel: '在 S5 载入 50 Ω 假负载反证',
  },
  {
    id: 'M6',
    section: '3.5',
    myth: '“细导线天线没有面积，所以接收能力很弱；有效口径就是物理面积。”',
    truth: 'A_e = λ²G/(4π) 与导线粗细无关：无耗基本振子无论多短，共轭匹配后的有效口径恒为 0.119λ²（300 MHz 下约两张 A4 纸大）。',
    question: '在 S6 里把基本振子从 λ/10 缩到 λ/100，捕获区面积变小了吗？真正变难的是什么？',
    targetSandbox: 'S6',
    preset: { antenna: 'hertz', freqMhz: 300, hertzEllLam: 0.01 },
    actionLabel: '在 S6 查看细导线捕获区',
  },
  {
    id: 'M7',
    section: '3.6',
    myth: '“频率越高，电波在空气里衰减越厉害——FSPL 就是空气吸收。”',
    truth: '自由空间不吸收一毫瓦能量。FSPL 里的 f² 来自"固定增益"下接收天线有效口径 A_e ∝ λ² 变小。若两端保持固定物理口径，3.5 → 28 GHz 接收功率反而大涨 +18.07 dB！',
    question: '在 S7 切换"固定增益"和"固定口径"，同样把频率从 3.5 GHz 拉到 28 GHz，为何接收功率一跌一涨？',
    targetSandbox: 'S7',
    preset: { apertureMode: 'fixed_aperture', freqHz: 28e9, distanceM: 100, txDiamM: 0.112838, rxDiamM: 0.112838, txEtaAp: 1, rxEtaAp: 1 },
    actionLabel: '在 S7 一键验证固定口径高频反涨',
  },
  {
    id: 'M8',
    section: '3.6',
    myth: '“发射功率翻一倍，通信距离和雷达探测距离就翻一倍。”',
    truth: '自由空间单程通信 d ∝ √P（功率 ×2，距离只 ×1.41）；雷达双程 R ∝ P^(1/4)（功率须 ×16 即 +12.04 dB，距离才翻倍）。',
    question: '在 S7 把功率加 3 dB，通信模式最大距离乘了多少？雷达模式呢？',
    targetSandbox: 'S7',
    preset: { preset: 'x_radar' },
    actionLabel: '在 S7 雷达模式检验四次方律',
  },
  {
    id: 'M9',
    section: '3.1',
    myth: '“副瓣和后瓣的功率很小，画方向图时可以忽略。”',
    truth: '均匀圆口径主瓣只装了 83.8% 的总辐射功率（均匀线源 90.3%）；剩余 16.2% 散落在副瓣里，直接决定邻道干扰、雷达杂波与地面热噪声注入。',
    question: '在 S1 切到 10λ 均匀圆口径并打开"波束效率"：剩下的 16.2% 去了哪里？如果副瓣扫到 290 K 的地面会怎样？',
    targetSandbox: 'S1',
    preset: { patternId: 'uniformCircular', diamLambda: 10, scale: 'db' },
    actionLabel: '在 S1 查看 10λ 圆口径波束效率',
  },
];

// ============================================================
// Spec §10.6 Preset What-If Strip (5 items)
// ============================================================
export const CH03_WHATIFS: WhatIfItem[] = [
  {
    id: 'wi-1',
    question: '如果把抛物面直径加倍？',
    targetSandbox: 'S7',
    preset: { apertureMode: 'fixed_aperture', rxDiamM: 1.2, txDiamM: 1.2, freqHz: 12e9, distanceM: 38_000_000 },
    phenomenon: '单端接收增益骤增 +6.02 dB（口径面积 ×4），HPBW 严格减半。',
    why: 'G = η_ap (π D_a / λ)² ∝ D_a²，而 HPBW ≈ 70λ/D_a ∝ 1/D_a。',
    tradeoff: '波束变窄一半意味着风载晃动或指向偏差更容易掉出 −3 dB 主瓣，伺服跟踪成本上升。',
  },
  {
    id: 'wi-2',
    question: '如果两端都换成同旋圆极化？',
    targetSandbox: 'S4',
    preset: { ratio: 1, deltaDeg: -90, showReceiver: true, rxType: 'RHCP' },
    phenomenon: 'PLF = 1.00（0.00 dB 损耗），且绕传播轴任意旋转天线，接收功率完全不变。',
    why: 'RHCP 单位矢量是绕 z 轴旋转算符的特征态，旋转只引入全局相位，不改变内积模平方。',
    tradeoff: '需要双馈正交移相或切角贴片结构，轴比带宽（AR < 3 dB 带宽）往往比阻抗带宽更窄。',
  },
  {
    id: 'wi-3',
    question: '如果 VSWR 从 1.5 恶化到 3.0？',
    targetSandbox: 'S3',
    preset: { pinDbm: 30, gammaMag: 0.5, ecdLinear: 0.85, dDbi: 8 },
    phenomenon: '反射功率比例从 4% 迅速升至 25%，失配损耗从 0.18 dB 增至 1.25 dB（EIRP 掉 1.07 dB）。',
    why: 'VSWR = 3 对应 |Γ| = 0.5，进入天线的比例仅剩 1 − |Γ|² = 75%。',
    tradeoff: '不仅少辐射 1 dB，弹回发射机的 25% 功率还可能拉偏功放负载牵引甚至烧毁末级晶体管。',
  },
  {
    id: 'wi-4',
    question: '如果信号带宽从 20 MHz 扩到 160 MHz？',
    targetSandbox: 'S7',
    preset: { preset: 'wifi', bwHz: 160e6 },
    phenomenon: '热噪声底立刻抬升 +9.03 dB（从 −94.96 dBm 升至 −85.93 dBm），SNR 同步下降 9.03 dB。',
    why: 'N = k T_sys B，噪声功率与带宽成正比，8 倍带宽即 +10 log₁₀(8) = +9.03 dB。',
    tradeoff: '更宽的带宽换来更高峰值速率，但覆盖半径缩水到原来的 1/√8 ≈ 35%。',
  },
  {
    id: 'wi-5',
    question: '如果雷达目标 RCS 小 100 倍（−20 dBsm）？',
    targetSandbox: 'S7',
    preset: { preset: 'x_radar', sigmaDbsm: -20 },
    phenomenon: '回波功率骤降 20 dB，但最大探测距离 R_max 只缩水到原来的 1/3.16（从 8.20 km 缩至 2.59 km）。',
    why: 'R_max ∝ σ^(1/4)，RCS 降为 1/100 对应 100^(-1/4) = 1/√10 ≈ 0.316。',
    tradeoff: '隐身飞机要让雷达探测距离减半，必须把 RCS 压低整整 16 倍（−12 dB）！',
  },
];

// ============================================================
// Spec §11.1 Micro-Checks MC-1 ~ MC-20
// ============================================================
export const CH03_MICRO_CHECKS: MicroCheckSpec[] = [
  // 3.1
  {
    id: 'MC-1',
    section: '3.1',
    lo: 'LO1',
    kind: 'hpbw-click',
    prompt: '在下方极坐标 dB 方向图上，点出主瓣两侧的两个半功率点（−3 dB 点）：',
    explanation: '半功率点即功率降到主瓣峰值一半（−3.01 dB）的两个方向，二者之间的夹角就是 HPBW。',
  },
  {
    id: 'MC-2',
    section: '3.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '竖直放置（沿 z 轴）的半波振子，在水平面（xy 平面）内的方向图形状是？',
    options: ['A. 8 字形（双向）', 'B. 一个正圆（全向，H 面）', 'C. 单向铅笔波束', 'D. 四叶草形'],
    answer: 'B',
    explanation: '磁场线绕竖直振子呈同心圆，水平面即 H 面，各方位 φ 辐射强度完全相等，呈全向圆形。',
  },
  {
    id: 'MC-3',
    section: '3.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '某定向天线的第一副瓣电平为 −20 dBc，该副瓣功率是主瓣峰值功率的百分之几？',
    answer: 1,
    tolerance: 0.05,
    unit: '%',
    explanation: '10^(−20/10) = 0.01 = 1%（场强则是主瓣的 10%）。',
  },
  {
    id: 'MC-4',
    section: '3.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '为什么天线工程中方向图几乎总是用 dB 刻度绘制？',
    options: [
      'A. dB 刻度能把天线增益画得更大',
      'B. 线性刻度下 −20 dB 以下的副瓣几乎贴在原点看不见，而它们决定干扰、杂波与噪声温度',
      'C. 极坐标只能画对数坐标',
      'D. 只有 dB 刻度才能读出峰值方向',
    ],
    answer: 'B',
    misconceptionId: 'M9',
    explanation: '线性刻度会把 1%（−20 dB）和 0.1%（−30 dB）的副瓣压扁到肉眼难辨，而这些副瓣恰恰是雷达杂波与地面噪声入口（关联 M9）。',
  },

  // 3.2
  {
    id: 'MC-5',
    section: '3.2',
    lo: 'LO2',
    kind: 'numeric',
    prompt: '某天线的波束立体角 Ω_A = 0.1257 sr，其方向性系数 D 约为多少 dBi？',
    answer: 20,
    tolerance: 0.2,
    unit: 'dBi',
    explanation: 'D = 4π / 0.1257 ≈ 100，即 10 log₁₀(100) = 20.0 dBi。',
  },
  {
    id: 'MC-6',
    section: '3.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '窄波束天线的两个主切面半功率波束宽度（θ₁、θ₂）同时减半，其方向性系数大约增加多少？',
    options: ['A. +3 dB（2 倍）', 'B. +6 dB（4 倍）', 'C. +9 dB（8 倍）', 'D. 不变'],
    answer: 'B',
    explanation: '由 Kraus 估算 D ≈ 41253/(θ₁θ₂)，θ₁ 与 θ₂ 各减半则 Ω_A 变为 1/4，D 增至 4 倍（+6.02 dB）。',
  },
  {
    id: 'MC-7',
    section: '3.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '一副无耗天线的增益为 10 dBi，它的总辐射功率 P_rad 与输入功率 P_in 相比？',
    options: ['A. P_rad 是 P_in 的 10 倍', 'B. 相等（P_rad = P_in）', 'C. P_rad 是 P_in 的 1/10', 'D. 取决于工作频率'],
    answer: 'B',
    misconceptionId: 'M1',
    explanation: '天线没有电源！10 dBi 只是把能量在空间重新集中，无耗且匹配时总辐射功率严格等于输入功率（常见误区 M1）。',
  },
  {
    id: 'MC-8',
    section: '3.2',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '某天线方向性系数 D = 6 dBi，辐射效率 e_cd = 50%，它的增益 G 是？',
    options: ['A. 6 dBi', 'B. 3 dBi', 'C. 12 dBi', 'D. 0 dBi'],
    answer: 'B',
    misconceptionId: 'M2',
    explanation: '50% 效率对应 10 log₁₀(0.5) = −3.01 dB，故 G = 6 − 3.01 ≈ 3 dBi（常见误区 M2）。',
  },
  {
    id: 'MC-9',
    section: '3.2',
    lo: 'LO3',
    kind: 'numeric',
    prompt: '发射机输出 20 dBm，接一副实现增益 G_re = 5 dBi 的天线，EIRP 是多少 dBm？',
    answer: 25,
    tolerance: 0.1,
    unit: 'dBm',
    explanation: 'EIRP_dBm = P_in,dBm + G_re,dBi = 20 + 5 = 25 dBm。',
  },

  // 3.3
  {
    id: 'MC-10',
    section: '3.3',
    lo: 'LO4',
    kind: 'pol-delta-drag',
    prompt: '拖动相位差 δ，使等幅两分量（E₁ = E₂，波沿 +z 远离你）合成左旋圆极化（LHCP）：',
    targetDeg: 90,
    tolerance: 5,
    explanation: '在 IEEE 约定下（波沿 +z），δ = +90°（y 分量超前 x 90°）时顺传播方向看逆时针旋转，为 LHCP。',
  },
  {
    id: 'MC-11',
    section: '3.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '用水平线极化天线接收右旋圆极化波（RHCP），极化失配损失是多少？',
    options: [
      'A. 0 dB',
      'B. 3.01 dB，且与天线绕视轴的转角无关',
      'C. 取决于天线倾角，转 90° 会完全收不到',
      'D. 无穷大（完全正交）',
    ],
    answer: 'B',
    misconceptionId: 'M4',
    explanation: '任何线极化对理想圆极化的 PLF 恒为 1/2（−3.01 dB），且绕视轴旋转任意角度都稳如磐石。',
  },
  {
    id: 'MC-12',
    section: '3.3',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '两副线极化天线的极化方向夹角 ψ = 60°，极化失配因子 PLF 为？',
    options: ['A. 0.50 (−3.01 dB)', 'B. 0.75 (−1.25 dB)', 'C. 0.25 (−6.02 dB)', 'D. 0 (−∞ dB)'],
    answer: 'C',
    explanation: 'PLF = cos²(60°) = (0.5)² = 0.25，换算为 10 log₁₀(0.25) = −6.02 dB。',
  },

  // 3.4
  {
    id: 'MC-13',
    section: '3.4',
    lo: 'LO5',
    kind: 'pair',
    prompt: '将常见的三个 VSWR 数值与对应的回波损耗 RL（dB）一一配对：',
    pairItems: [
      { left: 'VSWR = 1.50（|Γ| = 0.20）', right: 'RL = 14.0 dB（反射 4%）' },
      { left: 'VSWR = 2.00（|Γ| = 1/3）', right: 'RL = 9.54 dB（反射 11.1%）' },
      { left: 'VSWR = 3.00（|Γ| = 0.50）', right: 'RL = 6.02 dB（反射 25%）' },
    ],
    explanation: '牢记这三组锚点（1.5↔14 dB，2.0↔9.5 dB，3.0↔6 dB），看任何规格书都能秒判匹配质量。',
  },
  {
    id: 'MC-14',
    section: '3.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '单一谐振天线的品质因数 Q 加倍（谐振处仍匹配），其 VSWR ≤ 2 相对阻抗带宽大约？',
    options: ['A. 加倍', 'B. 减半', 'C. 变为 1/4', 'D. 不变'],
    answer: 'B',
    explanation: 'FBW = (s − 1)/(Q√s) ∝ 1/Q，因此 Q 加倍时阻抗带宽严格减半。',
  },
  {
    id: 'MC-15',
    section: '3.4',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '把一只 50 Ω 电阻接在 50 Ω 馈线末端，测得全频段 VSWR = 1.00。它是一副好天线吗？',
    options: [
      'A. 是的，超宽带完美天线',
      'B. 不是：它只做到端口零反射，但把 100% 功率变成了热，辐射效率 e_cd = 0',
      'C. 是的，只是增益偏低',
      'D. 取决于电阻功率容量',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    explanation: '端口匹配只说明功率进去了，不说明功率辐射出去了（常见误区 M5）。',
  },

  // 3.5
  {
    id: 'MC-16',
    section: '3.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '无耗、共轭匹配的基本振子（赫兹偶极子），其最大有效口径 A_e 取决于什么？',
    options: [
      'A. 导线的物理截面积',
      'B. 导线长度 ℓ 的平方',
      'C. 只取决于波长（0.119λ²），与振子长度无关',
      'D. 来波电场强度的大小',
    ],
    answer: 'C',
    misconceptionId: 'M6',
    explanation: 'A_e = λ²D/(4π) = 3λ²/(8π) ≈ 0.119λ²，长度 ℓ 在 V_oc²/(8R_r) 中精确消去（常见误区 M6）。',
  },
  {
    id: 'MC-17',
    section: '3.5',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '把一副高增益抛物面天线的波束从晴朗天顶压低到地平线附近，天线噪声温度 T_A 通常会？',
    options: ['A. 显著降低', 'B. 显著升高（主瓣和副瓣看到了 290 K 的温暖地面）', 'C. 保持不变', 'D. 变为负值'],
    answer: 'B',
    explanation: 'T_A 是周围环境亮温按方向图加权的平均：冷天空约 10 K，地面约 290 K，波束越靠近地面 T_A 越高。',
  },

  // 3.6
  {
    id: 'MC-18',
    section: '3.6',
    lo: 'LO7',
    kind: 'numeric',
    prompt: '自由空间单程通信中，收发距离增加为原来的 2 倍（其余不变），接收功率变化多少 dB？（请带正负号）',
    answer: -6.02,
    tolerance: 0.1,
    unit: 'dB',
    explanation: 'P_r ∝ 1/d²，距离加倍对应 10 log₁₀(1/4) = −6.02 dB。',
  },
  {
    id: 'MC-19',
    section: '3.6',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '收发两端的物理口径面积保持固定（效率不变），把工作频率升高到原来的 4 倍，自由空间接收功率如何变化？',
    options: ['A. 下降 12 dB', 'B. 不变', 'C. 上升 12 dB', 'D. 下降 6 dB'],
    answer: 'C',
    misconceptionId: 'M7',
    explanation: '口径形式 P_r/P_t = A_et A_er / (λ² d²) ∝ f²：频率 ×4，λ 变为 1/4，接收功率大涨 16 倍（+12.04 dB，常见误区 M7）！',
  },
  {
    id: 'MC-20',
    section: '3.6',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '单基地雷达其余参数不变，要把最大探测距离 R_max 提高到原来的 2 倍，发射功率需提高多少？',
    options: ['A. 2 倍（+3 dB）', 'B. 4 倍（+6 dB）', 'C. 8 倍（+9 dB）', 'D. 16 倍（+12.04 dB）'],
    answer: 'D',
    misconceptionId: 'M8',
    explanation: '雷达方程 P_r ∝ P_t / R⁴，所以 R_max ∝ P_t^(1/4)，距离翻倍必须把发射功率提高 2⁴ = 16 倍（常见误区 M8）。',
  },
];

// ============================================================
// Spec §11.2 SRS Flashcards (SRS-01 ~ SRS-12)
// ============================================================
export interface Ch03SrsCard {
  id: string;
  conceptId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH03_SRS_CARDS: Ch03SrsCard[] = [
  { id: 'SRS-01', conceptId: 'c.directivity', front: 'D 与 Ω_A 的关系？窄波束 Kraus 估算式？', back: 'D = 4π / Ω_A；窄波束近似 D ≈ 41 253 / (θ₁° · θ₂°)。' },
  { id: 'SRS-02', conceptId: 'c.gain', front: 'D、G、G_re 三者的区别？', back: 'G = e_cd · D（含导体/介质损耗）；G_re = (1 − |Γ|²) · G（再扣端口失配）。', contrastPair: ['方向性系数', '增益'] },
  { id: 'SRS-03', conceptId: 'c.eirp', front: 'EIRP 是真实辐射出去的功率吗？', back: '不是；它是主瓣方向的“各向同性等效”功率 EIRP = P_in · G_re，真实总辐射功率 P_rad ≤ P_in。' },
  { id: 'SRS-04', conceptId: 'c.gain', front: 'dBi 与 dBd 的换算关系？', back: 'G_dBi = G_dBd + 2.15（半波振子方向性系数 1.641 = 2.15 dBi）。' },
  { id: 'SRS-05', conceptId: 'c.polellipse', front: '圆极化的两个必要条件？波沿 +z 时 RHCP 的 δ？', back: '等幅（E₁ = E₂）且正交相位（δ = ±90°）；IEEE 约定下 δ = −90°（y 滞后 x）为 RHCP。' },
  { id: 'SRS-06', conceptId: 'c.plf', front: '线对圆、线对线（夹角 ψ）、反旋圆对圆的 PLF？', back: '线对圆 1/2（−3.01 dB）；线对线 cos²ψ；反旋圆对圆 0（−∞ dB）。' },
  { id: 'SRS-07', conceptId: 'c.gamma', front: 'VSWR = 2 对应的 |Γ|、RL、失配损耗？', back: '|Γ| = 1/3，RL = 9.54 dB，反射功率 11.1%，失配损耗仅 0.51 dB。' },
  { id: 'SRS-08', conceptId: 'c.bandwidth', front: '单谐振天线的相对带宽 FBW 与 Q 的关系？', back: 'FBW = (s − 1)/(Q√s)；当验收线 s = VSWR ≤ 2 时，FBW ≈ 0.707 / Q。' },
  { id: 'SRS-09', conceptId: 'c.ae', front: '有效口径与增益的普适关系？各向同性天线的 A_e？', back: 'A_e = (λ² / 4π) · G；各向同性天线 A_e = λ² / 4π ≈ 0.0796 λ²。' },
  { id: 'SRS-10', conceptId: 'c.friis', front: '弗里斯公式的 dB 形式与 FSPL 工程速算式？', back: 'P_r = P_t + G_t + G_r − FSPL；FSPL = 32.45 + 20 log₁₀ f_MHz + 20 log₁₀ d_km。' },
  { id: 'SRS-11', conceptId: 'c.fspl', front: 'FSPL 里的 f² 衰减是从哪来的？', back: '来自固定增益下接收口径 λ²/4π 随频率缩小；自由空间本身不吸收能量。', contrastPair: ['固定增益', '固定口径'] },
  { id: 'SRS-12', conceptId: 'c.radar', front: '雷达接收功率与距离的幂次？功率翻 16 倍距离如何变？', back: 'P_r ∝ R⁻⁴（双程扩散）；发射功率提高 16 倍（+12.04 dB），最大探测距离翻倍。' },
];

// ============================================================
// Spec §10.7.3 Official Workshop Cases W1–W3
// ============================================================
export interface Ch03WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  tag: string;
  brief: string;
  mode: 'comm' | 'radar';
  freqGhz: number;
  distanceKm: number;
  ptDbm: number;
  bwMhz: number;
  nfDb: number;
  reqMode: 'snr' | 'sensitivity';
  reqSnrDb: number;
  sensitivityDbm: number;
  targetMarginDb: number;
  sigmaDbsm: number;
  defaultTxGain: number;
  defaultRxGain: number;
  defaultPolLossDb: number;
  defaultSlots: { groundLossDb: number; atmoLossDb: number; fadingLossDb: number };
  keyTradeoff: string;
}

export const CH03_WORKSHOP_CASES: Ch03WorkshopCase[] = [
  {
    id: 'W1',
    title: 'W1 · 无人机高清图传',
    tag: '5.8 GHz · 5 km · 20 MHz · 余量 ≥ 10 dB',
    brief: '5.8 GHz，距离 5 km，带宽 20 MHz，NF 6 dB，所需 SNR ≥ 20 dB，余量 ≥ 10 dB。机载发射 27 dBm，因机体滚转，机载天线须近全向（约 2 dBi）。如何分配地面口径并处理机体滚转导致的极化失配？',
    mode: 'comm',
    freqGhz: 5.8,
    distanceKm: 5,
    ptDbm: 27,
    bwMhz: 20,
    nfDb: 6,
    reqMode: 'snr',
    reqSnrDb: 20,
    sensitivityDbm: -75,
    targetMarginDb: 10,
    sigmaDbsm: 0,
    defaultTxGain: 2,
    defaultRxGain: 28,
    defaultPolLossDb: 3.01,
    defaultSlots: { groundLossDb: 0, atmoLossDb: 0, fadingLossDb: 0 },
    keyTradeoff: 'FSPL = 121.70 dB，噪声底 −94.96 dBm，要求 P_r ≥ −64.96 dBm（含 10 dB 余量）。机载 2 dBi 全向 + 地面圆极化抗滚转（记入 3.01 dB 极化失配）时，地面需约 31 dBi（或放宽余量用 28 dBi / 53.4 cm 抛物面，HPBW 6.8°，须配自动跟踪云台）。',
  },
  {
    id: 'W2',
    title: 'W2 · 低功耗物联网抄表',
    tag: '868 MHz · 10 km · 14 dBm · 灵敏度 −137 dBm',
    brief: '868 MHz，距离 10 km，发射 14 dBm，两端各 2 dBi 全向天线，接收灵敏度 −137 dBm。算完自由空间余量后，为什么工程上仍说"10 km 很勉强"？请在待解锁槽位中合理分配地面/绕射与衰落余量。',
    mode: 'comm',
    freqGhz: 0.868,
    distanceKm: 10,
    ptDbm: 14,
    bwMhz: 0.125,
    nfDb: 6,
    reqMode: 'sensitivity',
    reqSnrDb: -15,
    sensitivityDbm: -137,
    targetMarginDb: 10,
    sigmaDbsm: 0,
    defaultTxGain: 2,
    defaultRxGain: 2,
    defaultPolLossDb: 0,
    defaultSlots: { groundLossDb: 20, atmoLossDb: 0, fadingLossDb: 15 },
    keyTradeoff: 'FSPL = 111.22 dB，自由空间接收功率 −93.22 dBm，表面上余量高达 43.78 dB！但在 10 km 近地城市/郊区链路中，第 9 章分析的地面双径与绕射损耗常引入 20–30 dB 衰减，第 12 章分析的建筑穿透与阴影衰落还会额外引入 15–20 dB 衰减。',
  },
  {
    id: 'W3',
    title: 'W3 · 探测小型无人机的雷达',
    tag: '10 GHz · 100 W · 33 dBi · σ = 0.01 m²',
    brief: '10 GHz 单基地雷达，发射 100 W（50 dBm），共用天线 33 dBi，P_min = −110 dBm，目标小型无人机 RCS = 0.01 m²（−20 dBsm）。算出 R_max 后，论证若要把探测距离翻倍，三种手段各需付出多少工程代价。',
    mode: 'radar',
    freqGhz: 10,
    distanceKm: 3.664,
    ptDbm: 50,
    bwMhz: 1,
    nfDb: 5,
    reqMode: 'sensitivity',
    reqSnrDb: 13,
    sensitivityDbm: -110,
    targetMarginDb: 0,
    sigmaDbsm: -20,
    defaultTxGain: 33,
    defaultRxGain: 33,
    defaultPolLossDb: 0,
    defaultSlots: { groundLossDb: 0, atmoLossDb: 0, fadingLossDb: 0 },
    keyTradeoff: 'R_max = 3664 m（对比 1 m² 目标的 11 588 m，RCS 小 100 倍距离仅缩到 1/3.16）。要让距离翻倍：发射功率须 ×16（+12.04 dB）；或单程天线增益 +6.02 dB（口径面积 ×4，空域搜索变慢）；或相干积累 16 倍脉冲压低 P_min。',
  },
];

// ============================================================
// Spec §6.1–6.2 Knowledge Graph (33 nodes, 37 edges)
// ============================================================
export interface Ch03KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'theorem' | 'method' | 'application';
  lane: 'shape' | 'ledger' | 'link';
  section?: string;
  refChapter?: number;
  x: number;
  y: number;
}

export interface Ch03KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'tradeoff' | 'forward';
  note?: string;
}

export const CH03_KG_NODES: Ch03KgNode[] = [
  // External prerequisites (top row y=48)
  { id: 'ext.ch02.U', label: '辐射强度与 Prad (Ch2)', type: 'external', lane: 'shape', refChapter: 2, x: 95, y: 46 },
  { id: 'ext.ch02.d15', label: '基本振子 D=1.5 (Ch2)', type: 'external', lane: 'shape', refChapter: 2, x: 265, y: 46 },
  { id: 'ext.ch01.db', label: 'dB 定量核算 (Ch1)', type: 'external', lane: 'ledger', refChapter: 1, x: 435, y: 46 },
  { id: 'ext.tline', label: '传输线与反射 (先修)', type: 'external', lane: 'ledger', x: 615, y: 46 },
  { id: 'ext.ch02.ff', label: '远场条件 (Ch2)', type: 'external', lane: 'link', refChapter: 2, x: 830, y: 46 },

  // Shape lane (left)
  { id: 'c.pattern', label: '方向图与主切面', type: 'concept', lane: 'shape', section: 's3-1', x: 115, y: 128 },
  { id: 'c.beamwidth', label: 'HPBW / FNBW', type: 'concept', lane: 'shape', section: 's3-1', x: 78, y: 204 },
  { id: 'c.sidelobe', label: '副瓣电平与 F/B', type: 'concept', lane: 'shape', section: 's3-1', x: 205, y: 204 },
  { id: 'c.omegaA', label: '波束立体角 Ω_A', type: 'concept', lane: 'shape', section: 's3-2', x: 115, y: 284 },
  { id: 'c.directivity', label: '方向性系数 D', type: 'theorem', lane: 'shape', section: 's3-2', x: 215, y: 362 },

  // Ledger lane (middle)
  { id: 'c.efficiency', label: '辐射效率与效率链', type: 'concept', lane: 'ledger', section: 's3-2', x: 375, y: 158 },
  { id: 'c.gain', label: '增益与实现增益', type: 'concept', lane: 'ledger', section: 's3-2', x: 385, y: 258 },
  { id: 'c.eirp', label: 'EIRP', type: 'concept', lane: 'ledger', section: 's3-2', x: 485, y: 344 },
  { id: 'c.polellipse', label: '极化椭圆 (AR/τ/旋向)', type: 'concept', lane: 'ledger', section: 's3-3', x: 545, y: 222 },
  { id: 'c.plf', label: '极化失配因子 PLF', type: 'theorem', lane: 'ledger', section: 's3-3', x: 590, y: 306 },
  { id: 'c.zin', label: '输入阻抗 Z_A', type: 'concept', lane: 'ledger', section: 's3-4', x: 615, y: 128 },
  { id: 'c.gamma', label: 'Γ / VSWR / RL', type: 'concept', lane: 'ledger', section: 's3-4', x: 515, y: 148 },
  { id: 'c.bandwidth', label: '阻抗带宽与 Q', type: 'concept', lane: 'ledger', section: 's3-4', x: 455, y: 206 },

  // Link lane (right)
  { id: 'c.reciprocity', label: '互易定理', type: 'theorem', lane: 'link', section: 's3-5', x: 745, y: 128 },
  { id: 'c.ae', label: '有效口径 λ²G/4π', type: 'theorem', lane: 'link', section: 's3-5', x: 755, y: 214 },
  { id: 'c.he', label: '有效长度 h_e', type: 'concept', lane: 'link', section: 's3-5', x: 895, y: 194 },
  { id: 'c.noise', label: '噪声温度与 G/T', type: 'concept', lane: 'link', section: 's3-5', x: 905, y: 274 },
  { id: 'c.friis', label: '弗里斯传输方程', type: 'theorem', lane: 'link', section: 's3-6', x: 735, y: 314 },
  { id: 'c.fspl', label: '自由空间路径损耗', type: 'concept', lane: 'link', section: 's3-6', x: 690, y: 392 },
  { id: 'c.snr', label: '链路预算与 SNR', type: 'method', lane: 'link', section: 's3-6', x: 845, y: 382 },
  { id: 'c.radar', label: '雷达距离方程', type: 'theorem', lane: 'link', section: 's3-6', x: 935, y: 344 },

  // Forward links (bottom row y=476)
  { id: 'fwd.ch04', label: 'Ch4 线天线参数', type: 'application', lane: 'shape', x: 90, y: 476 },
  { id: 'fwd.ch05', label: 'Ch5 阵列方向性', type: 'application', lane: 'shape', x: 215, y: 476 },
  { id: 'fwd.ch06', label: 'Ch6 口径效率', type: 'application', lane: 'link', refChapter: 6, x: 350, y: 476 },
  { id: 'fwd.ch08', label: 'Ch8 增益实测', type: 'application', lane: 'ledger', refChapter: 8, x: 485, y: 476 },
  { id: 'fwd.ch09', label: 'Ch9 近地路径损耗', type: 'application', lane: 'link', refChapter: 9, x: 630, y: 476 },
  { id: 'fwd.ch10', label: 'Ch10 星地链路', type: 'application', lane: 'link', refChapter: 10, x: 775, y: 476 },
  { id: 'fwd.ch12', label: 'Ch12 端到端系统', type: 'application', lane: 'link', refChapter: 12, x: 915, y: 476 },
];

export const CH03_KG_EDGES: Ch03KgEdge[] = [
  { from: 'ext.ch02.U', to: 'c.pattern', type: 'prereq' },
  { from: 'c.pattern', to: 'c.beamwidth', type: 'derives' },
  { from: 'c.pattern', to: 'c.sidelobe', type: 'derives' },
  { from: 'c.pattern', to: 'c.omegaA', type: 'derives' },
  { from: 'c.omegaA', to: 'c.directivity', type: 'derives', note: 'D=4π/Ω_A' },
  { from: 'ext.ch02.d15', to: 'c.directivity', type: 'explains', note: '第一个算例' },
  { from: 'c.beamwidth', to: 'c.directivity', type: 'tradeoff', note: '波束越窄 ↔ D 越高' },
  { from: 'c.directivity', to: 'c.gain', type: 'derives', note: 'G=e_cd·D' },
  { from: 'c.efficiency', to: 'c.gain', type: 'derives' },
  { from: 'c.gamma', to: 'c.gain', type: 'explains', note: '实现增益含失配' },
  { from: 'c.gain', to: 'c.eirp', type: 'derives' },
  { from: 'ext.ch01.db', to: 'c.eirp', type: 'prereq' },
  { from: 'c.polellipse', to: 'c.plf', type: 'derives' },
  { from: 'ext.tline', to: 'c.zin', type: 'prereq' },
  { from: 'c.zin', to: 'c.gamma', type: 'derives' },
  { from: 'c.zin', to: 'c.bandwidth', type: 'derives' },
  { from: 'c.bandwidth', to: 'c.efficiency', type: 'tradeoff', note: '加损耗可展宽带宽' },
  { from: 'c.reciprocity', to: 'c.ae', type: 'derives' },
  { from: 'c.gain', to: 'c.ae', type: 'derives' },
  { from: 'c.ae', to: 'c.he', type: 'explains', note: 'V²/8R = S·A_e' },
  { from: 'c.pattern', to: 'c.noise', type: 'explains', note: '亮温按方向图加权' },
  { from: 'c.efficiency', to: 'c.noise', type: 'explains', note: '损耗即噪声' },
  { from: 'c.eirp', to: 'c.friis', type: 'derives' },
  { from: 'c.ae', to: 'c.friis', type: 'derives' },
  { from: 'ext.ch02.ff', to: 'c.friis', type: 'prereq', note: '远场前提' },
  { from: 'c.friis', to: 'c.fspl', type: 'derives' },
  { from: 'c.plf', to: 'c.friis', type: 'explains' },
  { from: 'c.friis', to: 'c.snr', type: 'derives' },
  { from: 'c.noise', to: 'c.snr', type: 'derives' },
  { from: 'c.friis', to: 'c.radar', type: 'derives', note: '走两遍' },
  { from: 'c.directivity', to: 'fwd.ch04', type: 'forward' },
  { from: 'c.directivity', to: 'fwd.ch05', type: 'forward' },
  { from: 'c.ae', to: 'fwd.ch06', type: 'forward' },
  { from: 'c.gain', to: 'fwd.ch08', type: 'forward' },
  { from: 'c.fspl', to: 'fwd.ch09', type: 'forward' },
  { from: 'c.snr', to: 'fwd.ch10', type: 'forward' },
  { from: 'c.snr', to: 'fwd.ch12', type: 'forward' },
];
