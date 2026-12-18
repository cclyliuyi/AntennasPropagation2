import { useMemo } from 'react';
import { ArrowUpRight, Compass, Database } from 'lucide-react';
import {
  CH10_LANES,
  CH10_APPROX_LEDGER,
} from '../../data/ch10Data';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import {
  buildAdaptiveFreqGrid,
  specificGas,
  specificRain,
} from '../../kernel/propAtmo/index';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

interface Ch10KnowledgeGraphProps {
  onJumpToSection: (sectionId: string) => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
  onOpenProvenance: () => void;
}

export function Ch10KnowledgeGraph({
  onJumpToSection,
  onSelectChapter,
  onOpenProvenance,
}: Ch10KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[10];

  // Live kernel-computed "频率选择总图" (Gas + 25 mm/h rain + 50 mm/h rain + Service bands, 1–300 GHz)
  const masterSpectrum = useMemo(() => {
    const grid = buildAdaptiveFreqGrid(1, 300, 180);
    return grid.map((f) => ({
      f,
      gas: specificGas(f, 1013.25, 288.15, 7.5).total,
      rain25: specificRain(f, 25, 'H', 0),
      rain50: specificRain(f, 50, 'H', 0),
    }));
  }, []);

  const specW = 920;
  const specH = 260;
  const spL = 54;
  const spR = 18;
  const spT = 43;
  const spB = 38;
  const spX = (f: number) =>
    spL + (Math.log10(Math.max(1, f)) / Math.log10(300)) * (specW - spL - spR);
  const spY = (v: number) => {
    const lv = Math.log10(Math.max(1e-3, v));
    const frac = Math.max(0, Math.min(1, (lv - -3) / 5.2));
    return specH - spB - frac * (specH - spT - spB);
  };
  const makePath = (get: (p: (typeof masterSpectrum)[number]) => number) =>
    masterSpectrum
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${spX(p.f).toFixed(1)} ${spY(get(p)).toFixed(1)}`)
      .join(' ');

  const serviceBands = [
    { f1: 1, f2: 4, label: 'L/S 导航与移动', color: 'var(--c-ok)' },
    { f1: 4, f2: 8, label: 'C 微波/抗雨卫星', color: 'var(--c-beam)' },
    { f1: 10.7, f2: 18, label: 'Ku 广播与低轨', color: 'var(--c-geom)' },
    { f1: 27, f2: 40, label: 'Ka 高通量窗口', color: 'var(--c-phase)' },
    { f1: 57, f2: 64, label: '60 GHz 短距复用', color: 'var(--c-warn)' },
    { f1: 71, f2: 86, label: 'E 城域回传', color: 'var(--c-ok)' },
    { f1: 92, f2: 105, label: 'W 成像', color: 'var(--c-beam)' },
  ];

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    if (clean === '10.1') onJumpToSection('s10-1');
    else if (clean === '10.2') onJumpToSection('s10-2');
    else if (clean === '10.3') onJumpToSection('s10-3');
    else if (clean === '10.4') onJumpToSection('s10-4');
    else if (clean === '10.5') onJumpToSection('leo-pass');
    else if (clean === '10.6') onJumpToSection('rain-noise');
    else if (clean === '10.7' || clean === '10.W') onJumpToSection('s10-w');
    else if (clean === '10.8') onJumpToSection('s10-r');
    else onJumpToSection(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  return (
    <MathProse>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* 1. Three-Lane Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 12 }}>
          {[
            {
              lane: CH10_LANES[0],
              oneLiner: '从上下两支探头算出折射度梯度，再比较射线与地面的曲率。梯度很负时，还要检查发射角与发射高度。',
              formula: 'kₑ ≈ 1 / (1 + a · dN/dh · 10⁻⁶)',
              anchorNum: '约 −157 N/km 时相对曲率趋于零',
              target: 's10-1',
            },
            {
              lane: CH10_LANES[1],
              oneLiner: '选在气体吸收峰之间可以降低晴空损耗。下雨时还要按频率、极化和有效雨程重新计算。',
              formula: 'γ_R = k_R · R^{α_R}，A₀.₀₁ = γ_R · L_E',
              anchorNum: '10.3 的 12 GHz 算例中，A₀.₀₁ ≈ 9.49 dB',
              target: 's10-2',
            },
            {
              lane: CH10_LANES[2],
              oneLiner: '同一次过境要看最低工作仰角。判断一年的雨致中断还要看载波衰减和噪声温升的共同影响。',
              formula: 'M_雨 = A_p + 10 lg[(T_晴 + ΔT)/T_晴]',
              anchorNum: '晴空 120 K、雨层 275 K，3 dB 雨衰使载噪比下降 6.31 dB',
              target: 'rain-noise',
            },
          ].map((item) => (
            <div
              key={item.lane.id}
              style={{
                background: 'var(--c-paper)',
                border: '1px solid var(--c-rule)',
                borderTop: `2.5px solid ${item.lane.color}`,
                borderRadius: 10,
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 14, color: item.lane.color }}>主线 · {item.lane.label}</strong>
                  <button type="button" className="ibtn sm" onClick={() => onJumpToSection(item.target)}>
                    回看 <ArrowUpRight size={11} />
                  </button>
                </div>
                <p style={{ margin: '8px 0 8px', fontSize: 13.5, lineHeight: '22px', color: 'var(--c-ink)' }}>
                  {item.oneLiner}
                </p>
                <div
                  className="num"
                  style={{
                    fontSize: 12,
                    padding: '6px 8px',
                    borderRadius: 5,
                    background: 'var(--c-sunk)',
                    color: 'var(--c-ink)',
                  }}
                >
                  {item.formula}
                </div>
              </div>
              <div className="num" style={{ fontSize: 12, fontWeight: 600, color: item.lane.color }}>
                {item.anchorNum}
              </div>
            </div>
          ))}
        </div>

        {/* 2. Live Kernel-Bound Master Frequency Selection Chart */}
        <div className="sandbox">
          <div className="sb-h">
            <div className="sb-title">
              <span className="tag">总图</span>
              <span>频率选择总图 · 比较晴空气体吸收与两种雨强的比衰减</span>
            </div>
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          </div>
          <div role="region" tabIndex={0} aria-label="频率选择总图，可横向滚动" style={{ overflowX: 'auto', padding: '10px 14px', background: 'var(--c-paper)' }}>
            <svg role="img" aria-label="1 至 300 GHz 的气体和雨水比衰减，纵轴为分贝每千米，横纵轴均为对数刻度" viewBox={`0 0 ${specW} ${specH}`} style={{ width: '100%', minWidth: 800, height: 'auto', display: 'block' }}>
              <text x={spL} y={spT - 24} fontSize="11" fill="var(--c-ink2)">比衰减 (dB/km)</text>
              {serviceBands.map((b, i) => (
                <g key={b.label}>
                  <rect
                    x={spX(b.f1)}
                    y={spT}
                    width={Math.max(8, spX(b.f2) - spX(b.f1))}
                    height={specH - spT - spB}
                    fill={b.color}
                    fillOpacity="0.09"
                  />
                  <text
                    x={(spX(b.f1) + spX(b.f2)) / 2}
                    y={spT - (i % 2 === 1 ? 24 : 8)}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="var(--c-ink2)"
                    fontWeight="600"
                  >
                    {b.label}
                  </text>
                </g>
              ))}
              {[0.001, 0.01, 0.1, 1, 10, 100].map((v) => (
                <g key={v}>
                  <line x1={spL} y1={spY(v)} x2={specW - spR} y2={spY(v)} stroke="var(--c-rule)" strokeWidth="1" />
                  <text x={spL - 6} y={spY(v) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
                    {v}
                  </text>
                </g>
              ))}
              {[1, 2, 6, 12, 22, 35, 60, 80, 118.75, 183.3, 300].map((f) => (
                <g key={f}>
                  <line x1={spX(f)} y1={spT} x2={spX(f)} y2={specH - spB} stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
                  <text x={spX(f)} y={specH - spB + 14} textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" className="num">
                    {f}
                  </text>
                </g>
              ))}
              <path d={makePath((p) => p.gas)} fill="none" stroke="var(--c-amp)" strokeWidth="2.4" />
              <path d={makePath((p) => p.rain25)} fill="none" stroke="var(--c-beam)" strokeWidth="1.7" strokeDasharray="5 3" />
              <path d={makePath((p) => p.rain50)} fill="none" stroke="var(--c-phase)" strokeWidth="2" strokeDasharray="6 3" />
              <text x={(spL + specW - spR) / 2} y={specH - 6} textAnchor="middle" fontSize="10.5" fill="var(--c-ink2)">
                频率 f (GHz) · 实线为晴空气体吸收，短虚线为 25 mm/h 雨衰，长虚线为 50 mm/h 雨衰（水平传播、水平极化）
              </text>
            </svg>
          </div>
        </div>

        {/* 2.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={10}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 3. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={10}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 4. Approximation Ledger A1–A7 */}
        <div className="card" style={{ margin: 0 }}>
          <div className="card-h">
            <span className="tag">A1–A7</span>
            <span>本章近似条件汇总（逐项标明略去项、适用条件与核验方式）</span>
          </div>
          <div className="card-b" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--c-rule)', textAlign: 'left', color: 'var(--c-ink3)' }}>
                  <th style={{ padding: '6px 8px' }}>ID</th>
                  <th style={{ padding: '6px 8px' }}>出处</th>
                  <th style={{ padding: '6px 8px' }}>丢掉了什么</th>
                  <th style={{ padding: '6px 8px' }}>成立条件</th>
                  <th style={{ padding: '6px 8px' }}>误差可视化 / 核验</th>
                </tr>
              </thead>
              <tbody>
                {CH10_APPROX_LEDGER.map((row) => (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                    <td style={{ padding: '7px 8px', fontWeight: 700, color: 'var(--c-approx)' }}>{row.id}</td>
                    <td style={{ padding: '7px 8px' }} className="num">{row.source}</td>
                    <td style={{ padding: '7px 8px' }}>{row.drop}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.condition}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.meter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={10}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 6. Chapter 11 Teaser + 12-Chapter Book Map */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 10,
            background: 'var(--c-sunk)',
            border: '1px solid var(--c-rule2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--c-phase)', fontWeight: 600 }}>
              <Compass size={14} /> 下一章预告 · 第 11 章 电离层与空间传播
            </div>
            <p style={{ margin: '6px 0 0', fontFamily: 'var(--f-body)', fontSize: 16, lineHeight: '26px', color: 'var(--c-ink)' }}>
              越往高处，空气越稀薄。为什么有些短波仍会折回地面，穿过去的卫星导航信号却会迟到？下一章把探头从气压和水汽换到自由电子密度。
            </p>
          </div>
          <button type="button" className="ibtn" onClick={() => onSelectChapter(11)}>
            进入第 11 章 <ArrowUpRight size={14} />
          </button>
        </div>

        <BookChapterMap currentChapter={10} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
