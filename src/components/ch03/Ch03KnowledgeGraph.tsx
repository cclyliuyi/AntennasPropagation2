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
    onJumpSection(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  return (
    <MathProse>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
        {/* 1. Full Datasheet — All 6 rows lit up */}
        <div className="card">
          <div className="card-h">
            <span className="tag">规格书全亮</span>
            <span>每一行你现在都能独立验算与追问</span>
          </div>
          <div className="card-b" style={{ display: 'grid', gap: 6 }}>
            {CH03_DATASHEET_ROWS.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onJumpSection(row.sectionId)}
                style={{
                  textAlign: 'left',
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--c-line)',
                  background: 'var(--c-paper)',
                  display: 'grid',
                  gridTemplateColumns:
                    'minmax(150px, 1fr) minmax(210px, 1.4fr) minmax(200px, 1.4fr) auto',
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
            <span className="tag">3.R 回收开篇三问</span>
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
                a: '用 E/H 切面与 dB 方向图读出 HPBW、SLL、F/B；用波束立体角 Ω_A 丈量集中度，D = 4π/Ω_A 只关乎形状。',
                tex: String.raw`D=\frac{4\pi}{\T{om}{\Omega_A}}\approx\frac{41\,253}{\theta_1^{\circ}\theta_2^{\circ}}`,
                sec: 's3-1',
              },
              {
                q: '② 从端口到空间，一路丢了多少？',
                a: '端口按 1−|Γ|² 扣失配，导体介质按 e_cd 扣热损，空中再按 PLF 扣极化失配；每笔损失可逐级定量核算对平。',
                tex: String.raw`G_{\mathrm{re}}=\T{er}{(1-|\Gamma|^2)}\,\T{ecd}{e_{cd}}\,D,\quad \mathrm{PLF}=|\hat{\boldsymbol\rho}_a^*\!\cdot\hat{\boldsymbol\rho}_w|^2`,
                sec: 's3-2',
              },
              {
                q: '③ 另一端能收到多少？够不够用？',
                a: '互易定理将有效面积与增益联系为 A_e = λ²G/(4π)，进而将弗里斯传输方程与系统噪声功率 N = kT_sys B 贯通，使 240 亿公里外的 −164 dBm 微弱信号仍可高出噪声底 20 dB。',
                tex: String.raw`P_r=P_t+G_t+G_r-\mathrm{FSPL},\quad \mathrm{SNR}=\frac{P_r}{kT_{\mathrm{sys}}B}`,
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
                title: '端口匹配四方言',
                tex: String.raw`\mathrm{VSWR}=\frac{1+|\Gamma|}{1-|\Gamma|},\quad \mathrm{RL}=-20\log_{10}|\Gamma|,\quad L_m=-10\log_{10}(1-|\Gamma|^2)`,
              },
              {
                title: '极化轴比 ↔ XPD 与 PLF',
                tex: String.raw`\mathrm{XPD}=20\log_{10}\frac{\mathrm{AR}+1}{\mathrm{AR}-1},\quad \mathrm{PLF}_{\text{椭圆对圆}}=\frac12+\frac{\mathrm{AR}}{\mathrm{AR}^2+1}`,
              },
              {
                title: '弗里斯 dB / 口径双形式',
                tex: String.raw`\mathrm{FSPL}=32.45+20\log_{10}f_{\mathrm{MHz}}+20\log_{10}d_{\mathrm{km}},\quad \frac{P_r}{P_t}=\frac{A_{et}A_{er}}{\lambda^2 d^2}`,
              },
              {
                title: '噪声与雷达距离方程',
                tex: String.raw`kT_0=-174\ \mathrm{dBm/Hz},\quad P_r=\frac{P_t G^2 \lambda^2 \sigma}{(4\pi)^3 R^4}`,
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
