/**
 * Rain Specific Attenuation (ITU-R P.838-3) & Earth-Space Slant-Path Attenuation (ITU-R P.618)
 */

import {
  P838_ALPHAH,
  P838_ALPHAV,
  P838_KH,
  P838_KV,
  type P838CoeffTable,
} from '../../data/itu/index';

export type RainPolarization = 'H' | 'V' | 'C' | 'linear';

export interface RainCoeffsHV {
  kH: number;
  alphaH: number;
  kV: number;
  alphaV: number;
}

export interface RainSlantInput {
  fGhz: number;
  r001: number;       // mm/h exceeded 0.01% of year
  elDeg: number;      // elevation angle deg (>= 5)
  latDeg: number;     // ground station latitude deg (-70..70)
  hsKm: number;       // ground station altitude above sea level (km)
  h0Km: number;       // 0 °C isotherm height (km)
  pol: RainPolarization;
  tauDeg?: number;    // polarization tilt angle if pol === 'linear' (0=H, 90=V, 45=C)
  pList?: number[];   // exceedance percentages (%)
}

export interface RainSlantResult {
  kR: number;
  alphaR: number;
  gammaR: number;     // dB/km at R_0.01
  hR: number;         // rain height km
  Ls: number;         // slant path in rain km
  LG: number;         // horizontal projection km
  r001: number;       // horizontal reduction factor
  zetaDeg: number;    // angle zeta in deg
  LR: number;         // adjusted slant path km
  v001: number;       // vertical adjustment factor
  LE: number;         // effective path length km
  A001: number;       // attenuation exceeded 0.01% of time (dB)
  naiveDb: number;    // gammaR * Ls (for M5 comparison)
  Ap: Record<string, number>;
}

function evalP838LogK(table: P838CoeffTable, fGhz: number): number {
  const lf = Math.log10(Math.max(1, Math.min(1000, fGhz)));
  let sum = table.m * lf + table.cConst;
  for (const term of table.terms) {
    const z = (lf - term.b) / term.c;
    sum += term.a * Math.exp(-z * z);
  }
  return Math.pow(10, sum);
}

function evalP838Alpha(table: P838CoeffTable, fGhz: number): number {
  const lf = Math.log10(Math.max(1, Math.min(1000, fGhz)));
  let sum = table.m * lf + table.cConst;
  for (const term of table.terms) {
    const z = (lf - term.b) / term.c;
    sum += term.a * Math.exp(-z * z);
  }
  return sum;
}

/**
 * ITU-R P.838-3 curve-fit coefficients kH, alphaH, kV, alphaV at frequency fGhz (1..1000 GHz).
 */
export function rainCoeffsHV(fGhz: number): RainCoeffsHV {
  return {
    kH: evalP838LogK(P838_KH, fGhz),
    alphaH: evalP838Alpha(P838_ALPHAH, fGhz),
    kV: evalP838LogK(P838_KV, fGhz),
    alphaV: evalP838Alpha(P838_ALPHAV, fGhz),
  };
}

/**
 * Combined k_R and alpha_R for elevation angle elDeg and polarization tilt angle tauDeg
 * (H: tau=0, V: tau=90, Circular: tau=45) per ITU-R P.838-3 Eq. (4)–(5).
 */
export function rainCoeffsPol(
  fGhz: number,
  pol: RainPolarization,
  elDeg = 0,
  tauDeg = 0,
): { kR: number; alphaR: number } {
  const { kH, alphaH, kV, alphaV } = rainCoeffsHV(fGhz);
  const tau = pol === 'H' ? 0 : pol === 'V' ? 90 : pol === 'C' ? 45 : tauDeg;
  const elRad = (elDeg * Math.PI) / 180;
  const tauRad = (tau * Math.PI) / 180;
  const c2El = Math.cos(elRad) * Math.cos(elRad);
  const c2Tau = Math.cos(2 * tauRad);

  const kR = (kH + kV + (kH - kV) * c2El * c2Tau) / 2;
  const alphaR =
    (kH * alphaH + kV * alphaV + (kH * alphaH - kV * alphaV) * c2El * c2Tau) / (2 * kR);
  return { kR, alphaR };
}

/**
 * Specific rain attenuation gamma_R = k_R * R^(alpha_R) (dB/km).
 */
export function specificRain(
  fGhz: number,
  rainMmH: number,
  pol: RainPolarization = 'H',
  elDeg = 0,
  tauDeg = 0,
): number {
  if (rainMmH <= 0) return 0;
  const { kR, alphaR } = rainCoeffsPol(fGhz, pol, elDeg, tauDeg);
  return kR * Math.pow(rainMmH, alphaR);
}

/**
 * Scale A_0.01 to arbitrary exceedance percentage p (%) per ITU-R P.618 Step 8 (Spec §9.2).
 */
export function scaleRainAttenuationP(
  A001: number,
  p: number,
  latDeg: number,
  elDeg: number,
): number {
  if (A001 <= 0 || p <= 0) return 0;
  const absLat = Math.abs(latDeg);
  const elRad = (elDeg * Math.PI) / 180;
  let beta = 0;
  if (p >= 1 || absLat >= 36) {
    beta = 0;
  } else if (elDeg >= 25) {
    beta = -0.005 * (absLat - 36);
  } else {
    beta = -0.005 * (absLat - 36) + 1.8 - 4.25 * Math.sin(elRad);
  }
  const exponent = -(
    0.655 +
    0.033 * Math.log(p) -
    0.045 * Math.log(Math.max(1e-6, A001)) -
    beta * (1 - p) * Math.sin(elRad)
  );
  return A001 * Math.pow(p / 0.01, exponent);
}

/**
 * ITU-R P.618 Earth-space slant-path rain attenuation step-by-step prediction (Spec §9.2).
 */
export function slantRainAttenuation(input: RainSlantInput): RainSlantResult {
  const { fGhz, r001, elDeg, latDeg, hsKm, h0Km, pol, tauDeg = 0 } = input;
  const pList = input.pList ?? [0.001, 0.01, 0.03, 0.1, 0.3, 1, 5];

  const safeEl = Math.max(5, Math.min(90, elDeg));
  const elRad = (safeEl * Math.PI) / 180;
  const sinEl = Math.sin(elRad);
  const cosEl = Math.cos(elRad);

  // Step 1: Rain height & slant path in rain
  const hR = h0Km + 0.36;
  if (hR <= hsKm || r001 <= 0) {
    const ApZero: Record<string, number> = {};
    for (const p of pList) ApZero[String(p)] = 0;
    const { kR, alphaR } = rainCoeffsPol(fGhz, pol, safeEl, tauDeg);
    return {
      kR,
      alphaR,
      gammaR: 0,
      hR,
      Ls: 0,
      LG: 0,
      r001: 1,
      zetaDeg: 0,
      LR: 0,
      v001: 1,
      LE: 0,
      A001: 0,
      naiveDb: 0,
      Ap: ApZero,
    };
  }

  const Ls = (hR - hsKm) / sinEl;
  const LG = Ls * cosEl;

  // Step 2: Specific attenuation at R_0.01
  const { kR, alphaR } = rainCoeffsPol(fGhz, pol, safeEl, tauDeg);
  const gammaR = kR * Math.pow(r001, alphaR);

  // Step 3: Horizontal reduction factor r_0.01
  const r001Factor =
    1 / (1 + 0.78 * Math.sqrt((LG * gammaR) / fGhz) - 0.38 * (1 - Math.exp(-2 * LG)));

  // Step 4: Adjusted slant path L_R
  const zetaRad = Math.atan((hR - hsKm) / Math.max(1e-9, LG * r001Factor));
  const zetaDeg = (zetaRad * 180) / Math.PI;
  const LR = zetaRad > elRad ? (LG * r001Factor) / Math.max(1e-9, cosEl) : (hR - hsKm) / sinEl;

  // Step 5: Vertical adjustment factor v_0.01
  const absLat = Math.abs(latDeg);
  const chi = absLat < 36 ? 36 - absLat : 0;
  const v001 =
    1 /
    (1 +
      Math.sqrt(sinEl) *
        (31 * (1 - Math.exp(-safeEl / (1 + chi))) * (Math.sqrt(LR * gammaR) / (fGhz * fGhz)) -
          0.45));

  // Step 6: Effective path length & A_0.01
  const LE = LR * v001;
  const A001 = gammaR * LE;
  const naiveDb = gammaR * Ls;

  // Step 7: Exceedance probabilities A_p
  const Ap: Record<string, number> = {};
  for (const p of pList) {
    Ap[String(p)] = scaleRainAttenuationP(A001, p, latDeg, safeEl);
  }

  return {
    kR,
    alphaR,
    gammaR,
    hR,
    Ls,
    LG,
    r001: r001Factor,
    zetaDeg,
    LR,
    v001,
    LE,
    A001,
    naiveDb,
    Ap,
  };
}
