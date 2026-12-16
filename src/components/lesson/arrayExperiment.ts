import { uniformUlaAf } from '../../kernel/array/arrayPhysics.ts';
import { c, cAdd, cAbs, cExpI } from '../../kernel/radiation/complex.ts';

const deg = Math.PI / 180;

// Same-phase point elements spaced λ/2. Angles are measured from broadside
// and restricted to the visible half of the ψ control (0..180°).
export const phaseFromLook = (theta: number) => 180 * Math.sin(theta * deg);
export const lookFromPhase = (psi: number) => Math.asin(psi / 180) / deg;

// Two adjacent sources separated by λ/2. Drop a perpendicular from the
// right source onto the left ray. Its foot separates the extra path from
// the equal paths. Coordinates here use wavelengths, with +y upward.
export function adjacentProjection(psi: number) {
  const theta = lookFromPhase(psi);
  const ux = Math.sin(theta * deg), uy = Math.cos(theta * deg);
  const extra = .5 * ux;
  return { theta, extra, hx: extra * ux, hy: extra * uy };
}

export function phaseFromRuler(wavelengths: number) {
  const phase = Math.max(0, Math.min(180, 360 * wavelengths));
  const tick = 45 * Math.round(phase / 45);
  return Math.abs(tick - phase) < 7 ? tick : Math.round(phase);
}

export function arrayChain(psi: number, count: number) {
  const points = [c(0)];
  for (let n = 0; n < count; n++) {
    points.push(cAdd(points[n], cExpI(n * psi * deg)));
  }
  const length = cAbs(points[count]);
  // Use a numerical tolerance well below the visual and input resolutions.
  const closed = length < 1e-12;
  return { points, length: closed ? 0 : length, normalized: closed ? 0 : length / count, closed };
}

// Keep all eight arrows on one scale while disconnecting elements.
export function chainLayout(psi: number, count: number) {
  const { points, closed: fullLoop } = arrayChain(psi, 8);
  const us = points.map(p => p.re), vs = points.map(p => p.im);
  const left = Math.min(...us), right = Math.max(...us);
  const low = Math.min(...vs), high = Math.max(...vs);
  const scale = Math.min(58, 318 / (right - left), 126 / (high - low || 1));
  const x0 = 279 - (right + left) * scale / 2;
  const y0 = 299 + (high + low) * scale / 2;
  const point = (n: number) => [x0 + scale * us[n], y0 - scale * vs[n]];
  const [endX, endY] = point(count);
  const length = Math.hypot(endX - x0, endY - y0);
  const collinear = psi === 0 || psi === 180 || count === 1;
  const offset = collinear ? 14 : 0;
  // Projection onto the screen has already inverted Im. Rotate the gold
  // vector by its screen-space direction, without a second inversion.
  const angle = Math.atan2(endY - y0, endX - x0) / deg;
  const closed = length < 1e-8;
  // The missing eighth vector lies exactly under the resultant at a
  // full-array null. Draw its dashed copy on a parallel guide.
  const separateLast = fullLoop && count === 7;
  return { points, point, x0, y0, endX, endY, scale, length, angle, collinear, offset, closed, separateLast };
}

export function uniformAmplitude(count: number, psi: number) {
  return uniformUlaAf(count, psi * deg);
}

export function arraySummary(psi: number, count: number) {
  const { length, normalized } = arrayChain(psi, count);
  return '开场中接入 ' + count + ' 副，间距 λ/2，同相等幅馈电。法线右侧 ' +
    lookFromPhase(psi).toFixed(2) + '° 处相邻贡献的相位步进为 ' + psi +
    '°，合成场幅为单副的 ' + length.toFixed(3) + ' 倍，除以当前阵元数得到 ' +
    normalized.toFixed(3) + '。' + (count === 8 ? '' : '公式练习仍以八元阵为准。') +
    '这里比较同一方向的场幅，不能据此推断总辐射功率。';
}
