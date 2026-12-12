import type { ActiveChapter, PublicationView } from '../data/bookCatalog.ts';

export interface ParsedPublicationHash {
  view: PublicationView;
  section?: string;
}

const MAX_SECTION_LEN = 64;

function sanitizeSection(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep raw if malformed percent-encoding
  }
  const trimmed = decoded.trim().slice(0, MAX_SECTION_LEN);
  if (!trimmed || /[<>"']/.test(trimmed)) return undefined;
  return trimmed;
}

/**
 * Parse textbook URL hash into a publication view + optional section anchor.
 * Supported formats:
 *   #book, #book/methodology, #ch05, #ch05/5.4, #ch5/5.4, #chapter/10/10.3
 */
export function parsePublicationHash(hash: string | null | undefined): ParsedPublicationHash | null {
  if (!hash) return null;
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean) return null;

  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return null;

  const head = parts[0].toLowerCase();
  if (head === 'book' || head === 'cover') {
    const section = sanitizeSection(parts[1]);
    return {
      view: 'book',
      section: section && section !== 'cover' ? section : undefined,
    };
  }

  let chNum: number | null = null;
  let secRaw: string | undefined;

  const chMatch = /^ch0?(\d{1,2})$/.exec(head);
  if (chMatch) {
    chNum = Number(chMatch[1]);
    secRaw = parts[1];
  } else if (head === 'chapter' && parts[1]) {
    const parsed = Number(parts[1]);
    if (Number.isInteger(parsed)) {
      chNum = parsed;
      secRaw = parts[2];
    }
  }

  if (chNum !== null && Number.isInteger(chNum) && chNum >= 1 && chNum <= 12) {
    return {
      view: chNum as ActiveChapter,
      section: sanitizeSection(secRaw),
    };
  }

  return null;
}

/**
 * Format a publication view + optional section anchor into a canonical hash string.
 */
export function formatPublicationHash(view: PublicationView, section?: string): string {
  const cleanSection = sanitizeSection(section);
  if (view === 'book') {
    if (cleanSection && cleanSection !== 'cover') {
      return `#book/${encodeURIComponent(cleanSection)}`;
    }
    return '#book';
  }
  const chSlug = `ch${String(view).padStart(2, '0')}`;
  return cleanSection ? `#${chSlug}/${encodeURIComponent(cleanSection)}` : `#${chSlug}`;
}

/**
 * Build a full URL preserving current pathname and search params while replacing the hash.
 */
export function buildHashUrl(currentHref: string, view: PublicationView, section?: string): string {
  const hash = formatPublicationHash(view, section);
  const hashIdx = currentHref.indexOf('#');
  const base = hashIdx >= 0 ? currentHref.slice(0, hashIdx) : currentHref;
  return `${base}${hash}`;
}
