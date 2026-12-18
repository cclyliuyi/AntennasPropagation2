import { Suspense, lazy, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadChapterModule, prefetchChapter } from './utils/chapterPrefetch.ts';

const Chapter01 = lazy(() => loadChapterModule(1));
const AntennaMuseum = lazy(() => import('../antenna-museum/App.tsx').then(({ App }) => ({ default: App })));
const isStandaloneSection = (id?: string) => id === 'spectrum' || id === 'antenna-museum';
const Spectrum = lazy(() => import('./components/spectrum/Spectrum.tsx'));
const Chapter02 = lazy(() => loadChapterModule(2));
const Chapter03 = lazy(() => loadChapterModule(3));
const Chapter04 = lazy(() => loadChapterModule(4));
const Chapter05 = lazy(() => loadChapterModule(5));
const Chapter06 = lazy(() => loadChapterModule(6));
const Chapter07 = lazy(() => loadChapterModule(7));
const Chapter08 = lazy(() => loadChapterModule(8));
const Chapter09 = lazy(() => loadChapterModule(9));
const Chapter10 = lazy(() => loadChapterModule(10));
const Chapter11 = lazy(() => loadChapterModule(11));
const Chapter12 = lazy(() => loadChapterModule(12));
import {
  BOOK_IMPRINT,
  getChapterMeta,
  getDefaultReaderState,
  loadReaderState,
  saveReaderState,
  type ActiveChapter,
  type BookReaderState,
  type PublicationView,
} from './data/bookCatalog.ts';
import type { StudyTrackId } from './data/studyTrackData.ts';
import { loadStudyTrack, saveStudyTrack } from './utils/studyTrack.ts';
import {
  loadLearningDepth,
  saveLearningDepth,
  type LearningDepthMode,
} from './utils/learningDepth.ts';
import { BookFrontMatter } from './publication/BookFrontMatter.tsx';
import { ChapterFooter } from './publication/ChapterFooter.tsx';
import { GlobalSearchModal } from './publication/GlobalSearchModal.tsx';
import { NavHistoryDock } from './publication/NavHistoryDock.tsx';
import { PublicationContext } from './publication/PublicationContext.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { FormulaSymbolTooltip } from './components/FormulaSymbolTooltip.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import {
  buildHashUrl,
  parsePublicationHash,
} from './utils/urlHashRouter.ts';
import {
  findSectionElement,
  scrollAndFlashSection,
} from './utils/sectionAnchorResolver.ts';
import {
  canGoBack as canNavGoBack,
  canGoForward as canNavGoForward,
  createInitialNavHistory,
  detectCurrentBookAnchor,
  detectCurrentChapterSection,
  getNextNavEntry,
  getOriginNavEntry,
  getPreviousNavEntry,
  jumpToNavHistoryIndex,
  pushNavHistory,
  stepBackNavHistory,
  stepForwardNavHistory,
  type NavHistoryEntry,
  type NavHistoryState,
  type NavSnapshot,
} from './utils/navHistory.ts';

export type { ActiveChapter };

const THEME_KEY = 'em_book_theme_v1';

interface PendingScrollRestore {
  view: PublicationView;
  scrollY: number;
  section?: string;
  seq: number;
}

function instantScrollTo(top: number) {
  window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
}

interface SectionTarget {
  chapter: ActiveChapter;
  section: string;
  seq: number;
}

// Render inside the chapter's Suspense boundary. A cold chapter import can take
// longer than the old 24-frame retry budget, especially in the offline reader.
function SectionJump({ target, onHandled }: {
  target: SectionTarget;
  onHandled: () => void;
}) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = findSectionElement(document, target.chapter, target.section);
      if (el) scrollAndFlashSection(el);
      onHandled();
    });
    return () => cancelAnimationFrame(frame);
  }, [target, onHandled]);
  return null;
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const initialRoute = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return parsePublicationHash(window.location.hash);
  }, []);

  const [view, setView] = useState<PublicationView>(() => initialRoute?.view ?? 'book');
  const [searchOpen, setSearchOpen] = useState(false);
  const [readerState, setReaderState] = useState<BookReaderState>(() => loadReaderState());
  const [studyTrack, setStudyTrack] = useState<StudyTrackId>(() => loadStudyTrack());
  const [depthMode, setDepthMode] = useState<LearningDepthMode>(() => loadLearningDepth());
  const [presenterMode, setPresenterMode] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<SectionTarget | null>(() =>
    initialRoute && initialRoute.view !== 'book' && initialRoute.section
      ? { chapter: initialRoute.view, section: initialRoute.section, seq: Date.now() }
      : null,
  );
  const [pendingScrollRestore, setPendingScrollRestore] =
    useState<PendingScrollRestore | null>(() =>
      initialRoute && initialRoute.view === 'book' && initialRoute.section
        ? { view: 'book', scrollY: 0, section: initialRoute.section, seq: Date.now() }
        : null,
    );

  const [navHistory, setNavHistory] = useState<NavHistoryState>(() =>
    createInitialNavHistory(
      initialRoute?.view ?? 'book',
      initialRoute?.section ?? (initialRoute?.view && initialRoute.view !== 'book' ? undefined : 'cover'),
      0,
    ),
  );
  const navHistoryRef = useRef<NavHistoryState>(navHistory);
  const bookSection = view === 'book' ? navHistory.entries[navHistory.index]?.section : undefined;
  const standalone = isStandaloneSection(bookSection);
  navHistoryRef.current = navHistory;

  const viewRef = useRef<PublicationView>(view);
  viewRef.current = view;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.presenter = presenterMode ? 'on' : 'off';
  }, [presenterMode]);

  useEffect(() => {
    document.documentElement.dataset.depth = depthMode;
  }, [depthMode]);

  useEffect(() => {
    if (view === 'book') {
      document.title = bookSection === 'antenna-museum' ? `天线博物馆 · 《${BOOK_IMPRINT.title}》`
        : bookSection === 'spectrum' ? `电磁空间大作战 · 《${BOOK_IMPRINT.title}》` : `《${BOOK_IMPRINT.title}》 · 交互式数字教材（全十二章）`;
      return;
    }
    const meta = getChapterMeta(view);
    document.title = `第 ${meta.id} 章 ${meta.title}：${meta.subtitle} · 《${BOOK_IMPRINT.title}》数字教材`;

    // Idle-prefetch adjacent chapters so clicking Previous / Next is instantaneous
    const prevCh = view > 1 ? ((view - 1) as ActiveChapter) : null;
    const nextCh = view < 12 ? ((view + 1) as ActiveChapter) : null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const warm = () => {
      if (nextCh) prefetchChapter(nextCh);
      if (prevCh) prefetchChapter(prevCh);
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(warm, { timeout: 1800 });
      return () => win.cancelIdleCallback?.(id);
    }
    const tid = window.setTimeout(warm, 700);
    return () => window.clearTimeout(tid);
  }, [view, bookSection]);

  // Seed initial browser history state & canonical hash so native Back/Forward aligns with entry 0
  useEffect(() => {
    try {
      const entry0 = navHistoryRef.current.entries[0];
      const nextUrl = entry0
        ? buildHashUrl(window.location.href, entry0.view, entry0.section)
        : window.location.href;
      window.history.replaceState({ emBookNavIndex: 0 }, '', nextUrl);
    } catch {
      // ignore sandboxed history restrictions
    }
    if (initialRoute && initialRoute.view !== 'book') {
      const ch = initialRoute.view;
      setReaderState((prev) => {
        const next: BookReaderState = {
          ...prev,
          lastChapter: ch,
          visitedChapters: prev.visitedChapters.includes(ch)
            ? prev.visitedChapters
            : [...prev.visitedChapters, ch],
          updatedAt: new Date().toISOString(),
        };
        saveReaderState(next);
        return next;
      });
    }
  }, [initialRoute]);

  const captureCurrentSnapshot = useCallback((): NavSnapshot | undefined => {
    const cur = navHistoryRef.current;
    const activeEntry = cur.entries[cur.index];
    const curView = viewRef.current;
    if (!activeEntry || activeEntry.view !== curView) {
      return undefined;
    }
    if (curView === 5) {
      const doc = document.querySelector<HTMLIFrameElement>('.ch05-embed-frame')?.contentDocument;
      return { scrollY: 0, section: (doc && detectCurrentChapterSection(doc, 5)) || activeEntry.section };
    }
    const scrollY = Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0));
    const section =
      curView === 'book'
        ? detectCurrentBookAnchor(document)
        : detectCurrentChapterSection(document, curView);
    return { scrollY, section };
  }, []);

  const updateReader = useCallback(
    (updater: (prev: BookReaderState) => BookReaderState) => {
      setReaderState((prev) => {
        const next = updater(prev);
        saveReaderState(next);
        return next;
      });
    },
    [],
  );

  const restoreEntry = useCallback(
    (entry: NavHistoryEntry) => {
      startTransition(() => {
        setPendingAnchor(null);
        setView(entry.view);
        if (entry.view !== 'book') {
          const ch = entry.view;
          updateReader((prev) => ({
            ...prev,
            lastChapter: ch,
            visitedChapters: prev.visitedChapters.includes(ch)
              ? prev.visitedChapters
              : [...prev.visitedChapters, ch],
            updatedAt: new Date().toISOString(),
          }));
        }
        if (entry.view !== 'book' && entry.section && (entry.view === 5 || !entry.scrollY)) {
          setPendingScrollRestore(null);
          setPendingAnchor({ chapter: entry.view, section: entry.section, seq: Date.now() });
          return;
        }
        setPendingScrollRestore({
          view: entry.view,
          scrollY: entry.scrollY,
          section: entry.section,
          seq: Date.now(),
        });
      });
    },
    [updateReader],
  );

  const handleGoBack = useCallback(() => {
    const cur = navHistoryRef.current;
    if (!canNavGoBack(cur)) return;
    const snapshot = captureCurrentSnapshot();
    const next = stepBackNavHistory(cur, snapshot);
    navHistoryRef.current = next;
    setNavHistory(next);
    const target = next.entries[next.index];
    if (target) {
      try {
        window.history.replaceState(
          { emBookNavIndex: next.index },
          '',
          buildHashUrl(window.location.href, target.view, target.section),
        );
      } catch {
        // ignore
      }
      restoreEntry(target);
    }
  }, [captureCurrentSnapshot, restoreEntry]);

  const handleGoForward = useCallback(() => {
    const cur = navHistoryRef.current;
    if (!canNavGoForward(cur)) return;
    const snapshot = captureCurrentSnapshot();
    const next = stepForwardNavHistory(cur, snapshot);
    navHistoryRef.current = next;
    setNavHistory(next);
    const target = next.entries[next.index];
    if (target) {
      try {
        window.history.replaceState(
          { emBookNavIndex: next.index },
          '',
          buildHashUrl(window.location.href, target.view, target.section),
        );
      } catch {
        // ignore
      }
      restoreEntry(target);
    }
  }, [captureCurrentSnapshot, restoreEntry]);

  const handleJumpNavHistory = useCallback(
    (targetIndex: number) => {
      const cur = navHistoryRef.current;
      if (
        targetIndex < 0 ||
        targetIndex >= cur.entries.length ||
        targetIndex === cur.index
      ) {
        return;
      }
      const snapshot = captureCurrentSnapshot();
      const next = jumpToNavHistoryIndex(cur, targetIndex, snapshot);
      navHistoryRef.current = next;
      setNavHistory(next);
      const target = next.entries[next.index];
      if (target) {
        try {
          window.history.replaceState({ emBookNavIndex: next.index }, '', window.location.href);
        } catch {
          // ignore
        }
        restoreEntry(target);
      }
    },
    [captureCurrentSnapshot, restoreEntry],
  );

  // Sync browser native Back / Forward (popstate) with the textbook navigation history stack
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const stateIdx = e.state?.emBookNavIndex;
      if (typeof stateIdx !== 'number') return;
      const cur = navHistoryRef.current;
      const clamped = Math.max(0, Math.min(cur.entries.length - 1, stateIdx));
      if (clamped === cur.index) return;
      const snapshot = captureCurrentSnapshot();
      const next = jumpToNavHistoryIndex(cur, clamped, snapshot);
      navHistoryRef.current = next;
      setNavHistory(next);
      const target = next.entries[next.index];
      if (target) {
        restoreEntry(target);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [captureCurrentSnapshot, restoreEntry]);

  // Global shortcuts: Ctrl/Cmd+K (search), Alt+P (presenter), Alt+ArrowLeft (Back), Alt+ArrowRight (Forward)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (standalone) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPresenterMode((v) => !v);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === 'ArrowLeft') {
        if (canNavGoBack(navHistoryRef.current)) {
          e.preventDefault();
          handleGoBack();
        }
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === 'ArrowRight') {
        if (canNavGoForward(navHistoryRef.current)) {
          e.preventDefault();
          handleGoForward();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleGoBack, handleGoForward, standalone]);

  const handleToggleTheme = useCallback(() => {
    startTransition(() => {
      setTheme((t) => (t === 'light' ? 'dark' : 'light'));
    });
  }, []);

  const recordNavigationJump = useCallback(
    (target: { view: PublicationView; section?: string; scrollY?: number }) => {
      const snapshot = captureCurrentSnapshot();
      const prev = navHistoryRef.current;
      const next = pushNavHistory(prev, target, snapshot);
      navHistoryRef.current = next;
      setNavHistory(next);
      if (next.index !== prev.index || next.entries.length !== prev.entries.length) {
        try {
          window.history.pushState(
            { emBookNavIndex: next.index },
            '',
            buildHashUrl(window.location.href, target.view, target.section),
          );
        } catch {
          // ignore
        }
      }
    },
    [captureCurrentSnapshot],
  );

  const handleSelectChapter = useCallback(
    (ch: ActiveChapter, sectionNum?: string) => {
      const cleanSection = sectionNum?.trim() || undefined;
      prefetchChapter(ch);
      recordNavigationJump({
        view: ch,
        section: cleanSection,
        scrollY: 0,
      });
      startTransition(() => {
        setPendingScrollRestore(null);
        setView(ch);
        updateReader((prev) => ({
          ...prev,
          lastChapter: ch,
          visitedChapters: prev.visitedChapters.includes(ch)
            ? prev.visitedChapters
            : [...prev.visitedChapters, ch],
          updatedAt: new Date().toISOString(),
        }));
        if (cleanSection) {
          setPendingAnchor({
            chapter: ch,
            section: cleanSection,
            seq: Date.now(),
          });
        } else {
          setPendingAnchor(null);
          instantScrollTo(0);
        }
      });
    },
    [recordNavigationJump, updateReader],
  );

  const handleAnchorHandled = useCallback(() => {
    setPendingAnchor(null);
  }, []);

  // Restore exact scroll position (or section anchor) when stepping Back / Forward / Trail jump
  useEffect(() => {
    if (!pendingScrollRestore || view !== pendingScrollRestore.view) {
      return;
    }
    let cancelled = false;
    let attempts = 0;
    let rafId = 0;

    const tryRestore = () => {
      if (cancelled) return;
      const targetY = pendingScrollRestore.scrollY;
      const maxScrollable = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );

      if (targetY > 0) {
        const canReachTarget = maxScrollable >= targetY - 80;
        if (canReachTarget || attempts >= 28) {
          instantScrollTo(targetY);
          if (Math.abs((window.scrollY || 0) - targetY) <= 60 || attempts >= 32) {
            setPendingScrollRestore(null);
            return;
          }
        }
        attempts += 1;
        rafId = requestAnimationFrame(tryRestore);
        return;
      }

      if (pendingScrollRestore.section) {
        if (pendingScrollRestore.view === 'book') {
          const el = document.getElementById(pendingScrollRestore.section);
          if (el) {
            el.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
            setPendingScrollRestore(null);
            return;
          }
        } else if (pendingScrollRestore.view !== 5) {
          const el = findSectionElement(
            document,
            pendingScrollRestore.view,
            pendingScrollRestore.section,
          );
          if (el) {
            scrollAndFlashSection(el);
            setPendingScrollRestore(null);
            return;
          }
        }
        attempts += 1;
        if (attempts < 24) {
          rafId = requestAnimationFrame(tryRestore);
          return;
        }
      }

      instantScrollTo(0);
      setPendingScrollRestore(null);
    };

    rafId = requestAnimationFrame(tryRestore);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [pendingScrollRestore, view]);

  const handleReturnToBook = useCallback(
    (sectionAnchor?: string) => {
      const cleanAnchor = sectionAnchor?.trim() || 'cover';
      recordNavigationJump({
        view: 'book',
        section: cleanAnchor,
        scrollY: 0,
      });
      startTransition(() => {
        // Wait for the book to mount before locating the workshop, including iframe returns.
        setPendingScrollRestore(cleanAnchor === 'methodology'
          ? { view: 'book', section: cleanAnchor, scrollY: 0, seq: Date.now() }
          : null);
        setPendingAnchor(null);
        setView('book');
      });
      if (cleanAnchor === 'methodology') return;
      if (sectionAnchor) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const el = document.getElementById(sectionAnchor);
            if (el) el.scrollIntoView({ behavior: 'smooth' });
            else instantScrollTo(0);
          });
        });
      } else {
        instantScrollTo(0);
      }
    },
    [recordNavigationJump],
  );

  const handleNavigateBookSection = useCallback(
    (sectionAnchor: string) => {
      if (isStandaloneSection(sectionAnchor)) {
        recordNavigationJump({ view: 'book', section: sectionAnchor });
        instantScrollTo(0);
        return;
      }
      const el = document.getElementById(sectionAnchor);
      if (!el) return;
      const targetTop = Math.max(
        0,
        Math.round(el.getBoundingClientRect().top + (window.scrollY || 0) - 64),
      );
      if (Math.abs(targetTop - (window.scrollY || 0)) > 240) {
        recordNavigationJump({
          view: 'book',
          section: sectionAnchor,
          scrollY: targetTop,
        });
      }
      el.scrollIntoView({ behavior: 'smooth' });
    },
    [recordNavigationJump],
  );

  // Support manual URL hash edits (e.g. pasting #ch07/7.3 directly into the address bar)
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parsePublicationHash(window.location.hash);
      if (!parsed) return;
      const cur = navHistoryRef.current;
      const active = cur.entries[cur.index];
      if (
        active &&
        active.view === parsed.view &&
        (active.section ?? undefined) === (parsed.section ?? undefined)
      ) {
        return;
      }
      // Chapter 4 has direct section and S1–S8 links on the same mounted page.
      // Track each hash visit so a return to the first lab is not discarded as a duplicate.
      if (parsed.view === 4 || isStandaloneSection(parsed.section) || isStandaloneSection(active?.section)) {
        const next = pushNavHistory(cur, parsed, captureCurrentSnapshot());
        navHistoryRef.current = next;
        setNavHistory(next);
        window.history.replaceState({ emBookNavIndex: next.index }, '', window.location.href);
      }
      if (parsed.view === 'book') {
        setPendingAnchor(null);
        setView('book');
        setPendingScrollRestore({
          view: 'book',
          scrollY: 0,
          section: parsed.section,
          seq: Date.now(),
        });
      } else {
        setPendingScrollRestore(null);
        setView(parsed.view);
        if (parsed.section) {
          setPendingAnchor({
            chapter: parsed.view,
            section: parsed.section,
            seq: Date.now(),
          });
        } else {
          setPendingAnchor(null);
          instantScrollTo(0);
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [captureCurrentSnapshot]);

  const handleToggleBookmark = useCallback(
    (ch: ActiveChapter) => {
      updateReader((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.includes(ch)
          ? prev.bookmarks.filter((id) => id !== ch)
          : [...prev.bookmarks, ch].sort((a, b) => a - b),
        updatedAt: new Date().toISOString(),
      }));
    },
    [updateReader],
  );

  const handleToggleCompleted = useCallback(
    (ch: ActiveChapter) => {
      updateReader((prev) => ({
        ...prev,
        completedChapters: prev.completedChapters.includes(ch)
          ? prev.completedChapters.filter((id) => id !== ch)
          : [...prev.completedChapters, ch].sort((a, b) => a - b),
        visitedChapters: prev.visitedChapters.includes(ch)
          ? prev.visitedChapters
          : [...prev.visitedChapters, ch],
        updatedAt: new Date().toISOString(),
      }));
    },
    [updateReader],
  );

  const handleResetReaderState = useCallback(() => {
    const fresh = getDefaultReaderState();
    saveReaderState(fresh);
    setReaderState(fresh);
  }, []);

  const handleChangeStudyTrack = useCallback((track: StudyTrackId) => {
    saveStudyTrack(track);
    startTransition(() => {
      setStudyTrack(track);
    });
  }, []);

  const handleChangeDepthMode = useCallback((mode: LearningDepthMode) => {
    saveLearningDepth(mode);
    startTransition(() => {
      setDepthMode(mode);
    });
  }, []);

  const handleArchiveImported = useCallback(
    (next: {
      readerState: BookReaderState;
      studyTrack: StudyTrackId;
      depthMode?: LearningDepthMode;
    }) => {
      setReaderState(next.readerState);
      setStudyTrack(next.studyTrack);
      if (next.depthMode) {
        setDepthMode(next.depthMode);
      }
    },
    [],
  );

  const handleTogglePresenterMode = useCallback(() => {
    startTransition(() => {
      setPresenterMode((v) => !v);
    });
  }, []);

  const handleOpenSearch = useCallback(() => {
    setSearchOpen(true);
  }, []);

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const pubContextValue = useMemo(
    () => ({
      onReturnToBook: handleReturnToBook,
      onSelectChapter: handleSelectChapter,
      onNavigateBookSection: handleNavigateBookSection,
      onOpenSearch: handleOpenSearch,
      bookmarks: readerState.bookmarks,
      completedChapters: readerState.completedChapters,
      visitedChapters: readerState.visitedChapters,
      onToggleBookmark: handleToggleBookmark,
      onToggleCompleted: handleToggleCompleted,
      studyTrack,
      onChangeStudyTrack: handleChangeStudyTrack,
      depthMode,
      onChangeDepthMode: handleChangeDepthMode,
      presenterMode,
      onTogglePresenterMode: handleTogglePresenterMode,
      navHistoryEntries: navHistory.entries,
      navHistoryIndex: navHistory.index,
      canGoBack: canNavGoBack(navHistory),
      canGoForward: canNavGoForward(navHistory),
      previousNavEntry: getPreviousNavEntry(navHistory),
      nextNavEntry: getNextNavEntry(navHistory),
      originNavEntry: getOriginNavEntry(navHistory),
      onGoBack: handleGoBack,
      onGoForward: handleGoForward,
      onJumpNavHistory: handleJumpNavHistory,
    }),
    [
      handleReturnToBook,
      handleSelectChapter,
      handleNavigateBookSection,
      handleOpenSearch,
      readerState.bookmarks,
      readerState.completedChapters,
      readerState.visitedChapters,
      handleToggleBookmark,
      handleToggleCompleted,
      studyTrack,
      handleChangeStudyTrack,
      depthMode,
      handleChangeDepthMode,
      presenterMode,
      handleTogglePresenterMode,
      navHistory,
      handleGoBack,
      handleGoForward,
      handleJumpNavHistory,
    ],
  );

  const renderChapter = (ch: ActiveChapter) => {
    switch (ch) {
      case 1:
        return (
          <Chapter01
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 2:
        return (
          <Chapter02
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 3:
        return (
          <Chapter03
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 4:
        return (
          <Chapter04
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 5:
        return (
          <Chapter05
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
            pendingSection={
              pendingAnchor?.chapter === 5 ? pendingAnchor.section : null
            }
            onAnchorHandled={handleAnchorHandled}
          />
        );
      case 6:
        return (
          <Chapter06
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 7:
        return (
          <Chapter07
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 8:
        return (
          <Chapter08
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 9:
        return (
          <Chapter09
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 10:
        return (
          <Chapter10
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 11:
        return (
          <Chapter11
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
      case 12:
        return (
          <Chapter12
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSelectChapter={handleSelectChapter}
          />
        );
    }
  };

  if (bookSection === 'antenna-museum') return (
    <ErrorBoundary scopeLabel="天线博物馆" resetKey="antenna-museum" onReturnHome={() => handleReturnToBook()}>
      <Suspense fallback={<div role="status">正在载入天线博物馆…</div>}>
        <AntennaMuseum onHome={() => handleReturnToBook()} />
      </Suspense>
    </ErrorBoundary>
  );

  if (bookSection === 'spectrum') return (
    <ErrorBoundary scopeLabel="电磁空间大作战" resetKey="spectrum" onReturnHome={() => handleReturnToBook()}>
      <Suspense fallback={<div role="status">正在载入海陆空天全景…</div>}>
        <Spectrum onHome={() => handleReturnToBook()} onChapter={handleSelectChapter} />
      </Suspense>
    </ErrorBoundary>
  );

  return (
    <PublicationContext.Provider value={pubContextValue}>
      {view === 'book' ? (
        <ErrorBoundary scopeLabel="全书扉页与总览" resetKey="book">
          <BookFrontMatter
            theme={theme}
            onToggleTheme={handleToggleTheme}
            presenterMode={presenterMode}
            onTogglePresenterMode={handleTogglePresenterMode}
            readerState={readerState}
            studyTrack={studyTrack}
            onChangeStudyTrack={handleChangeStudyTrack}
            depthMode={depthMode}
            onChangeDepthMode={handleChangeDepthMode}
            onArchiveImported={handleArchiveImported}
            onSelectChapter={handleSelectChapter}
            onToggleBookmark={handleToggleBookmark}
            onResetReaderState={handleResetReaderState}
            onOpenSearch={handleOpenSearch}
          />
        </ErrorBoundary>
      ) : (
        <ErrorBoundary
          scopeLabel={`第 ${view} 章互动教材`}
          resetKey={view}
          onReturnHome={() => handleReturnToBook('cover')}
        >
          <Suspense
            fallback={
              <div
                style={{
                  minHeight: '72vh',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--f-mono)',
                  fontSize: 13,
                  color: 'var(--c-ink3)',
                  background: 'var(--c-bg)',
                }}
              >
                正在载入第 {view} 章互动教材…
              </div>
            }
          >
            {renderChapter(view)}
            {pendingAnchor?.chapter === view && view !== 5 && (
              <SectionJump target={pendingAnchor} onHandled={handleAnchorHandled} />
            )}
            {view !== 5 && <ChapterFooter currentChapter={view} />}
          </Suspense>
        </ErrorBoundary>
      )}

      <GlobalSearchModal
        open={searchOpen}
        onClose={handleCloseSearch}
        onSelectChapter={handleSelectChapter}
      />

      <NavHistoryDock />
      <OfflineIndicator compact={view !== 'book'} />
      <FormulaSymbolTooltip />
    </PublicationContext.Provider>
  );
}
