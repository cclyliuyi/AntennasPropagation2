/**
 * Adaptive Array Beamforming (MVDR, Null Projection, Conventional, LMS, NLMS).
 * Coordinate convention (Spec §3.1):
 *   - ULA along x-axis, theta measured from broadside normal.
 *   - Steering vector: a_m(theta) = exp(j * 2*pi * m * dLambda * sin(theta)).
 *   - Weight convention: y = w^H * x (Hermitian conjugate transpose).
 */

import {
  CMat,
  cmatConjTranspose,
  cmatGet,
  cmatIdentity,
  cmatInverse,
  cmatMul,
  cmatSet,
  cmatTrace,
  cmatZeros,
  hermitianEigen,
} from '../core/linalg.ts';
import { createRng } from '../core/prng.ts';

export interface InterfererSpec {
  thetaDeg: number;
  inrDb: number;
}

export interface AdaptiveScene {
  n: number;
  dLambda: number;
  thetaSDeg: number;
  snrDb: number; // per-element SNR in dB
  interferers: InterfererSpec[];
  steerErrorDeg?: number; // pointing mismatch for SV mismatch demonstration
}

export type BeamAlgo =
  | 'conventional'
  | 'null_projection'
  | 'mvdr'
  | 'mvdr_sample'
  | 'lms'
  | 'nlms';

export function steeringVector(n: number, dLambda: number, thetaDeg: number): CMat {
  const a = cmatZeros(n, 1);
  const s = Math.sin((thetaDeg * Math.PI) / 180);
  const k = 2 * Math.PI * dLambda;
  for (let m = 0; m < n; m++) {
    const phi = k * m * s;
    cmatSet(a, m, 0, Math.cos(phi), Math.sin(phi));
  }
  return a;
}

/**
 * Compute inner product u^H * v for column vectors u, v (n x 1).
 */
export function cvecDot(u: CMat, v: CMat): [number, number] {
  let sr = 0;
  let si = 0;
  const n = u.rows;
  for (let i = 0; i < n; i++) {
    const ur = u.data[2 * i];
    const ui = u.data[2 * i + 1];
    const vr = v.data[2 * i];
    const vi = v.data[2 * i + 1];
    sr += ur * vr + ui * vi;
    si += ur * vi - ui * vr;
  }
  return [sr, si];
}

/**
 * Compute quadratic form w^H * M * w (real for Hermitian M).
 */
export function quadFormReal(w: CMat, m: CMat): number {
  const mw = cmatMul(m, w);
  const [re] = cvecDot(w, mw);
  return re;
}

/**
 * Build true covariance matrices R = sigma_s^2 a_s a_s^H + R_in,
 * with R_in = sum_k sigma_k^2 a_k a_k^H + I (noise variance sigma_n^2 = 1).
 */
export function buildCovariance(scene: AdaptiveScene): {
  aS: CMat;
  aSNominal: CMat;
  sigmaS2: number;
  rIn: CMat;
  rTotal: CMat;
} {
  const { n, dLambda, thetaSDeg, snrDb, interferers, steerErrorDeg = 0 } = scene;
  const aS = steeringVector(n, dLambda, thetaSDeg);
  const aSNominal = steeringVector(n, dLambda, thetaSDeg + steerErrorDeg);
  const sigmaS2 = Math.pow(10, snrDb / 10);

  const rIn = cmatIdentity(n);
  for (const intf of interferers) {
    const sigmaK2 = Math.pow(10, intf.inrDb / 10);
    const ak = steeringVector(n, dLambda, intf.thetaDeg);
    const akH = cmatConjTranspose(ak);
    const outer = cmatMul(ak, akH);
    for (let i = 0; i < rIn.data.length; i++) {
      rIn.data[i] += sigmaK2 * outer.data[i];
    }
  }

  const rTotal = cmatZeros(n, n);
  const asOuter = cmatMul(aS, cmatConjTranspose(aS));
  for (let i = 0; i < rTotal.data.length; i++) {
    rTotal.data[i] = rIn.data[i] + sigmaS2 * asOuter.data[i];
  }

  return { aS, aSNominal, sigmaS2, rIn, rTotal };
}

export function conventionalWeights(aS: CMat): CMat {
  const n = aS.rows;
  const w = cmatZeros(n, 1);
  for (let i = 0; i < n; i++) {
    w.data[2 * i] = aS.data[2 * i] / n;
    w.data[2 * i + 1] = aS.data[2 * i + 1] / n;
  }
  return w;
}

/**
 * Deterministic Null Projection (Ch 5 §5.11):
 * Projects aS orthogonal to the subspace spanned by interferer steering vectors.
 * Handles up to N-1 interferers cleanly.
 */
export function nullProjectionWeights(
  aS: CMat,
  interfererVectors: CMat[],
): CMat {
  const n = aS.rows;
  const k = Math.min(interfererVectors.length, n - 1);
  if (k === 0) return conventionalWeights(aS);

  const A = cmatZeros(n, k);
  for (let j = 0; j < k; j++) {
    for (let i = 0; i < n; i++) {
      const [re, im] = cmatGet(interfererVectors[j], i, 0);
      cmatSet(A, i, j, re, im);
    }
  }
  const AH = cmatConjTranspose(A);
  const AHA = cmatMul(AH, A);
  // Small Tikhonov regularization for nearly collinear interferers
  for (let j = 0; j < k; j++) {
    AHA.data[2 * (j * k + j)] += 1e-10;
  }
  const AHAInv = cmatInverse(AHA);
  const proj = cmatMul(A, cmatMul(AHAInv, cmatMul(AH, aS)));
  const wRaw = cmatZeros(n, 1);
  for (let i = 0; i < wRaw.data.length; i++) {
    wRaw.data[i] = aS.data[i] - proj.data[i];
  }
  const [denRe, denIm] = cvecDot(wRaw, aS);
  const denMag2 = denRe * denRe + denIm * denIm;
  if (denMag2 < 1e-20) return conventionalWeights(aS);
  // Scale so w^H * aS = 1: since (alpha*wRaw)^H aS = alpha* (wRaw^H aS) = 1 => alpha = conj(1 / den)
  // Actually wRaw = P_perp aS => wRaw^H aS = aS^H P_perp aS is real positive!
  const w = cmatZeros(n, 1);
  const invRe = denRe / denMag2;
  const invIm = denIm / denMag2; // conj(den) / |den|^2
  for (let i = 0; i < n; i++) {
    const wr = wRaw.data[2 * i];
    const wi = wRaw.data[2 * i + 1];
    w.data[2 * i] = wr * invRe - wi * invIm;
    w.data[2 * i + 1] = wr * invIm + wi * invRe;
  }
  return w;
}

/**
 * MVDR (Capon) weights: w = R^{-1} a_s / (a_s^H R^{-1} a_s).
 */
export function mvdrWeights(rMat: CMat, aS: CMat, diagLoading = 0): CMat {
  const n = rMat.rows;
  const rLoaded = cmatZeros(n, n);
  rLoaded.data.set(rMat.data);
  if (diagLoading > 0) {
    for (let i = 0; i < n; i++) {
      rLoaded.data[2 * (i * n + i)] += diagLoading;
    }
  }
  const rInv = cmatInverse(rLoaded);
  const num = cmatMul(rInv, aS);
  const [denRe, denIm] = cvecDot(aS, num);
  const denMag2 = denRe * denRe + denIm * denIm;
  if (denMag2 < 1e-28) return conventionalWeights(aS);
  const w = cmatZeros(n, 1);
  // w = num / den
  const invRe = denRe / denMag2;
  const invIm = -denIm / denMag2;
  for (let i = 0; i < n; i++) {
    const nr = num.data[2 * i];
    const ni = num.data[2 * i + 1];
    w.data[2 * i] = nr * invRe - ni * invIm;
    w.data[2 * i + 1] = nr * invIm + ni * invRe;
  }
  return w;
}

/**
 * Sample-matrix-inversion MVDR using K seeded complex Gaussian snapshots.
 */
export function sampleMvdrWeights(
  scene: AdaptiveScene,
  snapshots: number,
  diagLoading: number,
  seed: number,
): CMat {
  const { n, dLambda, thetaSDeg, snrDb, interferers, steerErrorDeg = 0 } = scene;
  const rng = createRng(seed);
  const aS = steeringVector(n, dLambda, thetaSDeg);
  const aSNominal = steeringVector(n, dLambda, thetaSDeg + steerErrorDeg);
  const ampS = Math.sqrt(Math.pow(10, snrDb / 10));
  const intfVecs = interferers.map((it) => ({
    a: steeringVector(n, dLambda, it.thetaDeg),
    amp: Math.sqrt(Math.pow(10, it.inrDb / 10)),
  }));

  const rHat = cmatZeros(n, n);
  const xRe = new Float64Array(n);
  const xIm = new Float64Array(n);

  for (let k = 0; k < snapshots; k++) {
    const [sr, si] = rng.randnComplex();
    for (let m = 0; m < n; m++) {
      const [nr, ni] = rng.randnComplex();
      const asr = aS.data[2 * m];
      const asi = aS.data[2 * m + 1];
      xRe[m] = ampS * (asr * sr - asi * si) + nr;
      xIm[m] = ampS * (asr * si + asi * sr) + ni;
    }
    for (const iv of intfVecs) {
      const [ir, ii] = rng.randnComplex();
      for (let m = 0; m < n; m++) {
        const ar = iv.a.data[2 * m];
        const ai = iv.a.data[2 * m + 1];
        xRe[m] += iv.amp * (ar * ir - ai * ii);
        xIm[m] += iv.amp * (ar * ii + ai * ir);
      }
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const idx = 2 * (r * n + c);
        rHat.data[idx] += xRe[r] * xRe[c] + xIm[r] * xIm[c];
        rHat.data[idx + 1] += xIm[r] * xRe[c] - xRe[r] * xIm[c];
      }
    }
  }
  const invK = 1 / Math.max(1, snapshots);
  for (let i = 0; i < rHat.data.length; i++) rHat.data[i] *= invK;

  return mvdrWeights(rHat, aSNominal, diagLoading);
}

/**
 * Output SINR = (|w^H a_s|^2 * sigma_s^2) / (w^H R_in w), in dB.
 */
export function computeOutputSinrDb(
  w: CMat,
  aS: CMat,
  sigmaS2: number,
  rIn: CMat,
): number {
  const [sr, si] = cvecDot(w, aS);
  const sigPow = (sr * sr + si * si) * sigmaS2;
  const inPow = quadFormReal(w, rIn);
  if (inPow <= 1e-30 || sigPow <= 1e-30) return -120;
  return 10 * Math.log10(sigPow / inPow);
}

/**
 * Array response pattern |w^H a(theta)| in dB, normalized to 0 dB at peak or raw.
 */
export function arrayPatternDb(
  w: CMat,
  dLambda: number,
  anglesDeg: number[],
  normalizeToPeak = false,
): number[] {
  const n = w.rows;
  const lin = new Array<number>(anglesDeg.length);
  let maxMag = 1e-12;
  for (let i = 0; i < anglesDeg.length; i++) {
    const s = Math.sin((anglesDeg[i] * Math.PI) / 180);
    const k = 2 * Math.PI * dLambda * s;
    let re = 0;
    let im = 0;
    for (let m = 0; m < n; m++) {
      const phi = k * m;
      const ar = Math.cos(phi);
      const ai = Math.sin(phi);
      // w^H * a = sum conj(w_m) * a_m
      const wr = w.data[2 * m];
      const wi = w.data[2 * m + 1];
      re += wr * ar + wi * ai;
      im += wr * ai - wi * ar;
    }
    const mag = Math.hypot(re, im);
    lin[i] = mag;
    if (mag > maxMag) maxMag = mag;
  }
  const ref = normalizeToPeak ? maxMag : 1;
  return lin.map((m) => Math.max(-120, 20 * Math.log10(Math.max(m / ref, 1e-6))));
}

/**
 * Eigenvalue spread & theoretical / practical LMS step-size limits.
 */
export function eigSpread(rMat: CMat): {
  eigenvalues: number[];
  lambdaMax: number;
  lambdaMin: number;
  spread: number;
  traceR: number;
  muMaxTheory: number;
  muMaxSafe: number;
} {
  const { values } = hermitianEigen(rMat);
  const lambdaMax = Math.max(values[0], 1e-12);
  const lambdaMin = Math.max(values[values.length - 1], 1e-12);
  const [traceR] = cmatTrace(rMat);
  return {
    eigenvalues: values,
    lambdaMax,
    lambdaMin,
    spread: lambdaMax / lambdaMin,
    traceR,
    muMaxTheory: 2 / lambdaMax,
    muMaxSafe: 2 / (3 * Math.max(traceR, 1e-12)),
  };
}

export interface LmsResult {
  weights: CMat;
  sinrHistoryDb: Float64Array; // instantaneous ideal SINR at each step
  slidingSinrDb: Float64Array; // 200-pt sliding average SINR
  windowAvgSinrDb: number; // average over [winStart, winEnd]
  w0Trajectory: Array<[number, number]>; // subsampled w_0(n) in complex plane
  w1Trajectory: Array<[number, number]>;
  diverged: boolean;
  divergedAt: number;
}

/**
 * Run complex LMS (or NLMS) adaptive beamformer with seeded PRNG.
 * Update rule (Spec D3-s6): w(n+1) = w(n) + mu * conj(e(n)) * x(n),
 * where e(n) = s(n) - w(n)^H x(n).
 */
export function runLms(params: {
  scene: AdaptiveScene;
  mu: number;
  iters: number;
  seed: number;
  normalized?: boolean;
  windowStart?: number;
  windowEnd?: number;
}): LmsResult {
  const {
    scene,
    mu,
    iters,
    seed,
    normalized = false,
    windowStart = Math.min(800, Math.floor(iters * 0.4)),
    windowEnd = Math.min(1000, iters),
  } = params;
  const { n, dLambda, thetaSDeg, snrDb, interferers } = scene;
  const { aS, sigmaS2, rIn } = buildCovariance(scene);

  const rng = createRng(seed);
  const ampS = Math.sqrt(sigmaS2);
  const intfVecs = interferers.map((it) => ({
    a: steeringVector(n, dLambda, it.thetaDeg),
    amp: Math.sqrt(Math.pow(10, it.inrDb / 10)),
  }));

  const w = cmatZeros(n, 1);
  const xRe = new Float64Array(n);
  const xIm = new Float64Array(n);

  const sinrHistoryDb = new Float64Array(iters);
  const slidingSinrDb = new Float64Array(iters);
  const w0Trajectory: Array<[number, number]> = [];
  const w1Trajectory: Array<[number, number]> = [];
  const trajStride = Math.max(1, Math.floor(iters / 200));

  let diverged = false;
  let divergedAt = -1;
  let slideSum = 0;
  const slideLen = 200;

  for (let iter = 0; iter < iters; iter++) {
    if (diverged) {
      sinrHistoryDb[iter] = -120;
      slideSum += -120;
      if (iter >= slideLen) slideSum -= sinrHistoryDb[iter - slideLen];
      slidingSinrDb[iter] = slideSum / Math.min(iter + 1, slideLen);
      continue;
    }

    // Generate complex Gaussian desired signal, interferers, and noise
    const [sr, si] = rng.randnComplex();
    const dsRe = ampS * sr;
    const dsIm = ampS * si;

    let xNorm2 = 0;
    for (let m = 0; m < n; m++) {
      const [nr, ni] = rng.randnComplex();
      const asr = aS.data[2 * m];
      const asi = aS.data[2 * m + 1];
      xRe[m] = asr * dsRe - asi * dsIm + nr;
      xIm[m] = asr * dsIm + asi * dsRe + ni;
    }
    for (const iv of intfVecs) {
      const [ir, ii] = rng.randnComplex();
      const irA = iv.amp * ir;
      const iiA = iv.amp * ii;
      for (let m = 0; m < n; m++) {
        const ar = iv.a.data[2 * m];
        const ai = iv.a.data[2 * m + 1];
        xRe[m] += ar * irA - ai * iiA;
        xIm[m] += ar * iiA + ai * irA;
      }
    }

    // y = w^H * x
    let yr = 0;
    let yi = 0;
    for (let m = 0; m < n; m++) {
      const wr = w.data[2 * m];
      const wi = w.data[2 * m + 1];
      yr += wr * xRe[m] + wi * xIm[m];
      yi += wr * xIm[m] - wi * xRe[m];
      xNorm2 += xRe[m] * xRe[m] + xIm[m] * xIm[m];
    }

    // e = d - y (reference signal d(n) = s(n) = ampS * (sr + j*si))
    const er = dsRe - yr;
    const ei = dsIm - yi;

    // conj(e) = er - j*ei
    const step = normalized ? mu / (1e-6 + xNorm2) : mu;
    let wInf = 0;
    for (let m = 0; m < n; m++) {
      const dr = step * (er * xRe[m] + ei * xIm[m]);
      const di = step * (er * xIm[m] - ei * xRe[m]);
      w.data[2 * m] += dr;
      w.data[2 * m + 1] += di;
      const mag = Math.hypot(w.data[2 * m], w.data[2 * m + 1]);
      if (mag > wInf) wInf = mag;
    }

    if (!Number.isFinite(wInf) || wInf > 1e6) {
      diverged = true;
      divergedAt = iter;
      sinrHistoryDb[iter] = -120;
    } else {
      sinrHistoryDb[iter] = computeOutputSinrDb(w, aS, sigmaS2, rIn);
    }

    slideSum += sinrHistoryDb[iter];
    if (iter >= slideLen) {
      slideSum -= sinrHistoryDb[iter - slideLen];
    }
    slidingSinrDb[iter] = slideSum / Math.min(iter + 1, slideLen);

    if (iter % trajStride === 0 || iter === iters - 1) {
      w0Trajectory.push([w.data[0], w.data[1]]);
      if (n > 1) w1Trajectory.push([w.data[2], w.data[3]]);
    }
  }

  let winSum = 0;
  let winCnt = 0;
  const s0 = Math.max(0, Math.min(iters - 1, windowStart));
  const s1 = Math.max(s0 + 1, Math.min(iters, windowEnd));
  for (let i = s0; i < s1; i++) {
    winSum += sinrHistoryDb[i];
    winCnt++;
  }

  return {
    weights: w,
    sinrHistoryDb,
    slidingSinrDb,
    windowAvgSinrDb: winCnt > 0 ? winSum / winCnt : -120,
    w0Trajectory,
    w1Trajectory,
    diverged,
    divergedAt,
  };
}
