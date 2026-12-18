import { questions } from './chapterQuestions.ts';
import { Bookmark, BookOpen, CheckCircle2 } from 'lucide-react';
import {
  getAdjacentChapters,
  getChapterMeta,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import { usePublication } from './PublicationContext.tsx';
import { MathProse } from '../components/RichText.tsx';
import { prefetchChapter } from '../utils/chapterPrefetch.ts';

interface ChapterFooterProps {
  currentChapter: ActiveChapter;
}

export function ChapterFooter({ currentChapter }: ChapterFooterProps) {
  const {
    onReturnToBook,
    onSelectChapter,
    bookmarks,
    completedChapters,
    onToggleBookmark,
    onToggleCompleted,
  } = usePublication();

  const meta = getChapterMeta(currentChapter);
  const { prev, next } = getAdjacentChapters(currentChapter);
  const isBookmarked = bookmarks.includes(currentChapter);
  const isCompleted = completedChapters.includes(currentChapter);

  return (
    <MathProse>
    <section className="pub-reader-footer" aria-label="教材章节前后翻页与阅读状态">
      <div className="pub-reader-footer-inner">
        <aside className="chapter-reflection">
          <div className="edition-kicker">
            {next ? `带着这个问题读第 ${next.id} 章` : '回到《写给读者》'}
          </div>
          <p>{questions[currentChapter][1]}</p>
        </aside>
        <div className="pub-reader-footer-status">
          <span>
            《天线与电波传播》 · {meta.volumeLabel} · 第 {meta.id} / 12 章
          </span>
          <div className="pub-reader-footer-actions">
            <button
              type="button"
              className={`ibtn sm ${isBookmarked ? 'on' : ''}`}
              onClick={() => onToggleBookmark(currentChapter)}
            >
              <Bookmark size={13} fill={isBookmarked ? 'currentColor' : 'none'} />
              {isBookmarked ? '已收藏本章' : '收藏本章'}
            </button>
            <button
              type="button"
              className={`ibtn sm ${isCompleted ? 'pri' : ''}`}
              onClick={() => onToggleCompleted(currentChapter)}
            >
              <CheckCircle2 size={13} />
              {isCompleted ? '本章已读完' : '标记本章已读'}
            </button>
          </div>
        </div>

        <div className="pub-reader-footer-grid">
          {prev ? (
            <button
              type="button"
              className="pub-turn-card prev"
              onPointerEnter={() => prefetchChapter(prev.id)}
              onFocus={() => prefetchChapter(prev.id)}
              onClick={() => onSelectChapter(prev.id)}
            >
              <span className="pub-turn-kicker">← 上一章 · {prev.volumeLabel}</span>
              <span className="pub-turn-title">
                第 {prev.id} 章 · {prev.title}
              </span>
              <span className="pub-turn-sub">{prev.subtitle}</span>
            </button>
          ) : (
            <button
              type="button"
              className="pub-turn-card prev"
              onClick={() => onReturnToBook('cover')}
            >
              <span className="pub-turn-kicker">← 书前扉页</span>
              <span className="pub-turn-title">返回封面与前言</span>
              <span className="pub-turn-sub">查看全书导读与编目说明</span>
            </button>
          )}

          <div className="pub-turn-center">
            <button
              type="button"
              className="ibtn"
              onClick={() => onReturnToBook('toc')}
            >
              <BookOpen size={14} />
              全书总目录
            </button>
          </div>

          {next ? (
            <button
              type="button"
              className="pub-turn-card next"
              onPointerEnter={() => prefetchChapter(next.id)}
              onFocus={() => prefetchChapter(next.id)}
              onClick={() => onSelectChapter(next.id)}
            >
              <span className="pub-turn-kicker">下一章 · {next.volumeLabel} →</span>
              <span className="pub-turn-title">
                第 {next.id} 章 · {next.title}
              </span>
              <span className="pub-turn-sub">{next.subtitle}</span>
            </button>
          ) : (
            <button
              type="button"
              className="pub-turn-card next"
              onClick={() => onReturnToBook('archive')}
            >
              <span className="pub-turn-kicker">全书结束 →</span>
              <span className="pub-turn-title">前往全书学习档案</span>
              <span className="pub-turn-sub">回顾 12 章学习记录与总目录</span>
            </button>
          )}
        </div>
      </div>
    </section>
    </MathProse>
  );
}
