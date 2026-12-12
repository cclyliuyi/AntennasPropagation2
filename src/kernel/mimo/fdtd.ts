/**
 * Real 1D Yee FDTD Engine + Numerical Dispersion Formula + Phase Velocity Measurement.
 * Spec §0.1 Iron Rule 2: S > 1 genuinely diverges with NO artificial clamping!
 * Freezes cleanly when max|Ey| > 1e6 and sets diverged = true.
 */

export interface DispersionMetrics {
  nLambda: number;
  courant: number;
  stable: boolean;
  vpOverC: number;
  relErrorPct: number;
  phaseErrDegPer10Lam: number;
  phaseErrDegOverDist: number;
}

/**
 * Exact 1D Yee FDTD numerical dispersion relation (Spec D4-s4):
 *   vp_tilde / c = pi / [ N_lambda * arcsin((1/S) * sin(pi * S / N_lambda)) ]
 */
export function fdtdDispersionFormula(
  nLambda: number,
  courant: number,
  distanceLambda = 20,
): DispersionMetrics {
  const stable = courant <= 1.0 + 1e-12;
  if (!stable) {
    return {
      nLambda,
      courant,
      stable: false,
      vpOverC: Number.NaN,
      relErrorPct: Number.NaN,
      phaseErrDegPer10Lam: Number.NaN,
      phaseErrDegOverDist: Number.NaN,
    };
  }
  const arg = Math.sin((Math.PI * courant) / nLambda) / courant;
  if (Math.abs(arg) >= 1) {
    return {
      nLambda,
      courant,
      stable: true,
      vpOverC: Number.NaN,
      relErrorPct: Number.NaN,
      phaseErrDegPer10Lam: Number.NaN,
      phaseErrDegOverDist: Number.NaN,
    };
  }
  const vpOverC = Math.PI / (nLambda * Math.asin(arg));
  const relErrorPct = (vpOverC - 1) * 100;
  // Phase lag after propagating D wavelengths: 360 * D * (c / vp_tilde - 1)
  const lagPerLam = 360 * (1 / vpOverC - 1);
  return {
    nLambda,
    courant,
    stable: true,
    vpOverC,
    relErrorPct,
    phaseErrDegPer10Lam: lagPerLam * 10,
    phaseErrDegOverDist: lagPerLam * distanceLambda,
  };
}

export type FdtdSourceType = 'pulse' | 'cw';

export interface Yee1DConfig {
  nLambda: number; // grid cells per wavelength
  courant: number; // S = c * dt / dx
  domainLambda: number; // total simulated domain length in wavelengths
  sourceType: FdtdSourceType;
  pulseCycles?: number; // Gaussian envelope width in carrier cycles (default 2.0)
}

/**
 * Real 1D Yee FDTD grid with 1st-order Mur Absorbing Boundary Conditions on both ends.
 * Normalized units: lambda = 1, c = 1, dx = 1 / nLambda, dt = S * dx, Hz_scaled = eta0 * Hz.
 */
export class Yee1D {
  readonly nLambda: number;
  readonly courant: number;
  readonly nx: number;
  readonly srcIdx: number;
  readonly sourceType: FdtdSourceType;
  readonly pulseCycles: number;
  readonly ey: Float64Array;
  readonly hz: Float64Array;

  stepCount = 0;
  diverged = false;
  divergedAtStep = -1;
  maxAbsE = 0;

  // Snapshot before blowup so UI can display frozen pre-explosion waveform cleanly
  lastFiniteEy: Float64Array;

  private murCoef: number;
  private eyPrevLeft1 = 0;
  private eyPrevLeft0 = 0;
  private eyPrevRightN2 = 0;
  private eyPrevRightN1 = 0;

  constructor(cfg: Yee1DConfig) {
    this.nLambda = Math.max(4, Math.round(cfg.nLambda));
    this.courant = cfg.courant;
    this.sourceType = cfg.sourceType;
    this.pulseCycles = cfg.pulseCycles ?? 2.0;

    // Add 3 wavelengths left margin and 4 wavelengths right buffer beyond observation distance
    const totalLam = Math.max(10, cfg.domainLambda + 7);
    this.nx = Math.min(4000, Math.round(totalLam * this.nLambda));
    this.srcIdx = Math.round(3 * this.nLambda);
    this.ey = new Float64Array(this.nx);
    this.hz = new Float64Array(this.nx);
    this.lastFiniteEy = new Float64Array(this.nx);
    this.murCoef = (this.courant - 1) / (this.courant + 1);
  }

  /** Normalized time t in wave periods (since c = 1, lambda = 1 -> T = 1). */
  get timePeriods(): number {
    return (this.stepCount * this.courant) / this.nLambda;
  }

  /** Source value at normalized time t (in periods). */
  sourceValue(t: number): number {
    if (this.sourceType === 'cw') {
      // Smooth 1-period ramp-on to suppress high-frequency startup transients
      const ramp = t < 1.5 ? 0.5 * (1 - Math.cos((Math.PI * t) / 1.5)) : 1;
      return ramp * Math.sin(2 * Math.PI * t);
    }
    const t0 = 3.2 * this.pulseCycles;
    const sigma = 0.85 * this.pulseCycles;
    const u = (t - t0) / sigma;
    if (Math.abs(u) > 7) return 0;
    return Math.exp(-0.5 * u * u) * Math.sin(2 * Math.PI * (t - t0));
  }

  /**
   * Exact analytical right-traveling solution E_analytic(x, t) for comparison overlay.
   * For a soft source injected at srcIdx via Ey[srcIdx] += 2 * S * f(t) / 2, wait:
   * A soft point source Ey[i0] += S * f(n*dt) splits equally into left and right waves
   * each with amplitude 0.5 * f(t - |x - x0|/c) in continuous limit;
   * calibrating injection amplitude by (2 * courant) produces unit right-going amplitude!
   */
  analyticalAt(cellIdx: number): number {
    const distLam = Math.abs(cellIdx - this.srcIdx) / this.nLambda;
    const tDelayed = this.timePeriods - distLam;
    if (tDelayed <= 0) return 0;
    return this.sourceValue(tDelayed);
  }

  /** Advance one Yee time step. NO artificial clamping on S > 1! */
  step(): void {
    if (this.diverged) return;

    const S = this.courant;
    const nx = this.nx;
    const ey = this.ey;
    const hz = this.hz;

    // Save previous finite field before potentially blowing up
    this.lastFiniteEy.set(ey);

    // 1. Update Hz^{n+1/2}(i+1/2)
    for (let i = 0; i < nx - 1; i++) {
      hz[i] -= S * (ey[i + 1] - ey[i]);
    }

    // Save boundary values at time n for 1st-order Mur ABC
    this.eyPrevLeft0 = ey[0];
    this.eyPrevLeft1 = ey[1];
    this.eyPrevRightN2 = ey[nx - 2];
    this.eyPrevRightN1 = ey[nx - 1];

    // 2. Update Ey^{n+1}(i) for interior cells
    for (let i = 1; i < nx - 1; i++) {
      ey[i] -= S * (hz[i] - hz[i - 1]);
    }

    // 3. Soft source injection at srcIdx (calibrated so right-traveling wave has unit peak)
    const tNext = ((this.stepCount + 1) * S) / this.nLambda;
    ey[this.srcIdx] += 2 * S * this.sourceValue(tNext);

    // 4. 1st-order Mur ABC at i = 0 and i = nx - 1
    ey[0] = this.eyPrevLeft1 + this.murCoef * (ey[1] - this.eyPrevLeft0);
    ey[nx - 1] = this.eyPrevRightN2 + this.murCoef * (ey[nx - 2] - this.eyPrevRightN1);

    this.stepCount++;

    // 5. Check genuine CFL divergence
    let peak = 0;
    for (let i = 0; i < nx; i++) {
      const a = Math.abs(ey[i]);
      if (!Number.isFinite(a) || a > 1e6) {
        this.diverged = true;
        this.divergedAtStep = this.stepCount;
        this.maxAbsE = Number.isFinite(a) ? a : 1e9;
        return;
      }
      if (a > peak) peak = a;
    }
    this.maxAbsE = peak;
  }

  run(steps: number): void {
    for (let s = 0; s < steps && !this.diverged; s++) {
      this.step();
    }
  }
}

/**
 * Measure actual numerical phase velocity vp_tilde / c directly from running 1D Yee FDTD
 * in CW steady state, fitting unwrapped phase slope over x in [5*lambda, 15*lambda]
 * via least squares (Spec §9.2 & Property Test P7).
 */
export function measureFdtdPhaseVelocity(
  nLambda: number,
  courant: number,
): {
  vpMeasured: number;
  vpFormula: number;
  relDiff: number;
  diverged: boolean;
} {
  const formula = fdtdDispersionFormula(nLambda, courant, 20);
  if (courant > 1.0 + 1e-12) {
    const sim = new Yee1D({ nLambda, courant, domainLambda: 18, sourceType: 'cw' });
    sim.run(600);
    return {
      vpMeasured: Number.NaN,
      vpFormula: Number.NaN,
      relDiff: Number.NaN,
      diverged: sim.diverged,
    };
  }

  // Domain >= 24 lambda so wave settles completely over [5*lambda, 15*lambda] before reaching boundary
  const sim = new Yee1D({ nLambda, courant, domainLambda: 22, sourceType: 'cw' });
  const stepsPerPeriod = nLambda / courant;
  // Warm up for 22 periods so [5*lam, 15*lam] is purely steady-state sinusoidal
  const warmupSteps = Math.ceil(22 * stepsPerPeriod);
  sim.run(warmupSteps);

  // Accumulate exact DFT phasor over 2 full wave periods for cells in [5*lam, 15*lam]
  const iStart = sim.srcIdx + Math.round(5 * nLambda);
  const iEnd = sim.srcIdx + Math.round(15 * nLambda);
  const count = iEnd - iStart + 1;
  const reSum = new Float64Array(count);
  const imSum = new Float64Array(count);

  const sampleSteps = Math.max(8, Math.round(2 * stepsPerPeriod));
  for (let s = 0; s < sampleSteps; s++) {
    sim.step();
    const ang = 2 * Math.PI * sim.timePeriods;
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    for (let k = 0; k < count; k++) {
      const val = sim.ey[iStart + k];
      reSum[k] += val * c;
      imSum[k] -= val * sn; // exp(-j omega t)
    }
  }

  // Unwrap phase along space: for right-traveling wave exp(j(wt - kx)), DFT phase decreases with x
  const phases = new Float64Array(count);
  let prev = Math.atan2(imSum[0], reSum[0]);
  phases[0] = prev;
  for (let k = 1; k < count; k++) {
    let p = Math.atan2(imSum[k], reSum[k]);
    let diff = p - prev;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    phases[k] = phases[k - 1] + diff;
    prev = p;
  }

  // Linear least-squares fit of phases[k] vs k
  let meanK = 0;
  let meanP = 0;
  for (let k = 0; k < count; k++) {
    meanK += k;
    meanP += phases[k];
  }
  meanK /= count;
  meanP /= count;

  let num = 0;
  let den = 0;
  for (let k = 0; k < count; k++) {
    const dk = k - meanK;
    num += dk * (phases[k] - meanP);
    den += dk * dk;
  }
  const kTildeDx = Math.abs(num / den); // radians per cell
  const kExactDx = (2 * Math.PI) / nLambda;
  const vpMeasured = kExactDx / kTildeDx;
  const relDiff = Math.abs(vpMeasured - formula.vpOverC) / formula.vpOverC;

  return {
    vpMeasured,
    vpFormula: formula.vpOverC,
    relDiff,
    diverged: sim.diverged,
  };
}
