/**
 * Tropospheric Stratified Ray Tracing & Atmospheric Ducting Model
 * Reference: ITU-R P.834 & Bean & Dutton (Radio Meteorology)
 */

import {
  CURVATURE_TERM_M_PER_KM,
  EARTH_RADIUS_KM,
  classifyRefraction,
  modifiedRefractivity,
  refAtmosphere,
} from './refractivity';

export type ProfilePresetId =
  | 'linear'
  | 'exponential'
  | 'sub'
  | 'super'
  | 'evaporation_duct'
  | 'surface_duct'
  | 'elevated_duct';

export interface ProfileKnot {
  hM: number; // height in meters (0..2500)
  M: number;  // modified refractivity in M-units
}

export interface DuctMetrics {
  hasDuct: boolean;
  bottomM: number;
  topM: number;
  thicknessM: number;
  deltaM: number;
  thetaCDeg: number;
  thetaCMrad: number;
  lambdaMaxM: number;
  fMinGhz: number;
}

export interface RayPoint {
  xKm: number;
  hM: number;
}

export interface TracedRay {
  launchDeg: number;
  points: RayPoint[];
  isTrapped: boolean;
  bounces: number;
  maxHeightM: number;
  reachKm: number;
}

/**
 * Critical trapping angle (radians & degrees):
 * theta_c = sqrt(2 * deltaM * 1e-6)
 */
export function trappingAngleRad(deltaM: number): number {
  if (deltaM <= 0) return 0;
  return Math.sqrt(2 * deltaM * 1e-6);
}

export function trappingAngleDeg(deltaM: number): number {
  return (trappingAngleRad(deltaM) * 180) / Math.PI;
}

/**
 * Empirical surface duct cutoff wavelength (m):
 * lambda_max ≈ 2.5 * d * sqrt(deltaM * 1e-6)  (d in meters)
 * Returns { lambdaMaxM, fMinGhz }
 */
export function cutoffWavelength(thicknessM: number, deltaM: number): {
  lambdaMaxM: number;
  fMinGhz: number;
} {
  if (thicknessM <= 0 || deltaM <= 0) {
    return { lambdaMaxM: 0, fMinGhz: Infinity };
  }
  const lambdaMaxM = 2.5 * thicknessM * Math.sqrt(deltaM * 1e-6);
  const fMinGhz = 0.299792458 / lambdaMaxM;
  return { lambdaMaxM, fMinGhz };
}

/**
 * Parabolic approximation (D2-s2): d^2h/dx^2 = 1e-6 * dM/dh (x, h in meters -> dM/dh in M/m = (dM/dh_km)/1000)
 */
export function parabolicHeightM(h0M: number, theta0Rad: number, dMdhPerKm: number, xKm: number): number {
  const xM = xKm * 1000;
  const dMdhPerM = dMdhPerKm / 1000;
  return h0M + theta0Rad * xM + 0.5 * 1e-6 * dMdhPerM * xM * xM;
}

/**
 * Build piecewise-linear M(h) profile knots for standard presets.
 */
export function buildProfilePreset(
  preset: ProfilePresetId,
  opts?: {
    gradient?: number;     // dN/dh in N/km (for linear)
    ductThicknessM?: number;
    deltaM?: number;
    elevatedBaseM?: number;
    N0?: number;
  },
): ProfileKnot[] {
  const N0 = opts?.N0 ?? 319;
  const dMStd = -39 + CURVATURE_TERM_M_PER_KM; // 118 M/km

  if (preset === 'exponential') {
    const heights = [0, 50, 150, 300, 600, 1000, 1500, 2000];
    return heights.map((hM) => ({
      hM,
      M: modifiedRefractivity(refAtmosphere(hM / 1000), hM / 1000),
    }));
  }

  if (preset === 'sub') {
    const dM = 40 + CURVATURE_TERM_M_PER_KM; // 197 M/km
    return [
      { hM: 0, M: N0 },
      { hM: 2000, M: N0 + dM * 2.0 },
    ];
  }

  if (preset === 'super') {
    const dM = -110 + CURVATURE_TERM_M_PER_KM; // 47 M/km
    return [
      { hM: 0, M: N0 },
      { hM: 2000, M: N0 + dM * 2.0 },
    ];
  }

  if (preset === 'evaporation_duct') {
    const d = opts?.ductThicknessM ?? 20;
    const dM = opts?.deltaM ?? 10;
    return [
      { hM: 0, M: N0 },
      { hM: d, M: N0 - dM },
      { hM: 2000, M: N0 - dM + dMStd * ((2000 - d) / 1000) },
    ];
  }

  if (preset === 'surface_duct') {
    const d = opts?.ductThicknessM ?? 100;
    const dM = opts?.deltaM ?? 30;
    return [
      { hM: 0, M: N0 },
      { hM: d, M: N0 - dM },
      { hM: 2000, M: N0 - dM + dMStd * ((2000 - d) / 1000) },
    ];
  }

  if (preset === 'elevated_duct') {
    const base = opts?.elevatedBaseM ?? 300;
    const thick = opts?.ductThicknessM ?? 120;
    const dM = opts?.deltaM ?? 25;
    const mBase = N0 + dMStd * (base / 1000);
    const mTop = mBase - dM;
    return [
      { hM: 0, M: N0 },
      { hM: base, M: mBase },
      { hM: base + thick, M: mTop },
      { hM: 2000, M: mTop + dMStd * ((2000 - (base + thick)) / 1000) },
    ];
  }

  // 'linear': uniform dN/dh gradient
  const grad = opts?.gradient ?? -39;
  const dM = grad + CURVATURE_TERM_M_PER_KM;
  return [
    { hM: 0, M: N0 },
    { hM: 2000, M: N0 + dM * 2.0 },
  ];
}

/**
 * Evaluate M(h) and local dM/dh (M/km) on piecewise-linear knots.
 */
export function sampleProfile(knots: ProfileKnot[], hM: number): {
  M: number;
  N: number;
  dMdh: number;
  dNdh: number;
} {
  const sorted = knots;
  if (sorted.length < 2) {
    const m0 = sorted[0]?.M ?? 319;
    return {
      M: m0,
      N: m0 - CURVATURE_TERM_M_PER_KM * (hM / 1000),
      dMdh: 118,
      dNdh: -39,
    };
  }
  const clampedH = Math.max(0, hM);
  let idx = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (clampedH >= sorted[i].hM && clampedH <= sorted[i + 1].hM) {
      idx = i;
      break;
    }
    if (clampedH > sorted[i + 1].hM) idx = i;
  }
  const k0 = sorted[idx];
  const k1 = sorted[Math.min(idx + 1, sorted.length - 1)];
  const dhKm = Math.max(1e-6, (k1.hM - k0.hM) / 1000);
  const dMdh = (k1.M - k0.M) / dhKm;
  const M = k0.M + dMdh * ((clampedH - k0.hM) / 1000);
  const N = M - CURVATURE_TERM_M_PER_KM * (clampedH / 1000);
  const dNdh = dMdh - CURVATURE_TERM_M_PER_KM;
  return { M, N, dMdh, dNdh };
}

/**
 * Detect primary trapping layer (dM/dh < 0) in a piecewise-linear M(h) profile.
 */
export function detectDuct(knots: ProfileKnot[]): DuctMetrics {
  let bestDelta = 0;
  let bestBottom = 0;
  let bestTop = 0;

  for (let i = 0; i < knots.length - 1; i++) {
    if (knots[i + 1].M < knots[i].M) {
      // Found an inversion segment; trace downward to find trapping base (or ground)
      let j = i + 1;
      while (j + 1 < knots.length && knots[j + 1].M <= knots[j].M) {
        j++;
      }
      const mPeak = knots[i].M;
      const mMin = knots[j].M;
      const topM = knots[j].hM;
      // Trapping base is where M equals mMin below knots[i], or 0 (surface duct)
      let bottomM = 0;
      for (let k = i; k > 0; k--) {
        if (knots[k - 1].M <= mMin) {
          const frac = (mMin - knots[k - 1].M) / Math.max(1e-9, knots[k].M - knots[k - 1].M);
          bottomM = knots[k - 1].hM + frac * (knots[k].hM - knots[k - 1].hM);
          break;
        }
      }
      const deltaM = mPeak - mMin;
      if (deltaM > bestDelta) {
        bestDelta = deltaM;
        bestBottom = bottomM;
        bestTop = topM;
      }
      i = j;
    }
  }

  if (bestDelta <= 0.05) {
    return {
      hasDuct: false,
      bottomM: 0,
      topM: 0,
      thicknessM: 0,
      deltaM: 0,
      thetaCDeg: 0,
      thetaCMrad: 0,
      lambdaMaxM: 0,
      fMinGhz: Infinity,
    };
  }

  const thicknessM = Math.max(1, bestTop - bestBottom);
  const thetaCRad = trappingAngleRad(bestDelta);
  const { lambdaMaxM, fMinGhz } = cutoffWavelength(thicknessM, bestDelta);

  return {
    hasDuct: true,
    bottomM: bestBottom,
    topM: bestTop,
    thicknessM,
    deltaM: bestDelta,
    thetaCDeg: (thetaCRad * 180) / Math.PI,
    thetaCMrad: thetaCRad * 1000,
    lambdaMaxM,
    fMinGhz,
  };
}

/**
 * Trace a single ray in stratified spherical-Snell flattened coordinates:
 * Exact invariant: n(h) * (a + h) * cos(theta) = const
 * In flattened M coordinates: d(theta)/dx = 1e-6 * (dM/dh) * cos(theta) / n  (approx d^2h/dx^2 = 1e-6 * dM/dh)
 * Uses RK2 (midpoint) integration with step <= 50 m and specular ground reflection at h = 0.
 */
export function traceRay(
  knots: ProfileKnot[],
  h0M: number,
  launchDeg: number,
  xMaxKm = 200,
  stepM = 50,
  hCeilM = 2200,
): TracedRay {
  const duct = detectDuct(knots);
  const aM = EARTH_RADIUS_KM * 1000;
  let xM = 0;
  let hM = Math.max(0.5, h0M);
  let theta = (launchDeg * Math.PI) / 180;
  const xMaxM = xMaxKm * 1000;

  // Record every ~2 km (or on bounce/turn) to keep SVG lightweight while physics uses 50 m steps
  const recordEveryM = Math.max(500, xMaxM / 120);
  let nextRecordM = recordEveryM;
  const points: RayPoint[] = [{ xKm: 0, hM }];

  let maxHeightM = hM;
  let bounces = 0;
  let downwardTurns = 0;
  let prevTheta = theta;

  // Exact spherical Snell invariant: C = n(h) * (a + h) * cos(theta)
  const s0 = sampleProfile(knots, hM);
  const n0 = 1 + s0.N * 1e-6;
  const snellFactor = n0 * (aM + hM);

  while (xM < xMaxM) {
    const dx = Math.min(stepM, xMaxM - xM);

    // Midpoint RK2 for dh/dx = tan(theta), d(theta)/dx = (1e-6 * dN/dh + 1/(a+h)) using spherical Snell exact curvature
    // Note: in flattened coordinates, dh/dx = tan(theta), d(theta)/dx = (1/n)*(dn/dh) + 1/(a+h)
    // Since M = N + (h/a)*1e6, 1e-6 * dM/dh_m = 1e-6 * dN/dh_m + 1/a.
    const cur1 = sampleProfile(knots, hM);
    const n1 = 1 + cur1.N * 1e-6;
    const k1h = Math.tan(theta);
    const k1t = (cur1.dNdh * 1e-9) / n1 + 1 / (aM + hM);

    const hMid = Math.max(0, hM + 0.5 * dx * k1h);
    const tMid = theta + 0.5 * dx * k1t;
    const cur2 = sampleProfile(knots, hMid);
    const n2 = 1 + cur2.N * 1e-6;
    const k2h = Math.tan(tMid);
    const k2t = (cur2.dNdh * 1e-9) / n2 + 1 / (aM + hMid);

    let nextH = hM + dx * k2h;
    let nextTheta = theta + dx * k2t;
    xM += dx;

    // Detect downward turning point (duct ceiling reflection)
    if (prevTheta > 0 && nextTheta <= 0) {
      downwardTurns++;
    }

    // Specular ground bounce at h = 0
    if (nextH <= 0) {
      nextH = Math.abs(nextH);
      nextTheta = Math.abs(nextTheta);
      bounces++;
      points.push({ xKm: xM / 1000, hM: 0 });
    }

    hM = nextH;
    prevTheta = theta;
    theta = nextTheta;

    if (hM > maxHeightM) maxHeightM = hM;

    if (hM >= hCeilM) {
      points.push({ xKm: xM / 1000, hM: hCeilM });
      break;
    }

    if (xM >= nextRecordM || xM >= xMaxM) {
      points.push({ xKm: xM / 1000, hM });
      nextRecordM += recordEveryM;
    }
  }

  // Silence unused variable warning while preserving invariant reference
  void snellFactor;

  const isTrapped =
    duct.hasDuct &&
    maxHeightM <= duct.topM + 8 &&
    (downwardTurns >= 2 || (downwardTurns >= 1 && bounces >= 1));

  return {
    launchDeg,
    points,
    isTrapped,
    bounces,
    maxHeightM,
    reachKm: xM / 1000,
  };
}

export function traceRayFan(
  knots: ProfileKnot[],
  h0M: number,
  angleSpanDeg = 0.5,
  rayCount = 21,
  xMaxKm = 200,
  hCeilM = 2000,
): {
  rays: TracedRay[];
  duct: DuctMetrics;
  trappedCount: number;
  maxTrappedKm: number;
  localSample: ReturnType<typeof sampleProfile>;
  localClass: ReturnType<typeof classifyRefraction>;
} {
  const n = Math.max(3, rayCount);
  const rays: TracedRay[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
    const launchDeg = frac * angleSpanDeg;
    rays.push(traceRay(knots, h0M, launchDeg, xMaxKm, 50, hCeilM));
  }
  const duct = detectDuct(knots);
  const trappedRays = rays.filter((r) => r.isTrapped);
  const maxTrappedKm = trappedRays.reduce((m, r) => Math.max(m, r.reachKm), 0);
  const localSample = sampleProfile(knots, h0M);
  const localClass = classifyRefraction(localSample.dNdh);
  return {
    rays,
    duct,
    trappedCount: trappedRays.length,
    maxTrappedKm,
    localSample,
    localClass,
  };
}
