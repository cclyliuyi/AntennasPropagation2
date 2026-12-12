import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHIVE_SCHEMA_NAME,
  ARCHIVE_SCHEMA_VERSION,
  MAX_ARCHIVE_BYTES,
  applyBookArchive,
  buildArchiveFilename,
  exportBookArchive,
  parseBookArchiveJson,
} from './archiveCodec.ts';
import { BOOK_READER_STORAGE_KEY } from '../data/bookCatalog.ts';
import { STUDY_TRACK_STORAGE_KEY } from '../data/studyTrackData.ts';
import { TRANSFER_MASTERY_KEY } from './methodologyTransfer.ts';
import { getReviewStorageKey } from './reviewCardProgress.ts';

function createStore(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('export -> parse -> apply round-trips cleanly across overwrite and merge modes', () => {
  const srcStore = createStore({
    [STUDY_TRACK_STORAGE_KEY]: 'core48',
    [BOOK_READER_STORAGE_KEY]: JSON.stringify({
      lastChapter: 6,
      visitedChapters: [1, 5, 6],
      completedChapters: [1, 5],
      bookmarks: [5],
      updatedAt: '2026-12-07T00:00:00.000Z',
    }),
    [TRANSFER_MASTERY_KEY]: JSON.stringify([1, 5]),
    [getReviewStorageKey(5)]: JSON.stringify(['c5-1', 'c5-2']),
    em_ch01_progress_v1: JSON.stringify({ mcDone: { m1: true } }),
  });

  const exported = exportBookArchive(srcStore, '2026-12-07T12:00:00.000Z');
  assert.equal(exported.schema, ARCHIVE_SCHEMA_NAME);
  assert.equal(exported.schemaVersion, ARCHIVE_SCHEMA_VERSION);
  assert.equal(exported.studyTrack, 'core48');

  const parsed = parseBookArchiveJson(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.summary.visitedCount, 3);
  assert.equal(parsed.summary.masteredCardsCount, 2);

  // Merge into target store that already has chapter 11 completed
  const targetStore = createStore({
    [BOOK_READER_STORAGE_KEY]: JSON.stringify({
      lastChapter: 11,
      visitedChapters: [11],
      completedChapters: [11],
      bookmarks: [11],
      updatedAt: null,
    }),
    [getReviewStorageKey(5)]: JSON.stringify(['c5-3']),
  });

  const merged = applyBookArchive(parsed.envelope, 'merge', targetStore);
  assert.deepEqual(merged.readerState.completedChapters, [1, 5, 11]);
  assert.deepEqual(merged.readerState.bookmarks, [5, 11]);
  assert.deepEqual(JSON.parse(targetStore.getItem(getReviewStorageKey(5)) ?? '[]').sort(), [
    'c5-1',
    'c5-2',
    'c5-3',
  ]);

  // Overwrite mode replaces local state cleanly
  const overwritten = applyBookArchive(parsed.envelope, 'overwrite', targetStore);
  assert.deepEqual(overwritten.readerState.completedChapters, [1, 5]);
  assert.deepEqual(JSON.parse(targetStore.getItem(getReviewStorageKey(5)) ?? '[]').sort(), [
    'c5-1',
    'c5-2',
  ]);
});

test('parseBookArchiveJson rejects malformed JSON, wrong schemaVersion, prototype pollution, and >2MB payloads', () => {
  assert.equal(parseBookArchiveJson('not-json').ok, false);
  assert.equal(parseBookArchiveJson('').ok, false);
  assert.equal(
    parseBookArchiveJson(JSON.stringify({ schema: 'other', schemaVersion: 1 })).ok,
    false,
  );
  assert.equal(
    parseBookArchiveJson(JSON.stringify({ schema: ARCHIVE_SCHEMA_NAME, schemaVersion: 99 })).ok,
    false,
  );
  const protoPayload = `{"schema":"${ARCHIVE_SCHEMA_NAME}","schemaVersion":1,"__proto__":{"polluted":true}}`;
  assert.equal(parseBookArchiveJson(protoPayload).ok, false);

  const huge = ' '.repeat(MAX_ARCHIVE_BYTES + 10);
  assert.equal(parseBookArchiveJson(huge).ok, false);
});

test('buildArchiveFilename formats YYYYMMDD cleanly', () => {
  assert.equal(
    buildArchiveFilename(new Date(2026, 11, 7)),
    'antenna-em-archive-20261207.json',
  );
});

test('export -> parse -> apply preserves depthMode, inversionRecords, and extendedProgress across merge and overwrite', () => {
  const srcStore = createStore({
    [STUDY_TRACK_STORAGE_KEY]: 'advanced64',
    em_book_depth_v1: 'grad',
    em_book_inversion_v1: JSON.stringify({
      'INV-CH05': { passed: true, fingerprint: 'EM5-9A4C-2F1E' },
    }),
    em_book_deriv_cloze_v1: JSON.stringify({ 'ch01-d1-s2': true }),
    em_book_challenge_scores_v1: JSON.stringify({ 'cap-1': 92 }),
    em_book_counterfactual_v1: JSON.stringify({ 'cf-01': true }),
    em_book_link_budget_v1: JSON.stringify({ freqGHz: 28, marginDb: 6.4 }),
  });

  const exported = exportBookArchive(srcStore, '2026-12-10T10:00:00.000Z');
  assert.equal(exported.depthMode, 'grad');
  assert.deepEqual(exported.inversionRecords, {
    'INV-CH05': { passed: true, fingerprint: 'EM5-9A4C-2F1E' },
  });
  assert.deepEqual(exported.extendedProgress?.challengeScores, { 'cap-1': 92 });

  const parsed = parseBookArchiveJson(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const targetStore = createStore({
    em_book_inversion_v1: JSON.stringify({
      'INV-CH04': { passed: true, fingerprint: 'EM4-1122-3344' },
    }),
    em_book_challenge_scores_v1: JSON.stringify({ 'cap-2': 88 }),
  });

  const merged = applyBookArchive(parsed.envelope, 'merge', targetStore);
  assert.equal(merged.depthMode, 'grad');
  assert.equal(targetStore.getItem('em_book_depth_v1'), 'grad');
  assert.deepEqual(JSON.parse(targetStore.getItem('em_book_inversion_v1') ?? '{}'), {
    'INV-CH04': { passed: true, fingerprint: 'EM4-1122-3344' },
    'INV-CH05': { passed: true, fingerprint: 'EM5-9A4C-2F1E' },
  });
  assert.deepEqual(JSON.parse(targetStore.getItem('em_book_challenge_scores_v1') ?? '{}'), {
    'cap-1': 92,
    'cap-2': 88,
  });

  applyBookArchive(parsed.envelope, 'overwrite', targetStore);
  assert.deepEqual(JSON.parse(targetStore.getItem('em_book_inversion_v1') ?? '{}'), {
    'INV-CH05': { passed: true, fingerprint: 'EM5-9A4C-2F1E' },
  });
  assert.deepEqual(JSON.parse(targetStore.getItem('em_book_challenge_scores_v1') ?? '{}'), {
    'cap-1': 92,
  });
});
