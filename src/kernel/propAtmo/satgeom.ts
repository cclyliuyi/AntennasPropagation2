/**
 * Circular-Orbit Satellite Geometry, Slant Range, Elevation, Visibility & Doppler Shift
 * Reference: D6-s1..s3, §9.2 & Appendix A G-10
 */

import { C0, R_EARTH } from '../constants.ts';

export const MU_EARTH_M3_S2 = 3.986004418e14;
export const EARTH_RADIUS_SAT_KM = R_EARTH / 1000;
export const C_LIGHT_M_S = C0;
export const GEO_ALTITUDE_KM = 35786.0;

/**
 * Circular orbital velocity v (km/s) at altitude H (km).
 */
export function orbitVelocityKmS(hKm: number): number {
  const rM = (EARTH_RADIUS_SAT_KM + hKm) * 1000;
  return Math.sqrt(MU_EARTH_M3_S2 / rM) / 1000;
}

/**
 * Orbital period T (minutes) at altitude H (km).
 */
export function orbitPeriodMin(hKm: number): number {
  const rM = (EARTH_RADIUS_SAT_KM + hKm) * 1000;
  const periodS = 2 * Math.PI * Math.sqrt((rM * rM * rM) / MU_EARTH_M3_S2);
  return periodS / 60;
}

/**
 * Orbital angular rate omega (rad/s) at altitude H (km).
 */
export function orbitOmegaRadS(hKm: number): number {
  const rM = (EARTH_RADIUS_SAT_KM + hKm) * 1000;
  return Math.sqrt(MU_EARTH_M3_S2 / (rM * rM * rM));
}

/**
 * Slant range d_s (km) from ground station to satellite at altitude H (km) and elevation angle elDeg.
 * d_s = sqrt((a + H)^2 - a^2 * cos^2(el)) - a * sin(el)
 */
export function slantRangeKm(hKm: number, elDeg: number): number {
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + hKm;
  const elRad = (elDeg * Math.PI) / 180;
  const c = Math.cos(elRad);
  const s = Math.sin(elRad);
  return Math.sqrt(r * r - a * a * c * c) - a * s;
}

/**
 * One-way propagation delay (ms) for slant range d_s (km).
 */
export function oneWayDelayMs(rangeKm: number): number {
  return ((rangeKm * 1000) / C_LIGHT_M_S) * 1000;
}

/**
 * Geocentric central angle lambda (rad) from elevation angle elDeg and altitude H (km).
 */
export function centralFromElevationRad(elDeg: number, hKm: number): number {
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + hKm;
  const elRad = (elDeg * Math.PI) / 180;
  const arg = Math.max(-1, Math.min(1, (a * Math.cos(elRad)) / r));
  return Math.acos(arg) - elRad;
}

/**
 * Elevation angle elDeg from geocentric central angle lambdaRad and altitude H (km).
 */
export function elevationFromCentralDeg(lambdaRad: number, hKm: number): number {
  if (lambdaRad <= 1e-12) return 90;
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + hKm;
  const elRad = Math.atan2(Math.cos(lambdaRad) - a / r, Math.sin(lambdaRad));
  return (elRad * 180) / Math.PI;
}

/**
 * Coverage footprint central angle (deg) and ground radius (km) for minimum elevation angle minElDeg.
 */
export function coverageGeometry(hKm: number, minElDeg: number): {
  centralAngleDeg: number;
  coverageRadiusKm: number;
} {
  const lambdaRad = centralFromElevationRad(minElDeg, hKm);
  return {
    centralAngleDeg: (lambdaRad * 180) / Math.PI,
    coverageRadiusKm: EARTH_RADIUS_SAT_KM * lambdaRad,
  };
}

/**
 * Maximum Doppler shift (kHz) for an overhead pass at elevation elDeg and carrier fGhz.
 */
export function overheadDopplerKhz(hKm: number, elDeg: number, fGhz: number): number {
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + hKm;
  const vMS = orbitVelocityKmS(hKm) * 1000;
  const elRad = (elDeg * Math.PI) / 180;
  const dopplerHz = ((fGhz * 1e9) / C_LIGHT_M_S) * vMS * (a / r) * Math.cos(elRad);
  return dopplerHz / 1000;
}

/**
 * Maximum Doppler rate magnitude |df_D/dt| (kHz/s) at zenith for overhead pass.
 * df_D/dt = -(f / c) * v^2 * a / (H * (a + H))
 */
export function zenithDopplerRateKhzS(hKm: number, fGhz: number): number {
  const aM = EARTH_RADIUS_SAT_KM * 1000;
  const hM = hKm * 1000;
  const vMS = orbitVelocityKmS(hKm) * 1000;
  const rateHzS = ((fGhz * 1e9) / C_LIGHT_M_S) * ((vMS * vMS * aM) / (hM * (aM + hM)));
  return rateHzS / 1000;
}

/**
 * Analytic visible pass duration (s) above minElDeg for pass peaking at maxElDeg.
 */
export function visiblePassDurationS(hKm: number, maxElDeg: number, minElDeg: number): number {
  if (maxElDeg <= minElDeg) return 0;
  const omega = orbitOmegaRadS(hKm);
  const lambda0 = centralFromElevationRad(minElDeg, hKm);
  const beta = centralFromElevationRad(maxElDeg, hKm);
  const ratio = Math.max(-1, Math.min(1, Math.cos(lambda0) / Math.max(1e-12, Math.cos(beta))));
  return (2 / omega) * Math.acos(ratio);
}

export interface PassSample {
  tS: number;           // seconds relative to closest approach (TCA = 0)
  elDeg: number;
  azDeg: number;        // 0 = N, 90 = E, 180 = S, 270 = W
  rangeKm: number;
  rangeRateKmS: number; // d(d_s)/dt (km/s), negative approaching, positive receding
  dopplerKhz: number;
  dopplerRateKhzS: number;
  delayMs: number;
  inService: boolean;   // elDeg >= minElDeg
}

export interface SimulatedPass {
  hKm: number;
  maxElDeg: number;
  minElDeg: number;
  vKmS: number;
  periodMin: number;
  visibleDurationS: number;
  horizonDurationS: number;
  coverageRadiusKm: number;
  samples: PassSample[];
}

/**
 * Simulate a complete circular-orbit satellite pass from horizon (el = 0°) to horizon (el = 0°)
 * with time step dtS (default 1.0 s for UI, or 0.25 s for high precision).
 * Strictly kernel-computed frame by frame (Iron Rule #4).
 */
export function simulatePass(params: {
  hKm: number;
  maxElDeg: number;
  minElDeg: number;
  freqGhz: number;
  dtS?: number;
}): SimulatedPass {
  const { hKm, maxElDeg, minElDeg, freqGhz, dtS = 1.0 } = params;
  const a = EARTH_RADIUS_SAT_KM;
  const r = a + hKm;
  const omega = orbitOmegaRadS(hKm);
  const vKmS = orbitVelocityKmS(hKm);
  const periodMin = orbitPeriodMin(hKm);

  const beta = centralFromElevationRad(Math.max(1, Math.min(90, maxElDeg)), hKm);
  const lambdaHorizon = centralFromElevationRad(0, hKm);
  const cosBeta = Math.cos(beta);
  const ratioH = Math.max(-1, Math.min(1, Math.cos(lambdaHorizon) / Math.max(1e-12, cosBeta)));
  const tHalfHorizon = Math.acos(ratioH) / omega;

  const visibleDurationS = visiblePassDurationS(hKm, maxElDeg, minElDeg);
  const { coverageRadiusKm } = coverageGeometry(hKm, minElDeg);

  const samples: PassSample[] = [];
  const halfSteps = Math.max(20, Math.ceil(tHalfHorizon / dtS));
  const actualDt = tHalfHorizon / halfSteps;
  const tSet: number[] = [];
  for (let i = -halfSteps; i <= halfSteps; i++) {
    tSet.push(i * actualDt);
  }
  const tHalfService = visibleDurationS / 2;
  if (tHalfService > 0 && tHalfService < tHalfHorizon) {
    tSet.push(-tHalfService, tHalfService);
  }
  tSet.sort((x, y) => x - y);
  const tList: number[] = [tSet[0]];
  for (let i = 1; i < tSet.length; i++) {
    if (tSet[i] - tList[tList.length - 1] > 1e-4) tList.push(tSet[i]);
  }

  for (let idx = 0; idx < tList.length; idx++) {
    const tS = tList[idx];
    const u = omega * tS; // along-track angle from TCA
    const cosLambda = Math.max(-1, Math.min(1, cosBeta * Math.cos(u)));
    const lambda = Math.acos(cosLambda);
    const elDeg = elevationFromCentralDeg(lambda, hKm);
    const rangeKm = Math.sqrt(a * a + r * r - 2 * a * r * cosLambda);
    // Analytic range rate: d(d_s)/dt = a * r * omega * cos(beta) * sin(omega * t) / d_s
    const rangeRateKmS = (a * r * omega * cosBeta * Math.sin(u)) / Math.max(1e-9, rangeKm);
    const dopplerKhz = (-(freqGhz * 1e9) * (rangeRateKmS * 1000)) / C_LIGHT_M_S / 1000;

    // Sky-view azimuth: satellite travels roughly SW -> NE (or W -> E) passing south/east of zenith by beta
    // For overhead pass (beta=0), az jumps from 270° (W) to 90° (E) at zenith
    const northComp = -Math.sin(beta); // offset south of zenith
    const eastComp = Math.cos(beta) * Math.sin(u);
    const azDeg = ((Math.atan2(eastComp, northComp) * 180) / Math.PI + 360) % 360;

    samples.push({
      tS,
      elDeg: Math.max(0, elDeg),
      azDeg,
      rangeKm,
      rangeRateKmS,
      dopplerKhz,
      dopplerRateKhzS: 0, // filled by central difference below
      delayMs: oneWayDelayMs(rangeKm),
      inService: elDeg >= minElDeg - 1e-6,
    });
  }

  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dt = Math.max(1e-6, next.tS - prev.tS);
    samples[i].dopplerRateKhzS = (next.dopplerKhz - prev.dopplerKhz) / dt;
  }

  return {
    hKm,
    maxElDeg,
    minElDeg,
    vKmS,
    periodMin,
    visibleDurationS,
    horizonDurationS: 2 * tHalfHorizon,
    coverageRadiusKm,
    samples,
  };
}
