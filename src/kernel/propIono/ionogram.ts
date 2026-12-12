/**
 * Vertical Incidence Sounding, Virtual Height h'(f) & Ionogram Generator
 * Reference: Davies "Ionospheric Radio", Chapter 11 Spec §8 S2, §9.1, Appendix A G-04
 *
 * Uses change of variable h = h_r - u^2 to eliminate the integrable square-root singularity
 * 1/sqrt(1 - (fp(h)/f)^2) at the turning point h = h_r, achieving < 1e-4 accuracy.
 */

import { type ChapmanLayerParams, profileNe } from './chapman';
import { plasmaFreqMhz, gyroFreqMhz } from './plasma';

// 32-point Gauss-Legendre nodes and weights on [0, 1] (computed once via composite 8-point panels)
const GL8_X = [
  0.019855071751231884, 0.10166676129318663, 0.2372337950418355, 0.4082826787521751,
  0.5917173212478249, 0.7627662049581645, 0.8983332387068134, 0.9801449282487682,
];
const GL8_W = [
  0.05061426814518813, 0.11119051722668724, 0.15685332293894364, 0.181341891689181,
  0.181341891689181, 0.15685332293894364, 0.11119051722668724, 0.05061426814518813,
];

export interface VerticalSoundingResult {
  freqMhz: number;
  penetrates: boolean;
  trueHeightKm: number | null;
  virtualHeightKm: number | null;
  groupDelayMs: number | null;
  xTrueHeightKm?: number | null;
  xVirtualHeightKm?: number | null;
}

/**
 * Find the lowest altitude h_r (km) where plasma frequency equals targetFpMhz (ascending scan + bisection).
 */
export function findReflectionHeightKm(
  targetFpMhz: number,
  layers: ChapmanLayerParams[],
  chiDeg = 0,
  hMaxKm = 650,
): number | null {
  if (targetFpMhz <= 0) return 0;
  const stepKm = 1.0;
  let prevH = 0;
  let prevFp = plasmaFreqMhz(profileNe(layers, 0, chiDeg));
  if (prevFp >= targetFpMhz) return 0;

  for (let h = stepKm; h <= hMaxKm; h += stepKm) {
    const fp = plasmaFreqMhz(profileNe(layers, h, chiDeg));
    if (fp >= targetFpMhz) {
      // Bisection on [prevH, h] to 1e-5 km precision
      let lo = prevH;
      let hi = h;
      for (let iter = 0; iter < 42; iter++) {
        const mid = 0.5 * (lo + hi);
        const fMid = plasmaFreqMhz(profileNe(layers, mid, chiDeg));
        if (fMid >= targetFpMhz) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      return 0.5 * (lo + hi);
    }
    prevH = h;
    prevFp = fp;
  }
  return null;
}

/**
 * Compute O-mode (unmagnetized) vertical sounding true height and virtual height h'(f) = ∫_0^{h_r} dh / n(h).
 * Substitution h = h_r - u^2  =>  dh = -2u du, u in [0, sqrt(h_r)], removes the 1/sqrt(h_r - h) singularity.
 */
export function verticalSounding(
  freqMhz: number,
  layers: ChapmanLayerParams[],
  chiDeg = 0,
  bMicroT = 0,
): VerticalSoundingResult {
  const hr = findReflectionHeightKm(freqMhz, layers, chiDeg);
  let xHr: number | null = null;
  let xHvirt: number | null = null;

  // Optional X-mode trace (quasi-longitudinal reflection at X = 1 - Y => fp_eff = sqrt(f*(f - fH)))
  if (bMicroT > 0) {
    const fH = gyroFreqMhz(bMicroT);
    if (freqMhz > fH) {
      const fpXTarget = Math.sqrt(freqMhz * (freqMhz - fH));
      xHr = findReflectionHeightKm(fpXTarget, layers, chiDeg);
      if (xHr !== null) {
        const uMax = Math.sqrt(xHr);
        const panels = 16;
        const du = uMax / panels;
        let integral = 0;
        for (let p = 0; p < panels; p++) {
          const u0 = p * du;
          for (let q = 0; q < 8; q++) {
            const u = u0 + du * GL8_X[q];
            const h = Math.max(0, xHr - u * u);
            const fp = plasmaFreqMhz(profileNe(layers, h, chiDeg));
            const X = (fp * fp) / (freqMhz * freqMhz);
            const Y = fH / freqMhz;
            const mu = Math.sqrt(Math.max(1e-10, 1 - X / (1 - Y)));
            // Group refractive index mu' for QL X-mode ≈ (1 - X*Y/(2*(1-Y)^2) ...) / mu; first-order 1/mu tracks cusp well
            const muPrime = (1 + (X * Y) / (2 * (1 - Y) * (1 - Y))) / mu;
            integral += du * GL8_W[q] * 2 * u * muPrime;
          }
        }
        xHvirt = integral;
      }
    }
  }

  if (hr === null) {
    return {
      freqMhz,
      penetrates: true,
      trueHeightKm: null,
      virtualHeightKm: null,
      groupDelayMs: null,
      xTrueHeightKm: xHr,
      xVirtualHeightKm: xHvirt,
    };
  }

  // Composite Gauss-Legendre integration in u = sqrt(h_r - h)
  const uMax = Math.sqrt(hr);
  const panels = 24;
  const du = uMax / panels;
  let hVirt = 0;

  for (let p = 0; p < panels; p++) {
    const u0 = p * du;
    for (let q = 0; q < 8; q++) {
      const u = u0 + du * GL8_X[q];
      const h = Math.max(0, hr - u * u);
      const fp = plasmaFreqMhz(profileNe(layers, h, chiDeg));
      const ratio = fp / freqMhz;
      const n = Math.sqrt(Math.max(1e-12, 1 - ratio * ratio));
      hVirt += du * GL8_W[q] * ((2 * u) / n);
    }
  }

  return {
    freqMhz,
    penetrates: false,
    trueHeightKm: hr,
    virtualHeightKm: hVirt,
    groupDelayMs: (2 * hVirt) / 299.792458,
    xTrueHeightKm: xHr,
    xVirtualHeightKm: xHvirt,
  };
}

export interface IonogramPoint {
  freqMhz: number;
  trueHeightKm: number | null;
  virtualHeightKm: number | null;
  xVirtualHeightKm: number | null;
}

/**
 * Generate full vertical ionogram trace across [fMinMhz, fMaxMhz].
 */
export function generateIonogram(
  layers: ChapmanLayerParams[],
  chiDeg = 0,
  fMinMhz = 1.0,
  fMaxMhz = 15.0,
  steps = 140,
  bMicroT = 0,
): {
  points: IonogramPoint[];
  foPeakMhz: number;
  fxPeakMhz: number;
} {
  // Find profile peak critical frequency
  let maxNe = 0;
  for (let h = 50; h <= 650; h += 1) {
    const v = profileNe(layers, h, chiDeg);
    if (v > maxNe) maxNe = v;
  }
  const foPeakMhz = plasmaFreqMhz(maxNe);
  const fH = gyroFreqMhz(bMicroT);
  const fxPeakMhz = bMicroT > 0 ? 0.5 * (fH + Math.sqrt(fH * fH + 4 * foPeakMhz * foPeakMhz)) : foPeakMhz;

  const points: IonogramPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = fMinMhz + ((fMaxMhz - fMinMhz) * i) / steps;
    const res = verticalSounding(f, layers, chiDeg, bMicroT);
    points.push({
      freqMhz: f,
      trueHeightKm: res.trueHeightKm,
      virtualHeightKm: res.virtualHeightKm,
      xVirtualHeightKm: res.xVirtualHeightKm ?? null,
    });
  }
  return { points, foPeakMhz, fxPeakMhz };
}

/**
 * Extract critical frequencies per layer (foE, foF1, foF2) and overall peak fo.
 */
export function extractCriticalFreqs(
  layers: ChapmanLayerParams[],
  chiDeg = 0,
): { foE: number; foF1: number; foF2: number; foMax: number; hmMaxKm: number } {
  let maxAll = 0;
  let hmMaxKm = 300;
  for (let h = 50; h <= 650; h += 1) {
    const ne = profileNe(layers, h, chiDeg);
    if (ne > maxAll) {
      maxAll = ne;
      hmMaxKm = h;
    }
  }
  const layerPeakFp = (id: 'E' | 'F1' | 'F2') => {
    const l = layers.find((x) => x.id === id);
    if (!l || !l.enabled || l.Nm <= 0) return 0;
    const neAtPeak = profileNe([l], l.hm, chiDeg);
    return plasmaFreqMhz(neAtPeak);
  };
  return {
    foE: layerPeakFp('E'),
    foF1: layerPeakFp('F1'),
    foF2: layerPeakFp('F2'),
    foMax: plasmaFreqMhz(maxAll),
    hmMaxKm,
  };
}
