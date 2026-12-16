import {
  DEG2RAD, type Complex, twoElementAf, uniformUlaAf,
} from '../../kernel/array/arrayPhysics.ts';

const PI = Math.PI;

// Equal prescribed currents in two horizontal short dipoles. The H-plane
// contains the array axis and the normal to the infinite conductor.
export const ZENITH_CASES = [
  { name: '甲', phase: PI, height: 0.25 },
  { name: '乙', phase: 0, height: 0.50 },
  { name: '丙', phase: PI, height: 0.50 },
] as const;

export type ZenithChange = 'initial' | 'current' | 'phase' | 'plate' | 'both';

export function zenithPattern(
  setup: { phase: number; height: number },
  change: ZenithChange,
  progress = 1,
) {
  const current = change === 'current' ? 1 + 0.25 * progress : 1;
  const phase = change === 'phase' || change === 'both'
    ? setup.phase * (1 - progress) : setup.phase;
  const height = change === 'plate' || change === 'both'
    ? setup.height + (0.25 - setup.height) * progress : setup.height;

  // Field normalized to four times the reference free-space single-element
  // field. The image of a parallel electric current is oppositely directed.
  const amplitude = (theta: number) => {
    const array = twoElementAf(2 * PI / 3 * Math.sin(theta) + phase);
    const image = Math.abs(Math.sin(2 * PI * height * Math.cos(theta)));
    return current * array * image;
  };
  return { phase, height, zenith: amplitude(0), amplitude };
}

export type TargetPreset = 'narrow' | 'pair' | 'flat';
export const TARGET_INTERVALS = 40;

// Store one period. For half-wave spacing the two horizon samples coincide.
export function targetPreset(kind: TargetPreset): number[] {
  return Array.from({ length: TARGET_INTERVALS }, (_, i) => {
    const u = Math.abs(2 * i / TARGET_INTERVALS - 1);
    const peak = kind === 'pair' ? 0.35 : 0;
    if (kind === 'flat') return u <= 0.251 ? 1 : 0;
    return Math.max(0, 1 - Math.abs(u - peak) / 0.15);
  });
}

export interface PencilPoint { index: number; value: number }

export function drawTarget(values: readonly number[], to: PencilPoint, from = to) {
  const next = [...values];
  const n = Math.abs(to.index - from.index);
  for (let i = 0; i <= n; i++) {
    const index = from.index + i * Math.sign(to.index - from.index);
    next[index % values.length] = n ? from.value + (to.value - from.value) * i / n : to.value;
  }
  return next;
}

// Discrete orthogonal projection in u = sin(theta), with element spacing λ/2.
// Keep the complex residual: the requested field has zero phase. Fitting its
// magnitude alone would be a different, non-linear optimization problem.
export function synthesize(target: readonly number[], count: 5 | 11 | 21) {
  const bins = target.length * 4;
  const center = (count - 1) / 2;
  const samples = Array.from({ length: bins }, (_, i) => {
    const k = Math.floor(i / 4);
    const f = (i % 4) / 4;
    return {
      u: 2 * i / bins - 1,
      requested: (1 - f) * target[k] + f * target[(k + 1) % target.length],
    };
  });
  const weights: Complex[] = Array.from({ length: count }, (_, i) => {
    let re = 0, im = 0;
    for (const { u, requested } of samples) {
      const angle = PI * (i - center) * u;
      re += requested * Math.cos(angle);
      im -= requested * Math.sin(angle);
    }
    return { re: re / bins, im: im / bins };
  });
  let cost = 0;
  const curve = samples.map(({ u, requested }) => {
    let re = 0, im = 0;
    for (let j = 0; j < count; j++) {
      const a = PI * (j - center) * u;
      const c = Math.cos(a), s = Math.sin(a);
      re += weights[j].re * c - weights[j].im * s;
      im += weights[j].re * s + weights[j].im * c;
    }
    cost += (re - requested) ** 2 + im ** 2;
    return { u, requested, amplitude: Math.hypot(re, im) };
  });
  curve.push({ ...curve[0], u: 1 });
  return { curve, weights, rms: Math.sqrt(cost / bins) };
}

export const LAST_STEP = 48;
export type Disturbance = 'step' | 'turns';

// Ideal signed angular error from a separate direction estimate. Delay=0
// means an error measured at k is used to set the command at k+1.
export function trackingRun(disturbance: Disturbance, gain: number, delay: number) {
  const errors: number[] = [];
  let beam = 0;
  const u = (angle: number) => Math.sin(angle * DEG2RAD);
  return Array.from({ length: LAST_STEP + 1 }, (_, step) => {
    const arrival = step < 4 ? 0
      : disturbance === 'step' || step < 20 ? 15
      : step < 36 ? -8 : 8;
    const fixed = uniformUlaAf(8, PI * u(arrival)) ** 2;
    const tracked = uniformUlaAf(8, PI * (u(arrival) - u(beam))) ** 2;
    const error = arrival - beam;
    errors.push(error);
    const correction = gain * (errors[step - delay] ?? 0);
    const sample = { step, beam, arrival, fixed, tracked, error, correction };
    beam = Math.min(35, Math.max(-35, beam + correction));
    return sample;
  });
}
