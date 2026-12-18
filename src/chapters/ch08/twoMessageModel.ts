/** A coherent 2×2 link. Rows are handset ports, columns are transmitters A and B. */
import { cmatFromArray, cmatGet, cmatMul, type CMat } from '../../kernel/core/linalg.ts';
import { createRng } from '../../kernel/core/prng.ts';
import { buildChannelMatrix, mimoCapacityFromH } from '../../kernel/mimo/capacity.ts';

type Phasor = [number, number];
const k = Math.SQRT1_2;
const rad = Math.PI / 180;
export const ERROR_BOUND = 0.05;
export const PHASE_SNR_DB = 20;

export function phaseChannel(phase: number): CMat {
  return buildChannelMatrix(2, 2, 'phase', { phaseDeg: phase });
}

export function phaseModes(phase: number) {
  const h = phaseChannel(phase);
  const correlation = Math.abs(Math.cos(phase * rad / 2));
  return { ...mimoCapacityFromH(h, PHASE_SNR_DB), correlation };
}

export function receivePair(phase: number, a: number, b: number) {
  const y = cmatMul(phaseChannel(phase), cmatFromArray([[a], [b]]));
  return { y1: cmatGet(y, 0, 0), y2: cmatGet(y, 1, 0) };
}

/** Subtract the two complex observations to cancel A, then substitute back. */
export function recoverPair(phase: number, y1: Phasor, y2: Phasor) {
  const [c, s] = cmatGet(phaseChannel(phase), 1, 1);
  const norm2 = (c - k) ** 2 + s ** 2;
  if (norm2 < 1e-28) return null;
  const re = y2[0] - y1[0];
  const im = y2[1] - y1[1];
  const b: Phasor = [(re * (c - k) + im * s) / norm2, (im * (c - k) - re * s) / norm2];
  const a: Phasor = [y1[0] / k - b[0], y1[1] / k - b[1]];
  return { a, b };
}

/** Worst-case bounded measurement error for this pair of candidate messages only. */
export function swapTest(phase: number, swapped: boolean) {
  const [a, b] = swapped ? [1, 2] : [2, 1];
  const { y1, y2 } = receivePair(phase, a, b);
  const other = receivePair(phase, b, a).y2;
  const separation = Math.hypot(y2[0] - other[0], y2[1] - other[1]);
  return { a, b, y1, y2, other, separation, overlap: separation <= 2 * ERROR_BOUND };
}

// Fourfold symmetry gives the reference sample exactly zero mean and unit
// covariance. Quantile radii trace a circular normal distribution without jitter.
const samples: Phasor[] = (() => {
  const raw: Phasor[] = [];
  const rng = createRng(810);
  for (let i = 0; i < 70; i++) {
    const r = Math.sqrt(-2 * Math.log((i + 0.5) / 70));
    const angle = rng.next() * Math.PI / 2;
    const u = r * Math.cos(angle);
    const v = r * Math.sin(angle);
    raw.push([u, v], [-v, u], [-u, -v], [v, -u]);
  }
  const scale = Math.sqrt(raw.reduce((sum, [u]) => sum + u * u, 0) / raw.length);
  return raw.map(([u, v]) => [u / scale, v / scale] as Phasor);
})();

/** Real quadratures of (y₁, e^(−jφ/2)y₂) have covariance [[1,r],[r,1]].
 * Rotate their coordinates by 'turn' degrees. At 45°, the cloud axes give
 * the singular values; any 2D projection is illustrative, not a complex SVD.
 */
export function modeCloud(phase: number, turn: number) {
  const { singularValues: [major, minor] } = phaseModes(phase);
  const c = Math.cos((45 - turn) * rad);
  const s = Math.sin((45 - turn) * rad);
  return samples.map(([u, v]) => [major * u * c - minor * v * s, major * u * s + minor * v * c] as Phasor);
}
