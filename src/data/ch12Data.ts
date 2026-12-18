import type {
  DerivationSpec,
  MisconceptionItem,
  MicroCheckSpec,
  WhatIfItem,
} from './ch01Data.ts';

// ============================================================
// Chapter 12 Three Cognition Lanes (Spec §1.2)
// ============================================================
export type Ch12LaneId = 'large' | 'small' | 'system';

export const CH12_LANES: Array<{ id: Ch12LaneId; label: string; color: string; question: string }> = [
  {
    id: 'large',
    label: '大尺度主线',
    color: 'var(--c-geom)',
    question: '在缺乏精确地形与射线数据时，如何统计预测大尺度路径损耗与阴影余量？',
  },
  {
    id: 'small',
    label: '小尺度主线',
    color: 'var(--c-beam)',
    question: '移动终端仅位移几厘米，为何接收信号功率可能骤降 20 dB 以上？',
  },
  {
    id: 'system',
    label: '系统主线',
    color: 'var(--c-phase)',
    question: '掌握随机信道的时频空统计特性后，如何采取抗衰落技术并完成端到端系统设计？',
  },
];

export interface Ch12SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  lane?: Ch12LaneId;
  duration: string;
}

export const CH12_SECTIONS: Ch12SectionMeta[] = [
  { id: 's12-0', num: '12.0', shortTitle: '开篇：随机多径信道中的统计规律', title: '开篇：随机多径信道中的统计规律', duration: '约 2 分钟' },
  { id: 's12-1', num: '12.1', shortTitle: '大尺度路径损耗（Hata/3GPP）与对数正态阴影', title: '大尺度路径损耗（Hata/3GPP）与对数正态阴影', lane: 'large', duration: '约 9 分钟' },
  { id: 's12-2', num: '12.2', shortTitle: '随机相量叠加：瑞利与莱斯小尺度衰落', title: '随机相量叠加：瑞利与莱斯小尺度衰落', lane: 'small', duration: '约 9 分钟' },
  { id: 's12-3', num: '12.3', shortTitle: '功率延迟分布 PDP 与相干带宽', title: '功率延迟分布 PDP 与相干带宽', lane: 'small', duration: '约 10 分钟' },
  { id: 's12-4', num: '12.4', shortTitle: '多普勒扩展、相干时间与抗衰落分集', title: '多普勒扩展、相干时间与抗衰落分集', lane: 'system', duration: '约 11 分钟' },
  { id: 's12-5', num: '12.5', shortTitle: '从信噪比、带宽到香农容量与通感权衡', title: '从信噪比、带宽到香农容量与通感权衡', lane: 'system', duration: '约 12 分钟' },
  { id: 'ris-lab', num: '12.6', shortTitle: '毫米波稀疏信道与智能超表面 RIS', title: '毫米波稀疏信道与智能超表面 RIS', lane: 'system', duration: '约 8 分钟' },
  { id: 'end-to-end', num: '12.7', shortTitle: '全书端到端无线链路综合设计实验（S8）', title: '全书端到端无线链路综合设计实验（S8）', lane: 'system', duration: '30–60 分钟' },
  { id: 's12-r', num: '12.8', shortTitle: '全书十二章知识总图与综合回顾', title: '全书十二章知识总图与综合回顾', duration: '约 5 分钟' },
];

// ============================================================
// Derivations D1–D6 (expanded derivations with original sandbox actions)
// ============================================================
export const CH12_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6', DerivationSpec> = {
  D1: {
    id: 'D1',
    title: '一条直线加一个标准差',
    section: '12.1',
    sandbox: 'S1',
    lo: 'LO1 / LO2',
    gist: '真实城市既不是自由空间也不是平地——把双对数斜率当作路径损耗指数 n_L，把地点起伏当作对数正态阴影 X_σ，再用高斯分位数算出阴影余量与面积覆盖率。',
    recap: [
      '中值路径损耗：L̄(d) = L(d₀) + 10 n_L log₁₀(d/d₀)（双对数直线）。',
      '对数正态阴影：L(d) = L̄(d) + X_σ，X_σ ~ N(0, σ_s²)（dB）。',
      '阴影余量：M_阴 = σ_s Φ⁻¹(p)，90% / 95% / 99% 分别对应 1.28 / 1.645 / 2.33 σ_s；面积覆盖率总高于边缘覆盖率。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`\begin{aligned}\Delta L_{\rm free}&=20\lg(d/d_0)\\\Delta L_{\rm two\,ray}&\simeq40\lg(d/d_0)\end{aligned}`,
        narration:
          '已经见过两个极端：自由空间每十倍距离损耗 20 dB，平地远区 40 dB。真实环境落在两者之间或之外——把这个斜率当作一个待定的参数。',
        why: '↩ 3.6、↩ 9.4。',
        sandboxActionLabel: '同步 S1：900 MHz 自由空间 vs 平地双径',
        sandboxPreset: { models: ['fspl', 'tworay'], freqMhz: 900, hb: 30, hm: 1.5, seed: 12 },
      },
      {
        id: 'via-2-1',
        depth: 'detail',
        tex: String.raw`\frac{\bar P_r(d)}{\bar P_r(d_0)}=\left(\frac d{d_0}\right)^{-n_L}`,
        narration: '把天线与频率固定，先选一个参考距离，消去未知的比例常数。这里的功率指用于拟合趋势的代表值。',
      },
      {
        id: 'via-2-2',
        depth: 'detail',
        tex: String.raw`\Delta L=-10\lg\frac{\bar P_r(d)}{\bar P_r(d_0)}`,
        narration: '功率减小对应损耗增大，所以需要负号。距离翻倍时增加 3.0103 倍路径损耗指数的分贝数。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{\\bar L(d)=L(d_0)+10\\,\\T{geom}{n_L}\\log_{10}\\frac{d}{d_0}}',
        narration:
          '对数距离模型。在双对数坐标上，中值路径损耗是一条直线：d₀ 处的截距，加上斜率 10·n_L。n_L 叫路径损耗指数。',
        why: '典型值（量级）：自由空间 2；城区宏小区 3–4；室内同层视距 1.6–1.8（走廊的波导效应）；穿墙 4–6。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{aligned} L_{\rm Hata}&=69.55+26.16\lg f\\&-13.82\lg h_b-a(h_m)\\&+(44.9-6.55\lg h_b)\lg d \end{aligned}`,
        narration:
          '奥村在东京实测、秦正治拟合出的公式，就是这种形式：最后一项的系数除以 10 即路径损耗指数，它随基站天线高度变化。',
        why: 'f 以 MHz、d 以 km、高度以 m 计；适用 150–1500 MHz、1–20 km、h_b 30–200 m。h_b=30 m 时 n_L=3.52。',
        sandboxActionLabel: '同步 S1：自由空间 + Hata 城区',
        sandboxPreset: { models: ['fspl', 'hata_urban'], freqMhz: 900, hb: 30, hm: 1.5, seed: 12 },
        approx: {
          id: 'A1',
          drop: '具体地形、街道走向、建筑分布',
          condition: '模型标定的频率、距离、高度范围内；给出的是中值',
          meter: 'S1 的“适用范围”虚线与模拟散点',
        },
        checkpoint: {
          type: 'numeric',
          prompt: '基站天线高 30 m 时，Hata 模型的距离项系数是 35.2。距离从 1 km 增加到 2 km，中值路径损耗增加多少 dB？',
          answer: 10.6,
          tolerance: 0.3,
          feedback: {
            correct: '正确！35.2 × log₁₀(2) ≈ 35.2 × 0.301 = 10.6 dB（比自由空间的 6 dB 多 4.6 dB）。',
            wrong: '提示：按 ΔL = 35.2 × log₁₀(2/1) 计算，log₁₀(2) ≈ 0.301。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{aligned}L(d)&=\bar L(d)+X_\sigma\\X_\sigma&\sim\mathcal N(0,\sigma_s^2)\quad\mathrm{(dB)}\end{aligned}`,
        narration:
          '同样距离的不同地点，有的被楼挡住，有的正对街口。实测值围绕中值上下散开，用分贝表示时近似服从高斯分布——这就是对数正态阴影衰落。',
        why: '许多独立的遮挡因子在线性域相乘，取对数后相加——中心极限定理给出高斯分布。',
        sandboxActionLabel: '同步 S1：打开模拟散点（σ_s=8 dB, 种子 #12）',
        sandboxPreset: { showScatter: true, sigmaS: 8, seed: 12 },
      },
      {
        id: 'via-5-1',
        depth: 'detail',
        tex: String.raw`\begin{aligned}M&=L_{\max}-\bar L(d)\\L(d)\le L_{\max}&\iff X_\sigma\le M\end{aligned}`,
        narration: '接收门限与允许的最大损耗对应。预留 M dB，就能容纳不超过 M 的额外损耗。',
      },
      {
        id: 'via-5-2',
        depth: 'detail',
        tex: String.raw`Z=X_\sigma/\sigma_s,\quad P(Z\le z)=\Phi(z)`,
        narration: '把分贝残差除以正的标准差，就能用同一张标准正态分布表处理不同街区。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\begin{aligned}p&=P(X_\sigma\le M)=\Phi(M/\sigma_s)\\ M&=\sigma_s\Phi^{-1}(p)\end{aligned}`,
        narration:
          '只按中值设计，小区边缘只有一半的地点收得到。要让边缘 p 这么多的地点都收得到，就得多留一份余量：标准差乘以高斯分布的分位数。',
        why: 'p=90% → 1.28 σ_s；95% → 1.645 σ_s；99% → 2.33 σ_s。σ_s=8 dB：10.3 / 13.2 / 18.6 dB。',
        sandboxActionLabel: '同步 S1：边缘覆盖 90%（阴影余量 10.25 dB）',
        sandboxPreset: { sigmaS: 8, edgeTargetPct: 90, showScatter: true, seed: 12 },
      },
      {
        id: 'via-6-1',
        depth: 'detail',
        tex: String.raw`u=d/R,\qquad dF=\frac{2\pi d\,\mathrm{d}d}{\pi R^2}=2u\,\mathrm{d}u`,
        narration: '边缘达标率只检查一条圆周。若用户在圆盘上均匀分布，需要按每个圆环所占的面积加权。',
      },
      {
        id: 'via-6-2',
        depth: 'detail',
        tex: String.raw`F_u=\int_0^1 2u\,\Phi\left(\frac{M-10n_L\lg u}{\sigma_s}\right)\mathrm{d}u`,
        narration: '内圈距离更小，余量更大。把同一幂律和标准差视为全区有效，对各圈达标概率取平均。这是忽略近站距离下限的示意积分。',
      },
      {
        id: 'via-6-3',
        depth: 'detail',
        tex: String.raw`\begin{aligned}x&=-\ln u,\quad a=\frac{M}{\sqrt 2\sigma_s}\\b&=\frac{10 n_L\lg e}{\sqrt 2\sigma_s}\\F_u&=\int_0^\infty e^{-2x}[1+\mathrm{erf}(a+bx)]\,dx\end{aligned}`,
        narration: '变量替换消掉对数。对指数项积分、对误差函数求导，边界贡献为 (1+erf a)/2。',
      },
      {
        id: 'via-6-4',
        depth: 'detail',
        tex: String.raw`-2x-(a+bx)^2=-(a+bx+1/b)^2+(1+2ab)/b^2`,
        narration: '剩余积分是高斯尾部。配平方后用互补误差函数 erfc 表示，b 为正。',
      },
      {
        id: 's6',
        depth: 'detail',
        tex: String.raw`\begin{aligned}F_u={}&\tfrac12(1+\mathrm{erf}\,a)\\&+\tfrac12e^{(1+2ab)/b^2}\mathrm{erfc}(a+1/b)\end{aligned}`,
        narration:
          '小区内部离基站更近，信号更强。把覆盖概率对整个圆形小区积分，得到面积覆盖率——它总比边缘覆盖率高。',
        why: 'n_L=3.5、σ_s=8 dB：边缘 75% ↔ 面积 89.9%；边缘 90% ↔ 面积 96.6%。',
      },
    ],
  },

  D2: {
    id: 'D2',
    title: '很多随机小箭头的和',
    section: '12.2',
    sandbox: 'S2',
    lo: 'LO3',
    gist: '许多相位随机的小相量首尾相接，中心极限定理让实部和虚部各自趋于高斯分布——合成包络服从瑞利分布，功率服从指数分布；加上一条强直射就变成莱斯分布。',
    recap: [
      '无主导直射（散射路径多且无主导项）：包络 r 服从瑞利分布，功率 γ 服从指数分布，P(γ < γ₀) = 1 − e^{−γ₀/γ̄} ≈ γ₀/γ̄。',
      '瑞利“十倍律”：低 10 dB 约 10%（9.5%），低 20 dB 约 1%（1.0%），低 30 dB 约 0.1%。',
      '莱斯 K 因子 = 直射功率 / 散射功率：K=6 dB 时 1% 中断余量降到 11.6 dB；K=10 dB 时降到 6.2 dB。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: String.raw`h=\sum_k a_k e^{j\phi_k},\quad \phi_k=\phi_{k,0}-2\pi\ell_k/\lambda`,
        narration:
          '接收点的场是所有路径之和。每条路径是一个小相量：幅度是它的强弱，相位由它走过的路程决定。路程差一个波长，相位就转一整圈——所以各路径的相位实际上是乱的。',
        sandboxActionLabel: '同步 S2：N=8 瑞利随机相量链（种子 #3）',
        sandboxPreset: { nPaths: 8, kDb: -100, seed: 3 },
      },
      {
        id: 'via-2-1',
        depth: 'detail',
        tex: String.raw`\begin{aligned}X&=\sum_k a_k\cos\phi_k\\Y&=\sum_k a_k\sin\phi_k\end{aligned}`,
        narration: '要求合成箭头的长度，先沿两条正交轴相加。路径相位包含传播与反射相移。在一小段街区中先固定各路幅度。',
      },
      {
        id: 'via-2-2',
        depth: 'detail',
        tex: String.raw`\mathbb E[\cos\phi]=\frac1{2\pi}\int_0^{2\pi}\cos u\,du=0`,
        narration: '相位在一圈内等可能。隔半圈的投影正负相抵，正弦投影的均值也为零。',
      },
      {
        id: 'via-2-3',
        depth: 'detail',
        tex: String.raw`\mathbb E[\cos^2\phi]=\tfrac12,\qquad\mathbb E[\cos\phi\sin\phi]=0`,
        narration: '用二倍角公式，cos² 的常数项为一半，其余项积分为零。正弦投影分走另一半功率。',
      },
      {
        id: 'via-2-4',
        depth: 'detail',
        tex: String.raw`\mathrm{Var}(X)=\mathrm{Var}(Y)=\tfrac12\sum_k a_k^2=\sigma^2`,
        narration: '独立相位使不同路径的交叉项平均为零。每一支的方差可以相加，同一路的两种投影也不相关。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: String.raw`(X,Y)\ \approx\ \mathcal N(\mathbf{0},\sigma^2 I_2)`,
        narration: '没有单路支配、许多独立小量相加时，联合中心极限定理给出二维高斯近似。此时不相关的两个高斯分量彼此独立。只有两路时不能直接套用。',
        sandboxActionLabel: '同步 S2：N=32，洗牌 2000 次观察复平面云团',
        sandboxPreset: { nPaths: 32, kDb: -100, nSamples: 2000, seed: 3 },
        approx: {
          id: 'A2',
          drop: '路径数有限、各径幅度不等时的偏离',
          condition: '许多独立、相位均匀的散射路径，无主导项',
          meter: 'S2 的 K-S 拟合优度读数',
        },
      },
      {
        id: 'via-3-1',
        depth: 'detail',
        tex: String.raw`p_{X,Y}(x,y)=\frac{1}{2\pi\sigma^2}\exp\left[-\frac{x^2+y^2}{2\sigma^2}\right]`,
        narration: '独立分量的密度相乘。指数里只有到原点距离的平方，所以同一个圆周上处处等密。',
      },
      {
        id: 'via-3-2',
        depth: 'detail',
        tex: String.raw`x=r\cos\theta,\quad y=r\sin\theta`,
        narration: '接收包络只关心长度。用极坐标把角度单独列出来，稍后累加所有方向。',
      },
      {
        id: 'via-3-3',
        depth: 'detail',
        tex: String.raw`\left|\frac{\partial(x,y)}{\partial(r,\theta)}\right|=\begin{vmatrix}\cos\theta&-r\sin\theta\\\sin\theta&r\cos\theta\end{vmatrix}=r`,
        narration: '按两行两列展开，得到 r 乘正弦平方与余弦平方之和。这就是圆环里小扇区的面积因子。',
      },
      {
        id: 'via-3-4',
        depth: 'detail',
        tex: String.raw`p_R(r)=\int_0^{2\pi}\frac{r}{2\pi\sigma^2}e^{-r^2/(2\sigma^2)}\,d\theta`,
        narration: '沿圆周积分，系数中的 2π 消掉。导入实验里加宽环带时，落在里面的样本比例近似等于密度乘环宽。',
      },
      {
        id: 'via-3-5',
        depth: 'detail',
        tex: String.raw`\gamma=r^2,\quad \frac{dr}{d\gamma}=\frac1{2\sqrt\gamma},\quad \bar\gamma=2\sigma^2`,
        narration: '用功率作为横轴时，等宽的功率区间对应不同的包络区间。把包络密度乘以这个换元因子。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{aligned}p_R(r)&=\frac r{\sigma^2}e^{-r^2/(2\sigma^2)},\quad r\ge0\\p_\gamma(g)&=\frac1{\bar\gamma}e^{-g/\bar\gamma},\quad g\ge0\end{aligned}`,
        narration: '两个独立高斯量合成的长度，服从瑞利分布；它的平方——功率——服从指数分布。',
      },
      {
        id: 'via-4-1',
        depth: 'detail',
        tex: String.raw`P_{\rm out}=\int_0^{\gamma_0}p_\gamma(g)\,dg,\quad \gamma_0/\bar\gamma=10^{-M/10}`,
        narration: '只数功率低于接收门限的样本。门限比均值低 M dB 时，先把分贝差换成功率比。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{aligned}P(\gamma<\gamma_0)&=1-e^{-\gamma_0/\bar\gamma}\\&\simeq\gamma_0/\bar\gamma\quad(\gamma_0\ll\bar\gamma)\end{aligned}`,
        narration:
          '功率低于某个门限的概率。门限远低于平均值时，这个概率就等于门限与平均功率之比——低 10 dB 是 10%，低 20 dB 是 1%，低 30 dB 是千分之一。',
        why: '精确值：9.52%、0.995%、0.100%。中位数比平均值低 1.59 dB。',
        checkpoint: {
          type: 'mcq',
          prompt: '瑞利信道中，要求 99.9% 的时间信号不低于门限（即 0.1% 中断），需要留多少衰落余量？',
          options: ['A. 10 dB', 'B. 20 dB', 'C. 30 dB'],
          answer: 'C',
          feedback: {
            A: '10 dB 只对应约 9.5% 中断概率。',
            B: '20 dB 对应 1.0% 中断概率（99% 不中断）。',
            C: '正确！瑞利信道每降 10 倍中断概率需要多留 10 dB：0.1% = 10⁻³ 对应 30.0 dB。',
          },
        },
      },
      {
        id: 'via-5-1',
        depth: 'detail',
        tex: String.raw`M=-10\lg[-\ln(1-P_{\rm out})]`,
        narration: '将上式反过来解余量。中断目标 1% 时，门限约为均值的 0.01005 倍，要预留 19.98 dB。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'h=\\underbrace{A\\,e^{j\\phi_0}}_{\\text{直射}}+\\underbrace{X+jY}_{\\text{散射}},\\qquad\\boxed{\\T{amp}{K}=\\frac{A^{2}}{2\\sigma^{2}}}',
        narration:
          '如果有一条路径明显强于其他（比如直射），那团云就不再以原点为中心，而是被推到了直射相量的端点周围。直射功率与散射功率之比叫 K 因子。',
        sandboxActionLabel: '同步 S2：莱斯 K = 10 dB（观察云团远离原点）',
        sandboxPreset: { nPaths: 16, kDb: 10, seed: 3 },
      },
      {
        id: 'via-6-1',
        depth: 'detail',
        tex: String.raw`|h|=|he^{-j\phi_0}|=|A+X^\prime+jY^\prime|`,
        narration: '把坐标系一起旋转，让直达相量沿实轴。圆对称散射云的形状不变，长度也不变。',
      },
      {
        id: 'via-6-2',
        depth: 'detail',
        tex: String.raw`(r\cos\theta-A)^2+(r\sin\theta)^2=r^2+A^2-2Ar\cos\theta`,
        narration: '高斯云的中心平移到 (A,0)，但接收包络仍从原点量。展开平方，同一个环上各角度的概率密度不再相等。',
      },
      {
        id: 'via-6-3',
        depth: 'detail',
        tex: String.raw`I_0(z)=\frac1{2\pi}\int_0^{2\pi} e^{z\cos\theta}\,d\theta`,
        narration: '把与角度无关的因子移到积分外。剩下的角平均定义为零阶第一类修正贝塞尔函数。这里 z = Ar/σ²。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'p(r)=\\frac{r}{\\sigma^{2}}\\exp\\!\\Big(-\\frac{r^{2}+A^{2}}{2\\sigma^{2}}\\Big)\\,I_0\\!\\Big(\\frac{A\\,r}{\\sigma^{2}}\\Big)',
        narration: '当直达幅度 A 为零，I₀(0)=1，公式退化为瑞利密度。按同一平均功率比较时保持 A²+2σ² 不变。K 越大，点云相对于平均半径越集中。',
        why: '功率比平均值低 10 dB 的概率：K=0 dB 时 7.3%；6 dB 时 1.6%；10 dB 时 0.074%。1% 中断所需余量：瑞利 20.0 dB；K=6 dB 时 11.6 dB；K=10 dB 时 6.2 dB。',
      },
    ],
  },

  D3: {
    id: 'D3',
    title: '回波在频率上留下的指纹',
    section: '12.3',
    sandbox: 'S3',
    lo: 'LO4',
    gist: '冲激响应 h(τ) 与频率响应 H(f) 构成傅里叶变换对：回波拖得越长（σ_τ 越大），频率响应的缺口就越密（相干带宽 B_c 越小）。',
    recap: [
      '两径信道 |H(f)|² = 1 + b² + 2b cos(2πfΔτ)，相邻深缺口间距为 1/Δτ。',
      '均方根时延扩展 σ_τ 与相干带宽成反比：B_c ≈ 1/(5σ_τ)（相关 0.5，本章默认）或 1/(50σ_τ)（相关 0.9）。',
      '平坦 vs 频选是信号带宽与 B_c 比较的结果；时域上等价于码间干扰与循环前缀 T_CP ≥ τ_max。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'h(\\tau)=\\sum_k a_k\\,\\delta(\\tau-\\tau_k)',
        narration:
          '发一个极窄的脉冲，接收端收到一串回波：每条路径一个，各有各的到达时间和幅度。这就是信道的冲激响应。',
        sandboxActionLabel: '同步 S3：单径（理想水平频率响应）',
        sandboxPreset: { preset: 'single', fSpanMhz: 5, seed: 1 },
      },
      {
        id: 'via-2-1',
        depth: 'detail',
        tex: String.raw`y(t)=\sum_k a_k x(t-\tau_k)`,
        narration: '先冻结接收位置。每条路径可以看作对同一份输入做一次缩放、相移和延时，aₖ 包含中心频率的初相。',
      },
      {
        id: 'via-2-2',
        depth: 'detail',
        tex: String.raw`\int \delta(\tau-\tau_k)e^{-j2\pi f\tau}\,d\tau=e^{-j2\pi f\tau_k}`,
        narration: '傅里叶变换中，冲激只留下到达时刻的取值。这里的 f 代表相对中心频率的频偏。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\T{phase}{H(f)}=\\sum_k a_k\\,e^{-j2\\pi f\\tau_k}',
        narration:
          '对它做傅里叶变换，得到信道的频率响应：每条路径贡献一个随频率旋转的相量，时延越大转得越快。',
        why: '↩ 6.2 口径场与方向图的关系：a_k ↔ 口径上的激励，τ_k ↔ 位置，f ↔ 角度变量。',
      },
      {
        id: 'via-3-1',
        depth: 'detail',
        tex: String.raw`|1+be^{-j\psi}|^2=(1+be^{-j\psi})(1+be^{j\psi})`,
        narration: '先把直达幅度取为 1，回波相对幅度为正实数 b，中心频率同相。复数乘以共轭才是功率。两项交叉乘积相加成为 2b cos ψ。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\begin{aligned}|H(f)|^2&=1+b^2+2b\cos(2\pi f\Delta\tau)\\\Delta f_{\rm notch}&=1/\Delta\tau\end{aligned}`,
        narration:
          '最简单的情形，一条直达、一条回波（相对幅度 b，晚到 Δτ）。两个相量时而同向时而反向，频率响应像梳子：每隔 1/Δτ 一个缺口。',
        sandboxActionLabel: '同步 S3：两径等幅 Δτ=1 μs（1 MHz 梳状缺口）',
        sandboxPreset: { preset: 'two_ray_1us', fSpanMhz: 5, seed: 1 },
        checkpoint: {
          type: 'numeric',
          prompt: '回波比直达波多走了 300 m。频率响应上相邻两个缺口相隔多少 MHz？',
          answer: 1.0,
          tolerance: 0.02,
          feedback: {
            correct: '300 m ÷ c ≈ 1 μs；缺口间隔 1/Δτ = 1.0 MHz。',
            wrong: '先求路程差对应的时延 Δτ = 300 m / (3×10⁸ m/s)，再取倒数 1/Δτ。',
          },
        },
      },
      {
        id: 'via-4-1',
        depth: 'detail',
        tex: String.raw`|H|_{\min}^2=(1-b)^2,\quad |H|_{\max}^2=(1+b)^2`,
        narration: '只有等幅两路反相时才能完全抵消。街道探针会再除以 1+b² 归一化，凹口位置不变。',
      },
      {
        id: 'via-4-2',
        depth: 'detail',
        tex: String.raw`w_k=\frac{P_k}{\sum P_i},\qquad\sigma_\tau^2=\sum_k w_k(\tau_k-\bar\tau)^2`,
        narration: '用相对平均功率作非负权重。先求加权平均时延，再把各条路径偏离均值的距离平方求和。整体增加一个时延，所有偏差不变。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\begin{aligned}\bar\tau&=\sum_k w_k\tau_k\\\sigma_\tau&=\sqrt{\sum_k w_k\tau_k^2-\bar\tau^2}\end{aligned}`,
        narration:
          '很多条路径时，用一个数概括回波拖得有多“散”：以功率为权重的时延标准差——均方根时延扩展。',
        why: '标准抽头模型：步行 EPA 43 ns；车载 EVA 357 ns；典型城区 ETU 991 ns。两条等幅路径 Δτ=1 μs 为 500 ns。',
      },
      {
        id: 'via-5-1',
        depth: 'detail',
        tex: String.raw`\Delta\tau=1\,\mu s:\quad\bar\tau=0.5\,\mu s,\quad \sigma_\tau=0.5\,\mu s`,
        narration: '理想等功率双径，两路各偏离平均值半个时差。平均功率不含两径间的瞬时交叉项。',
      },
      {
        id: 'via-5-2',
        depth: 'detail',
        tex: String.raw`\rho_H(\Delta f)=\sum_k w_k e^{-j2\pi\Delta f\tau_k}`,
        narration: '在互不相关散射近似下，把两频点的响应相乘并对其中一个取共轭，取平均时不同路径的交叉项消失。延迟越分散，同样频偏带来的相位差越大。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`B_{c,0.5}\sim(5\sigma_\tau)^{-1},\quad B_{c,0.9}\sim(50\sigma_\tau)^{-1}`,
        narration: '两条都是量级估计。等功率双径有 |ρ| = |cos(πΔfΔτ)|，时差 1 μs 时首次降至 0.5 约在 333 kHz，经验值则是 400 kHz。两者都不同于 1 MHz 的凹口间隔。',
        approx: {
          id: 'A3',
          drop: '功率时延谱的具体形状',
          condition: '经验关系；系数随相关度门限与谱形变化，量级正确',
          meter: 'S3：由样本频率相关函数直接量出的 B_c 与公式值并列',
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\begin{aligned}B_{\rm sig}\ll B_c&:\ \text{近似平坦}\\B_{\rm sig}\gg B_c&:\ \text{明显频率选择性}\end{aligned}`,
        narration:
          '信号的带宽比相干带宽窄得多，整个频带一起涨落——平坦衰落。宽得多，带内就有的地方强、有的地方弱——频率选择性衰落。',
        sandboxActionLabel: '同步 S3：典型城区 ETU（σ_τ=991 ns, B=200 kHz）',
        sandboxPreset: { preset: 'ETU', signalBwKhz: 200, fSpanMhz: 5, seed: 1 },
      },
      {
        id: 's7',
        depth: 'core',
        tex: String.raw`T_{\rm CP}\ge\tau_{\max}-\tau_{\min},\quad \eta=\frac{T_u}{T_u+T_{\rm CP}}`,
        narration: '若有效符号时长为 Tᵤ，在它前面复制末尾的一段。到有效窗口开始时，最迟回波也应来自本符号。定时准确且符号内信道近似不变时，丢弃前缀后可按子载波单独均衡。保护时间越长，有效时间占比越低。',
        why: '15 kHz 子载波间隔的常规循环前缀约 4.7 μs，可容纳 1.4 km 路程差；30 kHz 时 2.34 μs（0.70 km）。',
      },
    ],
  },

  D4: {
    id: 'D4',
    title: '动起来之后',
    section: '12.4',
    sandbox: 'S4',
    lo: 'LO5',
    gist: '沿不同方向投影速度，得到不同的频移。平面内各向均匀散射时会出现 U 形谱。自相关函数把空间位移与时间间隔联系起来。',
    recap: [
      '最大多普勒频移 f_m = v/λ；二维各向同性散射给出 U 形克拉克谱与自相关 J₀(2πf_m Δt)。',
      '相干时间 T_c ≈ 0.423/f_m（本章默认）；均匀散射下，约 0.38λ 处出现第一个相关零点。',
      '电平通过率 N_R 与平均衰落持续时间 τ̄_衰 的乘积严格等于低于门限的概率 1 − e^{−ρ²}。',
    ],
    steps: [
      {
        id: 'via-1-1',
        depth: 'detail',
        tex: String.raw`\Delta\ell_k\simeq-v\Delta t\cos\alpha_k,\quad \Delta\phi_k=-2\pi\Delta\ell_k/\lambda`,
        narration: '来波源方向与速度平行时，路程缩短最快。先把路程变化变成弧度，再除以 2π 和所用时间，就得到每秒多遇到的周期数。',
      },
      {
        id: 's1',
        depth: 'core',
        tex: 'f_{D,k}=\\frac{v}{\\lambda}\\cos\\alpha_k=\\T{phase}{f_m}\\cos\\alpha_k',
        narration:
          '接收机以速度 v 运动。迎面来的路径频率升高，背后来的降低，侧面来的不变——每条路径的多普勒频移取决于它的到达方向与运动方向的夹角。',
        sandboxActionLabel: '同步 S4：60 km/h，900 MHz（f_m=50 Hz, 种子 #5）',
        sandboxPreset: { vKmh: 60, freqGhz: 0.9, seed: 5 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'h(t)=\\sum_k a_k\\,e^{j(2\\pi f_m\\cos\\alpha_k\\,t+\\phi_k)}',
        narration: '于是每个小相量以自己的速率旋转。它们的和——信道增益——随时间起伏。',
      },
      {
        id: 'via-3-1',
        depth: 'detail',
        tex: String.raw`f=f_m\cos\alpha,\quad |df/d\alpha|=f_m|\sin\alpha|`,
        narration: '平面内来波方位均匀分布。相同的角度小区间在频率轴上被压缩或拉宽。靠近正前方、正后方时，频率随角度变化很慢。',
      },
      {
        id: 'via-3-2',
        depth: 'detail',
        tex: String.raw`S(f)\,df=2\frac{|d\alpha|}{2\pi}`,
        narration: '每个区间内的频移对应两个对称的来波方向，因此要乘 2。用归一化总功率 1 除以所在频带宽度，得到谱密度。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`S(f)=\frac{1}{\pi\sqrt{f_m^2-f^2}},\qquad |f|<f_m`,
        narration:
          '假设散射体均匀分布在接收机四周（克拉克模型）。接收信号的频谱从一根谱线展宽成一个浴缸形：两端 ±f_m 处最高。',
        approx: {
          id: 'A4',
          drop: '到达角的非均匀分布、三维散射、直射分量',
          condition: '二维各向同性散射；毫米波的稀疏信道明显偏离',
          meter: 'S4 的到达角分布选项（均匀 vs 扇区）',
        },
      },
      {
        id: 'via-4-1',
        depth: 'detail',
        tex: String.raw`R(\Delta t)=\frac1{2\pi}\int_0^{2\pi}e^{j2\pi f_m\Delta t\cos\alpha}\,d\alpha`,
        narration: '将两个时刻的信道作共轭乘积再平均，独立随机初相使不同路径的交叉项消失。每个来向只剩一项时间差带来的相位。这个角平均就是 J₀ 的积分表达式。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'R(\\Delta t)=J_0\\big(2\\pi f_m\\,\\Delta t\\big)=J_0\\Big(\\frac{2\\pi}{\\lambda}\\,\\Delta x\\Big)',
        narration:
          '频谱的傅里叶变换是时间自相关：零阶贝塞尔函数。把时间差换成走过的距离 Δx=vΔt，就是空间相关——移动 0.38 个波长，相关降到零。',
        why: '↩ 8.1 的 J₀(kd)。时间上的“换一个信道”与空间上的“换一根天线”是同一件事。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\T{beam}{T_c}\\approx\\frac{0.423}{f_m}}',
        narration: '这里用常见的几何平均经验尺度。也可以先规定相关门限，再求首次降到该值的时间。两种定义得到的数值不同。',
        why: '最宽松估计 1/f_m；0.423/f_m 是经验时间尺度。S4 另标出功率相关约为 0.5 的时间，即场相关幅度约为 0.707 时的 0.179/f_m。使用时须注明定义。',
        checkpoint: {
          type: 'numeric',
          prompt: '载频 3.5 GHz、车速 120 km/h。最大多普勒频移约多少 Hz？',
          answer: 389,
          tolerance: 5,
          feedback: {
            correct: '正确！v = 33.33 m/s，λ = 0.0857 m，f_m = v/λ ≈ 389.2 Hz（T_c ≈ 1.09 ms）。',
            wrong: '先把 120 km/h 除以 3.6 换成 m/s，再乘以 f / c。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`\begin{aligned}T_s\ll T_c&:\ \text{慢衰落}\\T_s\gtrsim T_c&:\ \text{快衰落}\end{aligned}`,
        narration: '与上一节一样，快慢是相对的：拿信号的时间尺度去比相干时间。',
        sandboxActionLabel: '同步 S4：高铁 350 km/h、3.5 GHz（f_m=1135 Hz, 快衰落）',
        sandboxPreset: { vKmh: 350, freqGhz: 3.5, slotMs: 0.5, seed: 5 },
      },
      {
        id: 'via-7-1',
        depth: 'detail',
        tex: String.raw`p_{\rm low}=1-e^{-\rho^2},\qquad \rho=\frac{r_0}{\sqrt{\mathbb E[R^2]}}`,
        narration: '先将包络门限按均方根幅度归一化，再用瑞利分布计算总的低于门限时间比例。功率比为 −10 dB 时，ρ 是 0.1 的平方根。',
      },
      {
        id: 'via-7-2',
        depth: 'detail',
        tex: String.raw`N_R=p_R(r_0)\int_0^\infty u\,p_{\dot R}(u)\,du`,
        narration: '在很短的时间里，向上斜率为 u 的轨迹只有从门限下方宽约 uΔt 的区域出发才会穿越。平稳、可微的各向均匀瑞利模型中幅度和斜率独立，上穿与下穿的长期平均速率相同。',
      },
      {
        id: 'via-7-3',
        depth: 'detail',
        tex: String.raw`\sigma_{\dot R}^2=2\pi^2 f_m^2\sigma^2,\quad \mathbb E[(\dot R)_+]=\frac{\sigma_{\dot R}}{\sqrt{2\pi}}`,
        narration: '每个分量求导都会乘 2πf。对均匀来向，频移平方的均值为最大频移平方的一半。径向斜率是高斯导数沿包络方向的投影，正半轴的一阶矩给出右式。',
      },
      {
        id: 'via-7-4',
        depth: 'detail',
        tex: String.raw`\bar T_{\rm fade}=\frac{p_{\rm low}}{N_R}`,
        narration: '观察足够长时间，总低谷时长除以下穿次数就是平均持续时间。上下同除以总观察时长，得到比例除以速率。静止无下穿时不使用这一除法。',
      },
      {
        id: 's7',
        depth: 'detail',
        tex: String.raw`\begin{aligned}N_R&=\sqrt{2\pi}f_m\rho e^{-\rho^2}\\\bar T_{\rm fade}&=\frac{e^{\rho^2}-1}{\sqrt{2\pi} f_m\rho}\end{aligned}`,
        narration:
          '每秒有多少次向下穿过门限（电平通过率），每次在门限以下停留多久（平均衰落持续时间）。门限越低，穿越越少、停留越短。',
        why: 'f_m=100 Hz：ρ=−10 dB → 71.7 次/s、1.33 ms；−20 dB → 24.8 次/s、0.40 ms。二者之积等于低于门限的时间比例 1−e^{−ρ²}。',
      },
    ],
  },

  D5: {
    id: 'D5',
    title: '从瀑布到缓坡，再把坡变陡',
    section: '12.4',
    sandbox: 'S6',
    lo: 'LO6',
    gist: '瑞利衰落把误码率曲线从指数“瀑布”拉平成反比“缓坡”（每 10 dB 只降 10 倍）；L 路独立分集让同时深衰落的概率变成 L 次方，把斜率变回 L 倍陡。',
    recap: [
      '瑞利平均误码率 P̄_b = ½[1 − √(γ̄/(1+γ̄))] ≈ 1/(4γ̄)，达到 10⁻³ 需 24.0 dB（比 AWGN 6.8 dB 多 17.2 dB）。',
      'L 路最大比合并使高信噪比误码率按 γ̄^{−L} 衰减：每 10 dB 降 10^L 倍（L=2 需 11.1 dB，L=4 仅 4.0 dB）。',
      '分集四来源：空间（检验相关性）、频率（>B_c）、时间（>T_c）与极化。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'P_b^{\\text{无衰落}}=Q\\big(\\sqrt{2\\gamma_b}\\big)\\ \\le\\ \\tfrac12\\,e^{-\\gamma_b}',
        narration:
          '没有衰落、只有噪声时（以二进制相移键控为例），误码率随信噪比指数下降——信噪比每增加 1 dB，误码率就掉一大截。曲线像瀑布。',
        sandboxActionLabel: '同步 S6：仅显示 AWGN 瀑布曲线',
        sandboxPreset: { curves: ['awgn'] },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\bar P_b=\\int_0^\\infty Q\\big(\\sqrt{2\\gamma}\\big)\\cdot\\frac{1}{\\bar\\gamma_b}\\,e^{-\\gamma/\\bar\\gamma_b}\\,d\\gamma',
        narration:
          '瑞利信道里，瞬时信噪比是个随机数（指数分布）。平均误码率，是把瀑布曲线按这个分布加权平均。',
      },
      {
        id: 'via-3-1',
        depth: 'detail',
        tex: String.raw`\frac{d}{d\gamma}Q(\sqrt{2\gamma})=-\frac{e^{-\gamma}}{2\sqrt{\pi\gamma}}`,
        narration: 'Q 是标准高斯右尾积分。用链式法则求导，便能把上一行含有尾积分的平均误码率换成容易积分的指数函数。',
      },
      {
        id: 'via-3-2',
        depth: 'detail',
        tex: String.raw`\bar P_b=\frac12-\int_0^\infty\frac{e^{-(1+1/\bar\gamma_b)g}}{2\sqrt{\pi g}}\,dg`,
        narration: '对指数密度求原函数，对 Q 函数求导，作分部积分。边界处 Q(0) 为一半，无穷远处指数项消失。令 g 是新变量的平方，再用高斯积分。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\boxed{\\bar P_b=\\frac12\\Big(1-\\sqrt{\\frac{\\bar\\gamma_b}{1+\\bar\\gamma_b}}\\Big)\\approx\\frac{1}{4\\,\\bar\\gamma_b}}',
        narration:
          '积出来，指数下降不见了，变成反比下降：信噪比加 10 dB，误码率只降 10 倍。因为误码几乎全发生在深衰落的那一小段时间里——而深衰落的概率正是反比于平均信噪比。',
        why: '达到 10⁻³：无衰落 6.8 dB；瑞利 24.0 dB。',
        sandboxActionLabel: '同步 S6：对比 AWGN 与瑞利斜坡',
        sandboxPreset: { curves: ['awgn', 'rayleigh'] },
        checkpoint: {
          type: 'mcq',
          prompt: '瑞利信道中，平均信噪比从 20 dB 提高到 30 dB，误码率大约变为原来的？',
          options: ['A. 1/10', 'B. 1/100', 'C. 几乎为零'],
          answer: 'A',
          feedback: {
            A: '正确！瑞利信道下 P̄_b ≈ 1/(4γ̄)，信噪比提高 10 dB（10 倍），误码率只降到 1/10。',
            B: '1/100 是 2 路独立分集（L=2）的斜率，单路瑞利只有 1/10。',
            C: '指数级瀑布下降只出现在 AWGN 无衰落信道中。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`P_{\rm all}=P_{\rm one}^{\,L}\propto\bar\gamma^{-L}`,
        narration:
          '对策：准备 L 份独立衰落的副本。单路陷入深衰落的概率约为 1/γ̄ 量级，而 L 路同时陷入深衰落的概率则降至其 L 次方。',
        why: '↩ 8.1 分集增益。',
      },
      {
        id: 'via-5-1',
        depth: 'detail',
        tex: String.raw`z=\sum_i h_i^* y_i,\quad y_i=h_i x+n_i`,
        narration: '每路乘以信道的共轭，先抵消相位，再按幅度加权。这里假定接收机准确知道各路信道，噪声独立、方差相同。',
      },
      {
        id: 'via-5-2',
        depth: 'detail',
        tex: String.raw`\gamma_{\rm out}=\frac{E_b(\sum|h_i|^2)^2}{N_0\sum|h_i|^2}=\sum_i\gamma_i`,
        narration: '信号先同相相加再平方，独立噪声按各路功率相加，约掉一个公共因子，合并后信噪比等于各路之和。',
      },
      {
        id: 'via-5-3',
        depth: 'detail',
        tex: String.raw`p_{\rm out}(g)=\frac{g^{L-1}e^{-g/\bar\gamma_b}}{(L-1)!\,\bar\gamma_b^L}`,
        narration: '各路为独立同分布瑞利衰落时，瞬时信噪比是同均值指数变量。逐路卷积得到伽马密度。这里的平均信噪比是每支路值。',
      },
      {
        id: 'via-5-4',
        depth: 'detail',
        tex: String.raw`\bar P_b^{(L)}=\frac1\pi\int_0^{\pi/2}\left(1+\frac{\bar\gamma_b}{\sin^2\theta}\right)^{-L}d\theta`,
        narration: '将 Q 函数写成角积分，对每个指数信噪比取平均可得到一个倒数。独立的 L 路使这些倒数相乘。高信噪比时提取负 L 次方，剩余正弦偶次幂积分决定系数。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: String.raw`\begin{aligned}\mu&=\sqrt{\bar\gamma_b/(1+\bar\gamma_b)}\\\bar P_b^{(L)}&=\left(\frac{1-\mu}{2}\right)^L\\&\ \cdot\sum_{k=0}^{L-1}\binom{L-1+k}{k}\left(\frac{1+\mu}{2}\right)^k\\&\sim\binom{2L-1}{L}(4\bar\gamma_b)^{-L}\end{aligned}`,
        narration:
          'L 路最大比合并的精确结果（每支路平均信噪比 γ̄_b）。高信噪比时误码率按 γ̄ 的 −L 次方下降：曲线的斜率变成 L 倍。L 叫分集阶数。',
        why: '达到 10⁻³：L=2 需 11.1 dB；L=4 需 4.0 dB。',
        sandboxActionLabel: '同步 S6：叠加 MRC L=2 与 L=4 分集曲线',
        sandboxPreset: { curves: ['awgn', 'rayleigh', 'mrc2', 'mrc4'] },
      },
      {
        id: 's6',
        depth: 'core',
        tex: String.raw`R_{\rm space}(\Delta x)=J_0(2\pi\Delta x/\lambda)`,
        narration: '在理想平面均匀散射下，第一处零相关距离约为 0.38λ。更远处相关性会振荡，实际阵列还受互耦与方向图影响。频率、时间和极化也能用于分集，仍需验证相关性。',
      },
    ],
  },

  D6: {
    id: 'D6',
    title: '一块反射面要多大才有用',
    section: '12.6',
    sandbox: 'S7',
    lo: 'LO7',
    gist: '无源智能反射面的级联路径增益服从“乘积律” (A / 4πd₁d₂)²；要想追平一条畅通直射路径，反射面面积必须等于该处第一菲涅耳区半径的平方 r₁²。',
    recap: [
      '级联增益 P_r/(P_t G_t G_r) = (A / 4πd₁d₂)²：单元数翻倍，功率 +6 dB（N² 律）。',
      '平衡面积 A_平衡 = λ d₁d₂/(d₁+d₂) = r₁²（与第 9 章第一菲涅耳区半径平方严格相等）。',
      '乘积 d₁d₂ 在中点最大，因此反射面放在靠近发射端或接收端最划算；在直射被挡住时才真正物尽其用。',
    ],
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'P_{\\text{截获}}=\\frac{P_t G_t}{4\\pi d_1^{2}}\\cdot\\T{geom}{A}',
        narration: '距离发射机 d₁ 处放一块面积为 A 的反射面。它能截获的功率，是那里的功率密度乘以面积。',
        sandboxActionLabel: '同步 S7 ③：28 GHz, d₁=20 m, d₂=50 m, N=1024',
        sandboxPreset: { tab: 'ris', freqGhz: 28, d1: 20, d2: 50, nElements: 1024, directBlockDb: 0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'G_{\\text{面}}=\\frac{4\\pi A}{\\lambda^{2}}',
        narration:
          '把每个单元的反射相位调好，让所有单元的再辐射在接收机方向同相叠加——这块面就像一副口径为 A 的天线，朝接收机的增益是 4πA/λ²。',
        why: '↩ 3.5 口径与增益；↩ 5.5 相位补偿。前提：无损耗、相位连续可调、各单元到两端的幅度近似相等。',
        approx: {
          id: 'A5',
          drop: '单元损耗、相位量化、单元方向图、入射/出射角的投影因子',
          condition: '理想反射面，近法向入射与出射；实际需再扣 3–10 dB',
          meter: 'S7 的“实现损耗”与“相位量化”控件',
        },
      },
      {
        id: 'via-3-1',
        depth: 'detail',
        tex: String.raw`S_2=\frac{P_{\rm intercepted}G_{\rm face}}{4\pi d_2^2}`,
        narration: '反射面无源，先用截获的功率作为可重新辐射的上限，再乘定向增益，最后除以第二段球面面积，得到手机处的功率密度。',
      },
      {
        id: 'via-3-2',
        depth: 'detail',
        tex: String.raw`A_{e,r}=\frac{\lambda^2G_r}{4\pi},\qquad P_r=S_2 A_{e,r}`,
        narration: '第六章的有效口径把功率密度换回接收功率。接收口径里的波长平方恰好与反射面增益里的波长平方约掉。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: String.raw`\frac{P_r}{P_tG_tG_r}=\left(\frac{A}{4\pi d_1d_2}\right)^2`,
        narration:
          '再走 d₂ 到接收机。整理后，波长消掉了：级联路径增益只取决于面积和两段距离的乘积。',
        why: '面积翻倍（单元数翻倍），接收功率变 4 倍（+6 dB）——N² 律。',
        checkpoint: {
          type: 'mcq',
          prompt: '把反射面的单元数增加到 4 倍（面积 4 倍），接收功率增加多少？',
          options: ['A. 6 dB', 'B. 12 dB', 'C. 3 dB'],
          answer: 'B',
          feedback: {
            A: '面积变 2 倍才加 6 dB，变 4 倍时 A² 变 16 倍。',
            B: '正确！截获的功率 ×4，再辐射的增益也 ×4，合计 ×16 = +12 dB。',
            C: '3 dB 只是线性 ×2，别忘了截获和再辐射两段都要乘以面积 A。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: String.raw`\frac{P_{r,\rm LOS}}{P_tG_tG_r}=\left[\frac{\lambda}{4\pi(d_1+d_2)}\right]^2`,
        narration: '对比同样两端之间的直射路径（如果它没被挡住）：路径损耗取决于距离之和。',
      },
      {
        id: 'via-5-1',
        depth: 'detail',
        tex: String.raw`\frac{A}{d_1d_2}=\frac{\lambda}{d_1+d_2}`,
        narration: '以两段长度之和作比较距离，让理想直达和反射功率相等。去掉公共因子后取正平方根。真实街角若直线距离更短，要换成两端的实际距离。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{A_{\\text{平衡}}=\\frac{\\lambda\\,d_1 d_2}{d_1+d_2}=r_1^{2}}',
        narration:
          '令两者相等，解出面积。这个式子似曾相识——它正是反射面所在位置第一菲涅耳区半径的平方。注意这里是半径的平方，圆形菲涅耳区的面积还多一个 π。',
        why: '↩ 9.3。28 GHz、d₁=20 m、d₂=50 m：0.153 m²（39 cm 见方，半波长单元约 5337 个）。',
        sandboxActionLabel: '同步 S7 ③：对比 16384 单元反超直射路径',
        sandboxPreset: { tab: 'ris', freqGhz: 28, d1: 20, d2: 50, nElements: 16384, directBlockDb: 0 },
      },
      {
        id: 'via-6-1',
        depth: 'detail',
        tex: String.raw`A_{\rm req}=A_{\rm balance}10^{-L_{\rm block}/20}`,
        narration: '直达路额外衰减 L dB，所需反射功率比缩小到原来的 10 的负 L/10 次方。面积取平方根，25 dB 遮挡使平衡面积约为原来的 5.6%。这里忽略两条路径之间的相干交叉项。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'd_1 d_2\\ \\text{在}\\ d_1+d_2\\ \\text{固定时，于}\\ d_1=d_2\\ \\text{处最大}',
        narration: '若两段总长固定，在路径中点两段距离的乘积最大。移近一端会改善这个理想预算，但实际选址还要保证照明、可视性与远场条件。',
        why: '同上例把反射面移到 d₁=5 m、d₂=65 m：平衡面积降到 0.050 m²（仅需 1735 个单元）。',
      },
    ],
  },
};

// ============================================================
// Misconception Cards M1–M9 (Spec §10.6)
// ============================================================
export const CH12_MISCONCEPTIONS: Record<'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9', MisconceptionItem> = {
  M1: {
    id: 'M1',
    myth: '“路径损耗公式是通用的，哪个都能套。”',
    truth:
      '每个经验模型只在标定的频率、距离、高度范围内有效，且给出的是中值。900 MHz、1 km：开阔地 97.9 dB，城区 126.4 dB——差 28.5 dB；把 Hata 套到 3.5 GHz 更是越界外推。',
    question: '如果在 3.5 GHz 城区强行套用 Okumura-Hata，仿真实验 S1 会给出何种告警提示？',
    actionLabel: '在 S1 把 Hata 拖到 3.5 GHz 看虚线告警',
    targetSandbox: 'S1',
    preset: { models: ['fspl', 'hata_urban', 'tr38901_uma_nlos'], freqMhz: 3500, hb: 30, hm: 1.5 },
  },
  M2: {
    id: 'M2',
    myth: '“阴影衰落和多径衰落是一回事，都是‘信号不稳’。”',
    truth:
      '尺度差三个量级：阴影由建筑遮挡造成，走出几十米才明显变化，服从对数正态分布；多径快衰落移动几厘米就可能相差 20 dB，服从瑞利/莱斯分布。对策也截然不同：阴影靠余量与选址，多径靠分集与多载波。',
    question: '固定平均功率，改变路径数后，局部深衰落如何变化？',
    actionLabel: '在 S2 观察小尺度衰落',
    targetSandbox: 'S2',
    preset: { nPaths: 8, kDb: -100, thresholdDb: -10, seed: 3 },
  },
  M3: {
    id: 'M3',
    myth: '“平均信号强度够了，通信就没问题。”',
    truth:
      '瑞利信道中 9.5% 的时间低于平均值 10 dB，1.0% 的时间低 20 dB；数字通信的误码几乎全发生在这些深谷里，只按平均功率设计会带来极高误码率。',
    question: '如果要求 99% 的时间不中断，瑞利信道比平均功率多需要多少 dB 余量？',
    actionLabel: '在 S2 把门限设为 −20 dB 验证中断概率',
    targetSandbox: 'S2',
    preset: { nPaths: 16, kDb: -100, thresholdDb: -20, seed: 3 },
  },
  M4: {
    id: 'M4',
    myth: '“多径是坏东西，越少越好。”',
    truth:
      '多径带来衰落，也带来分集与空间复用：没有多径，MIMO 的容量退化成单流（↩ 8.1）；宽带系统靠多径在频率上提供独立副本，经均衡或 OFDM+编码反而变稳定。',
    question: '打开 4 路分集后，达到 BER = 10⁻³ 所需的信噪比比单天线省了多少 dB？',
    actionLabel: '在 S6 打开 4 路分集看斜坡变陡',
    targetSandbox: 'S6',
    preset: { curves: ['awgn', 'rayleigh', 'mrc2', 'mrc4'] },
  },
  M5: {
    id: 'M5',
    myth: '“码间干扰？加大发射功率就行。”',
    truth:
      '回波与有用信号同源，加大发射功率会让延迟回波等比例变强，信干比（SIR）基本保持不变——误码率出现“不可降平台”。必须靠均衡、多载波（OFDM）与循环前缀消除。',
    question: '为什么在 S3 时域视图里把发射功率推高 20 dB，拖尾重叠的比例依然不变？',
    actionLabel: '在 S3 时域视图推高发射功率测试',
    targetSandbox: 'S3',
    preset: { preset: 'ETU', viewMode: 'isi', txBoostDb: 15, signalBwKhz: 2000 },
  },
  M6: {
    id: 'M6',
    myth: '“多普勒就是频率偏了一点，校正一下就好；速度越快信号一定越差。”',
    truth:
      '多径下每条路径到达角不同，产生的是“多普勒扩展”（U 形浴缸谱）而非单一频偏，无法靠一个固定频偏校正消除；快衰落配合交织与信道编码反而提供时间分集。',
    question: '在 S4 里把到达角从“扇区”切回“均匀 360°”，频谱为什么变成两头尖的浴缸？',
    actionLabel: '在 S4 观察多普勒谱是“一根线”还是“浴缸”',
    targetSandbox: 'S4',
    preset: { vKmh: 120, freqGhz: 3.5, aoaMode: 'uniform', seed: 5 },
  },
  M7: {
    id: 'M7',
    myth: '“相干带宽是信道能通过的带宽上限。”',
    truth:
      '相干带宽不是通带宽度，而是“频率响应保持相关”的频率尺度。宽带系统（20–400 MHz）都远宽于 B_c，信号照样能传——只是进入频率选择性衰落，需要均衡或 OFDM，还能收获频率分集。',
    question: '为什么 100 MHz 的 5G 信号能轻松穿过 B_c 只有 200 kHz 的城区信道？',
    actionLabel: '在 S3 把信号带宽拖到 20 MHz 观察',
    targetSandbox: 'S3',
    preset: { preset: 'ETU', signalBwKhz: 20000, fSpanMhz: 25 },
  },
  M8: {
    id: 'M8',
    myth: '“毫米波传不远是因为频率高、被空气吸收了。”',
    truth:
      '自由空间损耗随频率上升，源于各向同性天线的有效口径随 λ² 缩小（↩ 3.5）。口径面积固定时：一端固定净损耗恒为 71.0 dB 不变；两端都固定口径，频率越高反而越省！晴空窗口频段气体吸收很小，真正难处是遮挡、弱绕射、雨和窄波束对准。',
    question: '在 S7 ① 切换到“双端定口径 10×10 cm”，28 GHz 和 3.5 GHz 谁的净损耗更小？',
    actionLabel: '在 S7 ① 切换“两端固定口径”对比',
    targetSandbox: 'S7',
    preset: { tab: 'mmwave', compareMode: 'both_fixed', freqGhz: 28 },
  },
  M9: {
    id: 'M9',
    myth: '“智能反射面能把信号放大。”',
    truth:
      'RIS 是无源器件：级联路径损耗服从乘积律 (A/4πd₁d₂)²。28 GHz、20 m + 50 m 下 256 单元比 70 m 直射弱 26 dB，面积达到第一菲涅耳区半径平方 r₁²（约 5337 单元）才打平。它的价值是在直射被挡住时造一条可控反射路。',
    question: '当直射路径完全畅通时，几百个单元的小 RIS 面板能打赢直射吗？',
    actionLabel: '在 S7 ③ 对比直射畅通 vs 遮挡 25 dB',
    targetSandbox: 'S7',
    preset: { tab: 'ris', freqGhz: 28, d1: 20, d2: 50, nElements: 256, directBlockDb: 25 },
  },
};

// ============================================================
// What-If Presets (Spec §10.6)
// ============================================================
export const CH12_WHATIFS: WhatIfItem[] = [
  {
    id: 'wi-1',
    question: '如果基站挂到 100 m？',
    phenomenon: 'Hata 城区路径损耗斜率从 35.2 dB/十倍距降至 31.8 dB/十倍距，1 km 损耗直降 7.2 dB。',
    why: '更高的基站越过了周边屋顶群，减小了屋顶绕射与多建筑遮挡。',
    tradeoff: '站址租赁与铁塔成本骤增，且容易对邻区造成越区干扰。',
    targetSandbox: 'S1',
    preset: { hb: 100, models: ['fspl', 'hata_urban'] },
  },
  {
    id: 'wi-2',
    question: '如果有一条强直射 (K=10 dB)？',
    phenomenon: '复平面散点云被推离原点，1% 中断所需衰落余量从 20.0 dB 猛降到 6.2 dB。',
    why: '直射分量占总功率 91%，散射相量很难再把合成幅度拉到接近零。',
    tradeoff: '需要保持视距走廊，一旦拐进街角失去直射，余量会瞬间失效。',
    targetSandbox: 'S2',
    preset: { kDb: 10, nPaths: 16, seed: 3 },
  },
  {
    id: 'wi-3',
    question: '如果回波再晚 1 μs？',
    phenomenon: '频率响应梳状缺口密了一倍（1 MHz → 500 kHz），相干带宽减半。',
    why: '时延与频率互为傅里叶对偶，最大时延差 Δτ 翻倍即缺口间距 1/Δτ 减半。',
    tradeoff: 'OFDM 循环前缀需相应加长以覆盖多径时延扩展，系统有效频谱效率略降。',
    targetSandbox: 'S3',
    preset: { preset: 'two_ray_1us', extraDelayNs: 1000 },
  },
  {
    id: 'wi-4',
    question: '如果坐上 350 km/h 高铁？',
    phenomenon: '3.5 GHz 最大多普勒迅速升至 1135 Hz，相干时间压缩至 0.373 ms，0.5 ms 时隙进入快衰落！',
    why: '列车每 0.44 ms 就走过半个波长，一个时隙内的信道变化已不能忽略。',
    tradeoff: '需把子载波间隔放大到 60–120 kHz 并加密导频，但这会缩短循环前缀。',
    targetSandbox: 'S4',
    preset: { vKmh: 350, freqGhz: 3.5, slotMs: 0.5 },
  },
  {
    id: 'wi-5',
    question: '如果换成四天线接收 (MRC L=4)？',
    phenomenon: '达到 BER=10⁻³ 所需每支路 SNR 从 24.0 dB 下降到 4.0 dB（节省 20 dB）。',
    why: '四路独立衰落同时落入深谷的概率是单路的 4 次方，曲线斜率变 4 倍陡。',
    tradeoff: '终端需容纳 4 副低相关天线与 4 套射频通道，增加功耗与体积。',
    targetSandbox: 'S6',
    preset: { curves: ['awgn', 'rayleigh', 'mrc2', 'mrc4'] },
  },
  {
    id: 'wi-6',
    question: '如果直射被公交车挡住 25 dB？',
    phenomenon: '原本打不过直射的 1024 元 RIS 瞬间反超直达路径，恢复街角链路。',
    why: '直达路径被遮挡 25 dB 后，RIS 所需平衡单元数缩减至原来的 10^(−25/20) ≈ 1/18。',
    tradeoff: '需要持续波束跟踪与控制信道开销，且仍存在 2–4 dB 实现与量化损耗。',
    targetSandbox: 'S7',
    preset: { tab: 'ris', directBlockDb: 25, nElements: 1024 },
  },
];

// ============================================================
// Micro-Checks MC-1 ~ MC-21 (Spec §11.1)
// ============================================================
export const CH12_MICRO_CHECKS: Record<string, MicroCheckSpec[]> = {
  '12.1': [
    {
      id: 'MC-1',
      section: '12.1',
      lo: 'LO-12.1',
      prompt: '路径损耗指数 n_L = 3.5 时，距离加倍（d → 2d），中值路径损耗大约增加多少？',
      kind: 'mcq',
      options: ['A. 6.0 dB', 'B. 10.5 dB', 'C. 14.0 dB', 'D. 3.5 dB'],
      answer: 'B',
      explanation: 'ΔL = 10 × n_L × log₁₀(2) = 35 × 0.3010 ≈ 10.5 dB（自由空间 n_L=2 为 6 dB）。',
    },
    {
      id: 'MC-2',
      section: '12.1',
      lo: 'LO-12.1',
      prompt: 'Okumura-Hata 等经验路径损耗模型计算出的数值代表什么？',
      kind: 'mcq',
      options: [
        'A. 任意频段都适用的最坏情况损耗',
        'B. 标定适用范围内的中值路径损耗',
        'C. 含 99% 阴影余量后的最大允许路径损耗',
        'D. 瞬时小尺度衰落的最小值',
      ],
      answer: 'B',
      explanation: '经验模型只在其标定频率/距离/高度范围内有效，且给出的是统计中值（50% 地点覆盖），必须另加阴影余量（常见误区 M1）。',
    },
    {
      id: 'MC-3',
      section: '12.1',
      lo: 'LO-12.1',
      prompt: '同一距离（如 200–500 m）上，城区非视距（NLOS）通常比视距（LOS）多损耗的量级是？',
      kind: 'mcq',
      options: ['A. 1–2 dB', 'B. 3–5 dB', 'C. 20–30 dB', 'D. 80–100 dB'],
      answer: 'C',
      explanation: '3GPP 3.5 GHz UMa 200 m 处视距 89.5 dB、非视距 114.4 dB（差 24.9 dB）；28 GHz UMi 200 m 视距 109.7 dB、非视距 134.5 dB（差 24.8 dB）。',
    },
    {
      id: 'MC-4',
      section: '12.1',
      lo: 'LO-12.2',
      prompt: '阴影衰落标准差 σ_s = 6 dB，要求小区边缘覆盖率达到 90%，需要留多少 dB 阴影余量？',
      kind: 'numeric',
      answer: 7.69,
      tolerance: 0.2,
      unit: 'dB',
      explanation: 'M_阴 = σ_s · Φ⁻¹(0.90) = 6 × 1.2816 = 7.69 dB。',
    },
    {
      id: 'MC-5',
      section: '12.1',
      lo: 'LO-12.2',
      prompt: '将“路径损耗 / 阴影衰落 / 多径衰落”与它们的典型空间变化尺度一一对应，正确的一组是？',
      kind: 'mcq',
      options: [
        'A. 路径损耗↔半个波长；阴影↔十米–百米；多径↔百米–千米',
        'B. 路径损耗↔百米–千米；阴影↔十米–百米；多径↔半个波长',
        'C. 三者都是几十米尺度，只是名称不同',
        'D. 路径损耗↔十米；阴影↔半个波长；多径↔千米',
      ],
      answer: 'B',
      explanation: '三大尺度相隔三个数量级：路径损耗（百米–千米趋势）、阴影（十米–百米缓波）、多径（半个波长尖谷）（常见误区 M2）。',
    },
  ],
  '12.2': [
    {
      id:'MC-17',section:'12.2',lo:'LO-12.3',kind:'mcq',
      prompt:'两路相向平面波原先等幅同相。把第二路场幅减半，再沿来波方向走 λ/4。此时功率相对原先单独第一路为多少？',
      options:['A. 0','B. 1/2','C. 1/4'],answer:'C',
      explanation:'相对相位变化 180°，但反向箭头的长度不同，余下半个场幅。场幅平方才是功率。回到 S2，把其中一路的幅度减半，检查谷底。',
    },
    {
      id: 'MC-6',
      section: '12.2',
      lo: 'LO-12.3',
      prompt: '无主导直射路径时，为什么大量多径合成的信号包络服从瑞利分布？',
      kind: 'mcq',
      options: [
        'A. 因为发射机功率随时间按瑞利函数调制',
        'B. 许多独立随机相量之和使实部与虚部各自趋于独立零均值高斯分布（中心极限定理）',
        'C. 因为地面反射系数总是 −1',
        'D. 因为自由空间损耗随距离平方衰减',
      ],
      answer: 'B',
      explanation: 'X, Y ~ N(0, σ²) 独立同分布时，模长 r = √(X²+Y²) 严格服从瑞利分布，功率 r² 服从指数分布。',
    },
    {
      id: 'MC-7',
      section: '12.2',
      lo: 'LO-12.3',
      prompt: '瑞利衰落信道中，瞬时功率低于平均功率 20 dB 的概率约是多少（以百分比 % 填写）？',
      kind: 'numeric',
      answer: 1.0,
      tolerance: 0.1,
      unit: '%',
      explanation: 'P(γ < 0.01 γ̄) = 1 − e^{−0.01} = 0.995% ≈ 1.0%（常见误区 M3：平均功率够不等于不中断）。',
    },
    {
      id: 'MC-8',
      section: '12.2',
      lo: 'LO-12.3',
      prompt: '莱斯因子 K 不断增大时，小尺度衰落会如何变化？',
      kind: 'mcq',
      options: [
        'A. 深衰落越来越多，余量需求越来越大',
        'B. 衰落逐渐变浅；K → ∞ 时退化为无衰落恒定信道',
        'C. 只改变平均功率，不改变衰落深度',
        'D. 等价于瑞利衰落',
      ],
      answer: 'B',
      explanation: 'K 越大表示直射分量占主导，复平面散点云被推离原点，极难落入原点附近的深谷。',
    },
  ],
  '12.3': [
    {
      id: 'MC-9',
      section: '12.3',
      lo: 'LO-12.4',
      prompt: '信道的均方根时延扩展 σ_τ = 1 μs，按本章默认定义（相关系数 0.5），相干带宽 B_c 约为多少 kHz？',
      kind: 'numeric',
      answer: 200,
      tolerance: 10,
      unit: 'kHz',
      explanation: 'B_c ≈ 1 / (5 σ_τ) = 1 / (5 × 10⁻⁶ s) = 200 kHz。',
    },
    {
      id: 'MC-10',
      section: '12.3',
      lo: 'LO-12.4',
      prompt: '当信号带宽远大于信道相干带宽（B_信号 ≫ B_c）时会发生什么？',
      kind: 'mcq',
      options: [
        'A. 超过 B_c 的频率被彻底截断，信号无法传输',
        'B. 发生频率选择性衰落，信号仍可传输，需用均衡或 OFDM 处理并可获频率分集',
        'C. 信道退化为平坦衰落',
        'D. 多普勒频移消失',
      ],
      answer: 'B',
      explanation: 'B_c 不是通带上限！宽带系统（如 100 MHz 5G）都工作在频率选择性衰落区，靠 OFDM 子载波化整为零（常见误区 M7）。',
    },
    {
      id: 'MC-11',
      section: '12.3',
      lo: 'LO-12.4',
      prompt: '多径时延扩展引起严重码间干扰（ISI）并产生误码平台时，应靠什么消除？',
      kind: 'mcq',
      options: [
        'A. 把发射功率提高 20 dB',
        'B. 信道均衡，或采用多载波（OFDM）加足够长的循环前缀（T_CP ≥ τ_max）',
        'C. 改用更窄的脉冲缩短符号周期',
        'D. 降低接收机噪声系数',
      ],
      answer: 'B',
      explanation: '加功率同时放大有用信号与回波，信干比不变（常见误区 M5）；必须用均衡或 OFDM + 循环前缀。',
    },
  ],
  '12.4': [
    {
      id:'MC-18',section:'12.4',lo:'LO-12.5',kind:'mcq',
      prompt:'同一段静止散射环境，保持匀速且完整走过相同路径。速度加倍，低于同一门限的时间占比怎样变？',
      options:['A. 加倍','B. 不变','C. 减半'],answer:'B',
      explanation:'每个深谷持续时间和总行程时间一起减半，二者相除不变。若按每秒数下穿次数，读数才会加倍。切回地点轴核对两次经过的位置。',
    },
    {
      id: 'MC-12',
      section: '12.4',
      lo: 'LO-12.5',
      prompt: '车速 60 km/h、载频 900 MHz 时，最大多普勒频移 f_m 约为多少 Hz？',
      kind: 'numeric',
      answer: 50,
      tolerance: 1,
      unit: 'Hz',
      explanation: 'v = 60/3.6 = 16.67 m/s，λ = 0.333 m，f_m = v/λ = 50.0 Hz。',
    },
    {
      id: 'MC-13',
      section: '12.4',
      lo: 'LO-12.5',
      prompt: '在丰富多径的城市环境中，终端高速运动在频域造成的主要现象是？',
      kind: 'mcq',
      options: [
        'A. 所有信号整体固定平移一个单频偏，校准晶振即可彻底消除',
        'B. 多普勒扩展（各到达角路径频移不同，展宽成 U 形谱），导致信道随时间快速起伏',
        'C. 路径损耗指数从 3.5 变成 2',
        'D. 延迟扩展完全消失',
      ],
      answer: 'B',
      explanation: '多径来自四面八方，f_D = f_m cos α 分布在整个 [−f_m, +f_m] 区间，不是单一频偏（常见误区 M6）。',
    },
    {
      id: 'MC-14',
      section: '12.4',
      lo: 'LO-12.6',
      prompt: '独立瑞利衰落信道下，采用 L 阶最大比合并分集，高信噪比区误码率曲线的对数斜率变为无分集时的？',
      kind: 'mcq',
      options: [
        'A. 不变，只是整体左移 3 dB',
        'B. L 倍（信噪比每增加 10 dB，误码率下降 10^L 倍）',
        'C. 1/L 倍',
        'D. 指数级下降（与 AWGN 相同）',
      ],
      answer: 'B',
      explanation: 'P̄_b^(L) ∝ γ̄^{−L}，L 路同时陷入深衰落的概率是单路的 L 次方，把缓坡掰陡成 L 倍斜率。',
    },
  ],
  '12.5': [
    {
      id: 'MC-19', section:'12.5', lo:'LO-12.7', kind:'mcq',
      prompt:'把信道带宽从 20 MHz 加到 40 MHz，接收总功率和噪声谱密度均不变。哪一项会精确翻倍？',
      options:['A. 香农容量','B. 带内噪声功率','C. 线性信噪比'],answer:'B',
      explanation:'噪声谱密度乘以带宽，噪声功率翻倍。信噪比减半，容量通常增加却不到两倍。在容量实验里改选固定信噪比，再比较两次容量。',
    },
  ],
  '12.7': [
    {
      id:'MC-20',section:'12.7',lo:'LO-12.8',kind:'mcq',
      prompt:'400 MHz 带宽下，街角的边缘信噪比是 −1.44 dB。把阵列增益提高 6 dB，可以承诺 1 Gbit/s 吗？',
      options:['A. 可以，信噪比已经为正','B. 还不行，理想情况下仍差约 2.1 dB','C. 可以，6 dB 代表容量变成四倍'], answer:'B',
      explanation:'目标对应 6.68 dB，增加 6 dB 后只有 4.57 dB。功率增益不能直接乘在速率上。用 S8 的“接收也扩阵”检查新的理想上限。',
    },
    {
      id:'MC-21',section:'12.7',lo:'LO-12.8',kind:'mcq',
      prompt:'换成 3.5 GHz 地面基站向街角手机发射。第十一章保存的星地极化损耗该如何处理？',
      options:['A. 保留作对照，先确认新路径是否经过电离层','B. 把各章最差的损耗都扣一遍','C. 直接把旧值减半'],answer:'A',
      explanation:'地面短链路不经过电离层。星地算例还需匹配频率、仰角和极化。任意缩放或把所有损耗相加，都会把另一条路径的条件强加给当前设计。',
    },
  ],
  '12.6': [
    {
      id: 'MC-15',
      section: '12.6',
      lo: 'LO-12.7',
      prompt: '两端天线的物理口径面积都固定不变，在自由空间中把载频从 3.5 GHz 升高到 28 GHz，接收功率会？',
      kind: 'mcq',
      options: [
        'A. 下降 18 dB（因为自由空间损耗增大了 18 dB）',
        'B. 保持不变',
        'C. 增加 18 dB（两端固定口径增益共增加 36 dB，扣除 18 dB 自由空间损耗净赚 18 dB）',
        'D. 下降 36 dB',
      ],
      answer: 'C',
      explanation: 'P_r/P_t = A_t A_r / (λ² d²) ∝ f²！所谓毫米波“自由空间损耗大”，实质是将全向参考天线有效口径随波长平方缩小的影响误归因于空间传播本身（常见误区 M8）。',
    },
    {
      id: 'MC-16',
      section: '12.6',
      lo: 'LO-12.7',
      prompt: '理想智能反射面（RIS）在单元间距不变的情况下把单元数 N 翻倍（面积翻倍），级联路径的接收功率增加多少？',
      kind: 'mcq',
      options: ['A. +3 dB（正比于 N）', 'B. +6 dB（正比于 N²）', 'C. +12 dB（正比于 N⁴）', 'D. 不变（无源器件不能增功率）'],
      answer: 'B',
      explanation: '截获功率 ∝ A，相干再辐射增益 ∝ A，总级联接收功率 ∝ A² ∝ N²，N 翻倍带来 +6 dB（N 变 4 倍带来 +12 dB）。',
    },
  ],
};

// ============================================================
// Approximation Ledger A1–A6 (Spec §7.7)
// ============================================================
export interface Ch12ApproxItem {
  id: string;
  source: string;
  dropped: string;
  condition: string;
  errorVis: string;
}

export const CH12_APPROX_LEDGER: Ch12ApproxItem[] = [
  { id: 'A1', source: 'D1-s3', dropped: '具体地形与建筑细节', condition: '模型标定范围内的统计中值', errorVis: 'S1：超出范围转虚线；“模拟散点”显示离散程度' },
  { id: 'A2', source: 'D2-s2', dropped: '有限路径数、各径不等幅', condition: 'N ≳ 6–8，无主导直射路径', errorVis: 'S2：K-S 拟合优度随 N 变化' },
  { id: 'A3', source: 'D3-s5', dropped: '功率时延谱的具体形状', condition: '量级经验关系（须注明 0.5 或 0.9）', errorVis: 'S3：样本频率相关函数量出的 B_c vs 公式值' },
  { id: 'A4', source: 'D4-s3', dropped: '非均匀到达角、三维散射', condition: '二维各向同性散射（克拉克模型）', errorVis: 'S4：到达角分布切换为“扇区”时谱形与自相关的变化' },
  { id: 'A5', source: 'D6-s2', dropped: '单元损耗、相位量化、投影因子', condition: '理想无损连续相位反射面', errorVis: 'S7“实现损耗”滑块（0–10 dB）与 1/2 比特量化' },
  { id: 'A6', source: '12.6 人体遮挡', dropped: '人体真实三维形状与双侧绕射', condition: '单刀刃近似', errorVis: 'S7 读数旁“单刀刃近似”角标' },
];

// ============================================================
// SRS Flashcards SRS-01 ~ SRS-10 (Spec §11.2)
// ============================================================
export interface Ch12SrsCard {
  id: string;
  nodeId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH12_SRS_CARDS: Ch12SrsCard[] = [
  { id: 'SRS-01', nodeId: 'c.pathloss', front: '对数距离路径损耗模型及典型路径损耗指数 n_L？', back: 'L(d) = L(d₀) + 10 n_L log₁₀(d/d₀) + X_σ；自由空间 n_L = 2，城区宏小区 3–4，平地远区 4。' },
  { id: 'SRS-02', nodeId: 'c.coverage', front: '阴影余量公式及 90% 边缘覆盖的系数值？', back: 'M_阴 = σ_s Φ⁻¹(p)；p=90% 时 1.28 σ_s（95% 为 1.645 σ_s）；圆形小区面积覆盖率恒高于边缘覆盖率。' },
  { id: 'SRS-03', nodeId: 'c.rayleigh', front: '瑞利衰落深谷的“十倍律”是什么？', back: 'P(γ < γ₀) = 1 − e^{−γ₀/γ̄} ≈ γ₀/γ̄：低于平均值 10 dB 约 10%（9.5%），−20 dB 约 1%，−30 dB 约 0.1%。' },
  { id: 'SRS-04', nodeId: 'c.rician', front: '莱斯 K 因子的物理含义与典型 1% 衰落余量？', back: 'K = 直射功率 / 散射功率。K=0（−∞ dB）即瑞利（1% 余量 20.0 dB）；K=6 dB 时 11.6 dB；K=10 dB 时 6.2 dB。' },
  { id: 'SRS-05', nodeId: 'c.cohbw', front: '时延扩展与相干带宽的关系？两径缺口间隔？', back: 'B_c ≈ 1/(5σ_τ)（相关 0.5，本章默认）或 1/(50σ_τ)（0.9）；两径缺口间隔为 1/Δτ。', contrastPair: ['平坦衰落', '频率选择性衰落'] },
  { id: 'SRS-06', nodeId: 'c.cohtime', front: '最大多普勒频移、相干时间与空间相关距离？', back: 'f_m = v/λ；T_c ≈ 0.423/f_m（默认）；相关距离 0.38λ（J₀ 第一零点）。', contrastPair: ['慢衰落', '快衰落'] },
  { id: 'SRS-07', nodeId: 'c.quadrants', front: '相干带宽与相干时间“两把尺子”怎么判断信道四象限？', back: '拿信号带宽 B 比 B_c、拿帧/符号时长 T 比 T_c；“平坦/频选”“慢/快”永远是信号与信道相比的结果。' },
  { id: 'SRS-08', nodeId: 'c.ber', front: '衰落信道中的平均误码率与分集阶数 L 的作用？', back: '瑞利单路 P̄_b ≈ 1/(4γ̄)（每 10 dB 仅降 10 倍）；L 路独立分集 P̄_b ∝ γ̄^{−L}（每 10 dB 降 10^L 倍）。' },
  { id: 'SRS-09', nodeId: 'c.mmwave', front: '毫米波/太赫兹通信真正的难处在哪里？', back: '不是自由空间损耗本身（固定口径下净损耗不变甚至变小），而是遮挡剧烈、绕射极弱、雨衰与窄波束对准。' },
  { id: 'SRS-10', nodeId: 'c.ris', front: '智能反射面（RIS）级联路径增益与平衡面积判据？', back: 'P_r/(P_t G_t G_r) = (A / 4πd₁d₂)²（N² 律）；与直射打平的面积 A_平衡 = λ d₁d₂/(d₁+d₂) = r₁²（第一菲涅耳区半径平方）。' },
];

// ============================================================
// Chapter 12 Knowledge Graph (34 Nodes, 42 Edges — Spec §6)
// ============================================================
export interface Ch12KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'theorem' | 'method' | 'engineering';
  lane: 'external' | 'large' | 'small' | 'system';
  ref?: string;
  section?: string;
  derivation?: string;
  sandbox?: string;
  chapter?: number;
  highways?: Array<'fourier' | 'fresnel' | 'budget'>;
}

export interface Ch12KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'analogy' | 'explains' | 'tradeoff' | 'applies';
  note?: string;
}

export const CH12_KG_NODES: Ch12KgNode[] = [
  { id: 'ext.ch03.friis', label: '弗里斯公式与链路预算', type: 'external', lane: 'external', ref: 'ch03.c.friis', chapter: 3, highways: ['budget'] },
  { id: 'ext.ch03.ae', label: '有效口径', type: 'external', lane: 'external', ref: 'ch03.c.ae', chapter: 3, highways: ['budget'] },
  { id: 'ext.ch05.af', label: '相量求和与阵列增益', type: 'external', lane: 'external', ref: 'ch05.c.af2', chapter: 5, highways: ['fourier', 'budget'] },
  { id: 'ext.ch06.ft', label: '傅里叶对偶', type: 'external', lane: 'external', ref: 'ch06.c.ftpair', chapter: 6, highways: ['fourier'] },
  { id: 'ext.ch08.diversity', label: '分集与 MIMO', type: 'external', lane: 'external', ref: 'ch08.c.diversity', chapter: 8, highways: ['budget'] },
  { id: 'ext.ch08.ecc', label: '空间相关', type: 'external', lane: 'external', ref: 'ch08.c.ecc', chapter: 8, highways: ['fourier'] },
  { id: 'ext.ch09.tworay', label: '双径模型与 d⁴ 律', type: 'external', lane: 'external', ref: 'ch09.c.tworay', chapter: 9, highways: ['budget'] },
  { id: 'ext.ch09.fresnel', label: '菲涅耳区', type: 'external', lane: 'external', ref: 'ch09.c.fresnelzone', chapter: 9, highways: ['fresnel'] },
  { id: 'ext.ch09.knifeedge', label: '刀刃绕射', type: 'external', lane: 'external', ref: 'ch09.c.knifeedge', chapter: 9, highways: ['fresnel'] },
  { id: 'ext.ch10.rain', label: '雨衰与气体吸收', type: 'external', lane: 'external', ref: 'ch10.c.rainspecific', chapter: 10, highways: ['budget'] },
  { id: 'ext.ch10.avail', label: '可用度与余量', type: 'external', lane: 'external', ref: 'ch10.c.availability', chapter: 10, highways: ['budget'] },

  { id: 'c.pathloss', label: '对数距离模型与经验路径损耗', type: 'method', lane: 'large', section: '12.1', derivation: 'D1', sandbox: 'S1', chapter: 12, highways: ['budget'] },
  { id: 'c.plexp', label: '路径损耗指数 n_L', type: 'concept', lane: 'large', section: '12.1', derivation: 'D1', sandbox: 'S1', chapter: 12 },
  { id: 'c.shadow', label: '对数正态阴影衰落', type: 'theorem', lane: 'large', section: '12.1', derivation: 'D1', sandbox: 'S1', chapter: 12, highways: ['budget'] },
  { id: 'c.coverage', label: '阴影余量与覆盖率', type: 'engineering', lane: 'large', section: '12.1', derivation: 'D1', sandbox: 'S1', chapter: 12, highways: ['budget'] },

  { id: 'c.multipath', label: '多径的随机相量和', type: 'concept', lane: 'small', section: '12.2', derivation: 'D2', sandbox: 'S2', chapter: 12 },
  { id: 'c.rayleigh', label: '瑞利衰落', type: 'theorem', lane: 'small', section: '12.2', derivation: 'D2', sandbox: 'S2', chapter: 12 },
  { id: 'c.rician', label: '莱斯衰落与 K 因子', type: 'theorem', lane: 'small', section: '12.2', derivation: 'D2', sandbox: 'S2', chapter: 12 },
  { id: 'c.fademargin', label: '衰落余量', type: 'engineering', lane: 'small', section: '12.2', sandbox: 'S2', chapter: 12, highways: ['budget'] },
  { id: 'c.pdp', label: '功率时延谱与时延扩展', type: 'concept', lane: 'small', section: '12.3', derivation: 'D3', sandbox: 'S3', chapter: 12, highways: ['fourier'] },
  { id: 'c.cohbw', label: '相干带宽 B_c', type: 'theorem', lane: 'small', section: '12.3', derivation: 'D3', sandbox: 'S3', chapter: 12, highways: ['fourier'] },
  { id: 'c.flatsel', label: '平坦 vs 频率选择性', type: 'concept', lane: 'small', section: '12.3', derivation: 'D3', sandbox: 'S5', chapter: 12 },
  { id: 'c.isi', label: '码间干扰与循环前缀', type: 'engineering', lane: 'small', section: '12.3', sandbox: 'S3', chapter: 12 },
  { id: 'c.doppler', label: '多普勒扩展与 U 形谱', type: 'theorem', lane: 'small', section: '12.4', derivation: 'D4', sandbox: 'S4', chapter: 12, highways: ['fourier'] },
  { id: 'c.cohtime', label: '相干时间 T_c', type: 'theorem', lane: 'small', section: '12.4', derivation: 'D4', sandbox: 'S4', chapter: 12, highways: ['fourier'] },
  { id: 'c.slowfast', label: '慢衰落 vs 快衰落', type: 'concept', lane: 'small', section: '12.4', sandbox: 'S5', chapter: 12 },
  { id: 'c.lcr', label: '电平通过率与平均衰落时间', type: 'theorem', lane: 'small', section: '12.4', derivation: 'D4', sandbox: 'S4', chapter: 12 },
  { id: 'c.quadrants', label: '信道四象限地图', type: 'concept', lane: 'small', section: '12.4', sandbox: 'S5', chapter: 12 },

  { id: 'c.ber', label: '衰落信道的误码率', type: 'theorem', lane: 'system', section: '12.4', derivation: 'D5', sandbox: 'S6', chapter: 12 },
  { id: 'c.countermeasures', label: '抗衰落：分集/OFDM/交织', type: 'engineering', lane: 'system', section: '12.4', derivation: 'D5', sandbox: 'S6', chapter: 12, highways: ['budget'] },
  { id: 'c.mmwave', label: '毫米波/太赫兹信道', type: 'concept', lane: 'system', section: '12.6', sandbox: 'S7', chapter: 12, highways: ['fresnel'] },
  { id: 'c.ris', label: '智能反射面 (RIS)', type: 'theorem', lane: 'system', section: '12.6', derivation: 'D6', sandbox: 'S7', chapter: 12, highways: ['fresnel'] },
  { id: 'c.fadeslot', label: '链路预算「衰落余量」槽', type: 'engineering', lane: 'system', section: '12.7', sandbox: 'S8', chapter: 12, highways: ['budget'] },
  { id: 'c.e2e', label: '端到端系统设计 (Capstone)', type: 'engineering', lane: 'system', section: '12.7', sandbox: 'S8', chapter: 12, highways: ['budget', 'fourier', 'fresnel'] },
];

export const CH12_KG_EDGES: Ch12KgEdge[] = [
  { from: 'ext.ch09.tworay', to: 'c.pathloss', type: 'prereq', note: '从两条路到很多条路' },
  { from: 'c.pathloss', to: 'c.plexp', type: 'derives' },
  { from: 'c.pathloss', to: 'c.shadow', type: 'derives', note: '拟合直线的残差' },
  { from: 'c.shadow', to: 'c.coverage', type: 'derives' },
  { from: 'ext.ch10.avail', to: 'c.coverage', type: 'analogy', note: '时间百分比 ↔ 地点百分比' },
  { from: 'ext.ch05.af', to: 'c.multipath', type: 'analogy', note: '相量求和，相位由设计变随机' },
  { from: 'ext.ch09.tworay', to: 'c.multipath', type: 'prereq' },
  { from: 'c.multipath', to: 'c.rayleigh', type: 'derives', note: '中心极限定理' },
  { from: 'c.rayleigh', to: 'c.rician', type: 'derives', note: '加一条强直射' },
  { from: 'c.rayleigh', to: 'c.fademargin', type: 'derives' },
  { from: 'c.multipath', to: 'c.pdp', type: 'derives', note: '路径还有到达时间' },
  { from: 'ext.ch06.ft', to: 'c.cohbw', type: 'prereq', note: '时延 ⇄ 频率' },
  { from: 'c.pdp', to: 'c.cohbw', type: 'derives' },
  { from: 'c.cohbw', to: 'c.flatsel', type: 'derives' },
  { from: 'c.pdp', to: 'c.isi', type: 'derives' },
  { from: 'c.multipath', to: 'c.doppler', type: 'derives', note: '接收机动起来' },
  { from: 'ext.ch06.ft', to: 'c.cohtime', type: 'prereq', note: '多普勒 ⇄ 时间' },
  { from: 'c.doppler', to: 'c.cohtime', type: 'derives' },
  { from: 'ext.ch08.ecc', to: 'c.cohtime', type: 'analogy', note: '同一个 J₀' },
  { from: 'c.cohtime', to: 'c.slowfast', type: 'derives' },
  { from: 'c.doppler', to: 'c.lcr', type: 'derives' },
  { from: 'c.flatsel', to: 'c.quadrants', type: 'derives' },
  { from: 'c.slowfast', to: 'c.quadrants', type: 'derives' },
  { from: 'c.rayleigh', to: 'c.ber', type: 'derives' },
  { from: 'c.ber', to: 'c.countermeasures', type: 'derives' },
  { from: 'ext.ch08.diversity', to: 'c.countermeasures', type: 'prereq' },
  { from: 'c.quadrants', to: 'c.countermeasures', type: 'explains', note: '哪个象限有哪种分集可用' },
  { from: 'c.fademargin', to: 'c.countermeasures', type: 'tradeoff', note: '余量 ↔ 分集' },
  { from: 'ext.ch03.ae', to: 'c.mmwave', type: 'prereq', note: '等口径比较' },
  { from: 'ext.ch09.knifeedge', to: 'c.mmwave', type: 'applies', note: '人体遮挡' },
  { from: 'ext.ch10.rain', to: 'c.mmwave', type: 'applies' },
  { from: 'c.pathloss', to: 'c.mmwave', type: 'explains' },
  { from: 'ext.ch09.fresnel', to: 'c.ris', type: 'prereq', note: '平衡面积 = r₁²' },
  { from: 'ext.ch05.af', to: 'c.ris', type: 'prereq', note: 'N² 相干增益' },
  { from: 'c.mmwave', to: 'c.ris', type: 'explains', note: '视距被挡时造一条路' },
  { from: 'ext.ch03.friis', to: 'c.e2e', type: 'prereq' },
  { from: 'c.coverage', to: 'c.fadeslot', type: 'applies' },
  { from: 'c.fademargin', to: 'c.fadeslot', type: 'applies' },
  { from: 'c.countermeasures', to: 'c.fadeslot', type: 'applies' },
  { from: 'c.fadeslot', to: 'c.e2e', type: 'applies' },
  { from: 'c.mmwave', to: 'c.e2e', type: 'applies' },
  { from: 'c.ris', to: 'c.e2e', type: 'applies' },
];

// ============================================================
// Full-Book 12-Chapter Review Questions & 3 Highways (12.R)
// ============================================================
export interface BookQuestionCard {
  ch: number;
  title: string;
  question: string;
  answer: string;
  availableCh?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
}

export const FULL_BOOK_QUESTIONS: BookQuestionCard[] = [
  { ch: 1, title: '导论与辐射本质', question: '为什么手机里没有伸出几米长的金属杆？', answer: '天线尺寸与波长同量级：1–5 GHz 波长仅几厘米到十几厘米，配合高介电加载与缝隙/倒 F 结构就能藏进机身。', availableCh: 1 },
  { ch: 2, title: '从电流到辐射场', question: '已知源电流，如何求得远方的辐射场？', answer: '用推迟势积分叠加各段电流的贡献，取旋度求得磁场，再由源外的磁场求电场。远处的 1/r 项携带净辐射功率。', availableCh: 2 },
  { ch: 3, title: '天线参数与链路预算', question: '发射功率、增益和距离怎样决定接收端还剩多少瓦？', answer: '弗里斯方程 P_r = P_t G_t G_r (λ/4πd)² 与有效口径 A_e = λ²G/4π 建立了全书链路瀑布图的骨架。', availableCh: 3 },
  { ch: 4, title: '线天线与阻抗匹配', question: '为什么半波偶极子总出现在 0.48λ 而非精确 0.50λ？', answer: '有限导体半径带来端部电容效应，缩短约 2–5% 才能让输入电抗归零、实现共轭匹配。', availableCh: 4 },
  { ch: 5, title: '阵列天线与波束赋形', question: '为何由多个小阵元组成的相控阵无需机械转动即可实现波束扫描？', answer: '相量求和：给各阵元施加线性相位梯度，相干叠加方向随之偏转，同时带来 10 lg N 的阵列增益。', availableCh: 5 },
  { ch: 6, title: '口径天线', question: '口径上的场分布和远场方向图之间藏着什么数学关系？', answer: '二维傅里叶变换对：口径越大主瓣越窄，边缘锥削压低旁瓣却略微展宽波束并牺牲口径效率。', availableCh: 6 },
  { ch: 7, title: '缝隙天线和微带天线', question: '从电流元转向磁流元：波导壁上的金属缝隙，怎么会和 PCB 微带铜箔扯上关系？', answer: '金属单缝与波导宽边纵缝阵是显性磁流元（满足巴比涅对偶与交替偏置加权），微带贴片则是介质腔驱动的等效双磁流缝：二者共享等效磁流物理，一路延伸至宽带、圆极化与手机边框断缝终端。', availableCh: 7 },
  { ch: 8, title: '现代天线工程与 MIMO', question: '在富散射多径信道中配置多副天线，为何可使信道容量近似线性增长？', answer: '散射环境让空间信道矩阵满秩，空间分集抵抗深衰落，空间复用在同一频段并行送出多条独立数据流。', availableCh: 8 },
  { ch: 9, title: '自由空间与近地传播', question: '平地上离得越远，为什么信号不是按 d² 而是按 d⁴ 猛掉？', answer: '过了断点 d_BP = 4 h_t h_r/λ，直达波与接近 −1 反相的地面反射波趋于抵消；山丘遮挡则由第一菲涅耳区与刀刃绕射决定。', availableCh: 9 },
  { ch: 10, title: '大气对流层与星地传播', question: '为什么 60 GHz 传不远、暴雨天卫星电视会黑屏？', answer: '氧气（60 GHz）与水汽（22/183 GHz）分子共振吸收，加上 Ku/Ka 频段雨滴散射吸收（P.838/P.618），决定了星地链路可用度。', availableCh: 10 },
  { ch: 11, title: '电离层与天波传播', question: '日落后，为何短波接收机能够收到数千千米以外的广播信号？', answer: '日落后吸收性的 D 层消失，F2 层等离子体折射把斜射电波弹回地球；而穿透电离层的卫星信号则遭遇法拉第旋转与色散时延。', availableCh: 11 },
  { ch: 12, title: '复杂环境与移动无线信道', question: '知道多径和运动让信道这么“坏”，为什么手机还能每秒传几百兆？', answer: '用路径损耗与阴影余量守住覆盖，用分集、OFDM+循环前缀、交织编码、相控阵和 RIS 化弊为利，最终汇入同一张端到端链路预算瀑布图。', availableCh: 12 },
];

export interface FullBookHighway {
  id: 'fourier' | 'fresnel' | 'budget';
  label: string;
  color: string;
  summary: string;
  stops: string[];
}

export const FULL_BOOK_HIGHWAYS: FullBookHighway[] = [
  {
    id: 'fourier',
    label: '高速路 ① 傅里叶对偶',
    color: 'var(--c-phase)',
    summary: '空间与角度、时延与频率、多普勒与时间——四次出场，同一个傅里叶变换。',
    stops: ['Ch 5 阵因子', 'Ch 6 口径场 ⇄ 方向图', 'Ch 8 近远场变换', 'Ch 12 h(τ) ⇄ H(f) & S(f) ⇄ R(Δt)'],
  },
  {
    id: 'fresnel',
    label: '高速路 ② 菲涅耳区',
    color: 'var(--c-beam)',
    summary: '从口径近场分界、山丘余隙与刀刃绕射，到毫米波人体遮挡与 RIS 平衡面积 A = r₁²。',
    stops: ['Ch 6 口径菲涅耳区', 'Ch 9 地形余隙与刀刃绕射', 'Ch 12 毫米波人体遮挡', 'Ch 12 RIS 平衡面积 = r₁²'],
  },
  {
    id: 'budget',
    label: '高速路 ③ 链路预算瀑布图',
    color: 'var(--c-geom)',
    summary: '从弗里斯方程出发，依次点亮“地面/遮挡”“大气与雨”“衰落余量”三大槽位，汇入 S8 总设计台。',
    stops: ['Ch 1/3 弗里斯与热噪声', 'Ch 5–8 阵列/口径/MIMO 增益', 'Ch 9 地面/绕射槽', 'Ch 10 大气与雨槽', 'Ch 12 阴影/衰落槽 & Capstone'],
  },
];

// ============================================================
// Capstone Workshop Cases W1–W3 (Spec §10.7.3)
// ============================================================
export interface Ch12WorkshopCase {
  id: 'W1' | 'W2' | 'W3';
  presetId: 'w1_mmwave_nlos' | 'w2_hsr' | 'w3_leo_d2c';
  title: string;
  subtitle: string;
  brief: string;
  keyNumbers: string[];
  tradeoffHint: string;
}

export const CH12_WORKSHOP_CASES: Ch12WorkshopCase[] = [
  {
    id: 'W1',
    presetId: 'w1_mmwave_nlos',
    title: 'W1：28 GHz 街道热点',
    subtitle: '400 MHz 带宽 · 200 m · 90% 边缘覆盖 · 目标速率 ≥ 1 Gbit/s',
    brief:
      '基站 8×8 阵列（单元 5 dBi，总功率 28 dBm），终端 4 元阵列，噪声系数 7 dB。视距下边缘信噪比高达 28.3 dB（3.75 Gbit/s）；但一拐街角进入非视距，中值骤降至 134.5 dB 且 σ_s 升至 7.82 dB，边缘信噪比跌至 −1.4 dB（未达到速率目标）。请论证补救方案与代价。',
    keyNumbers: ['EIRP 51.06 dBm', '噪声 −80.96 dBm', '视距边缘 28.25 dB ✔', '非视距边缘 −1.44 dB ✘'],
    tradeoffHint: '可行补救：(a) 升至 16×16 + 8 元（+9 dB → 7.6 dB, 1.10 Gbit/s）；(b) 小区半径缩至 100 m（9.2 dB, 1.29 Gbit/s，站点数 ×4）；(c) 街角加 RIS；(d) 回落 3.5 GHz 保障广域覆盖。',
  },
  {
    id: 'W2',
    presetId: 'w2_hsr',
    title: 'W2：350 km/h 高铁沿线覆盖',
    subtitle: '3.5 GHz · 视距为主 · 子载波间隔 15 / 30 / 60 / 120 kHz 选型',
    brief:
      '列车以 350 km/h 疾驰，最大多普勒达 1135 Hz，相干时间仅 0.373 ms，走过半波长仅需 0.44 ms，过站瞬间多普勒跃变 2270 Hz。同时沿线视距为主（莱斯 K=10 dB，1% 衰落余量仅 6.2 dB）。请在多普勒容忍度与循环前缀（路程差容忍）之间完成参数权衡。',
    keyNumbers: ['f_m = 1135 Hz', 'T_c = 0.373 ms', '120 kHz 时隙 0.125 ms ✔', '120 kHz CP 仅 0.59 μs (176 m)'],
    tradeoffHint: '增大子载波间隔能压低多普勒占比并缩短时隙，但会同步压缩循环前缀——必须权衡时间与频率两把尺子，辅以加密导频与频偏预补偿。',
  },
  {
    id: 'W3',
    presetId: 'w3_leo_d2c',
    title: 'W3：低轨卫星直连手机（全书综合）',
    subtitle: '550 km LEO · 2 GHz / 5 MHz · EIRP 50 dBW · 手机 0 dBi 线极化',
    brief:
      '最低仰角 30° 时斜距 993 km、FSPL 158.4 dB、多普勒 ±40.4 kHz。卫星圆极化对手机线极化有固定 3 dB 失配，却使 6.8° 法拉第旋转（50 TECU）彻底无影响。室外开阔 SNR 高达 18.5 dB，但进入室内扣掉 20 dB 建筑穿透即跌成负值——请量化“为何仅限室外”并核算 50 dBW 所需的星载阵列规模。',
    keyNumbers: ['30° 斜距 992.8 km', 'FSPL 158.41 dB', '室外 SNR 18.50 dB ✔', '室内 −20 dB → −1.5 dB ✘'],
    tradeoffHint: '把第 3 章热噪声、第 5 章星载相控阵、第 10 章轨道几何/大气、第 11 章法拉第旋转、第 12 章阴影与穿墙全部装进同一张瀑布图。',
  },
];
