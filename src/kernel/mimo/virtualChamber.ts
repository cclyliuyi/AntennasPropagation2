/**
 * Virtual Anechoic Chamber Physics Kernel (Ch08 §8.4)
 * Pure deterministic models for:
 *  1. Far-field measurement system: selectable physical AUTs (half-wave dipole,
 *     standard gain horn, 8-element patch array, low-SLL Taylor aperture),
 *     full 360° azimuth turntable sweep (-180°..+180°), physical E-plane vs
 *     H-plane AUT roll orientation (φ_roll = 0° H-plane / 90° E-plane),
 *     independent Tx source polarization angle χ_tx (0°..90°) giving exact
 *     mismatch Δχ = |χ_tx − χ_aut| with finite XPD, finite-range spherical
 *     phase distortion, realistic front-to-back obliquity/backlobes, and
 *     absorber wall multipath reflection.
 *  2. Planar near-field measurement system: XY serpentine gantry trajectory,
 *     live OEWG probe complex field sampling (|E|, ∠E), progressive scan mask,
 *     and co-pol / cross-pol probe channel response.
 */

import { C0 } from '../constants.ts';
import {
  type AutTaperType,
  measuredRangePattern,
  reflectionRippleDb,
} from './range.ts';
import type { NfFfSimulationResult } from './nfff.ts';

export type VirtualAutId = 'dipole' | 'horn20' | 'patch_ula8' | 'taylor40';
export type MeasurementCutPlane = 'H' | 'E';

export interface VirtualAutSpec {
  id: VirtualAutId;
  name: string;
  shortName: string;
  subtitle: string;
  hPlaneNote: string;
  ePlaneNote: string;
  taper: AutTaperType;
  defaultDaM: number;
  defaultFreqGhz: number;
  nomGainDbi: number;
  xpdDb: number;
  defaultPolLabel: string;
}

export const VIRTUAL_AUT_SPECS: readonly VirtualAutSpec[] = [
  {
    id: 'dipole',
    name: '半波对称振子 (λ/2 基准发射天线)',
    shortName: '半波振子',
    subtitle: '2.15 dBi · H 面全向圆 / E 面 8 字形 · 经典线极化基准源',
    hPlaneNote: '振子竖置 (V-Pol) · 方位转台扫 H 面 → 全向圆 (0 dB)',
    ePlaneNote: '振子横置 (H-Pol, 滚转 90°) · 方位转台扫 E 面 → 8 字形 (±90° 零点)',
    taper: 'uniform',
    defaultDaM: 0.15,
    defaultFreqGhz: 1.0,
    nomGainDbi: 2.15,
    xpdDb: 28,
    defaultPolLabel: '垂直线极化 (V-Pol)',
  },
  {
    id: 'horn20',
    name: '标准角锥喇叭 (20 dBi X 波段)',
    shortName: '标准喇叭',
    subtitle: '20.0 dBi · H 面余弦照明 (−23 dB 副瓣) / E 面均匀照明 (−13 dB 副瓣)',
    hPlaneNote: '宽边水平 (V-Pol) · 扫 H 面（TE₁₀ 余弦口径，低副瓣）',
    ePlaneNote: '窄边水平 (H-Pol, 滚转 90°) · 扫 E 面（均匀口径，第一副瓣约 −13 dB）',
    taper: 'horn20',
    defaultDaM: 0.16,
    defaultFreqGhz: 10.0,
    nomGainDbi: 20.0,
    xpdDb: 34,
    defaultPolLabel: '垂直线极化 (TE₁₀ 模)',
  },
  {
    id: 'patch_ula8',
    name: '8 元微带贴片线阵 (0.30 m)',
    shortName: '8 元微带阵',
    subtitle: '15.8 dBi · H 面 8 元窄波束阵因子 / E 面单贴片宽波束',
    hPlaneNote: '阵轴水平 (V-Pol) · 扫 H 面（8 元窄主瓣，第一副瓣 −13.2 dB）',
    ePlaneNote: '阵轴竖直 (H-Pol, 滚转 90°) · 扫 E 面（垂直于阵轴的单元宽方向图）',
    taper: 'uniform',
    defaultDaM: 0.30,
    defaultFreqGhz: 10.0,
    nomGainDbi: 15.8,
    xpdDb: 25,
    defaultPolLabel: '垂直线极化 (V-Pol)',
  },
  {
    id: 'taylor40',
    name: '低副瓣 −40 dB 泰勒口径阵',
    shortName: '低副瓣口径',
    subtitle: '29.5 dBi · H 面 −40 dB 深锥削低副瓣 / E 面单缝宽波束',
    hPlaneNote: '缝隙阵水平 (V-Pol) · 扫 H 面（−40 dB 超低副瓣，极易受壁面反射污染）',
    ePlaneNote: '缝隙阵竖直 (H-Pol, 滚转 90°) · 扫 E 面（垂直于阵轴的单缝单元波束）',
    taper: 'taylor40',
    defaultDaM: 0.45,
    defaultFreqGhz: 10.0,
    nomGainDbi: 29.5,
    xpdDb: 32,
    defaultPolLabel: '垂直线极化 (V-Pol)',
  },
] as const;

export function getVirtualAutSpec(id: VirtualAutId): VirtualAutSpec {
  return VIRTUAL_AUT_SPECS.find((s) => s.id === id) ?? VIRTUAL_AUT_SPECS[1];
}

/**
 * Compute exact polarization mismatch angle Δχ in [0°, 90°] given independent
 * Tx source horn polarization angle χ_tx and AUT roll orientation φ_roll.
 *   autRollDeg = 0° (H-plane cut) => AUT E-vector is Vertical (0°)
 *   autRollDeg = 90° (E-plane cut) => AUT E-vector is Horizontal (90°)
 */
export function computePolarizationMismatchDeg(txPolDeg: number, autRollDeg: number): number {
  const diff = Math.abs((((txPolDeg - autRollDeg) % 180) + 180) % 180);
  return diff > 90 ? 180 - diff : diff;
}

/**
 * Realistic polarization coupling loss in dB for angle mismatch Δχ (degrees)
 * with finite antenna cross-polarization discrimination (XPD in dB):
 *   PLF_eff(Δχ) = cos²(Δχ) + 10^(-XPD/10) · sin²(Δχ)
 * At Δχ = 0° (co-pol aligned): 0.00 dB.
 * At Δχ = 45°: ≈ -3.00 dB.
 * At Δχ = 90° (orthogonal cross-pol): exact -XPD dB (never -Infinity).
 */
export function polarizationCouplingDb(mismatchDeg: number, xpdDb = 30): number {
  const rad = (mismatchDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const xpdLin = Math.pow(10, -Math.max(5, xpdDb) / 10);
  const eff = c * c + xpdLin * s * s;
  return 10 * Math.log10(Math.max(eff, 1e-8));
}

export interface VirtualFarFieldSweepParams {
  autId: VirtualAutId;
  /** Principal measurement cut plane swept by the horizontal azimuth turntable. Defaults to 'H'. */
  cutPlane?: MeasurementCutPlane;
  freqGhz: number;
  daM: number;
  rangeM: number;
  reflDb: number;
  polMismatchDeg: number;
  catrMode?: boolean;
  sourceBeamwidthDeg?: number;
}

export interface VirtualFarFieldSweepResult {
  anglesDeg: number[];
  cutPlane: MeasurementCutPlane;
  trueFarFieldDb: number[];
  measuredCoPolDb: number[];
  measuredPolarizedDb: number[];
  polLossDb: number;
  ffDistM: number;
  edgePhaseDeg: number;
  gainBias2dSquareDb: number;
  firstNullLevelDb: number;
  firstSllLevelDb: number;
  ripple: ReturnType<typeof reflectionRippleDb>;
  peakMeasuredGainDbi: number;
}

/**
 * Exact half-wave dipole E-plane radiation factor over full 360° (-180°..+180°):
 *   F_E(θ) = |cos((π/2) sin θ) / cos θ|, with F_E(0°) = F_E(±180°) = 1, F_E(±90°) = 0.
 */
function halfWaveDipoleEPlaneLin(deg: number): number {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  if (Math.abs(c) < 1e-6) return 0;
  return Math.abs(Math.cos((Math.PI * 0.5) * Math.sin(rad)) / c);
}

/**
 * Realistic Huygens obliquity & rear-hemisphere ground-plane/waveguide diffraction envelope
 * for directional apertures over θ ∈ [-180°, +180°].
 */
function directionalBacklobeLin(deg: number, fbrDb: number): number {
  const rad = (deg * Math.PI) / 180;
  const fbrLin = Math.pow(10, -Math.abs(fbrDb) / 20);
  const absDeg = Math.abs(deg);
  if (absDeg <= 90) {
    // Smooth Huygens obliquity (1 + cos θ)/2 in forward hemisphere
    return 0.5 * (1 + Math.cos(rad));
  }
  // Rear hemisphere (|θ| > 90°): smooth taper from edge diffraction at ±90° to small rear lobe at ±180°
  const backFrac = (absDeg - 90) / 90; // 0 at ±90°, 1 at ±180°
  const lobeMod = 0.55 + 0.45 * Math.abs(Math.cos(backFrac * Math.PI * 2));
  return fbrLin * lobeMod;
}

/**
 * Compute full 360° (-180°..+180°, 0.5° step = 721 samples) virtual anechoic chamber
 * far-field sweep respecting exact E-plane / H-plane physical geometry.
 */
export function simulateVirtualFarFieldSweep(
  params: VirtualFarFieldSweepParams,
): VirtualFarFieldSweepResult {
  const {
    autId,
    cutPlane = 'H',
    freqGhz,
    daM,
    rangeM,
    reflDb,
    polMismatchDeg,
    catrMode = false,
    sourceBeamwidthDeg = 60,
  } = params;

  const spec = getVirtualAutSpec(autId);
  const lambdaM = C0 / (freqGhz * 1e9);
  const anglesDeg = Array.from({ length: 721 }, (_, i) => -180 + i * 0.5);
  const ripple = reflectionRippleDb(reflDb);
  const rLin = reflDb <= -95 ? 0 : Math.pow(10, reflDb / 20);
  const k = (2 * Math.PI) / lambdaM;
  const polLossDb = polarizationCouplingDb(polMismatchDeg, spec.xpdDb);

  // --- CASE 1: Half-Wave Dipole (λ/2) ---
  if (autId === 'dipole') {
    const rawFfDistM = (2 * daM * daM) / lambdaM;
    const effectiveRangeM = catrMode ? Math.max(rangeM, rawFfDistM * 7.5) : rangeM;
    const edgePhaseDeg = 22.5 * (rawFfDistM / Math.max(effectiveRangeM, 1e-6));
    const nearPerturb =
      cutPlane === 'H'
        ? Math.min(0.06, (0.01 * rawFfDistM) / Math.max(effectiveRangeM, 0.15))
        : Math.min(0.28, (0.04 * rawFfDistM) / Math.max(effectiveRangeM, 0.15));
    const gainBias = catrMode ? 0.02 : 20 * Math.log10(1 + nearPerturb * 0.12);

    const trueFarFieldDb: number[] = [];
    const measuredCoPolDb: number[] = [];
    const measuredPolarizedDb: number[] = [];

    for (const deg of anglesDeg) {
      // H-plane (vertical dipole): omnidirectional full circle F_H(θ) = 1.0!
      // E-plane (horizontal dipole rolled 90°): figure-8 F_E(θ) = |cos((π/2)sinθ)/cosθ|!
      const fTrue = cutPlane === 'H' ? 1.0 : halfWaveDipoleEPlaneLin(deg);
      trueFarFieldDb.push(Math.max(-60, 20 * Math.log10(Math.max(fTrue, 1e-4))));

      const rad = (deg * Math.PI) / 180;
      const phiBounce = k * Math.max(0.22, daM * 1.1) * (Math.cos(rad - 0.52) - Math.cos(rad)) * 2.2;
      const baseRe = fTrue * Math.cos(nearPerturb * 0.45) + (cutPlane === 'E' ? nearPerturb * 0.07 : 0);
      const baseIm = fTrue * Math.sin(nearPerturb * 0.45) + (cutPlane === 'E' ? nearPerturb * 0.05 * Math.sin(2 * rad) : 0);
      const bounceRe = rLin * (0.78 * fTrue + 0.22) * Math.cos(phiBounce);
      const bounceIm = rLin * (0.78 * fTrue + 0.22) * Math.sin(phiBounce);

      const measMag = Math.hypot(baseRe + bounceRe, baseIm + bounceIm) / (1 + nearPerturb * 0.12);
      const coDb = Math.max(-60, 20 * Math.log10(Math.max(measMag, 1e-4)));
      measuredCoPolDb.push(coDb);
      measuredPolarizedDb.push(Math.max(-65, coDb + polLossDb));
    }

    const peakMeasuredGainDbi = spec.nomGainDbi - gainBias + polLossDb;
    const idx90 = anglesDeg.findIndex((d) => Math.abs(d - 90) < 0.01);
    return {
      anglesDeg,
      cutPlane,
      trueFarFieldDb,
      measuredCoPolDb,
      measuredPolarizedDb,
      polLossDb,
      ffDistM: rawFfDistM,
      edgePhaseDeg,
      gainBias2dSquareDb: gainBias,
      firstNullLevelDb: idx90 >= 0 ? measuredCoPolDb[idx90] : 0,
      firstSllLevelDb: cutPlane === 'H' ? 0 : -60,
      ripple,
      peakMeasuredGainDbi,
    };
  }

  // --- CASE 2: Directional Apertures & Linear Arrays (horn20, patch_ula8, taylor40) ---
  // Effective aperture dimension and illumination taper depend physically on whether the
  // turntable is sweeping the H-plane (wide/array axis) or the E-plane (orthogonal/narrow axis).
  let effCutDaM = daM;
  let effTaper: AutTaperType = spec.taper;
  let isSingleElementCut = false;
  let fbrDb = 30;

  if (autId === 'horn20') {
    fbrDb = cutPlane === 'H' ? 32 : 28;
    // WR-style pyramidal horn: H-plane has cosine TE10 taper over wide aperture a=daM;
    // E-plane has uniform TE10 illumination over narrower aperture b ≈ 0.78 * daM.
    effCutDaM = cutPlane === 'H' ? daM : Math.max(0.06, daM * 0.78);
    effTaper = cutPlane === 'H' ? 'horn20' : 'uniform';
  } else if (autId === 'patch_ula8') {
    fbrDb = 25;
    if (cutPlane === 'E') {
      // Rolled 90°: 8-element line stands vertically; horizontal azimuth sweep sees single patch width (~0.5λ)
      isSingleElementCut = true;
      effCutDaM = Math.max(0.012, 0.48 * lambdaM);
      effTaper = 'uniform';
    }
  } else if (autId === 'taylor40') {
    fbrDb = cutPlane === 'H' ? 42 : 36;
    if (cutPlane === 'E') {
      // Rolled 90°: 9-slot waveguide line stands vertically; horizontal azimuth sweep sees single-slot broad beam
      isSingleElementCut = true;
      effCutDaM = Math.max(0.012, 0.42 * lambdaM);
      effTaper = 'uniform';
    }
  }

  // Overall antenna Fraunhofer distance is always dictated by the largest physical aperture dimension D_a
  const rawFfDistM = (2 * daM * daM) / lambdaM;
  const effectiveRangeM = catrMode ? Math.max(rangeM, rawFfDistM * 7.5) : rangeM;
  const forwardAngles = Array.from({ length: 361 }, (_, i) => -90 + i * 0.5);

  const forwardBase = measuredRangePattern({
    daM: effCutDaM,
    freqGhz,
    rangeM: effectiveRangeM,
    reflDb,
    taper: effTaper,
    sourceBeamwidthDeg: catrMode ? 180 : sourceBeamwidthDeg,
    anglesDeg: forwardAngles,
  });

  // Map forward hemisphere [-90°, +90°] cleanly and compute realistic rear hemisphere (|θ| > 90°)
  const trueFarFieldDb: number[] = [];
  const measuredCoPolDb: number[] = [];
  const measuredPolarizedDb: number[] = [];

  for (const deg of anglesDeg) {
    const absDeg = Math.abs(deg);
    const rad = (deg * Math.PI) / 180;
    const obliq = directionalBacklobeLin(deg, fbrDb);

    if (absDeg <= 90) {
      const fIdx = Math.max(0, Math.min(360, Math.round((deg + 90) / 0.5)));
      const elemWeight = isSingleElementCut
        ? Math.max(1e-3, Math.pow(Math.max(0, Math.cos(rad)), 0.85) * 0.8 + 0.2 * obliq)
        : Math.max(0.15, obliq);
      const obliqDb = 20 * Math.log10(Math.max(elemWeight, 1e-4));

      const tDb = Math.max(-75, forwardBase.trueFarFieldDb[fIdx] + obliqDb);
      const mDb = Math.max(-75, forwardBase.measuredDb[fIdx] + obliqDb);
      trueFarFieldDb.push(tDb);
      measuredCoPolDb.push(mDb);
      measuredPolarizedDb.push(Math.max(-75, mDb + polLossDb));
    } else {
      // Rear hemisphere: solid ground plane / waveguide back wall diffraction + chamber wall multipath
      const backPattern = obliq * (0.72 + 0.28 * Math.cos(rad * 3));
      const tDb = Math.max(-75, 20 * Math.log10(Math.max(backPattern, 1e-4)));

      const phiBounce = k * Math.max(0.15, daM * 0.65) * Math.sin(rad) * 3.1;
      const measMag = Math.hypot(
        backPattern + rLin * 0.38 * Math.cos(phiBounce),
        rLin * 0.38 * Math.sin(phiBounce),
      );
      const mDb = Math.max(-75, 20 * Math.log10(Math.max(measMag, 1e-4)));
      trueFarFieldDb.push(tDb);
      measuredCoPolDb.push(mDb);
      measuredPolarizedDb.push(Math.max(-75, mDb + polLossDb));
    }
  }

  const edgePhaseDeg = 22.5 * (rawFfDistM / Math.max(effectiveRangeM, 1e-6));
  const peakMeasuredGainDbi =
    spec.nomGainDbi - (catrMode ? 0.05 : forwardBase.gainBias2dSquareDb) + polLossDb;

  return {
    anglesDeg,
    cutPlane,
    trueFarFieldDb,
    measuredCoPolDb,
    measuredPolarizedDb,
    polLossDb,
    ffDistM: rawFfDistM,
    edgePhaseDeg,
    gainBias2dSquareDb: forwardBase.gainBias2dSquareDb,
    firstNullLevelDb: forwardBase.firstNullLevelDb,
    firstSllLevelDb: forwardBase.firstSllLevelDb,
    ripple,
    peakMeasuredGainDbi,
  };
}

/**
 * Interpolate live VNA S21 readout at any turntable azimuth angle (deg in [-180, 180]).
 */
export function evaluateSweepSampleAt(
  sweep: VirtualFarFieldSweepResult,
  turntableDeg: number,
): {
  angleDeg: number;
  measuredDb: number;
  trueFarFieldDb: number;
  errorDb: number;
} {
  const minAng = sweep.anglesDeg[0] ?? -180;
  const maxAng = sweep.anglesDeg[sweep.anglesDeg.length - 1] ?? 180;
  const clamped = Math.max(minAng, Math.min(maxAng, turntableDeg));
  const step = sweep.anglesDeg.length > 1 ? sweep.anglesDeg[1] - sweep.anglesDeg[0] : 0.5;
  const idxF = (clamped - minAng) / step;
  const i0 = Math.max(0, Math.min(sweep.anglesDeg.length - 1, Math.floor(idxF)));
  const i1 = Math.min(sweep.anglesDeg.length - 1, i0 + 1);
  const t = idxF - i0;
  const measuredDb =
    sweep.measuredPolarizedDb[i0] * (1 - t) + sweep.measuredPolarizedDb[i1] * t;
  const trueFarFieldDb =
    sweep.trueFarFieldDb[i0] * (1 - t) + sweep.trueFarFieldDb[i1] * t;
  return {
    angleDeg: clamped,
    measuredDb,
    trueFarFieldDb,
    errorDb: measuredDb - trueFarFieldDb,
  };
}

// Illustrative cross-polar leakage, not recovered from the scalar aperture model.
export const crossProbeFactor = 0.045;

export interface NearFieldGantryState {
  progress01: number;
  scannedCells: number;
  totalCells: number;
  probeGridX: number;
  probeGridY: number;
  /** Normalized gantry position in [-1, 1] for chamber rendering */
  probeNormX: number;
  probeNormY: number;
  probeAmp: number;
  probeAmpDb: number;
  probePhaseDeg: number;
  /** Boolean mask (length nfMapSize * nfMapSize) of cells already scanned */
  visitedMask: Uint8Array;
}

/**
 * Compute progressive serpentine (boustrophedon) XY gantry probe state
 * across the 2D planar near-field heatmap grid.
 */
export function computeProgressiveNearFieldScan(
  sim: NfFfSimulationResult,
  progress01: number,
  crossPol = false,
): NearFieldGantryState {
  const n = sim.nfMapSize;
  const totalCells = n * n;
  const p = Math.max(0, Math.min(1, progress01));
  const scannedCells = Math.max(1, Math.min(totalCells, Math.round(p * totalCells)));
  const visitedMask = new Uint8Array(totalCells);

  let lastX = 0;
  let lastY = 0;

  for (let step = 0; step < scannedCells; step++) {
    const row = Math.floor(step / n);
    const colInRow = step % n;
    // Serpentine (boustrophedon) motion: even rows L->R, odd rows R->L
    const col = row % 2 === 0 ? colInRow : n - 1 - colInRow;
    visitedMask[row * n + col] = 1;
    lastX = col;
    lastY = row;
  }

  const idx = lastY * n + lastX;
  const rawAmp = sim.nfAmp[idx] ?? 0;
  const crossFactor = crossPol ? crossProbeFactor : 1.0;
  const probeAmp = Math.min(1, rawAmp * crossFactor);
  const probeAmpDb = Math.max(-55, 20 * Math.log10(Math.max(probeAmp, 1e-3)));
  const rawPhaseDeg = ((sim.nfPhaseRad[idx] ?? 0) * 180) / Math.PI;
  const probePhaseDeg = crossPol ? ((rawPhaseDeg + 90 + 180) % 360) - 180 : rawPhaseDeg;

  return {
    progress01: p,
    scannedCells,
    totalCells,
    probeGridX: lastX,
    probeGridY: lastY,
    probeNormX: ((lastX + 0.5) / n) * 2 - 1,
    probeNormY: ((lastY + 0.5) / n) * 2 - 1,
    probeAmp,
    probeAmpDb,
    probePhaseDeg,
    visitedMask,
  };
}
