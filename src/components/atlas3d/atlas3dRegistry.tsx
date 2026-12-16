import { lazy } from 'react';
import { SPECIMEN_3D_CONFIGS, type Specimen3DId } from './specimenPhysics';

export type Atlas3DEnabledId = 'ch01-electrical-scale' | Specimen3DId;

export const ATLAS_3D_ENABLED_IDS: ReadonlySet<string> = new Set<Atlas3DEnabledId>([
  'ch01-electrical-scale',
  ...(Object.keys(SPECIMEN_3D_CONFIGS) as Specimen3DId[]),
]);

export function hasAtlas3D(antennaId: string): antennaId is Atlas3DEnabledId {
  return ATLAS_3D_ENABLED_IDS.has(antennaId);
}

// Keep Three.js, scene geometry and environment maps off the book's opening path.
export const Ch01ScaleAtlas3D = lazy(() =>
  import('./Ch01ScaleAtlas3D').then(m => ({ default: m.Ch01ScaleAtlas3D })),
);
export const SpecimenAtlas3D = lazy(() =>
  import('./SpecimenAtlas3D').then(m => ({ default: m.SpecimenAtlas3D })),
);
