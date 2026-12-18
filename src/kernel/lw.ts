import { C0, E_CHARGE, EPS0 } from './constants.ts';

export type MotionPreset =
  | 'stationary'
  | 'uniform'
  | 'kick'
  | 'brake'
  | 'oscillate'
  | 'pulse'
  | 'manual';

export interface Trajectory1D {
  pos(t: number): number; // x_q(t) in units of c*T0
  vel(t: number): number; // v(t)/c in [-0.9, 0.9]
  acc(t: number): number; // a(t) / (c/T0)
}

export interface ManualSample {
  t: number;
  x: number;
}

export interface MotionConfig {
  preset: MotionPreset;
  vOverC: number; // peak or final v/c (0.01..0.9)
  tau: number; // acceleration duration T0 (0.1..5)
  manualSamples?: ManualSample[];
}

export function createTrajectory(cfg: MotionConfig): Trajectory1D {
  const v0 = Math.max(-0.9, Math.min(0.9, cfg.vOverC));
  const tau = Math.max(0.05, cfg.tau);

  switch (cfg.preset) {
    case 'stationary':
      return {
        pos: () => 0,
        vel: () => 0,
        acc: () => 0,
      };

    case 'uniform':
      return {
        pos: (t) => v0 * t,
        vel: () => v0,
        acc: () => 0,
      };

    case 'kick': {
      // Stationary for t <= 0, constant acceleration a = v0/tau on [0, tau], uniform v0 for t >= tau
      const a = v0 / tau;
      return {
        pos: (t) => {
          if (t <= 0) return 0;
          if (t < tau) return 0.5 * a * t * t;
          return 0.5 * v0 * tau + v0 * (t - tau);
        },
        vel: (t) => {
          if (t <= 0) return 0;
          if (t < tau) return a * t;
          return v0;
        },
        acc: (t) => (t > 0 && t < tau ? a : 0),
      };
    }

    case 'brake': {
      // Uniform v0 for t <= 0, constant deceleration -v0/tau on [0, tau], stationary for t >= tau
      const a = -v0 / tau;
      return {
        pos: (t) => {
          if (t <= 0) return v0 * t;
          if (t < tau) return v0 * t + 0.5 * a * t * t;
          return 0.5 * v0 * tau;
        },
        vel: (t) => {
          if (t <= 0) return v0;
          if (t < tau) return v0 + a * t;
          return 0;
        },
        acc: (t) => (t > 0 && t < tau ? a : 0),
      };
    }

    case 'oscillate': {
      // Continuous harmonic oscillation with period T_osc = max(2.5, 4*tau)
      const period = Math.max(2.0, 4 * tau);
      const omega = (2 * Math.PI) / period;
      const amp = v0 / omega;
      return {
        pos: (t) => amp * Math.sin(omega * t),
        vel: (t) => v0 * Math.cos(omega * t),
        acc: (t) => -v0 * omega * Math.sin(omega * t),
      };
    }

    case 'pulse': {
      // Smooth Gaussian displacement jitter centered at t = 0 with peak speed v0
      // x(t) = A * exp(-(t/tau)^2), A = v0 * tau * sqrt(e/2)
      const amp = v0 * tau * Math.sqrt(Math.E / 2);
      const invT2 = 1 / (tau * tau);
      return {
        pos: (t) => {
          const u = t / tau;
          if (u * u > 50) return 0;
          return amp * Math.exp(-u * u);
        },
        vel: (t) => {
          const u = t / tau;
          if (u * u > 50) return 0;
          return -2 * t * invT2 * amp * Math.exp(-u * u);
        },
        acc: (t) => {
          const u = t / tau;
          if (u * u > 50) return 0;
          return 2 * invT2 * (2 * u * u - 1) * amp * Math.exp(-u * u);
        },
      };
    }

    case 'manual': {
      const samples = cfg.manualSamples ?? [];
      if (samples.length < 2) {
        const x0 = samples[0]?.x ?? 0;
        return { pos: () => x0, vel: () => 0, acc: () => 0 };
      }
      // Build speed-clamped (|v| <= 0.9c) smoothed piecewise trajectory
      const n = samples.length;
      const ts = new Float64Array(n);
      const xs = new Float64Array(n);
      ts[0] = samples[0].t;
      xs[0] = samples[0].x;
      for (let i = 1; i < n; i++) {
        ts[i] = Math.max(ts[i - 1] + 1e-4, samples[i].t);
        const dt = ts[i] - ts[i - 1];
        const dx = samples[i].x - xs[i - 1];
        const maxDx = 0.9 * dt;
        xs[i] = xs[i - 1] + Math.max(-maxDx, Math.min(maxDx, dx));
      }
      // Finite-difference velocities clamped to [-0.9, 0.9]
      const vs = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        if (i === 0) {
          vs[i] = 0;
        } else if (i === n - 1) {
          vs[i] = (xs[i] - xs[i - 1]) / (ts[i] - ts[i - 1]);
        } else {
          vs[i] = (xs[i + 1] - xs[i - 1]) / (ts[i + 1] - ts[i - 1]);
        }
        vs[i] = Math.max(-0.9, Math.min(0.9, vs[i]));
      }

      const evalAt = (t: number) => {
        if (t <= ts[0]) return { x: xs[0], v: 0, a: 0 };
        if (t >= ts[n - 1]) return { x: xs[n - 1], v: 0, a: 0 };
        let lo = 0;
        let hi = n - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (ts[mid] <= t) lo = mid;
          else hi = mid;
        }
        const dt = ts[hi] - ts[lo];
        const u = (t - ts[lo]) / dt;
        // Cubic Hermite interpolation
        const u2 = u * u;
        const u3 = u2 * u;
        const h00 = 2 * u3 - 3 * u2 + 1;
        const h10 = u3 - 2 * u2 + u;
        const h01 = -2 * u3 + 3 * u2;
        const h11 = u3 - u2;
        const x = h00 * xs[lo] + h10 * dt * vs[lo] + h01 * xs[hi] + h11 * dt * vs[hi];
        const dh00 = 6 * u2 - 6 * u;
        const dh10 = 3 * u2 - 4 * u + 1;
        const dh01 = -6 * u2 + 6 * u;
        const dh11 = 3 * u2 - 2 * u;
        let v = (dh00 * xs[lo] + dh01 * xs[hi]) / dt + dh10 * vs[lo] + dh11 * vs[hi];
        v = Math.max(-0.9, Math.min(0.9, v));
        const d2h00 = 12 * u - 6;
        const d2h10 = 6 * u - 4;
        const d2h01 = -12 * u + 6;
        const d2h11 = 6 * u - 2;
        const a = (d2h00 * xs[lo] + d2h01 * xs[hi]) / (dt * dt) + (d2h10 * vs[lo] + d2h11 * vs[hi]) / dt;
        return { x, v, a };
      };

      return {
        pos: (t) => evalAt(t).x,
        vel: (t) => evalAt(t).v,
        acc: (t) => evalAt(t).a,
      };
    }
  }
}

/**
 * Solve retarded time t_r such that (t - t_r) = |(x - x_q(t_r), y)| (with c = 1).
 * Monotone function f(tr) = (t - tr) - R(tr), f'(tr) = -(1 - n_x * v) <= -0.1 < 0.
 * Converges to tolerance 1e-11 using bracketed bisection + Newton.
 */
export function retardedTime(traj: Trajectory1D, x: number, y: number, t: number): number {
  const f = (tr: number) => {
    const dx = x - traj.pos(tr);
    return t - tr - Math.hypot(dx, y);
  };

  let hi = t;
  const fHi = f(hi);
  if (Math.abs(fHi) < 1e-13) return hi;

  // Bracket lower bound where f(lo) > 0
  let step = Math.max(1.0, Math.hypot(x - traj.pos(t), y) * 1.5);
  let lo = t - step;
  while (f(lo) < 0) {
    hi = lo;
    step *= 2;
    lo = t - step;
    if (step > 1e8) break;
  }

  let tr = 0.5 * (lo + hi);
  for (let iter = 0; iter < 60; iter++) {
    const dx = x - traj.pos(tr);
    const R = Math.hypot(dx, y);
    const val = t - tr - R;
    if (Math.abs(val) < 1e-11 || hi - lo < 1e-12) return tr;

    if (val > 0) lo = tr;
    else hi = tr;

    const v = traj.vel(tr);
    const nx = R > 1e-14 ? dx / R : 0;
    const df = -(1 - nx * v);
    const newton = tr - val / df;
    if (newton > lo && newton < hi) {
      tr = newton;
    } else {
      tr = 0.5 * (lo + hi);
    }
  }
  return tr;
}

export interface LWFieldResult {
  tr: number;
  xqRet: number;
  R: number;
  nx: number;
  ny: number;
  ex: number;
  ey: number;
  exVel: number;
  eyVel: number;
  exAcc: number;
  eyAcc: number;
  eRadial: number; // E · n_hat (relative to retarded position)
  eTransverse: number; // E · theta_hat where theta_hat = (-ny, nx)
  ratioAbs: number; // |E_theta| / |E_r| includes the transverse velocity field
  radiationMagnitude: number; // acceleration field alone, proportional to 1/R
  radiationRatioAbs: number; // |E_rad| / |E_r|
  thomsonRatioAbs: number; // |a_ret| * R * |sin(theta)| / c^2 (with c=1)
}

/**
 * Exact Liénard-Wiechert electric field in dimensionless units q / (4*pi*eps0*(c*T0)^2).
 */
export function fieldLW(traj: Trajectory1D, x: number, y: number, t: number): LWFieldResult {
  const tr = retardedTime(traj, x, y, t);
  const xqRet = traj.pos(tr);
  const v = traj.vel(tr);
  const a = traj.acc(tr);

  const dx = x - xqRet;
  const dy = y;
  const R = Math.hypot(dx, dy);
  if (R < 1e-12) {
    return {
      tr, xqRet, R: 0, nx: 1, ny: 0,
      ex: 0, ey: 0, exVel: 0, eyVel: 0, exAcc: 0, eyAcc: 0,
      eRadial: 0, eTransverse: 0, ratioAbs: 0, thomsonRatioAbs: 0,
      radiationMagnitude: 0, radiationRatioAbs: 0,
    };
  }

  const nx = dx / R;
  const ny = dy / R;
  const kappa = 1 - nx * v;
  const k3 = kappa * kappa * kappa;
  const oneMinusV2 = 1 - v * v;

  const velScale = oneMinusV2 / (k3 * R * R);
  const exVel = velScale * (nx - v);
  const eyVel = velScale * ny;

  const accScale = (a * ny) / (k3 * R);
  const exAcc = accScale === 0 ? 0 : accScale * -ny;
  const eyAcc = accScale === 0 ? 0 : accScale * nx;

  const ex = exVel + exAcc;
  const ey = eyVel + eyAcc;

  // Radial (along n_hat) and Transverse (along (-ny, nx)) components
  const eRadial = ex * nx + ey * ny;
  const eTransverse = -ex * ny + ey * nx;
  const ratioAbs = Math.abs(eRadial) > 1e-15 ? Math.abs(eTransverse / eRadial) : 0;
  const radiationMagnitude = Math.hypot(exAcc, eyAcc);
  const radiationRatioAbs = Math.abs(eRadial) > 1e-15 ? radiationMagnitude / Math.abs(eRadial) : 0;
  const thomsonRatioAbs = Math.abs(a) * R * Math.abs(ny);

  return {
    tr, xqRet, R, nx, ny,
    ex, ey, exVel, eyVel, exAcc, eyAcc,
    eRadial, eTransverse, ratioAbs, thomsonRatioAbs, radiationMagnitude, radiationRatioAbs,
  };
}

export interface FieldLinePoint {
  x: number;
  y: number;
  tEmit: number;
  transverseFrac: number; // |E_trans| / |E| along the line segment
  radiationRatioAbs: number; // |E_rad| / |E_r|, evaluated at this point's emission time
}

/**
 * Exact Tsien (1972) field-line construction for 1D rectilinear motion.
 * Each field line is parameterized by rest-frame emission angle thetaPrime.
 * Points emitted at t' in [t - tHist, t]:
 *   P(t; t') = x_q(t') x_hat + c(t - t') u_lab(t')
 */
export function tsienFieldLine(
  traj: Trajectory1D,
  thetaPrime: number,
  t: number,
  tHist: number,
  numPoints = 320
): FieldLinePoint[] {
  const pts: FieldLinePoint[] = [];
  const cosP = Math.cos(thetaPrime);
  const sinP = Math.sin(thetaPrime);

  // Non-uniform spacing denser near charge (small dt) and smooth in kink region
  for (let i = 0; i <= numPoints; i++) {
    const s = i / numPoints;
    // Quadratic-linear blend for fine resolution near charge & smooth far field
    const dt = tHist * (0.25 * s * s + 0.75 * s);
    const tEmit = t - dt;
    const xq = traj.pos(tEmit);
    const v = traj.vel(tEmit);
    const a = traj.acc(tEmit);

    const denom = 1 + v * cosP;
    const gammaInv = Math.sqrt(Math.max(0, 1 - v * v));
    const ux = (cosP + v) / denom;
    const uy = (sinP * gammaInv) / denom;

    const x = xq + dt * ux;
    const y = dt * uy;

    // A moving charge's velocity field need not be parallel to the retarded ray.
    // Only the acceleration term can contribute to the radiation highlight.
    let transverseFrac = 0;
    let radiationRatioAbs = 0;
    if (dt > 1e-6) {
      const kappa = 1 - ux * v;
      const k3 = kappa * kappa * kappa;
      const oneMinusV2 = 1 - v * v;
      const exVel = (oneMinusV2 / (k3 * dt * dt)) * (ux - v);
      const eyVel = (oneMinusV2 / (k3 * dt * dt)) * uy;
      const accScale = (a * uy) / (k3 * dt);
      const ex = exVel - accScale * uy;
      const ey = eyVel + accScale * ux;
      const eRad = ex * ux + ey * uy;
      const eTr = -ex * uy + ey * ux;
      const eMag = Math.hypot(eRad, eTr);
      transverseFrac = eMag > 1e-15 ? Math.abs(eTr) / eMag : 0;
      radiationRatioAbs = Math.abs(eRad) > 1e-15 ? Math.abs(accScale / eRad) : 0;
    }

    pts.push({ x, y, tEmit, transverseFrac, radiationRatioAbs });
  }
  return pts;
}

/**
 * Generate rest-frame emission angles for N field lines.
 * - equiangular: uniform theta' in (0, 2*pi)
 * - equiflux: equal cos(theta') steps (equal 3D solid-angle flux tubes)
 */
export function fieldLineAngles(count: number, mode: 'equiangular' | 'equiflux'): number[] {
  const angles: number[] = [];
  if (mode === 'equiangular') {
    for (let i = 0; i < count; i++) {
      // Offset by half step so lines stay symmetric and avoid exact 0/pi degeneracy
      angles.push(((i + 0.5) / count) * 2 * Math.PI);
    }
  } else {
    const half = Math.max(2, Math.floor(count / 2));
    for (let i = 0; i < half; i++) {
      const cosTh = 1 - ((2 * i + 1) / half);
      const th = Math.acos(Math.max(-1, Math.min(1, cosTh)));
      angles.push(th);
      angles.push(2 * Math.PI - th);
    }
  }
  return angles;
}

/**
 * Physical Thomson ratio and Larmor radiated power in SI units (G-05).
 */
export function thomsonRatioSI(accelMS2: number, rM: number, thetaRad: number): number {
  return (accelMS2 * rM * Math.sin(thetaRad)) / (C0 * C0);
}

export function larmorPowerSI(chargeC: number, accelMS2: number): number {
  return (chargeC * chargeC * accelMS2 * accelMS2) / (6 * Math.PI * EPS0 * C0 * C0 * C0);
}

export function electronLarmorPowerSI(accelMS2: number): number {
  return larmorPowerSI(E_CHARGE, accelMS2);
}
