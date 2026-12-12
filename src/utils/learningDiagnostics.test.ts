import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { CHAPTER_METHODOLOGIES } from '../data/methodologyTransferData.ts';
import {
  CHAPTER_EXPECTED_CHECKS,
  computeDiagnosticsFromCounts,
  type ChapterRawCounts,
} from './learningDiagnostics.ts';

function makeCounts(factory: (ch: ActiveChapter) => ChapterRawCounts): Record<ActiveChapter, ChapterRawCounts> {
  const rec = {} as Record<ActiveChapter, ChapterRawCounts>;
  for (const ch of BOOK_CHAPTERS) {
    rec[ch.id] = factory(ch.id);
  }
  return rec;
}

test('empty progress yields 0 across all T1-T8 methods and returns starter recommendations', () => {
  const counts = makeCounts(() => ({
    visited: false,
    completed: false,
    mcDoneCount: 0,
    gatesDoneCount: 0,
    masteredCards: 0,
    totalCards: 8,
    transferDone: false,
  }));

  const report = computeDiagnosticsFromCounts(counts);
  assert.equal(report.overallPercent, 0);
  assert.equal(report.hasAnyActivity, false);
  assert.equal(report.methods.length, 8);
  for (const m of report.methods) {
    assert.equal(m.score, 0);
  }
  assert.equal(report.recommendations.length, 3);
  assert.equal(report.recommendations[0].chapter, 1);
});

test('100% completion across all 12 chapters yields strictly 100 across all T1-T8 and 3 highways', () => {
  const counts = makeCounts((ch) => ({
    visited: true,
    completed: true,
    mcDoneCount: CHAPTER_EXPECTED_CHECKS[ch],
    gatesDoneCount: 0,
    masteredCards: 8,
    totalCards: 8,
    transferDone: true,
  }));

  const report = computeDiagnosticsFromCounts(counts);
  assert.equal(report.overallPercent, 100);
  assert.equal(report.hasAnyActivity, true);
  for (const m of report.methods) {
    assert.equal(m.score, 100);
  }
  for (const hw of report.highways) {
    assert.equal(hw.score, 100);
  }
  assert.equal(report.recommendations.length, 0);
});

test('completing only Chapter 5 matches exact 1/|C(M)| theoretical methodology scores', () => {
  const counts = makeCounts((ch) =>
    ch === 5
      ? {
          visited: true,
          completed: true,
          mcDoneCount: CHAPTER_EXPECTED_CHECKS[5],
          gatesDoneCount: 0,
          masteredCards: 10,
          totalCards: 10,
          transferDone: true,
        }
      : {
          visited: false,
          completed: false,
          mcDoneCount: 0,
          gatesDoneCount: 0,
          masteredCards: 0,
          totalCards: 8,
          transferDone: false,
        },
  );

  const report = computeDiagnosticsFromCounts(counts);
  assert.equal(report.chapters[5].score, 1);

  for (const m of report.methods) {
    const coveredCount = BOOK_CHAPTERS.filter((c) =>
      CHAPTER_METHODOLOGIES[c.id].methodIds.includes(m.id),
    ).length;
    const expected = Math.round((1 / coveredCount) * 100);
    assert.equal(m.score, expected, `Mismatch for ${m.id}`);
  }
  assert.ok(report.recommendations.length >= 2);
});
