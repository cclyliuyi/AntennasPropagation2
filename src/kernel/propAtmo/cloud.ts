/**
 * Cloud and Fog Attenuation (ITU-R P.840-9 Double-Debye Liquid Water Model)
 */

import { P840_DOUBLE_DEBYE } from '../../data/itu/index';

export interface CloudResult {
  kl: number;      // (dB/km) / (g/m^3)
  gammaC: number;  // dB/km
  epsReal: number;
  epsImag: number;
}

/**
 * Specific attenuation due to cloud/fog liquid water content Mc (g/m^3)
 * per ITU-R P.840-9 Rayleigh double-Debye approximation.
 */
export function specificCloud(fGhz: number, tK = 273.15, mcGm3 = 0.5): CloudResult {
  const f = Math.max(0.1, fGhz);
  const theta = 300.0 / Math.max(200, tK);
  const dt = theta - 1;

  const eps0 = P840_DOUBLE_DEBYE.eps0Base + P840_DOUBLE_DEBYE.eps0Slope * dt;
  const eps1 = P840_DOUBLE_DEBYE.eps1Scale * eps0;
  const eps2 = P840_DOUBLE_DEBYE.eps2;

  const fp = P840_DOUBLE_DEBYE.fpC0 + P840_DOUBLE_DEBYE.fpC1 * dt + P840_DOUBLE_DEBYE.fpC2 * dt * dt;
  const fs = P840_DOUBLE_DEBYE.fsRatio * fp;

  const fpRatio = f / fp;
  const fsRatio = f / fs;
  const denomP = 1 + fpRatio * fpRatio;
  const denomS = 1 + fsRatio * fsRatio;

  const epsReal = (eps0 - eps1) / denomP + (eps1 - eps2) / denomS + eps2;
  const epsImag = ((eps0 - eps1) * fpRatio) / denomP + ((eps1 - eps2) * fsRatio) / denomS;

  const eta = (epsReal + 2) / Math.max(1e-9, epsImag);
  const kl = (0.819 * f) / (epsImag * (1 + eta * eta));

  return {
    kl,
    gammaC: kl * Math.max(0, mcGm3),
    epsReal,
    epsImag,
  };
}
