/**
 * Yagi-Uda Parasitic Array Solver (Induced-EMF Mutual Impedance Matrix [Z][I] = [V]).
 * Chapter 4 §4.4 (D5, S5, G-08, G-09, G-13, P6).
 *
 * Scientific convention:
 * - Elements are oriented along the z-axis, positioned along the x-axis.
 * - Forward / main beam direction is +x (theta = pi/2, phi = 0).
 * - Reflectors at x < 0, directors at x > 0.
 * - E-plane is xz (phi = 0 / pi); H-plane is xy (theta = pi/2).
 */

import { ETA0 } from '../constants.ts';
import { cmatSolveAndDet, cmatZeros, cmatSet } from '../core/linalg.ts';
import { dipolePattern, gammaFromZ, type ComplexZ } from './dipole.ts';
import { zMutual } from './mutual.ts';

export interface YagiElement {
  L: number; // total length in wavelengths
  x: number; // x-coordinate along boom in wavelengths
  driven?: boolean;
  label?: string;
}

export interface YagiElementCurrent {
  index: number;
  L: number;
  x: number;
  driven: boolean;
  role: 'driven' | 'reflector' | 'director';
  iRe: number;
  iIm: number;
  iMag: number;
  iRelMag: number; // |I_n / I_driven|
  iRelPhaseDeg: number; // angle(I_n / I_driven) in (-180, 180]
}

export interface YagiResult {
  elements: YagiElementCurrent[];
  drivenIndex: number;
  aLambda: number;
  zin: ComplexZ; // terminal impedance (times 4 if foldedDriven)
  zinRaw: ComplexZ; // plain driven-element impedance before folded factor
  vswr: number;
  s11Db: number;
  z0: number;
  foldedDriven: boolean;
  directivity: number;
  directivityDbi: number;
  dForwardDbi: number;
  fbDb: number; // 20*log10(|E(+x)| / |E(-x)|)
  fbWorst30Db: number; // worst-case F/B inside rear +-30 deg cone
  hpbwEDeg: number;
  hpbwHDeg: number;
  boomLambda: number;
  pInW: number; // 0.5 * Re(V_d * conj(I_d)) for V_d = 1 V
  pRadW: number; // far-field integral radiated power
  powerBalanceErrPct: number; // |pIn - pRad| / pIn * 100 (P6)
  ePlane: Array<{ angleDeg: number; mag: number; db: number }>; // angle from +x in xz plane (-180..180)
  hPlane: Array<{ angleDeg: number; mag: number; db: number }>; // phi in xy plane (-180..180)
  forwardPeakThetaDeg: number;
  forwardPeakPhiDeg: number;
  modelValid: boolean;
}

const TWO_PI = 2 * Math.PI;

// Precomputed 24-pt Gauss-Legendre nodes/weights on [0, 1] for fast 3D power integral
function makeGL01(n: number): { x: Float64Array; w: Float64Array } {
  const x = new Float64Array(n);
  const w = new Float64Array(n);
  const m = Math.floor((n + 1) / 2);
  for (let i = 0; i < m; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let pp = 1;
    for (let iter = 0; iter < 30; iter++) {
      let p1 = 1;
      let p2 = 0;
      for (let j = 1; j <= n; j++) {
        const p3 = p2;
        p2 = p1;
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      const z1 = z;
      z = z1 - p1 / pp;
      if (Math.abs(z - z1) < 1e-15) break;
    }
    const wi = 2 / ((1 - z * z) * pp * pp);
    x[i] = 0.5 * (1 - z);
    x[n - 1 - i] = 0.5 * (1 + z);
    w[i] = 0.5 * wi;
    w[n - 1 - i] = 0.5 * wi;
  }
  return { x, w };
}

const GL_THETA = makeGL01(24);
const GL_PHI = makeGL01(32);

function evalArrayFieldMagSq(
  theta: number,
  phi: number,
  n: number,
  xArr: Float64Array,
  lArr: Float64Array,
  invSinKl: Float64Array,
  iRe: Float64Array,
  iIm: Float64Array,
): number {
  const st = Math.sin(theta);
  if (Math.abs(st) < 1e-9) return 0;
  const ct = Math.cos(theta);
  const cp = Math.cos(phi);
  const kProj = TWO_PI * st * cp;

  let sumRe = 0;
  let sumIm = 0;
  for (let i = 0; i < n; i++) {
    const kl = Math.PI * lArr[i];
    const f = ((Math.cos(kl * ct) - Math.cos(kl)) / st) * invSinKl[i];
    const phase = kProj * xArr[i];
    const c = Math.cos(phase);
    const s = Math.sin(phase);
    // (iRe + j iIm) * (c + j s) * f
    sumRe += f * (iRe[i] * c - iIm[i] * s);
    sumIm += f * (iRe[i] * s + iIm[i] * c);
  }
  return sumRe * sumRe + sumIm * sumIm;
}

export function evalYagiField(
  elements: Array<{ L: number; x: number; iRe: number; iIm: number }>,
  thetaRad: number,
  phiRad: number,
): ComplexZ {
  const st = Math.sin(thetaRad);
  if (Math.abs(st) < 1e-9) return { re: 0, im: 0 };
  const kProj = TWO_PI * st * Math.cos(phiRad);
  let sumRe = 0;
  let sumIm = 0;
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const sinKl = Math.sin(Math.PI * el.L);
    if (Math.abs(sinKl) < 1e-12) continue;
    const f = dipolePattern(el.L, thetaRad) / sinKl;
    const ph = kProj * el.x;
    const c = Math.cos(ph);
    const s = Math.sin(ph);
    sumRe += f * (el.iRe * c - el.iIm * s);
    sumIm += f * (el.iRe * s + el.iIm * c);
  }
  return { re: sumRe, im: sumIm };
}

function computePlaneHpbw(samples: Array<{ angleDeg: number; mag: number }>): number {
  let maxVal = 0;
  let peakIdx = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].mag > maxVal) {
      maxVal = samples[i].mag;
      peakIdx = i;
    }
  }
  if (maxVal < 1e-12) return 360;
  const half = maxVal * Math.SQRT1_2;
  const n = samples.length;
  const step = 360 / n;

  let leftSteps = 0;
  for (let k = 1; k < n; k++) {
    const idx = (peakIdx - k + n) % n;
    const prevIdx = (peakIdx - k + 1 + n) % n;
    if (samples[idx].mag <= half) {
      const denom = samples[prevIdx].mag - samples[idx].mag;
      const frac = denom > 1e-12 ? (samples[prevIdx].mag - half) / denom : 0;
      leftSteps = k - 1 + frac;
      break;
    }
  }

  let rightSteps = 0;
  for (let k = 1; k < n; k++) {
    const idx = (peakIdx + k) % n;
    const prevIdx = (peakIdx + k - 1 + n) % n;
    if (samples[idx].mag <= half) {
      const denom = samples[prevIdx].mag - samples[idx].mag;
      const frac = denom > 1e-12 ? (samples[prevIdx].mag - half) / denom : 0;
      rightSteps = k - 1 + frac;
      break;
    }
  }

  return (leftSteps + rightSteps) * step;
}

/**
 * Solve an N-element Yagi-Uda array via [Z][I] = [V].
 */
export function solveYagi(
  elementsIn: YagiElement[],
  options?: {
    aLambda?: number;
    foldedDriven?: boolean;
    z0?: number;
  },
): YagiResult {
  const aLambda = options?.aLambda ?? 0.003;
  const foldedDriven = options?.foldedDriven ?? false;
  const z0 = options?.z0 ?? 50;

  const n = elementsIn.length;
  let drivenIndex = elementsIn.findIndex((e) => e.driven);
  if (drivenIndex < 0) drivenIndex = 0;

  // Build symmetric complex impedance matrix Z
  const zMat = cmatZeros(n, n);
  let modelValid = aLambda <= 0.01 + 1e-12;
  for (let i = 0; i < n; i++) {
    const nearestInt = Math.max(1, Math.round(elementsIn[i].L));
    if (Math.abs(elementsIn[i].L - nearestInt) < 0.08 - 1e-9) {
      modelValid = false;
    }
    const zii = zMutual(elementsIn[i].L, elementsIn[i].L, aLambda);
    cmatSet(zMat, i, i, zii.re, zii.im);
    for (let j = i + 1; j < n; j++) {
      const d = Math.max(aLambda, Math.abs(elementsIn[i].x - elementsIn[j].x));
      const zij = zMutual(elementsIn[i].L, elementsIn[j].L, d);
      cmatSet(zMat, i, j, zij.re, zij.im);
      cmatSet(zMat, j, i, zij.re, zij.im);
    }
  }

  // Voltage excitation V: 1 V on driven element, 0 V on parasitics
  const vVec = cmatZeros(n, 1);
  cmatSet(vVec, drivenIndex, 0, 1, 0);

  const { x: iVec } = cmatSolveAndDet(zMat, vVec);

  const xArr = new Float64Array(n);
  const lArr = new Float64Array(n);
  const invSinKl = new Float64Array(n);
  const iRe = new Float64Array(n);
  const iIm = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    xArr[i] = elementsIn[i].x;
    lArr[i] = elementsIn[i].L;
    const skl = Math.sin(Math.PI * elementsIn[i].L);
    invSinKl[i] = Math.abs(skl) > 1e-12 ? 1 / skl : 0;
    iRe[i] = iVec.data[2 * i];
    iIm[i] = iVec.data[2 * i + 1];
  }

  const idRe = iRe[drivenIndex];
  const idIm = iIm[drivenIndex];
  const idMag2 = idRe * idRe + idIm * idIm;

  // Input impedance Z_in = V_d / I_d = 1 / I_d
  const zinRaw: ComplexZ =
    idMag2 > 1e-24
      ? { re: idRe / idMag2, im: -idIm / idMag2 }
      : { re: Infinity, im: Infinity };
  const zin: ComplexZ = foldedDriven
    ? { re: 4 * zinRaw.re, im: 4 * zinRaw.im }
    : { ...zinRaw };

  const match = gammaFromZ(zin.re, zin.im, z0);

  // Relative element currents
  const xDriven = elementsIn[drivenIndex].x;
  const elements: YagiElementCurrent[] = elementsIn.map((el, i) => {
    const mag = Math.hypot(iRe[i], iIm[i]);
    // ratio = I_i / I_d
    const rRe = idMag2 > 1e-24 ? (iRe[i] * idRe + iIm[i] * idIm) / idMag2 : 0;
    const rIm = idMag2 > 1e-24 ? (iIm[i] * idRe - iRe[i] * idIm) / idMag2 : 0;
    const relMag = Math.hypot(rRe, rIm);
    const relPhaseDeg = (Math.atan2(rIm, rRe) * 180) / Math.PI;
    const role: 'driven' | 'reflector' | 'director' =
      i === drivenIndex ? 'driven' : el.x < xDriven ? 'reflector' : 'director';
    return {
      index: i,
      L: el.L,
      x: el.x,
      driven: i === drivenIndex,
      role,
      iRe: iRe[i],
      iIm: iIm[i],
      iMag: mag,
      iRelMag: relMag,
      iRelPhaseDeg: relPhaseDeg,
    };
  });

  // 2D Gauss-Legendre spherical integral for exact radiated power P_rad
  // Symmetry: |E(pi - theta, phi)|^2 = |E(theta, phi)|^2 and |E(theta, -phi)|^2 = |E(theta, phi)|^2
  // => integral over full sphere = 4 * int_{theta=0}^{pi/2} int_{phi=0}^{pi} |E|^2 sin(theta) dphi dtheta
  const pref = ETA0 / (8 * Math.PI * Math.PI);
  let integralSum = 0;
  let maxE2 = 0;
  let peakTheta = 0.5 * Math.PI;
  let peakPhi = 0;

  for (let it = 0; it < GL_THETA.x.length; it++) {
    const theta = 0.5 * Math.PI * GL_THETA.x[it];
    const wt = 0.5 * Math.PI * GL_THETA.w[it] * Math.sin(theta);
    for (let ip = 0; ip < GL_PHI.x.length; ip++) {
      const phi = Math.PI * GL_PHI.x[ip];
      const wp = Math.PI * GL_PHI.w[ip];
      const e2 = evalArrayFieldMagSq(theta, phi, n, xArr, lArr, invSinKl, iRe, iIm);
      integralSum += wt * wp * e2;
      if (e2 > maxE2) {
        maxE2 = e2;
        peakTheta = theta;
        peakPhi = phi;
      }
    }
  }
  const pRadW = 4 * pref * integralSum;

  // Sample E-plane (xz) and H-plane (xy) at 1-degree resolution (360 pts) and refine maxE2
  const eRaw: Array<{ angleDeg: number; mag: number }> = [];
  const hRaw: Array<{ angleDeg: number; mag: number }> = [];

  for (let deg = 0; deg < 360; deg++) {
    // E-plane angle measured from +x axis in xz plane:
    // +x is alpha=0 (theta=pi/2, phi=0); +z is alpha=90 (theta=0); -x is alpha=180 (theta=pi/2, phi=pi)
    const alphaRad = (deg * Math.PI) / 180;
    const xDir = Math.cos(alphaRad);
    const zDir = Math.sin(alphaRad);
    const thetaE = Math.acos(Math.max(-1, Math.min(1, zDir)));
    const phiE = xDir >= 0 ? 0 : Math.PI;
    const e2E = evalArrayFieldMagSq(thetaE, phiE, n, xArr, lArr, invSinKl, iRe, iIm);
    if (e2E > maxE2) {
      maxE2 = e2E;
      peakTheta = thetaE;
      peakPhi = phiE;
    }
    eRaw.push({ angleDeg: deg > 180 ? deg - 360 : deg, mag: Math.sqrt(e2E) });

    // H-plane: theta = pi/2, phi = deg
    const phiH = (deg * Math.PI) / 180;
    const e2H = evalArrayFieldMagSq(0.5 * Math.PI, phiH, n, xArr, lArr, invSinKl, iRe, iIm);
    if (e2H > maxE2) {
      maxE2 = e2H;
      peakTheta = 0.5 * Math.PI;
      peakPhi = phiH;
    }
    hRaw.push({ angleDeg: deg > 180 ? deg - 360 : deg, mag: Math.sqrt(e2H) });
  }

  const maxE = Math.sqrt(Math.max(1e-24, maxE2));
  const ePlane = eRaw.map((p) => ({
    angleDeg: p.angleDeg,
    mag: p.mag / maxE,
    db: p.mag > 1e-12 ? Math.max(-40, 20 * Math.log10(p.mag / maxE)) : -40,
  }));
  const hPlane = hRaw.map((p) => ({
    angleDeg: p.angleDeg,
    mag: p.mag / maxE,
    db: p.mag > 1e-12 ? Math.max(-40, 20 * Math.log10(p.mag / maxE)) : -40,
  }));

  const uMax = pref * maxE2;
  const directivity = pRadW > 1e-24 ? (4 * Math.PI * uMax) / pRadW : 1;
  const directivityDbi = 10 * Math.log10(Math.max(1e-12, directivity));

  const e2Fwd = evalArrayFieldMagSq(0.5 * Math.PI, 0, n, xArr, lArr, invSinKl, iRe, iIm);
  const e2Back = evalArrayFieldMagSq(0.5 * Math.PI, Math.PI, n, xArr, lArr, invSinKl, iRe, iIm);
  const dForward = pRadW > 1e-24 ? (4 * Math.PI * pref * e2Fwd) / pRadW : 1;
  const dForwardDbi = 10 * Math.log10(Math.max(1e-12, dForward));
  const fbDb = e2Back > 1e-24 ? 10 * Math.log10(Math.max(1e-24, e2Fwd) / e2Back) : 60;

  // Worst-case F/B inside rear +-30 deg cone (phi in [150, 210])
  let maxBack30 = e2Back;
  for (let deg = 150; deg <= 210; deg++) {
    const e2 = evalArrayFieldMagSq(0.5 * Math.PI, (deg * Math.PI) / 180, n, xArr, lArr, invSinKl, iRe, iIm);
    if (e2 > maxBack30) maxBack30 = e2;
  }
  const fbWorst30Db = maxBack30 > 1e-24 ? 10 * Math.log10(Math.max(1e-24, e2Fwd) / maxBack30) : 60;

  const hpbwEDeg = computePlaneHpbw(eRaw);
  const hpbwHDeg = computePlaneHpbw(hRaw);

  let minX = Infinity;
  let maxX = -Infinity;
  for (const el of elementsIn) {
    if (el.x < minX) minX = el.x;
    if (el.x > maxX) maxX = el.x;
  }
  const boomLambda = n > 1 ? maxX - minX : 0;

  // Power balance check (P6): P_in = 0.5 * Re(V_d * conj(I_d)) = 0.5 * idRe (since V_d = 1 + j0)
  const pInW = 0.5 * idRe;
  const powerBalanceErrPct = pInW > 1e-18 ? (Math.abs(pInW - pRadW) / pInW) * 100 : 0;

  return {
    elements,
    drivenIndex,
    aLambda,
    zin,
    zinRaw,
    vswr: match.vswr,
    s11Db: match.s11Db,
    z0,
    foldedDriven,
    directivity,
    directivityDbi,
    dForwardDbi,
    fbDb,
    fbWorst30Db,
    hpbwEDeg,
    hpbwHDeg,
    boomLambda,
    pInW,
    pRadW,
    powerBalanceErrPct,
    ePlane,
    hPlane,
    forwardPeakThetaDeg: (peakTheta * 180) / Math.PI,
    forwardPeakPhiDeg: (peakPhi * 180) / Math.PI,
    modelValid,
  };
}

/**
 * Official Chapter 4 Yagi-Uda Golden Presets (G-08, G-09).
 */
export const YAGI_PRESETS: Record<
  'single' | 'with_reflector' | 'with_director' | 'yagi3' | 'yagi6' | 'gate_g3',
  { name: string; desc: string; aLambda: number; elements: YagiElement[] }
> = {
  single: {
    name: '单振子 (0.47λ)',
    desc: '孤立有源振子基准，全向圆环面方向图',
    aLambda: 0.003,
    elements: [{ L: 0.47, x: 0, driven: true, label: '有源' }],
  },
  with_reflector: {
    name: '＋反射器',
    desc: '后方 −0.25λ 放一根更长的杆 (0.50λ)',
    aLambda: 0.003,
    elements: [
      { L: 0.5, x: -0.25, label: '反射器' },
      { L: 0.47, x: 0, driven: true, label: '有源' },
    ],
  },
  with_director: {
    name: '＋引向器',
    desc: '前方 +0.25λ 放一根更短的杆 (0.44λ)',
    aLambda: 0.003,
    elements: [
      { L: 0.47, x: 0, driven: true, label: '有源' },
      { L: 0.44, x: 0.25, label: '引向器' },
    ],
  },
  yagi3: {
    name: '三单元八木',
    desc: '反射器 + 有源 + 引向器经典组合',
    aLambda: 0.003,
    elements: [
      { L: 0.5, x: -0.25, label: '反射器' },
      { L: 0.47, x: 0, driven: true, label: '有源' },
      { L: 0.44, x: 0.25, label: '引向器' },
    ],
  },
  yagi6: {
    name: '六单元八木 (臂长 1.4λ)',
    desc: '1 反射器 + 1 有源 + 4 引向器',
    aLambda: 0.003,
    elements: [
      { L: 0.5, x: -0.25, label: '反射器' },
      { L: 0.47, x: 0, driven: true, label: '有源' },
      { L: 0.43, x: 0.25, label: '引向 1' },
      { L: 0.43, x: 0.55, label: '引向 2' },
      { L: 0.43, x: 0.85, label: '引向 3' },
      { L: 0.43, x: 1.15, label: '引向 4' },
    ],
  },
  gate_g3: {
    name: '交互预测 G3：调节寄生单元作为反射器',
    desc: '有源 0.47λ @ 0，寄生杆 @ −0.20λ，调长度令 F/B ≥ 8 dB',
    aLambda: 0.003,
    elements: [
      { L: 0.44, x: -0.2, label: '寄生杆' },
      { L: 0.47, x: 0, driven: true, label: '有源' },
    ],
  },
};
