/**
 * Tropospheric Refractivity, Modified Refractivity M, Gradient & Standard Atmosphere
 * Reference: ITU-R P.453-14 & ITU-R P.835-6
 */

export const EARTH_RADIUS_KM = 6371.0;

export interface DryWetRefractivity {
  N: number;
  dry: number;
  wet: number;
}

export type RefractionClassId = 'sub' | 'normal' | 'super' | 'trapping';

export interface RefractionClassification {
  id: RefractionClassId;
  label: string;
  desc: string;
  ke: number;
  dMdh: number;
  rayRadiusKm: number;
}

/**
 * Radio refractivity N (N-units) from total pressure P (hPa), temperature T (K),
 * and water vapour partial pressure e (hPa).
 * N = 77.6 * (P / T) + 3.73e5 * (e / T^2)
 */
export function dryWet(pHpa: number, tK: number, eHpa: number): DryWetRefractivity {
  const safeT = Math.max(150, tK);
  const dry = 77.6 * (pHpa / safeT);
  const wet = 3.73e5 * (eHpa / (safeT * safeT));
  return { N: dry + wet, dry, wet };
}

export function refractivityN(pHpa: number, tK: number, eHpa: number): number {
  return dryWet(pHpa, tK, eHpa).N;
}

/**
 * Saturation & actual water vapour partial pressure e (hPa) from relative humidity RH (0..100%)
 * and air temperature T_c (°C) via Magnus-Tetens formula (ITU-R P.453-14 Eq. 10 for water).
 */
export function saturationVaporPressure(tC: number): number {
  return 6.1121 * Math.exp((17.502 * tC) / (tC + 240.97));
}

export function vaporPressure(rhPercent: number, tC: number): number {
  const rh = Math.max(0, Math.min(100, rhPercent));
  return (rh / 100) * saturationVaporPressure(tC);
}

/**
 * Water vapour density rho (g/m^3) <-> partial pressure e (hPa):
 * e = rho * T / 216.7   (ITU-R P.453-14 Eq. 9)
 */
export function vaporPressureFromDensity(rhoGm3: number, tK: number): number {
  return (rhoGm3 * tK) / 216.7;
}

export function vaporDensityFromPressure(eHpa: number, tK: number): number {
  return (eHpa * 216.7) / Math.max(150, tK);
}

/**
 * Exponential reference atmosphere (ITU-R P.453):
 * N(h) = 315 * exp(-h / 7.35)   (h in km)
 */
export function refAtmosphere(hKm: number): number {
  return 315.0 * Math.exp(-hKm / 7.35);
}

/**
 * Modified refractivity M (M-units) for flattened-Earth coordinates:
 * M = N + (h / a) * 1e6 ≈ N + 157 * h  (h in km; exact 1e6 / 6371 = 156.961...)
 * Spec §3.1 uses M = N + 157 * h and dM/dh = dN/dh + 157 (M-units/km).
 */
export const CURVATURE_TERM_M_PER_KM = 157.0;

export function modifiedRefractivity(N: number, hKm: number): number {
  return N + CURVATURE_TERM_M_PER_KM * hKm;
}

/**
 * Effective Earth radius factor k_e from refractivity gradient dN/dh (N/km).
 * k_e = 1 / (1 + a * dN/dh * 1e-6)
 */
export function keFromGradient(dNdh: number): number {
  const denom = 1 + EARTH_RADIUS_KM * dNdh * 1e-6;
  if (Math.abs(denom) < 1e-9) return denom >= 0 ? 1e9 : -1e9;
  return 1 / denom;
}

export function classifyRefraction(dNdh: number): RefractionClassification {
  const ke = keFromGradient(dNdh);
  const dMdh = dNdh + CURVATURE_TERM_M_PER_KM;
  const rayRadiusKm = Math.abs(dNdh) < 1e-9 ? Infinity : -1e6 / dNdh;

  if (dNdh > 0) {
    return {
      id: 'sub',
      label: '次折射',
      desc: '射线上翘，等效地球变小，视距缩短',
      ke,
      dMdh,
      rayRadiusKm,
    };
  }
  if (dNdh >= -79) {
    return {
      id: 'normal',
      label: Math.abs(dNdh + 39) <= 2 ? '标准折射' : '正常折射',
      desc: '射线略微下弯，视距较几何视距略有延伸',
      ke,
      dMdh,
      rayRadiusKm,
    };
  }
  if (dNdh >= -157) {
    return {
      id: 'super',
      label: Math.abs(dNdh + 157) < 0.5 ? '临界折射（等效平地）' : '超折射',
      desc: '射线显著下弯，无线电视距大幅延长',
      ke,
      dMdh,
      rayRadiusKm,
    };
  }
  return {
    id: 'trapping',
    label: '陷获（大气波导）',
    desc: '射线曲率大于地球曲率，被困于波导层内超视距传播',
    ke,
    dMdh,
    rayRadiusKm,
  };
}

/**
 * Standard reference atmosphere state at altitude hKm (0..30 km)
 * following ITU-R P.835-6 mean annual global reference atmosphere.
 */
export interface StandardAtmoState {
  hKm: number;
  pHpa: number;
  tK: number;
  rhoGm3: number;
  eHpa: number;
}

export function standardAtmosphere(hKm: number, rhoSurface = 7.5): StandardAtmoState {
  const h = Math.max(0, Math.min(80, hKm));
  let tK: number;
  let pHpa: number;

  if (h <= 11) {
    tK = 288.15 - 6.5 * h;
    pHpa = 1013.25 * Math.pow(288.15 / tK, -34.1632 / 6.5);
  } else if (h <= 20) {
    tK = 216.65;
    const p11 = 226.3206;
    pHpa = p11 * Math.exp((-34.1632 * (h - 11)) / 216.65);
  } else if (h <= 32) {
    tK = 216.65 + 1.0 * (h - 20);
    const p20 = 54.7489;
    pHpa = p20 * Math.pow(216.65 / tK, 34.1632 / 1.0);
  } else {
    tK = 228.65 + 2.8 * (h - 32);
    const p32 = 8.6802;
    pHpa = p32 * Math.pow(228.65 / tK, 34.1632 / 2.8);
  }

  // Water vapour scale height ~ 2.0 km (ITU-R P.835-6)
  const rhoGm3 = rhoSurface * Math.exp(-h / 2.0);
  const eHpa = vaporPressureFromDensity(rhoGm3, tK);
  return { hKm: h, pHpa, tK, rhoGm3, eHpa };
}
