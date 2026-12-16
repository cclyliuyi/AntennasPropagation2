import { studies } from './discovery/registry.ts';
import { stepTo } from './discovery/study.ts';

// A section can record auxiliary instrument settings alongside the existing
// one-dimensional exercise. Old v1 notes remain readable without these fields.
export type Reflector = 'metal' | 'inPhase';
export type Observation =
  | { kind: 'instrument'; section: string; y: number; z: number }
  | { kind: 'reflection'; magnetic: boolean; plate: Reflector; removed: boolean }
  | { kind: 'distance'; shared: boolean }
  | { kind: 'sum'; joined: boolean }
  | { kind: 'array'; count: number }
  | { kind: 'grating'; spacing: number }
  | { kind: 'aperture'; pair: number; cosine: boolean }
  | { kind: 'sampling'; time: number; extra: number | null; reveal: boolean };

export function readObservation(id: string, data: unknown): Observation | undefined {
  if (!data || typeof data !== 'object') return;
  const state = data as Record<string, unknown>;
  if (state.kind === 'instrument' && state.section === id) {
    const study = studies.get(id);
    if (!study) return;
    const valid = (i: number, v: unknown): v is number => {
      const a = study.axes[i];
      return typeof v === 'number' && Number.isFinite(v) && (a ? stepTo(a, v) === v : v === 0);
    };
    if (valid(1, state.y) && valid(2, state.z))
      return {kind: 'instrument', section: id, y: state.y, z: state.z};
  }
  if (id === '1.4' && state.kind === 'reflection') {
    const { magnetic, plate, removed } = state;
    if (typeof magnetic === 'boolean' && (plate === 'metal' || plate === 'inPhase') && typeof removed === 'boolean')
      return { kind: 'reflection', magnetic, plate, removed };
  }
  if (id === '1.5' && state.kind === 'distance' && typeof state.shared === 'boolean')
    return { kind: 'distance', shared: state.shared };
  if (id === '2.2' && state.kind === 'sum' && typeof state.joined === 'boolean')
    return { kind: 'sum', joined: state.joined };
  if (id === '5.3' && state.kind === 'array') {
    const count = state.count;
    if (typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= 8)
      return { kind: 'array', count };
  }
  if (id === '5.6' && state.kind === 'grating') {
    const spacing = state.spacing;
    if (typeof spacing === 'number' && spacing >= .5 && spacing <= 1)
      return { kind: 'grating', spacing };
  }
  if (id === '6.2' && state.kind === 'aperture') {
    const { pair, cosine } = state;
    if (typeof pair === 'number' && pair >= 0 && pair <= .5 && typeof cosine === 'boolean')
      return { kind: 'aperture', pair, cosine };
  }
  if (id === '8.4' && state.kind === 'sampling') {
    const { time, extra, reveal } = state;
    const unit = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
    if (unit(time) && (extra === null || (typeof extra === 'number' && extra >= 0 && extra <= 5 && Number.isInteger(extra * 20))) && typeof reveal === 'boolean')
      return { kind: 'sampling', time, extra, reveal };
  }
}
