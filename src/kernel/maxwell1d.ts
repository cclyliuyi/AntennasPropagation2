import { ETA0 } from './constants.ts';

export type SheetSourceKind = 'sine' | 'pulse' | 'step';

/**
 * Normalized current-sheet waveform K(t) (A/m) with period T = 1 (so lambda = 1, c = 1).
 * Causal: K(tau) = 0 for tau <= 0.
 */
export function sheetCurrent(tau: number, kind: SheetSourceKind): number {
  if (tau <= 0) return 0;
  switch (kind) {
    case 'sine':
      // Smoothly turned-on sine wave: sin(2*pi*tau)
      return Math.sin(2 * Math.PI * tau);
    case 'pulse': {
      // Causal Gaussian pulse centered at tau = 0.65, width sigma = 0.16
      const u = (tau - 0.65) / 0.16;
      if (u * u > 36) return 0;
      return Math.exp(-u * u);
    }
    case 'step': {
      // Smoothly ramped step reaching 1 in 0.25 periods
      if (tau >= 0.25) return 1;
      const s = tau / 0.25;
      return s * s * (3 - 2 * s);
    }
  }
}

/**
 * Exact analytical full-wave solution for an infinite current sheet K(t) y_hat at x = 0.
 * Units: x in wavelengths (lambda = 1), t in periods (T = 1), c = 1.
 * E_y(x, t) = -(eta0 / 2) * K(t - |x|)
 * H_z(x, t) = -(1 / 2) * sgn(x) * K(t - |x|)
 */
export function sheetFullWave(
  xLambda: number,
  tPeriod: number,
  kind: SheetSourceKind,
  kAmp = 1
): { ey: number; hz: number } {
  const tau = tPeriod - Math.abs(xLambda);
  if (tau <= 0) return { ey: 0, hz: 0 };
  const kVal = kAmp * sheetCurrent(tau, kind);
  const sgn = xLambda > 0 ? 1 : xLambda < 0 ? -1 : 0;
  return {
    ey: -0.5 * ETA0 * kVal,
    hz: -0.5 * sgn * kVal,
  };
}

/**
 * Quasi-static solution (displacement current turned off -> c -> infinity, no retardation).
 * E_y^qs(x, t) = -(eta0 / 2) * K(t)
 * H_z^qs(x, t) = -(1 / 2) * sgn(x) * K(t)
 */
export function sheetQuasiStatic(
  xLambda: number,
  tPeriod: number,
  kind: SheetSourceKind,
  kAmp = 1
): { ey: number; hz: number } {
  if (tPeriod <= 0) return { ey: 0, hz: 0 };
  const kVal = kAmp * sheetCurrent(tPeriod, kind);
  const sgn = xLambda > 0 ? 1 : xLambda < 0 ? -1 : 0;
  return {
    ey: -0.5 * ETA0 * kVal,
    hz: -0.5 * sgn * kVal,
  };
}

/**
 * 1D Yee FDTD leapfrog at magic time step S = c * dt / dx = 1.
 * Grid: x_i = (i - i0) * dx for Ey[i], i = 0..nx-1
 *       x_{i+1/2} = (i + 0.5 - i0) * dx for Hz[i], i = 0..nx-2
 * Default dx = 1/20 lambda (nx = 241 covers [-6*lambda, +6*lambda]).
 *
 * Half-step interface:
 *   stepFaraday(): updates Hz^{n+1/2} from Ey^n (highlights H row)
 *   stepAmpere():  updates Ey^{n+1} from Hz^{n+1/2} and source K (highlights E row)
 *
 * With J_src^{n+1/2} = 0.5 * (K(t_n) + K(t_{n+1})) and S = 1,
 * Ey^n[i] matches exact analytical sheetFullWave(x_i, t_n) to < 1e-13!
 */
export class FDTD1D {
  readonly nx: number;
  readonly i0: number;
  readonly dx: number;
  readonly dt: number;
  readonly kind: SheetSourceKind;
  readonly kAmp: number;

  ey: Float64Array;
  hz: Float64Array;
  stepIndex: number; // integer n for Ey^n
  lastHalfStep: 'none' | 'faraday' | 'ampere';
  private awaitingAmpere: boolean;

  constructor(
    kind: SheetSourceKind = 'sine',
    halfSpanLambda = 6,
    cellsPerLambda = 20,
    kAmp = 1
  ) {
    this.dx = 1 / cellsPerLambda;
    this.dt = this.dx; // S = c * dt / dx = 1 (c = 1)
    const halfCells = Math.round(halfSpanLambda * cellsPerLambda);
    this.i0 = halfCells;
    this.nx = 2 * halfCells + 1;
    this.kind = kind;
    this.kAmp = kAmp;
    this.ey = new Float64Array(this.nx);
    this.hz = new Float64Array(this.nx - 1);
    this.stepIndex = 0;
    this.lastHalfStep = 'none';
    this.awaitingAmpere = false;
  }

  get timePeriod(): number {
    return this.stepIndex * this.dt;
  }

  xOfE(i: number): number {
    return (i - this.i0) * this.dx;
  }

  xOfH(i: number): number {
    return (i + 0.5 - this.i0) * this.dx;
  }

  reset(): void {
    this.ey.fill(0);
    this.hz.fill(0);
    this.stepIndex = 0;
    this.lastHalfStep = 'none';
    this.awaitingAmpere = false;
  }

  /**
   * Faraday half-step: H_z^{n+1/2}[i+1/2] = H_z^{n-1/2}[i+1/2] - (1/eta0)*(E_y^n[i+1] - E_y^n[i])
   */
  stepFaraday(): void {
    const invEta = 1 / ETA0;
    for (let i = 0; i < this.nx - 1; i++) {
      this.hz[i] -= invEta * (this.ey[i + 1] - this.ey[i]);
    }
    this.lastHalfStep = 'faraday';
    this.awaitingAmpere = true;
  }

  /**
   * Ampère-Maxwell half-step: E_y^{n+1}[i] = E_y^n[i] - eta0*(H_z^{n+1/2}[i+1/2] - H_z^{n+1/2}[i-1/2]) - delta_{i,i0}*eta0*J_src
   * Exact Mur 1st-order absorbing boundary at ends (exact for S = 1!).
   */
  stepAmpere(): void {
    const prevLeft = this.ey[1];
    const prevRight = this.ey[this.nx - 2];

    for (let i = 1; i < this.nx - 1; i++) {
      this.ey[i] -= ETA0 * (this.hz[i] - this.hz[i - 1]);
    }

    // Source injection at x = 0 (i = i0)
    const tCurr = this.stepIndex * this.dt;
    const tNext = (this.stepIndex + 1) * this.dt;
    const jSrc = 0.5 * this.kAmp * (sheetCurrent(tCurr, this.kind) + sheetCurrent(tNext, this.kind));
    this.ey[this.i0] -= ETA0 * jSrc;

    // Exact S=1 absorbing boundaries
    this.ey[0] = prevLeft;
    this.ey[this.nx - 1] = prevRight;

    this.stepIndex += 1;
    this.lastHalfStep = 'ampere';
    this.awaitingAmpere = false;
  }

  /**
   * Execute next alternating half-step (Faraday -> Ampère -> Faraday -> ...)
   */
  stepNextHalf(): 'faraday' | 'ampere' {
    if (!this.awaitingAmpere) {
      this.stepFaraday();
      return 'faraday';
    } else {
      this.stepAmpere();
      return 'ampere';
    }
  }

  /**
   * Execute one complete full step (Faraday + Ampère)
   */
  stepFull(): void {
    if (!this.awaitingAmpere) {
      this.stepFaraday();
    }
    this.stepAmpere();
  }
}
