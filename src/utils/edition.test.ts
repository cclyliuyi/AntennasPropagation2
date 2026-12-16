import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS, BOOK_IMPRINT, BOOK_SEARCH_INDEX } from '../data/bookCatalog.ts';
import { CH01_SECTIONS } from '../data/ch01Data.ts';
import { rankedFullTextSearch } from './fullTextSearch.ts';
import { CHAPTER_FLOW_SPINES, questions } from '../publication/chapterQuestions.ts';

test('Contents and chapter 1 rail agree, including the two experiments and review', () => {
  const sections = BOOK_CHAPTERS[0].sections;
  assert.deepEqual(sections.map(s => s.num), CH01_SECTIONS.map(s => s.num));
  assert.deepEqual(sections.map(s => s.title), CH01_SECTIONS.map(s => s.title));
  for (const [id, number, keyword] of [['idx-1-open', '1.2', '双线'], ['idx-1-kink', '1.3', '电荷']]) {
    const hits = rankedFullTextSearch(keyword, 'all', BOOK_SEARCH_INDEX, BOOK_CHAPTERS);
    const hit = hits.find(item => item.id === id);
    assert.ok(hit, 'legacy search term should still find the original experiment: ' + keyword);
    assert.equal(hit.section, number);
    assert.equal(hit.title, sections.find(s => s.num === number)?.title);
  }
});

test('Each chapter has a question, reflection, and coherent flow spine agreeing with the catalogue', () => {
  assert.equal(BOOK_CHAPTERS.length, BOOK_IMPRINT.totalChapters);
  for (const ch of BOOK_CHAPTERS) {
    assert.ok(questions[ch.id][0].includes('？'));
    assert.ok(questions[ch.id][1].includes('？'));
    assert.match(CHAPTER_FLOW_SPINES[ch.id], /^[^？?→]{25,}。$/);
    assert.equal(ch.sectionCount, ch.sections.length);
  }
  assert.equal(BOOK_IMPRINT.totalSections, BOOK_CHAPTERS.reduce((sum, ch) => sum + ch.sectionCount, 0));
});
