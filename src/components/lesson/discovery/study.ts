import type { ReactNode } from 'react';
import { inquiries } from '../../../data/inquiries.ts';

export type Pair = [string, string];
export type Positions = [number, number, number];
type Mark = number | [number, string];
export interface Axis {
  name: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  start: number;
  marks: [number, string][];
  choices?: string[];
  displayOnly?: boolean;
}
export interface Picture {
  x: number;
  y: number;
  z: number;
  t: number;
  set: (index: number, value: number) => void;
  setXY: (x: number, y: number) => void;
}
export interface Study {
  id: string;
  lead: string;
  axes: [Axis, Axis?, Axis?];
  primary?: number;
  period?: number;
  /** Relative clock rate when a common physical time step spans different fractions of a cycle. */
  cycleRate?: (x: number) => number;
  picture: (props: Picture) => ReactNode;
  readings: (x: number, y: number, z: number) => Pair[];
  notice: (x: number, y: number, z: number) => Pair;
  caption: string;
  // Question, physical step, optional equation, limits and next observation.
  why: [string, string, string, string];
  test: [string, string];
  next: Pair;
}

export function studyClock(study: Study, x: number) {
  const rate = study.cycleRate?.(x) ?? 1;
  return { periodMs: (study.period ?? 1) / rate, step: rate / 8 };
}

export const rad = Math.PI / 180,
  tau = 2 * Math.PI;

// 3.3 and 7.5 use one clock. Positive δ means y leads x under exp(+jωt).
// The drawing maps positive y upward by subtracting it from the SVG ordinate.
export function polarizationAt(t: number, delta: number, yPeak = 1) {
  return [Math.cos(tau * t), yPeak * Math.cos(tau * t + delta)] as const;
}
export const { sin, cos, sqrt, abs, exp, log10, atan2, acos, asin, PI: pi, hypot } = Math;
export const clip = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const span = (count: number) => Array.from({ length: count }, (_, i) => i);
export const n = (x: number, digits = 2) => String(Number(x.toFixed(digits))).replace('-', '−');
export const pct = (x: number, digits = 1) => n(100 * x, digits) + '%';
export const deg = (x: number, digits = 1) => n(x, digits) + '°';
export const db = (p: number) => 10 * log10(p);
export const lin = (d: number) => 10 ** (d / 10);
export const at = (id: string, x: number) => inquiries.get(id)!.evaluate(x);
export const sinc = (x: number) => (abs(x) < 1e-10 ? 1 : sin(pi * x) / (pi * x));
export function unitValue(x: number, unit: string) {
  return n(x, 6) + (unit ? (/^[°%]/.test(unit) ? '' : ' ') + unit : '');
}

export function dial(name: string, unit: string, bounds: [number, number, number, number], marks: Mark[]): Axis {
  const [min, max, step, start] = bounds;
  return {
    name,
    unit,
    min,
    max,
    step,
    start,
    marks: marks.map(m => (typeof m === 'number' ? [m, unitValue(m, unit)] : m)),
  };
}
export function choose(name: string, choices: string[], start = 0): Axis {
  return {
    name,
    unit: '',
    min: 0,
    max: choices.length - 1,
    step: 1,
    start,
    choices,
    marks: choices.map((s, i) => [i, s]),
  };
}
// Keep the selected view when restoring a note, but never call a change
// of plotting scale a change in the underlying physical conditions.
export const view = (axis: Axis): Axis => ({ ...axis, displayOnly: true });
// Keep the primary physical variable on exactly the exercise's original scale.
export function axis(id: string, marks: Mark[], start?: number, label?: string, unit?: string): Axis {
  const q = inquiries.get(id)!;
  const [name, suffix = ''] = q.input.split(' / ');
  return dial(label ?? name, unit ?? suffix, [q.min, q.max, q.step, start ?? q.reference], marks);
}
export const axisText = (a: Axis, value: number) => a.choices?.[value] ?? unitValue(value, a.unit);
export function stepTo(a: Axis, value: number) {
  const nearest = a.min + Math.round((value - a.min) / a.step) * a.step;
  return Number(clip(nearest, a.min, a.max).toFixed(8));
}
export function positions(
  s: Study,
  x = s.axes[0].start,
  y = s.axes[1]?.start ?? 0,
  z = s.axes[2]?.start ?? 0,
): Positions {
  return [x, y, z];
}
export function studyPositions(s: Study, x: number, o?: import('../observation.ts').Observation): Positions {
  return o?.kind === 'instrument' && o.section === s.id ? positions(s, x, o.y, o.z) : positions(s, x);
}
export function tabulate(s: Study, p: Positions) {
  const inputs: Pair[] = [];
  s.axes.forEach((a, i) => {
    if (a) inputs.push([a.name, axisText(a, p[i])]);
  });
  return { inputs, readings: s.readings(...p), key: s.caption };
}
