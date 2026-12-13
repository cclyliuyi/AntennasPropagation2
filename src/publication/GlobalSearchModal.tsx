import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import {
  getChapterMeta,
  searchBookIndex,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

const CAT_LABELS: Record<'all' | 'concept' | 'formula' | 'sandbox', string> = {
  all: '全部条目',
  concept: '核心概念',
  formula: '关键公式',
  sandbox: '仿真实验',
};

export function GlobalSearchModal({
  open,
  onClose,
  onSelectChapter,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'concept' | 'formula' | 'sandbox'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const results = useMemo(
    () => searchBookIndex(query, category),
    [query, category],
  );

  // Reset highlighted result whenever query/category changes or modal opens
  useEffect(() => {
    setActiveIndex(0);
  }, [query, category, open]);

  // Keep active item visible during ArrowUp / ArrowDown navigation
  useEffect(() => {
    if (!open || results.length === 0) return;
    const activeBtn = hitRefs.current[activeIndex];
    activeBtn?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, results.length]);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'ArrowDown' && results.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
        return;
      }

      if (e.key === 'ArrowUp' && results.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        return;
      }

      if (
        e.key === 'Enter' &&
        results.length > 0 &&
        document.activeElement === inputRef.current
      ) {
        const chosen = results[activeIndex] ?? results[0];
        if (chosen) {
          e.preventDefault();
          onClose();
          onSelectChapter(chosen.chapter, chosen.section);
        }
        return;
      }

      // Focus trap inside modal dialog
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, onSelectChapter, results, activeIndex]);

  if (!open) return null;

  return (
    <div
      className="pub-search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全书术语、公式与仿真实验检索"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pub-search-dialog" ref={dialogRef}>
        <div className="pub-search-input-row">
          <Search size={17} className="pub-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="检索全书 12 章概念、公式或仿真实验（↑↓ 切换，Enter 直达，Esc 关闭）…"
            className="pub-search-input"
            role="combobox"
            aria-label="检索全书"
            aria-expanded="true"
            aria-controls="pub-search-results"
            aria-activedescendant={
              results[activeIndex] ? `pub-search-hit-${results[activeIndex].id}` : undefined
            }
          />
          {query && (
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="清空搜索"
            >
              清空
            </button>
          )}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={onClose}
            aria-label="关闭检索框"
          >
            <X size={15} />
          </button>
        </div>

        <div className="pub-search-filter-row">
          <div className="pub-seg" role="tablist" aria-label="索引分类筛选">
            {(['all', 'concept', 'formula', 'sandbox'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={category === cat ? 'on' : ''}
                onClick={() => setCategory(cat)}
              >
                {CAT_LABELS[cat]}
              </button>
            ))}
          </div>
          <span className="pub-search-count">
            共 <span className="num">{results.length}</span> 条匹配 · ↑↓/Enter 跳转
          </span>
        </div>

        <MathProse>
        <div id="pub-search-results" className="pub-search-results" role="listbox" aria-label="搜索结果列表">
          {results.length === 0 ? (
            <div className="pub-search-empty">
              未找到与“{query}”匹配的全书条目。试试“弗里斯”、“栅瓣”、“Ruze”、“电离层”或“MIMO”。
            </div>
          ) : (
            results.map((item, idx) => {
              const ch = getChapterMeta(item.chapter);
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  id={`pub-search-hit-${item.id}`}
                  ref={(el) => {
                    hitRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`pub-search-hit${isActive ? ' is-active' : ''}`}
                  style={
                    isActive
                      ? {
                          borderColor: 'var(--c-beam)',
                          background: 'var(--c-visible)',
                        }
                      : undefined
                  }
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onClose();
                    onSelectChapter(item.chapter, item.section);
                  }}
                >
                  <div className="pub-search-hit-top">
                    <span className="pub-search-hit-loc">
                      第 {ch.id} 章 {ch.title} · §{item.section} ·{' '}
                      {CAT_LABELS[item.category]}
                    </span>
                    <ArrowRight size={14} className="pub-search-hit-arrow" />
                  </div>
                  <div className="pub-search-hit-title">{item.title}</div>
                  {item.formulaTex && (
                    <div className="pub-search-hit-formula">
                      <Formula tex={item.formulaTex} />
                    </div>
                  )}
                  <div className="pub-search-hit-summary">{item.summary}</div>
                </button>
              );
            })
          )}
        </div>
        </MathProse>
      </div>
    </div>
  );
}
