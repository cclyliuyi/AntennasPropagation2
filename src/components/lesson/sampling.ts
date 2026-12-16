import type { Observation } from './observation.ts';

export type SamplingState = Extract<Observation, { kind: 'sampling' }>;
export const firstScan: SamplingState = { kind: 'sampling', time: .125, extra: null, reveal: false };
export const stations = [0, 1, 2, 3, 4];
const tau = 2 * Math.PI;
const transverse = (degrees: number) => Math.sin(Math.PI * degrees / 180);
const clean = (v: number) => Math.abs(v) < 1e-11 ? 0 : v;

// Angle is the bearing of the source, measured to the right of the plane's
// normal. The wave coming FROM +θ propagates toward negative x.
// x and t are dimensionless coordinates x/λ and t/T.
export function sampleAt(x: number, t: number, degrees: number) {
  const shift = tau * x * transverse(degrees);
  const a = clean(Math.sin(tau * t + shift));
  const b = clean(Math.sin(tau * t - shift));
  // |A-B| = 2 |cos(2πt) sin(shift)|. A single zero need not last a cycle.
  const separation = clean(2 * Math.abs(Math.sin(shift)));
  return { x, a, b, separation, sameNow: clean(a - b) === 0, sameCycle: separation === 0 };
}

// A probe may slide over an existing position. That is a repeat measurement,
// not an independent sample, so the spatial count must stay at five.
export function scanPosition(x: number) {
  return Math.min(5, Math.max(0, Math.round(x * 20) / 20));
}

export function sampleScan(theta: number, time: number, extra: number | null) {
  const base = stations.map(x => sampleAt(x, time, theta));
  const added = extra === null ? null : sampleAt(extra, time, theta);
  const repeat = extra !== null && stations.includes(extra);
  const all = added && !repeat ? [...base, added] : base;
  return {
    base, added, repeat,
    sameNow: all.filter(s => s.sameNow).length,
    sameCycle: all.filter(s => s.sameCycle).length,
    count: all.length,
  };
}

export function samplingLimit(theta: number) {
  return 1 / (2 * transverse(theta));
}

export function sampleLabel(value: number, precision = 2) {
  const rounded = Number(value.toFixed(precision));
  return (rounded > 0 ? '+' : '') + rounded.toFixed(precision).replace('-', '−');
}

export function samplingSummary(theta: number, { time, extra, reveal }: SamplingState) {
  const { sameCycle, sameNow, added, count, repeat } = sampleScan(theta, time, extra);
  const result = '在同频等幅、原点同相的两次平面波实验中，来向为 ±' + theta +
    '°。原五点间距为 λ。' + (added ? '在 ' + extra + ' λ 补测，A 为 ' +
    sampleLabel(added.a, 4) + '，B 为 ' + sampleLabel(added.b, 4) + (repeat ? '。与原位置重合，仍只有五个不同的测点。' : '。') : '未补测。') +
    '上次定格在 ' + time.toFixed(3) + ' T，' + sameNow + '/' + count +
    ' 处瞬时值相同，' + sameCycle + '/' + count + ' 处整周期相同。';
  return result + (reveal ? '已显示模型插图中的连续场。' : '') +
    '仅凭这组点不能证明任意角度的场都能重建。';
}
