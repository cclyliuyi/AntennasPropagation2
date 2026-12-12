import { useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import {
  ANTENNA_VOLUME_EDGES,
  ANTENNA_VOLUME_NODES,
} from '../../data/ch08Data.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

interface Ch08KnowledgeGraphProps {
  onJumpSection?: (sectionId: string) => void;
  onSelectChapter?: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Ch08KnowledgeGraph({ onJumpSection, onSelectChapter }: Ch08KnowledgeGraphProps) {
  const [graphView, setGraphView] = useState<'chapter' | 'volume'>('chapter');
  const [selectedVolNode, setSelectedVolNode] = useState<string>('v8.meas');

  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[8];
  const volNodeMap = Object.fromEntries(ANTENNA_VOLUME_NODES.map((n) => [n.id, n]));
  const activeVolObj =
    volNodeMap[selectedVolNode] ?? ANTENNA_VOLUME_NODES[ANTENNA_VOLUME_NODES.length - 1];

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpSection?.(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  const viewSwitcher = (
    <div className="ukg-seg" role="tablist" aria-label="切换图谱范围">
      <button
        type="button"
        role="tab"
        aria-selected={graphView === 'chapter'}
        className={`ukg-seg-btn ${graphView === 'chapter' ? 'is-active' : ''}`}
        onClick={() => setGraphView('chapter')}
      >
        本章三主线
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={graphView === 'volume'}
        className={`ukg-seg-btn ${graphView === 'volume' ? 'is-active' : ''}`}
        onClick={() => setGraphView('volume')}
      >
        天线篇总图 (1–8 章)
      </button>
    </div>
  );

  return (
    <MathProse>
      <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <ChapterMethodologyBridge
          chapter={8}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />
        {graphView === 'chapter' ? (
          <UnifiedKnowledgeGraph
            chapter={8}
            title={bundle.kgTitle}
            subtitle={bundle.kgSubtitle}
            lanes={bundle.lanes}
            nodes={bundle.nodes}
            edges={bundle.edges}
            defaultSelectedId={bundle.defaultSelectedId}
            onSelectChapter={onSelectChapter}
            onNavigateSection={handleNavigateSection}
            extraHeaderSlot={viewSwitcher}
          />
        ) : (
          <section className="ukg-shell" aria-label="天线篇总图（第 1–8 章）">
            <div className="ukg-head">
              <div>
                <p className="ukg-eyebrow">第 1–8 章 · 上篇收官总图</p>
                <h3 className="ukg-title">天线篇跨章知识脉络（第 1–8 章）</h3>
                <p className="ukg-subtitle">
                  点击任意章节节点查看其与相邻章节的承前启后关系，并可直达对应章节正文。
                </p>
              </div>
              <div className="ukg-controls">{viewSwitcher}</div>
            </div>

            <div className="ukg-svg-frame">
              <svg
                viewBox="0 0 1216 245"
                className="ukg-svg"
                style={{ minWidth: 820 }}
              >
                <defs>
                  <marker
                    id="vol-arrow"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--c-ink3)" />
                  </marker>
                </defs>

                {ANTENNA_VOLUME_EDGES.map((e, idx) => {
                  const a = volNodeMap[e.from];
                  const b = volNodeMap[e.to];
                  if (!a || !b) return null;
                  const ax = (a.x - 75) * 1.48 + 98;
                  const bx = (b.x - 75) * 1.48 + 98;
                  const mx = (ax + bx) / 2;
                  const my = (a.y + b.y) / 2 - 8;
                  const isHi = e.from === selectedVolNode || e.to === selectedVolNode;
                  return (
                    <g key={idx}>
                      <line
                        x1={ax}
                        y1={a.y}
                        x2={bx}
                        y2={b.y}
                        stroke={isHi ? 'var(--c-beam)' : 'var(--c-rule2)'}
                        strokeWidth={isHi ? 2 : 1.15}
                        markerEnd="url(#vol-arrow)"
                      />
                      {e.label && isHi && (
                        <text
                          x={mx}
                          y={my}
                          textAnchor="middle"
                          fontSize="11"
                          fill="var(--c-beam)"
                          fontWeight="600"
                          fontFamily="var(--f-ui)"
                        >
                          {e.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {ANTENNA_VOLUME_NODES.map((n) => {
                  const isSel = n.id === selectedVolNode;
                  const isCh8 = n.ch === 8;
                  const clickable = !!n.clickableCh;
                  const nx = (n.x - 75) * 1.48 + 98;
                  return (
                    <g
                      key={n.id}
                      transform={`translate(${nx}, ${n.y})`}
                      className="ukg-node-group"
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedVolNode(n.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedVolNode(n.id);
                        }
                      }}
                    >
                      <rect
                        x="-86"
                        y="-20"
                        width="172"
                        height="40"
                        rx="6"
                        fill={
                          isSel
                            ? 'var(--c-panel)'
                            : isCh8
                              ? 'var(--c-sunk)'
                              : 'var(--c-panel)'
                        }
                        stroke={isSel ? 'var(--c-beam)' : clickable ? 'var(--c-ink2)' : 'var(--c-rule2)'}
                        strokeWidth={isSel ? 2.1 : 1.2}
                        strokeDasharray={clickable ? undefined : '3 2'}
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSel || isCh8 ? 600 : 500}
                        fill="var(--c-ink)"
                        fontFamily="var(--f-ui)"
                      >
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="ukg-inspector" style={{ gridTemplateColumns: '1fr auto', alignItems: 'center' }}>
              <div>
                <p className="ukg-insp-kicker">当前选中 · 第 {activeVolObj.ch} 章</p>
                <h4 className="ukg-insp-name">{activeVolObj.label}</h4>
              </div>
              {activeVolObj.clickableCh && onSelectChapter && (
                <button
                  type="button"
                  className="ukg-jump-btn"
                  onClick={() => onSelectChapter(activeVolObj.clickableCh!)}
                >
                  前往第 {activeVolObj.clickableCh} 章 →
                </button>
              )}
            </div>
          </section>
        )}

        {/* Unified Review Cards */}
        <UnifiedReviewCards
          chapter={8}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* Chapter 9 Forward Bridge (Antenna Volume Finale -> Propagation Volume) */}
        <div
          style={{
            padding: '18px 22px',
            borderRadius: 10,
            border: '1px solid var(--c-rule2)',
            background: 'var(--c-sunk)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                fontWeight: 600,
                color: 'var(--c-beam)',
                marginBottom: 4,
              }}
            >
              <Compass size={14} />
              上篇（天线篇）总结 → 下篇（电波传播篇）开篇（第 9 章）
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 600, color: 'var(--c-ink)' }}>
              至此，上篇主要在自由空间假设下讨论天线的辐射与接收特性。下篇将引入真实地球表面、对流层、电离层及城市复杂传播环境。
            </div>
            <p style={{ fontSize: 13, lineHeight: '21px', color: 'var(--c-ink2)', margin: '6px 0 0' }}>
              第 8 章给出的 MIMO 信道矩阵 <strong style={{ fontStyle: 'italic' }}>H</strong>、瑞利/莱斯衰落与端到端链路预算，正是下篇（第 9–12 章）地面反射、绕射、电离层与移动多径传播的接口。
            </p>
          </div>
          {onSelectChapter && (
            <button type="button" className="ibtn primary" onClick={() => onSelectChapter(9)}>
              启程下篇 · 第 9 章 <ArrowRight size={14} />
            </button>
          )}
        </div>

        <BookChapterMap currentChapter={8} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
