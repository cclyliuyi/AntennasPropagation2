/**
 * Real-world RF / microwave antenna hardware & engineering deployment catalog.
 * Anchors abstract electromagnetic parameters (impedance, pattern, polarization,
 * array weights, channel fading) to photorealistic physical structures and test benches.
 *
 * All image paths point to local bundled assets under `/src/assets/images/`.
 */

export interface HardwareSpecimen {
  /** Local asset URL under `/src/assets/images/...` */
  image: string;
  /** Descriptive Chinese alt text */
  alt: string;
  /** Physical antenna / fixture name */
  componentName: string;
  /** Operating band & physical dimension anchor */
  bandScale: string;
  /** Concrete 1-sentence link from physical hardware to abstract curves/parameters */
  engineeringContext: string;
  /** Optional secondary engineering scenario tag */
  sceneTag?: string;
}

const IMG = {
  // Freshly generated studio RF hardware benches
  adaptiveBeamBench: '/src/assets/images/hw_adaptive_beam_bench_1797091508778.jpg',
  dipoleBalunFixture: '/src/assets/images/hw_dipole_balun_fixture_1797091509470.jpg',
  microstripPatchPcb: '/src/assets/images/hw_microstrip_patch_pcb_1797091510386.jpg',
  polarizationRotaryBench: '/src/assets/images/hw_polarization_rotary_bench_1797091512907.jpg',
  vnaSoltSmithKit: '/src/assets/images/hw_vna_solt_smith_kit_1797091512032.jpg',
  catrNearfieldChamber: '/src/assets/images/hw_catr_nearfield_chamber_1797091513617.jpg',

  // Curated hardware & real-world deployment photographs
  ch01Scale: '/src/assets/images/ch01_electrical_scale_1796787275879.webp',
  vlfShore: '/src/assets/images/workshop_vlf_submarine_shore_1797005547685.jpg',
  smartwatchCutaway: '/src/assets/images/workshop_smartwatch_antenna_cutaway_1797005548561.jpg',
  nfcNearfieldBench: '/src/assets/images/workshop_nfc_rfid_nearfield_bench_1797005550435.jpg',
  dipoleLoop: '/src/assets/images/dipole_loop_accurate_1796733039780.webp',
  dipoleSceneRdf: '/src/assets/images/dipole_scene_rdf_1796736407032.webp',
  monopoleGp: '/src/assets/images/monopole_gp_accurate_1796733042625.webp',
  monopoleVehicle: '/src/assets/images/monopole_scene_vehicle_1796736403757.webp',
  yagiUda: '/src/assets/images/yagi_uda_accurate_1796733035132.webp',
  helicalAxial: '/src/assets/images/antenna_helical_axial_1796729115408.webp',
  helicalSatcom: '/src/assets/images/helical_scene_satcom_1796736408736.webp',
  lpda: '/src/assets/images/antenna_log_periodic_1796729116678.webp',
  lpdaEmc: '/src/assets/images/lpda_scene_emc_1796736411381.webp',
  spiralF4b: '/src/assets/images/spiral_f4b_exact_1796780117434.webp',
  phasedArray: '/src/assets/images/antenna_phased_array_1796728138931.webp',
  aesaRadar: '/src/assets/images/aesa_scene_radar_1796736411178.webp',
  radar77gPatch: '/src/assets/images/auto_77g_radar_series_patch_1796781120001.webp',
  radar77gAdas: '/src/assets/images/radar77g_scene_adas_real_1796781119785.webp',
  pyramidalHorn: '/src/assets/images/pyramidal_horn_accurate_1796733037275.webp',
  parabolicDish: '/src/assets/images/antenna_parabolic_dish_1796728140899.webp',
  offsetDish: '/src/assets/images/offset_parabolic_dish_1796733940023.webp',
  reflectarrayRing: '/src/assets/images/reflectarray_double_ring_1796744791127.webp',
  reflectarrayCubesat: '/src/assets/images/reflectarray_scene_cubesat_1796778272364.webp',
  waveguideSlot: '/src/assets/images/waveguide_slot_alternating_1796780120325.webp',
  waveguideMarine: '/src/assets/images/waveguide_scene_marine_1796778271242.webp',
  mate70Ifa: '/src/assets/images/mate70_frame_ifa_teardown_1796744800949.webp',
  gnssCeramicPatch: '/src/assets/images/workshop_gnss_ceramic_patch_pcb_1797005550998.jpg',
  msaVaractor: '/src/assets/images/msa_micron_varactor_1796778267607.webp',
  mimoTower: '/src/assets/images/antenna_mimo_tower_1796729117971.webp',
  mimo64t64r: '/src/assets/images/mimo_64t64r_compact_portrait_1796780121725.webp',
  mimoChamber: '/src/assets/images/antenna_mimo_chamber_1796728141527.webp',
  ch03VnaBench: '/src/assets/images/ch03_vna_bench_1796787276898.webp',
  uavDroneLink: '/src/assets/images/workshop_uav_fpv_drone_link_1797005550059.jpg',
  propLosBase: '/src/assets/images/prop_los_base_station_1796781585552.webp',
  propGroundWave: '/src/assets/images/prop_ground_wave_hfswr_1796781590167.webp',
  propTroposcatter: '/src/assets/images/prop_troposcatter_cband_1796781594766.webp',
  satcomRainGateway: '/src/assets/images/workshop_satcom_rain_gateway_1797005551860.jpg',
  propSkywave: '/src/assets/images/prop_skywave_hf_oth_1796781596106.webp',
  propUrbanMultipath: '/src/assets/images/prop_urban_multipath_1796781596255.webp',
  propHsrLuneburg: '/src/assets/images/prop_los_hsr_luneburg_1796781587766.webp',
} as const;

export const SANDBOX_HARDWARE: Record<string, HardwareSpecimen> = {
  // Chapter 1
  S1SpectrumRuler: {
    image: IMG.ch01Scale,
    alt: '跨频段天线物理尺寸与波长对照实物图',
    componentName: '跨频段实物天线尺度谱（长波铁塔 → 手机中框 → 毫米波贴片）',
    bandScale: '20 kHz – 77 GHz · 物理尺寸跨越 6 个数量级',
    engineeringContext: '频率每升高 10 倍，谐振天线的物理骨架就缩小 10 倍；下方波长标尺直接对应这些真实金属结构的尺寸。',
    sceneTag: '电尺寸与频段选型',
  },
  S2VDipole: {
    image: IMG.dipoleBalunFixture,
    alt: '铜管半波对称振子与同轴套筒巴伦精密馈电实物',
    componentName: '同轴馈电铜管对称振子与套筒巴伦装置',
    bandScale: '900 MHz – 2.4 GHz · 臂长 L = λ/4',
    engineeringContext: '把平行双线末端张开成图中的两根铜管臂，反向电流在远场不再相互抵消，能量才真正脱离导线辐射出去。',
    sceneTag: '传输线张开成天线',
  },
  S3AcceleratingCharge: {
    image: IMG.dipoleBalunFixture,
    alt: '对称振子馈电间隙与高频电流振荡实物特写',
    componentName: '高频振子馈电间隙与时谐振荡电荷载体',
    bandScale: '高频交变激励 · 加速电荷产生横向 Kink 场线',
    engineeringContext: '振子金属臂内的自由电子随高频电压往复加速，正是产生下方横向电磁波扭折（Kink）的物理源头。',
    sceneTag: '加速电荷辐射',
  },
  // Chapter 2
  HertzFieldLines: {
    image: IMG.nfcNearfieldBench,
    alt: '近场耦合线圈与高频探头测试实验台实物',
    componentName: '电小偶极子 / 感应近场探头实测工作台',
    bandScale: '13.56 MHz – 433 MHz · kr ≪ 1 感应近场区',
    engineeringContext: '天线近处大量电磁能量在导体周围往复吞吐（无功储能），只有脱离辐射边界的 1/r 分量才能传向远方。',
    sceneTag: '近场储能与远场辐射',
  },
  // Chapter 3
  PatternReader: {
    image: IMG.catrNearfieldChamber,
    alt: '微波暗室中用于测绘天线三维方向图的紧缩场与扫描架实景',
    componentName: '微波暗室转台与三维方向图测试场景',
    bandScale: '1–40 GHz · E 面 / H 面极坐标切面实测',
    engineeringContext: '下方方向图曲线不是凭空画出的几何图形，而是天线在暗室转台上旋转 360° 测得的空间功率分布。',
    sceneTag: '方向图与波束宽度',
  },
  PolarizationViewer: {
    image: IMG.polarizationRotaryBench,
    alt: '交叉偶极子、轴向螺旋天线与标准增益喇叭极化旋转测试台',
    componentName: '极化旋转测量台（交叉振子 / 螺旋探头对标准喇叭）',
    bandScale: '2.4–10 GHz · 旋转角 ψ 与轴比 AR 实测',
    engineeringContext: '转动台上右侧接收探头的机械角度，功率计读数随 cos²ψ 起伏；改换左图铜螺旋天线即可产生圆极化波。',
    sceneTag: '极化椭圆与失配测试',
  },
  SmithS11: {
    image: IMG.vnaSoltSmithKit,
    alt: '矢量网络分析仪、同轴电缆、微带枝节匹配板与 SOLT 校准件',
    componentName: '矢量网络分析仪（VNA）与微带枝节阻抗匹配台',
    bandScale: '50 Ω 同轴参考面 · 回波损耗 S₁₁ 与史密斯圆图',
    engineeringContext: '你在下方圆图上拖动的每个阻抗点和匹配枝节，对应着台面上这块微带测试板接入 VNA 端口后的实时反射轨迹。',
    sceneTag: '端口阻抗与匹配',
  },
  LinkBudgetWaterfall: {
    image: IMG.uavDroneLink,
    alt: '无人机与地面站圆极化无线通信实景链路',
    componentName: '无线收发端到端射频链路实景（无人机空地链路）',
    bandScale: '2.4 / 5.8 GHz · 发射 EIRP → 路径损耗 → 接收信噪比',
    engineeringContext: '链路预算瀑布图中的每一级增益与衰减，都对应发射机功放、天线、自由空间路径与接收机前端的真实功率账本。',
    sceneTag: '弗里斯传输链路',
  },
  // Chapter 4
  S1DipoleFission: {
    image: IMG.dipoleLoop,
    alt: '精密铜制对称振子与环形天线实验室实物标本',
    componentName: '可调臂长铜管对称振子与馈电杆实物',
    bandScale: 'VHF / UHF · L = 0.5λ 至 1.5λ 驻波演进',
    engineeringContext: '当这根铜管振子加长超过 1λ 时，臂上出现反相电流段，远场方向图随之发生多瓣分裂。',
    sceneTag: '对称振子结构',
  },
  S2GroundImage: {
    image: IMG.monopoleGp,
    alt: '金属接地平面上的四分之一波长垂直单极天线实物',
    componentName: '金属接地板上的 λ/4 垂直单极天线与车载鞭状阵',
    bandScale: 'UHF / 车载通信 · 金属底板形成等效镜像下半臂',
    engineeringContext: '导电地平面像电磁镜子一样补全了振子的另一半，使输入阻抗减半至 36.5 Ω、方向性加倍。',
    sceneTag: '地面镜像与单极子',
  },
  S4FoldedBalun: {
    image: IMG.dipoleBalunFixture,
    alt: '套筒巴伦与折合振子平衡馈电铜质组件',
    componentName: '同轴套筒巴伦（Sleeve Balun）与平衡馈电接口',
    bandScale: '50 Ω 不平衡同轴 → 73 Ω / 300 Ω 平衡振子',
    engineeringContext: '如果不加图中的黄铜套筒巴伦，同轴外皮就会流过共模泄漏电流，把馈线变成歪斜的“第三根辐射臂”。',
    sceneTag: '平衡-不平衡变换',
  },
  S5YagiStudio: {
    image: IMG.yagiUda,
    alt: '精密铝合金多单元八木-宇田定向天线实物',
    componentName: '多单元八木—宇田（Yagi-Uda）定向引向天线实物',
    bandScale: 'VHF / UHF · 反射器 + 有源振子 + 多级引向器',
    engineeringContext: '只有一根振子接电缆，前后金属杆全靠空间互耦感应电流；调整杆长与间距即可把能量推向引向器前方。',
    sceneTag: '寄生耦合定向阵',
  },
  S6HelixSandbox: {
    image: IMG.helicalAxial,
    alt: '金属反射板与铜管绕制的轴向模螺旋圆极化天线实物',
    componentName: '轴向模铜管螺旋天线与圆形金属反射盘',
    bandScale: 'L / S 频段星地通信 · 周长 C ≈ λ 端射圆极化',
    engineeringContext: '当铜线每圈周长接近一个波长时，行波沿螺旋轴向前推进，自然“拧”出高增益轴向圆极化波束。',
    sceneTag: '轴向模螺旋天线',
  },
  S7LpdaScanner: {
    image: IMG.lpda,
    alt: '等比缩放的宽带对数周期偶极子阵列天线实物',
    componentName: '对数周期偶极子天线（LPDA）宽带测试实物',
    bandScale: '30 MHz – 3 GHz · 按比例因子 τ 几何自相似',
    engineeringContext: '频率变化时，辐射“活跃区”自动在这排长短渐变的振子间滑动，使阻抗和方向图在十倍频程内近乎不变。',
    sceneTag: '非频变宽带结构',
  },
  // Chapter 5
  Ch05PhasedArray: {
    image: IMG.phasedArray,
    alt: '平面有源相控阵天线面板实物特写',
    componentName: '二维平面有源相控阵天线面板（T/R 移相单元阵）',
    bandScale: 'X / Ku / 28 GHz · d ≈ λ/2 电子相控扫描',
    engineeringContext: '阵面本身纹丝不动，靠每个辐射单元背后移相器施加的渐进相移 β，让空间波前整体偏转瞄准目标。',
    sceneTag: '电子扫描相控阵',
  },
  // Chapter 6
  S3HornBench: {
    image: IMG.pyramidalHorn,
    alt: '精密机加工金属标准增益角锥喇叭天线与矩形波导法兰',
    componentName: '矩形波导馈电标准增益角锥喇叭天线',
    bandScale: 'X / Ku 频段 · 15–22 dBi 暗室计量基准源',
    engineeringContext: '喇叭张角越大口径越宽，但边缘与中心的波程差（二次相位误差）也越剧烈，下方曲线正刻画这一最佳折衷。',
    sceneTag: '波导与角锥喇叭',
  },
  S4ReflectorBench: {
    image: IMG.parabolicDish,
    alt: '大型高精度抛物面反射面天线与焦点馈源支撑架',
    componentName: '抛物面反射面天线与焦点初级馈源结构',
    bandScale: 'C / Ku / Ka 卫星通信 · f/D 焦径比决定溢漏与照射效率',
    engineeringContext: '焦径比 f/D 决定了图中抛物面的深浅：太浅易发生馈源边缘溢漏，太深则边缘照射衰减过猛降低口径利用率。',
    sceneTag: '抛物面口径效率',
  },
  S6DualReflector: {
    image: IMG.offsetDish,
    alt: '偏置抛物面反射天线与双反射面星地通信实物',
    componentName: '偏置馈电抛物面与卡塞格伦双反射面结构',
    bandScale: 'Ku / Ka 频段 · 消除馈源与支杆口径遮挡',
    engineeringContext: '将馈源移出主波束通道（偏置）或引入双曲面副面，可直接压低口径遮挡带来的副瓣抬升与增益损失。',
    sceneTag: '偏置与双反射面',
  },
  // Chapter 7
  S8SlotWaveguide: {
    image: IMG.waveguideSlot,
    alt: '金属矩形波导宽边交替偏置纵缝阵列天线实物',
    componentName: '矩形金属波导宽边交替偏置纵缝阵列实物',
    bandScale: 'X 频段航海/气象雷达 · 交替偏置抵消半波长反相',
    engineeringContext: '在金属波导壁切割出精准的狭缝，截断内壁表面电流即可等效出磁流元辐射，是高功率雷达的经典结构。',
    sceneTag: '波导缝隙阵',
  },
  S1PatchDesigner: {
    image: IMG.microstripPatchPcb,
    alt: '米白色高频罗杰斯介质基板上蚀刻的铜金嵌入式馈电微带贴片天线实物微距',
    componentName: '嵌入式微带线馈电矩形贴片天线（Rogers PTFE 基板）',
    bandScale: '2.4 / 5.8 / 28 GHz · 铜贴片 + 低损耗介质 + 金属地板',
    engineeringContext: '贴片长度 L ≈ λg/2 决定谐振频率，两侧开槽的嵌入式馈电深度 y₀ 直接把端口阻抗调谐到 50 Ω SMA 接口。',
    sceneTag: '微带贴片 PCB 实物',
  },
  S3FeedTuner: {
    image: IMG.microstripPatchPcb,
    alt: '微带贴片嵌入式馈电与 SMA 边沿连接器微距特写',
    componentName: '微带贴片馈电结构（嵌槽微带 / 同轴探针 / 口径耦合）',
    bandScale: '50 Ω 阻抗匹配 · 边缘高阻向中心零点平滑过渡',
    engineeringContext: '移动馈电点就像在这块铜贴片上寻找 50 Ω 落脚点：靠近辐射边阻抗高达 200–300 Ω，向中心移动则迅速下降。',
    sceneTag: '馈电点阻抗调谐',
  },
  S7TerminalFrontier: {
    image: IMG.mate70Ifa,
    alt: '智能手机金属中框断缝倒 F 天线（IFA）精密拆解实物',
    componentName: '智能手机金属中框断缝 IFA/PIFA 与封装天线（AiP）',
    bandScale: 'Sub-6 GHz + 毫米波 · 净空区受限下的多频段协同',
    engineeringContext: '现代手机把金属中框切成多段耦合缝隙充当辐射体，每一条塑料断点都是经过电磁仿真精算的阻抗匹配节点。',
    sceneTag: '终端天线工程',
  },
  // Chapter 8
  S1MimoPipes: {
    image: IMG.mimo64t64r,
    alt: '5G Massive MIMO 64T64R 有源天线单元（AAU）实物结构',
    componentName: '5G 64T64R Massive MIMO 有源天线阵与多端口射频前端',
    bandScale: '3.5 GHz / 28 GHz · 多端口并行空间流与端口隔离',
    engineeringContext: '同一面板上有多个独立端口。端口耦合会影响效率，方向图与来波分布影响 ECC。分开几条消息还要看信道和噪声。',
    sceneTag: 'MIMO 多天线系统',
  },
  S3AdaptiveBeamBench: {
    image: IMG.adaptiveBeamBench,
    alt: '8 元微带线阵通过 8 根同轴电缆接入 8 通道射频波束成形模块与频谱仪的实验台实物',
    componentName: '8 元微带线阵 + 8 通道数字/射频自适应波束成形实验台',
    bandScale: '2.4–5.8 GHz · d = λ/2 线阵 + 实时复权值 w 调控',
    engineeringContext: '右侧 8 通道移相/加权模块实时调整左侧 8 个铜贴片的幅相权值 w，在干扰源方向精准挖出深零点并稳住主瓣 SINR。',
    sceneTag: '自适应波束形成实验台',
  },
  S4CemLab: {
    image: IMG.aesaRadar,
    alt: '舰载/机载复杂结构有源相控阵电磁仿真与实体部署场景',
    componentName: '复杂平台天线全波电磁仿真对象（相控阵与载机/机箱）',
    bandScale: '电小到超电大 · MoM / FEM / FDTD 网格离散与收敛',
    engineeringContext: '在开模加工真实金属结构前，全波电磁求解器将天线与周边平台剖分为 λ/10–λ/30 网格以预报真实 S₁₁ 与方向图。',
    sceneTag: '计算电磁学建模',
  },
  S5AnechoicChamber: {
    image: IMG.catrNearfieldChamber,
    alt: '铺满深青灰锥形吸波材料的微波暗室、锯齿边缘紧缩场反射面与平面近场扫描架实景',
    componentName: '全吸波微波暗室：紧缩场（CATR）锯齿反射面与 XY 近场扫描架',
    bandScale: '1–110 GHz · 静区平面波准直与近远场二维变换',
    engineeringContext: '左侧锯齿抛物反射面在几米内把球面波拍平为静区平面波，右侧龙门扫描架在近场采点后经 2D FFT 还原远场方向图。',
    sceneTag: '微波暗室与紧缩场',
  },
  PhysicsGuidedInversionSandbox: {
    image: IMG.mimoChamber,
    alt: '微波暗室中稀疏角度采样测量阵列天线的实景实验环境',
    componentName: '受限角域暗室扫描与物理先验阵流形反演场景',
    bandScale: '稀疏含噪实测数据 · 麦克斯韦阵流形先验 + Tikhonov 正则化',
    engineeringContext: '当暗室机械转台因支架遮挡只能测得有限角度窗口时，嵌入真实阵列物理流形可杜绝纯黑箱外推的虚假功率爆炸。',
    sceneTag: '物理引导反演测试',
  },
  S7VnaCalBench: {
    image: IMG.vnaSoltSmithKit,
    alt: '微波矢量网络分析仪、低损耗同轴线缆与木盒装 SMA 短路开路负载直通校准件实物',
    componentName: '微波矢量网络分析仪（VNA）与精密 SOLT 校准件套件',
    bandScale: '100 MHz – 40 GHz · Short / Open / Load / Thru 参考面剥离',
    engineeringContext: '依次将盒中的短路、开路与 50 Ω 负载标准件拧上电缆末端，即可求解误差盒系数，把仪表与线缆失真彻底扣除。',
    sceneTag: 'VNA 校准与实测',
  },
  // Chapter 9
  S3FresnelProfile: {
    image: IMG.propLosBase,
    alt: '铁塔微波视距链路跨越山脊地形的实景传播场景',
    componentName: '点对点微波中继铁塔与地形剖面净空实景',
    bandScale: '6–18 GHz 视距中继 · 保护第一菲涅耳区 60% 余隙',
    engineeringContext: '两座铁塔能互相看见，还要检查山顶上方的净空占当地第一菲涅耳半径的比例。再用地形和频率估计绕射损耗。',
    sceneTag: '视距与菲涅耳净空',
  },
  S4GroundReflection: {
    image: IMG.propGroundWave,
    alt: '平坦海面与海岸雷达站近地双径与地表面波传播实景',
    componentName: '海岸/开阔地表近地传播与双径反射实验场景',
    bandScale: 'VHF / UHF / 微波 · 直射波与地面反射波相干干涉',
    engineeringContext: '直达波与地面反射波在接收天线处叠加。理想掠射且距离足够远时，接收功率逐渐接近按距离的四次方反比衰减。',
    sceneTag: '近地双径与地波',
  },
  // Chapter 10
  S3RainAttenuation: {
    image: IMG.satcomRainGateway,
    alt: '强降雨云团下的 Ka 频段卫星通信地面信关站大型抛物面天线实景',
    componentName: 'Ka / Ku 频段卫星地面信关站与对流层降雨斜路径实景',
    bandScale: '12–30 GHz 星地链路 · 雨滴散射吸收与交叉极化去耦',
    engineeringContext: '毫米波波长逼近雨滴直径，暴雨不仅直接吞噬十几 dB 信号电平，还会把晴空噪声温度推高并恶化正交极化隔离。',
    sceneTag: '星地雨衰与可用度',
  },
  // Chapter 11
  S3RayTraceSandbox: {
    image: IMG.propSkywave,
    alt: '短波天波超视距通信与电离层探测大型对数周期阵列实景',
    componentName: '短波（HF）天波超视距通信阵与电离层斜测场景',
    bandScale: '3–30 MHz · 经 250–350 km 高空 F2 层折射越过地平线',
    engineeringContext: '频率低于最高可用频率（MUF）时短波在电离层弯曲折返至数千公里外，过高则穿透电离层射向太空。',
    sceneTag: '电离层天波通信',
  },
  // Chapter 12
  S1PathLossShadow: {
    image: IMG.propUrbanMultipath,
    alt: '高楼林立的城市街区宏基站与移动终端复杂多径传播实景',
    componentName: '城市密集建筑群宏基站与街谷多径无线信道实景',
    bandScale: '700 MHz – 3.5 GHz · 大尺度遮挡阴影与小尺度快衰落',
    engineeringContext: '楼宇群落引发的反射、绕射与散射让电波经数十条路径先后到达手机，移动半个波长信号就可能跌落 20 dB。',
    sceneTag: '城市多径移动信道',
  },
  S7MmWaveRis: {
    image: IMG.msaVaractor,
    alt: '变容二极管可重构超表面（RIS）单元阵列精密实物微距',
    componentName: '电子可重构智能超表面（RIS）与毫米波覆盖补盲硬件',
    bandScale: '28 GHz / Sub-6 GHz · 逐单元相位可编程绕过遮挡',
    engineeringContext: '通过调控面板上数百个变容/PIN 开关单元的反射相位，把原本撞墙浪费的毫米波定向折向街角盲区终端。',
    sceneTag: '智能反射面 RIS 硬件',
  },
};

/**
 * Exact per-lesson realistic hardware specimen mapping (covering all 12 chapters).
 * Lessons with a specific physical bench map directly; others inherit chapter-appropriate
 * hardware specimens so 100% of lessons ground abstract models in real structures.
 */
export const LESSON_HARDWARE_OVERRIDES: Record<string, HardwareSpecimen> = {
  // Ch 1
  '1.1': SANDBOX_HARDWARE.S1SpectrumRuler,
  '1.2': SANDBOX_HARDWARE.S2VDipole,
  '1.3': SANDBOX_HARDWARE.S3AcceleratingCharge,
  '1.4': {
    image: IMG.dipoleBalunFixture,
    alt: '电磁波辐射源铜振子与高频馈电结构实物',
    componentName: '时变电流激励下的铜振子与空间电磁耦合',
    bandScale: '时谐交变源 · 变化的 E 场与 H 场交替接力脱体传播',
    engineeringContext: '当馈电频率升高使结构尺寸可与波长比拟时，电场与磁场彼此激发，以光速向自由空间传播。',
  },
  '1.5': SANDBOX_HARDWARE.HertzFieldLines,
  '1.6': SANDBOX_HARDWARE.LinkBudgetWaterfall,
  '1.7': {
    image: IMG.vlfShore,
    alt: '岸基甚低频对潜通信巨型铁塔天线阵实景',
    componentName: '跨频段工程选频实景（VLF 巨塔 / 穿戴终端 / 77 GHz 雷达）',
    bandScale: '20 kHz – 77 GHz · 应用场景倒逼工作频率与物理尺度',
    engineeringContext: '不同穿透深度、平台体积与波束分辨率需求，最终落脚在截然不同的真实天线物理形态上。',
  },
  '1.8': {
    image: IMG.radar77gAdas,
    alt: '77 GHz 车载毫米波雷达安装与道路探测实景',
    componentName: '毫米波/太赫兹微带阵列与无线输电工程前沿',
    bandScale: '77 GHz – 300 GHz · 毫米级波长实现微型高增益孔径',
    engineeringContext: '将波长压缩至毫米量级，名片大小的 PCB 阵列即可获得高角分辨率波束，支撑车载雷达与太空输电。',
  },

  // Ch 2
  '2.1': SANDBOX_HARDWARE.HertzFieldLines,
  '2.2': SANDBOX_HARDWARE.S2VDipole,
  '2.3': SANDBOX_HARDWARE.HertzFieldLines,
  '2.4': {
    image: IMG.dipoleLoop,
    alt: '铜制电偶极子与小电流环磁振子对比实物',
    componentName: '电基本振子（铜杆）与磁基本振子（小电流环）对偶实物',
    bandScale: '电场与磁场角色严格互换 · 几何互补对偶',
    engineeringContext: '把直导线弯成闭合小铜环，远场 E 与 H 的极化方向正好旋转 90° 互换，直观印证电磁对偶原理。',
  },
  '2.5': SANDBOX_HARDWARE.S2VDipole,
  '2.6': SANDBOX_HARDWARE.S5AnechoicChamber,

  // Ch 3
  '3.1': SANDBOX_HARDWARE.PatternReader,
  '3.2': SANDBOX_HARDWARE.S3HornBench,
  '3.3': SANDBOX_HARDWARE.PolarizationViewer,
  '3.4': SANDBOX_HARDWARE.SmithS11,
  '3.5': SANDBOX_HARDWARE.S4ReflectorBench,
  '3.6': SANDBOX_HARDWARE.LinkBudgetWaterfall,
  '3.7': SANDBOX_HARDWARE.LinkBudgetWaterfall,

  // Ch 4
  '4.1': SANDBOX_HARDWARE.S1DipoleFission,
  '4.2': SANDBOX_HARDWARE.S2GroundImage,
  '4.3': SANDBOX_HARDWARE.S4FoldedBalun,
  '4.4': SANDBOX_HARDWARE.S5YagiStudio,
  '4.5': SANDBOX_HARDWARE.S6HelixSandbox,
  '4.6': SANDBOX_HARDWARE.S7LpdaScanner,
  '4.7': {
    image: IMG.smartwatchCutaway,
    alt: '智能手表内部极小净空区多频段电小天线拆解实物',
    componentName: '受限于 Chu 极限的可穿戴电小天线（智能手表拆解）',
    bandScale: 'ka ≪ 1 · 缩小体积必然以牺牲带宽或辐射效率为代价',
    engineeringContext: '在 40 mm 表壳内塞入蜂窝与蓝牙天线，物理尺寸被压至 λ/10 以下，Q 值骤升直观暴露 Chu 物理极限。',
  },
  '4.8': SANDBOX_HARDWARE.S5YagiStudio,

  // Ch 5
  '5.1': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.2': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.3': SANDBOX_HARDWARE.S3AdaptiveBeamBench,
  '5.4': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.5': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.6': {
    image: IMG.aesaRadar,
    alt: '有源相控阵雷达阵列排布与空间扫描实景',
    componentName: '宽角扫描相控阵与栅瓣抑制单元排布',
    bandScale: '单元间距 d ≤ λ/(1 + |sin θ₀|) · 杜绝空间混叠栅瓣',
    engineeringContext: '若阵列单元间距拉得过宽，移相扫描时会在可见空间冒出与主瓣等高的虚假波束（栅瓣），导致雷达误判目标。',
  },
  '5.7': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.8': {
    image: IMG.radar77gPatch,
    alt: '77 GHz 车载雷达幅度锥削微带贴片阵列实物',
    componentName: '幅度锥削低副瓣微带阵列（切比雪夫 / 泰勒加权实物）',
    bandScale: '77 GHz PCB 阵 · 贴片宽度由中心向边缘渐窄实现幅度锥削',
    engineeringContext: '仔细看这块雷达板上的铜贴片：中间宽、两边窄的几何渐变，就是把泰勒低副瓣加权直接“刻”在了铜箔上。',
  },
  '5.9': SANDBOX_HARDWARE.Ch05PhasedArray,
  '5.10': SANDBOX_HARDWARE.S3AdaptiveBeamBench,
  '5.11': SANDBOX_HARDWARE.S3AdaptiveBeamBench,
  '5.12': SANDBOX_HARDWARE.S7MmWaveRis,
  '5.13': SANDBOX_HARDWARE.Ch05PhasedArray,

  // Ch 6
  '6.1': SANDBOX_HARDWARE.S3HornBench,
  '6.2': SANDBOX_HARDWARE.S3HornBench,
  '6.3': SANDBOX_HARDWARE.S3HornBench,
  '6.4': SANDBOX_HARDWARE.S4ReflectorBench,
  '6.5': SANDBOX_HARDWARE.S6DualReflector,
  '6.6': {
    image: IMG.reflectarrayRing,
    alt: '高精度反射面与双环平面反射阵表面微结构实物',
    componentName: '高精度反射面型面公差与馈源遮挡实物',
    bandScale: '面形均方根误差 σ ≤ λ/20 · Ruze 增益衰减定律',
    engineeringContext: '大型抛物面在风载与温差下产生的毫米级变形，会打乱口径相位一致性，按 Ruze 指数规律折损高增益主瓣。',
  },
  '6.7': SANDBOX_HARDWARE.S4ReflectorBench,

  // Ch 7
  '7.1': SANDBOX_HARDWARE.S8SlotWaveguide,
  '7.2': SANDBOX_HARDWARE.S1PatchDesigner,
  '7.3': SANDBOX_HARDWARE.S1PatchDesigner,
  '7.4': SANDBOX_HARDWARE.S3FeedTuner,
  '7.5': {
    image: IMG.gnssCeramicPatch,
    alt: '切角圆极化北斗/GPS 陶瓷微带贴片天线电路板实物',
    componentName: '切角微扰圆极化陶瓷微带贴片天线（GNSS 模组）',
    bandScale: '1.575 GHz · 对角切角激起等幅正交 90° 简并模',
    engineeringContext: '只需在这块方形陶瓷贴片的对角切掉两个小三角，单点馈电即可裂变出两个正交简并模，合成右旋圆极化接收波。',
  },
  '7.6': SANDBOX_HARDWARE.S7TerminalFrontier,
  '7.7': SANDBOX_HARDWARE.S1PatchDesigner,

  // Ch 8
  '8.1': SANDBOX_HARDWARE.S1MimoPipes,
  '8.2': SANDBOX_HARDWARE.S3AdaptiveBeamBench,
  '8.3': SANDBOX_HARDWARE.S4CemLab,
  '8.4': SANDBOX_HARDWARE.S5AnechoicChamber,
  '8.5': SANDBOX_HARDWARE.PhysicsGuidedInversionSandbox,
  '8.6': SANDBOX_HARDWARE.S7VnaCalBench,
  '8.7': SANDBOX_HARDWARE.S7VnaCalBench,
  '8.8': SANDBOX_HARDWARE.S5AnechoicChamber,

  // Ch 9
  '9.1': SANDBOX_HARDWARE.S3FresnelProfile,
  '9.2': SANDBOX_HARDWARE.S3FresnelProfile,
  '9.3': SANDBOX_HARDWARE.S3FresnelProfile,
  '9.4': SANDBOX_HARDWARE.S4GroundReflection,
  '9.5': SANDBOX_HARDWARE.S3FresnelProfile,
  '9.6': {
    ...SANDBOX_HARDWARE.S4GroundReflection,
    componentName: '海岸电台与沿海传播路径',
    bandScale: '中波广播 · 垂直极化',
    engineeringContext: '观察海陆交界处的地表。保持频率、功率和距离不变，比较不同地面的电导率对场强的影响。图示海岸环境，选用中波电台参数试算。',
    sceneTag: '中波地表面波',
  },
  '9.7': SANDBOX_HARDWARE.S3FresnelProfile,

  // Ch 10
  '10.1': {
    image: IMG.propTroposcatter,
    alt: 'C 频段对流层散射与低仰角大气折射大型抛物面站实景',
    componentName: '低仰角对流层折射与散射通信地面站实景',
    bandScale: 'C / X 频段 · 大气折射率梯度使波束弯曲越过视距',
    engineeringContext: '对流层温湿度垂直梯度会改变等效地球半径，甚至形成贴海面波导，将微波信号远距离导引至超视距接收端。',
  },
  '10.2': SANDBOX_HARDWARE.S3RainAttenuation,
  '10.3': SANDBOX_HARDWARE.S3RainAttenuation,
  '10.4': SANDBOX_HARDWARE.S3RainAttenuation,
  '10.5': {
    image: IMG.reflectarrayCubesat,
    alt: '低轨卫星与地面终端动态仰角星地通信实景',
    componentName: '低轨卫星（LEO）过境动态仰角星地通信链路',
    bandScale: 'Ku / Ka 频段 · 仰角 10°→90° 斜距与雨径剧烈变化',
    engineeringContext: '卫星刚升出地平线时斜距最长、穿过雨层最厚，星地链路余量必须在最低设计仰角下仍保持闭环。',
  },
  '10.6': SANDBOX_HARDWARE.S3RainAttenuation,
  '10.7': SANDBOX_HARDWARE.S3RainAttenuation,

  // Ch 11
  '11.1': SANDBOX_HARDWARE.S3RayTraceSandbox,
  '11.2': SANDBOX_HARDWARE.S3RayTraceSandbox,
  '11.3': SANDBOX_HARDWARE.S3RayTraceSandbox,
  '11.4': {
    image: IMG.helicalSatcom,
    alt: '抵御电离层法拉第旋转的圆极化卫星地面接收螺旋阵实景',
    componentName: '圆极化星地接收天线（抵御电离层法拉第旋转）',
    bandScale: 'VHF / L 频段 · 地磁场迫使线极化面发生 1/f² 偏转',
    engineeringContext: '穿行电离层的线极化波会发生不可预测的极化面旋转，因此卫星导航与遥测地面站普遍采用圆极化螺旋/贴片天线。',
  },
  '11.5': {
    image: IMG.gnssCeramicPatch,
    alt: '支持 L1/L5 双频无电离层组合校正的北斗/GPS 陶瓷天线实物',
    componentName: '双频卫星导航（GNSS）陶瓷贴片接收天线',
    bandScale: 'B1C + B2a / L1 + L5 · 利用 1/f² 色散消除数米级群时延',
    engineeringContext: '单频定位会被电离层电子总含量（TEC）拖慢数米至十余米，双频接收机靠两频点时延差即可实时精确剥离电离层误差。',
  },
  '11.6': SANDBOX_HARDWARE.S3RayTraceSandbox,
  '11.7': SANDBOX_HARDWARE.S3RayTraceSandbox,

  // Ch 12
  '12.1': SANDBOX_HARDWARE.S1PathLossShadow,
  '12.2': SANDBOX_HARDWARE.S1PathLossShadow,
  '12.3': SANDBOX_HARDWARE.S1PathLossShadow,
  '12.4': {
    image: IMG.propHsrLuneburg,
    alt: '高速铁路沿线基站龙伯透镜天线与高速多普勒移动场景',
    componentName: '高铁沿线窄波束龙伯透镜基站与高速多普勒移动场景',
    bandScale: '350 km/h 高速移动 · 多普勒展宽收缩信道相干时间',
    engineeringContext: '列车高速穿梭于沿线基站间，载波频移与快速时变衰落迫使系统缩短导频周期并采用多天线分集抗衰落。',
  },
  '12.5': SANDBOX_HARDWARE.S7MmWaveRis,
  '12.6': SANDBOX_HARDWARE.S7MmWaveRis,
  '12.7': {
    image: IMG.mimoTower,
    alt: '现代城市 5G 多频段宏基站天线铁塔与端到端无线系统实景',
    componentName: '端到端现代无线通信系统（基站阵面 → 多径信道 → 终端）',
    bandScale: '全书 12 章闭环 · 天线增益、阵列扫描与信道余量协同设计',
    engineeringContext: '从基站射频口到手机解调器，全书的天线参数、阵列算法与电波传播损耗最终都在同一张系统链路账本中汇合。',
  },
};

const CHAPTER_FALLBACKS: Record<number, HardwareSpecimen> = {
  1: SANDBOX_HARDWARE.S1SpectrumRuler,
  2: SANDBOX_HARDWARE.HertzFieldLines,
  3: SANDBOX_HARDWARE.PatternReader,
  4: SANDBOX_HARDWARE.S1DipoleFission,
  5: SANDBOX_HARDWARE.Ch05PhasedArray,
  6: SANDBOX_HARDWARE.S4ReflectorBench,
  7: SANDBOX_HARDWARE.S1PatchDesigner,
  8: SANDBOX_HARDWARE.S3AdaptiveBeamBench,
  9: SANDBOX_HARDWARE.S3FresnelProfile,
  10: SANDBOX_HARDWARE.S3RainAttenuation,
  11: SANDBOX_HARDWARE.S3RayTraceSandbox,
  12: SANDBOX_HARDWARE.S1PathLossShadow,
};

export function getLessonHardware(lessonId: string): HardwareSpecimen {
  const exact = LESSON_HARDWARE_OVERRIDES[lessonId];
  if (exact) return exact;
  const ch = Number(lessonId.split('.')[0]);
  return CHAPTER_FALLBACKS[ch] ?? SANDBOX_HARDWARE.S2VDipole;
}

export function getSandboxHardware(sandboxKey: string): HardwareSpecimen | undefined {
  return SANDBOX_HARDWARE[sandboxKey];
}
