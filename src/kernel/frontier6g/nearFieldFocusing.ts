/**
 * T2.2a: 6G Frontier — Near-Field XL-MIMO Spherical Beam Focusing Kernel
 *
 * Strict CODATA speed of light C0 = 299792458 m/s.
 * Evaluates exact spherical-wave Euclidean steering vs. far-field plane-wave steering
 * across Fresnel and Fraunhofer field zones.
 */

export const C0 = 299792458;

export interface NearFieldFocusingParams {
  /** Carrier frequency in GHz (default 28 GHz) */
  freqGhz: number;
  /** Number of ULA elements N (default 64) */
  nElements: number;
  /** Element spacing in wavelengths d/lambda (default 0.5) */
  dLambda?: number;
  /** Target focal distance r_0 in meters (default 2.0 m) */
  focalRangeM: number;
  /** Target focal angle theta_0 in degrees (default 0 deg) */
  focalAngleDeg: number;
  /** Second co-angle user range r_2 in meters for distance-division SIR demo */
  user2RangeM?: number;
}

export interface RadialProfilePoint {
  rangeM: number;
  nfGainLin: number;
  nfGainDb: number;
  ffGainLin: number;
  ffGainDb: number;
}

export interface FieldGrid2D {
  nx: number;
  ny: number;
  xMinM: number;
  xMaxM: number;
  yMinM: number;
  yMaxM: number;
  /** Row-major (iy * nx + ix) normalized linear gain [0, 1] for spherical beam focusing */
  nfValues: Float64Array;
  /** Row-major (iy * nx + ix) normalized linear gain [0, 1] for plane-wave steering */
  ffValues: Float64Array;
}

export interface NearFieldFocusingResult {
  params: Required<NearFieldFocusingParams>;
  lambdaM: number;
  apertureM: number;
  fresnelBoundM: number;
  fraunhoferDistM: number;
  /** Normalized focusing gain at focal point (r_0, theta_0) using spherical weights (always 1.0) */
  nfGainAtFocusLin: number;
  nfGainAtFocusDb: number;
  /** Normalized gain at focal point (r_0, theta_0) when wrongly using plane-wave steering */
  ffGainAtFocusLin: number;
  ffGainAtFocusDb: number;
  /** Plane-wave gain loss at focus in dB (negative number, e.g. -7.70 dB at 28 GHz, N=64, r=2 m) */
  farFieldLossDb: number;
  /** Maximum quadratic phase error across aperture at focal distance in degrees */
  edgePhaseErrorDeg: number;
  /** 3 dB radial focal depth around r_0 (meters), null if effectively infinite (far-field) */
  focalDepth3dBM: number | null;
  /** Co-angle 2-user signal-to-interference ratio (dB) with NF focusing vs FF plane wave */
  user2SirNfDb: number;
  user2SirFfDb: number;
  radialProfile: RadialProfilePoint[];
  /** Region classification of focal point */
  zoneLabel: '感应近场' | '辐射近场（菲涅耳聚焦区）' | '远场（夫琅禾费区）';
}

export const DEFAULT_NEAR_FIELD_PARAMS: Required<NearFieldFocusingParams> = {
  freqGhz: 28,
  nElements: 64,
  dLambda: 0.5,
  focalRangeM: 2.0,
  focalAngleDeg: 0,
  user2RangeM: 6.0,
};

function clampGainDb(lin: number, floorDb = -35): number {
  if (!Number.isFinite(lin) || lin <= 1e-12) return floorDb;
  return Math.max(floorDb, 10 * Math.log10(lin));
}

function computeElementY(nElements: number, spacingM: number): Float64Array {
  const ys = new Float64Array(nElements);
  const half = (nElements - 1) / 2;
  for (let n = 0; n < nElements; n++) {
    ys[n] = (n - half) * spacingM;
  }
  return ys;
}

/**
 * Evaluate normalized array factor power gain | (1/N) sum_n exp(j*(phi_w[n] - k*r_n)) |^2
 * at Cartesian point (x, y).
 */
function evalPointGainLin(
  x: number,
  y: number,
  ys: Float64Array,
  k: number,
  weightPhases: Float64Array
): number {
  const n = ys.length;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const dy = y - ys[i];
    const rn = Math.hypot(x, dy);
    const phi = weightPhases[i] - k * rn;
    re += Math.cos(phi);
    im += Math.sin(phi);
  }
  const invN = 1 / n;
  const magRe = re * invN;
  const magIm = im * invN;
  return magRe * magRe + magIm * magIm;
}

function buildWeightPhases(
  ys: Float64Array,
  k: number,
  focalRangeM: number,
  focalAngleRad: number
): { nfPhases: Float64Array; ffPhases: Float64Array } {
  const n = ys.length;
  const x0 = focalRangeM * Math.cos(focalAngleRad);
  const y0 = focalRangeM * Math.sin(focalAngleRad);
  const sinT0 = Math.sin(focalAngleRad);

  const nfPhases = new Float64Array(n);
  const ffPhases = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const rn0 = Math.hypot(x0, y0 - ys[i]);
    // Conjugate exact spherical propagation phase
    nfPhases[i] = k * rn0;
    // Far-field plane-wave phase approximation: r_n ≈ r_0 - y_n * sin(theta_0)
    ffPhases[i] = -k * ys[i] * sinT0;
  }

  return { nfPhases, ffPhases };
}

/**
 * Compute near-field XL-MIMO focusing boundaries, gains, radial profile, and 2-user SIR.
 */
export function evaluateNearFieldFocusing(
  input: Partial<NearFieldFocusingParams> = {}
): NearFieldFocusingResult {
  const freqGhz = Math.max(1, Math.min(120, input.freqGhz ?? DEFAULT_NEAR_FIELD_PARAMS.freqGhz));
  const nElements = Math.max(8, Math.min(256, Math.round(input.nElements ?? DEFAULT_NEAR_FIELD_PARAMS.nElements)));
  const dLambda = input.dLambda ?? DEFAULT_NEAR_FIELD_PARAMS.dLambda;
  const focalRangeM = Math.max(0.3, Math.min(500, input.focalRangeM ?? DEFAULT_NEAR_FIELD_PARAMS.focalRangeM));
  const focalAngleDeg = Math.max(-60, Math.min(60, input.focalAngleDeg ?? DEFAULT_NEAR_FIELD_PARAMS.focalAngleDeg));

  const lambdaM = C0 / (freqGhz * 1e9);
  const spacingM = dLambda * lambdaM;
  const apertureM = (nElements - 1) * spacingM;
  const fresnelBoundM = 0.62 * Math.sqrt((apertureM ** 3) / lambdaM);
  const fraunhoferDistM = (2 * apertureM * apertureM) / lambdaM;

  const user2RangeM =
    input.user2RangeM ??
    Math.min(Math.max(focalRangeM * 4.0, focalRangeM + 6.0), Math.max(10, fraunhoferDistM * 0.85));

  const params: Required<NearFieldFocusingParams> = {
    freqGhz,
    nElements,
    dLambda,
    focalRangeM,
    focalAngleDeg,
    user2RangeM,
  };

  const k = (2 * Math.PI) / lambdaM;
  const ys = computeElementY(nElements, spacingM);
  const theta0Rad = (focalAngleDeg * Math.PI) / 180;
  const { nfPhases, ffPhases } = buildWeightPhases(ys, k, focalRangeM, theta0Rad);

  const x0 = focalRangeM * Math.cos(theta0Rad);
  const y0 = focalRangeM * Math.sin(theta0Rad);

  const nfGainAtFocusLin = evalPointGainLin(x0, y0, ys, k, nfPhases);
  const ffGainAtFocusLin = evalPointGainLin(x0, y0, ys, k, ffPhases);
  const nfGainAtFocusDb = clampGainDb(nfGainAtFocusLin);
  const ffGainAtFocusDb = clampGainDb(ffGainAtFocusLin);
  const farFieldLossDb = ffGainAtFocusDb - nfGainAtFocusDb;

  // Exact edge phase deviation between spherical wave and plane wave at aperture edge y = D/2
  const edgeR = Math.hypot(x0, y0 - apertureM / 2);
  const planeR = focalRangeM - (apertureM / 2) * Math.sin(theta0Rad);
  const edgePhaseErrorDeg = (Math.abs(k * (edgeR - planeR)) * 180) / Math.PI;

  // Radial profile along theta = theta0
  const maxProfileR = Math.max(12, Math.min(45, Math.max(focalRangeM * 2.6, fraunhoferDistM * 1.25)));
  const minProfileR = Math.max(0.35, Math.min(0.5, focalRangeM * 0.25));
  const nRadial = 180;
  const radialProfile: RadialProfilePoint[] = [];

  for (let i = 0; i < nRadial; i++) {
    const r = minProfileR + ((maxProfileR - minProfileR) * i) / (nRadial - 1);
    const rx = r * Math.cos(theta0Rad);
    const ry = r * Math.sin(theta0Rad);
    const nfLin = evalPointGainLin(rx, ry, ys, k, nfPhases);
    const ffLin = evalPointGainLin(rx, ry, ys, k, ffPhases);
    radialProfile.push({
      rangeM: r,
      nfGainLin: nfLin,
      nfGainDb: clampGainDb(nfLin),
      ffGainLin: ffLin,
      ffGainDb: clampGainDb(ffLin),
    });
  }

  // Compute 3 dB focal depth around focalRangeM (where nfGainLin >= 0.5)
  let rLow: number | null = null;
  let rHigh: number | null = null;
  const scanSteps = 200;
  for (let i = 1; i <= scanSteps; i++) {
    const r = focalRangeM * (1 - (0.9 * i) / scanSteps);
    if (r <= 0.1) break;
    const g = evalPointGainLin(r * Math.cos(theta0Rad), r * Math.sin(theta0Rad), ys, k, nfPhases);
    if (g < 0.5) {
      rLow = r;
      break;
    }
  }
  for (let i = 1; i <= scanSteps; i++) {
    const r = focalRangeM + (Math.max(fraunhoferDistM, focalRangeM * 4) * i) / scanSteps;
    const g = evalPointGainLin(r * Math.cos(theta0Rad), r * Math.sin(theta0Rad), ys, k, nfPhases);
    if (g < 0.5) {
      rHigh = r;
      break;
    }
  }
  const focalDepth3dBM = rLow !== null && rHigh !== null ? rHigh - rLow : null;

  // Co-angle 2-user SIR (User 1 at r_0, User 2 at user2RangeM along same angle theta_0)
  const x2 = user2RangeM * Math.cos(theta0Rad);
  const y2 = user2RangeM * Math.sin(theta0Rad);
  const nfAtU2 = evalPointGainLin(x2, y2, ys, k, nfPhases);
  const ffAtU2 = evalPointGainLin(x2, y2, ys, k, ffPhases);
  const user2SirNfDb = 10 * Math.log10(nfGainAtFocusLin / Math.max(1e-9, nfAtU2));
  const user2SirFfDb = 10 * Math.log10(Math.max(1e-9, ffGainAtFocusLin) / Math.max(1e-9, ffAtU2));

  const zoneLabel: NearFieldFocusingResult['zoneLabel'] =
    focalRangeM < fresnelBoundM
      ? '感应近场'
      : focalRangeM < fraunhoferDistM
        ? '辐射近场（菲涅耳聚焦区）'
        : '远场（夫琅禾费区）';

  return {
    params,
    lambdaM,
    apertureM,
    fresnelBoundM,
    fraunhoferDistM,
    nfGainAtFocusLin,
    nfGainAtFocusDb,
    ffGainAtFocusLin,
    ffGainAtFocusDb,
    farFieldLossDb,
    edgePhaseErrorDeg,
    focalDepth3dBM,
    user2SirNfDb,
    user2SirFfDb,
    radialProfile,
    zoneLabel,
  };
}

/**
 * Compute 2D spatial focusing intensity map over (x, y) in front of the XL-MIMO array.
 */
export function computeNearFieldGrid2D(
  params: Partial<NearFieldFocusingParams> = {},
  nx = 72,
  ny = 56
): FieldGrid2D {
  const freqGhz = Math.max(1, Math.min(120, params.freqGhz ?? DEFAULT_NEAR_FIELD_PARAMS.freqGhz));
  const nElements = Math.max(8, Math.min(256, Math.round(params.nElements ?? DEFAULT_NEAR_FIELD_PARAMS.nElements)));
  const dLambda = params.dLambda ?? DEFAULT_NEAR_FIELD_PARAMS.dLambda;
  const focalRangeM = Math.max(0.3, Math.min(500, params.focalRangeM ?? DEFAULT_NEAR_FIELD_PARAMS.focalRangeM));
  const focalAngleDeg = Math.max(-60, Math.min(60, params.focalAngleDeg ?? DEFAULT_NEAR_FIELD_PARAMS.focalAngleDeg));

  const lambdaM = C0 / (freqGhz * 1e9);
  const spacingM = dLambda * lambdaM;
  const k = (2 * Math.PI) / lambdaM;
  const ys = computeElementY(nElements, spacingM);
  const theta0Rad = (focalAngleDeg * Math.PI) / 180;
  const { nfPhases, ffPhases } = buildWeightPhases(ys, k, focalRangeM, theta0Rad);

  const xMinM = 0.25;
  const xMaxM = Math.max(6.0, Math.min(30.0, focalRangeM * 2.4));
  const halfY = Math.max(1.6, xMaxM * 0.42);
  const yMinM = -halfY;
  const yMaxM = halfY;

  const nfValues = new Float64Array(nx * ny);
  const ffValues = new Float64Array(nx * ny);

  for (let iy = 0; iy < ny; iy++) {
    const y = yMinM + ((yMaxM - yMinM) * iy) / Math.max(1, ny - 1);
    for (let ix = 0; ix < nx; ix++) {
      const x = xMinM + ((xMaxM - xMinM) * ix) / Math.max(1, nx - 1);
      const idx = iy * nx + ix;
      nfValues[idx] = evalPointGainLin(x, y, ys, k, nfPhases);
      ffValues[idx] = evalPointGainLin(x, y, ys, k, ffPhases);
    }
  }

  return { nx, ny, xMinM, xMaxM, yMinM, yMaxM, nfValues, ffValues };
}
