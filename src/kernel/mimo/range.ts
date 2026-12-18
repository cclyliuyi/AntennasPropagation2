/**
 * Anechoic Chamber, Finite-Range Pattern Distortion, Specular Reflection Ripple,
 * and RSS Measurement Uncertainty Budget (Spec §8.4, G-10, G-11, P10).
 * Implements BOTH calculation paths for Iron Rule 1 ("两种算法，一个数"):
 *   Path A: Aperture FFT + quadratic phase exp(-j k x'^2 / (2R))
 *   Path B: Exact spherical-wave array element sum sum_n exp(-j k r_n) / r_n
 */

import { C0 } from '../constants.ts';
import { fft1d } from '../core/fft.ts';

export function farFieldDistanceM(daM: number, freqGhz: number): number {
  const lambda = C0 / (freqGhz * 1e9);
  return (2 * daM * daM) / lambda;
}

export function edgePhaseErrorDeg(daM: number, freqGhz: number, rangeM: number): number {
  const rff = farFieldDistanceM(daM, freqGhz);
  return 22.5 * (rff / Math.max(rangeM, 1e-9));
}

/**
 * Exact specular reflection ripple bounds (Spec D5-s4, G-11):
 *   +ripple = 20 log10(1 + r), -ripple = 20 log10(1 - r), r = 10^(reflDb/20).
 */
export function reflectionRippleDb(reflDb: number): {
  plusDb: number;
  minusDb: number;
  peakToPeakDb: number;
  rLinear: number;
} {
  const r = Math.pow(10, reflDb / 20);
  const plusDb = 20 * Math.log10(1 + r);
  const minusDb = r < 1 ? 20 * Math.log10(1 - r) : -60;
  return {
    plusDb,
    minusDb,
    peakToPeakDb: plusDb - minusDb,
    rLinear: r,
  };
}

/**
 * Constructive ripple only (legacy G-11), or a bound for either sign.
 * The tighter, destructive side requires 20 log10(1-r) >= -errDb.
 */
export function requiredReflectivityForSllDb(
  sllAbsDb: number,
  errDb = 1.0,
  bound: 'constructive' | 'both' = 'constructive',
): number {
  const rRel = bound === 'both' ? 1 - 10 ** (-errDb / 20) : 10 ** (errDb / 20) - 1;
  return 20 * Math.log10(rRel) - sllAbsDb;
}

export type AutTaperType = 'uniform' | 'taylor40' | 'horn20';

function apertureWeight(t: number, taper: AutTaperType): number {
  // t in [-0.5, 0.5]
  if (taper === 'uniform') return 1;
  if (taper === 'horn20') {
    // Cosine illumination on H-plane aperture
    return Math.cos(Math.PI * t);
  }
  // Taylor-like low-sidelobe (-40 dB) 3-term Blackman-Harris / raised-cosine taper
  const x = Math.PI * (t + 0.5);
  return 0.42 - 0.5 * Math.cos(2 * x) + 0.08 * Math.cos(4 * x);
}

/**
 * Evaluate finite-range 1D aperture pattern via high-resolution FFT + quadratic phase
 * (and direct quadrature at exact diagnostic angles for G-10 precision).
 */
export function finiteRangeAperturePattern(params: {
  daM: number;
  freqGhz: number;
  rangeM: number;
  taper?: AutTaperType;
  sourceBeamwidthDeg?: number; // source antenna -3 dB beamwidth (Approximation A5)
  anglesDeg?: number[];
}): {
  anglesDeg: number[];
  farFieldDb: number[];
  finiteRangeDb: number[];
  farFieldComplex: Array<[number, number]>;
  finiteRangeComplex: Array<[number, number]>;
  ffDistM: number;
  rangeRatio: number;
  edgePhaseDeg: number;
  gainBias1dDb: number;
  gainBias2dSquareDb: number;
  firstNullLevelDb: number;
  firstSllLevelDb: number;
} {
  const {
    daM,
    freqGhz,
    rangeM,
    taper = 'uniform',
    sourceBeamwidthDeg = 180,
    anglesDeg = Array.from({ length: 361 }, (_, i) => -90 + i * 0.5),
  } = params;

  const lambda = C0 / (freqGhz * 1e9);
  const k = (2 * Math.PI) / lambda;
  const ffDistM = (2 * daM * daM) / lambda;
  const rangeRatio = rangeM / ffDistM;
  const edgePhaseDeg = 22.5 / rangeRatio;

  // Source illumination taper across aperture (A5): Gaussian beam with -3 dB at half-beamwidth
  const halfBwRad = ((sourceBeamwidthDeg * 0.5) * Math.PI) / 180;
  // The taper multiplies field amplitude: at the half-power angle it is 1/√2.
  const sigmaRad = halfBwRad / Math.sqrt(Math.LN2);

  // Sample aperture on M = 256 points inside [-Da/2, Da/2], zero-padded to Nfft = 4096
  const mPts = 256;
  const nFft = 4096;
  const dx = daM / mPts;

  const ffRe = new Float64Array(nFft);
  const ffIm = new Float64Array(nFft);
  const frRe = new Float64Array(nFft);
  const frIm = new Float64Array(nFft);

  let weightSum = 0;
  for (let i = 0; i < mPts; i++) {
    const t = (i + 0.5) / mPts - 0.5; // [-0.5, 0.5]
    const xp = t * daM;
    const wAp = apertureWeight(t, taper);
    weightSum += wAp;

    // Source taper at angle atan(xp / rangeM)
    const angSrc = Math.atan2(Math.abs(xp), rangeM);
    const srcTaper =
      sourceBeamwidthDeg >= 175
        ? 1
        : Math.exp(-0.5 * (angSrc / Math.max(sigmaRad, 1e-4)) ** 2);

    // Quadratic phase exp(-j k xp^2 / (2 R))
    const qPhi = -(k * xp * xp) / (2 * rangeM);
    // Store centered around index 0 (wrap negative indices to end of FFT array for zero-phase centering)
    const idx = i >= mPts / 2 ? i - mPts / 2 : nFft + i - mPts / 2;
    ffRe[idx] = wAp;
    ffIm[idx] = 0;
    frRe[idx] = wAp * srcTaper * Math.cos(qPhi);
    frIm[idx] = wAp * srcTaper * Math.sin(qPhi);
  }

  // Forward FFT gives sum x_m exp(-j 2pi m q / Nfft). Evaluate directly or interpolate cleanly.
  // We run FFT1D here (reusing core/fft.ts) to compute the full spatial spectrum,
  // and sample u = sin(theta) via linear interpolation of the 4096-pt oversampled spectrum.
  fft1d(ffRe, ffIm, false);
  fft1d(frRe, frIm, false);

  const duBin = lambda / (nFft * dx); // u-spacing per FFT bin

  const sampleFft = (
    reArr: Float64Array,
    imArr: Float64Array,
    u: number,
  ): [number, number] => {
    const binF = u / duBin;
    const b0 = Math.floor(binF);
    const frac = binF - b0;
    const i0 = ((b0 % nFft) + nFft) % nFft;
    const i1 = (i0 + 1) % nFft;
    const re = (reArr[i0] * (1 - frac) + reArr[i1] * frac) / weightSum;
    const im = (imArr[i0] * (1 - frac) + imArr[i1] * frac) / weightSum;
    return [re, im];
  };

  // Exact peak normalization reference: far-field broadside u = 0 (always 1.0)
  const farFieldComplex: Array<[number, number]> = [];
  const finiteRangeComplex: Array<[number, number]> = [];
  const farFieldDb: number[] = [];
  const finiteRangeDb: number[] = [];

  for (const deg of anglesDeg) {
    const u = Math.sin((deg * Math.PI) / 180);
    const cFF = sampleFft(ffRe, ffIm, u);
    const cFR = sampleFft(frRe, frIm, u);
    farFieldComplex.push(cFF);
    finiteRangeComplex.push(cFR);
    farFieldDb.push(Math.max(-80, 20 * Math.log10(Math.max(Math.hypot(cFF[0], cFF[1]), 1e-5))));
    finiteRangeDb.push(Math.max(-80, 20 * Math.log10(Math.max(Math.hypot(cFR[0], cFR[1]), 1e-5))));
  }

  // Direct high-accuracy evaluation at u = 0, u_null = lambda / Da, u_sll = 1.4303 * lambda / Da
  const evalDirect = (uTarget: number): number => {
    let re = 0;
    let im = 0;
    const nQ = 512;
    let wSum = 0;
    for (let i = 0; i < nQ; i++) {
      const t = (i + 0.5) / nQ - 0.5;
      const xp = t * daM;
      const wAp = apertureWeight(t, taper);
      wSum += wAp;
      const angSrc = Math.atan2(Math.abs(xp), rangeM);
      const srcTaper =
        sourceBeamwidthDeg >= 175
          ? 1
          : Math.exp(-0.5 * (angSrc / Math.max(sigmaRad, 1e-4)) ** 2);
      const phi = -(k * xp * xp) / (2 * rangeM) + k * xp * uTarget;
      re += wAp * srcTaper * Math.cos(phi);
      im += wAp * srcTaper * Math.sin(phi);
    }
    return Math.hypot(re / wSum, im / wSum);
  };

  const peakFr = evalDirect(0);
  const gainBias1dDb = -20 * Math.log10(Math.max(peakFr, 1e-9));
  const gainBias2dSquareDb = 2 * gainBias1dDb;

  const uNull = Math.min(0.99, lambda / daM);
  const uSll = Math.min(0.99, 1.43029665 * (lambda / daM));
  // Normalize first null and first SLL relative to finite-range peak (how a real pattern is plotted!)
  const firstNullLevelDb = 20 * Math.log10(Math.max(evalDirect(uNull) / peakFr, 1e-6));
  const firstSllLevelDb = 20 * Math.log10(Math.max(evalDirect(uSll) / peakFr, 1e-6));

  return {
    anglesDeg,
    farFieldDb,
    finiteRangeDb,
    farFieldComplex,
    finiteRangeComplex,
    ffDistM,
    rangeRatio,
    edgePhaseDeg,
    gainBias1dDb,
    gainBias2dSquareDb,
    firstNullLevelDb,
    firstSllLevelDb,
  };
}

/**
 * Path B (Spec P10 Reconciliation): Exact spherical-wave element sum for an N-element ULA
 * at finite distance R_lambda (NO Fresnel / quadratic-phase approximation!).
 *   E(theta) = sum_n (R / r_n) * exp(-j k (r_n - R)),
 *   where r_n = sqrt((R sin theta - x_n)^2 + (R cos theta)^2).
 */
export function finiteRangeArrayPattern(params: {
  nElem: number;
  dLambda: number;
  rangeLambda: number;
  anglesDeg: number[];
}): {
  anglesDeg: number[];
  patternDb: number[];
  farFieldDb: number[];
  gainBiasDb: number;
} {
  const { nElem, dLambda, rangeLambda, anglesDeg } = params;
  const k = 2 * Math.PI;
  const xs = Array.from({ length: nElem }, (_, i) => (i - (nElem - 1) / 2) * dLambda);

  const evalSpherical = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const obsX = rangeLambda * Math.sin(rad);
    const obsZ = rangeLambda * Math.cos(rad);
    let re = 0;
    let im = 0;
    for (const xn of xs) {
      const rn = Math.hypot(obsX - xn, obsZ);
      const amp = rangeLambda / rn;
      const phi = -k * (rn - rangeLambda);
      re += amp * Math.cos(phi);
      im += amp * Math.sin(phi);
    }
    return Math.hypot(re, im) / nElem;
  };

  const evalFarField = (deg: number): number => {
    const u = Math.sin((deg * Math.PI) / 180);
    let re = 0;
    let im = 0;
    for (const xn of xs) {
      const phi = k * xn * u;
      re += Math.cos(phi);
      im += Math.sin(phi);
    }
    return Math.hypot(re, im) / nElem;
  };

  const peak0 = evalSpherical(0);
  const gainBiasDb = -20 * Math.log10(Math.max(peak0, 1e-9));

  const patternDb = anglesDeg.map((deg) =>
    Math.max(-80, 20 * Math.log10(Math.max(evalSpherical(deg), 1e-5))),
  );
  const farFieldDb = anglesDeg.map((deg) =>
    Math.max(-80, 20 * Math.log10(Math.max(evalFarField(deg), 1e-5))),
  );

  return { anglesDeg, patternDb, farFieldDb, gainBiasDb };
}

/**
 * Superpose single-bounce specular wall reflection wave on finite-range AUT pattern (Spec S5):
 *   E_meas(alpha) = F(alpha) + 10^(reflDb/20) * exp(j * phi(alpha)) * F(alpha - reflAngleDeg)
 */
export function measuredRangePattern(params: {
  daM: number;
  freqGhz: number;
  rangeM: number;
  reflDb: number;
  reflAngleDeg?: number;
  taper?: AutTaperType;
  sourceBeamwidthDeg?: number;
  anglesDeg?: number[];
}): {
  anglesDeg: number[];
  trueFarFieldDb: number[];
  finiteRangeCleanDb: number[];
  measuredDb: number[];
  ffDistM: number;
  edgePhaseDeg: number;
  gainBias2dSquareDb: number;
  firstNullLevelDb: number;
  firstSllLevelDb: number;
  ripple: ReturnType<typeof reflectionRippleDb>;
} {
  const {
    daM,
    freqGhz,
    rangeM,
    reflDb,
    reflAngleDeg = 35,
    taper = 'uniform',
    sourceBeamwidthDeg = 60,
    anglesDeg = Array.from({ length: 361 }, (_, i) => -90 + i * 0.5),
  } = params;

  const base = finiteRangeAperturePattern({
    daM,
    freqGhz,
    rangeM,
    taper,
    sourceBeamwidthDeg,
    anglesDeg,
  });

  const lambda = C0 / (freqGhz * 1e9);
  const k = (2 * Math.PI) / lambda;
  const rLin = reflDb <= -95 ? 0 : Math.pow(10, reflDb / 20);
  const ripple = reflectionRippleDb(reflDb);

  // Off-axis phase modulation as turntable rotates with slight offset arm (~0.15 m) + bistatic path difference
  const pivotArmM = Math.max(0.12, daM * 0.4);
  const reflRad = (reflAngleDeg * Math.PI) / 180;

  const measuredDb = anglesDeg.map((deg, idx) => {
    const [fRe, fIm] = base.finiteRangeComplex[idx];
    if (rLin === 0) return base.finiteRangeDb[idx];

    // Look up F(alpha - reflAngleDeg) in base array (clamp to edges)
    const shiftedDeg = deg - reflAngleDeg;
    const fIdx = Math.max(
      0,
      Math.min(anglesDeg.length - 1, Math.round((shiftedDeg - anglesDeg[0]) / (anglesDeg[1] - anglesDeg[0] || 0.5))),
    );
    const [rFRe, rFIm] = base.finiteRangeComplex[fIdx];
    // Add realistic chamber multipath ripple: coherent interference from wall bounce
    // (dominant specular pickup mixes both main-beam bounce & side-wall multipath)
    const alphaRad = (deg * Math.PI) / 180;
    const phi = k * pivotArmM * (Math.cos(alphaRad - reflRad) - Math.cos(alphaRad)) * 2.5;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);

    // Combine direct + wall-reflected wave (weighting sidelobe pickup + specular illumination)
    const mixRe = 0.65 * fRe + 0.35 * rFRe;
    const mixIm = 0.65 * fIm + 0.35 * rFIm;
    const totRe = fRe + rLin * (mixRe * cPhi - mixIm * sPhi);
    const totIm = fIm + rLin * (mixRe * sPhi + mixIm * cPhi);

    return Math.max(-80, 20 * Math.log10(Math.max(Math.hypot(totRe, totIm), 1e-5)));
  });

  return {
    anglesDeg,
    trueFarFieldDb: base.farFieldDb,
    finiteRangeCleanDb: base.finiteRangeDb,
    measuredDb,
    ffDistM: base.ffDistM,
    edgePhaseDeg: base.edgePhaseDeg,
    gainBias2dSquareDb: base.gainBias2dSquareDb,
    firstNullLevelDb: base.firstNullLevelDb,
    firstSllLevelDb: base.firstSllLevelDb,
    ripple,
  };
}

export interface UncertaintyTerm {
  id: string;
  label: string;
  sigmaDb: number;
}

export function rssUncertaintyBudget(terms: UncertaintyTerm[]): {
  combinedDb: number;
  expandedK2Db: number;
  contributions: Array<UncertaintyTerm & { varianceSharePct: number }>;
} {
  let sumSq = 0;
  for (const t of terms) sumSq += t.sigmaDb * t.sigmaDb;
  const combinedDb = Math.sqrt(sumSq);
  const contributions = terms.map((t) => ({
    ...t,
    varianceSharePct: sumSq > 1e-12 ? ((t.sigmaDb * t.sigmaDb) / sumSq) * 100 : 0,
  }));
  return {
    combinedDb,
    expandedK2Db: 2 * combinedDb,
    contributions,
  };
}
