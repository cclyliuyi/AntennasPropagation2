/**
 * Cold Plasma Dispersion, Refractive Index, Phase/Group Velocities & Appleton-Hartree (P1)
 * Reference: Davies "Ionospheric Radio", Budden, Chapter 11 Spec §3.1, §9.1–9.2, Appendix A G-01/G-02
 */

export const E_CHARGE = 1.602176634e-19;      // C (2019 SI exact)
export const M_ELECTRON = 9.1093837015e-31;   // kg
export const EPS0 = 8.8541878128e-12;         // F/m
export const C_LIGHT = 299792458;             // m/s (exact)

// f_p = 8.97866275... * sqrt(N_e) Hz; f_p^2 = 80.6163827... * N_e
export const FP_COEFF_HZ = (1 / (2 * Math.PI)) * Math.sqrt((E_CHARGE * E_CHARGE) / (EPS0 * M_ELECTRON));
export const FP2_COEFF = FP_COEFF_HZ * FP_COEFF_HZ;
export const GYRO_COEFF_HZ_PER_T = E_CHARGE / (2 * Math.PI * M_ELECTRON); // 2.799248987e10 Hz/T

/**
 * Plasma frequency f_p in MHz from electron density N_e in m^-3.
 */
export function plasmaFreqMhz(neM3: number): number {
  if (neM3 <= 0) return 0;
  return (FP_COEFF_HZ * Math.sqrt(neM3)) / 1e6;
}

/**
 * Electron density N_e in m^-3 from plasma frequency f_p in MHz.
 */
export function electronDensityFromFpMhz(fpMhz: number): number {
  if (fpMhz <= 0) return 0;
  const fHz = fpMhz * 1e6;
  return (fHz * fHz) / FP2_COEFF;
}

/**
 * Electron gyrofrequency f_H in MHz from magnetic flux density B in microtesla (uT).
 * At B = 50 uT -> 1.400 MHz (G-10).
 */
export function gyroFreqMhz(bMicroT: number): number {
  return (GYRO_COEFF_HZ_PER_T * Math.abs(bMicroT) * 1e-6) / 1e6;
}

/**
 * Normalized plasma parameter X = (f_p / f)^2.
 */
export function plasmaX(freqMhz: number, neM3: number): number {
  if (freqMhz <= 0) return Infinity;
  const fp = plasmaFreqMhz(neM3);
  return (fp * fp) / (freqMhz * freqMhz);
}

export interface PlasmaDispersionResult {
  freqMhz: number;
  fpMhz: number;
  X: number;
  epsR: number;
  cutoff: boolean;
  n: number;         // real refractive index (0 when cutoff)
  imagN: number;     // imaginary attenuation part when cutoff
  vpOverC: number;   // Infinity when cutoff
  vgOverC: number;   // 0 when cutoff
  vpVgOverC2: number; // 1 when propagating (P2 invariant)
}

/**
 * Collisionless, unmagnetized cold-plasma dispersion relations (D2-s3..s6, G-02).
 */
export function plasmaDispersion(freqMhz: number, fpMhz: number): PlasmaDispersionResult {
  const safeF = Math.max(1e-6, freqMhz);
  const X = (fpMhz * fpMhz) / (safeF * safeF);
  const epsR = 1 - X;
  if (epsR <= 0) {
    return {
      freqMhz: safeF,
      fpMhz,
      X,
      epsR,
      cutoff: true,
      n: 0,
      imagN: Math.sqrt(-epsR),
      vpOverC: Infinity,
      vgOverC: 0,
      vpVgOverC2: 1,
    };
  }
  const n = Math.sqrt(epsR);
  const vpOverC = 1 / n;
  const vgOverC = n;
  return {
    freqMhz: safeF,
    fpMhz,
    X,
    epsR,
    cutoff: false,
    n,
    imagN: 0,
    vpOverC,
    vgOverC,
    vpVgOverC2: vpOverC * vgOverC,
  };
}

/**
 * Complex refractive index with collisions (e^{+jωt} convention):
 * n^2 = 1 - X / (1 - j Z), Z = nu / (2*pi*f)
 */
export function collisionalRefractiveIndex(
  freqMhz: number,
  neM3: number,
  nuPerS: number,
): { nReal: number; nImag: number; X: number; Z: number } {
  const X = plasmaX(freqMhz, neM3);
  const omega = 2 * Math.PI * freqMhz * 1e6;
  const Z = nuPerS / Math.max(1, omega);
  const denom = 1 + Z * Z;
  const reN2 = 1 - X / denom;
  const imN2 = -(X * Z) / denom; // negative imaginary part -> attenuation in e^{j(ωt - k z)}
  const mag = Math.hypot(reN2, imN2);
  const nReal = Math.sqrt(Math.max(0, 0.5 * (mag + reN2)));
  const nImag = -Math.sqrt(Math.max(0, 0.5 * (mag - reN2)));
  return { nReal, nImag, X, Z };
}

/**
 * Full collisionless Appleton-Hartree refractive indices for Ordinary (O) and Extraordinary (X) modes (P1).
 * Used for S2 O/X ionogram trace splitting and S5 non-longitudinal checks.
 */
export function appletonHartreeOX(
  freqMhz: number,
  neM3: number,
  bMicroT: number,
  thetaBDeg: number,
): { nO: number; nX: number; cutoffO: boolean; cutoffX: boolean; X: number; Y: number; YL: number; YT: number } {
  const X = plasmaX(freqMhz, neM3);
  const fH = gyroFreqMhz(bMicroT);
  const Y = fH / Math.max(1e-6, freqMhz);
  const rad = (thetaBDeg * Math.PI) / 180;
  const YL = Y * Math.cos(rad);
  const YT = Y * Math.sin(rad);

  const oneMinusX = 1 - X;
  if (Math.abs(oneMinusX) < 1e-9) {
    // At X = 1, O-mode cuts off (nO = 0); X-mode has nX^2 = 1 - 1/(1 - Y) or similar
    const nX2 = 1 - 1 / (1 + Math.abs(YL));
    return {
      nO: 0,
      nX: nX2 > 0 ? Math.sqrt(nX2) : 0,
      cutoffO: true,
      cutoffX: nX2 <= 0,
      X,
      Y,
      YL,
      YT,
    };
  }

  const termT = (YT * YT) / (2 * oneMinusX);
  const radInner = Math.sqrt(termT * termT + YL * YL);

  // O-mode uses '+' sign in denominator (cuts off at X = 1); X-mode uses '-' sign (cuts off at X = 1 - Y)
  const denomO = 1 - termT + radInner;
  const denomX = 1 - termT - radInner;

  const nO2 = 1 - X / denomO;
  const nX2 = 1 - X / denomX;

  return {
    nO: nO2 > 0 ? Math.sqrt(nO2) : 0,
    nX: nX2 > 0 ? Math.sqrt(nX2) : 0,
    cutoffO: nO2 <= 0,
    cutoffX: nX2 <= 0,
    X,
    Y,
    YL,
    YT,
  };
}
