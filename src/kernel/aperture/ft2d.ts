import { C0 } from '../constants.ts';
import { edgeTaperBreakdown, reflectorApertureField } from './reflector.ts';
import { fft2d, fftshift2d } from '../core/fft.ts';
import { lineAnalyticMetrics, extractCutMetrics } from './line.ts';
import { jincAnalyticMetrics, pedestalParabolicMetrics } from './circular.ts';
import { generateCorrelatedSurface } from './ruze.ts';

export type ApertureShape = 'rect' | 'circle' | 'ring' | 'array16';
export type ApertureTaperType =
  | 'uniform'
  | 'te10'
  | 'cosX'
  | 'cos2'
  | 'parabolic1'
  | 'parabolic2'
  | 'pedestal'
  | 'gaussian';

export interface ApertureConfig {
  shape: ApertureShape;
  aLambda: number; // width along x (or outer diameter Da for circle/ring)
  bLambda: number; // height along y (for rect)
  ringInnerRatio: number; // inner/outer diameter ratio for 'ring' (0..0.9)
  taper: ApertureTaperType;
  edgeDb: number; // pedestal edge taper in dB (-40..0)
  rightPhaseDeg?: number; // additional phase on x > 0
  reflectorFeed?: {
    fOverD: number;
    n: number;
    sourceDiameterLambda: number;
    sourceEpsLambda: number;
    sourceBlockRatio: number;
  };
  tiltU0: number; // linear phase steering u0 in [-0.85, 0.85]
  tiltV0: number; // linear phase steering v0 in [-0.85, 0.85]
  defocusSx: number; // quadratic phase edge lag along x (wavelengths)
  defocusSy: number; // quadratic phase edge lag along y (wavelengths)
  randomEpsLambda: number; // RMS surface error in wavelengths (0..0.2)
  randomCorrLambda: number; // correlation length in wavelengths
  randomSeed: number;
  blockageRatio: number; // center circular blockage d / Da (0..0.45)
  strutWidthLambda: number; // cross-strut width in wavelengths (0..0.5)
  obliquityOn: boolean; // toggle 0.5*(1 + cos(theta)) obliquity factor (A2)
  previewUV?: boolean; // resample the complex FFT for the interactive map
  widthLambda?: number; // canvas physical span W_lambda (default 32)
  ns?: number; // aperture sample grid (default 128 interactive, 256/512 high-res)
  nf?: number; // zero-padded FFT size (default 256 interactive, 512/1024 high-res)
}

export const S2_MAX_DIAMETER = 28;
export const S2_MAX_EPS = 0.20;
export const S2_MAX_BLOCKAGE = 0.45;

/** S4's radial field, sampled here on a bounded square grid. No spillover, defocus or gain transfer. */
export function reflectorS2Preset(input: {
  diameterM: number;
  freqGhz: number;
  fOverD: number;
  n: number;
  epsMm: number;
  blockRatio: number;
}): ApertureConfig {
  const { diameterM, freqGhz, fOverD, n, epsMm, blockRatio } = input;
  const lambdaM = C0 / (freqGhz * 1e9);
  const sourceDiameterLambda = diameterM / lambdaM;
  const sourceEpsLambda = epsMm / (lambdaM * 1000);
  const diameter = Math.max(1, Math.min(S2_MAX_DIAMETER, sourceDiameterLambda));
  return {
    shape: 'circle', aLambda: diameter, bLambda: diameter,
    reflectorFeed: { fOverD, n, sourceDiameterLambda, sourceEpsLambda, sourceBlockRatio: blockRatio },
    // Only a fallback for manual changes from feed illumination to a parabolic pedestal.
    taper: 'pedestal', edgeDb: Math.max(-40, edgeTaperBreakdown(n, fOverD).totalEdgeTaperDb),
    tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0,
    randomEpsLambda: Math.min(S2_MAX_EPS, Math.max(0, sourceEpsLambda)),
    randomCorrLambda: 0.8, randomSeed: 42, ringInnerRatio: 0.5,
    blockageRatio: Math.min(S2_MAX_BLOCKAGE, Math.max(0, blockRatio)),
    strutWidthLambda: 0, obliquityOn: false,
  };
}

/** Keep 96 samples across the long side, Δx < λ/2 through 28λ, and an even split at x = 0. */
export function s2Sampling(cfg: ApertureConfig) {
  const span = cfg.shape === 'rect' ? Math.max(cfg.aLambda, cfg.bLambda) : cfg.aLambda;
  return { ns: 128, nf: 512, previewUV: true, widthLambda: span * (4 / 3) };
}

export interface AnalyticComparison {
  label: string;
  hpbwXDeg: number;
  hpbwYDeg: number;
  firstNullU: number;
  sllXDb: number;
  sllYDb: number;
  etaT: number;
  directivityDbi: number;
}

export interface ApertureFFTResult {
  ns: number;
  nf: number;
  widthLambda: number;
  du: number; // FFT frequency step delta u
  ampGrid: Float32Array; // ns x ns amplitude [0..1]
  phaseGrid: Float32Array; // ns x ns wrapped phase [-pi, pi]
  maskGrid: Uint8Array; // ns x ns (1 inside aperture)
  previewUV?: { db: Float32Array; size: number; range: number };
  uvDb: Float32Array; // nf x nf fftshifted dB spectrum (peak = 0 dB)
  // High-resolution 1D principal cuts (u in [-1, 1] at v = peakV, v in [-1, 1] at u = peakU)
  cutAxis: Float64Array;
  cutUDb: Float64Array;
  cutVDb: Float64Array;
  cutUMag: Float64Array;
  cutVMag: Float64Array;
  obliquityOn: boolean;
  // Fields normalized to the same aperture area and ∫|Ea|² with uniform illumination.
  broadside: {
    left: { re: number; im: number };
    right: { re: number; im: number };
    power: number;
    peakPower: number;
  };
  uCutPeakPower: number;
  uCutAtV: number;
  vCutAtU: number;
  // Metrics
  peakU: number;
  peakV: number;
  hpbwXDeg: number;
  hpbwYDeg: number;
  firstNullU: number | null;
  sllXDb: number;
  sllYDb: number;
  directivityLin: number;
  directivityDbi: number;
  areaLimitDbi: number;
  etaT: number;
  etaPh: number;
  etaAp: number;
  apertureAreaLambda2: number;
  energySpatial: number;
  energySpectral: number;
  analytic: AnalyticComparison | null;
}

export interface BrushOverride {
  size: number; // grid side length (e.g. 64)
  ampMul: Float32Array; // multiplicative modifier (default 1.0)
  phaseAdd: Float32Array; // additive phase in radians (default 0.0)
}

export function createEmptyBrush(size = 64): BrushOverride {
  const ampMul = new Float32Array(size * size);
  ampMul.fill(1);
  const phaseAdd = new Float32Array(size * size);
  return { size, ampMul, phaseAdd };
}

/**
 * Returns analytic closed-form metrics if the current ApertureConfig matches an exact canonical case
 * (no tilt, no defocus, no random error, no blockage, no brush edits).
 */
export function getAnalyticReference(
  cfg: ApertureConfig,
  hasBrushEdits = false,
): AnalyticComparison | null {
  if (
    hasBrushEdits ||
    cfg.reflectorFeed ||
    Math.abs(cfg.rightPhaseDeg ?? 0) > 1e-6 ||
    Math.abs(cfg.tiltU0) > 1e-6 ||
    Math.abs(cfg.tiltV0) > 1e-6 ||
    Math.abs(cfg.defocusSx) > 1e-6 ||
    Math.abs(cfg.defocusSy) > 1e-6 ||
    cfg.randomEpsLambda > 1e-6 ||
    cfg.blockageRatio > 1e-6 ||
    cfg.strutWidthLambda > 1e-6 ||
    cfg.obliquityOn
  ) {
    return null;
  }

  const degFromU = (uHalf: number) => 2 * (Math.asin(Math.min(1, uHalf)) * 180) / Math.PI;

  if (cfg.shape === 'rect') {
    const area = cfg.aLambda * cfg.bLambda;
    if (cfg.taper === 'uniform') {
      const m = lineAnalyticMetrics('uniform');
      return {
        label: '均匀矩形解析解 (sinc)',
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / cfg.aLambda),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / cfg.bLambda),
        firstNullU: m.firstNullFactor / cfg.aLambda,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: 1.0,
        directivityDbi: 10 * Math.log10(4 * Math.PI * area),
      };
    }
    if (cfg.taper === 'te10' || cfg.taper === 'cosX') {
      const mx = lineAnalyticMetrics('cosine');
      const my = lineAnalyticMetrics('uniform');
      return {
        label: 'TE10 矩形口径解析解',
        hpbwXDeg: degFromU((0.5 * mx.hpbwRadFactor) / cfg.aLambda),
        hpbwYDeg: degFromU((0.5 * my.hpbwRadFactor) / cfg.bLambda),
        firstNullU: mx.firstNullFactor / cfg.aLambda,
        sllXDb: mx.sllDb,
        sllYDb: my.sllDb,
        etaT: mx.etaT,
        directivityDbi: 10 * Math.log10(mx.etaT * 4 * Math.PI * area),
      };
    }
    if (cfg.taper === 'cos2') {
      const m = lineAnalyticMetrics('cos2');
      return {
        label: '余弦平方矩形解析解',
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / cfg.aLambda),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / cfg.bLambda),
        firstNullU: m.firstNullFactor / cfg.aLambda,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: m.etaT * m.etaT,
        directivityDbi: 10 * Math.log10(m.etaT * m.etaT * 4 * Math.PI * area),
      };
    }
  }

  if (cfg.shape === 'circle') {
    const Da = cfg.aLambda;
    const area = Math.PI * (0.5 * Da) * (0.5 * Da);
    if (cfg.taper === 'uniform') {
      const m = jincAnalyticMetrics(0);
      return {
        label: '均匀圆口径解析解 (艾里斑)',
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        firstNullU: m.firstNullFactor / Da,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: m.etaT,
        directivityDbi: 10 * Math.log10(m.etaT * 4 * Math.PI * area),
      };
    }
    if (cfg.taper === 'parabolic1') {
      const m = jincAnalyticMetrics(1);
      return {
        label: '圆口径 (1-ρ²) 解析解',
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        firstNullU: m.firstNullFactor / Da,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: m.etaT,
        directivityDbi: 10 * Math.log10(m.etaT * 4 * Math.PI * area),
      };
    }
    if (cfg.taper === 'parabolic2') {
      const m = jincAnalyticMetrics(2);
      return {
        label: '圆口径 (1-ρ²)² 解析解',
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        firstNullU: m.firstNullFactor / Da,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: m.etaT,
        directivityDbi: 10 * Math.log10(m.etaT * 4 * Math.PI * area),
      };
    }
    if (cfg.taper === 'pedestal') {
      const m = pedestalParabolicMetrics(cfg.edgeDb);
      return {
        label: `圆口径 ${Number(cfg.edgeDb.toFixed(1))} dB 基座解析解`,
        hpbwXDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        hpbwYDeg: degFromU((0.5 * m.hpbwRadFactor) / Da),
        firstNullU: m.firstNullFactor / Da,
        sllXDb: m.sllDb,
        sllYDb: m.sllDb,
        etaT: m.etaT,
        directivityDbi: 10 * Math.log10(m.etaT * 4 * Math.PI * area),
      };
    }
  }

  return null;
}

interface Ft2dScratch {
  ns: number;
  nf: number;
  cutPoints: number;
  rePad: Float64Array;
  imPad: Float64Array;
  magPad: Float64Array;
  srcRe: Float64Array;
  srcIm: Float64Array;
  coords: Float64Array;
  colRe: Float64Array;
  colIm: Float64Array;
  rowRe: Float64Array;
  rowIm: Float64Array;
  cosX: Float64Array;
  sinX: Float64Array;
  activeX: Int32Array;
  activeY: Int32Array;
  cutURe: Float64Array;
  cutUIm: Float64Array;
  cutVRe: Float64Array;
  cutVIm: Float64Array;
}

const ft2dScratchPool = new Map<string, Ft2dScratch>();

function getFt2dScratch(ns: number, nf: number, cutPoints: number): Ft2dScratch {
  const key = `${ns}_${nf}_${cutPoints}`;
  let s = ft2dScratchPool.get(key);
  if (s) return s;
  if (ft2dScratchPool.size >= 8) {
    const firstKey = ft2dScratchPool.keys().next().value;
    if (firstKey !== undefined) ft2dScratchPool.delete(firstKey);
  }
  s = {
    ns,
    nf,
    cutPoints,
    rePad: new Float64Array(nf * nf),
    imPad: new Float64Array(nf * nf),
    magPad: new Float64Array(nf * nf),
    srcRe: new Float64Array(ns * ns),
    srcIm: new Float64Array(ns * ns),
    coords: new Float64Array(ns),
    colRe: new Float64Array(ns),
    colIm: new Float64Array(ns),
    rowRe: new Float64Array(ns),
    rowIm: new Float64Array(ns),
    cosX: new Float64Array(ns),
    sinX: new Float64Array(ns),
    activeX: new Int32Array(ns),
    activeY: new Int32Array(ns),
    cutURe: new Float64Array(cutPoints),
    cutUIm: new Float64Array(cutPoints),
    cutVRe: new Float64Array(cutPoints),
    cutVIm: new Float64Array(cutPoints),
  };
  ft2dScratchPool.set(key, s);
  return s;
}

/**
 * Full 2D Aperture Field Synthesizer + Zero-Padded Radix-2 2D FFT + High-Resolution Principal Cut Evaluator.
 * Precision depends on Δx, visible cut extent and the requested cut spacing.
 */
export function computeAperture2D(
  cfg: ApertureConfig,
  brush?: BrushOverride | null,
  hasBrushEdits = false,
  cutPoints = 1001,
): ApertureFFTResult {
  const ns = cfg.ns ?? 128;
  const nf = cfg.nf ?? 256;
  const widthLambda = cfg.widthLambda ?? Math.max(24, Math.max(cfg.aLambda, cfg.bLambda) * 2.4);
  const dx = widthLambda / ns;
  const halfW = 0.5 * widthLambda;

  const ampGrid = new Float32Array(ns * ns);
  const phaseGrid = new Float32Array(ns * ns);
  const maskGrid = new Uint8Array(ns * ns);

  // Pooled internal Float64 scratch buffers (eliminates ~1.5 MB/tick GC allocations)
  const scratch = getFt2dScratch(ns, nf, cutPoints);
  const { rePad, imPad, magPad, srcRe, srcIm, coords, colRe, colIm, rowRe, rowIm, cosX, sinX, activeX, activeY, cutURe, cutUIm, cutVRe, cutVIm } = scratch;
  rePad.fill(0);
  imPad.fill(0);
  const padOff = (nf - ns) >> 1;

  // Optional correlated random surface height field (on ns x ns grid)
  const randSurf =
    cfg.randomEpsLambda > 1e-6
      ? generateCorrelatedSurface(
          ns,
          widthLambda,
          cfg.randomCorrLambda,
          cfg.randomEpsLambda,
          cfg.randomSeed,
          cfg.shape === 'circle' || cfg.shape === 'ring' ? 0.5 * cfg.aLambda : undefined,
        )
      : null;

  const halfA = 0.5 * cfg.aLambda;
  const halfB = 0.5 * (cfg.shape === 'rect' ? cfg.bLambda : cfg.aLambda);
  const radOuter = 0.5 * cfg.aLambda;
  const radOuter2 = radOuter * radOuter;
  const radInner = cfg.shape === 'ring' ? radOuter * cfg.ringInnerRatio : 0;
  const radInner2 = radInner * radInner;
  const radBlock = cfg.blockageRatio > 1e-6 ? radOuter * cfg.blockageRatio : 0;
  const radBlock2 = radBlock * radBlock;
  const halfStrut = 0.5 * cfg.strutWidthLambda;
  const C_ped = Math.pow(10, cfg.edgeDb / 20);
  const gaussAlpha = (-cfg.edgeDb * Math.LN10) / 20;
  const twoPi = 2 * Math.PI;
  const hasDefocusX = Math.abs(cfg.defocusSx) > 1e-9;
  const hasDefocusY = Math.abs(cfg.defocusSy) > 1e-9;

  const halfPhase = (cfg.rightPhaseDeg ?? 0) * Math.PI / 180;
  let leftRe = 0;
  let leftIm = 0;
  let sumRe = 0;
  let sumIm = 0;
  let sumAbs = 0;
  let sumAbs2 = 0;
  let sumEffAmp2 = 0;
  let maskArea = 0;
  let unblockedMaskArea = 0;

  // For 'array16' recall preset: 16 discrete element patches along x with L = 8 lambda
  const arrN = 16;
  const arrL = cfg.aLambda;
  const arrD = arrL / arrN;

  // Precompute 1D spatial coordinate arrays
  for (let i = 0; i < ns; i++) {
    coords[i] = (i + 0.5) * dx - halfW;
  }

  for (let iy = 0; iy < ns; iy++) {
    const y = coords[iy];
    const absY = Math.abs(y);
    const y2 = y * y;
    const rowOff = iy * ns;
    const padRowOff = (iy + padOff) * nf;

    for (let ix = 0; ix < ns; ix++) {
      const x = coords[ix];
      const absX = Math.abs(x);
      let cov = 0;
      let rho = 0;
      const r2xy = x * x + y2;

      if (cfg.shape === 'rect') {
        const cx = Math.max(0, Math.min(1, (halfA - (absX - 0.5 * dx)) / dx));
        const cy = Math.max(0, Math.min(1, (halfB - (absY - 0.5 * dx)) / dx));
        cov = cx * cy;
        const rx = x / halfA;
        const ry = y / halfB;
        rho = Math.sqrt(rx * rx + ry * ry);
      } else if (cfg.shape === 'circle') {
        const r = Math.sqrt(r2xy);
        if (r + 0.72 * dx <= radOuter) {
          cov = 1;
        } else if (r - 0.72 * dx < radOuter) {
          // 4x4 sub-pixel supersampling on boundary pixel for exact circular area & integral
          let hits = 0;
          for (let sy = 0; sy < 4; sy++) {
            const yy = y + ((sy + 0.5) / 4 - 0.5) * dx;
            const yy2 = yy * yy;
            for (let sx = 0; sx < 4; sx++) {
              const xx = x + ((sx + 0.5) / 4 - 0.5) * dx;
              if (xx * xx + yy2 <= radOuter2) hits++;
            }
          }
          cov = hits / 16;
        }
        rho = Math.min(1, r / radOuter);
      } else if (cfg.shape === 'ring') {
        const r = Math.sqrt(r2xy);
        if (r + 0.72 * dx <= radOuter && r - 0.72 * dx >= radInner) {
          cov = 1;
        } else if (r - 0.72 * dx < radOuter && r + 0.72 * dx > radInner) {
          let hits = 0;
          for (let sy = 0; sy < 4; sy++) {
            const yy = y + ((sy + 0.5) / 4 - 0.5) * dx;
            const yy2 = yy * yy;
            for (let sx = 0; sx < 4; sx++) {
              const xx = x + ((sx + 0.5) / 4 - 0.5) * dx;
              const rr2 = xx * xx + yy2;
              if (rr2 <= radOuter2 && rr2 >= radInner2) hits++;
            }
          }
          cov = hits / 16;
        }
        rho = Math.min(1, r / radOuter);
      } else if (cfg.shape === 'array16') {
        if (absY <= 0.35 && absX <= 0.5 * arrL) {
          const pos = (x + 0.5 * arrL) / arrD - 0.5;
          const nearest = Math.round(pos);
          if (nearest >= 0 && nearest < arrN && Math.abs(pos - nearest) <= 0.22) {
            cov = 1;
          }
        }
        rho = absX / Math.max(1e-6, 0.5 * arrL);
      }

      if (cov <= 1e-12) continue;

      unblockedMaskArea += cov * dx * dx;

      // Apply central disk blockage & cross struts
      let blocked = false;
      if (radBlock > 0 && r2xy <= radBlock2) blocked = true;
      if (halfStrut > 0 && (absX <= halfStrut || absY <= halfStrut)) blocked = true;

      let amp = 1.0;
      if (blocked) {
        amp = 0;
      } else {
        if (cfg.shape === 'circle' && cfg.reflectorFeed) {
          amp = reflectorApertureField(rho, cfg.reflectorFeed.n, cfg.reflectorFeed.fOverD);
        } else if (cfg.taper === 'uniform') {
          amp = 1.0;
        } else if (cfg.taper === 'te10' || cfg.taper === 'cosX') {
          amp = Math.max(0, Math.cos((Math.PI * Math.min(halfA, absX)) / (2 * halfA)));
        } else if (cfg.taper === 'cos2') {
          const cx = Math.cos((Math.PI * Math.min(halfA, absX)) / (2 * halfA));
          const cy = Math.cos((Math.PI * Math.min(halfB, absY)) / (2 * halfB));
          amp = cx * cx * cy * cy;
        } else if (cfg.taper === 'parabolic1') {
          amp = Math.max(0, 1 - rho * rho);
        } else if (cfg.taper === 'parabolic2') {
          const t = Math.max(0, 1 - rho * rho);
          amp = t * t;
        } else if (cfg.taper === 'pedestal') {
          amp = C_ped + (1 - C_ped) * Math.max(0, 1 - rho * rho);
        } else if (cfg.taper === 'gaussian') {
          amp = Math.exp(-gaussAlpha * rho * rho);
        }
      }

      // Phase terms:
      let phase = -twoPi * (x * cfg.tiltU0 + y * cfg.tiltV0);

      if (x > 0) phase += halfPhase;
      if (hasDefocusX) {
        const xn = x / halfA;
        phase -= twoPi * cfg.defocusSx * xn * xn;
      }
      if (hasDefocusY) {
        const yn = y / halfB;
        phase -= twoPi * cfg.defocusSy * yn * yn;
      }

      if (randSurf) {
        phase += 4 * Math.PI * randSurf[rowOff + ix];
      }

      if (brush && hasBrushEdits) {
        const bx = Math.min(brush.size - 1, Math.max(0, Math.floor((ix / ns) * brush.size)));
        const by = Math.min(brush.size - 1, Math.max(0, Math.floor((iy / ns) * brush.size)));
        const bIdx = by * brush.size + bx;
        amp *= brush.ampMul[bIdx];
        phase += brush.phaseAdd[bIdx];
      }

      const effAmp = amp * cov;
      const c = Math.cos(phase);
      const s = Math.sin(phase);
      const re = effAmp * c;
      const im = effAmp * s;

      const idx2d = rowOff + ix;
      maskGrid[idx2d] = 1;
      ampGrid[idx2d] = effAmp;
      let wrapped = ((phase + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
      if (wrapped < -Math.PI) wrapped += twoPi;
      phaseGrid[idx2d] = wrapped;
      srcRe[idx2d] = re;
      srcIm[idx2d] = im;

      rePad[padRowOff + (ix + padOff)] = re;
      imPad[padRowOff + (ix + padOff)] = im;

      if (x < 0) {
        leftRe += re;
        leftIm += im;
      }
      sumRe += re;
      sumIm += im;
      sumAbs += effAmp;
      sumAbs2 += amp * amp * cov;
      sumEffAmp2 += effAmp * effAmp;
      if (!blocked) maskArea += cov * dx * dx;
    }
  }

  // Spatial Parseval energy: sum |E_a_discrete|^2
  const energySpatial = sumEffAmp2;

  // Inverse 2D FFT gives exact exp(+j 2*pi (x u + y v)) directly; rescale by nf*nf for Parseval
  fft2d(rePad, imPad, nf, true);
  const scaleInv = nf * nf;
  const nf2 = nf * nf;
  let energySpectralSum = 0;
  for (let i = 0; i < nf2; i++) {
    const r = rePad[i] * scaleInv;
    const im = imPad[i] * scaleInv;
    const m2 = r * r + im * im;
    energySpectralSum += m2;
    const m = Math.sqrt(m2);
    magPad[i] = m;
  }
  const energySpectral = energySpectralSum / nf2;

  fftshift2d(magPad, nf);
  const shiftedMag = magPad;
  const du = 1 / (nf * dx);
  const halfNf = nf >> 1;

  // Apply obliquity before locating and normalizing to the visible peak.
  let peakU = cfg.tiltU0;
  let peakV = cfg.tiltV0;
  let maxVisMag = -1;

  for (let iy = 0; iy < nf; iy++) {
    const v = (iy - halfNf) * du;
    const v2 = v * v;
    const rowOff = iy * nf;
    for (let ix = 0; ix < nf; ix++) {
      const u = (ix - halfNf) * du;
      const r2 = u * u + v2;
      let m = shiftedMag[rowOff + ix];
      if (cfg.obliquityOn && r2 <= 1) {
        const cosTh = Math.sqrt(Math.max(0, 1 - r2));
        m *= 0.5 * (1 + cosTh);
        shiftedMag[rowOff + ix] = m;
      }
      if (r2 <= 1 && m > maxVisMag) {
        maxVisMag = m;
        peakU = u;
        peakV = v;
      }
    }
  }

  // A linear phase ramp has a known peak. A phase step, defocus or an edited
  // aperture can put a null there, so retain the measured FFT peak instead.
  const linearOnly = !hasBrushEdits && !hasDefocusX && !hasDefocusY &&
    !halfPhase && cfg.randomEpsLambda < 1e-6 && !cfg.obliquityOn;
  if (linearOnly && cfg.tiltU0 ** 2 + cfg.tiltV0 ** 2 <= 1) {
    peakU = cfg.tiltU0;
    peakV = cfg.tiltV0;
  }

  // High-resolution principal cuts (cutPoints along u in [-1, 1] at v = peakV, and along v in [-1, 1] at u = peakU)
  // Step 1: Collapse 2D aperture onto 1D complex arrays along x (for v = peakV) and y (for u = peakU)
  // Precompute 1D exp(+j 2*pi*x*peakU) once instead of inside iy*ix loop, and reuse exact Float64 srcRe/srcIm
  colRe.fill(0);
  colIm.fill(0);
  rowRe.fill(0);
  rowIm.fill(0);
  for (let ix = 0; ix < ns; ix++) {
    const angX = twoPi * coords[ix] * peakU;
    cosX[ix] = Math.cos(angX);
    sinX[ix] = Math.sin(angX);
  }

  for (let iy = 0; iy < ns; iy++) {
    const angY = twoPi * coords[iy] * peakV;
    const cy = Math.cos(angY);
    const sy = Math.sin(angY);
    const rOff = iy * ns;

    let accRowRe = 0;
    let accRowIm = 0;

    for (let ix = 0; ix < ns; ix++) {
      const idx2d = rOff + ix;
      if (!maskGrid[idx2d]) continue;
      const er = srcRe[idx2d];
      const ei = srcIm[idx2d];
      if (er === 0 && ei === 0) continue;

      // Accumulate into col[ix] weighted by exp(+j 2*pi*y*peakV)
      colRe[ix] += er * cy - ei * sy;
      colIm[ix] += er * sy + ei * cy;

      // Accumulate into row[iy] weighted by exp(+j 2*pi*x*peakU)
      const cx = cosX[ix];
      const sx = sinX[ix];
      accRowRe += er * cx - ei * sx;
      accRowIm += er * sx + ei * cx;
    }
    rowRe[iy] = accRowRe;
    rowIm[iy] = accRowIm;
  }

  // Step 2: Evaluate 1D exact DFT on uniform cutPoints in [-1, 1] via complex-phasor recurrence
  // (~256 trig calls total instead of 256,000, exact to < 1e-12 in Float64)
  const cutAxis = new Float64Array(cutPoints);
  const cutUMag = new Float64Array(cutPoints);
  const cutVMag = new Float64Array(cutPoints);
  const cutUDb = new Float64Array(cutPoints);
  const cutVDb = new Float64Array(cutPoints);

  let nActiveX = 0;
  let nActiveY = 0;
  for (let i = 0; i < ns; i++) {
    if (colRe[i] !== 0 || colIm[i] !== 0) activeX[nActiveX++] = i;
    if (rowRe[i] !== 0 || rowIm[i] !== 0) activeY[nActiveY++] = i;
  }

  cutURe.fill(0);
  cutUIm.fill(0);
  cutVRe.fill(0);
  cutVIm.fill(0);

  const dUv = 2 / (cutPoints - 1);
  for (let j = 0; j < nActiveX; j++) {
    const idx = activeX[j];
    const xCoord = coords[idx];
    const ang0 = -twoPi * xCoord;
    const c0 = Math.cos(ang0);
    const s0 = Math.sin(ang0);
    const cr0 = colRe[idx];
    const ci0 = colIm[idx];
    let pr = cr0 * c0 - ci0 * s0;
    let pi = cr0 * s0 + ci0 * c0;
    const dAng = twoPi * dUv * xCoord;
    const sr = Math.cos(dAng);
    const si = Math.sin(dAng);
    for (let k = 0; k < cutPoints; k++) {
      cutURe[k] += pr;
      cutUIm[k] += pi;
      const nr = pr * sr - pi * si;
      pi = pr * si + pi * sr;
      pr = nr;
    }
  }

  for (let j = 0; j < nActiveY; j++) {
    const idx = activeY[j];
    const yCoord = coords[idx];
    const ang0 = -twoPi * yCoord;
    const c0 = Math.cos(ang0);
    const s0 = Math.sin(ang0);
    const rr0 = rowRe[idx];
    const ri0 = rowIm[idx];
    let pr = rr0 * c0 - ri0 * s0;
    let pi = rr0 * s0 + ri0 * c0;
    const dAng = twoPi * dUv * yCoord;
    const sr = Math.cos(dAng);
    const si = Math.sin(dAng);
    for (let k = 0; k < cutPoints; k++) {
      cutVRe[k] += pr;
      cutVIm[k] += pi;
      const nr = pr * sr - pi * si;
      pi = pr * si + pi * sr;
      pr = nr;
    }
  }

  let peakCutU = 0;
  let peakCutV = 0;
  const peakV2 = peakV * peakV;
  const peakU2 = peakU * peakU;
  for (let k = 0; k < cutPoints; k++) {
    const uv = -1 + k * dUv;
    cutAxis[k] = uv;
    const uv2 = uv * uv;

    const ur = cutURe[k];
    const ui = cutUIm[k];
    let mu = Math.sqrt(ur * ur + ui * ui);
    if (cfg.obliquityOn) {
      const r2 = uv2 + peakV2;
      if (r2 <= 1) mu *= 0.5 * (1 + Math.sqrt(1 - r2));
    }
    if (uv2 + peakV2 > 1 + 1e-12) mu = 0;
    cutUMag[k] = mu;
    if (mu > peakCutU) peakCutU = mu;

    const vr = cutVRe[k];
    const vi = cutVIm[k];
    let mv = Math.sqrt(vr * vr + vi * vi);
    if (cfg.obliquityOn) {
      const r2 = peakU2 + uv2;
      if (r2 <= 1) mv *= 0.5 * (1 + Math.sqrt(1 - r2));
    }
    if (uv2 + peakU2 > 1 + 1e-12) mv = 0;
    cutVMag[k] = mv;
    if (mv > peakCutV) peakCutV = mv;
  }

  const invNormU = 1 / (peakCutU > 1e-12 ? peakCutU : 1);
  const invNormV = 1 / (peakCutV > 1e-12 ? peakCutV : 1);
  for (let k = 0; k < cutPoints; k++) {
    const un = cutUMag[k] * invNormU;
    const vn = cutVMag[k] * invNormV;
    cutUMag[k] = un;
    cutVMag[k] = vn;
    cutUDb[k] = un > 1e-6 ? 20 * Math.log10(un) : -120;
    cutVDb[k] = vn > 1e-6 ? 20 * Math.log10(vn) : -120;
  }

  const metX = extractCutMetrics(cutAxis, cutUMag);
  const metY = extractCutMetrics(cutAxis, cutVMag);

  // Aperture efficiencies & directivity
  const refArea =
    cfg.shape === 'rect'
      ? cfg.aLambda * cfg.bLambda
      : cfg.shape === 'circle'
        ? Math.PI * radOuter * radOuter
        : cfg.shape === 'ring'
          ? Math.PI * (radOuter * radOuter - radInner * radInner)
          : unblockedMaskArea;

  // Taper efficiency (amplitude only): (sum |Ea| * dA)^2 / (A * sum |Ea|^2 * dA)
  const areaCell = dx * dx;
  const etaT =
    sumAbs2 > 1e-15 && unblockedMaskArea > 1e-15
      ? (sumAbs * sumAbs * areaCell) / (unblockedMaskArea * sumAbs2)
      : 0;

  // Never renormalize the broadside value to the strongest lobe. A split
  // aperture can retain all its amplitude and still cancel exactly on axis.
  const ref = Math.sqrt(unblockedMaskArea * sumAbs2 / areaCell);
  const invRef = ref > 1e-15 ? 1 / ref : 0;
  const peak = Math.max(peakCutU, peakCutV, maxVisMag);
  const uvDb = new Float32Array(nf2);
  const invSafePeak = peak > 1e-12 ? 1 / peak : 0;
  for (let i = 0; i < nf2; i++) {
    const ratio = shiftedMag[i] * invSafePeak;
    uvDb[i] = ratio > 1e-6 ? 20 * Math.log10(ratio) : -120;
  }
  const broadside = {
    left: { re: leftRe * invRef, im: leftIm * invRef },
    right: { re: (sumRe - leftRe) * invRef, im: (sumIm - leftIm) * invRef },
    power: Math.min(1, (sumRe ** 2 + sumIm ** 2) * invRef ** 2),
    peakPower: Math.min(1, (peak * invRef) ** 2),
  };
  const etaPh = sumAbs > 1e-15 ? Math.min(1, (peak / sumAbs) ** 2) : 0;
  const peakIntSq = (peak * areaCell) ** 2;
  const powerInt = sumAbs2 * areaCell;
  const cosTheta0 = Math.sqrt(Math.max(0.05, 1 - metX.peakU ** 2 - metY.peakU ** 2));
  // Projected aperture cosine factor when steered away from broadside
  const directivityLin = powerInt > 1e-15 ? (4 * Math.PI * peakIntSq * cosTheta0) / powerInt : 0;
  const directivityDbi = 10 * Math.log10(Math.max(1e-6, directivityLin));
  const areaLimitDbi = 10 * Math.log10(Math.max(1e-6, 4 * Math.PI * refArea));
  const etaAp = directivityLin / Math.max(1e-9, 4 * Math.PI * refArea);

  const analytic = getAnalyticReference(cfg, hasBrushEdits);

  return {
    ns,
    nf,
    widthLambda,
    du,
    ampGrid,
    phaseGrid,
    maskGrid,
    uvDb,
    previewUV: cfg.previewUV ? previewSpectrum(rePad, imPad, nf, du, peak, cfg.obliquityOn) : undefined,
    cutAxis,
    cutUDb,
    cutVDb,
    cutUMag,
    cutVMag,
    obliquityOn: cfg.obliquityOn,
    broadside,
    uCutPeakPower: (peakCutU * invRef) ** 2,
    uCutAtV: peakV,
    vCutAtU: peakU,
    peakU: metX.peakU,
    peakV: metY.peakU,
    hpbwXDeg: metX.hpbwDeg,
    hpbwYDeg: metY.hpbwDeg,
    firstNullU: metX.firstNullU,
    sllXDb: metX.maxSllDb,
    sllYDb: metY.maxSllDb,
    directivityLin,
    directivityDbi,
    areaLimitDbi,
    etaT: Math.min(1, etaT),
    etaPh: Math.min(1, etaPh),
    etaAp: Math.min(1, etaAp),
    apertureAreaLambda2: refArea,
    energySpatial,
    energySpectral,
    analytic,
  };
}

/**
 * Direct sum at the actual observation angle (no FFT-bin rounding). Split at
 * x = 0 so the learner can see the two complex contributions cancel or add.
 */
export function apertureProbe(result: ApertureFFTResult, u: number, v: number) {
  const { ns, widthLambda, ampGrid, phaseGrid, etaT, obliquityOn, broadside } = result;
  if (!u && !v) return broadside;
  const left = { re: 0, im: 0 };
  const right = { re: 0, im: 0 };
  let sumAbs = 0;
  const step = (2 * Math.PI * widthLambda) / ns;
  const center = (ns - 1) / 2;
  for (let y = 0; y < ns; y++) {
    for (let x = 0; x < ns; x++) {
      const i = y * ns + x;
      const amp = ampGrid[i];
      if (!amp) continue;
      const phase = phaseGrid[i] + step * ((x - center) * u + (y - center) * v);
      const half = x < center ? left : right;
      half.re += amp * Math.cos(phase);
      half.im += amp * Math.sin(phase);
      sumAbs += amp;
    }
  }
  const obliquity = obliquityOn ? (1 + Math.sqrt(Math.max(0, 1 - u * u - v * v))) / 2 : 1;
  const scale = sumAbs ? Math.sqrt(etaT) * obliquity / sumAbs : 0;
  for (const half of [left, right]) {
    half.re *= scale;
    half.im *= scale;
  }
  const power = (left.re + right.re) ** 2 + (left.im + right.im) ** 2;
  return { left, right, power };
}

/**
 * An aperture centered on half-samples carries a known phase ramp in the FFT.
 * Remove that ramp before interpolating the complex field. Interpolating dB
 * or |F| instead would fill the nulls between lobes of opposite sign.
 */
function previewSpectrum(
  re: Float64Array, im: Float64Array, nf: number, du: number, peak: number, obliquity: boolean,
) {
  const range = 1.2;
  const size = 289;
  const offset = Math.ceil(range / du) + 1;
  const side = 2 * offset + 1;
  const real = new Float32Array(side * side);
  const imag = new Float32Array(side * side);
  const scale = peak > 1e-12 ? nf ** 2 / peak : 0;
  for (let y = -offset; y <= offset; y++) {
    for (let x = -offset; x <= offset; x++) {
      const source = ((y + nf) % nf) * nf + (x + nf) % nf;
      const dest = (y + offset) * side + x + offset;
      const angle = -Math.PI * (1 - 1 / nf) * (x + y);
      const c = scale * Math.cos(angle);
      const s = scale * Math.sin(angle);
      real[dest] = re[source] * c - im[source] * s;
      imag[dest] = im[source] * c + re[source] * s;
    }
  }
  const db = new Float32Array(size * size);
  const sample = (grid: Float32Array, i: number, a: number, b: number) =>
    (1 - b) * ((1 - a) * grid[i] + a * grid[i + 1]) +
    b * ((1 - a) * grid[i + side] + a * grid[i + side + 1]);
  for (let iy = 0; iy < size; iy++) {
    const v = range - iy * (2 * range) / (size - 1);
    const fy = offset + v / du;
    const y = Math.floor(fy);
    for (let ix = 0; ix < size; ix++) {
      const u = ix * (2 * range) / (size - 1) - range;
      const fx = offset + u / du;
      const x = Math.floor(fx);
      const i = y * side + x;
      const r = sample(real, i, fx - x, fy - y);
      const j = sample(imag, i, fx - x, fy - y);
      const w = obliquity ? 0.5 * (1 + Math.sqrt(Math.max(0, 1 - u * u - v * v))) : 1;
      db[iy * size + ix] = 10 * Math.log10(Math.max(1e-12, w * w * (r * r + j * j)));
    }
  }
  return { db, size, range };
}
