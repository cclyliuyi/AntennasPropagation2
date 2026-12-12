export type SceneKind =
  // Chapter 1
  | 'wire-wavelength'
  | 'v-dipole-angle'
  | 'accel-charge-kink'
  | 'pec-standing-wave'
  | 'near-far-shells'
  | 'port-reflection'
  | 'wire-housing-fit'
  | 'surface-roughness'
  // Chapter 2
  | 'retarded-wave'
  | 'far-field-chamber'
  | 'small-loop'
  | 'eh-phase-poynting'
  // Chapter 3
  | 'pattern-beamwidth'
  | 'efficiency-power-split'
  | 'polarization-dipole'
  | 'txline-vswr'
  | 'effective-aperture'
  | 'spherical-spreading'
  | 'link-margin-range'
  // Chapter 4
  | 'dipole-standing-wave'
  | 'ground-image-dipole'
  | 'folded-dipole'
  | 'yagi-parasitic'
  | 'helix-unroll'
  | 'log-periodic-array'
  | 'chu-sphere'
  // Chapter 5
  | 'two-wave-phasor'
  | 'pattern-multiply'
  | 'phased-array-wavefront'
  | 'visible-region-line'
  | 'scan-broadening'
  | 'grating-lobe-spacing'
  | 'n-element-array'
  | 'taper-weights'
  | 'uv-visible-disk'
  | 'phase-quantizer'
  | 'null-imbalance'
  | 'beam-squint'
  | 'spatial-sampling'
  // Chapter 6
  | 'equivalence-surface'
  | 'aperture-sinc'
  | 'horn-phase-error'
  | 'parabolic-dish'
  | 'dish-blockage'
  | 'rayleigh-resolution'
  // Chapter 7
  | 'babinet-slot'
  | 'patch-dielectric'
  | 'patch-cavity-mode'
  | 'patch-inset-feed'
  | 'cp-axial-ratio'
  | 'ifa-handset'
  | 'patch-tolerance'
  // Chapter 8
  | 'mimo-correlation'
  | 'noise-averaging'
  | 'fdtd-yee-grid'
  | 'nearfield-scanner'
  | 'regularization-filter'
  | 'gain-substitution'
  | 'vna-cable-loss'
  | 'rss-uncertainty'
  // Chapter 9
  | 'two-path-delay'
  | 'radio-horizon'
  | 'fresnel-ridge'
  | 'two-ray-ground'
  | 'ground-medium'
  // Chapter 10
  | 'atmo-refraction'
  | 'gas-absorption'
  | 'rain-attenuation'
  | 'availability-calendar'
  | 'sat-slant-range'
  | 'rain-noise-temp'
  | 'rain-snr-budget'
  // Chapter 11
  | 'chapman-layer'
  | 'plasma-oscillation'
  | 'iono-skywave'
  | 'faraday-rotation'
  | 'gnss-tec-delay'
  | 'scintillation-screen'
  // Chapter 12
  | 'urban-pathloss'
  | 'rayleigh-fade'
  | 'multipath-notches'
  | 'doppler-mobile'
  | 'shannon-capacity'
  | 'ris-phase-error'
  | 'thermal-noise-bw';

export interface LessonSceneSpec {
  id: string;
  chapter: number;
  kind: SceneKind;
  device: string;
  sceneHint: string;
  variant?: string;
}

const specs: LessonSceneSpec[] = [
  // ==================== Chapter 1 ====================
  {
    id: '1.1',
    chapter: 1,
    kind: 'wire-wavelength',
    device: '15 cm 金属导线与波长刻度尺',
    sceneHint: '频率越高波长越短，同一根 15 cm 导线跨越的波长周期数 L/λ 随之增加',
    variant: 'fixed15cm',
  },
  {
    id: '1.2',
    chapter: 1,
    kind: 'v-dipole-angle',
    device: '双线张开为 V 形对称振子',
    sceneHint: '两臂张角 γ 越大，横向抵消电流越少、同相竖直辐射分量越强',
  },
  {
    id: '1.3',
    chapter: 1,
    kind: 'accel-charge-kink',
    device: '简谐加速电荷与 Kink 横向电力线',
    sceneHint: '电荷沿振子轴加速振荡，视线夹角 θ 的横向投影 a·sinθ 决定远场辐射强弱',
  },
  {
    id: '1.4',
    chapter: 1,
    kind: 'pec-standing-wave',
    device: '平面波正入射理想导体板驻波场',
    sceneHint: '反射波使板面电场恒为零、磁场叠加为两倍波腹，沿离板距离形成交错驻波',
  },
  {
    id: '1.5',
    chapter: 1,
    kind: 'near-far-shells',
    device: '赫兹偶极子近区感应场与远区辐射场',
    sceneHint: '随着离开源的距离 r/λ 增大，1/r² 感应项迅速衰减并让位于 1/r 横向辐射场',
    variant: 'induction',
  },
  {
    id: '1.6',
    chapter: 1,
    kind: 'port-reflection',
    device: '馈电端口入射功率与反射回波分配',
    sceneHint: '端口反射系数 |Γ| 决定回流功率占比 |Γ|²，剩余部分进入天线成为接受功率 Pa',
  },
  {
    id: '1.7',
    chapter: 1,
    kind: 'wire-housing-fit',
    device: '10 cm 机壳空间与 λ/4 直线单极子',
    sceneHint: '随着工作频率升高，四分之一波长导线长度 c/(4f) 缩短并逐渐装入有限机壳',
  },
  {
    id: '1.8',
    chapter: 1,
    kind: 'surface-roughness',
    device: '太赫兹金属表面 20 μm 凹凸与往返路差',
    sceneHint: '频率推高使波长缩至亚毫米级，微米级起伏造成的 2h 往返相位误差急剧放大',
    variant: 'step20um',
  },

  // ==================== Chapter 2 ====================
  {
    id: '2.1',
    chapter: 2,
    kind: 'retarded-wave',
    device: '时变电流源与推迟势球面波前',
    sceneHint: '场点在 t 时刻收到的电磁场由源在更早时刻 t − R/c 的电流状态决定',
  },
  {
    id: '2.2',
    chapter: 2,
    kind: 'near-far-shells',
    device: '基本电偶极子静电项 (1/r³) 与辐射项 (1/r)',
    sceneHint: '越靠近电流元，1/r³ 准静电场比 1/r 辐射场按 (kr)⁻² 更快占据主导',
    variant: 'electrostatic',
  },
  {
    id: '2.3',
    chapter: 2,
    kind: 'far-field-chamber',
    device: '口径尺寸 D 与远场平面波相位判据',
    sceneHint: '为使口径边缘与中心波程差不超过 λ/16，暗室远场距离需满足 RF = 2D²/λ',
    variant: 'growD',
  },
  {
    id: '2.4',
    chapter: 2,
    kind: 'small-loop',
    device: '电小单匝圆环天线与等效磁偶极矩',
    sceneHint: '保持环电流不变时，磁矩 m = I·A 正比于环面积，远场辐射功率按 A² 增长',
  },
  {
    id: '2.5',
    chapter: 2,
    kind: 'eh-phase-poynting',
    device: '正交电场 E 与磁场 H 的时间相位差与坡印廷能流',
    sceneHint: 'E 与 H 同相时单向净辐射能流最大，正交 90° 时能量仅在近区往返震荡',
  },
  {
    id: '2.6',
    chapter: 2,
    kind: 'far-field-chamber',
    device: '6 m 微波暗室与最大可测口径上限',
    sceneHint: '暗室测距固定为 6 m 时，频率越高波长越短，允许测量的最大天线口径越小',
    variant: 'fixed6m',
  },

  // ==================== Chapter 3 ====================
  {
    id: '3.1',
    chapter: 3,
    kind: 'pattern-beamwidth',
    device: '方向图主瓣功率分贝刻度与相对场幅',
    sceneHint: '功率下降 3 dB 对应半功率点，此时电场幅度降至峰值的 1/√2 ≈ 70.7%',
  },
  {
    id: '3.2',
    chapter: 3,
    kind: 'efficiency-power-split',
    device: '端口输入功率在欧姆损耗与定向辐射间的分配',
    sceneHint: '方向性 D 仅取决于波束形状，而增益 G = ηD 还需扣除导体与介质热损耗',
  },
  {
    id: '3.3',
    chapter: 3,
    kind: 'polarization-dipole',
    device: '迎面椭圆极化来波与可旋转半波接收偶极子',
    sceneHint: '旋转线极化接收振子夹角 ψ 时，长短轴正交投影平方和决定输出功率',
  },
  {
    id: '3.4',
    chapter: 3,
    kind: 'txline-vswr',
    device: '馈电传输线驻波包络与电压驻波比 (VSWR)',
    sceneHint: '入射波与反射波沿馈线干涉形成波腹 Vmax 与波谷 Vmin，比值 S = (1+|Γ|)/(1−|Γ|)',
  },
  {
    id: '3.5',
    chapter: 3,
    kind: 'effective-aperture',
    device: '等增益接收天线的电磁能流有效截获面积 Ae',
    sceneHint: '相同增益下有效面积 Ae = Gλ²/(4π) 随频率升高按 1/f² 缩小',
  },
  {
    id: '3.6',
    chapter: 3,
    kind: 'spherical-spreading',
    device: '自由空间球面波前扩散与 1/R² 功率衰减',
    sceneHint: '发射功率均匀铺展在 4πR² 球面上，距离每翻倍接收功率下降 6 dB',
  },
  {
    id: '3.7',
    chapter: 3,
    kind: 'link-margin-range',
    device: '接收链路余量 M 与自由空间作用距离换算',
    sceneHint: '每增加 6 dB 可用余量，可将自由空间通信距离提升至原来的两倍',
  },

  // ==================== Chapter 4 ====================
  {
    id: '4.1',
    chapter: 4,
    kind: 'dipole-standing-wave',
    device: '半波对称铜振子沿臂正弦电流与 E 面方向图',
    sceneHint: '对称两臂电流沿轴向无横向投影形成严格零点，侧向 90° 同相叠加最强',
  },
  {
    id: '4.2',
    chapter: 4,
    kind: 'ground-image-dipole',
    device: '理想导电地面上方水平振子与反向镜像源',
    sceneHint: '实源与地下反向镜像相距 2h，在仰角 α 方向产生路差 2h·sinα 的干涉波瓣',
  },
  {
    id: '4.3',
    chapter: 4,
    kind: 'folded-dipole',
    device: '双线闭合折合振子电流分流与阻抗四倍变换',
    sceneHint: '两根等径导体平分辐射电流，馈电电流减半而辐射功率不变，使输入电阻升至 4Rd',
  },
  {
    id: '4.4',
    chapter: 4,
    kind: 'yagi-parasitic',
    device: 'λ/4 间距有源振子与无源寄生振子干涉',
    sceneHint: '无源振子感应电流的相位 δ 与空间路程相位共同决定前向增强或后向抵消',
  },
  {
    id: '4.5',
    chapter: 4,
    kind: 'helix-unroll',
    device: '圆柱螺旋天线单圈展开直角三角形几何',
    sceneHint: '将圆柱侧面展开为平面，周长 C 与螺距 S 为直角边，单圈导线长度为斜边 √(C²+S²)',
  },
  {
    id: '4.6',
    chapter: 4,
    kind: 'log-periodic-array',
    device: '对数周期偶极子阵 (LPDA) 几何等比缩放结构',
    sceneHint: '相邻振子按比例因子 τ = 0.85 递增，不同频段由对应半波长的有效区接力辐射',
  },
  {
    id: '4.7',
    chapter: 4,
    kind: 'chu-sphere',
    device: '电小天线包围球 (Chu 球) 与近场储能限制',
    sceneHint: '天线电尺寸 ka 越小，球内储存的无功近场能量越占主导，最低品质因数 Q 急剧攀升',
  },
  {
    id: '4.8',
    chapter: 4,
    kind: 'wire-wavelength',
    device: '对称直振子全长 L 与半波谐振频率估算',
    sceneHint: '令直导线总长近似等于半个自由空间波长 λ/2，可快速估算初始谐振频率 f = c/(2L)',
    variant: 'halfwave',
  },

  // ==================== Chapter 5 ====================
  {
    id: '5.1',
    chapter: 5,
    kind: 'two-wave-phasor',
    device: '两路等幅同频波的相量叠加与相干功率',
    sceneHint: '两路波同相时功率叠加至 100%，相位差达 180° 时矢量完全相消为零',
  },
  {
    id: '5.2',
    chapter: 5,
    kind: 'pattern-multiply',
    device: '方向图乘积定理：单元方向图包络 × 阵因子',
    sceneHint: '阵因子扫描波束指向 θ 时，实际合成增益仍受单元方向图 cosθ 包络压低',
  },
  {
    id: '5.3',
    chapter: 5,
    kind: 'phased-array-wavefront',
    device: '8 元均匀直线阵相量多边形合成与阵因子',
    sceneHint: '相邻阵元递增相位 ψ 使 8 个单位相量依次偏转，首尾闭合时即出现严格零点',
  },
  {
    id: '5.4',
    chapter: 5,
    kind: 'visible-region-line',
    device: '阵列空间倾角 θ 到相位轴 ψ 的可见区映射',
    sceneHint: '真实空间角度 θ ∈ [−90°, +90°] 在 ψ 轴上截取有限窗口，决定可见波瓣数量',
  },
  {
    id: '5.5',
    chapter: 5,
    kind: 'scan-broadening',
    device: '相控阵大角度扫描时的等效投影口径收缩',
    sceneHint: '波束偏离法向扫描角 θ 时，沿波束视线看到的口径缩为 L·cosθ，主瓣按 1/cosθ 展宽',
  },
  {
    id: '5.6',
    chapter: 5,
    kind: 'grating-lobe-spacing',
    device: '扫描角 θm 约束下的无栅瓣临界阵元间距',
    sceneHint: '扫描范围越大，为防止栅瓣落入另一侧可见区，阵元间距 dc/λ 必须排得越密',
  },
  {
    id: '5.7',
    chapter: 5,
    kind: 'n-element-array',
    device: '半波间距 N 元均匀同相线阵与方向性增长',
    sceneHint: '阵元数 N 每翻一倍，主瓣能量进一步集中，理想方向性提升 3 dB',
  },
  {
    id: '5.8',
    chapter: 5,
    kind: 'taper-weights',
    device: '4 元阵幅值锥削加权 (a, 1, 1, a) 与口径效率',
    sceneHint: '压低边缘阵元激励幅比 a 可抑制副瓣，但会牺牲一部分同相合成的加权效率',
  },
  {
    id: '5.9',
    chapter: 5,
    kind: 'uv-visible-disk',
    device: '平面阵方向余弦 (u, v) 空间中的可见单位圆盘',
    sceneHint: '真实辐射方向满足 u² + v² ≤ 1，圆盘之外对应不向远场传播的消逝波谱',
  },
  {
    id: '5.10',
    chapter: 5,
    kind: 'phase-quantizer',
    device: 'b 位数字移相器的离散相位扇区与量化误差',
    sceneHint: '移相器每增加 1 位，圆周离散状态翻倍，最坏相位舍入误差减半为 180°/2^b',
  },
  {
    id: '5.11',
    chapter: 5,
    kind: 'null-imbalance',
    device: '反相抵消支路的幅度失衡与零点抬升',
    sceneHint: '原本应完全抵消的 +1 与 −a 两支相量出现幅度偏差时，残留差值按误差平方抬高零深',
  },
  {
    id: '5.12',
    chapter: 5,
    kind: 'beam-squint',
    device: '固定移相器相控阵的跨频波束斜视 (Beam Squint)',
    sceneHint: '移相量按中心频点 10 GHz 固定，工作频率偏移导致波束指向角 θ 随 f0/f 漂移',
  },
  {
    id: '5.13',
    chapter: 5,
    kind: 'spatial-sampling',
    device: '阵列空间采样间距 d/λ 与方向余弦频谱周期',
    sceneHint: '阵元位置相当于空间离散采样，方向余弦域中的阵因子周期 Δu = λ/d 与间距成反比',
  },

  // ==================== Chapter 6 ====================
  {
    id: '6.1',
    chapter: 6,
    kind: 'equivalence-surface',
    device: '惠更斯闭合等效面与切向等效面电流 Js',
    sceneHint: '闭合面将内部复杂源等效为面流 Js = n̂ × H，只有切向磁场分量贡献电面流',
  },
  {
    id: '6.2',
    chapter: 6,
    kind: 'aperture-sinc',
    device: '均匀线口径连续波前截取与 sinc 方向图',
    sceneHint: '口径两端路差 Δ/λ 为非零整数时，沿口径线性递增的微元相量首尾闭合抵消为零',
  },
  {
    id: '6.3',
    chapter: 6,
    kind: 'horn-phase-error',
    device: '角锥喇叭口面宽度 w 与球面波前边缘相位滞后',
    sceneHint: '喇叭张口越宽，口沿比口心多走的路程越大，边缘二次相位误差显著加剧',
  },
  {
    id: '6.4',
    chapter: 6,
    kind: 'parabolic-dish',
    device: '十波长抛物面反射天线与口径效率 ηa',
    sceneHint: '焦点馈源照亮抛物面形成等相平面口径，照射不均与溢出损耗汇入效率 ηa 决定增益',
  },
  {
    id: '6.5',
    chapter: 6,
    kind: 'dish-blockage',
    device: '卡塞格伦副反射面中心口径遮挡 (b/D)',
    sceneHint: '中心副面遮挡掉直径比平方 (b/D)² 的有效面积，轴向同相场幅缩水后功率再平方衰减',
  },
  {
    id: '6.6',
    chapter: 6,
    kind: 'surface-roughness',
    device: '反射面随机均方根面形误差 σ 与 Ruze 效率',
    sceneHint: '当面形起伏 σ 接近波长的数十分之一时，反射波前失相干导致增益按指数急剧下跌',
    variant: 'ruze10mm',
  },
  {
    id: '6.7',
    chapter: 6,
    kind: 'rayleigh-resolution',
    device: '圆形口径望远镜对双射电源的瑞利角分辨',
    sceneHint: '口径 D 越大，艾里斑首零点角 θ1 ≈ 1.22λ/D 越窄，越能清晰分辨相邻目标',
  },

  // ==================== Chapter 7 ====================
  {
    id: '7.1',
    chapter: 7,
    kind: 'babinet-slot',
    device: '理想导体屏缝隙天线与互补金属带振子 (巴比涅原理)',
    sceneHint: '缝隙与互补振子满足阻抗乘积定值 Zs·Zd = η0²/4，低阻振子对应高阻缝隙',
  },
  {
    id: '7.2',
    chapter: 7,
    kind: 'patch-dielectric',
    device: '介质基板有效介电常数 εe 对微带贴片的缩尺效应',
    sceneHint: '高介电常数基板减慢导波相速，使 2.4 GHz 主模半波贴片长度按 1/√εe 显著缩短',
  },
  {
    id: '7.3',
    chapter: 7,
    kind: 'patch-cavity-mode',
    device: '矩形微带贴片谐振腔 TM10 主模纵向电场驻波',
    sceneHint: '沿贴片长度方向形成半波余弦驻波，两端边缘电场最强且反相，中心为严格零节点',
  },
  {
    id: '7.4',
    chapter: 7,
    kind: 'patch-inset-feed',
    device: '微带贴片嵌入式内移馈电点 y/L 与输入电阻匹配',
    sceneHint: '馈点从高阻边缘向中心电场节点内移时，谐振输入电阻按 cos²(πy/L) 平滑降至 50 Ω',
  },
  {
    id: '7.5',
    chapter: 7,
    kind: 'cp-axial-ratio',
    device: '贴片双正交简并模相位差 δ 与圆极化轴比 (AR)',
    sceneHint: '等幅正交两模相位差严格为 90° 时合成理想圆极化 (AR = 0 dB)，偏离则退化为椭圆',
  },
  {
    id: '7.6',
    chapter: 7,
    kind: 'ifa-handset',
    device: '手机边框倒 F 天线 (IFA) 短路销与四分之一导波谐振',
    sceneHint: '一端接地短路 (V=0)、另一端开路 (V=max)，仅需 λg/4 长度即可实现紧凑谐振',
  },
  {
    id: '7.7',
    chapter: 7,
    kind: 'patch-tolerance',
    device: '微带铜片刻蚀公差 ΔL 引起的谐振频点漂移',
    sceneHint: '贴片有效长度刻长会使谐振频率下移、刻短则上移，高 Q 窄带贴片对毫米级公差极为敏感',
  },

  // ==================== Chapter 8 ====================
  {
    id: '8.1',
    chapter: 8,
    kind: 'mimo-correlation',
    device: '双天线 MIMO 信道相关矩阵与强/弱特征模态',
    sceneHint: '两支路相关性 |ρ| 越高，信道椭圆越扁平，弱特征模态 λmin = 1 − |ρ| 迅速塌陷',
  },
  {
    id: '8.2',
    chapter: 8,
    kind: 'noise-averaging',
    device: '双支路等权合并接收与相关噪声抑制',
    sceneHint: '两路噪声独立 (ρ=0) 时平均可使噪声方差减半；若高度正相关则平均失去降噪效果',
  },
  {
    id: '8.3',
    chapter: 8,
    kind: 'fdtd-yee-grid',
    device: '三维 FDTD 电磁仿真 Yee 元胞网格与 CFL 时间步',
    sceneHint: '三轴网格同时加密 n 倍时，单元数增至 n³ 且时间步缩为 1/n，总计算量激增至 n⁴ 倍',
  },
  {
    id: '8.4',
    chapter: 8,
    kind: 'nearfield-scanner',
    device: '平面近场扫描探头采样步距 Δx 与空间角谱防混叠',
    sceneHint: '待测天线覆盖的最大辐射角 θm 越大，近场扫描步距 Δx/λ 必须越密以防角谱混叠',
  },
  {
    id: '8.5',
    chapter: 8,
    kind: 'regularization-filter',
    device: '病态反演问题的 Tikhonov 正则化奇异值滤波',
    sceneHint: '无正则化时小奇异值 s 会将观测噪声放大 1/s 倍，引入参数 α 可压制噪声发散',
  },
  {
    id: '8.6',
    chapter: 8,
    kind: 'gain-substitution',
    device: '暗室增益比较法：标准增益喇叭与待测天线同位替换',
    sceneHint: '在同一测点依次测得标准喇叭与待测天线接收功率，共同路径因子相消直接读出增益差',
  },
  {
    id: '8.7',
    chapter: 8,
    kind: 'vna-cable-loss',
    device: '矢量网络分析仪 (VNA) 测试电缆双程损耗对回波损耗的掩盖',
    sceneHint: '反射波沿未校准电缆往返衰减 2L dB，使仪表显示的端口回波损耗虚高',
  },
  {
    id: '8.8',
    chapter: 8,
    kind: 'rss-uncertainty',
    device: '天线测量独立误差项的方和根 (RSS) 不确定度合成',
    sceneHint: '两项独立标准不确定度正交合成 uc = √(u1² + u2²)，决定微小增益差是否具有统计显著性',
  },

  // ==================== Chapter 9 ====================
  {
    id: '9.1',
    chapter: 9,
    kind: 'two-path-delay',
    device: '直达路径 R1 与绕行路径 R2 的电波到达时差',
    sceneHint: '额外路程 ΔR 以光速传播形成相对时延 Δt = ΔR/c，决定双径到达先后',
  },
  {
    id: '9.2',
    chapter: 9,
    kind: 'radio-horizon',
    device: '4/3 等效地球曲率与铁塔无线电几何视距',
    sceneHint: '天线架高 h 增至四倍时，沿等效地球切线的单端视距仅增加至原来的两倍',
  },
  {
    id: '9.3',
    chapter: 9,
    kind: 'fresnel-ridge',
    device: '10 km 视距链路第一菲涅耳椭球横向半径分布',
    sceneHint: '能量主要集中在以收发连线为轴的椭球内，中点处半径最宽、靠近两端逐渐收窄',
    variant: 'profile',
  },
  {
    id: '9.4',
    chapter: 9,
    kind: 'two-ray-ground',
    device: '直达波与地面反射波 (Γ = −0.8) 的双径干涉',
    sceneHint: '反射反相叠加路程相位 2πΔ/λ，使接收功率随额外路程在相长增强与深衰落间交替',
  },
  {
    id: '9.5',
    chapter: 9,
    kind: 'fresnel-ridge',
    device: '山脊半无限刃形障碍物绕射与归一化刃高 ν',
    sceneHint: '山脊顶点刚好擦过直达视线 (ν = 0) 时，遮挡半个菲涅耳波前导致约 6 dB 绕射损耗',
    variant: 'knife',
  },
  {
    id: '9.6',
    chapter: 9,
    kind: 'ground-medium',
    device: '均匀大地的传导电流 Jc 与位移电流 Jd 频率判别',
    sceneHint: '低频段大地呈现良导体特性 (σ ≫ ωε)，高频段位移电流占优转为近似有耗电介质',
  },
  {
    id: '9.7',
    chapter: 9,
    kind: 'fresnel-ridge',
    device: '20 km 微波链路中点 60% 第一菲涅耳余隙核验',
    sceneHint: '频率越高波长越短，第一菲涅耳管径越细，山顶所需保留的安全净空余隙相应减小',
    variant: 'clearance',
  },

  // ==================== Chapter 10 ====================
  {
    id: '10.1',
    chapter: 10,
    kind: 'atmo-refraction',
    device: '对流层修正折射率梯度 dM/dh 与大气波导弯曲',
    sceneHint: '将地球曲率折算为 +157 M/km，当 dM/dh < 0 时电波曲率超过地球曲率形成波导陷获',
  },
  {
    id: '10.2',
    chapter: 10,
    kind: 'gas-absorption',
    device: '对流层氧气 (60 GHz) 与水汽分子谐振吸收谱',
    sceneHint: '高频大气损耗并非单调增长，在 60 GHz 氧气磁偶极吸收带呈现剧烈峰值',
  },
  {
    id: '10.3',
    chapter: 10,
    kind: 'rain-attenuation',
    device: '20 GHz 水平微波链路穿越雨幕的幂律比衰减',
    sceneHint: '雨滴散射与吸收引起 γR = kR^α 衰减，雨强翻倍时每公里损耗按 2^α 非线性增长',
  },
  {
    id: '10.4',
    chapter: 10,
    kind: 'availability-calendar',
    device: '卫星/微波链路年可用度百分比与年累计中断时长',
    sceneHint: '全年共 525,600 分钟，可用度每提升一个“9”，允许中断时间压缩至原来的十分之一',
  },
  {
    id: '10.5',
    chapter: 10,
    kind: 'sat-slant-range',
    device: '600 km 低轨卫星不同仰角下的星地斜距几何',
    sceneHint: '卫星从天顶走向地平线时，星地斜距成倍拉长，自由空间损耗与大气穿透路径同步加剧',
  },
  {
    id: '10.6',
    chapter: 10,
    kind: 'rain-noise-temp',
    device: '275 K 吸收性雨层向地面站天线辐射的附加亮温 Tb',
    sceneHint: '局部热平衡下吸收介质同时是热噪声源，损耗越大雨层向天线注入的亮温越逼近 275 K',
  },
  {
    id: '10.7',
    chapter: 10,
    kind: 'rain-snr-budget',
    device: '雨衰载波下跌与附加噪声抬升的双重信噪比恶化',
    sceneHint: '雨天不仅削弱有用载波 3 dB，还同步抬高系统噪声基底，导致总信噪比损失进一步叠加',
  },

  // ==================== Chapter 11 ====================
  {
    id: '11.1',
    chapter: 11,
    kind: 'chapman-layer',
    device: '太阳辐射电离与大气复合平衡的查普曼电子密度剖面',
    sceneHint: '高空气体稀薄、低空紫外被吸收，电离层电子密度在峰高处最大且上下两侧不对称',
  },
  {
    id: '11.2',
    chapter: 11,
    kind: 'plasma-oscillation',
    device: '冷等离子体电子云位移回复力与等离子体截止频率 fp',
    sceneHint: '电子密度 Ne 增至四倍时，静电力回复刚度翻四倍，固有振荡频率 fp 才提高一倍',
  },
  {
    id: '11.3',
    chapter: 11,
    kind: 'iono-skywave',
    device: '斜入射短波天波折返与正割律最高可用频率 (MUF)',
    sceneHint: '入射角 i 越倾斜，垂直分层等效频率 f·cosi 越低，允许更高工作频率被电离层折返',
    variant: 'secant',
  },
  {
    id: '11.4',
    chapter: 11,
    kind: 'faraday-rotation',
    device: '磁化电离层中的双折射与线极化法拉第旋转角 Ω',
    sceneHint: '左右旋本征波相速差异使线极化面沿途扭转，且转角与频率平方成反比 (1/f²)',
  },
  {
    id: '11.5',
    chapter: 11,
    kind: 'gnss-tec-delay',
    device: '导航卫星 L1 信号穿越电离层总电子含量 (STEC) 群时延',
    sceneHint: '电离层色散拖慢测距码群速度，每增加 10 TECU 就会带来约 1.6 m 的伪距偏长',
  },
  {
    id: '11.6',
    chapter: 11,
    kind: 'scintillation-screen',
    device: '电离层不均匀体相屏散射与地面幅度闪烁指数 S4',
    sceneHint: '平均功率保持不变时，接收强度在 1−a 与 1+a 间剧烈起伏直接体现为闪烁指数 S4 升高',
  },
  {
    id: '11.7',
    chapter: 11,
    kind: 'iono-skywave',
    device: '固定 30° 仰角短波天波单跳虚高与地面跨距',
    sceneHint: '将电离层等效为高度 h 的水平镜面，单跳跨距 D = 2h·cotα 随虚高线性延伸',
    variant: 'skip',
  },

  // ==================== Chapter 12 ====================
  {
    id: '12.1',
    chapter: 12,
    kind: 'urban-pathloss',
    device: '城区多遮挡大尺度对数距离路径损耗 (n = 3)',
    sceneHint: '受建筑散射与绕射影响，路径损耗指数高于自由空间的 2，距离翻倍损耗增至 9 dB',
  },
  {
    id: '12.2',
    chapter: 12,
    kind: 'rayleigh-fade',
    device: '无直达径多径瑞利快衰落包络与门限中断概率',
    sceneHint: '即使平均功率充足，随机多径相消仍会导致瞬时功率周期性跌破门限形成深衰落',
  },
  {
    id: '12.3',
    chapter: 12,
    kind: 'multipath-notches',
    device: '双径时延扩展 Δτ 与频域频率选择性衰落凹口',
    sceneHint: '回波到达时延差 Δτ 越大，频响中相邻相消凹口间隔 Δf = 1/Δτ 越密集',
  },
  {
    id: '12.4',
    chapter: 12,
    kind: 'doppler-mobile',
    device: '高速移动终端迎向 3.5 GHz 波前产生的多普勒频移',
    sceneHint: '终端移动速度 v 越快，单位时间跨越的波长数越多，载波多普勒频移 fm = vfc/c 线性增大',
  },
  {
    id: '12.5',
    chapter: 12,
    kind: 'shannon-capacity',
    device: '加性白高斯信道信噪比 ρ 与香农频谱效率上界',
    sceneHint: '带宽固定时容量按 log2(1+ρ) 对数增长，高信噪比区继续砸功率收益递减',
  },
  {
    id: '12.6',
    chapter: 12,
    kind: 'ris-phase-error',
    device: '可重构智能超表面 (RIS) 单元相位偏差 ±δ 与相干合成损失',
    sceneHint: '半数单元偏 +δ、半数偏 −δ 时横向分量抵消，主向相干合成功率按 cos²δ 下降',
  },
  {
    id: '12.7',
    chapter: 12,
    kind: 'thermal-noise-bw',
    device: '接收机等效噪声带宽 B 对热噪声底与信噪比的影响',
    sceneHint: '固定 −85 dBm 接收载波时，噪声带宽越宽带入的 kTB 热噪声功率越大，输出信噪比越低',
  },
];

export const LESSON_SCENES: Record<string, LessonSceneSpec> = Object.fromEntries(
  specs.map((s) => [s.id, s]),
);

export function getLessonScene(lessonId: string): LessonSceneSpec {
  return (
    LESSON_SCENES[lessonId] ?? {
      id: lessonId,
      chapter: Number(lessonId.split('.')[0]) || 1,
      kind: 'wire-wavelength',
      device: '电磁辐射与传播物理示意',
      sceneHint: '调节自变量观察物理装置与关键参量的联动变化',
    }
  );
}
