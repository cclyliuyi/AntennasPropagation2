import { computeVDipole, vDipoleRadiationIntensity } from './vdipole.ts';

// The plate holds peak feed current and arm length fixed at 1 A and λ/4.
export const straightReference = computeVDipole(180);
const broadside = vDipoleRadiationIntensity(180, 0.25, 0, 1, 0);

export function fieldRadius(gamma: number, x: number, y: number, z: number) {
  return Math.sqrt(vDipoleRadiationIntensity(gamma, 0.25, x, y, z) / broadside);
}

export function dipoleReading(gamma: number) {
  const { pRadW, rRadOhm } = computeVDipole(gamma);
  return {
    gamma, rRadOhm,
    normal: fieldRadius(gamma, 0, 1, 0) ** 2,
    total: pRadW / straightReference.pRadW,
  };
}

// An independent load example. The radiation integral does not give reactance.
export function reflectedFraction(reactance: number) {
  const x2 = reactance ** 2;
  return x2 / (100 ** 2 + x2);
}
