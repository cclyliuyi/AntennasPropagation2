import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BOOK_CHAPTERS } from '../data/bookCatalog.ts';
import { ChapterOpening } from './ChapterOpening.tsx';
import { chapterRoutes } from './chapterRoutes.ts';
import { ChapterQuestionMap } from './ChapterQuestionMap.tsx';
import { ChapterFooter } from './ChapterFooter.tsx';
import { chapterIntroductions, questions } from './chapterQuestions.ts';

test('Every chapter introduces the question before its section links and points to the next task', () => {
  for (const { id } of BOOK_CHAPTERS) {
    const opening = renderToStaticMarkup(createElement(ChapterOpening, { chapter: id }));
    const [question, closing] = questions[id];
    const lead = opening.indexOf(chapterIntroductions[id]);
    assert.ok(opening.includes(question) && lead > opening.indexOf(question), String(id));
    if (id !== 1) assert.ok(opening.indexOf('chapter-flow-list') > lead, String(id));
    if (id === 5) {
      // The embedded array chapter has its own footer and reads this question directly.
      assert.match(closing, /连续口径/);
      continue;
    }
    const footer = renderToStaticMarkup(createElement(ChapterFooter, { currentChapter: id }));
    assert.ok(footer.includes(closing), String(id));
    if (id < 12) assert.ok(footer.includes(`带着这个问题读第 ${id + 1} 章`));
    else assert.ok(!footer.includes('第 13 章'));
  }
});

test('The short source and the two receiver experiments carry through to their follow-up chapters', () => {
  assert.match(questions[1][1], /短电流元.*三米/);
  assert.match(chapterIntroductions[2], /短电流元.*三米/);
  assert.match(chapterIntroductions[3], /空地.*拉杆/);
  assert.match(chapterIntroductions[9], /金属墙.*反射/);
  assert.match(chapterIntroductions[11], /手表.*卫星/);
  assert.match(questions[12][1], /收音机.*空地.*墙边/);
});

test('每章的读前问题和选节器按同一顺序覆盖正文，章首导入单列', () => {
  let count = 0;
  for (const { id, sections } of BOOK_CHAPTERS) {
    const groups = chapterRoutes(id);
    count += groups.length;
    const items = groups.flatMap(g => g.items);
    assert.deepEqual(items.map(i => i.section), sections.slice(1), String(id));
    const map = renderToStaticMarkup(createElement(ChapterQuestionMap, { chapter: id }));
    const opening = renderToStaticMarkup(createElement(ChapterOpening, { chapter: id }));
    assert.equal(map.match(/<button /g)?.length, sections.length - 1);
    for (const { title, items } of groups) {
      assert.ok(items.length && map.includes(title), title);
      if (id !== 1) assert.ok(opening.includes('<optgroup label="' + title + '">'), title);
      for (const { section, question } of items) {
        assert.ok(question.endsWith('？') && map.includes('<small>' + question + '</small>'), section.num);
        assert.ok(map.includes('>' + section.num + '</span>'), section.num);
      }
    }
  }
  assert.equal(count, 42);
});
