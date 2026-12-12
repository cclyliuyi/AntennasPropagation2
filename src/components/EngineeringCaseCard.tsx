import { memo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { EngineeringCaseSpec } from '../data/engineeringCasesData.ts';
import { Formula } from './Formula.tsx';
import { RichText } from './RichText.tsx';

interface EngineeringCaseCardProps {
  spec: EngineeringCaseSpec;
  onApplyPreset?: () => void;
}

/**
 * Editorial engineering case & electromagnetic ethics callout block.
 * Follows paper-ink discipline: hairline all-around border, quiet metadata separator,
 * tabular numbers, zero pills, zero thick left accent stripes.
 */
export const EngineeringCaseCard = memo(function EngineeringCaseCard({ spec, onApplyPreset }: EngineeringCaseCardProps) {
  return (
    <aside
      className="eng-case-card"
      aria-label={`工程案例：${spec.title}`}
      data-case-id={spec.id}
    >
      <div className="eng-case-head">
        <span className="eng-case-kicker">
          {spec.categoryLabel} · {spec.standardRef}
        </span>
        {onApplyPreset && spec.presetLabel && (
          <button
            type="button"
            className="ibtn sm pri eng-case-preset-btn"
            onClick={onApplyPreset}
          >
            <SlidersHorizontal size={13} />
            <span>{spec.presetLabel}</span>
          </button>
        )}
      </div>

      <h3 className="eng-case-title">
        <RichText text={spec.title} />
      </h3>

      <p className="eng-case-prose">
        <RichText text={spec.summary} />
      </p>

      <div className="eng-case-metrics">
        {spec.metrics.map((m) => (
          <div key={m.label} className="eng-case-metric">
            <span className="eng-case-metric-lb">{m.label}</span>
            <strong className="num eng-case-metric-val">{m.value}</strong>
          </div>
        ))}
      </div>

      <div className="eng-case-formula">
        <Formula tex={spec.formulaTex} display eqNum={spec.id} />
      </div>

      <p className="eng-case-prose">
        <strong>物理模型对应：</strong>
        <RichText text={spec.physicsBridge} />
      </p>

      <p className="eng-case-ethics">
        <strong>工程伦理与规范要求：</strong>
        <RichText text={spec.ethicsOrEngineeringTakeaway} />
      </p>
    </aside>
  );
});
