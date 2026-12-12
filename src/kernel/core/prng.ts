/**
 * Seeded deterministic PRNG (Mulberry32) + Box-Muller complex Gaussian CN(0, 1).
 * Enforces Chapter 8 Iron Rule #3: reproducible Monte Carlo across all sandboxes.
 */

export interface SeededRng {
  /** Uniform random number in [0, 1) */
  next: () => number;
  /** Standard real Gaussian N(0, 1) */
  randn: () => number;
  /** Standard complex Gaussian CN(0, 1): E[|z|^2] = 1 (each real/imag has var 0.5) */
  randnComplex: () => [number, number];
}

export function createRng(seed: number): SeededRng {
  let state = (seed >>> 0) || 0x6d2b79f5;
  let hasSpare = false;
  let spare = 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const randn = (): number => {
    if (hasSpare) {
      hasSpare = false;
      return spare;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-15) u = next();
    v = next();
    const r = Math.sqrt(-2.0 * Math.log(u));
    const theta = 2.0 * Math.PI * v;
    spare = r * Math.sin(theta);
    hasSpare = true;
    return r * Math.cos(theta);
  };

  const INV_SQRT2 = Math.SQRT1_2;
  const randnComplex = (): [number, number] => [randn() * INV_SQRT2, randn() * INV_SQRT2];

  return { next, randn, randnComplex };
}
