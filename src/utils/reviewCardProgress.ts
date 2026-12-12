export interface UnifiedReviewCard {
  id: string;
  front: string;
  back: string;
  contrastPair?: [string, string];
  section?: string;
  sectionId?: string;
  topic?: string;
}

export type ReviewFilterMode = 'all' | 'unmastered' | 'mastered';

export interface ReviewDeckStats {
  total: number;
  mastered: number;
  remaining: number;
  percent: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function getReviewStorageKey(chapter: number): string {
  const padded = String(chapter).padStart(2, '0');
  return `em_srs_mastery_ch${padded}_v1`;
}

export function loadMasteredIds(
  chapter: number,
  storage?: StorageLike | null
): Set<string> {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return new Set<string>();
  try {
    const raw = target.getItem(getReviewStorageKey(chapter));
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set<string>();
  }
}

export function saveMasteredIds(
  chapter: number,
  ids: Iterable<string>,
  storage?: StorageLike | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    const unique = Array.from(new Set(ids));
    target.setItem(getReviewStorageKey(chapter), JSON.stringify(unique));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function filterReviewCards(
  cards: UnifiedReviewCard[],
  mastered: ReadonlySet<string>,
  mode: ReviewFilterMode
): UnifiedReviewCard[] {
  if (mode === 'unmastered') {
    return cards.filter((c) => !mastered.has(c.id));
  }
  if (mode === 'mastered') {
    return cards.filter((c) => mastered.has(c.id));
  }
  return cards;
}

export function computeReviewStats(
  cards: UnifiedReviewCard[],
  mastered: ReadonlySet<string>
): ReviewDeckStats {
  const total = cards.length;
  let masteredCount = 0;
  for (const c of cards) {
    if (mastered.has(c.id)) masteredCount += 1;
  }
  const remaining = Math.max(0, total - masteredCount);
  const percent = total > 0 ? Math.round((masteredCount / total) * 100) : 0;
  return { total, mastered: masteredCount, remaining, percent };
}
