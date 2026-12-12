import type { ActiveChapter } from '../data/bookCatalog.ts';

type ChapterLoaderMap = {
  1: () => Promise<{ default: typeof import('../chapters/Chapter01.tsx').Chapter01 }>;
  2: () => Promise<{ default: typeof import('../chapters/Chapter02.tsx').Chapter02 }>;
  3: () => Promise<{ default: typeof import('../chapters/Chapter03.tsx').Chapter03 }>;
  4: () => Promise<{ default: typeof import('../chapters/Chapter04.tsx').Chapter04 }>;
  5: () => Promise<{ default: typeof import('../chapters/Chapter05.tsx').Chapter05 }>;
  6: () => Promise<{ default: typeof import('../chapters/Chapter06.tsx').Chapter06 }>;
  7: () => Promise<{ default: typeof import('../chapters/Chapter07.tsx').Chapter07 }>;
  8: () => Promise<{ default: typeof import('../chapters/Chapter08.tsx').Chapter08 }>;
  9: () => Promise<{ default: typeof import('../chapters/Chapter09.tsx').Chapter09 }>;
  10: () => Promise<{ default: typeof import('../chapters/Chapter10.tsx').Chapter10 }>;
  11: () => Promise<{ default: typeof import('../chapters/Chapter11.tsx').Chapter11 }>;
  12: () => Promise<{ default: typeof import('../chapters/Chapter12.tsx').Chapter12 }>;
};

const RAW_LOADERS: ChapterLoaderMap = {
  1: () => import('../chapters/Chapter01.tsx').then((m) => ({ default: m.Chapter01 })),
  2: () => import('../chapters/Chapter02.tsx').then((m) => ({ default: m.Chapter02 })),
  3: () => import('../chapters/Chapter03.tsx').then((m) => ({ default: m.Chapter03 })),
  4: () => import('../chapters/Chapter04.tsx').then((m) => ({ default: m.Chapter04 })),
  5: () => import('../chapters/Chapter05.tsx').then((m) => ({ default: m.Chapter05 })),
  6: () => import('../chapters/Chapter06.tsx').then((m) => ({ default: m.Chapter06 })),
  7: () => import('../chapters/Chapter07.tsx').then((m) => ({ default: m.Chapter07 })),
  8: () => import('../chapters/Chapter08.tsx').then((m) => ({ default: m.Chapter08 })),
  9: () => import('../chapters/Chapter09.tsx').then((m) => ({ default: m.Chapter09 })),
  10: () => import('../chapters/Chapter10.tsx').then((m) => ({ default: m.Chapter10 })),
  11: () => import('../chapters/Chapter11.tsx').then((m) => ({ default: m.Chapter11 })),
  12: () => import('../chapters/Chapter12.tsx').then((m) => ({ default: m.Chapter12 })),
};

const loadedCache = new Map<ActiveChapter, Promise<unknown>>();

/**
 * Load a chapter module once and reuse the settled promise across React.lazy and hover prefetching.
 */
export function loadChapterModule<K extends ActiveChapter>(
  ch: K,
): ReturnType<ChapterLoaderMap[K]> {
  const existing = loadedCache.get(ch);
  if (existing) return existing as ReturnType<ChapterLoaderMap[K]>;
  const promise = RAW_LOADERS[ch]().catch((err) => {
    loadedCache.delete(ch);
    throw err;
  });
  loadedCache.set(ch, promise);
  return promise as ReturnType<ChapterLoaderMap[K]>;
}

/**
 * Warm a lazy chapter chunk on pointer hover, keyboard focus, or idle adjacency.
 * Errors are swallowed so offline/transient prefetch failures never surface unhandled rejections.
 */
export function prefetchChapter(ch: ActiveChapter | null | undefined): void {
  if (!ch || loadedCache.has(ch)) return;
  loadChapterModule(ch).catch(() => {
    // ignore background prefetch errors
  });
}
