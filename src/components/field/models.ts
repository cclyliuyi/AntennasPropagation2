import { diffractionF } from '../../kernel/propGround/knifeedge.ts';

export const rad = Math.PI / 180;
export const tau = 2 * Math.PI;
export function transverse(angle: number) {
  const a = angle * rad;
  return { amplitude: Math.sin(a), power: Math.sin(a) ** 2 };
}

// Low-velocity harmonically oscillating charge along the vertical z-axis.
// Returns field-line coordinates relative to the dipole center (canvas +y is down)
// plus the retarded transverse kink displacement and local E_theta sign.
export function kinkFieldPoint(
  thetaDeg: number,
  r: number,
  t: number,
  wavelength = 68,
  maxAmp = 16,
  chargeAmp = 13,
) {
  const a = thetaDeg * rad;
  const rawSin = Math.sin(a);
  const sinT = Math.abs(rawSin) < 1e-12 ? 0 : rawSin;
  const cosT = Math.cos(a);
  const chargeY = -chargeAmp * Math.cos(tau * t);
  const nearWeight = Math.exp(-r / 24);
  const ramp = 1 - Math.exp(-Math.pow(r / 34, 1.8));
  const growth = 1 + 0.36 * (r / 210);
  const phase = tau * (t - r / wavelength);
  const transverseOffset = -maxAmp * ramp * growth * sinT * Math.sin(phase);
  const fieldSign = sinT * Math.cos(phase);
  return {
    x: r * sinT + transverseOffset * cosT,
    y: nearWeight * chargeY - r * cosT + transverseOffset * sinT,
    transverseOffset,
    fieldSign,
  };
}
export function projection(angle: number, phase: number, sense: 1 | -1) {
  const ex = Math.cos(phase),
    ey = sense * 0.5 * Math.sin(phase);
  const u = Math.cos(angle * rad),
    v = Math.sin(angle * rad);
  return { ex, ey, u, v, voltage: u * ex + v * ey, power: u * u + 0.25 * v * v };
}

// Normalized field of an ideal 12-element, uniformly excited, broadside-referenced array.
export function arrayField(u: number, u0: number, spacing: number) {
  const x = Math.PI * spacing * (u - u0);
  return Math.abs(Math.sin(x)) < 1e-10 ? 1 : Math.abs(Math.sin(12 * x) / (12 * Math.sin(x)));
}
export function beam(angle: number, spacing: number) {
  const u = Math.sin(angle * rad),
    other = u - 1 / spacing;
  return {
    u,
    limit: 1 / (1 + u),
    alias: other < -1 - 1e-10 ? null : Math.asin(Math.max(-1, other)) / rad,
  };
}

// Plane wave incident on a thin half-plane. Unit distance is the receiver distance.
// y is measured downwards from the receiver line in units sqrt(lambda D/2).
export function edgeField(nu: number, y: number, distance: number) {
  return diffractionF((nu + y) / Math.sqrt(distance));
}

// Flat stratified, unmagnetized, collisionless plasma. f_p² follows a parabola
// centered at 250 km with a half-width of 150 km, and vanishes outside the layer.
// Integrate dx/dz = p / sqrt(cos² i - (fp/f)²), p=sin i, in closed form.
// In the cold plasma ds/(c*n) is group delay. The curve parameter is c*t in km.
export function ray(angle: number, frequency: number) {
  const p = Math.sin(angle * rad),
    q = Math.cos(angle * rad);
  const fc = 6,
    ratio = fc / frequency;
  const delta = 1 - (q / ratio) ** 2;
  const kind = Math.abs(delta) < 1e-10 ? 'critical' : delta > 0 ? 'return' : 'escape';
  const entry = 100 / q,
    scale = 150 / ratio;
  const depth =
    kind === 'return'
      ? Math.acosh(1 / Math.sqrt(delta))
      : kind === 'escape'
        ? Math.asinh(1 / Math.sqrt(-delta))
        : 5;
  const endLayer = entry + scale * depth * (kind === 'critical' ? 1 : 2);
  const duration = endLayer + (kind === 'return' ? entry : kind === 'escape' ? 70 / q : 0);
  const position = (t: number) => {
    let z: number;
    if (t < entry) z = q * t;
    else if (t > endLayer) z = kind === 'return' ? 100 - q * (t - endLayer) : 400 + q * (t - endLayer);
    else {
      const s = (t - entry) / scale;
      const h =
        kind === 'return'
          ? Math.sqrt(delta) * Math.cosh(depth - s)
          : kind === 'escape'
            ? Math.sqrt(-delta) * Math.sinh(depth - s)
            : Math.exp(-s);
      z = 250 - 150 * h;
    }
    return { x: p * t, z };
  };
  return {
    kind,
    duration,
    position,
    turn: kind === 'return' ? 250 - 150 * Math.sqrt(delta) : null,
    limit: fc / q,
    vertical: frequency * q,
    range: kind === 'return' ? p * duration : null,
  };
}
