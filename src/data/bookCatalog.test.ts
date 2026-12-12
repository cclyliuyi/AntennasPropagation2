import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOOK_CHAPTERS,
  BOOK_SEARCH_INDEX,
  BOOK_VOLUMES,
  GB_TYPOGRAPHY_RULES,
  PHYSICAL_CONSTANTS,
  SEMANTIC_COLOR_LEGEND,
  THREE_BOOK_HIGHWAYS,
  getAdjacentChapters,
  getChapterMeta,
  searchBookIndex,
  type ActiveChapter,
} from './bookCatalog.ts';

test('Full digital textbook contains all 12 chapters in strict sequential order 1..12', () => {
  assert.equal(BOOK_CHAPTERS.length, 12);
  const ids = BOOK_CHAPTERS.map((c) => c.id);
  assert.deepEqual(ids, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  const antennaVol = BOOK_CHAPTERS.filter((c) => c.volume === 'antenna');
  const propVol = BOOK_CHAPTERS.filter((c) => c.volume === 'propagation');
  assert.equal(BOOK_VOLUMES.length, 2);
  assert.equal(antennaVol.length, 8);
  assert.equal(propVol.length, 4);
});

test('Every chapter including Chapter 5 has valid metadata, sections, and storage key', () => {
  for (let i = 1; i <= 12; i++) {
    const ch = getChapterMeta(i as ActiveChapter);
    assert.equal(ch.id, i);
    assert.ok(ch.title.length >= 2);
    assert.ok(ch.subtitle.length >= 4);
    assert.ok(ch.polarisQuestion.length >= 10);
    assert.ok(ch.sections.length >= 7, `Chapter ${i} should list at least 7 sections`);
    assert.ok(ch.storageKey.length > 0);
  }
  const ch5 = getChapterMeta(5);
  assert.equal(ch5.title, '阵列天线');
  assert.equal(ch5.storageKey, 'ch05.state');
  assert.equal(ch5.sections.length, 15);
});

test('Previous and next chapter navigation chain is unbroken from Chapter 1 through Chapter 12', () => {
  const first = getAdjacentChapters(1);
  assert.equal(first.prev, null);
  assert.equal(first.next?.id, 2);

  const fifth = getAdjacentChapters(5);
  assert.equal(fifth.prev?.id, 4);
  assert.equal(fifth.next?.id, 6);

  const last = getAdjacentChapters(12);
  assert.equal(last.prev?.id, 11);
  assert.equal(last.next, null);
});

test('Full-book search index covers every chapter 1..12 and supports keyword & category filtering', () => {
  const covered = new Set(BOOK_SEARCH_INDEX.map((item) => item.chapter));
  for (let i = 1; i <= 12; i++) {
    assert.ok(covered.has(i as ActiveChapter), `Search index missing chapter ${i}`);
  }

  const gratingHits = searchBookIndex('栅瓣');
  assert.ok(gratingHits.some((h) => h.chapter === 5));

  const formulaOnly = searchBookIndex('', 'formula');
  assert.ok(formulaOnly.length >= 12);
  assert.ok(formulaOnly.every((h) => h.category === 'formula'));

  const ch12Hits = searchBookIndex('瑞利');
  assert.ok(ch12Hits.some((h) => h.chapter === 12));
});

test('Appendix physical constants, semantic legend, GB/T rules, and book highways are complete', () => {
  assert.ok(PHYSICAL_CONSTANTS.some((c) => c.value.includes('376.7303')));
  assert.ok(
    PHYSICAL_CONSTANTS.some((c) => c.value.replace(/\\,/g, ' ').includes('299 792 458')),
  );
  assert.ok(SEMANTIC_COLOR_LEGEND.length >= 8);
  assert.equal(GB_TYPOGRAPHY_RULES.length, 3);
  assert.equal(THREE_BOOK_HIGHWAYS.length, 3);
  for (const hw of THREE_BOOK_HIGHWAYS) {
    assert.ok(hw.chapters.includes(5), `Highway ${hw.id} should connect Chapter 5`);
  }
});
