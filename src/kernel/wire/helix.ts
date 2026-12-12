/**
 * Helical Antenna (Normal Mode & Axial Mode with Hansen-Woodyard Phase Velocity) +
 * One-Wavelength Circular Loop numerical directivity.
 * Chapter 4 §4.5 (D6, S6, G-10, P8).
 */

import { integrateGL } from '../core/special.ts';

export type HelixMode = 'normal' | 'transition' | 'axial' | 'conical';
export type HelixSense = 'RHCP' | 'LHCP';

export interface HelixGeometry {
  cLambda: number;
  diameterLambda: number;
  alphaDeg: number;
  sLambda: number; // turn spacing S = C * tan(alpha)
  l0Lambda: number; // single turn wire length sqrt(C^2 + S^2)
  turns: number;
  axialLenLambda: number; // N * S
  totalWireLenLambda: number; // N * L0
}

export function helixGeometry(cLambda: number, alphaDeg: number, turns: number): HelixGeometry {
  const alphaRad = (alphaDeg * Math.PI) / 180;
  const sLambda = cLambda * Math.tan(alphaRad);
  const l0Lambda = Math.hypot(cLambda, sLambda);
  return {
    cLambda,
    diameterLambda: cLambda / Math.PI,
    alphaDeg,
    sLambda,
    l0Lambda,
    turns,
    axialLenLambda: turns * sLambda,
    totalWireLenLambda: turns * l0Lambda,
  };
}

export function helixMode(cLambda: number): HelixMode {
  if (cLambda < 0.5) return 'normal';
  if (cLambda < 0.75) return 'transition';
  if (cLambda <= 1.33) return 'axial';
  return 'conical';
}

/**
 * Hansen-Woodyard enhanced end-fire relative phase velocity p = v / c (D6-s5, P8):
 *   psi(theta = 0) = k*S - k*L0/p = -(2*pi + pi/N)
 *   => p = (L0/lambda) / (S/lambda + (2*N + 1) / (2*N))
 */
export function phaseVelocityHW(cLambda: number, alphaDeg: number, turns: number): number {
  const g = helixGeometry(cLambda, alphaDeg, turns);
  return g.l0Lambda / (g.sLambda + (2 * turns + 1) / (2 * turns));
}

/**
 * Axial-mode array-factor phase difference psi(theta) = k*S*cos(theta) - k*L0/p (D6-s4).
 */
export function helixPsi(thetaRad: number, cLambda: number, alphaDeg: number, turns: number): number {
  const g = helixGeometry(cLambda, alphaDeg, turns);
  const p = phaseVelocityHW(cLambda, alphaDeg, turns);
  return 2 * Math.PI * (g.sLambda * Math.cos(thetaRad) - g.l0Lambda / p);
}

/**
 * Axial-mode normalized pattern F(theta) (D6-s6):
 *   F(theta) = sin(pi / (2N)) * cos(theta) * sin(N*psi/2) / sin(psi/2)
 * Evaluated over forward hemisphere theta in [0, pi/2] (ground plane behind z < 0).
 */
export function helixAxialPattern(
  thetaRad: number,
  cLambda: number,
  alphaDeg: number,
  turns: number,
): number {
  const psi = helixPsi(Math.abs(thetaRad), cLambda, alphaDeg, turns);
  const halfPsi = 0.5 * psi;
  const sinHalf = Math.sin(halfPsi);
  const af = Math.abs(sinHalf) < 1e-12 ? turns : Math.sin(turns * halfPsi) / sinHalf;
  return Math.abs(Math.sin(Math.PI / (2 * turns)) * Math.cos(thetaRad) * af);
}

export interface HelixKrausMetrics {
  hpbwDeg: number;
  fnbwDeg: number;
  directivityLinear: number;
  directivityDbi: number;
  arLinear: number;
  arDb: number;
  rinOhm: number;
}

export function helixKraus(cLambda: number, alphaDeg: number, turns: number): HelixKrausMetrics {
  const g = helixGeometry(cLambda, alphaDeg, turns);
  const denom = Math.max(1e-6, cLambda * Math.sqrt(turns * g.sLambda));
  const hpbwDeg = 52 / denom;
  const fnbwDeg = 115 / denom;
  const directivityLinear = 15 * turns * cLambda * cLambda * g.sLambda;
  const directivityDbi = 10 * Math.log10(Math.max(1e-12, directivityLinear));
  const arLinear = (2 * turns + 1) / (2 * turns);
  const arDb = 20 * Math.log10(arLinear);
  const rinOhm = 140 * cLambda;
  return {
    hpbwDeg,
    fnbwDeg,
    directivityLinear,
    directivityDbi,
    arLinear,
    arDb,
    rinOhm,
  };
}

export interface HelixAnalysis {
  geometry: HelixGeometry;
  mode: HelixMode;
  sense: HelixSense;
  p: number;
  hpbwModelDeg: number;
  fnbwModelDeg: number;
  sllModelDb: number | null;
  directivityModelLinear: number;
  directivityModelDbi: number;
  kraus: HelixKrausMetrics;
  arLinear: number;
  arDb: number;
  normalModeArLinear: number;
  normalModeCircularC: number; // C = sqrt(2*S*lambda)
  rinEstOhm: number;
  patternCut: Array<{ thetaDeg: number; mag: number; db: number }>; // -180..180 deg around z-axis
}

function refineCrossing(
  fn: (t: number) => number,
  target: number,
  aIn: number,
  bIn: number,
): number {
  let a = aIn;
  let b = bIn;
  const fa = fn(a) - target;
  for (let i = 0; i < 50; i++) {
    const mid = 0.5 * (a + b);
    const fm = fn(mid) - target;
    if ((fa >= 0 && fm >= 0) || (fa <= 0 && fm <= 0)) a = mid;
    else b = mid;
  }
  return 0.5 * (a + b);
}

/**
 * Full helical antenna analysis supporting normal mode and axial mode (G-10, P8).
 */
export function analyzeHelix(params: {
  cLambda: number;
  alphaDeg: number;
  turns: number;
  sense?: HelixSense;
}): HelixAnalysis {
  const { cLambda, alphaDeg, turns, sense = 'RHCP' } = params;
  const geometry = helixGeometry(cLambda, alphaDeg, turns);
  const mode = helixMode(cLambda);
  const p = phaseVelocityHW(cLambda, alphaDeg, turns);
  const kraus = helixKraus(cLambda, alphaDeg, turns);

  // Normal mode AR = 2*S / C^2 (take >= 1)
  const rawNormalAr = (2 * geometry.sLambda) / Math.max(1e-9, cLambda * cLambda);
  const normalModeArLinear = rawNormalAr >= 1 ? rawNormalAr : 1 / Math.max(1e-9, rawNormalAr);
  const normalModeCircularC = Math.sqrt(2 * geometry.sLambda);

  // Axial mode model D6-s6 integrated over full sphere [0, pi]:
  // D = 2 * F_max^2 / int_0^pi F(theta)^2 sin(theta) dtheta (matches G-10 to < 0.005 dB)
  const evalAxial = (theta: number) => helixAxialPattern(theta, cLambda, alphaDeg, turns);
  const f0 = evalAxial(0);

  const panels = Math.max(24, turns * 4);
  const intAxial = integrateGL(
    (theta) => {
      const f = evalAxial(theta);
      return f * f * Math.sin(theta);
    },
    0,
    Math.PI,
    panels,
  );

  // Fine scan of [0, pi/2] to find F_max, HPBW, FNBW, SLL
  const N = 360;
  const dt = (0.5 * Math.PI) / N;
  const vals = new Float64Array(N + 1);
  let fMax = f0;
  for (let i = 0; i <= N; i++) {
    const v = evalAxial(i * dt);
    vals[i] = v;
    if (v > fMax) fMax = v;
  }

  let halfAngleRad = 0.5 * Math.PI;
  const halfTarget = fMax * Math.SQRT1_2;
  for (let i = 1; i <= N; i++) {
    if (vals[i] <= halfTarget && vals[i - 1] >= halfTarget) {
      halfAngleRad = refineCrossing(evalAxial, halfTarget, (i - 1) * dt, i * dt);
      break;
    }
  }
  const hpbwAxialModelDeg = (2 * halfAngleRad * 180) / Math.PI;

  // First null after main beam
  let firstNullIdx = N;
  for (let i = 2; i < N; i++) {
    if (vals[i] <= vals[i - 1] && vals[i] <= vals[i + 1] && vals[i] < fMax * 0.15) {
      firstNullIdx = i;
      break;
    }
  }
  const fnbwAxialModelDeg = (2 * firstNullIdx * dt * 180) / Math.PI;

  // Highest sidelobe beyond first null
  let maxSide = 0;
  for (let i = firstNullIdx + 1; i <= N; i++) {
    if (vals[i] > maxSide) maxSide = vals[i];
  }
  const sllModelDb = maxSide > 1e-6 ? 20 * Math.log10(maxSide / fMax) : null;

  const dAxialLinear = intAxial > 1e-12 ? (2 * fMax * fMax) / intAxial : 1;
  const dAxialDbi = 10 * Math.log10(Math.max(1e-12, dAxialLinear));

  // Mode-dependent active metrics and polar cut (-180..180 deg around z-axis; 0 deg = +z axis)
  let hpbwModelDeg = hpbwAxialModelDeg;
  let directivityModelLinear = dAxialLinear;
  let directivityModelDbi = dAxialDbi;
  let arLinear = kraus.arLinear;
  let arDb = kraus.arDb;

  const patternCut: Array<{ thetaDeg: number; mag: number; db: number }> = [];
  if (mode === 'normal') {
    hpbwModelDeg = 90;
    directivityModelLinear = 1.5;
    directivityModelDbi = 10 * Math.log10(1.5);
    arLinear = normalModeArLinear;
    arDb = 20 * Math.log10(Math.max(1, arLinear));
    for (let deg = -180; deg <= 180; deg += 2) {
      const mag = Math.abs(Math.sin((deg * Math.PI) / 180));
      patternCut.push({
        thetaDeg: deg,
        mag,
        db: mag > 1e-12 ? Math.max(-35, 20 * Math.log10(mag)) : -35,
      });
    }
  } else {
    for (let deg = -180; deg <= 180; deg += 2) {
      const aDeg = Math.abs(deg);
      const mag = aDeg <= 90 ? evalAxial((aDeg * Math.PI) / 180) / Math.max(1e-12, fMax) : 0;
      patternCut.push({
        thetaDeg: deg,
        mag,
        db: mag > 1e-12 ? Math.max(-35, 20 * Math.log10(mag)) : -35,
      });
    }
  }

  return {
    geometry,
    mode,
    sense,
    p,
    hpbwModelDeg,
    fnbwModelDeg: mode === 'normal' ? 180 : fnbwAxialModelDeg,
    sllModelDb: mode === 'normal' ? null : sllModelDb,
    directivityModelLinear,
    directivityModelDbi,
    kraus,
    arLinear,
    arDb,
    normalModeArLinear,
    normalModeCircularC,
    rinEstOhm: kraus.rinOhm,
    patternCut,
  };
}

/**
 * One-wavelength circular loop (C = lambda, radius a = 1/(2*pi) lambda) with I(phi') = cos(phi')
 * via numerical far-field integration (Spec §8 S0 & Appendix A data gap note).
 * Loop lies in xy plane, axis along z: maximum radiation is along +-z (axial, ~3.4 dBi).
 */
export function oneWaveLoopPattern(): {
  directivity: number;
  directivityDbi: number;
  ePlaneCut: Array<{ thetaDeg: number; mag: number }>;
} {
  // Radius a/lambda = 1/(2*pi), so k*a = 1.
  // Current J along phi_hat = (-sin(phi'), cos(phi'), 0) with amplitude cos(phi').
  // Far-field integral in xz plane (phi = 0, r_hat = (sin theta, 0, cos theta)):
  // theta_hat = (cos theta, 0, -sin theta), phi_hat_obs = (0, 1, 0)
  // A_theta proportional to int_0^{2pi} cos(phi') * (-sin(phi')*cos(theta)) * exp(j * sin(theta) * cos(phi')) dphi' = 0 (odd in phi')
  // A_phi proportional to int_0^{2pi} cos(phi') * cos(phi') * exp(j * sin(theta) * cos(phi')) dphi'
  // General (theta, phi):
  // e_theta_proj = cos(theta) * (-sin(phi')*cos(phi) + cos(phi')*sin(phi)) = cos(theta) * sin(phi - phi')
  // e_phi_proj = sin(phi')*sin(phi) + cos(phi')*cos(phi) = cos(phi - phi')
  // phase = sin(theta) * cos(phi - phi')
  const nPhiP = 32;
  const dPhiP = (2 * Math.PI) / nPhiP;

  const evalFieldSq = (theta: number, phi: number): number => {
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    let etRe = 0;
    let etIm = 0;
    let epRe = 0;
    let epIm = 0;
    for (let i = 0; i < nPhiP; i++) {
      const pp = (i + 0.5) * dPhiP;
      const cur = Math.cos(pp);
      const diff = phi - pp;
      const phase = st * Math.cos(diff);
      const cp = Math.cos(phase);
      const sp = Math.sin(phase);
      const wT = cur * ct * Math.sin(diff);
      const wP = cur * Math.cos(diff);
      etRe += wT * cp;
      etIm += wT * sp;
      epRe += wP * cp;
      epIm += wP * sp;
    }
    return etRe * etRe + etIm * etIm + epRe * epRe + epIm * epIm;
  };

  // Max is along z-axis (theta = 0)
  const uMax = evalFieldSq(0, 0);
  // Integrate over sphere: 4 * int_0^{pi/2} int_0^{pi} U * sin(theta) dphi dtheta
  const intSphere = integrateGL(
    (theta) => {
      const phiInt = integrateGL((phi) => evalFieldSq(theta, phi), 0, Math.PI, 4);
      return Math.sin(theta) * phiInt;
    },
    0,
    0.5 * Math.PI,
    8,
  );
  const directivity = (Math.PI * uMax) / Math.max(1e-12, intSphere);
  const directivityDbi = 10 * Math.log10(directivity);

  const ePlaneCut: Array<{ thetaDeg: number; mag: number }> = [];
  const norm = Math.sqrt(Math.max(1e-12, uMax));
  for (let deg = 0; deg <= 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const mag = Math.sqrt(evalFieldSq(rad, 0)) / norm;
    ePlaneCut.push({ thetaDeg: deg, mag });
  }
  return { directivity, directivityDbi, ePlaneCut };
}
