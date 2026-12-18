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
    'idx-2-gauge':'s2-1','idx-2-green':'s2-2','idx-2-hertz':'s2-3','idx-2-duality':'s2-5','idx-2-poynting':'s2-4','idx-2-ff':'s2-6','idx-4-ground':'s4-2','idx-6-horn':'sec-6.3',
    'idx-6-ruze':'ruze-loss','idx-8-meas':'s8-4','idx-8-vna':'vna-lab','idx-9-tworay':'s9-4',
    'idx-11-faraday':'s11-4','idx-12-e2e':'end-to-end',
  };
  for (const [id,target] of Object.entries(expected)) {
    const item = BOOK_SEARCH_INDEX.find(entry=>entry.id===id)!;
    assert.equal(firstExistingId(item.chapter,item.section),target);
  }
});

test('TOC numbering has no lettered a/b suffixes and Chapter 8 rail titles match BOOK_CHAPTERS', async () => {
  for (const ch of BOOK_CHAPTERS) {
    for (const sec of ch.sections) {
      assert.doesNotMatch(
        sec.num,
        /[a-z]/i,
        `Chapter ${ch.id} section ${sec.num} must use sequential numeric numbering without letter suffixes`,
      );
    }
  }
  const { CH08_SECTIONS } = await import('../data/ch08Data.ts');
  const ch8Catalog = BOOK_CHAPTERS.find((c) => c.id === 8)!;
  assert.equal(CH08_SECTIONS.length, ch8Catalog.sections.length);
  for (let i = 0; i < ch8Catalog.sections.length; i++) {
    assert.equal(CH08_SECTIONS[i].num, ch8Catalog.sections[i].num);
    assert.equal(CH08_SECTIONS[i].shortTitle, ch8Catalog.sections[i].title);
    assert.equal(CH08_SECTIONS[i].title, ch8Catalog.sections[i].title);
  }
});

test('第四章 S5 直达旗舰设计台，普通 4.4 仍从实物导入开始', () => {
  assert.deepEqual(resolveSectionDomIds(4, 'S5').slice(0, 2), ['S5', 's4-4']);
  assert.equal(resolveSectionDomIds(4, '4.S5')[0], 'S5');
  assert.equal(firstExistingId(4, '4.4'), 's4-4');
});
