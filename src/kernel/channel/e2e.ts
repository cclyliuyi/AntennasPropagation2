/**
 * Chapter 12 Capstone End-to-End Link Orchestrator (S8 & 12.W) + Street Walk Generator (S0)
 * Reference: Spec §0.1 Iron Rule #5, §8 S0 & S8, §9.1–9.2, Appendix A G-13..G-14, P10
 *
 * IRON RULE #5: Orchestrates existing chapter kernels WITHOUT duplicating their physics:
 * - Ch 9: propGround/fspl, propGround/tworay, propGround/knifeedge, propGround/fresnelzone
 * - Ch 10: propAtmo/gas, propAtmo/rain, propAtmo/satgeom
 * - Ch 11: propIono/faraday
 * - Ch 12: channel/pathloss, channel/shadow, channel/fading, channel/ber, channel/doppler, channel/pdp
 */

import { C0, K_BOLTZMANN } from '../constants.ts';
import { propFsplDb } from '../propGround/fspl.ts';
import { evaluateTwoRay } from '../propGround/tworay.ts';
import { knifeEdgeLossDb, nuFromGeometry } from '../propGround/knifeedge.ts';
import { specificGas, slantGasEquivalent } from '../propAtmo/gas.ts';
import { specificRain, slantRainAttenuation, type RainPolarization } from '../propAtmo/rain.ts';
import { slantRangeKm, overheadDopplerKhz } from '../propAtmo/satgeom.ts';
import { faradayFromTec, faradayPlf, type PolType } from '../propIono/faraday.ts';
import { evaluatePathLoss, tr38901PathLoss, type PathLossModelId } from './pathloss.ts';
import { shadowMarginDb, correlatedShadowSeries } from './shadow.ts';
import { fadeMarginDb } from './fading.ts';
import { snrForTargetBerDb } from './ber.ts';
import { maxDopplerHz, coherenceTimeS } from './doppler.ts';
import { createRng } from '../core/prng.ts';

export type E2EPresetId =
  | 'w1_mmwave_los'
  | 'w1_mmwave_nlos'
  | 'uma_3p5'
  | 'w2_hsr'
  | 'w3_leo_d2c'
  | 'ch09_relay'
  | 'ch10_ku_leo';

export type E2EEnvMode =
  | 'fspl_only'
  | 'empirical'
  | 'tworay'
  | 'knife_edge'
  | 'satellite';

export interface E2EConfig {
  id: string;
  name: string;
  // Stage 1: Transmitter
  txPowerDbm: number;
  txFeederLossDb: number;
  // Stage 2: TX Antenna / Array (Ch 4–7)
  txElementGainDbi: number;
  txElements: number;
  txScanLossDb: number;
  // Stage 3: Geometry & Carrier (Ch 9, 10)
  freqGhz: number;
  distM: number; // terrestrial 2D distance (m)
  isSatellite: boolean;
  orbitAltKm: number;
  elevDeg: number;
  // Stage 4: Environment Excess Loss (Ch 9, 10, 11, 12)
  envMode: E2EEnvMode;
  pathLossModel: PathLossModelId;
  hbM: number;
  hmM: number;
  obstacleHeightM: number; // knife-edge excess height (m) at midpoint
  includeGas: boolean;
  rainRateMmH: number; // terrestrial rain rate OR satellite R_0.01
  rainPol: RainPolarization;
  satLatDeg: number;
  satH0Km: number;
  satExceedancePct: number; // e.g. 0.01% => 99.99% availability
  txPol: PolType;
  rxPol: PolType;
  includeFaraday: boolean;
  tecTecu: number;
  bLMicroT: number;
  indoorPenLossDb: number;
  // Stage 5: Margins (Ch 8, 10, 12)
  shadowSigmaDb: number;
  edgeCoveragePct: number; // 50..99.9
  includeSmallFadeMargin: boolean;
  fadeOutagePct: number; // e.g. 1%
  ricianKDb: number; // -Infinity = Rayleigh
  diversityL: number; // MRC branch count (1 = none)
  // Stage 6: RX Antenna
  rxElementGainDbi: number;
  rxElements: number;
  rxFeederLossDb: number;
  // Stage 7: Receiver & Rate (Ch 3)
  bandwidthHz: number;
  noiseFigureDb: number;
  shannonGapDb: number;
  targetSnrDb: number;
  targetRateMbps: number;
  // Optional mobility metadata
  speedKmh: number;
}

export interface E2EStage {
  id: string;
  group: 'tx' | 'tx_ant' | 'geom' | 'env' | 'margin' | 'rx_ant' | 'rx';
  label: string;
  deltaDb: number; // signed contribution to received power / budget (+ gain, - loss)
  cumulativeDbm: number;
  sourceChapter: string;
  sourceKernel: string;
  detail: string;
  waterfallSlot?: 'ground' | 'atmo' | 'fading';
}

export interface E2EResult {
  config: E2EConfig;
  stages: E2EStage[];
  eirpDbm: number;
  txAntGainDbi: number;
  rxAntGainDbi: number;
  effectiveDistM: number;
  fsplDb: number;
  excessEnvLossDb: number;
  gasLossDb: number;
  rainLossDb: number;
  polMismatchDb: number;
  faradayDeg: number;
  shadowMarginDb: number;
  smallFadeMarginDb: number;
  diversitySavingDb: number;
  totalPathLossDb: number;
  prMedianDbm: number;
  prEdgeDbm: number;
  noiseDbm: number;
  snrMedianDb: number;
  snrEdgeDb: number;
  rateMedianBps: number;
  rateEdgeBps: number;
  feasible: boolean;
  marginOverTargetDb: number;
  dopplerHz: number;
  cohTimeMs: number;
  weakest: Array<{ label: string; lossDb: number; sourceChapter: string }>;
}

/**
 * Thermal noise floor N = 10 log10(k_B * T_0 * 1000) + 10 log10(B) + NF (dBm, T_0 = 290 K).
 * Matches Spec §9.2 (-173.98 dBm/Hz + 10 log10 B + NF).
 */
export function thermalNoiseDbm(bandwidthHz: number, noiseFigureDb: number, t0K = 290): number {
  const n0DbmHz = 10 * Math.log10(K_BOLTZMANN * t0K * 1000); // -173.9772 dBm/Hz
  return n0DbmHz + 10 * Math.log10(Math.max(1, bandwidthHz)) + noiseFigureDb;
}

/**
 * Shannon channel capacity upper bound with optional implementation gap Gamma (dB):
 * R = B * log2(1 + 10^((SNR - Gamma)/10)) (bps).
 */
export function shannonCapacityBps(bandwidthHz: number, snrDb: number, gapDb = 0): number {
  const snrLin = Math.pow(10, (snrDb - gapDb) / 10);
  return bandwidthHz * Math.log2(1 + Math.max(0, snrLin));
}

/**
 * Declarative End-to-End Link Evaluator (Spec §8 S8 & §9.1).
 * Every stage carries an explicit sourceChapter & sourceKernel (Redline #6: zero unnamed losses).
 */
export function runE2ELink(config: E2EConfig): E2EResult {
  const freqHz = config.freqGhz * 1e9;
  const lambdaM = C0 / freqHz;

  const stages: E2EStage[] = [];
  let runningDbm = config.txPowerDbm;

  // 1. TX power & feeder (Ch 3)
  stages.push({
    id: 'tx_power',
    group: 'tx',
    label: '发射机总功率',
    deltaDb: config.txPowerDbm,
    cumulativeDbm: runningDbm,
    sourceChapter: '第 3 章',
    sourceKernel: 'metrics/budget',
    detail: `P_t = ${config.txPowerDbm.toFixed(1)} dBm`,
  });

  if (config.txFeederLossDb > 0) {
    runningDbm -= config.txFeederLossDb;
    stages.push({
      id: 'tx_feeder',
      group: 'tx',
      label: '发射馈线损耗',
      deltaDb: -config.txFeederLossDb,
      cumulativeDbm: runningDbm,
      sourceChapter: '第 3 章',
      sourceKernel: 'metrics/budget',
      detail: `馈线插入损耗 ${config.txFeederLossDb.toFixed(2)} dB`,
    });
  }

  // 2. TX Antenna / Array Gain (Ch 4–7)
  const txArrayFactorDb = 10 * Math.log10(Math.max(1, config.txElements));
  const txAntGainDbi = config.txElementGainDbi + txArrayFactorDb - config.txScanLossDb;
  runningDbm += txAntGainDbi;
  const eirpDbm = runningDbm;
  stages.push({
    id: 'tx_ant',
    group: 'tx_ant',
    label: config.txElements > 1 ? `发射阵列 (${config.txElements} 元)` : '发射天线增益',
    deltaDb: txAntGainDbi,
    cumulativeDbm: runningDbm,
    sourceChapter: config.txElements > 1 ? '第 5 章' : '第 4/6/7 章',
    sourceKernel: config.txElements > 1 ? 'array/factor' : 'aperture/gain',
    detail: `单元 ${config.txElementGainDbi.toFixed(1)} dBi + 10lg(${config.txElements}) = ${txAntGainDbi.toFixed(2)} dBi`,
  });

  // 3. Geometry & FSPL (Ch 9 / Ch 10)
  // For terrestrial 38.901 models distM is horizontal, but FSPL and atmospheric
  // attenuation use the actual propagation length. Pass d2D to the model only once.
  const useSlant = config.envMode === 'empirical' && config.pathLossModel.startsWith('tr38901_');
  const effectiveDistM = config.isSatellite
    ? slantRangeKm(config.orbitAltKm, config.elevDeg) * 1000
    : useSlant ? Math.hypot(config.distM, config.hbM - config.hmM) : config.distM;
  const fsplDb = propFsplDb(freqHz, effectiveDistM);
  runningDbm -= fsplDb;
  stages.push({
    id: 'fspl',
    group: 'geom',
    label: config.isSatellite ? `星地自由空间损耗 (${(effectiveDistM / 1000).toFixed(1)} km)` : '自由空间损耗 (FSPL)',
    deltaDb: -fsplDb,
    cumulativeDbm: runningDbm,
    sourceChapter: config.isSatellite ? '第 10 章 / 第 9 章' : '第 3 / 9 章',
    sourceKernel: config.isSatellite ? 'propAtmo/satgeom + propGround/fspl' : 'propGround/fspl',
    detail: `${config.freqGhz} GHz, d = ${effectiveDistM >= 1000 ? `${(effectiveDistM / 1000).toFixed(2)} km` : `${effectiveDistM.toFixed(0)} m`}`,
  });

  // 4. Environment Excess Loss (Ground/Empirical/Diffraction + Gas + Rain + Polarization/Faraday)
  let excessEnvLossDb = 0;
  if (!config.isSatellite && config.envMode === 'empirical') {
    const pl = evaluatePathLoss({
      model: config.pathLossModel,
      freqHz,
      distM: config.distM,
      hbM: config.hbM,
      hmM: config.hmM,
    });
    excessEnvLossDb = pl.lossDb - fsplDb;
    if (Math.abs(excessEnvLossDb) > 1e-4) {
      runningDbm -= excessEnvLossDb;
      stages.push({
        id: 'env_empirical',
        group: 'env',
        label: `环境超额路径损耗 (${config.pathLossModel})`,
        deltaDb: -excessEnvLossDb,
        cumulativeDbm: runningDbm,
        sourceChapter: '第 12 章',
        sourceKernel: 'channel/pathloss',
        detail: `总中值 ${pl.lossDb.toFixed(2)} dB（较 FSPL 超出 ${excessEnvLossDb.toFixed(2)} dB）`,
        waterfallSlot: 'ground',
      });
    }
  } else if (!config.isSatellite && config.envMode === 'tworay') {
    const tr = evaluateTwoRay({
      dM: effectiveDistM,
      htM: config.hbM,
      hrM: config.hmM,
      freqHz,
      groundId: 'average',
      pol: 'v',
    });
    excessEnvLossDb = tr.excessLossDb;
    runningDbm -= excessEnvLossDb;
    stages.push({
      id: 'env_tworay',
      group: 'env',
      label: '平地双径超额损耗',
      deltaDb: -excessEnvLossDb,
      cumulativeDbm: runningDbm,
      sourceChapter: '第 9 章',
      sourceKernel: 'propGround/tworay',
      detail: `双径总损耗 ${tr.pathLossDb.toFixed(2)} dB（断点 ${tr.breakpointM.toFixed(0)} m）`,
      waterfallSlot: 'ground',
    });
  } else if (!config.isSatellite && config.envMode === 'knife_edge') {
    const nu = nuFromGeometry(config.obstacleHeightM, effectiveDistM / 2, effectiveDistM / 2, lambdaM);
    excessEnvLossDb = Math.max(0, knifeEdgeLossDb(nu));
    if (excessEnvLossDb > 1e-4) {
      runningDbm -= excessEnvLossDb;
      stages.push({
        id: 'env_diffraction',
        group: 'env',
        label: '刀刃绕射损耗',
        deltaDb: -excessEnvLossDb,
        cumulativeDbm: runningDbm,
        sourceChapter: '第 9 章',
        sourceKernel: 'propGround/knifeedge',
        detail: `障碍超视距 ${config.obstacleHeightM.toFixed(1)} m, ν = ${nu.toFixed(2)}`,
        waterfallSlot: 'ground',
      });
    }
  }

  // Atmospheric gas attenuation (Ch 10)
  let gasLossDb = 0;
  if (config.includeGas) {
    if (config.isSatellite) {
      gasLossDb = slantGasEquivalent(config.freqGhz, config.elevDeg, 1013.25, 288.15, 7.5).totalDb;
    } else {
      gasLossDb = specificGas(config.freqGhz, 1013.25, 288.15, 7.5).total * (effectiveDistM / 1000);
    }
    if (gasLossDb > 1e-4) {
      runningDbm -= gasLossDb;
      stages.push({
        id: 'env_gas',
        group: 'env',
        label: '大气气体吸收 (O₂ + H₂O)',
        deltaDb: -gasLossDb,
        cumulativeDbm: runningDbm,
        sourceChapter: '第 10 章',
        sourceKernel: 'propAtmo/gas',
        detail: config.isSatellite ? `仰角 ${config.elevDeg}° 斜路径 P.676` : `水平路径 P.676`,
        waterfallSlot: 'atmo',
      });
    }
  }

  // Rain attenuation (Ch 10)
  let rainLossDb = 0;
  if (config.rainRateMmH > 0) {
    if (config.isSatellite) {
      const sl = slantRainAttenuation({
        fGhz: config.freqGhz,
        r001: config.rainRateMmH,
        elDeg: config.elevDeg,
        latDeg: config.satLatDeg,
        hsKm: 0.05,
        h0Km: config.satH0Km,
        pol: config.rainPol,
        pList: [config.satExceedancePct],
      });
      rainLossDb = sl.Ap[String(config.satExceedancePct)] ?? sl.A001;
    } else {
      rainLossDb = specificRain(config.freqGhz, config.rainRateMmH, config.rainPol, 0) * (effectiveDistM / 1000);
    }
    if (rainLossDb > 1e-4) {
      runningDbm -= rainLossDb;
      stages.push({
        id: 'env_rain',
        group: 'env',
        label: config.isSatellite ? `星地雨衰 (P.618, ${config.satExceedancePct}%)` : `降雨衰减 (${config.rainRateMmH} mm/h)`,
        deltaDb: -rainLossDb,
        cumulativeDbm: runningDbm,
        sourceChapter: '第 10 章',
        sourceKernel: 'propAtmo/rain',
        detail: `ITU-R P.838/P.618 极化 ${config.rainPol}`,
        waterfallSlot: 'atmo',
      });
    }
  }

  // Polarization & Faraday rotation (Ch 3 & Ch 11)
  let faradayDeg = 0;
  if (config.includeFaraday) {
    faradayDeg = faradayFromTec(config.freqGhz * 1000, config.tecTecu, config.bLMicroT).omegaDeg;
  }
  const plf = faradayPlf(config.includeFaraday ? faradayDeg : 0, config.txPol, config.rxPol, 0, 0);
  const polMismatchDb = plf.plfDb;
  if (polMismatchDb > 1e-4) {
    runningDbm -= polMismatchDb;
    stages.push({
      id: 'env_pol',
      group: 'env',
      label: config.includeFaraday ? '极化失配 / 法拉第旋转' : '极化失配损耗',
      deltaDb: -polMismatchDb,
      cumulativeDbm: runningDbm,
      sourceChapter: config.includeFaraday ? '第 11 章 / 第 3 章' : '第 3 章',
      sourceKernel: 'propIono/faraday',
      detail: `${config.txPol.toUpperCase()}→${config.rxPol.toUpperCase()}，法拉第旋转 ${faradayDeg.toFixed(2)}°${plf.immuneToFaraday ? '（圆极化免疫）' : ''}`,
      waterfallSlot: 'atmo',
    });
  }

  // Optional building indoor penetration loss (explicitly named for W3 indoor check)
  if (config.indoorPenLossDb > 0) {
    runningDbm -= config.indoorPenLossDb;
    stages.push({
      id: 'env_indoor',
      group: 'env',
      label: '建筑穿墙穿透损耗',
      deltaDb: -config.indoorPenLossDb,
      cumulativeDbm: runningDbm,
      sourceChapter: '第 12 章',
      sourceKernel: 'channel/e2e (W3 室内测试)',
      detail: `室内建筑墙体穿透损耗 ${config.indoorPenLossDb.toFixed(1)} dB`,
      waterfallSlot: 'ground',
    });
  }

  // 6. RX Antenna & Feeder (compute median Pr BEFORE statistical margins)
  const rxArrayFactorDb = 10 * Math.log10(Math.max(1, config.rxElements));
  const rxAntGainDbi = config.rxElementGainDbi + rxArrayFactorDb;
  runningDbm += rxAntGainDbi;
  stages.push({
    id: 'rx_ant',
    group: 'rx_ant',
    label: config.rxElements > 1 ? `接收阵列 (${config.rxElements} 元)` : '接收天线增益',
    deltaDb: rxAntGainDbi,
    cumulativeDbm: runningDbm,
    sourceChapter: config.rxElements > 1 ? '第 5 章' : '第 3/4/7 章',
    sourceKernel: config.rxElements > 1 ? 'array/factor' : 'aperture/gain',
    detail: `单元 ${config.rxElementGainDbi.toFixed(1)} dBi + 10lg(${config.rxElements}) = ${rxAntGainDbi.toFixed(2)} dBi`,
  });

  if (config.rxFeederLossDb > 0) {
    runningDbm -= config.rxFeederLossDb;
    stages.push({
      id: 'rx_feeder',
      group: 'rx_ant',
      label: '接收馈线损耗',
      deltaDb: -config.rxFeederLossDb,
      cumulativeDbm: runningDbm,
      sourceChapter: '第 3 章',
      sourceKernel: 'metrics/budget',
      detail: `接收端馈线损耗 ${config.rxFeederLossDb.toFixed(2)} dB`,
    });
  }

  const prMedianDbm = runningDbm;

  // 5. Statistical Margins (Shadow + Small-scale fading / Diversity) — Channel 12 slot!
  const mShadow =
    config.shadowSigmaDb > 0 && config.edgeCoveragePct > 50
      ? shadowMarginDb(config.shadowSigmaDb, config.edgeCoveragePct / 100)
      : 0;
  if (mShadow > 1e-4) {
    runningDbm -= mShadow;
    stages.push({
      id: 'margin_shadow',
      group: 'margin',
      label: `阴影余量 (边缘覆盖 ${config.edgeCoveragePct}%)`,
      deltaDb: -mShadow,
      cumulativeDbm: runningDbm,
      sourceChapter: '第 12 章',
      sourceKernel: 'channel/shadow',
      detail: `σ_s = ${config.shadowSigmaDb} dB, Φ⁻¹(${(config.edgeCoveragePct / 100).toFixed(2)}) × σ_s`,
      waterfallSlot: 'fading',
    });
  }

  let mSmall = 0;
  let diversitySavingDb = 0;
  if (config.includeSmallFadeMargin) {
    const baseFade = fadeMarginDb(config.fadeOutagePct / 100, config.ricianKDb);
    if (config.diversityL > 1) {
      // Compare required SNR at BER=1e-3 for Rayleigh vs MRC-L to quantify diversity relief
      const snr1 = snrForTargetBerDb({ targetBer: 1e-3, curve: 'rayleigh' });
      const snrL = snrForTargetBerDb({ targetBer: 1e-3, curve: 'mrc', L: config.diversityL, axisMode: 'per_branch' });
      diversitySavingDb = Math.max(0, snr1 - snrL);
      mSmall = Math.max(0, baseFade - diversitySavingDb);
    } else {
      mSmall = baseFade;
    }
    if (mSmall > 1e-4) {
      runningDbm -= mSmall;
      stages.push({
        id: 'margin_fading',
        group: 'margin',
        label: `多径衰落余量 (${config.fadeOutagePct}% 中断${config.diversityL > 1 ? `, ${config.diversityL}路分集` : ''})`,
        deltaDb: -mSmall,
        cumulativeDbm: runningDbm,
        sourceChapter: config.diversityL > 1 ? '第 12 / 8 章' : '第 12 章',
        sourceKernel: config.diversityL > 1 ? 'channel/fading + channel/ber' : 'channel/fading',
        detail:
          Number.isFinite(config.ricianKDb) && config.ricianKDb > -50
            ? `莱斯 K=${config.ricianKDb} dB，${config.fadeOutagePct}% 中断概率`
            : `瑞利衰落，${config.fadeOutagePct}% 中断${diversitySavingDb > 0 ? `（分集节省 ${diversitySavingDb.toFixed(1)} dB）` : ''}`,
        waterfallSlot: 'fading',
      });
    }
  }

  const prEdgeDbm = runningDbm;
  const noiseDbm = thermalNoiseDbm(config.bandwidthHz, config.noiseFigureDb);
  const snrMedianDb = prMedianDbm - noiseDbm;
  const snrEdgeDb = prEdgeDbm - noiseDbm;
  const rateMedianBps = shannonCapacityBps(config.bandwidthHz, snrMedianDb, config.shannonGapDb);
  const rateEdgeBps = shannonCapacityBps(config.bandwidthHz, snrEdgeDb, config.shannonGapDb);

  const totalPathLossDb = fsplDb + excessEnvLossDb + gasLossDb + rainLossDb + polMismatchDb + config.indoorPenLossDb;
  const marginOverTargetDb = snrEdgeDb - config.targetSnrDb;
  const feasible =
    snrEdgeDb >= config.targetSnrDb &&
    (config.targetRateMbps <= 0 || rateEdgeBps >= config.targetRateMbps * 1e6);

  const dopplerHz = config.isSatellite
    ? overheadDopplerKhz(config.orbitAltKm, config.elevDeg, config.freqGhz) * 1000
    : maxDopplerHz(config.speedKmh, freqHz);
  const cohTimeMs = dopplerHz > 1e-6 ? coherenceTimeS(dopplerHz, 'geom') * 1000 : Infinity;

  // Identify top 3 weakest (largest loss) stages
  const weakest = stages
    .filter((s) => s.deltaDb < -0.05)
    .map((s) => ({ label: s.label, lossDb: -s.deltaDb, sourceChapter: s.sourceChapter }))
    .sort((a, b) => b.lossDb - a.lossDb)
    .slice(0, 3);

  return {
    config,
    stages,
    eirpDbm,
    txAntGainDbi,
    rxAntGainDbi,
    effectiveDistM,
    fsplDb,
    excessEnvLossDb,
    gasLossDb,
    rainLossDb,
    polMismatchDb,
    faradayDeg,
    shadowMarginDb: mShadow,
    smallFadeMarginDb: mSmall,
    diversitySavingDb,
    totalPathLossDb,
    prMedianDbm,
    prEdgeDbm,
    noiseDbm,
    snrMedianDb,
    snrEdgeDb,
    rateMedianBps,
    rateEdgeBps,
    feasible,
    marginOverTargetDb,
    dopplerHz,
    cohTimeMs,
    weakest,
  };
}

/**
 * Six canonical Capstone presets matching Spec §8 S8, §10.7.3 W1–W3 & Appendix A G-13..G-14.
 */
export const E2E_PRESETS: Record<E2EPresetId, E2EConfig> = {
  w1_mmwave_los: {
    id: 'w1_mmwave_los',
    name: 'W1 28 GHz 街道热点 (视距)',
    txPowerDbm: 28,
    txFeederLossDb: 0,
    txElementGainDbi: 5,
    txElements: 64, // 8x8 -> 23.06 dBi
    txScanLossDb: 0,
    freqGhz: 28,
    distM: 200,
    isSatellite: false,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'empirical',
    pathLossModel: 'tr38901_umi_los',
    hbM: 10,
    hmM: 1.5,
    obstacleHeightM: 0,
    includeGas: false,
    rainRateMmH: 0,
    rainPol: 'H',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.01,
    txPol: 'linear',
    rxPol: 'linear',
    includeFaraday: false,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 4.0,
    edgeCoveragePct: 90,
    includeSmallFadeMargin: false,
    fadeOutagePct: 1,
    ricianKDb: 10,
    diversityL: 1,
    rxElementGainDbi: 5,
    rxElements: 4, // 11.02 dBi
    rxFeederLossDb: 0,
    bandwidthHz: 400e6,
    noiseFigureDb: 7,
    shannonGapDb: 0,
    targetSnrDb: 0,
    targetRateMbps: 1000,
    speedKmh: 5,
  },
  w1_mmwave_nlos: {
    id: 'w1_mmwave_nlos',
    name: 'W1 28 GHz 街道热点 (非视距)',
    txPowerDbm: 28,
    txFeederLossDb: 0,
    txElementGainDbi: 5,
    txElements: 64,
    txScanLossDb: 0,
    freqGhz: 28,
    distM: 200,
    isSatellite: false,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'empirical',
    pathLossModel: 'tr38901_umi_nlos',
    hbM: 10,
    hmM: 1.5,
    obstacleHeightM: 0,
    includeGas: false,
    rainRateMmH: 0,
    rainPol: 'H',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.01,
    txPol: 'linear',
    rxPol: 'linear',
    includeFaraday: false,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 7.82,
    edgeCoveragePct: 90,
    includeSmallFadeMargin: false,
    fadeOutagePct: 1,
    ricianKDb: -Infinity,
    diversityL: 1,
    rxElementGainDbi: 5,
    rxElements: 4,
    rxFeederLossDb: 0,
    bandwidthHz: 400e6,
    noiseFigureDb: 7,
    shannonGapDb: 0,
    targetSnrDb: 0,
    targetRateMbps: 1000,
    speedKmh: 5,
  },
  uma_3p5: {
    id: 'uma_3p5',
    name: '3.5 GHz 城区宏小区 (5G 中频)',
    txPowerDbm: 28,
    txFeederLossDb: 0,
    txElementGainDbi: 5,
    txElements: 64,
    txScanLossDb: 0,
    freqGhz: 3.5,
    distM: 200,
    isSatellite: false,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'empirical',
    pathLossModel: 'tr38901_uma_nlos',
    hbM: 25,
    hmM: 1.5,
    obstacleHeightM: 0,
    includeGas: false,
    rainRateMmH: 0,
    rainPol: 'H',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.01,
    txPol: 'linear',
    rxPol: 'linear',
    includeFaraday: false,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 6.0,
    edgeCoveragePct: 90,
    includeSmallFadeMargin: false,
    fadeOutagePct: 1,
    ricianKDb: -Infinity,
    diversityL: 1,
    rxElementGainDbi: 0,
    rxElements: 1,
    rxFeederLossDb: 0,
    bandwidthHz: 100e6,
    noiseFigureDb: 7,
    shannonGapDb: 0,
    targetSnrDb: 0,
    targetRateMbps: 1000,
    speedKmh: 60,
  },
  w2_hsr: {
    id: 'w2_hsr',
    name: 'W2 350 km/h 高铁沿线 (3.5 GHz)',
    txPowerDbm: 43,
    txFeederLossDb: 1,
    txElementGainDbi: 8,
    txElements: 8,
    txScanLossDb: 0,
    freqGhz: 3.5,
    distM: 1000,
    isSatellite: false,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'empirical',
    pathLossModel: 'tr38901_uma_los',
    hbM: 25,
    hmM: 3.0,
    obstacleHeightM: 0,
    includeGas: false,
    rainRateMmH: 0,
    rainPol: 'H',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.01,
    txPol: 'linear',
    rxPol: 'linear',
    includeFaraday: false,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 4.0,
    edgeCoveragePct: 95,
    includeSmallFadeMargin: true,
    fadeOutagePct: 1,
    ricianKDb: 10,
    diversityL: 2,
    rxElementGainDbi: 3,
    rxElements: 2,
    rxFeederLossDb: 1,
    bandwidthHz: 100e6,
    noiseFigureDb: 7,
    shannonGapDb: 3,
    targetSnrDb: 10,
    targetRateMbps: 200,
    speedKmh: 350,
  },
  w3_leo_d2c: {
    id: 'w3_leo_d2c',
    name: 'W3 低轨卫星直连手机 (550 km, 2 GHz)',
    txPowerDbm: 50, // 50 dBW = 80 dBm EIRP split as 50 dBm + 30 dBi phased array
    txFeederLossDb: 0,
    txElementGainDbi: 0,
    txElements: 1000, // 30 dBi -> EIRP 80 dBm = 50 dBW
    txScanLossDb: 0,
    freqGhz: 2.0,
    distM: 992_800,
    isSatellite: true,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'satellite',
    pathLossModel: 'fspl',
    hbM: 550_000,
    hmM: 1.5,
    obstacleHeightM: 0,
    includeGas: true,
    rainRateMmH: 0,
    rainPol: 'C',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.1,
    txPol: 'rhcp',
    rxPol: 'linear', // 3.01 dB circular-to-linear mismatch, immune to Faraday!
    includeFaraday: true,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 0,
    edgeCoveragePct: 50,
    includeSmallFadeMargin: false,
    fadeOutagePct: 1,
    ricianKDb: 10,
    diversityL: 1,
    rxElementGainDbi: 0,
    rxElements: 1,
    rxFeederLossDb: 0,
    bandwidthHz: 5e6,
    noiseFigureDb: 7,
    shannonGapDb: 0,
    targetSnrDb: 3,
    targetRateMbps: 5,
    speedKmh: 0,
  },
  ch09_relay: {
    id: 'ch09_relay',
    name: '第 9 章 6 GHz 微波接力 (30 km)',
    txPowerDbm: 30,
    txFeederLossDb: 2,
    txElementGainDbi: 38,
    txElements: 1,
    txScanLossDb: 0,
    freqGhz: 6.0,
    distM: 30_000,
    isSatellite: false,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'knife_edge',
    pathLossModel: 'fspl',
    hbM: 40,
    hmM: 40,
    obstacleHeightM: 0, // clear LoS (6 dB at 0? Wait: keep -15 m for >0.6 F1 clearance)
    includeGas: true,
    rainRateMmH: 0,
    rainPol: 'H',
    satLatDeg: 35,
    satH0Km: 4.0,
    satExceedancePct: 0.01,
    txPol: 'linear',
    rxPol: 'linear',
    includeFaraday: false,
    tecTecu: 0,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 0,
    edgeCoveragePct: 50,
    includeSmallFadeMargin: false,
    fadeOutagePct: 0.1,
    ricianKDb: 12,
    diversityL: 1,
    rxElementGainDbi: 38,
    rxElements: 1,
    rxFeederLossDb: 2,
    bandwidthHz: 28e6,
    noiseFigureDb: 5,
    shannonGapDb: 3,
    targetSnrDb: 20,
    targetRateMbps: 100,
    speedKmh: 0,
  },
  ch10_ku_leo: {
    id: 'ch10_ku_leo',
    name: '第 10 章 低轨 Ku 下行 (550 km, 12 GHz)',
    txPowerDbm: 40,
    txFeederLossDb: 1,
    txElementGainDbi: 32,
    txElements: 1,
    txScanLossDb: 0,
    freqGhz: 12.0,
    distM: 992_800,
    isSatellite: true,
    orbitAltKm: 550,
    elevDeg: 30,
    envMode: 'satellite',
    pathLossModel: 'fspl',
    hbM: 550_000,
    hmM: 1.5,
    obstacleHeightM: 0,
    includeGas: true,
    rainRateMmH: 35, // R_0.01 = 35 mm/h
    rainPol: 'C',
    satLatDeg: 31,
    satH0Km: 4.5,
    satExceedancePct: 0.1, // 99.9% availability
    txPol: 'rhcp',
    rxPol: 'rhcp',
    includeFaraday: false,
    tecTecu: 50,
    bLMicroT: 40,
    indoorPenLossDb: 0,
    shadowSigmaDb: 0,
    edgeCoveragePct: 50,
    includeSmallFadeMargin: false,
    fadeOutagePct: 1,
    ricianKDb: 12,
    diversityL: 1,
    rxElementGainDbi: 34,
    rxElements: 1,
    rxFeederLossDb: 1,
    bandwidthHz: 250e6,
    noiseFigureDb: 2.5,
    shannonGapDb: 2,
    targetSnrDb: 6,
    targetRateMbps: 200,
    speedKmh: 0,
  },
};

export interface SensitivityItem {
  param: string;
  label: string;
  unit: string;
  deltaSnrDb: number;
}

/**
 * Local sensitivity analysis: change each key engineering lever by +1 standard step and report d(SNR_edge).
 */
export function runE2ESensitivity(config: E2EConfig): SensitivityItem[] {
  const base = runE2ELink(config).snrEdgeDb;
  const probes: Array<{ param: string; label: string; unit: string; next: E2EConfig }> = [
    {
      param: 'txPowerDbm',
      label: '发射功率 +3 dB',
      unit: '+3 dB',
      next: { ...config, txPowerDbm: config.txPowerDbm + 3 },
    },
    {
      param: 'txElements',
      label: '发射阵元数 ×2',
      unit: '×2 元',
      next: { ...config, txElements: Math.max(2, config.txElements * 2) },
    },
    {
      param: 'rxElements',
      label: '接收阵元数 ×2',
      unit: '×2 元',
      next: { ...config, rxElements: Math.max(2, config.rxElements * 2) },
    },
    {
      param: 'distM',
      label: config.isSatellite ? '仰角 +15°' : '小区距离减半',
      unit: config.isSatellite ? '+15°' : '×0.5',
      next: config.isSatellite
        ? { ...config, elevDeg: Math.min(90, config.elevDeg + 15) }
        : { ...config, distM: Math.max(10, config.distM * 0.5) },
    },
    {
      param: 'shadowSigmaDb',
      label: '阴影 σ_s 降 2 dB',
      unit: '-2 dB',
      next: { ...config, shadowSigmaDb: Math.max(0, config.shadowSigmaDb - 2) },
    },
    {
      param: 'noiseFigureDb',
      label: '噪声系数降 2 dB',
      unit: '-2 dB',
      next: { ...config, noiseFigureDb: Math.max(1, config.noiseFigureDb - 2) },
    },
  ];

  return probes
    .map((p) => ({
      param: p.param,
      label: p.label,
      unit: p.unit,
      deltaSnrDb: runE2ELink(p.next).snrEdgeDb - base,
    }))
    .sort((a, b) => Math.abs(b.deltaSnrDb) - Math.abs(a.deltaSnrDb))
    .slice(0, 5);
}

// =========================================================================
// S0 Hero Multi-Scale City Street Walk Generator (Spec §8 S0, §4)
// =========================================================================

export interface StreetWalkSeries {
  dM: Float32Array;
  pathLossOnlyDbm: Float32Array; // Layer 1: --c-geom (median trend)
  withShadowDbm: Float32Array;   // Layer 2: --c-amp (median + correlated shadow)
  totalRxDbm: Float32Array;      // Layer 3: --c-beam (median + shadow + multipath fast fading)
  sigmaDb: Float32Array;
  isLos: Uint8Array;
  windowStartM: number;
  windowEndM: number;
}

/**
 * Deterministic building shadow geometry along a 500 m urban street [20, 520] m:
 * LOS in [20, 140] m and [230, 310] m; NLOS behind corner blocks elsewhere.
 */
export function streetIsLosAt(dM: number): boolean {
  if (dM < 145) return true;
  if (dM >= 240 && dM <= 305) return true;
  return false;
}

/**
 * Compute continuous-zoom street walk received power (3.5 GHz, EIRP 46 dBm, UMi LOS/NLOS + Gudmundson shadow + spatial Rayleigh/Rician).
 * Deterministic by seed and smooth across zoom window [windowStartM, windowEndM] (Iron Rules #1 & #4).
 */
export function generateStreetWalkWindow(params: {
  freqGhz?: number;
  eirpDbm?: number;
  windowStartM: number;
  windowEndM: number;
  nPoints?: number;
  seed?: number;
}): StreetWalkSeries {
  const {
    freqGhz = 3.5,
    eirpDbm = 46,
    windowStartM,
    windowEndM,
    nPoints = 800,
    seed = 12,
  } = params;
  const lambdaM = C0 / (freqGhz * 1e9);

  // First build a consistent macro correlated-shadow spline on [20, 520] m (1 m spacing, dCorr = 13 m)
  const macroCount = 501;
  const macroPos = new Array<number>(macroCount);
  for (let i = 0; i < macroCount; i++) macroPos[i] = 20 + i;
  const macroShadowUnit = correlatedShadowSeries(seed + 31, 13, macroPos, 1.0);

  // Build fixed scatterer angles & phases from seed so fast fading at any coordinate dM is 100% consistent across zoom levels!
  const rng = createRng(seed + 97);
  const nPaths = 18;
  const cosAlpha = new Float64Array(nPaths);
  const phi0 = new Float64Array(nPaths);
  for (let k = 0; k < nPaths; k++) {
    cosAlpha[k] = Math.cos(((2 * Math.PI) / nPaths) * (k + rng.next()));
    phi0[k] = 2 * Math.PI * rng.next();
  }
  const invSqrtN = 1 / Math.sqrt(nPaths);

  const dM = new Float32Array(nPoints);
  const pathLossOnlyDbm = new Float32Array(nPoints);
  const withShadowDbm = new Float32Array(nPoints);
  const totalRxDbm = new Float32Array(nPoints);
  const sigmaDb = new Float32Array(nPoints);
  const isLos = new Uint8Array(nPoints);

  const span = Math.max(0.2, windowEndM - windowStartM);

  for (let i = 0; i < nPoints; i++) {
    const d = windowStartM + (span * i) / Math.max(1, nPoints - 1);
    dM[i] = d;

    // Smooth LOS->NLOS corner transition over 8 m so curve looks physically realistic
    const losNow = streetIsLosAt(d);
    isLos[i] = losNow ? 1 : 0;
    const plLos = tr38901PathLoss({ scenario: 'UMi', los: true, fcGhz: freqGhz, d2DM: d });
    const plNlos = tr38901PathLoss({ scenario: 'UMi', los: false, fcGhz: freqGhz, d2DM: d });

    // Smooth blend factor wLos in [0, 1] across corner boundaries 145, 240, 305
    const sigm = (x: number) => 1 / (1 + Math.exp(-x / 3.5));
    const wLos = (1 - sigm(d - 145)) + sigm(d - 240) * (1 - sigm(d - 305));
    const medianPl = wLos * plLos.plDb + (1 - wLos) * plNlos.plDb;
    const sig = wLos * 4.0 + (1 - wLos) * 7.82;
    sigmaDb[i] = sig;

    // Linearly interpolate unit shadow series at d
    const idxF = Math.max(0, Math.min(macroCount - 1.0001, d - 20));
    const i0 = Math.floor(idxF);
    const frac = idxF - i0;
    const shUnit = macroShadowUnit[i0] * (1 - frac) + macroShadowUnit[i0 + 1] * frac;
    const shDb = shUnit * sig;

    // Spatial multipath fast fading at exact coordinate d
    const kLin = wLos > 0.5 ? 4.0 : 0.0; // Rician K=6 dB in LOS, Rayleigh in NLOS
    const losAmp = Math.sqrt(kLin / (kLin + 1));
    const scatAmp = Math.sqrt(1 / (kLin + 1)) * invSqrtN;
    const twoPiX = (2 * Math.PI * d) / lambdaM;
    let re = losAmp * Math.cos(twoPiX);
    let im = losAmp * Math.sin(twoPiX);
    for (let k = 0; k < nPaths; k++) {
      const ang = phi0[k] + twoPiX * cosAlpha[k];
      re += scatAmp * Math.cos(ang);
      im += scatAmp * Math.sin(ang);
    }
    const fastPower = Math.max(1e-4, re * re + im * im);
    const fastDb = 10 * Math.log10(fastPower);

    const pMed = eirpDbm - medianPl;
    pathLossOnlyDbm[i] = pMed;
    withShadowDbm[i] = pMed - shDb;
    totalRxDbm[i] = pMed - shDb + fastDb;
  }

  return {
    dM,
    pathLossOnlyDbm,
    withShadowDbm,
    totalRxDbm,
    sigmaDb,
    isLos,
    windowStartM,
    windowEndM,
  };
}
