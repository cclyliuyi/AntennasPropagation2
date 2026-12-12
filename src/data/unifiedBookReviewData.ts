import {
  KG_EDGES as CH01_RAW_EDGES,
  KG_NODES as CH01_RAW_NODES,
  SRS_CARDS as CH01_RAW_SRS,
} from './ch01Data.ts';
import {
  CH02_KG_EDGES,
  CH02_KG_NODES,
  CH02_SRS_CARDS,
} from './ch02Data.ts';
import {
  CH03_KG_EDGES,
  CH03_KG_NODES,
  CH03_SRS_CARDS,
} from './ch03Data.ts';
import {
  CH04_KG_EDGES,
  CH04_KG_NODES,
  CH04_SRS,
} from './ch04Data.ts';
import {
  CH05_KG_EDGES,
  CH05_KG_LANES,
  CH05_KG_NODES,
  CH05_REVIEW_CARDS,
} from './ch05ReviewData.ts';
import {
  CH06_KG_EDGES,
  CH06_KG_NODES,
  CH06_SRS_CARDS,
} from './ch06Data.ts';
import {
  CH07_KG_EDGES,
  CH07_KG_NODES,
  CH07_SRS_CARDS,
} from './ch07Data.ts';
import {
  CH08_KG_EDGES,
  CH08_KG_NODES,
  CH08_SRS_CARDS,
} from './ch08Data.ts';
import {
  CH09_KG_EDGES,
  CH09_KG_NODES,
  CH09_SRS_CARDS,
} from './ch09Data.ts';
import {
  CH10_KG_EDGES,
  CH10_KG_NODES,
  CH10_SRS_CARDS,
} from './ch10Data.ts';
import {
  CH11_KG_EDGES,
  CH11_KG_NODES,
  CH11_SRS_CARDS,
} from './ch11Data.ts';
import {
  CH12_KG_EDGES,
  CH12_KG_NODES,
  CH12_SRS_CARDS,
} from './ch12Data.ts';
import {
  parseChapterFromRef,
  type UnifiedKgEdge,
  type UnifiedKgLane,
  type UnifiedKgNode,
  type UnifiedKgRelation,
  type UnifiedKgRole,
} from '../utils/knowledgeGraphLayout.ts';
import type { UnifiedReviewCard } from '../utils/reviewCardProgress.ts';

export interface UnifiedChapterReviewBundle {
  chapter: number;
  kgTitle: string;
  kgSubtitle: string;
  lanes: UnifiedKgLane[];
  nodes: UnifiedKgNode[];
  edges: UnifiedKgEdge[];
  defaultSelectedId?: string;
  cards: UnifiedReviewCard[];
}

function mapRelation(raw?: string): UnifiedKgRelation {
  switch (raw) {
    case 'tradeoff':
      return 'tradeoff';
    case 'prereq':
      return 'prereq';
    case 'forward':
      return 'forward';
    case 'analogy':
      return 'analogy';
    case 'method':
      return 'method';
    default:
      return 'derives';
  }
}

function classifyRole(
  id: string,
  rawType?: string,
  section?: string
): UnifiedKgRole {
  if (id.startsWith('pre.') || id.startsWith('ext.') || rawType === 'external') {
    return 'prereq';
  }
  if (
    id.startsWith('fwd.') ||
    id.startsWith('app.') ||
    id.startsWith('fr.') ||
    rawType === 'application' ||
    (rawType === 'frontier' && !section)
  ) {
    return 'forward';
  }
  if (rawType === 'theorem') return 'theorem';
  if (rawType === 'engineering' || rawType === 'frontier') return 'engineering';
  return 'core';
}

function originFromNode(
  role: UnifiedKgRole,
  targetChapter?: number,
  fallback?: string
): string | undefined {
  if (role !== 'prereq' && role !== 'forward') return undefined;
  if (targetChapter) return `第 ${targetChapter} 章`;
  if (fallback) return fallback;
  return role === 'prereq' ? '先修基础' : '工程延伸';
}

function normalizeSectionRef(raw?: string): { section?: string; sectionId?: string } {
  if (!raw) return {};
  const trimmed = raw.replace(/^§\s*/, '').trim();
  const anchorMatch = trimmed.match(/^s(\d+)-(\d+|[WwRr])$/i);
  if (anchorMatch) {
    const suffix = /[a-z]/i.test(anchorMatch[2])
      ? anchorMatch[2].toUpperCase()
      : anchorMatch[2];
    return {
      section: `${anchorMatch[1]}.${suffix}`,
      sectionId: `s${anchorMatch[1]}-${anchorMatch[2].toLowerCase()}`,
    };
  }
  return { section: trimmed };
}

function enrichCardsFromNodes(
  chapter: number,
  rawCards: Array<{
    id: string;
    nodeKey?: string;
    front: string;
    back: string;
    contrastPair?: [string, string];
  }>,
  nodes: UnifiedKgNode[]
): UnifiedReviewCard[] {
  const byId = new Map<string, UnifiedKgNode>();
  for (const n of nodes) byId.set(n.id, n);
  return rawCards.map((c, idx) => {
    const matched = c.nodeKey ? byId.get(c.nodeKey) : undefined;
    return {
      id: `ch${String(chapter).padStart(2, '0')}-${c.id || idx + 1}`,
      front: c.front,
      back: c.back,
      contrastPair: c.contrastPair,
      section: matched?.section,
      sectionId: matched?.sectionId,
      topic: matched?.label,
    };
  });
}

// ============================================================================
// Chapter 01
// ============================================================================
const CH01_LANES: UnifiedKgLane[] = [
  {
    id: 'scale',
    indexLabel: '①',
    title: '尺度与频谱',
    sectionRange: '1.1–1.2',
    question: '为什么电尺寸 L/λ 决定器件是否必须当成天线处理？',
    color: 'var(--c-geom)',
  },
  {
    id: 'escape',
    indexLabel: '②',
    title: '电磁脱体与辐射机理',
    sectionRange: '1.3–1.5',
    question: '高频电磁场如何从张开的导线脱离并独立传播？',
    color: 'var(--c-efield)',
  },
  {
    id: 'ledger',
    indexLabel: '③',
    title: '整机收发与链路框架',
    sectionRange: '1.6–1.8',
    question: '互易性、信道与链路预算怎样把全书 12 章连成一体？',
    color: 'var(--c-beam)',
  },
];

const CH01_NODES: UnifiedKgNode[] = CH01_RAW_NODES.map((n) => {
  const role: UnifiedKgRole =
    n.mainline === 'prereq'
      ? 'prereq'
      : n.mainline === 'forward'
        ? 'forward'
        : n.type === 'theorem'
          ? 'theorem'
          : n.type === 'engineering'
            ? 'engineering'
            : 'core';
  const targetChapter = parseChapterFromRef(n.chapter);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.mainline,
    role,
    section: n.section,
    targetChapter,
    originLabel: originFromNode(role, targetChapter, n.chapter),
    note: n.note,
  };
});

const CH01_EDGES: UnifiedKgEdge[] = CH01_RAW_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 02
// ============================================================================
const CH02_LANES: UnifiedKgLane[] = [
  {
    id: 'potential',
    indexLabel: '①',
    title: '滞后势与源场求解',
    sectionRange: '2.1–2.2',
    question: '如何由时变电流分布通过滞后矢量位求得空间电磁场？',
    color: 'var(--c-phase)',
  },
  {
    id: 'zones',
    indexLabel: '②',
    title: '三区演化、对偶与近场工程',
    sectionRange: '2.3–2.4 · 2.W',
    question: '近场储能与远场辐射如何随 kr 分离，磁源怎样与电振子对偶？',
    color: 'var(--c-efield)',
  },
  {
    id: 'power',
    indexLabel: '③',
    title: '复坡印廷与功率辐射',
    sectionRange: '2.5',
    question: '如何在坡印廷定理下分离无功储能与有功辐射，并量化辐射电阻？',
    color: 'var(--c-hfield)',
  },
];

const CH02_NODES: UnifiedKgNode[] = CH02_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter =
    parseChapterFromRef(n.ref) ?? parseChapterFromRef(n.chapter);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter, n.chapter),
  };
});

const CH02_EDGES: UnifiedKgEdge[] = CH02_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 03
// ============================================================================
const CH03_LANES: UnifiedKgLane[] = [
  {
    id: 'shape',
    indexLabel: '①',
    title: '方向图与极化形态',
    sectionRange: '3.1–3.2',
    question: '怎样用立体角、波束宽度与极化椭圆完整刻画天线的空间特征？',
    color: 'var(--c-beam)',
  },
  {
    id: 'ledger',
    indexLabel: '②',
    title: '阻抗匹配与增益效率',
    sectionRange: '3.2–3.4',
    question: '端口反射、欧姆损耗与方向性系数如何决定实际辐射增益？',
    color: 'var(--c-geom)',
  },
  {
    id: 'link',
    indexLabel: '③',
    title: '互易接收与链路预算',
    sectionRange: '3.5–3.6',
    question: '有效口径、弗里斯公式与噪声温度如何闭合端到端无线链路？',
    color: 'var(--c-efield)',
  },
];

const CH03_NODES: UnifiedKgNode[] = CH03_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = n.refChapter;
  const secRef =
    role === 'prereq' || role === 'forward' ? {} : normalizeSectionRef(n.section);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: secRef.section,
    sectionId: secRef.sectionId,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH03_EDGES: UnifiedKgEdge[] = CH03_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 04
// ============================================================================
const CH04_LANES: UnifiedKgLane[] = [
  {
    id: 'current',
    indexLabel: '①',
    title: '驻波电流与对称振子',
    sectionRange: '4.1',
    question: '有限长导线上的正弦驻波如何决定方向图、辐射电阻与谐振？',
    color: 'var(--c-current)',
  },
  {
    id: 'neighbor',
    indexLabel: '②',
    title: '地面镜像与寄生耦合',
    sectionRange: '4.2–4.4',
    question: '导电地面和无源寄生振子如何重塑方向图与输入阻抗？',
    color: 'var(--c-efield)',
  },
  {
    id: 'geometry',
    indexLabel: '③',
    title: '几何变形与宽带拓展',
    sectionRange: '4.5–4.6',
    question: '弯折、加粗、加载、螺旋与对数周期如何突破窄带与尺寸瓶颈？',
    color: 'var(--c-geom)',
  },
];

const CH04_NODES: UnifiedKgNode[] = CH04_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH04_EDGES: UnifiedKgEdge[] = CH04_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 06
// ============================================================================
const CH06_LANES: UnifiedKgLane[] = [
  {
    id: 'equivalence',
    indexLabel: '①',
    title: '等效原理与口径场源',
    sectionRange: '6.1',
    question: '如何把封闭开口上的切向电磁场转化为可计算的等效面电流与面磁流？',
    color: 'var(--c-efield)',
  },
  {
    id: 'fourier',
    indexLabel: '②',
    title: '口径傅里叶对偶与典型口径',
    sectionRange: '6.2–6.3',
    question: '矩形/圆形口径与喇叭、缝隙的远场方向图如何由二维傅里叶变换决定？',
    color: 'var(--c-phase)',
  },
  {
    id: 'efficiency',
    indexLabel: '③',
    title: '反射面与口径效率折衷',
    sectionRange: '6.2–6.5',
    question: '溢漏、照射锥削、遮挡与表面公差如何共同制约高增益反射面天线？',
    color: 'var(--c-beam)',
  },
];

const CH06_NODES: UnifiedKgNode[] = CH06_KG_NODES.map((n) => {
  const role: UnifiedKgRole =
    n.kind === 'external'
      ? 'prereq'
      : n.kind === 'forward'
        ? 'forward'
        : n.id === 'c.equivalence' || n.id === 'c.ftpair' || n.id === 'c.paraboloid'
          ? 'theorem'
          : 'core';
  const targetChapter = parseChapterFromRef(n.id);
  const cleanSection =
    role === 'prereq' || role === 'forward'
      ? undefined
      : n.section.replace(/^§\s*/, '');
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: cleanSection,
    targetChapter,
    originLabel: originFromNode(role, targetChapter, n.section),
  };
});

const CH06_EDGES: UnifiedKgEdge[] = CH06_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation:
    e.kind === 'tradeoff'
      ? 'tradeoff'
      : e.kind === 'analogy'
        ? 'analogy'
        : e.from.startsWith('ext.')
          ? 'prereq'
          : e.to.startsWith('fwd.')
            ? 'forward'
            : 'derives',
}));

// ============================================================================
// Chapter 07
// ============================================================================
const CH07_LANES: UnifiedKgLane[] = [
  {
    id: 'radiate',
    indexLabel: '①',
    title: '磁流元：缝隙阵与微带双缝',
    sectionRange: '7.1–7.3',
    question: '从单缝巴比涅对偶与波导纵缝阵出发，薄贴片为何等效为双磁流缝与高 Q 谐振腔？',
    color: 'var(--c-efield)',
  },
  {
    id: 'tune',
    indexLabel: '②',
    title: '馈电匹配与 Q 值预算',
    sectionRange: '7.4',
    question: '微带线/探针/口径开缝馈电、谐振器 Q 值、板材损耗与表面波如何决定效率与带宽？',
    color: 'var(--c-phase)',
  },
  {
    id: 'tradeoff',
    indexLabel: '③',
    title: '宽带圆极化、小型化与终端落地',
    sectionRange: '7.5–7.6',
    question: '多谐振宽带、单馈圆极化、金属边框断缝 IFA/PIFA 与 AiP/超表面如何权衡突破？',
    color: 'var(--c-geom)',
  },
];

const CH07_NODES: UnifiedKgNode[] = CH07_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref) ?? parseChapterFromRef(n.id);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: role === 'prereq' || role === 'forward' ? undefined : n.section,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH07_EDGES: UnifiedKgEdge[] = CH07_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 08
// ============================================================================
const CH08_LANES: UnifiedKgLane[] = [
  {
    id: 'multi',
    indexLabel: '①',
    title: '多端口互耦与 MIMO 分集',
    sectionRange: '8.1–8.2',
    question: '多天线共用有限空间时，互耦与包络相关性如何制约分集与容量？',
    color: 'var(--c-phase)',
  },
  {
    id: 'simulate',
    indexLabel: '②',
    title: '计算电磁学建模与验证',
    sectionRange: '8.3',
    question: 'MoM、FEM 与 FDTD 各自适合哪类天线，怎样判断仿真结果可信？',
    color: 'var(--c-geom)',
  },
  {
    id: 'measure',
    indexLabel: '③',
    title: '暗室实测与不确定度闭合',
    sectionRange: '8.4–8.5',
    question: '矢网校准、远近场暗室测量与 OTA 测试如何验证真实整机性能？',
    color: 'var(--c-beam)',
  },
];

const CH08_NODES: UnifiedKgNode[] = CH08_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: role === 'prereq' || role === 'forward' ? undefined : n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH08_EDGES: UnifiedKgEdge[] = CH08_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 09
// ============================================================================
const CH09_LANES: UnifiedKgLane[] = [
  {
    id: 'clear',
    indexLabel: '①',
    title: '自由空间与菲涅耳净空',
    sectionRange: '9.1–9.3 · 9.W',
    question: '为什么“肉眼可见”仍不够，还必须留出第一菲涅耳区净空？',
    color: 'var(--c-beam)',
  },
  {
    id: 'bounce',
    indexLabel: '②',
    title: '地面反射与双径干涉',
    sectionRange: '9.4',
    question: '直射波与地面反射波的叠加如何引出临界距离与 d⁴ 衰减规律？',
    color: 'var(--c-efield)',
  },
  {
    id: 'bend',
    indexLabel: '③',
    title: '刃口绕射与地表面波',
    sectionRange: '9.5',
    question: '遇到山峰阻挡或超视距曲面地球时，电波如何绕射并贴地传播？',
    color: 'var(--c-geom)',
  },
];

const CH09_NODES: UnifiedKgNode[] = CH09_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref);
  const secRef =
    role === 'prereq' || role === 'forward' ? {} : normalizeSectionRef(n.section);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: secRef.section,
    sectionId: secRef.sectionId,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH09_EDGES: UnifiedKgEdge[] = CH09_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 10
// ============================================================================
const CH10_LANES: UnifiedKgLane[] = [
  {
    id: 'refract',
    indexLabel: '①',
    title: '折射率梯度与波导反常传播',
    sectionRange: '10.1',
    question: '大气折射率随高度的变化如何让电波弯曲、陷获或产生多径？',
    color: 'var(--c-geom)',
  },
  {
    id: 'absorb',
    indexLabel: '②',
    title: '气体吸收、雨衰与去极化',
    sectionRange: '10.2–10.3',
    question: '进入厘米波与毫米波后，水汽、氧气与雨滴如何消耗并退化信号？',
    color: 'var(--c-efield)',
  },
  {
    id: 'satlink',
    indexLabel: '③',
    title: '噪声增温与星地链路可用度',
    sectionRange: '10.4 · 10.W',
    question: '雨衰同步抬高天空噪声温度时，卫星通信如何计算链路余量与可用度？',
    color: 'var(--c-beam)',
  },
];

const CH10_NODES: UnifiedKgNode[] = CH10_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: role === 'prereq' || role === 'forward' ? undefined : n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH10_EDGES: UnifiedKgEdge[] = CH10_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 11
// ============================================================================
const CH11_LANES: UnifiedKgLane[] = [
  {
    id: 'mirror',
    indexLabel: '①',
    title: '等离子体色散与分层折射',
    sectionRange: '11.1–11.2',
    question: '自由电子密度如何决定等离子体频率，并让电离层成为频选反射镜？',
    color: 'var(--c-phase)',
  },
  {
    id: 'hop',
    indexLabel: '②',
    title: '斜射跳距与短波可用频率窗口',
    sectionRange: '11.3',
    question: '正割定律、越距盲区、MUF 与 LUF 如何框定全球短波通信窗口？',
    color: 'var(--c-geom)',
  },
  {
    id: 'through',
    indexLabel: '③',
    title: '穿层磁离子效应与星地修正',
    sectionRange: '11.4–11.5',
    question: '法拉第旋转、群时延色散与电离层闪烁如何影响 GNSS 与星地链路？',
    color: 'var(--c-beam)',
  },
];

const CH11_NODES: UnifiedKgNode[] = CH11_KG_NODES.map((n) => {
  const role = classifyRole(n.id, n.type, n.section);
  const targetChapter = parseChapterFromRef(n.ref);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : role === 'forward' ? 'forward' : n.lane,
    role,
    section: role === 'prereq' || role === 'forward' ? undefined : n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
  };
});

const CH11_EDGES: UnifiedKgEdge[] = CH11_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

// ============================================================================
// Chapter 12
// ============================================================================
const CH12_LANES: UnifiedKgLane[] = [
  {
    id: 'large',
    indexLabel: '①',
    title: '大尺度路损与阴影覆盖',
    sectionRange: '12.1',
    question: '复杂城区的平均路径损耗与对数正态阴影如何决定小区覆盖率？',
    color: 'var(--c-geom)',
  },
  {
    id: 'small',
    indexLabel: '②',
    title: '多径快衰落与双选择性信道',
    sectionRange: '12.2–12.4',
    question: '随机相量和、时延扩展与多普勒如何刻画瑞利/莱斯及相干带宽与时间？',
    color: 'var(--c-phase)',
  },
  {
    id: 'system',
    indexLabel: '③',
    title: '抗衰落技术与全书端到端收官',
    sectionRange: '12.4–12.5',
    question: '分集、OFDM、MIMO、RIS 如何对抗无线信道并闭合全书端到端链路？',
    color: 'var(--c-beam)',
  },
];

const CH12_NODES: UnifiedKgNode[] = CH12_KG_NODES.map((n) => {
  const role: UnifiedKgRole =
    n.lane === 'external' || n.type === 'external'
      ? 'prereq'
      : n.type === 'theorem'
        ? 'theorem'
        : n.type === 'engineering'
          ? 'engineering'
          : 'core';
  const targetChapter = n.chapter ?? parseChapterFromRef(n.ref);
  return {
    id: n.id,
    label: n.label,
    lane: role === 'prereq' ? 'prereq' : n.lane,
    role,
    section: role === 'prereq' ? undefined : n.section,
    derivation: n.derivation,
    sandbox: n.sandbox,
    targetChapter,
    originLabel: originFromNode(role, targetChapter),
    tags: n.highways,
  };
});

const CH12_EDGES: UnifiedKgEdge[] = CH12_KG_EDGES.map((e) => ({
  from: e.from,
  to: e.to,
  relation: mapRelation(e.type),
  note: e.note,
}));

export const CH12_HIGHWAY_GROUPS = [
  {
    id: 'fourier',
    label: '高速路 ① 傅里叶对偶',
    color: 'var(--c-phase)',
    description: '阵列与口径的空间傅里叶对偶 → 时延扩展 ↔ 相干带宽、多普勒 ↔ 相干时间、OFDM 子载波正交。',
  },
  {
    id: 'fresnel',
    label: '高速路 ② 菲涅耳与相干边界',
    color: 'var(--c-geom)',
    description: '射线几何与绕射遮挡边界 → 城区绕射损耗与对数正态阴影起伏的物理根源。',
  },
  {
    id: 'budget',
    label: '高速路 ③ 端到端链路预算',
    color: 'var(--c-beam)',
    description: '弗里斯公式与有效口径 → 大尺度路损、阴影余量、衰落余量与分集/MIMO 增益汇总。',
  },
];

// ============================================================================
// Master Registry of All 12 Chapters
// ============================================================================
export const ALL_CHAPTER_REVIEW_BUNDLES: Record<number, UnifiedChapterReviewBundle> = {
  1: {
    chapter: 1,
    kgTitle: '第 1 章知识图谱：从电路失效到全书链路框架',
    kgSubtitle:
      '沿“电尺寸尺度 → 电磁场脱体辐射 → 收发互易与链路预算”三条主线，建立天线与电波传播的全局认知地图。',
    lanes: CH01_LANES,
    nodes: CH01_NODES,
    edges: CH01_EDGES,
    defaultSelectedId: 'c.esize',
    cards: enrichCardsFromNodes(
      1,
      CH01_RAW_SRS.map((c) => ({
        id: c.id,
        nodeKey: c.nodeId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH01_NODES
    ),
  },
  2: {
    chapter: 2,
    kgTitle: '第 2 章知识图谱：电磁辐射基础与场区演进',
    kgSubtitle:
      '从滞后矢量位出发，沿“源场求解 → 赫兹偶极子近远场分离 → 磁流对偶与辐射功率”三条主线构建辐射理论基石。',
    lanes: CH02_LANES,
    nodes: CH02_NODES,
    edges: CH02_EDGES,
    defaultSelectedId: 'c.hertz',
    cards: enrichCardsFromNodes(
      2,
      CH02_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.nodeId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH02_NODES
    ),
  },
  3: {
    chapter: 3,
    kgTitle: '第 3 章知识图谱：天线度量体系与链路闭合',
    kgSubtitle:
      '沿“方向图与极化形态 → 端口阻抗与效率增益 → 互易有效口径与弗里斯预算”三条主线，统一全部天线性能指标。',
    lanes: CH03_LANES,
    nodes: CH03_NODES,
    edges: CH03_EDGES,
    defaultSelectedId: 'c.friis',
    cards: enrichCardsFromNodes(
      3,
      CH03_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.conceptId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH03_NODES
    ),
  },
  4: {
    chapter: 4,
    kgTitle: '第 4 章知识图谱：线天线家族与结构演化',
    kgSubtitle:
      '从对称振子驻波电流出发，沿“电流分布 → 地面镜像与寄生耦合 → 几何变形与宽带拓展”三条主线贯通线天线设计。',
    lanes: CH04_LANES,
    nodes: CH04_NODES,
    edges: CH04_EDGES,
    defaultSelectedId: 'c.halfwave',
    cards: enrichCardsFromNodes(
      4,
      CH04_SRS.map((c) => ({
        id: c.id,
        nodeKey: c.conceptId,
        front: c.q,
        back: c.a,
        contrastPair: c.contrastPair,
      })),
      CH04_NODES
    ),
  },
  5: {
    chapter: 5,
    kgTitle: '第 5 章知识图谱：相控干涉、空间采样与阵列工程',
    kgSubtitle:
      '围绕“干涉与乘积结构 → 空间采样与波束扫描 → 能量守恒与工程折衷”三条主线与八大分析工具，完整展开相控阵理论与设计。',
    lanes: CH05_KG_LANES,
    nodes: CH05_KG_NODES,
    edges: CH05_KG_EDGES,
    defaultSelectedId: 'c.afN',
    cards: CH05_REVIEW_CARDS,
  },
  6: {
    chapter: 6,
    kgTitle: '第 6 章知识图谱：口径天线与傅里叶光学对偶',
    kgSubtitle:
      '沿“惠更斯等效原理 → 口径场与远场傅里叶对偶 → 反射面口径效率折衷”三条主线，把离散阵列推广到连续口径。',
    lanes: CH06_LANES,
    nodes: CH06_NODES,
    edges: CH06_EDGES,
    defaultSelectedId: 'c.ftpair',
    cards: enrichCardsFromNodes(
      6,
      CH06_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.concept,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH06_NODES
    ),
  },
  7: {
    chapter: 7,
    kgTitle: '第 7 章知识图谱：缝隙天线、微带双缝与现代终端集成',
    kgSubtitle:
      '沿“磁流元（波导单缝 → 微带双缝与腔模）→ 馈电匹配与 Q 值预算 → 宽带/圆极化与现代终端落地”三条主线，打通显性缝隙与平面微带。',
    lanes: CH07_LANES,
    nodes: CH07_NODES,
    edges: CH07_EDGES,
    defaultSelectedId: 'c.slot',
    cards: enrichCardsFromNodes(
      7,
      CH07_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.conceptId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH07_NODES
    ),
  },
  8: {
    chapter: 8,
    kgTitle: '第 8 章知识图谱：多天线系统、电磁仿真与暗室实测',
    kgSubtitle:
      '作为“天线篇（第 1–8 章）”收官，沿“多端口互耦与 MIMO → 计算电磁学验证 → 暗室远近场实测”三条主线实现理论到实测闭合。',
    lanes: CH08_LANES,
    nodes: CH08_NODES,
    edges: CH08_EDGES,
    defaultSelectedId: 'c.coupling',
    cards: enrichCardsFromNodes(
      8,
      CH08_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.nodeId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH08_NODES
    ),
  },
  9: {
    chapter: 9,
    kgTitle: '第 9 章知识图谱：近地电波传播的三种物理机制',
    kgSubtitle:
      '沿“自由空间与菲涅耳净空 → 地面反射双径干涉 → 刃口绕射与地表面波”三条主线，用第一菲涅耳半径统一近地链路评估。',
    lanes: CH09_LANES,
    nodes: CH09_NODES,
    edges: CH09_EDGES,
    defaultSelectedId: 'c.fresnelzone',
    cards: enrichCardsFromNodes(
      9,
      CH09_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.node,
        front: c.front,
        back: c.back,
      })),
      CH09_NODES
    ),
  },
  10: {
    chapter: 10,
    kgTitle: '第 10 章知识图谱：对流层折射、雨衰与星地链路可用度',
    kgSubtitle:
      '沿“大气折射与波导 → 气体吸收与雨致衰减/去极化 → 噪声增温与高可用度星地预算”三条主线解析全天候大气传播。',
    lanes: CH10_LANES,
    nodes: CH10_NODES,
    edges: CH10_EDGES,
    defaultSelectedId: 'c.gas',
    cards: enrichCardsFromNodes(
      10,
      CH10_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.conceptId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH10_NODES
    ),
  },
  11: {
    chapter: 11,
    kgTitle: '第 11 章知识图谱：电离层色散、短波跳距与穿层效应',
    kgSubtitle:
      '沿“等离子体分层反射 → 短波斜射跳距与 MUF/LUF 窗口 → 穿层法拉第旋转、群时延与闪烁”三条主线掌握高空传播。',
    lanes: CH11_LANES,
    nodes: CH11_NODES,
    edges: CH11_EDGES,
    defaultSelectedId: 'c.secant',
    cards: enrichCardsFromNodes(
      11,
      CH11_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.conceptId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH11_NODES
    ),
  },
  12: {
    chapter: 12,
    kgTitle: '第 12 章知识图谱：移动无线信道与全书 12 章总收官',
    kgSubtitle:
      '沿“大尺度路损与阴影 → 多径快衰落与双选择性 → 分集/OFDM/MIMO 抗衰落”三条主线，并可切换三条贯通全书的高速脉络。',
    lanes: CH12_LANES,
    nodes: CH12_NODES,
    edges: CH12_EDGES,
    defaultSelectedId: 'c.e2e',
    cards: enrichCardsFromNodes(
      12,
      CH12_SRS_CARDS.map((c) => ({
        id: c.id,
        nodeKey: c.nodeId,
        front: c.front,
        back: c.back,
        contrastPair: c.contrastPair,
      })),
      CH12_NODES
    ),
  },
};
