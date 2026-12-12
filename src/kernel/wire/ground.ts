/**
 * Ground Image Theory, Quarter-Wave Monopole & Elevation Lobe Interference.
 * Chapter 4 §4.2 (D3, S2, G-05, G-06, P7).
 *
 * Reuses Chapter 9 Fresnel ground reflection kernel (`propGround/groundrefl.ts`) for real-ground mode (P1).
 * Scientific convention:
 * - Ground plane is z = 0 (xy plane).
 * - Elevation angle Delta = 90 deg - theta (0 deg = horizon, 90 deg = zenith).
 */

import { integrateGL } from '../core/special.ts';
import { epsC, gammaH, gammaV, GROUND_PRESETS } from '../propGround/groundrefl.ts';
import { dipolePattern, dipoleZin, type ComplexZ } from './dipole.ts';

export type GroundAntennaType =
  | 'horizontal_halfwave'
  | 'vertical_short'
  | 'monopole_qwave'
  | 'vertical_halfwave';

export type GroundSurfaceType = 'pec' | 'sea' | 'average' | 'dry' | 'custom';

export interface GroundConfig {
  surface: GroundSurfaceType;
  freqMhz?: number;
  epsR?: number;
  sigma?: number;
}

export interface GroundFactorResult {
  mag: number;
  gammaRe: number;
  gammaIm: number;
  gammaMag: number;
  gammaPhaseDeg: number;
}

/**
 * Evaluate complex ground reflection coefficient Gamma(Delta) for PEC or real lossy ground.
 */
export function groundReflectionCoeff(
  elevRad: number,
  pol: 'H' | 'V',
  ground: GroundConfig = { surface: 'pec' },
): ComplexZ {
  if (ground.surface === 'pec') {
    return pol === 'H' ? { re: -1, im: 0 } : { re: 1, im: 0 };
  }
  const freqHz = (ground.freqMhz ?? 14.2) * 1e6;
  let epsR = ground.epsR ?? 15;
  let sigma = ground.sigma ?? 0.005;
  if (ground.surface === 'sea') {
    epsR = GROUND_PRESETS.sea.epsR;
    sigma = GROUND_PRESETS.sea.sigma;
  } else if (ground.surface === 'average') {
    epsR = GROUND_PRESETS.average.epsR;
    sigma = GROUND_PRESETS.average.sigma;
  } else if (ground.surface === 'dry') {
    epsR = GROUND_PRESETS.dry.epsR;
    sigma = GROUND_PRESETS.dry.sigma;
  }
  const ec = epsC(epsR, sigma, freqHz);
  const psi = Math.max(1e-6, Math.min(0.5 * Math.PI, elevRad));
  return pol === 'H' ? gammaH(psi, ec) : gammaV(psi, ec);
}

/**
 * Ground array factor F_ground(Delta) = |1 + Gamma(Delta) * exp(-j * 4*pi * h * sin(Delta))|.
 */
export function groundFactor(
  hLambda: number,
  elevRad: number,
  pol: 'H' | 'V',
  ground: GroundConfig = { surface: 'pec' },
): GroundFactorResult {
  const g = groundReflectionCoeff(elevRad, pol, ground);
  const phase = -4 * Math.PI * hLambda * Math.sin(elevRad);
  const c = Math.cos(phase);
  const s = Math.sin(phase);
  // 1 + (g.re + j g.im) * (c + j s)
  const re = 1 + (g.re * c - g.im * s);
  const im = g.re * s + g.im * c;
  return {
    mag: Math.hypot(re, im),
    gammaRe: g.re,
    gammaIm: g.im,
    gammaMag: Math.hypot(g.re, g.im),
    gammaPhaseDeg: (Math.atan2(g.im, g.re) * 180) / Math.PI,
  };
}

/**
 * Quarter-wave monopole (or arbitrary length L_mono = L_dipole / 2) over PEC ground (G-05, P7).
 * Upper-hemisphere pattern equals dipole of length 2*L_mono; Z_in is halved; D is doubled.
 */
export function monopoleOverPec(monoLengthLambda = 0.25, aLambda = 1e-3): {
  lMono: number;
  zin: ComplexZ;
  directivity: number;
  directivityDbi: number;
  pattern: (elevRad: number) => number;
} {
  const lDipole = 2 * monoLengthLambda;
  const zd = dipoleZin(lDipole, aLambda);
  const zin: ComplexZ = { re: 0.5 * zd.rin, im: 0.5 * zd.xin };

  // Upper hemisphere directivity: D_mono = 2 * D_dipole
  const pattern = (elevRad: number) => {
    if (elevRad < -1e-9) return 0;
    const theta = 0.5 * Math.PI - elevRad;
    return Math.abs(dipolePattern(lDipole, theta));
  };

  let maxF = 0;
  for (let i = 0; i <= 360; i++) {
    const f = pattern((i / 360) * 0.5 * Math.PI);
    if (f > maxF) maxF = f;
  }
  const intHalf = integrateGL(
    (elev) => {
      const f = pattern(elev);
      return f * f * Math.cos(elev);
    },
    0,
    0.5 * Math.PI,
    24,
  );
  // Upper hemisphere solid angle integral: 2*pi * int_0^{pi/2} F^2 cos(Delta) dDelta
  // Total sphere = 4*pi => D = 4*pi * maxF^2 / (2*pi * intHalf) = 2 * maxF^2 / intHalf
  const directivity = intHalf > 1e-12 ? (2 * maxF * maxF) / intHalf : 3.2818;
  return {
    lMono: monoLengthLambda,
    zin,
    directivity,
    directivityDbi: 10 * Math.log10(directivity),
    pattern,
  };
}

/**
 * Analytic lobe peak and null elevation angles (degrees) for a horizontal half-wave dipole over PEC ground (D3-s6).
 */
export function horizontalPecAnalyticAngles(hLambda: number): {
  peaksDeg: number[];
  nullsDeg: number[];
} {
  const peaksDeg: number[] = [];
  const nullsDeg: number[] = [];
  if (hLambda <= 0) return { peaksDeg: [], nullsDeg: [0] };

  // Peaks: sin(Delta) = (2m + 1) / (4*h)
  for (let m = 0; ; m++) {
    const s = (2 * m + 1) / (4 * hLambda);
    if (s > 1 + 1e-9) break;
    peaksDeg.push((Math.asin(Math.min(1, s)) * 180) / Math.PI);
  }
  // If h < 0.25, peak is at zenith (90 deg) since sin(2*pi*h*sin(Delta)) increases monotonically to 90 deg
  if (peaksDeg.length === 0) peaksDeg.push(90);

  // Nulls: sin(Delta) = m / (2*h)
  for (let m = 0; ; m++) {
    const s = m / (2 * hLambda);
    if (s > 1 + 1e-9) break;
    nullsDeg.push((Math.asin(Math.min(1, s)) * 180) / Math.PI);
  }
  return { peaksDeg, nullsDeg };
}

/**
 * Required height (in wavelengths) for a horizontal dipole over PEC to put its lowest lobe peak at elevDeg.
 */
export function heightForLowestLobeDeg(elevDeg: number): number {
  const s = Math.sin((elevDeg * Math.PI) / 180);
  return s > 1e-6 ? 1 / (4 * s) : Infinity;
}

export interface ElevationPatternResult {
  type: GroundAntennaType;
  hLambda: number;
  ground: GroundConfig;
  samples: Array<{ elevDeg: number; mag: number; norm: number; db: number }>;
  peakElevDeg: number[];
  nullElevDeg: number[];
  lowestLobeDeg: number;
  directivity: number | null; // exact upper-hemisphere D (only reported for PEC ground)
  directivityDbi: number | null;
  zin: ComplexZ | null; // populated in monopole mode
  maxField: number;
}

/**
 * Compute full upper-hemisphere elevation pattern (0..90 deg) and exact PEC directivity (G-05, G-06).
 */
export function elevationPattern(
  type: GroundAntennaType,
  hLambda: number,
  ground: GroundConfig = { surface: 'pec' },
): ElevationPatternResult {
  const effectiveH =
    type === 'monopole_qwave'
      ? 0
      : type === 'vertical_halfwave'
      ? Math.max(0.25, hLambda)
      : Math.max(0.01, hLambda);

  const evalField = (elevRad: number): number => {
    if (type === 'monopole_qwave') {
      const f = Math.abs(dipolePattern(0.5, 0.5 * Math.PI - elevRad));
      if (ground.surface === 'pec') return f;
      // Approximate real-ground effect on low-angle monopole via (1 + Gamma_V)/2
      const g = groundReflectionCoeff(elevRad, 'V', ground);
      return f * 0.5 * Math.hypot(1 + g.re, g.im);
    }
    if (type === 'horizontal_halfwave') {
      // Plane perpendicular to dipole axis: free-space element factor = 1
      return groundFactor(effectiveH, elevRad, 'H', ground).mag;
    }
    if (type === 'vertical_short') {
      return Math.cos(elevRad) * groundFactor(effectiveH, elevRad, 'V', ground).mag;
    }
    // vertical_halfwave
    const fe = Math.abs(dipolePattern(0.5, 0.5 * Math.PI - elevRad));
    return fe * groundFactor(effectiveH, elevRad, 'V', ground).mag;
  };

  // Sample 0..90 deg at 0.25 deg resolution (361 pts) for sharp peak/null detection
  const steps = 360;
  const raw: Array<{ elevDeg: number; mag: number }> = [];
  let maxField = 0;
  for (let i = 0; i <= steps; i++) {
    const elevDeg = (i * 90) / steps;
    const mag = evalField((elevDeg * Math.PI) / 180);
    if (mag > maxField) maxField = mag;
    raw.push({ elevDeg, mag });
  }
  const safeMax = Math.max(1e-12, maxField);

  // Extract peaks & nulls
  let peakElevDeg: number[] = [];
  let nullElevDeg: number[] = [];

  if (type === 'horizontal_halfwave' && ground.surface === 'pec') {
    const analytic = horizontalPecAnalyticAngles(effectiveH);
    peakElevDeg = analytic.peaksDeg;
    nullElevDeg = analytic.nullsDeg;
  } else {
    for (let i = 0; i <= steps; i++) {
      const prev = i > 0 ? raw[i - 1].mag : -1;
      const cur = raw[i].mag;
      const next = i < steps ? raw[i + 1].mag : -1;
      if (cur >= prev && cur >= next && cur > safeMax * 0.05) {
        if (peakElevDeg.length === 0 || raw[i].elevDeg - peakElevDeg[peakElevDeg.length - 1] > 1.5) {
          peakElevDeg.push(raw[i].elevDeg);
        }
      }
      if (
        (i === 0 && cur < safeMax * 0.02) ||
        (i === steps && cur < safeMax * 0.02) ||
        (i > 0 && i < steps && cur <= prev && cur <= next && cur < safeMax * 0.03)
      ) {
        if (nullElevDeg.length === 0 || raw[i].elevDeg - nullElevDeg[nullElevDeg.length - 1] > 1.5) {
          nullElevDeg.push(raw[i].elevDeg);
        }
      }
    }
  }

  const lowestLobeDeg = peakElevDeg[0] ?? 90;

  // Compute exact 3D upper-hemisphere directivity for PEC ground
  let directivity: number | null = null;
  let directivityDbi: number | null = null;
  let zin: ComplexZ | null = null;

  if (type === 'monopole_qwave') {
    const mono = monopoleOverPec(0.25, 1e-3);
    zin = mono.zin;
    if (ground.surface === 'pec') {
      directivity = mono.directivity;
      directivityDbi = mono.directivityDbi;
    }
  } else if (ground.surface === 'pec') {
    if (type === 'horizontal_halfwave') {
      // Exact 3D integral for a horizontal half-wave dipole along y-axis at height h over PEC:
      // Let theta_y be angle from dipole axis (cos theta_y = cos(Delta)*sin(phi)).
      // Element pattern F_e(theta_y) = cos((pi/2)*cos(theta_y)) / sin(theta_y), max = 1 at phi = 0.
      // Ground factor = 2*sin(2*pi*h*sin(Delta)), independent of phi!
      // By symmetry: integral over upper hemisphere = 4 * int_{Delta=0}^{pi/2} int_{phi=0}^{pi/2} F_e^2 * F_g^2 * cos(Delta) dphi dDelta
      const panelsD = Math.max(12, Math.ceil(effectiveH * 12));
      const intHemisphere = integrateGL(
        (elev) => {
          const fg = 2 * Math.sin(2 * Math.PI * effectiveH * Math.sin(elev));
          const fg2 = fg * fg;
          const ce = Math.cos(elev);
          const phiInt = integrateGL(
            (phi) => {
              const cosTy = ce * Math.sin(phi);
              const sinTy2 = Math.max(1e-14, 1 - cosTy * cosTy);
              const fe = Math.cos(0.5 * Math.PI * cosTy) / Math.sqrt(sinTy2);
              return fe * fe;
            },
            0,
            0.5 * Math.PI,
            6,
          );
          return fg2 * ce * phiInt;
        },
        0,
        0.5 * Math.PI,
        panelsD,
      );
      // Total upper hemisphere integral = 4 * intHemisphere; D = 4*pi * maxF^2 / (4 * intHemisphere) = pi * maxF^2 / intHemisphere
      directivity = intHemisphere > 1e-12 ? (Math.PI * maxField * maxField) / intHemisphere : 1;
      directivityDbi = 10 * Math.log10(directivity);
    } else {
      // Vertical antennas are azimuthally symmetric: integral = 2*pi * int_0^{pi/2} F(Delta)^2 cos(Delta) dDelta
      const panelsD = Math.max(12, Math.ceil(effectiveH * 12));
      const intE = integrateGL(
        (elev) => {
          const f = evalField(elev);
          return f * f * Math.cos(elev);
        },
        0,
        0.5 * Math.PI,
        panelsD,
      );
      directivity = intE > 1e-12 ? (2 * maxField * maxField) / intE : 1;
      directivityDbi = 10 * Math.log10(directivity);
    }
  }

  // Downsample to 1 deg for lightweight chart rendering (91 pts)
  const samples: Array<{ elevDeg: number; mag: number; norm: number; db: number }> = [];
  for (let deg = 0; deg <= 90; deg++) {
    const pt = raw[deg * 4];
    const norm = pt.mag / safeMax;
    samples.push({
      elevDeg: deg,
      mag: pt.mag,
      norm,
      db: norm > 1e-12 ? Math.max(-35, 20 * Math.log10(norm)) : -35,
    });
  }

  return {
    type,
    hLambda: effectiveH,
    ground,
    samples,
    peakElevDeg,
    nullElevDeg,
    lowestLobeDeg,
    directivity,
    directivityDbi,
    zin,
    maxField,
  };
}
