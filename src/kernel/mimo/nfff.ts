/**
 * Planar Near-Field Scanning & Near-Field to Far-Field Transformation (Spec §8.4, D6, S6, G-12).
 * Reuses core/fft.ts (fft2d, fftshift2d) — zero duplicate FFT code.
 */

import { C0 } from '../constants.ts';
import { fft1d, fft2d, fftshift2d } from '../core/fft.ts';

export function validAngleDeg(scanSizeM: number, daM: number, probeDistM: number): number {
  if (scanSizeM <= daM) return 0;
  return (Math.atan((scanSizeM - daM) / (2 * Math.max(probeDistM, 1e-9))) * 180) / Math.PI;
}

/**
 * Geometric planner for planar near-field scanning (matches G-12 exact numbers).
 */
export function planNearFieldScan(params: {
  daM: number;
  freqGhz: number;
  probeDistM: number;
  targetValidAngleDeg?: number;
  scanSizeM?: number;
  spacingLambda?: number;
}): {
  lambdaM: number;
  spacingM: number;
  spacingMm: number;
  scanSizeM: number;
  validAngleDeg: number;
  pointsPerAxis: number;
  totalPoints: number;
  aliased: boolean;
} {
  const {
    daM,
    freqGhz,
    probeDistM,
    targetValidAngleDeg,
    scanSizeM: scanIn,
    spacingLambda = 0.5,
  } = params;

  const lambdaM = C0 / (freqGhz * 1e9);
  const spacingM = spacingLambda * lambdaM;
  const scanSizeM =
    scanIn !== undefined
      ? scanIn
      : daM + 2 * probeDistM * Math.tan(((targetValidAngleDeg ?? 30) * Math.PI) / 180);

  const vDeg = validAngleDeg(scanSizeM, daM, probeDistM);
  // Matches G-12: (1.2 m, 10 GHz, lam/2) -> 81x81; (1.373/1.500/1.720 m, 12 GHz) -> 111^2 / 122^2 / 139^2
  const pointsPerAxis = Math.ceil(scanSizeM / spacingM - 0.06) + 1;

  return {
    lambdaM,
    spacingM,
    spacingMm: spacingM * 1e3,
    scanSizeM,
    validAngleDeg: vDeg,
    pointsPerAxis,
    totalPoints: pointsPerAxis * pointsPerAxis,
    aliased: spacingLambda > 0.5 + 1e-9,
  };
}

export type NfAutPreset = 'uniform_sq' | 'cosine_sq' | 'circ_dish';

export interface NfFfSimulationResult {
  nGrid: number;
  scanLambda: number;
  spacingLambda: number;
  probeDistLambda: number;
  validAngleDeg: number;
  samplePointsPerAxis: number;
  aliased: boolean;
  // 2D near-field plane snapshot (for heatmap display, subsampled to 32x32)
  nfMapSize: number;
  nfAmp: Float64Array; // normalized [0, 1]
  nfPhaseRad: Float64Array; // [-pi, pi]
  // Probe samples before apodization, x fastest, y increases with row.
  sampleAmp: Float64Array;
  samplePhaseRad: Float64Array;
  sampleWeight: Float64Array;
  phaseLost: boolean;
  // Principal cut far-field comparison (theta in [-80, 80] deg)
  anglesDeg: number[];
  directFarFieldDb: number[];
  transformedFarFieldDb: number[];
  maxDevInValidAngleDb: number;
  maxDevIndex: number; // −1 when no reference angle qualifies
}

/**
 * Full 2D Planar Near-Field Simulation + NF-FF 2D FFT Transformation:
 *   1. Define aperture field Ea(x, y, 0) on fine simulation grid (spacing 0.25*lambda, adaptive box).
 *   2. Propagate to z = d via 2D angular spectrum exp(-j kz d) [evanescent exp(-alpha d)].
 *   3. Sample at spacingLambda (e.g. 0.25, 0.5, 0.75, 1.0*lambda) and truncate to [-L/2, L/2]^2 (+ optional cosine window).
 *   4. Transform sampled near-field back to far-field via 2D FFT: F(u,v) ~ cos(theta) * A(ku, kv) * exp(+j k d cos(theta)).
 *   5. Compare transformed far-field against exact direct far-field of Ea(x, y, 0).
 */
export function simulatePlanarNfFf(params: {
  autPreset?: NfAutPreset;
  daLambda: number; // e.g., 6 or 10
  probeDistLambda: number; // e.g., 3..10
  scanLambda: number; // e.g., 10..30
  spacingLambda: number; // e.g., 0.25..1.25
  edgeWindow?: boolean;
  beamDeg?: number;
  phaseLost?: boolean;
}): NfFfSimulationResult {
  const {
    autPreset = 'uniform_sq',
    daLambda,
    probeDistLambda,
    scanLambda,
    spacingLambda,
    edgeWindow = false,
    beamDeg = 0,
    phaseLost = false,
  } = params;

  if (!(daLambda > 0 && daLambda <= 56 && scanLambda > 0 && scanLambda <= 88 &&
      spacingLambda >= 0.25 && spacingLambda <= 1.25 && probeDistLambda > 0 && probeDistLambda <= 20)) {
    throw new RangeError('Planar model needs 0 < D ≤ 56λ, 0 < L ≤ 88λ, 0.25λ ≤ Δ ≤ 1.25λ and 0 < d ≤ 20λ.');
  }
  // Cover at least the requested span. An even number of points straddles x=0.
  const n = Math.ceil(scanLambda / spacingLambda - 1e-9) + 1;
  const span = (n - 1) * spacingLambda;
  const dxFine = 0.25;
  const boxMin = Math.max(span, daLambda) + 2 * Math.max(8, probeDistLambda);
  const nFine = Math.max(128, 2 ** Math.ceil(Math.log2(boxMin / dxFine)));
  const boxLam = nFine * dxFine;
  const beamSin = Math.sin(beamDeg * Math.PI / 180);

  const re = new Float64Array(nFine * nFine);
  const im = new Float64Array(nFine * nFine);
  const halfD = daLambda * 0.5;

  for (let iy = 0; iy < nFine; iy++) {
    const y = (iy - nFine / 2 + 0.5) * dxFine;
    for (let ix = 0; ix < nFine; ix++) {
      const x = (ix - nFine / 2 + 0.5) * dxFine;
      let amp = 0;
      if (autPreset === 'circ_dish') {
        const r = Math.hypot(x, y);
        if (r <= halfD) {
          amp = 0.3 + 0.7 * Math.cos((Math.PI * r) / (2 * halfD));
        }
      } else if (Math.abs(x) <= halfD && Math.abs(y) <= halfD) {
        if (autPreset === 'cosine_sq') {
          amp = Math.cos((Math.PI * x) / daLambda) * Math.cos((Math.PI * y) / daLambda);
        } else {
          amp = 1.0;
        }
      }
      // e^(jωt): a beam aimed at +θ needs a phase lag as x increases.
      const phase = -2 * Math.PI * x * beamSin;
      re[iy * nFine + ix] = amp * Math.cos(phase);
      im[iy * nFine + ix] = amp * Math.sin(phase);
    }
  }

  // Compute exact direct far-field along principal cut (v = 0) directly from Ea(x, y, 0)
  // via exact 1D projection P(x) = sum_y Ea(x, y, 0)
  const projRe = new Float64Array(nFine);
  const projIm = new Float64Array(nFine);
  for (let i = 0; i < re.length; i++) {
    projRe[i % nFine] += re[i];
    projIm[i % nFine] += im[i];
  }

  // Forward 2D FFT to get initial aperture spectrum A0(u, v) for near-field propagation
  fftshift2d(re, nFine);
  fftshift2d(im, nFine);
  fft2d(re, im, nFine, false);
  fftshift2d(re, nFine);
  fftshift2d(im, nFine);

  const duFine = 1 / boxLam;

  // Shift the fine-grid origin to a probe location in Fourier space. For the
  // four teaching step sizes every probe then lies exactly on a grid node.
  const offset = ((-0.5 * span / dxFine - 0.5) % 1) * dxFine;
  // Propagate angular spectrum to z = probeDistLambda
  const propRe = new Float64Array(re.length);
  const propIm = new Float64Array(im.length);
  const k = 2 * Math.PI; // in lambda = 1 units

  for (let iy = 0; iy < nFine; iy++) {
    const v = (iy - nFine / 2) * duFine;
    for (let ix = 0; ix < nFine; ix++) {
      const u = (ix - nFine / 2) * duFine;
      const idx = iy * nFine + ix;
      const r2 = u * u + v * v;
      const atten = r2 > 1 ? Math.exp(-k * Math.sqrt(r2 - 1) * probeDistLambda) : 1;
      const phi = k * (offset * (u + v) - Math.sqrt(Math.max(0, 1 - r2)) * probeDistLambda);
      const c = atten * Math.cos(phi);
      const s = atten * Math.sin(phi);
      propRe[idx] = re[idx] * c - im[idx] * s;
      propIm[idx] = re[idx] * s + im[idx] * c;
    }
  }

  // Inverse 2D FFT to get near-field plane E(x, y, d) on fine grid
  fftshift2d(propRe, nFine);
  fftshift2d(propIm, nFine);
  fft2d(propRe, propIm, nFine, true);
  fftshift2d(propRe, nFine);
  fftshift2d(propIm, nFine);

  // Extract 32x32 heatmap for UI visualization
  const nfMapSize = 32;
  const nfAmp = new Float64Array(nfMapSize * nfMapSize);
  const nfPhaseRad = new Float64Array(nfMapSize * nfMapSize);
  let maxNfAmp = 1e-12;
  for (let my = 0; my < nfMapSize; my++) {
    const fy = Math.floor(((my + 0.5) / nfMapSize) * nFine);
    for (let mx = 0; mx < nfMapSize; mx++) {
      const fx = Math.floor(((mx + 0.5) / nfMapSize) * nFine);
      const idxF = fy * nFine + fx;
      const amp = Math.hypot(propRe[idxF], propIm[idxF]);
      const ph = Math.atan2(propIm[idxF], propRe[idxF]);
      nfAmp[my * nfMapSize + mx] = amp;
      nfPhaseRad[my * nfMapSize + mx] = ph;
      if (amp > maxNfAmp) maxNfAmp = amp;
    }
  }
  for (let i = 0; i < nfAmp.length; i++) nfAmp[i] /= maxNfAmp;

  // Step 3: Sample E(x, y, d) at spacingLambda and truncate to [-L/2, L/2]^2
  const halfL = span / 2;
  const sampleFine = (x: number, y: number): [number, number] => {
    const fx = (x - offset) / dxFine + nFine / 2 - 0.5;
    const fy = (y - offset) / dxFine + nFine / 2 - 0.5;
    const ix = Math.max(0, Math.min(nFine - 2, Math.floor(fx)));
    const iy = Math.max(0, Math.min(nFine - 2, Math.floor(fy)));
    const tx = Math.max(0, Math.min(1, fx - ix));
    const ty = Math.max(0, Math.min(1, fy - iy));
    const i00 = iy * nFine + ix;
    const i10 = i00 + 1;
    const i01 = i00 + nFine;
    const i11 = i01 + 1;
    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;
    return [
      propRe[i00] * w00 + propRe[i10] * w10 + propRe[i01] * w01 + propRe[i11] * w11,
      propIm[i00] * w00 + propIm[i10] * w10 + propIm[i01] * w01 + propIm[i11] * w11,
    ];
  };

  const sampleAmp = new Float64Array(n * n);
  const samplePhaseRad = new Float64Array(n * n);
  const sampleWeight = new Float64Array(n * n);
  const windowAt = (x: number) => edgeWindow && Math.abs(x) > halfL * 0.85
    ? 0.5 * (1 + Math.cos(Math.PI * (Math.abs(x) / halfL - 0.85) / 0.15))
    : 1;
  let peakSample = 1e-12;
  for (let j = 0; j < n; j++) {
    const y = j * spacingLambda - halfL;
    for (let i = 0; i < n; i++) {
      const x = i * spacingLambda - halfL;
      const idx = j * n + i;
      const [er, ei] = sampleFine(x, y);
      sampleAmp[idx] = Math.hypot(er, ei);
      samplePhaseRad[idx] = Math.atan2(ei, er);
      sampleWeight[idx] = windowAt(x) * windowAt(y);
      peakSample = Math.max(peakSample, sampleAmp[idx]);
    }
  }
  for (let i = 0; i < sampleAmp.length; i++) sampleAmp[i] /= peakSample;

  const evalDirect = (u: number): number => {
    let sr = 0;
    let si = 0;
    for (let ix = 0; ix < nFine; ix++) {
      if (projRe[ix] === 0 && projIm[ix] === 0) continue;
      const x = (ix - nFine / 2 + 0.5) * dxFine;
      const phi = 2 * Math.PI * x * u;
      sr += projRe[ix] * Math.cos(phi) - projIm[ix] * Math.sin(phi);
      si += projRe[ix] * Math.sin(phi) + projIm[ix] * Math.cos(phi);
    }
    return Math.hypot(sr, si);
  };

  // Dense angles resolve a 48λ reflector's narrow main lobe.
  const intervals = daLambda > 16 ? 1600 : 640;
  const anglesDeg = Array.from({ length: intervals + 1 }, (_, i) => -80 + i * 160 / intervals);
  const directFarFieldDb = normalizedCut(anglesDeg, evalDirect);
  const nTrans = Math.max(256, 2 ** Math.ceil(Math.log2(n)));
  const samples = {
    nGrid: nTrans, anglesDeg, spacingLambda, samplePointsPerAxis: n,
    sampleAmp, samplePhaseRad, sampleWeight, phaseLost,
  };
  const transformedFarFieldDb = scannedCutDb(samples, n, true);

  const vAngle = validAngleDeg(span, daLambda, probeDistLambda);
  let maxDevInValidAngleDb = 0;
  let maxDevIndex = -1;
  for (let i = 0; i < anglesDeg.length; i++) {
    if (vAngle > 0 && Math.abs(anglesDeg[i]) <= vAngle && directFarFieldDb[i] >= -30) {
      const dev = Math.abs(transformedFarFieldDb[i] - directFarFieldDb[i]);
      if (maxDevIndex < 0 || dev > maxDevInValidAngleDb) {
        maxDevInValidAngleDb = dev;
        maxDevIndex = i;
      }
    }
  }

  return {
    ...samples,
    scanLambda: span,
    probeDistLambda,
    validAngleDeg: vAngle,
    aliased: spacingLambda > 0.5 + 1e-9,
    nfMapSize,
    nfAmp,
    nfPhaseRad,
    directFarFieldDb,
    transformedFarFieldDb,
    maxDevInValidAngleDb,
    maxDevIndex,
  };
}

function normalizedCut(angles: number[], sample: (u: number) => number): number[] {
  const linear = angles.map((deg) => {
    const rad = deg * Math.PI / 180;
    return Math.cos(rad) * sample(Math.sin(rad));
  });
  const peak = Math.max(...linear, 1e-12);
  return linear.map((v) => 20 * Math.log10(Math.max(v / peak, 1e-3)));
}

type ProbeSamples = Pick<NfFfSimulationResult, 'nGrid' | 'spacingLambda' | 'anglesDeg' |
  'samplePointsPerAxis' | 'sampleAmp' | 'samplePhaseRad' | 'sampleWeight' | 'phaseLost'>;

/**
 * Final scan uses a full 2D FFT. While the probe moves, the v=0 cut can
 * equivalently be computed by summing acquired rows before a 1D FFT.
 * Both paths use exactly the complex samples shown under the cursor.
 */
export function scannedCutDb(scan: ProbeSamples, rows: number, full2d = false): number[] {
  const { samplePointsPerAxis: n, nGrid: size, spacingLambda } = scan;
  const length = full2d ? size * size : size;
  const re = new Float64Array(length);
  const im = new Float64Array(length);
  const mid = n >> 1;
  for (let j = 0; j < Math.min(rows, n); j++) {
    const base = full2d ? ((j - mid + size) % size) * size : 0;
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const dest = base + (i - mid + size) % size;
      const mag = scan.sampleAmp[k] * scan.sampleWeight[k];
      const phase = scan.phaseLost ? 0 : scan.samplePhaseRad[k];
      re[dest] += mag * Math.cos(phase);
      im[dest] += mag * Math.sin(phase);
    }
  }
  // Refine the v=0 row by zero-padding in x, without allocating a 2048² grid.
  // A half-sample offset for even n affects only the phase, not this magnitude cut.
  if (full2d) {
    fft2d(re, im, size);
    fft1d(re.subarray(0, size), im.subarray(0, size), true);
  }
  const length1d = 2048;
  const r = new Float64Array(length1d);
  const q = new Float64Array(length1d);
  for (let i = 0; i < size; i++) {
    const k = i < size / 2 ? i : length1d - size + i;
    r[k] = re[i];
    q[k] = im[i];
  }
  fft1d(r, q);
  return normalizedCut(scan.anglesDeg, (u) => {
    // FFT sign is negative, D6 uses the positive exponential. The spectrum
    // repeats every 1/Δ, so crossing Nyquist must wrap, including interpolation.
    const bin = ((-u * spacingLambda % 1) + 1) % 1 * length1d;
    const i = Math.floor(bin);
    const j = (i + 1) % length1d;
    const t = bin - i;
    return Math.hypot(r[i] * (1 - t) + r[j] * t, q[i] * (1 - t) + q[j] * t);
  });
}

/** Direct DFT at one direction. Trace the partial sums, one x-column at a time. */
export function scanPhasorTrail(scan: ProbeSamples, rows: number, angleDeg: number) {
  const n = scan.samplePointsPerAxis;
  const slope = 2 * Math.PI * scan.spacingLambda * Math.sin(angleDeg * Math.PI / 180);
  let total = 0;
  let real = 0;
  let imag = 0;
  const path = [{ real, imag }];
  for (let i = 0; i < n; i++) {
    const compensation = (i - (n - 1) / 2) * slope;
    for (let j = 0; j < Math.min(rows, n); j++) {
      const k = j * n + i;
      const amplitude = scan.sampleAmp[k] * scan.sampleWeight[k];
      const phase = (scan.phaseLost ? 0 : scan.samplePhaseRad[k]) + compensation;
      total += amplitude;
      real += amplitude * Math.cos(phase);
      imag += amplitude * Math.sin(phase);
    }
    path.push({ real, imag });
  }
  const scale = Math.max(1e-12, total);
  return {
    path: path.map((p) => ({ re: p.real / scale, im: p.imag / scale })),
    fraction: Math.hypot(real, imag) / scale,
  };
}
