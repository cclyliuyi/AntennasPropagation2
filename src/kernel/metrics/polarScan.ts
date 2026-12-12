import { jonesFromParams, polarizationLossFactor } from './polarization.ts';

export type ScanPoint = { angle: number; power: number };

// Coherent direct x component and orthogonal y component at a fixed point.
// The largest eigenvalue of the real 2×2 power form gives the continuous
// maximum over linear receiver orientations, not the total incident power.
export function polarScan(ratio:number, phaseDeg:number): ScanPoint[] {
  const phase = phaseDeg * Math.PI/180;
  const sum = 1 + ratio**2;
  const peak = (sum + Math.hypot(1 - ratio**2, 2*ratio*Math.cos(phase)))/2;
  const wave = {exRe:1/Math.sqrt(sum), exIm:0, eyRe:ratio*Math.cos(phase)/Math.sqrt(sum), eyIm:ratio*Math.sin(phase)/Math.sqrt(sum)};
  return Array.from({length:181},(_,angle)=>{
    const rx = jonesFromParams(Infinity,angle,'linear');
    const power = polarizationLossFactor(rx,wave).plf * sum / peak;
    return {angle,power};
  });
}

export function parseScanCsv(text:string): ScanPoint[] {
  const rows = text.trim().split(/\r?\n/);
  if (/^angle_deg\s*,\s*power_dbm$/i.test(rows[0])) rows.shift();
  const points: ScanPoint[] = [];
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  for (const row of rows) {
    if (!row.trim()) continue;
    const cols = row.split(/[,，\t]/).map(v=>v.trim());
    const [angle,power] = cols.map(Number);
    if (cols.length!==2 || !cols.every(v=>decimal.test(v)) || !Number.isFinite(power) ||
        !Number.isFinite(angle) || angle<0 || angle>180) {
      throw new Error('请检查两列数据。角度为 0–180°，功率为 dBm 数值。');
    }
    points.push({angle,power});
    if (points.length>2000) throw new Error('一次最多导入 2,000 个测点。');
  }
  if (new Set(points.map(p=>p.angle)).size<2) throw new Error('请至少提供两个不同角度的测点。');
  const peak = Math.max(...points.map(p=>p.power));
  return points.map(p=>({angle:p.angle,power:10**((p.power-peak)/10)}));
}
