import { readStudy } from './discovery/registry.ts';
import type { Observation, Reflector } from './observation.ts';
import { firstScan, samplingSummary } from './sampling.ts';
import { apertureSummary, firstPair } from './aperture.ts';
import { equalRadius, phasorSummary } from './phasorSum.ts';
import { gratingSummary } from './grating.ts';
import { arraySummary } from './arrayExperiment.ts';
import { distanceSummary, initialDistance } from './distance.ts';
import { dipoleReading } from '../../kernel/dipolePlate.ts';
import { rad } from '../field/models.ts';

// Initial reading before the reader changes the instrument. The A/B exercise
// keeps its own reference and trial values.
export const openingPositions: Record<string, number> = {
  '1.2': 180, '1.3': 90, '1.4': .5, '1.5': initialDistance, '2.2': equalRadius, '5.3': 0, '5.6': 30, '6.2': 0, '8.4': 30,
};

export function accelerationProjection(angle: number) {
  const u = Math.sin(angle * rad), v = Math.cos(angle * rad);
  return { u, v, horizontal: -u * v, vertical: u * u };
}

// x increases from the interface toward the source, measured in wavelengths.
export type Boundary = Reflector | 'open';
export function reflectionSign(boundary: Boundary, magnetic:boolean) {
  if (boundary==='open') return 0;
  return (boundary==='metal') === magnetic ? 1 : -1;
}
export function mirrorPhasors(x: number, magnetic: boolean, boundary:Boundary = 'metal') {
  const phase = 2 * Math.PI * x;
  const a = Math.cos(phase), b = Math.sin(phase);
  const sign = reflectionSign(boundary,magnetic);
  return [[a, b], [sign * a, -sign * b], [a + sign * a, b - sign * b]] as const;
}

// A sinusoid starts at x=1 at t=0. The wavefront reaches x=0 after
// one period. Use the same phase convention for the time and phasor views.
export function waveSample(x:number,t:number,sign:number) {
  const wave=(age:number)=>age<0?0:Math.sin(2*Math.PI*age);
  const incident=wave(t-1+x), reflected=sign*wave(t-1-x);
  return {incident,reflected,sum:incident+reflected};
}

export function chargeSample(angle:number,cycles:number){
  const {u,v,horizontal,vertical}=accelerationProjection(angle);
  const a=Math.cos(2*Math.PI*cycles);
  return { displacement:-a, a, parallelX:u*v*a, parallelY:v*v*a,
    transverseX:horizontal*a, transverseY:vertical*a };
}

export function openingSummary(id: string, x: number, observation?: Observation) {
  if (id === '1.2') {
    const { normal, total } = dipoleReading(x);
    return `张角 ${x}°，法向强度为拉直时的 ${(100 * normal).toFixed(1)}%，总辐射功率为拉直时的 ${(100 * total).toFixed(1)}%。`;
  }
  if (id === '1.3') {
    const {u,v}=accelerationProjection(x);
    return `与竖直轴夹角 ${x}°，沿视线与垂直视线的加速度幅值分别为峰值的 ${(100*Math.abs(v)).toFixed(1)}% 和 ${(100*u).toFixed(1)}%。此处辐射强度为侧向最大值的 ${(100*u*u).toFixed(1)}%。`;
  }
  if (id === '1.4') {
    const state = observation?.kind === 'reflection' ? observation : undefined;
    const boundary = state?.removed ? 'open' : state?.plate ?? 'metal';
    const plate = { metal: '金属板反射', inPhase: '理想同相反射', open: '撤去反射板' }[boundary];
    const amplitudeRatio = (magnetic: boolean) => Math.hypot(...mirrorPhasors(x, magnetic, boundary)[2]).toFixed(2);
    return plate + '，探针距板面原位置 ' + x + ' λ，观察' + (state?.magnetic ? '磁场' : '电场') +
      '。稳态电场幅度为入射电场的 ' + amplitudeRatio(false) + ' 倍，磁场幅度为入射磁场的 ' + amplitudeRatio(true) +
      ' 倍。公式练习以金属板为准。';
  }
  if (id === '1.5') return distanceSummary(x, observation?.kind === 'distance' && observation.shared);
  if (id === '2.2') return phasorSummary(x);
  if (id === '5.3') return arraySummary(x, observation?.kind === 'array' ? observation.count : 8);
  if (id === '5.6') return gratingSummary(x, observation?.kind === 'grating' ? observation.spacing : .5);
  if (id === '6.2') return apertureSummary(x, observation?.kind === 'aperture' ? observation : firstPair);
  if (id === '8.4') return samplingSummary(x, observation?.kind === 'sampling' ? observation : firstScan);
  const data = readStudy(id,x,observation);
  if (!data) return '';
  return [...data.inputs,...data.readings].map(([key,v])=>key+' '+v).join('，')+'。'+data.key;
}
