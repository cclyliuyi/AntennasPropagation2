import { Printer } from 'lucide-react';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';
import { wireSections } from '../../data/ch04Outline.ts';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';

export type AllActiveChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface Ch04KnowledgeGraphProps {
  onJumpSection: (id: string) => void;
  onSelectChapter?: (ch: AllActiveChapterId) => void;
}

const WIRE_FAMILY_TABLE = [
  { name: '半波对称振子', sectionId: 's4-1', D: '2.15 dBi', Zin: '73.1+j42.5 Ω (谐振 64 Ω)', BW: '7%–14%', pol: '线极化', size: 'L ≈ 0.48λ', solved: '最简谐振基准' },
  { name: 'λ/4 单极子', sectionId: 's4-2', D: '5.16 dBi (PEC)', Zin: '36.5+j21.3 Ω (谐振 32 Ω)', BW: '≈ 10%', pol: '垂直线极化', size: 'h ≈ 0.24λ + 地网', solved: '省去一半结构，靠镜像补全' },
  { name: '折合半波振子', sectionId: 's4-3', D: '2.15 dBi', Zin: '约 4 倍（谐振示例 256 Ω）', BW: '略宽于振子', pol: '线极化', size: 'L ≈ 0.48λ', solved: '端口阻抗 ×4（或 (1+c)²）' },
  { name: '八木-宇田天线', sectionId: 's4-4', D: '8.9–11.6 dBi', Zin: '31–38 Ω (常配折合)', BW: '5%–10% (窄带)', pol: '线极化', size: '臂长 0.5–1.4λ', solved: '单点馈电靠互耦换高定向增益' },
  { name: '一波长圆环', sectionId: 's4-5', D: '≈ 3.4 dBi', Zin: '≈ 100–120 Ω', BW: '≈ 10%', pol: '线极化', size: 'C = 1.0λ', solved: '辐射方向从侧向翻到轴向' },
  { name: '轴向模螺旋', sectionId: 's4-5', D: '11.6–16.6 dBi', Zin: '≈ 140 Ω', BW: '≈ 1.8:1 (宽带)', pol: 'RHCP / LHCP', size: 'C≈λ, NS≈2.3λ', solved: '合适尺寸与相位下近似圆极化' },
  { name: '对数周期阵 (LPDA)', sectionId: 's4-6', D: '7–10 dBi', Zin: '50–100 Ω (平坦)', BW: '3:1 ~ 10:1', pol: '线极化', size: '最长 L₁=λ_max/2', solved: '自相似活动区覆盖超宽频带' },
  { name: '电小天线 (ka < 1)', sectionId: 'chu-limit', D: '≈ 1.76 dBi', Zin: '低 R_r + 高容/感抗', BW: '受 Chu 极限严格制约', pol: '线极化为主', size: '2a_s < λ/π', solved: '极限小型化（带宽与效率互换）' },
];

export function Ch04KnowledgeGraph({ onJumpSection, onSelectChapter }: Ch04KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[4];

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpSection(wireSections.find(([num]) => num === clean)?.[3] ?? clean);
  };

  return (
    <MathProse>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
        {/* 1. Exportable Wire Antenna Family Comparison Table */}
        <div className="card" id="ch04-family-table">
          <div className="card-h">
            <span className="tag">线天线家族对比总表</span>
            <span>8 种核心结构的增益、阻抗、带宽与工程使命一览（点击行回看对应小节）</span>
            <span style={{ flex: 1 }} />
            <button type="button" className="ibtn sm" onClick={() => window.print()}>
              <Printer size={13} /> 打印 / 导出 PDF
            </button>
          </div>
          <div className="card-b" style={{ overflowX: 'auto' }}>
            <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
              <thead>
                <tr>
                  <th>天线结构</th>
                  <th>典型方向性 D</th>
                  <th>输入阻抗 Z_in</th>
                  <th>典型带宽</th>
                  <th>极化</th>
                  <th>关键尺寸</th>
                  <th>它解决的工程问题</th>
                </tr>
              </thead>
              <tbody>
                {WIRE_FAMILY_TABLE.map((row) => (
                  <tr
                    key={row.name}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onJumpSection(row.sectionId)}
                  >
                    <td>
                      <b style={{ color: 'var(--c-beam)' }}>{row.name}</b>
                    </td>
                    <td className="num">{row.D}</td>
                    <td className="num">{row.Zin}</td>
                    <td className="num">{row.BW}</td>
                    <td>{row.pol}</td>
                    <td className="num">{row.size}</td>
                    <td>{row.solved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 1.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={4}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 2. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={4}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 3. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={4}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 4. 12-Chapter Book Map */}
        <BookChapterMap currentChapter={4} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
