import { ArrowUpRight, Bookmark, BookOpen, Check } from 'lucide-react';
import {
  BOOK_CHAPTERS,
  BOOK_VOLUMES,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import { usePublication } from './PublicationContext.tsx';
import { MathProse } from '../components/RichText.tsx';

interface BookChapterMapProps {
  currentChapter: ActiveChapter;
  onSelectChapter?: (ch: ActiveChapter) => void;
  title?: string;
  subtitle?: string;
}

/**
 * Shared 12-chapter textbook navigation map reused across all chapter knowledge graphs.
 * Backed directly by BOOK_CHAPTERS in bookCatalog.ts so titles, volume structure,
 * reading status, and cross-chapter links stay 100% synchronized across the entire book.
 */
export function BookChapterMap({
  currentChapter,
  onSelectChapter,
  title = '《天线与电波传播》全两篇十二章地图',
  subtitle = '全书 12 章交互教材已完整贯通 · 点击任意章直达',
}: BookChapterMapProps) {
  const pub = usePublication();

  const handleGo = (ch: ActiveChapter) => {
    if (ch === currentChapter) return;
    if (onSelectChapter) {
      onSelectChapter(ch);
    } else {
      pub.onSelectChapter(ch);
    }
  };

  return (
    <MathProse>
    <div className="pub-chapmap" aria-label="全书十二章导航地图">
      <div className="pub-chapmap-head">
        <div>
          <strong className="pub-chapmap-title">{title}</strong>
          <span className="pub-chapmap-sub">{subtitle}</span>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => pub.onReturnToBook('toc')}
        >
          <BookOpen size={13} />
          全书总目录
        </button>
      </div>

      <div className="pub-chapmap-volumes">
        {BOOK_VOLUMES.map((vol) => {
          const chapters = BOOK_CHAPTERS.filter((c) => c.volume === vol.id);
          return (
            <div key={vol.id} className="pub-chapmap-vol">
              <div className="pub-chapmap-vol-label">
                <span>{vol.roman}</span>
                <span>·</span>
                <span>{vol.title}</span>
                <span className="pub-chapmap-vol-range">{vol.rangeLabel}</span>
              </div>
              <div className="pub-chapmap-grid">
                {chapters.map((ch) => {
                  const isCurrent = ch.id === currentChapter;
                  const isDone = pub.completedChapters.includes(ch.id);
                  const isBookmarked = pub.bookmarks.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`pub-chapmap-card ${
                        isCurrent ? 'is-current' : ''
                      } ${isDone ? 'is-done' : ''}`}
                      onClick={() => handleGo(ch.id)}
                      aria-current={isCurrent ? 'page' : undefined}
                      title={
                        isCurrent
                          ? `当前正在阅读第 ${ch.id} 章 ${ch.title}`
                          : `跳转到第 ${ch.id} 章 ${ch.title}（${ch.subtitle}）`
                      }
                    >
                      <div className="pub-chapmap-card-top">
                        <span className="pub-chapmap-num num">第 {ch.numStr} 章</span>
                        <span className="pub-chapmap-status">
                          {isCurrent ? (
                            <span className="c-beam">本章</span>
                          ) : isDone ? (
                            <Check size={12} className="c-ok" aria-label="已读完" />
                          ) : isBookmarked ? (
                            <Bookmark
                              size={11}
                              fill="currentColor"
                              aria-label="已收藏"
                            />
                          ) : (
                            <ArrowUpRight size={12} aria-hidden="true" />
                          )}
                        </span>
                      </div>
                      <div className="pub-chapmap-name">{ch.title}</div>
                      <div className="pub-chapmap-desc">{ch.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </MathProse>
  );
}
