// Cavity Model for rectangular microstrip patch antenna (D4, S2, G-05, P3, P4).
// Coordinates: x in [0, L], y in [-W/2, W/2], ground z=0, patch z=h.
// Mode indices TM_mn: m half-waves along x (length L), n half-waves along y (width W).

import { C0 } from '../constants.ts';
import { effectivePermittivity, fringingExtensionMm } from './tlmodel.ts';

export interface CavityModeInfo {
  m: number;
  n: number;
  label: string;
  fIdealGhz: number;
  fCorrGhz: number;
}

export interface WallCurrentSample {
  wall: 'x0' | 'xL' | 'yNeg' | 'yPos';
  radiatingForTM10: boolean;
  xMm: number; // centered at [-Le/2, Le/2]
  yMm: number; // [-W/2, W/2]
  mx: number;  // M_s x-component
  my: number;  // M_s y-component
  dlMm: number;
}

/**
 * Cavity electric field E_z(x, y) for TM_mn mode.
 * x in [0, L], y in [-W/2, W/2], normalized to amplitude 1.
 */
export function cavityEz(
  m: number,
  n: number,
  xMm: number,
  yMm: number,
  LMm: number,
  WMm: number,
): number {
  const u = (m * Math.PI * xMm) / LMm;
  const v = (n * Math.PI * (yMm + 0.5 * WMm)) / WMm;
  return Math.cos(u) * Math.cos(v);
}

// Keep the rectangular transmission-line reference for G-05. A square patch
// has no preferred length axis. Extend both dimensions there so that a
// quarter-turn exchanges the two modes in the pattern as well as the spectrum.
export function cavityFootprint(WMm: number, LMm: number, epsR: number, hMm: number) {
  const epsEff = effectivePermittivity(WMm, hMm, epsR);
  const LeMm = LMm + 2 * fringingExtensionMm(WMm, hMm, epsEff);
  const square = WMm === LMm;
  return { epsEff, LeMm, WeMm: square ? LeMm : WMm, square };
}

/**
 * Ideal magnetic-wall and fringing-corrected resonant frequencies f_mn (GHz) (G-05).
 * Ideal: c / (2 sqrt(epsR)) * sqrt((m/L)^2 + (n/W)^2)
 * Corrected: c / (2 sqrt(epsEff)) * sqrt((m/Le)^2 + (n/We)^2)
 * where epsEff = epsEff(W, h, epsR) and Le = L + 2*dL(W, h, epsEff).
 */
export function cavityModeFrequency(
  m: number,
  n: number,
  WMm: number,
  LMm: number,
  epsR: number,
  hMm: number,
): CavityModeInfo {
  const { epsEff, LeMm, WeMm } = cavityFootprint(WMm, LMm, epsR, hMm);

  const fIdealHz =
    (C0 / (2 * Math.sqrt(epsR))) *
    Math.hypot(m / (LMm * 1e-3), n / (WMm * 1e-3));
  const fCorrHz =
    (C0 / (2 * Math.sqrt(epsEff))) *
    Math.hypot(m / (LeMm * 1e-3), n / (WeMm * 1e-3));

  return {
    m,
    n,
    label: `TM${m}${n}`,
    fIdealGhz: fIdealHz / 1e9,
    fCorrGhz: fCorrHz / 1e9,
  };
}

/**
 * Return all non-trivial cavity modes (m, n in {0, 1, 2}, excluding (0, 0)), sorted by corrected frequency.
 */
export function listCavityModes(
  WMm: number,
  LMm: number,
  epsR: number,
  hMm: number,
): CavityModeInfo[] {
  const modes: CavityModeInfo[] = [];
  for (let m = 0; m <= 2; m++) {
    for (let n = 0; n <= 2; n++) {
      if (m === 0 && n === 0) continue;
      modes.push(cavityModeFrequency(m, n, WMm, LMm, epsR, hMm));
    }
  }
  return modes.sort((a, b) => a.fCorrGhz - b.fCorrGhz);
}

/**
 * Sample equivalent surface magnetic currents M_s = -2 (n_hat x z_hat) E_z along all four cavity walls.
 * Uses centered coordinates x in [-Le/2, Le/2], y in [-W/2, W/2] for far-field integration.
 */
export function cavityWallCurrents(
  m: number,
  n: number,
  WMm: number,
  LeMm: number,
  nSeg = 64,
): WallCurrentSample[] {
  const samples: WallCurrentSample[] = [];
  const dy = WMm / nSeg;
  const dx = LeMm / nSeg;

  // Wall x = 0 (centered x = -Le/2), n_hat = -x_hat -> -2(-x_hat x z_hat) Ez = -2 Ez y_hat
  for (let i = 0; i < nSeg; i++) {
    const y = -0.5 * WMm + (i + 0.5) * dy;
    const ez = cavityEz(m, n, 0, y, LeMm, WMm);
    samples.push({
      wall: 'x0',
      radiatingForTM10: true,
      xMm: -0.5 * LeMm,
      yMm: y,
      mx: 0,
      my: -2 * ez,
      dlMm: dy,
    });
  }

  // Wall x = Le (centered x = +Le/2), n_hat = +x_hat -> -2(+x_hat x z_hat) Ez = +2 Ez y_hat
  for (let i = 0; i < nSeg; i++) {
    const y = -0.5 * WMm + (i + 0.5) * dy;
    const ez = cavityEz(m, n, LeMm, y, LeMm, WMm);
    samples.push({
      wall: 'xL',
      radiatingForTM10: true,
      xMm: 0.5 * LeMm,
      yMm: y,
      mx: 0,
      my: 2 * ez,
      dlMm: dy,
    });
  }

  // Wall y = -W/2, n_hat = -y_hat -> -2(-y_hat x z_hat) Ez = +2 Ez x_hat
  for (let i = 0; i < nSeg; i++) {
    const xRaw = (i + 0.5) * dx;
    const ez = cavityEz(m, n, xRaw, -0.5 * WMm, LeMm, WMm);
    samples.push({
      wall: 'yNeg',
      radiatingForTM10: false,
      xMm: xRaw - 0.5 * LeMm,
      yMm: -0.5 * WMm,
      mx: 2 * ez,
      my: 0,
      dlMm: dx,
    });
  }

  // Wall y = +W/2, n_hat = +y_hat -> -2(+y_hat x z_hat) Ez = -2 Ez x_hat
  for (let i = 0; i < nSeg; i++) {
    const xRaw = (i + 0.5) * dx;
    const ez = cavityEz(m, n, xRaw, 0.5 * WMm, LeMm, WMm);
    samples.push({
      wall: 'yPos',
      radiatingForTM10: false,
      xMm: xRaw - 0.5 * LeMm,
      yMm: 0.5 * WMm,
      mx: -2 * ez,
      my: 0,
      dlMm: dx,
    });
  }

  return samples;
}

export type CavityWall = WallCurrentSample['wall'];
export type WallSelection = 'all' | 'radiating' | 'non-radiating' | ReadonlySet<CavityWall>;

/**
 * Evaluate complex far-field (E_theta, E_phi) and total field magnitude from discrete cavity wall
 * magnetic currents at (thetaRad, phiRad) for a given free-space wavelength lambda0Mm.
 * Matches closed-form D2-s4 for TM10 to < 1e-4 (P3), and gives < 1e-12 for non-radiating walls at theta=0 (P4).
 */
export function cavityFarFieldRaw(
  samples: WallCurrentSample[],
  thetaRad: number,
  phiRad: number,
  lambda0Mm: number,
  wallSelection: WallSelection = 'all',
): {
  eThetaRe: number;
  eThetaIm: number;
  ePhiRe: number;
  ePhiIm: number;
  mag: number;
} {
  const k0 = (2 * Math.PI) / lambda0Mm;
  const st = Math.sin(thetaRad);
  const ct = Math.cos(thetaRad);
  const cp = Math.cos(phiRad);
  const sp = Math.sin(phiRad);
  const kx = k0 * st * cp;
  const ky = k0 * st * sp;

  let fxRe = 0;
  let fxIm = 0;
  let fyRe = 0;
  let fyIm = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (wallSelection === 'radiating' && !s.radiatingForTM10) continue;
    if (wallSelection === 'non-radiating' && s.radiatingForTM10) continue;
    if (typeof wallSelection !== 'string' && !wallSelection.has(s.wall)) continue;
    const phase = kx * s.xMm + ky * s.yMm;
    const c = Math.cos(phase);
    const sn = Math.sin(phase);
    const wx = s.mx * s.dlMm;
    const wy = s.my * s.dlMm;
    if (wx !== 0) {
      fxRe += wx * c;
      fxIm += wx * sn;
    }
    if (wy !== 0) {
      fyRe += wy * c;
      fyIm += wy * sn;
    }
  }

  // E_theta = -sin(phi)*Fx + cos(phi)*Fy
  // E_phi   = -cos(theta)*cos(phi)*Fx - cos(theta)*sin(phi)*Fy
  const eThetaRe = -sp * fxRe + cp * fyRe;
  const eThetaIm = -sp * fxIm + cp * fyIm;
  const ePhiRe = -ct * cp * fxRe - ct * sp * fyRe;
  const ePhiIm = -ct * cp * fxIm - ct * sp * fyIm;

  const mag = Math.sqrt(
    eThetaRe * eThetaRe + eThetaIm * eThetaIm + ePhiRe * ePhiRe + ePhiIm * ePhiIm,
  );

  return { eThetaRe, eThetaIm, ePhiRe, ePhiIm, mag };
}

/**
 * At +z the aperture has zero propagation phase across all four walls.
 * Project onto x,y as in cavityFarFieldRaw(theta=0,phi=0), then choose the
 * TM10 left wall as the positive unit phasor. Common frequency factors are
 * divided out, so this is a field sum, not a cross-mode gain comparison.
 */
export function cavityBroadside(samples: WallCurrentSample[], WeMm: number) {
  const sum = (section: WallCurrentSample[]) => {
    let x = 0, y = 0;
    for (const sample of section) {
      x -= sample.my * sample.dlMm / (2 * WeMm);
      y += sample.mx * sample.dlMm / (2 * WeMm);
    }
    if (Math.abs(x) < 1e-12) x = 0;
    if (Math.abs(y) < 1e-12) y = 0;
    return { x, y, mag: Math.hypot(x, y) };
  };
  const wall = (key: CavityWall) => samples.filter(s => s.wall === key);
  const top = wall('yPos');
  return {
    byWall: { x0:sum(wall('x0')).x, xL:sum(wall('xL')).x, yPos:sum(top).y, yNeg:sum(wall('yNeg')).y },
    topLeft: sum(top.filter(s => s.xMm < 0)).y,
    topRight: sum(top.filter(s => s.xMm >= 0)).y,
    selected: (walls: ReadonlySet<CavityWall>) => sum(samples.filter(s => walls.has(s.wall))),
  };
}

/**
 * Sample xz, yz and diagonal cuts over theta in [-90°, +90°].
 * Normalize to the largest sample in these cuts unless given a fixed reference.
 */
export function cavityPatternCuts(
  m: number,
  n: number,
  WMm: number,
  LMm: number,
  epsR: number,
  hMm: number,
  wallSelection: WallSelection = 'all',
  nAngles = 181,
  referenceMag?: number,
): {
  anglesDeg: number[];
  ePlaneLin: number[];
  hPlaneLin: number[];
  diagonalLin: number[];
  maxMag: number;
  broadsideRelDb: number;
  fCorrGhz: number;
} {
  const modeInfo = cavityModeFrequency(m, n, WMm, LMm, epsR, hMm);
  const { LeMm, WeMm } = cavityFootprint(WMm, LMm, epsR, hMm);
  const lambda0Mm = (C0 / (modeInfo.fCorrGhz * 1e9)) * 1000;
  const samples = cavityWallCurrents(m, n, WeMm, LeMm, 64);

  const anglesDeg: number[] = [];
  const eRaw: number[] = [];
  const hRaw: number[] = [];
  const diagRaw: number[] = [];
  let maxMag = 0;

  for (let i = 0; i < nAngles; i++) {
    const deg = -90 + (180 * i) / (nAngles - 1);
    const th = (Math.abs(deg) * Math.PI) / 180;
    const phiE = deg >= 0 ? 0 : Math.PI;
    const phiH = deg >= 0 ? Math.PI / 2 : (3 * Math.PI) / 2;

    const fe = cavityFarFieldRaw(samples, th, phiE, lambda0Mm, wallSelection).mag;
    const fh = cavityFarFieldRaw(samples, th, phiH, lambda0Mm, wallSelection).mag;
    const fd = cavityFarFieldRaw(samples, th, deg >= 0 ? Math.PI / 4 : 5 * Math.PI / 4, lambda0Mm, wallSelection).mag;
    anglesDeg.push(deg);
    eRaw.push(fe);
    hRaw.push(fh);
    diagRaw.push(fd);
    if (fe > maxMag) maxMag = fe;
    if (fh > maxMag) maxMag = fh;
    if (fd > maxMag) maxMag = fd;
  }

  const peak = referenceMag ?? maxMag;
  const denom = peak > 1e-12 ? peak : 1;
  const ePlaneLin = eRaw.map((v) => v / denom);
  const hPlaneLin = hRaw.map((v) => v / denom);
  const broadsideMag = cavityFarFieldRaw(samples, 0, 0, lambda0Mm, wallSelection).mag / denom;
  const broadsideRelDb = broadsideMag > 1e-10 ? 20 * Math.log10(broadsideMag) : -200;

  return {
    anglesDeg,
    ePlaneLin,
    hPlaneLin,
    diagonalLin: diagRaw.map(v => v / denom),
    maxMag,
    broadsideRelDb,
    fCorrGhz: modeInfo.fCorrGhz,
  };
}
