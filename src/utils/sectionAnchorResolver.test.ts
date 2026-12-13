import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BOOK_CHAPTERS,
  BOOK_SEARCH_INDEX,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import { APPENDIX_E_GLOSSARY } from '../data/academicAppendixData.ts';
import { CHAPTER_METHODOLOGIES } from '../data/methodologyTransferData.ts';
import {
  normalizeSectionToken,
  resolveSectionDomIds,
} from './sectionAnchorResolver.ts';

function collectChapterDomIds(chapter: ActiveChapter): Set<string> {
  const filePath =
    chapter === 5
      ? path.resolve('public/ch05/index.html')
      : path.resolve(`src/chapters/Chapter${String(chapter).padStart(2, '0')}.tsx`);
  const content = fs.readFileSync(filePath, 'utf8') + (chapter === 12
    ? fs.readFileSync('src/components/ch12/Ch12FullBookReview.tsx', 'utf8')
    : '');
  const ids = new Set<string>();
  const re = /\bid=["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    ids.add(m[1]);
  }
  return ids;
}

const ALL_CHAPTER_IDS = new Map<ActiveChapter, Set<string>>();
for (const ch of BOOK_CHAPTERS) {
  ALL_CHAPTER_IDS.set(ch.id, collectChapterDomIds(ch.id));
}

function firstExistingId(chapter: ActiveChapter, section: string): string | null {
  const realIds = ALL_CHAPTER_IDS.get(chapter);
  if (!realIds) return null;
  const candidates = resolveSectionDomIds(chapter, section);
  // Exclude the final safe-fallback `0` section unless the requested section IS `.0`
  const token = normalizeSectionToken(section);
  const isZeroRequested = token.endsWith('.0') || token === '0' || token.endsWith('-0');
  const strictCandidates = isZeroRequested
    ? candidates
    : candidates.filter((id) => !id.endsWith('.0') && !id.endsWith('-0'));
  for (const id of strictCandidates) {
    if (realIds.has(id)) return id;
  }
  return null;
}

test('T3.2: normalizeSectionToken strips § and splits ranges cleanly', () => {
  assert.equal(normalizeSectionToken('§5.6'), '5.6');
  assert.equal(normalizeSectionToken('5.6–5.7'), '5.6');
  assert.equal(normalizeSectionToken(' 8.5 / 8.6 '), '8.5');
  assert.equal(normalizeSectionToken('sec-6.5'), 'sec-6.5');
  assert.equal(normalizeSectionToken('s5-11'), 's5-11');
});

test('T3.2: 100% of all BOOK_CHAPTERS sections resolve to real chapter DOM IDs', () => {
  let total = 0;
  const missing: string[] = [];
  for (const ch of BOOK_CHAPTERS) {
    for (const sec of ch.sections) {
      total++;
      const matched = firstExistingId(ch.id, sec.num);
      if (!matched) {
        missing.push(`Ch${ch.id} §${sec.num} (${sec.title})`);
      }
    }
  }
  assert.ok(total >= 100, `Expected >= 100 catalog sections, found ${total}`);
  assert.deepEqual(missing, [], `Unresolved catalog sections: ${missing.join(', ')}`);
});

test('T3.2: 100% of BOOK_SEARCH_INDEX items resolve to real chapter DOM IDs', () => {
  const missing: string[] = [];
  for (const item of BOOK_SEARCH_INDEX) {
    const matched = firstExistingId(item.chapter, item.section);
    if (!matched) {
      missing.push(`${item.id} -> Ch${item.chapter} §${item.section}`);
    }
  }
  assert.ok(BOOK_SEARCH_INDEX.length >= 40, 'Search index should be populated');
  assert.deepEqual(missing, [], `Unresolved search index items: ${missing.join(', ')}`);
});

test('T3.2: 100% of APPENDIX_E_GLOSSARY & CHAPTER_METHODOLOGIES sections resolve to real DOM IDs', () => {
  const missing: string[] = [];
  for (const entry of APPENDIX_E_GLOSSARY) {
    if (!firstExistingId(entry.chapter, entry.section)) {
      missing.push(`Glossary ${entry.id} -> Ch${entry.chapter} §${entry.section}`);
    }
  }
  for (const spec of Object.values(CHAPTER_METHODOLOGIES)) {
    for (const m of spec.mappings) {
      if (!firstExistingId(spec.chapter, m.chapterSection)) {
        missing.push(`Method ${m.id} -> Ch${spec.chapter} §${m.chapterSection}`);
      }
    }
  }
  assert.deepEqual(missing, [], `Unresolved glossary/methodology refs: ${missing.join(', ')}`);
});

test('T3.2: specific key anchors resolve to exact expected DOM IDs', () => {
  assert.equal(firstExistingId(6, '6.5'), 'sec-6.5'); // Reflectarrays
  assert.equal(firstExistingId(5, '5.6'), 's5-6');    // Grating lobe in Ch05 iframe
  assert.equal(firstExistingId(8, '8.5'), 's8-5');    // Physics-guided AI lab
  assert.equal(firstExistingId(11, '11.5'), 's11-5'); // GNSS
  assert.equal(firstExistingId(1, '1.5'), 'sec-1.5'); // Three field terms
});

test('Section counts, first-choice targets and search destinations stay aligned', () => {
  for (const ch of BOOK_CHAPTERS) {
    assert.equal(ch.sectionCount, ch.sections.length);
    const targets = ch.sections.map(s=>resolveSectionDomIds(ch.id,s.num)[0]);
    assert.equal(new Set(targets).size,targets.length, 'Duplicate chapter target '+ch.id);
    for(const target of targets) assert.ok(ALL_CHAPTER_IDS.get(ch.id)?.has(target),target);
  }
  for (const item of BOOK_SEARCH_INDEX) {
    assert.ok(BOOK_CHAPTERS.find(c=>c.id===item.chapter)?.sections.some(s=>s.num===item.section),item.id);
  }
  const expected = {
    'idx-2-duality':'s2-4','idx-2-poynting':'s2-5','idx-4-ground':'s4-2','idx-6-horn':'sec-6.3',
    'idx-6-ruze':'ruze-loss','idx-8-meas':'s8-4','idx-8-vna':'vna-lab','idx-9-tworay':'s9-4',
    'idx-11-faraday':'s11-4','idx-12-e2e':'end-to-end',
  };
  for (const [id,target] of Object.entries(expected)) {
    const item = BOOK_SEARCH_INDEX.find(entry=>entry.id===id)!;
    assert.equal(firstExistingId(item.chapter,item.section),target);
  }
});

test('TOC numbering, clean titles, experiment/review coverage, and all 12 chapter rails match BOOK_CHAPTERS', async () => {
  for (const ch of BOOK_CHAPTERS) {
    assert.ok(
      ch.sections.some((s) => s.title.includes('综合设计实验')),
      `Chapter ${ch.id} TOC must include its 综合设计实验 section`,
    );
    assert.ok(
      ch.sections.some((s) => s.title.includes('回顾')),
      `Chapter ${ch.id} TOC must include its 本章回顾 section`,
    );
    for (const sec of ch.sections) {
      assert.doesNotMatch(
        sec.num,
        /[a-z]/i,
        `Chapter ${ch.id} section ${sec.num} must use sequential numeric numbering without letter suffixes`,
      );
      assert.doesNotMatch(
        sec.title,
        /[0-9]+\.[WR]|（S\d+）|\(S\d+\)|S级|\$/,
        `Chapter ${ch.id} section ${sec.num} title "${sec.title}" must not contain internal codes or raw LaTeX`,
      );
    }
  }

  for (const item of BOOK_SEARCH_INDEX) {
    assert.doesNotMatch(
      item.title,
      /（S\d+）|\(S\d+\)|（[0-9]+\.[WR]）/,
      `Search index item ${item.id} title "${item.title}" must not contain internal codes`,
    );
  }

  // Verify data-driven left rails (Chapters 1, 2, 3, 4, 6, 7, 8, 11, 12)
  const dataRails: Array<[ActiveChapter, Array<{ num: string; shortTitle: string; title: string }>]> = [
    [1, (await import('../data/ch01Data.ts')).CH01_SECTIONS],
    [2, (await import('../data/ch02Data.ts')).CH02_SECTIONS],
    [3, (await import('../data/ch03Data.ts')).CH03_SECTIONS],
    [4, (await import('../data/ch04Data.ts')).CH04_SECTIONS],
    [6, (await import('../data/ch06Data.ts')).CH06_SECTIONS],
    [7, (await import('../data/ch07Data.ts')).CH07_SECTIONS],
    [8, (await import('../data/ch08Data.ts')).CH08_SECTIONS],
    [11, (await import('../data/ch11Data.ts')).CH11_SECTIONS],
    [12, (await import('../data/ch12Data.ts')).CH12_SECTIONS],
  ];
  for (const [chId, rail] of dataRails) {
    const catalog = BOOK_CHAPTERS.find((c) => c.id === chId)!;
    assert.equal(rail.length, catalog.sections.length, `Ch${chId} rail count mismatch`);
    for (let i = 0; i < catalog.sections.length; i++) {
      assert.equal(rail[i].num, catalog.sections[i].num, `Ch${chId} rail[${i}].num mismatch`);
      assert.equal(rail[i].shortTitle, catalog.sections[i].title, `Ch${chId} rail[${i}].shortTitle mismatch`);
      assert.equal(rail[i].title, catalog.sections[i].title, `Ch${chId} rail[${i}].title mismatch`);
    }
  }

  // Verify Chapter 5 iframe data-n / data-t left rail
  const ch5Html = fs.readFileSync(path.resolve('public/ch05/index.html'), 'utf8');
  const ch5Secs = Array.from(
    ch5Html.matchAll(/<section\s+class="sec"[^>]*data-n="([^"]+)"[^>]*data-t="([^"]+)"/g),
    (m) => ({ num: m[1], title: m[2] }),
  );
  const ch5Catalog = BOOK_CHAPTERS.find((c) => c.id === 5)!;
  assert.deepEqual(ch5Secs, ch5Catalog.sections, 'Ch05 HTML rail data-n/data-t must match BOOK_CHAPTERS');

  // Verify inline rails in Chapter 9 & Chapter 10
  for (const chId of [9, 10] as const) {
    const src = fs.readFileSync(
      path.resolve(`src/chapters/Chapter${String(chId).padStart(2, '0')}.tsx`),
      'utf8',
    );
    const block = src.match(/const CH(?:09|10)_SECTIONS[^=]*=\s*\[([\s\S]*?)\];/);
    assert.ok(block, `Ch${chId} inline rail block not found`);
    const entries = Array.from(
      block[1].matchAll(/num:\s*'([^']+)',\s*title:\s*'([^']+)'/g),
      (m) => ({ num: m[1], title: m[2] }),
    );
    const catalog = BOOK_CHAPTERS.find((c) => c.id === chId)!;
    assert.deepEqual(entries, catalog.sections, `Ch${chId} inline rail must match BOOK_CHAPTERS`);
  }
});


