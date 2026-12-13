/**
 * Extended 3D atlas configurations for the remaining 19 antenna & wave propagation
 * entries across Chapters 3–12, completing 100% 3D coverage across all 24 atlas cards.
 */

import type { Specimen3DConfig } from './specimenPhysics';

export type ExtendedSpecimen3DId =
  | 'ch03-vna-metrics'
  | 'monopole-ground'
  | 'log-periodic'
  | 'planar-spiral'
  | 'phased-array'
  | 'pyramidal-horn'
  | 'offset-parabolic'
  | 'reflectarray-transmitarray'
  | 'slotted-waveguide'
  | 'microstrip-patch'
  | 'pifa-terminal'
  | 'massive-mimo'
  | 'anechoic-chamber'
  | 'ris-metasurface'
  | 'prop-los-hsr'
  | 'prop-ground-wave'
  | 'prop-troposcatter'
  | 'prop-skywave-hf'
  | 'prop-urban-multipath';

export const EXTENDED_SPECIMEN_3D_CONFIGS: Record<ExtendedSpecimen3DId, Specimen3DConfig> = {
  'ch03-vna-metrics': {
    id: 'ch03-vna-metrics',
    nameZh: '矢量网络分析仪（VNA）实测史密斯圆图与 S₁₁',
    nameEn: 'VNA Smith Chart & S11 Return-Loss Bench',
    chapterRef: '第 3 章 · §3.4',
    frequencyLabel: '100 kHz – 67 GHz 矢量扫频',
    gainLabel: '|S₁₁| ≤ −10 dB（VSWR ≤ 2.0）',
    polarizationLabel: '50 Ω 同轴端口 · SOLT 校准参考面',
    beamwidthLabel: '端面校准 + 实时反射轨迹',
    patternTitle: '待测喇叭辐射波束与端口匹配测量链路',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 38, elevationDeg: 24, distance: 6.2, target: { x: 0, y: 0.72, z: 0.1 } },
      front: { azimuthDeg: 6, elevationDeg: 18, distance: 6.1, target: { x: 0, y: 0.72, z: 0.1 } },
      top: { azimuthDeg: 22, elevationDeg: 60, distance: 6.6, target: { x: 0, y: 0.55, z: 0.1 } },
    },
    parts: [
      {
        id: 'vna-screen',
        label: '史密斯与 S₁₁ 屏',
        title: '双通道 VNA 实时史密斯圆图与 −30 dB 谐振深谷',
        metric: '中心 50 Ω 匹配圆 · |Γ| ≤ 1/3 · ≥ 90% 功率馈入',
        description:
          '左屏实时描出复阻抗轨迹穿越 50 Ω 中心点，右屏对应出现 −30 dB 回波损耗深谷，直观揭示天线在谐振频率处的阻抗匹配窗口。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -26, elevationDeg: 20, distance: 4.5, target: { x: -1.15, y: 0.85, z: -0.25 } },
        sweepDeltaAzimuthDeg: 26,
      },
      {
        id: 'horn-dut',
        label: '喇叭待测与吸波墙',
        title: '黄铜角锥喇叭待测件（DUT）与后侧吸波尖劈',
        metric: 'X 波段 WR-90 喇叭 · 吸波壁消除桌面多径反射',
        description:
          '稳相同轴线将 VNA 端口连至待测喇叭，喇叭口面对准碳载吸波尖劈墙防止反射回波污染 S₁₁ 测量读数，同时前向呈现三维辐射主瓣。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 48, elevationDeg: 22, distance: 4.8, target: { x: 0.95, y: 0.78, z: 0.35 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'solt-cal',
        label: 'SOLT 校准件',
        title: '镀金 SOLT 机械校准套件与参考面推进',
        metric: 'Short / Open / Load / Thru · 剥离电缆相移',
        description:
          '测试前先用短路、开路、50 Ω 匹配负载校准件标定电缆端面，将测量参考面精准推进至天线 SMA 端口。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 24, elevationDeg: 28, distance: 5.4, target: { x: 0.05, y: 0.45, z: 0.72 } },
        sweepDeltaAzimuthDeg: -32,
      },
    ],
  },

  'monopole-ground': {
    id: 'monopole-ground',
    nameZh: '四分之一波长镜像单极子（GP 天线）',
    nameEn: 'Quarter-Wave Ground-Plane Monopole (GP Antenna)',
    chapterRef: '第 4 章 · §4.2',
    frequencyLabel: 'VHF / UHF · 30 MHz – 2.5 GHz',
    gainLabel: '≈ 5.15 dBi（镜像上半空间聚焦）',
    polarizationLabel: '垂直线极化 · 水平 360° 全向',
    beamwidthLabel: '贴地半甜甜圈 · 顶空零点',
    patternTitle: '上半空间镜像半甜甜圈立体方向图',
    cinemaDurationSec: 8.4,
    facesFrontNormal: false,
    viewPresets: {
      oblique: { azimuthDeg: 40, elevationDeg: 22, distance: 5.6, target: { x: 0, y: 0.95, z: 0 } },
      front: { azimuthDeg: 6, elevationDeg: 14, distance: 5.8, target: { x: 0, y: 0.95, z: 0 } },
      top: { azimuthDeg: 24, elevationDeg: 62, distance: 6.2, target: { x: 0, y: 0.72, z: 0 } },
    },
    parts: [
      {
        id: 'vertical-whip',
        label: 'λ/4 垂直振子',
        title: '四分之一波长不锈钢垂直辐射振子与镜像上半球',
        metric: '物理高度仅 λ/4 · 增益较半波偶极子提升 3 dB',
        description:
          '能量全部折返并汇聚至地网以上的上半空间，形成 360° 水平全向、贴地起飞的立体半甜甜圈波束，正顶空存在严格辐射零点。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 42, elevationDeg: 24, distance: 5.1, target: { x: 0, y: 1.05, z: 0 } },
        sweepDeltaAzimuthDeg: -34,
      },
      {
        id: 'drooping-radials',
        label: '45° 下倾地网',
        title: '四根 45° 下倾辐射地网杆与 50 Ω 阻抗抬升',
        metric: '理想水平地 36.5 Ω → 下倾 45° 精确拉升至 ~50 Ω',
        description:
          '底座对称伸出四根 λ/4 金属地网杆构成等效镜像面；将其下倾 45° 即可在不加额外匹配器的情况下直连 50 Ω 同轴馈线。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -36, elevationDeg: 18, distance: 4.3, target: { x: 0, y: 0.75, z: 0 } },
        sweepDeltaAzimuthDeg: 32,
      },
      {
        id: 'ptfe-feed',
        label: 'PTFE 同轴馈点',
        title: '聚四氟乙烯绝缘套筒与非平衡同轴直馈',
        metric: '天然非平衡端口 · 无需外置巴伦（Balun）',
        description:
          '内导体经白色 PTFE 绝缘套筒驱动垂直振子，外屏蔽层直连黄铜底座与四根地网，是车载与基站最经典的全向架构。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 22, elevationDeg: 46, distance: 5.6, target: { x: 0, y: 0.85, z: 0 } },
        sweepDeltaAzimuthDeg: -38,
      },
    ],
  },

  'log-periodic': {
    id: 'log-periodic',
    nameZh: '对数周期偶极子阵（LPDA）',
    nameEn: 'Log-Periodic Dipole Array (LPDA)',
    chapterRef: '第 4 章 · §4.6',
    frequencyLabel: '30 MHz – 6 GHz（10:1 超宽带）',
    gainLabel: '8 – 10.5 dBi（全频段平坦）',
    polarizationLabel: '水平线极化 · 倒相集合馈线',
    beamwidthLabel: 'HPBW ≈ 58° · 活动区随频滑动',
    patternTitle: '朝向最短振子端（+Z）的恒定宽带端射主瓣',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 50, elevationDeg: 24, distance: 6.2, target: { x: 0, y: 0.92, z: 0.3 } },
      front: { azimuthDeg: 10, elevationDeg: 18, distance: 6.3, target: { x: 0, y: 0.92, z: 0.15 } },
      top: { azimuthDeg: 24, elevationDeg: 66, distance: 6.5, target: { x: 0, y: 0.72, z: 0.2 } },
    },
    parts: [
      {
        id: 'active-region',
        label: 'λ/2 活动辐射区',
        title: '频率变化时沿等比振子列滑动的“活动辐射区”',
        metric: '比例因子 τ = 0.86 · 仅局部谐振振子参与辐射',
        description:
          '动画中暖橙色高亮区沿阵面滑动：高频时前端短振子谐振，低频时后段长振子接力，从而在 10:1 带宽内维持近乎恒定的方向图与驻波。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 52, elevationDeg: 26, distance: 5.5, target: { x: 0, y: 0.92, z: 0.45 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'apex-feed',
        label: '顶端同轴馈电',
        title: '双铝方管交叉倒相集合馈线与短端馈口',
        metric: '从最短振子端馈入 · 相邻单元 180° 倒相后向辐射',
        description:
          '信号由前端最短振子处进入平行双馈杆，能量先穿过短振子传输区到达谐振活动区，并朝前端（+Z）定向端射。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -46, elevationDeg: 22, distance: 4.8, target: { x: 0, y: 0.94, z: 0.72 } },
        sweepDeltaAzimuthDeg: 26,
      },
      {
        id: 'broadband-lobe',
        label: 'EMC 宽带全览',
        title: '自相似等比几何结构与平滑单向立体主瓣',
        metric: '前后比 > 15 dB · EMC 3 米法半暗室标准天线',
        description:
          '后排更长振子天然充当反射屏，压低尾部后瓣，单副天线即可连续完成多倍频程辐射骚扰扫频认证。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 32, elevationDeg: 54, distance: 6.2, target: { x: 0, y: 0.85, z: 0.2 } },
        sweepDeltaAzimuthDeg: -36,
      },
    ],
  },

  'planar-spiral': {
    id: 'planar-spiral',
    nameZh: '阿基米德螺旋与等角（对数）螺旋天线',
    nameEn: 'Archimedean & Equiangular Planar Spiral Antennas',
    chapterRef: '第 4 章 · §4.6',
    frequencyLabel: '0.5 – 40 GHz（10:1 超宽带）',
    gainLabel: '3 – 5 dBic（带吸波背腔单向）',
    polarizationLabel: '超宽带纯圆极化（AR < 2 dB）',
    beamwidthLabel: 'HPBW ≈ 75° · 宽波束单向圆极化',
    patternTitle: '单向宽波束圆极化立体穹顶 + 旋转行进波',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 44, elevationDeg: 24, distance: 5.8, target: { x: 0, y: 0.92, z: 0.25 } },
      front: { azimuthDeg: 6, elevationDeg: 18, distance: 5.8, target: { x: 0, y: 0.92, z: 0.1 } },
      top: { azimuthDeg: 20, elevationDeg: 58, distance: 6.2, target: { x: 0, y: 0.72, z: 0.2 } },
    },
    parts: [
      {
        id: 'archimedean-disc',
        label: '阿基米德螺旋',
        title: '等距等宽双臂自互补阿基米德螺旋（r = aφ）',
        metric: '铜带/缝宽 1:1 自互补 · Babinet 理论阻抗 ≈ 188.5 Ω',
        description:
          '左侧 F4B 介质圆盘上蚀刻等宽铜带与缝隙，满足巴比涅自互补定理，全频段输入阻抗几乎不随频率漂移，工作环周长恒为 C ≈ 1λ。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: -38, elevationDeg: 24, distance: 4.4, target: { x: -1.1, y: 0.94, z: 0.35 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'equiangular-disc',
        label: '等角对数螺旋',
        title: '纯角度决定的等角（对数）螺旋（r = r₀ eᵃᵠ）',
        metric: '拉姆齐非频变原理 · 臂宽随半径指数展宽',
        description:
          '右侧等角螺旋几何形状完全由角度定义、无特征绝对尺寸；绿色旋转波束直观展示其前向宽波束纯圆极化辐射特性。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: 46, elevationDeg: 24, distance: 4.4, target: { x: 1.1, y: 0.94, z: 0.35 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'cavity-backed',
        label: '吸波背腔对比',
        title: '圆柱铝壳吸波背腔与双圆盘立体圆极化穹顶',
        metric: '背腔消除后向辐射 · 实现 75° 单向宽波束侦察',
        description:
          '旋转至斜侧视角可见圆盘后方的铝合金吸波背腔将双向辐射转化为单向宽波束，广泛用于宽带电子侦察与比相测向阵。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 34, elevationDeg: 22, distance: 6.0, target: { x: 0, y: 0.9, z: 0.3 } },
        sweepDeltaAzimuthDeg: -42,
      },
    ],
  },

  'phased-array': {
    id: 'phased-array',
    nameZh: '瓦片式有源相控阵天线（AESA）',
    nameEn: 'Active Electronically Scanned Array (AESA)',
    chapterRef: '第 5 章 · §5.9',
    frequencyLabel: 'X / Ku / Ka 波段 · 8 – 40 GHz',
    gainLabel: '22 – 42 dBi（64+ T/R 瓦片）',
    polarizationLabel: '双线极化 / 电控可重构圆极化',
    beamwidthLabel: '±60° 无机械转动微秒级电扫',
    patternTitle: '实时动态电扫铅笔波束 + 均匀阵栅瓣/副瓣结构',
    cinemaDurationSec: 8.8,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 52, elevationDeg: 22, distance: 6.2, target: { x: 0, y: 1.05, z: 0.65 } },
      front: { azimuthDeg: 8, elevationDeg: 16, distance: 6.4, target: { x: 0, y: 1.05, z: 0.35 } },
      top: { azimuthDeg: 26, elevationDeg: 62, distance: 6.6, target: { x: 0, y: 0.82, z: 0.65 } },
    },
    parts: [
      {
        id: 'beam-steering',
        label: '无惯性电扫波束',
        title: '数字移相梯度驱动的实时电子扫描铅笔主瓣',
        metric: 'd = 0.5λ 间距 · 微秒级切换指向 · 零机械惯量',
        description:
          '无需转动阵列本体，仅改变 8×8 阵元间的线性递进相位差 Δφ，高增益窄铅笔主瓣即在空间中平滑扫掠，并伴随清晰的阵列副瓣格网。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 56, elevationDeg: 20, distance: 5.8, target: { x: 0, y: 1.06, z: 0.85 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'tile-grid',
        label: '8×8 镀金瓦片阵面',
        title: '半波长密排陶瓷微带辐射瓦片与独立 GaN T/R',
        metric: '64 路独立收发通道 · 单点失效优雅降级',
        description:
          '每块镀金辐射单元背后直连独立的氮化镓功放与数字移相芯片，半波长间距严格压制 ±60° 扫描锥内的栅瓣。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -42, elevationDeg: 24, distance: 4.8, target: { x: 0, y: 1.06, z: 0.35 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'heatsink-back',
        label: '背板散热与波控',
        title: '高密度铝制散热鳍片与分布式波束控制背板',
        metric: '高热流密度液/风冷散热 · 同步时钟与校准总线',
        description:
          '转至阵面侧后方可见密集铝质散热鳍片与一体化背板，承担数十瓦级有源 T/R 通道的连续热耗散。',
        accentHex: '#133f40',
        camera: { azimuthDeg: -124, elevationDeg: 24, distance: 5.4, target: { x: 0, y: 1.0, z: 0 } },
        sweepDeltaAzimuthDeg: 34,
      },
    ],
  },

  'pyramidal-horn': {
    id: 'pyramidal-horn',
    nameZh: '标准增益角锥 / 脊波导喇叭天线',
    nameEn: 'Standard-Gain Pyramidal Horn Antenna',
    chapterRef: '第 6 章 · §6.3',
    frequencyLabel: 'X 波段 WR-90 · 8.2 – 12.4 GHz',
    gainLabel: '15 – 20 dBi（计量精度 ±0.2 dB）',
    polarizationLabel: '高纯度垂直线极化（XPD > 30 dB）',
    beamwidthLabel: 'HPBW ≈ 24° · 矩形口径 sinc 旁瓣',
    patternTitle: '矩形口径二维傅里叶主瓣 + E/H 面交叉旁瓣',
    cinemaDurationSec: 8.4,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 50, elevationDeg: 22, distance: 5.8, target: { x: 0, y: 0.92, z: 0.6 } },
      front: { azimuthDeg: 8, elevationDeg: 16, distance: 6.0, target: { x: 0, y: 0.92, z: 0.3 } },
      top: { azimuthDeg: 24, elevationDeg: 62, distance: 6.2, target: { x: 0, y: 0.72, z: 0.6 } },
    },
    parts: [
      {
        id: 'horn-aperture',
        label: '渐扩口径波束',
        title: '矩形角锥口径三维主瓣与正交 E/H 面旁瓣',
        metric: '377 Ω 自由空间平滑阻抗渐变 · 近 100% 辐射效率',
        description:
          '全金属渐扩喇叭腔体将波导内 TE₁₀ 导行波平滑过渡到自由空间，远场方向图呈现饱满的矩形口径主瓣与对称十字分布旁瓣。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 54, elevationDeg: 20, distance: 5.4, target: { x: 0, y: 0.92, z: 0.78 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'waveguide-flange',
        label: 'WR-90 法兰馈口',
        title: '四螺栓 UG-39/U 标准波导法兰与 SMA 转换器',
        metric: '宽壁垂直探针激励 TE₁₀ 主模 · 千瓦级脉冲功率容量',
        description:
          '喉部衔接标准四螺栓金属法兰与波导-同轴转换器，顶部镀金 SMA 探针深入波导宽壁激励高纯度单模传输。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -50, elevationDeg: 24, distance: 4.5, target: { x: 0, y: 0.92, z: -0.35 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'phase-error',
        label: '二次相位前沿',
        title: '口面柱面波前与最佳喇叭张角约束',
        metric: '边缘相位差 s ≤ 0.25 · t ≤ 0.375 黄金增益条件',
        description:
          '从俯视与侧前视角观察由喉部向外传播的橙色等相波前：合理张角让口面中心与边缘相位差受控，实现标定级精准增益。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 30, elevationDeg: 54, distance: 5.8, target: { x: 0, y: 0.85, z: 0.55 } },
        sweepDeltaAzimuthDeg: -34,
      },
    ],
  },

  'offset-parabolic': {
    id: 'offset-parabolic',
    nameZh: '偏置抛物面卫星接收天线',
    nameEn: 'Offset Parabolic Reflector Antenna',
    chapterRef: '第 6 章 · §6.5',
    frequencyLabel: 'Ku / Ka 卫星广播 · 10.7 – 30 GHz',
    gainLabel: '35 – 46 dBi（零遮挡效率 ηb = 100%）',
    polarizationLabel: '双线 / 圆极化 LNB 低噪变频馈源',
    beamwidthLabel: '极低近轴旁瓣 · 抗积雪陡立碟面',
    patternTitle: '无遮挡高纯度艾里铅笔波束 + 偏置折反射光路',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 56, elevationDeg: 20, distance: 6.4, target: { x: 0, y: 1.32, z: 0.62 } },
      front: { azimuthDeg: 10, elevationDeg: 15, distance: 6.5, target: { x: 0, y: 1.32, z: 0.25 } },
      top: { azimuthDeg: 28, elevationDeg: 58, distance: 6.8, target: { x: 0, y: 1.0, z: 0.62 } },
    },
    parts: [
      {
        id: 'zero-blockage',
        label: '零遮挡偏置光路',
        title: '母抛物面非对称截角与 100% 无遮挡平行出射',
        metric: '遮挡效率 ηb = 100% · 第一旁瓣再压低 4–6 dB',
        description:
          '只保留完整母抛物面的上半区域，出射平行波束（青色光路）从 LNB 馈源正上方彻底避让飞出，消除中心阴影与回波驻波。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: 60, elevationDeg: 18, distance: 5.8, target: { x: 0, y: 1.34, z: 0.72 } },
        sweepDeltaAzimuthDeg: -26,
      },
      {
        id: 'offset-pencil',
        label: '高纯度铅笔主瓣',
        title: '满足邻星干扰规范的超净三维卫星铅笔波束',
        metric: 'HPBW ≈ 1.8°–3° · 同步轨道 Ku/Ka 宽带接收',
        description:
          '没有副面与三脚撑杆的二次散射干扰，出射艾里铅笔主瓣极其纯净，旁瓣裙显著收敛，避免串扰相邻 2° 轨位卫星。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: -52, elevationDeg: 22, distance: 5.9, target: { x: 0, y: 1.34, z: 0.92 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'lnb-boom',
        label: '下悬臂 LNB 馈源',
        title: '单下悬臂 LNB 聚焦与近乎直立的防积雪碟面',
        metric: '高仰角接收时碟面陡立 · 天然抗雨雪滞留',
        description:
          '单根弯曲下悬臂将 LNB 低噪声高频头精确定位于母抛物面焦点，俯仰接收高空卫星时反射面仍近似直立。',
        accentHex: '#133f40',
        camera: { azimuthDeg: -115, elevationDeg: 22, distance: 5.8, target: { x: 0, y: 1.25, z: 0.1 } },
        sweepDeltaAzimuthDeg: 32,
      },
    ],
  },

  'reflectarray-transmitarray': {
    id: 'reflectarray-transmitarray',
    nameZh: '平面反射阵与透射阵天线',
    nameEn: 'Planar Reflectarray & Spatial-Fed Phase Array',
    chapterRef: '第 6 章 · §6.5',
    frequencyLabel: 'X / Ku / Ka / 毫米波 · 8 – 300 GHz',
    gainLabel: '28 – 42 dBi（平面折叠口径）',
    polarizationLabel: '双环移相单元 · 空间馈电低损耗',
    beamwidthLabel: '平板等效抛物面相位准直',
    patternTitle: '平面双环阵列相位补偿准直出的高增益铅笔主瓣',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 54, elevationDeg: 22, distance: 6.2, target: { x: 0, y: 1.15, z: 0.6 } },
      front: { azimuthDeg: 8, elevationDeg: 16, distance: 6.2, target: { x: 0, y: 1.15, z: 0.25 } },
      top: { azimuthDeg: 24, elevationDeg: 60, distance: 6.6, target: { x: 0, y: 0.9, z: 0.6 } },
    },
    parts: [
      {
        id: 'double-ring-cells',
        label: '渐变双环移相面',
        title: 'Rogers 高频平板上 9×9 镀金同心双环移相单元',
        metric: 'Φmn = k₀(Rmn − r·û₀) · 360° 连续相位补偿',
        description:
          '平直白色 PCB 阵面通过由中心向边缘渐变的镀金双环尺寸引入精确反射相移，以一块纯平电路板实现弯曲抛物面的电磁聚焦。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: -42, elevationDeg: 22, distance: 4.8, target: { x: 0, y: 1.16, z: 0.35 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'spatial-feed',
        label: '喇叭空间馈电光路',
        title: '偏置黄铜角锥喇叭空间馈电与无损波程准直',
        metric: '免除微带功分网络插损 · 深空 6U 立方星可折叠架构',
        description:
          '侧支架托举的黄铜角锥喇叭以球面波照射整张平板，青色反射光路直观展示球面波如何被平坦阵面准直为等相平行平面波。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: 58, elevationDeg: 20, distance: 5.8, target: { x: 0, y: 1.16, z: 0.78 } },
        sweepDeltaAzimuthDeg: -26,
      },
      {
        id: 'collimated-beam',
        label: '准直铅笔主瓣',
        title: '平面口径合成的锐利高增益立体波束',
        metric: '支持赋形波束与折叠展开 · 兼得抛物面与 PCB 优势',
        description:
          '从侧前高位纵览整幅平板反射阵：空间馈电避免了毫米波微带线巨额损耗，出射波束与同等口径抛物面一样锐利集中。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 34, elevationDeg: 48, distance: 6.2, target: { x: 0, y: 1.05, z: 0.65 } },
        sweepDeltaAzimuthDeg: -36,
      },
    ],
  },

  'slotted-waveguide': {
    id: 'slotted-waveguide',
    nameZh: 'WR-90 波导宽边偏置纵缝阵列天线',
    nameEn: 'WR-90 Offset Broad-Wall Slotted Waveguide Array',
    chapterRef: '第 7 章 · §7.1',
    frequencyLabel: 'X 波段航海雷达 · 9.4 – 10 GHz',
    gainLabel: '18 – 26 dBi（泰勒低副瓣加权）',
    polarizationLabel: '极高纯度线极化（E ⊥ 纵缝长边）',
    beamwidthLabel: '方位极窄（扇形刀片波束）× 俯仰宽',
    patternTitle: '波导纵缝线阵特有的窄方位·宽俯仰扇形立体波束',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 44, elevationDeg: 24, distance: 6.0, target: { x: 0, y: 0.88, z: 0.45 } },
      front: { azimuthDeg: 6, elevationDeg: 18, distance: 6.2, target: { x: 0, y: 0.88, z: 0.2 } },
      top: { azimuthDeg: 18, elevationDeg: 64, distance: 6.4, target: { x: 0, y: 0.72, z: 0.4 } },
    },
    parts: [
      {
        id: 'fan-beam',
        label: '航海扇形刀片波束',
        title: '水平极窄方位分辨 × 垂直宽俯仰覆盖扇形波束',
        metric: '水平 HPBW 极窄辨船 · 垂直宽波束抗风浪横摇',
        description:
          '沿着水平波导长轴排布的 8 条纵缝在水平面急剧压缩波束宽度，而在垂直面保持宽张角，成为船舶航海雷达最具辨识度的刀片状立体方向图。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 48, elevationDeg: 24, distance: 5.6, target: { x: 0, y: 0.88, z: 0.68 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'alternating-slots',
        label: '交替偏置与泰勒加权',
        title: 'λg/2 间距上下交替偏置纵缝与中间大两端小偏心距',
        metric: '±xₙ 交替抵消 180° 反相 · gₙ ∝ sin²(πxₙ/a) 控副瓣',
        description:
          '近看宽壁精铣纵缝：绕中轴线每半波导波长上下交替偏置确保同相叠加，且中部偏心距大、两端偏心距小，自然实现 −30 dB 泰勒低副瓣。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -22, elevationDeg: 32, distance: 4.1, target: { x: 0, y: 0.9, z: 0.1 } },
        sweepDeltaAzimuthDeg: 36,
      },
      {
        id: 'flange-short',
        label: '全金属空腔与法兰',
        title: '无介质全金属铝波导、UG-39/U 法兰与末端短路板',
        metric: '辐射效率 > 85% · 耐受数千瓦雷达脉冲功率',
        description:
          '左侧四螺栓标准波导法兰馈入，右侧金属短路板在 λg/4 处形成驻波激励，把传输线与辐射器合二为一。',
        accentHex: '#133f40',
        camera: { azimuthDeg: -56, elevationDeg: 22, distance: 5.2, target: { x: -0.45, y: 0.88, z: 0.15 } },
        sweepDeltaAzimuthDeg: 34,
      },
    ],
  },

  'microstrip-patch': {
    id: 'microstrip-patch',
    nameZh: '车载 77 GHz 防撞雷达微带贴片阵列（3T4R）',
    nameEn: '77 GHz Automotive FMCW 3T4R Series-Fed Patch Array',
    chapterRef: '第 7 章 · §7.2',
    frequencyLabel: '车载毫米波 · 76 – 81 GHz（λ₀ ≈ 3.9 mm）',
    gainLabel: '单列 14 dBi · 3T4R 12 虚拟通道',
    polarizationLabel: '垂直线极化 · 宽发窄收 MIMO',
    beamwidthLabel: 'TX 宽覆盖多车道 + RX 窄高分辨测角',
    patternTitle: '左侧 TX 宽发扇束（橙）与右侧 RX 窄收波束（青）双立体场',
    cinemaDurationSec: 8.6,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 46, elevationDeg: 24, distance: 5.8, target: { x: 0, y: 1.0, z: 0.45 } },
      front: { azimuthDeg: 6, elevationDeg: 16, distance: 5.8, target: { x: 0, y: 1.0, z: 0.2 } },
      top: { azimuthDeg: 22, elevationDeg: 60, distance: 6.2, target: { x: 0, y: 0.82, z: 0.45 } },
    },
    parts: [
      {
        id: 'tx-rx-beams',
        label: '宽发窄收双波束',
        title: '左侧 3TX 宽发照明波束 vs 右侧 4RX 窄收测角波束',
        metric: '3 × 4 = 12 虚拟阵元 · AEB 自动紧急制动与 ACC 测角',
        description:
          '侧面斜视清晰对照两组并列立体波束：左侧暖橙色发射波束宽广照亮前方多车道，右侧青绿色接收合成波束纤细锐利，精准分辨目标方位角。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 52, elevationDeg: 22, distance: 5.5, target: { x: 0, y: 1.02, z: 0.72 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'chebyshev-taper',
        label: '切比雪夫渐变贴片',
        title: '中间宽两端窄的 8 节串馈沉金微带贴片列',
        metric: '单层 Rogers RO3003 · 贴片宽度渐变压低俯仰副瓣',
        description:
          '每列 8 片沉金微带贴片由中心细线串联，无需繁杂功分网，仅凭贴片宽度按切比雪夫分布渐变即可压低 −20 dB 俯仰地面杂波副瓣。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -36, elevationDeg: 24, distance: 4.3, target: { x: -0.1, y: 1.04, z: 0.25 } },
        sweepDeltaAzimuthDeg: 32,
      },
      {
        id: 'mmic-via-fence',
        label: 'MMIC 与过孔隔离墙',
        title: '底部 77 GHz QFN 毫米波雷达芯片与中央双排过孔墙',
        metric: '45° 切角低反射微带线 · 双排接地过孔抑收发串扰',
        description:
          '板面中央以双排金属化接地过孔隔离发射与接收阵列，底部单颗 77 GHz MMIC 芯片经等长折角微带线直馈各列。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 24, elevationDeg: 44, distance: 5.2, target: { x: 0, y: 0.92, z: 0.35 } },
        sweepDeltaAzimuthDeg: -34,
      },
    ],
  },

  'pifa-terminal': {
    id: 'pifa-terminal',
    nameZh: '旗舰手机灵犀多频金属边框与倒 F（IFA / PIFA）天线',
    nameEn: 'Flagship Smartphone Lingxi Metal-Frame Bezel & IFA/PIFA Antenna',
    chapterRef: '第 7 章 · §7.6',
    frequencyLabel: '5G Sub-6 / Wi-Fi 7 / 卫星通信 · 0.7 – 6 GHz',
    gainLabel: '−1 – +3 dBi（高 TRP 全向覆盖）',
    polarizationLabel: '混合极化 · 灵犀双模边框 4×4 MIMO 分集',
    beamwidthLabel: '近全向覆盖 + 屏幕侧低 SAR 屏蔽',
    patternTitle: '旗舰星环灵犀边框天线近全向包络（背屏低 SAR 偏置）',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    viewPresets: {
      oblique: { azimuthDeg: 32, elevationDeg: 22, distance: 4.8, target: { x: 0, y: 1.02, z: 0 } },
      front: { azimuthDeg: 6, elevationDeg: 14, distance: 4.6, target: { x: 0, y: 1.02, z: 0 } },
      top: { azimuthDeg: 26, elevationDeg: 58, distance: 5.2, target: { x: 0, y: 0.92, z: 0 } },
    },
    parts: [
      {
        id: 'bezel-ifa',
        label: '星环与灵犀边框',
        title: '钛金属中框断缝、星环顶部铜金 FPC 灵犀天线与金弹片馈电',
        metric: '1.5 mm 极限净空 · 多指金弹片馈点 + 纳米注塑断点',
        description:
          '圆润香槟钛金属中框经白色纳米注塑断缝切分为独立多频辐射臂；绕行居中星环多摄模组与两侧内沿的铜金 FPC 灵犀天线带，借多排金色馈电弹片与接地短柱直连射频主板。',
        accentHex: '#c87228',
        camera: { azimuthDeg: 28, elevationDeg: 20, distance: 4.1, target: { x: 0.04, y: 1.24, z: 0.06 } },
        sweepDeltaAzimuthDeg: -26,
      },
      {
        id: 'low-sar-pattern',
        label: '低 SAR 近全向场',
        title: '射频主板地平面与屏蔽罩压低屏幕侧人脑 SAR',
        metric: '适应横竖屏与单双手握持 · 辐射主包络向机身背侧与外周展开',
        description:
          '开启三维立体方向图可见：深绿射频主板与大面积银色 EMI 屏蔽罩有效抑制面向 OLED 屏幕一侧的近场能量，将 5G/卫星辐射主瓣优雅推向机身背侧与四周空间。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -42, elevationDeg: 22, distance: 5.1, target: { x: 0, y: 1.02, z: 0 } },
        sweepDeltaAzimuthDeg: 32,
      },
      {
        id: 'mimo-chassis',
        label: '内部射频剖视',
        title: '深绿 RF 主板屏蔽罩、石墨电池无线充电铜线圈与底框断缝',
        metric: 'ECC < 0.1 · 孔径调谐开关实时补偿手握失谐',
        description:
          '沿机身中下部透视可见高密度深绿主板、银色屏蔽罩、石墨电池表面精密螺旋铜线圈以及底部 Type-C 扬声器腔体两侧对称注塑断点，共同撑起整机 4×4 MIMO。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 44, elevationDeg: 28, distance: 4.4, target: { x: 0, y: 0.84, z: 0.04 } },
        sweepDeltaAzimuthDeg: -34,
      },
    ],
  },

  'massive-mimo': {
    id: 'massive-mimo',
    nameZh: '5G 64T64R Massive MIMO 有源基站（AAU）',
    nameEn: '5G 64T64R Massive MIMO Active Antenna Unit (AAU)',
    chapterRef: '第 8 章 · §8.1',
    frequencyLabel: '5G n78 / n79 · 3.5 / 4.9 GHz',
    gainLabel: '64T 赋形业务波束 24 – 26 dBi',
    polarizationLabel: '±45° 双极化 8×8 正交密排阵面',
    beamwidthLabel: '多用户 3D 空分复用（MU-MIMO）',
    patternTitle: '同频同时隙指向 3 位空间用户的三维多波束赋形',
    cinemaDurationSec: 8.8,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 52, elevationDeg: 20, distance: 6.5, target: { x: 0, y: 1.15, z: 0.7 } },
      front: { azimuthDeg: 10, elevationDeg: 16, distance: 6.6, target: { x: 0, y: 1.15, z: 0.35 } },
      top: { azimuthDeg: 26, elevationDeg: 60, distance: 6.8, target: { x: 0, y: 0.88, z: 0.7 } },
    },
    parts: [
      {
        id: 'mu-mimo-beams',
        label: '3D 多用户赋形',
        title: '同频同时隙指向高层室内、中层与街道的三束独立窄波束',
        metric: '单小区频谱效率提升 5–10× · 彻底消除高楼“灯下黑”',
        description:
          '拆去天线罩的竖立 AAU 同时射出三束彼此空间隔离的窄铅笔业务波束（上仰覆盖高楼、平射覆盖中区、下倾直达街道终端），直观展现 MU-MIMO 空分复用。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 58, elevationDeg: 18, distance: 6.1, target: { x: 0, y: 1.16, z: 0.95 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'dual-pol-troughs',
        label: '±45° 反射腔阵面',
        title: '8 道升起铝反射腔槽与 0.5λ 密排 ±45° 双极化偶极子',
        metric: '列间隔离墙抑互耦 · 每单元顶配寄生引向片展宽频带',
        description:
          '一体压铸铝背板起筋形成 8 条竖直隔离槽，内部整齐密排带方形引向片的 ±45° 正交双极化振子，保障 64 路独立空间自由度。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -40, elevationDeg: 22, distance: 4.8, target: { x: 0, y: 1.18, z: 0.25 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'aau-cooling',
        label: '压铸散热与背板',
        title: '紧凑竖立式自然风冷散热鳍片与 64 路有源收发一体机',
        metric: '去长馈线插损 · 实时通道幅相自校准网络',
        description:
          '紧贴反射背板之后即为高密度深色压铸散热鳍片与 64T64R 数字预编码主机，无外露射频馈线。',
        accentHex: '#133f40',
        camera: { azimuthDeg: -126, elevationDeg: 22, distance: 5.8, target: { x: 0, y: 1.12, z: -0.05 } },
        sweepDeltaAzimuthDeg: 34,
      },
    ],
  },

  'anechoic-chamber': {
    id: 'anechoic-chamber',
    nameZh: '微波全电波暗室与多体制 OTA 天线测量',
    nameEn: 'Full Anechoic Chamber & Rotary AUT OTA Measurement',
    chapterRef: '第 8 章 · §8.4',
    frequencyLabel: '100 MHz – 300 GHz 全微波暗室',
    gainLabel: '静区反射电平 −45 至 −60 dB',
    polarizationLabel: '全极化幅度/相位 360° 转台扫描',
    beamwidthLabel: '远场 2D²/λ 静区 · 无反射自由空间',
    patternTitle: '转台中心待测天线（AUT）360° 扫描与立体方向图重建',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    viewPresets: {
      oblique: { azimuthDeg: 40, elevationDeg: 24, distance: 6.4, target: { x: 0, y: 0.92, z: 0.1 } },
      front: { azimuthDeg: 6, elevationDeg: 18, distance: 6.5, target: { x: 0, y: 0.92, z: 0.1 } },
      top: { azimuthDeg: 22, elevationDeg: 60, distance: 6.8, target: { x: 0, y: 0.72, z: 0.1 } },
    },
    parts: [
      {
        id: 'aut-turntable',
        label: '转台与相位中心',
        title: '精密二维旋转测试台与中心待测阵列（AUT）实时扫描',
        metric: '方位 −180° 至 +180° 连续转台 · 实时采集 3D EIRP/TRP',
        description:
          '待测天线相位中心精确锚定在低散射旋转平台圆心，平台缓慢自转时实时重建出完整的三维立体方向图包络。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 44, elevationDeg: 24, distance: 5.0, target: { x: 0.65, y: 0.96, z: 0 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'quiet-zone',
        label: '发射喇叭与静区',
        title: '标准增益发射喇叭与远场准平面波静区链路',
        metric: '测试距离 R ≥ 2D²/λ · 边缘相位误差 < 22.5°',
        description:
          '左侧发射端架设可旋极化的标准增益黄铜喇叭，向右侧静区平台发射均匀准平面测试波，用于绝对增益比对与交叉极化测量。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -42, elevationDeg: 22, distance: 5.8, target: { x: -0.35, y: 0.96, z: 0.1 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'absorber-wedges',
        label: '碳载尖劈吸波壁',
        title: '深蓝碳载聚氨酯尖劈吸波材料阵列（室内自由空间）',
        metric: '渐缩阻抗匹配 · 多次内反射衰减 > 45 dB',
        description:
          '墙面、地面与顶棚密铺棱锥状碳载吸波尖劈，将撞击室壁的杂散电磁波经多次倾斜反射逐步吸收为微弱热能，复刻无限自由空间。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 24, elevationDeg: 30, distance: 6.4, target: { x: 0, y: 0.9, z: -0.2 } },
        sweepDeltaAzimuthDeg: -36,
      },
    ],
  },

  'ris-metasurface': {
    id: 'ris-metasurface',
    nameZh: '变容二极管动态超表面天线（MSA / RIS）',
    nameEn: 'Varactor-Loaded Dynamic Metasurface Antenna & RIS',
    chapterRef: '第 12 章 · §12.5',
    frequencyLabel: 'X / Ku / Ka / 28 GHz 毫米波',
    gainLabel: '20 – 35 dBi（零移相器全息电扫）',
    polarizationLabel: '连续模拟反偏压全息漏波调制',
    beamwidthLabel: '10 mm 超薄平板 · 毫瓦级偏压电扫',
    patternTitle: '变容二极管全息表面阻抗调制出的动态电扫铅笔主瓣',
    cinemaDurationSec: 8.8,
    facesFrontNormal: true,
    viewPresets: {
      oblique: { azimuthDeg: 48, elevationDeg: 26, distance: 5.8, target: { x: 0, y: 0.92, z: 0.4 } },
      front: { azimuthDeg: 8, elevationDeg: 22, distance: 6.0, target: { x: 0, y: 0.92, z: 0.2 } },
      top: { azimuthDeg: 20, elevationDeg: 64, distance: 6.2, target: { x: 0, y: 0.72, z: 0.3 } },
    },
    parts: [
      {
        id: 'holographic-beam',
        label: '全息漏波电扫',
        title: '单口波导馈电 + 全息表面阻抗合成的动态扫描主瓣',
        metric: '零 T/R 移相芯片 · 连续模拟相位调谐抑制量化栅瓣',
        description:
          '参考导行波在超薄平板波导内推进，各亚波长 cELC 缝隙上的变容二极管按全息干涉条纹调制表面阻抗，从平板法向实时扫出锐利窄波束。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 54, elevationDeg: 24, distance: 5.4, target: { x: 0, y: 1.05, z: 0.55 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'celc-varactors',
        label: 'cELC 变容超原子',
        title: '12×12 亚波长镀金互补谐振缝隙与微米级变容结',
        metric: '反偏直流功耗毫瓦级 · 连续调谐电容避开 1-bit 3.9 dB 损耗',
        description:
          '近看镜面平整的白色 Rogers 介质板：数百个亚波长镀金 cELC 超原子缝隙由微米级变容二极管桥接，通过琥珀色 FPC 排线独立施加偏压。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -38, elevationDeg: 38, distance: 4.3, target: { x: 0, y: 0.62, z: 0.1 } },
        sweepDeltaAzimuthDeg: 32,
      },
      {
        id: 'waveguide-fpc',
        label: '薄型波导与 FPC',
        title: '10 mm 缎面铝平面波导腔、侧边 SMA 与琥珀 FPC 排线',
        metric: 'Kymeta 动中通 / Echodyne 雷达 / 6G 立面 RIS 补盲',
        description:
          '侧边单只镀金 2.92 mm SMA 接口即可馈亮整块平板口径，另一侧柔性偏压排线完成波束重构，彻底改写传统相控阵的成本与厚度上限。',
        accentHex: '#133f40',
        camera: { azimuthDeg: -115, elevationDeg: 28, distance: 5.2, target: { x: 0, y: 0.72, z: 0.05 } },
        sweepDeltaAzimuthDeg: 36,
      },
    ],
  },

  'prop-los-hsr': {
    id: 'prop-los-hsr',
    nameZh: '视距传播（LOS）：菲涅耳余隙与高铁龙伯透镜',
    nameEn: 'LOS First Fresnel Zone & HSR Luneburg Lens Corridor',
    chapterRef: '第 9 章 · §9.2 · §9.3',
    frequencyLabel: '5G Sub-6 / 微波中继 · 0.7 – 40 GHz',
    gainLabel: '视距 1 – 50 km · 0.6 r₁ 余隙判据',
    polarizationLabel: '宏站板状 / 微波抛物面 / 龙伯球透镜',
    beamwidthLabel: '第一菲涅耳椭球 + 双向走廊窄波束',
    patternTitle: '第一菲涅耳椭球立体余隙、地面双径与高铁龙伯窄波束',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    isPropagationScene: true,
    viewPresets: {
      oblique: { azimuthDeg: 32, elevationDeg: 24, distance: 7.0, target: { x: 0, y: 0.88, z: 0 } },
      front: { azimuthDeg: 4, elevationDeg: 16, distance: 7.0, target: { x: 0, y: 0.88, z: 0 } },
      top: { azimuthDeg: 18, elevationDeg: 62, distance: 7.2, target: { x: 0, y: 0.6, z: 0 } },
    },
    parts: [
      {
        id: 'fresnel-ellipsoid',
        label: '第一菲涅耳椭球',
        title: '两山脊铁塔间的三维第一菲涅耳区与 0.6 r₁ 净空余隙',
        metric: '半透明青色椭球避开山顶树冠 · 保住自由空间损耗基准',
        description:
          '微波视距不是一条几何细线，而是三维雪茄状的第一菲涅耳椭球；只要山丘障碍物不侵入 0.6 r₁ 半径，直射能量就能近乎无损穿越山谷。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: 34, elevationDeg: 22, distance: 6.4, target: { x: 0, y: 1.05, z: -0.35 } },
        sweepDeltaAzimuthDeg: -32,
      },
      {
        id: 'two-ray-bounce',
        label: '谷底双径干涉',
        title: '直射波与谷底地面反射波构成的双径相干干涉',
        metric: '破折点 dᵦ = 4hₜhᵣ/λ 之后损耗转为 d⁴ 急剧衰减',
        description:
          '金色射线经平坦谷底路面产生近 180° 反相反射抵达接收塔，与空中直射波叠加形成周期性干涉峰谷。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: -34, elevationDeg: 18, distance: 6.2, target: { x: 0, y: 0.68, z: -0.15 } },
        sweepDeltaAzimuthDeg: 30,
      },
      {
        id: 'luneburg-hsr',
        label: '高铁龙伯球透镜',
        title: '高铁高架桥龙伯球形渐变折射率透镜双向窄波束覆盖',
        metric: 'n(r) = √(2 − r²/R²) · 沿铁轨双向超远纵深聚焦',
        description:
          '前景高铁高架桥旁单管塔顶安装两只白色球形龙伯透镜，沿铁路线双向射出狭长高增益笔形波束穿透车厢，大幅延长单站纵深覆盖。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 44, elevationDeg: 24, distance: 5.4, target: { x: 0.25, y: 0.72, z: 1.1 } },
        sweepDeltaAzimuthDeg: -36,
      },
    ],
  },

  'prop-ground-wave': {
    id: 'prop-ground-wave',
    nameZh: '地波传播与高频地波超视距雷达（HFSWR）',
    nameEn: 'Coastal Ground Surface-Wave & HFSWR Over-the-Horizon Radar',
    chapterRef: '第 9 章 · §9.5',
    frequencyLabel: '高频 HF 地波 · 3 – 30 MHz',
    gainLabel: '海面超视距 200 – 400 km（200 海里）',
    polarizationLabel: '严格垂直极化 · 10 元海岸单极子阵',
    beamwidthLabel: '紧贴弯曲海面绕射越过光学地平线',
    patternTitle: '贴弯曲海面绕射的垂直极化地表面波前与超视距回波',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    isPropagationScene: true,
    viewPresets: {
      oblique: { azimuthDeg: 34, elevationDeg: 22, distance: 6.8, target: { x: 0.1, y: 0.78, z: 0 } },
      front: { azimuthDeg: 4, elevationDeg: 14, distance: 6.8, target: { x: 0.1, y: 0.78, z: 0 } },
      top: { azimuthDeg: 20, elevationDeg: 60, distance: 7.2, target: { x: 0.1, y: 0.5, z: 0 } },
    },
    parts: [
      {
        id: 'surface-diffraction',
        label: '贴海面曲率绕射',
        title: '垂直极化地表面波紧贴弯曲地球海面越过光学视距',
        metric: '海水高电导率 σ ≈ 4–5 S/m · 全天候穿透地平线盲区',
        description:
          '白色虚线代表直冲太空的光学视距边界；下方青色垂直极化地表面波前紧贴地球海面弧度弯曲滑行，轻松绕过地平线探测远洋舰船。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: 32, elevationDeg: 20, distance: 6.2, target: { x: 0.2, y: 0.78, z: 0.1 } },
        sweepDeltaAzimuthDeg: -28,
      },
      {
        id: 'coastal-array',
        label: '海岸垂直单极子阵',
        title: '沙滩 10 元细长垂直单极子阵与埋地铜辐射地网',
        metric: '水平极化会被海面短路 · 必须采用垂直极化激发地波',
        description:
          '海岸一线整齐竖立的垂直单极子阵底部铺设径向铜地网，以极低接地损耗高效激发垂直于海面的地表面波。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: -42, elevationDeg: 22, distance: 4.8, target: { x: -1.65, y: 0.65, z: 0 } },
        sweepDeltaAzimuthDeg: 26,
      },
      {
        id: 'oth-vessel',
        label: '地平线外舰机探测',
        title: '视距盲区之外的远洋货轮与超低空目标多普勒回波',
        metric: '200 海里专属经济区全天候预警 · 克服常规微波盲区',
        description:
          '海平面弧度另一侧的远洋货轮与低空巡逻机完全藏在光学地平线之下，但仍被弯曲贴海的地波照亮并反射橙色回波信号。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 46, elevationDeg: 22, distance: 5.4, target: { x: 1.55, y: 0.62, z: 0 } },
        sweepDeltaAzimuthDeg: -34,
      },
    ],
  },

  'prop-troposcatter': {
    id: 'prop-troposcatter',
    nameZh: '对流层散射超视距通信（C 波段双分集）',
    nameEn: 'Tropospheric Scatter Beyond-Line-of-Sight Link',
    chapterRef: '第 10 章 · §10.1',
    frequencyLabel: '主力 C 波段 · 4.4 – 5.0 GHz',
    gainLabel: '单跳 100 – 300 km（路径损耗 ~210 dB）',
    polarizationLabel: '双抛物面空间 + 双极化四重分集',
    beamwidthLabel: '低仰角窄波束交汇于高空公共散射体',
    patternTitle: '掠山低仰角双抛物面窄波束与对流层湍流公共散射体',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    isPropagationScene: true,
    viewPresets: {
      oblique: { azimuthDeg: 28, elevationDeg: 22, distance: 7.0, target: { x: 0, y: 1.08, z: 0 } },
      front: { azimuthDeg: 2, elevationDeg: 14, distance: 7.0, target: { x: 0, y: 1.08, z: 0 } },
      top: { azimuthDeg: 18, elevationDeg: 58, distance: 7.4, target: { x: 0, y: 0.72, z: 0 } },
    },
    parts: [
      {
        id: 'common-volume',
        label: '高空公共散射体',
        title: '对流层 2–4 km 高空大气湍流折射率不均匀公共散射区',
        metric: '低仰角 1°–3° 压缩散射角 θₛ · 微量能量前向折返',
        description:
          '左右两座被巍峨山脉彻底遮断视线的通信站向同一高空湍流云团交叉照射窄波束，折射率起伏将极小比例能量向前散射跨越山脉。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 26, elevationDeg: 20, distance: 6.2, target: { x: 0, y: 1.45, z: 0 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'tx-diversity',
        label: '发射双抛物面阵',
        title: '高原机动站双 3 米 C 波段高增益抛物面空间分集',
        metric: '35–48 dBi 高增益 + 百瓦功放 · 对抗 210 dB 巨额路径损耗',
        description:
          '由于湍流前向散射效率极低，必须以大口径高增益抛物面与大功率功放紧贴山脊线低仰角发射，最大限度减小散射角。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -46, elevationDeg: 22, distance: 5.0, target: { x: -1.85, y: 0.85, z: 0 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'rx-diversity',
        label: '四重分集抗衰落',
        title: '山脉另一侧双抛物面空间/极化四重分集接收站',
        metric: '抗大气湍流快瑞利衰落 · 不依赖卫星的抗摧毁干线',
        description:
          '右侧接收站通过间隔数米的两副双极化抛物面合并 4 路独立衰落支路，在无卫星条件下维持数十 Mbps 高可靠跨山通信。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 48, elevationDeg: 22, distance: 5.2, target: { x: 1.85, y: 0.85, z: 0 } },
        sweepDeltaAzimuthDeg: -30,
      },
    ],
  },

  'prop-skywave-hf': {
    id: 'prop-skywave-hf',
    nameZh: '短波天波传播与高频超视距探测（HF Skywave）',
    nameEn: 'HF Shortwave Skywave Ionospheric Refraction & OTH',
    chapterRef: '第 11 章 · §11.3',
    frequencyLabel: '短波 HF · 3 – 30 MHz（λ = 10–100 m）',
    gainLabel: '单跳 1 000 – 3 500 km 跨洋超视距',
    polarizationLabel: '拉线铁塔架高水平极化线阵（h ≈ 0.5–1λ）',
    beamwidthLabel: '电离层 F2 折射 + 寂静区（Skip Zone）',
    patternTitle: '电离层 F2 层三维射线折射弧、寂静区与远洋超视距探测',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    isPropagationScene: true,
    viewPresets: {
      oblique: { azimuthDeg: 30, elevationDeg: 22, distance: 7.2, target: { x: 0, y: 1.15, z: 0 } },
      front: { azimuthDeg: 4, elevationDeg: 14, distance: 7.2, target: { x: 0, y: 1.15, z: 0 } },
      top: { azimuthDeg: 18, elevationDeg: 58, distance: 7.5, target: { x: 0, y: 0.75, z: 0 } },
    },
    parts: [
      {
        id: 'f2-refraction',
        label: 'F2 电离层折射弧',
        title: '短波斜射进入高空 F2 电离层连续折射折返大地',
        metric: 'LUF < f < MUF · 高于 MUF 穿透太空 · 低于 LUF 被 D 层吸收',
        description:
          '金色三维天波束以低起飞仰角冲入高空半透明青色电离层 F2 穹顶，随电子密度梯度平滑弯曲折返，跨越数千公里地球弧度落地。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 28, elevationDeg: 20, distance: 6.4, target: { x: 0, y: 1.48, z: 0 } },
        sweepDeltaAzimuthDeg: -30,
      },
      {
        id: 'guyed-hf-tower',
        label: '架高水平阵与仰角',
        title: '拉线铁塔架设高度 h 精确调控低起飞仰角 Δ',
        metric: 'sin Δ ≈ λ/(4h) · 地面镜像反相叠加塑形远程低仰角主瓣',
        description:
          '左侧格构拉线铁塔将水平偶极子线阵悬高至 0.75λ，借大地镜像干涉压低起飞仰角至 10°–20°，专打洲际远程一跳。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -46, elevationDeg: 22, distance: 5.0, target: { x: -1.8, y: 0.85, z: 0 } },
        sweepDeltaAzimuthDeg: 28,
      },
      {
        id: 'skip-zone-oth',
        label: '寂静区与远洋目标',
        title: '越过数百公里寂静区（Skip Zone）照亮远洋舰船与飞机',
        metric: 'OTH-B 超视距雷达 · 1 000–3 000 km 跨洋早期预警',
        description:
          '地波衰减殆尽而第一跳天波尚未落地的中间暗区即为寂静区；天波落点处清晰照亮地平线外货轮与高空航机并沿原路折射回传回波。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 46, elevationDeg: 24, distance: 5.6, target: { x: 1.55, y: 0.78, z: 0 } },
        sweepDeltaAzimuthDeg: -32,
      },
    ],
  },

  'prop-urban-multipath': {
    id: 'prop-urban-multipath',
    nameZh: '城市复杂移动无线信道：多径反射、绕射与散射',
    nameEn: 'Urban Canyon Multipath: Direct, Reflection, Diffraction & Scattering',
    chapterRef: '第 12 章 · §12.1 · §12.2',
    frequencyLabel: '4G / 5G Sub-6 / C-V2X · 0.7 – 6 GHz',
    gainLabel: '城市场景 0.3 – 3 km · 瑞利/莱斯衰落',
    polarizationLabel: '楼顶下倾扇区阵 ↔ 车辆/手机多径汇聚',
    beamwidthLabel: '四类物理路径相干叠加与时延扩展',
    patternTitle: '城市峡谷直射（青）、幕墙反射（橙）、屋顶绕射（绿）与树冠散射（紫）',
    cinemaDurationSec: 8.8,
    facesFrontNormal: false,
    isPropagationScene: true,
    viewPresets: {
      oblique: { azimuthDeg: 38, elevationDeg: 28, distance: 6.8, target: { x: 0, y: 0.92, z: 0.1 } },
      front: { azimuthDeg: 4, elevationDeg: 20, distance: 6.8, target: { x: 0, y: 0.92, z: 0.1 } },
      top: { azimuthDeg: 22, elevationDeg: 64, distance: 7.2, target: { x: 0, y: 0.65, z: 0.1 } },
    },
    parts: [
      {
        id: 'four-multipath',
        label: '四类多径全景',
        title: '直射、幕墙镜面反射、屋顶刃形绕射与行道树散射四径交汇',
        metric: '不同到达时延与相位 → 功率时延谱（PDP）与相干带宽 Bc',
        description:
          '楼顶白色 5G 扇区基站发出四色可视化电磁路径在街道行驶轿车处交汇，直观揭示移动无线信道从单一射线演变为统计随机场的物理根源。',
        accentHex: '#c85a24',
        camera: { azimuthDeg: 42, elevationDeg: 28, distance: 6.2, target: { x: 0, y: 0.96, z: 0.1 } },
        sweepDeltaAzimuthDeg: -32,
      },
      {
        id: 'glass-diffraction',
        label: '反射与屋顶绕射',
        title: '高层玻璃幕墙强镜面反射（橙）与建筑棱边绕射（绿）',
        metric: '非视距（NLOS）街道覆盖主力 · 孕育 MIMO 空间自由度',
        description:
          '即便直达视线被建筑群遮挡，电磁波仍可借右侧玻璃幕墙镜面反弹与中部楼顶棱边刃形绕射钻入深层城市峡谷。',
        accentHex: '#0f766e',
        camera: { azimuthDeg: -42, elevationDeg: 26, distance: 5.5, target: { x: 0.25, y: 1.15, z: -0.2 } },
        sweepDeltaAzimuthDeg: 30,
      },
      {
        id: 'vehicle-fading',
        label: '终端半波长深衰落',
        title: '行驶车辆处多径相量随机叠加与 λ/2 瑞利深衰落',
        metric: '3.5 GHz 仅移动 4.3 cm 即可滑入 −20 dB 相消深谷',
        description:
          '聚焦街道中央移动终端：四面八方到达的脉冲波前相位随机起伏，需依赖 OFDM 循环前缀与多天线分集稳住百兆高速连接。',
        accentHex: '#133f40',
        camera: { azimuthDeg: 28, elevationDeg: 22, distance: 4.6, target: { x: 0.35, y: 0.45, z: 0.55 } },
        sweepDeltaAzimuthDeg: -34,
      },
    ],
  },
};
