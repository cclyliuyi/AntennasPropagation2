import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../data/bookCatalog.ts';
import {
  DEFAULT_LEARNING_DEPTH,
  LEARNING_DEPTH_METAS,
  PEDAGOGY_TIER_METAS,
  classifySectionPedagogyTier,
  getBookPedagogyTotals,
  getChapterPedagogyBreakdown,
  isSectionEmphasizedForDepth,
  loadLearningDepth,
  saveLearningDepth,
} from './learningDepth.ts';

test('every section across all 12 chapters receives a valid pedagogy tier', () => {
  const totals = getBookPedagogyTotals();
  const expectedSections = BOOK_CHAPTERS.reduce((acc, ch) => acc + ch.sections.length, 0);
  assert.equal(totals.total, expectedSections);
  assert.ok(totals.ugCore >= 50, `Expected at least 50 ug-core sections, got ${totals.ugCore}`);
  assert.ok(totals.gradExt >= 20, `Expected at least 20 grad-ext sections, got ${totals.gradExt}`);
  assert.ok(totals.frontier >= 10, `Expected at least 10 frontier sections, got ${totals.frontier}`);

  for (const ch of BOOK_CHAPTERS) {
    const b = getChapterPedagogyBreakdown(ch.id);
    assert.equal(b.ugCore + b.gradExt + b.frontier, ch.sections.length);
    for (const sec of ch.sections) {
      const tier = classifySectionPedagogyTier(ch.id, sec.num);
      assert.ok(tier in PEDAGOGY_TIER_METAS);
    }
  }
});

test('representative sections classify accurately into undergrad, grad-ext, and frontier', () => {
  for (const id of ['1.1', '1.4', '1.5', '1.8']) assert.equal(classifySectionPedagogyTier(1, id), 'ug-core');
  assert.equal(classifySectionPedagogyTier(3, '3.2'), 'ug-core');
  assert.equal(classifySectionPedagogyTier(5, '5.8'), 'grad-ext');
  assert.equal(classifySectionPedagogyTier(11, '11.5'), 'grad-ext');
  assert.equal(classifySectionPedagogyTier(4, '4.7'), 'frontier');
  assert.equal(classifySectionPedagogyTier(12, '12.6'), 'frontier');
  assert.equal(classifySectionPedagogyTier(8, '§8.5'), 'frontier');
});

test('learning depth persistence round-trips cleanly and falls back safely', () => {
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(loadLearningDepth(store), DEFAULT_LEARNING_DEPTH);
  saveLearningDepth('grad', store);
  assert.equal(loadLearningDepth(store), 'grad');
  saveLearningDepth('undergrad', store);
  assert.equal(loadLearningDepth(store), 'undergrad');

  mem.set('em_book_depth_v1', 'invalid-mode');
  assert.equal(loadLearningDepth(store), DEFAULT_LEARNING_DEPTH);
});

test('depth metadata drives derivation detail & kernel peek defaults', () => {
  assert.equal(LEARNING_DEPTH_METAS.undergrad.defaultShowDerivationDetail, false);
  assert.equal(LEARNING_DEPTH_METAS.grad.defaultShowDerivationDetail, true);
  assert.equal(LEARNING_DEPTH_METAS.undergrad.defaultOpenKernelPeek, false);
  assert.equal(LEARNING_DEPTH_METAS.grad.defaultOpenKernelPeek, true);

  assert.equal(isSectionEmphasizedForDepth('ug-core', 'undergrad'), true);
  assert.equal(isSectionEmphasizedForDepth('frontier', 'undergrad'), false);
  assert.equal(isSectionEmphasizedForDepth('frontier', 'grad'), true);
  assert.equal(isSectionEmphasizedForDepth('grad-ext', 'grad'), true);
});
