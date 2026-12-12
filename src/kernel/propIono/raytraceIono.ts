/**
 * Spherical Stratified Ionosphere RK4 Ray Tracer
 * Reference: Davies "Ionospheric Radio", Budden, Chapter 11 Spec §0.1 Iron Rule #1, §8 S3, §9.2, Appendix A G-06/G-07
 *
 * Differential equations in spherical coordinates (r, theta, beta) with arc length s:
 *   dr/ds     = sin(beta)
 *   dtheta/ds = cos(beta) / r
 *   dbeta/ds  = cos(beta) * (1/r + (1/n) * (dn/dr))
 * Bouguer invariant monitored along every step: B = n * r * cos(beta) = const (relative drift < 1e-4).
 */

import { ChapmanLayerParams, ProfileLUT, sampleProfileLUT } from './chapman.ts';
import { FP2_COEFF, plasmaFreqMhz } from './plasma.ts';
import { R_EARTH_KM } from './muf.ts';
import { findReflectionHeightKm } from './ionogram.ts';

export interface RayPoint {
  sKm: number;      // ground arc distance a * theta (km)
  hKm: number;      // altitude r - a (km)
  n: number;        // local refractive index
  betaDeg: number;  // local angle above horizontal
  hop: number;      // 1-indexed hop number
}

export interface RayTraceOptions {
  hops?: number;             // 1..3 (default 1)
  maxPoints?: number;        // downsampled point budget for UI (default 240)
  hEscapeKm?: number;        // default 1400 km
  ionosphereBaseKm?: number; // below this height use coarse free-space step (default 55 km)
  coarseStepKm?: number;     // default 2.0 km
  fineStepKm?: number;       // default 0.25 km
}

export interface RayTraceResult {
  freqMhz: number;
  launchElevDeg: number;
  landingElevDeg: number;
  returned: boolean;
  hopsCompleted: number;
  groundRangeKm: number;
  singleHopRangeKm: number;
  apogeeKm: number;
  groupPathKm: number;
  geometricPathKm: number;
  maxBouguerDrift: number;
  points: RayPoint[];
}

export interface SkipDistanceResult {
  freqMhz: number;
  foPeakMhz: number;
  hasSkipZone: boolean;
  skipKm: number;
  skipElevDeg: number;
  critElevDeg: number;       // highest elevation angle that still returns (deg)
  maxSingleHopKm: number;
  curve: Array<{
    elevDeg: number;
    returned: boolean;
    groundRangeKm: number;
    apogeeKm: number;
  }>;
}

export interface TargetElevationSolution {
  targetKm: number;
  reachable: boolean;
  lowRayElevDeg: number | null;
  highRayElevDeg: number | null;
  lowRayApogeeKm: number | null;
  highRayApogeeKm: number | null;
}

interface RangeOnlyResult {
  returned: boolean;
  groundRangeKm: number;
  apogeeKm: number;
}

interface SkipSummary {
  hasSkipZone: boolean;
  skipKm: number;
  skipElevDeg: number;
  critElevDeg: number;
  maxSingleHopKm: number;
}

interface MufResult {
  mufMhz: number;
  fotMhz: number;
  elevAtMufDeg: number;
  reachable: boolean;
}

interface SkipTableEntry {
  freqMhz: number;
  skipKm: number;
  skipElevDeg: number;
  maxSingleHopKm: number;
}

interface LutSkipCache {
  freeBaseKm: number;
  topPeakKm: number;
  byFreqKey: Map<number, SkipSummary>;
  mufByTargetKey: Map<number, MufResult>;
  skipTable: SkipTableEntry[] | null;
}

const lutSkipCache = new WeakMap<ProfileLUT, LutSkipCache>();

function getLutCache(lut: ProfileLUT): LutSkipCache {
  let c = lutSkipCache.get(lut);
  if (!c) {
    const ne = lut.ne;
    const step = lut.stepKm;
    // Highest altitude below 140 km where plasma is completely negligible (< 1e3 m^-3 => fp < 0.0003 MHz)
    let freeBaseIdx = 0;
    const maxFreeIdx = Math.min(ne.length - 2, Math.floor(140 / step));
    for (let i = 1; i <= maxFreeIdx; i++) {
      if (ne[i] > 1e3) break;
      freeBaseIdx = i;
    }
    const freeBaseKm = Math.max(0, (freeBaseIdx - 1) * step);

    // Highest altitude where dNe/dh > 0; above this altitude dn/dr >= 0 strictly so beta > 0 can never turn back
    let lastRisingIdx = Math.round(lut.peakHeightKm / step);
    for (let i = ne.length - 1; i >= 1; i--) {
      if (ne[i] > ne[i - 1] + 1e-6) {
        lastRisingIdx = Math.max(lastRisingIdx, i);
        break;
      }
    }
    const topPeakKm = Math.min(lut.hMaxKm, (lastRisingIdx + 3) * step);

    c = {
      freeBaseKm,
      topPeakKm,
      byFreqKey: new Map(),
      mufByTargetKey: new Map(),
      skipTable: null,
    };
    lutSkipCache.set(lut, c);
  }
  return c;
}

function evalMediumScalarN(lut: ProfileLUT, fHz2: number, rKm: number): number {
  const hKm = rKm - R_EARTH_KM;
  if (hKm <= 0 || hKm >= lut.hMaxKm) return 1;
  const { ne } = sampleProfileLUT(lut, hKm);
  const n2 = 1 - (FP2_COEFF * ne) / fHz2;
  return n2 <= 1e-9 ? 1e-5 : Math.sqrt(n2);
}

function downsamplePoints(raw: RayPoint[], maxPoints: number): RayPoint[] {
  if (raw.length <= maxPoints) return raw;
  const out: RayPoint[] = new Array(maxPoints);
  const step = (raw.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    out[i] = raw[Math.round(i * step)];
  }
  return out;
}

// Module-level scalar outputs for zero-allocation Catmull-Rom medium evaluation
let _medN = 1;
let _medDlnn = 0;

function evalCatmullMedium(
  neArr: Float64Array,
  lastIdx: number,
  invStepKm: number,
  hMaxKm: number,
  cOverF2: number,
  halfCOverF2: number,
  hKm: number,
  needSqrt: boolean,
): void {
  if (hKm <= 0 || hKm >= hMaxKm) {
    _medN = 1;
    _medDlnn = 0;
    return;
  }
  const f = hKm * invStepKm;
  const i = f | 0;
  const t = f - i;
  const i0 = i > 0 ? i - 1 : 0;
  const i1 = i < lastIdx ? i : lastIdx;
  const i2 = i + 1 < lastIdx ? i + 1 : lastIdx;
  const i3 = i + 2 < lastIdx ? i + 2 : lastIdx;

  const y0 = neArr[i0];
  const y1 = neArr[i1];
  const y2 = neArr[i2];
  const y3 = neArr[i3];

  const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
  const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
  const a2 = -0.5 * y0 + 0.5 * y2;
  const neRaw = ((a0 * t + a1) * t + a2) * t + y1;
  const ne = neRaw > 0 ? neRaw : 0;
  const n2 = 1 - cOverF2 * ne;
  if (n2 <= 1e-9) {
    _medN = 1e-5;
    _medDlnn = 0;
    return;
  }
  const dNedhKm = ((3 * a0 * t + 2 * a1) * t + a2) * invStepKm;
  _medN = needSqrt ? Math.sqrt(n2) : 1;
  _medDlnn = -(halfCOverF2 * dNedhKm) / n2;
}

/**
 * Zero-allocation single-hop RK4 ray tracer returning only landing range & apogee.
 * Uses exact spherical free-space jump below freeBaseKm and exact topside escape above topPeakKm.
 */
function traceRayRangeOnly(
  freqMhz: number,
  elevDeg: number,
  lut: ProfileLUT,
  fineStepKm: number,
  coarseStepKm: number,
  hEscapeKm = 1400,
): RangeOnlyResult {
  const clampedElev = Math.max(0.2, Math.min(90, elevDeg));
  const fHz = Math.max(0.05, freqMhz) * 1e6;
  const fHz2 = fHz * fHz;

  if (clampedElev >= 89.95) {
    if (freqMhz >= lut.foPeakMhz) {
      return { returned: false, groundRangeKm: 0, apogeeKm: hEscapeKm };
    }
    let hRef = lut.peakHeightKm;
    const neArr = lut.ne;
    for (let i = 1; i < neArr.length; i++) {
      const fp = plasmaFreqMhz(neArr[i]);
      if (fp >= freqMhz) {
        const fpPrev = plasmaFreqMhz(neArr[i - 1]);
        const frac = fp > fpPrev ? (freqMhz - fpPrev) / (fp - fpPrev) : 0;
        hRef = (i - 1 + frac) * lut.stepKm;
        break;
      }
    }
    return { returned: true, groundRangeKm: 0, apogeeKm: hRef };
  }

  const cache = getLutCache(lut);
  const freeBaseKm = cache.freeBaseKm;
  const topPeakKm = cache.topPeakKm;
  const neArr = lut.ne;
  const lastIdx = neArr.length - 1;
  const invStepKm = 1 / lut.stepKm;
  const hMaxKm = lut.hMaxKm;
  const cOverF2 = FP2_COEFF / fHz2;
  const halfCOverF2 = 0.5 * cOverF2;
  const rEsc = R_EARTH_KM + hEscapeKm;
  const rFreeBase = R_EARTH_KM + freeBaseKm;

  let r = R_EARTH_KM;
  let theta = 0;
  let beta = (clampedElev * Math.PI) / 180;
  let apogee = 0;

  // Exact analytical free-space jump from ground (h = 0) to ionosphere entry (h = freeBaseKm)
  if (freeBaseKm > 1) {
    const cosB1 = (R_EARTH_KM / rFreeBase) * Math.cos(beta);
    const beta1 = Math.acos(Math.min(1, Math.max(-1, cosB1)));
    theta = beta1 - beta;
    r = rFreeBase;
    beta = beta1;
    apogee = freeBaseKm;
  }

  let nCur = 1;
  let dlnnCur = 0;

  const maxSteps = 18000;

  for (let step = 0; step < maxSteps; step++) {
    const h = r - R_EARTH_KM;
    if (h > apogee) apogee = h;
    if (h >= hEscapeKm) {
      return { returned: false, groundRangeKm: 0, apogeeKm: apogee };
    }
    // Exact mathematical escape: above highest density peak where dn/dr >= 0, upward ray can never turn down
    if (beta > 0 && h > topPeakKm && dlnnCur >= -1e-12) {
      return { returned: false, groundRangeKm: 0, apogeeKm: hEscapeKm };
    }

    let ds = h < freeBaseKm ? coarseStepKm : fineStepKm;
    if (h >= freeBaseKm) {
      if (nCur < 0.08) ds = Math.min(ds, 0.08);
      else if (nCur < 0.2) ds = Math.min(ds, 0.15);
      if (beta > -0.08 && beta < 0.08) ds = Math.min(ds, 0.15);
    }

    // Stage 1 (reuses nCur / dlnnCur from previous step)
    const k1Dr = Math.sin(beta);
    const cosB1 = Math.cos(beta);
    const invR1 = 1 / r;
    const k1Dth = cosB1 * invR1;
    const k1Db = cosB1 * (invR1 + dlnnCur);

    const absK1Db = k1Db < 0 ? -k1Db : k1Db;
    if (absK1Db * ds > 0.015 && ds > 0.025) {
      ds = Math.max(0.025, 0.015 / absK1Db);
    }
    const halfDs = 0.5 * ds;

    // Stage 2
    const r2 = r + halfDs * k1Dr;
    const b2 = beta + halfDs * k1Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r2 - R_EARTH_KM, false);
    const k2Dr = Math.sin(b2);
    const cosB2 = Math.cos(b2);
    const invR2 = 1 / r2;
    const k2Dth = cosB2 * invR2;
    const k2Db = cosB2 * (invR2 + _medDlnn);

    // Stage 3
    const r3 = r + halfDs * k2Dr;
    const b3 = beta + halfDs * k2Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r3 - R_EARTH_KM, false);
    const k3Dr = Math.sin(b3);
    const cosB3 = Math.cos(b3);
    const invR3 = 1 / r3;
    const k3Dth = cosB3 * invR3;
    const k3Db = cosB3 * (invR3 + _medDlnn);

    // Stage 4
    const r4 = r + ds * k3Dr;
    const b4 = beta + ds * k3Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r4 - R_EARTH_KM, false);
    const k4Dr = Math.sin(b4);
    const cosB4 = Math.cos(b4);
    const invR4 = 1 / r4;
    const k4Dth = cosB4 * invR4;
    const k4Db = cosB4 * (invR4 + _medDlnn);

    const ds6 = ds / 6;
    const rNext = r + ds6 * (k1Dr + 2 * k2Dr + 2 * k3Dr + k4Dr);
    const thNext = theta + ds6 * (k1Dth + 2 * k2Dth + 2 * k3Dth + k4Dth);
    const bNext = beta + ds6 * (k1Db + 2 * k2Db + 2 * k3Db + k4Db);

    if (rNext >= rEsc) {
      return { returned: false, groundRangeKm: 0, apogeeKm: Math.max(apogee, hEscapeKm) };
    }

    if (rNext <= R_EARTH_KM && bNext < 0) {
      const frac = (r - R_EARTH_KM) / Math.max(1e-12, r - rNext);
      const thLand = theta + frac * (thNext - theta);
      return { returned: true, groundRangeKm: R_EARTH_KM * thLand, apogeeKm: apogee };
    }

    // Exact analytical free-space descent jump once ray exits ionosphere below freeBaseKm
    if (freeBaseKm > 1 && rNext <= rFreeBase && bNext < 0) {
      const absB = -bNext;
      const cosBLand = (rNext / R_EARTH_KM) * Math.cos(absB);
      if (cosBLand <= 1) {
        const bLand = Math.acos(Math.max(-1, cosBLand));
        const dThDown = absB - bLand;
        return {
          returned: true,
          groundRangeKm: R_EARTH_KM * (thNext + dThDown),
          apogeeKm: apogee,
        };
      }
    }

    r = rNext;
    theta = thNext;
    beta = bNext;

    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r - R_EARTH_KM, true);
    nCur = _medN;
    dlnnCur = _medDlnn;
  }

  return { returned: false, groundRangeKm: 0, apogeeKm: apogee };
}

/**
 * Trace a single ionospheric ray in spherical geometry using adaptive RK4.
 * Zero per-step heap allocations for high-frequency interactive responsiveness.
 */
export function traceRay(
  freqMhz: number,
  elevDeg: number,
  lut: ProfileLUT,
  options: RayTraceOptions = {},
): RayTraceResult {
  const hops = Math.max(1, Math.min(3, Math.round(options.hops ?? 1)));
  const maxPoints = options.maxPoints ?? 240;
  const hEscapeKm = options.hEscapeKm ?? 1400;
  const ionoBaseKm = options.ionosphereBaseKm ?? 55;
  const coarseStepKm = options.coarseStepKm ?? 2.0;
  const fineStepKm = options.fineStepKm ?? 0.25;

  const clampedElev = Math.max(0.2, Math.min(90, elevDeg));
  const fHz = Math.max(0.05, freqMhz) * 1e6;
  const fHz2 = fHz * fHz;

  // Handle strictly vertical incidence cleanly (no lateral motion)
  if (clampedElev >= 89.95) {
    const penetrates = freqMhz >= lut.foPeakMhz;
    if (penetrates) {
      const pts: RayPoint[] = [];
      for (let h = 0; h <= hEscapeKm; h += 20) {
        const n = evalMediumScalarN(lut, fHz2, R_EARTH_KM + h);
        pts.push({ sKm: 0, hKm: h, n, betaDeg: 90, hop: 1 });
      }
      return {
        freqMhz,
        launchElevDeg: clampedElev,
        landingElevDeg: 90,
        returned: false,
        hopsCompleted: 0,
        groundRangeKm: 0,
        singleHopRangeKm: 0,
        apogeeKm: hEscapeKm,
        groupPathKm: hEscapeKm,
        geometricPathKm: hEscapeKm,
        maxBouguerDrift: 0,
        points: downsamplePoints(pts, maxPoints),
      };
    }
    let hRef = lut.peakHeightKm;
    for (let i = 1; i < lut.ne.length; i++) {
      const fp = plasmaFreqMhz(lut.ne[i]);
      if (fp >= freqMhz) {
        const fpPrev = plasmaFreqMhz(lut.ne[i - 1]);
        const frac = fp > fpPrev ? (freqMhz - fpPrev) / (fp - fpPrev) : 0;
        hRef = (i - 1 + frac) * lut.stepKm;
        break;
      }
    }
    const pts: RayPoint[] = [];
    for (let h = 0; h <= hRef; h += Math.max(2, hRef / 40)) {
      const n = evalMediumScalarN(lut, fHz2, R_EARTH_KM + h);
      pts.push({ sKm: 0, hKm: h, n, betaDeg: 90, hop: 1 });
    }
    pts.push({ sKm: 0, hKm: hRef, n: 0, betaDeg: 0, hop: 1 });
    for (let h = hRef; h >= 0; h -= Math.max(2, hRef / 40)) {
      const n = evalMediumScalarN(lut, fHz2, R_EARTH_KM + h);
      pts.push({ sKm: 0, hKm: h, n, betaDeg: -90, hop: 1 });
    }
    return {
      freqMhz,
      launchElevDeg: clampedElev,
      landingElevDeg: clampedElev,
      returned: true,
      hopsCompleted: 1,
      groundRangeKm: 0,
      singleHopRangeKm: 0,
      apogeeKm: hRef,
      groupPathKm: 2 * hRef,
      geometricPathKm: 2 * hRef,
      maxBouguerDrift: 0,
      points: downsamplePoints(pts, maxPoints),
    };
  }

  const neArr = lut.ne;
  const lastIdx = neArr.length - 1;
  const invStepKm = 1 / lut.stepKm;
  const hMaxKm = lut.hMaxKm;
  const cOverF2 = FP2_COEFF / fHz2;
  const halfCOverF2 = 0.5 * cOverF2;
  const topFreeH = Math.max(550, lut.peakHeightKm + 260);
  const rEsc = R_EARTH_KM + hEscapeKm;
  const radToDeg = 180 / Math.PI;

  let r = R_EARTH_KM;
  let theta = 0;
  let beta = (clampedElev * Math.PI) / 180;
  const B0 = R_EARTH_KM * Math.cos(beta);

  let groupPath = 0;
  let geomPath = 0;
  let apogee = 0;
  let maxDrift = 0;
  let returned = false;
  let hopsCompleted = 0;
  let singleHopRangeKm = 0;
  let landingElevDeg = clampedElev;

  const rawPoints: RayPoint[] = [{ sKm: 0, hKm: 0, n: 1, betaDeg: clampedElev, hop: 1 }];
  let distSinceSample = 0;

  let nCur = 1;
  let dlnnCur = 0;

  const maxSteps = 22000 * hops;
  let currentHop = 1;

  for (let step = 0; step < maxSteps; step++) {
    const h = r - R_EARTH_KM;
    if (h > apogee) apogee = h;

    if (h >= hEscapeKm) {
      returned = hopsCompleted > 0;
      break;
    }

    const inFreeSpaceTop = beta > 0 && h > topFreeH && nCur > 0.999999;
    let ds = h < ionoBaseKm || inFreeSpaceTop ? coarseStepKm : fineStepKm;
    if (h >= ionoBaseKm && !inFreeSpaceTop) {
      if (nCur < 0.08) ds = Math.min(ds, 0.06);
      else if (nCur < 0.2) ds = Math.min(ds, 0.12);
      if (beta > -0.08 && beta < 0.08) ds = Math.min(ds, 0.12);
    }

    // RK4 stage 1 (reusing nCur, dlnnCur)
    const k1Dr = Math.sin(beta);
    const cosB1 = Math.cos(beta);
    const invR1 = 1 / r;
    const k1Dth = cosB1 * invR1;
    const k1Db = cosB1 * (invR1 + dlnnCur);
    const k1InvN = 1 / (nCur > 1e-4 ? nCur : 1e-4);

    const absK1Db = k1Db < 0 ? -k1Db : k1Db;
    if (absK1Db * ds > 0.012 && ds > 0.02) {
      ds = Math.max(0.02, 0.012 / absK1Db);
    }
    const halfDs = 0.5 * ds;

    // RK4 stage 2
    const r2 = r + halfDs * k1Dr;
    const b2 = beta + halfDs * k1Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r2 - R_EARTH_KM, true);
    const k2Dr = Math.sin(b2);
    const cosB2 = Math.cos(b2);
    const invR2 = 1 / r2;
    const k2Dth = cosB2 * invR2;
    const k2Db = cosB2 * (invR2 + _medDlnn);
    const k2InvN = 1 / (_medN > 1e-4 ? _medN : 1e-4);

    // RK4 stage 3
    const r3 = r + halfDs * k2Dr;
    const b3 = beta + halfDs * k2Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r3 - R_EARTH_KM, true);
    const k3Dr = Math.sin(b3);
    const cosB3 = Math.cos(b3);
    const invR3 = 1 / r3;
    const k3Dth = cosB3 * invR3;
    const k3Db = cosB3 * (invR3 + _medDlnn);
    const k3InvN = 1 / (_medN > 1e-4 ? _medN : 1e-4);

    // RK4 stage 4
    const r4 = r + ds * k3Dr;
    const b4 = beta + ds * k3Db;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, r4 - R_EARTH_KM, true);
    const k4Dr = Math.sin(b4);
    const cosB4 = Math.cos(b4);
    const invR4 = 1 / r4;
    const k4Dth = cosB4 * invR4;
    const k4Db = cosB4 * (invR4 + _medDlnn);
    const k4InvN = 1 / (_medN > 1e-4 ? _medN : 1e-4);

    const ds6 = ds / 6;
    const rNext = r + ds6 * (k1Dr + 2 * k2Dr + 2 * k3Dr + k4Dr);
    const thNext = theta + ds6 * (k1Dth + 2 * k2Dth + 2 * k3Dth + k4Dth);
    const bNext = beta + ds6 * (k1Db + 2 * k2Db + 2 * k3Db + k4Db);
    const dGroup = ds6 * (k1InvN + 2 * k2InvN + 2 * k3InvN + k4InvN);

    // Exact crossing at hEscapeKm via one shortened RK4 step (free-space / rare)
    if (rNext >= rEsc && r < rEsc) {
      const dsSub = ds * ((rEsc - r) / Math.max(1e-12, rNext - r));
      const hSub = 0.5 * dsSub;
      const sr2 = r + hSub * k1Dr;
      const sb2 = beta + hSub * k1Db;
      const s2Dr = Math.sin(sb2);
      const s2Cos = Math.cos(sb2);
      const s2InvR = 1 / sr2;
      const s2Dth = s2Cos * s2InvR;
      const s2Db = s2Cos * s2InvR;

      const sr3 = r + hSub * s2Dr;
      const sb3 = beta + hSub * s2Db;
      const s3Dr = Math.sin(sb3);
      const s3Cos = Math.cos(sb3);
      const s3InvR = 1 / sr3;
      const s3Dth = s3Cos * s3InvR;
      const s3Db = s3Cos * s3InvR;

      const sr4 = r + dsSub * s3Dr;
      const sb4 = beta + dsSub * s3Db;
      const s4Cos = Math.cos(sb4);
      const s4InvR = 1 / sr4;
      const s4Dth = s4Cos * s4InvR;
      const s4Db = s4Cos * s4InvR;

      const dsSub6 = dsSub / 6;
      const thEsc = theta + dsSub6 * (k1Dth + 2 * s2Dth + 2 * s3Dth + s4Dth);
      const bEsc = beta + dsSub6 * (k1Db + 2 * s2Db + 2 * s3Db + s4Db);
      groupPath += dsSub6 * (k1InvN + 5);
      geomPath += dsSub;
      apogee = Math.max(apogee, hEscapeKm);
      rawPoints.push({
        sKm: R_EARTH_KM * thEsc,
        hKm: hEscapeKm,
        n: 1,
        betaDeg: bEsc * radToDeg,
        hop: currentHop,
      });
      theta = thEsc;
      returned = hopsCompleted > 0;
      break;
    }

    // Check ground landing
    if (rNext <= R_EARTH_KM && bNext < 0) {
      const frac = (r - R_EARTH_KM) / Math.max(1e-12, r - rNext);
      const thLand = theta + frac * (thNext - theta);
      const bLand = beta + frac * (bNext - beta);
      groupPath += frac * dGroup;
      geomPath += frac * ds;
      landingElevDeg = Math.abs(bLand * radToDeg);
      hopsCompleted = currentHop;
      if (currentHop === 1) {
        singleHopRangeKm = R_EARTH_KM * thLand;
      }
      rawPoints.push({
        sKm: R_EARTH_KM * thLand,
        hKm: 0,
        n: 1,
        betaDeg: -landingElevDeg,
        hop: currentHop,
      });

      if (currentHop < hops) {
        currentHop += 1;
        r = R_EARTH_KM + 1e-4;
        theta = thLand;
        beta = Math.abs(bLand);
        distSinceSample = 0;
        nCur = 1;
        dlnnCur = 0;
        continue;
      } else {
        theta = thLand;
        returned = true;
        break;
      }
    }

    r = rNext;
    theta = thNext;
    beta = bNext;
    groupPath += dGroup;
    geomPath += ds;
    distSinceSample += ds;

    // Evaluate medium ONCE at new r for Bouguer drift, optional point capture, and next step's stage 1
    const hN = r - R_EARTH_KM;
    evalCatmullMedium(neArr, lastIdx, invStepKm, hMaxKm, cOverF2, halfCOverF2, hN, true);
    nCur = _medN;
    dlnnCur = _medDlnn;

    if (B0 > 1e-3) {
      const drift = Math.abs(nCur * r * Math.cos(beta) - B0) / B0;
      if (drift > maxDrift) maxDrift = drift;
    }

    if (distSinceSample >= 18) {
      rawPoints.push({
        sKm: R_EARTH_KM * theta,
        hKm: hN > 0 ? hN : 0,
        n: nCur,
        betaDeg: beta * radToDeg,
        hop: currentHop,
      });
      distSinceSample = 0;
    }
  }

  return {
    freqMhz,
    launchElevDeg: clampedElev,
    landingElevDeg,
    returned,
    hopsCompleted,
    groundRangeKm: returned ? R_EARTH_KM * theta : 0,
    singleHopRangeKm,
    apogeeKm: apogee,
    groupPathKm: groupPath,
    geometricPathKm: geomPath,
    maxBouguerDrift: maxDrift,
    points: downsamplePoints(rawPoints, maxPoints),
  };
}

/**
 * Trace a fan of rays across an array of elevation angles.
 */
export function traceRayFan(
  freqMhz: number,
  elevationsDeg: number[],
  lut: ProfileLUT,
  options: RayTraceOptions = {},
): RayTraceResult[] {
  return elevationsDeg.map((el) => traceRay(freqMhz, el, lut, options));
}

/**
 * Internal cached fast skip-distance evaluator (curve-free, zero-point-alloc).
 */
function skipDistanceSummaryCached(freqMhz: number, lut: ProfileLUT): SkipSummary {
  const cache = getLutCache(lut);
  const fKey = Math.round(freqMhz * 100);
  const hit = cache.byFreqKey.get(fKey);
  if (hit) return hit;

  const foPeak = lut.foPeakMhz;
  const fineScan = 0.9;
  const coarseScan = 6.0;

  let minRange = Infinity;
  let minElev = 0;
  let maxRange = 0;
  let critElev = 0;
  let anyReturned = false;

  const maxCheckElev =
    freqMhz > foPeak * 1.01
      ? Math.min(89, Math.ceil(((Math.asin(Math.min(1, foPeak / freqMhz)) * 180) / Math.PI) + 12))
      : 89;

  for (let el = 1; el <= 89; el += 4) {
    if (el > maxCheckElev && anyReturned) break;
    const res = traceRayRangeOnly(freqMhz, el, lut, fineScan, coarseScan);
    if (res.returned) {
      anyReturned = true;
      critElev = el;
      if (res.groundRangeKm < minRange) {
        minRange = res.groundRangeKm;
        minElev = el;
      }
      if (res.groundRangeKm > maxRange) {
        maxRange = res.groundRangeKm;
      }
    } else if (anyReturned) {
      break;
    }
  }

  if (freqMhz < foPeak * 0.999) {
    const out: SkipSummary = {
      hasSkipZone: false,
      skipKm: 0,
      skipElevDeg: 90,
      critElevDeg: 90,
      maxSingleHopKm: maxRange,
    };
    cache.byFreqKey.set(fKey, out);
    return out;
  }

  if (!anyReturned) {
    const r05 = traceRayRangeOnly(freqMhz, 0.5, lut, fineScan, coarseScan);
    if (!r05.returned) {
      const out: SkipSummary = {
        hasSkipZone: true,
        skipKm: Infinity,
        skipElevDeg: 0,
        critElevDeg: 0,
        maxSingleHopKm: 0,
      };
      cache.byFreqKey.set(fKey, out);
      return out;
    }
    anyReturned = true;
    critElev = 0.5;
    minElev = 0.5;
    minRange = r05.groundRangeKm;
    maxRange = r05.groundRangeKm;
  }

  // Refine critical escape elevation
  let loC = critElev;
  let hiC = Math.min(90, critElev + 4);
  for (let iter = 0; iter < 7; iter++) {
    const mid = 0.5 * (loC + hiC);
    if (traceRayRangeOnly(freqMhz, mid, lut, fineScan, coarseScan).returned) {
      loC = mid;
    } else {
      hiC = mid;
    }
  }
  const refinedCritElev = loC;

  // Fine scan around trough
  const scanLo = Math.max(0.5, minElev - 4);
  const scanHi = Math.min(refinedCritElev - 0.05, Math.max(minElev + 4, refinedCritElev - 0.05));
  let bestEl = minElev;
  let bestR = minRange;
  const fineRef = 0.6;
  const coarseRef = 5.0;
  for (let el = scanLo; el <= scanHi; el += 1.0) {
    const r = traceRayRangeOnly(freqMhz, el, lut, fineRef, coarseRef);
    if (r.returned && r.groundRangeKm < bestR) {
      bestR = r.groundRangeKm;
      bestEl = el;
    }
  }

  // Golden-section refinement
  const gr = 0.6180339887498949;
  let a = Math.max(0.5, bestEl - 1.1);
  let b = Math.min(refinedCritElev - 0.02, bestEl + 1.1);
  if (b > a + 0.05) {
    let c = b - gr * (b - a);
    let d = a + gr * (b - a);
    let rc = traceRayRangeOnly(freqMhz, c, lut, fineRef, coarseRef);
    let rd = traceRayRangeOnly(freqMhz, d, lut, fineRef, coarseRef);
    let fc = rc.returned ? rc.groundRangeKm : Infinity;
    let fd = rd.returned ? rd.groundRangeKm : Infinity;
    for (let iter = 0; iter < 6; iter++) {
      if (fc < fd) {
        b = d;
        d = c;
        fd = fc;
        c = b - gr * (b - a);
        rc = traceRayRangeOnly(freqMhz, c, lut, fineRef, coarseRef);
        fc = rc.returned ? rc.groundRangeKm : Infinity;
      } else {
        a = c;
        c = d;
        fc = fd;
        d = a + gr * (b - a);
        rd = traceRayRangeOnly(freqMhz, d, lut, fineRef, coarseRef);
        fd = rd.returned ? rd.groundRangeKm : Infinity;
      }
    }
    const midEl = 0.5 * (a + b);
    const rMid = traceRayRangeOnly(freqMhz, midEl, lut, fineRef, coarseRef);
    if (rMid.returned && rMid.groundRangeKm < bestR) {
      bestR = rMid.groundRangeKm;
      bestEl = midEl;
    }
  }

  const out: SkipSummary = {
    hasSkipZone: true,
    skipKm: bestR,
    skipElevDeg: bestEl,
    critElevDeg: refinedCritElev,
    maxSingleHopKm: maxRange,
  };
  cache.byFreqKey.set(fKey, out);
  return out;
}

/**
 * Compute skip distance, skip elevation, and critical (escape) elevation for a frequency on a profile LUT.
 * Scans elevation efficiently then refines minimum with golden-section search.
 */
export function skipDistance(
  freqMhz: number,
  lut: ProfileLUT,
  includeCurve = true,
): SkipDistanceResult {
  const foPeak = lut.foPeakMhz;

  if (!includeCurve) {
    const sum = skipDistanceSummaryCached(freqMhz, lut);
    return {
      freqMhz,
      foPeakMhz: foPeak,
      ...sum,
      curve: [],
    };
  }

  const curve: SkipDistanceResult['curve'] = [];
  const coarseStepDeg = 2;
  const fineScan = 0.6;
  const coarseScan = 5.0;

  let minRange = Infinity;
  let minElev = 0;
  let maxRange = 0;
  let critElev = 0;
  let anyReturned = false;

  for (let el = 1; el <= 89; el += coarseStepDeg) {
    const res = traceRayRangeOnly(freqMhz, el, lut, fineScan, coarseScan);
    curve.push({
      elevDeg: el,
      returned: res.returned,
      groundRangeKm: res.groundRangeKm,
      apogeeKm: res.apogeeKm,
    });
    if (res.returned) {
      anyReturned = true;
      critElev = el;
      if (res.groundRangeKm < minRange) {
        minRange = res.groundRangeKm;
        minElev = el;
      }
      if (res.groundRangeKm > maxRange) {
        maxRange = res.groundRangeKm;
      }
    }
  }

  if (freqMhz < foPeak * 0.999) {
    const vert = traceRayRangeOnly(freqMhz, 90, lut, fineScan, coarseScan);
    curve.push({ elevDeg: 90, returned: vert.returned, groundRangeKm: 0, apogeeKm: vert.apogeeKm });
    return {
      freqMhz,
      foPeakMhz: foPeak,
      hasSkipZone: false,
      skipKm: 0,
      skipElevDeg: 90,
      critElevDeg: 90,
      maxSingleHopKm: maxRange,
      curve,
    };
  }

  if (!anyReturned) {
    const r05 = traceRayRangeOnly(freqMhz, 0.5, lut, fineScan, coarseScan);
    if (!r05.returned) {
      return {
        freqMhz,
        foPeakMhz: foPeak,
        hasSkipZone: true,
        skipKm: Infinity,
        skipElevDeg: 0,
        critElevDeg: 0,
        maxSingleHopKm: 0,
        curve,
      };
    }
    anyReturned = true;
    critElev = 0.5;
    minElev = 0.5;
    minRange = r05.groundRangeKm;
    maxRange = r05.groundRangeKm;
  }

  // Refine critical escape elevation between critElev and critElev + coarseStepDeg
  let loC = critElev;
  let hiC = Math.min(90, critElev + coarseStepDeg);
  for (let iter = 0; iter < 8; iter++) {
    const mid = 0.5 * (loC + hiC);
    if (traceRayRangeOnly(freqMhz, mid, lut, fineScan, coarseScan).returned) {
      loC = mid;
    } else {
      hiC = mid;
    }
  }
  const refinedCritElev = loC;

  // Fine scan around minElev and up to refinedCritElev to catch narrow caustic trough
  const scanLo = Math.max(0.5, minElev - coarseStepDeg);
  const scanHi = Math.min(refinedCritElev - 0.05, Math.max(minElev + coarseStepDeg, refinedCritElev - 0.05));
  let bestEl = minElev;
  let bestR = minRange;
  const fineRef = 0.45;
  const coarseRef = 4.0;
  for (let el = scanLo; el <= scanHi; el += 0.5) {
    const r = traceRayRangeOnly(freqMhz, el, lut, fineRef, coarseRef);
    if (r.returned && r.groundRangeKm < bestR) {
      bestR = r.groundRangeKm;
      bestEl = el;
    }
  }

  const gr = 0.6180339887498949;
  let a = Math.max(0.5, bestEl - 0.7);
  let b = Math.min(refinedCritElev - 0.02, bestEl + 0.7);
  if (b > a + 0.04) {
    let c = b - gr * (b - a);
    let d = a + gr * (b - a);
    let rc = traceRayRangeOnly(freqMhz, c, lut, fineRef, coarseRef);
    let rd = traceRayRangeOnly(freqMhz, d, lut, fineRef, coarseRef);
    let fc = rc.returned ? rc.groundRangeKm : Infinity;
    let fd = rd.returned ? rd.groundRangeKm : Infinity;
    for (let iter = 0; iter < 7; iter++) {
      if (fc < fd) {
        b = d;
        d = c;
        fd = fc;
        c = b - gr * (b - a);
        rc = traceRayRangeOnly(freqMhz, c, lut, fineRef, coarseRef);
        fc = rc.returned ? rc.groundRangeKm : Infinity;
      } else {
        a = c;
        c = d;
        fc = fd;
        d = a + gr * (b - a);
        rd = traceRayRangeOnly(freqMhz, d, lut, fineRef, coarseRef);
        fd = rd.returned ? rd.groundRangeKm : Infinity;
      }
    }
    const midEl = 0.5 * (a + b);
    const rMid = traceRayRangeOnly(freqMhz, midEl, lut, fineRef, coarseRef);
    if (rMid.returned && rMid.groundRangeKm < bestR) {
      bestR = rMid.groundRangeKm;
      bestEl = midEl;
    }
  }

  // Also populate cache summary for this frequency
  getLutCache(lut).byFreqKey.set(Math.round(freqMhz * 100), {
    hasSkipZone: true,
    skipKm: bestR,
    skipElevDeg: bestEl,
    critElevDeg: refinedCritElev,
    maxSingleHopKm: maxRange,
  });

  return {
    freqMhz,
    foPeakMhz: foPeak,
    hasSkipZone: true,
    skipKm: bestR,
    skipElevDeg: bestEl,
    critElevDeg: refinedCritElev,
    maxSingleHopKm: maxRange,
    curve,
  };
}

/**
 * Find low-ray and high-ray elevation angles that land at targetKm for a given frequency.
 * Uses skipInfo.curve to narrow the initial bracket before fast range-only RK4 bisection.
 */
export function solveTargetElevations(
  freqMhz: number,
  targetKm: number,
  lut: ProfileLUT,
  skipInfo?: SkipDistanceResult,
): TargetElevationSolution {
  const sk = skipInfo ?? skipDistance(freqMhz, lut);
  if (sk.skipKm > targetKm + 1 || sk.maxSingleHopKm < targetKm - 1) {
    return {
      targetKm,
      reachable: false,
      lowRayElevDeg: null,
      highRayElevDeg: null,
      lowRayApogeeKm: null,
      highRayApogeeKm: null,
    };
  }

  const fineStep = 0.45;
  const coarseStep = 4.0;

  // Low ray: lies in [0.5, skipElevDeg] where groundRange decreases monotonically from maxRange to skipKm
  let lowRayElevDeg: number | null = null;
  let lowRayApogeeKm: number | null = null;
  let lo = 0.5;
  let hi = Math.max(1, sk.skipElevDeg);

  // Use precomputed curve samples to tighten [lo, hi] when available
  if (sk.curve.length > 0) {
    for (let i = 0; i < sk.curve.length; i++) {
      const pt = sk.curve[i];
      if (!pt.returned || pt.elevDeg > sk.skipElevDeg) break;
      if (pt.groundRangeKm >= targetKm) {
        if (pt.elevDeg > lo) lo = pt.elevDeg;
      } else {
        if (pt.elevDeg < hi) hi = pt.elevDeg;
        break;
      }
    }
  }

  const rLo = traceRayRangeOnly(freqMhz, lo, lut, fineStep, coarseStep);
  const rHi = traceRayRangeOnly(freqMhz, hi, lut, fineStep, coarseStep);
  if (rLo.returned && rHi.returned && rLo.groundRangeKm >= targetKm && rHi.groundRangeKm <= targetKm) {
    let lastApo = rLo.apogeeKm;
    const iters = hi - lo <= 3 ? 9 : 13;
    for (let i = 0; i < iters; i++) {
      const mid = 0.5 * (lo + hi);
      const rm = traceRayRangeOnly(freqMhz, mid, lut, fineStep, coarseStep);
      lastApo = rm.apogeeKm;
      if (!rm.returned || rm.groundRangeKm < targetKm) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    lowRayElevDeg = 0.5 * (lo + hi);
    lowRayApogeeKm = lastApo;
  }

  // High ray (Pedersen ray): lies in [skipElevDeg, critElevDeg - 0.02] where range increases with elevation
  let highRayElevDeg: number | null = null;
  let highRayApogeeKm: number | null = null;
  if (sk.hasSkipZone && sk.critElevDeg > sk.skipElevDeg + 0.1) {
    let hLo = sk.skipElevDeg;
    let hHi = sk.critElevDeg - 0.02;

    if (sk.curve.length > 0) {
      for (let i = 0; i < sk.curve.length; i++) {
        const pt = sk.curve[i];
        if (!pt.returned || pt.elevDeg < sk.skipElevDeg || pt.elevDeg > hHi) continue;
        if (pt.groundRangeKm <= targetKm) {
          if (pt.elevDeg > hLo) hLo = pt.elevDeg;
        } else {
          if (pt.elevDeg < hHi) hHi = pt.elevDeg;
          break;
        }
      }
    }

    const rhHi = traceRayRangeOnly(freqMhz, hHi, lut, fineStep, coarseStep);
    if (rhHi.returned && rhHi.groundRangeKm >= targetKm) {
      let lastApo = rhHi.apogeeKm;
      const iters = hHi - hLo <= 3 ? 9 : 13;
      for (let i = 0; i < iters; i++) {
        const mid = 0.5 * (hLo + hHi);
        const rm = traceRayRangeOnly(freqMhz, mid, lut, fineStep, coarseStep);
        lastApo = rm.apogeeKm;
        if (!rm.returned || rm.groundRangeKm > targetKm) {
          hHi = mid;
        } else {
          hLo = mid;
        }
      }
      highRayElevDeg = 0.5 * (hLo + hHi);
      highRayApogeeKm = lastApo;
    }
  }

  return {
    targetKm,
    reachable: lowRayElevDeg !== null || highRayElevDeg !== null,
    lowRayElevDeg,
    highRayElevDeg,
    lowRayApogeeKm,
    highRayApogeeKm,
  };
}

const SKIP_TABLE_RATIOS = [
  1.005, 1.06, 1.15, 1.28, 1.44, 1.62, 1.82, 2.05, 2.30, 2.55, 2.82, 3.10, 3.40, 3.70, 4.0,
];

function quickSkipPoint(freqMhz: number, lut: ProfileLUT, maxElevHint: number): SkipTableEntry {
  const foPeak = lut.foPeakMhz;
  const fineScan = 1.2;
  const coarseScan = 8.0;

  let minRange = Infinity;
  let minElev = 0;
  let maxRange = 0;
  let critElev = 0;
  let anyReturned = false;

  const upperElev = Math.min(
    89,
    maxElevHint,
    freqMhz > foPeak * 1.01
      ? Math.ceil(((Math.asin(Math.min(1, foPeak / freqMhz)) * 180) / Math.PI) + 12)
      : 89,
  );

  // Coarse 4° scan up to upperElev
  for (let el = 1; el <= upperElev; el += 4) {
    const res = traceRayRangeOnly(freqMhz, el, lut, fineScan, coarseScan);
    if (res.returned) {
      anyReturned = true;
      critElev = el;
      if (res.groundRangeKm < minRange) {
        minRange = res.groundRangeKm;
        minElev = el;
      }
      if (res.groundRangeKm > maxRange) {
        maxRange = res.groundRangeKm;
      }
    } else if (anyReturned) {
      break;
    }
  }

  if (!anyReturned) {
    const r05 = traceRayRangeOnly(freqMhz, 0.5, lut, fineScan, coarseScan);
    if (!r05.returned) {
      return { freqMhz, skipKm: Infinity, skipElevDeg: 0, maxSingleHopKm: 0 };
    }
    return {
      freqMhz,
      skipKm: r05.groundRangeKm,
      skipElevDeg: 0.5,
      maxSingleHopKm: r05.groundRangeKm,
    };
  }

  // Refine critical elevation quickly (5 bisections => ~0.12°)
  let loC = critElev;
  let hiC = Math.min(90, critElev + 4);
  for (let iter = 0; iter < 5; iter++) {
    const mid = 0.5 * (loC + hiC);
    if (traceRayRangeOnly(freqMhz, mid, lut, fineScan, coarseScan).returned) {
      loC = mid;
    } else {
      hiC = mid;
    }
  }
  const refinedCrit = loC;

  // Local 1° scan around trough (only ~6 rays)
  const scanLo = Math.max(0.5, minElev - 3);
  const scanHi = Math.min(refinedCrit - 0.05, minElev + 3.5);
  let bestEl = minElev;
  let bestR = minRange;
  const fineRef = 0.8;
  const coarseRef = 6.0;
  for (let el = scanLo; el <= scanHi; el += 1.0) {
    const r = traceRayRangeOnly(freqMhz, el, lut, fineRef, coarseRef);
    if (r.returned && r.groundRangeKm < bestR) {
      bestR = r.groundRangeKm;
      bestEl = el;
    }
  }

  // 2-step local refinement around bestEl (0.4° and 0.2°)
  for (const delta of [0.4, 0.2]) {
    const elL = Math.max(0.5, bestEl - delta);
    const elR = Math.min(refinedCrit - 0.03, bestEl + delta);
    const rL = traceRayRangeOnly(freqMhz, elL, lut, fineRef, coarseRef);
    if (rL.returned && rL.groundRangeKm < bestR) {
      bestR = rL.groundRangeKm;
      bestEl = elL;
    }
    const rR = traceRayRangeOnly(freqMhz, elR, lut, fineRef, coarseRef);
    if (rR.returned && rR.groundRangeKm < bestR) {
      bestR = rR.groundRangeKm;
      bestEl = elR;
    }
  }

  return {
    freqMhz,
    skipKm: bestR,
    skipElevDeg: bestEl,
    maxSingleHopKm: maxRange,
  };
}

function getOrBuildSkipTable(lut: ProfileLUT): SkipTableEntry[] {
  const cache = getLutCache(lut);
  if (cache.skipTable) return cache.skipTable;

  const fo = lut.foPeakMhz;
  const table: SkipTableEntry[] = [];
  let maxElevHint = 89;
  for (let i = 0; i < SKIP_TABLE_RATIOS.length; i++) {
    const f = fo * SKIP_TABLE_RATIOS[i];
    const entry = quickSkipPoint(f, lut, maxElevHint);
    table.push(entry);
    if (!Number.isFinite(entry.skipKm)) break;
    // Skip elevation is monotonically non-increasing with frequency; keep +10° safety margin
    maxElevHint = Math.min(89, Math.max(12, Math.ceil(entry.skipElevDeg + 10)));
  }
  cache.skipTable = table;
  return table;
}

/**
 * Ray-traced single-hop MUF for target ground distance dKm on profile LUT.
 * Builds a compact 15-point monotone skip-distance table once per LUT (cached via WeakMap),
 * then inverts d_skip(f) = targetKm smoothly for < 1 ms interactive slider response.
 */
export function mufRayTraced(
  targetKm: number,
  lut: ProfileLUT,
): MufResult {
  const fo = lut.foPeakMhz;
  if (fo <= 0.05) {
    return { mufMhz: 0, fotMhz: 0, elevAtMufDeg: 0, reachable: false };
  }

  const cache = getLutCache(lut);
  const tKey = Math.round(targetKm);
  const cachedMuf = cache.mufByTargetKey.get(tKey);
  if (cachedMuf) return cachedMuf;

  const table = getOrBuildSkipTable(lut);
  const finitePts = table.filter((e) => Number.isFinite(e.skipKm));

  // Check maximum reachable single-hop range
  const maxReach = finitePts.length > 0 ? finitePts[0].maxSingleHopKm : 0;
  if (targetKm > 3800 && maxReach < targetKm) {
    const res: MufResult = { mufMhz: 0, fotMhz: 0, elevAtMufDeg: 0, reachable: false };
    cache.mufByTargetKey.set(tKey, res);
    return res;
  }

  // Prepend virtual (fo, skipKm = 0, elev = 90) anchor so short ranges interpolate cleanly
  const pts: Array<{ d: number; f: number; el: number }> = [
    { d: 0, f: fo, el: 90 },
    ...finitePts.map((e) => ({ d: e.skipKm, f: e.freqMhz, el: e.skipElevDeg })),
  ];

  // Find bracketing segment pts[idx].d <= targetKm <= pts[idx+1].d
  let idx = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pts[i].d <= targetKm) idx = i;
    else break;
  }

  let mufEst: number;
  let elevEst: number;

  if (idx >= pts.length - 1) {
    // Beyond last finite table entry: refine between last finite entry and next escaping entry
    const lastFin = finitePts[finitePts.length - 1];
    const nextEsc = table[finitePts.length];
    let lo = lastFin ? lastFin.freqMhz : fo;
    let hi = nextEsc ? nextEsc.freqMhz : fo * 4.0;
    let bestEl = lastFin ? lastFin.skipElevDeg : 5;
    for (let iter = 0; iter < 5 && hi - lo > 0.08; iter++) {
      const mid = 0.5 * (lo + hi);
      const sk = quickSkipPoint(mid, lut, Math.ceil(bestEl + 8));
      if (Number.isFinite(sk.skipKm) && sk.skipKm <= targetKm + 2 && sk.maxSingleHopKm >= targetKm - 2) {
        lo = mid;
        bestEl = sk.skipElevDeg;
      } else {
        hi = mid;
      }
    }
    mufEst = lo;
    elevEst = bestEl;
  } else {
    const p0 = pts[idx];
    const p1 = pts[idx + 1];
    const span = Math.max(1e-6, p1.d - p0.d);
    const t = Math.min(1, Math.max(0, (targetKm - p0.d) / span));
    const fLin = p0.f + t * (p1.f - p0.f);
    elevEst = p0.el + t * (p1.el - p0.el);

    // 3-point Lagrange quadratic interpolation clamped inside [p0.f, p1.f] for < 0.03 MHz accuracy
    if (pts.length >= 3) {
      const iA = idx > 0 ? idx - 1 : 0;
      const a = pts[iA];
      const b = pts[iA + 1];
      const c = pts[iA + 2];
      const dab = a.d - b.d;
      const dac = a.d - c.d;
      const dbc = b.d - c.d;
      if (Math.abs(dab) > 1 && Math.abs(dac) > 1 && Math.abs(dbc) > 1) {
        const lA = ((targetKm - b.d) * (targetKm - c.d)) / (dab * dac);
        const lB = ((targetKm - a.d) * (targetKm - c.d)) / (-dab * dbc);
        const lC = ((targetKm - a.d) * (targetKm - b.d)) / (dac * dbc);
        const fQuad = a.f * lA + b.f * lB + c.f * lC;
        mufEst = fQuad >= p0.f && fQuad <= p1.f ? fQuad : fLin;
      } else {
        mufEst = fLin;
      }
    } else {
      mufEst = fLin;
    }
  }

  const out: MufResult = {
    mufMhz: mufEst,
    fotMhz: 0.85 * mufEst,
    elevAtMufDeg: elevEst,
    reachable: true,
  };
  cache.mufByTargetKey.set(tKey, out);
  return out;
}

/**
 * Flat-Earth oblique reflection true height (G-07 validation helper):
 * On a flat stratified ionosphere, sin(phi0) = cos(elev), so turning occurs at f_p(h_r) = f * sin(elev).
 */
export function flatEarthObliqueTurningHeightKm(
  freqMhz: number,
  elevDeg: number,
  layers: ChapmanLayerParams[],
  chiDeg = 0,
): number | null {
  const fVertEq = freqMhz * Math.sin((elevDeg * Math.PI) / 180);
  return findReflectionHeightKm(fVertEq, layers, chiDeg);
}
