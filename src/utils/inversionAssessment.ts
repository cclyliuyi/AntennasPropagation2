/**
 * T3.1 Anti-AI Parameter-Randomized Constraint Inversion Assessment Engine
 * =========================================================================
 * 100% deterministic, zero-network, Float64 physics-verified assessment core.
 * - FNV-1a 32-bit hash + Mulberry32 PRNG keyed by (studentSeed, templateId)
 * - 4 core engineering templates: INV-CH04, INV-CH05, INV-CH07, INV-CH10
 * - Built-in ~20% physical-impossibility traps requiring law identification:
 *     CHU_LIMIT | GRATING_LOBE_BOUND | PATCH_BW_LIMIT | LINK_MARGIN_DEFICIT
 * - Deterministic 8-hex-char verifiable fingerprint & tamper-evident teacher verifier.
 */

import {
  analyzeUlaPattern,
  arrayWeights,
  C0,
  gratingLobeMaxSpacing,
  type ArrayWindowType,
} from '../kernel/array/arrayPhysics.ts';

export type InversionTemplateId = 'INV-CH04' | 'INV-CH05' | 'INV-CH07' | 'INV-CH10';

export type PhysicalLimitLawId =
  | 'CHU_LIMIT'
  | 'GRATING_LOBE_BOUND'
  | 'PATCH_BW_LIMIT'
  | 'LINK_MARGIN_DEFICIT';

export type SubmissionMode = 'feasible' | 'infeasible';

export interface PhysicalLawOption {
  id: PhysicalLimitLawId;
  name: string;
  formulaTex: string;
  summary: string;
}

export const PHYSICAL_LIMIT_LAWS: PhysicalLawOption[] = [
  {
    id: 'CHU_LIMIT',
    name: 'Chu 电小天线物理极限',
    formulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka},\\quad \\mathrm{FBW}_{\\max} = \\frac{1}{\\sqrt{2}\\,Q_{\\min}}',
    summary: '给定最大外接球半径与频点下，无损电小天线的最小辐射品质因数限制了最大相对带宽。',
  },
  {
    id: 'GRATING_LOBE_BOUND',
    name: '相控阵空间采样无栅瓣界',
    formulaTex: '\\frac{d}{\\lambda} < \\frac{1}{1 + |\\sin\\theta_{\\max}|},\\quad L_{\\max} = N_{\\max} d_{\\max}',
    summary: '在最大扫描角无栅瓣约束与阵元数上限双重封顶下，最大口径无法同时达到过窄主瓣与低副瓣要求。',
  },
  {
    id: 'PATCH_BW_LIMIT',
    name: '微带贴片腔模阻抗带宽上限',
    formulaTex: '\\mathrm{FBW}_{\\max} \\propto \\frac{\\varepsilon_{\\mathrm{r}}-1}{\\varepsilon_{\\mathrm{r}}^2}\\frac{W}{L}\\frac{h}{\\lambda_0}',
    summary: '在高介电常数与超薄介质厚度约束下，微带贴片高 Q 谐振腔无法无源展宽至目标阻抗带宽。',
  },
  {
    id: 'LINK_MARGIN_DEFICIT',
    name: '雨衰与天空噪声热极限链路缺口',
    formulaTex: 'M = (E_{\\mathrm{b}}/N_0)_{\\mathrm{rx}}(A_{\\mathrm{rain}}, T_{\\mathrm{sky}}) - (E_{\\mathrm{b}}/N_0)_{\\mathrm{req}} < 0',
    summary: '在最大发射功放与最大接收口径上限下，暴雨衰减与天空噪声温升双重惩罚导致无法闭合正余量链路。',
  },
];

export interface InversionTemplateMeta {
  id: InversionTemplateId;
  chapter: 4 | 5 | 7 | 10;
  shortCode: string;
  title: string;
  subtitle: string;
  lawId: PhysicalLimitLawId;
  methodTag: string;
}

export const INVERSION_TEMPLATES: InversionTemplateMeta[] = [
  {
    id: 'INV-CH04',
    chapter: 4,
    shortCode: 'EM4',
    title: '电小天线封装与 Chu 极限带宽反演',
    subtitle: '第 4 章 · 电尺寸 ka、辐射 Q 与 VSWR=2 带宽权衡',
    lawId: 'CHU_LIMIT',
    methodTag: 'T5 守恒与物理极限',
  },
  {
    id: 'INV-CH05',
    chapter: 5,
    shortCode: 'EM5',
    title: '相控阵无栅瓣低副瓣综合反演',
    subtitle: '第 5 章 · 阵元规模 N、间距 d/λ 与切比雪夫加权',
    lawId: 'GRATING_LOBE_BOUND',
    methodTag: 'T6 多目标帕累托折衷',
  },
  {
    id: 'INV-CH07',
    chapter: 7,
    shortCode: 'EM7',
    title: '5G / 微带贴片几何与阻抗带宽反演',
    subtitle: '第 7 章 · 基片厚度 h、谐振腔长 L 与凹槽馈电匹配',
    lawId: 'PATCH_BW_LIMIT',
    methodTag: 'T3 坐标变换与不变量',
  },
  {
    id: 'INV-CH10',
    chapter: 10,
    shortCode: 'EM10',
    title: 'Ka 频段星地雨衰可用度链路反演',
    subtitle: '第 10 章 · 功放、口径、调制编码与雨致噪声温升',
    lawId: 'LINK_MARGIN_DEFICIT',
    methodTag: 'T8 近似、统计与误差预算',
  },
];

// ---------------------------------------------------------------------------
// 1. Deterministic FNV-1a 32-bit Hash & Mulberry32 PRNG (Zero Dependencies)
// ---------------------------------------------------------------------------

export function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed32: number): () => number {
  let a = seed32 >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundTo(v: number, digits: number): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

function randRange(rng: () => number, min: number, max: number, digits = 2): number {
  return roundTo(min + rng() * (max - min), digits);
}

// ---------------------------------------------------------------------------
// 2. Task Constraint Specifications & Student Parameter Types
// ---------------------------------------------------------------------------

export interface Ch04Spec {
  templateId: 'INV-CH04';
  f0Mhz: number;
  aMaxMm: number;
  fbwReqPct: number;
  maxLosslessFbwPct: number;
  kaMax: number;
  qMinAtMaxA: number;
}

export interface Ch04Params {
  aMm: number;
  qDesign: number;
}

export type Ch05WindowChoice = 'uniform' | 'cosine' | 'cheb25' | 'cheb30' | 'cheb35';

export interface Ch05Spec {
  templateId: 'INV-CH05';
  thetaMaxDeg: number;
  sllMaxDb: number;
  nMax: number;
  hpbwMaxDeg: number;
  dMaxLambda: number;
  bestPossibleHpbwDeg: number;
}

export interface Ch05Params {
  nElements: number;
  dLambda: number;
  windowType: Ch05WindowChoice;
}

export interface Ch07Spec {
  templateId: 'INV-CH07';
  f0Ghz: number;
  epsR: number;
  hMaxMm: number;
  fbwReqPct: number;
  s11MaxDb: number;
  maxPossibleFbwPct: number;
  refWMm: number;
  refLMm: number;
}

export interface Ch07Params {
  hMm: number;
  wMm: number;
  lMm: number;
  y0Ratio: number;
}

export type Ch10ModCod = 'QPSK-1/2' | '8PSK-2/3' | '16APSK-3/4';

export interface ModCodSpec {
  id: Ch10ModCod;
  reqEbN0Db: number;
  spectralEff: number; // bits/s/Hz
  label: string;
}

export const CH10_MODCODS: Record<Ch10ModCod, ModCodSpec> = {
  'QPSK-1/2': { id: 'QPSK-1/2', reqEbN0Db: 4.5, spectralEff: 1.0, label: 'QPSK 1/2（稳健低门限）' },
  '8PSK-2/3': { id: '8PSK-2/3', reqEbN0Db: 8.2, spectralEff: 2.0, label: '8PSK 2/3（均衡速率）' },
  '16APSK-3/4': { id: '16APSK-3/4', reqEbN0Db: 11.4, spectralEff: 3.0, label: '16APSK 3/4（高速高门限）' },
};

export interface Ch10Spec {
  templateId: 'INV-CH10';
  freqGhz: number;
  elevDeg: number;
  r001MmH: number;
  maxPtDbw: number;
  maxDishM: number;
  minRateMbps: number;
  bandwidthMhz: number;
  rainAtten01Db: number;
  bestPossibleMarginDb: number;
}

export interface Ch10Params {
  ptDbw: number;
  dishM: number;
  modCod: Ch10ModCod;
}

export type AnyTaskSpec = Ch04Spec | Ch05Spec | Ch07Spec | Ch10Spec;
export type AnyTaskParams = Ch04Params | Ch05Params | Ch07Params | Ch10Params;

export interface GeneratedInversionTask {
  studentSeed: string;
  seed32: number;
  templateId: InversionTemplateId;
  chapter: 4 | 5 | 7 | 10;
  isPhysicallyFeasible: boolean;
  violatedLawId: PhysicalLimitLawId | null;
  infeasibilityReason: string;
  spec: AnyTaskSpec;
  defaultParams: AnyTaskParams;
}

export interface ConstraintCheckItem {
  id: string;
  label: string;
  formulaTex?: string;
  actualText: string;
  targetText: string;
  passed: boolean;
}

export interface InversionEvaluation {
  templateId: InversionTemplateId;
  mode: SubmissionMode;
  taskIsFeasible: boolean;
  expectedLawId: PhysicalLimitLawId | null;
  passed: boolean;
  constraints: ConstraintCheckItem[];
  summary: string;
  gapNote: string;
  fingerprint: string;
  verificationToken: string;
}

// ---------------------------------------------------------------------------
// 3. Underlying Physics Models (Shared between Generator, Solver & Evaluator)
// ---------------------------------------------------------------------------

/** Chu minimum lossless Q = 1/(ka)^3 + 1/(ka), and VSWR=2 max FBW (%) = 100 / (sqrt(2)*Q). */
export function chuQMin(ka: number): number {
  const safeKa = Math.max(ka, 0.05);
  return 1 / (safeKa * safeKa * safeKa) + 1 / safeKa;
}

export function chuMaxFbwPct(ka: number): number {
  return (100 / (Math.SQRT2 * chuQMin(ka)));
}

/** Patch transmission-line cavity model for INV-CH07 */
export function evalPatchPhysics(
  f0Ghz: number,
  epsR: number,
  hMm: number,
  wMm: number,
  lMm: number,
  y0Ratio: number,
): {
  epsEff: number;
  deltaLMm: number;
  fResGhz: number;
  detuningPct: number;
  rEdgeOhm: number;
  rInOhm: number;
  s11Db: number;
  fbwPct: number;
} {
  const lambda0Mm = (C0 / (f0Ghz * 1e9)) * 1000;
  const h = Math.max(hMm, 0.1);
  const w = Math.max(wMm, 2);
  const l = Math.max(lMm, 2);

  const epsEff = 0.5 * (epsR + 1) + 0.5 * (epsR - 1) / Math.sqrt(1 + (12 * h) / w);
  const wh = w / h;
  const deltaLMm =
    0.412 *
    h *
    ((epsEff + 0.3) * (wh + 0.264)) /
    ((epsEff - 0.258) * (wh + 0.8));

  const lEffMm = l + 2 * deltaLMm;
  const fResGhz = C0 / (2 * (lEffMm / 1000) * Math.sqrt(epsEff)) / 1e9;
  const detuningPct = (Math.abs(fResGhz - f0Ghz) / f0Ghz) * 100;

  // Radiation conductance at slot edge & inset feed impedance
  const wOverLam = w / lambda0Mm;
  const g1 = (wOverLam * wOverLam) / 90;
  const rEdgeOhm = 1 / Math.max(2 * g1, 1e-6);
  const cosTerm = Math.cos(Math.PI * Math.min(Math.max(y0Ratio, 0), 0.48));
  const rInOhm = rEdgeOhm * cosTerm * cosTerm;

  // Cavity impedance bandwidth (VSWR <= 2): Balanis / Pozar closed-form approximation
  const fbwPct = Math.min(
    22,
    377 * ((epsR - 1) / (epsR * epsR)) * (w / l) * (h / lambda0Mm),
  );
  // Quality factor corresponding to FBW (VSWR=2): Q_t = 1/(sqrt(2)*FBW)
  const qTotal = 100 / Math.max(Math.SQRT2 * fbwPct, 0.2);
  // Input impedance near resonance: Z_in = R_in + j * 2 * Q_t * R_in * (f0 - fRes)/fRes
  const xInOhm = 2 * qTotal * rInOhm * ((f0Ghz - fResGhz) / fResGhz);
  // Reflection coefficient Gamma = (Z_in - 50) / (Z_in + 50)
  const numRe = rInOhm - 50;
  const numIm = xInOhm;
  const denRe = rInOhm + 50;
  const denIm = xInOhm;
  const gammaMag = Math.hypot(numRe, numIm) / Math.max(Math.hypot(denRe, denIm), 1e-9);
  const s11Db = 20 * Math.log10(Math.max(gammaMag, 1e-6));

  return {
    epsEff,
    deltaLMm,
    fResGhz,
    detuningPct,
    rEdgeOhm,
    rInOhm,
    s11Db,
    fbwPct,
  };
}

/** ITU-R P.838-3 + P.618 Ka-band slant-path rain attenuation & link margin model for INV-CH10 */
export function evalSatLinkPhysics(
  spec: Pick<Ch10Spec, 'freqGhz' | 'elevDeg' | 'r001MmH' | 'bandwidthMhz'>,
  params: Ch10Params,
): {
  rainAtten01Db: number;
  skyTempK: number;
  sysTempK: number;
  rxGainDb: number;
  fsplDb: number;
  ebN0RxDb: number;
  reqEbN0Db: number;
  marginDb: number;
  dataRateMbps: number;
} {
  // Interpolated ITU-R P.838-3 horizontal/circular coefficients for 20-30 GHz
  const f = spec.freqGhz;
  const kCoeff = 0.0691 + ((f - 20) / 10) * (0.1871 - 0.0691);
  const alphaCoeff = 1.065 + ((f - 20) / 10) * (1.021 - 1.065);
  const gammaR = kCoeff * Math.pow(spec.r001MmH, alphaCoeff); // dB/km

  // Slant path through rain height h_R = 4.2 km (h_s = 0.2 km)
  const sinEl = Math.sin((spec.elevDeg * Math.PI) / 180);
  const lsKm = 4.0 / Math.max(sinEl, 0.2);
  // Horizontal reduction factor r_0.01 (ITU-R P.618 simplified form)
  const lgKm = lsKm * Math.cos((spec.elevDeg * Math.PI) / 180);
  const r001Factor = 1 / (1 + 0.045 * lgKm);
  const a001Db = gammaR * lsKm * r001Factor;
  // 99.9% availability (p = 0.1%) scaling factor ~ 0.38 * A_0.01
  const rainAtten01Db = 0.38 * a001Db;

  // Sky noise temperature penalty + LNA noise (120 K) + gaseous loss (0.45 dB)
  const skyTempK = 260 * (1 - Math.pow(10, -rainAtten01Db / 10)) + 15;
  const sysTempK = skyTempK + 120;

  // GEO Ka-band slant range ~ 37,500 km, satellite Tx antenna gain 41 dBi, ground aperture eff 0.62
  const slantRangeM = 37_500_000;
  const lambdaM = C0 / (f * 1e9);
  const fsplDb = 20 * Math.log10((4 * Math.PI * slantRangeM) / lambdaM);
  const txGainDb = 41.0;
  const rxGainDb = 10 * Math.log10(0.62 * Math.pow((Math.PI * params.dishM) / lambdaM, 2));
  const miscLossDb = 1.2; // gas + pointing + feeder

  const prDbw = params.ptDbw + txGainDb + rxGainDb - fsplDb - rainAtten01Db - miscLossDb;
  const kBoltzDb = -228.6; // 10 log10(1.380649e-23)
  const n0DbwHz = kBoltzDb + 10 * Math.log10(sysTempK);
  const cOverN0DbHz = prDbw - n0DbwHz;

  const mc = CH10_MODCODS[params.modCod];
  const dataRateMbps = spec.bandwidthMhz * mc.spectralEff * 0.85; // 15% roll-off/framing
  const ebN0RxDb = cOverN0DbHz - 10 * Math.log10(dataRateMbps * 1e6);
  const marginDb = ebN0RxDb - mc.reqEbN0Db;

  return {
    rainAtten01Db,
    skyTempK,
    sysTempK,
    rxGainDb,
    fsplDb,
    ebN0RxDb,
    reqEbN0Db: mc.reqEbN0Db,
    marginDb,
    dataRateMbps,
  };
}

// ---------------------------------------------------------------------------
// 4. Seeded Task Generator (with Deterministic ~20% Physical Limit Traps)
// ---------------------------------------------------------------------------

export function generateInversionTask(
  studentSeed: string,
  templateId: InversionTemplateId,
  options?: { forceInfeasible?: boolean; forceFeasible?: boolean },
): GeneratedInversionTask {
  const cleanSeed = studentSeed.trim() || '20260001';
  const canonicalKey = `${cleanSeed.toLowerCase()}::${templateId}::v1`;
  const seed32 = fnv1a32(canonicalKey);
  const rng = mulberry32(seed32);

  // First draw determines ~20% physical-impossibility trap unless explicitly forced
  const trapRoll = rng();
  const makeInfeasible = options?.forceInfeasible
    ? true
    : options?.forceFeasible
      ? false
      : trapRoll < 0.22;

  if (templateId === 'INV-CH04') {
    const f0Mhz = randRange(rng, 400, 950, 0);
    const kaMax = randRange(rng, 0.30, 0.54, 3);
    const lambdaMm = (C0 / (f0Mhz * 1e6)) * 1000;
    const aMaxMm = roundTo((kaMax * lambdaMm) / (2 * Math.PI), 1);
    const actualKaMax = (2 * Math.PI * aMaxMm) / lambdaMm;
    const qMinAtMaxA = chuQMin(actualKaMax);
    const maxLosslessFbwPct = roundTo(chuMaxFbwPct(actualKaMax), 2);

    const fbwReqPct = makeInfeasible
      ? roundTo(maxLosslessFbwPct * randRange(rng, 1.32, 1.65, 2), 2)
      : roundTo(maxLosslessFbwPct * randRange(rng, 0.55, 0.78, 2), 2);

    const spec: Ch04Spec = {
      templateId: 'INV-CH04',
      f0Mhz,
      aMaxMm,
      fbwReqPct,
      maxLosslessFbwPct,
      kaMax: roundTo(actualKaMax, 3),
      qMinAtMaxA: roundTo(qMinAtMaxA, 2),
    };

    const defaultParams: Ch04Params = {
      aMm: roundTo(aMaxMm * 0.72, 1),
      qDesign: roundTo(qMinAtMaxA * 1.45, 1),
    };

    return {
      studentSeed: cleanSeed,
      seed32,
      templateId,
      chapter: 4,
      isPhysicallyFeasible: !makeInfeasible,
      violatedLawId: makeInfeasible ? 'CHU_LIMIT' : null,
      infeasibilityReason: makeInfeasible
        ? `最大外接球半径 a_max = ${aMaxMm} mm（ka = ${spec.kaMax}）对应的 Chu 极限无损带宽上限仅为 ${maxLosslessFbwPct}%，严格低于目标 ${fbwReqPct}%。`
        : '',
      spec,
      defaultParams,
    };
  }

  if (templateId === 'INV-CH05') {
    const thetaMaxDeg = randRange(rng, 35, 60, 0);
    const sllMaxDb = -Math.round(randRange(rng, 19, 29, 0));
    const nMax = Math.round(randRange(rng, 12, 22, 0));
    const dMaxLambda = roundTo(gratingLobeMaxSpacing(thetaMaxDeg), 4);

    // Account for the grating-lobe main-beam skirt (1 - 1.35/N) so low-SLL windows are not contaminated at u = -1
    const candidateWindows: Ch05WindowChoice[] = ['uniform', 'cosine', 'cheb25', 'cheb30', 'cheb35'];
    const dClean = roundTo(
      Math.max(0.42, Math.min(dMaxLambda - 0.02, dMaxLambda * (1 - 1.35 / nMax))),
      3,
    );
    const spacingProbes = [dClean, 0.5, roundTo(Math.max(0.42, dMaxLambda - 0.04), 3)].filter(
      (d) => d < dMaxLambda - 0.002,
    );
    let bestHpbw = 999;
    for (const dTry of spacingProbes) {
      for (const win of candidateWindows) {
        const m = analyzeUlaPattern(arrayWeights(nMax, win), dTry, thetaMaxDeg, 0, 1201);
        if (!m.hasGratingLobe && m.sllDb <= sllMaxDb + 0.05 && m.hpbwDeg < bestHpbw) {
          bestHpbw = m.hpbwDeg;
        }
      }
    }
    const bestPossibleHpbwDeg = roundTo(bestHpbw < 900 ? bestHpbw : 12, 2);
    const hpbwMaxDeg = makeInfeasible
      ? roundTo(bestPossibleHpbwDeg * randRange(rng, 0.66, 0.78, 2), 1)
      : roundTo(bestPossibleHpbwDeg * randRange(rng, 1.24, 1.48, 2), 1);

    const spec: Ch05Spec = {
      templateId: 'INV-CH05',
      thetaMaxDeg,
      sllMaxDb,
      nMax,
      hpbwMaxDeg,
      dMaxLambda,
      bestPossibleHpbwDeg,
    };

    const defaultParams: Ch05Params = {
      nElements: Math.max(8, Math.round(nMax * 0.7)),
      dLambda: 0.5,
      windowType: 'uniform',
    };

    return {
      studentSeed: cleanSeed,
      seed32,
      templateId,
      chapter: 5,
      isPhysicallyFeasible: !makeInfeasible,
      violatedLawId: makeInfeasible ? 'GRATING_LOBE_BOUND' : null,
      infeasibilityReason: makeInfeasible
        ? `在 θ_max = ${thetaMaxDeg}° 无栅瓣界 d/λ < ${dMaxLambda.toFixed(3)} 与 N_max = ${nMax} 封顶下，满足 SLL ≤ ${sllMaxDb} dB 的最窄扫描主瓣仍为 ${bestPossibleHpbwDeg}°，无法压至 ${hpbwMaxDeg}°。`
        : '',
      spec,
      defaultParams,
    };
  }

  if (templateId === 'INV-CH07') {
    const f0Ghz = randRange(rng, 2.4, 5.8, 2);
    const epsChoices = makeInfeasible ? [4.4, 9.8] : [2.2, 3.55, 4.4];
    const epsR = epsChoices[Math.floor(rng() * epsChoices.length)];
    const lambda0Mm = (C0 / (f0Ghz * 1e9)) * 1000;
    const hMaxMm = makeInfeasible
      ? roundTo(randRange(rng, 0.45, 0.75, 2), 2)
      : roundTo(randRange(rng, 1.6, 3.2, 2), 2);

    // Reference resonant patch at h = hMaxMm and W_opt
    const wOpt = roundTo((C0 / (2 * f0Ghz * 1e9)) * Math.sqrt(2 / (epsR + 1)) * 1000, 2);
    const epsEff0 = 0.5 * (epsR + 1) + 0.5 * (epsR - 1) / Math.sqrt(1 + (12 * hMaxMm) / wOpt);
    const wh0 = wOpt / hMaxMm;
    const dL0 =
      0.412 *
      hMaxMm *
      ((epsEff0 + 0.3) * (wh0 + 0.264)) /
      ((epsEff0 - 0.258) * (wh0 + 0.8));
    const lOpt = roundTo((lambda0Mm / (2 * Math.sqrt(epsEff0))) - 2 * dL0, 2);

    // Max physically realizable bandwidth up to W = 1.25 * W_opt and h = hMaxMm
    const maxPhys = evalPatchPhysics(f0Ghz, epsR, hMaxMm, wOpt * 1.2, lOpt, 0.3);
    const maxPossibleFbwPct = roundTo(maxPhys.fbwPct, 2);

    const fbwReqPct = makeInfeasible
      ? roundTo(maxPossibleFbwPct * randRange(rng, 1.55, 2.1, 2), 2)
      : roundTo(maxPossibleFbwPct * randRange(rng, 0.48, 0.72, 2), 2);

    const spec: Ch07Spec = {
      templateId: 'INV-CH07',
      f0Ghz,
      epsR,
      hMaxMm,
      fbwReqPct,
      s11MaxDb: -15,
      maxPossibleFbwPct,
      refWMm: wOpt,
      refLMm: lOpt,
    };

    const defaultParams: Ch07Params = {
      hMm: roundTo(hMaxMm * 0.75, 2),
      wMm: roundTo(wOpt * 0.92, 2),
      lMm: roundTo(lOpt * 1.04, 2),
      y0Ratio: 0.15,
    };

    return {
      studentSeed: cleanSeed,
      seed32,
      templateId,
      chapter: 7,
      isPhysicallyFeasible: !makeInfeasible,
      violatedLawId: makeInfeasible ? 'PATCH_BW_LIMIT' : null,
      infeasibilityReason: makeInfeasible
        ? `在 ε_r = ${epsR} 与最大基片厚度 h_max = ${hMaxMm} mm 约束下，单层矩形贴片腔模理论带宽上限约为 ${maxPossibleFbwPct}%，无法满足目标 ${fbwReqPct}%。`
        : '',
      spec,
      defaultParams,
    };
  }

  // INV-CH10: Ka-band satcom slant-path rain-availability link inversion
  const freqGhz = randRange(rng, 20.5, 28.5, 1);
  const elevDeg = randRange(rng, 20, 55, 0);
  const r001MmH = makeInfeasible
    ? randRange(rng, 68, 85, 0)
    : randRange(rng, 25, 58, 0);
  const bandwidthMhz = 36;
  const maxPtDbw = makeInfeasible ? randRange(rng, 11, 14, 1) : randRange(rng, 16, 22, 1);
  const maxDishM = makeInfeasible ? randRange(rng, 0.6, 0.85, 2) : randRange(rng, 1.1, 1.8, 2);

  // Evaluate best-case link margin at (maxPtDbw, maxDishM, QPSK-1/2)
  const bestAtQpsk = evalSatLinkPhysics(
    { freqGhz, elevDeg, r001MmH, bandwidthMhz },
    { ptDbw: maxPtDbw, dishM: maxDishM, modCod: 'QPSK-1/2' },
  );

  // Calibrate minRateMbps so feasible tasks are genuinely solvable and infeasible tasks truly have negative margin
  let finalMaxPt = maxPtDbw;
  let finalMaxDish = maxDishM;
  let minRateMbps = 30;
  let bestMargin = bestAtQpsk.marginDb;

  if (makeInfeasible) {
    // Ensure even QPSK-1/2 at maxPt & maxDish has strictly negative margin < -1.8 dB
    if (bestMargin > -1.8) {
      const deficitNeeded = bestMargin + 2.6;
      finalMaxPt = roundTo(maxPtDbw - deficitNeeded, 1);
    }
    const checkBest = evalSatLinkPhysics(
      { freqGhz, elevDeg, r001MmH, bandwidthMhz },
      { ptDbw: finalMaxPt, dishM: finalMaxDish, modCod: 'QPSK-1/2' },
    );
    bestMargin = roundTo(checkBest.marginDb, 2);
    minRateMbps = 30;
  } else {
    // Ensure feasible task has at least +3.5 dB headroom at max power/dish
    if (bestMargin < 3.5) {
      finalMaxPt = roundTo(maxPtDbw + (4.5 - bestMargin), 1);
    }
    const checkBest = evalSatLinkPhysics(
      { freqGhz, elevDeg, r001MmH, bandwidthMhz },
      { ptDbw: finalMaxPt, dishM: finalMaxDish, modCod: 'QPSK-1/2' },
    );
    bestMargin = roundTo(checkBest.marginDb, 2);
    // If 8PSK-2/3 also closes with headroom, occasionally require >= 55 Mbps to force ModCod tradeoff
    const check8psk = evalSatLinkPhysics(
      { freqGhz, elevDeg, r001MmH, bandwidthMhz },
      { ptDbw: finalMaxPt, dishM: finalMaxDish, modCod: '8PSK-2/3' },
    );
    minRateMbps = check8psk.marginDb >= 2.2 ? 55 : 28;
  }

  const refRain = evalSatLinkPhysics(
    { freqGhz, elevDeg, r001MmH, bandwidthMhz },
    { ptDbw: finalMaxPt, dishM: finalMaxDish, modCod: 'QPSK-1/2' },
  );

  const spec: Ch10Spec = {
    templateId: 'INV-CH10',
    freqGhz,
    elevDeg,
    r001MmH,
    maxPtDbw: finalMaxPt,
    maxDishM: finalMaxDish,
    minRateMbps,
    bandwidthMhz,
    rainAtten01Db: roundTo(refRain.rainAtten01Db, 2),
    bestPossibleMarginDb: bestMargin,
  };

  const defaultParams: Ch10Params = {
    ptDbw: roundTo(finalMaxPt - 3.5, 1),
    dishM: roundTo(Math.max(0.45, finalMaxDish * 0.72), 2),
    modCod: '8PSK-2/3',
  };

  return {
    studentSeed: cleanSeed,
    seed32,
    templateId,
    chapter: 10,
    isPhysicallyFeasible: !makeInfeasible,
    violatedLawId: makeInfeasible ? 'LINK_MARGIN_DEFICIT' : null,
    infeasibilityReason: makeInfeasible
      ? `在 ${freqGhz} GHz、仰角 ${elevDeg}°、降雨率 ${r001MmH} mm/h（99.9% 雨衰 ${spec.rainAtten01Db} dB）下，即使拉满功放 ${finalMaxPt} dBW、口径 ${finalMaxDish} m 并退守最低门限 QPSK 1/2，链路余量仍为 ${bestMargin} dB < 0 dB。`
      : '',
    spec,
    defaultParams,
  };
}

// ---------------------------------------------------------------------------
// 5. Canonical Parameter Serialization & 8-Char Tamper-Evident Fingerprint
// ---------------------------------------------------------------------------

export function serializeParamsCanonical(
  templateId: InversionTemplateId,
  params: AnyTaskParams,
): string {
  switch (templateId) {
    case 'INV-CH04': {
      const p = params as Ch04Params;
      return `a=${p.aMm.toFixed(1)},q=${p.qDesign.toFixed(1)}`;
    }
    case 'INV-CH05': {
      const p = params as Ch05Params;
      return `n=${Math.round(p.nElements)},d=${p.dLambda.toFixed(3)},w=${p.windowType}`;
    }
    case 'INV-CH07': {
      const p = params as Ch07Params;
      return `h=${p.hMm.toFixed(2)},w=${p.wMm.toFixed(2)},l=${p.lMm.toFixed(2)},y=${p.y0Ratio.toFixed(3)}`;
    }
    case 'INV-CH10': {
      const p = params as Ch10Params;
      return `pt=${p.ptDbw.toFixed(1)},d=${p.dishM.toFixed(2)},m=${p.modCod}`;
    }
  }
}

export function parseParamsCanonical(
  templateId: InversionTemplateId,
  encoded: string,
): AnyTaskParams | null {
  const map = new Map<string, string>();
  for (const part of encoded.split(',')) {
    const [k, v] = part.split('=');
    if (k && v !== undefined) map.set(k.trim(), v.trim());
  }
  if (templateId === 'INV-CH04') {
    const aMm = Number(map.get('a'));
    const qDesign = Number(map.get('q'));
    if (!Number.isFinite(aMm) || !Number.isFinite(qDesign)) return null;
    return { aMm, qDesign };
  }
  if (templateId === 'INV-CH05') {
    const nElements = Number(map.get('n'));
    const dLambda = Number(map.get('d'));
    const windowType = map.get('w') as Ch05WindowChoice;
    if (!Number.isFinite(nElements) || !Number.isFinite(dLambda) || !windowType) return null;
    return { nElements, dLambda, windowType };
  }
  if (templateId === 'INV-CH07') {
    const hMm = Number(map.get('h'));
    const wMm = Number(map.get('w'));
    const lMm = Number(map.get('l'));
    const y0Ratio = Number(map.get('y'));
    if ([hMm, wMm, lMm, y0Ratio].some((x) => !Number.isFinite(x))) return null;
    return { hMm, wMm, lMm, y0Ratio };
  }
  const ptDbw = Number(map.get('pt'));
  const dishM = Number(map.get('d'));
  const modCod = map.get('m') as Ch10ModCod;
  if (!Number.isFinite(ptDbw) || !Number.isFinite(dishM) || !(modCod in CH10_MODCODS)) return null;
  return { ptDbw, dishM, modCod };
}

export function computeVerificationFingerprint(
  studentSeed: string,
  templateId: InversionTemplateId,
  mode: SubmissionMode,
  params: AnyTaskParams,
  claimedLawId: PhysicalLimitLawId | null,
  passed: boolean,
): string {
  const meta = INVERSION_TEMPLATES.find((t) => t.id === templateId)!;
  const canon = mode === 'feasible'
    ? serializeParamsCanonical(templateId, params)
    : `law=${claimedLawId ?? 'NONE'}`;
  const payload = `${studentSeed.trim().toLowerCase()}|${templateId}|${mode}|${canon}|${passed ? 'PASS' : 'FAIL'}|em-inv-v1`;
  const h = fnv1a32(payload).toString(16).toUpperCase().padStart(8, '0');
  return `${meta.shortCode}-${h.slice(0, 4)}-${h.slice(4, 8)}`;
}

// ---------------------------------------------------------------------------
// 6. Evaluator (Both Feasible Parametric Search & Infeasible Law Verification)
// ---------------------------------------------------------------------------

function resolveSafeParams(
  task: GeneratedInversionTask,
  params: AnyTaskParams,
): AnyTaskParams {
  if (!params || typeof params !== 'object') return task.defaultParams;
  if (task.templateId === 'INV-CH04') {
    const p = params as Partial<Ch04Params>;
    return typeof p.aMm === 'number' && typeof p.qDesign === 'number'
      ? (p as Ch04Params)
      : task.defaultParams;
  }
  if (task.templateId === 'INV-CH05') {
    const p = params as Partial<Ch05Params>;
    return typeof p.nElements === 'number' &&
      typeof p.dLambda === 'number' &&
      typeof p.windowType === 'string'
      ? (p as Ch05Params)
      : task.defaultParams;
  }
  if (task.templateId === 'INV-CH07') {
    const p = params as Partial<Ch07Params>;
    return typeof p.hMm === 'number' &&
      typeof p.wMm === 'number' &&
      typeof p.lMm === 'number' &&
      typeof p.y0Ratio === 'number'
      ? (p as Ch07Params)
      : task.defaultParams;
  }
  const p = params as Partial<Ch10Params>;
  return typeof p.ptDbw === 'number' &&
    typeof p.dishM === 'number' &&
    typeof p.modCod === 'string' &&
    p.modCod in CH10_MODCODS
    ? (p as Ch10Params)
    : task.defaultParams;
}

export function evaluateInversionSubmission(
  task: GeneratedInversionTask,
  mode: SubmissionMode,
  rawParams: AnyTaskParams,
  claimedLawId: PhysicalLimitLawId | null,
): InversionEvaluation {
  const params = resolveSafeParams(task, rawParams);
  const constraints: ConstraintCheckItem[] = [];
  let feasibleConstraintsPass = false;

  if (task.templateId === 'INV-CH04') {
    const spec = task.spec as Ch04Spec;
    const p = params as Ch04Params;
    const lambdaMm = (C0 / (spec.f0Mhz * 1e6)) * 1000;
    const ka = (2 * Math.PI * p.aMm) / lambdaMm;
    const qMin = chuQMin(ka);
    const fbwActual = 100 / (Math.SQRT2 * Math.max(p.qDesign, 0.1));

    const c1 = p.aMm <= spec.aMaxMm + 1e-6 && p.aMm > 0;
    const c2 = p.qDesign >= qMin - 1e-3;
    const c3 = fbwActual >= spec.fbwReqPct - 1e-3;
    const c4 = ka < 1.0;

    constraints.push(
      {
        id: 'c1',
        label: '封装外接球半径约束',
        formulaTex: 'a \\le a_{\\max}',
        actualText: `${p.aMm.toFixed(1)} mm`,
        targetText: `≤ ${spec.aMaxMm.toFixed(1)} mm`,
        passed: c1,
      },
      {
        id: 'c2',
        label: 'Chu 物理下界（无损可实现性）',
        formulaTex: 'Q \\ge Q_{\\min}(ka)',
        actualText: `Q = ${p.qDesign.toFixed(1)}（Q_min = ${qMin.toFixed(1)}）`,
        targetText: `≥ ${qMin.toFixed(1)}`,
        passed: c2,
      },
      {
        id: 'c3',
        label: 'VSWR ≤ 2 相对带宽达标',
        formulaTex: '\\mathrm{FBW} \\ge \\mathrm{FBW}_{\\mathrm{req}}',
        actualText: `${fbwActual.toFixed(2)}%`,
        targetText: `≥ ${spec.fbwReqPct.toFixed(2)}%`,
        passed: c3,
      },
      {
        id: 'c4',
        label: '电小天线范畴校核',
        formulaTex: 'ka < 1',
        actualText: `ka = ${ka.toFixed(3)}`,
        targetText: '< 1.000',
        passed: c4,
      },
    );
    feasibleConstraintsPass = c1 && c2 && c3 && c4;
  } else if (task.templateId === 'INV-CH05') {
    const spec = task.spec as Ch05Spec;
    const p = params as Ch05Params;
    const N = Math.max(4, Math.min(32, Math.round(p.nElements)));
    const w = arrayWeights(N, p.windowType as ArrayWindowType);
    const m = analyzeUlaPattern(w, p.dLambda, spec.thetaMaxDeg, 0, 1201);

    const c1 = N <= spec.nMax;
    const c2 = p.dLambda < spec.dMaxLambda - 1e-4 && !m.hasGratingLobe;
    const c3 = m.sllDb <= spec.sllMaxDb + 0.05;
    const c4 = m.hpbwDeg <= spec.hpbwMaxDeg + 0.05;

    constraints.push(
      {
        id: 'c1',
        label: '阵元规模上限',
        formulaTex: 'N \\le N_{\\max}',
        actualText: `${N} 元`,
        targetText: `≤ ${spec.nMax} 元`,
        passed: c1,
      },
      {
        id: 'c2',
        label: '最大扫描角无栅瓣边界',
        formulaTex: 'd/\\lambda < (1+|\\sin\\theta_{\\max}|)^{-1}',
        actualText: `${p.dLambda.toFixed(3)} λ`,
        targetText: `< ${spec.dMaxLambda.toFixed(3)} λ`,
        passed: c2,
      },
      {
        id: 'c3',
        label: '峰值副瓣电平抑制',
        formulaTex: '\\mathrm{SLL} \\le \\mathrm{SLL}_{\\max}',
        actualText: `${m.sllDb.toFixed(1)} dB`,
        targetText: `≤ ${spec.sllMaxDb.toFixed(1)} dB`,
        passed: c3,
      },
      {
        id: 'c4',
        label: '扫描主瓣半功率宽度',
        formulaTex: '\\mathrm{HPBW}(\\theta_{\\max}) \\le \\mathrm{HPBW}_{\\max}',
        actualText: `${m.hpbwDeg.toFixed(2)}°`,
        targetText: `≤ ${spec.hpbwMaxDeg.toFixed(1)}°`,
        passed: c4,
      },
    );
    feasibleConstraintsPass = c1 && c2 && c3 && c4;
  } else if (task.templateId === 'INV-CH07') {
    const spec = task.spec as Ch07Spec;
    const p = params as Ch07Params;
    const res = evalPatchPhysics(spec.f0Ghz, spec.epsR, p.hMm, p.wMm, p.lMm, p.y0Ratio);

    const c1 = p.hMm <= spec.hMaxMm + 1e-4 && p.hMm >= 0.2;
    const c2 = res.detuningPct <= 1.5;
    const c3 = res.s11Db <= spec.s11MaxDb + 0.05;
    const c4 = res.fbwPct >= spec.fbwReqPct - 0.02;

    constraints.push(
      {
        id: 'c1',
        label: '基片最大厚度约束',
        formulaTex: 'h \\le h_{\\max}',
        actualText: `${p.hMm.toFixed(2)} mm`,
        targetText: `≤ ${spec.hMaxMm.toFixed(2)} mm`,
        passed: c1,
      },
      {
        id: 'c2',
        label: '中心频率谐振对准',
        formulaTex: '|f_{\\mathrm{res}}-f_0|/f_0 \\le 1.5\\%',
        actualText: `${res.fResGhz.toFixed(3)} GHz（偏 ${res.detuningPct.toFixed(2)}%）`,
        targetText: `${spec.f0Ghz.toFixed(2)} GHz（±1.5%）`,
        passed: c2,
      },
      {
        id: 'c3',
        label: '凹槽馈电 50 Ω 阻抗匹配',
        formulaTex: '|S_{11}| \\le -15\\,\\mathrm{dB}',
        actualText: `${res.s11Db.toFixed(1)} dB（R_in=${res.rInOhm.toFixed(1)} Ω）`,
        targetText: `≤ ${spec.s11MaxDb} dB`,
        passed: c3,
      },
      {
        id: 'c4',
        label: '贴片腔模相对带宽',
        formulaTex: '\\mathrm{FBW} \\ge \\mathrm{FBW}_{\\mathrm{req}}',
        actualText: `${res.fbwPct.toFixed(2)}%`,
        targetText: `≥ ${spec.fbwReqPct.toFixed(2)}%`,
        passed: c4,
      },
    );
    feasibleConstraintsPass = c1 && c2 && c3 && c4;
  } else {
    const spec = task.spec as Ch10Spec;
    const p = params as Ch10Params;
    const res = evalSatLinkPhysics(spec, p);

    const c1 = p.ptDbw <= spec.maxPtDbw + 1e-4;
    const c2 = p.dishM <= spec.maxDishM + 1e-4;
    const c3 = res.dataRateMbps >= spec.minRateMbps - 0.1;
    const c4 = res.marginDb >= 0;

    constraints.push(
      {
        id: 'c1',
        label: '星上发射功放上限',
        formulaTex: 'P_{\\mathrm{t}} \\le P_{\\mathrm{t,max}}',
        actualText: `${p.ptDbw.toFixed(1)} dBW`,
        targetText: `≤ ${spec.maxPtDbw.toFixed(1)} dBW`,
        passed: c1,
      },
      {
        id: 'c2',
        label: '地面站抛物面口径上限',
        formulaTex: 'D_{\\mathrm{rx}} \\le D_{\\max}',
        actualText: `${p.dishM.toFixed(2)} m（G=${res.rxGainDb.toFixed(1)} dBi）`,
        targetText: `≤ ${spec.maxDishM.toFixed(2)} m`,
        passed: c2,
      },
      {
        id: 'c3',
        label: '有效业务吞吐速率',
        formulaTex: 'R_{\\mathrm{b}} \\ge R_{\\mathrm{b,min}}',
        actualText: `${res.dataRateMbps.toFixed(1)} Mbps（${p.modCod}）`,
        targetText: `≥ ${spec.minRateMbps} Mbps`,
        passed: c3,
      },
      {
        id: 'c4',
        label: '99.9% 降雨可用度链路余量',
        formulaTex: 'M \\ge 0\\,\\mathrm{dB}',
        actualText: `${res.marginDb >= 0 ? '+' : ''}${res.marginDb.toFixed(2)} dB（T_sys=${res.sysTempK.toFixed(0)} K）`,
        targetText: '≥ 0.00 dB',
        passed: c4,
      },
    );
    feasibleConstraintsPass = c1 && c2 && c3 && c4;
  }

  let passed = false;
  let summary = '';
  let gapNote = '';

  if (mode === 'feasible') {
    if (!task.isPhysicallyFeasible) {
      passed = false;
      summary = '当前题目存在底层物理极限冲突，任何合法参数都无法同时满足全部约束。';
      gapNote = '提示：请检验极值边界是否突破物理定理；若确认无解，请切换至「判定为物理不可行」并指明违背的物理定律。';
    } else if (feasibleConstraintsPass) {
      passed = true;
      summary = '全部工程不等式约束均已闭合，物理自洽性核验通过！';
      gapNote = '可复制下方 8 位可核验指纹或完整凭证，直接附入实验报告供教师端本地复核。';
    } else {
      passed = false;
      const failCount = constraints.filter((c) => !c.passed).length;
      summary = `尚有 ${failCount} 项约束未达标，请继续在互斥参数之间寻优折衷。`;
      gapNote = '注意观察未达标约束与物理极限的定量差距。';
    }
  } else {
    // Student claims physically infeasible
    if (task.isPhysicallyFeasible) {
      passed = false;
      summary = '误判：本题在给定边界内存在严格可行解，未违背物理极限！';
      gapNote = '请切回「提交可行设计解」，在允许的参数边界内继续权衡寻优。';
    } else if (claimedLawId === task.violatedLawId) {
      passed = true;
      summary = '物理极限判伪成功！准确识别出不可行任务及其违背的核心物理定律。';
      gapNote = task.infeasibilityReason;
    } else {
      passed = false;
      summary = '本题确实物理不可行，但所选违背物理定律不准确，请结合定量缺口重新辨识。';
      gapNote = '提示：对照本题的约束变量（电尺寸 / 扫描栅瓣 / 贴片腔模 / 雨衰链路余量）定位瓶颈定理。';
    }
  }

  const fingerprint = computeVerificationFingerprint(
    task.studentSeed,
    task.templateId,
    mode,
    params,
    claimedLawId,
    passed,
  );

  const canonPayload =
    mode === 'feasible'
      ? serializeParamsCanonical(task.templateId, params)
      : `law=${claimedLawId ?? 'NONE'}`;

  const verificationToken = `INV|${task.studentSeed}|${task.templateId}|${mode}|${canonPayload}|${fingerprint}`;

  return {
    templateId: task.templateId,
    mode,
    taskIsFeasible: task.isPhysicallyFeasible,
    expectedLawId: task.violatedLawId,
    passed,
    constraints,
    summary,
    gapNote,
    fingerprint,
    verificationToken,
  };
}

// ---------------------------------------------------------------------------
// 7. Reference Automated Solver (used in unit tests to verify every feasible seed is solvable)
// ---------------------------------------------------------------------------

export function solveFeasibleReference(task: GeneratedInversionTask): AnyTaskParams | null {
  if (!task.isPhysicallyFeasible) return null;

  if (task.templateId === 'INV-CH04') {
    const spec = task.spec as Ch04Spec;
    const qMaxForBw = 100 / (Math.SQRT2 * spec.fbwReqPct);
    const qDesign = roundTo(0.5 * (spec.qMinAtMaxA + qMaxForBw), 1);
    return { aMm: spec.aMaxMm, qDesign };
  }

  if (task.templateId === 'INV-CH05') {
    const spec = task.spec as Ch05Spec;
    const dClean = roundTo(
      Math.max(0.42, Math.min(spec.dMaxLambda - 0.02, spec.dMaxLambda * (1 - 1.35 / spec.nMax))),
      3,
    );
    const spacings = [dClean, 0.5, roundTo(Math.max(0.42, spec.dMaxLambda - 0.04), 3)].filter(
      (d) => d < spec.dMaxLambda - 0.002,
    );
    const windows: Ch05WindowChoice[] = ['uniform', 'cosine', 'cheb25', 'cheb30', 'cheb35'];
    for (const dLambda of spacings) {
      for (const win of windows) {
        const candidate: Ch05Params = { nElements: spec.nMax, dLambda, windowType: win };
        const ev = evaluateInversionSubmission(task, 'feasible', candidate, null);
        if (ev.passed) return candidate;
      }
    }
    return null;
  }

  if (task.templateId === 'INV-CH07') {
    const spec = task.spec as Ch07Spec;
    const hMm = spec.hMaxMm;
    const wMm = roundTo(spec.refWMm * 1.05, 2);
    // Recompute exact resonant length at (hMm, wMm)
    const lambda0Mm = (C0 / (spec.f0Ghz * 1e9)) * 1000;
    const epsEff = 0.5 * (spec.epsR + 1) + 0.5 * (spec.epsR - 1) / Math.sqrt(1 + (12 * hMm) / wMm);
    const wh = wMm / hMm;
    const dL = 0.412 * hMm * ((epsEff + 0.3) * (wh + 0.264)) / ((epsEff - 0.258) * (wh + 0.8));
    const lMm = roundTo(lambda0Mm / (2 * Math.sqrt(epsEff)) - 2 * dL, 2);
    // Compute exact inset feed ratio y0/L so R_in = 50 Ohm
    const probe = evalPatchPhysics(spec.f0Ghz, spec.epsR, hMm, wMm, lMm, 0);
    const ratio = probe.rEdgeOhm > 50 ? Math.acos(Math.sqrt(50 / probe.rEdgeOhm)) / Math.PI : 0;
    const y0Ratio = roundTo(Math.min(0.45, Math.max(0, ratio)), 3);
    return { hMm, wMm, lMm, y0Ratio };
  }

  const spec = task.spec as Ch10Spec;
  const modList: Ch10ModCod[] = ['QPSK-1/2', '8PSK-2/3', '16APSK-3/4'];
  for (const modCod of modList) {
    const candidate: Ch10Params = { ptDbw: spec.maxPtDbw, dishM: spec.maxDishM, modCod };
    const ev = evaluateInversionSubmission(task, 'feasible', candidate, null);
    if (ev.passed) return candidate;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 8. Teacher-Side Local Deterministic Verifier (Zero Backend Required)
// ---------------------------------------------------------------------------

export interface TeacherVerificationResult {
  valid: boolean;
  reason: string;
  studentSeed?: string;
  templateId?: InversionTemplateId;
  mode?: SubmissionMode;
  taskIsFeasible?: boolean;
  fingerprintMatch?: boolean;
  physicsPassed?: boolean;
  expectedFingerprint?: string;
  constraints?: ConstraintCheckItem[];
}

export function verifyInversionToken(rawToken: string): TeacherVerificationResult {
  const trimmed = rawToken.trim();
  const parts = trimmed.split('|');
  if (parts.length !== 6 || parts[0] !== 'INV') {
    return {
      valid: false,
      reason: '凭证格式无效：需以 INV|学号|模板ID|模式|参数或定律|8位指纹 构成（共 6 段）。',
    };
  }

  const [, studentSeed, rawTemplateId, rawMode, payload, submittedFp] = parts;
  const validTemplates: InversionTemplateId[] = ['INV-CH04', 'INV-CH05', 'INV-CH07', 'INV-CH10'];
  if (!validTemplates.includes(rawTemplateId as InversionTemplateId)) {
    return { valid: false, reason: `未知考核模板 ID：${rawTemplateId}` };
  }
  const templateId = rawTemplateId as InversionTemplateId;
  if (rawMode !== 'feasible' && rawMode !== 'infeasible') {
    return { valid: false, reason: `未知提交模式：${rawMode}` };
  }
  const mode: SubmissionMode = rawMode;

  const task = generateInversionTask(studentSeed, templateId);
  let params: AnyTaskParams = task.defaultParams;
  let claimedLaw: PhysicalLimitLawId | null = null;

  if (mode === 'feasible') {
    const parsed = parseParamsCanonical(templateId, payload);
    if (!parsed) {
      return { valid: false, reason: `参数段解析失败：${payload}` };
    }
    params = parsed;
  } else {
    const m = /^law=([A-Z_]+)$/.exec(payload);
    if (!m) {
      return { valid: false, reason: `不可行判伪段解析失败：${payload}` };
    }
    claimedLaw = m[1] as PhysicalLimitLawId;
  }

  const evaluation = evaluateInversionSubmission(task, mode, params, claimedLaw);
  const expectedFp = computeVerificationFingerprint(
    task.studentSeed,
    templateId,
    mode,
    params,
    claimedLaw,
    true,
  );
  const fpMatch = submittedFp.trim().toUpperCase() === expectedFp;

  if (!fpMatch) {
    return {
      valid: false,
      reason: `指纹校验失败（检测到参数或学号被篡改）：提交指纹 ${submittedFp} 与理论通过指纹 ${expectedFp} 不一致。`,
      studentSeed: task.studentSeed,
      templateId,
      mode,
      taskIsFeasible: task.isPhysicallyFeasible,
      fingerprintMatch: false,
      physicsPassed: evaluation.passed,
      expectedFingerprint: expectedFp,
      constraints: evaluation.constraints,
    };
  }

  if (!evaluation.passed) {
    return {
      valid: false,
      reason: `物理约束复算未通过：${evaluation.summary}`,
      studentSeed: task.studentSeed,
      templateId,
      mode,
      taskIsFeasible: task.isPhysicallyFeasible,
      fingerprintMatch: true,
      physicsPassed: false,
      expectedFingerprint: expectedFp,
      constraints: evaluation.constraints,
    };
  }

  return {
    valid: true,
    reason:
      mode === 'feasible'
        ? `核验通过！学号 ${task.studentSeed} 在 ${templateId} 中提交的参数完全满足全部物理与工程不等式约束，且指纹无篡改。`
        : `核验通过！学号 ${task.studentSeed} 准确识破了 ${templateId} 的物理不可行陷阱（${claimedLaw}），指纹无篡改。`,
    studentSeed: task.studentSeed,
    templateId,
    mode,
    taskIsFeasible: task.isPhysicallyFeasible,
    fingerprintMatch: true,
    physicsPassed: true,
    expectedFingerprint: expectedFp,
    constraints: evaluation.constraints,
  };
}

// ---------------------------------------------------------------------------
// 9. LocalStorage Persistence for Passed Inversion Assessments
// ---------------------------------------------------------------------------

export const INVERSION_STORAGE_KEY = 'em_book_inversion_v1';

export interface SavedInversionRecord {
  templateId: InversionTemplateId;
  studentSeed: string;
  mode: SubmissionMode;
  fingerprint: string;
  verificationToken: string;
  passedAt: string;
}

export function loadSavedInversionRecords(): Record<string, SavedInversionRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(INVERSION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveInversionRecord(record: SavedInversionRecord): Record<string, SavedInversionRecord> {
  const existing = loadSavedInversionRecords();
  const next = { ...existing, [record.templateId]: record };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(INVERSION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}
