import {
  DEFAULT_NOON_LAYERS,
  SINGLE_F2_LAYER,
  GNSS_FREQS_MHZ,
  gnssSingleFreq,
  profileNe,
  plasmaFreqMhz,
  computeVtec,
  extractCriticalFreqs,
  verticalSounding,
  type ChapmanLayerParams,
} from '../../kernel/propIono/index.ts';
import type { S1ProfileState } from '../../components/ch11/profile.ts';

export const DESIGN_KEY = 'em_ch11_sky_v1';
export function daytime(): S1ProfileState {
  return {
    driveMode: 'diurnal',
    localTimeH: 12,
    latDeg: 30,
    season: 'equinox',
    activity: 0.5,
    f2NightHold: true,
    manualChiDeg: 0,
    layerToggles: { D: true, E: true, F1: true, F2: true },
    manualLayers: DEFAULT_NOON_LAYERS.map((l) => ({ ...l })),
  };
}

export function referenceLayer(H = 50, chi = 0): S1ProfileState {
  return {
    ...daytime(),
    driveMode: 'manual',
    manualChiDeg: chi,
    layerToggles: { D: false, E: false, F1: false, F2: true },
    manualLayers: SINGLE_F2_LAYER.map((l) => (l.id === 'F2' ? { ...l, H } : { ...l })),
  };
}

function valid(s: S1ProfileState | undefined): s is S1ProfileState {
  if (!s || !['diurnal', 'manual'].includes(s.driveMode) || !['equinox', 'summer', 'winter'].includes(s.season))
    return false;
  const within = (v: number, max: number) => Number.isFinite(v) && v >= 0 && v <= max;
  return (
    within(s.localTimeH, 24) &&
    within(s.activity, 1) &&
    within(s.latDeg, 90) &&
    within(s.manualChiDeg, 180) &&
    typeof s.f2NightHold === 'boolean' &&
    Array.isArray(s.manualLayers) &&
    s.manualLayers.length === 4 &&
    DEFAULT_NOON_LAYERS.every(({ id }, i) => {
      const l = s.manualLayers[i];
      return (
        typeof s.layerToggles?.[id] === 'boolean' &&
        l?.id === id &&
        within(l.Nm, 1e14) &&
        within(l.hm, 900) &&
        within(l.H, 250) &&
        l.H > 0
      );
    })
  );
}

export function restoreSky(raw?: string | null): { current: S1ProfileState; saved: S1ProfileState | null } {
  try {
    const item = JSON.parse(raw || '{}');
    if (valid(item.current)) return { current: item.current, saved: valid(item.saved) ? item.saved : null };
  } catch {
    /* Fall back to a working daytime profile. */
  }
  return { current: daytime(), saved: null };
}

export type Column = { layers: ChapmanLayerParams[]; chiDeg: number };
export type TiltMode = 'singleF2' | 'global';

export function tiltProfile(shared: Column, mode: TiltMode): Column {
  return mode === 'singleF2' ? { layers: SINGLE_F2_LAYER, chiDeg: 0 } : shared;
}

export function columnReadings({ layers, chiDeg }: Column) {
  const { foMax } = extractCriticalFreqs(layers, chiDeg);
  const vtec = computeVtec(layers, chiDeg).totalTecu;
  const l1 = gnssSingleFreq(GNSS_FREQS_MHZ.L1, vtec);
  const echo = verticalSounding(7, layers, chiDeg);
  return { foMax, vtec, l1, echo };
}

// Plane-stratified comparison only. Linearly interpolate X = fp²/f² within
// each interval. The integral of 1/sqrt(sin²α-X) is finite at a simple turn.
export function planeRay({ layers, chiDeg }: Column, f: number, elevation: number, intervals: number) {
  const a = (elevation * Math.PI) / 180;
  const kx = Math.cos(a);
  const s2 = Math.sin(a) ** 2;
  const points = [{ x: 0, h: 0, kz: Math.sin(a) }];
  let turns = false;
  for (let i = 1; i <= intervals; i++) {
    const p = points[points.length - 1];
    const h = (620 * i) / intervals;
    const fp = plasmaFreqMhz(profileNe(layers, h, chiDeg));
    const q = s2 - (fp / f) ** 2;
    const kz = Math.sqrt(Math.max(0, q));
    turns = q <= 0;
    const dh = (h - p.h) * (turns ? p.kz ** 2 / (p.kz ** 2 - q) : 1);
    points.push({ x: p.x + (2 * dh * kx) / (p.kz + kz), h: p.h + dh, kz });
    if (turns) break;
  }
  const top = points[points.length - 1];
  return { kx, points, turns, top, required: f * Math.sin(a) };
}

// Narrow-band approximation about the centre frequency, no envelope spreading.
// Horizontal coordinate and ct are both in units of the same length.
export function packet(ct: number, n: number) {
  return { crest: ct / n, envelope: ct * n, vacuum: ct };
}
