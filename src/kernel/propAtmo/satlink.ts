/**
 * Dynamic Satellite Downlink Budget (C/N_0, C/N, Scan Loss, Slant Gas & Rain Two Accounts)
 * Reference: D6-s4..s6 & Appendix A G-11
 */

import { C_LIGHT_M_S, simulatePass, type SimulatedPass } from './satgeom';
import { totalRainMarginDb, DEFAULT_MEDIUM_TEMP_K } from './skynoise';
import { standardAtmosphere } from './refractivity';
import { slantGasEquivalent } from './gas';
import { scaleRainAttenuationP, slantRainAttenuation, type RainPolarization } from './rain';

export const BOLTZMANN_DBW_K_HZ = -228.599167; // 10*log10(1.380649e-23)

export type TerminalType = 'flat_array' | 'tracking_dish';
export type PassRainMode = 'none' | 'fixed' | 'p618';

export interface SatLinkParams {
  eirpDbw: number;
  freqGhz: number;
  terminalType: TerminalType;
  g0Dbi: number;          // boresight / zenith gain (dBi)
  scanExpN: number;       // flat phased array cos^n(theta_scan) exponent (default 1.2)
  tClearK: number;        // clear-sky system noise temp (K)
  bwMhz: number;          // channel bandwidth (MHz)
  gasMode: 'manual' | 'p676';
  zenithGasDb: number;    // used when gasMode === 'manual' (default 0.10 dB for G-11)
  rhoGm3?: number;        // reference density at sea level
  hsKm?: number;          // station altitude for gas and rain paths
  rainMode: PassRainMode;
  fixedRainDb: number;    // fixed rain attenuation when rainMode === 'fixed'
  rainR001?: number;
  rainP?: number;
  rainLatDeg?: number;
  rainH0Km?: number;
  rainPol?: RainPolarization;
  cnThresholdDb: number;
  tMediumK?: number;
}

export interface SatLinkFrame {
  tS: number;
  elDeg: number;
  azDeg: number;
  rangeKm: number;
  delayMs: number;
  dopplerKhz: number;
  dopplerRateKhzS: number;
  fsplDb: number;
  gasDb: number;
  rainDb: number;
  scanLossDb: number;
  rxGainDbi: number;
  deltaTK: number;
  tSysK: number;
  gtDegDb: number;
  cn0DbHz: number;
  cnDb: number;
  marginDb: number;
  inService: boolean;
}

/**
 * Free-space path loss (dB) from frequency fGhz and slant range rangeKm:
 * FSPL = 20*log10(4 * pi * d / lambda)
 */
export function fsplSatDb(freqGhz: number, rangeKm: number): number {
  const fHz = freqGhz * 1e9;
  const dM = Math.max(1e-3, rangeKm) * 1000;
  return 20 * Math.log10((4 * Math.PI * dM * fHz) / C_LIGHT_M_S);
}

/**
 * User terminal receive antenna gain (dBi) at elevation angle elDeg.
 * Flat zenith-facing phased array has scan angle = 90 - elDeg, loss = -10 * n * log10(cos(theta_scan)).
 */
export function terminalGain(
  type: TerminalType,
  elDeg: number,
  g0Dbi: number,
  scanExpN = 1.2,
): { gainDbi: number; scanLossDb: number } {
  if (type === 'tracking_dish') {
    return { gainDbi: g0Dbi, scanLossDb: 0 };
  }
  const safeEl = Math.max(1, Math.min(90, elDeg));
  const scanAngleRad = ((90 - safeEl) * Math.PI) / 180;
  const cosScan = Math.max(1e-4, Math.cos(scanAngleRad));
  const scanLossDb = -10 * scanExpN * Math.log10(cosScan);
  return { gainDbi: g0Dbi - scanLossDb, scanLossDb };
}

/**
 * Single-instant C/N_0 and C/N budget (D6-s4..s5).
 */
export function evalSatLinkInstant(input: {
  eirpDbw: number;
  freqGhz: number;
  rangeKm: number;
  elDeg: number;
  gasDb: number;
  rainDb: number;
  rxGainDbi: number;
  tClearK: number;
  bwMhz: number;
  cnThresholdDb?: number;
  tMediumK?: number;
}): {
  fsplDb: number;
  deltaTK: number;
  tSysK: number;
  gtDegDb: number;
  cn0DbHz: number;
  cnDb: number;
  marginDb: number;
} {
  const {
    eirpDbw,
    freqGhz,
    rangeKm,
    gasDb,
    rainDb,
    rxGainDbi,
    tClearK,
    bwMhz,
    cnThresholdDb = 8,
    tMediumK = DEFAULT_MEDIUM_TEMP_K,
  } = input;

  const fsplDb = fsplSatDb(freqGhz, rangeKm);
  // Rain's two accounts: attenuation + sky noise rise (Iron Rule #3)
  const { deltaTK, tSysK, gtDegDb } = totalRainMarginDb(rainDb, tClearK, tMediumK);
  const cn0DbHz =
    eirpDbw -
    fsplDb -
    gasDb -
    rainDb +
    rxGainDbi -
    10 * Math.log10(tSysK) -
    BOLTZMANN_DBW_K_HZ;
  const cnDb = cn0DbHz - 10 * Math.log10(Math.max(1e-6, bwMhz) * 1e6);
  return {
    fsplDb,
    deltaTK,
    tSysK,
    gtDegDb,
    cn0DbHz,
    cnDb,
    marginDb: cnDb - cnThresholdDb,
  };
}

export interface SimulatedLinkTimeline {
  pass: SimulatedPass;
  frames: SatLinkFrame[];
  serviceSummary: {
    visibleDurationS: number;
    cnMaxDb: number;
    cnMinDb: number;
    cnSwingDb: number;
    negativeMarginS: number;
    minMarginDb: number;
    maxDopplerKhz: number;
  };
}

/**
 * Compute full frame-by-frame dynamic link budget timeline for a LEO pass.
 */
export function simulateLinkTimeline(
  orbit: { hKm: number; maxElDeg: number; minElDeg: number; dtS?: number },
  link: SatLinkParams,
): SimulatedLinkTimeline {
  const pass = simulatePass({
    hKm: orbit.hKm,
    maxElDeg: orbit.maxElDeg,
    minElDeg: orbit.minElDeg,
    freqGhz: link.freqGhz,
    dtS: orbit.dtS ?? 1.0,
  });

  const atm = standardAtmosphere(link.hsKm ?? 0, link.rhoGm3 ?? 7.5);
  // The equivalent-height expression factors into a zenith loss and the slant multiplier.
  const zenithGas = link.gasMode === 'p676'
    ? slantGasEquivalent(link.freqGhz, 90, atm.pHpa, atm.tK, atm.rhoGm3).totalDb
    : link.zenithGasDb;
  const frames: SatLinkFrame[] = pass.samples.map((s) => {
    const safeEl = Math.max(5, s.elDeg);
    const sinEl = Math.sin((safeEl * Math.PI) / 180);
    const gasDb = zenithGas / sinEl;

    let rainDb = 0;
    if (link.rainMode === 'fixed') {
      rainDb = Math.max(0, link.fixedRainDb);
    } else if (link.rainMode === 'p618') {
      const slant = slantRainAttenuation({
        fGhz: link.freqGhz,
        r001: link.rainR001 ?? 50,
        elDeg: safeEl,
        latDeg: link.rainLatDeg ?? 31,
        hsKm: link.hsKm ?? 0,
        h0Km: link.rainH0Km ?? 4.5,
        pol: link.rainPol ?? 'C',
        pList: [0.01],
      });
      rainDb = scaleRainAttenuationP(slant.A001, link.rainP ?? 0.1, link.rainLatDeg ?? 31, safeEl);
    }

    const { gainDbi, scanLossDb } = terminalGain(
      link.terminalType,
      s.elDeg,
      link.g0Dbi,
      link.scanExpN,
    );

    const budget = evalSatLinkInstant({
      eirpDbw: link.eirpDbw,
      freqGhz: link.freqGhz,
      rangeKm: s.rangeKm,
      elDeg: s.elDeg,
      gasDb,
      rainDb,
      rxGainDbi: gainDbi,
      tClearK: link.tClearK,
      bwMhz: link.bwMhz,
      cnThresholdDb: link.cnThresholdDb,
      tMediumK: link.tMediumK,
    });

    return {
      tS: s.tS,
      elDeg: s.elDeg,
      azDeg: s.azDeg,
      rangeKm: s.rangeKm,
      delayMs: s.delayMs,
      dopplerKhz: s.dopplerKhz,
      dopplerRateKhzS: s.dopplerRateKhzS,
      fsplDb: budget.fsplDb,
      gasDb,
      rainDb,
      scanLossDb,
      rxGainDbi: gainDbi,
      deltaTK: budget.deltaTK,
      tSysK: budget.tSysK,
      gtDegDb: budget.gtDegDb,
      cn0DbHz: budget.cn0DbHz,
      cnDb: budget.cnDb,
      marginDb: budget.marginDb,
      inService: s.inService,
    };
  });

  const inServiceFrames = frames.filter((f) => f.inService);
  let cnMaxDb = -Infinity;
  let cnMinDb = Infinity;
  let minMarginDb = Infinity;
  let maxDopplerKhz = 0;
  // Service boundary samples are inserted between nominal time steps.
  // Integrate actual intervals and linearly interpolate a threshold crossing.
  let negativeMarginS = 0;
  for (let i = 1; i < inServiceFrames.length; i++) {
    const left = inServiceFrames[i - 1], right = inServiceFrames[i];
    const dt = right.tS - left.tS;
    const lo = Math.min(left.marginDb, right.marginDb), hi = Math.max(left.marginDb, right.marginDb);
    if (hi < 0) negativeMarginS += dt;
    else if (lo < 0) negativeMarginS += dt * -lo / (hi - lo);
  }

  for (const f of inServiceFrames) {
    if (f.cnDb > cnMaxDb) cnMaxDb = f.cnDb;
    if (f.cnDb < cnMinDb) cnMinDb = f.cnDb;
    if (f.marginDb < minMarginDb) minMarginDb = f.marginDb;
    if (Math.abs(f.dopplerKhz) > maxDopplerKhz) maxDopplerKhz = Math.abs(f.dopplerKhz);
  }

  if (inServiceFrames.length === 0) {
    cnMaxDb = 0;
    cnMinDb = 0;
    minMarginDb = 0;
  }

  return {
    pass,
    frames,
    serviceSummary: {
      visibleDurationS: pass.visibleDurationS,
      cnMaxDb,
      cnMinDb,
      cnSwingDb: cnMaxDb - cnMinDb,
      negativeMarginS,
      minMarginDb,
      maxDopplerKhz,
    },
  };
}
