/**
 * T2.4: Appendix F — Teacher Companion Guide Data (《教师授课指南》)
 *
 * Includes:
 *   1. Dynamic 16-week teaching calendar driven by STUDY_TRACK_PLANS (48h / 64h)
 *   2. 12-chapter high-frequency student misconceptions lookup (2-3 per chapter)
 *   3. 8 AI-era flipped-classroom & cross-course discussion topics (4 per volume)
 */

import type { ActiveChapter } from './bookCatalog.ts';
import type { StudyTrackId } from './studyTrackData.ts';

export interface TeachingWeekItem {
  week: number;
  hours: number;
  chapter: ActiveChapter;
  chapterTitle: string;
  keySections: string;
  classroomDemo: string;
  labAssignment: string;
}

export interface ChapterMisconceptionEntry {
  chapter: ActiveChapter;
  chapterTitle: string;
  items: Array<{
    myth: string;
    physicalTruth: string;
    demoStep: string;
  }>;
}

export interface FlippedDiscussionTopic {
  id: string;
  volume: 'antenna' | 'propagation';
  title: string;
  methodTag: string;
  caseTag: string;
  chapters: ActiveChapter[];
  prompt: string;
  aiEraAngle: string;
}

export const TEACHING_CALENDAR_BY_TRACK: Record<'h48' | 'h64', TeachingWeekItem[]> = {
  h48: [
    { week: 1, hours: 3, chapter: 1, chapterTitle: '导论与电磁辐射', keySections: '§1.1–1.6', classroomDemo: 'S3 匀速与加速对照、传播时延', labAssignment: '观察导行波到辐射波张开阈值' },
    { week: 2, hours: 3, chapter: 2, chapterTitle: '元辐射器与场区边界', keySections: '§2.1–2.4、2.6', classroomDemo: 'S4 三项场衰减与波阻抗过渡', labAssignment: '对比点源 kr=1 与口径 2D²/λ' },
    { week: 3, hours: 4, chapter: 3, chapterTitle: '天线的度量衡', keySections: '§3.1–3.7', classroomDemo: '§3.2 同方向图不同增益，§3.3 同增益不同失配', labAssignment: '在 §3.8 用复测区分功率减半的五个原因' },
    { week: 4, hours: 4, chapter: 4, chapterTitle: '线天线家族与 Chu 极限', keySections: '§4.1–4.4, §4.7', classroomDemo: '车顶竖杆、镜像和带宽限制', labAssignment: '导出 §4.8 线天线实验报告与脚本' },
    { week: 5, hours: 4, chapter: 5, chapterTitle: '阵列天线与波束调控（上）', keySections: '§5.1–5.5', classroomDemo: 'S1 相干干涉与 S4 栅瓣边界', labAssignment: '分析半波长间距与空间采样定理' },
    { week: 6, hours: 3, chapter: 5, chapterTitle: '阵列天线与波束调控（下）', keySections: '§5.6–5.10', classroomDemo: 'S6 窗函数权衡与 S8 互耦扫描', labAssignment: '完成 §5.11 相控阵实验报告' },
    { week: 7, hours: 3, chapter: 6, chapterTitle: '口径天线与反射面', keySections: '§6.1–6.5', classroomDemo: 'S2 傅里叶对偶与 S5 Ruze 容差（FAST）', labAssignment: '复现 FAST 面板精度损耗曲线' },
    { week: 8, hours: 3, chapter: 7, chapterTitle: '微带贴片与终端天线', keySections: '§7.1–7.4', classroomDemo: 'S2 腔模辐射边与 S3 凹槽馈电匹配', labAssignment: '完成 §7.W Wi-Fi 贴片综合与脚本' },
    { week: 9, hours: 4, chapter: 8, chapterTitle: 'MIMO、物理引导反演与测量', keySections: '§8.1, §8.3–8.6', classroomDemo: '§8.1 近场 XL-MIMO 聚焦与 §8.5 物理反演', labAssignment: '对比黑箱外推失稳与 Tikhonov 守恒' },
    { week: 10, hours: 3, chapter: 9, chapterTitle: '地面波、视距与绕射', keySections: '§9.1–9.5', classroomDemo: 'S3 第一菲涅耳区与 S5 两径干涉', labAssignment: '判断 0.6r₁ 净空准则与刃形绕射' },
    { week: 11, hours: 3, chapter: 10, chapterTitle: '对流层折射、气体与雨衰', keySections: '§10.1–10.4', classroomDemo: 'S2 大气吸收峰与 S3 雨衰/噪声温升', labAssignment: '导出 §10.W 卫星链路雨衰余量报告' },
    { week: 12, hours: 3, chapter: 11, chapterTitle: '电离层色散与 GNSS 双频', keySections: '§11.1–11.5', classroomDemo: 'S4 MUF 跳过区与 S6 北斗三号双频消电离层', labAssignment: '计算 1/f² 色散延迟与 TEC 修正' },
    { week: 13, hours: 4, chapter: 12, chapterTitle: '多径衰落与 ISAC/RIS 前沿', keySections: '§12.1–12.5', classroomDemo: '§12.5 ISAC 帕累托前沿与 S8 全链路预算', labAssignment: '导出 §12.W 端到端系统报告' },
    { week: 14, hours: 2, chapter: 8, chapterTitle: '上篇综合研讨与方法论迁移', keySections: '从公式到思想 · 04 与 06', classroomDemo: '先比较频率翻倍的三种结果，再选择三天线法的下一次测量', labAssignment: '用一组证据和一个反例说明自己的方法' },
    { week: 15, hours: 1, chapter: 12, chapterTitle: '下篇传播与系统联调汇报', keySections: 'E1–E5 案例复盘', classroomDemo: 'FAST / 北斗三号 / 星链案例答辩', labAssignment: '小组课堂演示与参数现场质疑' },
    { week: 16, hours: 1, chapter: 12, chapterTitle: '总复习与综合考核', keySections: '全书 T1–T8 诊断', classroomDemo: '全书学习诊断导出与错题讲评', labAssignment: '期末综合设计与开放问答' },
  ],
  h64: [
    { week: 1, hours: 4, chapter: 1, chapterTitle: '导论与电磁辐射', keySections: '§1.1–1.9', classroomDemo: 'S3 加速电荷与振荡电子五条曲线', labAssignment: '完成 Ch01 全部微测与推导剧场' },
    { week: 2, hours: 4, chapter: 2, chapterTitle: '元辐射器、场区与对偶', keySections: '§2.1–2.6（全节）', classroomDemo: 'S4 三项场与 S5 菲涅耳/夫琅禾费区', labAssignment: '推导电磁对偶定理并比较电/磁偶极子' },
    { week: 3, hours: 4, chapter: 3, chapterTitle: '天线的度量衡', keySections: '§3.1–3.8', classroomDemo: 'S5 史密斯圆图、S4 极化椭圆、S6 接收功率、S7 链路预算', labAssignment: '用电压和有效面积分别验证三米接收功率' },
    { week: 4, hours: 5, chapter: 4, chapterTitle: '线天线家族、互耦与 Chu 极限', keySections: '§4.1–4.8', classroomDemo: 'S3 阻抗调谐、S5 八木阵、S8 Chu 极限', labAssignment: '完成 §4.8 综合设计与 Python 复现' },
    { week: 5, hours: 4, chapter: 5, chapterTitle: '阵列干涉与空间采样定理', keySections: '§5.1–5.5', classroomDemo: 'S1–S4 阵因子、扫描与栅瓣临界', labAssignment: '推导 N 元阵主瓣宽度与方向性近似' },
    { week: 6, hours: 4, chapter: 5, chapterTitle: '阵列加权、互耦与波束综合', keySections: '§5.6–5.11', classroomDemo: 'S6 道尔夫–切比雪夫加权与 S8 扫描盲区', labAssignment: '完成 §5.11 相控阵实验报告导出' },
    { week: 7, hours: 4, chapter: 6, chapterTitle: '口径辐射、喇叭与抛物面', keySections: '§6.1–6.5 + §6.W', classroomDemo: 'S2 口径傅里叶对偶、S5 Ruze 容差（FAST）', labAssignment: '分析 500 m 反射面焦径比与遮挡权衡' },
    { week: 8, hours: 4, chapter: 7, chapterTitle: '微带贴片与终端宽带化', keySections: '§7.1–7.5 + §7.W', classroomDemo: 'S2 腔模、S3 凹槽馈电、S6 展宽带宽', labAssignment: '完成 §7.W 贴片综合与 NumPy 校验' },
    { week: 9, hours: 4, chapter: 8, chapterTitle: 'MIMO、XL-MIMO 近场与自适应', keySections: '§8.1–8.2', classroomDemo: 'S2 互耦 ECC 陷阱与 §8.1 近场球面聚焦', labAssignment: '验证 28 GHz 64 元阵 2 m 处 −7.70 dB 失配' },
    { week: 10, hours: 4, chapter: 8, chapterTitle: '全波仿真、AI 物理反演与暗室测量', keySections: '§8.3–8.8', classroomDemo: '§8.5 黑箱外推崩溃 vs Tikhonov 反演、S7 VNA 校准', labAssignment: '导出 §8.8 验证计划书与不确定度预算' },
    { week: 11, hours: 4, chapter: 9, chapterTitle: '地波、多径反射与菲涅耳绕射', keySections: '§9.1–9.5 + §9.W', classroomDemo: 'S5 两径转折距离、S6 刃形绕射、S7 表面波衰减', labAssignment: '设计复杂地形微波中继站净空高度' },
    { week: 12, hours: 4, chapter: 10, chapterTitle: '对流层折射、吸收峰与雨衰预算', keySections: '§10.1–10.4 + §10.W', classroomDemo: 'S1 大气波导、S2 60 GHz 氧峰、S3 雨衰与 S6 可用度余量', labAssignment: '导出 §10.W 卫星下行链路可用度报告' },
    { week: 13, hours: 4, chapter: 11, chapterTitle: '电离层分层、色散与 GNSS 修正', keySections: '§11.1–11.5 + §11.W', classroomDemo: 'S4 临界频率与跳距、S6 北斗三号双频组合', labAssignment: '量化法拉第旋转对圆极化选择的决定性影响' },
    { week: 14, hours: 4, chapter: 12, chapterTitle: '衰落信道、ISAC 与 RIS 前沿', keySections: '§12.1–12.5', classroomDemo: 'S5 双弥散四象限、S7 RIS 乘积律、ISAC 帕累托前沿', labAssignment: '分析宽带 B 对测距 CRLB 的 √B 改进律' },
    { week: 15, hours: 4, chapter: 12, chapterTitle: '端到端系统总设计与工程答辩', keySections: '§12.W + E1–E5 复盘', classroomDemo: 'S8 全书总设计台实时联调', labAssignment: '提交 §12.W 端到端系统报告与 Python 复现' },
    { week: 16, hours: 3, chapter: 12, chapterTitle: 'AI 时代方法论总评与综合考核', keySections: '从公式到思想 · 独立提炼', classroomDemo: '给出陌生公式，学生自主命名方法、设计检验并说明边界', labAssignment: '从个人手册中选一条方法，用新案例答辩' },
  ],
};

export function getTeachingCalendar(track: StudyTrackId | 'h48' | 'h64'): {
  mode: 'h48' | 'h64';
  weeks: TeachingWeekItem[];
  totalHours: number;
} {
  const mode: 'h48' | 'h64' =
    track === 'core48' || track === 'h48' ? 'h48' : 'h64';
  const weeks = TEACHING_CALENDAR_BY_TRACK[mode];
  const totalHours = weeks.reduce((acc, w) => acc + w.hours, 0);
  return { mode, weeks, totalHours };
}

export const CHAPTER_MISCONCEPTIONS_BANK: ChapterMisconceptionEntry[] = [
  {
    chapter: 1,
    chapterTitle: '导论与电磁辐射',
    items: [
      {
        myth: '只要导线里通上很大的电流（哪怕是恒定直流或匀速运动电荷），就会向外辐射电磁波。',
        physicalTruth: '辐射严格要求电荷做加速运动（交变电流），且结构电尺寸足以打破正负感应场的近距抵消。',
        demoStep: '打开第 1 章 1.4 节的 S3，对比匀速运动与正弦加速状态下的电力线扭折波前。',
      },
      {
        myth: '天线就像功率放大器，高增益天线凭空放大了发射总功率。',
        physicalTruth: '无源天线严格遵循能量守恒，增益只是把全向辐射的球面能量压缩到更窄立体角内。',
        demoStep: '结合第 1 章辐射效率与第 3 章立体方向图面积分直观展示总功率不变。',
      },
    ],
  },
  {
    chapter: 2,
    chapterTitle: '元辐射器与场区边界',
    items: [
      {
        myth: '远场距离只和波长有关（比如 r > 10λ 就是远场）。',
        physicalTruth: '大口径天线的远场由二次相位误差 ≤ 22.5° 决定，即 $R_{\\mathrm{ff}} = 2D^2/\\lambda$，口径加倍远场距离变为 4 倍。',
        demoStep: '在第 2 章 S5 中把口径从 0.2 m 拉到 1.2 m，观察 $2D^2/\\lambda$ 从数米暴涨至上百米。',
      },
      {
        myth: '近场电磁波衰减极快是因为空气吸收严重。',
        physicalTruth: '电流元近区的 1/r² 和 1/r³ 项随距离迅速减小，源与场之间的储能交换占主导。即使介质无耗，也能观察到这种变化，同时仍有净功率向外辐射。',
        demoStep: '在第 2 章 S3 点“移到 5 cm”和“停在功率谷底”。比较瞬时负功率与整球平均向外的 0.1578 W，再在 S4 观察 kr 减小时横向电场与磁场的相位差如何趋近 90°。',
      },
    ],
  },
  {
    chapter: 3,
    chapterTitle: '天线的核心电参数',
    items: [
      {
        myth: 'S11 做到 −20 dB 就说明天线辐射效率很高、性能极佳。',
        physicalTruth: '匹配良好只说明功率“进去了”，接在 50 Ω 线上的理想匹配屏蔽负载也能做到零反射。',
        demoStep: '在第 3 章区分失配效率 $(1 - |\\Gamma|^2)$ 与辐射效率 $\\eta_{\\mathrm{rad}}$，再对照第 8 章 S2 损耗陷阱。',
      },
      {
        myth: '高频自由空间传输损耗更大，所以 28 GHz 天线通信天生比 2.4 GHz 弱得多。',
        physicalTruth: '两端增益固定时，升频使接收有效面积缩小。若两端有效面积固定且满足远场和对准条件，接收功率随频率平方增长。',
        demoStep: '在 3.6 节对比固定两端增益与固定两端有效面积，再呼应第 12 章 S7 毫米波对比。',
      },
    ],
  },
  {
    chapter: 4,
    chapterTitle: '线天线家族与 Chu 极限',
    items: [
      {
        myth: '半波振子精确长度就是 0.50λ，输入阻抗是纯实数 73.1 Ω。',
        physicalTruth: '有限导线粗细带来端部电容效应，0.50λ 处存在约 +j42.5 Ω 感抗，需缩短至约 0.47λ–0.48λ 才谐振。',
        demoStep: '在第 4 章 S3 拖动振子长度 $L/\\lambda$ 经过 0.475 与 0.500，观察输入电抗 $X_{\\mathrm{in}}$ 过零点。',
      },
      {
        myth: '只要把电小天线弯折成复杂分形或加上精妙匹配网络，就能突破 Chu 带宽限制。',
        physicalTruth: '无源无耗单模天线的 $Q_{\\min} = 1/(ka)^3 + 1/(ka)$ 由包围球体积决定，除非以牺牲辐射效率换带宽。',
        demoStep: '在第 4 章 S8 拖动 $ka$ 与 $\\eta_{\\mathrm{rad}}$，直观看到“烧掉效率换带宽”的代价曲线。',
      },
    ],
  },
  {
    chapter: 5,
    chapterTitle: '阵列天线与波束调控',
    items: [
      {
        myth: '为了提高口径增益，只要把阵元间距 d 拉大到 1λ 以上就能免费换来窄波束。',
        physicalTruth: '间距超过 λ/(1+|sinθ₀|) 会在可见空间内卷入与主瓣等高的栅瓣，形成严重空间混叠。',
        demoStep: '在第 5 章 S4 将 d/λ 从 0.5 推至 0.9 并扫描至 30°，实时观测栅瓣闯入可见区。',
      },
      {
        myth: '加窗压低副瓣没有任何代价。',
        physicalTruth: '切比雪夫或汉宁加权等效降低口径有效利用率，必然以主瓣展宽与口径效率下降为代价。',
        demoStep: '在第 5 章 S6 一键切换均匀/泰勒/切比雪夫加权，读取 HPBW 与 SLL 联动表。',
      },
    ],
  },
  {
    chapter: 6,
    chapterTitle: '口径天线与反射面',
    items: [
      {
        myth: '反射面天线的喇叭馈源照射越均匀，口径效率越高。',
        physicalTruth: '照射过均匀会导致大量能量越过碟面边缘白白溢出（溢漏损耗），工程最优边缘锥削约 −10 至 −12 dB。',
        demoStep: '在第 6 章 S4 调节馈源照射锥削，观察口径效率与溢漏效率的乘积极大值。',
      },
      {
        myth: '把大口径反射面用到更高频段，增益就会无限按 f² 增长。',
        physicalTruth: '表面均方根误差 ε 引起 Ruze 衰减 exp[−(4πε/λ)²]，存在最佳极限工作频率。',
        demoStep: '在第 6 章 S5 加载“FAST 500 m”预设，对比 1.4 GHz 与 3 GHz 的面板精度余量。',
      },
    ],
  },
  {
    chapter: 7,
    chapterTitle: '微带贴片与终端天线',
    items: [
      {
        myth: '微带贴片是从整个金属铜箔表面均匀向上辐射的。',
        physicalTruth: 'TM₁₀ 模中两非辐射边磁流前后抵消，辐射实质来自相距半介质波长的两条辐射缝隙边。',
        demoStep: '在第 7 章 S2 观察电场驻波与边缘等效磁流矢量方向。',
      },
      {
        myth: '选高介电常数基板可以既缩小尺寸又保持宽带宽。',
        physicalTruth: '高 $\\varepsilon_{\\mathrm{r}}$ 把电磁场更紧地锁在基板内，储能 Q 剧增，导致相对带宽急剧变窄并诱发表面波。',
        demoStep: '在第 7 章 S4 对比 Rogers 2.2 与陶瓷 $\\varepsilon_{\\mathrm{r}}=9.8$ 的尺寸与带宽。',
      },
    ],
  },
  {
    chapter: 8,
    chapterTitle: 'MIMO、物理引导反演与测量',
    items: [
      {
        myth: '用 VNA 测出 S 参数算出 ECC 很低，就说明手机里两根 MIMO 天线相关性很低。',
        physicalTruth: 'S 参数算 ECC 严格依赖“无耗天线”假设；当欧姆损耗大时，损耗会吸收互耦能量制造极低 ECC 的假象。',
        demoStep: '在第 8 章 S2 点击“一键复现 M3”，对比无耗公式 0.011 与真实方向图积分 0.525。',
      },
      {
        myth: 'AI 代理模型只要在训练角域内拟合误差极低，全空域预测就一定可靠。',
        physicalTruth: '缺乏麦克斯韦阵流形先验的纯黑箱多项式在盲区外推时极易发散并违背辐射功率守恒。',
        demoStep: '在第 8 章 §8.5 切换到“强噪声窄角外推”，对比黑箱失稳警报与物理引导反演。',
      },
    ],
  },
  {
    chapter: 9,
    chapterTitle: '地面波、视距与绕射',
    items: [
      {
        myth: '只要发射塔和接收塔之间肉眼看得见（光学直视），就不会发生绕射损耗。',
        physicalTruth: '电磁波传输依赖第一菲涅耳椭球通道，只要障碍物侵入 0.6r₁ 净空边界就会引起显著绕射衰落。',
        demoStep: '在第 9 章 S6 把山峰顶点拖到直视线正下方（v = 0），验证此时已有约 6 dB 绕射损耗。',
      },
      {
        myth: '地面反射波只会干扰信号，在任何距离上都是坏事。',
        physicalTruth: '在转折距离以内，直射与反射波呈波峰波谷交替；超过转折距离后反相抵消主导，路损陡变为 1/d⁴。',
        demoStep: '在第 9 章 S5 观察两径曲线在断点距离 $d_{\\mathrm{b}}$ 处斜率由 −20 dB/dec 折转为 −40 dB/dec。',
      },
    ],
  },
  {
    chapter: 10,
    chapterTitle: '对流层折射、气体与雨衰',
    items: [
      {
        myth: '60 GHz 信号衰减极大是因为水蒸气吸收。',
        physicalTruth: '22.235 GHz 与 183 GHz 是水蒸气电偶极矩吸收峰，而 50–70 GHz 与 118.75 GHz 来自氧分子永久磁偶极矩共振。',
        demoStep: '在第 10 章 S2 分别关闭水蒸气与氧气曲线，定位两类分子的谱线家族。',
      },
      {
        myth: '卫星下行遇大雨时，链路载噪比下降的 dB 数就等于雨衰 $A_{\\mathrm{rain}}$。',
        physicalTruth: '雨滴既是衰减介质也是约 275 K 的黑体噪声源，在低噪放接收机中雨致噪声温升往往带来与雨衰同量级的额外 C/N 劣化。',
        demoStep: '在第 10 章 S3 与 S6 查看 12 GHz 下 3.26 dB 衰减叠加 3.44 dB 噪声温升形成 6.70 dB 总劣化。',
      },
    ],
  },
  {
    chapter: 11,
    chapterTitle: '电离层色散与 GNSS 双频',
    items: [
      {
        myth: '只要发射功率足够大，短波就能穿透电离层或打到任意近的距离。',
        physicalTruth: '能否反射取决于频率是否低于 MUF 以及仰角条件；高仰角波穿透电离层导致发射点周围出现“跳过静区”。',
        demoStep: '在第 11 章 S4 提高工作频率超过 foF2，观察近距静区迅速扩大。',
      },
      {
        myth: 'GPS / 北斗卫星用右旋圆极化只是为了防止手机拿歪，和电离层无关。',
        physicalTruth: '地磁场引起电离层法拉第旋转，线极化波穿透后极化面随机旋转可能完全正交失配，圆极化天然免疫该旋转。',
        demoStep: '在第 11 章 S6 加载“北斗三号 B1C+B2a”预设，同时说明圆极化抗法拉第旋转机制。',
      },
    ],
  },
  {
    chapter: 12,
    chapterTitle: '无线信道、RIS 与 6G 通感',
    items: [
      {
        myth: '无源智能反射面（RIS）像中继放大器一样，随便放一小块就能把被挡住的毫米波信号恢复如初。',
        physicalTruth: '无源 RIS 级联路径遵循 1/(d₁d₂)² 乘积律，需要足够物理面积以聚能补偿两段扩散损耗。',
        demoStep: '在第 12 章 S7 调节 RIS 阵面边长，对比级联反射路径与 25 dB 遮挡直射路径。',
      },
      {
        myth: '通感一体化（ISAC）就是把一半时间给通信、一半时间给雷达，和时分复用（TDMA）没区别。',
        physicalTruth: '共享波形与功率分配依托香农容量对数的凹性，全时段复用可在同等测距精度下显著超越正交 TDMA 速率。',
        demoStep: '在第 12 章 §12.5 ISAC 帕累托图中对比共享波形实线与 TDMA 虚线的严格支配间隙。',
      },
    ],
  },
];

export const FLIPPED_DISCUSSION_TOPICS: FlippedDiscussionTopic[] = [
  {
    id: 'FD-1',
    volume: 'antenna',
    title: '从音频均衡器到相控阵加权：窗函数为什么总在“分辨率”和“旁瓣”之间拉锯？',
    methodTag: 'T4 傅里叶对偶',
    caseTag: 'E2 相控阵',
    chapters: [5, 6],
    prompt: '请对比《信号与系统》中 FIR 滤波器加窗与第 5 章相控阵泰勒加权的数学同构性，并用第 5 章 S6 演示主瓣展宽与第一副瓣下降的量化折中。',
    aiEraAngle: '让学生尝试让通用 AI 给出“既无主瓣展宽又 −50 dB 副瓣的实系数窗”，并用海森堡不确定性原理证伪其不可能性。',
  },
  {
    id: 'FD-2',
    volume: 'antenna',
    title: '500 米“中国天眼”FAST 的工程极限：为什么不是越大、频率越高就越好？',
    methodTag: 'T3 能量守恒与物理极限',
    caseTag: 'E1 FAST',
    chapters: [4, 6],
    prompt: '结合第 6 章 Ruze 公式与第 4 章 Chu 极限，讨论“极大电尺寸（表面随机容差）”与“极小电尺寸（无功储能 Q 值）”两端各自的物理硬墙。',
    aiEraAngle: '探讨 AI 主动面形貌预测如何将均方根误差 ε 从毫米级压低，从而拓展天文望远镜的高频观测窗口。',
  },
  {
    id: 'FD-3',
    volume: 'antenna',
    title: '当手机放进 8 根天线：如何在互耦、效率与 ECC 之间避免“测试假象”？',
    methodTag: 'T2 阻抗与网络映射',
    caseTag: 'E5 5G 终端',
    chapters: [3, 7, 8],
    prompt: '为何损耗越大的天线，用 VNA 测得的 S21 反而越漂亮？设计一套能在企业暗室验收会上站得住脚的终端 MIMO 评测流程。',
    aiEraAngle: '讨论在 AI 辅助天线拓扑自动优化中，为何目标函数若只写 S11/S21 而不纳入总辐射效率 $\\eta_{\\mathrm{tot}}$ 会产出“完美电阻加热器”。',
  },
  {
    id: 'FD-4',
    volume: 'antenna',
    title: 'AI 代理模型能否替代电磁麦克斯韦方程？——物理先验与纯黑箱的边界',
    methodTag: 'T7 物理约束反演',
    caseTag: 'E2 相控阵',
    chapters: [5, 8],
    prompt: '在第 8 章 §8.5 中将观测窗口缩窄至 ±25° 并加入噪声，分析为何高阶多项式代理模型会给出违背功率守恒的 +15 dB 伪峰值，而物理引导阵流形反演依然稳健。',
    aiEraAngle: '提炼“物理引导 AI（PINN / 物理可微层）”的工程落地范式：用数据加速求解，用守恒律守住外推底线。',
  },
  {
    id: 'FD-5',
    volume: 'propagation',
    title: '6G 近场革命：当 2D²/λ 膨胀到 20 米以上，传统波束成形为何全面失灵？',
    methodTag: 'T1 尺度判据与边界',
    caseTag: 'E5 6G XL-MIMO',
    chapters: [2, 8],
    prompt: '利用第 8 章 §8.1 近场聚焦实验台，演示 28 GHz 64 元阵在 2 m 处采用平面波假设造成的 −7.70 dB 增益塌陷，并讨论“同角度、不同距离”双用户空分复用的新自由度。',
    aiEraAngle: '引导学生思考近场码本从一维角度搜索变为二维（角度+距离）搜索后，AI 波束预测如何缓解巨大导频开销。',
  },
  {
    id: 'FD-6',
    volume: 'propagation',
    title: 'Ka 波段低轨卫星“穿云破雨”：给太空互联网买多大的天气保险才划算？',
    methodTag: 'T6 随机过程与统计余量',
    caseTag: 'E3 低轨卫星',
    chapters: [10, 12],
    prompt: '在 §10.W 中对比 99.5% 与 99.95% 可用度所需的额外发射功率或口径成本，说明为何现代卫星系统倾向采用自适应编码调制（ACM）而非一味堆高固定余量。',
    aiEraAngle: '讨论气象雷达数据驱动的短临降雨衰落预测如何实现星地链路提前功率与波束调度。',
  },
  {
    id: 'FD-7',
    volume: 'propagation',
    title: '北斗三号如何用一条 1/f² 色散律，把十几米电离层误差压到亚米级？',
    methodTag: 'T5 波动色散与介质映射',
    caseTag: 'E4 北斗三号',
    chapters: [11],
    prompt: '在第 11 章 S6 中切换 B1C+B2a 频点组合，推导无电离层线性组合系数，并讨论双频组合为何会带来约 2.5 倍观测噪声放大。',
    aiEraAngle: '对比物理闭合解析消去（双频组合）与单频神经网络电离层模型在磁暴极端事件中的鲁棒性差异。',
  },
  {
    id: 'FD-8',
    volume: 'propagation',
    title: '让通信基站同时充当毫米波雷达：6G 通感一体化（ISAC）的物理权衡',
    methodTag: 'T8 系统级联与资源权衡',
    caseTag: 'E5 6G ISAC',
    chapters: [3, 12],
    prompt: '在 §12.5 ISAC 实验台中拖动功率分配 ρ 与带宽 B，解释为何雷达回波受 1/R⁴ 惩罚远严于通信的 1/R²，以及宽带如何同步提升香农容量与测距 CRLB。',
    aiEraAngle: '探讨自动驾驶与低空经济无人机监管场景下，基站如何借助通感回波实时构建无线环境数字孪生。',
  },
];
