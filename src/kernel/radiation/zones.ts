/**
 * Chapter 2 Field Region Boundaries Calculator (Reactive Near / Fresnel / Fraunhofer)
 * Reference: Spec §7.4 D4, §8 S5, §9.1, Appendix A G-05 & G-11.
 */

import { C0 } from '../constants.ts';

/** Exact theoretical coefficient sqrt(2 / (3 * sqrt(3))) = 0.6204032394... (D4-s4) */
export const FRESNEL_INNER_COEFF = Math.sqrt(2 / (3 * Math.sqrt(3)));

export interface FieldZoneBoundaries {
  daM: number;
  freqHz: number;
  lambdaM: number;
  daOverLambda: number;
  /** Reactive / Radiating near-field boundary R_1 = 0.6204 * sqrt(D_a^3 / λ) */
  r1M: number;
  /** Fraunhofer phase boundary R_2 = 2 D_a² / λ (22.5° phase error) */
  r2M: number;
  /** Induction residual boundary R_λ = 1.6 λ (1/kr ≤ 0.1) */
  rLambdaM: number;
  /** Amplitude consistency boundary R_D = 5 D_a */
  rDM: number;
  /** Radian sphere r_c = λ / (2π) (kr = 1) */
  rcM: number;
  /** Electrically small criterion: D_a / λ < 0.1 (where R_1 > R_2 and Fresnel zone collapses) */
  isElectricallySmall: boolean;
  /** Effective reactive near-field outer boundary */
  reactiveEndM: number;
  /** True far-field start = max(R_2, 1.6λ, 5D_a) */
  farStartM: number;
  /** Which criterion governs farStartM */
  governingCriterion: 'phase_2D2' | 'induction_1.6lam' | 'amp_5D';
  /** Edge phase error (degrees) at a given test distance, computed via helper */
}

export function fieldZoneBoundaries(daM: number, freqHz: number): FieldZoneBoundaries {
  const da = Math.max(1e-6, daM);
  const f = Math.max(1, freqHz);
  const lambdaM = C0 / f;
  const daOverLambda = da / lambdaM;

  const r1M = FRESNEL_INNER_COEFF * Math.sqrt((da * da * da) / lambdaM);
  const r2M = (2 * da * da) / lambdaM;
  const rLambdaM = 1.6 * lambdaM;
  const rDM = 5 * da;
  const rcM = lambdaM / (2 * Math.PI);

  const isElectricallySmall = daOverLambda < 0.1;
  const farStartM = Math.max(r2M, rLambdaM, rDM);

  let governingCriterion: FieldZoneBoundaries['governingCriterion'];
  if (r2M >= rLambdaM && r2M >= rDM) {
    governingCriterion = 'phase_2D2';
  } else if (rLambdaM >= rDM) {
    governingCriterion = 'induction_1.6lam';
  } else {
    governingCriterion = 'amp_5D';
  }

  const reactiveEndM = isElectricallySmall ? rcM : Math.min(r1M, farStartM);

  return {
    daM: da,
    freqHz: f,
    lambdaM,
    daOverLambda,
    r1M,
    r2M,
    rLambdaM,
    rDM,
    rcM,
    isElectricallySmall,
    reactiveEndM,
    farStartM,
    governingCriterion,
  };
}

/**
 * Quadratic phase error (degrees) at broadside for aperture D_a at distance r:
 *   Δφ = k D_a² / (8 r) = π D_a² / (4 λ r) rad = 45° * (D_a² / (λ r)) = 22.5° * (R_2 / r)
 */
export function edgePhaseErrorDeg(daM: number, freqHz: number, distM: number): number {
  const { r2M } = fieldZoneBoundaries(daM, freqHz);
  return 22.5 * (r2M / Math.max(1e-9, distM));
}

/**
 * Classify a specific observation distance distM into one of the three field zones.
 */
export function classifyFieldZone(
  daM: number,
  freqHz: number,
  distM: number,
): 'reactive' | 'fresnel' | 'far' {
  const z = fieldZoneBoundaries(daM, freqHz);
  if (distM >= z.farStartM) return 'far';
  if (z.isElectricallySmall) {
    return distM < z.rcM ? 'reactive' : 'fresnel';
  }
  return distM < z.r1M ? 'reactive' : 'fresnel';
}

export interface ZonePreset {
  id: string;
  label: string;
  daM: number;
  freqHz: number;
  note: string;
}

export const ZONE_PRESETS: ZonePreset[] = [
  {
    id: 'phone',
    label: '手机天线',
    daM: 0.15,
    freqHz: 2.45e9,
    note: '15 cm @ 2.45 GHz（1.6λ = 19.6 cm，2D²/λ = 36.8 cm）',
  },
  {
    id: 'dish',
    label: '1 m 抛物面',
    daM: 1.0,
    freqHz: 10e9,
    note: '1 m @ 10 GHz（R₁ = 3.58 m，远场始于 66.7 m）',
  },
  {
    id: 'dsn',
    label: '深空探测器高增益天线',
    daM: 3.7,
    freqHz: 8.42e9,
    note: '3.7 m @ 8.42 GHz（旅行者号口径，远场始于 769 m）',
  },
  {
    id: 'mmwave_aip',
    label: '毫米波封装天线',
    daM: 0.01,
    freqHz: 28e9,
    note: '1 cm @ 28 GHz（2D²/λ = 1.87 cm，但 5D = 5 cm 成为主导判据！）',
  },
  {
    id: 'fast',
    label: '射电望远镜照明口径',
    daM: 300,
    freqHz: 1.42e9,
    note: '300 m @ 1.42 GHz（远场在 852.6 km 之外——超过近地轨道高度！）',
  },
  {
    id: 'esmall',
    label: '电小天线示例（常见误区 M7）',
    daM: 0.01,
    freqHz: 100e6,
    note: '1 cm @ 100 MHz（2D²/λ 仅 0.067 mm，但 λ/2π = 47.7 cm，远场改用 1.6λ = 4.80 m）',
  },
];

export function formatDistanceM(m: number): string {
  if (!Number.isFinite(m)) return '—';
  if (m >= 1000) return `${(m / 1000).toFixed(m >= 1e4 ? 1 : 2)} km`;
  if (m >= 1) return `${m.toFixed(m >= 100 ? 1 : 2)} m`;
  if (m >= 0.01) return `${(m * 100).toFixed(2)} cm`;
  return `${(m * 1000).toFixed(m < 0.001 ? 3 : 2)} mm`;
}
