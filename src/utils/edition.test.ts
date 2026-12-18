import { sectionForActivity } from '../data/ch01Outline.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS, BOOK_IMPRINT, BOOK_SEARCH_INDEX } from '../data/bookCatalog.ts';
import { CH01_SECTIONS } from '../data/ch01Data.ts';
import { CH02_SECTIONS } from '../data/ch02Data.ts';
import { CH03_SECTIONS } from '../data/ch03Data.ts';
import { CH04_SECTIONS } from '../data/ch04Data.ts';
import { CH06_SECTIONS } from '../data/ch06Data.ts';
import { CH07_SECTIONS } from '../data/ch07Data.ts';
import { CH08_SECTIONS } from '../data/ch08Data.ts';
import { CH11_SECTIONS } from '../data/ch11Data.ts';
import { CH12_SECTIONS } from '../data/ch12Data.ts';
import { openingTitles } from '../data/openingTitles.ts';
import { CHAPTER_FLOW_SPINES, questions } from '../publication/chapterQuestions.ts';
import { resolveSectionDomIds } from './sectionAnchorResolver.ts';

test('Chapter rail metadata follows the catalogue and resolves every section including reviews', () => {
  const rails = [
    [1, CH01_SECTIONS], [2, CH02_SECTIONS], [3, CH03_SECTIONS], [4, CH04_SECTIONS],
    [6, CH06_SECTIONS], [7, CH07_SECTIONS], [8, CH08_SECTIONS], [11, CH11_SECTIONS], [12, CH12_SECTIONS],
  ] as const;
  for (const [chapter, rail] of rails) {
    const { sections } = BOOK_CHAPTERS[chapter - 1];
    assert.deepEqual(rail.map(({ num, title }) => ({ num, title })), sections);
    for (const item of rail) {
      assert.equal(item.shortTitle, item.title, item.num);
      const target = chapter === 1 ? `sec-${item.num}` : item.id;
      assert.equal(resolveSectionDomIds(chapter, item.num)[0], target, item.num);
    }
  }
});

test('All nine custom openings match their search titles and resolve to catalogue entries', () => {
  const indexIds = {
    '1.2': 'idx-1-open', '1.3': 'idx-1-motion', '1.4': 'idx-1-hertz', '1.5': 'idx-1-fields',
    '2.2': 'idx-2-hertz', '5.3': 'idx-5-ula', '5.6': 'idx-5-grating', '6.2': 'idx-6-ft2d', '8.4': 'idx-8-meas',
  } satisfies Record<keyof typeof openingTitles, string>;
  for (const [num, title] of Object.entries(openingTitles)) {
    const item = BOOK_SEARCH_INDEX.find(i => i.id === indexIds[num as keyof typeof indexIds]);
    assert.ok(item, num);
    assert.equal(item.section, sectionForActivity(num));
    assert.equal(item.title, title);
    const { sections } = BOOK_CHAPTERS[item.chapter - 1];
    assert.equal(sections.filter(section => section.num === item.section).length, 1);
    if (item.chapter !== 1) assert.equal(sections.find(section => section.num === sectionForActivity(num))?.title, title);
  }
});

test('Each chapter has a question, reflection, and coherent flow spine agreeing with the catalogue', () => {
  assert.equal(BOOK_CHAPTERS.length, BOOK_IMPRINT.totalChapters);
  for (const ch of BOOK_CHAPTERS) {
    assert.ok(questions[ch.id][0].includes('？'));
    assert.ok(questions[ch.id][1].includes('？'));
    assert.ok(CHAPTER_FLOW_SPINES[ch.id].includes('→'), `Chapter ${ch.id} flow spine should show progression`);
    assert.equal(ch.sectionCount, ch.sections.length);
  }
  assert.equal(BOOK_IMPRINT.totalSections, BOOK_CHAPTERS.reduce((sum, ch) => sum + ch.sectionCount, 0));
});
