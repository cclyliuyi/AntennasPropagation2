// Two-mode degenerate perturbation circular polarization model (D7, S5, G-08, P7, C4).

export type CpSense = 'RHCP' | 'LHCP';
export type CpFeedScheme = 'single' | 'dual-hybrid';

export interface CpPointResult {
  fNorm: number;        // f / f0
  ampA: number;
  ampB: number;
  phaseADeg: number;
  phaseBDeg: number;
  phaseDiffDeg: number; // arg(B) - arg(A), wrapped to [-180, 180]
  arLin: number;
  arDb: number;
  tiltDeg: number;
  sense: CpSense;
}

export interface CpGeometryResult {
  splitFrac: number;     // Δ = (fb - fa) / f0
  splitPct: number;
  cornerAreaPct: number; // ΔS / S = Δ / 2 (%)
  aspectRatio: number;   // L / W = 1 + Δ
  optimalSplitPct: number;
}

/**
 * Single resonator complex transfer function A(f) = 1 / [1 + j Q (f/fm - fm/f)].
 */
export function cpModeResponse(
  fNorm: number,
  fmNorm: number,
  Q: number,
): { re: number; im: number; amp: number; phaseDeg: number } {
  const x = Q * (fNorm / fmNorm - fmNorm / fNorm);
  const denom = 1 + x * x;
  const re = 1 / denom;
  const im = -x / denom;
  const amp = 1 / Math.sqrt(denom);
  const phaseDeg = (Math.atan2(im, re) * 180) / Math.PI;
  return { re, im, amp, phaseDeg };
}

/**
 * Compute polarization ellipse axial ratio (dB), tilt, and phase difference from orthogonal
 * complex fields (Ea, Eb) at normalized frequency fNorm = f/f0.
 */
export function cpAxialRatio(params: {
  fNorm: number;
  Q: number;
  splitFrac: number;
  imbalanceDb?: number;
  sense?: CpSense;
  feedScheme?: CpFeedScheme;
}): CpPointResult {
  const {
    fNorm,
    Q,
    splitFrac,
    imbalanceDb = 0,
    sense = 'RHCP',
    feedScheme = 'single',
  } = params;

  const imbLin = Math.pow(10, imbalanceDb / 20);

  let ampA: number;
  let ampB: number;
  let phaseADeg: number;
  let phaseBDeg: number;

  if (feedScheme === 'dual-hybrid') {
    // Ideal 90° hybrid feeds two identical degenerate modes (Δ = 0) with 90° quadrature phase
    const m = cpModeResponse(fNorm, 1.0, Q);
    ampA = m.amp;
    ampB = m.amp * imbLin;
    phaseADeg = m.phaseDeg;
    phaseBDeg = m.phaseDeg + (sense === 'RHCP' ? 90 : -90);
  } else {
    const fa = 1 - 0.5 * splitFrac;
    const fb = 1 + 0.5 * splitFrac;
    const rA = cpModeResponse(fNorm, fa, Q);
    const rB = cpModeResponse(fNorm, fb, Q);
    if (sense === 'RHCP') {
      ampA = rA.amp;
      ampB = rB.amp * imbLin;
      phaseADeg = rA.phaseDeg;
      phaseBDeg = rB.phaseDeg;
    } else {
      ampA = rB.amp;
      ampB = rA.amp * imbLin;
      phaseADeg = rB.phaseDeg;
      phaseBDeg = rA.phaseDeg;
    }
  }

  let phaseDiffDeg = phaseBDeg - phaseADeg;
  while (phaseDiffDeg > 180) phaseDiffDeg -= 360;
  while (phaseDiffDeg < -180) phaseDiffDeg += 360;

  const deltaRad = (phaseDiffDeg * Math.PI) / 180;
  const a2 = ampA * ampA;
  const b2 = ampB * ampB;
  const disc = Math.sqrt(
    Math.max(0, a2 * a2 + b2 * b2 + 2 * a2 * b2 * Math.cos(2 * deltaRad)),
  );
  const majorSq = 0.5 * (a2 + b2 + disc);
  const minorSq = Math.max(0, 0.5 * (a2 + b2 - disc));

  const arLin = minorSq > 1e-18 ? Math.sqrt(majorSq / minorSq) : 1e6;
  const arDb = Math.min(60, 20 * Math.log10(arLin));

  // Ellipse tilt angle (degrees)
  const tiltRad = 0.5 * Math.atan2(2 * ampA * ampB * Math.cos(deltaRad), a2 - b2);
  const tiltDeg = (tiltRad * 180) / Math.PI;
  const actualSense: CpSense = Math.sin(deltaRad) >= 0 ? 'RHCP' : 'LHCP';

  return {
    fNorm,
    ampA,
    ampB,
    phaseADeg,
    phaseBDeg,
    phaseDiffDeg,
    arLin,
    arDb,
    tiltDeg,
    sense: actualSense,
  };
}

/**
 * Geometry perturbation mapping from frequency split Δ (D7-s6, G-08).
 */
export function cpGeometryFromSplit(splitFrac: number, Q: number): CpGeometryResult {
  return {
    splitFrac,
    splitPct: splitFrac * 100,
    cornerAreaPct: (splitFrac / 2) * 100,
    aspectRatio: 1 + splitFrac,
    optimalSplitPct: (1 / Q) * 100,
  };
}

/**
 * Compute 3 dB axial ratio fractional bandwidth via bisection around fNorm = 1 (G-08, P7).
 * Returns arBwFrac (e.g. 0.00868 at Q=40) and arBwPct.
 */
export function cpArBandwidth(params: {
  Q: number;
  splitFrac: number;
  imbalanceDb?: number;
  sense?: CpSense;
  arThresholdDb?: number;
  feedScheme?: CpFeedScheme;
}): {
  arAtF0Db: number;
  phaseDiffAtF0Deg: number;
  arBwFrac: number;
  arBwPct: number;
  arBwTimesQ: number;
  fLowNorm: number | null;
  fHighNorm: number | null;
} {
  const { Q, splitFrac, imbalanceDb = 0, sense, arThresholdDb = 3.0, feedScheme = 'single' } = params;
  const center = cpAxialRatio({ fNorm: 1.0, Q, splitFrac, imbalanceDb, sense, feedScheme });

  if (feedScheme === 'dual-hybrid') {
    // Ideal hybrid: AR depends only on imbalance; bandwidth limited by impedance BW = 1/(sqrt(2)*Q)
    const fbwFrac = center.arDb <= arThresholdDb + 1e-10 ? 1 / (Math.SQRT2 * Q) : 0;
    return {
      arAtF0Db: center.arDb,
      phaseDiffAtF0Deg: center.phaseDiffDeg,
      arBwFrac: fbwFrac,
      arBwPct: fbwFrac * 100,
      arBwTimesQ: fbwFrac * Q,
      fLowNorm: fbwFrac > 0 ? 1 - 0.5 * fbwFrac : null,
      fHighNorm: fbwFrac > 0 ? 1 + 0.5 * fbwFrac : null,
    };
  }

  // Search around fNorm = 1 for the minimum AR frequency in case of slight asymmetry
  const span = Math.max(0.02, 2.5 / Q);
  const nGrid = 201;
  let bestF = 1.0;
  let bestAr = center.arDb;
  for (let i = 0; i < nGrid; i++) {
    const f = 1 - span + (2 * span * i) / (nGrid - 1);
    const ar = cpAxialRatio({ fNorm: f, Q, splitFrac, imbalanceDb, sense }).arDb;
    if (ar < bestAr) {
      bestAr = ar;
      bestF = f;
    }
  }

  if (bestAr > arThresholdDb) {
    return {
      arAtF0Db: center.arDb,
      phaseDiffAtF0Deg: center.phaseDiffDeg,
      arBwFrac: 0,
      arBwPct: 0,
      arBwTimesQ: 0,
      fLowNorm: null,
      fHighNorm: null,
    };
  }

  // Bisect lower edge below bestF
  let lo = bestF - span;
  let hi = bestF;
  while (cpAxialRatio({ fNorm: lo, Q, splitFrac, imbalanceDb, sense }).arDb <= arThresholdDb && lo > 0.5) {
    lo -= span;
  }
  for (let k = 0; k < 40; k++) {
    const mid = 0.5 * (lo + hi);
    if (cpAxialRatio({ fNorm: mid, Q, splitFrac, imbalanceDb, sense }).arDb <= arThresholdDb) hi = mid;
    else lo = mid;
  }
  const fLowNorm = 0.5 * (lo + hi);

  // Bisect upper edge above bestF
  lo = bestF;
  hi = bestF + span;
  while (cpAxialRatio({ fNorm: hi, Q, splitFrac, imbalanceDb, sense }).arDb <= arThresholdDb && hi < 1.5) {
    hi += span;
  }
  for (let k = 0; k < 40; k++) {
    const mid = 0.5 * (lo + hi);
    if (cpAxialRatio({ fNorm: mid, Q, splitFrac, imbalanceDb, sense }).arDb <= arThresholdDb) lo = mid;
    else hi = mid;
  }
  const fHighNorm = 0.5 * (lo + hi);

  const arBwFrac = Math.max(0, fHighNorm - fLowNorm);
  return {
    arAtF0Db: center.arDb,
    phaseDiffAtF0Deg: center.phaseDiffDeg,
    arBwFrac,
    arBwPct: arBwFrac * 100,
    arBwTimesQ: arBwFrac * Q,
    fLowNorm,
    fHighNorm,
  };
}

/**
 * Sweep two-mode CP response across normalized frequency band.
 */
export function cpSweep(params: {
  Q: number;
  splitFrac: number;
  imbalanceDb?: number;
  sense?: CpSense;
  feedScheme?: CpFeedScheme;
  nPoints?: number;
}): CpPointResult[] {
  const { Q, splitFrac, imbalanceDb = 0, sense = 'RHCP', feedScheme = 'single', nPoints = 161 } = params;
  const span = Math.min(0.2, Math.max(0.03, 3.0 / Q));
  const pts: CpPointResult[] = [];
  for (let i = 0; i < nPoints; i++) {
    const fNorm = 1 - span + (2 * span * i) / (nPoints - 1);
    pts.push(cpAxialRatio({ fNorm, Q, splitFrac, imbalanceDb, sense, feedScheme }));
  }
  return pts;
}
