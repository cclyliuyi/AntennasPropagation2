/**
 * Spherical Mirror Geometry, Secant Law, MUF, FOT, and Flat-Earth Skip Distance
 * Reference: Davies "Ionospheric Radio", Chapter 11 Spec §7.3 D3, §9.1–9.2, Appendix A G-05/G-07
 *
 * NOTE (Iron Rule #1):
 * Mirror model is ONLY used for analytical MUF / comparison cards explicitly labeled "镜面模型".
 * All curved-Earth ray paths in S0/S3/S4 come from spherical RK4 ray tracing (raytraceIono.ts).
 */

export const R_EARTH_KM = 6371.0;

export interface MirrorGeometryResult {
  distanceKm: number;
  hVirtKm: number;
  alphaDeg: number;
  phi0Deg: number;
  elevDeg: number;
  secPhi0: number;
  maxHopKm: number;
  secPhi0Max: number;
  singleHopReachable: boolean;
  hopsNeeded: number;
}

/**
 * Maximum single-hop ground range (km) and maximum sec(phi0) for mirror height h' (km) on spherical Earth.
 * alpha_max = arccos(a / (a + h')), maxHop = 2 * a * alpha_max
 * sin(phi0_max) = a / (a + h') => sec(phi0_max) = 1 / sqrt(1 - (a/(a+h'))^2)
 */
export function maxSingleHop(hVirtKm: number): { maxHopKm: number; secPhi0Max: number; alphaMaxDeg: number } {
  const ratio = R_EARTH_KM / (R_EARTH_KM + hVirtKm);
  const alphaMaxRad = Math.acos(Math.min(1, ratio));
  const maxHopKm = 2 * R_EARTH_KM * alphaMaxRad;
  const sinPhiMax = ratio;
  const cosPhiMax = Math.sqrt(Math.max(1e-12, 1 - sinPhiMax * sinPhiMax));
  return {
    maxHopKm,
    secPhi0Max: 1 / cosPhiMax,
    alphaMaxDeg: (alphaMaxRad * 180) / Math.PI,
  };
}

/**
 * Spherical mirror geometry for ground distance d (km) and virtual reflection height h' (km) (D3-s4, G-05).
 */
export function mirrorGeometry(distanceKm: number, hVirtKm = 300): MirrorGeometryResult {
  const { maxHopKm, secPhi0Max } = maxSingleHop(hVirtKm);
  const hopsNeeded = Math.max(1, Math.ceil(distanceKm / Math.max(1, maxHopKm)));
  const singleHopReachable = distanceKm <= maxHopKm;
  const hopDistKm = singleHopReachable ? distanceKm : distanceKm / hopsNeeded;

  const alphaRad = hopDistKm / (2 * R_EARTH_KM);
  const tanPhi0 = Math.sin(alphaRad) / (1 + hVirtKm / R_EARTH_KM - Math.cos(alphaRad));
  const phi0Rad = Math.atan(tanPhi0);
  const elevRad = Math.max(0, Math.PI / 2 - alphaRad - phi0Rad);
  const secPhi0 = 1 / Math.cos(phi0Rad);

  return {
    distanceKm,
    hVirtKm,
    alphaDeg: (alphaRad * 180) / Math.PI,
    phi0Deg: (phi0Rad * 180) / Math.PI,
    elevDeg: (elevRad * 180) / Math.PI,
    secPhi0,
    maxHopKm,
    secPhi0Max,
    singleHopReachable,
    hopsNeeded,
  };
}

/**
 * Mirror-model MUF and FOT (0.85 * MUF) for critical frequency foMhz, distance d (km), virtual height h' (km).
 */
export function mufMirror(
  foMhz: number,
  distanceKm: number,
  hVirtKm = 300,
): {
  mufMhz: number;
  fotMhz: number;
  geom: MirrorGeometryResult;
} {
  const geom = mirrorGeometry(distanceKm, hVirtKm);
  const mufMhz = foMhz * geom.secPhi0;
  return {
    mufMhz,
    fotMhz: 0.85 * mufMhz,
    geom,
  };
}

/**
 * Flat-Earth mirror skip distance formula (D3-s5, G-07):
 * d_skip ≈ 2 * h' * sqrt((f / fo)^2 - 1)
 */
export function skipFlatMirrorKm(freqMhz: number, foMhz: number, hVirtKm = 300): number {
  if (foMhz <= 0 || freqMhz <= foMhz) return 0;
  const r = freqMhz / foMhz;
  return 2 * hVirtKm * Math.sqrt(r * r - 1);
}

/**
 * D-layer crossing angle phi_D (deg) and sec(phi_D) at altitude hDKm = 80 km for launch elevation elevDeg (G-08).
 * sin(phi_D) = a * cos(elev) / (a + hD)
 */
export function dLayerCrossing(elevDeg: number, hDKm = 80): { phiDDeg: number; secPhiD: number } {
  const cosEl = Math.cos((Math.max(0, Math.min(90, elevDeg)) * Math.PI) / 180);
  const sinPhiD = Math.min(0.999999, (R_EARTH_KM * cosEl) / (R_EARTH_KM + hDKm));
  const phiDRad = Math.asin(sinPhiD);
  return {
    phiDDeg: (phiDRad * 180) / Math.PI,
    secPhiD: 1 / Math.cos(phiDRad),
  };
}

/**
 * Recommended half-wave horizontal dipole height h/lambda for target elevation angle elevDeg (Ch04 echo).
 * First ground-reflection lobe maximum occurs at sin(elev) = lambda / (4h) -> h/lambda = 1 / (4 * sin(elev)).
 */
export function dipoleHeightForElevation(elevDeg: number, freqMhz: number): {
  heightInLambda: number;
  heightM: number;
  wavelengthM: number;
} {
  const sinEl = Math.max(0.05, Math.sin((elevDeg * Math.PI) / 180));
  const heightInLambda = 1 / (4 * sinEl);
  const wavelengthM = 299.792458 / Math.max(0.1, freqMhz);
  return {
    heightInLambda,
    heightM: heightInLambda * wavelengthM,
    wavelengthM,
  };
}
