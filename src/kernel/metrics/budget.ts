// Friis Transmission Equation, Radar Range Equation, and Full Link Budget Waterfall (Spec §8 S7 & §9.1–9.4)
// Enforces Iron Rule #3: sum of waterfall step deltas === (Pr - Pt) to < 1e-9 dB!

import { C0, K_BOLTZMANN } from '../constants.ts';
import { circularDishGain, noisePower, T0_KELVIN } from './aperture.ts';

export type LinkMode = 'comm' | 'radar';
export type ApertureMode = 'fixed_gain' | 'fixed_aperture';

export interface LinkBudgetSlots {
  /** Chapter 9: ground reflection & diffraction loss (positive dB = loss) */
  groundLossDb: number;
  /** Chapter 10: atmospheric & rain attenuation (positive dB = loss) */
  atmoLossDb: number;
  /** Chapter 12: shadowing & multipath fading margin (positive dB = loss) */
  fadingLossDb: number;
}

export interface LinkBudgetInput {
  mode: LinkMode;
  apertureMode: ApertureMode;
  freqHz: number;
  distanceM: number;
  ptDbm: number;
  txFeederLossDb: number;
  txMismatchLossDb: number;
  /** Used in fixed_gain mode */
  gtDbi: number;
  /** Used in fixed_gain mode (for radar, Gr = Gt automatically) */
  grDbi: number;
  /** Used in fixed_aperture mode (circular aperture diameter in m & efficiency) */
  txDiamM: number;
  txEtaAp: number;
  rxDiamM: number;
  rxEtaAp: number;
  /** Polarization loss in dB (>= 0, e.g., 3.01 for lin-to-circ) */
  polLossDb: number;
  /** Pointing loss in dB (>= 0) */
  pointingLossDb: number;
  rxMismatchLossDb: number;
  rxFeederLossDb: number;
  /** Extra path losses from the chapter workshop, outside the transmit reference plane. */
  pathLosses?: ReadonlyArray<{ name: string; db: number }>;
  /** Radar cross section in dBsm (used in radar mode) */
  sigmaDbsm: number;
  /** Noise setup: either direct T_sys (K) or NF (dB, assumes T_A = 290 K => T_sys = F*290) */
  noiseMode: 'tsys' | 'nf';
  tSysK: number;
  nfDb: number;
  bwHz: number;
  /** Requirement mode: SNR (dB) or direct receiver sensitivity (dBm) */
  reqMode: 'snr' | 'sensitivity';
  requiredSnrDb: number;
  sensitivityDbm: number;
  /** Future-chapter unlockable slots (Ch 9, 10, 12) */
  slots: LinkBudgetSlots;
}

export interface WaterfallStep {
  id: string;
  label: string;
  deltaDb: number;
  cumulativeDbm: number;
  kind: 'start' | 'gain' | 'loss' | 'slot' | 'radar' | 'end';
  chapterRef?: string;
}

export interface SensitivityHint {
  id: string;
  label: string;
  costPer1Db: string;
  costPer3Db: string;
  note: string;
}

export interface LinkBudgetResult {
  wavelengthM: number;
  effectiveGtDbi: number;
  effectiveGrDbi: number;
  txHpbwEstDeg: number | null;
  rxHpbwEstDeg: number | null;
  eirpDbm: number;
  fsplDb: number;
  /** One-way or radar two-way total path+target term */
  prDbm: number;
  prW: number;
  tSysEffectiveK: number;
  n0DbmHz: number;
  noiseDbm: number;
  snrDb: number;
  cn0DbHz: number;
  gOverTDbK: number;
  requiredPrDbm: number;
  marginDb: number;
  shannonBps: number;
  maxRangeM: number;
  /** Fraunhofer far-field threshold 2*D^2/lambda for aperture mode (m) */
  farFieldMinM: number;
  inNearFieldWarning: boolean;
  steps: WaterfallStep[];
  /** Iron Rule #3 / P9 check: |sum(deltas) - (prDbm - ptDbm)| < 1e-9 */
  conservationErrorDb: number;
  sensitivity: SensitivityHint[];
}

/** Free-Space Path Loss: FSPL = 20*log10(4*pi*d / lambda) in dB */
export function fsplDb(freqHz: number, distanceM: number): number {
  const lam = C0 / Math.max(1, freqHz);
  const d = Math.max(1e-6, distanceM);
  return 20 * Math.log10((4 * Math.PI * d) / lam);
}

/** Gaussian main-lobe pointing loss approximation: L_p = 12 * (deltaTheta / HPBW)^2 dB */
export function gaussianPointingLossDb(
  offsetDeg: number,
  hpbwDeg: number,
): { lossDb: number; outOfMainLobe: boolean } {
  const ratio = Math.abs(offsetDeg) / Math.max(1e-6, hpbwDeg);
  return {
    lossDb: 12 * ratio * ratio,
    outOfMainLobe: ratio > 1,
  };
}

/** Direct Friis ratio (linear & dB) for unit tests (P8 reciprocity & G-13) */
export function friisRatio(params: {
  freqHz: number;
  distanceM: number;
  gtLinear: number;
  grLinear: number;
  txMismatchEff?: number;
  rxMismatchEff?: number;
  plf?: number;
}): { ratioLinear: number; ratioDb: number; fspl: number } {
  const lam = C0 / params.freqHz;
  const fspl = fsplDb(params.freqHz, params.distanceM);
  const ratioLinear =
    (params.txMismatchEff ?? 1) *
    (params.rxMismatchEff ?? 1) *
    (params.plf ?? 1) *
    params.gtLinear *
    params.grLinear *
    Math.pow(lam / (4 * Math.PI * params.distanceM), 2);
  return { ratioLinear, ratioDb: 10 * Math.log10(Math.max(1e-300, ratioLinear)), fspl };
}

/** Direct Aperture-form Friis ratio: Pr/Pt = Aet * Aer / (lambda^2 * d^2) */
export function friisApertureRatio(params: {
  freqHz: number;
  distanceM: number;
  aetM2: number;
  aerM2: number;
}): { ratioLinear: number; ratioDb: number } {
  const lam = C0 / params.freqHz;
  const ratioLinear = (params.aetM2 * params.aerM2) / (lam * lam * params.distanceM * params.distanceM);
  return { ratioLinear, ratioDb: 10 * Math.log10(Math.max(1e-300, ratioLinear)) };
}

/** Direct Monostatic Radar Equation: Pr = Pt * G^2 * lambda^2 * sigma / ((4*pi)^3 * R^4) */
export function radarEquation(params: {
  freqHz: number;
  rangeM: number;
  ptW: number;
  gainLinear: number;
  sigmaM2: number;
}): { prW: number; prDbm: number } {
  const lam = C0 / params.freqHz;
  const prW =
    (params.ptW * params.gainLinear * params.gainLinear * lam * lam * params.sigmaM2) /
    (Math.pow(4 * Math.PI, 3) * Math.pow(params.rangeM, 4));
  const prDbm = 10 * Math.log10(Math.max(1e-300, prW) * 1000);
  return { prW, prDbm };
}

/** Compute full LinkBudget waterfall, SNR, margin, Shannon capacity, max range, and sensitivity */
export function evaluateLinkBudget(inp: LinkBudgetInput): LinkBudgetResult {
  const lam = C0 / Math.max(1, inp.freqHz);
  const d = Math.max(1e-3, inp.distanceM);

  let effectiveGtDbi = inp.gtDbi;
  let effectiveGrDbi = inp.mode === 'radar' ? inp.gtDbi : inp.grDbi;
  let txHpbwEstDeg: number | null = null;
  let rxHpbwEstDeg: number | null = null;
  let farFieldMinM = 0;

  if (inp.apertureMode === 'fixed_aperture') {
    const txDish = circularDishGain(inp.txDiamM, inp.freqHz, inp.txEtaAp);
    const rxDish =
      inp.mode === 'radar'
        ? txDish
        : circularDishGain(inp.rxDiamM, inp.freqHz, inp.rxEtaAp);
    effectiveGtDbi = txDish.gainDbi;
    effectiveGrDbi = rxDish.gainDbi;
    txHpbwEstDeg = txDish.hpbwEstDeg;
    rxHpbwEstDeg = rxDish.hpbwEstDeg;
    const maxD = Math.max(inp.txDiamM, inp.mode === 'radar' ? inp.txDiamM : inp.rxDiamM);
    farFieldMinM = (2 * maxD * maxD) / lam;
  }

  const fspl = fsplDb(inp.freqHz, d);
  const steps: WaterfallStep[] = [];
  let cur = inp.ptDbm;
  let sumDeltas = 0;

  const pushStep = (
    id: string,
    label: string,
    deltaDb: number,
    kind: WaterfallStep['kind'],
    chapterRef?: string,
  ) => {
    cur += deltaDb;
    sumDeltas += deltaDb;
    steps.push({ id, label, deltaDb, cumulativeDbm: cur, kind, chapterRef });
  };

  steps.push({ id: 'pt', label: '发射机输出', deltaDb: 0, cumulativeDbm: cur, kind: 'start' });
  if (inp.txFeederLossDb !== 0) {
    pushStep('tx_feeder', '发射馈线损耗', -Math.abs(inp.txFeederLossDb), 'loss');
  }
  if (inp.txMismatchLossDb !== 0) {
    pushStep('tx_mismatch', '发射端口失配', -Math.abs(inp.txMismatchLossDb), 'loss');
  }
  pushStep('gt', '发射天线增益 Gt', effectiveGtDbi, 'gain');
  const eirpDbm = cur;

  if (inp.mode === 'comm') {
    pushStep('fspl', '自由空间路径损耗 FSPL', -fspl, 'loss');
  } else {
    // Radar two-way breakdown that strictly sums to G^2 * lambda^2 * sigma / ((4*pi)^3 * R^4):
    // = -FSPL (outbound) + 10*log10(4*pi*sigma / lambda^2) (target re-radiation gain) - FSPL (return)
    // Check: -20log(4piR/lam) + 10log(4pi*sigma/lam^2) - 20log(4piR/lam)
    //      = 10log( (lam^2/(4piR)^2) * (4pi*sigma/lam^2) * (lam^2/(4piR)^2) )
    //      = 10log( lam^2 * sigma / ((4pi)^3 * R^4) )  EXACT!
    const targetTermDb = 10 * Math.log10((4 * Math.PI) / (lam * lam)) + inp.sigmaDbsm;
    pushStep('fspl_out', '去程路径损耗 FSPL', -fspl, 'loss');
    pushStep('rcs', '目标截面积 σ (4πσ/λ²)', targetTermDb, 'radar');
    pushStep('fspl_ret', '回程路径损耗 FSPL', -fspl, 'loss');
  }

  // Future-chapter unlockable slots (always present in waterfall for cross-chapter continuity)
  pushStep('slot_ground', '地面/遮挡（第 9 章）', -Math.abs(inp.slots.groundLossDb), 'slot', '第 9 章');
  pushStep('slot_atmo', '大气与雨衰（第 10 章）', -Math.abs(inp.slots.atmoLossDb), 'slot', '第 10 章');
  pushStep('slot_fading', '衰落余量（第 12 章）', -Math.abs(inp.slots.fadingLossDb), 'slot', '第 12 章');

  inp.pathLosses?.forEach(({ name, db }, i) => {
    if (db !== 0) pushStep('path_' + i, name, -Math.abs(db), 'loss');
  });
  if (inp.polLossDb !== 0) {
    pushStep('pol', '极化失配损耗', -Math.abs(inp.polLossDb), 'loss');
  }
  if (inp.pointingLossDb !== 0) {
    pushStep('pointing', '波束指向损耗', -Math.abs(inp.pointingLossDb), 'loss');
  }
  pushStep('gr', '接收天线增益 Gr', effectiveGrDbi, 'gain');
  if (inp.rxMismatchLossDb !== 0) {
    pushStep('rx_mismatch', '接收端口失配', -Math.abs(inp.rxMismatchLossDb), 'loss');
  }
  if (inp.rxFeederLossDb !== 0) {
    pushStep('rx_feeder', '接收馈线损耗', -Math.abs(inp.rxFeederLossDb), 'loss');
  }

  const prDbm = cur;
  const prW = Math.pow(10, (prDbm - 30) / 10);
  const conservationErrorDb = Math.abs(prDbm - inp.ptDbm - sumDeltas);

  // Noise calculation
  const tSysEffectiveK =
    inp.noiseMode === 'tsys'
      ? Math.max(1, inp.tSysK)
      : T0_KELVIN * Math.pow(10, Math.max(0, inp.nfDb) / 10);
  const { nDbm: noiseDbm, n0DbmHz } = noisePower(tSysEffectiveK, inp.bwHz);
  const snrDb = prDbm - noiseDbm;
  const cn0DbHz = prDbm - n0DbmHz;
  const gOverTDbK = effectiveGrDbi - 10 * Math.log10(tSysEffectiveK);

  const requiredPrDbm =
    inp.reqMode === 'sensitivity' ? inp.sensitivityDbm : noiseDbm + inp.requiredSnrDb;
  const marginDb = prDbm - requiredPrDbm;

  // Shannon capacity B * log2(1 + SNR_lin)
  const snrLin = Math.pow(10, snrDb / 10);
  const shannonBps = inp.bwHz * Math.log2(1 + snrLin);

  // Max range where margin == 0:
  // Comm: Pr ~ 1/d^2 => d_max = d * 10^(margin / 20)
  // Radar: Pr ~ 1/R^4 => R_max = d * 10^(margin / 40)
  const rangeDivisor = inp.mode === 'radar' ? 40 : 20;
  const maxRangeM = d * Math.pow(10, marginDb / rangeDivisor);

  const sensitivity: SensitivityHint[] =
    inp.mode === 'comm'
      ? [
          {
            id: 'pt',
            label: '提高发射功率 Pt',
            costPer1Db: '功率 ×1.26',
            costPer3Db: '功率 ×2.00（散热/功放成本翻倍）',
            note: '受法规 EIRP 上限和电池续航约束',
          },
          {
            id: 'aperture',
            label: '增大天线口径直径',
            costPer1Db: '直径 ×1.12',
            costPer3Db: '直径 ×1.41（面积 ×2，HPBW ÷1.41）',
            note: '无源增益不耗电，但波束变窄、指向/跟踪更难',
          },
          {
            id: 'noise',
            label: '降低系统噪声温度 / NF',
            costPer1Db: 'Tsys ÷1.26',
            costPer3Db: 'Tsys 减半（深空/卫星用制冷 LNA）',
            note: '接收端最划算的升级，对发射端零负担',
          },
          {
            id: 'bw',
            label: '压缩信号带宽 B',
            costPer1Db: '带宽 ÷1.26',
            costPer3Db: '带宽减半（速率相应减半）',
            note: '深空探测器靠窄带（百 bit/s）换出 30+ dB 余量',
          },
        ]
      : [
          {
            id: 'pt',
            label: '提高发射功率 Pt',
            costPer1Db: '功率 ×1.26（距离 +5.9%）',
            costPer3Db: '距离翻倍需 +12.04 dB（功率 ×16）',
            note: '雷达四次方律下，单靠功放换距离代价极高',
          },
          {
            id: 'gain',
            label: '增大共用天线增益 G（双程 G²）',
            costPer1Db: '单程仅需 +0.5 dB（直径 ×1.06）',
            costPer3Db: '距离翻倍需单程 +6.02 dB（口径面积 ×4）',
            note: '收发共用吃双份红利，但波束更窄、空域搜索变慢',
          },
          {
            id: 'pmin',
            label: '降低最小可检测功率 P_min',
            costPer1Db: '积累时间 ×1.26',
            costPer3Db: '距离翻倍需脉冲相干积累 ×16',
            note: '增加驻留时间或压低接收机噪声系数',
          },
        ];

  return {
    wavelengthM: lam,
    effectiveGtDbi,
    effectiveGrDbi,
    txHpbwEstDeg,
    rxHpbwEstDeg,
    eirpDbm,
    fsplDb: fspl,
    prDbm,
    prW,
    tSysEffectiveK,
    n0DbmHz,
    noiseDbm,
    snrDb,
    cn0DbHz,
    gOverTDbK,
    requiredPrDbm,
    marginDb,
    shannonBps,
    maxRangeM,
    farFieldMinM,
    inNearFieldWarning: farFieldMinM > 0 && d < farFieldMinM,
    steps,
    conservationErrorDb,
    sensitivity,
  };
}

export type LinkPresetId = 'wifi' | 'ble' | 'mmwave' | 'sat_tv' | 'deep_space' | 'x_radar';

export interface LinkPreset {
  id: LinkPresetId;
  name: string;
  tagline: string;
  input: LinkBudgetInput;
}

const ZERO_SLOTS: LinkBudgetSlots = { groundLossDb: 0, atmoLossDb: 0, fadingLossDb: 0 };

/** Official S7 Presets (Spec §8 S7 & Appendix A G-12) */
export const LINK_BUDGET_PRESETS: Record<LinkPresetId, LinkPreset> = {
  wifi: {
    id: 'wifi',
    name: 'Wi-Fi 室内',
    tagline: '2.4 GHz · 100 m · 20 dBm · 20 MHz · NF 6 dB',
    input: {
      mode: 'comm',
      apertureMode: 'fixed_gain',
      freqHz: 2.4e9,
      distanceM: 100,
      ptDbm: 20,
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 2,
      grDbi: 2,
      txDiamM: 0.1128,
      txEtaAp: 1,
      rxDiamM: 0.1128,
      rxEtaAp: 1,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0,
      noiseMode: 'nf',
      tSysK: 290 * Math.pow(10, 0.6),
      nfDb: 6,
      bwHz: 20e6,
      reqMode: 'snr',
      requiredSnrDb: 20,
      sensitivityDbm: -75,
      slots: { ...ZERO_SLOTS },
    },
  },
  ble: {
    id: 'ble',
    name: '蓝牙 BLE',
    tagline: '2.44 GHz · 10 m · 0 dBm · 灵敏度 −95 dBm',
    input: {
      mode: 'comm',
      apertureMode: 'fixed_gain',
      freqHz: 2.44e9,
      distanceM: 10,
      ptDbm: 0,
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 0,
      grDbi: 0,
      txDiamM: 0.1,
      txEtaAp: 0.6,
      rxDiamM: 0.1,
      rxEtaAp: 0.6,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0,
      noiseMode: 'nf',
      tSysK: 290 * Math.pow(10, 0.7),
      nfDb: 7,
      bwHz: 1e6,
      reqMode: 'sensitivity',
      requiredSnrDb: 12,
      sensitivityDbm: -95,
      slots: { ...ZERO_SLOTS },
    },
  },
  mmwave: {
    id: 'mmwave',
    name: '5G 毫米波',
    tagline: '28 GHz · 200 m · EIRP 55 dBm · Gr 10 dBi · 400 MHz',
    input: {
      mode: 'comm',
      apertureMode: 'fixed_gain',
      freqHz: 28e9,
      distanceM: 200,
      ptDbm: 30,
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 25,
      grDbi: 10,
      txDiamM: 0.1128,
      txEtaAp: 1,
      rxDiamM: 0.1128,
      rxEtaAp: 1,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0,
      noiseMode: 'nf',
      tSysK: 290 * Math.pow(10, 0.9),
      nfDb: 9,
      bwHz: 400e6,
      reqMode: 'snr',
      requiredSnrDb: 15,
      sensitivityDbm: -64,
      slots: { ...ZERO_SLOTS },
    },
  },
  sat_tv: {
    id: 'sat_tv',
    name: '卫星直播 Ku',
    tagline: '12 GHz · 38 000 km · EIRP 52 dBW · 0.6 m 锅 · 120 K',
    input: {
      mode: 'comm',
      apertureMode: 'fixed_gain',
      freqHz: 12e9,
      distanceM: 38_000_000,
      ptDbm: 50,
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 32, // EIRP = 82 dBm = 52 dBW
      grDbi: circularDishGain(0.6, 12e9, 0.65).gainDbi, // 35.6806 dBi
      txDiamM: 1.2,
      txEtaAp: 0.65,
      rxDiamM: 0.6,
      rxEtaAp: 0.65,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0,
      noiseMode: 'tsys',
      tSysK: 120,
      nfDb: 1.5,
      bwHz: 36e6,
      reqMode: 'snr',
      requiredSnrDb: 9,
      sensitivityDbm: -93,
      slots: { ...ZERO_SLOTS },
    },
  },
  deep_space: {
    id: 'deep_space',
    name: '深空探测器',
    tagline: '8.42 GHz · 240 亿 km · 23 W · 48/74 dBi · Tsys 20 K',
    input: {
      mode: 'comm',
      apertureMode: 'fixed_gain',
      freqHz: 8.42e9,
      distanceM: 2.4e13,
      ptDbm: 10 * Math.log10(23 * 1000), // +43.6173 dBm
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 48,
      grDbi: 74,
      txDiamM: 3.7,
      txEtaAp: 0.6,
      rxDiamM: 70,
      rxEtaAp: 0.65,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0,
      noiseMode: 'tsys',
      tSysK: 20,
      nfDb: 0.3,
      bwHz: 180, // ~180 Hz bandwidth for ~180 bps @ Eb/N0 ~10 dB
      reqMode: 'snr',
      requiredSnrDb: 10,
      sensitivityDbm: -153,
      slots: { ...ZERO_SLOTS },
    },
  },
  x_radar: {
    id: 'x_radar',
    name: 'X 波段雷达',
    tagline: '10 GHz · 1 kW · 30 dBi · σ = 1 m² · 10 km',
    input: {
      mode: 'radar',
      apertureMode: 'fixed_gain',
      freqHz: 10e9,
      distanceM: 10_000,
      ptDbm: 60, // 1 kW
      txFeederLossDb: 0,
      txMismatchLossDb: 0,
      gtDbi: 30,
      grDbi: 30,
      txDiamM: 0.4,
      txEtaAp: 0.6,
      rxDiamM: 0.4,
      rxEtaAp: 0.6,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm: 0, // 1 m^2
      noiseMode: 'nf',
      tSysK: 290 * Math.pow(10, 0.5),
      nfDb: 5,
      bwHz: 1e6,
      reqMode: 'sensitivity',
      requiredSnrDb: 13,
      sensitivityDbm: -100,
      slots: { ...ZERO_SLOTS },
    },
  },
};

/** Persistent cross-chapter slot storage helper (Spec §12) */
export function loadLinkSlots(presetId: string): LinkBudgetSlots {
  try {
    const raw = localStorage.getItem(`arraybook.linkbudget.${presetId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        groundLossDb: Number(parsed.groundLossDb) || 0,
        atmoLossDb: Number(parsed.atmoLossDb) || 0,
        fadingLossDb: Number(parsed.fadingLossDb) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...ZERO_SLOTS };
}

export function saveLinkSlots(presetId: string, slots: LinkBudgetSlots): void {
  try {
    localStorage.setItem(`arraybook.linkbudget.${presetId}`, JSON.stringify(slots));
  } catch {
    // ignore
  }
}

/** Challenge C4 evaluator: Minimize sum of two circular aperture areas (Spec §11.3, G-14) */
export function evaluateChallengeC4(params: {
  ptDbm: number;
  txDiamCm: number;
  rxDiamCm: number;
}) {
  const freqHz = 5.8e9;
  const distM = 10_000;
  const etaAp = 0.6;
  const txD = Math.max(0.01, params.txDiamCm / 100);
  const rxD = Math.max(0.01, params.rxDiamCm / 100);
  const txDish = circularDishGain(txD, freqHz, etaAp);
  const rxDish = circularDishGain(rxD, freqHz, etaAp);

  const pt = Math.min(20, params.ptDbm);
  const eirpDbm = pt - 1 + txDish.gainDbi; // 1 dB TX feeder loss
  const fspl = fsplDb(freqHz, distM);
  const prDbm = eirpDbm - fspl + rxDish.gainDbi - 1; // 1 dB RX feeder loss
  const noise = noisePower(T0_KELVIN * Math.pow(10, 0.6), 20e6).nDbm; // NF 6 dB, 20 MHz
  const snrDb = prDbm - noise;
  const areaSumM2 = txDish.areaM2 + rxDish.areaM2;

  const optimalAreaSumM2 = 0.02177;
  const ptOk = params.ptDbm <= 20 + 1e-6;
  const eirpOk = eirpDbm <= 36 + 1e-6;
  const snrOk = snrDb >= 15 - 0.015;
  const passed = ptOk && eirpOk && snrOk;

  const rawScore = passed ? Math.round(100 - 400 * Math.max(0, areaSumM2 / optimalAreaSumM2 - 1)) : 0;
  const score = passed ? Math.max(70, Math.min(100, rawScore)) : 0;

  return {
    txGainDbi: txDish.gainDbi,
    rxGainDbi: rxDish.gainDbi,
    eirpDbm,
    fsplDb: fspl,
    prDbm,
    noiseDbm: noise,
    snrDb,
    areaSumM2,
    optimalAreaSumM2,
    ptOk,
    eirpOk,
    snrOk,
    passed,
    score,
  };
}
