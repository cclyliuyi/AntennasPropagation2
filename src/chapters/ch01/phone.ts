import { C0 } from '../../kernel/constants.ts';

// A straight quarter-wave reference in free space. Fitting is necessary but
// a high frequency alone cannot demonstrate that the lower limit was found.
export const phoneLength = 0.12;
export const minimumHz = C0 / (4 * phoneLength);
export function assessPhoneFrequency(hz: number) {
  if (hz < minimumHz) return 'too-long';
  if (hz > minimumHz * 1.02) return 'fits';
  return 'threshold';
}
