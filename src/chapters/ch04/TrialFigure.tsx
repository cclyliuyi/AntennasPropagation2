import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { dipoleMetrics, dipolePattern } from '../../kernel/wire/dipole.ts';

// Both experiments use the same half-wave reference and measure elevation from the horizon.
export const halfWave = dipoleMetrics(.5);
export const degrees = Math.PI / 180;
export const blue = 'var(--w-blue)', orange = 'var(--w-orange)';
export const ink = 'var(--w-ink)', muted = 'var(--w-muted)', rule = 'var(--w-line)', paper = 'var(--w-paper)';
export const halfWavePower = (elevation: number) => dipolePattern(.5, Math.PI / 2 - elevation) ** 2;

export function useFigureWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const target = ref.current;
    if (!target || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** Polar radius is proportional to power density, with a common physical scale across the two traces. */
export function powerContour(cx: number, cy: number, unit: number, power: (elevation: number) => number, upperOnly = false) {
  const points: string[] = [];
  for (let i = 0; i <= (upperOnly ? 180 : 360); i++) {
    const e = i * degrees, r = unit * power(e);
    points.push((cx + r * Math.cos(e)).toFixed(2) + ',' + (cy - r * Math.sin(e)).toFixed(2));
  }
  return 'M' + points.join('L') + 'Z';
}

/** Current arrows run along z. The free space and mirror drawings share the same positive direction. */
export function CurrentArrow({ x, from, to, color = blue }: { x: number; from: number; to: number; color?: string }) {
  const head = Math.min(6, Math.abs(to - from) * .55), tail = to - Math.sign(to - from) * head;
  return <g>
    <line x1={x} y1={from} x2={x} y2={tail} stroke={color} strokeWidth="2" />
    <path d={`M${x} ${to} L${x - head * .6} ${tail} h${head * 1.2} Z`} fill={color} />
  </g>;
}

export function LengthOrAngle({
  name, display, min, max, value, step, labels, change,
}: {
  name: string;
  display: string;
  min: number;
  max: number;
  value: number;
  step: number;
  labels: [string, string, string];
  change: (next: number) => void;
}) {
  return <label className="wt-slider">
    <span>{name} <b>{display}</b></span>
    <span>
      <input type="range" min={min} max={max} step={step} value={value}
        style={{ '--wt-progress': (100 * (value - min) / (max - min)) + '%' } as CSSProperties}
        aria-label={name} aria-valuetext={display} onChange={event => change(event.currentTarget.valueAsNumber)} />
      <span className="wt-ticks" aria-hidden="true">{labels.map(t => <span key={t}>{t}</span>)}</span>
    </span>
  </label>;
}
