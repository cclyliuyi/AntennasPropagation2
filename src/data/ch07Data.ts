// Complete structured content data for Chapter 7 (Slot & Microstrip Antennas)

import {
  DerivationSpec,
  MicroCheckSpec,
  MisconceptionItem,
  WhatIfItem,
} from './ch01Data.ts';

export type Ch07MainlineKey = 'radiate' | 'tune' | 'tradeoff';

export interface Ch07SectionMeta {
  id: string;
  num: string;
  shortTitle: string;
  title: string;
  mainline?: Ch07MainlineKey;
  duration: string;
}

export const CH07_SECTIONS: Ch07SectionMeta[] = [
  { id: 'sec-7.0', num: '7.0', shortTitle: '开篇：从电流元到磁流元——缝隙与微带为何是一家人？', title: '开篇：从电流元到磁流元——缝隙与微带为何是一家人？', duration: '约 2 分钟' },
  { id: 'sec-7.1', num: '7.1', shortTitle: '缝隙天线：巴比涅互补与波导宽边纵缝阵', title: '缝隙天线：巴比涅互补与波导宽边纵缝阵', mainline: 'radiate', duration: '约 10 分钟' },
  { id: 'sec-7.2', num: '7.2', shortTitle: '从缝隙到微带：贴片等效双缝与传输线模型', title: '从缝隙到微带：贴片等效双缝与传输线模型', mainline: 'radiate', duration: '约 9 分钟' },
  { id: 'sec-7.3', num: '7.3', shortTitle: '腔模理论、TM 驻波与高 Q 物理本质', title: '腔模理论、TM 驻波与高 Q 物理本质', mainline: 'radiate', duration: '约 6 分钟' },
  { id: 'sec-7.4', num: '7.4', shortTitle: '四种馈电机制（含口径开缝）与 Q 值预算', title: '四种馈电机制（含口径开缝）与 Q 值预算', mainline: 'tune', duration: '约 10 分钟' },
  { id: 'sec-7.5', num: '7.5', shortTitle: '宽带化、圆极化切角微扰与小型化', title: '宽带化、圆极化切角微扰与小型化', mainline: 'tradeoff', duration: '约 10 分钟' },
  { id: 'sec-7.6', num: '7.6', shortTitle: '现代落地全景：边框断缝 IFA/PIFA、AiP 与超表面', title: '现代落地全景：边框断缝 IFA/PIFA、AiP 与超表面', mainline: 'tradeoff', duration: '约 6 分钟' },
  { id: 'sec-7.W', num: '7.7', shortTitle: '缝隙与微带综合设计实验', title: '缝隙与微带综合设计实验', mainline: 'tradeoff', duration: '15–30 分钟' },
  { id: 'sec-7.R', num: '7.8', shortTitle: '本章回顾与知识图谱', title: '本章回顾与知识图谱', duration: '约 3 分钟' },
];

export interface PhoneAntennaItem {
  id: string;
  name: string;
  band: string;
  type: string;
  sectionRef: string;
  trick: string;
  layer: 'frame' | 'pcb' | 'back';
}

export const PHONE_ANTENNAS: PhoneAntennaItem[] = [
  {
    id: 'cellular-main',
    name: '蜂窝主 / 分集天线',
    band: '700 MHz – 3.8 GHz',
    type: 'PIFA / 中框缝隙复合',
    sectionRef: '7.6 节（PIFA 与净空区）',
    trick: '利用金属中框断缝与短路脚，把半波贴片折叠成 λ/4 平面倒 F 结构，并依赖整块主板地板与底部净空区换取带宽。',
    layer: 'frame',
  },
  {
    id: 'wifi-bt',
    name: 'Wi-Fi / 蓝牙天线',
    band: '2.45 GHz / 5.8 GHz',
    type: '印刷 IFA / 贴片谐振器',
    sectionRef: '7.2 / 7.4 / 7.6 节',
    trick: '直接蚀刻在主板角落净空区，用短路枝节与馈电点间距完成 50 Ω 匹配，靠 FR-4 或 LDS 支架在毫米级空间内覆盖 3.4% 带宽。',
    layer: 'pcb',
  },
  {
    id: 'gnss',
    name: 'GNSS 定位天线',
    band: '1575.42 MHz (L1 RHCP)',
    type: '高介电陶瓷切角贴片',
    sectionRef: '7.5 节（圆极化与小型化）',
    trick: '用 εr ≈ 20 陶瓷把贴片缩到约 25 mm 见方，并切掉一对角激发正交简并模（Δ = 1/Q），以单馈点实现右旋圆极化。',
    layer: 'pcb',
  },
  {
    id: 'mmwave-aip',
    name: '5G 毫米波 AiP 模组',
    band: '26.5 – 29.5 GHz (n257)',
    type: '4×1 / 4×4 叠层封装贴片阵',
    sectionRef: '7.5 / 7.6 节（宽带化 + AiP）',
    trick: '28 GHz 贴片只有 3.05 × 3.79 mm，直接与射频芯片封装在一起；采用叠层双谐振把带宽拉宽到 10.7%，并用相控阵实现 ±60° 扫描。',
    layer: 'frame',
  },
  {
    id: 'nfc',
    name: 'NFC / 无线充电线圈',
    band: '13.56 MHz / 100–205 kHz',
    type: '后盖平面印刷多匝线圈',
    sectionRef: '1.5 节（近场无功耦合）+ 7.0',
    trick: '贴附在玻璃后盖内侧与铁氧体吸波片上，刻意工作在近场感应区（kr ≪ 1），用磁场耦合而非远场辐射传能。',
    layer: 'back',
  },
];

export const CH07_DERIVATIONS: Record<'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'D8', DerivationSpec> = {
  D2: {
    id: 'D2',
    title: '给我频率和板材，还你长和宽',
    gist: '传输线模型四步定尺寸：W → ε_eff → ΔL → L，所有尺寸以毫米落到 PCB 上。',
    section: '7.2',
    sandbox: 'S1',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\boxed{\\T{geom}{W}=\\frac{c}{2f_0}\\sqrt{\\frac{2}{\\T{amp}{\\varepsilon_r}+1}}}',
        narration: '第一步，定宽度。宽度不决定谐振频率，但影响辐射效率与输入电阻；这个经验式给出一个辐射良好又不激起横向高次模的宽度。',
        sandboxActionLabel: '同步到 S1：默认 2.45 GHz FR-4',
        sandboxPreset: { f0Ghz: 2.45, substrateId: 'fr4', hMm: 1.6, mode: 'design' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\T{ee}{\\varepsilon_{\\mathrm{eff}}}=\\frac{\\varepsilon_r+1}{2}+\\frac{\\varepsilon_r-1}{2}\\Big(1+12\\frac{\\T{geom}{h}}{\\T{geom}{W}}\\Big)^{-1/2}',
        narration: '第二步，算有效介电常数。电场大部分在基片里，小部分漏在空气中——波感受到的是介于 1 和 εr 之间的一个折中值。',
        why: 'W/h > 1 时的 Hammerstad 近似。FR-4 默认设计：ε_eff = 4.081（εr = 4.4）。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{dl}{\\Delta L}=0.412\\,h\\,\\frac{(\\varepsilon_{\\mathrm{eff}}+0.3)\\big(\\frac Wh+0.264\\big)}{(\\varepsilon_{\\mathrm{eff}}-0.258)\\big(\\frac Wh+0.8\\big)}',
        narration: '第三步，边缘延伸。贴片两端的电场向外鼓出一截，电气上贴片比看上去长了 ΔL——大约是半个基片厚度。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\T{geom}{L}=\\frac{c}{2f_0\\sqrt{\\T{ee}{\\varepsilon_{\\mathrm{eff}}}}}-2\\,\\T{dl}{\\Delta L}}',
        narration: '最后：电气长度等于介质中的半波长；物理长度要把两端的延伸扣掉。',
        approx: {
          id: 'A1',
          drop: '色散、导体厚度、有限地板、高阶边缘效应',
          condition: 'h/λ₀ ≲ 0.05，W/h > 1；谐振频率精度约 1%–2%',
          meter: 'S1',
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'f_0=2.45\\ \\mathrm{GHz},\\ \\varepsilon_r=4.4,\\ h=1.6\\ \\mathrm{mm}:\\quad W=37.23,\\ \\ \\varepsilon_{\\mathrm{eff}}=4.081,\\ \\ \\Delta L=0.739,\\ \\ L=28.81\\ \\ (\\mathrm{mm})',
        narration: '默认设计。全章都用这片贴片。',
        checkpoint: {
          type: 'mcq',
          prompt: '同一频率下把基片换成 εr = 10.2，贴片长度大约变为原来的多少？',
          options: ['A. 约 0.66 倍', 'B. 约 0.43 倍', 'C. 不变'],
          answer: 'A',
          feedback: {
            A: '正确！√(4.08/9.3) ≈ 0.66（实际 19.03 / 28.81 = 0.66），长度与 √ε_eff 成反比。',
            B: '长度与 √ε_eff 成反比，不是与 εr 成反比。',
            C: '介质中的波长变短了，贴片长度必须随之缩小。',
          },
        },
      },
    ],
    recap: [
      '贴片宽度 W 决定辐射电导与输入电阻，不直接定频；长度 L 是介质半波长扣掉两端边缘延伸 2ΔL。',
      'FR-4 默认 2.45 GHz 贴片：W = 37.23 mm、L = 28.81 mm、ε_eff = 4.081、ΔL = 0.739 mm。',
    ],
  },

  D3: {
    id: 'D3',
    title: '两条缝，一个二元阵',
    gist: '贴片两端的边缘场等效为两条同向磁流缝，构成相距 Le 的二元边射阵并决定边缘输入电阻。',
    section: '7.2',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{缝 1：}\\ x=0\\qquad\\text{缝 2：}\\ x=L\\qquad\\text{每条缝：长}\\ W\\text{，宽}\\approx h',
        narration: '把贴片两端的边缘场各看成一条缝：长度是贴片宽度 W，宽度约等于基片厚度。',
        sandboxActionLabel: '同步到 S2：双辐射缝视图',
        sandboxPreset: { view: 'two_slots', m: 1, n: 0 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'E_z(0)=-E_z(L)\\ \\ \\Longrightarrow\\ \\ \\T{hfield}{\\mathbf M_s}(0)=\\T{hfield}{\\mathbf M_s}(L)\\quad(\\text{同向})',
        narration: '半波谐振时两端的竖直电场反相；但两条缝的外法线也相反——负负得正，两条缝的等效磁流方向相同。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\mathrm{AF}_E(\\theta)=\\cos\\!\\Big(\\frac{k_0L_e}{2}\\sin\\theta\\Big)',
        narration: '两条同相的缝，相距 L_e：这是第 5 章的二元边射阵。在 E 面内，它们的间距小于半个自由空间波长，所以只有一个宽瓣。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'F_E(\\theta)=\\cos\\!\\Big(\\frac{k_0L_e}{2}\\sin\\theta\\Big),\\qquad F_H(\\theta)=\\cos\\theta\\cdot\\frac{\\sin\\big(\\frac{k_0W}{2}\\sin\\theta\\big)}{\\frac{k_0W}{2}\\sin\\theta}',
        narration: 'E 面由二元阵因子决定；H 面由单条缝沿自身长度的方向图决定——一段长 W 的均匀线源。',
        why: '忽略 k₀h 量级的因子 sinc(k₀h·sinθ/2) ≈ 1；地板取无限大，故只在上半空间成立。',
        approx: {
          id: 'A2',
          drop: '有限地板的边缘绕射、表面波、基片对缝辐射的影响',
          condition: '地板 ≳ 贴片四周各外扩 λ₀/4 以上；h ≪ λ₀',
          meter: 'S2',
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\T{beam}{G_1}=\\frac{1}{120\\pi^{2}}\\int_0^{\\pi}\\Big[\\frac{\\sin\\big(\\frac{k_0W}{2}\\cos\\vartheta\\big)}{\\cos\\vartheta}\\Big]^{2}\\sin^{3}\\vartheta\\,d\\vartheta',
        narration: '单条缝的辐射电导：缝上加 1 伏电压辐射多少功率。由缝的方向图积分得到。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\boxed{\\T{beam}{R_{\\mathrm{edge}}}=\\frac{1}{2\\,(\\T{beam}{G_1}+\\T{reactive}{G_{12}})}}',
        narration: '从一条辐射边看进去：两条缝的电导并联（另一条经半波长传输线原样变换过来），再加上它们之间的互电导。',
        why: 'G₁₂ 的被积函数比 G₁ 多一个 J₀(k₀L·sinϑ) 因子，反映两缝之间的辐射耦合。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\text{默认设计：}\\ G_1=0.97\\ \\mathrm{mS},\\ \\ G_{12}=0.59\\ \\mathrm{mS}\\ \\ \\Rightarrow\\ \\ R_{\\mathrm{edge}}=321\\ \\Omega',
        narration: '边缘电阻三百多欧——远高于 50 欧。直接从边缘馈电是严重失配的。',
        checkpoint: {
          type: 'mcq',
          prompt: '把贴片加宽（W 增大），边缘输入电阻会怎样？',
          options: ['A. 升高', 'B. 降低', 'C. 不变'],
          answer: 'B',
          feedback: {
            A: '缝更长，辐射电导 G₁ 更大，电阻是电导的倒数。',
            B: '正确！更宽的缝更容易把能量辐射出去，电导升高，因而边缘输入电阻降低。',
            C: 'G₁ 随 W 近似单调增大，R_edge 会随之下降。',
          },
        },
      },
    ],
    recap: [
      '两条辐射缝的等效磁流同向，在法线方向同相相长，默认 FR-4 设计方向性约 6.08 dBi。',
      '默认设计 G₁ = 0.97 mS、G₁₂ = 0.59 mS，边缘输入电阻高达 321 Ω，无法直接接 50 Ω 线。',
    ],
  },

  D4: {
    id: 'D4',
    title: '一个四面开口的扁盒子',
    gist: '腔模模型揭示贴片下方全部 TM_mn 驻波，用四壁等效磁流解释“为什么非辐射边场很强却不辐射”。',
    section: '7.3',
    sandbox: 'S2',
    lo: 'LO2',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'h\\ll\\lambda\\ \\Longrightarrow\\ \\mathbf E=\\hat{\\mathbf z}\\,E_z(x,y),\\qquad\\text{上下：电壁}\\qquad\\text{四周：磁壁}\\ \\Big(\\frac{\\partial E_z}{\\partial n}=0\\Big)',
        narration: '基片很薄，电场只有垂直分量、沿厚度不变。上下是金属；四周开口处电流流不出去，近似为磁壁。',
        sandboxActionLabel: '同步到 S2：腔模 TM₁₀ 俯视',
        sandboxPreset: { view: 'cavity', m: 1, n: 0, showAllWalls: true },
        approx: {
          id: 'A4',
          drop: '边缘场泄漏（磁壁不完美）、辐射与损耗对场型的影响',
          condition: 'h ≪ λ；用 L_e 与 ε_eff 修正后谐振频率可信',
          meter: 'S2',
        },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\T{efield}{E_z}=E_0\\cos\\frac{m\\pi x}{L}\\cos\\frac{n\\pi y}{W},\\qquad \\boxed{\\T{phase}{f_{mn}}=\\frac{c}{2\\sqrt{\\varepsilon_r}}\\sqrt{\\Big(\\frac mL\\Big)^{2}+\\Big(\\frac nW\\Big)^{2}}}',
        narration: '满足这些边界的驻波：两个方向各放整数个半波。每一对 (m, n) 是一个模式，各有各的谐振频率。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{hfield}{\\mathbf M_s}=-2\\,\\hat{\\mathbf n}\\times\\hat{\\mathbf z}E_z\\quad(\\text{四个侧壁})',
        narration: '用第 6 章的等效原理：四周的“缝”上各有一条等效磁流，大小由该处的 E_z 决定。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\mathrm{TM}_{10}:\\quad \\underbrace{\\mathbf M_s\\big|_{x=0}=\\mathbf M_s\\big|_{x=L}}_{\\text{辐射边：同向，相长}}\\qquad \\underbrace{\\mathbf M_s\\big|_{y=\\pm W/2}\\ \\propto\\ \\cos\\frac{\\pi x}{L}}_{\\text{非辐射边：前后两半反向，相消}}',
        narration: '主模：两条辐射边上的磁流处处同向——在法线方向同相叠加。两条非辐射边上的磁流沿边变号，自己和自己抵消。',
        sandboxActionLabel: '同步到 S2：观察四壁等效磁流',
        sandboxPreset: { view: 'cavity', m: 1, n: 0, showAllWalls: true },
        checkpoint: {
          type: 'mcq',
          prompt: 'TM₂₀ 模（沿 x 一个完整余弦）在法线方向的辐射如何？',
          options: ['A. 比 TM₁₀ 更强', 'B. 为零', 'C. 与 TM₁₀ 相同'],
          answer: 'B',
          feedback: {
            A: 'x = 0 与 x = L 处 E_z 同号，但外法线相反 → 两条辐射边磁流反向，法线方向相消。',
            B: '正确！TM₂₀ 两条辐射边的磁流反向，在法线 θ = 0° 处彻底抵消（<-60 dB），形成双瓣。',
            C: '场型不同，方向图完全不同。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: 'L=W:\\qquad f_{10}=f_{01}\\quad(\\text{简并})',
        narration: '方形贴片：沿 x 谐振和沿 y 谐振的两个模频率相同、极化正交。7.5 节用它们合成圆极化。',
        sandboxActionLabel: '同步到 S2：锁定方形 W = L',
        sandboxPreset: { squareLock: true, m: 1, n: 0 },
      },
    ],
    recap: [
      '非辐射边上同样有强电场，不辐射是因为前后两半磁流反向、在主平面内自相抵消。',
      'TM₂₀ 模法线方向为零点；当 W = L 时 TM₁₀ 与 TM₀₁ 简并，是单馈圆极化的起点。',
    ],
  },

  D5: {
    id: 'D5',
    title: '50 欧在哪里',
    gist: '沿驻波往中心走，输入电阻按 cos²(πx₀/L) 下降；在谐振点附近，贴片表现为并联 RLC + 探针串联电感。',
    section: '7.4',
    sandbox: 'S3',
    lo: 'LO3',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{efield}{V(x)}\\ \\propto\\ \\cos\\frac{\\pi x}{\\T{geom}{L}},\\qquad \\T{current}{I(x)}\\ \\propto\\ \\sin\\frac{\\pi x}{\\T{geom}{L}}',
        narration: '沿谐振方向，电压是半个余弦、电流是半个正弦：边缘电压最大、电流为零；正中间电压为零。',
        sandboxActionLabel: '同步到 S3：边缘馈电 x₀ = 0',
        sandboxPreset: { x0Mm: 0, feedType: 'probe' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\boxed{R_{\\mathrm{in}}(\\T{geom}{x_0})=\\T{beam}{R_{\\mathrm{edge}}}\\cos^{2}\\frac{\\pi \\T{geom}{x_0}}{L}}',
        narration: '同样的辐射功率，在电压较低的位置馈入，看到的电阻就较低——按余弦的平方下降。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'R_{\\mathrm{in}}=50\\ \\Omega\\ \\Longrightarrow\\ \\T{geom}{x_0}=\\frac{L}{\\pi}\\arccos\\sqrt{\\frac{50}{R_{\\mathrm{edge}}}}=10.69\\ \\mathrm{mm}\\quad(0.371\\,L)',
        narration: '默认设计的 50 欧点：离辐射边 10.69 毫米，略多于三分之一长度。',
        sandboxActionLabel: '同步到 S3：移至 50 Ω 匹配点',
        sandboxPreset: { x0Mm: 10.69, feedType: 'probe' },
        checkpoint: {
          type: 'numeric',
          prompt: '把馈电点放在贴片正中心（x₀ = L/2），输入电阻是多少欧？',
          answer: 0,
          tolerance: 0.5,
          feedback: {
            correct: '中心是电压零点（cos(π/2) = 0）。TM₁₀ 模在这里无法被激励——所以贴片中心可以打一个接地孔而不影响主模。',
            wrong: '把 x₀ = L/2 代入 cos²(πx₀/L) = cos²(π/2)，看看是多少？',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'Z_{\\mathrm{in}}(f)=jX_p+\\frac{R_{\\mathrm{in}}(x_0)}{1+j\\T{reactive}{Q_t}\\Big(\\dfrac{f}{f_0}-\\dfrac{f_0}{f}\\Big)}',
        narration: '谐振频率附近，贴片像一个并联谐振电路；探针自己再串上一小段电感。',
        approx: {
          id: 'A3',
          drop: '其他模式的贡献、馈电结构对场的扰动',
          condition: '单一孤立模式、|f − f₀|/f₀ ≲ 3/Q',
          meter: 'S3',
        },
      },
      {
        id: 's5',
        depth: 'detail',
        tex: 'X_p\\approx\\frac{\\eta_0k_0h}{2\\pi}\\Big[\\ln\\frac{2}{k\\,r_p}-0.5772\\Big],\\qquad k=k_0\\sqrt{\\varepsilon_r}',
        narration: '探针电感随基片厚度线性增长。1.6 毫米 FR-4 上约 14 欧；加厚到 3.2 毫米就是 27 欧——这是厚基片探针馈电的头号麻烦。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\mathrm{FBW}=\\frac{s-1}{Q_t\\sqrt{s}}\\ \\xrightarrow{\\ s=2\\ }\\ \\frac{1}{\\sqrt2\\,\\T{reactive}{Q_t}}',
        narration: '谐振处匹配时，带宽只由总 Q 值决定（第 3 章）。贴片的 Q 是几十，所以带宽只有百分之一二。',
      },
    ],
    recap: [
      '50 Ω 点大约位于距辐射边 0.35–0.40 L 处；往中心多挪 1 mm，电阻就从 50 Ω 掉到 27 Ω。',
      '探针自感 X_p 随板厚 h 线性增长，会把 S₁₁ 最深点轻微拉偏谐振频率 f₀。',
    ],
  },

  D6: {
    id: 'D6',
    title: '能量有四个出口',
    gist: '总 Q 的倒数是辐射、介质、导体、表面波四个出口的和——一张横向损耗条同时读出带宽与效率。',
    section: '7.4',
    sandbox: 'S4',
    lo: 'LO4',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\frac{1}{\\T{reactive}{Q_t}}=\\underbrace{\\frac{1}{\\T{beam}{Q_{\\mathrm{rad}}}}}_{\\text{辐射}}+\\underbrace{\\frac{1}{\\T{reactive}{Q_d}}}_{\\text{介质损耗}}+\\underbrace{\\frac{1}{\\T{reactive}{Q_c}}}_{\\text{导体损耗}}+\\underbrace{\\frac{1}{Q_{sw}}}_{\\text{表面波}}',
        narration: '腔里的储能每个周期从四个出口流走：辐射到空间、在介质里发热、在铜里发热、沿基片溜走成为表面波。每个出口对应一个 Q。',
        sandboxActionLabel: '同步到 S4：查看 FR-4 损耗条',
        sandboxPreset: { substrateId: 'fr4', hMm: 1.6 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'Q_d=\\frac{1}{\\tan\\delta},\\qquad Q_c=h\\sqrt{\\pi f\\mu_0\\sigma}',
        narration: '介质 Q 只取决于损耗角正切。导体 Q 等于基片厚度除以趋肤深度——基片越薄，铜损越重。',
        why: 'FR-4（tanδ = 0.02）给出 Q_d = 50；1.6 mm、2.45 GHz、铜给出 Q_c ≈ 1198。',
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\frac{1}{\\T{beam}{Q_{\\mathrm{rad}}}}\\approx\\sqrt2\\times3.77\\,\\frac{\\varepsilon_r-1}{\\varepsilon_r^{2}}\\cdot\\frac{W}{L}\\cdot\\frac{h}{\\lambda_0}',
        narration: '辐射 Q（薄基片，含少量表面波）：基片越厚、介电常数越低，场越容易“逃”出去，Q 越低。',
        why: '即无耗贴片 VSWR ≤ 2 带宽的 Jackson–Alexopoulos 近似 BW ≈ 3.77(εr−1)/εr² · (W/L)(h/λ₀)，由 BW = 1/(√2 Q) 反推。',
        approx: {
          id: 'A5',
          drop: '表面波的单独核算、厚基片修正',
          condition: 'h/λ₀ ≲ 0.03（表面波功率占比小）；更厚时注意 TE₁ 截止与 TM₀ 表面波',
          meter: 'S4',
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\boxed{\\mathrm{FBW}=\\frac{1}{\\sqrt2\\,Q_t}},\\qquad\\boxed{\\T{amp}{\\eta_{\\mathrm{rad}}}=\\frac{Q_t}{Q_{\\mathrm{rad}}}}',
        narration: '总 Q 决定带宽；辐射这个出口占的比例就是效率。介质与导体损耗虽会展宽阻抗带宽，但同时会显著降低辐射效率。',
        checkpoint: {
          type: 'mcq',
          prompt: '两片贴片尺寸相同、S₁₁ 带宽分别是 2.6% 和 1.6%。哪一片是“更好的天线”？',
          options: ['A. 带宽宽的那片', 'B. 带宽窄的那片', 'C. 只看带宽无法判断'],
          answer: 'C',
          feedback: {
            A: '带宽宽可能只是因为介质损耗大（例如 FR-4 效率只有 43%）。',
            B: '也未必——要看辐射 Q 与效率，不能只凭带宽下结论。',
            C: '正确！必须同时看辐射效率 η_rad。仅凭 S₁₁ 阻抗带宽评估微带天线，容易忽视介质损耗导致的低效率问题。',
          },
        },
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\begin{array}{l|ccc|cc} \\text{基片（2.45 GHz）} & Q_{\\mathrm{rad}} & Q_d & Q_c & \\mathrm{FBW} & \\eta_{\\mathrm{rad}}\\\\\\hline \\text{FR-4, }1.6\\ \\mathrm{mm} & 63 & 50 & 1198 & 2.59\\% & 43\\%\\\\ \\text{FR-4, }3.2\\ \\mathrm{mm} & 31 & 50 & 2397 & 3.74\\% & 61\\%\\\\ \\varepsilon_r=2.2,\\ 1.575\\ \\mathrm{mm} & 49 & 1111 & 1180 & 1.56\\% & 92\\%\\\\ \\varepsilon_r=10.2,\\ 1.27\\ \\mathrm{mm} & 150 & 435 & 951 & 0.71\\% & 67\\% \\end{array}',
        narration: '四种基片放在一起。FR-4 便宜，但一半以上的功率变成了热。',
        sandboxActionLabel: '同步到 S4：切换 PTFE 低损耗对比',
        sandboxPreset: { substrateId: 'ptfe22', hMm: 1.575 },
      },
    ],
    recap: [
      '带宽 ∝ 1/Q_t（总损耗条长度），辐射效率 = Q_t / Q_rad（辐射段占比）。',
      'FR-4 贴片带宽 2.59% 宽于 PTFE 的 1.56%，但效率仅 43%（−3.65 dB）对 92%。',
    ],
  },

  D7: {
    id: 'D7',
    title: '微扰简并模：单馈切角怎么拧出圆极化',
    gist: '把方形贴片的两个简并模错开 Δ = 1/Q，在正中间频率上自动获得等幅与 ±45° 相移（合计 90°）。',
    section: '7.5',
    sandbox: 'S5',
    lo: 'LO5',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\text{方形贴片：模 }a\\perp\\text{模 }b,\\qquad f_a=f_b=f_0',
        narration: '方形贴片有两个频率相同、极化正交的模。一个馈点可以同时激励它们——但同频同相，合成的只是斜线极化。',
        sandboxActionLabel: '同步到 S5：无微扰 Δ = 0',
        sandboxPreset: { splitPct: 0, Q: 40 },
      },
      {
        id: 's2',
        depth: 'core',
        tex: '\\text{微扰（切角 / 略呈矩形）：}\\quad f_a=f_0\\Big(1-\\frac{\\Delta}{2}\\Big),\\qquad f_b=f_0\\Big(1+\\frac{\\Delta}{2}\\Big)',
        narration: '稍微破坏对称性——切掉一对角，或者把一条边拉长一点——两个模的频率就分开了。',
        sandboxActionLabel: '同步到 S5：半微扰 Δ = 1.25%',
        sandboxPreset: { splitPct: 1.25, Q: 40 },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\T{amp}{A_{a,b}(f)}\\ \\propto\\ \\frac{1}{1+j\\T{Q_cav}{Q}\\Big(\\dfrac{f}{f_{a,b}}-\\dfrac{f_{a,b}}{f}\\Big)}',
        narration: '每个模都是一个谐振器：低于自己的谐振频率时相位超前，高于时滞后。',
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{在}\\ f_0:\\quad \\arg A_a=-\\arctan(Q\\Delta),\\quad \\arg A_b=+\\arctan(Q\\Delta),\\quad |A_a|=|A_b|',
        narration: '站在两个谐振频率正中间：一个模已经“过了头”、相位滞后；另一个“还没到”、相位超前。两者幅度相等。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\arctan(\\T{Q_cav}{Q}\\,\\T{D_cp}{\\Delta})=45^\\circ\\ \\Longrightarrow\\ \\boxed{\\T{D_cp}{\\Delta}=\\frac{1}{\\T{Q_cav}{Q}}}',
        narration: '让各自偏 45°，合起来正好差 90°——圆极化的两个条件同时满足。所需的分裂量就是 1/Q。',
        sandboxActionLabel: '同步到 S5：最佳分裂 Δ = 1/Q = 2.5%',
        sandboxPreset: { splitPct: 2.5, Q: 40 },
        checkpoint: {
          type: 'numeric',
          prompt: 'Q = 50 的方形贴片，要得到圆极化，两个模的谐振频率应相差百分之几？',
          answer: 2,
          tolerance: 0.1,
          feedback: {
            correct: '正确！1/Q = 2%。对应的切角面积比约为 1/(2Q) = 1%，或长宽比 1 + 1/Q = 1.02。',
            wrong: '套用最佳分裂条件 Δ = 1/Q，把 Q = 50 换算成百分比试试。',
          },
        },
      },
      {
        id: 's6',
        depth: 'core',
        tex: '\\frac{\\Delta S}{S}=\\frac{1}{2Q}\\ \\ (\\text{切角}),\\qquad\\frac{L}{W}=1+\\frac{1}{Q}\\ \\ (\\text{近方形})',
        narration: '换成几何量：切掉的面积占百分之一左右，或者长宽差百分之二左右。差之毫厘，轴比就坏了。',
      },
      {
        id: 's7',
        depth: 'core',
        tex: '\\mathrm{AR}\\le3\\ \\mathrm{dB}\\ \\text{带宽}\\ \\approx\\frac{0.35}{Q}',
        narration: '偏离中心频率，两个模不再等幅、相位差不再是 90°。3 dB 轴比带宽只有约 0.35/Q——大约是阻抗带宽的一半。',
        approx: {
          id: 'A6',
          drop: '两模之间的耦合、馈点位置对两模激励比的影响',
          condition: '两模等幅激励（馈点在对角线或等效位置）',
          meter: 'S5',
        },
      },
    ],
    recap: [
      '单馈微扰圆极化的最佳频率分裂 Δ = 1/Q，对应切角面积比 ΔS/S ≈ 1/(2Q)。',
      '3 dB 轴比带宽仅约 0.35/Q（不到阻抗带宽的一半），对加工公差极其敏感。',
    ],
  },

  D8: {
    id: 'D8',
    title: '对半切开，再把它铺成一面墙',
    gist: '前半：高介电与中线短路壁把贴片缩成 λ/4（并走向 PIFA）；后半：把亚波长贴片铺成相位梯度超表面，导出广义斯涅尔定律。',
    section: '7.5/7.6',
    sandbox: 'S7',
    lo: 'LO5, LO6',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: 'L\\approx\\frac{\\lambda_0}{2\\sqrt{\\varepsilon_{\\mathrm{eff}}}}\\ \\ \\Longrightarrow\\ \\ \\varepsilon_r\\uparrow\\ \\Rightarrow\\ L\\downarrow',
        narration: '最直接的小型化：提高介电常数。εr 从 4.4 到 20，边长缩到不到一半。',
        sandboxActionLabel: '同步到 S7①：PIFA 与净空区',
        sandboxPreset: { tab: 'pifa' },
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'E_z\\Big(x=\\frac L2\\Big)=0\\ \\ \\Longrightarrow\\ \\ \\text{在中线处加短路壁，砍掉一半}\\ \\ \\Longrightarrow\\ \\ L\'=\\frac{\\lambda_d}{4}',
        narration: '第二招：主模的电压在贴片中线上本来就是零。沿中线放一面接地的金属壁，场不受影响——于是另一半可以扔掉。半波贴片变成四分之一波长贴片。',
        checkpoint: {
          type: 'mcq',
          prompt: '四分之一波长短路贴片还剩几条辐射缝？',
          options: ['A. 两条', 'B. 一条', 'C. 没有'],
          answer: 'B',
          feedback: {
            A: '另一条辐射缝随被砍掉的那一半一起没了——所以方向性和辐射电导都下降，Q 上升。',
            B: '正确！只剩开口端这一条辐射缝，体积减半的代价是增益降低与带宽收窄。',
            C: '开口端仍有强边缘场，构成一条辐射缝。',
          },
        },
      },
      {
        id: 's3',
        depth: 'core',
        tex: '\\text{PIFA：}\\quad L_1+L_2-W_s\\approx\\frac{\\lambda}{4}\\qquad\\Big(\\text{短路壁全宽时}\\ L_1\\approx\\frac{\\lambda}{4}\\Big)',
        narration: '把短路壁收窄成一根短路脚，电流要绕远路，谐振频率进一步降低——这就是平面倒 F 天线。它是装在地板上方的四分之一波长谐振器。',
        approx: {
          id: 'A7',
          drop: '地板尺寸、短路脚与馈电脚的寄生参数',
          condition: '经验估算式，误差可达 10%–20%，须仿真/实测调谐',
          meter: 'S7',
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: 'Q\\ \\ge\\ \\frac{1}{(ka_s)^{3}}+\\frac{1}{ka_s}',
        narration: '无论用哪一招，都逃不出第 4 章的 Chu 极限：占用的体积越小，Q 越高，带宽越窄。',
        why: '对贴在地板上的天线，a_s 应取包住天线及其在地板上感应电流主要区域的球半径——这也是“净空区”之所以重要的原因。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\text{反射相位}\\ \\Phi(x)\\ \\text{随位置变化}\\ \\ \\Longrightarrow\\ \\ \\boxed{\\sin\\theta_r-\\sin\\theta_i=\\frac{\\lambda}{2\\pi}\\T{phase}{\\frac{d\\Phi}{dx}}}',
        narration: '换个方向看贴片：把大量亚波长贴片铺成一面墙，让每个单元反射时附加不同的相位。相位沿墙面每前进一段就多转一些——反射波就被“拧”向新的方向。这是广义斯涅尔定律。',
        sandboxActionLabel: '同步到 S7③：超表面 60° 相位台阶',
        sandboxPreset: { tab: 'metasurface', pLambda: 0.25, stepDeg: 60 },
        why: '等价于第 5 章的电扫描：相邻单元相位差 ΔΦ、间距 p 的阵列，波束指向 sinθ = λΔΦ/(2πp)。',
      },
      {
        id: 's6',
        depth: 'core',
        tex: 'p=\\frac{\\lambda}{4},\\ \\Delta\\Phi=60^\\circ:\\qquad\\sin\\theta_r=\\frac{\\lambda}{2\\pi}\\cdot\\frac{\\pi/3}{\\lambda/4}=\\frac23\\ \\Rightarrow\\ \\theta_r=41.8^\\circ',
        narration: '算例：垂直入射的波被反射到 41.8°，而不是原路返回。',
      },
    ],
    recap: [
      '中线短路壁把半波贴片缩成 λ/4，把短路壁收窄成脚就变成 PIFA；净空区直接决定 Chu 极限包围球半径 a_s。',
      '超表面用亚波长谐振单元构造空间相位梯度 dΦ/dx，以广义斯涅尔定律实现非镜面波束偏转。',
    ],
  },

  D1: {
    id: 'D1',
    title: '从磁流元单缝到波导纵缝阵：巴比涅互补、Stegen 电导与色散频扫',
    gist: '金属屏半波窄缝是半波电流振子的磁流对偶（Z_slot·Z_d = η₀²/4）；将纵缝沿波导宽边交替偏置并按 Stegen 电导加权，即可免功分网综合超低副瓣雷达阵。',
    section: '7.1',
    sandbox: 'S8',
    lo: 'LO1',
    steps: [
      {
        id: 's1',
        depth: 'core',
        tex: '\\T{hfield}{\\mathbf M_s}=-2\\hat{\\mathbf n}\\times\\T{efield}{\\mathbf E_a},\\qquad\\boxed{Z_{\\mathrm{slot}}\\,Z_{\\mathrm{d}}=\\frac{\\eta_0^{2}}{4}}\\ \\Longrightarrow\\ Z_{\\mathrm{slot}}\\approx485.5\\ \\Omega',
        narration: '巴比涅—布克（Babinet–Booker）电磁对偶：无限大理想导电薄屏上切出一道半波窄缝，横跨缝口的电场等效为磁流元 M_s；它与同尺寸半波金属振子严格对偶——电场与磁场互换、极化正交旋转 90°，两者输入阻抗之积恒为 η₀²/4（对应 73.08 Ω 振子的互补单缝为 485.5 Ω）。',
        why: '若背面加金属谐振腔或开在波导壁上仅向单侧半空间辐射，总辐射功率减半、输入电阻再翻倍（并联辐射电导减半）。',
      },
      {
        id: 's2',
        depth: 'core',
        tex: 'J_x(x)\\propto\\sin\\!\\left(\\frac{\\pi x}{a}\\right),\\qquad\\lambda_{\\mathrm{g}}=\\frac{\\lambda_0}{\\sqrt{1-(f_c/f)^{2}}},\\qquad d=\\frac{\\lambda_{\\mathrm{g}0}}{2}',
        narration: '把窄缝铣在矩形波导宽壁上：TE₁₀ 主模在宽壁的横向电流 J_x 正比于 sin(πx/a)（中轴线 x = 0 处为零），而导行波以波导波长 λ_g > λ₀ 沿轴向传播；为令驻波阵同相边射，缝间距取设计频点半波导波长 d = λ_g0/2。',
        sandboxActionLabel: '同步到缝隙实验台：WR-90 10 GHz 边射基准',
        sandboxPreset: { freqGhz: 10.0, f0Ghz: 10.0, nSlots: 16, taper: 'cosine' },
      },
      {
        id: 's3',
        depth: 'core',
        tex: 'x_n=(-1)^{n}\\,|x_n|,\\qquad \\T{beam}{g_n}=2.09\\,\\frac{\\lambda_{\\mathrm{g}}}{\\lambda_0}\\frac{a}{b}\\cos^{2}\\!\\left(\\frac{\\pi\\lambda_0}{2\\lambda_{\\mathrm{g}}}\\right)\\sin^{2}\\!\\left(\\frac{\\pi x_n}{a}\\right)',
        narration: '相隔 λ_g/2 的相邻两点导波已反相 180°，于是将纵缝绕宽壁中轴线左右交替偏置（±x_n）再翻一次相，负负得正实现全阵同相；Stegen 归一化电导公式表明 g_n ∝ sin²(πx_n/a)，只需令两端偏心小、中部偏心大，便直接完成泰勒/余弦低副瓣幅度加权。',
        checkpoint: {
          type: 'mcq',
          prompt: '为什么 WR-90 波导宽边纵缝不能直接开在宽壁正中轴线（x_n = 0）上？',
          options: [
            'A. 因为中轴线金属太厚不好加工',
            'B. 因为 TE₁₀ 模在宽壁中轴线处的横向壁电流 J_x = 0，纵缝截不断电流、辐射电导 g_n = 0',
            'C. 因为中轴线开缝会直接激起圆极化',
          ],
          answer: 'B',
          feedback: {
            A: '加工不是原因，关键在于壁电流的物理分布。',
            B: '正确！纵缝必须截断横向壁电流才能激励缝内电场；x_n = 0 处 sin(0) = 0，完全不辐射。',
            C: '单条窄纵缝辐射的是垂直于缝长边的线极化波。',
          },
        },
      },
      {
        id: 's4',
        depth: 'core',
        tex: '\\text{驻波谐振阵匹配：}\\ \\sum_{n=1}^{N} g_n = 1\\quad(\\text{末端 }\\lambda_{\\mathrm{g}}/4\\text{ 短路})\\qquad\\text{vs.}\\qquad\\text{行波阵（末端匹配负载）}',
        narration: '驻波阵在末缝外 λ_g/4 处加短路板（折算到末缝为开路），所有 N 条并联缝的归一化电导之和凑成 1 即可直接匹配波导特性导纳，实现高精度边射与 >85% 效率（带宽约 2–5%）；行波阵末端接匹配负载并略偏离 λ_g/2，可避开反射同相叠加并展宽频带。',
        why: '由于 N 条缝的激励功率比直接等于 g_n 之比，幅度加权与端口匹配一次同步完成，省去了损耗巨大的外部功分网络。',
      },
      {
        id: 's5',
        depth: 'core',
        tex: '\\boxed{\\sin\\theta_s=\\frac{\\lambda_0}{\\lambda_{\\mathrm{g}}}-\\frac{\\lambda_0}{\\lambda_{\\mathrm{g}0}}}',
        narration: '波导色散是一把双刃剑：一旦工作频率偏离中心 f₀，λ_g 非线性变化，各缝之间产生渐进相位差，主波束自动左右偏转（频扫 / 波束斜视）——高于 f₀ 向前倾，低于 f₀ 向后倾。',
        sandboxActionLabel: '同步到缝隙实验台：切至 11 GHz 观察频扫斜视',
        sandboxPreset: { freqGhz: 11.0, f0Ghz: 10.0, nSlots: 16, taper: 'cosine' },
      },
    ],
    recap: [
      '金属缝隙是磁流元 M_s = −2n̂×E_a 的最直接载体，与电偶极子满足巴比涅互补 Z_slot·Z_d = η₀²/4 ≈ 485.5 Ω、极化正交。',
      '波导宽边纵缝阵用交替偏置 ±x_n 补偿 λ_g/2 反相、用 Stegen 电导 g_n ∝ sin²(πx_n/a) 雕琢低副瓣，并因色散产生频扫。',
      '它与下一节微带贴片共享同一套磁流缝物理：波导缝是“显性物理单缝阵”，微带贴片则是“介质腔驱动的等效双缝”。',
    ],
  },
};

export const CH07_MISCONCEPTIONS: MisconceptionItem[] = [
  {
    id: 'M10',
    section: '7.1',
    myth: '“矩形波导宽边正中轴线电场最强，把纵缝直接开在正中间辐射一定最大？”',
    truth: '恰恰相反！TE₁₀ 模在宽壁正中轴线（x = 0）处横向壁电流 J_x ∝ sin(πx/a) = 0，纵缝顺着纵向电流平行切开、完全截不断电流，辐射电导 g_n = 0，根本不辐射！必须沿宽壁左右交替偏置 ±x_n 截断横向电流并补偿 λ_g/2 反相。',
    question: '观察下方 WR-90 缝隙排布图：为什么靠近波导两端的缝偏心距小、中间的缝偏心距大，且始终绕虚线中轴一上一下交替排列？',
    actionLabel: '在缝隙实验台切换均匀 / 余弦偏置',
    targetSandbox: 'S8',
    preset: { freqGhz: 10.0, f0Ghz: 10.0, nSlots: 16, taper: 'cosine' },
  },
  {
    id: 'M1',
    section: '7.2',
    myth: '“贴片像一块朝上的小平板，靠表面电流向正上方‘照射’。”',
    truth: '贴片与地板间的场被束缚在薄基片内；辐射来自四周的边缘场——等效为两条同相的磁流缝。贴片正面的电流与地板上的反相镜像电流在远处大部分抵消。',
    question: '如果把贴片正中间的铜挖掉一小块（不碰辐射边），方向图会大变吗？真正的辐射源在哪？',
    actionLabel: '在 S2 双缝视图中验证',
    targetSandbox: 'S2',
    preset: { view: 'two_slots', m: 1, n: 0 },
  },
  {
    id: 'M2',
    section: '7.2',
    myth: '“贴片长度是半个波长，所以 2.45 GHz 的贴片长 6 cm。”',
    truth: '它是介质中的半波长再扣掉两端边缘延伸：FR-4 上 L = 28.81 mm，不到自由空间半波长（61.18 mm）的一半。',
    question: '对照 S1 右侧的误差对照条：λ₀/2、λ₀/(2√εr) 和忘记 ΔL 这三个错误答案，各自错在哪一步？',
    actionLabel: '在 S1 查看三种常见错误对照',
    targetSandbox: 'S1',
    preset: { f0Ghz: 2.45, substrateId: 'fr4', hMm: 1.6, mode: 'design' },
  },
  {
    id: 'M3',
    section: '7.3',
    myth: '“非辐射边不辐射，是因为那里没有场。”',
    truth: '非辐射边上的电场峰值与辐射边一样强；它们不辐射是因为等效磁流沿边按 cos(πx/L) 变号，前后两半在主平面内自相抵消（只贡献交叉极化）。',
    question: '在 S2 打开“全部四边”磁流箭头，观察上下两条非辐射边：左半边和右半边的箭头指向如何？',
    actionLabel: '在 S2 显示全部四壁等效磁流',
    targetSandbox: 'S2',
    preset: { view: 'cavity', m: 1, n: 0, showAllWalls: true },
  },
  {
    id: 'M4',
    section: '7.4',
    myth: '“介电常数越高越好——天线更小。”',
    truth: 'εr 从 4.4 提到 10.2：尺寸缩到 0.66 倍，但辐射 Q 从 63 迅速升至 150，带宽从 2.59% 骤降至 0.71%，表面波也更强。',
    question: '把 S4 的 εr 拖到 10.2：顶部损耗条的总长缩短了多少？它代表什么物理量？',
    actionLabel: '在 S4 切换高介电 εr = 10.2 对比',
    targetSandbox: 'S4',
    preset: { substrateId: 'ceramic102', hMm: 1.27 },
  },
  {
    id: 'M5',
    section: '7.4',
    myth: '“基片越厚带宽越宽，所以尽量用厚板。”',
    truth: '带宽确实随 h 增大，但探针电感线性增长（1.6 → 3.2 mm：13.7 → 27.3 Ω）、表面波与高次模增强、交叉极化变差；h/λ₀ > 0.05 后薄基片模型也失效。',
    question: '在 S3 把基片厚度加倍到 3.2 mm：S₁₁ 最深点还在 2.45 GHz 吗？史密斯圆图轨迹往上半圆还是下半圆偏了？',
    actionLabel: '在 S3 加厚到 3.2 mm 看探针电感偏移',
    targetSandbox: 'S3',
    preset: { hMm: 3.2, x0Mm: 10.4, feedType: 'probe' },
  },
  {
    id: 'M6',
    section: '7.4',
    myth: '“从贴片边缘接一根 50 Ω 微带线就匹配了。”',
    truth: '贴片边缘电压最大、电流为零，输入电阻高达 200–350 Ω（默认设计 321 Ω）；必须内嵌到约 0.37 L 处，或外接 λ/4 阻抗变换段。',
    question: '把 S3 馈电点拖回边缘 x₀ = 0 mm：此时 |S₁₁| 是多少 dB？有多少功率被直接弹回去了？',
    actionLabel: '在 S3 回到边缘 x₀ = 0 看失配',
    targetSandbox: 'S3',
    preset: { x0Mm: 0, feedType: 'probe' },
  },
  {
    id: 'M8',
    section: '7.4',
    myth: '“FR-4 贴片仿真 S₁₁ 很漂亮、带宽还更宽，说明它性能不错。”',
    truth: 'FR-4 带宽（2.59%）比低损耗 PTFE（1.56%）更宽，是因为 tanδ = 0.02（Q_d = 50）把总 Q 拉低了；它的辐射效率只有 43%（−3.65 dB），超过一半功率变成热！',
    question: '在 S4 里来回切换 FR-4 和 PTFE：哪一片的 S₁₁ 更“好看”？哪一片把更多功率送进了空间？',
    actionLabel: '在 S4 对比 FR-4 与 PTFE 效率',
    targetSandbox: 'S4',
    preset: { substrateId: 'ptfe22', hMm: 1.575 },
  },
  {
    id: 'M7',
    section: '7.5',
    myth: '“切个角就是圆极化天线，整个工作频带内都是圆的。”',
    truth: '单馈微扰圆极化的 3 dB 轴比带宽只有约 0.35/Q（Q = 40 时仅 0.87%），不到阻抗带宽的一半；切角面积误差 0.5% 就足以让轴比显著恶化。',
    question: '在 S5 把频率游标滑到阻抗带宽边缘：S₁₁ 还合格——此刻轴比是多少 dB？极化椭圆还圆吗？',
    actionLabel: '在 S5 把频点移到带宽边缘观察',
    targetSandbox: 'S5',
    preset: { Q: 40, splitPct: 2.5, fCursorNorm: 1.008 },
  },
  {
    id: 'M9',
    section: '7.6',
    myth: '“PIFA 只是把贴片砍掉一半，性能不变。”',
    truth: '砍掉一半后只剩一条辐射缝，占用体积减小，Q 升高、带宽变窄；且 PIFA 强烈依赖地板电流——真正的天线是“PIFA + 整块主板”。',
    question: '在 S7① 把净空高度从 8 mm 压到 2 mm：包围球电尺寸 ka 与 Chu 带宽上限同步下降了多少？',
    actionLabel: '在 S7① 压缩净空区测试 Chu 极限',
    targetSandbox: 'S7',
    preset: { tab: 'pifa', clearanceMm: 2 },
  },
];

export const CH07_WHAT_IF: WhatIfItem[] = [
  {
    id: 'ch07-wi-1',
    question: '如果把 FR-4 换成低损耗 PTFE 板？',
    phenomenon: '带宽反而从 2.59% 缩窄到 1.56%，但辐射效率从 43.2% 迅速升至 92.1%（实际增益抬高 +3.3 dB）。',
    why: '介质损耗 tanδ 从 0.02 降到 0.0009，Q_d 从 50 跳到 1111，不再靠发热“虚胖”带宽。',
    tradeoff: '成本上升数倍，且若要覆盖 3.4% Wi-Fi 频段必须额外加厚或引入多谐振。',
    targetSandbox: 'S4',
    preset: { substrateId: 'ptfe22', hMm: 1.575 },
  },
  {
    id: 'ch07-wi-2',
    question: '如果把贴片做成正方形（W = L）？',
    phenomenon: 'TM₁₀ 与 TM₀₁ 的谐振频率重合在 2.45 GHz，两个正交线极化模式简并。',
    why: 'x 与 y 两个方向电尺寸完全对称，边界条件给出相同本征频率。',
    tradeoff: '对称方形很容易因微扰产生交叉极化；但反过来利用微小切角，就能在 7.5 节拧出圆极化。',
    targetSandbox: 'S2',
    preset: { squareLock: true, m: 1, n: 0, view: 'cavity' },
  },
  {
    id: 'ch07-wi-3',
    question: '如果馈电点打在正中心（x₀ = L/2）？',
    phenomenon: '输入电阻 R_in 跌至 0 Ω，史密斯圆图贴在外圆短路点附近，|S₁₁| ≈ 0 dB，能量全部反射。',
    why: '主模 TM₁₀ 的电压分布 cos(πx/L) 在正中心恰好是零点，无法耦合进主模。',
    tradeoff: '这一零点恰恰允许我们在贴片正中心打防雷接地孔或沿中线加短路壁（7.5 小型化）而不扰动主模。',
    targetSandbox: 'S3',
    preset: { x0Mm: 14.4, feedType: 'probe' },
  },
  {
    id: 'ch07-wi-4',
    question: '如果圆极化切角切多了一倍（Δ = 2/Q）？',
    phenomenon: '中心频率相位差冲到 127°，轴比从 0.03 dB 恶化到约 6.0 dB，彻底失去圆极化。',
    why: '最佳相位差要求 arctan(QΔ) = 45° 即 Δ = 1/Q；切角过大导致两模频率分离太远。',
    tradeoff: '单馈圆极化贴片的加工容差极窄，量产必须预留微调枝节或改用双馈 90° 电桥。',
    targetSandbox: 'S5',
    preset: { Q: 40, splitPct: 5.0, fCursorNorm: 1.0 },
  },
  {
    id: 'ch07-wi-5',
    question: '如果超表面只有 1-bit 相位（0° / 180°）？',
    phenomenon: '在目标偏转角 +41.8° 的对称方向 −41.8° 处出现等幅的寄生镜像瓣（量化瓣 0 dB），主波束损失 3 dB 以上。',
    why: '实数 ±1 权重具有共轭对称性，傅里叶变换在 ±u₀ 必然同时成峰（参见 5.12 节相位量化分析）。',
    tradeoff: '1-bit 只需单个 PIN 二极管成本极低，但必须靠斜入射或随机初始相位打破对称才能压制镜像瓣。',
    targetSandbox: 'S7',
    preset: { tab: 'metasurface', pLambda: 0.25, stepDeg: 60, bits: 1 },
  },
];

export const CH07_FEED_TYPES = [
  {
    id: 'inset',
    name: '微带线内嵌馈电',
    en: 'Inset Microstrip Feed',
    oneLiner: '馈线从辐射边切进贴片，直达 50 Ω 位置',
    pros: '单层 PCB 一次蚀刻、极易加工、便于组阵',
    cons: '馈线自身产生杂散辐射；切口扰动场型与交叉极化',
    bwArrow: '→ 窄 (2–3%)',
    effArrow: '→ 中等',
    compArrow: '↓ 最低 (单层)',
  },
  {
    id: 'probe',
    name: '同轴探针馈电',
    en: 'Coaxial Probe Feed',
    oneLiner: '同轴内导体从地板下方垂直穿过基片焊到贴片上',
    pros: '馈电点可落在贴片任意位置，馈线被地板完全隔离',
    cons: '厚基片时探针电感 X_p 显著；需要钻孔与手工/过孔焊接',
    bwArrow: '→ 窄 (受 Xp 限制)',
    effArrow: '↑ 较高',
    compArrow: '→ 中等 (需过孔)',
  },
  {
    id: 'proximity',
    name: '邻近耦合馈电',
    en: 'Proximity Coupled Feed',
    oneLiner: '贴片在上层、微带馈线在中层，通过电磁场非接触耦合',
    pros: '可构筑双谐振将带宽拉宽至 10% 以上；无焊点、杂散辐射小',
    cons: '双层介质板对位精度要求高；总厚度增加',
    bwArrow: '↑↑ 宽 (可达 10%+)',
    effArrow: '↑ 较高',
    compArrow: '↑ 较高 (双层对位)',
  },
  {
    id: 'aperture',
    name: '口径耦合馈电',
    en: 'Aperture Coupled Feed',
    oneLiner: '馈线位于地板下方，通过地板上开的缝隙向上耦合激励贴片',
    pros: '辐射面与馈电网络被地板彻底隔离，上下可分选最优板材；最适合大型相控阵',
    cons: '地板开缝会产生一定背向辐射；多层压合结构最复杂',
    bwArrow: '↑↑ 宽 (多层易展宽)',
    effArrow: '↑ 高 (损耗隔离)',
    compArrow: '↑↑ 最高 (多层压合)',
  },
];

export const CH07_MICRO_CHECKS: MicroCheckSpec[] = [
  // §7.1 缝隙天线与波导宽边纵缝阵 (MC-19 ~ MC-21)
  {
    id: 'MC-19',
    section: '7.1',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '由巴比涅原理 Z_slot · Z_d = η₀²/4，已知半波偶极子辐射电阻 Z_d ≈ 73.1 Ω、η₀ ≈ 376.7 Ω，求自由空间理想半波单缝的输入电阻约为多少 Ω？',
    answer: 485.5,
    tolerance: 8,
    unit: 'Ω',
    explanation: 'Z_slot = 376.73² / (4 × 73.08) ≈ 485.5 Ω（工程常记作约 485 Ω），且极化方向与互补偶极子垂直。',
  },
  {
    id: 'MC-21',
    section: '7.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '矩形波导宽边纵缝阵沿轴向按 d = λ_g0/2 排布时，为何必须绕宽壁中心线左右交替偏置（+x₁, −x₂, +x₃, …）？',
    options: [
      'A. 纯粹为了防止加工时两道缝连在一起',
      'B. 既为了避开宽壁中轴线的零横向电流区，又引入额外 180° 反相以抵消波导内 λ_g0/2 传输反相，使所有缝在边射方向同相叠加',
      'C. 为了把波导内的 TE₁₀ 模转换成圆极化波',
    ],
    answer: 'B',
    misconceptionId: 'M10',
    explanation: '宽壁中轴线横向壁电流为零（不能开缝）；相邻缝距 λ_g0/2 本已反相 180°，左右交替偏置使横向电流流向再次反转，负负得正实现同相边射。',
  },
  {
    id: 'MC-20',
    section: '7.1',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '在 WR-90 波导宽边纵缝阵（中心设计频点 10 GHz）中，若相邻纵缝间距固定为 λ_g0/2，当工作频率升至 11 GHz 时主波束会如何变化？',
    options: [
      'A. 保持严格垂直波导边射（0°）不变',
      'B. 因波导波长 λ_g 缩短，相邻缝出现渐进相位差，主波束向前发生频扫偏转',
      'C. 所有缝隙同时停止辐射',
    ],
    answer: 'B',
    explanation: '波导存在强色散，f 升高使 λ_g 减小，由 sin θ_s = λ₀/λ_g − λ₀/λ_g0 > 0，主波束自动前倾（频扫斜视）。',
  },

  // §7.2 微带贴片等效双缝与传输线模型 (MC-1 ~ MC-5)
  {
    id: 'MC-1',
    section: '7.2',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '矩形微带贴片的谐振物理长度 L 大约为多少？',
    options: [
      'A. 自由空间半波长 λ₀/2',
      'B. 介质中的半波长减去两倍边缘延伸（c/(2f₀√ε_eff) − 2ΔL）',
      'C. 介质中的四分之一波长 λ_d/4',
      'D. 只由基片厚度 h 决定',
    ],
    answer: 'B',
    misconceptionId: 'M2',
    explanation: '贴片是半波谐振器，波在有效介电常数 ε_eff 的介质中缩短，且两端边缘场使电气长度向外各延伸 ΔL，因此物理长度 L = c/(2f₀√ε_eff) − 2ΔL。',
  },
  {
    id: 'MC-2',
    section: '7.2',
    lo: 'LO1',
    kind: 'mcq',
    prompt: '微带贴片的有效介电常数 ε_eff 为什么总是小于基片介电常数 εr？',
    options: [
      'A. 铜箔降低了介电常数',
      'B. 一部分电场线穿透到贴片上方的空气（εr = 1）中',
      'C. 频率越高，基片材料会发热膨胀',
    ],
    answer: 'B',
    explanation: '边缘与上方空间存在空气区域，电磁波感受到的是基片（εr）与空气（1）的加权折中，所以 1 < ε_eff < εr。',
  },
  {
    id: 'MC-3',
    section: '7.2',
    lo: 'LO1',
    kind: 'numeric',
    prompt: '同一频率（2.45 GHz）下，把基片从 PTFE（εr = 2.2，L = 40.47 mm）换成高介电板（εr = 10.2，L = 19.03 mm），贴片长度大约变为原来的几倍？',
    answer: 0.47,
    tolerance: 0.04,
    unit: '倍',
    explanation: '19.03 / 40.47 = 0.470 倍，近似等于 √(2.11 / 9.35) ≈ 0.475。',
  },
  {
    id: 'MC-4',
    section: '7.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: '矩形微带贴片在主模 TM₁₀ 下的远场辐射主要来自哪里？',
    options: [
      'A. 贴片正中央表面电流直接向正上方照射',
      'B. 两条辐射边（x = 0 与 x = L）处的边缘场（等效为两条同向磁流缝）',
      'C. 地板背面的漏电流',
    ],
    answer: 'B',
    misconceptionId: 'M1',
    explanation: '贴片下方电流与地板镜像电流在远处大部抵消；真正把能量送进空间的是两条辐射边的水平边缘场，等效为同向磁流缝。',
  },
  {
    id: 'MC-5',
    section: '7.2',
    lo: 'LO2',
    kind: 'mcq',
    prompt: 'TM₁₀ 模下，两条辐射缝（x = 0 与 x = L）上的等效面磁流方向关系是？',
    options: [
      'A. 同向（因此在法线方向 +z 同相相长）',
      'B. 反向（因此在法线方向 +z 抵消）',
      'C. 互相垂直',
    ],
    answer: 'A',
    explanation: '两端竖直电场 E_z 反号，但两壁外法线 n̂ 也相反，按 M_s = −2 n̂ × E 负负得正，两条辐射缝磁流同向。',
  },

  // §7.3 腔模理论与高次模 (MC-6, MC-7)
  {
    id: 'MC-6',
    section: '7.3',
    lo: 'LO2',
    kind: 'patch-edge-click',
    prompt: '在下方 TM₁₀ 模贴片俯视图中，点选出两条“辐射边”：',
    misconceptionId: 'M3',
    explanation: 'x = 0 与 x = L 两条长 W 的边是辐射边，磁流处处同向；y = ±W/2 是非辐射边，场虽强但前后两半磁流反向抵消。',
  },
  {
    id: 'MC-7',
    section: '7.3',
    lo: 'LO2',
    kind: 'mode-match',
    prompt: '将下方 4 张腔内 E_z 伪彩色图与 TM₁₀、TM₀₁、TM₁₁、TM₂₀ 正确配对：',
    explanation: 'TM_mn 的指数 m 是沿 x（水平）的半波数（零线数），n 是沿 y（竖直）的半波数（零线数）。',
  },

  // §7.4 (MC-8 ~ MC-13)
  {
    id: 'MC-8',
    section: '7.4',
    lo: 'LO3',
    kind: 'mcq',
    prompt: '矩形微带贴片辐射边（x₀ = 0）处的谐振输入电阻通常在什么量级？',
    options: [
      'A. 约 10–30 Ω',
      'B. 约 50 Ω，可直接接微带线',
      'C. 约 200–350 Ω（默认 FR-4 设计为 321 Ω）',
    ],
    answer: 'C',
    misconceptionId: 'M6',
    explanation: '辐射边处于电压波腹、电流波节，阻抗高达两三百欧，直接接 50 Ω 传输线会造成严重失配。',
  },
  {
    id: 'MC-9',
    section: '7.4',
    lo: 'LO3',
    kind: 'feed-drag',
    prompt: '利用 cos²(πx₀/L) 规律，把默认贴片（R_edge = 321 Ω）的馈电点拖到约 50 Ω 的匹配位置：',
    explanation: 'x₀ = (L/π) arccos√(50/321.4) = 0.371 L（10.69 mm），位于 0.35 L – 0.39 L 之间。',
  },
  {
    id: 'MC-10',
    section: '7.4',
    lo: 'LO3',
    kind: 'pair',
    prompt: '将四种贴片馈电方式与它们最核心的工程优势配对：',
    pairItems: [
      { left: '微带线内嵌馈电', right: '单层 PCB 一次蚀刻、极易加工' },
      { left: '同轴探针馈电', right: '馈电点位置任意、馈线被地板隔离' },
      { left: '邻近耦合馈电', right: '双层非接触耦合、带宽可达 10% 以上' },
      { left: '口径耦合馈电', right: '馈电网络与辐射面彻底隔离、最宜大型阵列' },
    ],
    explanation: '四种馈电方式各有工程取舍：单层低成本选内嵌，厚板/阵列多选口径或邻近耦合。',
  },
  {
    id: 'MC-11',
    section: '7.4',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '相同厚度下，2.45 GHz FR-4 贴片的 S₁₁ 带宽（2.59%）比低损耗 PTFE 贴片（1.56%）更宽，主要原因是？',
    options: [
      'A. FR-4 的辐射能力更强',
      'B. FR-4 的高介质损耗（Q_d = 50）拉低了总 Q，代价值得警惕：辐射效率跌到 43%',
      'C. FR-4 的有效介电常数更低',
    ],
    answer: 'B',
    misconceptionId: 'M8',
    explanation: '1/Q_t = 1/Q_rad + 1/Q_d + 1/Q_c。介质损耗增加了总能量出口，让 S₁₁ 变宽，但这是把能量变成热换来的。',
  },
  {
    id: 'MC-12',
    section: '7.4',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '保持频率和厚度不变，提高基片介电常数 εr 对贴片阻抗带宽的影响是？',
    options: [
      'A. 带宽变宽',
      'B. 带宽明显变窄（辐射 Q 升高）',
      'C. 带宽基本不变',
    ],
    answer: 'B',
    misconceptionId: 'M4',
    explanation: '1/Q_rad ∝ (εr−1)/εr²，高介电把电场更紧地锁在基片内，尺寸变小的代价是带宽大幅收窄。',
  },
  {
    id: 'MC-13',
    section: '7.4',
    lo: 'LO4',
    kind: 'mcq',
    prompt: '为了展宽带宽而把基片大幅加厚，会同时带来哪些副作用？',
    options: [
      'A. 没有任何副作用，越厚越好',
      'B. 探针电感线性增大、表面波增强、交叉极化恶化，且超出薄基片模型范围',
      'C. 贴片效率一定跌到 10% 以下',
    ],
    answer: 'B',
    misconceptionId: 'M5',
    explanation: '加厚是双刃剑：同轴探针 X_p ∝ h，且 h/λ₀ > 0.03 后表面波开始不可忽略。',
  },

  // §7.5 (MC-14 ~ MC-16)
  {
    id: 'MC-14',
    section: '7.5',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '不牺牲效率的前提下，展宽微带贴片带宽的两条根本物理途径是？',
    options: [
      'A. 提高介质损耗角正切 tanδ；减小贴片尺寸',
      'B. 降低辐射 Q（加厚、降 εr）；引入第二个耦合谐振器形成多谐振',
      'C. 把馈电点移到贴片边缘；减小地板面积',
    ],
    answer: 'B',
    explanation: '单谐振腔微带天线的带宽受总品质因数 Q 严格制约，只有降 Q_rad 或引入叠层/寄生/U槽等额外耦合谐振才能真正展宽。',
  },
  {
    id: 'MC-15',
    section: '7.5',
    lo: 'LO5',
    kind: 'numeric',
    prompt: 'Q = 40 的单馈微扰圆极化贴片（Δ = 1/Q），其 3 dB 轴比相对带宽大约是百分之几？',
    answer: 0.87,
    tolerance: 0.1,
    unit: '%',
    misconceptionId: 'M7',
    explanation: 'AR ≤ 3 dB 带宽 ≈ 0.347 / Q = 0.347 / 40 = 0.868%，还不到阻抗带宽（1.77%）的一半。',
  },
  {
    id: 'MC-16',
    section: '7.5',
    lo: 'LO5',
    kind: 'mcq',
    prompt: '沿贴片中线（x = L/2）加一面接地短路壁，为什么可以把半波贴片砍掉一半而不破坏主模场分布？',
    options: [
      'A. 因为中线处磁场为零',
      'B. 因为主模 TM₁₀ 的竖直电场（电压）在中线处本来就是零，加金属短路壁刚好满足边界条件',
      'C. 因为短路壁把电磁波反射成了圆极化',
    ],
    answer: 'B',
    explanation: 'E_z(L/2) = E₀ cos(π/2) = 0，插入理想电壁不改变保留半区的驻波解，长度缩为 λ_d/4。',
  },

  // §7.6 (MC-17, MC-18)
  {
    id: 'MC-17',
    section: '7.6',
    lo: 'LO6',
    kind: 'mcq',
    prompt: '在全面屏手机里，为什么天线工程师寸土必争地保卫天线的“净空区（Keep-out）”？',
    options: [
      'A. 净空区纯粹是为了散热和装螺丝',
      'B. 净空区决定了天线及其地板电流的有效电磁体积（ka），从而直接制约 Chu 极限所允许的最大带宽上限',
      'C. 净空区越大，手机介电常数越高',
    ],
    answer: 'B',
    misconceptionId: 'M9',
    explanation: '净空被金属压缩后，天线包围球电尺寸 ka 急剧缩小，Chu 极限 Q_min = 1/(ka)³ + 1/(ka) 显著上升，带宽上限骤降。',
  },
  {
    id: 'MC-18',
    section: '7.6',
    lo: 'LO6',
    kind: 'numeric',
    prompt: '单元周期 p = λ/4、相邻相位台阶 ΔΦ = 45° 的反射超表面，垂直入射（θ_i = 0°）时的反射偏转角 θ_r 是多少度？',
    answer: 30,
    tolerance: 1,
    unit: '°',
    explanation: '由广义斯涅尔定律：sin θ_r = (λ / 2π) · (π/4) / (λ/4) = 0.5 → θ_r = 30.0°。',
  },
];

export interface Ch07SrsCard {
  id: string;
  conceptId: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
}

export const CH07_SRS_CARDS: Ch07SrsCard[] = [
  { id: 'SRS-01', conceptId: 'c.tlmodel', front: '贴片传输线模型设计的四步顺序是什么？', back: '先定宽 W = (c/2f₀)√[2/(εr+1)] → 算有效介电常数 ε_eff → 算边缘延伸 ΔL → 物理长度 L = c/(2f₀√ε_eff) − 2ΔL。' },
  { id: 'SRS-02', conceptId: 'c.fringe', front: '边缘延伸 ΔL 的量级与物理含义是什么？', back: '量级约半个基片厚度（默认 1.6 mm FR-4 为 0.739 mm）；两端向外鼓出的边缘场使电气长度比物理尺寸长了 2ΔL。' },
  { id: 'SRS-03', conceptId: 'c.twoslot', front: '为什么一块贴在地板上的铜箔能向正上方辐射？', back: '两端边缘场等效为两条同向面磁流缝（负负得正），构成相距 L_e 的二元边射阵，在法线 +z 方向同相相长。' },
  { id: 'SRS-04', conceptId: 'c.radedge', front: '非辐射边为什么不辐射？是因为那里没有场吗？', back: '不是！非辐射边电场峰值一样强，但等效磁流按 cos(πx/L) 沿边变号，前后两半在主平面内自相抵消。', contrastPair: ['辐射边', '非辐射边'] },
  { id: 'SRS-05', conceptId: 'c.cavity', front: '腔模 TM_mn 的场分布与谐振频率公式？', back: 'E_z = E₀ cos(mπx/L) cos(nπy/W)；f_mn = [c / (2√εr)] √[(m/L)² + (n/W)²]（修正版用 L_e 与 ε_eff）。' },
  { id: 'SRS-06', conceptId: 'c.cos2', front: '馈电位置阻抗规律是什么？50 Ω 点大约在哪里？', back: 'R_in(x₀) = R_edge cos²(πx₀/L)；边缘约 200–350 Ω、中心为 0 Ω，50 Ω 点大约在距辐射边 0.35–0.40 L 处。' },
  { id: 'SRS-07', conceptId: 'c.qbudget', front: '如何从 Q 值预算同时读出带宽与辐射效率？', back: '1/Q_t = 1/Q_rad + 1/Q_d + 1/Q_c；VSWR ≤ 2 带宽 FBW = 1/(√2 Q_t)，辐射效率 η_rad = Q_t / Q_rad。' },
  { id: 'SRS-08', conceptId: 'c.substrate', front: '基片厚度 h↑、介电常数 εr↑、损耗角 tanδ↑ 各自带来什么效果？', back: 'h↑ → 带宽↑（代价：探针电感与表面波↑）；εr↑ → 尺寸↓（代价：带宽↓）；tanδ↑ → S₁₁ 带宽虚宽（代价：效率急剧下降）。' },
  { id: 'SRS-09', conceptId: 'c.broadband', front: '不牺牲效率展宽贴片带宽的两条根本途径？', back: '① 降低辐射 Q（加厚、降 εr）；② 引入耦合谐振器形成双峰/多谐振（叠层贴片、寄生贴片、U 形槽、E 形贴片）。' },
  { id: 'SRS-10', conceptId: 'c.cp', front: '单馈微扰圆极化的最佳频率分裂条件与 3 dB 轴比带宽？', back: '两简并模分裂 Δ = 1/Q（切角面积比 ΔS/S ≈ 1/(2Q)）；3 dB 轴比带宽仅约 0.35/Q，不到阻抗带宽一半。' },
  { id: 'SRS-11', conceptId: 'c.pifa', front: 'PIFA 的物理本质与估算公式是什么？', back: '中线短路壁把半波贴片砍成 λ/4，短路壁收窄为短路脚即成 PIFA：L₁ + L₂ − W_s ≈ λ/4（±15% 经验式），高度依赖地板与净空区。' },
  { id: 'SRS-12', conceptId: 'c.metasurface', front: '反射超表面的广义斯涅尔定律及其阵列等价性？', back: 'sin θ_r − sin θ_i = (λ / 2π) · (dΦ/dx)；物理上完全等价于间距 p、相移 ΔΦ 的相控阵波束扫描。' },
  { id: 'SRS-13', conceptId: 'c.slot', front: '微带贴片与波导缝隙天线的物理联系及巴比涅互补阻抗公式？', back: '微带贴片等效为两条同相辐射缝，金属缝隙天线则是独立单缝/缝隙阵；半波单缝与半波振子满足 Z_slot·Z_d = η₀²/4 ≈ 485 Ω，波导宽边纵缝通过交替偏置 ±x_n 补偿 λ_g/2 反相并由 g_n ∝ sin²(πx_n/a) 实现低副瓣加权。', contrastPair: ['微带等效双缝', '波导独立纵缝'] },
];

export interface Ch07KgNode {
  id: string;
  label: string;
  type: 'external' | 'concept' | 'method' | 'theorem' | 'engineering' | 'frontier' | 'application';
  lane: 'radiate' | 'tune' | 'tradeoff';
  x: number;
  y: number;
  section?: string;
  sandbox?: string;
  ref?: string;
}

export interface Ch07KgEdge {
  from: string;
  to: string;
  type: 'prereq' | 'derives' | 'explains' | 'applies' | 'tradeoff' | 'analogy' | 'forward';
  note?: string;
}

export const CH07_KG_NODES: Ch07KgNode[] = [
  // External prereqs (top row)
  { id: 'ext.msline', label: '微带线与 ε_eff', type: 'external', lane: 'radiate', x: 110, y: 36, ref: '先修' },
  { id: 'ext.ch05.af2', label: '↩ 5.1 二元阵', type: 'external', lane: 'radiate', x: 265, y: 36, ref: 'Ch05' },
  { id: 'ext.ch06.equiv', label: '↩ 6.1 等效面磁流', type: 'external', lane: 'radiate', x: 405, y: 36, ref: 'Ch06' },
  { id: 'ext.ch03.q', label: '↩ 3.4 Q与效率', type: 'external', lane: 'tune', x: 560, y: 36, ref: 'Ch03' },
  { id: 'ext.ch03.pol', label: '↩ 3.3 圆极化轴比', type: 'external', lane: 'tradeoff', x: 745, y: 36, ref: 'Ch03' },
  { id: 'ext.ch04.chu', label: '↩ 4.6 Chu 极限', type: 'external', lane: 'tradeoff', x: 900, y: 36, ref: 'Ch04' },

  // Lane 1: Radiate (left x: 100..360) — Magnetic current: Slot first -> Microstrip Dual-Slot -> Cavity
  { id: 'c.slot', label: '磁流元单缝与波导阵 D1', type: 'engineering', lane: 'radiate', x: 135, y: 120, section: '7.1', sandbox: 'S8' },
  { id: 'c.tlmodel', label: '传输线模型 D2', type: 'method', lane: 'radiate', x: 350, y: 120, section: '7.2', sandbox: 'S1' },
  { id: 'c.fringe', label: '边缘场与 ΔL', type: 'concept', lane: 'radiate', x: 135, y: 205, section: '7.2' },
  { id: 'c.twoslot', label: '双辐射缝模型 D3', type: 'concept', lane: 'radiate', x: 260, y: 270, section: '7.2', sandbox: 'S2' },
  { id: 'c.cavity', label: '腔模 TM_mn D4', type: 'theorem', lane: 'radiate', x: 350, y: 205, section: '7.3', sandbox: 'S2' },
  { id: 'c.radedge', label: '辐射边 / 非辐射边', type: 'concept', lane: 'radiate', x: 365, y: 285, section: '7.3' },
  { id: 'c.redge', label: '缝电导与 R_edge', type: 'theorem', lane: 'radiate', x: 185, y: 365, section: '7.2' },
  { id: 'c.patchpattern', label: '贴片方向图与 D', type: 'concept', lane: 'radiate', x: 355, y: 365, section: '7.2/7.3', sandbox: 'S2' },

  // Lane 2: Tune (center x: 480..650)
  { id: 'c.cos2', label: '馈电 cos² 规律 D5', type: 'theorem', lane: 'tune', x: 520, y: 185, section: '7.4', sandbox: 'S3' },
  { id: 'c.feeds', label: '四种馈电方式', type: 'engineering', lane: 'tune', x: 520, y: 105, section: '7.4', sandbox: 'S3' },
  { id: 'c.resonator', label: '谐振器电路与 S₁₁', type: 'method', lane: 'tune', x: 545, y: 275, section: '7.4', sandbox: 'S3' },
  { id: 'c.qbudget', label: 'Q 值预算 D6', type: 'theorem', lane: 'tune', x: 580, y: 365, section: '7.4', sandbox: 'S4' },
  { id: 'c.substrate', label: '板材/厚度权衡', type: 'engineering', lane: 'tune', x: 505, y: 445, section: '7.4', sandbox: 'S4' },
  { id: 'c.surfwave', label: '表面波与 TE₁', type: 'concept', lane: 'tune', x: 640, y: 445, section: '7.4' },

  // Lane 3: Tradeoff (right x: 730..960)
  { id: 'c.broadband', label: '宽带化：多谐振', type: 'method', lane: 'tradeoff', x: 750, y: 245, section: '7.5', sandbox: 'S6' },
  { id: 'c.cp', label: '圆极化：简并模 D7', type: 'method', lane: 'tradeoff', x: 755, y: 145, section: '7.5', sandbox: 'S5' },
  { id: 'c.mini', label: '小型化：εr/短路 D8', type: 'method', lane: 'tradeoff', x: 905, y: 145, section: '7.5' },
  { id: 'c.pifa', label: 'PIFA 与净空区', type: 'engineering', lane: 'tradeoff', x: 910, y: 255, section: '7.6', sandbox: 'S7' },
  { id: 'c.aip', label: '封装天线 AiP', type: 'engineering', lane: 'tradeoff', x: 785, y: 355, section: '7.6', sandbox: 'S7' },
  { id: 'c.metasurface', label: '超表面与广义 Snell', type: 'frontier', lane: 'tradeoff', x: 915, y: 355, section: '7.6', sandbox: 'S7' },

  // Forward links (bottom row)
  { id: 'fwd.ch05.elem', label: '▶ 5.x 阵元 cos^q', type: 'application', lane: 'radiate', x: 260, y: 515, ref: 'Ch05' },
  { id: 'fwd.ch08.cem', label: '▶ 8.3 全波仿真', type: 'application', lane: 'tune', x: 520, y: 515, ref: 'Ch08' },
  { id: 'fwd.ch08.mimo', label: '▶ 8.1 终端 MIMO', type: 'application', lane: 'tradeoff', x: 755, y: 515, ref: 'Ch08' },
  { id: 'fwd.ch12.ris', label: '▶ 12.5 RIS 智能表面', type: 'application', lane: 'tradeoff', x: 915, y: 515, ref: 'Ch12' },
];

export const CH07_KG_EDGES: Ch07KgEdge[] = [
  { from: 'ext.msline', to: 'c.tlmodel', type: 'prereq' },
  { from: 'c.tlmodel', to: 'c.fringe', type: 'derives' },
  { from: 'c.fringe', to: 'c.twoslot', type: 'explains' },
  { from: 'ext.ch05.af2', to: 'c.twoslot', type: 'prereq' },
  { from: 'c.twoslot', to: 'c.redge', type: 'derives' },
  { from: 'ext.ch06.equiv', to: 'c.cavity', type: 'prereq' },
  { from: 'c.tlmodel', to: 'c.cavity', type: 'derives' },
  { from: 'c.cavity', to: 'c.radedge', type: 'derives' },
  { from: 'c.radedge', to: 'c.patchpattern', type: 'derives' },
  { from: 'c.twoslot', to: 'c.patchpattern', type: 'derives' },
  { from: 'ext.ch06.equiv', to: 'c.slot', type: 'prereq' },
  { from: 'c.slot', to: 'c.twoslot', type: 'analogy', note: '单缝磁流元 → 贴片等效双缝' },
  { from: 'c.redge', to: 'c.cos2', type: 'derives' },
  { from: 'c.cavity', to: 'c.cos2', type: 'explains' },
  { from: 'c.cos2', to: 'c.resonator', type: 'derives' },
  { from: 'c.cos2', to: 'c.feeds', type: 'applies' },
  { from: 'ext.ch03.q', to: 'c.qbudget', type: 'prereq' },
  { from: 'c.resonator', to: 'c.qbudget', type: 'derives' },
  { from: 'c.qbudget', to: 'c.substrate', type: 'derives' },
  { from: 'c.substrate', to: 'c.surfwave', type: 'explains' },
  { from: 'c.qbudget', to: 'c.broadband', type: 'tradeoff' },
  { from: 'c.resonator', to: 'c.broadband', type: 'derives' },
  { from: 'c.cavity', to: 'c.cp', type: 'derives' },
  { from: 'ext.ch03.pol', to: 'c.cp', type: 'prereq' },
  { from: 'c.qbudget', to: 'c.cp', type: 'tradeoff' },
  { from: 'c.tlmodel', to: 'c.mini', type: 'derives' },
  { from: 'ext.ch04.chu', to: 'c.mini', type: 'tradeoff' },
  { from: 'c.mini', to: 'c.pifa', type: 'derives' },
  { from: 'c.patchpattern', to: 'c.aip', type: 'applies' },
  { from: 'c.broadband', to: 'c.aip', type: 'applies' },
  { from: 'c.cavity', to: 'c.metasurface', type: 'explains' },
  { from: 'c.patchpattern', to: 'fwd.ch05.elem', type: 'forward' },
  { from: 'c.cavity', to: 'fwd.ch08.cem', type: 'forward' },
  { from: 'c.pifa', to: 'fwd.ch08.mimo', type: 'forward' },
  { from: 'c.metasurface', to: 'fwd.ch12.ris', type: 'forward' },
];

export interface WorkshopCaseSpec {
  id: 'W1' | 'W2' | 'W3';
  title: string;
  subtitle: string;
  fLowGhz: number;
  fHighGhz: number;
  f0Ghz: number;
  reqFbwPct: number;
  pol: 'LP' | 'RHCP';
  maxAreaMm: number;
  defaultSubId: string;
  defaultHMm: number;
  defaultEpsR: number;
  defaultTand: number;
  brief: string;
  referenceConclusion: string;
}

export const CH07_WORKSHOP_CASES: WorkshopCaseSpec[] = [
  {
    id: 'W1',
    title: 'W1 · 2.4 GHz Wi-Fi / 蓝牙低成本模块',
    subtitle: '2400–2483.5 MHz (3.42%) · FR-4 · 40×40 mm 板块',
    fLowGhz: 2.4,
    fHighGhz: 2.4835,
    f0Ghz: 2.44175,
    reqFbwPct: 3.42,
    pol: 'LP',
    maxAreaMm: 40,
    defaultSubId: 'fr4',
    defaultHMm: 1.6,
    defaultEpsR: 4.4,
    defaultTand: 0.02,
    brief: '2400–2483.5 MHz（相对带宽 3.42%），线极化，模块板可用面积 40×40 mm，成本敏感优先考虑 FR-4。',
    referenceConclusion: '1.6 mm FR-4 带宽 2.59% 不达标且效率仅 43%；加厚到 3.2 mm 带宽达 3.74%、效率 61%，但探针电抗升至 27 Ω 且须应对 FR-4 εr ±0.2 带来的 ±2.2%（±54 MHz）频偏；若换低损耗板则需耦合寄生贴片展宽，或改用 PIFA/IFA。',
  },
  {
    id: 'W2',
    title: 'W2 · GNSS L1 圆极化陶瓷贴片',
    subtitle: '1575.42 MHz · RHCP · εr=20 陶瓷 · h=4 mm',
    fLowGhz: 1.5744,
    fHighGhz: 1.5764,
    f0Ghz: 1.57542,
    reqFbwPct: 0.13,
    pol: 'RHCP',
    maxAreaMm: 30,
    defaultSubId: 'ceramic20',
    defaultHMm: 4.0,
    defaultEpsR: 20.0,
    defaultTand: 0.001,
    brief: '1575.42 MHz，右旋圆极化（RHCP），C/A 码带宽 2.046 MHz（0.13%）起，最好覆盖 ±10 MHz；陶瓷基片 εr = 20，h = 4 mm。',
    referenceConclusion: '传输线尺寸 29.36 × 20.34 mm（工程常用 25×25 mm 方片切角）。Q_t ≈ 110，阻抗带宽 0.64%（10.1 MHz）；单馈切角需 Δ = 0.91%（ΔS/S = 0.45%），3 dB 轴比带宽仅 0.32%（5.0 MHz）——轴比带宽是首要瓶颈，够 C/A 码但不够 ±10 MHz。',
  },
  {
    id: 'W3',
    title: 'W3 · 28 GHz 5G 封装天线 4×4 阵',
    subtitle: 'n257: 26.5–29.5 GHz (10.71%) · 封装基板 εr=3.0 · 扫描 ±60°',
    fLowGhz: 26.5,
    fHighGhz: 29.5,
    f0Ghz: 28.0,
    reqFbwPct: 10.71,
    pol: 'LP',
    maxAreaMm: 22,
    defaultSubId: 'aip30',
    defaultHMm: 0.127,
    defaultEpsR: 3.0,
    defaultTand: 0.0015,
    brief: '5G n257（26.5–29.5 GHz，相对带宽 10.71%），封装基板 εr = 3.0，4×4 平面阵列并支持 ±60° 波束扫描。',
    referenceConclusion: '0.127 mm 单层带宽仅 1.56%；加厚至 0.5 mm 达 5.40%（h/λ₀ = 0.047 逼近模型边界），仍需叠层双谐振（约 2.7× 展宽）方能覆盖 10.71%。4×4 口径 21.4 mm 见方，上限 17.01 dBi，60° 扫描损失 3.61 dB，须警惕厚基板 TM₀ 表面波引起的扫描盲点。',
  },
];
