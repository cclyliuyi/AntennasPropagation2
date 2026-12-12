import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  History,
  Minus,
} from 'lucide-react';
import { usePublication } from './PublicationContext.tsx';

/**
 * Unobtrusive bottom-right reading trail & Back/Forward dock.
 * Renders only once the reader has navigated across at least two locations,
 * letting them step back/forward or jump straight back to where they started clicking.
 */
export function NavHistoryDock() {
  const {
    navHistoryEntries,
    navHistoryIndex,
    canGoBack,
    canGoForward,
    previousNavEntry,
    nextNavEntry,
    originNavEntry,
    onGoBack,
    onGoForward,
    onJumpNavHistory,
  } = usePublication();

  const [trailOpen, setTrailOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 680px)').matches);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!trailOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setTrailOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrailOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [trailOpen]);

  // Keep UI clean on initial arrival before any jumps occur
  if (navHistoryEntries.length <= 1) {
    return null;
  }

  const showOriginShortcut = navHistoryIndex >= 2 && originNavEntry !== null;

  if (collapsed) {
    return (
      <div
        className="pub-nav-dock pub-nav-dock-collapsed"
        ref={dockRef}
        role="region"
        aria-label="页面返回与阅读足迹"
        data-testid="nav-history-dock"
      >
        <button
          type="button"
          className="pub-nav-dock-btn pub-nav-dock-back"
          disabled={!canGoBack}
          onClick={onGoBack}
          title={
            previousNavEntry
              ? `返回上一处：${previousNavEntry.label}（Alt+←）`
              : '已在本次阅读起点'
          }
          data-testid="nav-dock-back"
        >
          <ArrowLeft size={14} />
          <span>返回</span>
        </button>
        <button
          type="button"
          className="pub-nav-dock-icon-btn"
          onClick={() => setCollapsed(false)}
          title={`展开阅读足迹（${navHistoryIndex + 1}/${navHistoryEntries.length}）`}
          aria-label="展开阅读足迹"
          data-testid="nav-dock-expand"
        >
          <History size={13} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="pub-nav-dock"
      ref={dockRef}
      role="region"
      aria-label="页面返回与阅读足迹"
      data-testid="nav-history-dock"
    >
      {trailOpen && (
        <div
          className="pub-nav-trail-popover"
          role="dialog"
          aria-label="本次探索足迹"
          data-testid="nav-dock-trail-popover"
        >
          <div className="pub-nav-trail-head">
            <div className="pub-nav-trail-title">
              <History size={13} />
              <span>本次阅读足迹</span>
              <span className="pub-nav-trail-count">
                {navHistoryIndex + 1} / {navHistoryEntries.length}
              </span>
            </div>
            {navHistoryIndex > 0 && originNavEntry && (
              <button
                type="button"
                className="pub-nav-trail-origin-btn"
                onClick={() => {
                  setTrailOpen(false);
                  onJumpNavHistory(0);
                }}
                title={`回到最开始点开的位置：${originNavEntry.label}`}
                data-testid="nav-trail-jump-origin"
              >
                <CornerUpLeft size={12} />
                <span>回到起点</span>
              </button>
            )}
          </div>

          <ol className="pub-nav-trail-list">
            {navHistoryEntries.map((entry, idx) => {
              const isCurrent = idx === navHistoryIndex;
              const isOrigin = idx === 0;
              const isForward = idx > navHistoryIndex;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={`pub-nav-trail-item ${isCurrent ? 'is-current' : ''} ${isForward ? 'is-forward' : ''}`}
                    onClick={() => {
                      setTrailOpen(false);
                      if (!isCurrent) onJumpNavHistory(idx);
                    }}
                    aria-current={isCurrent ? 'page' : undefined}
                    data-testid={`nav-trail-item-${idx}`}
                  >
                    <span className="pub-nav-trail-step">{idx + 1}</span>
                    <span className="pub-nav-trail-label">{entry.label}</span>
                    {isCurrent ? (
                      <span className="pub-nav-trail-tag is-current">当前</span>
                    ) : isOrigin ? (
                      <span className="pub-nav-trail-tag is-origin">起点</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="pub-nav-trail-foot">
            <span>快捷键：Alt + ← 返回 · Alt + → 前进</span>
          </div>
        </div>
      )}

      <div className="pub-nav-dock-bar">
        <button
          type="button"
          className="pub-nav-dock-btn pub-nav-dock-back"
          disabled={!canGoBack}
          onClick={() => {
            setTrailOpen(false);
            onGoBack();
          }}
          title={
            previousNavEntry
              ? `返回上一处：${previousNavEntry.label}（Alt+←）`
              : '已在本次阅读起点'
          }
          aria-label={
            previousNavEntry ? `返回上一处：${previousNavEntry.label}` : '已在阅读起点'
          }
          data-testid="nav-dock-back"
        >
          <ArrowLeft size={14} />
          <span className="pub-nav-dock-back-verb">返回</span>
          {previousNavEntry && (
            <span className="pub-nav-dock-target">{previousNavEntry.shortLabel}</span>
          )}
        </button>

        {canGoForward && (
          <button
            type="button"
            className="pub-nav-dock-icon-btn"
            onClick={() => {
              setTrailOpen(false);
              onGoForward();
            }}
            title={nextNavEntry ? `前进：${nextNavEntry.label}（Alt+→）` : '前进'}
            aria-label={nextNavEntry ? `前进至 ${nextNavEntry.label}` : '前进'}
            data-testid="nav-dock-forward"
          >
            <ArrowRight size={14} />
          </button>
        )}

        {showOriginShortcut && (
          <button
            type="button"
            className="pub-nav-dock-btn pub-nav-dock-origin"
            onClick={() => {
              setTrailOpen(false);
              onJumpNavHistory(0);
            }}
            title={`直达最初起点：${originNavEntry.label}`}
            aria-label={`回到起点：${originNavEntry.label}`}
            data-testid="nav-dock-origin"
          >
            <CornerUpLeft size={13} />
            <span>回起点</span>
          </button>
        )}

        <button
          type="button"
          className={`pub-nav-dock-btn pub-nav-dock-trail ${trailOpen ? 'open' : ''}`}
          onClick={() => setTrailOpen((v) => !v)}
          aria-expanded={trailOpen}
          aria-haspopup="dialog"
          title="查看本次点击足迹，快速回到任意一步"
          data-testid="nav-dock-trail-toggle"
        >
          <History size={13} />
          <span className="pub-nav-dock-trail-num">
            {navHistoryIndex + 1}/{navHistoryEntries.length}
          </span>
          {trailOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>

        <button
          type="button"
          className="pub-nav-dock-icon-btn pub-nav-dock-min"
          onClick={() => {
            setTrailOpen(false);
            setCollapsed(true);
          }}
          title="收起足迹条"
          aria-label="收起足迹条"
          data-testid="nav-dock-collapse"
        >
          <Minus size={13} />
        </button>
      </div>
    </div>
  );
}
