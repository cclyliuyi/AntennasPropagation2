import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  type ActiveChapter,
  type PublicationView,
} from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';
import { readEntry } from './lesson/record.ts';
import { detectCurrentChapterSection } from '../utils/navHistory.ts';
import { buildChapterTutorContext, buildInquiryAiPrompt } from '../utils/aiContextPack.ts';
import { copyTextToClipboard } from '../utils/dataExport.ts';

interface TutorPanelProps {
  currentView: PublicationView;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const SECTION_REF_REGEX = /§\s*(\d{1,2}\.\d{1,2}[a-z]?)/g;

const QUICK_PROMPTS = [
  '用直觉解释本节最核心的物理机制',
  '我现在的理解最容易在哪个边界条件上出错？',
  '结合当前小节给我出一道检验理解的追问',
];

function renderWithCitations(
  text: string,
  onJump: (ch: ActiveChapter, sec: string) => void,
) {
  const parts: Array<{ type: 'text'; value: string } | { type: 'cite'; sec: string; ch: ActiveChapter }> = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(SECTION_REF_REGEX.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ type: 'text', value: text.slice(lastIdx, match.index) });
    }
    const sec = match[1];
    const chNum = Number(sec.split('.')[0]);
    if (Number.isInteger(chNum) && chNum >= 1 && chNum <= 12) {
      parts.push({ type: 'cite', sec, ch: chNum as ActiveChapter });
    } else {
      parts.push({ type: 'text', value: match[0] });
    }
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIdx) });
  }

  return parts.map((p, idx) =>
    p.type === 'cite' ? (
      <button
        key={`${p.sec}-${idx}`}
        type="button"
        onClick={() => onJump(p.ch, p.sec)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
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
          verticalAlign: 'baseline',
        }}
        title={`跳转到 §${p.sec}`}
      >
        §{p.sec}
      </button>
    ) : (
      <span key={idx}>{p.value}</span>
    ),
  );
}

export function TutorPanel({ currentView, onSelectChapter }: TutorPanelProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectedSection, setDetectedSection] = useState<string | undefined>(undefined);
  const [copiedCtx, setCopiedCtx] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const refreshContext = useCallback(() => {
    if (currentView === 'book') {
      setDetectedSection(undefined);
      return;
    }
    const sec = detectCurrentChapterSection(document, currentView);
    setDetectedSection(sec);
  }, [currentView]);

  useEffect(() => {
    if (open) {
      refreshContext();
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, currentView, refreshContext]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, loading, open]);

  const contextSummary = useMemo(() => {
    if (currentView === 'book') {
      return {
        badge: '全书总览 · 12 章',
        promptContext: buildChapterTutorContext({ chapterId: 'book' }),
      };
    }
    const chMeta = BOOK_CHAPTERS[currentView - 1];
    const secMeta = detectedSection
      ? chMeta?.sections.find((s) => s.num === detectedSection)
      : undefined;
    const inquiry = detectedSection ? inquiries.get(detectedSection) : undefined;
    const badge = secMeta
      ? `第 ${currentView} 章 · §${secMeta.num} ${secMeta.title}`
      : `第 ${currentView} 章 · ${chMeta?.title ?? ''}`;

    let promptContext = buildChapterTutorContext({
      chapterId: currentView,
      sectionNum: detectedSection,
    });
    if (inquiry) {
      const entry = readEntry(inquiry.id);
      const x = entry.position ?? inquiry.reference;
      promptContext = buildInquiryAiPrompt({
        inquiry,
        entry,
        x,
        sectionTitle: secMeta?.title,
      });
    }
    return { badge, promptContext };
  }, [currentView, detectedSection]);

  const sendQuestion = useCallback(
    async (questionText: string) => {
      const clean = questionText.trim();
      if (!clean || loading) return;
      refreshContext();
      setErrorMsg(null);
      const userMsg: ChatMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setInput('');
      setLoading(true);

      try {
        const res = await fetch('/api/tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            context: contextSummary.promptContext,
            history: messages.slice(-8).map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              text: m.text,
            })),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          error?: string;
        };
        if (!res.ok || !data.reply) {
          setErrorMsg(data.error || 'AI 导师服务暂时不可用，请稍后重试或点击上方「复制上下文」。');
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply!,
          },
        ]);
      } catch {
        setErrorMsg('无法连接到教材后端服务，请检查网络或使用「复制上下文」功能。');
      } finally {
        setLoading(false);
      }
    },
    [loading, messages, contextSummary.promptContext, refreshContext],
  );

  const handleCopyContext = async () => {
    const ok = await copyTextToClipboard(contextSummary.promptContext);
    if (ok) {
      setCopiedCtx(true);
      window.setTimeout(() => setCopiedCtx(false), 1800);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="打开 AI 导师"
          data-testid="ai-tutor-trigger"
          style={{
            position: 'fixed',
            right: 20,
            bottom: 22,
            zIndex: 940,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '10px 16px',
            borderRadius: 8,
            border: '1px solid color-mix(in srgb, var(--c-pine, #144d4f) 85%, #000)',
            background: 'var(--c-pine, #144d4f)',
            color: '#fffcf7',
            fontFamily: 'var(--f-ui, sans-serif)',
            fontSize: 13.5,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(10, 40, 42, 0.24)',
            cursor: 'pointer',
          }}
        >
          <Sparkles size={15} />
          <span>AI 导师</span>
        </button>
      )}

      {open && (
        <aside
          role="dialog"
          aria-label="教材上下文 AI 导师"
          data-testid="ai-tutor-drawer"
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            width: 'min(420px, 100vw)',
            zIndex: 960,
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--c-sheet, #fffcf7)',
            color: 'var(--c-ink, #1c2424)',
            borderLeft: '1px solid var(--c-binding, #d9d1c2)',
            boxShadow: '-12px 0 36px rgba(10, 35, 38, 0.22)',
          }}
        >
          <header
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '13px 16px',
              borderBottom: '1px solid var(--c-binding, #d9d1c2)',
              background: 'color-mix(in srgb, var(--c-pine, #144d4f) 5%, var(--c-sheet, #fffcf7))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Sparkles size={17} style={{ color: 'var(--c-copper, #c4571c)', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--c-pine, #144d4f)' }}>
                  苏格拉底式 AI 导师
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--c-caption, #5b6968)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={contextSummary.badge}
                >
                  <BookOpen size={11} style={{ display: 'inline', verticalAlign: -1, marginRight: 4 }} />
                  {contextSummary.badge}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={handleCopyContext}
                title="复制当前章节与参数上下文到剪贴板"
                style={{ fontSize: 11.5, padding: '4px 8px' }}
              >
                {copiedCtx ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedCtx ? '已复制' : '复制上下文'}</span>
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setMessages([]);
                    setErrorMsg(null);
                  }}
                  aria-label="清空对话"
                  title="清空对话"
                  style={{ padding: '4px 6px' }}
                >
                  <Trash2 size={14} />
                </button>
              )}
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setOpen(false)}
                aria-label="关闭 AI 导师"
                style={{ padding: '4px 6px' }}
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {messages.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--c-binding, #d9d1c2)',
                    background: 'var(--c-paper, #f7f4ec)',
                    fontSize: 13.5,
                    lineHeight: 1.65,
                    color: 'var(--c-ink, #1c2424)',
                  }}
                >
                  <strong style={{ color: 'var(--c-pine, #144d4f)', display: 'block', marginBottom: 4 }}>
                    <MessageSquare size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} />
                    已自动同步你当前阅读的小节与实验参数
                  </strong>
                  我会按苏格拉底式启发引导你剖析物理机制、检查公式边界，并在回答中标注可点击跳转的 <code className="num">§X.Y</code> 教材出处。
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-caption, #5b6968)' }}>
                    快捷提问：
                  </div>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuestion(q)}
                      style={{
                        textAlign: 'left',
                        padding: '9px 12px',
                        borderRadius: 6,
                        border: '1px solid var(--c-binding, #d9d1c2)',
                        background: 'var(--c-sheet, #fffcf7)',
                        color: 'var(--c-pine, #144d4f)',
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '92%',
                    padding: '10px 13px',
                    borderRadius: 8,
                    fontSize: 13.5,
                    lineHeight: 1.68,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    background:
                      m.role === 'user'
                        ? 'var(--c-pine, #144d4f)'
                        : 'var(--c-paper, #f7f4ec)',
                    color: m.role === 'user' ? '#fffcf7' : 'var(--c-ink, #1c2424)',
                    border:
                      m.role === 'user'
                        ? 'none'
                        : '1px solid var(--c-binding, #d9d1c2)',
                  }}
                >
                  {m.role === 'assistant'
                    ? renderWithCitations(m.text, (ch, sec) => {
                        onSelectChapter(ch, sec);
                      })
                    : m.text}
                </div>
              ))
            )}

            {loading && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  color: 'var(--c-caption, #5b6968)',
                  padding: '6px 2px',
                }}
              >
                <Loader2 size={14} className="animate-spin" />
                <span>正在结合当前章节物理模型组织启发回答…</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid color-mix(in srgb, var(--c-copper, #c4571c) 50%, transparent)',
                  background: 'color-mix(in srgb, var(--c-copper, #c4571c) 10%, var(--c-sheet, #fffcf7))',
                  color: 'var(--c-copper, #c4571c)',
                  fontSize: 12.8,
                  lineHeight: 1.55,
                }}
              >
                {errorMsg}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            style={{
              padding: '11px 14px',
              borderTop: '1px solid var(--c-binding, #d9d1c2)',
              background: 'var(--c-sheet, #fffcf7)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendQuestion(input);
                }
              }}
              placeholder="输入你的疑问（Enter 发送，Shift+Enter 换行）…"
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 6,
                border: '1px solid var(--c-binding, #d9d1c2)',
                background: 'var(--c-paper, #f7f4ec)',
                color: 'var(--c-ink, #1c2424)',
                fontSize: 13.5,
                lineHeight: 1.5,
                resize: 'none',
                fontFamily: 'var(--f-ui, sans-serif)',
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-caption, #5b6968)' }}>
                点击回答中的 §X.Y 可直接定位教材小节
              </span>
              <button
                type="submit"
                className="ibtn sm pri"
                disabled={loading || !input.trim()}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Send size={13} />
                <span>发送</span>
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  );
}
