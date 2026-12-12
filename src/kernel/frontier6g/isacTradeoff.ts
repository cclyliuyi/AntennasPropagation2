/**
 * T2.2b: 6G Frontier — Integrated Sensing & Communication (ISAC) Resource Tradeoff Kernel
 *
 * Couples:
 *   - Communication downlink (Friis + Shannon capacity): C(rho) = B log2(1 + SNR_c(rho))
 *   - Monostatic radar sensing (1/R_t^4 radar equation + Gabor ranging CRLB):
 *       sigma_R(rho) = C0 / (4 pi B_rms sqrt(2 SNR_echo(rho))),  B_rms = B / sqrt(12)
 *   - Comparison against orthogonal TDMA time-sharing baseline.
 */

export const C0 = 299792458;
export const KB = 1.380649e-23;
export const T0_K = 290;

export interface IsacParams {
  /** Carrier frequency in GHz (default 28 GHz) */
  freqGhz: number;
  /** Signal bandwidth B in MHz (default 400 MHz) */
  bandwidthMhz: number;
  /** Total transmit power in dBm (default 30 dBm = 1 W) */
  txPowerDbm: number;
  /** Shared TX/RX phased-array gain in dBi (default 24 dBi) */
  txGainDbi: number;
  /** Communication receiver gain in dBi (default 6 dBi) */
  commRxGainDbi?: number;
  /** Communication user distance R_c in meters (default 120 m) */
  commRangeM: number;
  /** Sensing target distance R_t in meters (default 60 m) */
  targetRangeM: number;
  /** Target radar cross section sigma_RCS in m^2 (default 10 m^2, vehicle) */
  rcsM2: number;
  /** Power allocation fraction to communication rho in [0.05, 0.95] (default 0.5) */
  powerSplitRho: number;
  /** Receiver noise figure in dB (default 7 dB) */
  noiseFigureDb?: number;
  /** Coherent processing integration gain in dB (default 20 dB = 100 symbols) */
  integrationGainDb?: number;
}

export interface IsacOperatingPoint {
  rho: number;
  commSnrLin: number;
  commSnrDb: number;
  commRateGbps: number;
  echoSnrLin: number;
  echoSnrDb: number;
  /** Ranging Cramér-Rao Lower Bound std dev in meters */
  rangingCrlbM: number;
  /** Ranging CRLB in centimeters */
  rangingCrlbCm: number;
  /** Inverse CRLB (1 / sigma_R in m^-1) as sensing precision metric */
  sensingPrecisionInvM: number;
}

export interface IsacResult {
  params: Required<IsacParams>;
  lambdaM: number;
  gaborBrmsHz: number;
  noisePowerW: number;
  /** Current operating point on the shared-waveform ISAC frontier */
  current: IsacOperatingPoint;
  /** Matching operating point at same split rho on the orthogonal TDMA baseline */
  tdmaAtSameSplit: IsacOperatingPoint;
  /** Full shared-waveform ISAC Pareto frontier (rho from 0.05 to 0.95) */
  isacFrontier: IsacOperatingPoint[];
  /** Orthogonal TDMA time-sharing frontier (tau from 0.05 to 0.95) */
  tdmaFrontier: IsacOperatingPoint[];
  /** Rate gain of ISAC over TDMA at the same split (%) */
  rateGainOverTdmaPct: number;
}

export const DEFAULT_ISAC_PARAMS: Required<IsacParams> = {
  freqGhz: 28,
  bandwidthMhz: 400,
  txPowerDbm: 30,
  txGainDbi: 24,
  commRxGainDbi: 6,
  commRangeM: 120,
  targetRangeM: 60,
  rcsM2: 10,
  powerSplitRho: 0.5,
  noiseFigureDb: 7,
  integrationGainDb: 20,
};

function dbmToWatt(dbm: number): number {
  return Math.pow(10, (dbm - 30) / 10);
}

function dbToLin(db: number): number {
  return Math.pow(10, db / 10);
}

function linToDb(lin: number): number {
  if (!Number.isFinite(lin) || lin <= 1e-30) return -300;
  return 10 * Math.log10(lin);
}

function computeRangingCrlbM(gaborBrmsHz: number, echoSnrLin: number): number {
  const safeSnr = Math.max(1e-12, echoSnrLin);
  return C0 / (4 * Math.PI * gaborBrmsHz * Math.sqrt(2 * safeSnr));
}

function evalIsacPoint(
  rho: number,
  bwHz: number,
  gaborBrmsHz: number,
  fullCommSnrLin: number,
  fullEchoSnrLin: number
): IsacOperatingPoint {
  const commSnrLin = rho * fullCommSnrLin;
  const echoSnrLin = (1 - rho) * fullEchoSnrLin;
  const commRateGbps = (bwHz * Math.log2(1 + commSnrLin)) / 1e9;
  const rangingCrlbM = computeRangingCrlbM(gaborBrmsHz, echoSnrLin);

  return {
    rho,
    commSnrLin,
    commSnrDb: linToDb(commSnrLin),
    commRateGbps,
    echoSnrLin,
    echoSnrDb: linToDb(echoSnrLin),
    rangingCrlbM,
    rangingCrlbCm: rangingCrlbM * 100,
    sensingPrecisionInvM: 1 / Math.max(1e-9, rangingCrlbM),
  };
}

function evalTdmaPoint(
  tau: number,
  bwHz: number,
  gaborBrmsHz: number,
  fullCommSnrLin: number,
  fullEchoSnrLin: number
): IsacOperatingPoint {
  // Orthogonal TDMA: comm uses time fraction tau at full power; sensing uses (1-tau) coherent time
  const commRateGbps = (tau * bwHz * Math.log2(1 + fullCommSnrLin)) / 1e9;
  const echoSnrLin = (1 - tau) * fullEchoSnrLin;
  const rangingCrlbM = computeRangingCrlbM(gaborBrmsHz, echoSnrLin);

  return {
    rho: tau,
    commSnrLin: fullCommSnrLin,
    commSnrDb: linToDb(fullCommSnrLin),
    commRateGbps,
    echoSnrLin,
    echoSnrDb: linToDb(echoSnrLin),
    rangingCrlbM,
    rangingCrlbCm: rangingCrlbM * 100,
    sensingPrecisionInvM: 1 / Math.max(1e-9, rangingCrlbM),
  };
}

/**
 * Evaluate full ISAC communication-sensing tradeoff curves and operating point.
 */
export function evaluateIsacTradeoff(input: Partial<IsacParams> = {}): IsacResult {
  const params: Required<IsacParams> = {
    freqGhz: Math.max(1, Math.min(120, input.freqGhz ?? DEFAULT_ISAC_PARAMS.freqGhz)),
    bandwidthMhz: Math.max(5, Math.min(4000, input.bandwidthMhz ?? DEFAULT_ISAC_PARAMS.bandwidthMhz)),
    txPowerDbm: Math.max(0, Math.min(60, input.txPowerDbm ?? DEFAULT_ISAC_PARAMS.txPowerDbm)),
    txGainDbi: Math.max(0, Math.min(45, input.txGainDbi ?? DEFAULT_ISAC_PARAMS.txGainDbi)),
    commRxGainDbi: input.commRxGainDbi ?? DEFAULT_ISAC_PARAMS.commRxGainDbi,
    commRangeM: Math.max(5, Math.min(5000, input.commRangeM ?? DEFAULT_ISAC_PARAMS.commRangeM)),
    targetRangeM: Math.max(3, Math.min(2000, input.targetRangeM ?? DEFAULT_ISAC_PARAMS.targetRangeM)),
    rcsM2: Math.max(0.01, Math.min(1000, input.rcsM2 ?? DEFAULT_ISAC_PARAMS.rcsM2)),
    powerSplitRho: Math.max(0.05, Math.min(0.95, input.powerSplitRho ?? DEFAULT_ISAC_PARAMS.powerSplitRho)),
    noiseFigureDb: input.noiseFigureDb ?? DEFAULT_ISAC_PARAMS.noiseFigureDb,
    integrationGainDb: input.integrationGainDb ?? DEFAULT_ISAC_PARAMS.integrationGainDb,
  };

  const lambdaM = C0 / (params.freqGhz * 1e9);
  const bwHz = params.bandwidthMhz * 1e6;
  const gaborBrmsHz = bwHz / Math.sqrt(12);
  const noisePowerW = KB * T0_K * bwHz * dbToLin(params.noiseFigureDb);

  const ptW = dbmToWatt(params.txPowerDbm);
  const gtLin = dbToLin(params.txGainDbi);
  const grCommLin = dbToLin(params.commRxGainDbi);
  const procGainLin = dbToLin(params.integrationGainDb);

  // Full-power Friis communication SNR (at rho = 1)
  const fsplFactor = (lambdaM / (4 * Math.PI * params.commRangeM)) ** 2;
  const fullCommRxW = ptW * gtLin * grCommLin * fsplFactor;
  const fullCommSnrLin = fullCommRxW / noisePowerW;

  // Full-power monostatic radar echo SNR (at 1 - rho = 1)
  const radarDenom = (4 * Math.PI) ** 3 * Math.pow(params.targetRangeM, 4);
  const fullEchoRxW = (ptW * gtLin * gtLin * lambdaM * lambdaM * params.rcsM2) / radarDenom;
  const fullEchoSnrLin = (fullEchoRxW * procGainLin) / noisePowerW;

  const current = evalIsacPoint(
    params.powerSplitRho,
    bwHz,
    gaborBrmsHz,
    fullCommSnrLin,
    fullEchoSnrLin
  );

  const tdmaAtSameSplit = evalTdmaPoint(
    params.powerSplitRho,
    bwHz,
    gaborBrmsHz,
    fullCommSnrLin,
    fullEchoSnrLin
  );

  const nPts = 37;
  const isacFrontier: IsacOperatingPoint[] = [];
  const tdmaFrontier: IsacOperatingPoint[] = [];
  for (let i = 0; i < nPts; i++) {
    const frac = 0.05 + (0.9 * i) / (nPts - 1);
    isacFrontier.push(evalIsacPoint(frac, bwHz, gaborBrmsHz, fullCommSnrLin, fullEchoSnrLin));
    tdmaFrontier.push(evalTdmaPoint(frac, bwHz, gaborBrmsHz, fullCommSnrLin, fullEchoSnrLin));
  }

  const rateGainOverTdmaPct =
    tdmaAtSameSplit.commRateGbps > 1e-12
      ? ((current.commRateGbps - tdmaAtSameSplit.commRateGbps) /
          tdmaAtSameSplit.commRateGbps) *
        100
      : 0;

  return {
    params,
    lambdaM,
    gaborBrmsHz,
    noisePowerW,
    current,
    tdmaAtSameSplit,
    isacFrontier,
    tdmaFrontier,
    rateGainOverTdmaPct,
  };
}
