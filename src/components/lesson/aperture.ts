import { linePatternClosedForm } from '../../kernel/aperture/line.ts';
import type { Observation } from './observation.ts';

export type ApertureState = Extract<Observation, { kind: 'aperture' }>;
export const firstPair: ApertureState = { kind: 'aperture', pair: .125, cosine: false };
export const apertureWidth = 4;
const tau = 2 * Math.PI;

export function apertureAngle(delta: number) {
  return Math.asin(delta / apertureWidth) * 360 / tau;
}

export function pairReading(delta: number, { pair, cosine }: ApertureState) {
  // The uniform aperture is the reference in the exercise. Each pattern is
  // normalized to its own broadside field; the two selected strips are not.
  const weight = (s: number) => cosine ? Math.sin(Math.PI * s) : 1;
  const left = weight(pair);
  const right = weight(pair + .5);
  const step = Math.PI * delta;
  const resultant = Math.hypot(left + right * Math.cos(step), right * Math.sin(step));
  const uniform = linePatternClosedForm('uniform', delta);
  const all = cosine ? linePatternClosedForm('cosine', delta) : uniform;
  return {
    left, right, step, uniform, all,
    pairAmplitude: resultant < 1e-12 ? 0 : resultant,
  };
}

// Integral over [0,s] of exp(j 2π p t). Writing the result in terms of
// sinc keeps the on-axis and ±1/2 limits well-conditioned.
function arc(s: number, p: number) {
  const a = Math.PI * s * p;
  const length = s * (Math.abs(a) < 1e-10 ? 1 : Math.sin(a) / a);
  return { x: length * Math.cos(a), y: length * Math.sin(a) };
}

function accumulatedField(s: number, p: number, cosine: boolean) {
  if (!cosine) return arc(s, p);
  // Centred cosine becomes sin(πs) when measured from the left edge.
  // Resolve it into two exponential waves, then normalize by ∫sin(πs) ds = 2/π.
  const hi = arc(s, p + .5), lo = arc(s, p - .5);
  return { x: Math.PI / 4 * (hi.y - lo.y), y: Math.PI / 4 * (lo.x - hi.x) };
}

// Discrete and continuous sums use their respective broadside fields, so
// both start at the same scale when comparing an aperture and an array.
export function accumulateAperture(delta: number, n: number | null, cosine = false) {
  if (n === null) return Array.from({ length: 193 }, (_, i) => accumulatedField(i / 192, delta, cosine));
  const points = [{ x: 0, y: 0 }];
  const weights = Array.from({ length: n }, (_, i) => cosine ? Math.sin(Math.PI * (i + .5) / n) : 1);
  const sum = weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    const a = tau * delta * (i + .5) / n;
    const length = weights[i] / sum;
    points.push({ x: points[i].x + length * Math.cos(a), y: points[i].y + length * Math.sin(a) });
  }
  return points;
}

export function apertureSummary(delta: number, state: ApertureState) {
  const f = pairReading(delta, state);
  return '宽 4 λ 的矩形口径，观察角 ' + apertureAngle(delta).toFixed(2) +
    '°，两端路差 ' + delta + ' λ。所选两处距左边缘分别为口径宽度的 ' +
    Number(state.pair.toFixed(3)) + ' 和 ' + Number((state.pair + .5).toFixed(3)) +
    ' 倍，贡献相差 ' + Number((180 * delta).toFixed(1)) + '°。' +
    (state.cosine ? '余弦照明' : '均匀照明') + '下，两处的合成场幅为中心一条的 ' + f.pairAmplitude.toFixed(3) +
    ' 倍，整个口径相对于该照明正前方的场幅为 ' +
    f.all.toFixed(3) + '。公式练习固定均匀照明。';
}
