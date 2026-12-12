/**
 * Link Availability, Rain Margin Inversion, Outage Time & ACM Spectral Efficiency
 * Reference: D6-s6..s7 & Appendix A G-12
 */

import { scaleRainAttenuationP, slantRainAttenuation, type RainPolarization } from './rain';
import { DEFAULT_MEDIUM_TEMP_K, totalRainMarginDb } from './skynoise';

export const HOURS_PER_YEAR = 365.25 * 24; // 8766 h
export const MINUTES_PER_YEAR = HOURS_PER_YEAR * 60; // 525960 min

export type LinkDirection = 'downlink' | 'uplink';

export interface AvailabilityLinkSpec {
  fGhz: number;
  r001: number;
  elDeg: number;
  latDeg: number;
  hsKm: number;
  h0Km: number;
  pol: RainPolarization;
  tClearK: number;
  tMediumK?: number;
  direction: LinkDirection;
}

export interface AvailabilityPoint {
  p: number;              // exceedance percentage (%)
  availabilityPct: number;
  outageMin: number;
  outageHours: number;
  apDb: number;           // attenuation only
  deltaTK: number;
  gtDegDb: number;
  totalMarginDb: number;  // attenuation + noise (downlink) or attenuation only (uplink)
}

/**
 * Convert exceedance probability p (%) to annual outage minutes and hours (365.25 days/yr).
 */
export function outageFromPercent(pPct: number): { minutes: number; hours: number } {
  const frac = Math.max(0, pPct) / 100;
  return {
    minutes: frac * MINUTES_PER_YEAR,
    hours: frac * HOURS_PER_YEAR,
  };
}

/**
 * Evaluate rain attenuation and total required margin at a specific exceedance percentage p (%).
 */
export function marginAtExceedance(
  spec: AvailabilityLinkSpec,
  pPct: number,
  precomputedA001?: number,
): AvailabilityPoint {
  const A001 =
    precomputedA001 ??
    slantRainAttenuation({
      fGhz: spec.fGhz,
      r001: spec.r001,
      elDeg: spec.elDeg,
      latDeg: spec.latDeg,
      hsKm: spec.hsKm,
      h0Km: spec.h0Km,
      pol: spec.pol,
      pList: [0.01],
    }).A001;

  const apDb = scaleRainAttenuationP(A001, pPct, spec.latDeg, spec.elDeg);
  const { deltaTK, gtDegDb, totalDb } = totalRainMarginDb(
    apDb,
    spec.tClearK,
    spec.tMediumK ?? DEFAULT_MEDIUM_TEMP_K,
  );
  const totalMarginDb = spec.direction === 'downlink' ? totalDb : apDb;
  const { minutes, hours } = outageFromPercent(pPct);

  return {
    p: pPct,
    availabilityPct: 100 - pPct,
    outageMin: minutes,
    outageHours: hours,
    apDb,
    deltaTK: spec.direction === 'downlink' ? deltaTK : 0,
    gtDegDb: spec.direction === 'downlink' ? gtDegDb : 0,
    totalMarginDb,
  };
}

/**
 * Compute full exceedance curve across p in [0.001%, 5%].
 */
export function marginCurve(spec: AvailabilityLinkSpec, pValues?: number[]): AvailabilityPoint[] {
  const slant = slantRainAttenuation({
    fGhz: spec.fGhz,
    r001: spec.r001,
    elDeg: spec.elDeg,
    latDeg: spec.latDeg,
    hsKm: spec.hsKm,
    h0Km: spec.h0Km,
    pol: spec.pol,
    pList: [0.01],
  });

  const grid =
    pValues ??
    Array.from({ length: 65 }, (_, i) => Math.pow(10, -3 + ((Math.log10(5) + 3) * i) / 64));

  return grid.map((p) => marginAtExceedance(spec, p, slant.A001));
}

/**
 * Invert total rain margin M (dB) -> exceedance probability p (%) via log-domain bisection.
 * Also computes what attenuation-only evaluation would falsely claim (M6 comparison).
 */
export function availabilityFromMargin(
  spec: AvailabilityLinkSpec,
  availableMarginDb: number,
): {
  p: number;
  availabilityPct: number;
  outageMin: number;
  outageHours: number;
  allowedApDb: number;
  gtDegDb: number;
  deltaTK: number;
  attenuationOnlyP: number;
  attenuationOnlyAvailPct: number;
} {
  const slant = slantRainAttenuation({
    fGhz: spec.fGhz,
    r001: spec.r001,
    elDeg: spec.elDeg,
    latDeg: spec.latDeg,
    hsKm: spec.hsKm,
    h0Km: spec.h0Km,
    pol: spec.pol,
    pList: [0.01],
  });

  const invert = (includeNoise: boolean): number => {
    const evalM = (p: number) => {
      const ap = scaleRainAttenuationP(slant.A001, p, spec.latDeg, spec.elDeg);
      if (!includeNoise) return ap;
      return totalRainMarginDb(ap, spec.tClearK, spec.tMediumK ?? DEFAULT_MEDIUM_TEMP_K).totalDb;
    };

    const pLow = 0.0005;
    const pHigh = 10.0;
    if (availableMarginDb >= evalM(pLow)) return pLow;
    if (availableMarginDb <= evalM(pHigh)) return pHigh;

    let lo = Math.log10(pLow);
    let hi = Math.log10(pHigh);
    for (let iter = 0; iter < 60; iter++) {
      const mid = 0.5 * (lo + hi);
      const val = evalM(Math.pow(10, mid));
      // val decreases monotonically as p increases
      if (val > availableMarginDb) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return Math.pow(10, 0.5 * (lo + hi));
  };

  const p = invert(spec.direction === 'downlink');
  const attenuationOnlyP = invert(false);
  const pt = marginAtExceedance(spec, p, slant.A001);

  return {
    p,
    availabilityPct: 100 - p,
    outageMin: pt.outageMin,
    outageHours: pt.outageHours,
    allowedApDb: pt.apDb,
    gtDegDb: pt.gtDegDb,
    deltaTK: pt.deltaTK,
    attenuationOnlyP,
    attenuationOnlyAvailPct: 100 - attenuationOnlyP,
  };
}

/**
 * Pedagogical Shannon-gap ACM average spectral efficiency model (S6):
 * eta(SNR) = log2(1 + SNR_lin / Gamma_lin), Gamma = 3 dB default.
 */
export function acmAverageEfficiency(
  spec: AvailabilityLinkSpec,
  clearSkySnrDb: number,
  minSnrDb = 0,
  gapDb = 3.0,
): {
  avgBpsHz: number;
  clearBpsHz: number;
  lowestModeOutageMin: number;
  lowestModeAvailPct: number;
} {
  const gapLin = Math.pow(10, gapDb / 10);
  const eff = (snrDb: number) =>
    snrDb < minSnrDb ? 0 : Math.log2(1 + Math.pow(10, snrDb / 10) / gapLin);

  const clearBpsHz = eff(clearSkySnrDb);
  const maxFadeBeforeDrop = Math.max(0, clearSkySnrDb - minSnrDb);
  const lowestRes = availabilityFromMargin(spec, maxFadeBeforeDrop);

  // Numerical expectation over exceedance CDF using trapezoidal integration over p in [0.001%, 5%]
  const slant = slantRainAttenuation({
    fGhz: spec.fGhz,
    r001: spec.r001,
    elDeg: spec.elDeg,
    latDeg: spec.latDeg,
    hsKm: spec.hsKm,
    h0Km: spec.h0Km,
    pol: spec.pol,
    pList: [0.01],
  });

  const pGrid = Array.from({ length: 48 }, (_, i) =>
    Math.pow(10, -3 + ((Math.log10(5) + 3) * i) / 47),
  );
  let weighted = (1 - pGrid[pGrid.length - 1] / 100) * clearBpsHz;
  for (let i = 0; i < pGrid.length - 1; i++) {
    const dpFrac = (pGrid[i + 1] - pGrid[i]) / 100;
    const pMid = Math.sqrt(pGrid[i] * pGrid[i + 1]);
    const fadeDb = marginAtExceedance(spec, pMid, slant.A001).totalMarginDb;
    weighted += dpFrac * eff(clearSkySnrDb - fadeDb);
  }

  return {
    avgBpsHz: weighted,
    clearBpsHz,
    lowestModeOutageMin: lowestRes.outageMin,
    lowestModeAvailPct: lowestRes.availabilityPct,
  };
}
