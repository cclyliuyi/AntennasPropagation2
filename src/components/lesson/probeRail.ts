// Distance from the conducting surface in wavelengths. One wavelength spans the rail.
export const plateX = 368;
export const railSpan = 300;
export const probeX = (x: number) => plateX - x * railSpan;
export const probeDistance = (x: number) =>
  Math.round(100 * Math.min(1, Math.max(0, (plateX - x) / railSpan))) / 100;
