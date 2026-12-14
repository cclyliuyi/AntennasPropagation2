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

/* ============================================================================
 * Chapter 10 (Troposcatter): Continuous Alpine Mountain Pass Geometry
 * ============================================================================ */
export const tropoStationX = 2.18;
export const tropoPadY = 0.46;
export const tropoDishOffsetsZ = [-0.44, 0.44] as const;
export const tropoScatterCenter = new Vector3(0, 2.34, 0);

export function alpineHeight(x: number, z: number) {
  const ax = Math.abs(x);
  // Central obstructing alpine massif with twin craggy summits and ridgeline
  const mainPeak = 0.96 * Math.exp(-0.82 * x * x - 0.36 * (z + 0.12) ** 2);
  const northShoulder = 0.88 * Math.exp(-0.90 * (x + 0.22) ** 2 - 0.95 * (z + 1.52) ** 2);
  const southShoulder = 0.78 * Math.exp(-0.95 * (x - 0.18) ** 2 - 0.95 * (z - 1.45) ** 2);
  const ridgeSpine = 0.24 * Math.exp(-1.35 * (x + 0.14 * Math.sin(z * 1.1)) ** 2);

  // Surrounding distant alpine range so orbiting never reveals an edge
  const r = Math.hypot(x, z);
  const distantRange = 1.05 * smooth(3.4, 9.5, r) *
    (0.68 + 0.36 * Math.sin(x * 0.72 + z * 0.48) + 0.28 * Math.cos(z * 0.65 - x * 0.52));

  // Multi-octave craggy granite micro-relief
  let crag = 0;
  for (let f = 2.2; f < 46; f *= 2.05) {
    const ridged = 1 - Math.abs(Math.sin(x * f + z * f * 0.63) * Math.cos(z * f * 0.85 - x * f * 0.41));
    crag += (ridged - 0.52) * 0.24 / f;
  }

  const foothills = 0.18 + 0.16 * Math.exp(-0.22 * (ax - 2.3) ** 2);
  const natural = Math.max(0.06, foothills + mainPeak + northShoulder + southShoulder + ridgeSpine + distantRange + crag);

  // Carve flat tactical station terraces on left (-tropoStationX) and right (+tropoStationX)
  const padDist = Math.hypot((ax - tropoStationX) * 0.92, z * 0.82);
  return tropoPadY + (natural - tropoPadY) * smooth(0.56, 1.08, padDist);
}

export function tropoDishPoint(side: -1 | 1, branchIndex: 0 | 1) {
  const x = side * (tropoStationX - 0.04);
  const z = tropoDishOffsetsZ[branchIndex];
  return new Vector3(x, tropoPadY + 0.56, z);
}

/* ============================================================================
 * Chapter 11 (HF Skywave): Curved Earth Ocean Dome + Headland + F2 Refraction
 * ============================================================================ */
export const skywaveEarthR = 12.6;
export const skywaveEarthCy = -12.02;
export const skywaveF2Altitude = 1.98;
export const skywaveTxX = -1.96;
export const skywaveShipX = 1.88;

export function skywaveSurfaceY(x: number, z = 0) {
  return skywaveEarthCy + Math.sqrt(Math.max(1, skywaveEarthR * skywaveEarthR - x * x - z * z));
}

export function skywaveHeadlandHeight(x: number, z: number) {
  const sea = skywaveSurfaceY(x, z);
  // Organic coastal rocky peninsula extending from the left (-X) into the ocean
  const coastEdge = -1.32 + 0.24 * Math.sin(z * 1.65) - 0.16 * Math.cos(z * 2.9) - 0.18 * z * z;
  const inland = smooth(coastEdge + 0.28, coastEdge - 0.42, x) * smooth(2.6, 0.95, Math.abs(z));
  if (inland <= 0.001) return sea - 0.12;
  const cliff = 0.16 * inland + 0.22 * Math.pow(inland, 1.5);
  const relief = (0.045 * Math.sin(x * 4.4 + z * 3.1) + 0.025 * Math.cos(x * 9.2 - z * 7.4)) * inland;
  // Flatten coastal antenna field pad around (-2.05, 0)
  const padDist = Math.hypot((x + 2.08) * 0.85, z * 0.72);
  const padTarget = sea + 0.17;
  const raw = sea - 0.08 + cliff + relief;
  return padTarget + (raw - padTarget) * smooth(0.55, 0.96, padDist);
}

export function skywaveArcPoints(tx: Vector3, apex: Vector3, rx: Vector3, samples = 44): Vector3[] {
  // Smooth physically bent ray: straighter in lower troposphere, smoothly turning inside F2 layer
  const pts: Vector3[] = [];
  const p1 = tx.clone().lerp(apex, 0.56);
  p1.y = tx.y + (apex.y - tx.y) * 0.74;
  const p2 = rx.clone().lerp(apex, 0.56);
  p2.y = rx.y + (apex.y - rx.y) * 0.74;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const u = 1 - t;
    // Quartic Bezier through tx -> p1 -> apex-control -> p2 -> rx for exact smooth F2 bending
    const ctrlApex = apex.clone();
    // Solve control point so curve at t=0.5 passes cleanly near apex
    ctrlApex.y = (apex.y - (tx.y + rx.y) * 0.0625 - (p1.y + p2.y) * 0.25) / 0.375;
    const w0 = u * u * u * u;
    const w1 = 4 * u * u * u * t;
    const w2 = 6 * u * u * t * t;
    const w3 = 4 * u * t * t * t;
    const w4 = t * t * t * t;
    pts.push(new Vector3(
      w0 * tx.x + w1 * p1.x + w2 * ctrlApex.x + w3 * p2.x + w4 * rx.x,
      w0 * tx.y + w1 * p1.y + w2 * ctrlApex.y + w3 * p2.y + w4 * rx.y,
      w0 * tx.z + w1 * p1.z + w2 * ctrlApex.z + w3 * p2.z + w4 * rx.z,
    ));
  }
  return pts;
}

/* ============================================================================
 * Chapter 12 (Urban Multipath): CBD Street Canyon Anchors
 * ============================================================================ */
export const urbanTxPoint = new Vector3(-1.46, 2.12, -0.96);
export const urbanCarPos = new Vector3(0.46, 0.02, 0.19);
export const urbanRxPoint = new Vector3(0.35, 0.298, 0.19);
export const urbanGlassPlaneX = 1.26;
export const urbanRoofEdge = new Vector3(-0.34, 1.19, -0.715);
export const urbanTreeScatter = new Vector3(-0.78, 0.56, 1.38);

/* ============================================================================
 * Chapter 9 (Ground Wave / HFSWR): Curved Maritime Ocean + Coastal Headland
 * ============================================================================ */
export const groundwaveEarthR = 10.6;
export const groundwaveEarthCy = -9.95;
export const groundwaveArrayX = -1.84;
export const groundwaveShipX = 1.98;

export function groundwaveSurfaceY(x: number, z = 0) {
  return groundwaveEarthCy + Math.sqrt(Math.max(1, groundwaveEarthR * groundwaveEarthR - x * x - z * z));
}

export function groundwaveHeadlandHeight(x: number, z: number) {
  const sea = groundwaveSurfaceY(x, z);
  const coastEdge = -1.42 + 0.20 * Math.sin(z * 1.45) - 0.14 * Math.cos(z * 2.6) - 0.16 * z * z;
  const inland = smooth(coastEdge + 0.26, coastEdge - 0.42, x) * smooth(2.55, 1.05, Math.abs(z));
  if (inland <= 0.001) return sea - 0.12;
  const cliff = 0.14 * inland + 0.21 * Math.pow(inland, 1.45);
  const relief = (0.04 * Math.sin(x * 4.2 + z * 2.8) + 0.022 * Math.cos(x * 8.6 - z * 6.4)) * inland;
  // Smooth coastal terrace for the 10-element monopole line around x = -1.84.. -2.55
  const padDist = Math.hypot((x + 2.16) * 0.85, z * 0.58);
  const padTarget = sea + 0.15;
  const raw = sea - 0.07 + cliff + relief;
  return padTarget + (raw - padTarget) * smooth(0.58, 0.98, padDist);
}

export function groundwaveCreepingArc(
  xStart: number,
  xEnd: number,
  zStart: number,
  zEnd: number,
  lift: number,
  samples = 40,
): Vector3[] {
  const pts: Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = xStart + (xEnd - xStart) * t;
    const z = zStart + (zEnd - zStart) * t;
    pts.push(new Vector3(x, groundwaveSurfaceY(x, z) + lift, z));
  }
  return pts;
}
