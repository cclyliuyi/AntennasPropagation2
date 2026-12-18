import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../data/bookCatalog.ts';
import {
  DEFAULT_STUDY_TRACK,
  STUDY_TRACK_PLANS,
  STUDY_TRACK_STORAGE_KEY,
} from '../data/studyTrackData.ts';
import {
  getSectionTier,
  getTotalTrackHours,
  getTrackSummaryStats,
  loadStudyTrack,
  saveStudyTrack,
} from './studyTrack.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

test('48-hour core and 64-hour advanced tracks sum strictly to 48 and 64 hours', () => {
  assert.equal(getTotalTrackHours('core48'), 48);
  assert.equal(getTotalTrackHours('advanced64'), 64);
  assert.equal(getTotalTrackHours('engineering'), 0);
});

test('STUDY_TRACK_PLANS covers 100% of BOOK_CHAPTERS sections with zero missing or extra keys', () => {
  for (const ch of BOOK_CHAPTERS) {
    const plan = STUDY_TRACK_PLANS[ch.id];
    assert.ok(plan, `Missing track plan for chapter ${ch.id}`);
    const catalogNums = ch.sections.map((s) => s.num);
    const planNums = Object.keys(plan.sectionTiers);
    assert.deepEqual(
      [...planNums].sort(),
      [...catalogNums].sort(),
      `Section mismatch in chapter ${ch.id}`,
    );
  }
});

test('core48 marks designated optional sections while engineering highlights design/budget sections', () => {
  assert.equal(getSectionTier(1, '1.4', 'core48'), 'required');
  assert.equal(getSectionTier(1, '1.5', 'core48'), 'required');
  assert.equal(getSectionTier(2, '2.5', 'core48'), 'optional');
  assert.equal(getSectionTier(5, '5.6', 'core48'), 'required');
  assert.equal(getSectionTier(6, '6.6', 'engineering'), 'required');
  assert.equal(getSectionTier(12, '12.7', 'engineering'), 'required');

  const stats48 = getTrackSummaryStats('core48');
  const stats64 = getTrackSummaryStats('advanced64');
  assert.equal(
    stats48.requiredSections + stats48.recommendedSections + stats48.optionalSections,
    BOOK_CHAPTERS.reduce((acc, c) => acc + c.sections.length, 0),
  );
  assert.ok(stats48.optionalSections > stats64.optionalSections);
});

test('loadStudyTrack / saveStudyTrack persist valid tracks and safely fallback on invalid input', () => {
  const store = createMemoryStorage();
  assert.equal(loadStudyTrack(store), DEFAULT_STUDY_TRACK);

  saveStudyTrack('core48', store);
  assert.equal(loadStudyTrack(store), 'core48');

  store.setItem(STUDY_TRACK_STORAGE_KEY, 'invalid-track');
  assert.equal(loadStudyTrack(store), DEFAULT_STUDY_TRACK);
});
