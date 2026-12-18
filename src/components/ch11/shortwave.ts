import {
  type ChapmanLayerParams,
  type VerticalSoundingResult,
  type RayTraceResult,
  profileNe,
  plasmaFreqMhz,
  plasmaDispersion,
} from '../../kernel/propIono/index.ts';

// Keep the first sweep below every hidden critical frequency (5.3–10.8 MHz).
export const G1_START_MHZ = 4;

export function unknownLayerFromSeed(seed: number): ChapmanLayerParams[] {
  const frac = ((seed * 9301 + 49297) % 233280) / 233280;
  return [{ id: 'F2', enabled: true, Nm: (3.5 + frac * 11) * 1e11, hm: 270 + Math.round(frac * 70), H: 48 }];
}

/** A local cold-plasma sample, including points above the first turning height. */
export function verticalProbe(layers: ChapmanLayerParams[], chi: number, s: VerticalSoundingResult, h: number) {
  const ne = profileNe(layers, h, chi);
  const turnsHere = s.trueHeightKm !== null && Math.abs(h - s.trueHeightKm) < 1e-6;
  const fp = turnsHere ? s.freqMhz : plasmaFreqMhz(ne);
  return {
    ne,
    fp,
    turnsHere,
    beyond: s.trueHeightKm !== null && h > s.trueHeightKm + 1e-6,
    disp: plasmaDispersion(s.freqMhz, fp),
  };
}

/**
 * Build an inverse group-time lookup for the moving envelope.
 * Sample uniform sqrt(h_top - h) so the endpoint singularity is integrable.
 * The independent Gauss integral from verticalSounding remains the meter reading.
 */
export function groupPath(layers: ChapmanLayerParams[], chi: number, s: VerticalSoundingResult, ceiling: number) {
  const top = s.trueHeightKm ?? ceiling;
  const steps = 360;
  const hAt = (u: number) => top * u * (2 - u);
  const distances = [0];
  let path = 0;
  for (let i = 1; i <= steps; i++) {
    const h = hAt((i - 0.5) / steps);
    const fp = plasmaFreqMhz(profileNe(layers, h, chi));
    const vg = Math.sqrt(Math.max(1e-12, 1 - (fp / s.freqMhz) ** 2));
    path += (hAt(i / steps) - hAt((i - 1) / steps)) / vg;
    distances.push(path);
  }
  return {
    path,
    heightAt(fraction: number) {
      if (fraction >= 1) return top;
      if (fraction <= 0) return 0;
      let a = 0,
        b = steps;
      const target = fraction * path;
      while (b > a + 1) {
        const mid = (a + b) >> 1;
        if (distances[mid] < target) a = mid;
        else b = mid;
      }
      return hAt((a + (target - distances[a]) / (distances[b] - distances[a])) / steps);
    },
  };
}

export function checkRoute(ray: RayTraceResult, targetKm: number, lossDb: number, limitDb: number) {
  const missKm = ray.returned ? ray.groundRangeKm - targetKm : null;
  return {
    missKm,
    reaches: missKm !== null && Math.abs(missKm) <= 30,
    withinLoss: lossDb <= limitDb,
  };
}
