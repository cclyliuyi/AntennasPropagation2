import { Printer } from 'lucide-react';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { Formula } from '../Formula.tsx';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';

interface Ch02KnowledgeGraphProps {
  onJumpSection: (id: string) => void;
  onSelectChapter?: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Ch02KnowledgeGraph({ onJumpSection, onSelectChapter }: Ch02KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[2];

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpSection(clean.startsWith('s') ? clean : `s${clean.replace('.', '-').toLowerCase()}`);
  };

  return (
    <MathProse>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
        {/* 1. Opening 3-question recap */}
        <div className="card">
          <div className="card-h">
            <span className="tag">回到章首实验</span>
            <span>用同一个电流元检验三个结论</span>
          </div>
          <div
            className="card-b"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: 12,
            }}
          >
            {[
              {
                q: '① 探针在电流元正侧面会测到什么？',
                a: '取波长 1 m、长度 2 cm、峰值电流 1 A。先求滞后矢量位，再在源外求两次旋度。距中心 3 m 的正侧面，径向电场为零，横向电场和磁场的峰值约为 1.254 V/m 和 3.338 mA/m。',
                tex: '\\mathbf J \\to \\T{Avec}{\\mathbf A} \\to \\mathbf H = \\frac{1}{\\mu}\\nabla\\times\\mathbf A \\to \\mathbf E',
                sec: 's2-3',
              },
              {
                q: '② 能用侧面的读数直接乘球面积吗？',
                a: '侧面的平均功率密度约为 2.09 mW/m²，在各个方向中最大。按 sin²θ 加权后在球面上积分，得到 0.1578 W。把侧面读数当成球面平均值，会高估约 50%。',
                tex: 'P_{\\mathrm{rad}}=\\eta\\frac{\\pi}{3}\\left|\\frac{I\\ell}{\\lambda}\\right|^2,\\quad D=1.5',
                sec: 's2-4',
              },
              {
                q: '③ 距离 3 m 时，能只保留辐射项吗？',
                a: '轴线外，kr = 1 只表示极向电场的三项等幅。在 3 m 处，只保留辐射项的幅度偏差约 0.14%，但相量之差约为辐射项的 5.31%。能否省略取决于测量要求，有限口径还要核算路差。',
                tex: '\\frac{|E_\\theta-E_{\\theta,\\mathrm{rad}}|}{|E_{\\theta,\\mathrm{rad}}|}=\\sqrt{(kr)^{-2}+(kr)^{-4}}',
                sec: 's2-6',
              },
            ].map((item) => (
              <div
                key={item.q}
                style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 6 }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.q}</div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: '20px' }}>
                  {item.a}
                </p>
                <div style={{ padding: '4px 0', overflowX: 'auto' }}>
                  <Formula tex={item.tex} display />
                </div>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => onJumpSection(item.sec)}
                  style={{ justifySelf: 'start' }}
                >
                  回到对应小节 →
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Printable One-Page Cheat Sheet */}
        <div className="card" id="ch02-cheatsheet">
          <div className="card-h">
            <span className="tag">一页纸速查</span>
            <span>第 2 章核心公式总表（三项三色 · 可打印归档）</span>
            <span style={{ flex: 1 }} />
            <button type="button" className="ibtn sm" onClick={() => window.print()}>
              <Printer size={13} /> 打印 / 另存 PDF
            </button>
          </div>
          <div className="card-b" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--c-current)', marginBottom: 4 }}>
                  通用三步配方与远场捷径
                </div>
                <Formula
                  tex={String.raw`\mathbf A(\mathbf r)=\frac{\mu}{4\pi}\int\mathbf J\frac{e^{-jkR}}{R}dV',\quad \mathbf E_{\text{ff}}\approx -j\omega\mathbf A_\perp`}
                  display
                />
              </div>
              <div style={{ padding: 10, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--c-beam)', marginBottom: 4 }}>
                  功率 · 辐射电阻 · 方向性
                </div>
                <Formula
                  tex={String.raw`R_{r,\text{dip}}=789.0\Big(\frac{\ell}{\lambda}\Big)^2,\quad R_{r,\text{loop}}=31149\Big(\frac{S}{\lambda^2}\Big)^2N^2,\quad D=1.5`}
                  display
                />
              </div>
            </div>
            <div
              style={{
                padding: 10,
                borderRadius: 6,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-paper)',
                overflowX: 'auto',
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--c-efield)', marginBottom: 4 }}>
                赫兹偶极子三分量（三项三色：青绿 1/r · 紫虚 1/r² · 紫点 1/r³）
              </div>
              <Formula
                tex={String.raw`H_\varphi=\frac{jkI\ell\sin\theta}{4\pi r}\Big[\T{rad}{1}+\T{ind}{\frac{1}{jkr}}\Big]e^{-jkr},\quad E_r=\frac{\eta I\ell\cos\theta}{2\pi r^2}\Big[\T{ind}{1}+\T{qs}{\frac{1}{jkr}}\Big]e^{-jkr},\quad E_\theta=\frac{j\eta kI\ell\sin\theta}{4\pi r}\Big[\T{rad}{1}+\T{ind}{\frac{1}{jkr}}-\T{qs}{\frac{1}{(kr)^2}}\Big]e^{-jkr}`}
                display
              />
            </div>
          </div>
        </div>

        {/* 2.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={2}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 3. Unified Knowledge Graph */}
        <div id="ch02-kg">
          <UnifiedKnowledgeGraph
            chapter={2}
            title={bundle.kgTitle}
            subtitle={bundle.kgSubtitle}
            lanes={bundle.lanes}
            nodes={bundle.nodes}
            edges={bundle.edges}
            defaultSelectedId={bundle.defaultSelectedId}
            onSelectChapter={onSelectChapter}
            onNavigateSection={handleNavigateSection}
          />
        </div>

        {/* 4. Unified Review Cards */}
        <div id="ch02-srs">
          <UnifiedReviewCards
            chapter={2}
            cards={bundle.cards}
            onNavigateSection={handleNavigateSection}
          />
        </div>

        {/* 5. 12-Chapter Book Map */}
        <BookChapterMap currentChapter={2} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
