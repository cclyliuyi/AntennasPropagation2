/**
 * Sky Noise & Rain-Induced Antenna Noise Temperature Increase ("The Second Account of Rain")
 * Reference: D6-s5..s6 & Appendix A G-08
 */

export const DEFAULT_MEDIUM_TEMP_K = 275.0;

/**
 * Rain-induced antenna noise temperature increase Delta_T (K):
 * Delta_T = T_m * (1 - 10^(-A / 10))
 */
export function rainNoiseTempK(attenuationDb: number, tMediumK = DEFAULT_MEDIUM_TEMP_K): number {
  const A = Math.max(0, attenuationDb);
  return tMediumK * (1 - Math.pow(10, -A / 10));
}

/**
 * G/T degradation (dB) due to sky noise temperature rise on a downlink receiver
 * with clear-sky system noise temperature T_clear (K).
 */
export function gtDegradationDb(
  attenuationDb: number,
  tClearK = 120.0,
  tMediumK = DEFAULT_MEDIUM_TEMP_K,
): number {
  const deltaT = rainNoiseTempK(attenuationDb, tMediumK);
  const tSys = Math.max(1, tClearK) + deltaT;
  return 10 * Math.log10(tSys / Math.max(1, tClearK));
}

/**
 * Total downlink rain degradation M_rain (dB) = A_rain + Delta(G/T) (dB).
 */
export function totalRainMarginDb(
  attenuationDb: number,
  tClearK = 120.0,
  tMediumK = DEFAULT_MEDIUM_TEMP_K,
): {
  attenuationDb: number;
  deltaTK: number;
  tSysK: number;
  gtDegDb: number;
  totalDb: number;
} {
  const A = Math.max(0, attenuationDb);
  const deltaTK = rainNoiseTempK(A, tMediumK);
  const tSysK = Math.max(1, tClearK) + deltaTK;
  const gtDegDb = 10 * Math.log10(tSysK / Math.max(1, tClearK));
  return {
    attenuationDb: A,
    deltaTK,
    tSysK,
    gtDegDb,
    totalDb: A + gtDegDb,
  };
}
