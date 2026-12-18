import {
  buildDiurnalLayers,
  type ChapmanLayerParams,
  type IonoLayerId,
  type SeasonId,
} from '../../kernel/propIono/chapman.ts';

export interface S1ProfileState {
  driveMode: 'diurnal' | 'manual';
  localTimeH: number;
  latDeg: number;
  season: SeasonId;
  activity: number;
  f2NightHold: boolean;
  manualChiDeg: number;
  layerToggles: Record<IonoLayerId, boolean>;
  manualLayers: ChapmanLayerParams[];
}

/** All probes consume layers with the evaluation angle chiDeg.
 * The day/night model has already applied the sun angle (including the
 * night F2 floor). Applying it again would erase the whole profile at night. */
export function resolveEffectiveLayers(s: S1ProfileState) {
  if (s.driveMode === 'diurnal') {
    const { layers, chiDeg } = buildDiurnalLayers(s);
    return { layers, chiDeg: 0, solarChiDeg: chiDeg };
  }
  return {
    layers: s.manualLayers.map((l) => ({ ...l, enabled: s.layerToggles[l.id] })),
    chiDeg: s.manualChiDeg,
    solarChiDeg: s.manualChiDeg,
  };
}

/** Freeze the effective profile before editing, so a single gesture only
 * changes the chosen parameter. Manual χ now acts on this frozen reference. */
export function freezeForEditing(s: S1ProfileState): S1ProfileState {
  if (s.driveMode === 'manual') return s;
  const { layers } = resolveEffectiveLayers(s);
  return { ...s, driveMode: 'manual', manualLayers: layers, manualChiDeg: 0 };
}
