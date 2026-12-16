import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, RotateCcw, Paintbrush, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  ApertureConfig,
  ApertureShape,
  ApertureTaperType,
  BrushOverride,
  createEmptyBrush,
  computeAperture2D,
} from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';

export type S2LayerMode = 'amp' | 'phase' | 'split';
export type S2BrushTool = 'none' | 'darken' | 'brighten' | 'phase' | 'erase';

export interface S2PresetMeta {
  id: string;
  label: string;
  note: string;
  patch: Partial<ApertureConfig>;
}

export const S2_PRESETS: S2PresetMeta[] = [
  {
    id: 'rect_uniform',
    label: '均匀矩形 10×5λ',
    note: 'sinc 方向图，SLL = −13.26 dB（↩ 5.3）',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'te10',
    label: 'TE₁₀ 口径',
    note: 'x 向余弦锥削：H 面 SLL −23.0 dB，η_t = 0.811',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'te10', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_uniform',
    label: '均匀圆 10λ',
    note: '艾里斑：SLL −17.57 dB，第一零点 1.22λ/Dₐ',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_p1',
    label: '圆 (1−ρ²)',
    note: '抛物线归零锥削：SLL −24.64 dB，η_t = 0.750',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'parabolic1', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_ped11',
    label: '−11 dB 基座',
    note: '工程黄金折衷：SLL −22.62 dB，η_t = 0.905',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'pedestal', edgeDb: -11, tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'tilt30',
    label: '倾斜 30°',
    note: '线性相位平移定理：峰值移至 u₀ = 0.50（↩ 5.5）',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0.5, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'defocus',
    label: '散焦 s=0.25',
    note: '二次相位使零点填平，轴向增益降约 1.0 dB',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0.25, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'block20',
    label: '遮挡 d/D=0.2',
    note: '线性性质减去小圆盘：第一副瓣显著抬升',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'pedestal', edgeDb: -11, tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0.2, strutWidthLambda: 0 },
  },
  {
    id: 'rand_lam16',
    label: '随机相位 λ/16',
    note: '表面随机误差 ε=λ/16：轴向损失约 2.7 dB',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 1 / 16, randomCorrLambda: 0.8, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'array16',
    label: '阵列回忆 (16元)',
    note: '16 个离散点源，d=0.5λ（↩ 第 5 章）',
    patch: { shape: 'array16', aLambda: 8, bLambda: 8, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
];

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

interface S2FourierLabProps {
  openingCut?: { u: number; expected: number } | null;
  config: ApertureConfig;
  onChange: (patch: Partial<ApertureConfig>) => void;
  onMetricsUpdate?: (metrics: {
    shape: ApertureShape;
    aLambda: number;
    sllXDb: number;
    etaT: number;
    hpbwXDeg: number;
  }) => void;
}

/**
 * S2 Flagship 2D Aperture <-> Far-Field FFT Dual Lab (Spec §6.2, §8 S2, Iron Rule #1).
 */
export const S2FourierLab = memo(function S2FourierLab({ config, openingCut, onChange, onMetricsUpdate }: S2FourierLabProps) {
  const [layer, setLayer] = useState<S2LayerMode>('split');
  const [brushTool, setBrushTool] = useState<S2BrushTool>('none');
  const [dbFloor, setDbFloor] = useState<-30 | -40 | -60>(-40);
  const [showAnalyticOverlay, setShowAnalyticOverlay] = useState(true);
  const [brush, setBrush] = useState<BrushOverride>(() => createEmptyBrush(64));
  const [hasBrushEdits, setHasBrushEdits] = useState(false);
  const [undoStack, setUndoStack] = useState<BrushOverride[]>([]);
  const [activeNote, setActiveNote] = useState<string>('拖宽口径看主瓣、涂暗边缘看副瓣、倾斜相位看偏转。');

  const apCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const uvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const apAmpOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);
  const apPhaseOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);
  const uvOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);

  const deferredConfig = useDeferredValue(config);
  const deferredBrush = useDeferredValue(brush);

  const result = useMemo(
    () =>
      computeAperture2D(
        {
          ...deferredConfig,
          ns: 128,
          nf: 256,
          widthLambda: Math.max(22, Math.max(deferredConfig.aLambda, deferredConfig.bLambda) * 2.2),
        },
        deferredBrush,
        hasBrushEdits,
        1001,
      ),
    [deferredConfig, deferredBrush, hasBrushEdits],
  );

  useEffect(() => {
    onMetricsUpdate?.({
      shape: config.shape,
      aLambda: config.aLambda,
      sllXDb: result.sllXDb,
      etaT: result.etaT,
      hpbwXDeg: result.hpbwXDeg,
    });
  }, [config.shape, config.aLambda, result.sllXDb, result.etaT, result.hpbwXDeg, onMetricsUpdate]);

  // Render Aperture Canvas (Amp / Phase / Split)
  useEffect(() => {
    const canvas = apCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { ns, ampGrid, phaseGrid, maskGrid } = result;
    const isDark = document.documentElement.dataset.theme === 'dark';

    const drawGrid = (mode: 'amp' | 'phase') => {
      const slotRef = mode === 'amp' ? apAmpOffRef : apPhaseOffRef;
      let slot = slotRef.current;
      if (!slot || slot.size !== ns) {
        const off = document.createElement('canvas');
        off.width = ns;
        off.height = ns;
        const octx = off.getContext('2d')!;
        slot = { canvas: off, ctx: octx, img: octx.createImageData(ns, ns), size: ns };
        slotRef.current = slot;
      }
      const { canvas: off, ctx: octx, img } = slot;
      const d = img.data;
      for (let iy = 0; iy < ns; iy++) {
        const srcRow = (ns - 1 - iy) * ns; // flip y so +y is up
        const dstRow = iy * ns;
        for (let ix = 0; ix < ns; ix++) {
          const sIdx = srcRow + ix;
          const pIdx = (dstRow + ix) * 4;
          const inside = maskGrid[sIdx] === 1;
          const amp = ampGrid[sIdx];
          if (!inside) {
            // Diagonal hatching for conducting screen / zero field
            const hatch = (ix + iy) % 7 === 0;
            if (isDark) {
              d[pIdx] = hatch ? 38 : 16;
              d[pIdx + 1] = hatch ? 42 : 19;
              d[pIdx + 2] = hatch ? 50 : 25;
            } else {
              d[pIdx] = hatch ? 222 : 246;
              d[pIdx + 1] = hatch ? 220 : 244;
              d[pIdx + 2] = hatch ? 214 : 239;
            }
            d[pIdx + 3] = 255;
          } else if (amp < 0.005) {
            // Blocked region
            d[pIdx] = isDark ? 45 : 70;
            d[pIdx + 1] = isDark ? 48 : 74;
            d[pIdx + 2] = isDark ? 56 : 84;
            d[pIdx + 3] = 255;
          } else if (mode === 'amp') {
            // Monochrome --c-amp lightness: paper -> full --c-amp (#4F7F24 / #9AD25C)
            const t = Math.min(1, amp);
            if (isDark) {
              d[pIdx] = Math.round(21 + (154 - 21) * t);
              d[pIdx + 1] = Math.round(25 + (210 - 25) * t);
              d[pIdx + 2] = Math.round(32 + (92 - 32) * t);
            } else {
              d[pIdx] = Math.round(251 + (79 - 251) * t);
              d[pIdx + 1] = Math.round(250 + (127 - 250) * t);
              d[pIdx + 2] = Math.round(247 + (36 - 247) * t);
            }
            d[pIdx + 3] = 255;
          } else {
            // Cyclic phase wheel matching Chapter 5 S5 phase legend
            const hue = ((phaseGrid[sIdx] + Math.PI) / (2 * Math.PI)) * 360;
            const [r, g, b] = hslToRgb(hue, 0.72, isDark ? 0.56 : 0.48);
            d[pIdx] = r;
            d[pIdx + 1] = g;
            d[pIdx + 2] = b;
            d[pIdx + 3] = 255;
          }
        }
      }
      octx.putImageData(img, 0, 0);
      return off;
    };

    const cw = 320;
    const ch = layer === 'split' ? 168 : 268;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);

    if (layer === 'split') {
      const box = 152;
      const ampOff = drawGrid('amp');
      const phOff = drawGrid('phase');
      ctx.drawImage(ampOff, 4, 12, box, box);
      ctx.drawImage(phOff, 164, 12, box, box);
      ctx.strokeStyle = isDark ? '#363B45' : '#CFCBC1';
      ctx.strokeRect(4, 12, box, box);
      ctx.strokeRect(164, 12, box, box);
      ctx.fillStyle = isDark ? '#A9B0BD' : '#555B68';
      ctx.font = '500 10px "Inter", sans-serif';
      ctx.fillText('幅度 |Eₐ|', 6, 9);
      ctx.fillText('相位 ∠Eₐ (−π..+π)', 166, 9);
    } else {
      const off = drawGrid(layer);
      const pad = 26;
      const box = 240;
      ctx.drawImage(off, pad, 14, box, box);
      ctx.strokeStyle = isDark ? '#363B45' : '#CFCBC1';
      ctx.strokeRect(pad, 14, box, box);
      ctx.fillStyle = isDark ? '#A9B0BD' : '#555B68';
      ctx.font = '500 10px "Inter", sans-serif';
      ctx.fillText(layer === 'amp' ? '幅度层 |Eₐ(x′, y′)|' : '相位层 ∠Eₐ(x′, y′) (−π..+π)', pad, 10);
    }

    ctx.restore();
  }, [result, layer]);

  // Render u-v Heatmap Canvas
  useEffect(() => {
    const canvas = uvCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nf, du, uvDb } = result;
    const isDark = document.documentElement.dataset.theme === 'dark';
    const uvRange = 1.28; // show unit visible circle r=1 plus evanescent rim out to 1.28
    const outN = 220;
    let uvSlot = uvOffRef.current;
    if (!uvSlot || uvSlot.size !== outN) {
      const off = document.createElement('canvas');
      off.width = outN;
      off.height = outN;
      const octx = off.getContext('2d')!;
      uvSlot = { canvas: off, ctx: octx, img: octx.createImageData(outN, outN), size: outN };
      uvOffRef.current = uvSlot;
    }
    const { canvas: off, ctx: octx, img } = uvSlot;
    const d = img.data;
    const halfNf = nf >> 1;

    for (let iy = 0; iy < outN; iy++) {
      const v = uvRange - (2 * uvRange * iy) / (outN - 1);
      const fy = Math.round(halfNf + v / du);
      for (let ix = 0; ix < outN; ix++) {
        const u = -uvRange + (2 * uvRange * ix) / (outN - 1);
        const fx = Math.round(halfNf + u / du);
        const pIdx = (iy * outN + ix) * 4;
        const r2 = u * u + v * v;
        let db: number = dbFloor;
        if (fx >= 0 && fx < nf && fy >= 0 && fy < nf) {
          db = uvDb[fy * nf + fx];
        }
        const t = Math.max(0, Math.min(1, (db - dbFloor) / (0 - dbFloor)));
        if (r2 <= 1.0) {
          // Visible region: crisp scientific blue/teal/gold perceptual scale
          if (isDark) {
            d[pIdx] = Math.round(16 + 32 * t + 205 * Math.pow(t, 3.2));
            d[pIdx + 1] = Math.round(20 + 135 * t + 95 * Math.pow(t, 2.2));
            d[pIdx + 2] = Math.round(30 + 200 * Math.pow(t, 0.7) - 50 * Math.pow(t, 3));
          } else {
            d[pIdx] = Math.round(248 - 220 * Math.pow(t, 0.85));
            d[pIdx + 1] = Math.round(248 - 140 * Math.pow(t, 0.9));
            d[pIdx + 2] = Math.round(245 - 24 * t - 70 * Math.pow(t, 2.5));
          }
        } else {
          // Evanescent invisible region: light muted grey + grid
          const grid = ix % 14 === 0 || iy % 14 === 0;
          const ev = Math.round(t * 28);
          if (isDark) {
            d[pIdx] = (grid ? 36 : 22) + ev;
            d[pIdx + 1] = (grid ? 40 : 25) + ev;
            d[pIdx + 2] = (grid ? 46 : 30) + ev;
          } else {
            d[pIdx] = (grid ? 216 : 234) - ev;
            d[pIdx + 1] = (grid ? 216 : 234) - ev;
            d[pIdx + 2] = (grid ? 218 : 236) - ev;
          }
        }
        d[pIdx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);

    const cw = 248;
    const ch = 248;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.drawImage(off, 0, 0, cw, ch);

    // Draw unit visible circle u^2 + v^2 = 1 and crosshairs
    const cx = cw / 2;
    const cy = ch / 2;
    const rVis = (1 / uvRange) * (cw / 2);
    ctx.strokeStyle = isDark ? '#78A9FF' : '#1F5FD6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rVis, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(26,29,35,0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cw, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, ch);
    ctx.stroke();
    ctx.setLineDash([]);

    // Peak marker
    const px = cx + (result.peakU / uvRange) * (cw / 2);
    const py = cy - (result.peakV / uvRange) * (ch / 2);
    ctx.strokeStyle = isDark ? '#F0C350' : '#D9731A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#A9B0BD' : '#555B68';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('可见区 u²+v²≤1', 8, 14);
    ctx.fillText('圆外: 消逝谱', 8, ch - 8);
    ctx.restore();
  }, [result, dbFloor]);

  // Brush interaction on aperture canvas
  const applyBrushAt = (clientX: number, clientY: number) => {
    if (brushTool === 'none') return;
    const canvas = apCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let nx = (clientX - rect.left) / rect.width;
    let ny = (clientY - rect.top) / rect.height;

    if (layer === 'split') {
      // Map left box [0..0.5] or right box [0.5..1] into [0..1]
      nx = nx < 0.5 ? nx * 2 : (nx - 0.5) * 2;
    }
    const bxCenter = nx * brush.size;
    const byCenter = (1 - ny) * brush.size;
    const radius = 5.5;

    setBrush((prev) => {
      const nextAmp = new Float32Array(prev.ampMul);
      const nextPh = new Float32Array(prev.phaseAdd);
      for (let y = 0; y < prev.size; y++) {
        for (let x = 0; x < prev.size; x++) {
          const d2 = (x - bxCenter) ** 2 + (y - byCenter) ** 2;
          if (d2 > radius * radius * 3) continue;
          const g = Math.exp(-d2 / (2 * (radius * 0.55) ** 2));
          const idx = y * prev.size + x;
          if (brushTool === 'darken') {
            nextAmp[idx] = Math.max(0, nextAmp[idx] * (1 - 0.35 * g));
          } else if (brushTool === 'brighten') {
            nextAmp[idx] = Math.min(1.5, nextAmp[idx] + 0.25 * g);
          } else if (brushTool === 'phase') {
            nextPh[idx] += 0.45 * g;
          } else if (brushTool === 'erase') {
            nextAmp[idx] = nextAmp[idx] * (1 - g) + 1 * g;
            nextPh[idx] = nextPh[idx] * (1 - g);
          }
        }
      }
      return { size: prev.size, ampMul: nextAmp, phaseAdd: nextPh };
    });
    setHasBrushEdits(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (brushTool === 'none') return;
    drawingRef.current = true;
    setUndoStack((s) => [...s.slice(-19), { size: brush.size, ampMul: new Float32Array(brush.ampMul), phaseAdd: new Float32Array(brush.phaseAdd) }]);
    applyBrushAt(e.clientX, e.clientY);
  };

  const handleUndo = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setBrush(last);
      if (prev.length === 1) setHasBrushEdits(false);
      return prev.slice(0, -1);
    });
  };

  const clearBrush = () => {
    setBrush(createEmptyBrush(64));
    setHasBrushEdits(false);
    setUndoStack([]);
  };

  // Build principal cut SVG paths
  const cutPaths = useMemo(() => {
    const W = 420;
    const H = 132;
    const padL = 34;
    const padR = 12;
    const padT = 12;
    const padB = 22;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const toX = (u: number) => padL + ((u + 1) / 2) * pw;
    const toY = (db: number) => padT + ((0 - Math.max(dbFloor, Math.min(0, db))) / (0 - dbFloor)) * ph;

    const step = 2; // subsample 500 pts for clean fast SVG
    const pU: string[] = [];
    const pV: string[] = [];
    for (let i = 0; i < result.cutAxis.length; i += step) {
      const u = result.cutAxis[i];
      const x = toX(u).toFixed(1);
      pU.push(`${i === 0 ? 'M' : 'L'}${x},${toY(result.cutUDb[i]).toFixed(1)}`);
      pV.push(`${i === 0 ? 'M' : 'L'}${x},${toY(result.cutVDb[i]).toFixed(1)}`);
    }
    return { W, H, padL, padR, padT, padB, toX, toY, uPath: pU.join(' '), vPath: pV.join(' ') };
  }, [result.cutAxis, result.cutUDb, result.cutVDb, dbFloor]);

  // Iron Rule #1: Check reconciliation errors
  const ana = result.analytic;
  const hpbwErrPct = ana ? (Math.abs(result.hpbwXDeg - ana.hpbwXDeg) / ana.hpbwXDeg) * 100 : null;
  const sllErrDb = ana ? Math.abs(result.sllXDb - ana.sllXDb) : null;
  const etaErr = ana ? Math.abs(result.etaT - ana.etaT) : null;
  const reconcilePass = hpbwErrPct !== null && sllErrDb !== null && hpbwErrPct <= 0.5 && sllErrDb <= 0.1;
  const smallApertureWarn = Math.min(config.aLambda, config.shape === 'rect' ? config.bLambda : config.aLambda) < 2.0;

  return (
    <MathProse>
    <div className="sb" id="sb-S2">
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">口径场 ↔ 远场二维 FFT 对偶实验室</span>
        <span className="sb-sub">涂抹画布 · 实时二维变换 · 解析三方核验</span>
        <span className="sp" />
        <span className="fwd-tag">↩ 5.4 可见区</span>
        <span className="fwd-tag">▶ 8.4 近场平面波谱</span>
      </div>

      {/* 10 Presets Strip */}
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-paper)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div className="row" style={{ gap: 6 }}>
          {S2_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="ibtn sm"
              onClick={() => {
                clearBrush();
                onChange(p.patch);
                setActiveNote(`${p.label}：${p.note}`);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--c-ink2)' }}>{openingCut
          ? <>开场选定的方向为 u = {Number(openingCut.u.toFixed(4))}，v = 0。对照下图中的竖线，连续口径解析场幅为 {openingCut.expected.toFixed(3)}。
              {hasBrushEdits ? '当前还保留着画笔修改，结果会随之改变。' : '数值剖面使用有限网格，图中低于显示下限的值贴在底线上。'}</>
          : activeNote}</div>
      </div>

      {/* 3-Column Instrument Workspace */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))',
          borderBottom: '1px solid var(--c-rule)',
        }}
      >
        {/* Column 1: Aperture Field Canvas + Brush */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>口径画布 Eₐ(x′, y′)</span>
            <div className="seg">
              <button type="button" aria-pressed={layer === 'amp'} onClick={() => setLayer('amp')}>幅度</button>
              <button type="button" aria-pressed={layer === 'phase'} onClick={() => setLayer('phase')}>相位</button>
              <button type="button" aria-pressed={layer === 'split'} onClick={() => setLayer('split')}>并排</button>
            </div>
          </div>

          <canvas
            ref={apCanvasRef}
            data-testid="s2-aperture-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={(e) => {
              if (drawingRef.current) applyBrushAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
            onPointerLeave={() => {
              drawingRef.current = false;
            }}
            style={{
              width: '100%',
              maxWidth: 320,
              margin: '0 auto',
              cursor: brushTool === 'none' ? 'default' : 'crosshair',
              borderRadius: 6,
            }}
          />

          {/* Brush Toolbar */}
          <div className="row" style={{ gap: 5 }}>
            <Paintbrush size={13} style={{ color: 'var(--c-ink3)' }} />
            <div className="seg">
              <button type="button" aria-pressed={brushTool === 'none'} onClick={() => setBrushTool('none')}>关闭</button>
              <button type="button" aria-pressed={brushTool === 'darken'} onClick={() => setBrushTool('darken')}>涂暗</button>
              <button type="button" aria-pressed={brushTool === 'brighten'} onClick={() => setBrushTool('brighten')}>涂亮</button>
              <button type="button" aria-pressed={brushTool === 'phase'} onClick={() => setBrushTool('phase')}>涂相位</button>
              <button type="button" aria-pressed={brushTool === 'erase'} onClick={() => setBrushTool('erase')}>橡皮</button>
            </div>
            <button type="button" className="ibtn sq" title="撤销画笔" aria-label="撤销画笔" disabled={undoStack.length === 0} onClick={handleUndo}>
              <Undo2 size={13} />
            </button>
            {hasBrushEdits && (
              <button type="button" className="ibtn sm ghost" onClick={clearBrush}>
                <RotateCcw size={12} /> 清画笔
              </button>
            )}
          </div>

          {/* Parametric Shape / Taper / Phase / Blockage Controls */}
          <div style={{ display: 'grid', gap: 8, marginTop: 2 }}>
            <div className="row" style={{ gap: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>形状</span>
              <div className="seg">
                {(['rect', 'circle', 'ring'] as ApertureShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    aria-pressed={config.shape === sh}
                    onClick={() => onChange({ shape: sh })}
                  >
                    {sh === 'rect' ? '矩形' : sh === 'circle' ? '圆形' : '圆环'}
                  </button>
                ))}
              </div>
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s2-a">{config.shape === 'rect' ? '宽 a' : '直径 Dₐ'}</label>
              <input
                id="s2-a"
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={config.aLambda}
                style={{ '--p': `${((config.aLambda - 1) / 19) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ aLambda: Number(e.target.value) })}
              />
              <output>{config.aLambda.toFixed(1)} λ</output>
            </div>

            {config.shape === 'rect' && (
              <div className="sl" data-tok="geom">
                <label htmlFor="s2-b">高 b</label>
                <input
                  id="s2-b"
                  type="range"
                  min={1}
                  max={20}
                  step={0.5}
                  value={config.bLambda}
                  style={{ '--p': `${((config.bLambda - 1) / 19) * 100}%` } as React.CSSProperties}
                  onChange={(e) => onChange({ bLambda: Number(e.target.value) })}
                />
                <output>{config.bLambda.toFixed(1)} λ</output>
              </div>
            )}

            <div className="row" style={{ gap: 6 }}>
              <label htmlFor="s2-taper" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>锥削</label>
              <select
                id="s2-taper"
                value={config.taper}
                onChange={(e) => onChange({ taper: e.target.value as ApertureTaperType })}
                style={{
                  height: 28,
                  border: '1px solid var(--c-rule2)',
                  borderRadius: 6,
                  padding: '0 8px',
                  background: 'var(--c-panel)',
                  fontSize: 12,
                  flex: 1,
                }}
              >
                <option value="uniform">均匀照射 (1)</option>
                <option value="te10">TE₁₀ 余弦 (x 向 cos)</option>
                <option value="cos2">二维余弦平方 (cos²)</option>
                <option value="parabolic1">圆抛物线 (1−ρ²)</option>
                <option value="parabolic2">重锥削 (1−ρ²)²</option>
                <option value="pedestal">基座 + 抛物线</option>
                <option value="gaussian">高斯锥削</option>
              </select>
            </div>

            {(config.taper === 'pedestal' || config.taper === 'gaussian') && (
              <div className="sl" data-tok="amp">
                <label htmlFor="s2-edge">边缘电平</label>
                <input
                  id="s2-edge"
                  type="range"
                  min={-30}
                  max={0}
                  step={0.5}
                  value={config.edgeDb}
                  style={{ '--p': `${((config.edgeDb + 30) / 30) * 100}%` } as React.CSSProperties}
                  onChange={(e) => onChange({ edgeDb: Number(e.target.value) })}
                />
                <output>{config.edgeDb.toFixed(1)} dB</output>
              </div>
            )}

            <div className="sl" data-tok="phase">
              <label htmlFor="s2-tilt">线性倾斜 u₀</label>
              <input
                id="s2-tilt"
                type="range"
                min={-0.8}
                max={0.8}
                step={0.05}
                value={config.tiltU0}
                style={{ '--p': `${((config.tiltU0 + 0.8) / 1.6) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ tiltU0: Number(e.target.value) })}
              />
              <output>{config.tiltU0.toFixed(2)}</output>
            </div>

            <div className="sl" data-tok="phase">
              <label htmlFor="s2-defocus">二次散焦 s</label>
              <input
                id="s2-defocus"
                type="range"
                min={-0.75}
                max={0.75}
                step={0.05}
                value={config.defocusSx}
                style={{ '--p': `${((config.defocusSx + 0.75) / 1.5) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ defocusSx: Number(e.target.value) })}
              />
              <output>{config.defocusSx.toFixed(2)} λ</output>
            </div>

            <div className="sl" data-tok="warn">
              <label htmlFor="s2-block">中心遮挡</label>
              <input
                id="s2-block"
                type="range"
                min={0}
                max={0.4}
                step={0.02}
                value={config.blockageRatio}
                style={{ '--p': `${(config.blockageRatio / 0.4) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ blockageRatio: Number(e.target.value) })}
              />
              <output>{(config.blockageRatio * 100).toFixed(0)}%</output>
            </div>

            <div className="sl" data-tok="warn">
              <label htmlFor="s2-rand">随机误差 ε/λ</label>
              <input
                id="s2-rand"
                type="range"
                min={0}
                max={0.1}
                step={0.005}
                value={config.randomEpsLambda}
                style={{ '--p': `${(config.randomEpsLambda / 0.1) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ randomEpsLambda: Number(e.target.value) })}
              />
              <output>{config.randomEpsLambda.toFixed(3)} λ</output>
            </div>
          </div>

          {smallApertureWarn && (
            <div style={{ fontSize: 11, color: 'var(--c-geom)', background: 'var(--c-sunk)', padding: '6px 8px', borderRadius: 6, display: 'flex', gap: 5, alignItems: 'center' }}>
              <AlertTriangle size={13} />
              A1 提示：口径尺寸 &lt; 2λ，物理光学口径场近似误差增大。
            </div>
          )}
        </div>

        {/* Column 2: u-v Heatmap & Dual Principal Cuts */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>u-v 远场频谱热图 (dB)</span>
            <div className="seg">
              {([-30, -40, -60] as const).map((fl) => (
                <button key={fl} type="button" aria-pressed={dbFloor === fl} onClick={() => setDbFloor(fl)}>
                  {fl} dB
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={uvCanvasRef}
            data-testid="s2-uv-canvas"
            style={{ width: 248, height: 248, margin: '0 auto', borderRadius: 6, border: '1px solid var(--c-rule)' }}
          />

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={config.obliquityOn}
                onChange={(e) => onChange({ obliquityOn: e.target.checked })}
              />
              倾斜因子 ½(1+cosθ) (A2)
            </label>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={showAnalyticOverlay}
                onChange={(e) => setShowAnalyticOverlay(e.target.checked)}
              />
              主切面叠加
            </label>
          </div>

          {/* Dual Principal Cuts SVG */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)', marginBottom: 4 }}>
              <span>
                主切面：<span style={{ color: 'var(--c-beam)', fontWeight: 600 }}>— u 切面 (φ=0°)</span>{' '}
                {showAnalyticOverlay && <span style={{ color: 'var(--c-hfield)', fontWeight: 600 }}>- - v 切面 (φ=90°)</span>}
              </span>
              <span className="num">横轴 u, v ∈ [−1, 1]</span>
            </div>
            <svg viewBox={`0 0 ${cutPaths.W} ${cutPaths.H}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {[0, -10, -20, -30, dbFloor].filter((v, i, a) => a.indexOf(v) === i && v >= dbFloor).map((db) => {
                const y = cutPaths.toY(db);
                return (
                  <g key={db}>
                    <line x1={cutPaths.padL} y1={y} x2={cutPaths.W - cutPaths.padR} y2={y} stroke="var(--c-rule)" strokeDasharray="2 3" />
                    <text x={cutPaths.padL - 4} y={y + 3} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{db}</text>
                  </g>
                );
              })}
              {/* -3 dB line */}
              <line x1={cutPaths.padL} y1={cutPaths.toY(-3)} x2={cutPaths.W - cutPaths.padR} y2={cutPaths.toY(-3)} stroke="var(--c-ok)" strokeDasharray="3 3" opacity={0.6} />
              {[-1, -0.5, 0, 0.5, 1].map((u) => (
                <text key={u} x={cutPaths.toX(u)} y={cutPaths.H - 6} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  {u.toFixed(1)}
                </text>
              ))}
              {showAnalyticOverlay && (
                <path d={cutPaths.vPath} fill="none" stroke="var(--c-hfield)" strokeWidth={1.35} strokeDasharray="4 3" opacity={0.85} />
              )}
              <path d={cutPaths.uPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.75} />
              {openingCut && <line aria-label="开场的观察方向" x1={cutPaths.toX(openingCut.u)} x2={cutPaths.toX(openingCut.u)}
                y1={cutPaths.padT} y2={cutPaths.H - cutPaths.padB} stroke="var(--c-copper)" strokeWidth={2} strokeDasharray="4 2" />}
            </svg>
          </div>
        </div>

        {/* Column 3: Iron Rule #1 Three-Column Reconciliation Table & Readouts */}
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>指标与解析三方核验</span>
            {ana ? (
              <span className={`tag-badge${reconcilePass ? ' ok' : ' warn'}`}>
                {reconcilePass && <CheckCircle2 size={11} />}
                {reconcilePass ? '核验通过' : '偏差超限'}
              </span>
            ) : (
              <span className="tag-badge">纯数值 FFT</span>
            )}
          </div>

          {ana ? (
            <div style={{ fontSize: 12 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)', marginBottom: 6 }}>{ana.label}</div>
              <table className="cmp" data-testid="s2-reconcile-table" style={{ margin: 0, fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>指标</th>
                    <th className="num">FFT</th>
                    <th className="num">解析</th>
                    <th className="num">偏差</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>HPBW<sub>x</sub></td>
                    <td className="num">{result.hpbwXDeg.toFixed(2)}°</td>
                    <td className="num">{ana.hpbwXDeg.toFixed(2)}°</td>
                    <td className="num c-ok">{hpbwErrPct!.toFixed(2)}%</td>
                  </tr>
                  <tr>
                    <td>HPBW<sub>y</sub></td>
                    <td className="num">{result.hpbwYDeg.toFixed(2)}°</td>
                    <td className="num">{ana.hpbwYDeg.toFixed(2)}°</td>
                    <td className="num c-ok">
                      {((Math.abs(result.hpbwYDeg - ana.hpbwYDeg) / ana.hpbwYDeg) * 100).toFixed(2)}%
                    </td>
                  </tr>
                  <tr>
                    <td>第一副瓣</td>
                    <td className="num">{result.sllXDb.toFixed(2)} dB</td>
                    <td className="num">{ana.sllXDb.toFixed(2)} dB</td>
                    <td className="num c-ok">{sllErrDb!.toFixed(3)} dB</td>
                  </tr>
                  <tr>
                    <td>第一零点 u</td>
                    <td className="num">{result.firstNullU !== null ? result.firstNullU.toFixed(3) : '—'}</td>
                    <td className="num">{ana.firstNullU.toFixed(3)}</td>
                    <td className="num c-ok">
                      {result.firstNullU !== null ? Math.abs(result.firstNullU - ana.firstNullU).toFixed(4) : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>锥削效率 η<sub>t</sub></td>
                    <td className="num">{result.etaT.toFixed(4)}</td>
                    <td className="num">{ana.etaT.toFixed(4)}</td>
                    <td className="num c-ok">{etaErr!.toFixed(4)}</td>
                  </tr>
                  <tr>
                    <td>方向性 D</td>
                    <td className="num">{result.directivityDbi.toFixed(2)} dBi</td>
                    <td className="num">{ana.directivityDbi.toFixed(2)} dBi</td>
                    <td className="num c-ok">{Math.abs(result.directivityDbi - ana.directivityDbi).toFixed(2)} dB</td>
                  </tr>
                </tbody>
              </table>
              <div className="num" style={{ marginTop: 6, fontSize: 10, color: 'var(--c-ink3)' }}>
                铁律 1 门槛：HPBW 偏差 ≤ 0.5% · SLL 偏差 ≤ 0.1 dB
              </div>
            </div>
          ) : (
            <div className="ro-list">
              <div className="ro">
                <span className="k">HPBW<sub>x</sub> / HPBW<sub>y</sub></span>
                <span className="v">{result.hpbwXDeg.toFixed(2)}° / {result.hpbwYDeg.toFixed(2)}°</span>
              </div>
              <div className="ro">
                <span className="k">主切面最大副瓣 SLL</span>
                <span className="v">{result.sllXDb.toFixed(2)}<small>dB</small></span>
              </div>
              <div className="ro">
                <span className="k">波束指向 (u₀, v₀)</span>
                <span className="v">({result.peakU.toFixed(2)}, {result.peakV.toFixed(2)})</span>
              </div>
              <div className="ro">
                <span className="k">方向性系数 D</span>
                <span className="v">{result.directivityDbi.toFixed(2)}<small>dBi</small></span>
                <span className="s">同面积理论上限 4πA/λ² = {result.areaLimitDbi.toFixed(2)} dBi</span>
              </div>
              <div className="ro">
                <span className="k">锥削效率 η<sub>t</sub></span>
                <span className="v">{result.etaT.toFixed(4)}</span>
              </div>
              <div className="ro">
                <span className="k">相位效率 η<sub>ph</sub></span>
                <span className="v">{result.etaPh.toFixed(4)}</span>
              </div>
            </div>
          )}

          <div
            className="num"
            style={{
              marginTop: 'auto',
              padding: '8px 10px',
              borderRadius: 6,
              background: 'var(--c-sunk)',
              fontSize: 11,
              color: 'var(--c-ink2)',
              display: 'grid',
              gap: 3,
            }}
          >
            <div>口径面积 A = {result.apertureAreaLambda2.toFixed(2)} λ²</div>
            <div>上限 4πA/λ² = {result.areaLimitDbi.toFixed(2)} dBi</div>
            <div>
              帕塞瓦尔守恒误差：
              {((Math.abs(result.energySpectral - result.energySpatial) / Math.max(1e-12, result.energySpatial)) * 100).toExponential(1)}%
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
