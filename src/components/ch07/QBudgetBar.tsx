import { useId } from 'react';
import { QBudgetResult } from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';

interface QBudgetBarProps {
  q: QBudgetResult;
  maxInvQ?: number; // reference scale for bar total length so bandwidth changes visibly!
  compact?: boolean;
}

/**
 * Chapter 7 core signature visual (§4 & §5.4):
 * Horizontal 3-segment "Loss Bar" where each segment length ∝ 1/Q_i.
 * - Total bar length ∝ 1/Q_t ∝ VSWR<=2 bandwidth
 * - Radiation segment share = Q_t / Q_rad = Radiation Efficiency η_rad
 * One bar reads BOTH bandwidth and radiation efficiency simultaneously.
 */
export function QBudgetBar({ q, maxInvQ = 0.06, compact = false }: QBudgetBarProps) {
  const uid = useId();
  const scaleRef = Math.max(maxInvQ, q.invQT * 1.05);
  const totalPct = Math.min(100, (q.invQT / scaleRef) * 100);
  const radPctOfBar = q.invQT > 0 ? (q.invQRad / q.invQT) * 100 : 0;
  const dPctOfBar = q.invQT > 0 ? (q.invQD / q.invQT) * 100 : 0;
  const cPctOfBar = Math.max(0, 100 - radPctOfBar - dPctOfBar);

  return (
    <MathProse>
    <div
      style={{
        padding: compact ? '10px 12px' : '14px 16px',
        background: 'var(--c-sunk)',
        borderRadius: 8,
        border: '1px solid var(--c-rule)',
        display: 'grid',
        gap: 8,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
          Q 值损耗条（段长 ∝ 1/Qᵢ · 总长 ∝ 带宽 · 蓝段占比 = 辐射效率）
        </span>
        <span className="num" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
          FBW = <strong style={{ color: 'var(--c-ink)' }}>{q.fbwPct.toFixed(2)}%</strong>（{q.bwMhz.toFixed(1)} MHz）
          　|　η_rad = <strong style={{ color: q.etaRadPct < 55 ? 'var(--c-warn)' : 'var(--c-beam)' }}>{q.etaRadPct.toFixed(1)}%</strong>（{q.etaRadDb.toFixed(2)} dB）
        </span>
      </div>

      {/* Outer track shows absolute 1/Q_t (bandwidth length) */}
      <div
        style={{
          position: 'relative',
          height: compact ? 22 : 28,
          background: 'var(--c-panel)',
          border: '1px solid var(--c-rule2)',
          borderRadius: 5,
          overflow: 'hidden',
        }}
        role="img"
        aria-label={`总带宽 ${q.fbwPct.toFixed(2)}%，其中辐射占比 ${q.etaRadPct.toFixed(1)}%，介质损耗占比 ${(q.etaD * 100).toFixed(1)}%，导体损耗占比 ${(q.etaC * 100).toFixed(1)}%`}
      >
        <svg width="100%" height="100%" preserveAspectRatio="none">
          <defs>
            <pattern id={`ch07-hatch-d-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="color-mix(in srgb, var(--c-reactive) 24%, var(--c-panel))" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-reactive)" strokeWidth="2" />
            </pattern>
            <pattern id={`ch07-dots-c-${uid}`} width="5" height="5" patternUnits="userSpaceOnUse">
              <rect width="5" height="5" fill="color-mix(in srgb, var(--c-reactive) 14%, var(--c-panel))" />
              <circle cx="2.5" cy="2.5" r="1.1" fill="var(--c-reactive)" />
            </pattern>
          </defs>
          {/* Radiation segment */}
          <rect
            x="0%"
            y="0"
            width={`${((totalPct * radPctOfBar) / 100).toFixed(2)}%`}
            height="100%"
            fill="var(--c-beam)"
          />
          {/* Dielectric loss segment */}
          <rect
            x={`${((totalPct * radPctOfBar) / 100).toFixed(2)}%`}
            y="0"
            width={`${((totalPct * dPctOfBar) / 100).toFixed(2)}%`}
            height="100%"
            fill={`url(#ch07-hatch-d-${uid})`}
          />
          {/* Conductor loss segment */}
          <rect
            x={`${((totalPct * (radPctOfBar + dPctOfBar)) / 100).toFixed(2)}%`}
            y="0"
            width={`${((totalPct * cPctOfBar) / 100).toFixed(2)}%`}
            height="100%"
            fill={`url(#ch07-dots-c-${uid})`}
          />
        </svg>
      </div>

      {/* Legend with live percentages & Q values */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          fontSize: 12,
          color: 'var(--c-ink2)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 10, borderRadius: 2, background: 'var(--c-beam)', display: 'inline-block' }} />
          辐射出口 1/Q_rad：
          <span className="num">Q_rad={q.qRad.toFixed(1)}（{q.etaRadPct.toFixed(1)}%）</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 12,
              height: 10,
              borderRadius: 2,
              border: '1px solid var(--c-reactive)',
              background: 'repeating-linear-gradient(45deg, var(--c-reactive), var(--c-reactive) 2px, transparent 2px, transparent 4px)',
              display: 'inline-block',
            }}
          />
          介质发热 1/Q_d：
          <span className="num">Q_d={q.qD > 9999 ? '∞' : q.qD.toFixed(0)}（{(q.etaD * 100).toFixed(1)}%）</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 12,
              height: 10,
              borderRadius: 2,
              border: '1px solid var(--c-reactive)',
              background: 'radial-gradient(var(--c-reactive) 1px, transparent 1px)',
              backgroundSize: '4px 4px',
              display: 'inline-block',
            }}
          />
          铜箔发热 1/Q_c：
          <span className="num">Q_c={q.qC.toFixed(0)}（{(q.etaC * 100).toFixed(1)}%）</span>
        </span>
      </div>
    </div>
      </MathProse>
  );
}
