import { streetPreset, type Street, type Ray } from './channel.ts';

export const STREET_KEY = 'em_ch12_street_v1';
export type Snapshot = { street: Street; saved: Street | null };

function inRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}
function validStreet(value: unknown): value is Street {
  if (!value || typeof value !== 'object') return false;
  const s = value as Street;
  return (
    inRange(s.freqGhz, 0.001, 1000) &&
    inRange(s.distanceM, 1, 1e6) &&
    inRange(s.speedKmh, 0, 5000) &&
    inRange(s.offsetMHz, -1000, 1000) &&
    inRange(s.bandwidthMHz, 1e-6, 4000) &&
    inRange(s.shadowDb, -100, 200) &&
    (s.edgeCoveragePct === undefined || inRange(s.edgeCoveragePct, 50, 99.5)) &&
    inRange(s.seed, 0, 0xffffffff) &&
    inRange(s.thresholdDb, -150, 100) &&
    inRange(s.xM, -100, 100) &&
    Array.isArray(s.rays) &&
    s.rays.length > 0 &&
    s.rays.length <= 128 &&
    s.rays.every(
      (r: Ray) =>
        r &&
        Number.isSafeInteger(r.id) &&
        inRange(r.amp, 0, 1e6) &&
        inRange(r.phaseDeg, -1e9, 1e9) &&
        inRange(r.angleDeg, -1e6, 1e6) &&
        inRange(r.delayNs, 0, 1e8) &&
        (r.direct === undefined || typeof r.direct === 'boolean'),
    ) &&
    new Set(s.rays.map((r) => r.id)).size === s.rays.length
  );
}

export function restoreStreet(raw?: string | null): Snapshot {
  try {
    const data = JSON.parse(raw || '{}');
    if (validStreet(data.street))
      return { street: data.street, saved: validStreet(data.saved) ? data.saved : null };
  } catch {
    /* A damaged local copy should not prevent opening the chapter. */
  }
  return { street: streetPreset('two'), saved: null };
}

export type Action =
  | { type: 'update'; patch: Partial<Street> }
  | { type: 'change'; street: Street }
  | { type: 'preset'; mode: Parameters<typeof streetPreset>[0] }
  | { type: 'save' | 'swap' | 'reset' | 'forget' };

export function reduceStreet(state: Snapshot, action: Action): Snapshot {
  const { street, saved } = state;
  switch (action.type) {
    case 'update':
      return { ...state, street: { ...street, ...action.patch } };
    case 'change':
      return { ...state, street: action.street };
    case 'save':
      return { street, saved: street };
    case 'swap':
      return saved ? { street: saved, saved: street } : state;
    case 'forget':
      return { street, saved: null };
    case 'reset':
      return { street: streetPreset('two'), saved: saved ?? street };
    case 'preset': {
      const next = streetPreset(action.mode, street.seed);
      return { street: { ...street, rays: next.rays, xM: 0, offsetMHz: 0 }, saved: saved ?? street };
    }
  }
}
