import { ArrayReading, CompareTaper } from './ch05/ArrayReading.tsx';
import { DerivationNotes } from './ch05/DerivationNotes.tsx';
import chapterStyles from './ch05/reading.css?raw';
import pairStyles from './ch05/pairBridge.css?raw';
import proofStyles from './ch05/derivationNotes.css?raw';
import synthesisStyles from './ch05/synthesis.css?raw';
import paperStyles from './light-inquiry.css?raw';
import fieldStyles from '../styles/field.css?raw';
import discoveryStyles from '../styles/discovery.css?raw';
import openingStyles from '../styles/radiationOpenings.css?raw';
import arrayStyles from '../styles/arrayOpening.css?raw';
import gratingStyles from '../styles/gratingOpening.css?raw';
import chapterMapStyles from '../styles/chapterMap.css?raw';
import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { GratingOpening } from '../components/lesson/GratingOpening.tsx';
import { ArrayOpening } from '../components/lesson/ArrayOpening.tsx';
import { findSectionElement, showLessonOpening } from '../utils/sectionAnchorResolver.ts';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import readingStyles from '../styles/inquiry.css?raw';
import methodStyles from '../styles/methods.css?raw';
import { type ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import katex from 'katex';
import { Bookmark, Moon, Sun } from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../data/unifiedBookReviewData.ts';
import { questions } from '../publication/chapterQuestions.ts';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { usePublication } from '../publication/PublicationContext.tsx';
import { RichText } from '../components/RichText.tsx';
import {
  UnifiedKnowledgeGraph,
  ensureUnifiedReviewStyles,
} from '../components/UnifiedKnowledgeGraph.tsx';
import { ChapterMethodologyBridge } from '../components/ChapterMethodologyBridge.tsx';
import { UnifiedReviewCards } from '../components/UnifiedReviewCards.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import {
  AntennaShowcasePlate,
  ensureAntennaPlateStyles,
} from '../components/AntennaShowcasePlate.tsx';
import {
  WorkshopVisualShowcase,
  ensureWorkshopVisualStyles,
} from '../components/WorkshopVisualShowcase.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { ensureHero3DStyles } from '../styles/hero3dCss.ts';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';
import { CHAPTER_MISCONCEPTIONS_BANK } from '../data/teacherGuideData.ts';
import { splitInlineMath } from '../utils/inlineMath.ts';
import { normalizeGbTex } from '../utils/gbMathNormalize.ts';
import {
  SEMANTIC_ROLE_META,
  lookupLegacyTokenSymbol,
  type SemanticRole,
} from '../utils/formulaSymbols.ts';
import { withBaseUrl } from '../utils/assetUrl.ts';
import { copyTextToClipboard } from '../utils/dataExport.ts';
import {
  analyzeUlaPattern,
  arrayWeights,
  gratingLobeMaxSpacing,
} from '../kernel/array/arrayPhysics.ts';

function parseLiveCh05ArrayParams(capsuleText: string): {
  nElements: number;
  dLambda: number;
  scanDeg: number;
  freqGhz: number;
} {
  let nElements = 16;
  let dLambda = 0.5;
  let scanDeg = 30;
  const freqGhz = 10;

  try {
    const raw = localStorage.getItem('ch05.state');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const candidates = [parsed, parsed.s5, parsed.s6, parsed.s4, parsed.s3].filter(
        (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'),
      );
      for (const obj of candidates) {
        if (typeof obj.N === 'number' && obj.N >= 2 && obj.N <= 128) nElements = Math.round(obj.N);
        if (typeof obj.d === 'number' && obj.d >= 0.1 && obj.d <= 3.0) dLambda = obj.d;
        if (typeof obj.th0 === 'number' && Math.abs(obj.th0) <= 85) scanDeg = obj.th0;
        if (typeof obj.theta0 === 'number' && Math.abs(obj.theta0) <= 85) scanDeg = obj.theta0;
      }
    }
  } catch {
    // fallback to capsuleText regex parsing
  }

  const mN = /N\s*=\s*(\d{1,3})/i.exec(capsuleText);
  if (mN) {
    const v = Number(mN[1]);
    if (v >= 2 && v <= 128) nElements = v;
  }
  const mD = /d(?:\/λ)?\s*=\s*(\d+(?:\.\d+)?)/i.exec(capsuleText);
  if (mD) {
    const v = Number(mD[1]);
    if (v >= 0.1 && v <= 3.0) dLambda = v;
  }
  const mTh = /θ[₀0]\s*=\s*([+-]?\d+(?:\.\d+)?)/i.exec(capsuleText);
  if (mTh) {
    const v = Number(mTh[1]);
    if (Math.abs(v) <= 85) scanDeg = v;
  }
  return { nElements, dLambda, scanDeg, freqGhz };
}

function getSafePostMessageOrigin(): string {
  // The exported srcdoc has an opaque origin even where Chrome reports file://.
  if (typeof window === 'undefined' || window.location.protocol === 'file:') return '*';
  return window.location.origin && window.location.origin !== 'null'
    ? window.location.origin
    : '*';
}

const CH05_WHAT_IF_CHECKS = [
  {
    id: 'ch05-wi-1',
    question: '如果将均匀线阵的阵元数 N 翻倍（阵元间距 d = 0.5λ 保持不变），主瓣半功率波束宽度（HPBW）与最大方向性系数 D 会如何变化？',
    answer: '总口径长度近似翻倍，因此边射主瓣宽度 HPBW ≈ 0.886λ/(Nd) 减半（波束更锐利），而半波间距均匀阵的方向性系数 D ≈ 2Nd/λ = N 同步翻倍（增益提升 +3.01 dB）。',
  },
  {
    id: 'ch05-wi-2',
    question: '如果相控阵波束从法向 θ₀ = 0° 电扫至 θ₀ = 60°（阵元口径与加权不变），主瓣宽度会发生什么变化？',
    answer: '窄波束近似下角宽随 1/cos θ₀ 增大。60° 时估计约为法向的两倍，16 元等幅半波间距线阵的精确值约从 6.36° 变到 12.99°。各向同性单元的这副线阵方向性系数仍为 16，实际扫描增益还取决于单元方向图和损耗。',
  },
] as const;

function Ch05MisconceptionsStrip({
  onJumpSection,
}: {
  onJumpSection: (sectionNum: string) => void;
}) {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const ch5Miscons =
    CHAPTER_MISCONCEPTIONS_BANK.find((g) => g.chapter === 5)?.items ?? [];

  return (
    <section
      className="ch05-miscon-card"
      data-no-math="true"
      aria-label="第 5 章阵列高频误区与反事实自测"
    >
      <div className="ch05-miscon-head">
        <div>
          <span className="ch05-miscon-kicker">MISCONCEPTIONS &amp; WHAT-IF · 第 5 章阵列易错直觉辨析</span>
          <h3>先排查两个典型直觉误区，再做两道“如果……会怎样”定性快测</h3>
        </div>
        <button
          type="button"
          className="ch05-miscon-jump"
          onClick={() => onJumpSection('5.6')}
        >
          回到栅瓣实验室 §5.6 →
        </button>
      </div>

      <div className="ch05-miscon-grid">
        {ch5Miscons.map((m, i) => (
          <article key={i} className="ch05-miscon-item">
            <div className="ch05-miscon-myth">
              <strong>误区 M5.{i + 1}：</strong>
              <RichText text={m.myth} />
            </div>
            <div className="ch05-miscon-truth">
              <strong>物理真相：</strong>
              <RichText text={m.physicalTruth} />
            </div>
            <div className="ch05-miscon-step">
              <RichText text={m.demoStep} />
            </div>
          </article>
        ))}
      </div>

      <div className="ch05-whatif-list">
        {CH05_WHAT_IF_CHECKS.map((q) => {
          const isOpen = !!revealed[q.id];
          return (
            <div key={q.id} className="ch05-whatif-item">
              <div className="ch05-whatif-q">
                <span>
                  <strong>反事实快测：</strong>
                  <RichText text={q.question} />
                </span>
                <button
                  type="button"
                  className="ch05-whatif-btn"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setRevealed((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                  }
                >
                  {isOpen ? '收起解析' : '先心算，再揭晓'}
                </button>
              </div>
              {isOpen && (
                <p className="ch05-whatif-a">
                  <RichText text={q.answer} />
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface Chapter05Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
  pendingSection?: string | null;
  onAnchorHandled?: () => void;
}

const CH05_LINES = [
  { key: '1', label: '干涉', colorVar: 'var(--c-phase)' },
  { key: '2', label: '空间采样', colorVar: 'var(--c-geom)' },
  { key: '3', label: '能量守恒分析', colorVar: 'var(--c-beam)' },
] as const;

const CH05_SKIP_SELECTOR =
  '.katex, .katex-html, .katex-mathml, .inline-math, svg, canvas, script, style, noscript, code, pre, input, textarea, select, option, .topbar, [data-no-math="true"], [data-unified-kg], [data-unified-srs], [data-methodology-bridge], [data-antenna-plate], .ch05-fsym-popover';

const CH05_TOKEN_SELECTOR =
  '.tk-phase, .tk-geom, .tk-beam, .tk-amp, .tk-efield, .tk-hfield, .tk-current, .tk-reactive, .tk-warn, .tk-approx, .c-phase, .c-geom, .c-beam';

const CH05_ROLE_CLASSES: readonly SemanticRole[] = [
  'phase',
  'geom',
  'beam',
  'amp',
  'efield',
  'hfield',
  'current',
  'reactive',
  'warn',
  'approx',
  'ok',
];

function detectCh05Role(el: Element): SemanticRole {
  for (const r of CH05_ROLE_CLASSES) {
    if (el.classList.contains(`tk-${r}`) || el.classList.contains(`c-${r}`)) {
      return r;
    }
  }
  return 'geom';
}

/**
 * Upgrade colored formula tokens inside the legacy Chapter 5 iframe with interactive
 * hover/tap physical-meaning popovers matching the main book's FormulaSymbolTooltip.
 */
function installCh05SymbolTooltips(doc: Document, root: Element): void {
  if (!doc.getElementById('pub-ch05-fsym-style')) {
    const style = doc.createElement('style');
    style.id = 'pub-ch05-fsym-style';
    style.textContent = `
      [data-ch05-sym] {
        cursor: help;
        border-radius: 3px;
        padding: 0 2px;
        text-decoration-line: underline;
        text-decoration-style: dotted;
        text-decoration-thickness: 1px;
        text-underline-offset: 3px;
        text-decoration-color: color-mix(in srgb, currentColor 42%, transparent);
        transition: background-color 140ms ease, text-decoration-color 140ms ease;
      }
      [data-ch05-sym]:hover {
        background: color-mix(in srgb, currentColor 13%, transparent);
        text-decoration-color: color-mix(in srgb, currentColor 82%, transparent);
      }
      .ch05-sym-hint {
        margin-left: auto;
        font-size: 11px;
        color: var(--c-ink3, #7a7368);
        white-space: nowrap;
        user-select: none;
      }
      .ch05-fsym-popover {
        position: fixed;
        z-index: 950;
        background: var(--c-paper, #FAF8F3);
        color: var(--c-ink, #1D1B18);
        border: 1px solid color-mix(in srgb, var(--fsym-accent, var(--c-beam, #1D5C96)) 36%, var(--c-border, #DDD6C8));
        border-top: 3px solid var(--fsym-accent, var(--c-beam, #1D5C96));
        border-radius: 8px;
        padding: 10px 12px 11px;
        box-shadow: 0 12px 28px rgba(24, 21, 16, 0.16), 0 2px 6px rgba(24, 21, 16, 0.08);
        pointer-events: auto;
        font-family: "Noto Serif SC", "Source Han Serif SC", serif;
        text-align: left;
      }
      [data-theme="dark"] .ch05-fsym-popover {
        background: #23211D;
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.28);
      }
      .ch05-fsym-popover.is-above { transform: translateY(-100%); }
      .ch05-fsym-popover::after {
        content: "";
        position: absolute;
        left: var(--fsym-caret-x, 50%);
        width: 9px;
        height: 9px;
        background: inherit;
        transform: translateX(-50%) rotate(45deg);
      }
      .ch05-fsym-popover.is-above::after {
        bottom: -5px;
        border-right: 1px solid color-mix(in srgb, var(--fsym-accent, var(--c-beam, #1D5C96)) 36%, var(--c-border, #DDD6C8));
        border-bottom: 1px solid color-mix(in srgb, var(--fsym-accent, var(--c-beam, #1D5C96)) 36%, var(--c-border, #DDD6C8));
      }
      .ch05-fsym-popover.is-below::after {
        top: -6px;
        border-left: 1px solid var(--fsym-accent, var(--c-beam, #1D5C96));
        border-top: 1px solid var(--fsym-accent, var(--c-beam, #1D5C96));
      }
      .ch05-fsym-head {
        display: flex;
        align-items: center;
        gap: 9px;
        margin-bottom: 6px;
      }
      .ch05-fsym-sym {
        flex-shrink: 0;
        min-width: 34px;
        padding: 3px 7px;
        border-radius: 5px;
        background: color-mix(in srgb, var(--fsym-accent, var(--c-beam, #1D5C96)) 12%, transparent);
        color: var(--fsym-accent, var(--c-beam, #1D5C96));
        text-align: center;
        font-size: 14px;
        line-height: 1.25;
      }
      .ch05-miscon-card {
        margin: 24px 0;
        padding: 20px 22px;
        background: var(--c-panel, #FFFFFF);
        border: 1px solid var(--c-rule, #E2DDD3);
        border-radius: 8px;
        font-family: var(--f-ui, system-ui, sans-serif);
        color: var(--c-ink, #1A1815);
      }
      .ch05-miscon-head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        padding-bottom: 14px;
        border-bottom: 1px solid var(--c-rule, #E2DDD3);
      }
      .ch05-miscon-kicker {
        display: block;
        font-size: 11px;
        letter-spacing: 0.08em;
        color: var(--c-ink3, #746E64);
        margin-bottom: 4px;
      }
      .ch05-miscon-head h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        color: var(--c-ink, #1A1815);
      }
      .ch05-miscon-jump,
      .ch05-whatif-btn {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--c-rule2, #CFC7BA);
        border-radius: 5px;
        background: var(--c-sunk, #F4F1EA);
        color: var(--c-ink, #1A1815);
        font-size: 12px;
        cursor: pointer;
        white-space: nowrap;
      }
      .ch05-miscon-jump:hover,
      .ch05-whatif-btn:hover {
        border-color: var(--c-beam, #1D5C96);
        color: var(--c-beam, #1D5C96);
      }
      .ch05-miscon-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
        margin-top: 14px;
      }
      @media (max-width: 760px) {
        .ch05-miscon-grid { grid-template-columns: 1fr; }
      }
      .ch05-miscon-item {
        padding: 13px 15px;
        border: 1px solid var(--c-rule, #E2DDD3);
        border-radius: 6px;
        background: var(--c-sunk, #F4F1EA);
        font-size: 13px;
        line-height: 1.65;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .ch05-miscon-myth strong { color: var(--c-warn, #B45309); }
      .ch05-miscon-truth strong { color: var(--c-ok, #2E7D32); }
      .ch05-miscon-step { font-size: 12px; color: var(--c-ink3, #746E64); }
      .ch05-whatif-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid var(--c-rule, #E2DDD3);
      }
      .ch05-whatif-item {
        padding: 11px 14px;
        border: 1px solid var(--c-rule, #E2DDD3);
        border-radius: 6px;
        background: var(--c-panel, #FFFFFF);
      }
      .ch05-whatif-q {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-size: 13px;
        line-height: 1.55;
      }
      .ch05-whatif-a {
        margin: 10px 0 0;
        padding-top: 9px;
        border-top: 1px dashed var(--c-rule, #E2DDD3);
        font-size: 13px;
        line-height: 1.65;
        color: var(--c-ink2, #46423B);
      }
      .ch05-fsym-title-wrap {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .ch05-fsym-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--c-ink, #1D1B18);
        line-height: 1.3;
      }
      .ch05-fsym-role {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        color: var(--c-ink3, #7a7368);
        line-height: 1.2;
      }
      .ch05-fsym-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--fsym-accent, var(--c-beam, #1D5C96));
        flex-shrink: 0;
      }
      .ch05-fsym-meaning {
        margin: 0;
        font-size: 12.2px;
        line-height: 1.62;
        color: var(--c-ink2, #4d473e);
      }
      .ch05-fsym-meta {
        margin-top: 7px;
        padding-top: 6px;
        border-top: 1px dashed var(--c-border, #DDD6C8);
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-size: 11.2px;
        line-height: 1.45;
        color: var(--c-ink3, #7a7368);
      }
      .ch05-fsym-meta b {
        font-weight: 600;
        color: var(--c-ink2, #4d473e);
        margin-right: 4px;
      }
    `;
    doc.head?.appendChild(style);
  }

  // Tag colored tokens inside derivations & key callouts
  const tokens = root.querySelectorAll(CH05_TOKEN_SELECTOR);
  tokens.forEach((el) => {
    if (el.closest('.ch05-fsym-popover')) return;
    if (!el.hasAttribute('data-ch05-sym')) {
      el.setAttribute('data-ch05-sym', '1');
      el.setAttribute('data-ch05-role', detectCh05Role(el));
    }
  });

  // Add subtle hover discovery hint on derivation headers
  root.querySelectorAll('.th .gist').forEach((gist) => {
    if (!gist.querySelector('.ch05-sym-hint')) {
      const hint = doc.createElement('span');
      hint.className = 'ch05-sym-hint';
      hint.textContent = '悬停彩色变量 / 函数查看物理释义';
      gist.appendChild(hint);
    }
  });

  if (doc.documentElement?.dataset.ch05FsymBound === '1') return;
  if (doc.documentElement) {
    doc.documentElement.dataset.ch05FsymBound = '1';
  }

  let popEl = doc.getElementById('pub-ch05-fsym-popover') as HTMLDivElement | null;
  if (!popEl) {
    popEl = doc.createElement('div');
    popEl.id = 'pub-ch05-fsym-popover';
    popEl.className = 'ch05-fsym-popover';
    popEl.setAttribute('role', 'tooltip');
    popEl.hidden = true;
    doc.body.appendChild(popEl);
  }

  let hideTimer: number | null = null;
  let activeToken: HTMLElement | null = null;
  let pinned = false;

  const clearHide = () => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
  };

  const hidePopover = () => {
    clearHide();
    pinned = false;
    activeToken = null;
    if (popEl) popEl.hidden = true;
  };

  const scheduleHide = () => {
    clearHide();
    hideTimer = window.setTimeout(() => {
      if (!pinned && popEl) {
        popEl.hidden = true;
        activeToken = null;
      }
    }, 90);
  };

  const showForToken = (tokenEl: HTMLElement, nextPinned: boolean) => {
    if (!popEl) return;
    clearHide();
    const rect = tokenEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const rawRole = (tokenEl.getAttribute('data-ch05-role') ?? 'geom') as SemanticRole;
    const role: SemanticRole = rawRole in SEMANTIC_ROLE_META ? rawRole : 'geom';
    const entry = lookupLegacyTokenSymbol(tokenEl.textContent ?? '', role);
    const meta = SEMANTIC_ROLE_META[entry.role] ?? SEMANTIC_ROLE_META[role] ?? SEMANTIC_ROLE_META.geom;

    const vw = doc.defaultView?.innerWidth ?? 1200;
    const estWidth = Math.min(304, vw - 24);
    const anchorCenterX = rect.left + rect.width / 2;
    const placeBelow = rect.top < 168;
    const left = Math.max(12, Math.min(vw - estWidth - 12, anchorCenterX - estWidth / 2));
    const caretX = Math.max(16, Math.min(estWidth - 16, anchorCenterX - left));
    const top = placeBelow ? rect.bottom + 10 : rect.top - 10;

    popEl.textContent = '';
    popEl.className = `ch05-fsym-popover ${placeBelow ? 'is-below' : 'is-above'}`;
    popEl.style.left = `${Math.round(left)}px`;
    popEl.style.top = `${Math.round(top)}px`;
    popEl.style.width = `${Math.round(estWidth)}px`;
    popEl.style.setProperty('--fsym-accent', meta.cssVar);
    popEl.style.setProperty('--fsym-caret-x', `${Math.round(caretX)}px`);

    const head = doc.createElement('div');
    head.className = 'ch05-fsym-head';

    const symBadge = doc.createElement('span');
    symBadge.className = 'ch05-fsym-sym';
    symBadge.setAttribute('aria-hidden', 'true');
    symBadge.innerHTML = katex.renderToString(normalizeGbTex(entry.symbolTex), {
      displayMode: false,
      throwOnError: false,
      strict: false,
    });

    const titleWrap = doc.createElement('div');
    titleWrap.className = 'ch05-fsym-title-wrap';
    const nameEl = doc.createElement('strong');
    nameEl.className = 'ch05-fsym-name';
    nameEl.textContent = entry.name;
    const roleEl = doc.createElement('span');
    roleEl.className = 'ch05-fsym-role';
    const dot = doc.createElement('i');
    dot.className = 'ch05-fsym-dot';
    roleEl.appendChild(dot);
    roleEl.appendChild(doc.createTextNode(`${meta.label}${entry.kind ? ` · ${entry.kind}` : ''}`));
    titleWrap.appendChild(nameEl);
    titleWrap.appendChild(roleEl);

    head.appendChild(symBadge);
    head.appendChild(titleWrap);
    popEl.appendChild(head);

    const appendRich = (container: HTMLElement, text: string) => {
      for (const seg of splitInlineMath(text)) {
        if (seg.type === 'text') {
          container.appendChild(doc.createTextNode(seg.value));
        } else {
          const sp = doc.createElement('span');
          sp.className = 'inline-math';
          sp.innerHTML = katex.renderToString(normalizeGbTex(seg.value), {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
          container.appendChild(sp);
        }
      }
    };

    const meaningEl = doc.createElement('p');
    meaningEl.className = 'ch05-fsym-meaning';
    appendRich(meaningEl, entry.meaning);
    popEl.appendChild(meaningEl);

    if (entry.unit || entry.note) {
      const metaEl = doc.createElement('div');
      metaEl.className = 'ch05-fsym-meta';
      if (entry.unit) {
        const u = doc.createElement('span');
        const b = doc.createElement('b');
        b.textContent = '单位 / 量纲';
        u.appendChild(b);
        appendRich(u, entry.unit);
        metaEl.appendChild(u);
      }
      if (entry.note) {
        const n = doc.createElement('span');
        appendRich(n, entry.note);
        metaEl.appendChild(n);
      }
      popEl.appendChild(metaEl);
    }

    activeToken = tokenEl;
    pinned = nextPinned;
    popEl.hidden = false;
  };

  const asIframeElement = (node: EventTarget | null): Element | null => {
    if (!node || typeof node !== 'object') return null;
    return typeof (node as Element).closest === 'function' ? (node as Element) : null;
  };

  doc.addEventListener(
    'pointerover',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = asIframeElement(e.target);
      if (!t) return;
      if (t.closest('.ch05-fsym-popover')) {
        clearHide();
        return;
      }
      const tokenEl = t.closest<HTMLElement>('[data-ch05-sym]');
      if (tokenEl) {
        showForToken(tokenEl, false);
      } else if (activeToken) {
        scheduleHide();
      }
    },
    true,
  );

  doc.addEventListener(
    'pointerout',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rel = asIframeElement(e.relatedTarget);
      if (rel && (rel.closest('[data-ch05-sym]') || rel.closest('.ch05-fsym-popover'))) {
        return;
      }
      if (activeToken) scheduleHide();
    },
    true,
  );

  doc.addEventListener(
    'click',
    (e: MouseEvent) => {
      const t = asIframeElement(e.target);
      if (!t) return;
      if (t.closest('.ch05-fsym-popover')) return;
      const tokenEl = t.closest<HTMLElement>('[data-ch05-sym]');
      if (tokenEl) {
        e.stopPropagation();
        if (activeToken === tokenEl && pinned) {
          hidePopover();
        } else {
          showForToken(tokenEl, true);
        }
      } else {
        hidePopover();
      }
    },
    true,
  );

  doc.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape') hidePopover();
  });

  doc.defaultView?.addEventListener('scroll', hidePopover, true);
  doc.defaultView?.addEventListener('resize', hidePopover);
}

/**
 * Upgrade plain-text inline formulas inside the legacy static Chapter 5 iframe
 * to GB/T 3102.11-normalized KaTeX spans without touching existing `.katex` or React portal nodes.
 */
function upgradeCh05IframeMath(doc: Document, root: Node): void {
  if (!doc.getElementById('pub-inline-math-style')) {
    const style = doc.createElement('style');
    style.id = 'pub-inline-math-style';
    style.textContent = `
      .inline-math { display: inline; vertical-align: baseline; }
      .inline-math .katex { font-size: 1.02em; line-height: 1.1; }
      button .inline-math .katex,
      label .inline-math .katex,
      .tag .inline-math .katex { font-size: 0.98em; }
      .ch05-eq-wrap {
        position: relative;
        padding-right: 108px;
      }
      .ch05-eq-num {
        position: absolute;
        top: 50%;
        right: 48px;
        transform: translateY(-50%);
        font-family: var(--f-mono, ui-monospace, monospace);
        font-size: 11.5px;
        color: var(--c-ink3, #7a7368);
        user-select: all;
      }
      .ch05-eq-copy {
        position: absolute;
        top: 4px;
        right: 4px;
        height: 21px;
        padding: 0 7px;
        border: 1px solid var(--c-rule2, #cfcbc1);
        border-radius: 4px;
        background: var(--c-panel, #fff);
        color: var(--c-ink3, #7a7368);
        font-family: var(--f-mono, ui-monospace, monospace);
        font-size: 10.5px;
        cursor: pointer;
        opacity: 0;
        transition: opacity 140ms ease, color 140ms ease, border-color 140ms ease;
      }
      .ch05-eq-wrap:hover .ch05-eq-copy,
      .ch05-eq-wrap:focus-within .ch05-eq-copy,
      .ch05-eq-copy.is-copied {
        opacity: 1;
      }
      .ch05-eq-copy.is-copied {
        color: var(--c-ok, #2f7d4f);
        border-color: var(--c-ok, #2f7d4f);
      }
      @media (hover: none) {
        .ch05-eq-copy { opacity: 0.78; }
      }
    `;
    doc.head?.appendChild(style);
  }

  // Upgrade display derivation formulas inside Chapter 5 iframe with equation numbers & copy button
  const derivBlocks = doc.querySelectorAll<HTMLElement>('.theater, .deriv');
  derivBlocks.forEach((block, dIdx) => {
    const secEl = block.closest<HTMLElement>('section[data-n]');
    const secNum = secEl?.dataset.n || `5.${dIdx + 1}`;
    const stepTexList = block.querySelectorAll<HTMLElement>('.st .tex');
    stepTexList.forEach((texEl, sIdx) => {
      if (texEl.dataset.ch05EqEnhanced === '1') return;
      if (!texEl.querySelector('.katex-display')) return;
      texEl.dataset.ch05EqEnhanced = '1';
      texEl.classList.add('ch05-eq-wrap');
      const eqLabel = `${secNum}-${sIdx + 1}`;
      const numSpan = doc.createElement('span');
      numSpan.className = 'ch05-eq-num';
      numSpan.textContent = `(${eqLabel})`;
      numSpan.title = `教材公式编号：式 (${eqLabel})`;
      texEl.appendChild(numSpan);

      const copyBtn = doc.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ch05-eq-copy';
      copyBtn.textContent = '复制';
      copyBtn.title = `复制式 (${eqLabel}) 表达式文本`;
      copyBtn.setAttribute('aria-label', `复制式 (${eqLabel})`);
      copyBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const katexEl = texEl.querySelector('.katex-display');
        const rawMath = (katexEl?.textContent || '').replace(/\s+/g, ' ').trim();
        void copyTextToClipboard(rawMath ? `${rawMath}   (${eqLabel})` : `(${eqLabel})`).then(
          (ok) => {
            if (!ok) return;
            copyBtn.textContent = '已复制';
            copyBtn.classList.add('is-copied');
            doc.defaultView?.setTimeout(() => {
              copyBtn.textContent = '复制';
              copyBtn.classList.remove('is-copied');
            }, 1800);
          },
        );
      });
      texEl.appendChild(copyBtn);
    });
  });

  const textNodes: Text[] = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let cur: Node | null;
  while ((cur = walker.nextNode())) {
    const parent = cur.parentElement;
    if (!parent) continue;
    if (parent.closest(CH05_SKIP_SELECTOR)) continue;
    const raw = cur.nodeValue;
    if (!raw || raw.trim().length < 2) continue;
    textNodes.push(cur as Text);
  }

  for (const node of textNodes) {
    const raw = node.nodeValue ?? '';
    const segments = splitInlineMath(raw);
    if (!segments.some((s) => s.type === 'math')) continue;

    const frag = doc.createDocumentFragment();
    for (const seg of segments) {
      if (seg.type === 'text') {
        frag.appendChild(doc.createTextNode(seg.value));
      } else {
        const span = doc.createElement('span');
        span.className = 'inline-math';
        span.innerHTML = katex.renderToString(normalizeGbTex(seg.value), {
          displayMode: false,
          throwOnError: false,
          strict: false,
        });
        frag.appendChild(span);
      }
    }
    node.parentNode?.replaceChild(frag, node);
  }
}

export function Chapter05({
  theme,
  onToggleTheme,
  onSelectChapter,
  pendingSection,
  onAnchorHandled,
}: Chapter05Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const observerRef = useRef<MutationObserver | null>(null);
  const rafRef = useRef<number | null>(null);
  const {
    onReturnToBook,
    onOpenSearch,
    bookmarks,
    onToggleBookmark,
    studyTrack,
    depthMode,
    presenterMode,
  } = usePublication();

  const [whereText, setWhereText] = useState('5.0 开篇');
  const [activeLine, setActiveLine] = useState<string>('');
  const [capsuleText, setCapsuleText] = useState<string>('');
  const [methodHost, setMethodHost] = useState<HTMLElement | null>(null);
  const [kgHost, setKgHost] = useState<HTMLElement | null>(null);
  const [srsHost, setSrsHost] = useState<HTMLElement | null>(null);
  const [antennaHost, setAntennaHost] = useState<HTMLElement | null>(null);
  const [hero3dHost, setHero3dHost] = useState<HTMLElement | null>(null);
  const [iframeDoc, setIframeDoc] = useState<Document | null>(null);
  const mapHost = iframeDoc?.getElementById('ch05-question-map-root');

  const isBookmarked = bookmarks.includes(5);
  const ch05Bundle = ALL_CHAPTER_REVIEW_BUNDLES[5];

  const liveCh05Report = useMemo(() => {
    const p = parseLiveCh05ArrayParams(capsuleText);
    const dMax = gratingLobeMaxSpacing(Math.abs(p.scanDeg));
    const weights = arrayWeights(p.nElements, 'uniform');
    const pat = analyzeUlaPattern(weights, p.dLambda, p.scanDeg);
    const hasGratingRisk = p.dLambda >= dMax - 1e-10;
    return {
      ...p,
      dMax,
      hpbwDeg: pat.hpbwDeg,
      sllDb: pat.sllDb,
      directivityDb: pat.directivityDb,
      hasGratingRisk,
    };
  }, [capsuleText]);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Sync theme, studyTrack, depthMode & presenterMode down to Chapter 5 iframe whenever they change
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'em-theme', theme }, getSafePostMessageOrigin());
    }
  }, [theme]);

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'em-study-track', studyTrack }, getSafePostMessageOrigin());
    }
  }, [studyTrack]);

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument;
    if (doc?.documentElement) {
      doc.documentElement.dataset.depth = depthMode;
    }
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'em-depth-mode', depthMode }, getSafePostMessageOrigin());
    }
  }, [depthMode]);

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    const doc = iframeRef.current?.contentDocument;
    if (doc?.documentElement) {
      doc.documentElement.dataset.presenter = presenterMode ? 'on' : 'off';
    }
    if (win) {
      win.postMessage({ type: 'em-presenter', enabled: presenterMode }, getSafePostMessageOrigin());
    }
  }, [presenterMode]);

  // Listen for navigation, search shortcut, and live reading metadata from Chapter 5
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const expectedOrigin = getSafePostMessageOrigin();
      if (expectedOrigin !== '*' && ev.origin !== expectedOrigin) return;
      if (!ev.data || typeof ev.data !== 'object') return;
      const msg = ev.data as Record<string, unknown>;
      if (msg.type === 'em-ch05-meta') {
        if (typeof msg.where === 'string' && msg.where) setWhereText(msg.where);
        if (typeof msg.activeLine === 'string') setActiveLine(msg.activeLine);
        if (typeof msg.capsule === 'string') setCapsuleText(msg.capsule);
      } else if (msg.type === 'em-nav') {
        if (msg.target === 'book') {
          onReturnToBook('toc');
        } else if (
          typeof msg.target === 'number' &&
          Number.isInteger(msg.target) &&
          msg.target >= 1 &&
          msg.target <= 12
        ) {
          onSelectChapter(msg.target as ActiveChapter);
        }
      } else if (msg.type === 'em-open-search') {
        onOpenSearch();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onReturnToBook, onSelectChapter, onOpenSearch]);

  // Resolve against the mounted portal document so chapter links do not race iframe startup.
  const handleNavigateCh05Section = useCallback((sec: string, sectionId?: string) => {
    if (!iframeDoc) return;
    const el = (sectionId && iframeDoc.getElementById(sectionId)) || findSectionElement(iframeDoc, 5, sec);
    if (!el) return;
    showLessonOpening(el);
    el.scrollIntoView({ behavior: 'instant', block: 'start' });
    el.classList.remove('anchor-flash');
    void el.offsetWidth;
    el.classList.add('anchor-flash');
    window.setTimeout(() => el.classList.remove('anchor-flash'), 1850);
  }, [iframeDoc]);

  useEffect(() => {
    if (!pendingSection || !iframeDoc) return;
    const frame = requestAnimationFrame(() => {
      handleNavigateCh05Section(pendingSection);
      onAnchorHandled?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingSection, iframeDoc, handleNavigateCh05Section, onAnchorHandled]);

  // The lab lives in the legacy iframe (also srcdoc in the single-file book).
  // Use its own public instrument API. Leave “我的阵列” untouched.
  const showLab = (section: string, id: string, settings: Record<string, unknown>) => {
    type Lab = { root: HTMLElement; set: (p: Record<string, unknown>) => void };
    const win = iframeDoc?.defaultView as (Window & { UI?: { findSB(id: string, near: HTMLElement): Lab | null } }) | null;
    // S4 is mounted in both 5.4 and 5.6. Update only the requested instance.
    const near = iframeDoc?.getElementById(section);
    const lab = near && win?.UI?.findSB(id, near);
    if (!lab || !near.contains(lab.root)) return;
    lab.set(settings);
    lab.root.scrollIntoView({ block: 'start' });
  };

  const transferArray = (psi: number, count = 8) => showLab('s5-3', 'S3', {
    N: count, psi_cursor: psi * Math.PI / 180, reference: 'first',
    weight: 'uniform', show_nulls: true, psi_range: [-Math.PI, Math.PI], scale: 'lin',
  });

  const transferGrating = (angle: number, spacing = .5) => showLab('s5-6', 'S4', {
    N: 12, d: spacing, theta0: angle, beta_mode: 'scan', psi_range: [-4.5 * Math.PI, 3 * Math.PI],
  });

  const handleFrameLoad = () => {
    const win = iframeRef.current?.contentWindow;
    const doc = iframeRef.current?.contentDocument;
    if (win) {
      const targetOrigin = getSafePostMessageOrigin();
      win.postMessage({ type: 'em-theme', theme }, targetOrigin);
      win.postMessage({ type: 'em-study-track', studyTrack }, targetOrigin);
      win.postMessage({ type: 'em-depth-mode', depthMode }, targetOrigin);
      win.postMessage({ type: 'em-presenter', enabled: presenterMode }, targetOrigin);
    }
    if (!doc || !doc.body) return;
    if (doc.documentElement) {
      doc.documentElement.dataset.presenter = presenterMode ? 'on' : 'off';
      doc.documentElement.dataset.depth = depthMode;
    }

    // Inject unified Knowledge Graph, Review Cards, Methodology Studio, Antenna Showcase & Hero 3D styles into Chapter 5 iframe document
    ensureUnifiedReviewStyles(doc);
    ensureAntennaPlateStyles(doc);
    ensureWorkshopVisualStyles(doc);
    ensureHero3DStyles(doc);
    const css = doc.createElement('style');
    css.textContent = readingStyles + fieldStyles + methodStyles + openingStyles + arrayStyles + gratingStyles + discoveryStyles + paperStyles
      + chapterStyles + pairStyles + proofStyles + synthesisStyles + chapterMapStyles;
    doc.head.append(css);
    setIframeDoc(doc);
    setHero3dHost(doc.getElementById('ch05-hero3d-root'));
    setMethodHost(doc.getElementById('ch05-unified-method-root'));
    setKgHost(doc.getElementById('ch05-unified-kg-root'));
    setSrsHost(doc.getElementById('ch05-unified-srs-root'));
    setAntennaHost(doc.getElementById('ch05-antenna-gallery-root'));

    observerRef.current?.disconnect();
    const target = doc.querySelector('main') ?? doc.body;

    const runUpgrade = () => {
      observerRef.current?.disconnect();
      try {
        upgradeCh05IframeMath(doc, target);
        installCh05SymbolTooltips(doc, target);
      } finally {
        observerRef.current?.observe(target, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }
    };

    const obs = new MutationObserver(() => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        runUpgrade();
      });
    });
    observerRef.current = obs;

    // Initial pass after Ch05's inline boot script hydrates sandboxes/derivations
    runUpgrade();
    setTimeout(runUpgrade, 250);
  };

  return (
    <div className="ch05-host-shell">
      <header className="topbar">
        <span className="book">
          <b>天线与电波传播</b> · 第 5 章
        </span>
        <span className="where" aria-live="polite">
          <RichText text={whereText} />
        </span>

        <ChapterNavControl currentChapter={5} />

        <span className="sp" />

        <div className="lines" aria-label="本章三条核心脉络">
          {CH05_LINES.map((l) => (
            <span
              key={l.key}
              className={activeLine === l.key ? 'on' : ''}
              style={
                activeLine === l.key
                  ? { color: 'var(--c-ink)', fontWeight: 500 }
                  : undefined
              }
            >
              <i
                style={
                  activeLine === l.key
                    ? { background: l.colorVar }
                    : undefined
                }
              />
              {l.label}
            </span>
          ))}
        </div>

        {capsuleText && (
          <span className="ch05-capsule-chip" title="当前阵列参数胶囊">
            <RichText text={capsuleText} />
          </span>
        )}

        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => onToggleBookmark(5)}
            aria-label={isBookmarked ? '取消收藏第 5 章' : '收藏第 5 章'}
            title={isBookmarked ? '已收藏本章' : '收藏本章'}
          >
            <Bookmark
              size={14}
              fill={isBookmarked ? 'currentColor' : 'none'}
            />
            {isBookmarked ? '已藏' : '收藏'}
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={onToggleTheme}
            aria-label="切换浅色或深色主题"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {theme === 'dark' ? '浅色' : '深色'}
          </button>
        </div>
      </header>

      <iframe
        ref={iframeRef}
        src={withBaseUrl('ch05/index.html')}
        title="第 5 章 阵列天线：相控干涉与空间波束调控"
        className="ch05-embed-frame"
        onLoad={handleFrameLoad}
      />

      {mapHost && createPortal(<ChapterQuestionMap chapter={5} />, mapHost)}

      {methodHost &&
        createPortal(
          <>
            <div style={{ marginBottom: 16 }}>
              <p className="ar-export-caption">下方导出的是“我的阵列”几何参数下的等幅参考计算。逐元编辑、量化与加权的实际结果请在 5.11 主控台留作对照。</p>
              <WorkshopVisualShowcase
                chapter={5}
                caseId="W1"
                liveMetrics={[
                  { label: '阵元规模 N', value: `${liveCh05Report.nElements} 元` },
                  { label: '归一化间距', value: `${liveCh05Report.dLambda.toFixed(2)} λ` },
                  { label: '扫描指向角', value: `${liveCh05Report.scanDeg.toFixed(1)}°` },
                  { label: '半功率波束宽', value: `${liveCh05Report.hpbwDeg.toFixed(1)}°` },
                ]}
              />
            </div>
            <LabExportToolbar
              report={{
                labId: 'ch05',
                chapterNum: 5,
                sectionLabel: '§5.11',
                labTitle: '我的阵列 · 等幅参考计算',
                scenarioName: capsuleText
                  ? `等幅参照所用参数：${capsuleText}`
                  : `${liveCh05Report.nElements} 元（${liveCh05Report.freqGhz.toFixed(1)} GHz）相控阵 ${liveCh05Report.scanDeg.toFixed(0)}° 扫描`,
                objective: '应用空间采样定理校核无栅瓣阵元间距上限，量化扫描角与加权窗函数对主瓣宽度和副瓣电平的联合影响。',
                formulaTex: '\\frac{d}{\\lambda} < \\frac{1}{1 + |\\sin\\theta_0|},\\qquad \\mathrm{AF}(u) = \\sum_{n=0}^{N-1} w_n \\mathrm{e}^{\\mathrm{j}2\\pi n (d/\\lambda)(u - u_0)}',
                parameters: [
                  { name: '阵元规模', symbolTex: 'N', value: String(liveCh05Report.nElements), unit: '元' },
                  { name: '归一化间距', symbolTex: 'd/\\lambda', value: liveCh05Report.dLambda.toFixed(2), unit: 'λ' },
                  { name: '扫描指向角', symbolTex: '\\theta_0', value: liveCh05Report.scanDeg.toFixed(1), unit: '°' },
                  { name: '参考工作频率', symbolTex: 'f', value: liveCh05Report.freqGhz.toFixed(1), unit: 'GHz' },
                ],
                metrics: [
                  {
                    name: '无栅瓣间距上限',
                    symbolTex: 'd_{\\max}/\\lambda',
                    value: liveCh05Report.dMax.toFixed(3),
                    unit: 'λ',
                    status: liveCh05Report.hasGratingRisk ? 'warn' : 'pass',
                    note: liveCh05Report.hasGratingRisk
                      ? `当前 ${liveCh05Report.dLambda.toFixed(2)} λ 已达或超过临界值，计入端射方向时会出现栅瓣`
                      : `当前 ${liveCh05Report.dLambda.toFixed(2)} λ 留有安全无栅瓣余量`,
                  },
                  {
                    name: '半功率波束宽度',
                    symbolTex: '\\mathrm{HPBW}',
                    value: liveCh05Report.hpbwDeg.toFixed(2),
                    unit: '°',
                    status: 'info',
                    note: `近似方向性系数 ${liveCh05Report.directivityDb.toFixed(2)} dBi`,
                  },
                  {
                    name: '第一副瓣电平（均匀加权）',
                    symbolTex: '\\mathrm{SLL}',
                    value: liveCh05Report.sllDb.toFixed(2),
                    unit: 'dB',
                    status: 'info',
                    note: '采用切比雪夫/泰勒加权可进一步压低副瓣',
                  },
                ],
                numericParams: {
                  nElements: liveCh05Report.nElements,
                  dLambda: Number(liveCh05Report.dLambda.toFixed(3)),
                  scanDeg: Number(liveCh05Report.scanDeg.toFixed(1)),
                  freqGhz: liveCh05Report.freqGhz,
                },
                conclusionNotes: [
                  `在 ±${Math.abs(liveCh05Report.scanDeg).toFixed(1)}° 扫描范围内为避免可见空间出现寄生栅瓣，计入端射方向时须满足 d/λ < 1/(1 + |sin θ₀|) ≈ ${liveCh05Report.dMax.toFixed(3)}。`,
                  '幅度加权（泰勒/切比雪夫）压低副瓣必然伴随主瓣展宽与口径效率轻微下降，符合空域傅里叶不确定性权衡。',
                ],
              }}
            />
            <Ch05MisconceptionsStrip onJumpSection={handleNavigateCh05Section} />
            <EngineeringCaseCard spec={ENGINEERING_CASES.E2} />
            <ChapterMethodologyBridge
              chapter={5}
              onSelectChapter={onSelectChapter}
              onNavigateSection={handleNavigateCh05Section}
            />
          </>,
          methodHost
        )}

      {kgHost &&
        createPortal(
          <UnifiedKnowledgeGraph
            chapter={5}
            title={ch05Bundle.kgTitle}
            subtitle={ch05Bundle.kgSubtitle}
            lanes={ch05Bundle.lanes}
            nodes={ch05Bundle.nodes}
            edges={ch05Bundle.edges}
            defaultSelectedId={ch05Bundle.defaultSelectedId}
            onSelectChapter={onSelectChapter}
            onNavigateSection={handleNavigateCh05Section}
          />,
          kgHost
        )}

      {srsHost &&
        createPortal(
          <>
          <UnifiedReviewCards
            chapter={5}
            cards={ch05Bundle.cards}
            onNavigateSection={handleNavigateCh05Section}
          />
          <aside className="ch05-reflection">
            <strong>章末思考　/　05</strong>
            <p>{questions[5][1]}</p>
          </aside>
          </>,
          srsHost
        )}

      {iframeDoc && Array.from(iframeDoc.querySelectorAll<HTMLElement>('[data-array-proof]')).map(host =>
        createPortal(<DerivationNotes id={host.dataset.arrayProof!} />, host, host.dataset.arrayProof)
      )}
      {iframeDoc && Array.from(iframeDoc.querySelectorAll<HTMLElement>('[data-array-reading]')).map(host =>
        host.dataset.arrayReading === 'taper' ? null :
          createPortal(<ArrayReading name={host.dataset.arrayReading!} show={showLab}/>, host, host.dataset.arrayReading)
      )}
      {iframeDoc && Array.from(iframeDoc.querySelectorAll<HTMLElement>('[data-inquiry],[data-review]')).map(host => {
        const id = host.dataset.inquiry;
        if (!id) return createPortal(<ChapterExperiment id={host.dataset.review!} />, host, host.dataset.review);
        const section = host.closest('section');
        const notes = section?.querySelector<HTMLElement>('[data-array-notes]');
        const sampling = section?.querySelector<HTMLElement>('[data-sample-transfer]');
        const taper = section?.querySelector<HTMLElement>('[data-array-reading="taper"]');
        const renderReading: ComponentProps<typeof InquiryLesson>['renderReading'] =
          notes ? (picture, notebook, value, _set, observation) => <>
            {picture}
            {createPortal(notebook, notes)}
            {sampling && createPortal(<div className="ar-buttons">
              <button type="button" onClick={() => showLab('s5-6', 'SA', {
                angle: value, s: observation?.kind === 'grating' ? observation.spacing : .5, component: 'real',
              })}>沿用节首的间距与指向，检查 12 个样本</button>
            </div>, sampling)}
            {taper && createPortal(<CompareTaper angle={value} show={showLab}
              spacing={observation?.kind === 'grating' ? observation.spacing : .5}/>, taper)}
          </> : undefined;
        const lesson = id === '5.3'
          ? <InquiryLesson id="5.3" opening={ArrayOpening} renderReading={renderReading}
              onTransfer={(psi, obs) => transferArray(psi, obs?.kind === 'array' ? obs.count : 8)}/>
          : id === '5.6'
          ? <InquiryLesson id="5.6" opening={GratingOpening} renderReading={renderReading}
              onTransfer={(angle, obs) => transferGrating(angle, obs?.kind === 'grating' ? obs.spacing : .5)}/>
          : <InquiryLesson id={id} renderReading={renderReading}/>;
        return createPortal(lesson, host, id);
      })}
      {hero3dHost &&
        createPortal(
          <>
          <ChapterOpening chapter={5} />
          <ChapterHeroStage
            stageId="ch05"
            portalDocument={iframeDoc ?? undefined}
          />
          </>,
          hero3dHost
        )}

      {antennaHost &&
        createPortal(
          <AntennaShowcasePlate
            antennaId="phased-array"
            portalDocument={iframeDoc ?? undefined}
          />,
          antennaHost
        )}
    </div>
  );
}
