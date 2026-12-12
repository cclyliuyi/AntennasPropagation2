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
  const content = fs.readFileSync(filePath, 'utf8');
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
  assert.equal(normalizeSectionToken(' 8.4b / 8.5 '), '8.4b');
  assert.equal(normalizeSectionToken('sec-6.5'), 'sec-6.5');
  assert.equal(normalizeSectionToken('s5-11'), 's5-11');
});

test('T3.2: 100% of all 106 BOOK_CHAPTERS sections resolve to real chapter DOM IDs', () => {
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
  assert.equal(firstExistingId(6, '6.5'), 'sec-6.5'); // Ruze formula
  assert.equal(firstExistingId(5, '5.6'), 's5-6');    // Grating lobe in Ch05 iframe
  assert.equal(firstExistingId(8, '8.4b'), 's8-4b');  // Physics-guided AI lab
  assert.equal(firstExistingId(11, '11.5'), 's11-5'); // Faraday rotation
  assert.equal(firstExistingId(1, '1.5'), 'sec-1.5'); // FDTD
});
