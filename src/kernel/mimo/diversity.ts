/**
 * Rayleigh Fading Outage Probability & Diversity Gain (Single, 2-branch SC, 2-branch MRC)
 * with correlation derating sqrt(1 - rho_e) and efficiency correction (§8.1, D2-s6/s7, G-06).
 */

export type DiversityScheme = 'single' | 'sc' | 'mrc';

/**
 * Outage probability P(gamma < x * gamma_bar) for normalized linear threshold x > 0.
 */
export function outageProb(x: number, scheme: DiversityScheme): number {
  if (x <= 0) return 0;
  const ex = Math.exp(-x);
  if (scheme === 'single') return 1 - ex;
  if (scheme === 'sc') return (1 - ex) * (1 - ex);
  // 2-branch MRC: 1 - exp(-x) * (1 + x)
  return 1 - ex * (1 + x);
}

/**
 * Invert outageProb(x, scheme) = pOut via bisection to find normalized SNR level x (linear & dB).
 */
export function levelAtOutage(
  pOut: number,
  scheme: DiversityScheme,
): { xLin: number; levelDb: number } {
  const p = Math.min(1 - 1e-12, Math.max(1e-12, pOut));
  if (scheme === 'single') {
    const x = -Math.log(1 - p);
    return { xLin: x, levelDb: 10 * Math.log10(x) };
  }
  if (scheme === 'sc') {
    const x = -Math.log(1 - Math.sqrt(p));
    return { xLin: x, levelDb: 10 * Math.log10(x) };
  }
  // MRC: monotonic root of 1 - e^{-x}(1 + x) = p
  let lo = 0;
  let hi = 50;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    if (outageProb(mid, 'mrc') < p) lo = mid;
    else hi = mid;
  }
  const x = 0.5 * (lo + hi);
  return { xLin: x, levelDb: 10 * Math.log10(x) };
}

/**
 * Compute diversity gain relative to single branch at outage probability pOut (e.g. 0.01 = 1%),
 * with optional correlation derating 10*log10(sqrt(1 - rho_e)) = 5*log10(1 - rho_e) (G-06)
 * and total efficiency factor.
 */
export function diversityGainSummary(params: {
  pOut?: number;
  scheme: DiversityScheme;
  rhoE?: number;
  efficiency?: number;
}): {
  singleLevelDb: number;
  combinedLevelDb: number;
  idealGainDb: number;
  corrPenaltyDb: number;
  effPenaltyDb: number;
  effectiveGainDb: number;
} {
  const { pOut = 0.01, scheme, rhoE = 0, efficiency = 1 } = params;
  const single = levelAtOutage(pOut, 'single');
  const comb = levelAtOutage(pOut, scheme);
  const idealGainDb = comb.levelDb - single.levelDb;

  // Engineering correlation derating factor sqrt(1 - rho_e) -> 10*log10(sqrt(1-rho_e)) dB (G-06)
  const clampedRho = Math.min(0.9999, Math.max(0, rhoE));
  const corrPenaltyDb = scheme === 'single' ? 0 : 10 * Math.log10(Math.sqrt(1 - clampedRho));
  const effPenaltyDb = 10 * Math.log10(Math.max(1e-6, efficiency));
  const effectiveGainDb = idealGainDb + corrPenaltyDb + effPenaltyDb;

  return {
    singleLevelDb: single.levelDb,
    combinedLevelDb: comb.levelDb,
    idealGainDb,
    corrPenaltyDb,
    effPenaltyDb,
    effectiveGainDb,
  };
}
