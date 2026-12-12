import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MathProse } from '../RichText.tsx';

interface ReconcileCardProps {
  title: string;
  leftLabel: string;
  leftValue: string;
  leftSub?: string;
  rightLabel: string;
  rightValue: string;
  rightSub?: string;
  matches: boolean;
  deltaText?: string;
  mismatchTitle?: string;
  mismatchReason?: string;
  matchNote?: string;
}

/**
 * Chapter 8 Iron Rule #1 Component: "两种算法，一个数" (Two Algorithms, One Number).
 * Displays two independent computational paths side-by-side with live `=` / `≠` indicator
 * and expandable explanation whenever physical assumptions diverge.
 */
export function ReconcileCard({
  title,
  leftLabel,
  leftValue,
  leftSub,
  rightLabel,
  rightValue,
  rightSub,
  matches,
  deltaText,
  mismatchTitle = '为什么对不上？',
  mismatchReason,
  matchNote,
}: ReconcileCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <MathProse>
    <div className={`reconcile-card${matches ? '' : ' mismatch'}`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>
          核验卡 · {title}
        </span>
        {deltaText && (
          <span
            className="num"
            style={{
              fontSize: 11,
              color: matches ? 'var(--c-ok)' : 'var(--c-warn)',
              fontWeight: 500,
            }}
          >
            {deltaText}
          </span>
        )}
      </div>

      <div className="reconcile-grid">
        <div className="reconcile-side">
          <span className="lbl">{leftLabel}</span>
          <span className="val">{leftValue}</span>
          {leftSub && <span className="lbl num">{leftSub}</span>}
        </div>

        <div
          className="reconcile-eq"
          title={matches ? '两种独立算法一致' : '两种算法出现分歧'}
          aria-label={matches ? '两种算法一致' : '两种算法不一致'}
        >
          {matches ? '=' : '≠'}
        </div>

        <div className="reconcile-side" style={{ textAlign: 'right' }}>
          <span className="lbl">{rightLabel}</span>
          <span className="val">{rightValue}</span>
          {rightSub && <span className="lbl num">{rightSub}</span>}
        </div>
      </div>

      {matches && matchNote && (
        <div style={{ fontSize: 12, color: 'var(--c-ink3)', lineHeight: '18px' }}>
          {matchNote}
        </div>
      )}

      {!matches && mismatchReason && (
        <div>
          <button
            type="button"
            className="ibtn sm ghost"
            style={{ padding: '0 6px', height: 24, color: 'var(--c-warn)' }}
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {mismatchTitle}
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {expanded && (
            <div
              style={{
                marginTop: 6,
                padding: '8px 10px',
                borderRadius: 6,
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule)',
                fontSize: 12,
                lineHeight: '20px',
                color: 'var(--c-ink)',
              }}
            >
              {mismatchReason}
            </div>
          )}
        </div>
      )}
    </div>
      </MathProse>
  );
}
