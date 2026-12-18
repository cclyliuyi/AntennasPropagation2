import {
  type ChapmanLayerParams,
  type PolType,
  DEFAULT_NOON_LAYERS,
  GNSS_FREQS_MHZ,
  R_EARTH_KM,
  TECU,
  computeVtec,
  faradayPlf,
  faradayProfileIntegral,
  gnssSingleFreq,
  profileNe,
} from '../../kernel/propIono/index.ts';

// 门限相对原始均值确定。增益变化后保持绝对门限，不重新归一化。
export function screenThreshold(samples: ArrayLike<number>, mean: number) {
  const threshold = 0.1 * mean;
  let original = 0, doubled = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] < threshold) original++;
    if (2 * samples[i] < threshold) doubled++;
  }
  return { threshold, original, doubled };
}

// |cos θ| has an extremum at every multiple of 90°. Sampling only the
// ends (or stepping in TEC) can miss a true null, especially at VHF.
export function polarizationRange(omega: number, tx: PolType, rx: PolType, angle = 0) {
  const db = (rotation: number) => faradayPlf(rotation, tx, rx, 0, angle).plfDb;
  const a = db(omega * 0.8);
  const b = db(omega * 1.2);
  const lo = omega - Math.abs(omega) * 0.2 - angle;
  const hi = omega + Math.abs(omega) * 0.2 - angle;
  const crosses = (offset: number) => Math.ceil((lo - offset) / 180) <= Math.floor((hi - offset) / 180);
  const linear = tx === 'linear' && rx === 'linear';
  const nullInside = linear ? crosses(90) : tx !== 'linear' && rx !== 'linear' && tx !== rx;
  return {
    minDb: linear && crosses(0) ? 0 : Math.min(a, b),
    maxDb: nullInside ? Infinity : Math.max(a, b),
    nullInside,
  };
}

export function lossLabel(db: number, orthogonal = false) {
  if (orthogonal || !Number.isFinite(db)) return '∞ dB（理想正交）';
  return db >= 60 ? '≥60 dB' : db.toFixed(2) + ' dB';
}

// Both elevations are local to their respective receivers. The paths are
// different rays. Only at zenith do the two slant columns add up to VTEC.
export function spacecraftPaths(
  layers: ChapmanLayerParams[],
  chiDeg: number,
  vtecTecu: number,
  orbitKm: number,
  elevDeg: number,
  freqMhz: number,
  bLMicroT: number,
) {
  const upper = 1500; // Same integration ceiling as S1
  const hRx = Math.min(upper, Math.max(0, orbitKm));
  let total = computeVtec(layers, chiDeg).totalTecu;
  const fallback = total < 1e-9 && vtecTecu > 0;
  if (fallback) {
    layers = DEFAULT_NOON_LAYERS;
    chiDeg = 0;
    total = computeVtec(layers, chiDeg).totalTecu;
  }
  const scale = total < 1e-9 ? 0 : vtecTecu / total;
  const down = faradayProfileIntegral({
    freqMhz,
    bLMicroT,
    elevDeg,
    chiDeg,
    hTopKm: hRx,
    steps: 1200,
    layers: layers.map((l) => ({ ...l, Nm: l.Nm * scale })),
  });
  const impact = (R_EARTH_KM + hRx) * Math.cos((elevDeg * Math.PI) / 180);
  const segments = Math.ceil((upper - hRx) * 2);
  const dh = (upper - hRx) / Math.max(1, segments);
  let above = 0;
  for (let i = 0; i < segments; i++) {
    const h = hRx + (i + 0.5) * dh;
    const sec = 1 / Math.sqrt(1 - (impact / (R_EARTH_KM + h)) ** 2);
    above += profileNe(layers, h, chiDeg) * sec;
  }
  const spacecraft = gnssSingleFreq(GNSS_FREQS_MHZ.L1, (above * scale * dh * 1000) / TECU);
  return { down, spacecraft, fallback };
}

// Projection for the S6 sketch. Enlarge the shell thickness for legibility
// but draw the exact intersection of the displayed ray and shell circle.
export function shellDrawing(elevDeg: number) {
  const theta = (elevDeg * Math.PI) / 180;
  const dx = Math.cos(theta);
  const dy = -Math.sin(theta);
  const radius = 220;
  const shell = radius + 41;
  const reach = radius * dy + Math.sqrt(shell ** 2 - (radius * dx) ** 2);
  const point = (t: number) => ({ x: 74 + t * dx, y: 154 + t * dy });
  return {
    center: { x: 74, y: 154 + radius },
    radius,
    shell,
    rx: point(0),
    ipp: point(reach),
    sat: point(reach + 66),
  };
}
