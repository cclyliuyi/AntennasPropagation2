import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { Formula } from '../Formula.tsx';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

interface Ch07KnowledgeGraphProps {
  masteredSections: Record<string, boolean>;
  onJumpSection: (secNum: string) => void;
  onSwitchChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

const CHEATSHEET_MD = `# 第 7 章 · 缝隙天线与微带天线设计一页纸（Cheatsheet）

## 一、磁流元、单缝巴比涅与波导宽边纵缝阵（§7.1）
- 巴比涅互补阻抗：Z_slot · Z_d = η₀² / 4 ⇒ 半波单缝 Z_slot ≈ 485.5 Ω（极化与偶极子正交 90°）
- 波导宽边纵缝交替偏置：x_n = (−1)^n |x_n|（间距 d = λ_g0/2，抵消导波 180° 反相）
- Stegen 归一化电导：g_n = 2.09 (λ_g/λ₀)(a/b) cos²(πλ₀/2λ_g) sin²(πx_n/a)，谐振阵满足 Σ g_n = 1
- 色散频扫倾角：sin θ_s = λ₀/λ_g − λ₀/λ_g0

## 二、微带贴片传输线模型四步定尺寸（§7.2，h/λ₀ ≲ 0.05，W/h > 1）
1. 宽度：W = (c / 2f₀) · √[2 / (εr + 1)]
2. 有效介电常数：ε_eff = (εr + 1)/2 + [(εr − 1)/2] · (1 + 12h/W)^(-1/2)
3. 单侧边缘延伸：ΔL = 0.412 h · [(ε_eff + 0.3)(W/h + 0.264)] / [(ε_eff − 0.258)(W/h + 0.8)]
4. 物理长度：L = c / (2f₀√ε_eff) − 2ΔL
- 2.45 GHz 默认 FR-4 (εr=4.4, h=1.6 mm)：W = 37.23 mm，L = 28.81 mm，ε_eff = 4.081，ΔL = 0.739 mm

## 二、馈电匹配与 cos² 规律
- 边缘输入电阻：R_edge = 1 / [2(G₁ + G₁₂)] ≈ 200–350 Ω（默认 321 Ω）
- 内嵌馈电：R_in(x₀) = R_edge · cos²(π x₀ / L)，50 Ω 点约在 x₀ ≈ 0.37 L（10.69 mm）
- 探针自感：X_p ≈ (η₀ k₀ h / 2π)[ln(2/(k r_p)) − 0.5772]，随板厚 h 线性增长

## 三、Q 值预算（永远同时读带宽与效率！）
- 1/Q_t = 1/Q_rad + 1/Q_d + 1/Q_c + 1/Q_sw
- VSWR ≤ 2 相对带宽：FBW = 1 / (√2 Q_t) | 辐射效率：η_rad = Q_t / Q_rad
- 警示（FR-4 2.45 GHz 1.6 mm）：FBW = 2.59% 看似宽于 PTFE (1.56%)，但 η_rad 仅 43% vs 92%！

## 四、三大工程难题速查
- 宽带化：降 Q_rad（厚板/低 εr）或耦合多谐振（叠层/寄生/U槽），忌靠高 tanδ 换带宽
- 单馈圆极化：Δ = 1/Q（切角 ΔS/S ≈ 1/(2Q)），3 dB AR 带宽 ≈ 0.35/Q（不到阻抗带宽一半）
- 小型化与终端：中线短路壁缩成 λ/4 → PIFA (L₁+L₂−W_s ≈ λ/4, ±15%)，受制于净空区 Chu 极限
- 超表面广义斯涅尔定律：sin θ_r − sin θ_i = (λ / 2π) · (dΦ/dx)
`;

export function Ch07KnowledgeGraph({
  onJumpSection,
  onSwitchChapter,
}: Ch07KnowledgeGraphProps) {
  const [copiedSheet, setCopiedSheet] = useState<boolean>(false);
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[7];

  const handleCopyCheatsheet = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(CHEATSHEET_MD).catch(() => {});
    }
    setCopiedSheet(true);
    setTimeout(() => setCopiedSheet(false), 2000);
  };

  return (
    <MathProse>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* 1. One-Page Patch Design Cheatsheet */}
        <div className="sb" style={{ margin: 0 }}>
          <div className="sb-head">
            <span className="sb-id">一页纸速查</span>
            <span className="sb-title">缝隙天线与微带天线设计一页纸（Cheatsheet · 可随手查阅或复制）</span>
            <span className="sp" />
            <button type="button" className="ibtn sm" onClick={handleCopyCheatsheet}>
              {copiedSheet ? <Check size={13} /> : <Copy size={13} />}
              {copiedSheet ? '已复制 Markdown' : '复制一页纸'}
            </button>
          </div>
          <div
            style={{
              padding: 14,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 12,
            }}
          >
            <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-beam)', marginBottom: 6 }}>
                ① 磁流元与波导纵缝阵（§7.1）
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                <Formula tex="Z_{\mathrm{slot}}Z_{\mathrm{d}}=\frac{\eta_0^2}{4},\quad g_n\propto\sin^2\!\Big(\frac{\pi x_n}{a}\Big),\quad \sin\theta_s=\frac{\lambda_0}{\lambda_{\mathrm{g}}}-\frac{\lambda_0}{\lambda_{\mathrm{g}0}}" />
                <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 4 }}>
                  半波单缝 ≈ 485.5 Ω；WR-90 @ 10 GHz：d = λ_g0/2 = 19.85 mm，±x_n 交替偏置
                </div>
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-efield)', marginBottom: 6 }}>
                ② 微带尺寸四步（h/λ₀ ≲ 0.05）
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                <Formula tex="W = \frac{c}{2f_0}\sqrt{\frac{2}{\varepsilon_r+1}},\quad L = \frac{c}{2f_0\sqrt{\varepsilon_{\mathrm{eff}}}} - 2\Delta L" />
                <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 4 }}>
                  2.45 GHz FR-4 (1.6 mm)：W = 37.23 mm，L = 28.81 mm，ΔL = 0.739 mm
                </div>
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-current)', marginBottom: 6 }}>
                ③ 馈电与匹配（cos² 规律）
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                <Formula tex="R_{\mathrm{in}}(x_0) = R_{\mathrm{edge}}\cos^2\!\Big(\frac{\pi x_0}{L}\Big)" />
                <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 4 }}>
                  R_edge ≈ 321 Ω → 50 Ω 点在 x₀ ≈ 0.371 L (10.69 mm)；探针 X_p ∝ h
                </div>
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-phase)', marginBottom: 6 }}>
                ④ Q 预算与三大难题公式
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.7 }}>
                <Formula tex="\mathrm{FBW}=\frac{1}{\sqrt2 Q_t},\quad \eta_{\mathrm{rad}}=\frac{Q_t}{Q_{\mathrm{rad}}},\quad \Delta_{\mathrm{CP}}=\frac{1}{Q}" />
                <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 4 }}>
                  AR 带宽 ≈ 0.35/Q；PIFA：L₁+L₂−W_s ≈ λ/4；超表面：sinθ_r − sinθ_i = (λ/2π)dΦ/dx
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 1.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={7}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        {/* 2. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={7}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        {/* 3. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={7}
          cards={bundle.cards}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        {/* 4. 12-Chapter Book Map */}
        <BookChapterMap currentChapter={7} onSelectChapter={onSwitchChapter} />
      </div>
    </MathProse>
  );
}
