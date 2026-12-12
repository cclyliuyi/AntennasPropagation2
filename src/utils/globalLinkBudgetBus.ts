/**
 * Unified Cross-Chapter Link-Budget Waterfall Bus (Main Thread 3 · Ch09–Ch12)
 *
 * Persists live propagation-loss slot writes across chapters in `localStorage`
 * (`em_book_link_budget_v1`) so that:
 *   - Ch09 publishes `ground` (surface / two-ray / Fresnel / diffraction delta dB)
 *   - Ch10 reads `ground` live and publishes `atmo` (gas + cloud + rain + noise penalty)
 *   - Ch11 reads `ground` & `atmo` live and publishes `iono` (D-layer absorption / Faraday mismatch)
 *   - Ch12 hydrates `ground`, `atmo`, `iono` live into the capstone waterfall drawer and publishes `fading`
 */

export const GLOBAL_LINK_BUDGET_KEY = 'em_book_link_budget_v1';
const BUS_EVENT_NAME = 'em-book-link-budget-change';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface GlobalGroundSlot {
  /** Signed contribution in dB from Ch09 (negative = attenuation, positive = constructive gain). */
  deltaDb: number;
  label: string;
  source: string;
  summary: string;
  updatedAt: string;
}

export interface GlobalAtmoSlot {
  /** Positive attenuation/degradation penalty in dB (gas + cloud + rain + noise). */
  totalLossDb: number;
  gasDb: number;
  cloudDb: number;
  rainDb: number;
  noiseDb: number;
  filledCount: number;
  label: string;
  source: string;
  updatedAt: string;
}

export interface GlobalIonoSlot {
  /** Positive attenuation/mismatch loss in dB. */
  lossDb: number;
  part: 'absorption' | 'faraday';
  label: string;
  source: string;
  freqMhz: number;
  note: string;
  updatedAt: string;
}

export interface GlobalFadingSlot {
  shadowLossDb: number;
  smallLossDb: number;
  totalLossDb: number;
  label: string;
  source: string;
  updatedAt: string;
}

export interface GlobalLinkBudgetState {
  ground: GlobalGroundSlot | null;
  atmo: GlobalAtmoSlot | null;
  iono: GlobalIonoSlot | null;
  fading: GlobalFadingSlot | null;
}

export interface GlobalLinkBudgetSummary {
  litCount: number;
  groundLossDb: number;
  atmoLossDb: number;
  ionoLossDb: number;
  fadingLossDb: number;
  totalExtraLossDb: number;
}

export function createEmptyGlobalLinkBudget(): GlobalLinkBudgetState {
  return {
    ground: null,
    atmo: null,
    iono: null,
    fading: null,
  };
}

function resolveStorage(explicit?: StorageLike): StorageLike | null {
  if (explicit) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore restricted storage
  }
  return null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeState(raw: unknown): GlobalLinkBudgetState {
  const empty = createEmptyGlobalLinkBudget();
  if (!isRecord(raw)) return empty;

  const g = raw.ground;
  if (
    isRecord(g) &&
    typeof g.deltaDb === 'number' &&
    Number.isFinite(g.deltaDb) &&
    typeof g.label === 'string'
  ) {
    empty.ground = {
      deltaDb: g.deltaDb,
      label: g.label,
      source: typeof g.source === 'string' ? g.source : 'ch09',
      summary: typeof g.summary === 'string' ? g.summary : '',
      updatedAt: typeof g.updatedAt === 'string' ? g.updatedAt : '',
    };
  }

  const a = raw.atmo;
  if (
    isRecord(a) &&
    typeof a.totalLossDb === 'number' &&
    Number.isFinite(a.totalLossDb) &&
    typeof a.label === 'string'
  ) {
    empty.atmo = {
      totalLossDb: Math.max(0, a.totalLossDb),
      gasDb: typeof a.gasDb === 'number' && Number.isFinite(a.gasDb) ? Math.max(0, a.gasDb) : 0,
      cloudDb: typeof a.cloudDb === 'number' && Number.isFinite(a.cloudDb) ? Math.max(0, a.cloudDb) : 0,
      rainDb: typeof a.rainDb === 'number' && Number.isFinite(a.rainDb) ? Math.max(0, a.rainDb) : 0,
      noiseDb: typeof a.noiseDb === 'number' && Number.isFinite(a.noiseDb) ? Math.max(0, a.noiseDb) : 0,
      filledCount: typeof a.filledCount === 'number' && Number.isFinite(a.filledCount) ? a.filledCount : 1,
      label: a.label,
      source: typeof a.source === 'string' ? a.source : 'ch10',
      updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : '',
    };
  }

  const io = raw.iono;
  if (
    isRecord(io) &&
    typeof io.lossDb === 'number' &&
    Number.isFinite(io.lossDb) &&
    typeof io.label === 'string'
  ) {
    empty.iono = {
      lossDb: Math.max(0, io.lossDb),
      part: io.part === 'faraday' ? 'faraday' : 'absorption',
      label: io.label,
      source: typeof io.source === 'string' ? io.source : 'ch11',
      freqMhz: typeof io.freqMhz === 'number' && Number.isFinite(io.freqMhz) ? io.freqMhz : 10,
      note: typeof io.note === 'string' ? io.note : '',
      updatedAt: typeof io.updatedAt === 'string' ? io.updatedAt : '',
    };
  }

  const f = raw.fading;
  if (
    isRecord(f) &&
    typeof f.totalLossDb === 'number' &&
    Number.isFinite(f.totalLossDb) &&
    typeof f.label === 'string'
  ) {
    empty.fading = {
      shadowLossDb:
        typeof f.shadowLossDb === 'number' && Number.isFinite(f.shadowLossDb)
          ? Math.max(0, f.shadowLossDb)
          : 0,
      smallLossDb:
        typeof f.smallLossDb === 'number' && Number.isFinite(f.smallLossDb)
          ? Math.max(0, f.smallLossDb)
          : 0,
      totalLossDb: Math.max(0, f.totalLossDb),
      label: f.label,
      source: typeof f.source === 'string' ? f.source : 'ch12',
      updatedAt: typeof f.updatedAt === 'string' ? f.updatedAt : '',
    };
  }

  return empty;
}

export function loadGlobalLinkBudget(storage?: StorageLike): GlobalLinkBudgetState {
  const store = resolveStorage(storage);
  if (!store) return createEmptyGlobalLinkBudget();
  try {
    const raw = store.getItem(GLOBAL_LINK_BUDGET_KEY);
    if (!raw) return createEmptyGlobalLinkBudget();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createEmptyGlobalLinkBudget();
  }
}

function persistAndNotify(next: GlobalLinkBudgetState, storage?: StorageLike): GlobalLinkBudgetState {
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(GLOBAL_LINK_BUDGET_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  if (!storage && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(BUS_EVENT_NAME, { detail: next }));
  }
  return next;
}

export function publishLinkBudgetSlot<K extends keyof GlobalLinkBudgetState>(
  slot: K,
  payload: GlobalLinkBudgetState[K],
  storage?: StorageLike,
): GlobalLinkBudgetState {
  const current = loadGlobalLinkBudget(storage);
  const next: GlobalLinkBudgetState = {
    ...current,
    [slot]: payload,
  };
  return persistAndNotify(next, storage);
}

export function clearLinkBudgetSlot(
  slot: keyof GlobalLinkBudgetState,
  storage?: StorageLike,
): GlobalLinkBudgetState {
  return publishLinkBudgetSlot(slot, null, storage);
}

export function resetGlobalLinkBudget(storage?: StorageLike): GlobalLinkBudgetState {
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.removeItem(GLOBAL_LINK_BUDGET_KEY);
    } catch {
      // ignore
    }
  }
  const empty = createEmptyGlobalLinkBudget();
  if (!storage && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(BUS_EVENT_NAME, { detail: empty }));
  }
  return empty;
}

export function subscribeLinkBudget(
  listener: (state: GlobalLinkBudgetState) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener(loadGlobalLinkBudget());
  const handleStorage = (e: StorageEvent) => {
    if (e.key === GLOBAL_LINK_BUDGET_KEY || e.key === null) {
      listener(loadGlobalLinkBudget());
    }
  };
  window.addEventListener(BUS_EVENT_NAME, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(BUS_EVENT_NAME, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function summarizeGlobalLinkBudget(state: GlobalLinkBudgetState): GlobalLinkBudgetSummary {
  const groundLossDb = state.ground ? Math.max(0, -state.ground.deltaDb) : 0;
  const atmoLossDb = state.atmo ? Math.max(0, state.atmo.totalLossDb) : 0;
  const ionoLossDb = state.iono ? Math.max(0, state.iono.lossDb) : 0;
  const fadingLossDb = state.fading ? Math.max(0, state.fading.totalLossDb) : 0;
  const litCount = [state.ground, state.atmo, state.iono, state.fading].filter(Boolean).length;
  return {
    litCount,
    groundLossDb,
    atmoLossDb,
    ionoLossDb,
    fadingLossDb,
    totalExtraLossDb: groundLossDb + atmoLossDb + ionoLossDb + fadingLossDb,
  };
}
