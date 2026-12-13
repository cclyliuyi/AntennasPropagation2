import React from 'react';
import { Ch01ScaleAtlas3D } from './Ch01ScaleAtlas3D';
import { SpecimenAtlas3D } from './SpecimenAtlas3D';
import { SPECIMEN_3D_CONFIGS, type Specimen3DId } from './specimenPhysics';

export type Atlas3DEnabledId = 'ch01-electrical-scale' | Specimen3DId;

export const ATLAS_3D_ENABLED_IDS: ReadonlySet<string> = new Set<Atlas3DEnabledId>([
  'ch01-electrical-scale',
  ...(Object.keys(SPECIMEN_3D_CONFIGS) as Specimen3DId[]),
]);

export function hasAtlas3D(antennaId: string): antennaId is Atlas3DEnabledId {
  return ATLAS_3D_ENABLED_IDS.has(antennaId);
}

export const Atlas3DPlateViewer: React.FC<{
  antennaId: Atlas3DEnabledId;
  compact?: boolean;
}> = ({ antennaId, compact = true }) => {
  if (antennaId === 'ch01-electrical-scale') {
    return <Ch01ScaleAtlas3D compact={compact} />;
  }
  return <SpecimenAtlas3D specimenId={antennaId} compact={compact} />;
};
