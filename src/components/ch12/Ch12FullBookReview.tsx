import { useState } from 'react';
import { Compass } from 'lucide-react';
import {
  CH12_APPROX_LEDGER,
  FULL_BOOK_QUESTIONS,
} from '../../data/ch12Data';
import {
  ALL_CHAPTER_REVIEW_BUNDLES,
  CH12_HIGHWAY_GROUPS,
} from '../../data/unifiedBookReviewData.ts';
import { type Ch12WaterfallSlots } from './Ch12WaterfallDrawer';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

export type SupportedChapter = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface Ch12FullBookReviewProps {
  waterfallSlots: Ch12WaterfallSlots;
  onSelectChapter: (ch: SupportedChapter) => void;
  onJumpTo?: (targetId: string) => void;
}

export function Ch12FullBookReview({
  waterfallSlots,
  onSelectChapter,
  onJumpTo,
}: Ch12FullBookReviewProps) {
  const [flippedQ, setFlippedQ] = useState<Record<number, boolean>>({});
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[12];
  const fadingTotalDb = waterfallSlots.fadingShadow.lossDb + waterfallSlots.fadingSmall.lossDb;

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpTo?.(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  return (
    <MathProse>
      <section id="s12-r" className="sec-block" style={{ marginTop: 44 }}>
        <div className="sec-eyebrow">
          <span className="sec-num">12.R</span>
          <span className="lane-pill" style={{ background: 'var(--c-ok)' }}>全书终章总回顾</span>
          <span style={{ color: 'var(--c-ink-3)', fontSize: '0.8rem' }}>
            满格瀑布图 · 十二章十二问 · 统一知识图谱与复习卡片
          </span>
        </div>
        <h2 className="sec-title">全书总结：从基本振子辐射到现代移动无线通信系统</h2>

        {/* 1. Centered Full-Lit 3-Slot Waterfall Recap */}
        <div className="card" style={{ padding: '16px 18px', marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ok)', fontWeight: 700 }}>
                全书链路预算瀑布图 · 三大传播槽位全部点亮
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: '1.02rem' }}>
                第 9、10、12 章共同填满了弗里斯公式之后的所有真实世界损耗
              </h3>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onJumpTo?.('sandbox-S8')}>
              回到 S8 端到端设计台
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-geom)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ① · 地面反射与地形遮挡（第 9 章）</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                −{waterfallSlots.groundSlot.lossDb.toFixed(2)} dB
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>{waterfallSlots.groundSlot.label}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-phase)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ② · 大气气体、降雨与电离层（第 10–11 章）</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                −{waterfallSlots.atmoSlot.lossDb.toFixed(2)} dB
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>{waterfallSlots.atmoSlot.label}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-beam)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ③ · 阴影余量 + 多径衰落/分集余量（第 12 章）</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                {fadingTotalDb > 0 ? `−${fadingTotalDb.toFixed(2)} dB` : '已在 S1/S2/S6/S8 就绪'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>
                {waterfallSlots.fadingShadow.lit || waterfallSlots.fadingSmall.lit
                  ? `${waterfallSlots.fadingShadow.label} + ${waterfallSlots.fadingSmall.label}`
                  : '从 S1 / S2 / S6 / S8 一键写入实时更新'}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Twelve Chapters, Twelve Opening Questions Flip Grid */}
        <div className="card" style={{ padding: '16px 18px', marginBottom: 18 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '1.02rem' }}>全书十二章核心之问（点击任意卡片翻转核对答案）</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {FULL_BOOK_QUESTIONS.map((q) => {
              const flipped = !!flippedQ[q.ch];
              return (
                <div
                  key={q.ch}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: `1px solid ${flipped ? 'var(--c-beam)' : 'var(--c-line)'}`,
                    background: flipped ? 'var(--c-surface)' : 'var(--c-surface-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setFlippedQ((p) => ({ ...p, [q.ch]: !p[q.ch] }))}
                    style={{
                      appearance: 'none',
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, width: '100%', fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--c-beam)', fontWeight: 700 }}>第 {q.ch} 章 · {q.title}</span>
                      <span style={{ color: 'var(--c-ink-3)', whiteSpace: 'nowrap', flexShrink: 0 }}>{flipped ? '答案' : '点击翻转'}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', lineHeight: 1.5, color: flipped ? 'var(--c-ink)' : 'var(--c-ink-2)', fontWeight: flipped ? 400 : 600 }}>
                      {flipped ? q.answer : q.question}
                    </div>
                  </button>
                  {q.availableCh && (
                    <button
                      type="button"
                      className="chip-btn"
                      style={{ alignSelf: 'flex-start', fontSize: '0.69rem' }}
                      onClick={() => onSelectChapter(q.availableCh!)}
                    >
                      跳转第 {q.availableCh} 章 →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2.5 Cross-Course Methodology & Transfer Studio */}
        <div style={{ marginBottom: 18 }}>
          <ChapterMethodologyBridge
            chapter={12}
            onSelectChapter={onSelectChapter}
            onNavigateSection={handleNavigateSection}
          />
        </div>

        {/* 3. Unified Knowledge Graph with 3 Full-Book Highways */}
        <UnifiedKnowledgeGraph
          chapter={12}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
          highlightGroups={CH12_HIGHWAY_GROUPS}
        />

        {/* 4. Approximation Ledger A1–A6 (Full-Width Clean Card) */}
        <div className="card" style={{ padding: '16px 18px', marginBottom: 18 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '0.98rem' }}>本章近似条件说明表（A1–A6）</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--c-line)', textAlign: 'left', color: 'var(--c-ink-3)' }}>
                  <th style={{ padding: '6px 8px' }}>编号</th>
                  <th style={{ padding: '6px 8px' }}>丢掉的因素</th>
                  <th style={{ padding: '6px 8px' }}>成立条件</th>
                  <th style={{ padding: '6px 8px' }}>仿真实验校验</th>
                </tr>
              </thead>
              <tbody>
                {CH12_APPROX_LEDGER.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid var(--c-line)' }}>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--c-approx)' }}>{a.id}</td>
                    <td style={{ padding: '7px 8px' }}>{a.dropped}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink-2)' }}>{a.condition}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink-3)' }}>{a.errorVis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Unified Review Cards (Full-Width Grid Matching Ch01-Ch11) */}
        <UnifiedReviewCards
          chapter={12}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 6. Closing Epilogue & Shared 12-Chapter Book Map */}
        <div className="card" style={{ padding: '18px 20px', background: 'var(--c-surface-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', fontWeight: 700, marginBottom: 6 }}>
            <Compass size={15} /> 全书终章结语
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.75, color: 'var(--c-ink)' }}>
            从第 1 章那根看不见的手机金属杆出发，我们走过了偶极子与阵列、口径与贴片、MIMO 与超表面，穿越了近地山谷、对流层雨幕与高空电离层，最终在这一章把城市街角里每一分贝的路径损耗、阴影余量与多径深谷装进了同一张可溯源的链路预算瀑布图。此刻你手中已经握有一套完整的工程语言：无论未来面对 6G 太赫兹、卫星直连还是全新的智能超表面，都可以从最底层的物理尺度与能量守恒出发，独立算清每一条无线链路的边界。
          </p>
        </div>

        <BookChapterMap currentChapter={12} onSelectChapter={onSelectChapter} />
      </section>
    </MathProse>
  );
}
