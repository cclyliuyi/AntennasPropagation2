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
export function valleyHeight(x: number, z: number) {
  // Reserve the flat road bed and a clear sight line to the reflection point.
  const across = Math.abs(x);
  const ridge = Math.exp(-0.81 * (across - 2.15) ** 2 - 0.85 * (z + 0.62) ** 2);
  const spur = Math.exp(-1.6 * (z + 1.95) ** 2);
  const bank = Math.min(1, Math.max(0, (across - 0.3) / 0.7));
  const rough = Math.sin(across * 7 + z * 4) * Math.cos(z * 6 - across * 2);
  return bank * (0.036 + 0.79 * ridge + spur * (0.34 + 0.15 * Math.sin(across * 4)) +
    (0.034 + 0.04 * spur) * rough);
}
