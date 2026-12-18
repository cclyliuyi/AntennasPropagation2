import { useState, type PointerEvent } from 'react';
import { fieldAt, type Street } from '../../chapters/ch12/channel.ts';
import { dbLabel } from '../../chapters/ch12/StreetContext.tsx';
import './probe.css';

export const dbText = dbLabel;

export function ProbeHeader({ s }: { s: Street }) {
  return (
    <div className="p12-read" data-no-math="true">
      <span>探针位置 {(100 * s.xM).toFixed(2)} cm</span>
      <span>频偏 {+s.offsetMHz.toFixed(4)} MHz</span>
      <strong>{dbText(fieldAt(s).power)}</strong>
    </div>
  );
}

// Keep the viewport stationary as the probe moves, even at either endpoint.
export function useProbeWindow(value: number, span: number, symmetric = false) {
  const [origin, setOrigin] = useState({ min: 0, span: 0 });
  const limit = symmetric ? 1000 : 100;
  if (origin.span !== span || value < origin.min - 1e-9 || value > origin.min + span + 1e-9) {
    const anchor = symmetric ? -span / 2 : 0;
    const min = Math.max(-limit, Math.min(limit - span, anchor + span * Math.floor((value - anchor) / span)));
    setOrigin({ min, span });
    return [min, min + span] as const;
  }
  return [origin.min, origin.min + span] as const;
}

export function fractions(e: PointerEvent<HTMLElement | SVGSVGElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  return {
    u: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
    v: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
  };
}
