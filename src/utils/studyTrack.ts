import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import {
  DEFAULT_STUDY_TRACK,
  STUDY_TRACK_METAS,
  STUDY_TRACK_PLANS,
  STUDY_TRACK_STORAGE_KEY,
  type SectionTier,
  type StudyTrackId,
} from '../data/studyTrackData.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isStudyTrackId(value: unknown): value is StudyTrackId {
  return value === 'core48' || value === 'advanced64' || value === 'engineering';
}

export function loadStudyTrack(storage?: StorageLike | null): StudyTrackId {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return DEFAULT_STUDY_TRACK;
  try {
    const raw = store.getItem(STUDY_TRACK_STORAGE_KEY);
    return isStudyTrackId(raw) ? raw : DEFAULT_STUDY_TRACK;
  } catch {
    return DEFAULT_STUDY_TRACK;
  }
}

export function saveStudyTrack(track: StudyTrackId, storage?: StorageLike | null): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(STUDY_TRACK_STORAGE_KEY, track);
  } catch {
    // ignore storage quota or privacy restrictions
  }
}

export function getTotalTrackHours(track: StudyTrackId): number {
  let sum = 0;
  for (const ch of BOOK_CHAPTERS) {
    sum += STUDY_TRACK_PLANS[ch.id].hours[track];
  }
  return sum;
}

export function getChapterTrackHours(chapter: ActiveChapter, track: StudyTrackId): number {
  return STUDY_TRACK_PLANS[chapter].hours[track];
}

export function getSectionTier(
  chapter: ActiveChapter,
  sectionNum: string,
  track: StudyTrackId,
): SectionTier {
  const plan = STUDY_TRACK_PLANS[chapter];
  const row = plan?.sectionTiers[sectionNum];
  return row ? row[track] : 'recommended';
}

export function formatSectionTierGlyph(tier: SectionTier): { glyph: string; label: string } {
  if (tier === 'required') return { glyph: '●', label: '必学' };
  if (tier === 'recommended') return { glyph: '◐', label: '推荐' };
  return { glyph: '○', label: '选学' };
}

export function getTrackSummaryStats(track: StudyTrackId): {
  meta: (typeof STUDY_TRACK_METAS)[StudyTrackId];
  totalHours: number;
  requiredSections: number;
  recommendedSections: number;
  optionalSections: number;
} {
  let requiredSections = 0;
  let recommendedSections = 0;
  let optionalSections = 0;
  for (const ch of BOOK_CHAPTERS) {
    for (const sec of ch.sections) {
      const tier = getSectionTier(ch.id, sec.num, track);
      if (tier === 'required') requiredSections += 1;
      else if (tier === 'recommended') recommendedSections += 1;
      else optionalSections += 1;
    }
  }
  return {
    meta: STUDY_TRACK_METAS[track],
    totalHours: getTotalTrackHours(track),
    requiredSections,
    recommendedSections,
    optionalSections,
  };
}
