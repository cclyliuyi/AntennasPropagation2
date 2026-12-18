import { observe, street } from './road.ts';
import {
  DEFAULT_CUSTOM_POINTS,
  evaluateProfile,
  type TerrainPresetId,
  type DiffractionModelId,
  type TerrainControlPoint,
} from '../../kernel/propGround/profile.ts';
import { GROUND_PRESETS, type GroundPresetId } from '../../kernel/propGround/groundrefl.ts';
import { evaluateGroundWave } from '../../kernel/propGround/groundwave.ts';

export interface RoadDesign {
  freqMhz: number;
  ht: number;
  hr: number;
  dM: number;
  groundId: GroundPresetId;
  pol: 'v' | 'h';
  sigmaHM: number;
  sphericalCorrection: boolean;
  reflection: boolean;
  epsR?: number;
  sigma?: number;
  suburban?: boolean;
}

export interface RelayDesign {
  freqGhz: number;
  dKm: number;
  h1: number;
  h2: number;
  ke: number;
  criterionFrac: number;
  preset: TerrainPresetId;
  customPts: TerrainControlPoint[];
  diffractionModel: DiffractionModelId;
}

export interface BroadcastDesign {
  freqMhz: number;
  dKm: number;
  pKw: number;
  thresholdMv: number;
  groundId: GroundPresetId;
  pol: 'v' | 'h';
}

export type Routes = { W1: RelayDesign; W2: RoadDesign; W3: BroadcastDesign };
export type Route = keyof Routes;
export type Designs = {
  draft: Routes;
  saved: Partial<Routes>;
  previous: Partial<Routes>;
  route: Route;
};

export const defaults: Routes = {
  W1: {
    freqGhz: 6,
    dKm: 40,
    h1: 45,
    h2: 45,
    ke: 4 / 3,
    criterionFrac: 0.6,
    preset: 'hill_mid_20m',
    customPts: DEFAULT_CUSTOM_POINTS,
    diffractionModel: 'single',
  },
  W2: street,
  W3: { freqMhz: 1, dKm: 50, pKw: 10, thresholdMv: 0.5, groundId: 'average', pol: 'v' },
};

// Recreate the same ridge, antennas and weather for all three tower bids.
export function valleyTrial(height: 57 | 67 | 67.5): RelayDesign {
  return { ...defaults.W1, h1: height, h2: height };
}

// Only the trial is replaced when comparing a fixed 15 m of extra mast.
export function ridgeTrial(taller: 'neither' | 'left' | 'right'): RelayDesign {
  return { ...defaults.W1, preset: 'ridge_12km_35m',
    h1: taller === 'left' ? 72 : 57, h2: taller === 'right' ? 72 : 57 };
}

export const exercises: Routes = {
  W1: { ...defaults.W1, preset: 'ridge_12km_35m', h1: 74, h2: 28 },
  W2: { ...defaults.W2, freqMhz: 900, dM: 10000, ht: 30, pol: 'v', suburban: true },
  W3: defaults.W3,
};

export const terrainNames: Record<TerrainPresetId, string> = {
  hill_mid_20m: '中点 20 m 山包',
  flat: '平地',
  ridge_12km_35m: '30% 处 35 m 山脊',
  double_ridge: '双山脊',
  city_skyline: '城市屋顶群',
  custom: '自定义地形',
};
export const modelNames = { single: '单刃积分', bullington: 'Bullington 等效单刃', deygout: 'Deygout 多刃' };
export const designKey = 'em_ch09_design_v1';

function within(n: unknown, min: number, max: number) {
  return typeof n === 'number' && Number.isFinite(n) && n >= min - 1e-9 && n <= max + 1e-9;
}
export function isRoute(route: unknown): route is Route {
  return route === 'W1' || route === 'W2' || route === 'W3';
}

export function validDesign<T extends Route>(route: T, value: unknown): value is Routes[T] {
  if (!value || typeof value !== 'object') return false;
  if (route === 'W1') {
    const d = value as RelayDesign;
    return (
      Object.hasOwn(terrainNames, d.preset) &&
      Object.hasOwn(modelNames, d.diffractionModel) &&
      within(d.freqGhz, 0.1, 30) &&
      within(d.dKm, 2, 80) &&
      within(d.ke, 0.1, 20) &&
      within(d.h1, 0, 150) &&
      within(d.h2, 0, 150) &&
      within(d.criterionFrac, 0, 1) &&
      Array.isArray(d.customPts) &&
      d.customPts.length === DEFAULT_CUSTOM_POINTS.length &&
      d.customPts.every((p, i) => p?.xFrac === DEFAULT_CUSTOM_POINTS[i].xFrac && within(p.hM, 0, 70))
    );
  }
  const d = value as RoadDesign | BroadcastDesign;
  if (!Object.hasOwn(GROUND_PRESETS, d.groundId) || !['v', 'h'].includes(d.pol)) return false;
  if (route === 'W2') {
    const r = d as RoadDesign;
    return (
      within(r.freqMhz, 100, 6000) &&
      within(r.dM, 10, 30000) &&
      within(r.ht, 2, 100) &&
      within(r.hr, 0.5, 20) &&
      within(r.sigmaHM, 0, 1) &&
      typeof r.sphericalCorrection === 'boolean' &&
      typeof r.reflection === 'boolean' &&
      (r.epsR === undefined || within(r.epsR, 1, 1000)) &&
      (r.suburban === undefined || typeof r.suburban === 'boolean') &&
      (r.sigma === undefined || within(r.sigma, 0, 1000))
    );
  }
  const b = d as BroadcastDesign;
  return (
    within(b.freqMhz, 0.1, 30) &&
    within(b.dKm, 1, 800) &&
    within(b.pKw, 0.1, 100) &&
    b.groundId !== 'ideal_grazing' &&
    within(b.thresholdMv, 0.1, 5)
  );
}

export function decodeDesign(raw: string | null): Designs {
  const book: Designs = { draft: { ...defaults }, saved: {}, previous: {}, route: 'W2' };
  if (!raw) return book;
  try {
    const parsed = JSON.parse(raw);
    if (isRoute(parsed.route)) book.route = parsed.route;
    for (const key of ['draft', 'saved', 'previous'] as const) {
      for (const route of ['W1', 'W2', 'W3'] as const) {
        const d = parsed[key]?.[route];
        if (validDesign(route, d)) Object.assign(book[key], { [route]: d });
      }
    }
  } catch {
    /* Isolate damaged local progress from the rest of the book. */
  }
  return book;
}

export function editRoute<T extends Route>(book: Designs, route: T, changes: Partial<Routes[T]>): Designs {
  const next = { ...book.draft[route], ...changes };
  return validDesign(route, next) ? { ...book, draft: { ...book.draft, [route]: next } } : book;
}

export function adoptRoute(book: Designs, route: Route): Designs {
  return {
    ...book,
    saved: { ...book.saved, [route]: book.draft[route] },
    previous: { ...book.previous, [route]: book.saved[route] },
  };
}

export function profileOf(d: RelayDesign, exact = false) {
  return evaluateProfile({
    preset: d.preset,
    freqHz: d.freqGhz * 1e9,
    dKm: d.dKm,
    h1M: d.h1,
    h2M: d.h2,
    ke: d.ke,
    criterionFrac: d.criterionFrac,
    diffractionModel: d.diffractionModel,
    customPoints: d.customPts,
    computeExactEllipsoid: exact,
  });
}

export function worstEdge(d: RelayDesign) {
  const { worst } = profileOf(d);
  return { freqGhz: d.freqGhz, d1Km: worst.xKm, d2Km: d.dKm - worst.xKm, hExcM: -worst.hcM };
}

export const relayBudget = { ptDbm: 27, gtDbi: 35, grDbi: 35, threshold: -75 };
export function roadBudget(d: RoadDesign) {
  return { ptDbm: d.suburban ? 33 : 20, gtDbi: 0, grDbi: 0, threshold: d.suburban ? -98 : -65 };
}
export function reception(b: typeof relayBudget, lossDb: number) {
  const power = b.ptDbm + b.gtDbi + b.grDbi - lossDb;
  return { power, margin: power - b.threshold };
}
export function testRoute(d: RoadDesign) {
  const budget = roadBudget(d);
  return [-1, 0, 1]
    .map((offset) => d.dM + offset * (d.suburban ? 100 : 1.5))
    .filter((dM) => dM >= 10 && dM <= 30000)
    .map((dM) => {
      const { lossDb } = observe({ ...d, dM });
      return { dM, ...reception(budget, lossDb) };
    });
}

export function fieldOf(d: BroadcastDesign) {
  const { epsR, sigma } = GROUND_PRESETS[d.groundId];
  const field = evaluateGroundWave({ freqMhz: d.freqMhz, dKm: d.dKm, pKw: d.pKw, epsR, sigma });
  const valid = d.pol === 'v' && field.inValidRange;
  const margin = 20 * Math.log10(field.eMvPerM / d.thresholdMv);
  return { field, valid, margin, requiredKw: d.pKw * (d.thresholdMv / field.eMvPerM) ** 2 };
}

// A denser measurement of the same interval, with both endpoints included.
export function inspectStreet(d: RoadDesign) {
  if (d.suburban || d.dM < 11.5 || d.dM > 29998.5) return null;
  const budget = roadBudget(d);
  const samples = Array.from({ length: 301 }, (_, index) => {
    const dM = d.dM + (index - 150) / 100;
    return { dM, ...reception(budget, observe({ ...d, dM }).lossDb) };
  });
  const worst = samples.reduce((a, b) => (a.margin < b.margin ? a : b));
  const summary =
    '每厘米复查 301 点，最低余量 ' + worst.margin.toFixed(2) + ' dB，位置 ' + worst.dM.toFixed(2) + ' m。';
  return { samples, worst, summary };
}
