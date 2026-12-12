import katex from 'katex';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { normalizeGbTex } from '../utils/gbMathNormalize.ts';
import { expandAndAnnotateFormula } from '../utils/formulaSymbols.ts';
import { getCachedInlineKatexHtml } from '../utils/inlineMath.ts';
import { copyTextToClipboard, toCleanLatex } from '../utils/dataExport.ts';
import { formatDisplayFormulaTex } from '../utils/formulaFit.ts';

interface FormulaProps {
  tex: string;
  display?: boolean;
  className?: string;
  /**
   * When true, automatically colorizes & annotates unambiguous EM variables and
   * special functions so readers can hover them for instant physical explanations.
   * Explicit \T{tag}{expr} tokens are ALWAYS interactive regardless of this flag.
   */
  annotateSymbols?: boolean;
  /**
   * Show subtle one-click LaTeX copy button on display formulas (default true for display mode).
   */
  copyable?: boolean;
  /**
   * Optional textbook equation number rendered right-aligned (e.g. "2.3-4" -> "(2.3-4)").
   */
  eqNum?: string;
}

const formulaHtmlCache = new Map<string, string>();
const MAX_FORMULA_CACHE = 8000;

function renderFormulaHtml(tex: string, display: boolean, annotateSymbols: boolean): string {
  const key = `${display ? '1' : '0'}|${annotateSymbols ? '1' : '0'}|${tex}`;
  const hit = formulaHtmlCache.get(key);
  if (hit !== undefined) return hit;

  // Reuse HTML already compiled during inlineMath validation when safe (no \T{...} tokens, inline mode)
  if (!display && !annotateSymbols && !tex.includes('\\T{')) {
    const precompiled = getCachedInlineKatexHtml(tex);
    if (precompiled !== undefined) {
      if (formulaHtmlCache.size >= MAX_FORMULA_CACHE) {
        let removed = 0;
        for (const k of formulaHtmlCache.keys()) {
          formulaHtmlCache.delete(k);
          if (++removed >= 1200) break;
        }
      }
      formulaHtmlCache.set(key, precompiled);
      return precompiled;
    }
  }

  let out: string;
  try {
    const normalized = normalizeGbTex(tex);
    const prepared = display ? formatDisplayFormulaTex(normalized) : normalized;
    const expanded = expandAndAnnotateFormula(prepared, annotateSymbols);
    out = katex.renderToString(expanded, {
      displayMode: display,
      throwOnError: false,
      strict: false,
      trust: (ctx) => ctx.command === '\\htmlClass' || ctx.command === '\\htmlData',
    });
  } catch {
    out = tex;
  }

  if (formulaHtmlCache.size >= MAX_FORMULA_CACHE) {
    let removed = 0;
    for (const k of formulaHtmlCache.keys()) {
      formulaHtmlCache.delete(k);
      if (++removed >= 1200) break;
    }
  }
  formulaHtmlCache.set(key, out);
  return out;
}

/**
 * Automatically fits wide display-mode KaTeX formulas (such as multi-column arrays
 * or equations inside narrow split columns) to the available container width by
 * smoothly adjusting font-size down to a crisp, legible floor — eliminating
 * horizontal scrolling without blurry CSS transforms.
 */
function useFormulaAutoFit(
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  depKey: string,
) {
  useLayoutEffect(() => {
    if (!enabled) return;
    const container = ref.current;
    if (!container) return;

    const fit = () => {
      const katexEl = container.querySelector<HTMLElement>('.katex-display > .katex, .katex');
      if (!katexEl) return;

      // Reset to natural editorial size before measuring
      katexEl.style.fontSize = '';
      const available = container.clientWidth;
      if (available <= 40) return;

      const naturalWidth = Math.max(katexEl.scrollWidth, katexEl.getBoundingClientRect().width);
      if (naturalWidth <= available - 2) return;

      // Scale down proportionally to eliminate horizontal scroll while preserving legibility
      const ratio = Math.max(0.56, (available - 4) / naturalWidth);
      const basePx = parseFloat(window.getComputedStyle(katexEl).fontSize) || 17;
      katexEl.style.fontSize = `${Math.max(10.5, basePx * ratio).toFixed(2)}px`;
    };

    fit();

    if (typeof ResizeObserver === 'undefined') return;
    // Fitting can change the line height. Ignore height-only notifications
    // and write the new size outside the observer's layout pass.
    let width = container.clientWidth;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      if (container.clientWidth === width) return;
      width = container.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    ro.observe(container);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref, enabled, depKey]);
}

export const Formula = memo(function Formula({
  tex,
  display = false,
  className,
  annotateSymbols = false,
  copyable,
  eqNum,
}: FormulaProps) {
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const html = useMemo(
    () => renderFormulaHtml(tex, display, annotateSymbols),
    [tex, display, annotateSymbols],
  );

  useFormulaAutoFit(bodyRef, display, html);

  const showCopy = display && copyable !== false;

  const handleCopyLatex = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const ok = await copyTextToClipboard(toCleanLatex(tex));
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    },
    [tex],
  );

  if (display) {
    if (!showCopy && !eqNum) {
      return (
        <div
          ref={bodyRef}
          className={`formula-display-fit${className ? ` ${className}` : ''}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return (
      <div className={`formula-copy-wrap${eqNum ? ' has-eq-num' : ''}${className ? ` ${className}` : ''}`}>
        <div ref={bodyRef} className="formula-copy-body" dangerouslySetInnerHTML={{ __html: html }} />
        {eqNum && (
          <span
            className="formula-eq-num num"
            aria-label={`式 ${eqNum}`}
            title={`教材公式编号：式 (${eqNum})`}
          >
            ({eqNum})
          </span>
        )}
        {showCopy && (
          <button
            type="button"
            className={`formula-copy-btn${copied ? ' is-copied' : ''}`}
            onClick={handleCopyLatex}
            aria-label={eqNum ? `复制式 (${eqNum}) 的 LaTeX 源码` : '复制公式 LaTeX 源码'}
            title="复制标准 LaTeX 公式（已去除色彩宏，可直接用于论文或笔记）"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            <span>{copied ? '已复制' : 'LaTeX'}</span>
          </button>
        )}
      </div>
    );
  }
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});
