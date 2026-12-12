import { C0 } from '../constants.ts';

/**
 * Free-Space Path Loss (dB, positive number).
 * L_fs = 20 log10(4 * pi * d / lambda)
 */
export function propFsplDb(freqHz: number, distM: number): number {
  if (freqHz <= 0 || distM <= 0) return 0;
  const lambda = C0 / freqHz;
  return 20 * Math.log10((4 * Math.PI * distM) / lambda);
}

/**
 * Free-space electric field strength RMS (V/m) at distance d (m)
 * for transmit power P_t (W) and linear transmit gain G_t.
 * E = sqrt(30 * P_t * G_t) / d  (exact uses ETA0 / (4 * pi) = 29.9792458)
 */
export function fieldStrengthVPerM(ptWatts: number, gtLinear: number, distM: number): number {
  if (ptWatts <= 0 || gtLinear <= 0 || distM <= 0) return 0;
  // Standard textbook constant 30 = ETA0/(4*pi) with c ~ 3e8; exact ETA0/(4*pi) = 29.9792458
  return Math.sqrt(30 * ptWatts * gtLinear) / distM;
}

/**
 * Free-space electric field strength in mV/m.
 */
export function fieldStrengthMvPerM(ptWatts: number, gtLinear: number, distM: number): number {
  return fieldStrengthVPerM(ptWatts, gtLinear, distM) * 1000;
}

/**
 * Convert field strength E (V/m) to dBμV/m.
 */
export function dbuvPerM(eVPerM: number): number {
  if (eVPerM <= 0) return -Infinity;
  return 20 * Math.log10(eVPerM * 1e6);
}

/**
 * Convert field strength E (mV/m) to dBμV/m.
 */
export function dbuvPerMFromMv(eMvPerM: number): number {
  if (eMvPerM <= 0) return -Infinity;
  return 20 * Math.log10(eMvPerM * 1e3);
}
