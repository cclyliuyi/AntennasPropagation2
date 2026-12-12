/**
 * T2.1: Physics-Guided Array Inversion vs. Unconstrained Black-Box Surrogate
 *
 * Pure deterministic Float64 electromagnetic inversion kernel (zero LLM API calls).
 * Compares:
 *   1. True N-element ULA far-field radiation pattern F_true(u) = a^T(u) w_true
 *   2. Physics-Guided Array Manifold + Tikhonov Regularization:
 *        w_hat = (A^H A + lambda_reg * I)^{-1} A^H y
 *        F_phys(u) = a^T(u) w_hat
 *   3. Unconstrained Black-Box Surrogate (degree-P polynomial LSQ on normalized u,
 *      without Maxwell bandlimited array-manifold prior)
 */

export interface Complex {
  re: number;
  im: number;
}

export interface ArrayInversionParams {
  /** Number of ULA elements (default 8) */
  nElements: number;
  /** Inter-element spacing in wavelengths d/lambda (default 0.5) */
  dLambda: number;
  /** Number of measured angular samples M in [6, 24] (default 12) */
  sampleCount: number;
  /** Observation half-angle theta_obs in degrees [20, 70] (default 35) */
  obsHalfAngleDeg: number;
  /** Signal-to-noise ratio in dB [5, 40] or Infinity for noiseless check (default 20) */
  snrDb: number;
  /** Base-10 logarithm of Tikhonov regularization parameter [-10, 0] (default -2) */
  log10LambdaReg: number;
  /** Main beam steering angle of true array in degrees (default 15) */
  steerDeg?: number;
  /** Deterministic PRNG seed for reproducible additive complex Gaussian noise */
  seed?: number;
}

export interface SamplePoint {
  thetaDeg: number;
  u: number;
  trueDb: number;
  measuredDb: number;
  y: Complex;
}

export interface PatternCurvePoint {
  thetaDeg: number;
  u: number;
  inObsZone: boolean;
  trueVal: Complex;
  physVal: Complex;
  bbVal: Complex;
  trueDb: number;
  physDb: number;
  bbDb: number;
}

export interface ModelAuditMetrics {
  interpRmse: number;
  extrapRmse: number;
  fullRmse: number;
  radiatedPower: number;
  powerRatio: number;
  peakDb: number;
  powerViolation: boolean;
  unphysicalPeak: boolean;
  hasViolation: boolean;
}

export interface ArrayInversionResult {
  params: Required<ArrayInversionParams>;
  uObs: number;
  trueWeights: Complex[];
  physWeights: Complex[];
  weightRelError: number;
  samples: SamplePoint[];
  curve: PatternCurvePoint[];
  truePower: number;
  physicsMetrics: ModelAuditMetrics;
  blackBoxMetrics: ModelAuditMetrics;
  /** Percentage reduction in extrapolation RMSE of physics-guided vs black-box */
  extrapRmseReductionPct: number;
}

export const DEFAULT_ARRAY_INVERSION_PARAMS: Required<ArrayInversionParams> = {
  nElements: 8,
  dLambda: 0.5,
  sampleCount: 12,
  obsHalfAngleDeg: 35,
  snrDb: 20,
  log10LambdaReg: -2,
  steerDeg: 15,
  seed: 20260408,
};

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

function cAbs2(a: Complex): number {
  return a.re * a.re + a.im * a.im;
}

function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

function toDb(mag: number, floorDb = -60): number {
  if (!Number.isFinite(mag) || mag <= 0) return floorDb;
  const db = 20 * Math.log10(mag);
  return Math.max(floorDb, db);
}

/** Deterministic Mulberry32 PRNG */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic standard normal via Box-Muller */
function createNormalRng(seed: number): () => number {
  const nextU = createSeededRng(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u1 = nextU();
    let u2 = nextU();
    while (u1 <= 1e-12) u1 = nextU();
    const r = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;
    spare = r * Math.sin(theta);
    return r * Math.cos(theta);
  };
}

/**
 * Solve complex linear system M * x = b using Gaussian elimination with partial pivoting.
 * Operates in Float64 and does not mutate input arrays.
 */
export function solveComplexLinearSystem(
  matrix: Complex[][],
  rhs: Complex[]
): Complex[] {
  const n = rhs.length;
  const A: Complex[][] = matrix.map((row) => row.map((v) => ({ re: v.re, im: v.im })));
  const b: Complex[] = rhs.map((v) => ({ re: v.re, im: v.im }));

  for (let col = 0; col < n; col++) {
    // Partial pivot selection by largest magnitude
    let pivotRow = col;
    let pivotMag = cAbs2(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const mag = cAbs2(A[r][col]);
      if (mag > pivotMag) {
        pivotMag = mag;
        pivotRow = r;
      }
    }

    if (pivotRow !== col) {
      const tmpRow = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = A[col][col];
    if (cAbs2(pivot) < 1e-30) {
      continue;
    }

    for (let r = col + 1; r < n; r++) {
      const factor = cDiv(A[r][col], pivot);
      A[r][col] = { re: 0, im: 0 };
      for (let c = col + 1; c < n; c++) {
        A[r][c] = cSub(A[r][c], cMul(factor, A[col][c]));
      }
      b[r] = cSub(b[r], cMul(factor, b[col]));
    }
  }

  // Back substitution
  const x: Complex[] = Array.from({ length: n }, () => ({ re: 0, im: 0 }));
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < n; c++) {
      sum = cSub(sum, cMul(A[r][c], x[c]));
    }
    const diag = A[r][r];
    x[r] = cAbs2(diag) > 1e-30 ? cDiv(sum, diag) : { re: 0, im: 0 };
  }

  return x;
}

/**
 * Solve real linear system M * x = b via Gaussian elimination with partial pivoting.
 */
function solveRealLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const A = matrix.map((row) => row.slice());
  const b = rhs.slice();

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotAbs = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > pivotAbs) {
        pivotAbs = val;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
      [b[col], b[pivotRow]] = [b[pivotRow], b[col]];
    }
    const piv = A[col][col];
    if (Math.abs(piv) < 1e-18) continue;
    for (let r = col + 1; r < n; r++) {
      const factor = A[r][col] / piv;
      A[r][col] = 0;
      for (let c = col + 1; c < n; c++) {
        A[r][c] -= factor * A[col][c];
      }
      b[r] -= factor * b[col];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < n; c++) {
      sum -= A[r][c] * x[c];
    }
    x[r] = Math.abs(A[r][r]) > 1e-18 ? sum / A[r][r] : 0;
  }
  return x;
}

/** Element positions x_n / lambda centered around zero */
function elementPositions(nElements: number, dLambda: number): number[] {
  const half = (nElements - 1) / 2;
  return Array.from({ length: nElements }, (_, n) => (n - half) * dLambda);
}

/** Construct true tapered ULA complex excitation normalized to unit peak pattern */
function buildTrueWeights(
  nElements: number,
  dLambda: number,
  steerDeg: number
): Complex[] {
  const pos = elementPositions(nElements, dLambda);
  const u0 = Math.sin((steerDeg * Math.PI) / 180);
  const raw: Complex[] = pos.map((xn, n) => {
    const t = nElements > 1 ? (n - (nElements - 1) / 2) / nElements : 0;
    const amp = 0.45 + 0.55 * Math.cos(Math.PI * t) ** 2;
    const phase = -2 * Math.PI * xn * u0;
    return { re: amp * Math.cos(phase), im: amp * Math.sin(phase) };
  });

  // Normalize so |F_true(u0)| = 1.0 (sum of real amplitudes = 1)
  const sumAmp = raw.reduce((acc, w) => acc + cAbs(w), 0);
  return raw.map((w) => ({ re: w.re / sumAmp, im: w.im / sumAmp }));
}

/** Evaluate array pattern F(u) = sum_n w_n exp(j 2 pi x_n u) */
function evalArrayPattern(pos: number[], weights: Complex[], u: number): Complex {
  let re = 0;
  let im = 0;
  for (let n = 0; n < pos.length; n++) {
    const phi = 2 * Math.PI * pos[n] * u;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    re += weights[n].re * cp - weights[n].im * sp;
    im += weights[n].re * sp + weights[n].im * cp;
  }
  return { re, im };
}

/** Trapezoidal integral of |F(u)|^2 over u in [-1, 1] */
function integrateRadiatedPower(us: number[], vals: Complex[]): number {
  let area = 0;
  for (let i = 1; i < us.length; i++) {
    const du = us[i] - us[i - 1];
    const p0 = cAbs2(vals[i - 1]);
    const p1 = cAbs2(vals[i]);
    area += 0.5 * (p0 + p1) * du;
  }
  return area;
}

/**
 * Run complete side-by-side comparison between Physics-Guided Array Inversion
 * and Unconstrained Polynomial Black-Box Surrogate.
 */
export function runArrayInversionComparison(
  input: Partial<ArrayInversionParams> = {}
): ArrayInversionResult {
  const params: Required<ArrayInversionParams> = {
    nElements: Math.max(4, Math.min(16, Math.round(input.nElements ?? DEFAULT_ARRAY_INVERSION_PARAMS.nElements))),
    dLambda: input.dLambda ?? DEFAULT_ARRAY_INVERSION_PARAMS.dLambda,
    sampleCount: Math.max(6, Math.min(24, Math.round(input.sampleCount ?? DEFAULT_ARRAY_INVERSION_PARAMS.sampleCount))),
    obsHalfAngleDeg: Math.max(15, Math.min(80, input.obsHalfAngleDeg ?? DEFAULT_ARRAY_INVERSION_PARAMS.obsHalfAngleDeg)),
    snrDb: input.snrDb ?? DEFAULT_ARRAY_INVERSION_PARAMS.snrDb,
    log10LambdaReg: Math.max(-12, Math.min(1, input.log10LambdaReg ?? DEFAULT_ARRAY_INVERSION_PARAMS.log10LambdaReg)),
    steerDeg: input.steerDeg ?? DEFAULT_ARRAY_INVERSION_PARAMS.steerDeg,
    seed: input.seed ?? DEFAULT_ARRAY_INVERSION_PARAMS.seed,
  };

  const { nElements, dLambda, sampleCount, obsHalfAngleDeg, snrDb, log10LambdaReg, steerDeg, seed } = params;
  const pos = elementPositions(nElements, dLambda);
  const trueWeights = buildTrueWeights(nElements, dLambda, steerDeg);
  const uObs = Math.sin((obsHalfAngleDeg * Math.PI) / 180);

  // 1. Generate observation angles and true noiseless readings
  const sampleThetas = Array.from({ length: sampleCount }, (_, m) =>
    -obsHalfAngleDeg + (2 * m * obsHalfAngleDeg) / Math.max(1, sampleCount - 1)
  );
  const sampleUs = sampleThetas.map((deg) => Math.sin((deg * Math.PI) / 180));
  const trueAtSamples = sampleUs.map((u) => evalArrayPattern(pos, trueWeights, u));

  const sigPower =
    trueAtSamples.reduce((acc, v) => acc + cAbs2(v), 0) / Math.max(1, sampleCount);
  const noiseStd =
    Number.isFinite(snrDb)
      ? Math.sqrt((sigPower * Math.pow(10, -snrDb / 10)) / 2)
      : 0;

  const normalRng = createNormalRng(seed);
  const ySamples: Complex[] = trueAtSamples.map((v) => ({
    re: v.re + noiseStd * normalRng(),
    im: v.im + noiseStd * normalRng(),
  }));

  const samples: SamplePoint[] = sampleThetas.map((thetaDeg, m) => ({
    thetaDeg,
    u: sampleUs[m],
    trueDb: toDb(cAbs(trueAtSamples[m])),
    measuredDb: toDb(cAbs(ySamples[m])),
    y: ySamples[m],
  }));

  // 2. Model A: Physics-Guided Array Manifold + Tikhonov Regularization
  //    (A^H A + lambda_reg * I) w_hat = A^H y
  const A: Complex[][] = sampleUs.map((u) =>
    pos.map((xn) => {
      const phi = 2 * Math.PI * xn * u;
      return { re: Math.cos(phi), im: Math.sin(phi) };
    })
  );

  const invM = 1 / Math.max(1, sampleCount);
  const lambdaReg = Math.pow(10, log10LambdaReg);
  const AhA: Complex[][] = Array.from({ length: nElements }, (_, i) =>
    Array.from({ length: nElements }, (_, j) => {
      let re = 0;
      let im = 0;
      for (let m = 0; m < sampleCount; m++) {
        const prod = cMul(cConj(A[m][i]), A[m][j]);
        re += prod.re;
        im += prod.im;
      }
      re *= invM;
      im *= invM;
      if (i === j) re += lambdaReg;
      return { re, im };
    })
  );

  const Ahy: Complex[] = Array.from({ length: nElements }, (_, i) => {
    let re = 0;
    let im = 0;
    for (let m = 0; m < sampleCount; m++) {
      const prod = cMul(cConj(A[m][i]), ySamples[m]);
      re += prod.re;
      im += prod.im;
    }
    return { re: re * invM, im: im * invM };
  });

  const physWeights = solveComplexLinearSystem(AhA, Ahy);

  // Relative weight reconstruction error ||w_hat - w_true||_2 / ||w_true||_2
  const wErrNorm = Math.sqrt(
    trueWeights.reduce((acc, w, i) => acc + cAbs2(cSub(physWeights[i], w)), 0)
  );
  const wTrueNorm = Math.sqrt(trueWeights.reduce((acc, w) => acc + cAbs2(w), 0));
  const weightRelError = wTrueNorm > 0 ? wErrNorm / wTrueNorm : 0;

  // 3. Model B: Unconstrained Black-Box Surrogate (Polynomial regression on u / uObs)
  //    No physical manifold or bandlimit constraint; degree chosen to closely interpolate samples
  const polyDeg = Math.max(4, Math.min(7, sampleCount - 2));
  const pCols = polyDeg + 1;
  const Phi: number[][] = sampleUs.map((u) => {
    const z = u / Math.max(0.15, uObs);
    return Array.from({ length: pCols }, (_, p) => Math.pow(z, p));
  });

  const PtP: number[][] = Array.from({ length: pCols }, (_, i) =>
    Array.from({ length: pCols }, (_, j) => {
      let s = 0;
      for (let m = 0; m < sampleCount; m++) s += Phi[m][i] * Phi[m][j];
      // Minimal numerical ridge only for floating-point stability
      if (i === j) s += 1e-8;
      return s;
    })
  );

  const PtyRe = Array.from({ length: pCols }, (_, i) => {
    let s = 0;
    for (let m = 0; m < sampleCount; m++) s += Phi[m][i] * ySamples[m].re;
    return s;
  });
  const PtyIm = Array.from({ length: pCols }, (_, i) => {
    let s = 0;
    for (let m = 0; m < sampleCount; m++) s += Phi[m][i] * ySamples[m].im;
    return s;
  });

  const coeffRe = solveRealLinearSystem(PtP, PtyRe);
  const coeffIm = solveRealLinearSystem(PtP, PtyIm);

  const evalBlackBox = (u: number): Complex => {
    const z = u / Math.max(0.15, uObs);
    let re = 0;
    let im = 0;
    let zPow = 1;
    for (let p = 0; p < pCols; p++) {
      re += coeffRe[p] * zPow;
      im += coeffIm[p] * zPow;
      zPow *= z;
    }
    return { re, im };
  };

  // 4. Evaluate on dense full-hemisphere grid theta in [-90, +90] deg (0.5 deg step)
  const nGrid = 361;
  const curve: PatternCurvePoint[] = [];
  for (let k = 0; k < nGrid; k++) {
    const thetaDeg = -90 + (180 * k) / (nGrid - 1);
    const u = Math.sin((thetaDeg * Math.PI) / 180);
    const inObsZone = Math.abs(thetaDeg) <= obsHalfAngleDeg + 1e-9;

    const trueVal = evalArrayPattern(pos, trueWeights, u);
    const physVal = evalArrayPattern(pos, physWeights, u);
    const bbVal = evalBlackBox(u);

    curve.push({
      thetaDeg,
      u,
      inObsZone,
      trueVal,
      physVal,
      bbVal,
      trueDb: toDb(cAbs(trueVal)),
      physDb: toDb(cAbs(physVal)),
      bbDb: toDb(cAbs(bbVal)),
    });
  }

  // 5. Compute power conservation integrals and RMSE metrics
  const gridUs = curve.map((c) => c.u);
  const truePower = integrateRadiatedPower(
    gridUs,
    curve.map((c) => c.trueVal)
  );

  const computeAudit = (
    pickVal: (pt: PatternCurvePoint) => Complex,
    pickDb: (pt: PatternCurvePoint) => number
  ): ModelAuditMetrics => {
    let inSum2 = 0;
    let inCnt = 0;
    let exSum2 = 0;
    let exCnt = 0;
    let peakDb = -Infinity;

    for (const pt of curve) {
      const val = pickVal(pt);
      const err2 = cAbs2(cSub(val, pt.trueVal));
      if (pt.inObsZone) {
        inSum2 += err2;
        inCnt++;
      } else {
        exSum2 += err2;
        exCnt++;
      }
      const db = pickDb(pt);
      if (db > peakDb) peakDb = db;
    }

    const interpRmse = inCnt > 0 ? Math.sqrt(inSum2 / inCnt) : 0;
    const extrapRmse = exCnt > 0 ? Math.sqrt(exSum2 / exCnt) : 0;
    const fullRmse = Math.sqrt((inSum2 + exSum2) / Math.max(1, inCnt + exCnt));
    const radiatedPower = integrateRadiatedPower(
      gridUs,
      curve.map(pickVal)
    );
    const powerRatio = truePower > 0 ? radiatedPower / truePower : 1;
    const powerViolation = powerRatio > 1.25 || powerRatio < 0.75;
    const unphysicalPeak = peakDb > 6.0;

    return {
      interpRmse,
      extrapRmse,
      fullRmse,
      radiatedPower,
      powerRatio,
      peakDb,
      powerViolation,
      unphysicalPeak,
      hasViolation: powerViolation || unphysicalPeak,
    };
  };

  const physicsMetrics = computeAudit(
    (pt) => pt.physVal,
    (pt) => pt.physDb
  );
  const blackBoxMetrics = computeAudit(
    (pt) => pt.bbVal,
    (pt) => pt.bbDb
  );

  const extrapRmseReductionPct =
    blackBoxMetrics.extrapRmse > 1e-12
      ? ((blackBoxMetrics.extrapRmse - physicsMetrics.extrapRmse) /
          blackBoxMetrics.extrapRmse) *
        100
      : 0;

  return {
    params,
    uObs,
    trueWeights,
    physWeights,
    weightRelError,
    samples,
    curve,
    truePower,
    physicsMetrics,
    blackBoxMetrics,
    extrapRmseReductionPct,
  };
}
