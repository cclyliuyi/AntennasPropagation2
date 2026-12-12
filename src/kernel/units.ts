import { C0, EPS0, MU0, NEPER_TO_DB } from './constants.ts';

export type ElectricalRegime = 'lumped' | 'transition' | 'resonant' | 'large';

export interface ItuBandInfo {
  code: string;
  nameZh: string;
  fMin: number;
  fMax: number;
  services: string;
}

export interface IeeeBandInfo {
  code: string;
  fMin: number;
  fMax: number;
}

export interface PhysicalRefObject {
  id: string;
  name: string;
  lengthM: number;
  category: string;
  note: string;
}

export const ITU_BANDS: ItuBandInfo[] = [
  { code: 'VLF', nameZh: '甚低频', fMin: 3e3, fMax: 30e3, services: '对潜通信、授时' },
  { code: 'LF', nameZh: '低频（长波）', fMin: 30e3, fMax: 300e3, services: '长波导航、授时' },
  { code: 'MF', nameZh: '中频（中波）', fMin: 300e3, fMax: 3e6, services: 'AM 调幅广播' },
  { code: 'HF', nameZh: '高频（短波）', fMin: 3e6, fMax: 30e6, services: '短波天波、NFC (13.56 MHz)' },
  { code: 'VHF', nameZh: '甚高频', fMin: 30e6, fMax: 300e6, services: 'FM 广播、对讲机、电视' },
  { code: 'UHF', nameZh: '特高频', fMin: 300e6, fMax: 3e9, services: '蜂窝移动、Wi-Fi、蓝牙、GNSS' },
  { code: 'SHF', nameZh: '超高频（厘米波）', fMin: 3e9, fMax: 30e9, services: '雷达、卫星、5G 中频/毫米波低段' },
  { code: 'EHF', nameZh: '极高频（毫米波）', fMin: 30e9, fMax: 300e9, services: '车载雷达 (77 GHz)、高速回传' },
  { code: 'THF', nameZh: '太赫兹', fMin: 300e9, fMax: 3e12, services: '6G 候选、分子成像' },
];

export const IEEE_BANDS: IeeeBandInfo[] = [
  { code: 'L', fMin: 1e9, fMax: 2e9 },
  { code: 'S', fMin: 2e9, fMax: 4e9 },
  { code: 'C', fMin: 4e9, fMax: 8e9 },
  { code: 'X', fMin: 8e9, fMax: 12e9 },
  { code: 'Ku', fMin: 12e9, fMax: 18e9 },
  { code: 'K', fMin: 18e9, fMax: 27e9 },
  { code: 'Ka', fMin: 27e9, fMax: 40e9 },
  { code: 'V', fMin: 40e9, fMax: 75e9 },
  { code: 'W', fMin: 75e9, fMax: 110e9 },
];

export const PHYSICAL_REFS: PhysicalRefObject[] = [
  { id: 'hair', name: '头发丝直径', lengthM: 0.0001, category: 'micro', note: '0.1 mm' },
  { id: 'grain', name: '一粒大米', lengthM: 0.005, category: 'small', note: '5 mm' },
  { id: 'coin', name: '1 元硬币直径', lengthM: 0.025, category: 'small', note: '2.5 cm' },
  { id: 'card', name: '名片宽度', lengthM: 0.075, category: 'hand', note: '7.5 cm' },
  { id: 'phone', name: '一部智能手机', lengthM: 0.145, category: 'hand', note: '14.5 cm' },
  { id: 'human', name: '成年人身高', lengthM: 1.7, category: 'human', note: '1.7 m' },
  { id: 'car', name: '家用轿车', lengthM: 4.5, category: 'human', note: '4.5 m' },
  { id: 'tower', name: '中波广播铁塔', lengthM: 75, category: 'building', note: '75 m' },
  { id: 'pitch', name: '标准足球场', lengthM: 105, category: 'building', note: '105 m' },
  { id: 'everest', name: '珠穆朗玛峰', lengthM: 8849, category: 'geo', note: '8.85 km' },
  { id: 'earth', name: '地球半径', lengthM: 6_371_000, category: 'geo', note: '6371 km' },
];

export const MEDIUM_PRESETS = [
  { id: 'air', name: '空气 / 真空', epsR: 1.0, note: 'εr = 1.0' },
  { id: 'ptfe', name: 'PTFE (特氟龙)', epsR: 2.1, note: 'εr = 2.1' },
  { id: 'fr4', name: 'FR-4 电路板', epsR: 4.4, note: 'εr = 4.4' },
  { id: 'alumina', name: '氧化铝陶瓷', epsR: 9.8, note: 'εr = 9.8' },
  { id: 'water', name: '纯水（低频值）', epsR: 80.0, note: 'εr = 80（低频静态值）' },
];

export function wavelength(freqHz: number, epsR = 1): number {
  return C0 / (freqHz * Math.sqrt(epsR));
}

export function frequencyFromWavelength(lambdaM: number, epsR = 1): number {
  return C0 / (lambdaM * Math.sqrt(epsR));
}

export function electricalSize(lengthM: number, freqHz: number, epsR = 1): number {
  const lam = wavelength(freqHz, epsR);
  return lengthM / lam;
}

export function phaseSpanDeg(lengthM: number, freqHz: number, epsR = 1): number {
  return 360 * electricalSize(lengthM, freqHz, epsR);
}

export function classifyRegime(ellOverLambda: number): ElectricalRegime {
  if (ellOverLambda < 0.1) return 'lumped';
  if (ellOverLambda < 0.25) return 'transition';
  if (ellOverLambda <= 1.0) return 'resonant';
  return 'large';
}

export function regimeLabelZh(regime: ElectricalRegime): string {
  switch (regime) {
    case 'lumped':
      return '集总区（电路近似）';
    case 'transition':
      return '过渡区';
    case 'resonant':
      return '谐振尺度（天线最佳）';
    case 'large':
      return '电大尺寸（口径/阵列）';
  }
}

export function getItuBand(freqHz: number): ItuBandInfo {
  for (const b of ITU_BANDS) {
    if (freqHz >= b.fMin && freqHz < b.fMax) return b;
  }
  if (freqHz < ITU_BANDS[0].fMin) {
    return { code: 'ELF/SLF/ULF', nameZh: '极低频', fMin: 1, fMax: 3e3, services: '极深水下通信、电力电网' };
  }
  return ITU_BANDS[ITU_BANDS.length - 1];
}

export function getIeeeBand(freqHz: number): IeeeBandInfo | null {
  for (const b of IEEE_BANDS) {
    if (freqHz >= b.fMin && freqHz < b.fMax) return b;
  }
  return null;
}

export function nearestPhysicalRef(lengthM: number): { obj: PhysicalRefObject; ratio: number } {
  let best = PHYSICAL_REFS[0];
  let bestDist = Infinity;
  const logL = Math.log10(Math.max(lengthM, 1e-12));
  for (const obj of PHYSICAL_REFS) {
    const d = Math.abs(logL - Math.log10(obj.lengthM));
    if (d < bestDist) {
      bestDist = d;
      best = obj;
    }
  }
  return { obj: best, ratio: lengthM / best.lengthM };
}

export interface SkinDepthResult {
  deltaM: number; // Good-conductor formula 1/sqrt(pi*f*mu*sigma) when goodConductor, else 1/alpha
  deltaGoodConductorM: number;
  alphaGeneralNpPerM: number;
  lossTangent: number; // sigma / (omega * eps)
  goodConductor: boolean; // sigma / (omega * eps) > 10
  attenuationDbPerM: number;
  attenuationDb?: number;
}

/**
 * Skin depth & attenuation in a conductive medium.
 * Per Ch01 Spec §9.2:
 * - Good conductor criterion: sigma / (omega * eps) > 10
 * - When goodConductor=true: delta = 1 / sqrt(pi * f * mu * sigma)
 * - When goodConductor=false: use exact general attenuation constant alpha
 */
export function skinDepth(
  freqHz: number,
  sigmaSPerM: number,
  muR = 1,
  epsR = 80,
  depthM?: number
): SkinDepthResult {
  const omega = 2 * Math.PI * freqHz;
  const mu = MU0 * muR;
  const eps = EPS0 * epsR;
  const lossTangent = sigmaSPerM / (omega * eps);
  const goodConductor = lossTangent > 10;

  const deltaGoodConductorM = 1 / Math.sqrt(Math.PI * freqHz * mu * sigmaSPerM);
  const alphaGeneralNpPerM =
    omega * Math.sqrt((mu * eps) / 2 * (Math.sqrt(1 + lossTangent * lossTangent) - 1));
  const deltaM = goodConductor ? deltaGoodConductorM : 1 / alphaGeneralNpPerM;
  const attenuationDbPerM = NEPER_TO_DB / deltaM;
  const attenuationDb = depthM !== undefined ? attenuationDbPerM * depthM : undefined;

  return {
    deltaM,
    deltaGoodConductorM,
    alphaGeneralNpPerM,
    lossTangent,
    goodConductor,
    attenuationDbPerM,
    attenuationDb,
  };
}

export function fsplDb(distanceM: number, freqHz: number): number {
  const lam = wavelength(freqHz, 1);
  return 20 * Math.log10((4 * Math.PI * distanceM) / lam);
}

export interface LinkBudgetInput {
  ptDbm: number;
  txFeedLossDb: number;
  txGainDbi: number;
  rxGainDbi: number;
  rxFeedLossDb: number;
  freqHz: number;
  distanceM: number;
  sensitivityDbm?: number;
}

export interface LinkBudgetResult {
  lambdaM: number;
  nearFieldBoundaryM: number; // lambda / (2*pi)
  isNearField: boolean;
  fsplDb: number;
  prDbm: number;
  marginDb: number;
  steps: Array<{
    id: string;
    label: string;
    deltaDb: number;
    levelDbm: number;
    kind: 'start' | 'gain' | 'loss' | 'result';
    chapterRef?: string;
  }>;
}

export function computeLinkBudget(input: LinkBudgetInput): LinkBudgetResult {
  const lam = wavelength(input.freqHz, 1);
  const nearFieldBoundaryM = lam / (2 * Math.PI);
  const isNearField = input.distanceM < nearFieldBoundaryM;
  const fspl = fsplDb(input.distanceM, input.freqHz);
  const sens = input.sensitivityDbm ?? -90;

  let cur = input.ptDbm;
  const steps: LinkBudgetResult['steps'] = [
    { id: 'tx', label: '发射机输出', deltaDb: input.ptDbm, levelDbm: cur, kind: 'start', chapterRef: '1.6' },
  ];

  cur -= input.txFeedLossDb;
  steps.push({ id: 'tx_feed', label: '发射馈线', deltaDb: -input.txFeedLossDb, levelDbm: cur, kind: 'loss', chapterRef: '3.4' });

  cur += input.txGainDbi;
  steps.push({ id: 'tx_ant', label: '发射天线增益', deltaDb: input.txGainDbi, levelDbm: cur, kind: 'gain', chapterRef: '第 3–8 章' });

  cur -= fspl;
  steps.push({ id: 'space', label: '自由空间损耗', deltaDb: -fspl, levelDbm: cur, kind: 'loss', chapterRef: '第 9–12 章' });

  cur += input.rxGainDbi;
  steps.push({ id: 'rx_ant', label: '接收天线增益', deltaDb: input.rxGainDbi, levelDbm: cur, kind: 'gain', chapterRef: '第 3–8 章' });

  cur -= input.rxFeedLossDb;
  steps.push({ id: 'rx_feed', label: '接收馈线', deltaDb: -input.rxFeedLossDb, levelDbm: cur, kind: 'loss', chapterRef: '3.4' });

  steps.push({ id: 'rx', label: '抵达接收机', deltaDb: cur, levelDbm: cur, kind: 'result', chapterRef: '3.6' });

  return {
    lambdaM: lam,
    nearFieldBoundaryM,
    isNearField,
    fsplDb: fspl,
    prDbm: cur,
    marginDb: cur - sens,
    steps,
  };
}

/**
 * SBSP main-lobe spot diameter: 2.44 * lambda * R / D (First-null Airy spot diameter)
 */
export function sbspSpotDiameterM(freqHz: number, distanceM: number, apertureDiameterM: number): number {
  const lam = wavelength(freqHz, 1);
  return (2.44 * lam * distanceM) / apertureDiameterM;
}

export function formatLength(meters: number, sigDigits = 4): string {
  if (!Number.isFinite(meters)) return '—';
  const abs = Math.abs(meters);
  if (abs >= 1e3) return `${(meters / 1e3).toPrecision(sigDigits).replace(/\.?0+$/, '')} km`;
  if (abs >= 1) return `${meters.toPrecision(sigDigits).replace(/\.?0+$/, '')} m`;
  if (abs >= 1e-2) return `${(meters * 1e2).toPrecision(sigDigits).replace(/\.?0+$/, '')} cm`;
  if (abs >= 1e-3) return `${(meters * 1e3).toPrecision(sigDigits).replace(/\.?0+$/, '')} mm`;
  return `${(meters * 1e6).toPrecision(sigDigits).replace(/\.?0+$/, '')} μm`;
}

export function formatFreq(hz: number): string {
  if (!Number.isFinite(hz)) return '—';
  if (hz >= 1e12) return `${+(hz / 1e12).toPrecision(4)} THz`;
  if (hz >= 1e9) return `${+(hz / 1e9).toPrecision(4)} GHz`;
  if (hz >= 1e6) return `${+(hz / 1e6).toPrecision(4)} MHz`;
  if (hz >= 1e3) return `${+(hz / 1e3).toPrecision(4)} kHz`;
  return `${+hz.toPrecision(4)} Hz`;
}
