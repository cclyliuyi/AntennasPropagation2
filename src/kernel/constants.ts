// Physical constants and dB/dBm/W conversion utilities
// Per Book Base Spec §5: never approximate eta0 as 120*pi.

export const C0 = 299_792_458; // m/s (exact)
export const MU0 = 4 * Math.PI * 1e-7; // H/m (textbook approximation)
export const EPS0 = 1 / (MU0 * C0 * C0); // F/m (~8.8541878128e-12)
export const ETA0 = MU0 * C0; // Ω (~376.730313668)
export const E_CHARGE = 1.602176634e-19; // C (exact)
export const M_ELECTRON = 9.1093837015e-31; // kg
export const K_BOLTZMANN = 1.380649e-23; // J/K (exact)
export const R_EARTH = 6_371_000; // m
export const NEPER_TO_DB = 20 / Math.LN10; // ~8.685889638 dB/Np

export function linToDbPower(ratio: number): number {
  if (ratio <= 0) return -Infinity;
  return 10 * Math.log10(ratio);
}

export function dbToLinPower(db: number): number {
  return Math.pow(10, db / 10);
}

export function linToDbField(ratio: number): number {
  if (ratio <= 0) return -Infinity;
  return 20 * Math.log10(ratio);
}

export function dbToLinField(db: number): number {
  return Math.pow(10, db / 20);
}

export function wattsToDbm(watts: number): number {
  if (watts <= 0) return -Infinity;
  return 10 * Math.log10(watts * 1000);
}

export function dbmToWatts(dbm: number): number {
  return Math.pow(10, (dbm - 30) / 10);
}
