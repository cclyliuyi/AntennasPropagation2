import { C0, EPS0 } from '../constants.ts';

export type GroundPresetId = 'sea' | 'wet' | 'average' | 'dry' | 'ideal_grazing';

export interface GroundParams {
  id: GroundPresetId;
  label: string;
  epsR: number;
  sigma: number; // S/m
  idealGrazing?: boolean;
  colorToken: string;
}

export const GROUND_PRESETS: Record<GroundPresetId, GroundParams> = {
  sea: {
    id: 'sea',
    label: '海水',
    epsR: 80,
    sigma: 5,
    colorToken: 'var(--c-medium-2)',
  },
  wet: {
    id: 'wet',
    label: '湿地',
    epsR: 30,
    sigma: 0.01,
    colorToken: 'var(--c-medium-4)',
  },
  average: {
    id: 'average',
    label: '中等地面',
    epsR: 15,
    sigma: 0.005,
    colorToken: 'var(--c-medium-1)',
  },
  dry: {
    id: 'dry',
    label: '干地',
    epsR: 4,
    sigma: 0.001,
    colorToken: 'var(--c-medium-3)',
  },
  ideal_grazing: {
    id: 'ideal_grazing',
    label: '掠射理想地面 (Γ=−1)',
    epsR: 15,
    sigma: 0.005,
    idealGrazing: true,
    colorToken: 'var(--c-medium-1)',
  },
};

export interface GroundComplex {
  re: number;
  im: number;
}

function cAdd(a: GroundComplex, b: GroundComplex): GroundComplex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: GroundComplex, b: GroundComplex): GroundComplex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: GroundComplex, b: GroundComplex): GroundComplex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: GroundComplex, b: GroundComplex): GroundComplex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

/**
 * Principal complex square root with Im(sqrt(z)) <= 0 for z in lower half plane
 * (e^{j omega t} convention where eps_c = eps_r - j * x has Im <= 0, so sqrt(eps_c - cos^2 psi) has Re >= 0, Im <= 0).
 */
function cSqrtPassive(z: GroundComplex): GroundComplex {
  const r = Math.hypot(z.re, z.im);
  const re = Math.sqrt(Math.max(0, (r + z.re) / 2));
  const imMag = Math.sqrt(Math.max(0, (r - z.re) / 2));
  const im = z.im < 0 ? -imMag : imMag;
  return { re, im };
}

export function groundCMag(z: GroundComplex): number {
  return Math.hypot(z.re, z.im);
}

export function groundCPhaseDeg(z: GroundComplex): number {
  return (Math.atan2(z.im, z.re) * 180) / Math.PI;
}

/**
 * Complex relative permittivity eps_c = eps_r - j * sigma / (2 * pi * f * eps_0)
 * Uses exact CODATA EPS0 (not approximate 60*lambda*sigma).
 */
export function epsC(epsR: number, sigma: number, freqHz: number): GroundComplex {
  const imag = freqHz > 0 ? -sigma / (2 * Math.PI * freqHz * EPS0) : 0;
  return { re: epsR, im: imag };
}

/**
 * Horizontal polarization ground reflection coefficient Gamma_h(psi).
 * Grazing angle psi in radians (0 = grazing, pi/2 = normal incidence).
 * Convention: Gamma_h -> -1 as psi -> 0.
 */
export function gammaH(psiRad: number, ec: GroundComplex): GroundComplex {
  const s = Math.sin(psiRad);
  const c = Math.cos(psiRad);
  const root = cSqrtPassive({ re: ec.re - c * c, im: ec.im });
  const num = cSub({ re: s, im: 0 }, root);
  const den = cAdd({ re: s, im: 0 }, root);
  return cDiv(num, den);
}

/**
 * Vertical polarization ground reflection coefficient Gamma_v(psi).
 * Grazing angle psi in radians.
 * Convention: Gamma_v -> -1 as psi -> 0.
 */
export function gammaV(psiRad: number, ec: GroundComplex): GroundComplex {
  const s = Math.sin(psiRad);
  const c = Math.cos(psiRad);
  const root = cSqrtPassive({ re: ec.re - c * c, im: ec.im });
  const ecSin = cMul(ec, { re: s, im: 0 });
  const num = cSub(ecSin, root);
  const den = cAdd(ecSin, root);
  return cDiv(num, den);
}

/**
 * Pseudo-Brewster grazing angle (degrees) and minimum |Gamma_v| via golden-section search on (0, 90°).
 */
export function pseudoBrewster(ec: GroundComplex): { angleDeg: number; minMag: number } {
  const phi = (Math.sqrt(5) - 1) / 2;
  let bestAngle = 15;
  let bestVal = Infinity;
  const grid: number[] = [];
  for (let i = 0; i <= 200; i++) {
    grid.push(0.05 * Math.pow(90 / 0.05, i / 200));
  }
  let bestIdx = 0;
  for (let i = 0; i < grid.length; i++) {
    const val = groundCMag(gammaV((grid[i] * Math.PI) / 180, ec));
    if (val < bestVal) {
      bestVal = val;
      bestAngle = grid[i];
      bestIdx = i;
    }
  }
  let a = grid[Math.max(0, bestIdx - 1)];
  let b = grid[Math.min(grid.length - 1, bestIdx + 1)];
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = groundCMag(gammaV((c * Math.PI) / 180, ec));
  let fd = groundCMag(gammaV((d * Math.PI) / 180, ec));

  for (let iter = 0; iter < 50; iter++) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = groundCMag(gammaV((c * Math.PI) / 180, ec));
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = groundCMag(gammaV((d * Math.PI) / 180, ec));
    }
  }
  const mid = 0.5 * (a + b);
  const midVal = groundCMag(gammaV((mid * Math.PI) / 180, ec));
  return midVal < bestVal ? { angleDeg: mid, minMag: midVal } : { angleDeg: bestAngle, minMag: bestVal };
}

/**
 * Rayleigh roughness criterion critical height h_crit = lambda / (8 * sin(psi)).
 */
export function roughCritM(lambdaM: number, psiRad: number): number {
  const s = Math.sin(psiRad);
  if (s <= 1e-9) return Infinity;
  return lambdaM / (8 * s);
}

/**
 * Specular roughness attenuation factor rho_s = exp(-2 * (2 * pi * sigma_h * sin(psi) / lambda)^2).
 */
export function roughFactor(sigmaHM: number, lambdaM: number, psiRad: number): number {
  if (sigmaHM <= 0 || lambdaM <= 0) return 1;
  const g = (2 * Math.PI * sigmaHM * Math.sin(psiRad)) / lambdaM;
  return Math.exp(-2 * g * g);
}

/**
 * Convenience reflection evaluation for a ground preset or custom parameters.
 */
export function evaluateGroundReflection(
  freqHz: number,
  psiDeg: number,
  epsR: number,
  sigma: number,
  sigmaHM: number = 0,
  idealGrazing: boolean = false,
) {
  const psiRad = Math.max(1e-6, (psiDeg * Math.PI) / 180);
  const lambda = C0 / freqHz;
  const ec = epsC(epsR, sigma, freqHz);
  const rhoS = roughFactor(sigmaHM, lambda, psiRad);
  const hCrit = roughCritM(lambda, psiRad);

  if (idealGrazing) {
    const g = { re: -rhoS, im: 0 };
    return {
      ec,
      gammaH: g,
      gammaV: g,
      gammaHMag: rhoS,
      gammaHPhaseDeg: 180,
      gammaVMag: rhoS,
      gammaVPhaseDeg: -180,
      brewster: { angleDeg: 0, minMag: 1 },
      hCritM: hCrit,
      rhoS,
    };
  }

  const ghRaw = gammaH(psiRad, ec);
  const gvRaw = gammaV(psiRad, ec);
  const gh = { re: ghRaw.re * rhoS, im: ghRaw.im * rhoS };
  const gv = { re: gvRaw.re * rhoS, im: gvRaw.im * rhoS };
  const brewster = pseudoBrewster(ec);

  let phH = groundCPhaseDeg(gh);
  if (phH < -179.95) phH = 180;
  let phV = groundCPhaseDeg(gv);
  if (phV > 179.95) phV = -180;

  return {
    ec,
    gammaH: gh,
    gammaV: gv,
    gammaHMag: groundCMag(gh),
    gammaHPhaseDeg: phH,
    gammaVMag: groundCMag(gv),
    gammaVPhaseDeg: phV,
    brewster,
    hCritM: hCrit,
    rhoS,
  };
}
