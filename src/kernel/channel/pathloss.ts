/**
 * Chapter 12 Large-Scale Path Loss Models
 * Reference: Spec §9.1–9.2, Appendix A G-01..G-03
 * - Log-distance power law
 * - Okumura-Hata (IEEE Trans. Veh. Technol. 29, 317–325, 1980)
 * - COST-231 Hata (COST Action 231 Final Report, 1999)
 * - 3GPP TR 38.901 UMa / UMi (LOS & NLOS, v16/v17 Table 7.4.1-1)
 * Reuses propFsplDb & evaluateTwoRay from Chapter 9 propGround kernel (Iron Rule #5).
 */

import { C0 } from '../constants.ts';
import { propFsplDb } from '../propGround/fspl.ts';
import { evaluateTwoRay } from '../propGround/tworay.ts';

export type PathLossModelId =
  | 'fspl'
  | 'tworay'
  | 'hata_urban'
  | 'hata_suburban'
  | 'hata_open'
  | 'cost231_med'
  | 'cost231_metro'
  | 'tr38901_uma_los'
  | 'tr38901_uma_nlos'
  | 'tr38901_umi_los'
  | 'tr38901_umi_nlos'
  | 'log_distance';

export type HataEnv = 'urban' | 'suburban' | 'open';

export interface ValidRangeCheck {
  inRange: boolean;
  reasons: string[];
  summary: string;
}

export interface Tr38901Params {
  scenario: 'UMa' | 'UMi';
  los: boolean;
  fcGhz: number;
  d2DM: number;
  hBS?: number;
  hUT?: number;
}

export interface Tr38901Result {
  plDb: number;
  plLosDb: number;
  sigmaDb: number;
  breakpointM: number;
  d3DM: number;
  inRange: boolean;
  validSummary: string;
}

export interface LogDistanceParams {
  L0Db: number;
  d0M: number;
  nL: number;
}

/**
 * Log-distance median path loss model:
 * L_bar(d) = L0 + 10 * n_L * log10(d / d0)
 */
export function logDistancePathLoss(dM: number, params: LogDistanceParams): number {
  const safeD = Math.max(1e-3, dM);
  const safeD0 = Math.max(1e-3, params.d0M);
  return params.L0Db + 10 * params.nL * Math.log10(safeD / safeD0);
}

/**
 * Okumura-Hata small/medium city mobile antenna height correction a(h_m) (dB).
 */
export function hataMobileCorrection(fMhz: number, hmM: number): number {
  const lf = Math.log10(Math.max(1, fMhz));
  return (1.1 * lf - 0.7) * hmM - (1.56 * lf - 0.8);
}

/**
 * Okumura-Hata empirical path loss (dB) for urban, suburban, and open environments.
 * Standard valid bounds: f in [150, 1500] MHz, hb in [30, 200] m, hm in [1, 10] m, d in [1, 20] km.
 * Inputs use SI (Hz, m) except convenience helper taking MHz/km when explicit.
 */
export function hataPathLoss(
  freqHz: number,
  hbM: number,
  hmM: number,
  distM: number,
  env: HataEnv = 'urban',
): { lossDb: number; slopeDbPerDec: number; nL: number; valid: ValidRangeCheck } {
  const fMhz = Math.max(1, freqHz / 1e6);
  const dKm = Math.max(1e-4, distM / 1000);
  const hb = Math.max(1, hbM);
  const hm = Math.max(0.5, hmM);

  const lf = Math.log10(fMhz);
  const lhb = Math.log10(hb);
  const aHm = hataMobileCorrection(fMhz, hm);
  const slopeDbPerDec = 44.9 - 6.55 * lhb;

  const lUrban = 69.55 + 26.16 * lf - 13.82 * lhb - aHm + slopeDbPerDec * Math.log10(dKm);

  let lossDb = lUrban;
  if (env === 'suburban') {
    const lf28 = Math.log10(fMhz / 28);
    lossDb = lUrban - (2 * lf28 * lf28 + 5.4);
  } else if (env === 'open') {
    lossDb = lUrban - (4.78 * lf * lf - 18.33 * lf + 40.94);
  }

  const valid = checkModelValidRange(
    env === 'urban' ? 'hata_urban' : env === 'suburban' ? 'hata_suburban' : 'hata_open',
    { freqHz, hbM, hmM, distM },
  );

  return {
    lossDb,
    slopeDbPerDec,
    nL: slopeDbPerDec / 10,
    valid,
  };
}

/**
 * COST-231 Hata extension (1500–2000 MHz).
 * C = 0 dB (medium city/suburban) or 3 dB (metropolitan center).
 */
export function cost231PathLoss(
  freqHz: number,
  hbM: number,
  hmM: number,
  distM: number,
  cDb: 0 | 3 = 0,
): { lossDb: number; slopeDbPerDec: number; nL: number; valid: ValidRangeCheck } {
  const fMhz = Math.max(1, freqHz / 1e6);
  const dKm = Math.max(1e-4, distM / 1000);
  const hb = Math.max(1, hbM);
  const hm = Math.max(0.5, hmM);

  const lf = Math.log10(fMhz);
  const lhb = Math.log10(hb);
  const aHm = hataMobileCorrection(fMhz, hm);
  const slopeDbPerDec = 44.9 - 6.55 * lhb;

  const lossDb = 46.3 + 33.9 * lf - 13.82 * lhb - aHm + slopeDbPerDec * Math.log10(dKm) + cDb;
  const valid = checkModelValidRange(cDb === 3 ? 'cost231_metro' : 'cost231_med', {
    freqHz,
    hbM,
    hmM,
    distM,
  });

  return {
    lossDb,
    slopeDbPerDec,
    nL: slopeDbPerDec / 10,
    valid,
  };
}

/**
 * 3GPP TR 38.901 Urban Macro (UMa) & Urban Micro (UMi) Street Canyon Path Loss.
 * Valid range: fc in [0.5, 100] GHz, d in [10 m, 5000 m].
 * Matches Spec §9.2 & Appendix A G-02 / G-03 / G-13.
 */
export function tr38901PathLoss(params: Tr38901Params): Tr38901Result {
  const { scenario, los, fcGhz } = params;
  const hBS = params.hBS ?? (scenario === 'UMa' ? 25 : 10);
  const hUT = params.hUT ?? 1.5;
  const d = Math.max(1, params.d2DM);
  const d3DM = Math.hypot(d, hBS - hUT);
  const dh = hBS - hUT;

  // Breakpoint d'_BP = 4 * (hBS - 1) * (hUT - 1) * fc / c
  const breakpointM = (4 * Math.max(0.5, hBS - 1) * Math.max(0.2, hUT - 1) * (fcGhz * 1e9)) / C0;

  // TR 38.901 Table 7.4.1-1: compare d2D with the breakpoint, use d3D in PL.
  const logD = Math.log10(d3DM);
  const logFc = Math.log10(Math.max(0.01, fcGhz));
  const bpTerm = Math.log10(breakpointM * breakpointM + dh * dh);

  let plLosDb: number;
  let plNlosRawDb: number;
  let sigmaDb: number;

  if (scenario === 'UMa') {
    plLosDb =
      d <= breakpointM
        ? 28.0 + 22.0 * logD + 20.0 * logFc
        : 28.0 + 40.0 * logD + 20.0 * logFc - 9.0 * bpTerm;
    plNlosRawDb = 13.54 + 39.08 * logD + 20.0 * logFc - 0.6 * (hUT - 1.5);
    sigmaDb = los ? 4.0 : 6.0;
  } else {
    plLosDb =
      d <= breakpointM
        ? 32.4 + 21.0 * logD + 20.0 * logFc
        : 32.4 + 40.0 * logD + 20.0 * logFc - 9.5 * bpTerm;
    plNlosRawDb = 35.3 * logD + 22.4 + 21.3 * logFc - 0.3 * (hUT - 1.5);
    sigmaDb = los ? 4.0 : 7.82;
  }

  const plDb = los ? plLosDb : Math.max(plLosDb, plNlosRawDb);
  const valid = checkModelValidRange(
    scenario === 'UMa'
      ? los
        ? 'tr38901_uma_los'
        : 'tr38901_uma_nlos'
      : los
        ? 'tr38901_umi_los'
        : 'tr38901_umi_nlos',
    { freqHz: fcGhz * 1e9, hbM: hBS, hmM: hUT, distM: d },
  );

  return {
    plDb,
    plLosDb,
    sigmaDb,
    breakpointM,
    d3DM,
    inRange: valid.inRange,
    validSummary: valid.summary,
  };
}

/**
 * Check whether parameters fall within an empirical model's calibrated valid bounds (Iron Rule #3).
 */
export function checkModelValidRange(
  model: PathLossModelId,
  args: { freqHz: number; hbM: number; hmM: number; distM: number },
): ValidRangeCheck {
  const fMhz = args.freqHz / 1e6;
  const fGhz = args.freqHz / 1e9;
  const dKm = args.distM / 1000;
  const reasons: string[] = [];

  if (model === 'hata_urban' || model === 'hata_suburban' || model === 'hata_open') {
    if (fMhz < 150 || fMhz > 1500) reasons.push(`频率 ${fMhz.toFixed(0)} MHz 超出 150–1500 MHz`);
    if (args.hbM < 30 || args.hbM > 200) reasons.push(`基站高度 ${args.hbM} m 超出 30–200 m`);
    if (args.hmM < 1 || args.hmM > 10) reasons.push(`终端高度 ${args.hmM} m 超出 1–10 m`);
    if (dKm < 1 || dKm > 20) reasons.push(`距离 ${dKm.toFixed(2)} km 超出 1–20 km`);
    return {
      inRange: reasons.length === 0,
      reasons,
      summary: '150–1500 MHz，1–20 km，h_b 30–200 m，h_m 1–10 m',
    };
  }

  if (model === 'cost231_med' || model === 'cost231_metro') {
    if (fMhz < 1500 || fMhz > 2000) reasons.push(`频率 ${fMhz.toFixed(0)} MHz 超出 1500–2000 MHz`);
    if (args.hbM < 30 || args.hbM > 200) reasons.push(`基站高度 ${args.hbM} m 超出 30–200 m`);
    if (args.hmM < 1 || args.hmM > 10) reasons.push(`终端高度 ${args.hmM} m 超出 1–10 m`);
    if (dKm < 1 || dKm > 20) reasons.push(`距离 ${dKm.toFixed(2)} km 超出 1–20 km`);
    return {
      inRange: reasons.length === 0,
      reasons,
      summary: '1500–2000 MHz，1–20 km，h_b 30–200 m，h_m 1–10 m',
    };
  }

  if (
    model === 'tr38901_uma_los' ||
    model === 'tr38901_uma_nlos' ||
    model === 'tr38901_umi_los' ||
    model === 'tr38901_umi_nlos'
  ) {
    if (fGhz < 0.5 || fGhz > 100) reasons.push(`频率 ${fGhz.toFixed(2)} GHz 超出 0.5–100 GHz`);
    if (args.distM < 10 || args.distM > 5000) reasons.push(`距离 ${args.distM.toFixed(0)} m 超出 10 m–5 km`);
    return {
      inRange: reasons.length === 0,
      reasons,
      summary: '0.5–100 GHz，水平距离 10 m–5 km，路损按三维斜距计算（3GPP TR 38.901）',
    };
  }

  return {
    inRange: true,
    reasons: [],
    summary: model === 'fspl' ? '全频段远场视距' : model === 'tworay' ? '平地镜面双径' : '自定义对数距离',
  };
}

export interface EvalPathLossInput {
  model: PathLossModelId;
  freqHz: number;
  distM: number;
  hbM?: number;
  hmM?: number;
  customLog?: LogDistanceParams;
}

export interface EvalPathLossOutput {
  lossDb: number;
  fsplDb: number;
  excessDb: number;
  sigmaDefaultDb: number;
  inRange: boolean;
  validReasons: string[];
  validSummary: string;
  breakpointM?: number;
}

/**
 * Unified evaluator for all Chapter 12 path loss models (reuses Ch9 FSPL & Two-Ray).
 */
export function evaluatePathLoss(input: EvalPathLossInput): EvalPathLossOutput {
  const { model, freqHz, distM } = input;
  const hbM = input.hbM ?? (model.includes('umi') ? 10 : model.includes('uma') ? 25 : 30);
  const hmM = input.hmM ?? 1.5;
  const fsplDb = propFsplDb(freqHz, distM);

  if (model === 'fspl') {
    return {
      lossDb: fsplDb,
      fsplDb,
      excessDb: 0,
      sigmaDefaultDb: 0,
      inRange: true,
      validReasons: [],
      validSummary: '自由空间参考',
    };
  }

  if (model === 'tworay') {
    const tr = evaluateTwoRay({
      dM: distM,
      htM: hbM,
      hrM: hmM,
      freqHz,
      groundId: 'ideal_grazing',
      pol: 'v',
    });
    return {
      lossDb: tr.pathLossDb,
      fsplDb,
      excessDb: tr.pathLossDb - fsplDb,
      sigmaDefaultDb: 0,
      inRange: true,
      validReasons: [],
      validSummary: '平地理想反射双径（第 9 章内核）',
      breakpointM: tr.breakpointM,
    };
  }

  if (model === 'hata_urban' || model === 'hata_suburban' || model === 'hata_open') {
    const env: HataEnv =
      model === 'hata_urban' ? 'urban' : model === 'hata_suburban' ? 'suburban' : 'open';
    const r = hataPathLoss(freqHz, hbM, hmM, distM, env);
    return {
      lossDb: r.lossDb,
      fsplDb,
      excessDb: r.lossDb - fsplDb,
      sigmaDefaultDb: 8.0,
      inRange: r.valid.inRange,
      validReasons: r.valid.reasons,
      validSummary: r.valid.summary,
    };
  }

  if (model === 'cost231_med' || model === 'cost231_metro') {
    const r = cost231PathLoss(freqHz, hbM, hmM, distM, model === 'cost231_metro' ? 3 : 0);
    return {
      lossDb: r.lossDb,
      fsplDb,
      excessDb: r.lossDb - fsplDb,
      sigmaDefaultDb: 8.0,
      inRange: r.valid.inRange,
      validReasons: r.valid.reasons,
      validSummary: r.valid.summary,
    };
  }

  if (
    model === 'tr38901_uma_los' ||
    model === 'tr38901_uma_nlos' ||
    model === 'tr38901_umi_los' ||
    model === 'tr38901_umi_nlos'
  ) {
    const scenario = model.includes('uma') ? 'UMa' : 'UMi';
    const los = model.endsWith('_los');
    const r = tr38901PathLoss({
      scenario,
      los,
      fcGhz: freqHz / 1e9,
      d2DM: distM,
      hBS: input.hbM ?? (scenario === 'UMa' ? 25 : 10),
      hUT: hmM,
    });
    const slantFsplDb = propFsplDb(freqHz, r.d3DM);
    const valid = checkModelValidRange(model, { freqHz, hbM, hmM, distM });
    return {
      lossDb: r.plDb,
      fsplDb: slantFsplDb,
      excessDb: r.plDb - slantFsplDb,
      sigmaDefaultDb: r.sigmaDb,
      inRange: valid.inRange,
      validReasons: valid.reasons,
      validSummary: valid.summary,
      breakpointM: r.breakpointM,
    };
  }

  const custom = input.customLog ?? { L0Db: propFsplDb(freqHz, 1), d0M: 1, nL: 3.5 };
  const lossDb = logDistancePathLoss(distM, custom);
  return {
    lossDb,
    fsplDb,
    excessDb: lossDb - fsplDb,
    sigmaDefaultDb: 8.0,
    inRange: true,
    validReasons: [],
    validSummary: `对数距离模型 (n_L=${custom.nL.toFixed(2)})`,
  };
}

/**
 * Local path loss exponent n_L = dL / (10 * d(log10 d)) evaluated around distM.
 */
export function localPathLossExponent(input: EvalPathLossInput): number {
  const dLo = Math.max(1, input.distM * 0.95);
  const dHi = input.distM * 1.05;
  const lLo = evaluatePathLoss({ ...input, distM: dLo }).lossDb;
  const lHi = evaluatePathLoss({ ...input, distM: dHi }).lossDb;
  return (lHi - lLo) / (10 * Math.log10(dHi / dLo));
}

/**
 * Solve for cell radius d (m) where median L(d) + marginDb = maplDb via bisection.
 * Works for all monotonically increasing models (FSPL, Hata, COST-231, 3GPP UMa/UMi, log-distance).
 */
export function cellRadiusM(
  input: Omit<EvalPathLossInput, 'distM'>,
  maplDb: number,
  marginDb: number = 0,
): number {
  const targetMedian = maplDb - marginDb;
  let lo = 1;
  let hi = 500_000;
  const fLo = evaluatePathLoss({ ...input, distM: lo }).lossDb;
  if (fLo >= targetMedian) return lo;
  const fHi = evaluatePathLoss({ ...input, distM: hi }).lossDb;
  if (fHi <= targetMedian) return hi;

  for (let i = 0; i < 64; i++) {
    const mid = Math.sqrt(lo * hi);
    const val = evaluatePathLoss({ ...input, distM: mid }).lossDb;
    if (val < targetMedian) lo = mid;
    else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

export const PATHLOSS_MODEL_META: Record<
  PathLossModelId,
  { label: string; shortLabel: string; color: string; defaultSigma: number; source: string }
> = {
  fspl: { label: '自由空间 (FSPL)', shortLabel: 'FSPL', color: 'var(--c-ink-3)', defaultSigma: 0, source: '第 9 章 propGround/fspl' },
  tworay: { label: '平地双径 (Ch9)', shortLabel: '双径', color: 'var(--c-phase)', defaultSigma: 0, source: '第 9 章 propGround/tworay' },
  hata_urban: { label: 'Hata 城区', shortLabel: 'Hata 城', color: 'var(--c-geom)', defaultSigma: 8, source: 'Hata (1980)' },
  hata_suburban: { label: 'Hata 郊区', shortLabel: 'Hata 郊', color: 'var(--c-beam)', defaultSigma: 8, source: 'Hata (1980)' },
  hata_open: { label: 'Hata 开阔地', shortLabel: 'Hata 阔', color: 'var(--c-ok)', defaultSigma: 8, source: 'Hata (1980)' },
  cost231_med: { label: 'COST-231 中等城市', shortLabel: 'COST-231', color: 'var(--c-amp)', defaultSigma: 8, source: 'COST-231 (1999)' },
  cost231_metro: { label: 'COST-231 大城市中心', shortLabel: 'COST-大城', color: 'var(--c-warn)', defaultSigma: 8, source: 'COST-231 (1999)' },
  tr38901_uma_los: { label: '3GPP UMa 视距', shortLabel: 'UMa LOS', color: 'var(--c-beam)', defaultSigma: 4, source: '3GPP TR 38.901' },
  tr38901_uma_nlos: { label: '3GPP UMa 非视距', shortLabel: 'UMa NLOS', color: 'var(--c-geom)', defaultSigma: 6, source: '3GPP TR 38.901' },
  tr38901_umi_los: { label: '3GPP UMi 视距', shortLabel: 'UMi LOS', color: 'var(--c-ok)', defaultSigma: 4, source: '3GPP TR 38.901' },
  tr38901_umi_nlos: { label: '3GPP UMi 非视距', shortLabel: 'UMi NLOS', color: 'var(--c-warn)', defaultSigma: 7.82, source: '3GPP TR 38.901' },
  log_distance: { label: '自定义对数距离', shortLabel: '自定义 n_L', color: 'var(--c-phase)', defaultSigma: 8, source: 'D1 对数距离' },
};
