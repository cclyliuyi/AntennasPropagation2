import { CH10_WORKSHOP_CASES, type Ch10WorkshopCase } from '../../data/ch10Data';
import {
  C_LIGHT_M_S,
  evalSatLinkInstant,
  fsplSatDb,
  marginAtExceedance,
  slantGasEquivalent,
  slantRangeKm,
  specificGas,
  specificRain,
  standardAtmosphere,
  terminalGain,
  type AvailabilityLinkSpec,
  type PassRainMode,
  type SatLinkParams,
  visiblePassDurationS,
  type TerminalType,
} from '../../kernel/propAtmo';

export type CaseId = Ch10WorkshopCase['id'];
export interface LinkDesign extends AvailabilityLinkSpec {
  pol: 'H' | 'V' | 'C';
  rhoGm3: number;
  pathKm: number;
  targetAvailPct: number;
  tMediumK: number;
  proposedMarginDb: number;
  dishM: number;
  eirpDbw: number;
  bwMhz: number;
  cnThresholdDb: number;
  hKm: number;
  maxElDeg: number;
  terminalType: TerminalType;
  g0Dbi: number;
  gasMode: 'manual' | 'p676';
  rainMode: PassRainMode;
  rainDb: number;
  climateSource: string;
  mitigationNote: string;
  mitigationMode: 'power_only' | 'acm_div';
  userGasInput: string;
  useNaiveRain: boolean;
  includeNoise: boolean;
  leoZenithOnly: boolean;
}
export const designKey = 'em_ch10_design_v1';
export const ids: CaseId[] = ['W2', 'W1', 'W3'];
export const titles = { W1: '低轨终端', W2: '静止站', W3: '地面回传' };
export const defaults = Object.fromEntries(
  CH10_WORKSHOP_CASES.map((c) => [
    c.id,
    {
      fGhz: c.fGhz,
      pol: c.pol,
      elDeg: c.elDeg,
      latDeg: c.latDeg,
      hsKm: c.hsKm,
      h0Km: c.h0Km,
      r001: c.r001,
      tClearK: c.tClearK,
      tMediumK: 275,
      direction: c.direction,
      targetAvailPct: c.targetAvailPct,
      climateSource: c.climateSource,
      mitigationNote: c.defaultMitigation,
      mitigationMode: 'acm_div',
      rhoGm3: 7.5,
      pathKm: 3,
      proposedMarginDb: c.isLeo ? 6.8 : 10,
      dishM: 0.9,
      eirpDbw: c.isLeo ? 36 : 54,
      bwMhz: 240,
      cnThresholdDb: 8,
      hKm: c.orbitHKm,
      maxElDeg: 90,
      g0Dbi: 33,
      terminalType: c.isLeo ? 'flat_array' : 'tracking_dish',
      gasMode: c.isLeo ? 'manual' : 'p676',
      rainMode: 'none',
      rainDb: 3,
      userGasInput: '',
      useNaiveRain: false,
      includeNoise: true,
      leoZenithOnly: false,
    } satisfies LinkDesign,
  ]),
) as Record<CaseId, LinkDesign>;

type Cases = Record<CaseId, LinkDesign>;
export interface DesignBook {
  active: CaseId;
  sat: 'W1' | 'W2';
  draft: Cases;
  saved: Partial<Cases>;
  previous: Partial<Cases>;
}

const intervals: Partial<Record<keyof LinkDesign, [number, number]>> = {
  fGhz: [4, 80],
  elDeg: [5, 90],
  rhoGm3: [0, 30],
  hsKm: [0, 5],
  pathKm: [0.5, 50],
  latDeg: [-70, 70],
  h0Km: [1, 6],
  r001: [5, 150],
  targetAvailPct: [95, 99.999],
  tClearK: [50, 400],
  tMediumK: [240, 310],
  proposedMarginDb: [0, 5000],
  dishM: [0.3, 6],
  eirpDbw: [15, 85],
  bwMhz: [1, 500],
  cnThresholdDb: [-5, 30],
  maxElDeg: [10, 90],
  g0Dbi: [15, 55],
  rainDb: [0, 40],
};
const enums: Partial<Record<keyof LinkDesign, string[]>> = {
  pol: ['H', 'V', 'C'],
  direction: ['downlink', 'uplink'],
  terminalType: ['flat_array', 'tracking_dish'],
  gasMode: ['manual', 'p676'],
  rainMode: ['none', 'fixed', 'p618'],
  mitigationMode: ['acm_div', 'power_only'],
};
export function validLink(id: CaseId, d: unknown): d is LinkDesign {
  if (!d || typeof d !== 'object') return false;
  const link = d as LinkDesign;
  if (
    id === 'W1'
      ? ![550, 1200].includes(link.hKm) || link.elDeg >= link.maxElDeg
      : link.hKm !== defaults[id].hKm
  )
    return false;
  return (Object.keys(defaults[id]) as (keyof LinkDesign)[]).every((key) => {
    const v = link[key],
      int = intervals[key],
      allowed = enums[key];
    if (int) return typeof v === 'number' && Number.isFinite(v) && v >= int[0] && v <= int[1];
    if (allowed) return typeof v === 'string' && allowed.includes(v);
    return typeof v === typeof defaults[id][key] && (typeof v !== 'string' || v.length <= 5000);
  });
}

export function decodeBook(raw?: string | null): DesignBook {
  const book: DesignBook = { active: 'W2', sat: 'W2', draft: { ...defaults }, saved: {}, previous: {} };
  try {
    const parsed = JSON.parse(raw || '{}');
    if (ids.includes(parsed.active)) book.active = parsed.active;
    book.sat = book.active === 'W3' ? (parsed.sat === 'W1' ? 'W1' : 'W2') : book.active;
    for (const key of ['draft', 'saved', 'previous'] as const) {
      for (const id of ids) {
        const link = parsed[key]?.[id];
        if (validLink(id, link)) book[key][id] = link;
      }
    }
  } catch {
    /* Ignore malformed storage without affecting other chapters. */
  }
  return book;
}
export function updateLink(book: DesignBook, id: CaseId, changes: Partial<LinkDesign>) {
  const next = { ...book.draft[id], ...changes };
  if (id === 'W1' && changes.elDeg !== undefined) {
    next.elDeg = Math.min(85, next.elDeg);
    next.maxElDeg = Math.max(next.maxElDeg, next.elDeg + 5);
  }
  if (
    id === 'W1' &&
    changes.gasMode === undefined &&
    (next.hsKm !== book.draft[id].hsKm ||
      next.rhoGm3 !== book.draft[id].rhoGm3 ||
      next.fGhz !== book.draft[id].fGhz)
  ) {
    next.gasMode = 'p676';
  }
  if (!validLink(id, next)) return book;
  return { ...book, active: id, sat: id === 'W3' ? book.sat : id, draft: { ...book.draft, [id]: next } };
}
export function adoptLink(book: DesignBook, id: CaseId): DesignBook {
  return {
    ...book,
    saved: { ...book.saved, [id]: book.draft[id] },
    previous: { ...book.previous, [id]: book.saved[id] },
  };
}

export function gasLoss(d: LinkDesign) {
  if (d.hKm > 0 && d.gasMode === 'manual') return 0.1 / Math.sin((d.elDeg * Math.PI) / 180);
  const atm = standardAtmosphere(d.hsKm, d.rhoGm3);
  return d.hKm === 0
    ? specificGas(d.fGhz, atm.pHpa, atm.tK, atm.rhoGm3).total * d.pathKm
    : slantGasEquivalent(d.fGhz, d.elDeg, atm.pHpa, atm.tK, atm.rhoGm3).totalDb;
}

// Horizontal W3 stress test, deliberately separate from the Earth-space P.618 model.
export function groundBudget(d: LinkDesign) {
  const gamma = specificRain(d.fGhz, d.r001, d.pol, 0);
  const rainDb = gamma * d.pathKm;
  return {
    gamma,
    rainDb,
    gasDb: gasLoss(d),
    fsplDb: fsplSatDb(d.fGhz, d.pathKm),
    r1: Math.sqrt(((C_LIGHT_M_S / (d.fGhz * 1e9)) * d.pathKm * 1000) / 4),
    maximumHopKm: d.proposedMarginDb / gamma,
  };
}
// 工作仰角边界已有采样点，余量的过零时刻沿用过境模型的线性插值。
export function longestReception(frames: ReadonlyArray<{tS: number; inService: boolean; marginDb: number}>) {
  let run = 0;
  let longest = 0;
  for (let i = 1; i < frames.length; i++) {
    const left = frames[i-1], right = frames[i];
    const a = left.marginDb, b = right.marginDb;
    if (!left.inService || !right.inService || (a < 0 && b < 0)) {
      run = 0;
      continue;
    }
    const dt = right.tS - left.tS;
    if (a < 0) run = dt * b / (b - a);
    else run += b < 0 ? dt * a / (a - b) : dt;
    longest = Math.max(longest, run);
    if (b < 0) run = 0;
  }
  return longest;
}

export function passInputs(d: LinkDesign): SatLinkParams {
  return {
    freqGhz: d.fGhz,
    terminalType: d.terminalType,
    g0Dbi: d.g0Dbi,
    scanExpN: 1.2,
    eirpDbw: d.eirpDbw,
    tClearK: d.tClearK,
    tMediumK: d.tMediumK,
    bwMhz: d.bwMhz,
    gasMode: d.gasMode,
    zenithGasDb: 0.1,
    rhoGm3: d.rhoGm3,
    hsKm: d.hsKm,
    rainMode: d.rainMode,
    fixedRainDb: d.rainDb,
    rainR001: d.r001,
    rainP: 100 - d.targetAvailPct,
    rainLatDeg: d.latDeg,
    rainH0Km: d.h0Km,
    rainPol: d.pol,
    cnThresholdDb: d.cnThresholdDb,
  };
}

/** Fixed W1 challenge, independent of the student's shared draft. */
export function lowOrbitTrial(elDeg: number) {
  const link = { ...defaults.W1, elDeg };
  const current = downlink(link, 'fixed');
  const lower = downlink({ ...link, elDeg: elDeg - 0.1 }, 'fixed');
  return {
    ...current,
    minimumStep: current.marginDb >= 0 && lower.marginDb < 0,
    durS: visiblePassDurationS(link.hKm, link.maxElDeg, elDeg),
  };
}

export function downlink(d: LinkDesign, mode = d.rainMode) {
  const { fGhz, elDeg, hKm, bwMhz, eirpDbw, cnThresholdDb, tClearK, tMediumK } = d;
  const rangeKm = slantRangeKm(hKm, elDeg);
  const gasDb = gasLoss(d);
  const rainDb =
    mode === 'none' ? 0 : mode === 'fixed' ? d.rainDb : marginAtExceedance(d, 100 - d.targetAvailPct).apDb;
  const dishGain = 10 * Math.log10(0.6 * ((Math.PI * d.dishM * fGhz * 1e9) / C_LIGHT_M_S) ** 2);
  const rxGainDbi = hKm > 10000 ? dishGain : terminalGain(d.terminalType, elDeg, d.g0Dbi).gainDbi;
  const result = evalSatLinkInstant({
    eirpDbw,
    freqGhz: fGhz,
    rangeKm,
    elDeg,
    gasDb,
    rainDb,
    rxGainDbi,
    tClearK,
    tMediumK,
    bwMhz,
    cnThresholdDb,
  });
  return {
    ...result,
    eirpUsed: eirpDbw,
    gasDb,
    rainDb,
    elDeg,
    rangeKm,
    rxGainDbi,
    carrierDbw: eirpDbw + rxGainDbi - result.fsplDb - gasDb - rainDb,
  };
}
