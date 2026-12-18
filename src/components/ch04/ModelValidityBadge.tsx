import { useState } from 'react';
import { AlertTriangle, Info, Compass } from 'lucide-react';
import type { WireLineageStage } from '../../data/ch04Data.ts';
import { MathProse } from '../RichText.tsx';

interface ModelValidityBadgeProps {
  modelValid?: boolean;
  label?: string;
  scopeNote?: string;
  invalidReason?: string;
  shapeId?: WireLineageStage['id'];
  shapeLabel?: string;
  jumpTitle?: string;
  onJumpToLineage?: () => void;
}

/**
 * Iron Rule #1 (§0.1): Every sandbox using the sinusoidal current + induced-EMF model
 * MUST permanently display a "正弦电流模型" badge (amber when modelValid === false)
 * that expands on click to show applicability boundaries.
 */
export function ModelValidityBadge({
  modelValid = true,
  label = '正弦电流模型',
  scopeNote = '基于正弦电流假设 + 感应电动势法（一阶细线模型）。适用范围：导线半径 a/λ ≤ 0.01，且全长远离波长整数倍（min |L/λ − n| ≥ 0.08）。接近 L = nλ 时馈电点为电流节点，模型输入阻抗失真。',
  invalidReason = '当前参数超出正弦电流模型可信区间（L 接近 λ 的整数倍或 a/λ > 0.01），输入端阻抗读数不可信！',
  shapeLabel,
  jumpTitle = '回到本节工程图谱查看实物与应用',
  onJumpToLineage,
}: ModelValidityBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <MathProse>
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', position: 'relative' }}>
      {shapeLabel && onJumpToLineage && (
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={onJumpToLineage}
          title={jumpTitle}
          style={{ height: 24, padding: '0 8px', fontSize: 11, color: 'var(--c-ink2)' }}
        >
          <Compass size={12} />
          <span>{shapeLabel}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          height: 24,
          padding: '0 9px',
          borderRadius: 6,
          fontSize: 11,
          fontWeight: 600,
          fontFamily: 'var(--f-ui)',
          cursor: 'pointer',
          border: `1.5px solid ${modelValid ? 'var(--c-approx)' : 'var(--c-warn)'}`,
          background: modelValid
            ? 'color-mix(in srgb, var(--c-approx) 12%, var(--c-panel))'
            : 'color-mix(in srgb, var(--c-warn) 18%, var(--c-panel))',
          color: modelValid ? 'var(--c-approx)' : 'var(--c-warn)',
        }}
      >
        {modelValid ? <Info size={12} /> : <AlertTriangle size={12} />}
        <span>{modelValid ? label : `${label} · 模型在此不可信`}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 30,
            right: 0,
            zIndex: 30,
            width: 320,
            maxWidth: '86vw',
            padding: '10px 12px',
            borderRadius: 8,
            border: `1px solid ${modelValid ? 'var(--c-approx)' : 'var(--c-warn)'}`,
            background: 'var(--c-panel)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.14)',
            fontSize: 12,
            lineHeight: '19px',
            color: 'var(--c-ink2)',
          }}
        >
          <div style={{ fontWeight: 700, color: modelValid ? 'var(--c-approx)' : 'var(--c-warn)', marginBottom: 4 }}>
            {modelValid ? `${label} · 适用边界` : '⚠ 模型在此区间不可信'}
          </div>
          <div>{scopeNote}</div>
          {!modelValid && (
            <div style={{ marginTop: 6, padding: '6px 8px', borderRadius: 5, background: 'color-mix(in srgb, var(--c-warn) 12%, var(--c-paper))', color: 'var(--c-warn)', fontWeight: 600 }}>
              {invalidReason}
            </div>
          )}
        </div>
      )}
    </div>
      </MathProse>
  );
}
