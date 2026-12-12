import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  List,
  Presentation,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  BOOK_VOLUMES,
  getAdjacentChapters,
  getChapterMeta,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import {
  LEARNING_DEPTH_METAS,
  PEDAGOGY_TIER_METAS,
  classifySectionPedagogyTier,
} from '../utils/learningDepth.ts';
import { usePublication } from './PublicationContext.tsx';
import { prefetchChapter } from '../utils/chapterPrefetch.ts';

interface ChapterNavControlProps {
  currentChapter: ActiveChapter;
}

export function ChapterNavControl({ currentChapter }: ChapterNavControlProps) {
  const {
    onReturnToBook,
    onSelectChapter,
    onOpenSearch,
    bookmarks,
    completedChapters,
    visitedChapters,
    depthMode,
    onChangeDepthMode,
    presenterMode,
    onTogglePresenterMode,
    canGoBack,
    previousNavEntry,
    onGoBack,
  } = usePublication();

  const [open, setOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const meta = getChapterMeta(currentChapter);
  const { prev, next } = getAdjacentChapters(currentChapter);

  useEffect(() => {
    if (!open && !tocDrawerOpen && !viewMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setViewMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setViewMenuOpen(false);
        setTocDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, tocDrawerOpen, viewMenuOpen]);

  return (
    <div className="pub-ch-nav" ref={containerRef}>
      {canGoBack && (
        <button
          type="button"
          className="pub-ch-nav-back"
          onClick={onGoBack}
          title={
            previousNavEntry
              ? `返回上一处：${previousNavEntry.label}（Alt+←）`
              : '返回上一页（Alt+←）'
          }
          aria-label={
            previousNavEntry ? `返回上一处：${previousNavEntry.label}` : '返回上一页'
          }
          data-testid="ch-nav-back"
        >
          <ArrowLeft size={13} />
          <span>返回</span>
        </button>
      )}

      <button
        type="button"
        className="pub-ch-nav-home"
        onClick={() => onReturnToBook('toc')}
        title="返回《天线与电波传播》封面与全书总目录"
      >
        <BookOpen size={13} />
        <span>总目录</span>
      </button>

      <span className="pub-ch-nav-slash" aria-hidden="true">/</span>

      <div className="pub-ch-stepper" role="navigation" aria-label="章节切换">
        <button
          type="button"
          className="pub-ch-step-btn"
          disabled={!prev}
          onPointerEnter={() => prev && prefetchChapter(prev.id)}
          onFocus={() => prev && prefetchChapter(prev.id)}
          onClick={() => prev && onSelectChapter(prev.id)}
          title={prev ? `上一章：第 ${prev.id} 章 ${prev.title}` : '已是第 1 章'}
          aria-label="上一章"
        >
          <ChevronLeft size={14} />
        </button>

        <button
          type="button"
          className={`pub-ch-picker-btn ${open ? 'open' : ''}`}
          onClick={() => {
            setViewMenuOpen(false);
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          aria-haspopup="menu"
          title="展开全书 12 章目录快速跳转"
        >
          <span className="num">{meta.numStr}</span>
          <span className="pub-ch-picker-title">{meta.title}</span>
          <ChevronDown size={13} className="pub-ch-caret" />
        </button>

        <button
          type="button"
          className="pub-ch-step-btn"
          disabled={!next}
          onPointerEnter={() => next && prefetchChapter(next.id)}
          onFocus={() => next && prefetchChapter(next.id)}
          onClick={() => next && onSelectChapter(next.id)}
          title={next ? `下一章：第 ${next.id} 章 ${next.title}` : '已是第 12 章'}
          aria-label="下一章"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <button
        type="button"
        className="pub-ch-nav-search pub-ch-quiet-btn"
        onClick={onOpenSearch}
        title="全书术语、公式与仿真实验检索（Ctrl+K）"
        aria-label="全书检索"
      >
        <Search size={13} />
        <span>检索</span>
      </button>

      <div className="pub-ch-view-wrap">
        <button
          type="button"
          className={`pub-ch-nav-search pub-ch-quiet-btn${viewMenuOpen || depthMode === 'grad' || presenterMode ? ' is-accent' : ''}`}
          onClick={() => {
            setOpen(false);
            setViewMenuOpen((v) => !v);
          }}
          aria-expanded={viewMenuOpen}
          aria-haspopup="menu"
          title="切换阅读深度（本科 / 研究生）与课堂演示模式"
          aria-label="阅读视图设置"
        >
          <SlidersHorizontal size={13} />
          <span>{presenterMode ? '演示中' : depthMode === 'grad' ? '研深视图' : '视图'}</span>
        </button>

        {viewMenuOpen && (
          <div className="pub-ch-view-popover" role="menu" aria-label="阅读与演示视图设置">
            <div className="pub-ch-view-group">
              <div className="pub-ch-view-label">培养层次与推导深度</div>
              <div className="pub-ch-view-seg" role="tablist" aria-label="切换阅读深度层次">
                {(['undergrad', 'grad'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={depthMode === m}
                    className={depthMode === m ? 'on' : ''}
                    onClick={() => onChangeDepthMode(m)}
                  >
                    {LEARNING_DEPTH_METAS[m].label}
                  </button>
                ))}
              </div>
              <p className="pub-ch-view-hint">{LEARNING_DEPTH_METAS[depthMode].motto}</p>
            </div>
            <div className="pub-ch-view-divider" />
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={presenterMode}
              className={`pub-ch-view-toggle${presenterMode ? ' on' : ''}`}
              onClick={onTogglePresenterMode}
            >
              <Presentation size={14} />
              <span>教师大屏演示模式（Alt+P）</span>
              <span className="pub-ch-view-state">{presenterMode ? '已开启' : '关闭'}</span>
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        className={`pub-ch-nav-search pub-mobile-toc-btn ${tocDrawerOpen ? 'on' : ''}`}
        onClick={() => {
          setOpen(false);
          setViewMenuOpen(false);
          setTocDrawerOpen((v) => !v);
        }}
        aria-expanded={tocDrawerOpen}
        aria-label="展开本章小节目录"
        title="本章小节快速导航"
      >
        <List size={14} />
        <span>本章目录</span>
      </button>

      {open && (
        <div className="pub-ch-popover" role="menu" aria-label="全书 12 章目录">
          <div className="pub-ch-pop-head">
            <span>全书十二章快速跳转</span>
            <button
              type="button"
              className="pub-ch-pop-link"
              onClick={() => {
                setOpen(false);
                onReturnToBook('cover');
              }}
            >
              返回封面与扉页 →
            </button>
          </div>
          <div className="pub-ch-pop-cols">
            {BOOK_VOLUMES.map((vol) => (
              <div key={vol.id} className="pub-ch-pop-vol">
                <div className="pub-ch-pop-vol-hd">
                  <strong>{vol.roman} · {vol.title}</strong>
                  <span>{vol.rangeLabel}</span>
                </div>
                <div className="pub-ch-pop-list">
                  {BOOK_CHAPTERS.filter((c) => c.volume === vol.id).map((ch) => {
                    const isCur = ch.id === currentChapter;
                    const isDone = completedChapters.includes(ch.id);
                    const isVisited = visitedChapters.includes(ch.id);
                    const isBookmarked = bookmarks.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        role="menuitem"
                        className={`pub-ch-pop-item ${isCur ? 'on' : ''}`}
                        onPointerEnter={() => prefetchChapter(ch.id)}
                        onFocus={() => prefetchChapter(ch.id)}
                        onClick={() => {
                          setOpen(false);
                          onSelectChapter(ch.id);
                        }}
                      >
                        <span className="num pub-ch-pop-num">{ch.numStr}</span>
                        <span className="pub-ch-pop-name">
                          <b>{ch.title}</b>
                          <small>{ch.subtitle}</small>
                        </span>
                        <span className="pub-ch-pop-marks">
                          {isBookmarked && (
                            <Bookmark size={11} fill="currentColor" aria-label="已收藏" />
                          )}
                          {isDone ? (
                            <Check size={12} className="c-ok" aria-label="已读完" />
                          ) : isVisited && !isCur ? (
                            <span className="pub-ch-pop-seen">阅</span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tocDrawerOpen && (
        <div
          className="pub-mobile-toc-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`第 ${meta.id} 章小节目录`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setTocDrawerOpen(false);
          }}
        >
          <div className="pub-mobile-toc-sheet">
            <div className="pub-mobile-toc-head">
              <div>
                <span className="pub-mobile-toc-kicker">第 {meta.id} 章 · 小节直达</span>
                <strong>{meta.title}</strong>
              </div>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setTocDrawerOpen(false)}
                aria-label="关闭本章目录"
              >
                <X size={15} />
              </button>
            </div>
            <ul className="pub-mobile-toc-list">
              {meta.sections.map((sec) => {
                const pTier = classifySectionPedagogyTier(currentChapter, sec.num);
                const pMeta = PEDAGOGY_TIER_METAS[pTier];
                return (
                  <li key={sec.num}>
                    <button
                      type="button"
                      className="pub-mobile-toc-item"
                      onClick={() => {
                        setTocDrawerOpen(false);
                        onSelectChapter(currentChapter, sec.num);
                      }}
                    >
                      <span className="num">{sec.num}</span>
                      <span>{sec.title}</span>
                      <span className={`pub-ptier-text is-${pTier}`}>
                        {pMeta.glyph} {pMeta.shortLabel}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
