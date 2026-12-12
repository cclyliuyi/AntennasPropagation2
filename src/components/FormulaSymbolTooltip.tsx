import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Formula } from './Formula.tsx';
import { RichText } from './RichText.tsx';
import {
  SEMANTIC_ROLE_META,
  lookupFormulaSymbol,
  type FormulaSymbolEntry,
  type SemanticRole,
} from '../utils/formulaSymbols.ts';

interface PopoverState {
  entry: FormulaSymbolEntry;
  role: SemanticRole;
  anchorCenterX: number;
  anchorTop: number;
  anchorBottom: number;
  pinned: boolean;
}

const POPOVER_MAX_WIDTH = 304;
const VIEWPORT_MARGIN = 12;

/**
 * Global floating popover for all interactive colored formula variables & functions ([data-sym]).
 * Rendered via portal to document.body with fixed coordinates so .katex-display overflow never clips it.
 */
export function FormulaSymbolTooltip() {
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const clearHide = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const showForElement = (symEl: HTMLElement, pinned: boolean) => {
      clearHide();
      const symId = symEl.getAttribute('data-sym');
      if (!symId) return;
      const rect = symEl.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const rawRole = (symEl.getAttribute('data-role') ?? '') as SemanticRole;
      const entry = lookupFormulaSymbol(symId, symEl.textContent ?? undefined);
      const role: SemanticRole = rawRole in SEMANTIC_ROLE_META ? rawRole : entry.role;

      activeElRef.current = symEl;
      setPopover({
        entry,
        role,
        anchorCenterX: rect.left + rect.width / 2,
        anchorTop: rect.top,
        anchorBottom: rect.bottom,
        pinned,
      });
    };

    const scheduleHide = () => {
      clearHide();
      hideTimerRef.current = window.setTimeout(() => {
        setPopover((prev) => (prev?.pinned ? prev : null));
        activeElRef.current = null;
      }, 90);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      // Ignore hovering inside the popover itself so users can read peacefully
      if (target.closest('.fsym-popover')) {
        clearHide();
        return;
      }
      const symEl = target.closest<HTMLElement>('[data-sym]');
      if (symEl) {
        showForElement(symEl, false);
      } else if (activeElRef.current) {
        scheduleHide();
      }
    };

    const onPointerOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const related = e.relatedTarget;
      if (related instanceof Element && (related.closest('[data-sym]') || related.closest('.fsym-popover'))) {
        return;
      }
      if (activeElRef.current) {
        scheduleHide();
      }
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('.fsym-popover')) return;
      const symEl = target.closest<HTMLElement>('[data-sym]');
      if (symEl) {
        e.stopPropagation();
        if (activeElRef.current === symEl) {
          setPopover((prev) => (prev?.pinned ? null : prev ? { ...prev, pinned: true } : null));
        } else {
          showForElement(symEl, true);
        }
      } else {
        clearHide();
        activeElRef.current = null;
        setPopover(null);
      }
    };

    const onScrollOrResize = () => {
      clearHide();
      activeElRef.current = null;
      setPopover(null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearHide();
        activeElRef.current = null;
        setPopover(null);
      }
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerout', onPointerOut, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    return () => {
      clearHide();
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerout', onPointerOut, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  if (!popover || typeof document === 'undefined') return null;

  const vw = window.innerWidth;
  const estWidth = Math.min(POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);
  const placeBelow = popover.anchorTop < 168;
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(vw - estWidth - VIEWPORT_MARGIN, popover.anchorCenterX - estWidth / 2),
  );
  const caretOffset = Math.max(16, Math.min(estWidth - 16, popover.anchorCenterX - left));
  const top = placeBelow ? popover.anchorBottom + 10 : popover.anchorTop - 10;

  const roleMeta = SEMANTIC_ROLE_META[popover.role] ?? SEMANTIC_ROLE_META.geom;

  return createPortal(
    <div
      className={`fsym-popover ${placeBelow ? 'is-below' : 'is-above'}`}
      role="tooltip"
      data-testid="formula-symbol-popover"
      style={{
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${Math.round(estWidth)}px`,
        ['--fsym-accent' as string]: roleMeta.cssVar,
        ['--fsym-caret-x' as string]: `${Math.round(caretOffset)}px`,
      }}
    >
      <div className="fsym-pop-head">
        <span className="fsym-pop-sym" aria-hidden="true">
          <Formula tex={popover.entry.symbolTex} />
        </span>
        <div className="fsym-pop-title-wrap">
          <strong className="fsym-pop-name">{popover.entry.name}</strong>
          <span className="fsym-pop-role">
            <i className="fsym-pop-dot" />
            {roleMeta.label}
            {popover.entry.kind ? ` · ${popover.entry.kind}` : ''}
          </span>
        </div>
      </div>

      <p className="fsym-pop-meaning">
        <RichText text={popover.entry.meaning} />
      </p>

      {(popover.entry.unit || popover.entry.note) && (
        <div className="fsym-pop-meta">
          {popover.entry.unit && (
            <span className="fsym-pop-unit">
              <b>单位 / 量纲</b> <RichText text={popover.entry.unit} />
            </span>
          )}
          {popover.entry.note && (
            <span className="fsym-pop-note">
              <RichText text={popover.entry.note} />
            </span>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
