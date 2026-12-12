/**
 * Line-Current Discretization Helper (Reusable by Chapter 2 S7 A1/A7 & Chapter 4)
 * Splits a z-axis wire of length L into N equal current segments with uniform,
 * triangular, or sinusoidal current weightings.
 */

import { type Complex, c } from './complex.ts';

export interface CurrentSegment {
  /** Segment center coordinates (x', y', z') in meters */
  x: number;
  y: number;
  z: number;
  /** Vector length element Δl (dx, dy, dz) in meters */
  dx: number;
  dy: number;
  dz: number;
  /** Complex current phasor I_i (A) */
  I: Complex;
}

export type WireCurrentProfile = 'uniform' | 'triangular' | 'sinusoidal';

/**
 * Discretize a z-axis wire of total length lengthM centered at origin into nSegments segments.
 */
export function discretizeZWire(
  lengthM: number,
  nSegments = 21,
  profile: WireCurrentProfile = 'uniform',
  peakCurrentA = 1,
  lambdaM = 1,
): CurrentSegment[] {
  const N = Math.max(1, Math.round(nSegments));
  const dz = lengthM / N;
  const k = (2 * Math.PI) / lambdaM;
  const halfL = 0.5 * lengthM;
  const out: CurrentSegment[] = [];

  for (let i = 0; i < N; i++) {
    const z = -halfL + (i + 0.5) * dz;
    let weight = 1;
    if (profile === 'triangular') {
      weight = Math.max(0, 1 - Math.abs(z) / Math.max(1e-12, halfL));
    } else if (profile === 'sinusoidal') {
      const denom = Math.sin(k * halfL);
      weight =
        Math.abs(denom) > 1e-6
          ? Math.sin(k * (halfL - Math.abs(z))) / denom
          : Math.max(0, 1 - Math.abs(z) / Math.max(1e-12, halfL));
    }
    out.push({
      x: 0,
      y: 0,
      z,
      dx: 0,
      dy: 0,
      dz,
      I: c(peakCurrentA * weight, 0),
    });
  }
  return out;
}
