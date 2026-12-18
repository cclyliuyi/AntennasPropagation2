import type { ActiveChapter } from '../data/bookCatalog.ts';

/**
 * Chapters whose DOM `<section id="...">` elements use the `sec-X.Y` naming convention.
 * All other chapters use `sX-y`.
 */
const SEC_DOT_CHAPTERS = new Set<ActiveChapter>([1, 6, 7]);

/**
 * Explicit alias map for catalog/index/glossary section numbers whose content
 * lives inside a combined `<section>` or workshop/review block in the chapter DOM.
 */
const SECTION_ALIAS_MAP: Record<string, string[]> = {
  // Chapter 2: DOM has s2-0..s2-6, s2-w (nested workshop), s2-r
  '2:2.6': ['s2-6', 's2-w'],
  '2:2.7': ['s2-r', 's2-w'],
  // Chapter 3: DOM has s3-0..s3-6, s3-w, s3-r
  '3:3.7': ['s3-w', 's3-r', 's3-6'],
  '3:3.8': ['s3-r', 's3-w'],
  // Chapter 4: DOM has s4-0..s4-6, chu-limit, s4-w, s4-r
  '4:4.s1': ['S1', 's4-1'],
  '4:4.s2': ['S2', 's4-2'],
  '4:4.s3': ['S3', 's4-1'],
  '4:4.s4': ['S4', 's4-3'],
  '4:4.s5': ['S5', 's4-4'],
  '4:4.s6': ['S6', 's4-5'],
  '4:4.s7': ['S7', 's4-6'],
  '4:4.s8': ['S8', 'chu-limit'],
  '4:4.7': ['chu-limit', 's4-6', 's4-w'],
  '4:4.8': ['s4-w', 's4-r'],
  '4:4.9': ['s4-r', 's4-w'],
  // Chapter 6: DOM has sec-6.0..sec-6.5, ruze-loss, sec-6.W, sec-6.R
  '6:6.6': ['ruze-loss', 'sec-6.4', 'sec-6.W'],
  '6:6.7': ['sec-6.W', 'sec-6.R'],
  '6:6.8': ['sec-6.R', 'sec-6.W'],
  // Chapter 7: DOM has sec-7.0..sec-7.6, sec-7.W, sec-7.R
  '7:7.6': ['sec-7.6', 'sec-7.W'],
  '7:7.7': ['sec-7.W', 'sec-7.R'],
  '7:7.8': ['sec-7.R', 'sec-7.W'],
  // Chapter 8: DOM has s8-0..s8-6, vna-lab, s8-w, s8-r
  '8:8.5': ['s8-5'],
  '8:8.6': ['s8-6'],
  '8:8.7': ['vna-lab', 's8-6', 's8-w'],
  '8:8.8': ['s8-w', 's8-r'],
  '8:8.9': ['s8-r', 's8-w'],
  // Chapter 9: DOM has s9-0..s9-5, surface-wave, s9-w, s9-r
  '9:9.6': ['surface-wave', 's9-5', 's9-w'],
  '9:9.7': ['s9-w', 's9-r'],
  '9:9.8': ['s9-r', 's9-w'],
  // Chapter 10: DOM has s10-0..s10-4, leo-pass, rain-noise, s10-w, s10-r
  '10:10.5': ['leo-pass', 's10-4', 's10-w'],
  '10:10.6': ['rain-noise', 's10-4', 's10-w'],
  '10:10.7': ['s10-w', 's10-r'],
  '10:10.8': ['s10-r', 's10-w'],
  // Chapter 11: DOM has s11-0..s11-5, scintillation, s11-w, s11-r
  '11:11.6': ['scintillation', 's11-5', 's11-w'],
  '11:11.7': ['s11-w', 's11-r'],
  '11:11.8': ['s11-r', 's11-w'],
  // Chapter 12: DOM has s12-0..s12-5, ris-lab, end-to-end, s12-r
  '12:12.6': ['ris-lab', 's12-5'],
  '12:12.7': ['end-to-end', 's12-5'],
  '12:12.8': ['s12-r', 's12-5'],
};

/**
 * Normalize a section reference like "§5.6–5.7", "8.5 / 8.6", or "6.W"
 * into its primary section token (e.g. "5.6", "8.5", "6.W").
 */
export function normalizeSectionToken(rawSection: string): string {
  const trimmed = rawSection.trim().replace(/^§+\s*/, '');
  if (!trimmed) return '';
  // If already a raw DOM id such as `s5-6` or `sec-6.5`, preserve it as-is.
  if (/^(sec-\d+\.[A-Za-z0-9]+|s\d+-[A-Za-z0-9]+)$/.test(trimmed)) {
    return trimmed;
  }
  // Split compound references like "5.6–5.7", "4.3/4.4", "10.2, 10.3", "2.4—2.5"
  const first = trimmed.split(/[\s–—\-/,、]+/)[0] ?? '';
  return first.replace(/^§+/, '');
}

/**
 * Resolve an ordered list of candidate DOM `id` strings for a given chapter and section token.
 * The caller should query each candidate in order and scroll to the first match found in the DOM.
 */
export function resolveSectionDomIds(
  chapter: ActiveChapter,
  rawSection: string,
): string[] {
  const token = normalizeSectionToken(rawSection);
  if (!token) return [];

  const out: string[] = [];
  const push = (id: string) => {
    if (id && !out.includes(id)) out.push(id);
  };

  // Already a DOM id
  if (/^(sec-\d+\.[A-Za-z0-9]+|s\d+-[A-Za-z0-9]+)$/.test(token)) {
    push(token);
  }

  // Extract sub-section part after "<chapter>."
  const dotIdx = token.indexOf('.');
  const subRaw = dotIdx >= 0 ? token.slice(dotIdx + 1) : token;
  const subLower = subRaw.toLowerCase();
  const subUpper = subRaw.toUpperCase();
  const canonicalKey = `${chapter}:${chapter}.${subRaw}`;
  const canonicalLowerKey = `${chapter}:${chapter}.${subLower}`;

  // 1. Explicit chapter alias map (for merged/workshop/review sections)
  const aliases = SECTION_ALIAS_MAP[canonicalKey] ?? SECTION_ALIAS_MAP[canonicalLowerKey];
  if (aliases) {
    for (const id of aliases) push(id);
  }

  // 2. Chapter's primary DOM naming convention
  if (SEC_DOT_CHAPTERS.has(chapter)) {
    push(`sec-${chapter}.${subRaw}`);
    push(`sec-${chapter}.${subUpper}`);
    push(`sec-${chapter}.${subLower}`);
    push(`s${chapter}-${subLower}`);
  } else {
    push(`s${chapter}-${subLower}`);
    push(`s${chapter}-${subRaw}`);
    push(`sec-${chapter}.${subRaw}`);
    push(`sec-${chapter}.${subUpper}`);
  }

  // 3. If token has a letter suffix like "4b" that might not exist, fall back to numeric stem
  const numericStem = subLower.match(/^(\d+)/)?.[1];
  if (numericStem && numericStem !== subLower) {
    if (SEC_DOT_CHAPTERS.has(chapter)) {
      push(`sec-${chapter}.${numericStem}`);
    } else {
      push(`s${chapter}-${numericStem}`);
    }
  }

  // 4. Safe fallback to chapter opening section
  push(SEC_DOT_CHAPTERS.has(chapter) ? `sec-${chapter}.0` : `s${chapter}-0`);

  return out;
}

/**
 * Find the first matching HTMLElement in a given Document (main window or Ch05 iframe).
 */
export function findSectionElement(
  doc: Document,
  chapter: ActiveChapter,
  rawSection: string,
): HTMLElement | null {
  const candidates = resolveSectionDomIds(chapter, rawSection);
  for (const id of candidates) {
    const el = doc.getElementById(id);
    if (el) return el;
  }
  // Secondary attribute fallback for Chapter 5 `data-n="5.6"`
  const token = normalizeSectionToken(rawSection);
  if (token) {
    const byDataN = doc.querySelector<HTMLElement>(`section[data-n="${token}"]`);
    if (byDataN) return byDataN;
  }
  return null;
}

// An explicit visit starts on the picture. Scrolling through a chapter leaves
// the reader's chosen exercise in place, along with its current measurements.
export function showLessonOpening(section: HTMLElement) {
  section.querySelector('[data-lesson]')?.dispatchEvent(new Event('show-lesson-opening'));
}

/**
 * Scroll a section element into view and briefly flash an editorial focus outline (1.8s).
 */
export function scrollAndFlashSection(el: HTMLElement): void {
  showLessonOpening(el);
  const jump = Math.abs(el.getBoundingClientRect().top) > 2 * window.innerHeight ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: jump ? 'instant' : 'smooth', block: 'start' });
  el.classList.remove('anchor-flash');
  // Force reflow so rapid consecutive jumps to the same section re-trigger the animation
  void el.offsetWidth;
  el.classList.add('anchor-flash');
  window.setTimeout(() => {
    el.classList.remove('anchor-flash');
  }, 1850);
}
