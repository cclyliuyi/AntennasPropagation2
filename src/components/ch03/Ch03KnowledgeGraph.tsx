import { resolveSectionDomIds } from '../../utils/sectionAnchorResolver.ts';
import { Printer } from 'lucide-react';
import { CH03_DATASHEET_ROWS } from '../../data/ch03Data.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { Formula } from '../Formula.tsx';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';

export type AllActiveChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface Ch03KnowledgeGraphProps {
  onJumpSection: (id: string) => void;
  onSelectChapter?: (ch: AllActiveChapterId) => void;
}

export function Ch03KnowledgeGraph({ onJumpSection, onSelectChapter }: Ch03KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[3];

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpSection(resolveSectionDomIds(3, clean)[0]);
  };

  return (
    <MathProse>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
        {/* 1. Full Datasheet — All 6 rows lit up */}
        <div className="card">
          <div className="card-h">
            <span className="tag">示例规格书</span>
            <span>选择任意一行，回到对应的测量与计算</span>
          </div>
          <div className="card-b" style={{ display: 'grid', gap: 6 }}>
            {[...CH03_DATASHEET_ROWS].sort((a, b) => a.sectionNum.localeCompare(b.sectionNum)).map((row) => (
              <button
                key={row.id} className="m3-spec"
                type="button"
                onClick={() => onJumpSection(row.sectionId)}
                style={{
                  textAlign: 'left',
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--c-line)',
                  background: 'var(--c-paper)',
                  gap: 10,
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--c-beam)' }}>
                  {row.sectionNum} · {row.param}
                </span>
                <span className="num" style={{ fontSize: 12, color: 'var(--c-ink)' }}>
                  {row.value}
                </span>
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>{row.meaning}</span>
                <span style={{ fontSize: 11.5, color: 'var(--c-beam)', fontWeight: 600 }}>回看 →</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. Opening 3-question recap */}
        <div className="card">
          <div className="card-h">
            <span className="tag">三次换算</span>
            <span>现在回头看 240 亿公里外的 23 瓦，那三道问题已经全部有解</span>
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
                q: '① 能量被送往哪些方向？有多集中？',
                a: '两条切面可以帮助读图。要精确求方向性系数，还需要对整个球面积分。仅在窄主瓣、低副瓣等条件下，用两条波束宽度作近似估算。',
                tex: String.raw`D=\frac{4\pi}{\T{om}{\Omega_A}}\approx\frac{41\,253}{\theta_1^{\circ}\theta_2^{\circ}}`,
                sec: 's3-1',
              },
              {
                q: '② 从端口到空间，一路丢了多少？',
                a: '反射减少天线接受的功率，发热减少辐射的功率。极化失配发生在来波与接收天线的耦合过程中。',
                tex: String.raw`G_{\mathrm{re}}=\T{er}{(1-|\Gamma|^2)}\,\T{ecd}{e_{cd}}\,D,\quad \mathrm{PLF}=|\hat{\boldsymbol\rho}_a^*\!\cdot\hat{\boldsymbol\rho}_w|^2`,
                sec: 's3-3',
              },
              {
                q: '③ 另一端能收到多少？够不够用？',
                a: '把接收点的能流密度乘有效面积和极化因子，就知道有多少可用功率。再与同一参考面的带内噪声比较。',
                tex: String.raw`P_r=S A_e\,\mathrm{PLF},\quad \mathrm{SNR}=\frac{P_r}{kT_{\mathrm{sys}}B}`,
                sec: 's3-6',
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

        {/* 3. Printable One-Page Conversion Cheat Sheet */}
        <div className="card" id="ch03-cheatsheet">
          <div className="card-h">
            <span className="tag">一页纸换算表</span>
            <span>第 3 章核心参数换算总表（可打印归档）</span>
            <span style={{ flex: 1 }} />
            <button type="button" className="ibtn sm" onClick={() => window.print()}>
              <Printer size={13} /> 打印 / 另存 PDF
            </button>
          </div>
          <div
            className="card-b"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 10,
            }}
          >
            {[
              {
                title: '方向性 ↔ 波束立体角',
                tex: String.raw`D=\frac{4\pi}{\Omega_A},\quad G=e_{cd}D,\quad G_{\mathrm{dBi}}=G_{\mathrm{dBd}}+2.15`,
              },
              {
                title: '增益 ↔ 有效口径',
                tex: String.raw`A_e=\frac{\lambda^2}{4\pi}G,\quad G=\eta_{ap}\Big(\frac{\pi D_a}{\lambda}\Big)^2`,
              },
              {
                title: '从反射系数到驻波比与损耗',
                tex: String.raw`\mathrm{VSWR}=\frac{1+|\Gamma|}{1-|\Gamma|},\quad \mathrm{RL}=-20\log_{10}|\Gamma|,\quad L_m=-10\log_{10}(1-|\Gamma|^2)`,
              },
              {
                title: '轴比取线性值 · 椭圆与同旋理想圆的耦合',
                tex: String.raw`\begin{gathered}\mathrm{XPD}=20\log_{10}\frac{\mathrm{AR}+1}{\mathrm{AR}-1}\\\mathrm{PLF}_{\text{椭圆对圆}}=\frac12+\frac{\mathrm{AR}}{\mathrm{AR}^2+1}\end{gathered}`,
              },
              {
                title: '弗里斯 dB / 口径双形式',
                tex: String.raw`\mathrm{FSPL}=32.45+20\log_{10}f_{\mathrm{MHz}}+20\log_{10}d_{\mathrm{km}},\quad \frac{P_r}{P_t}=\frac{A_{et}A_{er}}{\lambda^2 d^2}`,
              },
              {
                title: '系统噪声与信噪比',
                tex: String.raw`N=k_{\rm B}T_{\rm sys}B,\quad \mathrm{SNR}=P_r/N`,
              },
            ].map((item) => (
              <div
                key={item.title}
                style={{ padding: '10px 12px', borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 4 }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-beam)' }}>{item.title}</div>
                <div style={{ overflowX: 'auto' }}>
                  <Formula tex={item.tex} display />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={3}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 4. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={3}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 5. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={3}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 6. 12-Chapter Book Map */}
        <BookChapterMap currentChapter={3} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
