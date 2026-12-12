/**
 * Chapter 12 Fading Channel BER, Diversity (MRC / Selection Combining) & Monte Carlo Verifier
 * Reference: Spec §8 S6, §9.1–9.2, D5, Appendix A G-10, P8
 * Reuses integrateGL from core/special.ts, createRng from core/prng.ts, erfc from shadow.ts.
 */

import { createRng } from '../core/prng.ts';
import { integrateGL } from '../core/special.ts';
import { erfc } from './shadow.ts';

export type BerCurveType = 'awgn' | 'rayleigh' | 'rician' | 'mrc' | 'sc';
export type ModulationId = 'bpsk' | 'qpsk' | 'qam16';

function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const m = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= m; i++) {
    res = (res * (n - m + i)) / i;
  }
  return res;
}

/**
 * Coherent BPSK BER in AWGN: P_b = Q(sqrt(2 * gamma)) = 0.5 * erfc(sqrt(gamma)).
 */
export function bpskAwgn(gammaLin: number): number {
  if (gammaLin <= 0) return 0.5;
  // For very large gammaLin > 60, asymptotic 0.5 * exp(-gamma) / sqrt(pi * gamma) avoids underflow to 0 when inspecting G-10 (20 dB = 100)
  if (gammaLin > 25) {
    return (0.5 * Math.exp(-gammaLin)) / Math.sqrt(Math.PI * gammaLin) * (1 - 1 / (2 * gammaLin));
  }
  return 0.5 * erfc(Math.sqrt(gammaLin));
}

/**
 * Coherent BPSK average BER in flat Rayleigh fading (D5-s3):
 * P_b = 0.5 * (1 - sqrt(gammaBar / (1 + gammaBar))).
 */
export function bpskRayleigh(gammaBarLin: number): number {
  if (gammaBarLin <= 0) return 0.5;
  const mu = Math.sqrt(gammaBarLin / (1 + gammaBarLin));
  // Use 1 - mu = 1 / ((1 + gammaBar) * (1 + mu)) for full accuracy at very high SNR!
  return 0.5 / ((1 + gammaBarLin) * (1 + mu));
}

/**
 * Coherent BPSK average BER with L-branch i.i.d. Rayleigh Maximal Ratio Combining (D5-s5):
 * gammaBarPerBranch is the average SNR per diversity branch (matching G-10!).
 */
export function bpskMrc(gammaBarPerBranchLin: number, L: number): number {
  const branches = Math.max(1, Math.round(L));
  if (branches === 1) return bpskRayleigh(gammaBarPerBranchLin);
  if (gammaBarPerBranchLin <= 0) return 0.5;

  const mu = Math.sqrt(gammaBarPerBranchLin / (1 + gammaBarPerBranchLin));
  // 0.5 * (1 - mu) computed without cancellation
  const p = 0.5 / ((1 + gammaBarPerBranchLin) * (1 + mu));
  const q = 0.5 * (1 + mu);

  let sum = 0;
  let qPow = 1;
  for (let k = 0; k < branches; k++) {
    sum += binomial(branches - 1 + k, k) * qPow;
    qPow *= q;
  }
  return Math.pow(p, branches) * sum;
}

/**
 * Coherent BPSK average BER in Rician fading via Craig's exact MGF integral (64-pt Gauss-Legendre on [0, pi/2]):
 * P_b = (1/pi) * int_0^(pi/2) M_gamma(-1 / sin^2(theta)) dtheta
 * where M_gamma(-s) = ((1+K)/(1+K+s*g)) * exp(-K*s*g / (1+K+s*g)).
 * Exact to < 1e-12 for ALL K (from -Infinity to +60 dB) and ALL SNR!
 */
export function bpskRician(gammaBarLin: number, kDb: number): number {
  if (gammaBarLin <= 0) return 0.5;
  if (!Number.isFinite(kDb) || kDb <= -60) return bpskRayleigh(gammaBarLin);
  if (kDb >= 60) return bpskAwgn(gammaBarLin);

  const K = Math.pow(10, kDb / 10);
  const onePlusK = 1 + K;

  const integrand = (theta: number): number => {
    const s = Math.sin(theta);
    const sin2 = s * s;
    if (sin2 < 1e-18) return 0;
    const denom = onePlusK * sin2 + gammaBarLin;
    const mgf = ((onePlusK * sin2) / denom) * Math.exp((-K * gammaBarLin) / denom);
    return mgf;
  };

  // 4 panels of 16-pt GL = 64 quadrature points on [0, pi/2]
  return integrateGL(integrand, 0, Math.PI / 2, 4) / Math.PI;
}

/**
 * Coherent BPSK average BER with L-branch i.i.d. Rayleigh Selection Combining (SC):
 * Exact closed form: L * sum_{k=0}^{L-1} (-1)^k * C(L-1, k) / (k+1) * 0.5 * (1 - sqrt(g / (g + k + 1))).
 */
export function bpskSelectionCombining(gammaBarPerBranchLin: number, L: number): number {
  const branches = Math.max(1, Math.round(L));
  if (branches === 1) return bpskRayleigh(gammaBarPerBranchLin);
  if (gammaBarPerBranchLin <= 0) return 0.5;

  // Use Craig's integral for high SNR numerical stability when alternating binomial terms cancel
  const integrand = (theta: number): number => {
    const s = Math.sin(theta);
    const sin2 = s * s;
    if (sin2 < 1e-18) return 0;
    // MGF of max of L i.i.d. Exp(1/g): M(-u) = L! / prod_{m=1}^L (m + u*g)
    const ug = gammaBarPerBranchLin / sin2;
    let prod = 1;
    for (let m = 1; m <= branches; m++) {
      prod *= m / (m + ug);
    }
    return prod;
  };
  return integrateGL(integrand, 0, Math.PI / 2, 4) / Math.PI;
}

/**
 * Evaluate BER for any curve + modulation (BPSK exact; QPSK same bit-energy SNR as BPSK; 16-QAM standard Gray approximation).
 */
export function evaluateBer(params: {
  curve: BerCurveType;
  snrDb: number; // average SNR per bit (per branch if axisMode='per_branch', or total if axisMode='total')
  L?: number;
  kDb?: number;
  modulation?: ModulationId;
  axisMode?: 'per_branch' | 'total';
}): number {
  const {
    curve,
    snrDb,
    L = 1,
    kDb = 6,
    modulation = 'bpsk',
    axisMode = 'per_branch',
  } = params;

  const effL = curve === 'mrc' || curve === 'sc' ? Math.max(1, Math.round(L)) : 1;
  // Convert total SNR to per-branch SNR when requested
  const perBranchDb = axisMode === 'total' && effL > 1 ? snrDb - 10 * Math.log10(effL) : snrDb;
  const gLin = Math.pow(10, perBranchDb / 10);

  // 16-QAM Gray-coded approximate equivalent SNR scaling: P_b ≈ (3/4) * Q(sqrt(4/5 * gamma_b))
  const scale = modulation === 'qam16' ? 0.4 : 1.0;
  const mult = modulation === 'qam16' ? 0.75 : 1.0;
  const gEff = gLin * scale;

  let base: number;
  if (curve === 'awgn') base = bpskAwgn(gEff);
  else if (curve === 'rayleigh') base = bpskRayleigh(gEff);
  else if (curve === 'rician') base = bpskRician(gEff, kDb);
  else if (curve === 'mrc') base = bpskMrc(gEff, effL);
  else base = bpskSelectionCombining(gEff, effL);

  return Math.min(0.5, mult * base);
}

/**
 * Invert BER curve to find required SNR (dB) to achieve targetBer (e.g. 1e-3).
 */
export function snrForTargetBerDb(params: {
  targetBer: number;
  curve: BerCurveType;
  L?: number;
  kDb?: number;
  modulation?: ModulationId;
  axisMode?: 'per_branch' | 'total';
}): number {
  const target = Math.max(1e-12, Math.min(0.49, params.targetBer));
  let lo = -15;
  let hi = 90;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const ber = evaluateBer({ ...params, snrDb: mid });
    if (ber > target) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Seeded Monte Carlo bit-error simulation (BPSK) to verify closed-form curves (Iron Rule #1, S6).
 */
export function monteCarloBer(params: {
  seed: number;
  curve: BerCurveType;
  snrDb: number;
  nBits: number;
  L?: number;
  kDb?: number;
  axisMode?: 'per_branch' | 'total';
}): { ber: number; errors: number; nBits: number; ci95Half: number } {
  const { seed, curve, snrDb, nBits, L = 1, kDb = 6, axisMode = 'per_branch' } = params;
  const effL = curve === 'mrc' || curve === 'sc' ? Math.max(1, Math.round(L)) : 1;
  const perBranchDb = axisMode === 'total' && effL > 1 ? snrDb - 10 * Math.log10(effL) : snrDb;
  const gBar = Math.pow(10, perBranchDb / 10);
  const rng = createRng(seed);

  const hasLos = curve === 'rician' && Number.isFinite(kDb) && kDb > -60;
  const K = hasLos ? Math.pow(10, kDb / 10) : 0;
  const losAmp = hasLos ? Math.sqrt(K / (K + 1)) : 0;
  const scatStd = hasLos ? Math.sqrt(0.5 / (K + 1)) : Math.SQRT1_2;

  // For coherent BPSK with instantaneous SNR gamma, bit error occurs if N(0, 1) > sqrt(2 * gamma).
  let errors = 0;
  for (let i = 0; i < nBits; i++) {
    let gammaInst = gBar;
    if (curve === 'rayleigh') {
      const [xr, xi] = rng.randnComplex();
      gammaInst = gBar * (xr * xr + xi * xi);
    } else if (curve === 'rician') {
      const xr = losAmp + scatStd * rng.randn();
      const xi = scatStd * rng.randn();
      gammaInst = gBar * (xr * xr + xi * xi);
    } else if (curve === 'mrc') {
      let sum = 0;
      for (let b = 0; b < effL; b++) {
        const [xr, xi] = rng.randnComplex();
        sum += xr * xr + xi * xi;
      }
      gammaInst = gBar * sum;
    } else if (curve === 'sc') {
      let best = 0;
      for (let b = 0; b < effL; b++) {
        const [xr, xi] = rng.randnComplex();
        const p = xr * xr + xi * xi;
        if (p > best) best = p;
      }
      gammaInst = gBar * best;
    }
    const noise = rng.randn();
    if (noise > Math.sqrt(2 * gammaInst)) errors++;
  }

  const ber = errors / Math.max(1, nBits);
  const ci95Half = 1.96 * Math.sqrt((ber * (1 - ber)) / Math.max(1, nBits));
  return { ber, errors, nBits, ci95Half };
}
