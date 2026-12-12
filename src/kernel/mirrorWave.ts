// Peak amplitudes normalized to the incident plane wave in free space.
// x is the distance from the perfectly conducting plane in wavelengths.
export function mirrorWave(x:number, mirror:boolean) {
  if (!mirror) return { e:1, h:1 };
  const phase = 2 * Math.PI * x;
  return { e:2*Math.abs(Math.sin(phase)), h:2*Math.abs(Math.cos(phase)) };
}
