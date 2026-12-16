import {
  getChapterMeta,
  type ActiveChapter,
  type PublicationView,
} from '../data/bookCatalog.ts';

export const MAX_NAV_HISTORY = 40;

export interface NavHistoryEntry {
  id: number;
  view: PublicationView;
  /**
   * Optional section locator:
   * - For `'book'`: section anchor id such as `'methodology'`, `'toc'`, `'graduate-hub'`
   * - For a chapter: section number such as `'2.1'`, `'5.3'`, `'11.W'`
   */
  section?: string;
  /** Full human-readable location label for trail list & tooltips. */
  label: string;
  /** Compact label for inline Back button & floating dock. */
  shortLabel: string;
  /** Vertical scroll offset in px to restore when returning here. */
  scrollY: number;
  /** Epoch timestamp (ms). */
  timestamp: number;
}

export interface NavHistoryState {
  entries: NavHistoryEntry[];
  /** Index of the currently active entry (0 <= index < entries.length). */
  index: number;
  nextId: number;
}

export interface NavSnapshot {
  scrollY: number;
  section?: string;
}

export interface NavTarget {
  view: PublicationView;
  section?: string;
  scrollY?: number;
}

export const BOOK_ANCHOR_LABELS: Record<string, { label: string; shortLabel: string }> = {
  'antenna-museum': { label: '天线博物馆', shortLabel: '天线博物馆' },
  spectrum: { label: '电磁空间大作战', shortLabel: '电磁空间大作战' },
  cover: { label: '全书首页 · 封面与扉页', shortLabel: '首页 · 封面' },
  'field-atlas': { label: '全书首页 · 电磁图志', shortLabel: '首页 · 电磁图志' },
  preface: { label: '全书首页 · 写给读者', shortLabel: '首页 · 写给读者' },
  toc: { label: '全书首页 · 总目录', shortLabel: '首页 · 总目录' },
  methodology: { label: '全书首页 · 八大可迁移方法论', shortLabel: '首页 · 方法论' },
  'antenna-atlas': { label: '全书首页 · 天线家族图谱', shortLabel: '首页 · 天线图谱' },
  studio: { label: '全书首页 · 导学与演练', shortLabel: '首页 · 导学' },
  paths: { label: '全书首页 · 跨章学习路径', shortLabel: '首页 · 跨章路径' },
  benchmarks: { label: '全书首页 · 数值基准与误区', shortLabel: '首页 · 基准误区' },
  practice: { label: '全书首页 · 本科认知训练', shortLabel: '首页 · 认知训练' },
  'graduate-hub': { label: '全书首页 · 研究生创新工坊', shortLabel: '首页 · 研创工坊' },
  index: { label: '全书首页 · 概念与实验索引', shortLabel: '首页 · 全书索引' },
  appendix: { label: '全书首页 · 附录与符号规范', shortLabel: '首页 · 附录' },
  'appendix-d': { label: '全书首页 · 附录 D 工程规范', shortLabel: '首页 · 附录 D' },
  'appendix-e': { label: '全书首页 · 附录 E 国标版式', shortLabel: '首页 · 附录 E' },
  'appendix-f': { label: '全书首页 · 附录 F 教师指南', shortLabel: '首页 · 教师指南' },
  archive: { label: '全书首页 · 学习档案与诊断', shortLabel: '首页 · 学习档案' },
};

const BOOK_ANCHOR_SCAN_ORDER = [
  'cover',
  'field-atlas',
  'toc',
  'preface',
  'methodology',
  'antenna-atlas',
  'studio',
  'paths',
  'benchmarks',
  'practice',
  'graduate-hub',
  'index',
  'appendix',
  'appendix-d',
  'appendix-e',
  'appendix-f',
  'archive',
] as const;

export function normalizeNavSection(section?: string | null): string | undefined {
  if (!section) return undefined;
  const cleaned = section.trim().replace(/^§\s*/, '').replace(/^#/, '');
  return cleaned.length > 0 ? cleaned : undefined;
}

export function formatNavLabels(
  view: PublicationView,
  section?: string,
): { label: string; shortLabel: string } {
  const norm = normalizeNavSection(section);
  if (view === 'book') {
    if (norm && BOOK_ANCHOR_LABELS[norm]) {
      return BOOK_ANCHOR_LABELS[norm];
    }
    if (norm) {
      return {
        label: `全书首页 · #${norm}`,
        shortLabel: `首页 · ${norm}`,
      };
    }
    return {
      label: '全书首页 · 封面与总目录',
      shortLabel: '全书首页',
    };
  }

  const meta = getChapterMeta(view);
  if (norm) {
    const secMeta = meta.sections.find(
      (s) => s.num.toLowerCase() === norm.toLowerCase(),
    );
    if (secMeta) {
      const compactTitle =
        secMeta.title.length > 14 ? `${secMeta.title.slice(0, 14)}…` : secMeta.title;
      return {
        label: `第 ${meta.id} 章 ${meta.title} · §${secMeta.num} ${compactTitle}`,
        shortLabel: `第 ${meta.id} 章 §${secMeta.num}`,
      };
    }
    return {
      label: `第 ${meta.id} 章 ${meta.title} · §${norm}`,
      shortLabel: `第 ${meta.id} 章 §${norm}`,
    };
  }

  return {
    label: `第 ${meta.id} 章 · ${meta.title}`,
    shortLabel: `第 ${meta.id} 章 ${meta.title}`,
  };
}

export function createInitialNavHistory(
  view: PublicationView = 'book',
  section?: string,
  scrollY = 0,
  timestamp = Date.now(),
): NavHistoryState {
  const norm = normalizeNavSection(section);
  const { label, shortLabel } = formatNavLabels(view, norm);
  return {
    entries: [
      {
        id: 1,
        view,
        section: norm,
        label,
        shortLabel,
        scrollY: Math.max(0, Math.round(scrollY)),
        timestamp,
      },
    ],
    index: 0,
    nextId: 2,
  };
}

function applySnapshotToCurrent(
  state: NavHistoryState,
  snapshot?: NavSnapshot,
): NavHistoryEntry[] {
  if (!snapshot) return state.entries;
  const current = state.entries[state.index];
  if (!current) return state.entries;

  const nextScrollY = Math.max(0, Math.round(snapshot.scrollY));
  const detectedSection = normalizeNavSection(snapshot.section);
  const nextSection = detectedSection ?? current.section;
  const { label, shortLabel } = formatNavLabels(current.view, nextSection);

  if (
    current.scrollY === nextScrollY &&
    current.section === nextSection &&
    current.label === label
  ) {
    return state.entries;
  }

  const nextEntries = state.entries.slice();
  nextEntries[state.index] = {
    ...current,
    section: nextSection,
    label,
    shortLabel,
    scrollY: nextScrollY,
  };
  return nextEntries;
}

export function updateCurrentNavSnapshot(
  state: NavHistoryState,
  snapshot: NavSnapshot,
): NavHistoryState {
  const nextEntries = applySnapshotToCurrent(state, snapshot);
  if (nextEntries === state.entries) return state;
  return {
    ...state,
    entries: nextEntries,
  };
}

export function pushNavHistory(
  state: NavHistoryState,
  target: NavTarget,
  departureSnapshot?: NavSnapshot,
  timestamp = Date.now(),
): NavHistoryState {
  const stampedEntries = applySnapshotToCurrent(state, departureSnapshot);
  const current = stampedEntries[state.index];
  const targetSection = normalizeNavSection(target.section);
  const targetScrollY = Math.max(0, Math.round(target.scrollY ?? 0));

  // Avoid pushing a redundant entry when clicking the exact same location
  if (
    current &&
    current.view === target.view &&
    current.section === targetSection &&
    (target.scrollY === undefined || Math.abs(targetScrollY - current.scrollY) < 120)
  ) {
    if (stampedEntries === state.entries) return state;
    return { ...state, entries: stampedEntries };
  }

  const prefix = stampedEntries.slice(0, state.index + 1);
  const { label, shortLabel } = formatNavLabels(target.view, targetSection);
  const nextEntry: NavHistoryEntry = {
    id: state.nextId,
    view: target.view,
    section: targetSection,
    label,
    shortLabel,
    scrollY: targetScrollY,
    timestamp,
  };

  let combined = [...prefix, nextEntry];
  if (combined.length > MAX_NAV_HISTORY) {
    combined = combined.slice(combined.length - MAX_NAV_HISTORY);
  }

  return {
    entries: combined,
    index: combined.length - 1,
    nextId: state.nextId + 1,
  };
}

export function stepBackNavHistory(
  state: NavHistoryState,
  departureSnapshot?: NavSnapshot,
): NavHistoryState {
  if (state.index <= 0) return state;
  const stampedEntries = applySnapshotToCurrent(state, departureSnapshot);
  return {
    ...state,
    entries: stampedEntries,
    index: state.index - 1,
  };
}

export function stepForwardNavHistory(
  state: NavHistoryState,
  departureSnapshot?: NavSnapshot,
): NavHistoryState {
  if (state.index >= state.entries.length - 1) return state;
  const stampedEntries = applySnapshotToCurrent(state, departureSnapshot);
  return {
    ...state,
    entries: stampedEntries,
    index: state.index + 1,
  };
}

export function jumpToNavHistoryIndex(
  state: NavHistoryState,
  targetIndex: number,
  departureSnapshot?: NavSnapshot,
): NavHistoryState {
  if (
    !Number.isInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= state.entries.length ||
    targetIndex === state.index
  ) {
    return state;
  }
  const stampedEntries = applySnapshotToCurrent(state, departureSnapshot);
  return {
    ...state,
    entries: stampedEntries,
    index: targetIndex,
  };
}

export function canGoBack(state: NavHistoryState): boolean {
  return state.index > 0;
}

export function canGoForward(state: NavHistoryState): boolean {
  return state.index < state.entries.length - 1;
}

export function getCurrentNavEntry(state: NavHistoryState): NavHistoryEntry | null {
  return state.entries[state.index] ?? null;
}

export function getPreviousNavEntry(state: NavHistoryState): NavHistoryEntry | null {
  return state.index > 0 ? state.entries[state.index - 1] ?? null : null;
}

export function getNextNavEntry(state: NavHistoryState): NavHistoryEntry | null {
  return state.index < state.entries.length - 1
    ? state.entries[state.index + 1] ?? null
    : null;
}

export function getOriginNavEntry(state: NavHistoryState): NavHistoryEntry | null {
  return state.entries.length > 0 ? state.entries[0] ?? null : null;
}

/**
 * Inspects the DOM on the Book Front Matter view to find which major section
 * the reader is currently viewing near the top of the viewport.
 */
export function detectCurrentBookAnchor(doc: Document): string | undefined {
  if (doc.getElementById('antenna-museum')) return 'antenna-museum';
  if (doc.getElementById('spectrum')) return 'spectrum';
  const probeY = 160;
  let activeId: string | undefined;
  let bestTop = -Infinity;

  for (const id of BOOK_ANCHOR_SCAN_ORDER) {
    const el = doc.getElementById(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= probeY && rect.top > bestTop) {
      bestTop = rect.top;
      activeId = id;
    }
  }

  if (activeId) return activeId;
  return 'cover';
}

/**
 * Inspects the DOM inside an active chapter to infer which section number (e.g. '2.1', '11.3')
 * the reader is currently looking at.
 */
export function detectCurrentChapterSection(
  doc: Document,
  chapter: ActiveChapter,
): string | undefined {
  const meta = getChapterMeta(chapter);
  const probeY = 180;
  const knownNums = new Set(meta.sections.map((s) => s.num.toLowerCase()));

  const extractSectionNum = (el: Element): string | undefined => {
    const id = el.getAttribute('id') ?? '';
    const dataSec = el.getAttribute('data-section') ?? '';
    const candidates = [dataSec, el.getAttribute('data-n') ?? '', id];
    for (const raw of candidates) {
      if (!raw) continue;
      // Match patterns like "sec-2-1", "s2-1", "c2-s1", "ch11-s3", "2.1", "11.W"
      const directMatch = raw.match(new RegExp(`^${chapter}\\.([0-9a-zA-Z]+)$`));
      if (directMatch && knownNums.has(`${chapter}.${directMatch[1]}`.toLowerCase())) {
        return `${chapter}.${directMatch[1]}`;
      }
      const dashMatch = raw.match(new RegExp(`(?:^|[^0-9])${chapter}[-_.]s?([0-9]+|[wWrR])$`));
      if (dashMatch) {
        const candidate = `${chapter}.${dashMatch[1].toUpperCase()}`;
        if (knownNums.has(candidate.toLowerCase())) {
          return candidate;
        }
      }
      const sOnly = raw.match(/^s([0-9]+|[wWrR])$/);
      if (sOnly) {
        const candidate = `${chapter}.${sOnly[1].toUpperCase()}`;
        if (knownNums.has(candidate.toLowerCase())) {
          return candidate;
        }
      }
    }

    // Fallback: inspect heading text inside the section
    const heading = el.querySelector('h2, h3, .sec-num, .eyebrow');
    const txt = heading?.textContent ?? '';
    const textMatch = txt.match(new RegExp(`(?:^|[^0-9])(${chapter}\\.[0-9wWrR]+)(?:$|[^0-9])`));
    if (textMatch && knownNums.has(textMatch[1].toLowerCase())) {
      return textMatch[1].toUpperCase();
    }
    return undefined;
  };

  const sections = doc.querySelectorAll('section[id], .sec[id], [data-section]');
  let activeSec: string | undefined;
  let bestTop = -Infinity;

  sections.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.height < 20) return;
    if (rect.top <= probeY && rect.top > bestTop) {
      const num = extractSectionNum(el);
      if (num) {
        bestTop = rect.top;
        activeSec = num;
      }
    }
  });

  return activeSec;
}
