import { ETA0 } from '../../kernel/constants.ts';
import { polarizationEllipse } from '../../kernel/metrics/polarization.ts';
import { cpModeResponse } from '../../kernel/patch/cp.ts';
import { cAbs, cAdd, cScale, cSub } from '../../kernel/radiation/complex.ts';
import { hertzFieldsPhasor, hertzTerms } from '../../kernel/radiation/hertz.ts';

// x and z are measured in wavelengths. The dipole points along +y, normal to
// this section. In this plane E_y = -E_theta. Choose the common field unit
// E0 = eta k Iℓ / (4 pi lambda), so the coefficient at r = lambda is one.
function transverseField(x: number, z: number) {
  const r = Math.hypot(x, z);
  const ellM = 0.01;
  const { Etheta } = hertzFieldsPhasor(r, Math.PI / 2, { ellM });
  return cScale(Etheta, -2 / (ETA0 * ellM));
}

/** Ideal PEC fills z < 0. The trial source in free space may have either sign. */
export function mirrorFields(x: number, z: number, height: number, imageSign: -1 | 1) {
  const source = transverseField(x, z - height);
  const image = transverseField(x, z + height);
  const pec = z <= 0 ? { re: 0, im: 0 } : cSub(source, image);
  const trial = imageSign < 0 ? cSub(source, image) : cAdd(source, image);
  return { pec, trial };
}

export type RetainedTerms = readonly [radiation: boolean, induction: boolean, staticField: boolean];

/** Factor out the common radiation phasor. The bracket is 1 − j/(kr) − 1/(kr)². */
export function compareTerms(rLambda: number, retained: RetainedTerms) {
  const { rad, ind, qs } = hertzTerms(2 * Math.PI * rLambda);
  const exact = { re: rad - qs, im: -ind };
  const approx = {
    re: (retained[0] ? rad : 0) - (retained[2] ? qs : 0),
    im: retained[1] ? -ind : 0,
  };
  return {
    magnitudes: [rad, ind, qs] as const,
    exact,
    approx,
    errorPct: (100 * cAbs(cSub(exact, approx))) / cAbs(exact),
  };
}

// Fixed equal-Q, equal-feed resonators. Use the geometric centre f0 so the
// two modal reactances at f0 are exactly ±s when s = Q(fb − fa)/f0.
export const MODE_Q = 40;

export function splitModes(split: number, detuning: number) {
  const half = split / (2 * MODE_Q);
  const mid = Math.hypot(1, half);
  const fa = mid - half;
  const fb = mid + half;
  const f = 1 + detuning / MODE_Q;
  const a = cpModeResponse(f, fa, MODE_Q);
  const b = cpModeResponse(f, fb, MODE_Q);
  const shape = polarizationEllipse(a.amp, b.amp, b.phaseDeg - a.phaseDeg);
  return { fa, fb, a, b, phase: shape.deltaDeg, arDb: shape.arDb };
}
