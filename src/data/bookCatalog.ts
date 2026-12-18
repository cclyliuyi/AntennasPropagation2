import { wireSections } from './ch04Outline.ts';
import { metricsSections } from './ch03Outline.ts';
import { radiationSections } from './ch02Outline.ts';
import { introSections, sectionForActivity } from './ch01Outline.ts';
import { openingTitles } from './openingTitles.ts';
import { inquiries } from './inquiries.ts';

export type ActiveChapter = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type PublicationView = 'book' | ActiveChapter;

export type BookVolumeId = 'antenna' | 'propagation';

export interface ChapterSectionOutline {
  num: string;
  title: string;
}

export interface BookChapterMeta {
  id: ActiveChapter;
  numStr: string;
  volume: BookVolumeId;
  volumeLabel: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  polarisQuestion: string;
  narrativeType: string;
  readMinutes: number;
  sectionCount: number;
  sandboxCount: number;
  derivationCount: number;
  goldenCount: number;
  storageKey: string;
  sections: ChapterSectionOutline[];
  keywords: string[];
}

export interface BookSearchItem {
  id: string;
  chapter: ActiveChapter;
  section: string;
  title: string;
  category: 'concept' | 'formula' | 'sandbox';
  formulaTex?: string;
  summary: string;
  keywords: string[];
}

export interface PhysicalConstantRow {
  symbolTex: string;
  name: string;
  value: string;
  unit: string;
  notePrefix?: string;
  noteFormulaTex?: string;
  noteSuffix?: string;
  note: string;
}

export interface SemanticTokenGuide {
  cssVar: string;
  label: string;
  symbols: string;
  symbolsTex?: string;
  meaning: string;
  nonColorCue: string;
}

export interface GbTypographyRule {
  styleName: string;
  standardScope: string;
  exampleTex: string;
  rationale: string;
}

export interface BookHighway {
  id: string;
  title: string;
  chapters: ActiveChapter[];
  summary: string;
  accentVar: string;
}

export interface BookReaderState {
  lastChapter: ActiveChapter;
  visitedChapters: ActiveChapter[];
  completedChapters: ActiveChapter[];
  bookmarks: ActiveChapter[];
  updatedAt: string | null;
}

export interface ChapterActivityStats {
  chapterId: ActiveChapter;
  visited: boolean;
  completed: boolean;
  bookmarked: boolean;
  mcDoneCount: number;
  gatesDoneCount: number;
}

export const BOOK_READER_STORAGE_KEY = 'em_book_reader_v1';

export const BOOK_IMPRINT = {
  title: '天线与电波传播',
  subtitle: '从麦克斯韦方程、相控干涉到复杂无线信道的交互式物理与工程分析',
  englishTitle: 'Antennas & Radiowave Propagation — An Interactive Digital Monograph',
  edition: '第一版 · 全两篇十二章完整数字出版物',
  series: '电子信息与通信工程交互式数字教材',
  conventions: 'GB/T 3101 & GB/T 3102.11 符号规范 · CODATA 精确物理常数 · Float64 实时数值计算引擎',
  totalChapters: 12,
  get totalSections() { return BOOK_CHAPTERS.reduce((sum, ch) => sum + ch.sections.length, 0); },
  get totalSandboxes() { return BOOK_CHAPTERS.reduce((sum, ch) => sum + ch.sandboxCount, 0); },
  get totalDerivations() { return BOOK_CHAPTERS.reduce((sum, ch) => sum + ch.derivationCount, 0); },
  totalGoldenChecks: 158,
};

export const BOOK_VOLUMES: Array<{
  id: BookVolumeId;
  roman: string;
  title: string;
  rangeLabel: string;
  description: string;
}> = [
  {
    id: 'antenna',
    roman: '上篇',
    title: '天线篇',
    rangeLabel: '第 1 章 — 第 8 章',
    description:
      '从导线中加速电荷的辐射机理出发，系统建立天线参数度量体系，依次剖析线天线、相控阵、口径天线与微带贴片天线，并延伸至现代 MIMO、自适应阵列、全波仿真与微波测量工程。',
  },
  {
    id: 'propagation',
    roman: '下篇',
    title: '电波传播篇',
    rangeLabel: '第 9 章 — 第 12 章',
    description:
      '电磁波离开天线口径后进入真实地球环境，依次分析自由空间与近地反射绕射、对流层折射与降雨衰减、电离层天波折返，最终汇总至移动无线信道与全书端到端链路预算。',
  },
];

export const BOOK_CHAPTERS: BookChapterMeta[] = [
  {
    id: 1,
    numStr: '01',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '导论与电磁辐射',
    shortTitle: '导论',
    subtitle: '从身边的天线到振荡电荷的辐射',
    polarisQuestion: '一条语音怎样从手机发出？同样有高频电流，为什么馈线很少向外辐射，天线却能把能量送到远方？',
    narrativeType: '生活观察、先修回顾与辐射机理',
    readMinutes: introSections.reduce((sum, item) => sum + item[3], 0),
    sectionCount: introSections.length,
    sandboxCount: 7,
    derivationCount: 5,
    goldenCount: 12,
    storageKey: 'em_ch01_progress_v1',
    sections: introSections.map(([num, title]) => ({ num, title })),
    keywords: ['振荡电流', '电荷守恒', '麦克斯韦方程', '电磁场与电磁波', '加速电荷', '能流', '传输线张开', '电尺寸', '接收天线'],
  },
  {
    id: 2,
    numStr: '02',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '从电流到辐射场',
    shortTitle: '辐射',
    subtitle: '从麦克斯韦方程到三米外的探针',
    polarisQuestion: '怎样从已知电流分布算出探针处的电磁场，再由场求出天线的辐射功率？',
    narrativeType: '数学推导与场区分析型',
    readMinutes: radiationSections.reduce((total, row) => total + row[3], 0),
    sectionCount: radiationSections.length,
    sandboxCount: 8,
    derivationCount: 7,
    goldenCount: 12,
    storageKey: 'em_ch02_progress_v1',
    sections: radiationSections.map(([num, title]) => ({ num, title })),
    keywords: ['电磁辐射基础', '麦克斯韦方程', '矢量磁位', '洛伦茨规范', '格林函数', '赫兹偶极子', '近场', '远场', '坡印廷矢量', '对偶'],
  },
  {
    id: 3,
    numStr: '03',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '天线的度量衡',
    shortTitle: '度量',
    subtitle: '从三米处的辐射场到收音机的接收功率',
    polarisQuestion: '方向图相同，增益为什么还会不同？接收功率减半，怎样查出原因？',
    narrativeType: '参数度量与链路分析型',
    readMinutes: metricsSections.reduce((total, row) => total + row[3], 0),
    sectionCount: metricsSections.length,
    sandboxCount: 8,
    derivationCount: 8,
    goldenCount: 14,
    storageKey: 'em_ch03_progress_v1',
    sections: metricsSections.map(([num, title]) => ({ num, title })),
    keywords: ['方向图', 'HPBW', '方向性系数', '增益', '极化', '史密斯圆图', 'VSWR', '弗里斯', '噪声温度', '雷达方程'],
  },
  {
    id: 4,
    numStr: '04',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '线天线',
    shortTitle: '线天线',
    subtitle: '从车顶的一根金属杆到线天线设计',
    polarisQuestion: '汽车转弯时，车顶天线如何接收来自不同方位的电波？金属杆的长度、车身和馈线各起什么作用？',
    narrativeType: '结构选择与性能验证',
    readMinutes: 65,
    sectionCount: wireSections.length,
    sandboxCount: 9,
    derivationCount: 8,
    goldenCount: 14,
    storageKey: 'em_ch04_progress_v1',
    sections: wireSections.map(([num, title]) => ({num, title})),
    keywords: ['车顶天线', '单极子', '对称振子', '半波振子', '73.08 Ω', '八木天线', '镜像原理', '螺旋天线', '对数周期', 'Chu 极限'],
  },
  {
    id: 5,
    numStr: '05',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '阵列天线',
    shortTitle: '阵列',
    subtitle: '相控干涉与空间波束调控',
    polarisQuestion: '固定在屋顶的平板怎样跟踪过境卫星？能给每一路电流指定幅度和相位后，哪些问题仍要靠阵列尺寸和间距解决？',
    narrativeType: '理论推导与阵列综合型（核心章节）',
    readMinutes: 45,
    sectionCount: 15,
    sandboxCount: 11,
    derivationCount: 13,
    goldenCount: 16,
    storageKey: 'ch05.state',
    sections: [
      { num: '5.0', title: '开篇：无机械转动的相控阵平板' },
      { num: '5.1', title: '二元阵与空间干涉原理' },
      { num: '5.2', title: '方向图乘积定理' },
      { num: '5.3', title: openingTitles['5.3'] },
      { num: '5.4', title: '可见区：从 ψ 空间到真实空间' },
      { num: '5.5', title: '电子扫描与波束展宽' },
      { num: '5.6', title: openingTitles['5.6'] },
      { num: '5.7', title: '方向性系数与辐射功率分析' },
      { num: '5.8', title: '副瓣综合：切比雪夫与泰勒加权' },
      { num: '5.9', title: '平面阵与 u-v 空间' },
      { num: '5.10', title: '互耦、相位量化与工程误差' },
      { num: '5.11', title: '阵列综合设计实验与零点约束' },
      { num: '5.12', title: '宽带波束斜视与前沿阵列' },
      { num: '5.13', title: '八种通用分析方法' },
      { num: '5.14', title: '本章总结与知识图谱' },
    ],
    keywords: ['阵列天线', '相控阵', '乘积定理', '阵因子', '可见区', '电扫描', '栅瓣', '切比雪夫', 'u-v 空间'],
  },
  {
    id: 6,
    numStr: '06',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '口径天线',
    shortTitle: '口径',
    subtitle: '从离散求和到二维傅里叶变换',
    polarisQuestion: '沿主轴看，八木天线几乎没有金属面积，却能接收很强的信号。换成直径 65 cm 的反射面，怎样判断它能否在 12 GHz 达到 36 dBi？',
    narrativeType: '数学推导与口径分析型',
    readMinutes: 36,
    sectionCount: 9,
    sandboxCount: 7,
    derivationCount: 8,
    goldenCount: 14,
    storageKey: 'em_ch06_progress_v1',
    sections: [
      { num: '6.0', title: '开篇：从阵列求和到口径积分' },
      { num: '6.1', title: '惠更斯原理与口径等效源' },
      { num: '6.2', title: openingTitles['6.2'] },
      { num: '6.3', title: '角锥喇叭与二次相位误差' },
      { num: '6.4', title: '抛物面天线与口径效率' },
      { num: '6.5', title: '双反射面、偏置馈电与反射阵' },
      { num: '6.6', title: '馈源遮挡与 Ruze 表面均方根误差' },
      { num: '6.7', title: '口径天线综合设计实验（6.W）' },
      { num: '6.8', title: '本章回顾与知识图谱' },
    ],
    keywords: ['口径天线', '惠更斯原理', '二维傅里叶变换', '角锥喇叭', '抛物面', '口径效率', 'Ruze 公式'],
  },
  {
    id: 7,
    numStr: '07',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '缝隙天线和微带天线',
    shortTitle: '缝隙·微带',
    subtitle: '磁流元单缝、波导缝隙阵与微带双缝',
    polarisQuestion: '从电流元步入磁流元世界，金属单缝与波导宽边纵缝阵如何经巴比涅对偶辐射，又如何与看似无孔的 PCB 微带贴片（等效双缝）统一于同一物理主线？',
    narrativeType: '结构剖析与工程调谐型',
    readMinutes: 40,
    sectionCount: 9,
    sandboxCount: 9,
    derivationCount: 8,
    goldenCount: 12,
    storageKey: 'em_ch07_progress_v1',
    sections: [
      { num: '7.0', title: '从矩形口径到窄缝' },
      { num: '7.1', title: '缝隙天线：巴比涅互补与波导宽边纵缝阵' },
      { num: '7.2', title: '从缝隙到微带：贴片等效双缝与传输线模型' },
      { num: '7.3', title: '腔模理论、TM 驻波与高 Q 物理本质' },
      { num: '7.4', title: '四种馈电机制（含口径开缝）与 Q 值预算' },
      { num: '7.5', title: '宽带化、圆极化切角微扰与小型化' },
      { num: '7.6', title: '现代落地全景：边框断缝 IFA/PIFA、AiP 与超表面' },
      { num: '7.7', title: '缝隙与微带综合设计实验' },
      { num: '7.8', title: '本章回顾与知识图谱' },
    ],
    keywords: ['缝隙天线', '磁流元', '巴比涅原理', '波导纵缝', '微带贴片', '双缝辐射', '有效介电常数', '腔模', '圆极化', 'PIFA', 'AiP', 'S11'],
  },
  {
    id: 8,
    numStr: '08',
    volume: 'antenna',
    volumeLabel: '上篇 · 天线篇',
    title: '现代天线工程',
    shortTitle: '现代',
    subtitle: 'MIMO、自适应阵列、全波仿真与测量',
    polarisQuestion: '当多天线系统同时构建多条独立空间信道时，如何结合 SVD、ECC、MVDR、全波仿真与暗室测试完成现代天线工程设计？',
    narrativeType: '系统工程与测试流程型',
    readMinutes: 38,
    sectionCount: 10,
    sandboxCount: 8,
    derivationCount: 7,
    goldenCount: 14,
    storageKey: 'em_ch08_progress_v1',
    sections: [
      { num: '8.0', title: '开篇：多天线技术与现代研发流程' },
      { num: '8.1', title: 'MIMO 空间复用、分集与包络相关系数 ECC' },
      { num: '8.2', title: '自适应波束形成（MVDR 与 LMS）' },
      { num: '8.3', title: '计算电磁学（FDTD、MoM 与 FEM）' },
      { num: '8.4', title: openingTitles['8.4'] },
      { num: '8.5', title: '物理引导的阵流形反演' },
      { num: '8.6', title: '增益比较与三天线法' },
      { num: '8.7', title: 'VNA 校准实验台' },
      { num: '8.8', title: '天线验证计划与方案复核' },
      { num: '8.9', title: '本章回顾与上篇知识总图' },
    ],
    keywords: ['MIMO', 'SVD', 'ECC', '自适应阵列', 'MVDR', 'LMS', 'FDTD', '暗室测量', 'VNA'],
  },
  {
    id: 9,
    numStr: '09',
    volume: 'propagation',
    volumeLabel: '下篇 · 电波传播篇',
    title: '自由空间与近地传播',
    shortTitle: '近地',
    subtitle: '菲涅耳余隙、双径干涉与刃形绕射',
    polarisQuestion: '电波沿弯曲地表传播时，何时服从 $r^{-2}$ 衰减、何时转为 $r^{-4}$ 衰减，山脊遮挡部分第一菲涅耳区会引入多大绕射损耗？',
    narrativeType: '物理图像与传播建模型',
    readMinutes: 34,
    sectionCount: 9,
    sandboxCount: 8,
    derivationCount: 6,
    goldenCount: 12,
    storageKey: 'em_ch09_progress_v1',
    sections: [
      { num: '9.0', title: '同一部手机，沿街走三米' },
      { num: '9.1', title: '电波传播机制概览' },
      { num: '9.2', title: '自由空间损耗、几何视距与等效地球半径' },
      { num: '9.3', title: '第一菲涅耳区与余隙判据' },
      { num: '9.4', title: '地面反射、布儒斯特角与双径干涉' },
      { num: '9.5', title: '刃形绕射与山后接收' },
      { num: '9.6', title: '地表面波与中波广播' },
      { num: '9.7', title: '近地链路综合设计实验（9.W）' },
      { num: '9.8', title: '本章回顾与知识图谱' },
    ],
    keywords: ['自由空间损耗', '视距', '菲涅耳区', '余隙', '菲涅耳反射', '双径模型', '刃形绕射', '地波'],
  },
  {
    id: 10,
    numStr: '10',
    volume: 'propagation',
    volumeLabel: '下篇 · 电波传播篇',
    title: '大气、对流层与星地传播',
    shortTitle: '对流层',
    subtitle: '折射弯曲、气体吸收、雨衰与星地链路',
    polarisQuestion: '毫米波与卫星信号穿越对流层时，大气折射、水汽氧气共振吸收、降雨衰减与天空噪声温度如何共同影响链路可用度？',
    narrativeType: '大气物理与统计链路型',
    readMinutes: 36,
    sectionCount: 9,
    sandboxCount: 8,
    derivationCount: 8,
    goldenCount: 12,
    storageKey: 'em_ch10_progress_v1',
    sections: [
      { num: '10.0', title: '开篇：对流层大气对电磁波的影响' },
      { num: '10.1', title: '折射度、等效地球半径与大气波导' },
      { num: '10.2', title: 'ITU-R P.676 氧气水汽吸收与大气窗口' },
      { num: '10.3', title: '降雨衰减（P.838/P.618）与雨致去极化' },
      { num: '10.4', title: '固定星地链路的功率与余量' },
      { num: '10.5', title: '低轨卫星过境与动态仰角' },
      { num: '10.6', title: '雨致噪声温升与链路可用度' },
      { num: '10.7', title: '怎样设计一条可靠的无线链路？' },
      { num: '10.8', title: '本章回顾与知识图谱' },
    ],
    keywords: ['大气折射', '大气波导', '氧气吸收', '水汽峰', '雨衰', '去极化', '天空噪声', '星地链路', 'LEO'],
  },
  {
    id: 11,
    numStr: '11',
    volume: 'propagation',
    volumeLabel: '下篇 · 电波传播篇',
    title: '电离层与天波传播',
    shortTitle: '电离层',
    subtitle: '查普曼层、射线折返、MUF 与法拉第旋转',
    polarisQuestion: '高空稀薄等离子体为何能使短波经折返实现远距离通信，同时却给卫星导航信号带来群延迟与极化面旋转？',
    narrativeType: '物理机理与射线追踪型',
    readMinutes: 35,
    sectionCount: 9,
    sandboxCount: 8,
    derivationCount: 6,
    goldenCount: 12,
    storageKey: 'em_ch11_progress_v1',
    sections: [
      { num: '11.0', title: '开篇：科考队的短波电台与导航手表' },
      { num: '11.1', title: '查普曼电离层与 D/E/F1/F2 昼夜分层' },
      { num: '11.2', title: '冷等离子体色散与临界频率 foF2' },
      { num: '11.3', title: '电离层射线追踪、寂静区与 MUF/LUF' },
      { num: '11.4', title: '地磁场与法拉第旋转' },
      { num: '11.5', title: '电离层色散与双频 GNSS 校正' },
      { num: '11.6', title: '电离层闪烁与空间天气影响' },
      { num: '11.7', title: '短波通信与卫星链路综合设计' },
      { num: '11.8', title: '本章回顾与知识图谱' },
    ],
    keywords: ['电离层', '查普曼层', '等离子体频率', '临界频率', '射线追踪', '跳距', 'MUF', '法拉第旋转', 'GNSS'],
  },
  {
    id: 12,
    numStr: '12',
    volume: 'propagation',
    volumeLabel: '下篇 · 电波传播篇',
    title: '复杂环境与移动无线信道',
    shortTitle: '信道',
    subtitle: '大尺度路径损耗、小尺度衰落与全书综合设计',
    polarisQuestion: '城市环境中的随机多径相量如何形成瑞利/莱斯衰落、时延扩展与多普勒展宽，又如何将全书十二章的知识整合进端到端无线链路？',
    narrativeType: '统计信道与全书综合设计型',
    readMinutes: 42,
    sectionCount: 9,
    sandboxCount: 9,
    derivationCount: 6,
    goldenCount: 14,
    storageKey: 'em_ch12_progress_v1',
    sections: [
      { num: '12.0', title: '开篇：随机多径信道中的统计规律' },
      { num: '12.1', title: '大尺度路径损耗（Hata/3GPP）与对数正态阴影' },
      { num: '12.2', title: '随机相量叠加：瑞利与莱斯小尺度衰落' },
      { num: '12.3', title: '功率延迟分布 PDP 与相干带宽' },
      { num: '12.4', title: '多普勒扩展、相干时间与抗衰落分集' },
      { num: '12.5', title: '从信噪比、带宽到香农容量与通感权衡' },
      { num: '12.6', title: '毫米波稀疏信道与智能超表面 RIS' },
      { num: '12.7', title: '全书端到端无线链路综合设计实验（S8）' },
      { num: '12.8', title: '全书十二章知识总图与综合回顾' },
    ],
    keywords: ['移动信道', 'Hata', '阴影衰落', '瑞利衰落', '莱斯衰落', '相干带宽', '多普勒', 'RIS', '端到端链路'],
  },
];

export const BOOK_SEARCH_INDEX: BookSearchItem[] = [
  { id: 'idx-1-signal', chapter: 1, section: '1.1', title: introSections[1][1], category: 'concept', summary: '比较载波、电流与电子漂移，改变记录窗，试着录下第一个负峰。', keywords: ['语音', '振荡电流', '电子', '载波', '记录窗', '示波器'] },
  { id: 'idx-1-charge', chapter: 1, section: '1.2', title: introSections[2][1], category: 'concept', summary: '固定闭合回路，比较穿过导线和真空间隙的两张曲面，再回到振子两臂追踪电荷。', keywords: ['位移电流', '电荷守恒', '开路端', '传导电流', '曲面'] },
  { id: 'idx-1-source', chapter: 1, section: '1.3', title: introSections[3][1], category: 'concept', summary: '从已知平面波回到电流源，比较源旁和探针的记录，找出同一个峰的传播时间。', keywords: ['电磁场与电磁波', '平面波', '坡印廷矢量', '麦克斯韦方程', '电流片', '同相', '传播时延', '脉冲峰'] },
  { id: 'idx-1-motion', chapter: 1, section: '1.5', title: openingTitles['1.3'], category: 'sandbox', summary: '对齐传播时延，比较转折点处的速度、加速度、辐射场与能流。', keywords: ['简谐振动', '振荡电子', '辐射方向'] },
  { id: 'idx-1-receive', chapter: 1, section: '1.8', title: introSections[8][1], category: 'sandbox', summary: '转动接收天线，比较 60° 和 61° 的负载功率。再移动接收机，区分灵敏度和预留要求。', keywords: ['接收天线', '极化', '投影', '接收灵敏度', '链路余量', '50 dB'] },
  { id: 'idx-1-fields', chapter: 1, section: '1.4', title: openingTitles['1.5'], category: 'sandbox', summary: '在电流元侧面把探针拉远一倍。比较三项各自的衰减倍数与同一标尺下的幅度，再检查合成场。', keywords: ['从近场到远场的三项衰减', '准静态项', '感应项', '辐射项', 'kr=1', '探针'] },
  // Ch 1
  { id: 'idx-1-lambda', chapter: 1, section: '1.7', title: '波长与电尺寸判据', category: 'formula', formulaTex: '\\lambda = \\frac{c}{f},\\quad \\frac{L}{\\lambda}', summary: '天线的辐射特性不取决于绝对几何尺寸，而取决于结构尺寸与波长之比（电尺寸）。', keywords: ['波长', '电尺寸', '频率', '光速'] },
  { id: 'idx-1-kink', chapter: 1, section: '1.4', title: introSections[4][1], category: 'sandbox', summary: '用 3 m 和 6 m 处的双探针记录同一次加速，移动 5 ns 的记录窗，观察脉冲与电场线的变化。', keywords: ['加速电荷扭折场线仿真实验', '加速电荷', '扭折', '辐射原理', '双探针', '记录窗', '辐射脉冲'] },
  { id: 'idx-1-hertz', chapter: 1, section: '1.3', title: openingTitles['1.4'], category: 'sandbox', summary: '移动电场探针与磁场探针，辨别驻波的波节和波腹。', keywords: ['赫兹的驻波实验与场的测量', '赫兹', '反射板', '波节', '驻波'] },
  { id: 'idx-1-open', chapter: 1, section: '1.6', title: openingTitles['1.2'], category: 'concept', summary: '紧邻双线的反向电流产生的远场几乎相消。逐渐张开双线，观察两臂远场的叠加如何改变。', keywords: ['平行双线张开为对称振子', '传输线', '张开', '半波振子', '辐射电阻', '方向图', 'V 形振子', '匹配'] },
  // Ch 2
  { id: 'idx-2-gauge', chapter: 2, section: '2.1', title: '矢量磁位与规范自由度', category: 'concept', summary: '从直接求磁场到势函数，比较洛伦茨规范和库仑规范，验证换势前后的电磁场。', keywords: ['散度', '旋度', '磁矢势', '矢量磁位', '规范变换', '洛伦兹规范', '洛伦茨规范', '协变性'] },
  { id: 'idx-2-green', chapter: 2, section: '2.2', title: '从亥姆霍兹方程到推迟势积分', category: 'formula', formulaTex: 'G(R)=e^{-jkR}/(4\\pi R)', summary: '先求单位点源的出射解，再把各段电流的贡献叠加。', keywords: ['点源', '格林函数', '波动方程', '球面波', '推迟矢量位', '推迟势'] },
  { id: 'idx-2-hertz', chapter: 2, section: '2.3', title: openingTitles['2.2'], category: 'formula', formulaTex: 'E_\\theta \\propto \\frac{1}{\\mathrm{j}kr} + \\frac{1}{(\\mathrm{j}kr)^2} + \\frac{1}{(\\mathrm{j}kr)^3}', summary: '$1/r^3$ 静电场、$1/r^2$ 感应场与 $1/r$ 辐射场共存；近场表现为储能振荡，远场能量单向向外辐射。', keywords: ['赫兹偶极子精确三项场', '赫兹偶极子', '三项场', '近场', '远场'] },
  { id: 'idx-2-ff', chapter: 2, section: '2.6', title: '夫琅禾费远场判据', category: 'formula', formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda}', summary: '口径边缘最大二次相位误差等于 $\\pi/8$（22.5°）时的最小远场测试距离。', keywords: ['远场距离', '夫琅禾费', '2D^2/lambda', '相位误差'] },
  { id: 'idx-2-poynting', chapter: 2, section: '2.4', title: '复坡印廷矢量与辐射功率', category: 'concept', summary: '实部表示向外传播的有功辐射功率，虚部表示在近场周期性交换的无功储能。', keywords: ['坡印廷矢量', '辐射功率', '无功功率'] },
  { id: 'idx-2-duality', chapter: 2, section: '2.5', title: '小磁环与电磁对偶原理', category: 'concept', summary: '电偶极子与磁偶极子互换电场与磁场后方向图形式相同、极化相互正交。', keywords: ['小磁环', '磁偶极子', '对偶原理'] },
  // Ch 3
  { id: 'idx-3-dir', chapter: 3, section: '3.2', title: '方向性系数与天线增益', category: 'formula', formulaTex: 'D = \\frac{4\\pi U_{\\max}}{P_{\\mathrm{rad}}},\\quad G = \\eta_{\\mathrm{rad}} D', summary: '同样的辐射强度，除以平均辐射强度得到方向性系数，改用接受功率折算的参考强度得到增益。', keywords: ['方向性系数', '增益', '辐射效率', 'dBi'] },
  { id: 'idx-3-pol', chapter: 3, section: '3.4', title: '极化椭圆与极化失配仿真实验', category: 'sandbox', summary: '实时调节振幅比与相位差，观察线极化、圆极化与椭圆极化及极化失配损耗 PLF。', keywords: ['极化', '圆极化', '轴比', 'PLF', '消失的零点', 'CSV', '实测'] },
  { id: 'idx-3-smith', chapter: 3, section: '3.3', title: '史密斯圆图、$\\Gamma$ 与 VSWR', category: 'sandbox', formulaTex: '\\Gamma = \\frac{Z_{\\mathrm{L}} - Z_0}{Z_{\\mathrm{L}} + Z_0},\\quad \\mathrm{VSWR} = \\frac{1+|\\Gamma|}{1-|\\Gamma|}', summary: '用反射系数求出端口接受的功率，再由普通增益求实现增益。', keywords: ['史密斯圆图', 'VSWR', '反射系数', 'S11', '阻抗匹配', '实现增益', 'EIRP'] },
  { id: 'idx-3-area', chapter: 3, section: '3.5', title: '接收天线的有效长度与有效面积', category: 'formula', formulaTex: 'A_e=G\\lambda^2/(4\\pi)', summary: '用开路电压和来波能流密度分别计算接收功率。', keywords: ['有效面积', '有效长度', '互易', '有效口径'] },
  { id: 'idx-3-quality', chapter: 3, section: '3.7', title: '噪声温度、信噪比与余量', category: 'formula', formulaTex: 'N=kT_{\\rm sys}B', summary: '保持信号功率不变，比较天线朝向和接收带宽对灵敏度的影响，再试加 10 dB 损耗。', keywords: ['噪声底', '热噪声', 'G/T', 'SNR', '链路余量'] },
  { id: 'idx-3-friis', chapter: 3, section: '3.6', title: '弗里斯传输公式与链路预算分析', category: 'formula', formulaTex: '\\frac{P_{\\mathrm{r}}}{P_{\\mathrm{t}}} = G_{\\mathrm{t}} G_{\\mathrm{r}} \\left(\\frac{\\lambda}{4\\pi R}\\right)^2', summary: '从发射天线接受的功率、两端增益和距离求接收天线的可用功率。', keywords: ['弗里斯', 'Friis', '链路预算', '自由空间路径损耗'] },
  // Ch 4
  { id: 'idx-4-roof', chapter: 4, section: '4.8', title: wireSections[8][1], category: 'formula', formulaTex: 'h_0=c/(4f)', summary: '100 MHz 车顶天线的几何起点约为 75 cm。用镜像、谐振和馈线反射检验单极子方案。', keywords: ['车顶天线', '车身', '单极子', '四分之一波长', '调谐'] },
  { id: 'idx-4-dipole', chapter: 4, section: '4.1', title: wireSections[1][1], category: 'formula', formulaTex: 'R_{\\mathrm{r}}(\\lambda/2) = 73.08\\,\\Omega,\\quad D = 1.641\\ (2.15\\,\\mathrm{dBi})', summary: '基于 CODATA 精确 $\\eta_0 = 376.7303\\ \\Omega$ 算得的半波振子辐射电阻与方向性基准值。', keywords: ['对称振子', '半波振子', '73.08', '辐射电阻'] },
  { id: 'idx-4-yagi', chapter: 4, section: '4.4', title: '八木—宇田天线寄生耦合仿真实验', category: 'sandbox', summary: '调节反射器与引向器长度及间距，利用互阻抗相位关系实现端射定向高增益。', keywords: ['八木天线', 'Yagi', '反射器', '引向器', '互阻抗'] },
  { id: 'idx-4-ground', chapter: 4, section: '4.2', title: '镜像原理与四分之一波长单极天线', category: 'concept', summary: '理想导电地上的垂直单极天线输入阻抗减半（36.54 Ω），上半空间方向性提高一倍（5.16 dBi）。', keywords: ['镜像原理', '单极天线', '36.54', '地网'] },
  { id: 'idx-4-chu', chapter: 4, section: '4.7', title: '电小天线 Chu 物理极限', category: 'formula', formulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}', summary: '缩小天线电尺寸 $ka$ 会使最小品质因数 $Q$ 按 $(ka)^{-3}$ 急剧增大，阻抗带宽随之显著变窄。', keywords: ['Chu极限', '电小天线', '品质因数', '带宽极限'] },
  // Ch 5
  { id: 'idx-5-prod', chapter: 5, section: '5.2', title: '方向图乘积定理', category: 'formula', formulaTex: 'F(\\theta,\\phi) = f_{\\mathrm{e}}(\\theta,\\phi)\\cdot \\mathrm{AF}(\\theta,\\phi)', summary: '总方向图等于单元方向图与阵因子的乘积，使单元设计与阵列排布得以分离分析。', keywords: ['乘积定理', '单元方向图', '阵因子'] },
  { id: 'idx-5-ula', chapter: 5, section: '5.3', title: openingTitles['5.3'], category: 'sandbox', formulaTex: '\\mathrm{AF}(\\psi) = \\frac{\\sin(N\\psi/2)}{N\\sin(\\psi/2)}', summary: '调节相邻阵元相位差，观察 $N$ 个相量首尾相接的合成过程，理解主瓣与 −13.26 dB 第一副瓣。', keywords: ['$N$ 元均匀直线阵与相量求和仿真实验', '均匀直线阵', '相量链', '阵因子', '第一副瓣'] },
  { id: 'idx-5-vis', chapter: 5, section: '5.4', title: '可见区窗口与电子扫描仿真实验', category: 'sandbox', formulaTex: '\\beta = -kd\\sin\\theta_0,\\quad \\psi \\in [\\beta-kd,\\,\\beta+kd]', summary: '电子扫描本质是在周期阵因子上平移可见区窗口；在 $u=\\sin\\theta$ 空间波束宽度不变，在 $\\theta$ 空间按 $1/\\cos\\theta_0$ 展宽。', keywords: ['可见区', '电扫描', '相控阵', '波束展宽'] },
  { id: 'idx-5-grating', chapter: 5, section: '5.6', title: openingTitles['5.6'], category: 'formula', formulaTex: '\\frac{d}{\\lambda} < \\frac{1}{1 + |\\sin\\theta_{\\max}|}', summary: '阵元间距过大将导致周期主瓣副本落入可见区，产生空间混叠与寄生栅瓣。', keywords: ['栅瓣条件：空间采样定理', '栅瓣', '空间采样', '混叠', '间距上限'] },
  { id: 'idx-5-taper', chapter: 5, section: '5.8', title: '切比雪夫与泰勒低副瓣加权', category: 'concept', summary: '中心强、边缘弱的幅度锥削可抑制副瓣电平，其代价为主瓣展宽与口径锥削效率降低。', keywords: ['切比雪夫', '泰勒加权', '副瓣抑制', '锥削效率'] },
  { id: 'idx-5-planar', chapter: 5, section: '5.9', title: '平面相控阵与 $u$-$v$ 空间', category: 'sandbox', summary: '对比 $16\\times 16$ 二维平面阵的可见圆盘、矩形与三角栅格阵元数及 $\\pm 60^\\circ$ 扫描增益损失。', keywords: ['平面阵', 'u-v空间', '三角栅格', '扫描损失'] },
  // Ch 6
  { id: 'idx-6-ft2d', chapter: 6, section: '6.2', title: openingTitles['6.2'], category: 'sandbox', formulaTex: 'f(u,v) = \\iint_A E_{\\mathrm{a}}(x\',y\')\\,\\mathrm{e}^{\\mathrm{j}k(x\'u+y\'v)}\\,\\mathrm{d}x\'\\mathrm{d}y\'', summary: '连续口径的远场方向图是口径切向场的二维空间傅里叶变换，与第 5 章离散阵因子求和一脉相承。', keywords: ['口径场二维傅里叶变换仿真实验', '口径天线', '傅里叶变换', '惠更斯原理', '口径场'] },
  { id: 'idx-6-horn', chapter: 6, section: '6.3', title: '角锥喇叭与最佳张角权衡', category: 'concept', summary: '口径增大可收窄主瓣，但二次球面相位误差随之加剧，最佳设计在口径面积与相位误差间取得平衡。', keywords: ['喇叭天线', '角锥喇叭', '二次相位误差'] },
  { id: 'idx-6-ruze', chapter: 6, section: '6.6', title: '抛物面反射面与 Ruze 表面精度公式', category: 'formula', formulaTex: '\\eta_{\\mathrm{rms}} = \\exp\\!\\left[-\\left(\\frac{4\\pi\\sigma}{\\lambda}\\right)^2\\right]', summary: '反射面均方根误差 $\\sigma$ 达到 $\\lambda/16$ 时增益损失约 2.7 dB，高频大口径天线对加工精度要求极高。', keywords: ['抛物面', '反射面', 'Ruze', '溢漏效率', '口径效率'] },
  // Ch 7
  { id: 'idx-7-patch', chapter: 7, section: '7.2', title: '微带贴片传输线模型与双缝辐射', category: 'sandbox', formulaTex: 'L_{\\mathrm{eff}} = L + 2\\Delta L \\approx \\frac{\\lambda_0}{2\\sqrt{\\varepsilon_{\\mathrm{eff}}}}', summary: '边缘场效应使电长度向外延伸 $\\Delta L$，贴片可等效为相距 $L_{\\mathrm{eff}}$ 的两道同相辐射缝隙。', keywords: ['微带天线', '贴片天线', '有效介电常数', '双缝'] },
  { id: 'idx-7-cp', chapter: 7, section: '7.5', title: '圆极化贴片切角与正交馈电', category: 'sandbox', summary: '通过 45° 切角使两个简并正交模分裂出 90° 相位差，从而辐射左旋或右旋圆极化波。', keywords: ['圆极化', '切角贴片', '简并模', '轴比带宽'] },
  { id: 'idx-7-pifa', chapter: 7, section: '7.6', title: 'PIFA 与毫米波封装天线 AiP', category: 'concept', summary: '引入短路针可将半波贴片折叠为四分之一波长 PIFA，适用于紧凑终端与毫米波封装集成。', keywords: ['PIFA', '手机天线', 'AiP', '毫米波封装'] },
  // Ch 8
  { id: 'idx-8-mimo', chapter: 8, section: '8.1', title: 'MIMO 信道矩阵 SVD 与空间复用容量', category: 'sandbox', formulaTex: 'C = \\sum_{i=1}^{r} \\log_2\\!\\left(1 + \\frac{P_i \\sigma_i^2}{N_0}\\right)', summary: '用两次导频识别信道，比较等功率分配时各奇异模态的贡献。', keywords: ['MIMO', 'SVD', '香农容量', '导频', '空间复用'] },
  { id: 'idx-8-ecc', chapter: 8, section: '8.1', title: '包络相关系数 ECC 与端口互耦', category: 'formula', summary: '在指定来波分布下由嵌入式方向图估算包络相关系数，并与端口估计对照。', keywords: ['ECC', '相关系数', '互耦', '分集'] },
  { id: 'idx-8-mvdr', chapter: 8, section: '8.2', title: '自适应波束形成（MVDR / LMS）', category: 'sandbox', summary: '在干扰方向未知的情况下自动在干扰方向形成深零陷，同时保持期望信号方向增益恒定。', keywords: ['自适应阵列', 'MVDR', 'LMS', '零陷', '抗干扰'] },
  { id: 'idx-8-meas', chapter: 8, section: '8.4', title: openingTitles['8.4'], category: 'concept', summary: '利用平面波谱展开，由近场扫描数据重构远场方向图。', keywords: ['微波暗室与近远场变换', '暗室', '近远场变换', '紧缩场'] },
  { id: 'idx-8-vna', chapter: 8, section: '8.7', title: '矢量网络分析仪与 VNA 校准', category: 'sandbox', summary: '观察校准前后反射测量的变化。', keywords: ['VNA', '校准', 'SOLT'] },
  // Ch 9
  { id: 'idx-9-fresnel', chapter: 9, section: '9.3', title: '第一菲涅耳区半径与 60% 余隙判据', category: 'sandbox', formulaTex: 'r_1 = \\sqrt{\\frac{\\lambda d_1 d_2}{d_1 + d_2}}', summary: '工程上常用 0.6 倍第一菲涅耳半径作为净空判据，具体损耗还要结合障碍物形状估算。', keywords: ['菲涅耳区', '余隙', '地形剖面', '视距'] },
  { id: 'idx-9-tworay', chapter: 9, section: '9.4', title: '近地双径干涉与远区 $d^{-4}$ 衰减', category: 'sandbox', formulaTex: 'd_{\\mathrm{b}} = \\frac{4 h_{\\mathrm{t}} h_{\\mathrm{r}}}{\\lambda}', summary: '理想掠射下，断点附近出现最后一个相对增强峰。继续拉远距离，路径损耗斜率逐渐接近 40 dB/dec。', keywords: ['双径模型', '地面反射', '断点距离', '布儒斯特角'] },
  { id: 'idx-9-knife', chapter: 9, section: '9.5', title: '刃形绕射与菲涅耳参数 $\\nu$', category: 'formula', summary: '障碍物顶点刚好触及视距线（$\\nu=0$）时绕射损耗约为 6 dB，可用科努螺线几何相量求解。', keywords: ['绕射', '刃形绕射', '科努螺线', '科纽螺线', '山峰遮挡'] },
  // Ch 10
  { id: 'idx-10-refract', chapter: 10, section: '10.1', title: '大气折射度 $N$ 与等效地球半径', category: 'formula', formulaTex: 'N = (n-1)\\times 10^6,\\quad k_{\\mathrm{eff}} \\approx \\frac{4}{3}', summary: '对流层折射率随高度递减使电波射线向下弯曲，标准大气条件下等效地球半径取实际半径的 4/3 倍。', keywords: ['折射率', '超折射', '大气波导', '4/3地球'] },
  { id: 'idx-10-gas', chapter: 10, section: '10.2', title: '水汽 22 GHz 与氧气 60 GHz 气体吸收谱', category: 'sandbox', summary: 'ITU-R P.676 分子共振吸收特性决定了微波与毫米波频段的大气透明窗口。', keywords: ['气体吸收', '22 GHz', '60 GHz', '大气窗口', 'P.676'] },
  { id: 'idx-10-rain', chapter: 10, section: '10.3', title: '降雨衰减（P.838/P.618）与天空亮温', category: 'sandbox', formulaTex: '\\gamma_{\\mathrm{R}} = k R^\\alpha\\ (\\mathrm{dB/km})', summary: '高于 10 GHz 时雨滴散射与吸收同时导致信号电平衰减与接收机天空噪声温度升高。', keywords: ['雨衰', 'P.838', 'P.618', '天空噪声', '星地链路'] },
  // Ch 11
  { id: 'idx-11-plasma', chapter: 11, section: '11.2', title: '等离子体频率与临界频率 $f_{\\mathrm{o}}F_2$', category: 'formula', formulaTex: 'f_{\\mathrm{p}} \\approx 8.98\\sqrt{N_{\\mathrm{e}}}\\ (\\mathrm{Hz})', summary: '垂直入射电波频率低于 $f_{\\mathrm{o}}F_2$ 时折射率降为零并发生全反射；高于临界频率则穿透电离层进入外层空间。', keywords: ['电离层', '等离子体频率', '临界频率', 'foF2', '查普曼层'] },
  { id: 'idx-11-ray', chapter: 11, section: '11.3', title: '电离层天波射线追踪与 MUF 正割律', category: 'sandbox', formulaTex: '\\mathrm{MUF} = f_{\\mathrm{c}} \\sec\\phi_0', summary: '调节仰角与工作频率，实时观察天波折返路径、单跳跨距、静区与最高可用频率 MUF。', keywords: ['天波', '射线追踪', 'MUF', '静区', '跳距'] },
  { id: 'idx-11-gnss', chapter: 11, section: '11.5', title: '双频 GNSS 校正', category: 'sandbox', summary: '利用群延迟的频率依赖性，消除一阶电离层延迟。', keywords: ['GNSS', '双频', '群延迟'] },
  { id: 'idx-11-faraday', chapter: 11, section: '11.4', title: '地磁场与法拉第旋转', category: 'concept', summary: '地磁场使线极化波极化面按 $f^{-2}$ 旋转。', keywords: ['法拉第旋转', '地磁场'] },
  // Ch 12
  { id: 'idx-12-fading', chapter: 12, section: '12.2', title: '随机相量叠加：瑞利与莱斯小尺度衰落', category: 'sandbox', summary: '无直射径的多径随机相量叠加形成瑞利衰落；存在强直射径时由莱斯 $K$ 因子描述其统计过渡。', keywords: ['瑞利衰落', '莱斯衰落', '随机相量', '小尺度衰落'] },
  { id: 'idx-12-pdp', chapter: 12, section: '12.3', title: '时延扩展、相干带宽与多普勒展宽', category: 'formula', formulaTex: 'B_{\\mathrm{c}} \\propto \\frac{1}{\\sigma_\\tau},\\quad T_{\\mathrm{c}} \\propto \\frac{1}{f_{\\mathrm{D}}}', summary: '信号带宽超过相干带宽时发生频率选择性衰落；符号周期超过相干时间时发生快衰落。', keywords: ['相干带宽', '相干时间', '时延扩展', '多普勒', 'PDP'] },
  { id: 'idx-12-e2e', chapter: 12, section: '12.7', title: '全书端到端无线系统综合设计实验（S8）', category: 'sandbox', summary: '将第 3 章热噪声、第 5 章相控阵、第 9–11 章近地/对流层/电离层与第 12 章衰落统一纳入端到端链路预算分析。', keywords: ['端到端设计', '链路预算', 'RIS', '综合设计'] },
  { id: 'idx-8-xlmimo', chapter: 8, section: '8.1', title: '6G 超大规模阵列（XL-MIMO）近场球面波束聚焦', category: 'sandbox', formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda}', summary: '当 28 GHz 64 元阵远场边界推至 21.25 m，球面波共轭聚焦可在近场实现三维点聚焦与同角度距离维复用。', keywords: ['XL-MIMO', '6G', '近场聚焦', 'Beam Focusing', '球面波', '瑞利距离'] },
  { id: 'idx-8-aiphys', chapter: 8, section: '8.5', title: 'AI 时代物理引导阵流形反演 vs. 无约束黑箱代理', category: 'sandbox', formulaTex: '\\hat{\\boldsymbol{w}} = \\left(\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{A} + \\lambda_{\\mathrm{reg}}\\boldsymbol{I}\\right)^{-1}\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{y}', summary: '定量对比嵌入麦克斯韦阵流形先验的正则化反演与纯黑箱多项式拟合在盲区外推与功率守恒上的根本分野。', keywords: ['AI电磁', '物理引导', 'PINN', 'Tikhonov', '反演', '功率守恒'] },
  { id: 'idx-12-isac', chapter: 12, section: '12.5', title: '6G 通感一体化（ISAC）香农容量与测距 CRLB 权衡', category: 'sandbox', formulaTex: '\\sigma_R = \\frac{c_0}{4\\pi B_{\\mathrm{rms}}\\sqrt{2\\,\\mathrm{SNR}_{\\mathrm{echo}}}}', summary: '在相同能量分配下比较功率分割和时分方案。再把目标距离加倍，检查雷达回波与测距误差下界。', keywords: ['ISAC', '通感一体化', 'CRLB', '6G', '帕累托前沿', '雷达测距'] },
  // Newly woven antenna & propagation topics (P1)
  { id: 'idx-4-spiral', chapter: 4, section: '4.6', title: '阿基米德与等角平面螺旋超宽带天线', category: 'concept', formulaTex: 'r = a\\varphi,\\quad r = r_0\\mathrm{e}^{a\\varphi}', summary: '在双臂等角螺旋上找周长约等于波长的圆，比较连续移动的活动区与对数周期阵中相邻振子的电流。', keywords: ['阿基米德螺旋', '等角螺旋', '平面螺旋', '活动区', '内缘', '超宽带', '圆极化'] },
  { id: 'idx-7-slot', chapter: 7, section: '7.1', title: '单缝巴比涅互补与交替偏置波导宽边纵缝阵', category: 'sandbox', formulaTex: 'g_n \\propto \\sin^2\\!\\left(\\frac{\\pi x_n}{a}\\right)', summary: '沿矩形波导宽边中轴左右交替偏置半波纵缝以补偿导波半周期反相，并通过偏置量 $x_n$ 实现泰勒低副瓣幅度加权。', keywords: ['缝隙天线', '磁流元', '巴比涅原理', '波导缝隙', '纵缝', '交替偏置', '幅度加权', '船用雷达', '泰勒加权'] },
  { id: 'idx-6-ra', chapter: 6, section: '6.5', title: '平面反射阵与透射阵天线（空间馈电双环移相）', category: 'concept', formulaTex: '\\Delta\\phi_{mn} = k_0\\!\\left(R_{mn} - \\boldsymbol{r}_{mn}\\cdot\\hat{\\boldsymbol{u}}_0\\right)', summary: '结合抛物面空间馈电低损耗与微带平面印制优势，利用变尺寸双环或旋转单元将球面波前校正为高增益平面波。', keywords: ['反射阵', '透射阵', '空间馈电', '双环移相', '平面口径', '高增益'] },
  { id: 'idx-7-radar77', chapter: 7, section: '7.2', title: '77 GHz 车载防撞雷达串馈微带阵与 3T4R 虚拟孔径', category: 'concept', formulaTex: 'N_{\\mathrm{virt}} = N_{\\mathrm{T}} N_{\\mathrm{R}}', summary: '基于 RO3003 高频基板的串馈锥削贴片列阵与不等规模收发阵列（3T4R 等效 12 元虚拟孔径），用于前向 ADAS 毫米波探测。', keywords: ['77 GHz', '车载雷达', '防撞雷达', '串馈微带', 'MIMO雷达', '3T4R', 'ADAS'] },
  { id: 'idx-7-frame', chapter: 7, section: '7.6', title: '全面屏手机多频金属边框倒 F 天线（IFA）', category: 'concept', summary: '以 CNC 金属中框分段辐射体配合纳米注塑断缝、多路馈电弹片与接地短路点，实现 Sub-6 GHz 多频覆盖与 4×4 MIMO 解耦。', keywords: ['手机天线', '金属边框', '倒F天线', 'IFA', '纳米注塑', '断缝', '终端MIMO'] },
  { id: 'idx-9-luneburg', chapter: 9, section: '9.2', title: '高铁 5G 龙伯透镜（Luneburg Lens）渐变折射率球形基站', category: 'formula', formulaTex: 'n(r) = \\sqrt{2 - (r/R)^2}', summary: '球对称径向渐变折射率介质球将背侧多馈源聚焦为窄波束，沿铁路走廊双侧视距覆盖并大幅减少高速越区切换。', keywords: ['龙伯透镜', 'Luneburg', '高铁5G', '渐变折射率', '视距覆盖', '多波束基站'] },
  { id: 'idx-9-hfswr', chapter: 9, section: '9.6', title: '高频地波超视距雷达（HFSWR）与垂直极化贴海绕射', category: 'concept', summary: '3–30 MHz 垂直极化单极子阵列紧贴高电导率海面发射诺顿表面波，沿地球曲率绕射探测 200–400 km 超视距海面舰船。', keywords: ['地波雷达', 'HFSWR', '表面波', '垂直极化', '超视距', '海面传播'] },
  { id: 'idx-10-tropo', chapter: 10, section: '10.1', title: 'C 波段（4.4–5.0 GHz）对流层散射超视距通信', category: 'concept', summary: '大口径高增益抛物面天线以极低仰角将波束对准共视对流层湍流公共散射体，通过空间/频率分集实现 100–300 km 无中继跨海通信。', keywords: ['对流层散射', '散射通信', 'C波段', '公共散射体', '超视距', '分集接收'] },
  { id: 'idx-11-skip', chapter: 11, section: '11.3', title: '短波水平架高线阵、起飞仰角与寂静区', category: 'formula', formulaTex: '\\sin\\Delta \\approx \\frac{\\lambda}{4h}', summary: '短波拉线水平振子阵列借助大地镜像调控低起飞仰角 $\\Delta$，经 F2 层斜入射折返跨越数千公里并形成特征寂静区（Skip Zone）。', keywords: ['短波天线', '起飞仰角', '寂静区', 'Skip Zone', '天波超视距', '拉线阵列', 'OTHR'] },
  { id: 'idx-12-multipath', chapter: 12, section: '12.2', title: '城市峡谷多径空间分布（直射、反射、绕射与散射）', category: 'concept', summary: '玻璃幕墙镜面反射、屋顶刃形绕射与街面粗糙散射在移动终端处形成多到达角、多时延随机相量簇，驱动瑞利与莱斯衰落。', keywords: ['城市峡谷', '多径传播', '镜面反射', '屋顶绕射', '粗糙散射', '无线信道'] },
  { id: 'idx-12-msa', chapter: 12, section: '12.6', title: '变容二极管加载动态电磁超表面天线（MSA）', category: 'concept', summary: '在共面漏波导或亚波长超材料谐振单元上加载微米级变容二极管（Varactor），通过直流偏压实时调制表面阻抗实现全电子波束扫描。', keywords: ['超表面天线', 'MSA', '变容二极管', 'Varactor', '漏波扫描', '动态超表面'] },
  ...Array.from(inquiries.values(), (q): BookSearchItem => ({
    id: 'inquiry-' + q.id,
    chapter: Number(q.id.split('.')[0]) as ActiveChapter,
    section: sectionForActivity(q.id),
    category: 'sandbox',
    title: q.question,
    summary: '探究 ' + sectionForActivity(q.id) + '　' + q.input + ' → ' + q.output,
    keywords: [q.intuition, q.reflection, q.argument, q.tex, '探究'],
  })),
];

export const PHYSICAL_CONSTANTS: PhysicalConstantRow[] = [
  {
    symbolTex: 'c',
    name: '真空光速',
    value: '299\\,792\\,458',
    unit: 'm/s',
    note: 'CODATA 精确定义值',
  },
  {
    symbolTex: '\\mu_0',
    name: '真空磁导率',
    value: '4\\pi \\times 10^{-7}',
    unit: 'H/m',
    notePrefix: '约 ',
    noteFormulaTex: '1.256\\,637 \\times 10^{-6}\\ \\mathrm{H/m}',
    note: '约 1.256 637 × 10⁻⁶ H/m',
  },
  {
    symbolTex: '\\varepsilon_0',
    name: '真空介电常数',
    value: '8.854\\,187\\,817 \\times 10^{-12}',
    unit: 'F/m',
    notePrefix: '由 ',
    noteFormulaTex: '1/(\\mu_0 c^2)',
    noteSuffix: ' 导出',
    note: '由 1/(μ₀c²) 导出',
  },
  {
    symbolTex: '\\eta_0',
    name: '自由空间波阻抗',
    value: '376.7303',
    unit: 'Ω',
    notePrefix: '不用 120π 粗略值；故半波振子 ',
    noteFormulaTex: 'R_{\\mathrm{r}} = 73.08\\ \\Omega',
    note: '全书统一不用 120π 粗略值；故半波振子 Rr = 73.08 Ω',
  },
  {
    symbolTex: 'k_{\\mathrm{B}}',
    name: '玻尔兹曼常数',
    value: '1.380\\,649 \\times 10^{-23}',
    unit: 'J/K',
    notePrefix: '基准温度 ',
    noteFormulaTex: 'T_0 = 290\\ \\mathrm{K}',
    noteSuffix: ' 时热噪声谱密度 −173.98 dBm/Hz',
    note: 'T₀ = 290 K 时热噪声谱密度 −173.98 dBm/Hz',
  },
  {
    symbolTex: 'e,\\ m_{\\mathrm{e}}',
    name: '电子电荷与质量',
    value: '1.6022\\times 10^{-19}\\ /\\ 9.1094\\times 10^{-31}',
    unit: 'C / kg',
    notePrefix: '决定电离层等离子体频率 ',
    noteFormulaTex: 'f_{\\mathrm{p}} \\approx 8.98\\sqrt{N_{\\mathrm{e}}}\\ \\mathrm{Hz}',
    note: '决定电离层等离子体频率 fp ≈ 8.98√Ne Hz',
  },
  {
    symbolTex: 'R_{\\mathrm{e}}',
    name: '地球平均半径',
    value: '6371',
    unit: 'km',
    notePrefix: '标准大气等效半径 ',
    noteFormulaTex: 'k R_{\\mathrm{e}} \\approx 8495\\ \\mathrm{km}\\ (k = 4/3)',
    note: '标准大气等效地球半径 kRe ≈ 8495 km（k = 4/3）',
  },
];

export const SEMANTIC_COLOR_LEGEND: SemanticTokenGuide[] = [
  {
    cssVar: '--c-beam',
    label: '主瓣 / 有功功率流',
    symbols: 'AF, S_avg, P_r',
    symbolsTex: '\\mathrm{AF},\\ \\boldsymbol{S}_{\\mathrm{avg}},\\ P_{\\mathrm{r}}',
    meaning: '合成方向图、直射射线、链路到达功率与有功辐射',
    nonColorCue: '实线 / 主曲线',
  },
  {
    cssVar: '--c-efield',
    label: '电场 / 极化轨迹',
    symbols: 'E, E_θ, AR',
    symbolsTex: '\\boldsymbol{E},\\ E_\\theta,\\ \\mathrm{AR}',
    meaning: 'E 面切面、电场矢量与极化椭圆轨迹',
    nonColorCue: '切面标签 E',
  },
  {
    cssVar: '--c-hfield',
    label: '磁场 / 磁等效源',
    symbols: 'H, M_s, B_0',
    symbolsTex: '\\boldsymbol{H},\\ \\boldsymbol{M}_{\\mathrm{s}},\\ \\boldsymbol{B}_0',
    meaning: 'H 面切面、磁场线与等效磁流',
    nonColorCue: '切面标签 H',
  },
  {
    cssVar: '--c-current',
    label: '电流 / 电荷运动',
    symbols: 'I, J, q, v',
    symbolsTex: 'I,\\ \\boldsymbol{J},\\ q,\\ \\boldsymbol{v}',
    meaning: '导线电流分布、表面电流与馈电点激励',
    nonColorCue: '实心三角箭头',
  },
  {
    cssVar: '--c-phase',
    label: '相位与时延',
    symbols: 'ψ, β, kr, Δφ',
    symbolsTex: '\\psi,\\ \\beta,\\ kr,\\ \\Delta\\phi',
    meaning: '移相量、波程相位、多普勒相移与群时延',
    nonColorCue: '相角弧线 / 钟面',
  },
  {
    cssVar: '--c-geom',
    label: '几何尺度与角度',
    symbols: 'L, d, h, θ, r₁',
    symbolsTex: 'L,\\ d,\\ h,\\ \\theta,\\ r_1',
    meaning: '长度、阵元间距、仰角与菲涅耳区半径',
    nonColorCue: '双端尺寸标尺',
  },
  {
    cssVar: '--c-amp',
    label: '幅度与权值',
    symbols: 'a_n, |Γ|, η',
    symbolsTex: 'a_n,\\ |\\Gamma|,\\ \\eta',
    meaning: '加权锥削、反射系数模值与口径效率',
    nonColorCue: '高度柱标',
  },
  {
    cssVar: '--c-warn',
    label: '警示与物理违例',
    symbols: '栅瓣 / 遮挡 / 深衰落',
    meaning: '栅瓣入窗、余隙不足、雨衰超限或极限违例',
    nonColorCue: '斜线 / 虚框 + 警示文',
  },
];

export const GB_TYPOGRAPHY_RULES: GbTypographyRule[] = [
  {
    styleName: '正体（Roman）',
    standardScope: '数学常数、微分算符、转置/共轭转置、单位缩写及说明性下标',
    exampleTex: '\\mathrm{e}^{+\\mathrm{j}\\omega t},\\ \\mathrm{d}r,\\ \\boldsymbol{w}^{\\mathrm{H}},\\ P_{\\mathrm{t}},\\ R_{\\mathrm{ff}},\\ k_{\\mathrm{B}},\\ \\mathrm{dBi},\\ \\mathrm{MUF}',
    rationale: '区分自然底数 e 与电子电荷 e、微分算符 d 与间距 d、虚数单位 j 与电流密度。',
  },
  {
    styleName: '斜体（Italic）',
    standardScope: '物理量标量、坐标变量及表示坐标轴/序号/变量的下标',
    exampleTex: 'c,\\ f,\\ \\lambda,\\ k,\\ d,\\ \\theta,\\ \\phi,\\ \\eta_0,\\ E_\\theta,\\ H_\\phi,\\ a_n,\\ \\sigma_\\tau',
    rationale: '连续变化的物理量及指标下标采用斜体，与正体单位和说明性下标一目了然地区分。',
  },
  {
    styleName: '黑斜体（Bold Italic）',
    standardScope: '三维矢量、电磁场矢量、传播波矢与矩阵张量',
    exampleTex: '\\boldsymbol{E},\\ \\boldsymbol{H},\\ \\boldsymbol{A},\\ \\boldsymbol{J},\\ \\boldsymbol{M},\\ \\boldsymbol{k},\\ \\boldsymbol{r},\\ \\boldsymbol{R},\\ \\boldsymbol{U}',
    rationale: '符合 GB/T 3102.11 与 ISO 80000-2 对矢量与矩阵的印刷约定；数字零向量保持黑正体。',
  },
];

export const THREE_BOOK_HIGHWAYS: BookHighway[] = [
  {
    id: 'hw-fourier',
    title: '主线一 · 从点源到连续口径的傅里叶统一关系',
    chapters: [1, 2, 4, 5, 6, 7, 8],
    summary: '单个加速电荷 → 赫兹偶极子 → 导线电流积分 → N 元离散阵因子求和 → 二维口径傅里叶积分 → 贴片双缝与近场平面波谱。',
    accentVar: '--c-beam',
  },
  {
    id: 'hw-phasor',
    title: '主线二 · 相量叠加与空间采样原理',
    chapters: [2, 4, 5, 6, 9, 12],
    summary: '确定性相量叠加形成相控阵方向图与绕射科纽螺线；阵元间距过大引发栅瓣；各路径相位随机化后则直接导出瑞利衰落分布。',
    accentVar: '--c-phase',
  },
  {
    id: 'hw-budget',
    title: '主线三 · 全书端到端无线链路预算体系',
    chapters: [1, 3, 5, 9, 10, 11, 12],
    summary: '第 3 章建立弗里斯公式与热噪声链路预算框架，随后第 5、9、10、11、12 章依次引入阵列增益、地面双径、大气雨衰、电离层损耗与衰落余量。',
    accentVar: '--c-geom',
  },
];

export function getChapterMeta(id: ActiveChapter): BookChapterMeta {
  const found = BOOK_CHAPTERS.find((c) => c.id === id);
  if (!found) {
    return BOOK_CHAPTERS[0];
  }
  return found;
}

export function getAdjacentChapters(id: ActiveChapter): {
  prev: BookChapterMeta | null;
  next: BookChapterMeta | null;
} {
  const idx = BOOK_CHAPTERS.findIndex((c) => c.id === id);
  return {
    prev: idx > 0 ? BOOK_CHAPTERS[idx - 1] : null,
    next: idx >= 0 && idx < BOOK_CHAPTERS.length - 1 ? BOOK_CHAPTERS[idx + 1] : null,
  };
}

export function searchBookIndex(
  query: string,
  category: 'all' | 'concept' | 'formula' | 'sandbox' = 'all',
): BookSearchItem[] {
  const q = query.trim().toLowerCase();
  return BOOK_SEARCH_INDEX.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const chMeta = getChapterMeta(item.chapter);
    const haystack = [
      item.title,
      item.summary,
      item.section,
      `第${item.chapter}章`,
      `ch${item.chapter}`,
      chMeta.title,
      ...item.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, val: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, val);
  } catch {
    // ignore quota / privacy mode errors
  }
}

export function getDefaultReaderState(): BookReaderState {
  return {
    lastChapter: 1,
    visitedChapters: [],
    completedChapters: [],
    bookmarks: [],
    updatedAt: null,
  };
}

export function loadReaderState(): BookReaderState {
  const raw = safeStorageGet(BOOK_READER_STORAGE_KEY);
  if (!raw) return getDefaultReaderState();
  try {
    const parsed = JSON.parse(raw) as Partial<BookReaderState>;
    const validCh = (n: unknown): n is ActiveChapter =>
      typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 12;
    return {
      lastChapter: validCh(parsed.lastChapter) ? parsed.lastChapter : 1,
      visitedChapters: Array.isArray(parsed.visitedChapters)
        ? parsed.visitedChapters.filter(validCh)
        : [],
      completedChapters: Array.isArray(parsed.completedChapters)
        ? parsed.completedChapters.filter(validCh)
        : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks.filter(validCh) : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return getDefaultReaderState();
  }
}

export function saveReaderState(state: BookReaderState): void {
  safeStorageSet(BOOK_READER_STORAGE_KEY, JSON.stringify(state));
}

export function readChapterActivity(
  chapterId: ActiveChapter,
  readerState: BookReaderState,
): ChapterActivityStats {
  const meta = getChapterMeta(chapterId);
  let mcDoneCount = 0;
  let gatesDoneCount = 0;
  let hasStoredData = false;

  const raw = safeStorageGet(meta.storageKey);
  if (raw) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      hasStoredData = true;
      if (chapterId === 5) {
        const mc = obj.mc as Record<string, unknown> | undefined;
        const gates = obj.gates as Record<string, unknown> | undefined;
        if (mc && typeof mc === 'object') {
          mcDoneCount = Object.values(mc).filter(Boolean).length;
        }
        if (gates && typeof gates === 'object') {
          gatesDoneCount = Object.values(gates).filter(Boolean).length;
        }
      } else {
        const mcKeys = ['mcDone', 'microDone', 'checksDone', 'mc'];
        for (const k of mcKeys) {
          const v = obj[k];
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            mcDoneCount = Math.max(mcDoneCount, Object.values(v).filter(Boolean).length);
          } else if (Array.isArray(v)) {
            mcDoneCount = Math.max(mcDoneCount, v.length);
          }
        }
        const gateKeys = ['gatesPassed', 'gates', 'passedGates'];
        for (const k of gateKeys) {
          const v = obj[k];
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            gatesDoneCount = Math.max(gatesDoneCount, Object.values(v).filter(Boolean).length);
          } else if (Array.isArray(v)) {
            gatesDoneCount = Math.max(gatesDoneCount, v.length);
          }
        }
      }
    } catch {
      // ignore malformed storage
    }
  }

  return {
    chapterId,
    visited: readerState.visitedChapters.includes(chapterId) || hasStoredData,
    completed: readerState.completedChapters.includes(chapterId),
    bookmarked: readerState.bookmarks.includes(chapterId),
    mcDoneCount,
    gatesDoneCount,
  };
}
