/**
 * Chapman Layer & Illustrative Diurnal Ionosphere Profile Model
 * Reference: Davies "Ionospheric Radio", Chapter 11 Spec §3.1, §8 S1, §9.1, Appendix A G-03/G-09
 *
 * IRON RULE #2 & #3:
 * All electron density profiles here are TEACHING / ILLUSTRATIVE models (superposed Chapman layers).
 * Real-world ionospheric forecasting must consult live ionosondes, IRI, or ITU-R P.1239 / P.533.
 */

export type IonoLayerId = 'D' | 'E' | 'F1' | 'F2';
export type SeasonId = 'equinox' | 'summer' | 'winter';

export interface ChapmanLayerParams {
  id: IonoLayerId;
  enabled: boolean;
  Nm: number;  // m^-3 peak electron density at chi = 0 (or direct manual peak)
  hm: number;  // km peak height at chi = 0
  H: number;   // km scale height
}

export interface DiurnalModelParams {
  localTimeH: number;   // 0..24 h
  latDeg: number;       // 0..70 deg
  season: SeasonId;     // equinox (0°), summer (+23.44°), winter (-23.44°)
  activity: number;     // 0..1 (0.5 -> nominal 1.0x)
  f2NightHold: boolean; // A1 switch: true keeps realistic F2 night persistence; false uses pure Chapman
  fdMhz?: number;       // daytime F2 fo peak at 14:00 (default 9.0 MHz)
  fnMhz?: number;       // nighttime F2 fo floor at 02:00 (default 4.0 MHz)
  layerToggles?: Partial<Record<IonoLayerId, boolean>>;
}

export const CHAPMAN_SHAPE_FACTOR = Math.sqrt(2 * Math.PI * Math.E); // 4.132731354122493
export const TECU = 1e16; // 1 TECU = 10^16 electrons / m^2

export const SEASON_DECL_DEG: Record<SeasonId, number> = {
  equinox: 0,
  summer: 23.44,
  winter: -23.44,
};

export const DEFAULT_NOON_LAYERS: ChapmanLayerParams[] = [
  { id: 'D', enabled: true, Nm: 1.0e9, hm: 80, H: 5 },
  { id: 'E', enabled: true, Nm: 1.5e11, hm: 110, H: 10 },
  { id: 'F1', enabled: true, Nm: 2.5e11, hm: 180, H: 25 },
  { id: 'F2', enabled: true, Nm: 1.0e12, hm: 300, H: 50 },
];

export const SINGLE_F2_LAYER: ChapmanLayerParams[] = [
  { id: 'D', enabled: false, Nm: 1.0e9, hm: 80, H: 5 },
  { id: 'E', enabled: false, Nm: 1.5e11, hm: 110, H: 10 },
  { id: 'F1', enabled: false, Nm: 2.5e11, hm: 180, H: 25 },
  { id: 'F2', enabled: true, Nm: 1.0e12, hm: 300, H: 50 },
];

/**
 * Solar zenith angle chi (degrees) at given latitude (deg), solar declination (deg), and local time (0..24 h).
 * cos(chi) = sin(lat)*sin(decl) + cos(lat)*cos(decl)*cos(15° * (t - 12))
 */
export function solarZenithDeg(latDeg: number, declDeg: number, localTimeH: number): number {
  const lat = (latDeg * Math.PI) / 180;
  const decl = (declDeg * Math.PI) / 180;
  const ha = (((localTimeH - 12) * 15) * Math.PI) / 180;
  const cosChi = Math.max(-1, Math.min(1, Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha)));
  return (Math.acos(cosChi) * 180) / Math.PI;
}

/**
 * Alpha-Chapman electron density N_e(h) for a single layer at solar zenith angle chiDeg.
 * D1-s4: N_e(z, chi) = N_m * exp(0.5 * (1 - z - sec(chi) * exp(-z))),  z = (h - h_m) / H
 * For chiDeg >= 89.5°, returns 0 (pure solar-controlled Chapman layer).
 */
export function chapmanLayerNe(
  hKm: number,
  layer: Pick<ChapmanLayerParams, 'Nm' | 'hm' | 'H'>,
  chiDeg = 0,
): number {
  if (layer.Nm <= 0 || layer.H <= 0 || hKm < 0) return 0;
  if (chiDeg >= 89.9) return 0;
  const cosChi = Math.cos((chiDeg * Math.PI) / 180);
  if (cosChi <= 1e-4) return 0;
  const secChi = 1 / cosChi;
  const z = (hKm - layer.hm) / layer.H;
  // Prevent overflow in exp(-z) when h << hm
  if (z < -40) return 0;
  const expNegZ = Math.exp(-z);
  const exponent = 0.5 * (1 - z - secChi * expNegZ);
  if (exponent < -700) return 0;
  return layer.Nm * Math.exp(exponent);
}

/**
 * Peak height and peak density of an alpha-Chapman layer as a function of solar zenith angle chiDeg (D1-s5).
 */
export function chapmanPeak(
  layer: Pick<ChapmanLayerParams, 'Nm' | 'hm' | 'H'>,
  chiDeg: number,
): { hmPeakKm: number; NmPeak: number; fpPeakRatio: number } {
  if (chiDeg >= 89.9) {
    return { hmPeakKm: layer.hm, NmPeak: 0, fpPeakRatio: 0 };
  }
  const cosChi = Math.cos((chiDeg * Math.PI) / 180);
  const secChi = 1 / cosChi;
  return {
    hmPeakKm: layer.hm + layer.H * Math.log(secChi),
    NmPeak: layer.Nm * Math.sqrt(cosChi),
    fpPeakRatio: Math.pow(cosChi, 0.25),
  };
}

/**
 * Compute diurnal F2 critical frequency foF2(t) in MHz (Spec §8 S1 & G-09):
 * foF2(t) = fn + (fd - fn) * [0.5 * (1 + cos(2*pi*(t - 14)/24))]^1.5
 */
export function diurnalFoF2Mhz(localTimeH: number, fdMhz = 9.0, fnMhz = 4.0): number {
  const phase = (2 * Math.PI * (localTimeH - 14)) / 24;
  const wave = 0.5 * (1 + Math.cos(phase));
  return fnMhz + (fdMhz - fnMhz) * Math.pow(Math.max(0, wave), 1.5);
}

/**
 * Build effective zenith-equivalent (chi=0) Chapman layer stack for the illustrative diurnal model.
 * Returned layers can be evaluated directly with chiDeg = 0 because chi/time effects are already baked
 * into each layer's effective (Nm, hm, H).
 */
export function buildDiurnalLayers(params: DiurnalModelParams): {
  chiDeg: number;
  layers: ChapmanLayerParams[];
  foF2TargetMhz: number;
} {
  const {
    localTimeH,
    latDeg,
    season,
    activity,
    f2NightHold,
    fdMhz = 9.0,
    fnMhz = 4.0,
    layerToggles,
  } = params;

  const declDeg = SEASON_DECL_DEG[season];
  const chiDeg = solarZenithDeg(latDeg, declDeg, localTimeH);
  const isDay = chiDeg < 89.5;

  // Solar activity scaling (Spec §8 S1: 0..1 -> F2 0.4..2.0 with 0.5 -> 1.0; E/F1 0.8..1.3 with 0.5 -> 1.0)
  const f2ActScale = activity <= 0.5 ? 0.4 + (activity / 0.5) * 0.6 : 1.0 + ((activity - 0.5) / 0.5) * 1.0;
  const ef1ActScale = activity <= 0.5 ? 0.8 + (activity / 0.5) * 0.2 : 1.0 + ((activity - 0.5) / 0.5) * 0.3;

  // D layer
  const dBase = DEFAULT_NOON_LAYERS[0];
  const dPeak = isDay ? chapmanPeak({ ...dBase, Nm: dBase.Nm * ef1ActScale }, chiDeg) : { hmPeakKm: dBase.hm, NmPeak: 0 };

  // E layer (night residual = 1% of daytime peak)
  const eBase = DEFAULT_NOON_LAYERS[1];
  const ePeak = isDay
    ? chapmanPeak({ ...eBase, Nm: eBase.Nm * ef1ActScale }, chiDeg)
    : { hmPeakKm: eBase.hm + 12, NmPeak: eBase.Nm * ef1ActScale * 0.01 };

  // F1 layer (vanishes at night)
  const f1Base = DEFAULT_NOON_LAYERS[2];
  const f1Peak = isDay ? chapmanPeak({ ...f1Base, Nm: f1Base.Nm * ef1ActScale }, chiDeg) : { hmPeakKm: f1Base.hm, NmPeak: 0 };

  // F2 layer
  const f2Base = DEFAULT_NOON_LAYERS[3];
  let f2Nm: number;
  let f2Hm: number;
  let foF2TargetMhz: number;

  if (f2NightHold) {
    const baseFo = diurnalFoF2Mhz(localTimeH, fdMhz, fnMhz);
    // Scale Nm by solar activity -> fo scales by sqrt(f2ActScale)
    const rawNm = (baseFo * 1e6) * (baseFo * 1e6) / 80.6163827;
    f2Nm = rawNm * f2ActScale;
    foF2TargetMhz = baseFo * Math.sqrt(f2ActScale);
    // Peak height rises by up to +50 km at night (02:00)
    const nightWeight = 1 - Math.pow(0.5 * (1 + Math.cos((2 * Math.PI * (localTimeH - 14)) / 24)), 1.5);
    f2Hm = f2Base.hm + 50 * nightWeight;
  } else {
    const p = chapmanPeak({ ...f2Base, Nm: f2Base.Nm * f2ActScale }, chiDeg);
    f2Nm = p.NmPeak;
    f2Hm = p.hmPeakKm;
    foF2TargetMhz = 8.97866275e-6 * Math.sqrt(Math.max(0, f2Nm));
  }

  const layers: ChapmanLayerParams[] = [
    {
      id: 'D',
      enabled: layerToggles?.D ?? true,
      Nm: dPeak.NmPeak,
      hm: dPeak.hmPeakKm,
      H: dBase.H,
    },
    {
      id: 'E',
      enabled: layerToggles?.E ?? true,
      Nm: ePeak.NmPeak,
      hm: ePeak.hmPeakKm,
      H: eBase.H,
    },
    {
      id: 'F1',
      enabled: layerToggles?.F1 ?? true,
      Nm: f1Peak.NmPeak,
      hm: f1Peak.hmPeakKm,
      H: f1Base.H,
    },
    {
      id: 'F2',
      enabled: layerToggles?.F2 ?? true,
      Nm: f2Nm,
      hm: f2Hm,
      H: f2Base.H,
    },
  ];

  return { chiDeg, layers, foF2TargetMhz };
}

/**
 * Evaluate superposed electron density N_e(h) in m^-3 from a layer stack.
 */
export function profileNe(layers: ChapmanLayerParams[], hKm: number, chiDeg = 0): number {
  let sum = 0;
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (!l.enabled || l.Nm <= 0) continue;
    sum += chapmanLayerNe(hKm, l, chiDeg);
  }
  return sum;
}

/**
 * Pre-sampled 1-km electron density lookup table (0..1400 km) for fast ray tracing and VTEC integration.
 * Uses smooth cubic Hermite interpolation so dn/dr is continuous across altitudes.
 */
export interface ProfileLUT {
  hMinKm: number;
  hMaxKm: number;
  stepKm: number;
  ne: Float64Array;
  maxNe: number;
  peakHeightKm: number;
  foPeakMhz: number;
}

export function buildProfileLUT(
  layers: ChapmanLayerParams[],
  chiDeg = 0,
  hMaxKm = 1400,
  stepKm = 1.0,
): ProfileLUT {
  const count = Math.floor(hMaxKm / stepKm) + 1;
  const ne = new Float64Array(count);
  let maxNe = 0;
  let peakHeightKm = 300;
  for (let i = 0; i < count; i++) {
    const h = i * stepKm;
    const val = profileNe(layers, h, chiDeg);
    ne[i] = val;
    if (val > maxNe) {
      maxNe = val;
      peakHeightKm = h;
    }
  }
  const foPeakMhz = 8.97866275e-6 * Math.sqrt(Math.max(0, maxNe));
  return { hMinKm: 0, hMaxKm, stepKm, ne, maxNe, peakHeightKm, foPeakMhz };
}

/**
 * Sample N_e(h) and dN_e/dh (m^-3 / km) smoothly from LUT using Catmull-Rom / cubic interpolation.
 */
export function sampleProfileLUT(lut: ProfileLUT, hKm: number): { ne: number; dNedhKm: number } {
  if (hKm <= 0 || hKm >= lut.hMaxKm) {
    return { ne: 0, dNedhKm: 0 };
  }
  const f = hKm / lut.stepKm;
  const i = Math.floor(f);
  const t = f - i;
  const n = lut.ne.length;
  const i0 = Math.max(0, i - 1);
  const i1 = Math.min(n - 1, i);
  const i2 = Math.min(n - 1, i + 1);
  const i3 = Math.min(n - 1, i + 2);

  const y0 = lut.ne[i0];
  const y1 = lut.ne[i1];
  const y2 = lut.ne[i2];
  const y3 = lut.ne[i3];

  // Catmull-Rom spline
  const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
  const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
  const a2 = -0.5 * y0 + 0.5 * y2;
  const a3 = y1;

  const neVal = Math.max(0, ((a0 * t + a1) * t + a2) * t + a3);
  const dNedhKm = ((3 * a0 * t + 2 * a1) * t + a2) / lut.stepKm;
  return { ne: neVal, dNedhKm };
}

/**
 * Compute Vertical TEC (TECU) by numerical Simpson/trapezoidal integration up to 1500 km,
 * plus split below and above peak height (G-03: total 20.66, bottomside 6.56, topside 14.11).
 */
export function computeVtec(
  layers: ChapmanLayerParams[],
  chiDeg = 0,
  hMaxKm = 1500,
): { totalTecu: number; belowPeakTecu: number; abovePeakTecu: number; peakHeightKm: number; peakNe: number } {
  const dhKm = 0.5;
  const steps = Math.round(hMaxKm / dhKm);
  let peakNe = 0;
  let peakIdx = 0;
  const vals = new Float64Array(steps + 1);

  for (let i = 0; i <= steps; i++) {
    const v = profileNe(layers, i * dhKm, chiDeg);
    vals[i] = v;
    if (v > peakNe) {
      peakNe = v;
      peakIdx = i;
    }
  }

  let below = 0;
  let above = 0;
  const dhM = dhKm * 1000;
  for (let i = 0; i < steps; i++) {
    const seg = 0.5 * (vals[i] + vals[i + 1]) * dhM;
    if (i < peakIdx) {
      below += seg;
    } else {
      above += seg;
    }
  }

  return {
    totalTecu: (below + above) / TECU,
    belowPeakTecu: below / TECU,
    abovePeakTecu: above / TECU,
    peakHeightKm: peakIdx * dhKm,
    peakNe,
  };
}
