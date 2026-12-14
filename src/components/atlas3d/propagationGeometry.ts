import { Vector3 } from 'three';

// t = d1/(d1+d2). The scene exaggerates the transverse scale but preserves
// the normalized paraxial profile sqrt(lambda*d1*d2/(d1+d2)).
export function fresnelRadius(t: number, midpointRadius: number) {
  return midpointRadius * Math.sqrt(Math.max(0, 4 * t * (1 - t)));
}

// Intersect the line to the mirrored receiver with an axis-aligned plane.
export function reflectionPoint(tx: Vector3, rx: Vector3, axis: 'x' | 'y', plane: number) {
  const a = tx[axis] - plane;
  const b = rx[axis] - plane;
  if (a * b <= 0) throw new RangeError('Both endpoints must lie on the same side of the reflector');
  const hit = tx.clone().lerp(rx, a / (a + b));
  hit[axis] = plane;
  return hit;
}

export const valleyRoadY = 0.025;
export const tunnelZ = -3.45;
export const zoneMidRadius = 0.46;
export const trackZ = 1.24;
export const railTop = 0.636;
export const towerZ = -0.62;
export const towerX = 2.15;
export const padHeight = 0.83;
export const relayHeight = padHeight + 0.89;
export const relayPoint = (side: number) => new Vector3(side * 2.06, relayHeight, towerZ);

function smooth(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Flatten only the summit pads, road and bridge corridor. The surrounding
// ridges continue beyond the railway so orbiting never exposes a model base.
export function valleyHeight(x: number, z: number) {
  const ax = Math.abs(x);
  const crest = Math.hypot(ax - towerX, z - towerZ);
  const ridge = 0.84 * Math.exp(-0.96 * (ax - towerX) ** 2 - 0.56 * (z - towerZ) ** 2);
  const remote = 0.68 * smooth(1.6, 7, Math.hypot(x, z)) *
    (0.69 + 0.34 * Math.sin(1.45 * x + z) + 0.31 * Math.cos(z * 1.5 - x * 0.58));
  let roughness = 0;
  for (let f = 3; f < 60; f *= 2.1) {
    const ridgeNoise = Math.abs(Math.sin((x + z * 0.7) * f) + Math.cos((x * 0.6 - z) * f * 1.4));
    roughness += (ridgeNoise - 0.78) * 0.23 / f;
  }
  const y = (0.07 + ridge + remote + roughness) * smooth(0.265, 0.94, ax);
  const bridge = smooth(0.26, 1.23, Math.abs(z - trackZ));
  const backdrop = smooth(0.04, 0.31, tunnelZ - z) * Math.exp(-0.46 * x * x) *
    (0.72 + 0.12 * Math.cos(3 * z + x) + roughness);
  const natural = Math.min(y + backdrop, 0.11 + 1.9 * bridge);
  return padHeight + (natural - padHeight) * smooth(0.21, 0.58, crest);
}

export function railBeamAxis(side: number) {
  const source = new Vector3(0.62 + side * 0.136, 1.075, 1.59);
  const target = new Vector3(source.x + side * 3.6, railTop + 0.13, trackZ);
  const direction = target.clone().sub(source).normalize();
  // A Luneburg lens is fed from the spherical surface opposite the beam.
  return { source, target, direction, feed: source.clone().addScaledVector(direction, -0.105) };
}
