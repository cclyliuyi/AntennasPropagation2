import { evaluateTwoRay } from '../../kernel/propGround/tworay.ts';
import { propFsplDb } from '../../kernel/propGround/fspl.ts';
import type { RoadDesign } from './design.ts';

export const roadStops = [32, 33.5, 35] as const;
export const street: RoadDesign = {
  freqMhz: 3500,
  ht: 10,
  hr: 1.5,
  dM: roadStops[1],
  groundId: 'average',
  pol: 'h',
  sigmaHM: 0,
  suburban: false,
  sphericalCorrection: false,
  reflection: true,
  epsR: undefined,
  sigma: undefined,
};
export const cell: RoadDesign = {
  ...street,
  freqMhz: 900,
  ht: 30,
  dM: 1000,
  groundId: 'ideal_grazing',
  pol: 'v',
};
export function degrees(angle: number) {
  const a = ((angle % 360) + 360) % 360;
  return a > 180 ? a - 360 : a;
}

// The budget starts with FSPL(d). For the physical on/off comparison the
// reference is always the direct ray, including its actual slant distance.
export function observe(route: RoadDesign) {
  const freqHz = route.freqMhz * 1e6;
  const ray = evaluateTwoRay({ ...route, freqHz, htM: route.ht, hrM: route.hr });
  const directDb = propFsplDb(freqHz, ray.r1M);
  const lossDb = route.reflection ? ray.pathLossDb : directDb;
  const cycles = ray.phaseDiffRad / (2 * Math.PI);
  const propagation = degrees(-360 * cycles);
  const angle = degrees(propagation + ray.gammaPhaseDeg);
  const ratio = route.reflection ? (ray.gammaMag * ray.r1M) / ray.r2M : 0;
  const re = 1 + ratio * Math.cos((angle * Math.PI) / 180);
  const im = ratio * Math.sin((angle * Math.PI) / 180);
  return {
    ray,
    directDb,
    lossDb,
    deltaDb: ray.fsplDb - lossDb,
    gainDb: directDb - lossDb,
    cycles,
    propagation,
    angle,
    ratio,
    re,
    im,
    magnitude: Math.hypot(re, im),
  };
}

export const startLoss = observe({ ...street, dM: roadStops[0] }).lossDb;
export const signed = (v: number, precision = 1) =>
  (v > 0 ? '+' : '') + v.toFixed(precision).replace(/^-/, '−');
