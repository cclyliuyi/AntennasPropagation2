import { Fragment, type ReactNode } from 'react';
import { useProbeTrack } from '../useProbeTrack.ts';
import { rotaryDrag } from '../rotaryDrag.ts';
import { abs, clip, cos, sin, tau, span, atan2, hypot, rad } from './study.ts';
import type { PointerEvent } from 'react';

export const mint = '#77f2d3',
  gold = '#ffcb88',
  pale = '#e0f4ee',
  grey = '#adcfcc',
  blue = '#a7c5ff',
  rose = '#ffaca5',
  grid = '#9bceca5e',
  deep = '#0c3239';
export const many = (count: number, paint: (i: number) => ReactNode) =>
  span(count).map(i => <Fragment key={i}>{paint(i)}</Fragment>);
export const txt = (
  x: number,
  y: number,
  content: ReactNode,
  fill = pale,
  size = 17,
  anchor: 'middle' | 'start' | 'end' = 'middle',
) => (
  <text x={x} y={y} fill={fill} fontSize={size} textAnchor={anchor}>
    {content}
  </text>
);
export const left = (x: number, y: number, content: ReactNode, fill = pale, size = 17) =>
  txt(x, y, content, fill, size, 'start');
export const right = (x: number, y: number, content: ReactNode, fill = pale, size = 17) =>
  txt(x, y, content, fill, size, 'end');
export const line = (x1: number, y1: number, x2: number, y2: number, color = grid, width = 1.5, dash?: string) => (
  <line
    x1={x1}
    x2={x2}
    y1={y1}
    y2={y2}
    stroke={color}
    strokeWidth={width}
    strokeDasharray={dash}
    strokeLinecap="round"
  />
);
export const dash = (x1: number, y1: number, x2: number, y2: number, c = grey, w = 1.5) =>
  line(x1, y1, x2, y2, c, w, '5 5');
export const dot = (cx: number, cy: number, fill = gold, r = 6.5, stroke = deep) => (
  <circle cx={cx} cy={cy} fill={fill} r={r} stroke={stroke} strokeWidth="1.5" />
);
export const ring = (x: number, y: number, r: number, color = grid, width = 1.4, fill = 'none') => (
  <circle cx={x} cy={y} r={Math.max(0, r)} stroke={color} strokeWidth={width} fill={fill} />
);
export const box = (x: number, y: number, w: number, h: number, fill = deep, stroke = grid, corner = 3) => (
  <rect
    x={x}
    y={y}
    width={Math.max(0, w)}
    height={Math.max(0, h)}
    rx={corner}
    stroke={stroke}
    strokeWidth="1.4"
    fill={fill}
  />
);
export const path = (d: string, color = pale, width = 2, fill = 'none', dash?: string) => (
  <path
    d={d}
    fill={fill}
    stroke={color}
    strokeWidth={width}
    strokeDasharray={dash}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);
export function arrow(x: number, y: number, u: number, v: number, color = mint, width = 2.7) {
  const len = hypot(u - x, v - y);
  if (len < 0.25) return null;
  const a = Math.min(0.45 * len, 9 + width / 2);
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + atan2(v - y, u - x) / rad + ')'}>
      {line(0, 0, len - a * 0.55, 0, color, width)}
      {path('M' + len + ' 0l-' + a + ' ' + a * 0.48 + 'v-' + a * 0.96 + 'z', color, 1, color)}
    </g>
  );
}
export function measure(x: number, end: number, y: number, label: string, c = grey) {
  return (
    <g>
      {line(x, y, end, y, c)}
      {line(x, y - 5, x, y + 5, c)}
      {line(end, y - 5, end, y + 5, c)}
      {txt((x + end) / 2, y + 21, label, c, 16)}
    </g>
  );
}
export function curve(
  fn: (t: number) => readonly [number, number],
  color = mint,
  width = 2.7,
  count = 152,
  dashes?: string,
  fill = 'none',
) {
  const points = span(count + 1)
    .map(i => {
      const [x, y] = fn(i / count);
      return x.toFixed(2) + ',' + y.toFixed(2);
    })
    .join(' ');
  return (
    <polyline
      points={points}
      fill={fill}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashes}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}
// Draw f(t) over t ∈ [0,1]. Positive amplitudes point up on the page.
export function wave(
  x: number,
  base: number,
  w: number,
  scale: number,
  f: (t: number) => number,
  c = mint,
  dashed = false,
  count = 160,
) {
  return curve(t => [x + w * t, base - scale * f(t)], c, dashed ? 2 : 2.7, count, dashed ? '5 5' : undefined);
}
export function ruler(x: number, end: number, y: number, ticks: (string | number)[], c = grey) {
  const dx = (end - x) / (ticks.length - 1);
  return (
    <g>
      {line(x, y, end, y, c)}
      {many(ticks.length, i => (
        <>
          {line(x + i * dx, y - 4, x + i * dx, y + 4, c)}
          {txt(x + i * dx, y + 23, ticks[i], c, 15)}
        </>
      ))}
    </g>
  );
}
export function bar(
  x: number,
  y: number,
  width: number,
  fraction: number,
  color = mint,
  ref?: number,
  height = 12,
) {
  return (
    <g>
      {box(x, y, width, height, '#092b34', grid, 2)}
      {box(x, y, width * clip(fraction), height, color, 'none', 2)}
      {ref !== undefined && line(x + width * clip(ref), y - 5, x + width * clip(ref), y + height + 5, pale, 2)}
    </g>
  );
}
export function dialFace(x: number, y: number, r: number, degrees: number, c = gold, magnitude = 1, ref?: number) {
  const tip = (a: number, k = 1) => [x + r * k * cos(a * rad), y - r * k * sin(a * rad)] as const;
  return (
    <g>
      {ring(x, y, r, grid, 1.5, '#0d3339')}
      {line(x - r, y, x + r, y)}
      {line(x, y - r, x, y + r)}
      {ref !== undefined && dash(x, y, ...tip(ref), grey, 2)}
      {arrow(x, y, ...tip(degrees, magnitude), c, 3)}
      {dot(x, y, pale, 3)}
    </g>
  );
}
export function polar(
  x: number,
  y: number,
  r: number,
  f: (angle: number) => number,
  c = mint,
  ref = false,
  full = false,
) {
  return curve(
    t => {
      const angle = (t - 0.5) * (full ? tau : Math.PI);
      const a = f(angle);
      return [x + r * a * sin(angle), y - r * a * cos(angle)];
    },
    c,
    ref ? 1.8 : 2.6,
    360,
    ref ? '5 4' : undefined,
    ref ? 'none' : c + '19',
  );
}
export function polarGrid(x: number, y: number, r: number, full = false) {
  return (
    <g>
      {many(2, i => polar(x, y, r, () => (i + 1) / 2, grid, true, full))}
      {line(x - r, y, x + r, y)}
      {line(x, y - r, x, full ? y + r : y)}
      {!full &&
        many(4, i => {
          const a = ((i < 2 ? -1 : 1) * ((i % 2) + 1) * Math.PI) / 6;
          return dash(x, y, x + r * sin(a), y - r * cos(a), grid);
        })}
    </g>
  );
}
export function mast(x: number, base: number, h: number, c = grey) {
  return (
    <g>
      {path(
        'M' + (x - 9) + ' ' + base + 'l9 -' + h + ' 9 ' + h + 'm-17 -5 12 -' + h * 0.45 + 'h-8l12 ' + h * 0.45,
        c,
        1.8,
      )}
      {dot(x, base - h, c, 5)}
      {line(x - 14, base, x + 14, base, c, 2)}
    </g>
  );
}
export function pulse(x: number, base: number, width: number, amplitude: number, c = mint) {
  return curve(t => [x + (t - 0.5) * width, base - amplitude * Math.exp(-((t - 0.5) ** 2) * 54)], c, 2.8, 48);
}

type Area = { x: number; y: number; w: number; h: number; onMove: (px: number, py: number) => void };
function local(e: PointerEvent<SVGGElement>) {
  const matrix = e.currentTarget.getScreenCTM();
  return matrix ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : null;
}
// All interactions on the drawing are duplicated by native buttons or ranges below it.
function Rail({ x, y, w, h, onMove }: Area) {
  const bind = useProbeTrack(e => {
    const p = local(e);
    if (p) onMove(p.x, p.y);
  });
  return (
    <g {...bind} style={{ cursor: 'ew-resize' }}>
      <rect x={x - 9} y={y} width={w + 18} height={h} fill="transparent" />
    </g>
  );
}
export function track(x: number, y: number, w: number, h: number, set: (t: number) => void) {
  return <Rail x={x} y={y} w={w} h={h} onMove={px => set(clip((px - x) / w))} />;
}
export function Pad({ x, y, w, h, onMove }: Area) {
  const move = (e: PointerEvent<SVGGElement>) => {
    const p = local(e);
    if (p) onMove(p.x, p.y);
  };
  return (
    <g
      ref={rotaryDrag}
      style={{ cursor: 'grab' }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
      }}
    >
      <rect x={x} y={y} width={w} height={h} fill="transparent" />
    </g>
  );
}
export function tap(x: number, y: number, w: number, h: number, action: () => void) {
  return (
    <rect x={x} y={y} width={w} height={h} fill="transparent" style={{ cursor: 'pointer' }} onClick={action} />
  );
}
export const pointAt = (x: number, y: number, r: number, a: number) =>
  [x + r * sin(a * rad), y - r * cos(a * rad)] as const;
export function phasorChain(angles: number[], lengths: number[], cx: number, cy: number, w: number, h: number) {
  const points = [[0, 0]];
  for (const [i, a] of angles.entries()) {
    points.push([points[i][0] + lengths[i] * cos(a), points[i][1] - lengths[i] * sin(a)]);
  }
  const xs = points.map(p => p[0]),
    ys = points.map(p => p[1]);
  const bounds = (s: number[]) => [Math.min(...s), Math.max(...s)];
  const [x0, x1] = bounds(xs),
    [y0, y1] = bounds(ys);
  const scale = Math.min(w / Math.max(x1 - x0, 1), h / Math.max(y1 - y0, 1), 60);
  const pts = points.map(
    ([x, y]) => [cx + (x - (x0 + x1) / 2) * scale, cy + (y - (y0 + y1) / 2) * scale] as const,
  );
  const start = pts[0],
    end = pts[pts.length - 1];
  const sameLine = abs(end[1] - start[1]) < 0.01 && pts.every(p => abs(p[1] - start[1]) < 0.1);
  const shift = sameLine ? 12 : 0;
  return (
    <g>
      {many(angles.length, i => arrow(...pts[i], ...pts[i + 1], mint, 2.3))}
      {arrow(start[0], start[1] + shift, end[0], end[1] + shift, gold, 3)}
      {dot(...start, deep, 6, pale)}
      {dot(...end, gold, 4)}
    </g>
  );
}
