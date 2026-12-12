import { useEffect, useMemo, useState } from 'react';
import {
  computeReviewStats,
  filterReviewCards,
  loadMasteredIds,
  saveMasteredIds,
  type ReviewFilterMode,
  type UnifiedReviewCard,
} from '../utils/reviewCardProgress.ts';
import { sectionToAnchorId } from '../utils/knowledgeGraphLayout.ts';
import { RichText } from './RichText.tsx';
import { ensureUnifiedReviewStyles } from './UnifiedKnowledgeGraph.tsx';

export interface UnifiedReviewCardsProps {
  chapter: number;
  title?: string;
  subtitle?: string;
  cards: UnifiedReviewCard[];
  onNavigateSection?: (section: string, sectionId?: string) => void;
}

export function UnifiedReviewCards({
  chapter,
  title = '复习卡片',
  subtitle = '先合上书独立作答，再点击卡片核对要点并标记掌握状态，进度自动保存在本地。',
  cards,
  onNavigateSection,
}: UnifiedReviewCardsProps) {
  const [mastered, setMastered] = useState<Set<string>>(() =>
    loadMasteredIds(chapter)
  );
  const [flipped, setFlipped] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<ReviewFilterMode>('all');

  useEffect(() => {
    ensureUnifiedReviewStyles(typeof document !== 'undefined' ? document : null);
  }, []);

  useEffect(() => {
    setMastered(loadMasteredIds(chapter));
    setFlipped(new Set());
    setFilter('all');
  }, [chapter]);

  const stats = useMemo(
    () => computeReviewStats(cards, mastered),
    [cards, mastered]
  );

  const visibleCards = useMemo(
    () => filterReviewCards(cards, mastered, filter),
    [cards, mastered, filter]
  );

  const allVisibleFlipped =
    visibleCards.length > 0 && visibleCards.every((c) => flipped.has(c.id));

  const toggleFlip = (id: string) => {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMastered = (id: string) => {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveMasteredIds(chapter, next);
      return next;
    });
  };

  const handleToggleAllVisible = () => {
    if (allVisibleFlipped) {
      setFlipped((prev) => {
        const next = new Set(prev);
        for (const c of visibleCards) next.delete(c.id);
        return next;
      });
    } else {
      setFlipped((prev) => {
        const next = new Set(prev);
        for (const c of visibleCards) next.add(c.id);
        return next;
      });
    }
  };

  const handleResetProgress = () => {
    const empty = new Set<string>();
    setMastered(empty);
    setFlipped(new Set());
    setFilter('all');
    saveMasteredIds(chapter, empty);
  };

  const handleJumpSection = (section: string, sectionId?: string) => {
    if (onNavigateSection) {
      onNavigateSection(section, sectionId);
      return;
    }
    const anchor = sectionId ?? sectionToAnchorId(section);
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      className="urc-shell"
      aria-label={`第 ${chapter} 章复习卡片`}
      data-unified-srs={`ch${String(chapter).padStart(2, '0')}`}
    >
      <div className="urc-head">
        <div>
          <p className="urc-eyebrow">第 {chapter} 章 · 复习卡片</p>
          <h3 className="urc-title">{title}</h3>
          <p className="urc-subtitle">
            <RichText text={subtitle} />
          </p>
        </div>

        <div className="urc-controls">
          <span className="urc-meta">
            已掌握 {stats.mastered} / {stats.total} 张（{stats.percent}%）
          </span>

          <div className="urc-seg" role="tablist" aria-label="按掌握状态筛选复习卡片">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`urc-seg-btn ${filter === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilter('all')}
            >
              全部 ({stats.total})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'unmastered'}
              className={`urc-seg-btn ${filter === 'unmastered' ? 'is-active' : ''}`}
              onClick={() => setFilter('unmastered')}
            >
              待巩固 ({stats.remaining})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'mastered'}
              className={`urc-seg-btn ${filter === 'mastered' ? 'is-active' : ''}`}
              onClick={() => setFilter('mastered')}
            >
              已掌握 ({stats.mastered})
            </button>
          </div>

          <button
            type="button"
            className="urc-util-btn"
            onClick={handleToggleAllVisible}
            disabled={visibleCards.length === 0}
          >
            {allVisibleFlipped ? '全部收起' : '全部翻开'}
          </button>

          {stats.mastered > 0 && (
            <button
              type="button"
              className="urc-util-btn"
              onClick={handleResetProgress}
            >
              重置进度
            </button>
          )}
        </div>
      </div>

      <div
        className="urc-progress-track"
        role="progressbar"
        aria-valuenow={stats.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`第 ${chapter} 章复习卡片掌握进度`}
      >
        <div className="urc-progress-fill" style={{ width: `${stats.percent}%` }} />
      </div>

      {visibleCards.length === 0 ? (
        <div className="urc-empty">
          {filter === 'unmastered'
            ? '本章所有复习卡片均已标记为掌握，可切换至“全部”随时复盘。'
            : '尚未标记已掌握的卡片，点击任意卡片右下角的“标记已掌握”即可记录进度。'}
        </div>
      ) : (
        <div className="urc-grid">
          {visibleCards.map((card) => {
            const globalIdx = cards.findIndex((c) => c.id === card.id) + 1;
            const isFlipped = flipped.has(card.id);
            const isMastered = mastered.has(card.id);
            const numLabel = `${String(globalIdx).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;

            return (
              <article
                key={card.id}
                className={`urc-card ${isMastered ? 'is-mastered' : ''}`}
              >
                <div className="urc-card-top">
                  <div className="urc-card-meta">
                    <span className="urc-card-index">{numLabel}</span>
                    {card.topic && (
                      <span className="urc-card-topic">
                        · <RichText text={card.topic} />
                      </span>
                    )}
                  </div>
                  <span className={`urc-card-side ${isFlipped ? 'is-back' : ''}`}>
                    {isFlipped ? '参考答案' : '问题'}
                  </span>
                </div>

                <button
                  type="button"
                  className={`urc-card-body ${isFlipped ? 'is-flipped' : ''}`}
                  aria-expanded={isFlipped}
                  onClick={() => toggleFlip(card.id)}
                >
                  {isFlipped ? (
                    <div className="urc-answer-wrap">
                      <p className="urc-answer-question-recap">
                        <RichText text={card.front} />
                      </p>
                      <p className="urc-answer">
                        <RichText text={card.back} />
                      </p>
                    </div>
                  ) : (
                    <div className="urc-question-wrap">
                      {card.contrastPair && (
                        <p className="urc-contrast-line">
                          易混辨析：<RichText text={card.contrastPair[0]} /> 与{' '}
                          <RichText text={card.contrastPair[1]} />
                        </p>
                      )}
                      <p className="urc-question">
                        <RichText text={card.front} />
                      </p>
                    </div>
                  )}
                </button>

                <div className="urc-card-foot">
                  <div className="urc-foot-left">
                    <button
                      type="button"
                      className="urc-card-btn"
                      onClick={() => toggleFlip(card.id)}
                    >
                      {isFlipped ? '回到问题' : '查看答案'}
                    </button>
                    {card.section && (
                      <button
                        type="button"
                        className="urc-card-btn"
                        onClick={() =>
                          handleJumpSection(card.section!, card.sectionId)
                        }
                      >
                        回看 §{card.section}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`urc-master-btn ${isMastered ? 'is-mastered' : ''}`}
                    aria-pressed={isMastered}
                    onClick={() => toggleMastered(card.id)}
                  >
                    {isMastered ? '✓ 已掌握' : '标记已掌握'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
