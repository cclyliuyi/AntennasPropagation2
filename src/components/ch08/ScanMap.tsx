import { useEffect, useRef } from 'react';
import { crossProbeFactor, type NearFieldGantryState, type NfFfSimulationResult } from '../../kernel/mimo/index.ts';

type Props = {
  sim: NfFfSimulationResult;
  aperture: number;
  gantry?: NearFieldGantryState;
  phase?: boolean;
  cross?: boolean;
};

const size = 448;
const middle = size / 2;

// Render the actual lattice as pixels, keeping the number of DOM nodes constant
// even at the finest spacing. A cell is centred on the corresponding sample.
export function ScanMap({ sim, aperture, gantry, phase, cross }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const n = sim.nfMapSize;
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const scale = size / Math.max(n * sim.spacingLambda, sim.scanLambda, aperture);
    const pitch = sim.spacingLambda * scale;
    const origin = middle - n * pitch / 2;
    const gain = cross ? crossProbeFactor : 1;
    ctx.fillStyle = '#0e2027';
    ctx.fillRect(0, 0, size, size);
    for (let iy = 0; iy < n; iy++) {
      const y = Math.round(origin + iy * pitch);
      const h = Math.round(origin + (iy + 1) * pitch) - y;
      for (let ix = 0; ix < n; ix++) {
        const i = iy * n + ix;
        const x = Math.round(origin + ix * pitch);
        const w = Math.round(origin + (ix + 1) * pitch) - x;
        if (gantry && !gantry.visitedMask[i]) {
          ctx.fillStyle = '#172f39';
          ctx.fillRect(x, y, w - 1, h - 1);
          continue;
        }
        const a = sim.nfAmp[i] * gain;
        const degrees = sim.nfPhaseRad[i] * 180 / Math.PI + (cross ? 90 : 0);
        ctx.fillStyle = phase ? 'hsl(' + (178 + degrees) + ' 78% 68%)' : '#71f2d0';
        ctx.globalAlpha = phase ? .28 + .72 * a ** .45 : .07 + .93 * a ** .6;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1;
      }
    }

    const halfScan = Math.min(middle - 2, sim.scanLambda * scale / 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff994c';
    ctx.strokeRect(middle - halfScan, middle - halfScan, 2 * halfScan, 2 * halfScan);
    const radius = aperture * scale / 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#f4f7ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (sim.autPreset === 'circ_dish') ctx.arc(middle, middle, radius, 0, 2 * Math.PI);
    else ctx.rect(middle - radius, middle - radius, 2 * radius, 2 * radius);
    ctx.stroke();
    ctx.setLineDash([]);
    if (gantry) {
      const x = origin + (gantry.probeGridX + .5) * pitch;
      const y = origin + (gantry.probeGridY + .5) * pitch;
      ctx.strokeStyle = '#ffdd62';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y);
      ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 14);
      ctx.stroke();
      ctx.fillStyle = '#fff6be';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }, [sim, aperture, gantry, phase, cross, n]);

  return <canvas ref={canvas} width={size} height={size} role="img"
    aria-label={'近场' + (phase ? '相位' : '幅度') + '图，' + n + ' 行 ' + n +
      ' 列，间隔 ' + sim.spacingLambda + ' 波长。橙框为扫描面，虚线为口径。'}
    style={{ width: '100%', maxWidth: 238, height: 'auto', display: 'block', margin: '0 auto', borderRadius: 6 }} />;
}
