import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CH09_APPROX_LEDGER } from '../../data/ch09Data.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { LinkBudgetWaterfall, type GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

const reviewCards = ALL_CHAPTER_REVIEW_BUNDLES[9].cards.map(card =>
  card.section === 'surface-wave' ? { ...card, section: '9.6 地表面波', sectionId: 'surface-wave' } : card);

interface Ch09KnowledgeGraphProps {
  budgetSlot: GroundBudgetSlot;
  onJumpBudgetSource: (slot: GroundBudgetSlot) => void;
  onResetBudgetSlot: () => void;
  onJumpSection?: (sectionId: string) => void;
  onSelectChapter?: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Ch09KnowledgeGraph({
  budgetSlot,
  onJumpBudgetSource,
  onResetBudgetSlot,
  onJumpSection,
  onSelectChapter,
}: Ch09KnowledgeGraphProps) {
  const [showLedger, setShowLedger] = useState<boolean>(true);
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[9];

  const handleNavigateSection = (sec: string) => {
    if (sec.startsWith('9.6')) return onJumpSection?.('surface-wave');
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpSection?.(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  return (
    <MathProse>
      <div className="wide" id="ch09-r" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* 1. Three Core Takeaway Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
          <div className="ro" style={{ borderTop: '2px solid var(--c-beam)', padding: 16 }}>
            <div className="ro-k">视线主线 · 核心结论</div>
            <div className="ro-v num" style={{ fontSize: 18, color: 'var(--c-beam)', margin: '4px 0' }}>
              h_c ≥ 0.6 r₁
            </div>
            <div style={{ fontSize: 13, lineHeight: '21px', color: 'var(--c-ink2)' }}>
              理想薄刃刚触及视线，损耗约 6 dB。把地球凸起计入地形后，再按常用的六成第一菲涅耳半径检查净空。
            </div>
          </div>

          <div className="ro" style={{ borderTop: '2px solid var(--c-geom)', padding: 16 }}>
            <div className="ro-k">反射主线 · 核心结论</div>
            <div className="ro-v num" style={{ fontSize: 18, color: 'var(--c-geom)', margin: '4px 0' }}>
              d_bp = 4 h_t h_r / λ
            </div>
            <div style={{ fontSize: 13, lineHeight: '21px', color: 'var(--c-ink2)' }}>
              理想掠射下，随距离增大，两条路径长度趋近，两个场相互抵消。足够远时，损耗的局部斜率才逐渐接近 40 dB/十倍程。
            </div>
          </div>

          <div className="ro" style={{ borderTop: '2px solid var(--c-phase)', padding: 16 }}>
            <div className="ro-k">绕射主线 · 核心结论</div>
            <div className="ro-v num" style={{ fontSize: 18, color: 'var(--c-phase)', margin: '4px 0' }}>
              ν = 0 ⇒ 6.02 dB
            </div>
            <div style={{ fontSize: 13, lineHeight: '21px', color: 'var(--c-ink2)' }}>
              阴影区不是“黑洞”。科努螺线给出平滑衰减（ν=1 → 13.9 dB，ν=2 → 19.1 dB）；频率再低至中/长波，垂直极化可沿导电地表贴行传远。
            </div>
          </div>
        </div>

        {/* 2. "The Same Ruler r_1" Unifying Card + Embedded LinkBudgetWaterfall */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px,100%), 1fr))', gap: 16, alignItems: 'start' }}>
          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-h">
              <div className="sb-h-l">
                <span className="sb-tag">全章统一</span>
                <span className="sb-title">同一把尺子 r₁：在三节里三次现身</span>
              </div>
            </div>
            <div className="sb-b" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                {
                  sec: '§9.3 菲涅耳区余隙',
                  eq: 'h_c ≥ 0.6 r₁',
                  color: 'var(--c-beam)',
                  desc: '以半波长程差确定第一菲涅耳区边界。净空比例可帮助判断是否需要抬高天线。',
                },
                {
                  sec: '§9.4 双径断点距离',
                  eq: 'd_bp = 4 h_t h_r / λ',
                  color: 'var(--c-geom)',
                  desc: '程差约为半个波长时，反射翻转和传播滞后抵消。相对自由空间的增强接近最后一个峰值。',
                },
                {
                  sec: '§9.5 刃形绕射参数',
                  eq: 'ν = √2 · (h / r₁)',
                  color: 'var(--c-phase)',
                  desc: '障碍物高出视线多少个 r₁，直接决定了科努螺线上的积分起点 ν 与精确绕射损耗 J(ν)。',
                },
              ].map((item) => (
                <div
                  key={item.sec}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--c-rule)',
                    background: 'var(--c-paper)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: item.color }}>{item.sec}</span>
                    <span className="num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)' }}>{item.eq}</span>
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-h">
              <div className="sb-h-l">
                <span className="sb-tag">全书链路预算</span>
                <span className="sb-title">第 9 章点亮「地面 / 遮挡」槽位</span>
              </div>
            </div>
            <div className="sb-b" style={{ padding: 14 }}>
              <LinkBudgetWaterfall
                slot={budgetSlot}
                onJumpSource={onJumpBudgetSource}
                onResetSlot={onResetBudgetSlot}
              />
            </div>
          </div>
        </div>

        {/* 2.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={9}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 3. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={9}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 4. Approximation Ledger A1–A8 */}
        <div className="sb">
          <div className="sb-h">
            <div className="sb-h-l">
              <span className="sb-tag">近似条件汇总</span>
              <span className="sb-title">本章全部 8 处工程近似（A1–A8）与成立边界</span>
            </div>
            <div className="sb-h-r">
              <button type="button" className="ibtn sm" onClick={() => setShowLedger((v) => !v)}>
                {showLedger ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                {showLedger ? '收起汇总' : '展开汇总'}
              </button>
            </div>
          </div>
          {showLedger && (
            <div className="sb-b" style={{ padding: 14, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--c-rule2)', textAlign: 'left', color: 'var(--c-ink3)' }}>
                    <th style={{ padding: '6px 8px' }}>编号</th>
                    <th style={{ padding: '6px 8px' }}>出处</th>
                    <th style={{ padding: '6px 8px' }}>丢掉了什么</th>
                    <th style={{ padding: '6px 8px' }}>成立边界</th>
                    <th style={{ padding: '6px 8px' }}>仿真实验可视化校验</th>
                  </tr>
                </thead>
                <tbody>
                  {CH09_APPROX_LEDGER.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                      <td className="num" style={{ padding: '7px 8px', fontWeight: 600, color: 'var(--c-beam)' }}>{row.id}</td>
                      <td className="num" style={{ padding: '7px 8px', color: 'var(--c-ink3)' }}>{row.source}</td>
                      <td style={{ padding: '7px 8px' }}>{row.dropped}</td>
                      <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.condition}</td>
                      <td style={{ padding: '7px 8px', color: 'var(--c-ink3)' }}>{row.visual}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 5. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={9}
          cards={reviewCards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 6. Chapter 10 Bridge + Shared 12-Chapter Book Map */}
        <div className="sb">
          <div className="sb-h">
            <div className="sb-h-l">
              <span className="sb-tag">下一章预告</span>
              <span className="sb-title">▶ 第 10 章：对流层折射、波导与大气雨衰（点亮链路预算下一格）</span>
            </div>
          </div>
          <div className="sb-b" style={{ padding: 14 }}>
            <div style={{ fontSize: 13.5, lineHeight: '22px', color: 'var(--c-ink2)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span>
                在 W1 记下两座塔的高度和不利条件下的余隙。要让第十章读到这次试调，请先点“采用这次设计”。
                第十章将从温度、湿度和气压的垂直变化解释这个系数，再研究大气波导、气体吸收和降雨对链路的影响。
              </span>
              {onSelectChapter && (
                <button type="button" className="ibtn primary" onClick={() => onSelectChapter(10)}>
                  前往第 10 章 →
                </button>
              )}
            </div>
          </div>
        </div>

        <BookChapterMap currentChapter={9} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
