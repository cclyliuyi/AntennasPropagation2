import {
  BOOK_CHAPTERS,
  THREE_BOOK_HIGHWAYS,
  getChapterMeta,
  readChapterActivity,
  type ActiveChapter,
  type BookReaderState,
} from '../data/bookCatalog.ts';
import { CHAPTER_METHODOLOGIES, CORE_METHODOLOGIES } from '../data/methodologyTransferData.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../data/unifiedBookReviewData.ts';
import { loadTransferCompleted, type MethodId } from './methodologyTransfer.ts';
import { loadMasteredIds, type StorageLike } from './reviewCardProgress.ts';

/**
 * Calibrated expected interactive micro-check + gate counts per chapter.
 * Prevents division-by-zero and normalizes m_c cleanly onto [0, 1].
 */
export const CHAPTER_EXPECTED_CHECKS: Record<ActiveChapter, number> = {
  1: 10,
  2: 10,
  3: 10,
  4: 10,
  5: 12,
  6: 10,
  7: 10,
  8: 10,
  9: 10,
  10: 10,
  11: 10,
  12: 10,
};

export interface ChapterMasteryBreakdown {
  chapter: ActiveChapter;
  /** Reading completeness [0, 1] */
  v: number;
  /** Review card mastery [0, 1] */
  r: number;
  /** Micro-checks & prediction gates [0, 1] */
  m: number;
  /** Cross-course methodology transfer self-check [0, 1] */
  t: number;
  /** Composite chapter score s_c = 0.25v + 0.30r + 0.25m + 0.20t */
  score: number;
  masteredCards: number;
  totalCards: number;
  checksDone: number;
  transferDone: boolean;
}

export interface MethodDiagnosticItem {
  id: MethodId;
  name: string;
  shortName: string;
  score: number; // 0..100 integer
  rawScore: number; // 0..1
  chapters: ActiveChapter[];
}

export interface HighwayDiagnosticItem {
  id: string;
  title: string;
  accentVar: string;
  score: number; // 0..100 integer
  chapters: ActiveChapter[];
}

export interface StudyRecommendation {
  chapter: ActiveChapter;
  chapterTitle: string;
  section: string;
  methodId: MethodId;
  methodShortName: string;
  reason: string;
}

export interface LearningDiagnosticsReport {
  overallPercent: number;
  hasAnyActivity: boolean;
  chapters: Record<ActiveChapter, ChapterMasteryBreakdown>;
  methods: MethodDiagnosticItem[];
  highways: HighwayDiagnosticItem[];
  recommendations: StudyRecommendation[];
}

export interface ChapterRawCounts {
  visited: boolean;
  completed: boolean;
  mcDoneCount: number;
  gatesDoneCount: number;
  inquiriesDoneCount?: number;
  inquiriesTotalCount?: number;
  masteredCards: number;
  totalCards: number;
  transferDone: boolean;
}

export function computeChapterMastery(
  chapter: ActiveChapter,
  counts: ChapterRawCounts,
): ChapterMasteryBreakdown {
  const inquiriesDone = Math.max(0, counts.inquiriesDoneCount ?? 0);
  const checksDone = Math.max(0, counts.mcDoneCount + counts.gatesDoneCount + inquiriesDone);
  let v = 0;
  if (counts.completed) v = 1.0;
  else if (counts.visited && (checksDone > 0 || counts.masteredCards > 0 || counts.transferDone)) {
    v = 0.4;
  } else if (counts.visited) {
    // Passive scroll/visit alone contributes strictly < 10% overall (0.10 * 0.25 = 2.5%)
    v = 0.08;
  }

  const totalCards = Math.max(0, counts.totalCards);
  const masteredCards = Math.max(0, Math.min(totalCards, counts.masteredCards));
  const r = totalCards > 0 ? masteredCards / totalCards : 0;

  const expectedChecks = Math.max(1, CHAPTER_EXPECTED_CHECKS[chapter]);
  const m = Math.min(1, checksDone / expectedChecks);

  const t = counts.transferDone ? 1.0 : 0;

  // Emphasize real interactive engagement & assessment (m: 0.40, r: 0.30, t: 0.20, v: 0.10)
  const score = 0.10 * v + 0.30 * r + 0.40 * m + 0.20 * t;

  return {
    chapter,
    v,
    r,
    m,
    t,
    score,
    masteredCards,
    totalCards,
    checksDone,
    transferDone: counts.transferDone,
  };
}

export function computeDiagnosticsFromCounts(
  rawCountsByChapter: Record<ActiveChapter, ChapterRawCounts>,
): LearningDiagnosticsReport {
  const chapters = {} as Record<ActiveChapter, ChapterMasteryBreakdown>;
  let sumAll = 0;
  let hasAnyActivity = false;

  for (const ch of BOOK_CHAPTERS) {
    const breakdown = computeChapterMastery(ch.id, rawCountsByChapter[ch.id]);
    chapters[ch.id] = breakdown;
    sumAll += breakdown.score;
    if (breakdown.score > 0) hasAnyActivity = true;
  }

  const overallPercent = Math.round((sumAll / BOOK_CHAPTERS.length) * 100);

  const methods: MethodDiagnosticItem[] = CORE_METHODOLOGIES.map((meth) => {
    const covered: ActiveChapter[] = [];
    for (const ch of BOOK_CHAPTERS) {
      if (CHAPTER_METHODOLOGIES[ch.id].methodIds.includes(meth.id)) {
        covered.push(ch.id);
      }
    }
    const rawScore =
      covered.length > 0
        ? covered.reduce((acc, chId) => acc + chapters[chId].score, 0) / covered.length
        : 0;
    return {
      id: meth.id,
      name: meth.name,
      shortName: meth.shortName,
      score: Math.round(rawScore * 100),
      rawScore,
      chapters: covered,
    };
  });

  const highways: HighwayDiagnosticItem[] = THREE_BOOK_HIGHWAYS.map((hw) => {
    const raw =
      hw.chapters.length > 0
        ? hw.chapters.reduce((acc, chId) => acc + chapters[chId].score, 0) / hw.chapters.length
        : 0;
    return {
      id: hw.id,
      title: hw.title,
      accentVar: hw.accentVar,
      score: Math.round(raw * 100),
      chapters: hw.chapters,
    };
  });

  const recommendations: StudyRecommendation[] = [];

  if (!hasAnyActivity) {
    const ch1 = getChapterMeta(1);
    const ch2 = getChapterMeta(2);
    const ch5 = getChapterMeta(5);
    recommendations.push(
      {
        chapter: 1,
        chapterTitle: ch1.title,
        section: '1.1',
        methodId: 'T3',
        methodShortName: '坐标变换与不变量',
        reason: '建议从第 1 章 §1.1 无量纲电尺寸标尺起步，建立“路”与“场”的统一边界。',
      },
      {
        chapter: 2,
        chapterTitle: ch2.title,
        section: '2.1',
        methodId: 'T1',
        methodShortName: '源与场的时空卷积',
        reason: '从第 2 章推迟磁矢位出发，打通“源 × 环境格林函数”空间卷积与时间因果积淀。',
      },
      {
        chapter: 5,
        chapterTitle: ch5.title,
        section: '5.4',
        methodId: 'T4',
        methodShortName: '对偶与傅里叶同构',
        reason: '第 5 章是全书 T1–T8 方法论核心枢纽，适合掌握基础后重点研读。',
      },
    );
  } else {
    const sortedMethods = [...methods].sort((a, b) => a.rawScore - b.rawScore);
    const usedChapters = new Set<ActiveChapter>();

    for (const meth of sortedMethods) {
      if (recommendations.length >= 3) break;
      if (meth.score >= 95) continue;
      // Pick the weakest chapter covered by this methodology
      const sortedCh = [...meth.chapters].sort((a, b) => chapters[a].score - chapters[b].score);
      const targetCh = sortedCh.find((c) => !usedChapters.has(c)) ?? sortedCh[0];
      if (!targetCh || usedChapters.has(targetCh)) continue;

      usedChapters.add(targetCh);
      const bd = chapters[targetCh];
      const chMeta = getChapterMeta(targetCh);
      const spec = CHAPTER_METHODOLOGIES[targetCh];
      const mapped = spec.mappings.find((mp) => mp.methodId === meth.id) ?? spec.mappings[0];
      const sec = mapped?.chapterSection ?? chMeta.sections[0]?.num ?? `${targetCh}.1`;

      let reason: string;
      if (bd.v === 0) {
        reason = `尚未开始第 ${targetCh} 章阅读，该章承载 ${meth.id}（${meth.shortName}）核心案例（§${sec}）。`;
      } else if (bd.r < 0.5) {
        reason = `第 ${targetCh} 章复习卡片仅掌握 ${bd.masteredCards}/${bd.totalCards} 张，建议结合 §${sec} 巩固 ${meth.id}。`;
      } else if (!bd.transferDone) {
        reason = `第 ${targetCh} 章跨课程迁移思辨尚未完成，完成后可直接提升 ${meth.id}（${meth.shortName}）掌握度。`;
      } else {
        reason = `建议回看第 ${targetCh} 章 §${sec} 并完成剩余随堂自测，进一步补强 ${meth.id}。`;
      }

      recommendations.push({
        chapter: targetCh,
        chapterTitle: chMeta.title,
        section: sec,
        methodId: meth.id,
        methodShortName: meth.shortName,
        reason,
      });
    }
  }

  return {
    overallPercent,
    hasAnyActivity,
    chapters,
    methods,
    highways,
    recommendations,
  };
}

export function buildLiveDiagnostics(
  readerState: BookReaderState,
  storage?: StorageLike | null,
): LearningDiagnosticsReport {
  const transferSet = loadTransferCompleted(storage ?? undefined);
  const rawCounts = {} as Record<ActiveChapter, ChapterRawCounts>;

  for (const ch of BOOK_CHAPTERS) {
    const act = readChapterActivity(ch.id, readerState, storage ?? undefined);
    const bundle = ALL_CHAPTER_REVIEW_BUNDLES[ch.id];
    const totalCards = bundle ? bundle.cards.length : 0;
    const masteredSet = loadMasteredIds(ch.id, storage);
    let masteredCards = 0;
    if (bundle) {
      for (const card of bundle.cards) {
        if (masteredSet.has(card.id)) masteredCards += 1;
      }
    }

    rawCounts[ch.id] = {
      visited: act.visited,
      completed: act.completed,
      mcDoneCount: act.mcDoneCount,
      gatesDoneCount: act.gatesDoneCount,
      inquiriesDoneCount: act.inquiriesDoneCount,
      inquiriesTotalCount: act.inquiriesTotalCount,
      masteredCards,
      totalCards,
      transferDone: transferSet.has(ch.id),
    };
  }

  return computeDiagnosticsFromCounts(rawCounts);
}
