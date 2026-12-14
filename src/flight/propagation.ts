import { specificRain } from '../kernel/propAtmo/rain.ts';
import { specificCloud } from '../kernel/propAtmo/cloud.ts';
import { buildProfileLUT, SINGLE_F2_LAYER } from '../kernel/propIono/chapman.ts';
import { traceRay } from '../kernel/propIono/raytraceIono.ts';

const lut = buildProfileLUT(SINGLE_F2_LAYER,0,1400,1);
export const skyPath = (mhz:number) => traceRay(mhz,30,lut,{ hEscapeKm:640, maxPoints:400 });

// 10 km link, 2 km of cloud and a separate 2 km rain cell.
export function weather(ghz:number, rain:number) {
  const c = specificCloud(ghz,273.15,.5).gammaC;
  const r = specificRain(ghz,rain,'V');
  const length = (fraction:number,start:number)=>Math.min(2,Math.max(0,10*fraction-start));
  return (fraction:number)=> c*length(fraction,2) + r*length(fraction,5.5);
}
// Smooth finite envelope in scene units. Its centre follows the camera at 4.56 units/s.
export const packet = (age:number) =>
  age <= 0 || age >= 24 ? 0 : Math.sin(Math.PI*age/24)**2;
export const fieldRatio = (lossDb:number) => 10**(-lossDb/20);
// A single linear polarization, referred to the same wave at zero mismatch.
export const projection = (angleDeg:number) =>
  angleDeg===90 ? 0 : Math.abs(Math.cos(Math.PI*angleDeg/180));
export const coupling = (angleDeg:number) => projection(angleDeg)**2;

// Displacement is enlarged for visibility. Use the standing-current envelope
// of a thin half-wave dipole, with the same axial sign on both arms.
export const tip = 2.29;
export const sites = [.49,1.1,1.63,2.05];
export const stroke = (y:number) =>
  .29*Math.cos(Math.PI*Math.min(Math.abs(y)/tip,1)/2);
