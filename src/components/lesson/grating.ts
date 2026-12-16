import { gratingLobeMaxSpacing, uniformUlaAf } from '../../kernel/array/arrayPhysics.ts';

const rad = Math.PI / 180;
const eps = 1e-10;
export const gratingCount = 12;
export const gratingPresets = [.5, .7, .9];

// Front half-plane. In this opening 0 <= theta0 <= 90°, .5 <= d/lambda <= 1.
// Check *all* visible integer orders, including the far endpoint at endfire.
export function gratingReading(angle: number, spacing: number) {
  const main = Math.sin(angle * rad);
  const limit = gratingLobeMaxSpacing(angle);
  const left = main - 1 / spacing;
  const copies: { m: number; u: number; angle: number; edge: boolean }[] = [];
  const first = Math.ceil((-1 - main) * spacing - eps);
  const last = Math.floor((1 - main) * spacing + eps);
  for (let m = first; m <= last; m++) {
    if (!m) continue;
    const u = Math.min(1, Math.max(-1, main + m / spacing));
    copies.push({ m, u, angle: Math.asin(u) / rad, edge: Math.abs(Math.abs(u) - 1) < eps });
  }
  return { main, left, limit, copies, touches: Math.abs(spacing - limit) < eps };
}

export function beamAmplitude(u: number, main: number, spacing: number) {
  return uniformUlaAf(gratingCount, 2 * Math.PI * spacing * (u - main));
}

// The phase of each incoming signal relative to element 0, in cycles.
export function phaseTurns(n: number, u: number, spacing: number) {
  const turns = n * u * spacing;
  return Math.abs(turns - Math.round(turns)) < eps ? 0 : turns - Math.floor(turns);
}

export function dragCopy(main: number, u: number) {
  if (Math.abs(u + 1) < .025) return 1 / (1 + main);
  if (u >= main - 1) return 1;
  return Math.max(.5, Math.round(1000 / (main - u)) / 1000);
}

export function signedAngle(value: number) {
  const v = Number(value.toFixed(2));
  return (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v) + '°';
}

export function spacingLabel(spacing: number) {
  if (Math.abs(spacing - 2 / 3) < eps) return '⅔ λ';
  return spacing.toFixed(Math.abs(spacing * 100 - Math.round(spacing * 100)) < eps ? 2 : 4) + ' λ';
}

export function gratingSummary(angle: number, spacing: number) {
  const { left, limit, copies } = gratingReading(angle, spacing);
  const result = copies.length ? '等高峰还出现在 ' + copies.map(p => signedAngle(p.angle)).join('、')
    : '可见区内没有别的等高峰';
  return '12 元理想等幅线阵指向 ' + signedAngle(angle) + '，间距 ' + spacingLabel(spacing) +
    '。左侧第一个复制峰在 u = ' + left.toFixed(4) + '，' + result +
    '。计入端射方向时，d/λ 须严格小于临界值（约 ' + limit.toFixed(4) + '）才能排除栅瓣。';
}
