import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { classifySectionPedagogyTier, PEDAGOGY_TIER_METAS } from '../utils/learningDepth.ts';
import { ChapterToc, currentTocSection } from './ChapterNavControl.tsx';
import { chapterRoutes } from './chapterRoutes.ts';

function renderToc(chapter: ActiveChapter, currentSection: string) {
  return renderToStaticMarkup(createElement(ChapterToc, {
    chapter, currentSection, onSelect() {}, onClose() {},
  }));
}

test('本章目录单列章首，按问题显示范围，保留全部节号、标题和学习层次', () => {
  for (const { id, sections } of BOOK_CHAPTERS) {
    const html = renderToc(id, id + '.0');
    const [leading, ...groups] = html.split('<details ');
    assert.ok(leading.includes('>' + id + '.0</span>'));
    const buttons = [...html.matchAll(/<button [^>]*class="pub-mobile-toc-item"[^>]*>(.*?)<\/button>/g)];
    assert.equal(buttons.length, sections.length);
    sections.forEach(({ num, title }, index) => {
      const label = buttons[index][1].replace(/<[^>]+>/g, '');
      const { glyph, shortLabel } = PEDAGOGY_TIER_METAS[classifySectionPedagogyTier(id, num)];
      assert.equal(label, num + title + glyph + ' ' + shortLabel);
    });
    const routes = chapterRoutes(id);
    assert.equal(groups.length, routes.length);
    routes.forEach(({ title, items }, index) => {
      const first = items[0].section.num;
      const range = items.length === 1 ? first : first + '–' + items.at(-1)!.section.num;
      const summary = groups[index].split('</summary>')[0];
      assert.ok(summary.includes(range) && summary.includes(title), first);
    });
  }
});

test('在每一节打开目录都仅展开所在组，章首默认展开第一组', () => {
  for (const { id, sections } of BOOK_CHAPTERS) {
    for (const { num } of sections) {
      const html = renderToc(id, num);
      const groups = html.split('<details ').slice(1);
      const open = groups.filter(group => group.startsWith('class="pub-mobile-toc-group" open'));
      assert.equal(open.length, 1, num);
      assert.equal(html.match(/aria-current="location"/g)?.length, 1, num);
      assert.ok(html.includes('aria-current="location"><span class="num">' + num + '</span>'), num);
      if (num === id + '.0') assert.equal(open[0], groups[0]);
      else assert.ok(open[0].includes('aria-current="location"'), num);
    }
  }
});

test('阅读位置跟随实验和复习锚点，第五章使用内嵌文档', () => {
  function page(positions: Record<string, number>) {
    return {
      getElementById: (id: string) => id in positions
        ? { getBoundingClientRect: () => ({ top: positions[id], height: 700 }) }
        : null,
      querySelector: () => null,
    } as unknown as Document;
  }
  assert.equal(currentTocSection(page({ 's3-6': -800, 's3-w': -80, 's3-r': 620 }), 3), '3.7');
  assert.equal(currentTocSection(page({ 'rain-noise': 65, 's10-w': 765 }), 10), '10.6');
  assert.equal(currentTocSection(page({ 's12-r': 80 }), 12), '12.8');
  const embedded = page({ 's5-13': -680, 's5-14': 20 });
  const host = { querySelector: () => ({ contentDocument: embedded }) } as unknown as Document;
  assert.equal(currentTocSection(host, 5), '5.14');
  assert.equal(currentTocSection(page({}), 5), '5.0');
});
