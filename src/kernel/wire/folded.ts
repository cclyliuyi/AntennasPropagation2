/**
 * Folded Dipole (Transmission-Line + Antenna Mode Decomposition) &
 * Simplified Coaxial Common-Mode Current Distortion Model.
 * Chapter 4 §4.3 (D4, S4, G-05).
 */

import { ETA0 } from '../constants.ts';
import { dipolePattern, dipoleZin, gammaFromZ, type ComplexZ } from './dipole.ts';

/**
 * Two-wire transmission line characteristic impedance Z_0 for parallel conductors of radii a1, a2
 * separated by center-to-center spacing s (all in wavelengths).
 */
export function twoWireZ0(sLambda: number, a1Lambda: number, a2Lambda = a1Lambda): number {
  const arg = Math.max(
    1.0001,
    (sLambda * sLambda - a1Lambda * a1Lambda - a2Lambda * a2Lambda) / (2 * a1Lambda * a2Lambda),
  );
  return (ETA0 / (2 * Math.PI)) * Math.acosh(arg);
}

/**
 * Unequal-radius antenna-mode current division ratio c = I_a2 / I_a1 (D4-s6).
 * For equal radii a1 = a2, c = 1 and step-up ratio (1 + c)^2 = 4.
 */
export function foldedCurrentRatio(sLambda: number, a1Lambda: number, a2Lambda = a1Lambda): number {
  if (Math.abs(a1Lambda - a2Lambda) < 1e-12) return 1;
  const u1 = Math.max(
    1.0001,
    (sLambda * sLambda + a1Lambda * a1Lambda - a2Lambda * a2Lambda) / (2 * sLambda * a1Lambda),
  );
  const u2 = Math.max(
    1.0001,
    (sLambda * sLambda - a1Lambda * a1Lambda + a2Lambda * a2Lambda) / (2 * sLambda * a2Lambda),
  );
  return Math.acosh(u1) / Math.acosh(u2);
}

/**
 * Equivalent radius of a folded dipole pair for the antenna-mode impedance Z_d.
 * Standard Mushiake geometric mean: ln(a_e) = ln(a1) + (c / (1 + c)) * ln(s / a1),
 * which reduces to sqrt(a * s) when a1 = a2 (c = 1).
 */
export function foldedEquivalentRadius(
  sLambda: number,
  a1Lambda: number,
  a2Lambda = a1Lambda,
): number {
  const c = foldedCurrentRatio(sLambda, a1Lambda, a2Lambda);
  const lnAe = Math.log(a1Lambda) + (c / (1 + c)) * Math.log(Math.max(a1Lambda * 1.1, sLambda) / a1Lambda);
  return Math.exp(lnAe);
}

export interface FoldedDipoleResult {
  lLambda: number;
  sLambda: number;
  a1Lambda: number;
  a2Lambda: number;
  z0Line: number;
  cRatio: number;
  stepUpRatio: number; // (1 + c)^2
  zt: ComplexZ; // shorted stub impedance j Z0 tan(k l)
  zd: ComplexZ; // dipole impedance Z_d
  zin: ComplexZ; // combined input impedance
  vswr300: number;
  iAntModeMag: number; // normalized |I_a / 2| at V = 1 V
  iTlModeMag: number; // normalized |I_t| at V = 1 V
  modelValid: boolean;
}

/**
 * Compute folded dipole input impedance via exact TL-mode + antenna-mode decomposition (D4-s4..s6).
 * Note: For strict consistency with S3 / G-05 when useEquivalentRadius is false, Z_d is evaluated at a1Lambda.
 */
export function solveFoldedDipole(params: {
  lLambda: number;
  sLambda?: number;
  a1Lambda?: number;
  radiusRatio?: number; // a2 / a1, default 1.0
  useEquivalentRadius?: boolean;
}): FoldedDipoleResult {
  const {
    lLambda,
    sLambda = 0.02,
    a1Lambda = 1e-3,
    radiusRatio = 1,
    useEquivalentRadius = false,
  } = params;
  const a2Lambda = Math.max(1e-5, Math.min(0.01, a1Lambda * radiusRatio));
  const safeS = Math.max(sLambda, 2.2 * (a1Lambda + a2Lambda));

  const z0Line = twoWireZ0(safeS, a1Lambda, a2Lambda);
  const cRatio = foldedCurrentRatio(safeS, a1Lambda, a2Lambda);
  const stepUpRatio = (1 + cRatio) * (1 + cRatio);

  const aForZd = useEquivalentRadius
    ? Math.min(0.01, foldedEquivalentRadius(safeS, a1Lambda, a2Lambda))
    : a1Lambda;
  const zdRes = dipoleZin(lLambda, aForZd);
  const zd: ComplexZ = { re: zdRes.rin, im: zdRes.xin };

  const kl = Math.PI * lLambda;
  const cosKl = Math.cos(kl);

  let zt: ComplexZ;
  let zin: ComplexZ;
  let iTlModeMag = 0;

  if (Math.abs(cosKl) < 1e-9) {
    // Exact half-wave limit: Z_t -> j*infinity, I_t -> 0, Z_in = (1 + c)^2 * Z_d
    zt = { re: 0, im: Infinity };
    zin = { re: stepUpRatio * zd.re, im: stepUpRatio * zd.im };
    iTlModeMag = 0;
  } else {
    const xt = z0Line * Math.tan(kl);
    zt = { re: 0, im: xt };
    // Y_in = 1 / ((1 + c)^2 * Z_d) + 1 / (2 * Z_t)  [Wait: check equal-radius D4-s5!]
    // D4-s5: Z_in = 4 * Z_t * Z_d / (Z_t + 2 * Z_d) => Y_in = 1/(4*Z_d) + 1/(2*Z_t).
    // General unequal-radius Mushiake: Y_in = 1/((1+c)^2 * Z_d) + 1/(2 * Z_t)
    // => Z_in = (1+c)^2 * 2*Z_t * Z_d / (2*Z_t + (1+c)^2 * Z_d)
    // Wait: at c=1, (1+c)^2 = 4 => 8*Z_t*Z_d / (2*Z_t + 4*Z_d) = 4*Z_t*Z_d / (Z_t + 2*Z_d)! Exact!
    const numRe = stepUpRatio * (-2 * xt * zd.im);
    const numIm = stepUpRatio * (2 * xt * zd.re);
    const denRe = stepUpRatio * zd.re;
    const denIm = 2 * xt + stepUpRatio * zd.im;
    const den2 = denRe * denRe + denIm * denIm;
    zin =
      den2 > 1e-24
        ? {
            re: (numRe * denRe + numIm * denIm) / den2,
            im: (numIm * denRe - numRe * denIm) / den2,
          }
        : { re: Infinity, im: Infinity };
    iTlModeMag = Math.abs(xt) > 1e-12 ? 1 / Math.abs(2 * xt) : Infinity;
  }

  const zdMag = Math.hypot(zd.re, zd.im);
  const iAntModeMag = zdMag > 1e-12 ? 1 / (stepUpRatio * zdMag) : 0;
  const vswr300 = gammaFromZ(zin.re, zin.im, 300).vswr;

  return {
    lLambda,
    sLambda: safeS,
    a1Lambda,
    a2Lambda,
    z0Line,
    cRatio,
    stepUpRatio,
    zt,
    zd,
    zin,
    vswr300,
    iAntModeMag,
    iTlModeMag,
    modelValid: zdRes.modelValid,
  };
}

/**
 * Simplified coaxial common-mode radiation distortion model (Spec §8 S4 Tab 2).
 * Superposes half-wave dipole along z with a straight feedline of length feedLenLambda tilted by
 * feedAngleDeg from the dipole axis (default 90 deg = along +x) carrying uniform common-mode current I_cm.
 * Strictly labeled "简化模型：仅用于展示共模电流的方向图后果".
 */
export function coaxCommonModePattern(params: {
  lLambda?: number;
  icmRatio: number; // I_cm / I_in in [0, 1]
  feedLenLambda: number; // 0.1..1.0
  feedAngleDeg: number; // angle of feedline from +z axis (default 90 deg = horizontal along +x)
}): Array<{ thetaDeg: number; dipoleOnly: number; combined: number }> {
  const { lLambda = 0.5, icmRatio, feedLenLambda, feedAngleDeg } = params;
  const beta = (feedAngleDeg * Math.PI) / 180;
  // Feedline unit vector u_f = (sin beta, 0, cos beta) in xz plane, starting from origin to L_f * u_f
  const ux = Math.sin(beta);
  const uz = Math.cos(beta);
  const k = 2 * Math.PI;
  const sinKl = Math.sin(Math.PI * lLambda);

  const raw: Array<{ thetaDeg: number; dMag: number; cMag: number }> = [];
  let maxD = 0;
  let maxC = 0;

  for (let deg = 0; deg <= 360; deg += 2) {
    // Full 360 deg E-plane (xz) cut: observation unit vector r_hat = (sin(ang), 0, cos(ang)),
    // theta_hat = (cos(ang), 0, -sin(ang))
    const ang = (deg * Math.PI) / 180;
    const rx = Math.sin(ang);
    const rz = Math.cos(ang);
    const tx = Math.cos(ang);
    const tz = -Math.sin(ang);

    // Dipole E_theta (z-directed): proportional to (1 / sin(kl)) * F_dipole(ang)
    // Wait: dipolePattern uses sin(ang) with sign! Preserve signed projection:
    // z_hat . theta_hat = -sin(ang). For standard dipole E_theta = j*eta*I_m/(2*pi*r) * F(theta),
    // where F(ang) = (cos(kl*cos(ang)) - cos(kl)) / sin(ang) has sign matching sin(ang).
    const s = Math.sin(ang);
    const kl = Math.PI * lLambda;
    const eDipRe =
      Math.abs(s) < 1e-9 || Math.abs(sinKl) < 1e-9
        ? 0
        : (Math.cos(kl * Math.cos(ang)) - Math.cos(kl)) / (s * sinKl);

    // Feedline uniform-current radiation integral along s' in [0, feedLenLambda]:
    // E_theta_feed = (k / 2) * I_cm * (u_f . theta_hat) * int_0^{Lf} exp(j * k * s' * (u_f . r_hat)) ds'
    //Wait: check relative normalization vs dipole!
    // Dipole integral: k * int_{-l}^{l} sin(k(l-|z|)) e^{jkz cos theta} dz * (-z.theta) / (2 * I_in)
    //  = (k / 2) * (1 / sin(kl)) * (2 / k) * (cos(kl cos theta) - cos kl) / sin(theta) = F(theta) / sin(kl).
    // So with the EXACT same prefactor (j*eta*e^{-jkr}/(2*pi*r)), a segment with current I_cm has:
    //   E_theta_seg = (k / 2) * I_cm * (-(u_f . theta_hat)) * int_0^{Lf} exp(j*k*s'*(u_f . r_hat)) ds'
    const uDotR = ux * rx + uz * rz;
    const uDotT = ux * tx + uz * tz;
    const phaseEnd = k * feedLenLambda * uDotR;
    let intRe: number;
    let intIm: number;
    if (Math.abs(phaseEnd) < 1e-7) {
      intRe = feedLenLambda;
      intIm = 0.5 * feedLenLambda * phaseEnd;
    } else {
      // int_0^L e^{j a s} ds = (e^{j a L} - 1) / (j a) = (sin(a L) + j (1 - cos(a L))) / a
      const a = k * uDotR;
      intRe = Math.sin(phaseEnd) / a;
      intIm = (1 - Math.cos(phaseEnd)) / a;
    }
    const coef = 0.5 * k * icmRatio * -uDotT;
    const eFeedRe = coef * intRe;
    const eFeedIm = coef * intIm;

    const dMag = Math.abs(eDipRe);
    const cMag = Math.hypot(eDipRe + eFeedRe, eFeedIm);
    if (dMag > maxD) maxD = dMag;
    if (cMag > maxC) maxC = cMag;
    raw.push({ thetaDeg: deg, dMag, cMag });
  }

  const normD = Math.max(1e-12, maxD);
  const normC = Math.max(1e-12, maxC);
  return raw.map((p) => ({
    thetaDeg: p.thetaDeg,
    dipoleOnly: p.dMag / normD,
    combined: p.cMag / normC,
  }));
}
