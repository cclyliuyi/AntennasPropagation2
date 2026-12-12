import { ETA0 } from './constants.ts';

export interface HertzTermsResult {
  rLambda: number;
  kr: number;
  term1: number; // 1 (radiation, 1/r overall)
  term2: number; // 1 / (kr) (induction, 1/r^2 overall)
  term3: number; // 1 / (kr)^2 (quasi-static, 1/r^3 overall)
  dominant: 'radiation' | 'induction' | 'quasistatic' | 'boundary';
}

export interface HertzComplexPowerResult {
  rLambda: number;
  kr: number;
  pRealW: number;
  qReactiveVar: number; // negative (capacitive/electric-dominant near Hertzian dipole)
  qOverP: number; // |Q| / P = 1 / (kr)^3
}

export function hertzTerms(rLambda: number): HertzTermsResult {
  const kr = 2 * Math.PI * rLambda;
  const term1 = 1;
  const term2 = 1 / kr;
  const term3 = 1 / (kr * kr);

  let dominant: HertzTermsResult['dominant'];
  if (Math.abs(kr - 1) <= 0.05) {
    dominant = 'boundary';
  } else if (kr > 1) {
    dominant = 'radiation';
  } else {
    dominant = 'quasistatic';
  }

  return { rLambda, kr, term1, term2, term3, dominant };
}

/**
 * Complex power crossing a sphere of radius r = rLambda * lambda around a Hertzian dipole
 * of length lLambda * lambda and current amplitude I (A):
 *   P + jQ = (pi * eta0 / 3) * (l/lambda)^2 * |I|^2 * (1 - j / (kr)^3)
 * Uses CODATA exact eta0 = 376.730313668 ohm -> P = 0.157804 W for I=1 A, l=0.02 lambda (G-08).
 */
export function hertzComplexPower(
  rLambda: number,
  currentA = 1,
  lLambda = 0.02
): HertzComplexPowerResult {
  const kr = 2 * Math.PI * rLambda;
  const pRealW = ((Math.PI * ETA0) / 3) * (lLambda * lLambda) * (currentA * currentA);
  const qOverP = 1 / (kr * kr * kr);
  const qReactiveVar = -pRealW * qOverP;
  return { rLambda, kr, pRealW, qReactiveVar, qOverP };
}

/**
 * Exact instantaneous electric field stream function (electric flux function) for a z-axis Hertzian dipole.
 * Level curves Psi(r, theta, phase) = C are mathematically exact electric field lines with equal flux
 * between equally spaced contour levels C!
 *
 * Units: r in wavelengths (lambda = 1, k = 2*pi), phase = omega * t (radians).
 * Psi(r, theta, phi0) = sin^2(theta) * [ cos(phi0 - kr)/(kr) - sin(phi0 - kr) ]
 */
export function hertzStreamFunction(xLambda: number, zLambda: number, phaseRad: number): number {
  const r2 = xLambda * xLambda + zLambda * zLambda;
  if (r2 < 1e-6) return 0;
  const r = Math.sqrt(r2);
  const sin2Theta = (xLambda * xLambda) / r2;
  const kr = 2 * Math.PI * r;
  const arg = phaseRad - kr;
  return sin2Theta * (Math.cos(arg) / kr - Math.sin(arg));
}

/**
 * Instantaneous radial Poynting vector S_r(r, theta, phase) (normalized to far-field peak at r=1, theta=90)
 * Shows breathing energy flow (alternating outward/inward in near field, strictly outward in far field).
 */
export function hertzInstantaneousPoyntingR(
  rLambda: number,
  thetaRad: number,
  phaseRad: number
): number {
  const kr = 2 * Math.PI * rLambda;
  const sinTh = Math.sin(thetaRad);
  const arg = phaseRad - kr;
  const c = Math.cos(arg);
  const s = Math.sin(arg);
  // E_theta ~ sin(theta) * [ -sin(arg)/kr + cos(arg)/(kr)^2 + sin(arg)/(kr)^3 ]  (wait: let's match E_theta & H_phi exact phase)
  // Using E_theta = Re{ j [1 + 1/(jkr) - 1/(kr)^2] e^{j(wt-kr)} } * sin(theta)/r
  //               = [ -sin(arg) + cos(arg)/(kr) + sin(arg)/(kr)^2 ] * sin(theta)/r  (wait: j*1*e^{j arg} -> -sin(arg); j*(1/jkr)*e^{j arg} -> cos(arg)/kr; j*(-1/(kr)^2)*e^{j arg} -> +sin(arg)/(kr)^2)
  // Using H_phi   = Re{ j [1 + 1/(jkr)] e^{j(wt-kr)} } * sin(theta)/r
  //               = [ -sin(arg) + cos(arg)/(kr) ] * sin(theta)/r
  const eT = (-s + c / kr + s / (kr * kr)) * sinTh / rLambda;
  const hP = (-s + c / kr) * sinTh / rLambda;
  return eT * hP;
}

export interface ContourSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  level: number;
}

/**
 * Marching-squares exact contour extractor for Hertzian dipole field lines Psi(x, z, phase) = level.
 * Computes exact equiflux field lines over x in [-halfSpan, halfSpan], z in [-halfSpan, halfSpan].
 */
export function hertzFieldLineSegments(
  phaseRad: number,
  halfSpanLambda: number,
  gridN = 96,
  levels: number[] = [-0.85, -0.55, -0.32, -0.15, -0.05, 0.05, 0.15, 0.32, 0.55, 0.85]
): ContourSegment[] {
  const stride = gridN + 1;
  const vals = new Float64Array(stride * stride);
  const step = (2 * halfSpanLambda) / gridN;
  const minR2 = Math.pow(0.065 * Math.min(1, halfSpanLambda / 1.5), 2);

  for (let j = 0; j <= gridN; j++) {
    const z = -halfSpanLambda + j * step;
    for (let i = 0; i <= gridN; i++) {
      const x = -halfSpanLambda + i * step;
      const r2 = x * x + z * z;
      vals[j * stride + i] = r2 < minR2 ? NaN : hertzStreamFunction(x, z, phaseRad);
    }
  }

  const segs: ContourSegment[] = [];

  for (let j = 0; j < gridN; j++) {
    const z0 = -halfSpanLambda + j * step;
    const z1 = z0 + step;
    const row0 = j * stride;
    const row1 = (j + 1) * stride;

    for (let i = 0; i < gridN; i++) {
      const v00 = vals[row0 + i];
      const v10 = vals[row0 + i + 1];
      const v11 = vals[row1 + i + 1];
      const v01 = vals[row1 + i];
      if (Number.isNaN(v00) || Number.isNaN(v10) || Number.isNaN(v11) || Number.isNaN(v01)) {
        continue;
      }

      const vmin = Math.min(v00, v10, v11, v01);
      const vmax = Math.max(v00, v10, v11, v01);
      const x0 = -halfSpanLambda + i * step;
      const x1 = x0 + step;

      for (let li = 0; li < levels.length; li++) {
        const L = levels[li];
        if (L <= vmin || L >= vmax) continue;

        const pts: Array<[number, number]> = [];
        // Bottom edge (x0,z0)-(x1,z0)
        if ((v00 < L) !== (v10 < L)) {
          const t = (L - v00) / (v10 - v00);
          pts.push([x0 + t * step, z0]);
        }
        // Right edge (x1,z0)-(x1,z1)
        if ((v10 < L) !== (v11 < L)) {
          const t = (L - v10) / (v11 - v10);
          pts.push([x1, z0 + t * step]);
        }
        // Top edge (x1,z1)-(x0,z1)
        if ((v11 < L) !== (v01 < L)) {
          const t = (L - v01) / (v11 - v01);
          pts.push([x0 + t * step, z1]);
        }
        // Left edge (x0,z1)-(x0,z0)
        if ((v01 < L) !== (v00 < L)) {
          const t = (L - v00) / (v01 - v00);
          pts.push([x0, z0 + t * step]);
        }

        if (pts.length === 2) {
          segs.push({ x1: pts[0][0], z1: pts[0][1], x2: pts[1][0], z2: pts[1][1], level: L });
        } else if (pts.length === 4) {
          // Saddle disambiguation using cell center value
          const vc = 0.25 * (v00 + v10 + v11 + v01);
          if ((vc < L) === (v00 < L)) {
            segs.push({ x1: pts[0][0], z1: pts[0][1], x2: pts[1][0], z2: pts[1][1], level: L });
            segs.push({ x1: pts[2][0], z1: pts[2][1], x2: pts[3][0], z2: pts[3][1], level: L });
          } else {
            segs.push({ x1: pts[0][0], z1: pts[0][1], x2: pts[3][0], z2: pts[3][1], level: L });
            segs.push({ x1: pts[1][0], z1: pts[1][1], x2: pts[2][0], z2: pts[2][1], level: L });
          }
        }
      }
    }
  }

  return segs;
}
