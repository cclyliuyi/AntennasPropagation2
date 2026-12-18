import { uniformUlaAf } from '../../kernel/array/arrayPhysics.ts';

// Midpoint samples of a uniformly illuminated strip of length 4λ.
// Both patterns are normalized to the same broadside field (unit integral).
export function stripField(u: number, cells?: number) {
  const x = 4 * Math.PI * u;
  if (cells) return uniformUlaAf(cells, 2 * x / cells);
  return Math.abs(x) < 1e-12 ? 1 : Math.abs(Math.sin(x) / x);
}

export function stripWidth(cells?: number) {
  let lo = 0;
  let hi = 1 / 4; // first null
  for (let i = 0; i < 46; i++) {
    const mid = (lo + hi) / 2;
    if (stripField(mid, cells) > Math.SQRT1_2) lo = mid;
    else hi = mid;
  }
  return 2 * Math.asin((lo + hi) / 2) * 180 / Math.PI;
}

