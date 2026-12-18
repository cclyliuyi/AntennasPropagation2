import { snapshotNote, waterfallValues, signed } from './capstone.ts';
import { StreetChoice } from '../../chapters/ch12/StreetLessons.tsx';
import { ChapterExperiment } from '../lesson/discovery/Discovery.tsx';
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
  const {fading:fadingTotalDb, ground, atmo, snrFinal} = waterfallValues(waterfallSlots);

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    const special: Record<string,string> = {'12.6':'ris-lab','12.7':'end-to-end','12.8':'s12-r','12.W':'s12-w','12.R':'s12-r'};
    onJumpTo?.(special[clean] ?? (clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`));
  };

  return (
    <MathProse>
      <section id="s12-r" className="sec-block" style={{ marginTop: 44 }}>
        <ChapterExperiment id="12.8" />
        <div className="st12-copy">
          <p>
            三个现场都只收到理想直达功率的 0.25%，场幅只剩 5%。在这些单一原因的算例中，找对原因就能恢复到 100%。如果现场同时有两个问题呢？
          </p>
          <StreetChoice ask="第四个现场原来也只有 0.25%。只把极化对准，功率恢复到理想值的 1%。能下什么结论？" options={[
            ['极化可以排除', '对准后功率变为原来的四倍。保持位置和主瓣方向不动，转回原极化，检查能否复现这 6 dB 的差别。'],
            ['主瓣方向一定错了', '仍缺约 20 dB 只说明还有损耗。用“对准主瓣”和“移走反射面”分别复测，才能把方向偏差与多径相消分开。'],
            ['极化解释了约 6 dB，还要继续查', '原来约为 −26 dB，对准后为 −20 dB。保留这次对准，下一步单独改变一个条件，再比较剩余损耗。'],
          ]}/>
          <p>
            回到自己的预算。第一、二章从电流求到场，第三章把场换成接收功率。第四至八章帮你核对两端天线的增益、方向和极化。剩下的损耗，沿第九至十二章的传播路径逐段查。地面街道不穿过电离层，换成低轨卫星接入，哪些条件需要重查？
          </p>
        </div>

        {/* 1. Centered Full-Lit 3-Slot Waterfall Recap */}
        <div className="card" style={{ padding: '16px 18px', marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ok)', fontWeight: 700 }}>
                全书链路预算瀑布图 · {waterfallSlots.snapshot.origin === 'S8' ? 'S8 预算快照' : '默认预算'}
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: '1.02rem' }}>
                当前预算的信噪比为 {snrFinal.toFixed(2)} dB，哪些损耗能靠转动天线改变？
              </h3>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onJumpTo?.('sandbox-S8')}>
              回到 S8 端到端设计台
            </button>
          </div>

          <p>{snapshotNote(waterfallSlots)}</p>
          <p>送到工坊或修改工坊参数都不会更新这张图。要复核同一方案，请回到 S8，核对参数后点“同步全书瀑布图”。</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-geom)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ① · 地面传播与遮挡</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                {waterfallSlots.groundSlot.lit ? signed(-ground)+' dB' : '未计入'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>{waterfallSlots.groundSlot.label}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-phase)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ② · 大气衰减与极化失配</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                {waterfallSlots.atmoSlot.lit || waterfallSlots.ionoSlot?.lit ? signed(-atmo)+' dB' : '未计入'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>{waterfallSlots.atmoSlot.label}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 8, borderTop: '2.5px solid var(--c-beam)', border: '1px solid var(--c-rule)', background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>槽位 ③ · 阴影余量 + 多径衰落/分集余量（第 12 章）</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', margin: '3px 0' }}>
                {fadingTotalDb > 0 ? `−${fadingTotalDb.toFixed(2)} dB` : '本次未扣减'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)' }}>
                {[waterfallSlots.fadingShadow, waterfallSlots.fadingSmall].filter(item => item.lit)
                  .map(item => item.label + ' ' + item.lossDb.toFixed(2) + ' dB').join(' + ') || '可从 S1、S2、S6 单独写入余量。'}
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
        <div className="last12-review">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', fontWeight: 700, marginBottom: 6 }}>
            <Compass size={15} /> 再听一次那台收音机
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.75, color: 'var(--c-ink)' }}>
            还记得书前那台收音机吗？站在墙边听不清时，你会先转动天线，还是先向旁边挪一步？先想好要检验的猜测，再做一次只改一项的复测。
          </p>
          <StreetChoice
            ask="你猜墙边有一个多径相消的低谷。周围人车暂时不动，怎样复测最有说服力？"
            options={[
              ['留在原地转动天线', '转动会同时改变方向图和极化。即使声音恢复，也还分不清是哪一路波变强了。先固定天线姿态。'],
              ['同姿态平移一小段，再原路返回', '可以。保持频道和姿态，逐点记下读数。去程和回程的低谷若落在同一位置，支持空间相消的猜测。再改变来波条件，检查低谷会不会挪动。'],
              ['原地收窄接收带宽', '收窄带宽可能降低噪声，也可能改变通过的信号频谱。这能检查接收条件，却没有检验低谷是否固定在墙边。'],
            ]}
          />
          <p>
            如果回到墙边，原来的低谷不见了，记下时间、姿态和周围变化。可能有车开走了，也可能原先的猜测需要修改。<strong>下一次测量，先写下你预计会看到什么，再写下什么结果会让你改判。</strong>
          </p>
        </div>

        <BookChapterMap currentChapter={12} onSelectChapter={onSelectChapter} />
      </section>
    </MathProse>
  );
}
