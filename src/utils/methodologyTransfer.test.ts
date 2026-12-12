import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTER_METHODOLOGIES,
  CORE_METHODOLOGIES,
  EE_SOURCE_COURSES,
} from '../data/methodologyTransferData.ts';
import {
  getChaptersByMethodId,
  getChaptersBySourceCourse,
  getCrossCourseCount,
  loadTransferCompleted,
  saveTransferCompleted,
  validateMethodologySystem,
} from './methodologyTransfer.ts';

test('Cross-course methodology taxonomy and 12-chapter transfer data integrity', async (t) => {
  await t.test('passes full validation across T1-T8, 8 EE courses, and all 12 chapters', () => {
    const res = validateMethodologySystem(
      CORE_METHODOLOGIES,
      EE_SOURCE_COURSES,
      CHAPTER_METHODOLOGIES
    );
    assert.deepEqual(res.errors, []);
    assert.equal(res.valid, true);
  });

  await t.test('every methodology T1-T8 is instantiated in at least 2 chapters', () => {
    for (const m of CORE_METHODOLOGIES) {
      const chapters = getChaptersByMethodId(CHAPTER_METHODOLOGIES, m.id);
      assert.ok(
        chapters.length >= 2,
        `Methodology ${m.id} should appear in at least 2 chapters, found ${chapters.length}`
      );
    }
  });

  await t.test('every EE source course maps to at least 2 chapters across the book', () => {
    for (const c of EE_SOURCE_COURSES) {
      const chapters = getChaptersBySourceCourse(CHAPTER_METHODOLOGIES, c.id);
      assert.ok(
        chapters.length >= 2,
        `Source course ${c.id} should map to at least 2 chapters, found ${chapters.length}`
      );
    }
    const counts = getCrossCourseCount(CHAPTER_METHODOLOGIES);
    assert.equal(counts.totalChapters, 12);
    assert.equal(counts.coveredCourses, 8);
    assert.ok(counts.totalMappings >= 24);
  });

  await t.test('contains zero forbidden jargon or platform remnants', () => {
    const raw = JSON.stringify({
      CORE_METHODOLOGIES,
      EE_SOURCE_COURSES,
      CHAPTER_METHODOLOGIES,
    });
    assert.equal(raw.includes('账本'), false, 'No AI jargon 账本');
    assert.equal(raw.includes('Claude'), false, 'No third-party platform remnant');
    assert.equal(raw.includes('赋能'), false, 'No AI buzzword 赋能');
  });

  await t.test('persists transfer self-check completion cleanly in storage', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    assert.equal(loadTransferCompleted(mockStorage).size, 0);
    saveTransferCompleted(new Set([5, 1, 12]), mockStorage);
    const loaded = loadTransferCompleted(mockStorage);
    assert.deepEqual(Array.from(loaded), [1, 5, 12]);
  });
});
