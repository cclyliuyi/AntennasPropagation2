// Effective Aperture, Effective Length, Aperture Limit, and Noise Temperature (Spec §9.1–9.2)

import { C0, ETA0, K_BOLTZMANN } from '../constants.ts';
import { integrateGL } from '../core/special.ts';
import { evaluatePatternPower, type PatternSpec } from './library.ts';
import { computeDirectivity } from './directivity.ts';

export const T0_KELVIN = 290;
/** Exact thermal noise spectral density at 290 K in dBm/Hz (~ -173.9752 dBm/Hz) */
export const KT0_DBM_HZ = 10 * Math.log10(K_BOLTZMANN * T0_KELVIN * 1000);

/** Effective aperture Ae = (lambda^2 / 4pi) * G_linear */
export function effectiveAperture(gainLinear: number, wavelengthM: number): number {
  return ((wavelengthM * wavelengthM) / (4 * Math.PI)) * gainLinear;
}

/** Gain from circular or general physical aperture: G = eta_ap * (4*pi*A / lambda^2) */
export function gainFromApertureArea(
  areaM2: number,
  wavelengthM: number,
  etaAp = 0.6,
): { gainLinear: number; gainDbi: number; aeM2: number } {
  const aeM2 = areaM2 * etaAp;
  const gainLinear = (4 * Math.PI * aeM2) / (wavelengthM * wavelengthM);
  const gainDbi = 10 * Math.log10(Math.max(1e-12, gainLinear));
  return { gainLinear, gainDbi, aeM2 };
}

/** Gain and HPBW estimate (~70*lambda/Da) from circular dish diameter */
export function circularDishGain(
  diamM: number,
  freqHz: number,
  etaAp = 0.6,
): { areaM2: number; aeM2: number; gainLinear: number; gainDbi: number; hpbwEstDeg: number } {
  const lam = C0 / freqHz;
  const areaM2 = Math.PI * 0.25 * diamM * diamM;
  const { gainLinear, gainDbi, aeM2 } = gainFromApertureArea(areaM2, lam, etaAp);
  const hpbwEstDeg = Math.min(180, (70 * lam) / Math.max(1e-6, diamM));
  return { areaM2, aeM2, gainLinear, gainDbi, hpbwEstDeg };
}

/** Physical aperture directivity limit (eta_ap = 1) for Workshop Physics Interceptor (§10.7.2) */
export function apertureLimit(freqGhz: number, areaM2: number, targetGainDbi?: number) {
  const lam = C0 / (freqGhz * 1e9);
  const dMaxLin = (4 * Math.PI * areaM2) / (lam * lam);
  const dMaxDbi = 10 * Math.log10(Math.max(1e-12, dMaxLin));
  const eqDiamM = 2 * Math.sqrt(areaM2 / Math.PI);
  const hpbwDegEst = Math.min(180, (70 * lam) / Math.max(1e-6, eqDiamM));
  const feasible = targetGainDbi === undefined ? true : targetGainDbi <= dMaxDbi + 0.05;
  return {
    wavelengthM: lam,
    dMaxLin,
    dMaxDbi,
    hpbwDegEst,
    feasible,
  };
}

/**
 * Receive power reconciliation for canonical antennas (Spec §3.5, G-10, P7):
 * Verifies |V_oc|^2 / (8 R_r) === S * A_e
 */
export function receiveReconciliation(params: {
  antenna: 'hertz' | 'halfwave';
  freqHz: number;
  eFieldPeakVm: number;
  hertzEllLambda?: number;
  plf?: number;
  ecd?: number;
}): {
  wavelengthM: number;
  powerDensityWm2: number;
  directivity: number;
  rrOhm: number;
  heM: number;
  vocV: number;
  aeM2: number;
  aeLambda2: number;
  prByVoltageW: number;
  prByApertureW: number;
  relDiff: number;
} {
  const lam = C0 / params.freqHz;
  const plf = params.plf ?? 1;
  const ecd = params.ecd ?? 1;
  const S = (params.eFieldPeakVm * params.eFieldPeakVm) / (2 * ETA0);

  let directivity: number;
  let rrOhm: number;
  let heM: number;

  if (params.antenna === 'hertz') {
    const ellLam = params.hertzEllLambda ?? 0.02;
    directivity = 1.5;
    // R_r = eta0 * (2*pi/3) * (ell/lam)^2
    rrOhm = ETA0 * ((2 * Math.PI) / 3) * ellLam * ellLam;
    heM = ellLam * lam;
  } else {
    // Half-wave dipole exact: Omega_A from quadrature, R_r = eta0 * Omega_A / (4*pi^2) (~73.0793 Ohm)
    const dirRes = computeDirectivity({ id: 'halfwave', placement: 'wire' });
    directivity = dirRes.directivity;
    rrOhm = (ETA0 * dirRes.omegaASr) / (4 * Math.PI * Math.PI);
    heM = lam / Math.PI;
  }

  const vocV = params.eFieldPeakVm * heM * Math.sqrt(plf);
  // Including radiation efficiency ecd: R_A = R_r / ecd, so P_r = |Voc|^2 / (8 R_A) = ecd * |Voc|^2 / (8 R_r)
  const prByVoltageW = (ecd * vocV * vocV) / (8 * rrOhm);
  const aeM2 = effectiveAperture(ecd * directivity, lam);
  const prByApertureW = S * aeM2 * plf;
  const relDiff = Math.abs(prByVoltageW - prByApertureW) / Math.max(1e-30, prByApertureW);

  return {
    wavelengthM: lam,
    powerDensityWm2: S,
    directivity,
    rrOhm,
    heM,
    vocV,
    aeM2,
    aeLambda2: aeM2 / (lam * lam),
    prByVoltageW,
    prByApertureW,
    relDiff,
  };
}

/** Receiver Noise Figure (dB) -> Equivalent Noise Temperature T_e = (F - 1) * T0 */
export function nfToTemp(nfDb: number, t0 = T0_KELVIN): number {
  const F = Math.pow(10, nfDb / 10);
  return (F - 1) * t0;
}

/** Equivalent Noise Temperature -> Noise Figure (dB) */
export function tempToNf(teK: number, t0 = T0_KELVIN): number {
  return 10 * Math.log10(1 + Math.max(0, teK) / t0);
}

/** Lossy antenna output temperature T_a = e_cd * T_A + (1 - e_cd) * T_0 */
export function lossyAntennaTemp(taK: number, ecd: number, t0 = T0_KELVIN): number {
  const e = Math.max(0, Math.min(1, ecd));
  return e * taK + (1 - e) * t0;
}

/** System noise temperature T_sys = T_a + T_rx */
export function systemNoiseTemp(taK: number, ecd: number, nfDb: number, t0 = T0_KELVIN): {
  tAntennaOutK: number;
  tRxK: number;
  tSysK: number;
} {
  const tAntennaOutK = lossyAntennaTemp(taK, ecd, t0);
  const tRxK = nfToTemp(nfDb, t0);
  return { tAntennaOutK, tRxK, tSysK: tAntennaOutK + tRxK };
}

/** Thermal noise power N = k * T_sys * B (in W and dBm) */
export function noisePower(tSysK: number, bwHz: number): {
  nW: number;
  nDbm: number;
  n0DbmHz: number;
} {
  const t = Math.max(1e-3, tSysK);
  const b = Math.max(1e-3, bwHz);
  const n0W = K_BOLTZMANN * t;
  const nW = n0W * b;
  const n0DbmHz = 10 * Math.log10(n0W * 1000);
  const nDbm = 10 * Math.log10(nW * 1000);
  return { nW, nDbm, n0DbmHz };
}

/** Antenna figure of merit G/T in dB/K */
export function gOverT(gainDbi: number, tSysK: number): number {
  return gainDbi - 10 * Math.log10(Math.max(1e-3, tSysK));
}

/**
 * Simplified two-layer sky/ground brightness temperature integration (Spec §8 S6):
 * Beam axis pointed at elevation angle elevDeg (0° = horizon, 90° = zenith).
 * Sky above horizon has T_sky (default 10 K), ground below horizon has T_ground (default 290 K).
 */
export function integrateSkyGroundAntennaTemp(params: {
  patternSpec: PatternSpec;
  elevDeg: number;
  tSkyK?: number;
  tGroundK?: number;
}): { taK: number; skyFraction: number; groundFraction: number } {
  const tSky = params.tSkyK ?? 10;
  const tGnd = params.tGroundK ?? 290;
  const elRad = (Math.max(-90, Math.min(90, params.elevDeg)) * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  const sinEl = Math.sin(elRad);

  // Use aperture-placed pattern where main beam is along +z_ant.
  // Rotate antenna +z_ant to elevation elRad above horizon (+z_world is zenith):
  // z_world = cos(theta_ant)*sin(el) + sin(theta_ant)*cos(phi_ant)*cos(el)
  // Sky if z_world >= 0, else Ground.
  const spec: PatternSpec = { ...params.patternSpec, placement: 'aperture' };
  const dir = computeDirectivity(spec);

  const nPhi = 36;
  const dPhi = (2 * Math.PI) / nPhi;
  let skyIntegral = 0;

  for (let ip = 0; ip < nPhi; ip++) {
    const phi = (ip + 0.5) * dPhi;
    const cosPhi = Math.cos(phi);
    skyIntegral +=
      integrateGL(
        (th) => {
          const zWorld = Math.cos(th) * sinEl + Math.sin(th) * cosPhi * cosEl;
          if (zWorld < 0) return 0;
          return evaluatePatternPower(spec, th, phi) * Math.sin(th);
        },
        0,
        Math.PI,
        6,
      ) * dPhi;
  }

  const skyFraction = Math.max(0, Math.min(1, skyIntegral / dir.omegaASr));
  const groundFraction = 1 - skyFraction;
  const taK = skyFraction * tSky + groundFraction * tGnd;
  return { taK, skyFraction, groundFraction };
}
