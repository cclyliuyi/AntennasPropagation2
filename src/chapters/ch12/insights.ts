import { fieldAt, wavelengthM, type Street } from './channel.ts';

import type { PathLossModelId } from '../../kernel/channel/pathloss.ts';

export function coverageCheck(street: Pick<Street, 'freqGhz' | 'distanceM'>, current: {
  sawOutside: boolean;
  models: PathLossModelId[];
  freqMhz: number;
  distanceM: number;
  inRange: boolean;
  showScatter: boolean;
  sigmaDb: number;
  targetPct: number | null;
}) {
  if (!current.sawOutside) return '先点“Hata 城区 · 3.5 GHz”，查看越界告警。';
  if (!current.models.includes('tr38901_uma_los') || !current.models.includes('tr38901_uma_nlos')
    || current.freqMhz !== street.freqGhz * 1000 || current.distanceM !== street.distanceM) {
    return '点“读取街道距离与载频”，在同一测点核对两条城市宏小区曲线。';
  }
  if (!current.inRange) return '游标处仍有曲线越界。核对适用范围，必要时从“同一街段”恢复全章初始值再读回。';
  if (!current.showScatter) return '勾选“显示散点”，检查同一中值附近的起伏。';
  if (current.sigmaDb !== 8 || current.targetPct !== 90) return '请选“σ = 8 dB · 边缘 90%”核对阴影余量。';
  return null;
}

export function annulusMass(mid: number, width = 0.2) {
  const lo = Math.max(0, mid - width / 2),
    hi = mid + width / 2;
  return {
    lo,
    hi,
    area: Math.PI * (hi * hi - lo * lo),
    mass: Math.exp((-lo * lo) / 2) - Math.exp((-hi * hi) / 2),
  };
}
// Power is normalized by the sum of path powers. Distances are measured
// forward from the probe. null denotes a right-censored observation.
export const RECOVERY_POWER = 0.1;

export function firstRecovery(axis: Float64Array, powers: number[], probe: number, power: number) {
  if (power >= RECOVERY_POWER) return 0;
  for (let i = 0; i < axis.length; i++) {
    if (axis[i] > probe && powers[i] >= RECOVERY_POWER) return axis[i] - probe;
  }
  return null;
}

export function capacityPower(at20Dbm: number, bwMHz: number, fixedSnr: boolean) {
  return at20Dbm + (fixedSnr ? 10 * Math.log10(bwMHz / 20) : 0);
}

export function capacity(bwMHz: number, rxDbm: number, nfDb = 7) {
  const noiseDbm = -174 + 10 * Math.log10(bwMHz * 1e6) + nfDb;
  const snrDb = rxDbm - noiseDbm;
  const snr = 10 ** (snrDb / 10);
  return { noiseDbm, snrDb, rate: (bwMHz * Math.log1p(snr)) / Math.LN2, limit: (bwMHz * snr) / Math.LN2 };
}
// Synthetic shadow on a circular test route. Positive dB values are excess loss.
export function shadowSample(deg: number) {
  return Math.max(
    ...[
      [-65, 13, 16],
      [0, 16, 13],
      [105, 8, 22],
      [-160, 18, 12],
    ].map(([c, height, w]) => {
      const delta = ((deg - c + 540) % 360) - 180;
      return height * Math.exp(-0.5 * (delta / w) ** 2);
    }),
  );
}
export function streetProfile(s: Street, multipath: boolean, window: number) {
  const span = 8 * wavelengthM(s);
  const px = Array.from({ length: 321 }, (_, i) => fieldAt(s, (i * span) / 320).power);
  return px.map((_, i) => {
    if (!multipath) return 0;
    const sample = px.slice(Math.max(0, i - window), i + window + 1);
    return 10 * Math.log10(Math.max(1e-4, sample.reduce((sum, n) => sum + n, 0) / sample.length));
  });
}
