/**
 * Minimal immutable complex arithmetic for Chapter 2 radiation physics kernels.
 * Keeps all phasor calculations explicit, type-safe, and allocation-light.
 */

export interface Complex {
  readonly re: number;
  readonly im: number;
}

export function c(re: number, im = 0): Complex {
  return { re, im };
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: NaN, im: NaN };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cScale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

export function cNeg(a: Complex): Complex {
  return { re: -a.re, im: -a.im };
}

export function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

export function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function cArgRad(a: Complex): number {
  return Math.atan2(a.im, a.re);
}

export function cArgDeg(a: Complex): number {
  return (Math.atan2(a.im, a.re) * 180) / Math.PI;
}

/** e^{j * phi} */
export function cExpI(phiRad: number): Complex {
  return { re: Math.cos(phiRad), im: Math.sin(phiRad) };
}

/** Instantaneous real value Re{ phasor * e^{j * omegaT} } */
export function cInstant(phasor: Complex, omegaT: number): number {
  return phasor.re * Math.cos(omegaT) - phasor.im * Math.sin(omegaT);
}

export function fmtComplexPolar(z: Complex, unit = '', sigDigits = 4): string {
  const mag = cAbs(z);
  const deg = cArgDeg(z);
  const magStr =
    mag === 0
      ? '0'
      : Math.abs(mag) >= 1e4 || Math.abs(mag) < 1e-2
        ? mag.toExponential(sigDigits - 1)
        : mag.toPrecision(sigDigits);
  const sign = deg < 0 ? '−' : '+';
  return `${magStr}${unit ? ' ' + unit : ''} ∠ ${sign}${Math.abs(deg).toFixed(2)}°`;
}
