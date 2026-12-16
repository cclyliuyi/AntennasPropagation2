import { mirrorWave } from '../kernel/mirrorWave.ts';
import { jonesFromParams, polarizationLossFactor } from '../kernel/metrics/polarization.ts';

const horizontal = jonesFromParams(Infinity, 0, 'linear');
export const wavelengthCm = 300;
export const initialDistanceCm = wavelengthCm / 2;
export const stepCm = 25;
export const maxShiftCm = wavelengthCm / 2;

// Both readings use the voltage squared of the same ideal, non-perturbing
// linear probe. The reference is horizontal reception without a reflector.
export function receiverReadings(angle: number, shiftCm: number) {
  const probe = jonesFromParams(Infinity, angle, 'linear');
  const { plf } = polarizationLossFactor(probe, horizontal);
  const distanceCm = initialDistanceCm + shiftCm;
  const field = mirrorWave(distanceCm / wavelengthCm, true);
  const toPercent = (value: number) => Math.round(value * 10000) / 100;
  return { open: toPercent(plf), wall: toPercent(field.e ** 2 * plf), distanceCm };
}

// Displacements in artwork coordinates, positive up and left from the hinge.
export function dialAngle(left: number, up: number) {
  if (Math.hypot(left, up) < 35 || (left < 0 && up < 0)) return null;
  return Math.round(Math.atan2(Math.max(0, up), Math.max(0, left)) * 180 / Math.PI);
}
