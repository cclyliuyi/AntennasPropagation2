import { R_EARTH } from '../constants.ts';

export const EARTH_RADIUS_KM = R_EARTH / 1000; // 6371 km

/**
 * Effective Earth-radius factor k_e from refractivity gradient dN/dh (N-units/km).
 * k_e = 1 / (1 + a_km * dNdh * 1e-6).
 * At dN/dh = -156.9612 N/km, k_e -> Infinity (ducting threshold).
 */
export function keFromGradient(dNdh: number): number {
  const denom = 1 + EARTH_RADIUS_KM * dNdh * 1e-6;
  if (Math.abs(denom) < 1e-7) return Infinity;
  return 1 / denom;
}

/**
 * Refractivity gradient dN/dh (N-units/km) corresponding to a given k_e.
 */
export function gradientFromKe(ke: number): number {
  if (!Number.isFinite(ke)) {
    return -1e6 / EARTH_RADIUS_KM; // ~ -156.96 N/km
  }
  return ((1 / ke) - 1) * (1e6 / EARTH_RADIUS_KM);
}

/**
 * Effective Earth radius a_e in km.
 */
export function effectiveEarthRadiusKm(ke: number): number {
  if (!Number.isFinite(ke)) return Infinity;
  return ke * EARTH_RADIUS_KM;
}

/**
 * Exact radio horizon distance (km) from height h (m) with effective Earth radius factor k_e.
 * d_h = sqrt(2 * a_e * h + h^2).
 */
export function horizonDistanceKm(heightM: number, ke: number = 4 / 3): number {
  if (heightM <= 0) return 0;
  if (!Number.isFinite(ke) || ke <= 0) return Infinity;
  const aeM = ke * R_EARTH;
  return Math.sqrt(2 * aeM * heightM + heightM * heightM) / 1000;
}

/**
 * Approximate radio horizon distance (km) dropping h^2 term (D1-s1 / A1).
 */
export function horizonDistanceApproxKm(heightM: number, ke: number = 4 / 3): number {
  if (heightM <= 0) return 0;
  if (!Number.isFinite(ke) || ke <= 0) return Infinity;
  const aeM = ke * R_EARTH;
  return Math.sqrt(2 * aeM * heightM) / 1000;
}

/**
 * Radio line-of-sight distance (km) between two antennas at heights htM and hrM (m).
 */
export function losDistanceKm(htM: number, hrM: number, ke: number = 4 / 3): number {
  return horizonDistanceKm(htM, ke) + horizonDistanceKm(hrM, ke);
}

/**
 * Minimum equal tower height (m) for two towers separated by distKm to achieve grazing LoS.
 */
export function equalTowerHeightForLosM(distKm: number, ke: number = 4 / 3): number {
  if (distKm <= 0) return 0;
  if (!Number.isFinite(ke) || ke <= 0) return 0;
  const halfM = (distKm * 1000) / 2;
  const aeM = ke * R_EARTH;
  return Math.sqrt(aeM * aeM + halfM * halfM) - aeM;
}

/**
 * Earth bulge b(d1) in meters at position d1Km along a path of total length d1Km + d2Km.
 * b = (d1 * d2) / (2 * k_e * a)
 */
export function earthBulgeM(d1Km: number, d2Km: number, ke: number = 4 / 3): number {
  if (d1Km <= 0 || d2Km <= 0) return 0;
  if (!Number.isFinite(ke)) return 0;
  const d1M = d1Km * 1000;
  const d2M = d2Km * 1000;
  const aeM = ke * R_EARTH;
  return (d1M * d2M) / (2 * aeM);
}

/**
 * Ray curvature radius rho (km) in true-Earth coordinates.
 * 1/rho = -dn/dh = (1 - 1/k_e) / a.
 * Positive means ray bends downward toward Earth.
 */
export function rayCurvatureRadiusKm(ke: number): number {
  const invRho = (1 - (Number.isFinite(ke) ? 1 / ke : 0)) / EARTH_RADIUS_KM;
  if (Math.abs(invRho) < 1e-12) return Infinity;
  return 1 / invRho;
}

/**
 * Compute height of the ray above smooth spherical Earth (m) at distance xKm along path dKm
 * using TRUE curved-ray + TRUE spherical Earth geometry (for P1 dual-view verification).
 */
export function trueEarthRayHeightAboveGroundM(
  xKm: number,
  dKm: number,
  htM: number,
  hrM: number,
  ke: number = 4 / 3,
): number {
  if (dKm <= 0) return htM;
  const d1 = xKm * 1000;
  const d2 = (dKm - xKm) * 1000;
  // True Earth surface drops by d1*d2/(2*a) below the chord; ray bends downward by d1*d2/(2*rho)
  // Relative to true Earth surface: chord height is linear interp of ht, hr;
  // Earth rises by +d1*d2/(2a) relative to chord, while downward-curving ray arches UP above chord by +d1*d2/(2*rho)!
  // Wait: a ray arching between (0, ht) and (d, hr) with downward curvature 1/rho bows ABOVE the straight chord by d1*d2/(2*rho).
  // Meanwhile the spherical Earth bows ABOVE the straight chord by d1*d2/(2*a).
  // Net height above Earth = h_chord(x) + d1*d2/(2*rho) - d1*d2/(2*a).
  const hChord = htM + ((hrM - htM) * xKm) / dKm;
  const invRhoM = (1 - (Number.isFinite(ke) ? 1 / ke : 0)) / R_EARTH;
  const rayArchM = 0.5 * d1 * d2 * invRhoM;
  const trueBulgeM = (d1 * d2) / (2 * R_EARTH);
  return hChord + rayArchM - trueBulgeM;
}

/**
 * Sample points [xKm, yM] for either 'true_earth' (curved Earth surface + curved ray)
 * or 'equivalent_earth' (bulged effective Earth + straight ray).
 * Both views produce identical clearance heights at every xKm.
 */
export function rayArc(
  dKm: number,
  htM: number,
  hrM: number,
  ke: number = 4 / 3,
  samples: number = 120,
): {
  xKm: number[];
  earthTrueM: number[];
  rayTrueM: number[];
  earthEquivM: number[];
  rayEquivM: number[];
  clearanceM: number[];
} {
  const xKm: number[] = [];
  const earthTrueM: number[] = [];
  const rayTrueM: number[] = [];
  const earthEquivM: number[] = [];
  const rayEquivM: number[] = [];
  const clearanceM: number[] = [];

  const invRhoM = (1 - (Number.isFinite(ke) ? 1 / ke : 0)) / R_EARTH;
  const dM = dKm * 1000;

  for (let i = 0; i <= samples; i++) {
    const f = i / samples;
    const x = f * dKm;
    const d1 = f * dM;
    const d2 = (1 - f) * dM;

    const hChord = htM + (hrM - htM) * f;
    // In true-Earth view, Earth surface arches up by d1*d2/(2a) relative to chord connecting base points (0,0) and (d,0)
    const bTrue = (d1 * d2) / (2 * R_EARTH);
    const rArch = 0.5 * d1 * d2 * invRhoM;
    const bEquiv = earthBulgeM(x, dKm - x, ke);

    xKm.push(x);
    earthTrueM.push(bTrue);
    rayTrueM.push(hChord + rArch);
    earthEquivM.push(bEquiv);
    rayEquivM.push(hChord);
    clearanceM.push(hChord - bEquiv);
  }

  return { xKm, earthTrueM, rayTrueM, earthEquivM, rayEquivM, clearanceM };
}
