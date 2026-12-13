import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Loader2, Search, Sparkles, X } from 'lucide-react';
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

const CITE_REGEX = /§\s*(\d{1,2}\.\d{1,2}[a-z]?)/g;

export function GlobalSearchModal({
  open,
  onClose,
  onSelectChapter,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'concept' | 'formula' | 'sandbox'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const results = useMemo(
    () => searchBookIndex(query, category),
    [query, category],
  );

  // Reset highlighted result and stale AI answer whenever query/category changes or modal opens
  useEffect(() => {
    setActiveIndex(0);
    setAiAnswer(null);
    setAiError(null);
  }, [query, category, open]);

  // Keep active item visible during ArrowUp / ArrowDown navigation
  useEffect(() => {
    if (!open || results.length === 0) return;
    const activeBtn = hitRefs.current[activeIndex];
    activeBtn?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, results.length]);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);

    const onKeyDown = (e: KeyboardEvent) => {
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
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open, onClose, onSelectChapter, results, activeIndex]);

  const handleAskAi = async () => {
    const clean = query.trim();
    if (!clean || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    setAiAnswer(null);
    try {
      const snippets = results.slice(0, 6).map((item) => ({
        section: item.section,
        title: item.title,
        summary: item.summary,
      }));
      const res = await fetch('/api/search-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, snippets }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
      };
      if (!res.ok || !data.answer) {
        setAiError(data.error || '教材 AI 问答服务暂不可用，请直接点选下方检索结果。');
      } else {
        setAiAnswer(data.answer);
      }
    } catch {
      setAiError('网络连接失败，请稍后重试或直接点选下方检索结果。');
    } finally {
      setAiLoading(false);
    }
  };

  const renderCitedAnswer = (text: string) => {
    const parts: Array<{ type: 'text'; val: string } | { type: 'cite'; sec: string; ch: ActiveChapter }> = [];
    let last = 0;
    let m: RegExpExecArray | null;
    const re = new RegExp(CITE_REGEX.source, 'g');
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parts.push({ type: 'text', val: text.slice(last, m.index) });
      const sec = m[1];
      const chNum = Number(sec.split('.')[0]);
      if (Number.isInteger(chNum) && chNum >= 1 && chNum <= 12) {
        parts.push({ type: 'cite', sec, ch: chNum as ActiveChapter });
      } else {
        parts.push({ type: 'text', val: m[0] });
      }
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ type: 'text', val: text.slice(last) });
    return parts.map((p, i) =>
      p.type === 'cite' ? (
        <button
          key={`${p.sec}-${i}`}
          type="button"
          onClick={() => {
            onClose();
            onSelectChapter(p.ch, p.sec);
          }}
          style={{
            display: 'inline-flex',
            padding: '0 5px',
            margin: '0 2px',
            borderRadius: 4,
            border: '1px solid color-mix(in srgb, var(--c-copper, #c4571c) 45%, var(--c-binding, #d9d1c2))',
            background: 'color-mix(in srgb, var(--c-copper, #c4571c) 10%, transparent)',
            color: 'var(--c-copper, #c4571c)',
            fontFamily: 'var(--f-mono, monospace)',
            fontSize: '0.88em',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          §{p.sec}
        </button>
      ) : (
        <span key={i}>{p.val}</span>
      ),
    );
  };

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
            placeholder="全文检索或自然语言提问（如：为什么半波振子是 73 Ω、栅瓣、雨衰、MUF）…"
            className="pub-search-input"
            aria-activedescendant={
              results[activeIndex] ? `pub-search-hit-${results[activeIndex].id}` : undefined
            }
          />
          {query && (
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() => setQuery('')}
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

        {query.trim().length >= 2 && (
          <div
            style={{
              padding: '10px 14px',
              borderBottom: '1px solid var(--c-rule, #d9d1c2)',
              background: 'color-mix(in srgb, var(--c-pine, #144d4f) 4%, var(--c-sheet, var(--c-paper)))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, color: 'var(--c-caption, var(--c-ink2))' }}>
                需要结合教材小节出处直接解答“{query.trim().slice(0, 28)}”？
              </span>
              <button
                type="button"
                className="ibtn sm pri"
                disabled={aiLoading}
                onClick={handleAskAi}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {aiLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                <span>{aiLoading ? '正在检索教材并作答…' : '向教材 AI 提问（附带小节出处）'}</span>
              </button>
            </div>
            {aiAnswer && (
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--c-binding, var(--c-rule))',
                  background: 'var(--c-sheet, var(--c-paper))',
                  fontSize: 13.3,
                  lineHeight: 1.65,
                  whiteSpace: 'pre-wrap',
                  color: 'var(--c-ink)',
                }}
              >
                {renderCitedAnswer(aiAnswer)}
              </div>
            )}
            {aiError && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--c-copper, #c4571c)' }}>
                {aiError}
              </div>
            )}
          </div>
        )}

        <MathProse>
        <div className="pub-search-results" role="listbox" aria-label="搜索结果列表">
          {results.length === 0 ? (
            <div className="pub-search-empty">
              未找到与“{query}”直接匹配的条目。可点击上方「向教材 AI 提问」获取解析，或试试“半波振子 73”、“弗里斯”、“栅瓣”、“Ruze”、“电离层”。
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

