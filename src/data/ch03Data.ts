import { metricsSections } from './ch03Outline.ts';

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

export const CH03_SECTIONS: Ch03SectionMeta[] = metricsSections.map(
  ([num, title, mainline, minutes, , id]) => ({ id, num, title, shortTitle: title, mainline, duration: '约 ' + minutes + ' 分钟' }),
);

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
    meaning: '主瓣有多宽、副瓣峰值有多高、背向抑制多强',
  },
  {
    id: 'ds-gain',
    sectionId: 's3-2',
    sectionNum: '3.2',
    param: '增益与效率',
    value: '普通增益 8.5 dBi · 辐射效率 > 70%（效率项 > −1.55 dB）',
    meaning: '将方向性系数与效率相乘，分贝表示时相加',
  },
  {
    id: 'ds-pol',
    sectionId: 's3-4',
    sectionNum: '3.4',
    param: '极化特性',
    value: '极化：RHCP（右旋圆极化） · 轴比 AR：< 3.0 dB',
    meaning: '电场端点的旋向与圆度，决定对来波的极化失配因子 PLF',
  },
  {
    id: 'ds-vswr',
    sectionId: 's3-3',
    sectionNum: '3.3',
    param: '端口匹配与带宽',
    value: 'VSWR：< 1.5（2400–2484 MHz） · 标称阻抗：50 Ω',
    meaning: '端口弹回多少功率（RL > 13.97 dB，失配损耗 < 0.18 dB）',
  },
  {
    id: 'ds-rx',
    sectionId: 's3-5',
    sectionNum: '3.5',
    param: '有效接收面积',
    value: '2.45 GHz、普通增益 8.5 dBi 时，Aₑ ≈ 84.35 cm²',
    meaning: '互易天线可由发射增益求接收面积',
  },
  {
    id: 'ds-link',
    sectionId: 's3-6',
    sectionNum: '3.6',
    param: '端到端系统预算',
    value: 'EIRP / FSPL / SNR / 余量 / 自由空间极限距离',
    meaning: '用弗里斯公式估算接收功率，下一节再核对噪声与门限',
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
// Chapter 3 derivations in reading order. D3/D4 keep their stable identifiers.
// ============================================================
export const CH03_DERIVATIONS: Record<'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7', DerivationSpec> = {
  D0: {
    id: 'D0',
    title: '从三米探针的读数画出方向图',
    gist: '在同一个远区球面上测量。先把电场幅度换成功率比，再找半功率点，最后比较副瓣和背向辐射。',
    section: '3.1',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\overline S_r=\frac{|E|^2}{2\eta_0},\qquad \T{ch3_U_pat}{U}=r^2\overline S_r`,
        narration: '第二章把探针放在离电流元 3 m 的球面上。现在沿球面移动，只改变方向。自由空间远区采用电场峰值相量，时间平均带来分母中的 2。',
        why: '在同一个球面上，半径和波阻抗都不变。因此同一方向的辐射强度比、平均功率密度比都等于相应的电场幅度比的平方。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\T{ch3_F_theta}{F}=\frac{|E(\theta,\varphi)|}{|E|_{\max}},\qquad \T{ch3_p_normalized}{p}=\frac{\T{ch3_U_pat}{U}(\theta,\varphi)}{\T{ch3_U_max}{U_{\max}}}=F^2`,
        narration: '用各自的峰值作分母。F 是归一化场幅，p 是归一化功率。它们的峰值都是 1，但离开峰值后两条曲线通常不同。',
        why: '比较总辐射强度时，要用总横向场幅。若只测一支线极化探针的读数，要先确认没有漏掉另一极化分量。',
        sandboxActionLabel: '在 S1 观察电流元方向图',
        sandboxPreset: { patternId: 'hertz', scale: 'db' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\T{ch3_p_normalized}{p_{\rm dB}}=10\log_{10}p=10\log_{10}\T{ch3_F_theta}{F}^2=20\log_{10}F`,
        narration: '功率比取十倍常用对数，场幅比取二十倍常用对数。两种算法得到同一张相对方向图。峰值为 0 dB，图上没有给出绝对增益。',
        why: '零点对应负无穷 dB。绘图把很小的读数截到某个下限时，图底只表示读数不高于该下限。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{ch3_p_normalized}{p}=\tfrac12\ \Longleftrightarrow\ \T{ch3_F_theta}{F}=\frac{1}{\sqrt{2}}\ \Longleftrightarrow\ p_{\rm dB}\simeq-3.01\,\mathrm{dB}`,
        narration: '在通过峰值的切面上，从主瓣峰值向两侧找最近的半功率点。两方向之间的夹角就是这个切面的半功率波束宽度，简称 HPBW。',
        why: '若把场幅误取为一半，功率已经降到了四分之一，读到的宽度会偏大。',
        checkpoint: {
          type: 'numeric', prompt: '场幅为峰值的 0.5 时，归一化功率为峰值的百分之几？',
          answer: 25, tolerance: 0.1,
          feedback: { correct: '场幅比平方等于功率比，0.5² = 0.25。', wrong: '先将场幅比平方，再换成百分数。' },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_p_normalized}{p}(\theta)&=\sin^2\theta\\p(45^\circ)&=p(135^\circ)=\tfrac12\\\mathrm{HPBW}&=135^\circ-45^\circ=90^\circ\end{aligned}`,
        narration: '第二章的竖直电流元在侧面最强。三米处从 90° 转到 45°，平均径向能流密度由 2.093 降至 1.046 mW/m²。转到 135°，读数同样为最大值的一半。',
        why: '这是包含振动轴的一个切面。在水平面内各方位一样强，不存在一对这样的交点。口头说“全向”时要指明是哪一个平面。',
      },
      {
        id: 's5a',
        depth: 'detail',
        tex: String.raw`\mathrm{FNBW}=\theta_{\rm null,2}-\theta_{\rm null,1}=180^\circ-0^\circ`,
        narration: '继续往两侧走到第一个零点，所得夹角叫第一零点波束宽度。电流元的这两个零点在轴线上。',
        why: '真实方向图的凹谷可能没有降至零。报告时要说明取的是实际零点还是两侧局部极小值。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\mathrm{SLL}=10\log_{10}\frac{U_{\rm side,peak}}{U_{\rm main,peak}},\qquad 10^{-20/10}=0.01`,
        narration: '换成有副瓣的方向图。若副瓣峰值比主瓣低 20 dB，在同一距离上，副瓣峰值方向的平均功率密度是主瓣峰值的 1%。',
        why: '说最高副瓣时，要在约定的切面或全空间里寻找最高的副瓣峰值。要问全部副瓣占总功率多少，还要按立体角积分。',
        sandboxActionLabel: '在 S1 比较圆口径的主瓣和副瓣',
        sandboxPreset: { patternId: 'uniformCircular', diamLambda: 10, scale: 'db' },
      },
      {
        id: 's7',
        depth: 'detail',
        tex: String.raw`\mathrm{F/B}=10\log_{10}\frac{\T{ch3_U_pat}{U}(\T{ch3_main_axis}{\hat{\mathbf n}_{\rm main}})}{U(-\T{ch3_main_axis}{\hat{\mathbf n}_{\rm main}})}`,
        narration: '本式取主瓣正后方作分母。若规格书用整个后半球内的最大值，则前后比可能更低。先看清测量定义，再比较两副天线。',
      },
    ],
    recap: [
      '读半功率点，要找 0.707 倍场幅或 0.5 倍功率。',
      '一个切面的宽度和峰值之比不足以确定总辐射功率。下一步要在整个球面上积分。',
    ],
  },
  D1: {
    id: 'D1',
    title: '从球面积分求方向性系数',
    gist: '把第二章的三米观察球推广到任意天线。用同样的总辐射功率作比较，量出不同方向的辐射集中程度。',
    section: '3.2',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\begin{aligned}\mathrm{d}S&=r^2\sin\theta\,\mathrm{d}\theta\,\mathrm{d}\varphi=r^2\,\mathrm{d}\Omega\\\mathrm{d}P&=\overline S_r\,\mathrm{d}S=\T{ch3_U_pat}{U}(\theta,\varphi)\,\mathrm{d}\Omega\end{aligned}`,
        narration: '把远区观察球切成小片。沿经线的一边长 r dθ，沿纬线的一边长 r sinθ dφ。二者相乘，得到球面面积元。',
        why: '极点附近同样的经度跨度对应更小的弧长。因此积分里有 sinθ，不能把等角度采样的功率直接取算术平均。',
        sandboxActionLabel: '同步 S2：半波振子观察球',
        sandboxPreset: { patternId: 'halfwave' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\T{ch3_P_rad}{P_{\rm rad}}=\oint \T{ch3_U_pat}{U}\,\mathrm{d}\Omega,\qquad \T{ch3_U_iso}{U_{\rm av}}=\frac{P_{\rm rad}}{4\pi}`,
        narration: '把所有小片上的平均功率相加，再除以全空间的 4π 球面度，得到每球面度的平均辐射功率。它也等于辐射相同总功率的各向同性源在任一方向上的辐射强度。',
        sandboxActionLabel: '同步 S2：各向同性参照',
        sandboxPreset: { patternId: 'isotropic' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\T{ch3_D_angle}{D}(\theta,\varphi)=\frac{4\pi \T{ch3_U_pat}{U}(\theta,\varphi)}{\T{ch3_P_rad}{P_{\rm rad}}},\qquad D_{\max}=\frac{4\pi \T{ch3_U_max}{U_{\max}}}{P_{\rm rad}}`,
        narration: '把指定方向的辐射强度除以平均值，得到这个方向的方向性系数。规格书若只给一个数，通常指最大值。下文用不带角度的 D 表示这个最大值。',
        why: '第二章在正侧面量到的 2.093 mW/m² 乘以三米球面积得 0.2367 W。再除以实际辐射的 0.1578 W，得到 D = 1.5。',
        sandboxActionLabel: '切回半波振子',
        sandboxPreset: { patternId: 'halfwave' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_Omega_A}{\Omega_A}&=\oint\frac{\T{ch3_U_pat}{U}}{\T{ch3_U_max}{U_{\max}}}\,\mathrm{d}\Omega=\oint |\T{ch3_F_theta}{F}|^2\,\mathrm{d}\Omega\\\T{ch3_P_rad}{P_{\rm rad}}&=U_{\max}\Omega_A,\qquad \T{ch3_D_dir}{D}=\frac{4\pi}{\Omega_A}\end{aligned}`,
        narration: '把峰值从积分里提出，剩下的就是波束立体角。想象把全部辐射都按峰值强度均匀分布在一片区域，这片区域所需的立体角便是 Ω_A。',
        why: '积分要包括主瓣、副瓣和后瓣。两个方向图即使主瓣宽度相同，也可能因副瓣不同而有不同的 D。',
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
        id: 's4a',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_Omega_A}{\Omega_A}&=2\pi\int_0^\pi\sin^3\theta\,\mathrm{d}\theta\\&=2\pi\int_{-1}^{1}(1-u^2)\,\mathrm{d}u=\frac{8\pi}{3}\\\T{ch3_D_dir}{D}&=\frac{4\pi}{8\pi/3}=\frac32\simeq1.76\,\mathrm{dBi}\end{aligned}`,
        narration: '再用第二章的电流元验证一次。方向图与方位角无关，先积出 2π。功率方向图带来两个正弦，面积元带来第三个。令 u = cosθ 即可算完。',
        sandboxActionLabel: '在 S2 用电流元核对球面积分',
        sandboxPreset: { patternId: 'hertz' },
      },
      {
        id: 's5',
        depth: 'detail',
        tex: String.raw`\begin{aligned}\T{ch3_Omega_A}{\Omega_A}&=2\pi\int_0^\pi\frac{\cos^2(\frac\pi2\cos\theta)}{\sin\theta}\,\mathrm{d}\theta\\&\simeq7.658\,\mathrm{sr},\qquad \T{ch3_D_dir}{D}\simeq1.641\end{aligned}`,
        narration: '换成细半波振子，把它的场方向图平方后再乘面积元。积分可用数值方法完成，两极的被积函数按极限取零。半波振子的方向性比电流元略高，约为 2.15 dBi。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\T{ch3_D_dir}{D}\simeq\frac{4\pi}{\theta_1\theta_2}=\frac{4\pi(180/\pi)^2}{\theta_{1,\rm deg}\theta_{2,\rm deg}}`,
        narration: '单一窄主瓣且副瓣较低时，Kraus 估算法把等效立体角近似成两个正交主切面半功率宽度之积。左端分母用弧度值，改用度数时分子约为 41 253。',
        why: '这一步引入了主瓣形状的近似。对电流元的环形方向图，应回到球面积分。',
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
        tex: String.raw`\begin{aligned}\T{ch3_p_normalized}{p}&=\cos^q\theta,\quad q=\frac{\ln(1/2)}{\ln(\cos5^\circ)}\\\T{ch3_Omega_A}{\Omega_A}&=2\pi\int_0^{\pi/2}p\sin\theta\,\mathrm{d}\theta=\frac{2\pi}{q+1}\\\T{ch3_D_dir}{D}&=2(q+1)\simeq365.6\end{aligned}`,
        narration: '取前半球余弦幂功率图，后半球置零。半功率宽度为 10°，半角就是 5°。积分得到约 25.63 dBi，宽度估算得到 26.15 dBi。这个例子没有副瓣，偏差仍有约 0.52 dB。',
      },
    ],
    recap: [
      '方向性比较的是相同总辐射功率下不同方向的强弱。',
      '电流元最大方向性为 1.5。端口到底要供给多少功率，还要知道损耗。',
    ],
  },
  D2: {
    id: 'D2',
    title: '从辐射功率换算到天线接受的功率',
    gist: '同一个方向、同一支探针，把分母从辐射出去的功率换成天线从端口实际接受的功率。',
    section: '3.2',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\T{ch3_P_acc}{P_{\rm acc}}=\T{ch3_P_rad}{P_{\rm rad}}+\T{ch3_P_loss}{P_{\rm loss}},\qquad \T{ch3_e_cd}{e_{cd}}=\frac{P_{\rm rad}}{P_{\rm acc}}`,
        narration: '把参考面放在无源天线端口。天线实际接受的平均功率，一部分辐射出去，另一部分在导体和介质中耗散。辐射效率就是其中用于辐射的份额。实验中的 η 与这里的 e_cd 表示同一个比值。',
        why: '在周期稳态下取时间平均，储能每周期的净变化为零。被端口反射回来的功率没有进入这个等式。',
        sandboxActionLabel: '在 S3 观察接受功率与辐射功率',
        sandboxPreset: { pinDbm: 30, gammaMag: 0.2, ecdLinear: 0.8, dDbi: 1.76091259 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_G_gain}{G}(\theta,\varphi)&=\frac{4\pi \T{ch3_U_pat}{U}(\theta,\varphi)}{\T{ch3_P_acc}{P_{\rm acc}}}\\&=\frac{\T{ch3_P_rad}{P_{\rm rad}}}{P_{\rm acc}}\frac{4\pi U(\theta,\varphi)}{P_{\rm rad}}=\T{ch3_e_cd}{e_{cd}}\T{ch3_D_angle}{D}(\theta,\varphi)\end{aligned}`,
        narration: '把辐射功率同时乘入分子、分母。第一项看转换效率，第二项看空间分布。这里的普通增益已经包含天线内部损耗。',
        why: '辐射效率对一副给定天线是一个数。因此峰值方向也满足 G = e_cd D。完全无耗时两者相等。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_P_acc}{P_{\rm acc}}&=0.960\,\mathrm{W},\quad \T{ch3_e_cd}{e_{cd}}=0.80\\\T{ch3_P_rad}{P_{\rm rad}}&=0.768\,\mathrm{W},\quad \T{ch3_P_loss}{P_{\rm loss}}=0.192\,\mathrm{W}\\\T{ch3_G_gain}{G}&=0.80\times1.50=1.20\end{aligned}`,
        narration: '保留第二章电流元的归一化方向图，改用带损耗的模型。以 0.960 W 的接受功率为例，实测辐射 0.768 W。侧向的辐射强度是同样接受功率下理想无耗各向同性天线的 1.20 倍。',
        checkpoint: {
          type: 'mcq', prompt: '固定归一化方向图与接受功率，只降低导体损耗。哪个量保持不变？',
          options: ['A. 方向性系数', 'B. 增益', 'C. 辐射效率'], answer: 'A',
          feedback: { A: '归一化方向图固定，波束立体角不变。', B: '方向性固定，辐射效率升高，增益随之升高。', C: '其他耗散不变时，导体损耗减小会提高辐射效率。' },
        },
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: String.raw`4\pi \T{ch3_U_max}{U_{\max}}=\T{ch3_P_rad}{P_{\rm rad}}\T{ch3_D_dir}{D}=\T{ch3_P_acc}{P_{\rm acc}}\T{ch3_G_gain}{G}=1.152\,\mathrm{W}`,
        narration: '按正侧面的读数外推整个球面，会得到 1.152 W。用方向性乘辐射功率，或用普通增益乘接受功率，算的是同一个量。',
        why: '真正穿过整个球面的平均功率仍为 0.768 W。换一个参考功率，须同时换用相应的比值。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{ch3_G_gain}{G_{\rm dBi}}=\T{ch3_D_dir}{D_{\rm dBi}}+10\log_{10} \T{ch3_e_cd}{e_{cd}}`,
        narration: '线性值相乘时，分贝值相加。电流元的 1.76 dBi 加上效率项 −0.97 dB，普通增益约为 0.79 dBi。',
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: String.raw`\T{ch3_G_gain}{G_{\rm dBd}}=10\log_{10}\frac{\T{ch3_G_gain}{G}}{1.641}\simeq \T{ch3_G_gain}{G_{\rm dBi}}-2.15`,
        narration: '若以无耗半波振子最强方向为参照，分母多出 1.641。刚才的天线约为 −1.36 dBd。负号表示在这个参照下较弱，接收功率和辐射功率都仍是正值。',
      },
      {
        id: 's5',
        depth: 'detail',
        tex: String.raw`\T{ch3_D_dir}{D_{\rm dBi}}=6,\qquad \T{ch3_G_gain}{G_{\rm dBi}}=6+10\log_{10}(0.8)\simeq5.03`,
        narration: '换成最大方向性为 6 dBi 的天线。先看实验中普通增益一栏。保持辐射效率不变，只改端口反射，普通增益是否变化？下一节会解释哪些列会随之变化。',
        sandboxActionLabel: '同步 S3：典型效率链示例',
        sandboxPreset: { pinDbm: 30, gammaMag: 0.2, ecdLinear: 0.8, dDbi: 6 },
      },
    ],
    recap: [
      '方向性以辐射功率为分母，普通增益以天线实际接受的功率为分母。',
      '若已用普通增益计算，天线内部的辐射效率就已经计入一次。',
    ],
  },
  D4: {
    id: 'D4',
    title: '从端口电压、电流推到实现增益',
    gist: '先把端口正向功率分成反射和接受两部分，再核对三种增益口径。最后用同一个反射系数定义阻抗带宽。',
    section: '3.3',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`Z_A=R_A+jX_A,\qquad R_A=R_r+R_{\rm loss}`,
        narration: '取天线馈电端为参考面。实部对应天线接受的平均功率，按同一个端口电流折算成辐射电阻和损耗电阻。电抗描述端口电压和电流的无功关系。',
        sandboxActionLabel: '同步 S5：半波振子 73.08 + j42.52 Ω',
        sandboxPreset: { mode: 'fixed', r: 73.08, x: 42.52 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: String.raw`\begin{aligned}\T{ch3_P_acc}{P_{\rm acc}}&=\tfrac12|I|^2R_A,\quad \T{ch3_P_rad}{P_{\rm rad}}=\tfrac12|I|^2R_r\\\T{ch3_e_cd}{e_{cd}}&=\frac{R_r}{R_r+R_{\rm loss}}\end{aligned}`,
        narration: '峰值电流相量换算平均功率要除以 2。两式相除，电流因子约去。谐振时 X_A 为零，但 R_A 未必等于馈线的特性阻抗。',
      },
      {
        id: 's1b',
        depth: 'core',
        tex: String.raw`V=V^++V^-,\quad I=\frac{V^+-V^-}{Z_0},\quad \Gamma=\frac{V^-}{V^+}`,
        narration: '令无耗馈线的特性阻抗 Z₀ 为实数，以流向天线为电流正方向。反射波朝相反方向传播，在电流式中带负号。反射系数比较的是两个电压相量。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\frac{Z_A}{Z_0}=\frac{1+\Gamma}{1-\Gamma}\quad\Longrightarrow\quad\Gamma=\frac{Z_A-Z_0}{Z_A+Z_0}`,
        narration: '把端口电压除以电流，再把分子、分母同时除以正向电压。对于这个单端口及所选参考阻抗，反射系数就是 S₁₁。史密斯圆图上的点同时表达它的模和相角。',
      },
      {
        id: 's2a',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_P_inc}{P_{\mathrm{inc}}}&=\frac{|V^+|^2}{2Z_0},\qquad \T{ch3_P_ref}{P_{\rm ref}}=\frac{|V^-|^2}{2Z_0}\\\T{ch3_e_r}{e_r}&=\frac{\T{ch3_P_acc}{P_{\rm acc}}}{\T{ch3_P_inc}{P_{\mathrm{inc}}}}=1-\frac{P_{\rm ref}}{\T{ch3_P_inc}{P_{\mathrm{inc}}}}=1-|\Gamma|^2\end{aligned}`,
        narration: '这里 P_inc 表示到达天线端口的正向功率。先从中减去反射功率，剩下的才是 P_acc。模为 0.2 的反射系数，反射功率占 4%。',
      },
      {
        id: 's2b',
        depth: 'detail',
        tex: String.raw`\begin{gathered}V_{\max,\min}=|V^+|(1\pm|\Gamma|)\\s=\T{ch3_VSWR}{\mathrm{VSWR}}=\frac{1+|\Gamma|}{1-|\Gamma|}\end{gathered}`,
        narration: '沿无耗线寻找驻波包络的最大值和最小值。正反行波相位相同时电压幅度相加，反相时相减。取两者的比值就得到电压驻波比。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{gathered}|\Gamma|=\frac{s-1}{s+1}\\\mathrm{RL}=-20\log_{10}|\Gamma|\\L_m=-10\log_{10}\T{ch3_e_r}{e_r}\end{gathered}`,
        narration: '回波损耗比较正向功率与反射功率，失配损耗比较正向功率与接受功率。前者越大，后者反而越小，单位都是 dB。',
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
        depth: 'detail',
        tex: String.raw`\begin{array}{c|ccc}s&1.50&2.00&3.00\\\hline|\Gamma|&0.2&1/3&0.5\\\mathrm{RL/dB}&13.98&9.54&6.02\\L_m/\mathrm{dB}&0.177&0.512&1.249\end{array}`,
        narration: '驻波比为 2 时，反射电压幅度为正向的三分之一，反射功率则为九分之一。天线接受了其余八份，约占 88.9%。',
      },
      {
        id: 's4a',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_e_tot}{e_{\rm tot}}&=\frac{\T{ch3_P_rad}{P_{\rm rad}}}{\T{ch3_P_inc}{P_{\mathrm{inc}}}}=\T{ch3_e_r}{e_r} \T{ch3_e_cd}{e_{cd}}\\\T{ch3_G_re}{G_{\rm re}}&=\frac{4\pi \T{ch3_U_max}{U_{\max}}}{\T{ch3_P_inc}{P_{\mathrm{inc}}}}=e_r \T{ch3_G_gain}{G}=e_r e_{cd}\T{ch3_D_dir}{D}\end{aligned}`,
        narration: '将分母再往前移到端口正向功率，所得比值称为实现增益。总效率包含端口失配和内部损耗。它们都不含收发天线之间的极化失配。',
      },
      {
        id: 's4b',
        depth: 'core',
        tex: String.raw`\T{ch3_EIRP_peak}{\mathrm{EIRP}}=4\pi \T{ch3_U_max}{U_{\max}}=\T{ch3_P_rad}{P_{\rm rad}}\T{ch3_D_dir}{D}=\T{ch3_P_acc}{P_{\rm acc}}\T{ch3_G_gain}{G}=\T{ch3_P_inc}{P_{\mathrm{inc}}}\T{ch3_G_re}{G_{\rm re}}`,
        narration: '等效全向辐射功率表示各向同性参照源要辐射多少功率，才能在这副天线的最强方向给出同样的远区功率密度。每一个乘积都要把功率与对应的分母配对。',
      },
      {
        id: 's4c',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_P_inc}{P_{\mathrm{inc}}}&=1\,\mathrm W,\quad|\Gamma|=0.2,\quad \T{ch3_e_cd}{e_{cd}}=0.8\\\T{ch3_P_acc}{P_{\rm acc}}&=0.96\,\mathrm W,\quad \T{ch3_P_rad}{P_{\rm rad}}=0.768\,\mathrm W\\\T{ch3_D_dir}{D}&=1.50,\quad \T{ch3_G_gain}{G}=1.20,\quad \T{ch3_G_re}{G_{\rm re}}=1.152\end{aligned}`,
        narration: '接回上一节的例子。1 W 里，0.040 W 被反射、0.192 W 变成热、0.768 W 被辐射。三项相加正好是 1 W。最大方向的 EIRP 则为 1.152 W。',
      },
      {
        id: 's4d',
        depth: 'detail',
        tex: String.raw`\T{ch3_EIRP_peak}{\mathrm{EIRP}}_{\rm dBm}=30+6+10\log_{10}(0.96\times0.8)\simeq34.85`,
        narration: '若保持上述两项效率不变，把方向性改为 6 dBi，普通增益约 5.03 dBi，实现增益约 4.85 dBi。用 30 dBm 加实现增益，恰好复现这个结果。',
      },
      {
        id: 's4e',
        depth: 'detail',
        tex: String.raw`\T{ch3_e_cd}{e_{cd}}\geq\frac{10^{(36-30-8)/10}}{1-(1/3)^2}\simeq0.70983`,
        narration: '挑战中端口正向功率为 30 dBm，方向性为 8 dBi，驻波比为 2。若链路设计目标要求 EIRP 至少为 36 dBm，先扣除方向性，再除以端口接受比例。按 0.5 个百分点的步长，最低可选值为 71.0%。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`Z_A\simeq R_A[1+jQ(u-1/u)],\qquad u=f/f_0`,
        narration: '把同样的匹配判据用于一段频带。考虑单个串联谐振的近似模型。谐振点取 R_A = Z₀，工作频率移开后，主要是电抗在变。',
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
        id: 's5a',
        depth: 'detail',
        tex: String.raw`x=\T{ch3_Q_resonance}{Q}(u-1/u),\qquad|\Gamma|^2=\frac{x^2}{4+x^2}\leq\left(\frac{s-1}{s+1}\right)^2`,
        narration: '用 x 表示归一化电抗。把归一化阻抗 1+jx 代入反射系数。记允许的最大驻波比为 s，就得到了关于频率的不等式。',
      },
      {
        id: 's5b',
        depth: 'detail',
        tex: String.raw`\begin{aligned}|u-1/u|&\leq b,\qquad b=\frac{s-1}{\T{ch3_Q_resonance}{Q}\sqrt{s}}\\u_\pm&=\frac{\sqrt{b^2+4}\pm b}{2}\end{aligned}`,
        narration: '交叉相乘并开方，先得到 |x| 的上限，再除以 Q。带边满足 u−1/u 等于正负 b。分别解二次方程，只保留正频率根。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\mathrm{FBW}=\frac{f_+-f_-}{f_0}=u_+-u_-=\frac{s-1}{\T{ch3_Q_resonance}{Q}\sqrt s}`,
        narration: '两个根相减，根号项消去。这个串联谐振模型给出驻波比不超过 2 的相对带宽约为 0.707/Q。多谐振天线要直接读扫频曲线。',
        checkpoint: {
          type: 'numeric',
          prompt: '谐振处匹配的串联模型，Q = 20 的天线，VSWR ≤ 2 的相对带宽约为百分之几？',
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
        tex: String.raw`\T{ch3_Q_resonance}{Q}=\frac{\omega_0 W_{\rm stored}}{\T{ch3_P_rad}{P_{\rm rad}}+\T{ch3_P_loss}{P_{\rm loss}}}`,
        narration: '对上述谐振模型，Q 等于储能与每周期消耗能量之比乘以 2π。若通过增加电阻损耗降低 Q，匹配带宽可能增大，辐射效率却会降低。',
      },
    ],
    recap: [
      '用实现增益时，已计入给定参考阻抗下的端口失配。',
      '匹配只回答多少功率进入了天线，辐射效率才说明其中多少送到了空间。',
    ],
  },
  D3: {
    id: 'D3',
    title: '从电场端点的轨迹算到接收功率',
    gist: '先在一个位置看电场如何随时间转动，再比较来波与接收天线能完全接收的极化。',
    section: '3.4',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`E_x=E_1\cos u,\quad E_y=E_2\cos(u+\T{ch3_delta_pol}{\delta}),\quad u=\omega t`,
        narration: '设均匀平面波沿 +z 传播，在一个固定点选取时间零点，使 x 分量初相为零。E₁、E₂ 是非负峰值，δ 是 y 相对 x 的相位。至少一个分量非零。',
        sandboxActionLabel: '同步 S4：等幅同相 45° 线极化',
        sandboxPreset: { ratio: 1.0, deltaDeg: 0 },
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: String.raw`X=E_x/E_1,\quad Y=E_y/E_2,\qquad Y-X\cos\T{ch3_delta_pol}{\delta}=-\sin u\sin\delta`,
        narration: '先假设两个峰值都大于零。把第二个余弦按和角公式展开，再用 X 替代 cos u。等式两边平方，用 1−X² 替换 sin²u。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`X^2-2XY\cos\T{ch3_delta_pol}{\delta}+Y^2=\sin^2\delta`,
        narration: '移项后，X² 的两个系数之和恰为 1。方程给出端点的轨迹。平方消去了相位差的符号，单看这条轨迹还不知道端点沿哪个方向运动。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_delta_pol}{\delta}=0,\pi&:\quad Y=\pm X\\\delta=\pm90^\circ&:\quad X^2+Y^2=1\end{aligned}`,
        narration: '同相或反相时轨迹退化成线段，某一分量为零时也为线极化。相位正交时，换回实际坐标，两个半轴长是 E₁ 和 E₂，仅在二者相等时才是圆。',
        sandboxActionLabel: '同步 S4：右旋圆极化 RHCP (δ = −90°)',
        sandboxPreset: { ratio: 1.0, deltaDeg: -90 },
      },
      {
        id: 's3a',
        depth: 'detail',
        tex: String.raw`\begin{gathered}\begin{pmatrix}E_x\\E_y\end{pmatrix}=M\begin{pmatrix}\cos u\\\sin u\end{pmatrix}\\M=\begin{pmatrix}E_1&0\\E_2\cos\T{ch3_delta_pol}{\delta}&-E_2\sin\delta\end{pmatrix}\end{gathered}`,
        narration: '要量真实椭圆的长短轴，可把电场看作单位圆经过矩阵 M 的变换。沿任意单位方向 n 的投影峰值为行向量 nᵀM 的长度。',
      },
      {
        id: 's3b',
        depth: 'detail',
        tex: String.raw`MM^{\mathsf T}=\begin{pmatrix}E_1^2&E_1 E_2\cos\T{ch3_delta_pol}{\delta}\\ E_1E_2\cos\delta&E_2^2\end{pmatrix}`,
        narration: '投影峰值的平方为 nᵀMMᵀn。沿这个实对称矩阵的两个主方向，分别得到最大和最小的投影。两特征值就是两个半轴长度的平方。',
      },
      {
        id: 's3c',
        depth: 'detail',
        tex: String.raw`\begin{aligned}T&=E_1^2+E_2^2,\qquad K=E_1^2E_2^2\sin^2\T{ch3_delta_pol}{\delta}\\0&=x^2-Tx+K\\a^2,b^2&=\tfrac12(T\pm\sqrt{T^2-4K})\end{aligned}`,
        narration: '计算矩阵的迹 T 和行列式 K，写出特征方程。取加号得到长半轴 a 的平方，取减号得到短半轴 b 的平方。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{ch3_AR}{\mathrm{AR}}=\frac ab,\qquad\mathrm{AR}_{\rm dB}=20\log_{10}\mathrm{AR}`,
        narration: '轴比比较的是两个场幅，分贝换算要乘 20。理想圆极化的轴比为 1，线极化的短轴为零，轴比趋于无穷。',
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
        id: 's4a',
        depth: 'detail',
        tex: String.raw`2\T{ch3_tau_pol}{\tau}=\operatorname{atan2}(2E_1E_2\cos\T{ch3_delta_pol}{\delta},E_1^2-E_2^2)`,
        narration: '把 n 写成 (cosτ, sinτ)，令投影平方对 τ 的导数为零。用双参数反正切选出长轴方向，倾角相差 180° 表示同一条轴。正圆没有唯一的长轴方向。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`E_x\dot E_y-E_y\dot E_x=-\omega E_1E_2\sin\T{ch3_delta_pol}{\delta}`,
        narration: '回到含时间的原式。这个量是电场与它的变化率叉积的 z 分量。顺着传播方向观察，正值对应顺时针，即右旋。负值对应左旋。',
        why: '采用正时间指数，等幅且 δ = −90° 时为右旋圆极化，δ = +90° 时为左旋。线极化没有旋向。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\hat{\boldsymbol\rho}_w=\frac{\T{ch3_axis_x}{\hat{\mathbf x}}E_1+\T{ch3_axis_y}{\hat{\mathbf y}}E_2 e^{j\T{ch3_delta_pol}{\delta}}}{\sqrt{E_1^2+E_2^2}},\qquad \T{ch3_PLF}{\mathrm{PLF}}=|\hat{\boldsymbol\rho}_a^*\cdot\hat{\boldsymbol\rho}_w|^2`,
        narration: '用同一个来波传播方向、同一组横向坐标表示来波和天线的匹配极化。后者指能使该天线接收功率最大的来波极化。单位复矢量做共轭内积给出电压比，模平方才是功率比例。',
        why: 'PLF 只计算极化这一项。比较时保持方向、功率密度和端口匹配条件不变。',
        sandboxActionLabel: '展开 S4 接收端失配面板',
        sandboxPreset: { showReceiver: true },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\begin{aligned}\text{线与线}&:\quad|\cos\T{ch3_psi_pol}{\psi}|^2\\\text{线与理想圆}&:\quad|1/\sqrt2|^2=1/2\\\text{两理想圆}&:\quad|(1\pm1)/2|^2\end{aligned}`,
        narration: '两线极化相差 60°，感应电压幅度减半，功率变为四分之一。理想圆极化在任一线极化方向上的投影功率都占一半。两理想圆同旋时相加，反旋时相消。',
      },
      {
        id: 's7a',
        depth: 'detail',
        tex: String.raw`\T{ch3_PLF}{\mathrm{PLF}}_{\pm}=\frac{(\T{ch3_AR}{\mathrm{AR}}\pm1)^2}{2(\mathrm{AR}^2+1)}=\frac12\pm\frac{\mathrm{AR}}{\mathrm{AR}^2+1}`,
        narration: '沿椭圆主轴取坐标，两个场分量相差 90°。将幅度为 AR 和 1 的两项归一化，再投到同旋和反旋两个理想圆极化上。两个功率比例相加等于 1。',
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`\mathrm{XPD}=10\log_{10}\frac{\T{ch3_PLF}{\mathrm{PLF}}_+}{\mathrm{PLF}_-}=20\log_{10}\frac{\T{ch3_AR}{\mathrm{AR}}+1}{\mathrm{AR}-1}`,
        narration: '以同旋圆极化为主极化时，轴比 3 dB 对应线性值 1.413。两个圆极化分量分别占 97.16% 和 2.84%，交叉极化鉴别度约 15.34 dB。',
      },
    ],
    recap: [
      '极化轨迹给出形状，端点运动给出旋向。功率耦合由两个归一化复矢量的内积模平方决定。',
      '轴比 3 dB 的椭圆极化与同旋理想圆极化之间损失约 0.125 dB，反旋理想圆仍能接收约 2.84%。',
    ],
  },
  D5: {
    id: 'D5',
    title: '从开路电压到有效接收面积',
    gist: '用端口等效电路求可用功率，再用互易性比较两副天线。最后借第二章的理想电流元确定比例常数。',
    section: '3.5',
    sandbox: 'S6',
    lo: 'LO6',
    steps: [
      {
        id: 's0',
        depth: 'core',
        tex: String.raw`\T{ch3_V_oc}{V_{\rm oc}}=\mathbf E_{\rm inc}\cdot\T{ch3_h_e}{\mathbf h_e},\qquad I_{\mathrm{load}}=\frac{V_{\rm oc}}{Z_A+Z_{\mathrm{load}}}`,
        narration: '下标 load 专指外接负载。固定自由空间中来波的方向和频率，用接收天线的矢量有效长度把来波电场换成开路电压。把天线等效成开路电压源串联天线阻抗，再接上负载。',
        why: '这里采用峰值相量，矢量有效长度按上式的点积定义。对匹配极化，电压幅度等于场幅乘以有效长度的模。',
      },
      {
        id: 's0a',
        depth: 'detail',
        tex: String.raw`P_{\mathrm{load}}=\frac{|\T{ch3_V_oc}{V_{\rm oc}}|^2 R_{\mathrm{load}}}{2[(R_A+R_{\mathrm{load}})^2+(X_A+X_{\mathrm{load}})^2]}`,
        narration: '用负载电流幅度的平方乘负载电阻，再除以 2。给定负载电阻，选 X_load = −X_A 可以先消掉分母中的电抗项。',
      },
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`(R_A+R_{\mathrm{load}})^2\geq4R_AR_{\mathrm{load}},\qquad \T{ch3_P_av}{P_{\rm av}}=\frac{|\T{ch3_V_oc}{V_{\rm oc}}|^2}{8R_A}`,
        narration: '两个正电阻相等时不等式取等号。配合刚才的电抗条件，得到共轭匹配 Z_load = Z_A*。负载此时能获得的最大平均功率称为可用功率。',
        why: 'R_A 包括辐射电阻和损耗电阻。若改用有效值电压，分母中的 8 要改成 4。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\T{ch3_A_e}{A_e}=\frac{\T{ch3_P_av}{P_{\rm av,pol}}}{\T{ch3_S_poynting}{S}},\qquad S=\frac{|E|^2}{2\eta_0}`,
        narration: '指定来波方向，让极化匹配并使端口共轭匹配。用这个条件下的可用功率除以来波平均功率密度，就定义了该方向上的有效接收面积。',
        why: '面积的单位来自瓦除以瓦每平方米。它描述接收效果，不能当作天线在空间中遮挡的实际面积。',
      },
      {
        id: 's2a',
        depth: 'core',
        tex: String.raw`\begin{gathered}\T{ch3_A_e}{A_e}=\frac{\eta_0|\T{ch3_h_e}{\mathbf h_e}|^2}{4R_A}\\P_{\mathrm{load}}=\T{ch3_S_poynting}{S} A_e\,\T{ch3_PLF}{\mathrm{PLF}}\,\frac{4R_A R_{\mathrm{load}}}{|Z_A+Z_{\mathrm{load}}|^2}\end{gathered}`,
        narration: '把电压和功率密度代回，场强的平方约掉。若换成任意极化和任意无源负载，把投影损失与端口传输因子分别乘回去。',
        why: '只有负载为所选实参考阻抗 Z₀ 时，最后一项才可直接写成 1−|Γ|²。共轭匹配时该项为 1。',
      },
      {
        id: 's2b',
        depth: 'core',
        tex: String.raw`\frac{\T{ch3_P_av}{P_{{\rm av},2}}}{\T{ch3_P_acc}{P_{{\rm acc},1}}}=\frac{\T{ch3_G_gain}{G_1} \T{ch3_A_e}{A_{e2}}}{4\pi d^2}\,\T{ch3_PLF}{\mathrm{PLF}}_{12}`,
        narration: '把两副互易天线放在彼此的自由空间远区。天线 1 沿连线方向的辐射强度等于其接受功率乘该方向增益再除以 4π。再除以距离平方就是到达天线 2 的功率密度。',
        why: '这里只用了辐射强度、增益和有效面积各自的定义，尚未假设有效面积与增益成正比。',
      },
      {
        id: 's2c',
        depth: 'detail',
        tex: String.raw`\frac{\T{ch3_P_av}{P_{{\rm av},2}}}{\T{ch3_P_acc}{P_{{\rm acc},1}}}\simeq\frac{|Z_{21}|^2}{4R_1R_2},\qquad Z_{21}=\frac{V_{{\rm oc},2}}{I_1}`,
        narration: '把两副天线当成互易双端口。将第 2 端开路电压写成互阻乘第 1 端电流，分别代入可用功率与发射接受功率。远区弱耦合下忽略接收负载对发射电流的反作用。',
      },
      {
        id: 's2d',
        depth: 'core',
        tex: String.raw`Z_{21}=Z_{12}\quad\Longrightarrow\quad \T{ch3_G_gain}{G_1} \T{ch3_A_e}{A_{e2}}=\T{ch3_G_gain}{G_2} A_{e1}`,
        narration: '交换收发角色。互易性使两种传输方向的互阻相等，功率传输比也相同。互换时极化耦合因子相同，只要它非零就能约去。',
        why: '因此同一频率下，任一非零响应方向的 A_e/G 都等于参照天线的比值。若恰好极化正交，可旋转线极化参照振子使耦合非零后再比较。',
      },
      {
        id: 's2e',
        depth: 'detail',
        tex: String.raw`\T{ch3_V_oc}{V_{\rm oc}}=\frac{1}{\T{ch3_I}{I_0}}\int_C\mathbf E_{\rm inc}\cdot\hat{\mathbf t}\,I_{\rm tx}(s)\,\mathrm{d}s`,
        narration: '细线天线的收发互易关系也可以写成这个电压积分。用馈点电流 I₀ 激励同一副天线得到发射电流分布。接收时，来波沿线的每一小段感应电压按该段的归一化发射电流加权，正负号由端口参考方向选定。',
        why: '正侧面入射时，各段的来波相位相同。理想电流元每一段的发射电流都等于 I₀，积分便简化为沿轴电场乘以全长。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{gathered}|\T{ch3_h_e}{\mathbf h_e}|=\ell\\R_A=R_r=\eta_0\frac{2\pi}{3}\left(\frac{\ell}{\lambda}\right)^2,\quad \T{ch3_G_gain}{G}=\T{ch3_D_dir}{D}=\frac32\end{gathered}`,
        narration: '选择第二章的理想无耗电流元作参照，从侧面用沿振子轴的电场照射。均匀电流模型的有效长度等于全长，开路电压幅度为 |E|ℓ。辐射电阻和方向性都已由第二章的场积分算出。',
        sandboxActionLabel: '同步 S6：基本振子捕获区',
        sandboxPreset: { antenna: 'hertz' },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{ch3_A_e}{A_{e0}}=\frac{\eta_0\ell^2}{4R_r}=\frac{3\lambda^2}{8\pi}\simeq0.1194\lambda^2`,
        narration: '理想模型中，开路电压的平方和辐射电阻都正比于长度平方，二者相消。实际短天线的损耗电阻和匹配带宽不能随之忽略。',
        why: '回到三米探针。以当地远场平面波近似，波长 1 m，正侧面功率密度 2.093 mW/m²，乘以 0.1194 m²，得到约 0.2498 mW。保持来波不变，只把线极化夹角改为 60°，可用功率变为约 0.0625 mW。',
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
        tex: String.raw`\frac{\T{ch3_A_e}{A_{e0}}}{\T{ch3_G_gain}{G_0}}=\frac{3\lambda^2/(8\pi)}{3/2}=\frac{\lambda^2}{4\pi}`,
        narration: '参照天线给出比例常数。互易性负责说明为什么可以换天线，电流元负责给出常数的数值。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\boxed{\T{ch3_A_e}{A_e}(\theta,\varphi)=\frac{\lambda^2}{4\pi}\T{ch3_G_gain}{G}(\theta,\varphi)}`,
        narration: '因此，对于自由空间中的互易天线，可从同一方向上的普通增益得到极化对准、共轭匹配时的有效面积。普通增益使用线性值，已包含内部损耗。',
        why: '若使用实现增益，则相应的面积已经扣除了给定参考阻抗下的端口失配，不能再次相乘。',
      },
      {
        id: 's6a',
        depth: 'detail',
        tex: String.raw`\begin{aligned}\T{ch3_G_gain}{G}&=0.8\times1.5=1.2,\quad \T{ch3_A_e}{A_e}\simeq0.09536\,\mathrm{m^2}\\\T{ch3_S_poynting}{S}&\simeq132.72\,\mathrm{nW/m^2},\quad \T{ch3_P_av}{P_{\rm av,pol}}\simeq12.656\,\mathrm{nW}\end{aligned}`,
        narration: '在 300 MHz，取辐射效率 80% 的电流元，从正侧面入射峰值为 10 mV/m 的平面波。极化对准时得到上面的功率。把来波线极化方向转过 60°，可用功率降到 3.164 nW。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\T{ch3_eta_a}{\eta_{\rm ap}}=\frac{\T{ch3_A_e}{A_e}}{\T{ch3_A_phys}{A_{\rm phys}}},\qquad \T{ch3_G_gain}{G}=\eta_{\rm ap}\left(\frac{\pi D_a}{\lambda}\right)^2`,
        narration: '对直径为 D_a 的圆形口径，物理面积等于 πD_a²/4。将有效面积写成物理面积乘总口径效率，就能由直径估算增益。',
        why: '此处的总口径效率已包含耗散损耗。若单列辐射效率，应先说明其余口径效率因子不含耗散。细导线不宜用导线截面积定义这种效率。',
        sandboxActionLabel: '同步 S6：1 m 抛物面口径对比',
        sandboxPreset: { antenna: 'dish_1m' },
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`\T{ch3_h_e}{h_e}=\frac{1}{\T{ch3_I}{I_0}}\int_{-\lambda/4}^{\lambda/4}\T{ch3_I}{I_0}\cos(kz)\,\mathrm{d}z=\frac{\lambda}{\pi}`,
        narration: '作另一项核对。细半波振子的近似正弦电流在中点最大，正侧面方向上各段同相。将积分除以馈点电流，就得到这个方向的有效长度。',
        why: '对无耗模型，把有效长度与约 73 Ω 的辐射电阻代入电压法，结果与用 1.641 的线性增益计算有效面积一致。',
      },
    ],
    recap: [
      '有效长度联系电场与开路电压，有效面积联系功率密度与可用功率。',
      '先约定方向、极化和端口条件，才能判断计算中还有哪些损失需要单独计入。',
    ],
  },
  D6: {
    id: 'D6',
    title: '由球面扩散和接收面积得到弗里斯公式',
    gist: '先算传播到接收点的功率密度，再算天线交给负载的功率。每一种损耗只计一次。',
    section: '3.6',
    sandbox: 'S7',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\T{ch3_U_iso}{U_{\rm iso}}=\frac{\T{ch3_P_tx_acc}{P_t}}{4\pi},\qquad S_{\rm iso}=\frac{P_t}{4\pi d^2}`,
        narration: '先在发射天线端口定义 P_t 为实际接受的功率。若发射天线理想无耗且各向同性，总功率均匀分布在半径 d 的球面上。',
        sandboxActionLabel: '同步 S7：Wi-Fi 100 m 预设',
        sandboxPreset: { preset: 'wifi' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\T{ch3_S_poynting}{S}=\frac{\T{ch3_P_tx_acc}{P_t}\T{ch3_G_t}{G_t}}{4\pi d^2}`,
        narration: '换成实际天线，使用指向接收端的普通增益。对准最大辐射方向时，分子正是 EIRP。若给出的是端口正向功率，应改乘实现增益。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\T{ch3_P_r}{P_r}=\T{ch3_S_poynting}{S} \T{ch3_A_e}{A_{er}}=\frac{\T{ch3_P_tx_acc}{P_t}\T{ch3_G_t}{G_t}}{4\pi d^2}\frac{\lambda^2 \T{ch3_G_r}{G_r}}{4\pi}`,
        narration: '接收端取指向发射端的增益。先假设极化对准、接收负载共轭匹配。用有效面积把每平方米的功率换成接收端可用功率。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\boxed{\frac{\T{ch3_P_r}{P_r}}{\T{ch3_P_tx_acc}{P_t}}=\T{ch3_G_t}{G_t}\T{ch3_G_r}{G_r}\left(\frac{\lambda}{4\pi d}\right)^2}`,
        narration: '两个 4π 的来源不同。一个来自发射波在球面上的扩散，另一个来自接收有效面积和增益的比例。两个增益和右边的长度比都是无量纲量。',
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
        id: 's4a',
        depth: 'detail',
        tex: String.raw`L_{\rm fs}=\left(\frac{4\pi d}{\lambda}\right)^2,\quad\T{ch3_FSPL}{\mathrm{FSPL}}_{\rm dB}=20\log_{10}\frac{4\pi df}{c}`,
        narration: '将各向同性天线之间的功率传输比取倒数，定义自由空间路径损耗。把波长换成光速除以频率，平方项取十倍对数，得到系数 20。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_FSPL}{\mathrm{FSPL}}_{\rm dB}&\simeq32.45+20\log_{10} f_{\rm MHz}\\&\quad+20\log_{10}d_{\rm km}\\\T{ch3_P_r}{P_{r,\rm dBm}}&=\T{ch3_P_tx_acc}{P_{t,\rm dBm}}+\T{ch3_G_t}{G_{t,\rm dBi}}+\T{ch3_G_r}{G_{r,\rm dBi}}\\&\quad-\mathrm{FSPL}_{\rm dB}\end{aligned}`,
        narration: '频率数值用 MHz、距离数值用 km，换算到 Hz 和 m 带来 10⁹ 的因子。常数 32.45 来自 20 log₁₀(4π×10⁹/c)。',
        why: '把两个以瓦为单位的功率都改写为 dBm，差值仍是以 dB 表示的功率比。',
      },
      {
        id: 's5a',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_FSPL}{\mathrm{FSPL}}_{\rm dB}&\simeq32.45+20\log_{10}2400\\&\quad+20\log_{10}0.1\\&\simeq80.05\\\T{ch3_P_r}{P_{r,\rm dBm}}&=20+2+2-80.05=-56.05\end{aligned}`,
        narration: '实验的 Wi-Fi 算例中，频率为 2.4 GHz，距离为 100 m，发射功率为 20 dBm，两端增益各为 2 dBi。馈线、失配和附加传播损失先置零。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\frac{\T{ch3_P_r}{P_r}}{\T{ch3_P_tx_acc}{P_t}}=\frac{4\pi \T{ch3_A_e}{A_{et}}}{\lambda^2}\frac{4\pi A_{er}}{\lambda^2}\left(\frac{\lambda}{4\pi d}\right)^2=\frac{A_{et}A_{er}}{\lambda^2d^2}`,
        narration: '把两个增益都换成有效面积。如果固定两端增益，提高频率会减小接收面积。如果固定两端有效面积，提高频率反而增大发射增益。',
        why: '两种比较都保持发射功率和距离不变，指向对准并满足远区条件。自由空间本身没有吸收功率。',
        sandboxActionLabel: '同步 S7：切换至固定口径模式',
        sandboxPreset: { apertureMode: 'fixed_aperture' },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\frac{P_{\mathrm{load}}}{\T{ch3_P_inc}{P_t^+}}=\T{ch3_e_r}{e_{r,t}}\,e_{r,r}\,\T{ch3_PLF}{\mathrm{PLF}}\;\T{ch3_G_t}{G_t}\T{ch3_G_r}{G_r}\left(\frac{\lambda}{4\pi d}\right)^2`,
        narration: '现在改用发射端口的正向功率 P_t⁺ 与接收端实际交付功率 P_load。两端接实参考阻抗的匹配馈线，分别乘端口接受因子，再乘极化耦合因子。',
        why: '每端的因子都是 1−|Γ|²。等价地可把它分别并入两端实现增益。若用的是失配损耗的正 dB 值，在预算中要减去它。',
        approx: {
          id: 'A3',
          drop: '近场效应',
          condition: '两端均在远区。电大口径还要检查 d ≥ 2D_a²/λ',
          meter: 'ch02.S5 / S7',
        },
        extraApprox: [{ id: 'A4', drop: '地面、遮挡、大气和多径影响', condition: '自由空间', meter: 'S7 附加损耗' }],
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`\begin{aligned}P_{\mathrm{load},\rm dBm}&=\T{ch3_P_inc}{P^+_{t,\rm dBm}}+\T{ch3_G_t}{G_{t,\rm dBi}}+\T{ch3_G_r}{G_{r,\rm dBi}}\\&\quad-\T{ch3_FSPL}{\mathrm{FSPL}}_{\rm dB}-L_{m,t}-L_{m,r}-L_{\rm pol}\end{aligned}`,
        narration: '定义正的极化损耗为 −10 log₁₀(PLF)。若功率参考面移到发射机输出和接收机输入，还应各扣除相应的馈线损耗。',
        why: '把两副线极化天线错开 60°，只计这一项变化，前例的接收功率就会再降 6.02 dB。',
      },
      {
        id: 's8a',
        depth: 'detail',
        tex: String.raw`S_{\rm inc}=\frac{\T{ch3_P_tx_acc}{P_t}G}{4\pi R^2},\qquad S_{\rm back}=\frac{S_{\rm inc}\,\sigma}{4\pi R^2}`,
        narration: '作为对照，单站回波多走一段传播路程。散射截面 σ 按指定方向和极化的回波强度定义，第二个式子给出返回接收处的功率密度。',
        why: 'σ 是等效面积。它可随入射方向、频率和极化改变，并不要求散射体实际向各方向均匀辐射。',
      },
      {
        id: 's9',
        depth: 'core',
        tex: String.raw`\T{ch3_P_r}{P_r}=S_{\rm back}\frac{\lambda^2\T{ch3_G_gain}{G}}{4\pi}=\frac{\T{ch3_P_tx_acc}{P_t}G^2\lambda^2\sigma}{(4\pi)^3R^4}`,
        narration: '同一副天线收发，取接收匹配且其他损耗忽略。发射与返回各带来一次距离平方反比，再乘接收面积，得到距离的四次方反比。',
        approx: {
          id: 'A5',
          drop: '等效散射截面的变化与环境杂波',
          condition: '点目标、单基地、自由空间',
          meter: 'S7 雷达模式',
        },
        sandboxActionLabel: '同步 S7：切到 X 波段雷达模式',
        sandboxPreset: { preset: 'x_radar' },
      },
    ],
    recap: [
      '用普通增益配天线接受的发射功率，用实现增益配端口正向功率。',
      '其余条件固定时，距离加倍，单程链路的接收功率降低 6.02 dB，双程回波降低 12.04 dB。',
    ],
  },
  D7: {
    id: 'D7',
    title: '从天线噪声到信噪比和链路余量',
    gist: '把信号和噪声都折算到同一个接收参考面。用上一节的 Wi-Fi 算例比较收到的功率与解调所需的最低功率。',
    section: '3.7',
    sandbox: 'S7',
    lo: 'LO7',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\T{ch3_T_ext}{T_A}=\frac{\oint T_B(\theta,\varphi)\,\T{ch3_U_pat}{U}(\theta,\varphi)\,\mathrm{d}\Omega}{\oint U(\theta,\varphi)\,\mathrm{d}\Omega}`,
        narration: '先考虑环境。各方向的热噪声互不相干，按功率相加。用天线接收方向图给相应方向、匹配极化的亮温 T_B 加权，再除以全部权重。',
        why: '这里的 T_A 表示还未计入天线内部耗散的外部噪声温度。若各方向亮温相同，加权平均后仍是该温度。',
      },
      {
        id: 's1a',
        depth: 'detail',
        tex: String.raw`\T{ch3_T_ext}{T_A}=\frac{1}{4\pi}\oint T_B(\theta,\varphi)\T{ch3_D_angle}{D}(\theta,\varphi)\,\mathrm{d}\Omega`,
        narration: '代入方向性系数的定义。权重来自各方向的线性方向性，不可只取最大增益。若暖地面在归一化功率图中的权重上升，外部噪声温度会怎样变？',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`\T{ch3_T_ant}{T_a}=\T{ch3_e_cd}{e_{cd}}\T{ch3_T_ext}{T_A}+(1-e_{cd})T_{\rm phys}`,
        narration: '把天线损耗看成一个处于物理温度 T_phys 的无源衰减器。它使来自外部的噪声乘以辐射效率，同时产生自身热噪声。',
        why: '若环境和天线温度相同，输出噪声温度应保持不变。取环境 50 K、天线 290 K、效率 80%，两项为 40 K 和 58 K，合计 98 K。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{gathered}F=\frac{\T{ch3_SNR}{\mathrm{SNR}}_{\rm in}}{\mathrm{SNR}_{\rm out}}=1+\frac{\T{ch3_T_rx}{T_e}}{T_0}\\T_e=T_0(10^{\T{ch3_NF_rx}{\mathrm{NF}}/10}-1)\end{gathered}`,
        narration: '用标准参考温度 T₀ = 290 K 定义接收机噪声因子 F。把接收机新增的噪声折算成输入端的等效温度 T_e。噪声系数 NF 是 F 的分贝值。',
        why: '在标准源下，输入端原有噪声与 T₀ 成正比，等效总噪声与 T₀+T_e 成正比。比较输入输出信噪比时，共同的接收机增益约去。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\T{ch3_T_sys}{T_{\rm sys}}=\T{ch3_T_ant}{T_a}+\T{ch3_T_rx}{T_e},\qquad N_0=k_{\rm B}T_{\rm sys},\qquad \T{ch3_N_noise}{N}=N_0 B`,
        narration: '取匹配天线直接接收，忽略中间馈线损耗。独立噪声源的功率相加，对应温度相加。k_B 是玻尔兹曼常量，B 为等效噪声带宽，N 是带内可用噪声功率。',
        why: '在所考察频带内近似为白噪声时，每赫兹的功率谱密度乘带宽就得到总功率。B 要以 Hz 代入。',
      },
      {
        id: 's4a',
        depth: 'detail',
        tex: String.raw`\left(\frac GT\right)_{\rm dB/K}=\T{ch3_G_r}{G_{r,\rm dBi}}-10\log_{10}(\T{ch3_T_sys}{T_{\rm sys}}/1\,\mathrm K)`,
        narration: '同一参考面上的接收增益越大、系统噪声温度越低，接收品质因数越高。例如增益 40 dBi、温度 150 K，对应 18.24 dB/K。',
      },
      {
        id: 's4b',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_T_rx}{T_e}&=290(10^{1.5/10}-1)\simeq119.64\,\mathrm K\\\T{ch3_T_sys}{T_{\rm sys}}&=0.8\,\T{ch3_T_ext}{T_A}+0.2\times290\,\mathrm K+T_e\end{aligned}`,
        narration: '实验中，天顶方向只看到 10 K 的天空。地平线方向天空与地面权重各半，外部噪声温度升至 150 K。两次的系统噪声温度分别为 185.64 K 和 297.64 K。',
      },
      {
        id: 's4c',
        depth: 'detail',
        tex: String.raw`\begin{array}{c|rr}\text{仰角与带宽}&\T{ch3_N_noise}{N_{\rm dBm}}&\T{ch3_M_link}{M_{\rm dB}}\\\hline90^\circ,\ 1\,\mathrm{MHz}&-115.91&0.91\\90^\circ,\ 2\,\mathrm{MHz}&-112.90&-2.10\\0^\circ,\ 1\,\mathrm{MHz}&-113.86&-1.14\end{array}`,
        narration: '每次都将 −100 dBm 的信号功率减去以 dBm 表示的噪声功率，再减去要求的 15 dB 信噪比，得到余量 M。只有第一种情形的余量为正。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_T_ant}{T_a}=T_0&\ \Longrightarrow\ \T{ch3_T_sys}{T_{\rm sys}}=T_0 F\\\T{ch3_N_noise}{N_{\rm dBm}}&\simeq-173.975\\&\quad+10\log_{10}(B/1\,\mathrm{Hz})+\T{ch3_NF_rx}{\mathrm{NF}}\end{aligned}`,
        narration: '当接收机看到的源温度为 290 K，k_B T₀ 约为 −173.975 dBm/Hz。将频带内噪声换成 dBm 后，可直接加噪声系数。',
        why: '若已经输入包含接收机噪声的系统温度，应直接用 k_B T_sys B，不可再加一次 NF。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\begin{aligned}\T{ch3_N_noise}{N_{\rm dBm}}&\simeq-173.975+10\log_{10}(20\times10^6)+6\\&\simeq-94.96\\\T{ch3_SNR}{\mathrm{SNR}}_{\rm dB}&=-56.05-(-94.96)=38.91\end{aligned}`,
        narration: '上一节 Wi-Fi 链路的接收功率为 −56.05 dBm。取 20 MHz 噪声带宽、6 dB 噪声系数。信噪比是信号功率除以带内噪声功率，换成分贝后用两者的 dBm 读数相减。',
        sandboxActionLabel: '在 S7 载入正文 Wi-Fi，复算 20 MHz 噪声底',
        sandboxPreset: { preset: 'wifi' },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`\begin{aligned}P_{\min,\rm dBm}&=\T{ch3_N_noise}{N_{\rm dBm}}+\T{ch3_SNR}{\mathrm{SNR}}_{\rm req,dB}=-74.96\\\T{ch3_M_link}{M_{\rm dB}}&=\T{ch3_P_r}{P_{r,\rm dBm}}-P_{\min,\rm dBm}=18.91\end{aligned}`,
        narration: '若最低信噪比为 20 dB，收到的信号比门槛高出 18.91 dB。若还须保留 10 dB 设计余量，额外可用的损耗预算只剩 8.91 dB。',
        why: '若规格书已经给定相同带宽和解调条件下的接收灵敏度，直接取它作门槛。不能在灵敏度上再加一次所需信噪比。',
        checkpoint: {
          type: 'numeric', prompt: '当前余量 18.91 dB，要求保留 10 dB。还能额外承受多少 dB 损耗？',
          answer: 8.91, tolerance: 0.02,
          feedback: { correct: '18.91 − 10 = 8.91 dB。', wrong: '先从当前余量中扣除必须保留的部分。' },
        },
      },
      {
        id: 's8',
        depth: 'detail',
        tex: String.raw`\Delta N_{\rm dB}=10\log_{10}\frac{160}{20}\simeq9.03,\qquad \T{ch3_M_link}{M'_{\rm dB}}\simeq9.88`,
        narration: '保持信号总功率、噪声谱密度和最低信噪比不变。等效噪声带宽扩到 80 MHz 时余量还有 12.89 dB，再加倍到 160 MHz 就达不到预留 10 dB 的设计目标。',
        sandboxActionLabel: '在 S7 载入正文 Wi-Fi 的 160 MHz 方案',
        sandboxPreset: { preset: 'wifi', bwHz: 160e6 },
      },
      {
        id: 's9',
        depth: 'detail',
        tex: String.raw`20\log_{10}\frac{d_{\max}}d=\T{ch3_M_link}{M_{\rm dB}},\qquad d_{\max}=d\,10^{M_{\rm dB}/20}`,
        narration: '自由空间单程链路按距离平方反比衰减。令额外路径损耗恰好用完现有余量，100 m、18.91 dB 余量对应的零余量距离约为 882 m。',
        why: '若要保留设计余量，先从指数分子中扣除它。这个估计假定天线指向、带宽和其他损耗不随距离改变。',
      },
    ],
    recap: [
      '温度相加要在同一参考面，噪声系数和已包含接收机噪声的系统温度只能选一条计算路径。',
      '信噪比说明当前信号高出噪声多少，链路余量说明距离指定接收门槛还剩多少。',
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
    dropped: '高阶谐振与输入电阻 R_A(f) 随频率的变化',
    condition: '单一孤立谐振、窄带 |f − f₀|/f₀ ≪ 1',
    meter: 'S5：串联 RLC 模型扫频与带宽对比',
    targetSandbox: 'S5',
    preset: { mode: 'series_rlc', r: 50, q: 10 },
  },
  {
    id: 'A3',
    source: 'D6-s7',
    dropped: '近场电磁耦合与球面波阵面相位差',
    condition: '两端均在远区。电大口径还要检查 d ≥ 2D_a²/λ',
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
    dropped: '散射截面随姿态变化及环境杂波',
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
    truth: '在相同接受功率下，10 dBi 表示最强方向的辐射强度是理想各向同性天线的 10 倍。无源天线的总辐射功率仍不超过接受功率。',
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
    truth: '8 dBd 约为 10.15 dBi。若把它当作 8 dBi，单端增益少算 2.15 dB。在自由空间单程链路中，实际可达距离约为按错误增益估算的 1.28 倍。',
    question: '同一副天线，用 dBi 标称是 10.15 dBi，换成 dBd 标称应该是多少？',
    targetSandbox: 'S2',
    preset: { patternId: 'halfwave' },
    actionLabel: '在 S2 查看半波振子 2.15 dBi 参照',
  },
  {
    id: 'M4',
    section: '3.4',
    myth: '“线极化收圆极化要白白丢 3 dB，所以圆极化链路一定不如线极化。”',
    truth: '理想圆极化与线极化之间的耦合固定为 1/2。若线极化接收天线会绕视轴转动，这种组合能避开两线极化正交时的零点。两端理想同旋圆极化时 PLF = 1。',
    question: '在 S4 里把接收端设为水平线极化，对比来波为旋转线极化 vs RHCP：哪条 PLF 曲线会直接归零？',
    targetSandbox: 'S4',
    preset: { ratio: 1, deltaDeg: -90, showReceiver: true, rxType: 'linear', rxTiltDeg: 0 },
    actionLabel: '在 S4 对比线对圆 −3.01 dB 稳定性',
  },
  {
    id: 'M5',
    section: '3.3',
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
    truth: '理想无耗电流元在正侧面极化对准、负载共轭匹配时，有效面积约为 0.119λ²。真实天线的线径、损耗和电流分布都可能影响增益。',
    question: '在 S6 里把基本振子从 λ/10 缩到 λ/100，捕获区面积变小了吗？真正变难的是什么？',
    targetSandbox: 'S6',
    preset: { antenna: 'hertz', freqMhz: 300, hertzEllLam: 0.01 },
    actionLabel: '在 S6 查看细导线捕获区',
  },
  {
    id: 'M7',
    section: '3.6',
    myth: '“频率越高，电波在空气里衰减越厉害——FSPL 就是空气吸收。”',
    truth: '固定增益时，频率升高使接收有效面积减小。若两端有效面积、发射功率及距离不变且始终满足远场与对准条件，频率由 3.5 升至 28 GHz，接收功率提高约 18.06 dB。',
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
    truth: '理想电大均匀圆口径的第一零点以内约有 84% 的功率。其余方向的辐射也会影响干扰和接收噪声。具体比例取决于口径大小和方向图模型。',
    question: '在 S1 切到 10λ 均匀圆口径并打开"波束效率"：主瓣外还有多少功率？如果副瓣扫到 290 K 的地面会怎样？',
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
    question: '两端抛物面的直径都加倍，效率固定时会怎样？',
    targetSandbox: 'S7',
    preset: { apertureMode: 'fixed_aperture', rxDiamM: 1.2, txDiamM: 1.2, freqHz: 12e9, distanceM: 38_000_000 },
    phenomenon: '每端增益提高约 6.02 dB。若仍在远区且两端对准，接收功率提高约 12.04 dB。半功率波束宽度约减半。',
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
    tradeoff: '若端口正向功率不变，实际接受的功率减少。还须检查发射机允许的负载失配范围。',
  },
  {
    id: 'wi-4',
    question: '如果信号带宽从 20 MHz 扩到 160 MHz？',
    targetSandbox: 'S7',
    preset: { preset: 'wifi', bwHz: 160e6 },
    phenomenon: '热噪声底立刻抬升 +9.03 dB（从 −94.96 dBm 升至 −85.93 dBm），SNR 同步下降 9.03 dB。',
    why: 'N = k T_sys B，噪声功率与带宽成正比，8 倍带宽即 +10 log₁₀(8) = +9.03 dB。',
    tradeoff: '若发射功率、所需信噪比和其他参数不变，自由空间中达到同一接收门槛的距离变为原来的 1/√8。',
  },
  {
    id: 'wi-5',
    question: '如果雷达目标 RCS 小 100 倍（−20 dBsm）？',
    targetSandbox: 'S7',
    preset: { preset: 'x_radar', sigmaDbsm: -20 },
    phenomenon: '回波功率骤降 20 dB，但最大探测距离 R_max 只缩水到原来的 1/3.16（从 8.20 km 缩至 2.59 km）。',
    why: 'R_max ∝ σ^(1/4)，RCS 降为 1/100 对应 100^(-1/4) = 1/√10 ≈ 0.316。',
    tradeoff: '这是固定频率、散射方向和接收门槛的比例关系。实际散射截面会随观察方向而改变。',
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
    explanation: '理想竖直振子的方向图与方位角 φ 无关。因此在水平面内转动探针，各方位的读数相同。',
  },
  {
    id: 'MC-3',
    section: '3.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '某定向天线的第一副瓣电平为 −20 dBc，该副瓣峰值方向的功率密度是同距离主瓣峰值的百分之几？',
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
    prompt: '为什么常用 dB 刻度比较方向图的主瓣和弱副瓣？',
    options: [
      'A. dB 刻度能把天线增益画得更大',
      'B. 线性刻度下 −20 dB 以下的副瓣几乎贴在原点看不见，而它们也会影响干扰、杂波与噪声温度',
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
    prompt: '一副无耗天线与馈线匹配，增益为 10 dBi。总辐射功率 P_rad 与端口正向功率 P_inc 相比如何？',
    options: ['A. P_rad 是 P_inc 的 10 倍', 'B. 相等（P_rad = P_inc）', 'C. P_rad 是 P_inc 的 1/10', 'D. 取决于工作频率'],
    answer: 'B',
    misconceptionId: 'M1',
    explanation: '匹配时全部正向功率都被接受。无耗时接受的功率全部辐射出去。10 dBi 描述最强方向的辐射强度。',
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
    section: '3.3',
    lo: 'LO3',
    kind: 'numeric',
    prompt: '天线端口正向功率为 20 dBm，实现增益 G_re = 5 dBi，EIRP 是多少 dBm？',
    answer: 25,
    tolerance: 0.1,
    unit: 'dBm',
    explanation: 'EIRP_dBm = P_inc,dBm + G_re,dBi = 20 + 5 = 25 dBm。',
  },

  // 3.4
  {
    id: 'MC-10',
    section: '3.4',
    lo: 'LO4',
    kind: 'pol-delta-drag',
    prompt: '拖动相位差 δ，使等幅两分量（E₁ = E₂，波沿 +z 远离你）合成左旋圆极化（LHCP）：',
    targetDeg: 90,
    tolerance: 5,
    explanation: '在 IEEE 约定下（波沿 +z），δ = +90°（y 分量超前 x 90°）时顺传播方向看逆时针旋转，为 LHCP。',
  },
  {
    id: 'MC-11',
    section: '3.4',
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
    explanation: '任何线极化对理想圆极化的 PLF 恒为 1/2（−3.01 dB），绕视轴旋转不改变这个功率比。',
  },
  {
    id: 'MC-12',
    section: '3.4',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '两副线极化天线的极化方向夹角 ψ = 60°，极化失配因子 PLF 为？',
    options: ['A. 0.50 (−3.01 dB)', 'B. 0.75 (−1.25 dB)', 'C. 0.25 (−6.02 dB)', 'D. 0 (−∞ dB)'],
    answer: 'C',
    explanation: 'PLF = cos²(60°) = (0.5)² = 0.25，换算为 10 log₁₀(0.25) = −6.02 dB。',
  },

  // 3.3
  {
    id: 'MC-13',
    section: '3.3',
    lo: 'LO5',
    kind: 'pair',
    prompt: '将常见的三个 VSWR 数值与对应的回波损耗 RL（dB）一一配对：',
    pairItems: [
      { left: 'VSWR = 1.50（|Γ| = 0.20）', right: 'RL = 14.0 dB（反射 4%）' },
      { left: 'VSWR = 2.00（|Γ| = 1/3）', right: 'RL = 9.54 dB（反射 11.1%）' },
      { left: 'VSWR = 3.00（|Γ| = 0.50）', right: 'RL = 6.02 dB（反射 25%）' },
    ],
    explanation: '先由驻波比 s 求 |Γ| = (s−1)/(s+1)，再用 RL = −20 log₁₀|Γ|。回波损耗越大，反射功率越少。',
  },
  {
    id: 'MC-14',
    section: '3.3',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '单一谐振天线的品质因数 Q 加倍（谐振处仍匹配），其 VSWR ≤ 2 相对阻抗带宽大约？',
    options: ['A. 加倍', 'B. 减半', 'C. 变为 1/4', 'D. 不变'],
    answer: 'B',
    explanation: 'FBW = (s − 1)/(Q√s) ∝ 1/Q，这个单谐振近似下，Q 加倍时相对阻抗带宽约减半。',
  },
  {
    id: 'MC-15',
    section: '3.3',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '把一只理想无辐射的 50 Ω 假负载接在 50 Ω 馈线末端，测得 VSWR = 1.00。它是一副好天线吗？',
    options: [
      'A. 是的，超宽带完美天线',
      'B. 端口无反射，但接受的功率都转为热，辐射效率为零',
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
    section: '3.7',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '设天空亮温为 10 K，地面为 290 K。若方向图不变，波束从天顶转向地平线，地面所占权重增加，外部噪声温度 T_A 怎样变化？',
    options: ['A. 显著降低', 'B. 升高，因为地面亮温更高', 'C. 保持不变', 'D. 变为负值'],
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
    prompt: '两端对准且均在远区，发射功率、距离和两端有效面积不变。若工作频率升至原来的 4 倍，自由空间接收功率如何变化？',
    options: ['A. 下降 12 dB', 'B. 不变', 'C. 上升 12 dB', 'D. 下降 6 dB'],
    answer: 'C',
    misconceptionId: 'M7',
    explanation: '口径形式 P_r/P_t = A_et A_er / (λ² d²) ∝ f²：频率 ×4，λ 变为 1/4，接收功率为原来的 16 倍（+12.04 dB）。',
  },
  {
    id: 'MC-20',
    section: '3.6',
    lo: 'LO7',
    kind: 'mcq',
    prompt: '按理想单站回波方程，其余参数不变，传播距离加倍。为了保持相同的接收功率，发射功率应为原来的多少倍？',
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
  { id: 'SRS-02', conceptId: 'c.eirp', front: 'D、G、G_re 三者的区别？', back: 'G = e_cd · D（含导体/介质损耗）；G_re = (1 − |Γ|²) · G（再扣端口失配）。', contrastPair: ['方向性系数', '增益'] },
  { id: 'SRS-03', conceptId: 'c.eirp', front: 'EIRP 是真实辐射出去的功率吗？', back: '它给出最大辐射方向的各向同性等效功率 EIRP = P_inc · G_re。真实总辐射功率须对球面积分。' },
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
    keyTradeoff: '自由空间损耗约 121.70 dB。噪声底为 −94.96 dBm，要求信噪比 20 dB 且预留 10 dB，接收功率至少为 −64.96 dBm。若机载天线为 2 dBi，极化损耗为 3.01 dB，地面增益至少约为 30.74 dBi。预设的 28 dBi 只能留下约 7.26 dB 余量。',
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
    keyTradeoff: '自由空间损耗约 111.22 dB，接收功率为 −93.22 dBm，相对于 −137 dBm 的灵敏度还有 43.78 dB 余量。按本题预设再扣除地面及绕射损耗 20 dB 和衰落损耗 15 dB，就只剩 8.78 dB，未达到 10 dB 目标。',
  },
  {
    id: 'W3',
    title: 'W3 · 标准散射体的回波测量',
    tag: '10 GHz · 100 W · 33 dBi · σ = 0.01 m²',
    brief: '10 GHz 单基地雷达，发射 100 W（50 dBm），共用天线 33 dBi，P_min = −110 dBm，标准散射体 RCS = 0.01 m²（−20 dBsm）。算出 R_max 后，论证若要把探测距离翻倍，三种手段各需付出多少工程代价。',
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
    keyTradeoff: 'R_max = 3664 m（对比 1 m² 目标的 11 588 m，RCS 小 100 倍距离仅缩到 1/3.16）。要让距离翻倍：发射功率须 ×16（+12.04 dB）；或单程天线增益 +6.02 dB（口径面积 ×4，空域搜索变慢）；或将最低可检测功率降低 12.04 dB。',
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
  { id: 'c.gain', label: '方向性与普通增益', type: 'concept', lane: 'ledger', section: 's3-2', x: 385, y: 258 },
  { id: 'c.eirp', label: '实现增益与 EIRP', type: 'concept', lane: 'ledger', section: 's3-3', x: 485, y: 344 },
  { id: 'c.polellipse', label: '极化椭圆 (AR/τ/旋向)', type: 'concept', lane: 'ledger', section: 's3-4', x: 545, y: 222 },
  { id: 'c.plf', label: '极化失配因子 PLF', type: 'theorem', lane: 'ledger', section: 's3-4', x: 590, y: 306 },
  { id: 'c.zin', label: '输入阻抗 Z_A', type: 'concept', lane: 'ledger', section: 's3-3', x: 615, y: 128 },
  { id: 'c.gamma', label: 'Γ / VSWR / RL', type: 'concept', lane: 'ledger', section: 's3-3', x: 515, y: 148 },
  { id: 'c.bandwidth', label: '阻抗带宽与 Q', type: 'concept', lane: 'ledger', section: 's3-3', x: 455, y: 206 },

  // Link lane (right)
  { id: 'c.reciprocity', label: '互易定理', type: 'theorem', lane: 'link', section: 's3-5', x: 745, y: 128 },
  { id: 'c.ae', label: '有效口径 λ²G/4π', type: 'theorem', lane: 'link', section: 's3-5', x: 755, y: 214 },
  { id: 'c.he', label: '有效长度 h_e', type: 'concept', lane: 'link', section: 's3-5', x: 895, y: 194 },
  { id: 'c.noise', label: '噪声温度与 G/T', type: 'concept', lane: 'link', section: 's3-7', x: 905, y: 274 },
  { id: 'c.friis', label: '弗里斯传输方程', type: 'theorem', lane: 'link', section: 's3-6', x: 735, y: 314 },
  { id: 'c.fspl', label: '自由空间路径损耗', type: 'concept', lane: 'link', section: 's3-6', x: 690, y: 392 },
  { id: 'c.snr', label: '链路预算与 SNR', type: 'method', lane: 'link', section: 's3-7', x: 845, y: 382 },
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
