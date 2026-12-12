/**
 * Log-Periodic Dipole Array (LPDA): Carrel Design Formulas (P0) +
 * Carrel Admittance-Matrix Active-Region Frequency Scanner (P1).
 * Chapter 4 §4.6 (D7, S7, G-11, P9).
 *
 * Uses the canonical `wire/mutual.ts` mutual impedance kernel (Iron Rule #4).
 */

import { C0 } from '../constants.ts';
import {
  cmatAdd,
  cmatInverse,
  cmatMul,
  cmatSet,
  cmatSolveAndDet,
  cmatZeros,
} from '../core/linalg.ts';
import { dipolePattern, gammaFromZ, type ComplexZ } from './dipole.ts';
import { zMutual } from './mutual.ts';

export interface LpdaElementDesign {
  index: number; // 1-based from longest (n=1) to shortest (n=N)
  lengthM: number;
  xFromApexM: number; // distance from virtual apex
  xAlongBoomM: number; // 0 at longest element, positive toward shortest (apex)
  spacingToNextM: number;
}

export interface LpdaDesign {
  tau: number;
  sigma: number;
  fMinMhz: number;
  fMaxMhz: number;
  bandwidthB: number;
  alphaDeg: number;
  bar: number;
  bs: number;
  nFloat: number;
  nElements: number;
  boomLengthM: number;
  elements: LpdaElementDesign[];
}

/**
 * Carrel LPDA geometric design formulas (D7-s1..s5, G-11, P9).
 * Element 1 is longest (L_1 = lambda_max / 2), element N is shortest (apex / feed end).
 */
export function designLpda(params: {
  tau: number;
  sigma: number;
  fMinMhz: number;
  fMaxMhz: number;
  maxElements?: number;
}): LpdaDesign {
  const { tau, sigma, fMinMhz, fMaxMhz, maxElements = 36 } = params;
  const B = Math.max(1.05, fMaxMhz / Math.max(1e-3, fMinMhz));
  const tanAlpha = (1 - tau) / (4 * sigma);
  const alphaRad = Math.atan(tanAlpha);
  const alphaDeg = (alphaRad * 180) / Math.PI;
  const cotAlpha = 1 / Math.max(1e-9, tanAlpha);

  const bar = 1.1 + 7.7 * (1 - tau) * (1 - tau) * cotAlpha;
  const bs = B * bar;
  const nFloat = 1 + Math.log(bs) / Math.log(1 / tau);
  const nElements = Math.max(3, Math.min(maxElements, Math.ceil(nFloat)));

  const lambdaMaxM = C0 / (fMinMhz * 1e6);
  const L1 = 0.5 * lambdaMaxM;
  const xApex1 = L1 / (2 * tanAlpha);

  const elements: LpdaElementDesign[] = [];
  for (let i = 0; i < nElements; i++) {
    const scale = Math.pow(tau, i);
    const lengthM = L1 * scale;
    const xFromApexM = xApex1 * scale;
    const xAlongBoomM = xApex1 - xFromApexM;
    const spacingToNextM = i < nElements - 1 ? 2 * sigma * lengthM : 0;
    elements.push({
      index: i + 1,
      lengthM,
      xFromApexM,
      xAlongBoomM,
      spacingToNextM,
    });
  }

  const boomLengthM = elements[nElements - 1].xAlongBoomM - elements[0].xAlongBoomM;

  return {
    tau,
    sigma,
    fMinMhz,
    fMaxMhz,
    bandwidthB: B,
    alphaDeg,
    bar,
    bs,
    nFloat,
    nElements,
    boomLengthM,
    elements,
  };
}

export interface LpdaActiveRegionResult {
  freqMhz: number;
  lambdaM: number;
  elements: Array<{
    index: number;
    lengthM: number;
    lLambda: number;
    xAlongBoomM: number;
    xLambda: number;
    iMag: number;
    iNorm: number; // |I_n| / max |I|
    iPhaseDeg: number;
  }>;
  activeElementIndex: number; // 1-based index of element with largest |I_n|
  activeCenterLLambda: number; // L / lambda of peak-current element
  zin: ComplexZ;
  vswr: number;
  z0Feed: number;
  hPlanePattern: Array<{ angleDeg: number; mag: number }>; // 0 deg = +x (toward short/apex end)
  mainBeamAngleDeg: number; // should be near 0 deg (pointing toward short elements)
  fbDb: number;
}

/**
 * Carrel Admittance-Matrix Solver for LPDA Active-Region Scanning (Spec §8 S7 P1).
 *   Y_A = Z_A^{-1}  (from canonical wire/mutual.ts)
 *   Y_F = crisscrossed transmission-line feeder admittance matrix (with rear shorted stub)
 *   (Y_A + Y_F) * V = I_s  (fed at shortest element n = N-1)
 *   I_A = Y_A * V
 */
export function solveLpdaCarrel(params: {
  design: LpdaDesign;
  freqMhz: number;
  z0Feed?: number;
  radiusToLenRatio?: number; // a_n / L_n, typical 0.004
  includeShortStub?: boolean;
}): LpdaActiveRegionResult {
  const {
    design,
    freqMhz,
    z0Feed = 75,
    radiusToLenRatio = 0.002,
    includeShortStub = true,
  } = params;

  const n = design.elements.length;
  const lambdaM = C0 / (freqMhz * 1e6);
  const k = 2 * Math.PI;

  // Convert element lengths & boom positions to wavelengths at freqMhz
  const lLam = design.elements.map((e) => e.lengthM / lambdaM);
  const xLam = design.elements.map((e) => e.xAlongBoomM / lambdaM);

  // Build element mutual impedance matrix Z_A using canonical wire/mutual.ts
  const zA = cmatZeros(n, n);
  for (let i = 0; i < n; i++) {
    const aLam = Math.max(1e-4, Math.min(0.01, lLam[i] * radiusToLenRatio));
    // Guard against exact integer wavelength singularities in sinusoidal model
    const safeLi =
      Math.abs(lLam[i] - Math.max(1, Math.round(lLam[i]))) < 0.025
        ? lLam[i] + 0.028
        : lLam[i];
    const zii = zMutual(safeLi, safeLi, aLam);
    cmatSet(zA, i, i, zii.re, zii.im);
    for (let j = i + 1; j < n; j++) {
      const safeLj =
        Math.abs(lLam[j] - Math.max(1, Math.round(lLam[j]))) < 0.025
          ? lLam[j] + 0.028
          : lLam[j];
      const d = Math.max(aLam, Math.abs(xLam[i] - xLam[j]));
      const zij = zMutual(safeLi, safeLj, d);
      cmatSet(zA, i, j, zij.re, zij.im);
      cmatSet(zA, j, i, zij.re, zij.im);
    }
  }

  const yA = cmatInverse(zA);

  // Build feeder admittance matrix Y_F (crisscrossed 180-deg phase reversal between adjacent elements)
  // For a lossless TL of impedance Z0f and electrical length beta*d between nodes i and i+1
  // with crisscross (polarity flip):
  //   Y_ii += -j * Y0 * cot(beta*d),   Y_{i+1,i+1} += -j * Y0 * cot(beta*d)
  //   Y_{i,i+1} += -j * Y0 * csc(beta*d), Y_{i+1,i} += -j * Y0 * csc(beta*d)
  // (Notice: non-crossed has +j*Y0*csc, crossed has -j*Y0*csc!)
  const y0 = 1 / z0Feed;
  const yF = cmatZeros(n, n);
  const addYF = (r: number, c: number, re: number, im: number) => {
    const idx = 2 * (r * n + c);
    yF.data[idx] += re;
    yF.data[idx + 1] += im;
  };

  for (let i = 0; i < n - 1; i++) {
    const dLam = Math.abs(xLam[i + 1] - xLam[i]);
    let bd = k * dLam;
    // Small lossy damping guard near bd = m*pi so cot/csc never overflows
    const sinBd = Math.sin(bd);
    if (Math.abs(sinBd) < 1e-4) {
      bd += 1e-3;
    }
    const cotBd = Math.cos(bd) / Math.sin(bd);
    const cscBd = 1 / Math.sin(bd);

    addYF(i, i, 0, -y0 * cotBd);
    addYF(i + 1, i + 1, 0, -y0 * cotBd);
    addYF(i, i + 1, 0, -y0 * cscBd);
    addYF(i + 1, i, 0, -y0 * cscBd);
  }

  // Optional shorted terminating stub behind longest element (index 0), length = L_1 / 4 = lambda_max / 8
  if (includeShortStub) {
    const stubLam = (0.25 * design.elements[0].lengthM) / lambdaM;
    const bs = k * stubLam;
    const sinBs = Math.sin(bs);
    if (Math.abs(sinBs) > 1e-4) {
      addYF(0, 0, 0, -y0 * (Math.cos(bs) / sinBs));
    }
  }

  // Solve (Y_A + Y_F) * V = I_s, fed at shortest element (index n - 1)
  const yTot = cmatAdd(yA, yF, 1);
  const iSource = cmatZeros(n, 1);
  cmatSet(iSource, n - 1, 0, 1, 0);

  const { x: vVec } = cmatSolveAndDet(yTot, iSource);
  const iAnt = cmatMul(yA, vVec);

  // Input impedance at feed port (index n - 1): Z_in = V_{n-1} / I_s_{n-1} = V_{n-1}
  const zin: ComplexZ = {
    re: vVec.data[2 * (n - 1)],
    im: vVec.data[2 * (n - 1) + 1],
  };
  const vswr = gammaFromZ(zin.re, zin.im, z0Feed).vswr;

  // Element currents (account for alternating physical polarity when computing far-field!
  // Wait: in Carrel's convention, Y_F already flipped the sign of V_n at every second node,
  // so I_A = Y_A * V is ALREADY in the physical +z dipole reference frame!)
  let maxI = 0;
  let activeIdx = 0;
  const rawEl = design.elements.map((el, i) => {
    const re = iAnt.data[2 * i];
    const im = iAnt.data[2 * i + 1];
    const mag = Math.hypot(re, im);
    if (mag > maxI) {
      maxI = mag;
      activeIdx = i;
    }
    return {
      index: el.index,
      lengthM: el.lengthM,
      lLambda: lLam[i],
      xAlongBoomM: el.xAlongBoomM,
      xLambda: xLam[i],
      iRe: re,
      iIm: im,
      iMag: mag,
      iPhaseDeg: (Math.atan2(im, re) * 180) / Math.PI,
    };
  });

  const safeMaxI = Math.max(1e-12, maxI);
  const elements = rawEl.map((e) => ({
    index: e.index,
    lengthM: e.lengthM,
    lLambda: e.lLambda,
    xAlongBoomM: e.xAlongBoomM,
    xLambda: e.xLambda,
    iMag: e.iMag,
    iNorm: e.iMag / safeMaxI,
    iPhaseDeg: e.iPhaseDeg,
  }));

  // Compute H-plane (xy, theta = pi/2) far-field pattern: 0 deg = +x (toward shortest element / apex)
  const rawPat: Array<{ angleDeg: number; mag: number }> = [];
  let maxPat = 0;
  let peakAngleDeg = 0;

  for (let deg = -180; deg <= 180; deg += 2) {
    const phi = (deg * Math.PI) / 180;
    const cPhi = Math.cos(phi);
    let sRe = 0;
    let sIm = 0;
    for (let i = 0; i < n; i++) {
      const li = rawEl[i].lLambda;
      const sinKl = Math.sin(Math.PI * li);
      if (Math.abs(sinKl) < 1e-3) continue;
      // At theta = pi/2, dipolePattern(li, pi/2) = 1 - cos(pi * li)
      const f = dipolePattern(li, 0.5 * Math.PI) / sinKl;
      const phase = k * rawEl[i].xLambda * cPhi;
      const c = Math.cos(phase);
      const s = Math.sin(phase);
      sRe += f * (rawEl[i].iRe * c - rawEl[i].iIm * s);
      sIm += f * (rawEl[i].iRe * s + rawEl[i].iIm * c);
    }
    const mag = Math.hypot(sRe, sIm);
    if (mag > maxPat) {
      maxPat = mag;
      peakAngleDeg = deg;
    }
    rawPat.push({ angleDeg: deg, mag });
  }

  const normPat = Math.max(1e-12, maxPat);
  const hPlanePattern = rawPat.map((p) => ({
    angleDeg: p.angleDeg,
    mag: p.mag / normPat,
  }));

  const fwd = rawPat.find((p) => p.angleDeg === 0)?.mag ?? normPat;
  const back = rawPat.find((p) => p.angleDeg === 180)?.mag ?? 1e-12;
  const fbDb = 20 * Math.log10(Math.max(1e-12, fwd) / Math.max(1e-12, back));

  return {
    freqMhz,
    lambdaM,
    elements,
    activeElementIndex: activeIdx + 1,
    activeCenterLLambda: rawEl[activeIdx].lLambda,
    zin,
    vswr,
    z0Feed,
    hPlanePattern,
    mainBeamAngleDeg: peakAngleDeg,
    fbDb,
  };
}
