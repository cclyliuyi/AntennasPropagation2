import { mirrorWave } from '../../kernel/mirrorWave.ts';
import { dipoleReading } from '../../kernel/dipolePlate.ts';
import { rad } from '../field/models.ts';

// Initial reading before the reader changes the instrument. The A/B exercise
// keeps its own reference and trial values.
export const openingPositions: Record<string, number> = { '1.2': 180, '1.3': 90, '1.4': .5 };

export function accelerationProjection(angle: number) {
  const u = Math.sin(angle * rad), v = Math.cos(angle * rad);
  return { u, v, horizontal: -u * v, vertical: u * u };
}

// x increases from the interface toward the source, measured in wavelengths.
export type Boundary = 'metal' | 'inPhase' | 'open';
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

export function openingSummary(id: string, x: number) {
  if (id === '1.2') {
    const { normal, total } = dipoleReading(x);
    return `张角 ${x}°，法向强度为拉直时的 ${(100 * normal).toFixed(1)}%，总辐射功率为拉直时的 ${(100 * total).toFixed(1)}%。`;
  }
  if (id === '1.3') {
    const {u,v}=accelerationProjection(x);
    return `与竖直轴夹角 ${x}°，沿视线与垂直视线的加速度幅值分别为峰值的 ${(100*Math.abs(v)).toFixed(1)}% 和 ${(100*u).toFixed(1)}%。`;
  }
  if (id === '1.4') {
    const { e, h } = mirrorWave(x, true);
    return `距理想导体板 ${x} λ，电场幅度为入射场的 ${e.toFixed(2)} 倍，磁场幅度为入射场的 ${h.toFixed(2)} 倍。改为理想同相反射面时，两种幅度比互换。移走反射板，两者都回到各自入射场的 1.00 倍。`;
  }
  return '';
}
