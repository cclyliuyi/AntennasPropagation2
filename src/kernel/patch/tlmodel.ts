// Transmission-Line Model for rectangular microstrip patch antenna (D1, S1)
// Coordinates: patch resonant length L along x, width W along y, thickness h along z.
// Units: all physical dimensions returned in mm (and SI meters internally).

import { C0 } from '../constants.ts';

export interface PatchDesignResult {
  f0Hz: number;
  f0Ghz: number;
  epsR: number;
  hMm: number;
  lambda0Mm: number;
  lambdaDMm: number;
  WMm: number;
  epsEff: number;
  dLMm: number;
  LeMm: number;
  LMm: number;
  LOverLambdaD: number;
  hOverLambda0: number;
  WOverH: number;
  modelValid: boolean;
  modelWarning: string | null;
}

export interface PatchAnalyzeResult {
  WMm: number;
  LMm: number;
  epsR: number;
  hMm: number;
  epsEff: number;
  dLMm: number;
  LeMm: number;
  f0Hz: number;
  f0Ghz: number;
  lambda0Mm: number;
  hOverLambda0: number;
  modelValid: boolean;
  modelWarning: string | null;
}

export interface WrongLengthComparison {
  halfLambda0Mm: number;      // λ₀/2
  halfLambdaDMm: number;      // λ₀/(2√εr)
  noFringeMm: number;         // c/(2 f₀ √ε_eff)
  correctLMm: number;         // c/(2 f₀ √ε_eff) - 2ΔL
}

/**
 * Hammerstad effective permittivity for microstrip of width W and height h (W/h > 1).
 * Limit: epsR -> 1 => epsEff -> 1 exactly.
 */
export function effectivePermittivity(WMm: number, hMm: number, epsR: number): number {
  if (hMm <= 0) return epsR;
  const ratio = Math.max(WMm / hMm, 1e-6);
  return 0.5 * (epsR + 1) + 0.5 * (epsR - 1) * Math.pow(1 + 12 / ratio, -0.5);
}

/**
 * Hammerstad fringing extension ΔL (mm) at each radiating edge.
 * Limit: h -> 0 => ΔL -> 0 exactly.
 */
export function fringingExtensionMm(WMm: number, hMm: number, epsEff: number): number {
  if (hMm <= 0) return 0;
  const wOverH = WMm / hMm;
  return (
    0.412 *
    hMm *
    ((epsEff + 0.3) * (wOverH + 0.264)) /
    ((epsEff - 0.258) * (wOverH + 0.8))
  );
}

/**
 * Recommended patch width W (mm) for good radiation efficiency without exciting higher transverse modes.
 */
export function recommendedWidthMm(f0Hz: number, epsR: number): number {
  return ((C0 / (2 * f0Hz)) * Math.sqrt(2 / (epsR + 1))) * 1000;
}

/**
 * Transmission-line design: given f0 (Hz), epsR, h (mm), compute W, epsEff, ΔL, L (mm).
 * Validity: h / λ₀ <= 0.05 and W / h > 1.
 */
export function designPatch(f0Hz: number, epsR: number, hMm: number): PatchDesignResult {
  const lambda0Mm = (C0 / f0Hz) * 1000;
  const WMm = recommendedWidthMm(f0Hz, epsR);
  const epsEff = effectivePermittivity(WMm, hMm, epsR);
  const dLMm = fringingExtensionMm(WMm, hMm, epsEff);
  const LeMm = (C0 / (2 * f0Hz * Math.sqrt(epsEff))) * 1000;
  const LMm = LeMm - 2 * dLMm;
  const lambdaDMm = lambda0Mm / Math.sqrt(epsEff);
  const hOverLambda0 = hMm / lambda0Mm;
  const WOverH = hMm > 0 ? WMm / hMm : Infinity;
  const modelValid = hOverLambda0 <= 0.05 && WOverH > 1 && LMm > 0;
  let modelWarning: string | null = null;
  if (hOverLambda0 > 0.05) {
    modelWarning = `h/λ₀ = ${hOverLambda0.toFixed(3)} > 0.05：超出薄基片传输线模型有效范围，表面波与探针电感显著，须全波仿真校核`;
  } else if (WOverH <= 1) {
    modelWarning = `W/h = ${WOverH.toFixed(2)} ≤ 1：Hammerstad 有效介电常数近似精度下降`;
  } else if (LMm <= 0) {
    modelWarning = '基片过厚导致 2ΔL ≥ λ_d/2，物理长度无解';
  }

  return {
    f0Hz,
    f0Ghz: f0Hz / 1e9,
    epsR,
    hMm,
    lambda0Mm,
    lambdaDMm,
    WMm,
    epsEff,
    dLMm,
    LeMm,
    LMm,
    LOverLambdaD: LMm / lambdaDMm,
    hOverLambda0,
    WOverH,
    modelValid,
    modelWarning,
  };
}

/**
 * Inverse analysis: given physical W (mm), L (mm), epsR, h (mm), return resonant frequency f0.
 * Exact inverse of designPatch (P1: analyzePatch(designPatch(f0)) === f0 within 1e-12).
 */
export function analyzePatch(
  WMm: number,
  LMm: number,
  epsR: number,
  hMm: number,
): PatchAnalyzeResult {
  const epsEff = effectivePermittivity(WMm, hMm, epsR);
  const dLMm = fringingExtensionMm(WMm, hMm, epsEff);
  const LeMm = LMm + 2 * dLMm;
  const f0Hz = C0 / (2 * (LeMm * 1e-3) * Math.sqrt(epsEff));
  const lambda0Mm = (C0 / f0Hz) * 1000;
  const hOverLambda0 = hMm / lambda0Mm;
  const WOverH = hMm > 0 ? WMm / hMm : Infinity;
  const modelValid = hOverLambda0 <= 0.05 && WOverH > 1 && LMm > 0;
  const modelWarning =
    hOverLambda0 > 0.05
      ? `h/λ₀ = ${hOverLambda0.toFixed(3)} > 0.05：超出传输线薄基片模型有效范围`
      : null;

  return {
    WMm,
    LMm,
    epsR,
    hMm,
    epsEff,
    dLMm,
    LeMm,
    f0Hz,
    f0Ghz: f0Hz / 1e9,
    lambda0Mm,
    hOverLambda0,
    modelValid,
    modelWarning,
  };
}

/**
 * Three common student mistakes vs correct transmission-line length (G-02, G1 gate).
 */
export function wrongLengthEstimates(f0Hz: number, epsR: number, hMm: number): WrongLengthComparison {
  const d = designPatch(f0Hz, epsR, hMm);
  return {
    halfLambda0Mm: d.lambda0Mm / 2,
    halfLambdaDMm: d.lambda0Mm / (2 * Math.sqrt(epsR)),
    noFringeMm: d.LeMm,
    correctLMm: d.LMm,
  };
}

/**
 * Estimate required epsR to fit a patch resonant length L_target (mm) at f0Hz and thickness hMm.
 * Used by Workshop 7.W physics interceptor ("又小又宽").
 */
export function requiredEpsRForLength(f0Hz: number, targetLMm: number, hMm: number): number {
  let lo = 1.01;
  let hi = 120;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    const L = designPatch(f0Hz, mid, hMm).LMm;
    if (L > targetLMm) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}
