import { specificGas, standardAtmosphere } from '../../kernel/propAtmo/index.ts';
import type { CaseId } from '../../chapters/ch10/designModel.ts';

export const groundWindowTrial = {
  id: 'W3',
  params: { hsKm: 0, rhoGm3: 7.5, pathKm: 5, fGhz: 60, gasMode: 'p676' },
} as const;

type SpectrumMode = 'specific' | 'horizontal' | 'slant';

/** A per-km view can publish the full design loss. A path view must match that design. */
export function spectrumBudget(
  id: CaseId,
  mode: SpectrumMode,
  values: { pathKm: number; elDeg: number; fGhz: number },
  cursor: { spec: { total: number }; eqSlant: { totalDb: number }; gammaC: number },
  local: boolean,
) {
  const path = id === 'W3' ? 'horizontal' : 'slant';
  const horizontal = path === 'horizontal';
  const distance = horizontal ? values.pathKm : 1 / Math.sin(values.elDeg * Math.PI / 180);
  const description = horizontal ? `水平 ${values.pathKm} km` : `斜路径 ${values.elDeg}°`;
  return {
    path,
    canWrite: !local && (mode === 'specific' || mode === path),
    description,
    detail: `${id} · ${Number(values.fGhz.toFixed(3))} GHz，${description}`,
    gasDb: horizontal ? cursor.spec.total * distance : cursor.eqSlant.totalDb,
    cloudDb: cursor.gammaC * distance,
  } as const;
}

/** Compare equal physical lengths. The inclined transect ascends through shells
 * of the same reference atmosphere as S2. There is no satellite at its end. */
export function equalDistanceGas(
  fGhz: number,
  altitudeKm: number,
  rho0: number,
  elDeg: number,
  distanceKm = 20,
) {
  const station = standardAtmosphere(altitudeKm, rho0);
  const rate = specificGas(fGhz, station.pHpa, station.tK, station.rhoGm3).total;
  const r = 6371 + altitudeKm;
  const h = (s: number) => Math.sqrt(r * r + s * s + 2 * r * s * Math.sin((elDeg * Math.PI) / 180)) - 6371;
  const samples = [{ s: 0, horizontal: 0, inclined: 0 }];
  let inclined = 0;
  const step = distanceKm / 80;
  for (let i = 1; i <= 80; i++) {
    const a = standardAtmosphere(h((i - 0.5) * step), rho0);
    inclined += step * specificGas(fGhz, a.pHpa, a.tK, a.rhoGm3).total;
    samples.push({ s: i * step, horizontal: rate * i * step, inclined });
  }
  return { samples, endAltitude: h(distanceKm), horizontal: rate * distanceKm, inclined };
}
