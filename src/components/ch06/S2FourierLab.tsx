import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, RotateCcw, Paintbrush, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  ApertureConfig,
  apertureProbe,
  s2Sampling,
  S2_MAX_DIAMETER,
  S2_MAX_EPS,
  S2_MAX_BLOCKAGE,
  ApertureShape,
  ApertureTaperType,
  BrushOverride,
  createEmptyBrush,
  computeAperture2D,
} from '../../kernel/index.ts';
import './S2FourierLab.css';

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
    note: '两条切面都是 sinc 形状。试着把高度加倍，哪一条曲线先收窄？',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'te10',
    label: 'TE₁₀ 口径',
    note: '让左右两端暗下来。和 10λ × 5λ 均匀矩形相比，哪一条切面的副瓣压低了？主瓣宽了多少？',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'te10', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_uniform',
    label: '均匀圆 10λ',
    note: '把横向探针移到 u ≈ 0.122。第一圈暗环对应哪一个零点？',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_p1',
    label: '圆 (1−ρ²)',
    note: '边缘场幅降为零。与均匀圆口径相比，副瓣压低了多少？还剩多少锥削效率？',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'parabolic1', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'circ_ped11',
    label: '−11 dB 基座',
    note: '把边缘电平再降低 2 dB，副瓣和锥削效率能同时达标吗？',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'pedestal', edgeDb: -11, tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'tilt30',
    label: '倾斜 30°',
    note: '口径从左到右依次滞后。把探针从正前方移到波峰，观察两半口径的贡献何时同向。',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0.5, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'defocus',
    label: '散焦 s=0.25',
    note: '靠近左右边缘的相位都滞后。把散焦量调回零，横向切面原先填平的谷底会怎样？',
    patch: { shape: 'rect', aLambda: 10, bLambda: 5, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0.25, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'block20',
    label: '遮挡 d/D=0.2',
    note: '对照 −11 dB 基座，去掉正中的小圆盘，第一副瓣会怎样？',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'pedestal', edgeDb: -11, tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0.2, strutWidthLambda: 0 },
  },
  {
    id: 'rand_lam16',
    label: '随机相位 λ/16',
    note: '这一张误差面只代表一次抽样。把误差调回零，看看散开的能量原来集中在哪里。',
    patch: { shape: 'circle', aLambda: 10, bLambda: 10, taper: 'uniform', tiltU0: 0, tiltV0: 0, defocusSx: 0, defocusSy: 0, randomEpsLambda: 1 / 16, randomCorrLambda: 0.8, blockageRatio: 0, strutWidthLambda: 0 },
  },
  {
    id: 'array16',
    label: '阵列回忆 (16元)',
    note: '沿 x 轴间隔 0.5λ 放置 16 个小口面。与第五章的点源阵列相比，每个小口面也会影响方向图。',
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
  theme?: 'light' | 'dark';
  presetRevision?: number;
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

const openingPreset: S2PresetMeta = {
  id: 'opening',
  label: '回到 4λ × 2λ',
  note: '',
  patch: { ...S2_PRESETS[0].patch, aLambda: 4, bLambda: 2 },
};

function percent(power: number) {
  if (power < 1e-14) return '0%';
  return power < 0.0005 ? '<0.1%' : Number((power * 100).toFixed(1)) + '%';
}

function PhasorSum({ probe }: { probe: ReturnType<typeof apertureProbe> }) {
  const { left, right } = probe;
  const sum = { re: left.re + right.re, im: left.im + right.im };
  return (
    <svg className="s2-vectors" viewBox="0 0 310 108" role="img" aria-label={'左右两半场的相量和，合场幅值 ' + Math.sqrt(probe.power).toFixed(3)}>
      {[left, right, sum].map(({ re, im }, i) => {
        const length = Math.hypot(re, im) * 36;
        return <g key={i} transform={'translate(' + (51 + 104 * i) + ',40)'}>
          <circle r={36} fill="none" stroke="var(--c-rule)" />
          <path d="M-36 0H36 M0 -36V36" stroke="var(--c-rule2)" strokeDasharray="3 2" />
          <g transform={'rotate(' + (-Math.atan2(im, re) * 180 / Math.PI) + ')'} fill={['var(--s2-blue)', 'var(--c-copper)', 'var(--c-beam)'][i]}>
            <circle r="2.5" />
            {length > 2 && <rect x="0" y="-1.5" width={length - 2} height="3" />}
            {length > 5 && <path transform={'translate(' + length + ' 0)'} d="M0 0L-7 -4V4Z" />}
          </g>
          <text y={58} textAnchor="middle" fontSize={13} fill="var(--c-ink)">
            {['左半', '右半', '合场'][i]} {Math.hypot(re, im).toFixed(3)}
          </text>
          {i < 2 && <text x={52} y={6} fontSize={18} textAnchor="middle" fill="var(--c-ink2)">{i ? '=' : '+'}</text>}
        </g>;
      })}
    </svg>
  );
}

function FeedNote({ config }: { config: ApertureConfig }) {
  const feed = config.reflectorFeed;
  if (!feed) return null;
  return <div className="s2-caption">
    已取用共享设计的圆口径照明，F/D = {Number(feed.fOverD.toFixed(3))}，n = {Number(feed.n.toFixed(2))}。
    原口径 {feed.sourceDiameterLambda.toFixed(2)}λ，当前模拟 {config.aLambda.toFixed(2)}λ
    {feed.sourceDiameterLambda > S2_MAX_DIAMETER || feed.sourceDiameterLambda < 1
      ? '。口径缩放后只比较形状，不能套用这里的波束宽度和方向性' : ''}。
    {feed.sourceEpsLambda > S2_MAX_EPS && '原表面误差超出网格范围，已按 0.20λ 载入。'}
    {feed.sourceBlockRatio > S2_MAX_BLOCKAGE && '原遮挡超出范围，已按直径比 0.45 载入。'}
    只取一次随机误差面，未带入偏焦和溢出损失。这里试调不改写共享设计。
  </div>;
}

// An external import starts a clean experiment, even if its numerical
// parameters happen to equal the previous ones. Local edits keep the canvas.
export const S2FourierLab = memo(function S2FourierLab(props: S2FourierLabProps) {
  return <S2Workspace key={props.presetRevision} {...props} />;
});

function S2Workspace({ config, openingCut, onChange, onMetricsUpdate, theme }: S2FourierLabProps) {
  const [pane, setPane] = useState<'aperture' | 'field' | 'readings'>('field');
  const [rightPhase, setRightPhase] = useState(config.rightPhaseDeg ?? 0);
  const [probeU, setProbeU] = useState(openingCut?.u ?? 0);
  const [pen, setPen] = useState({ x: .5, y: .5 });
  const [layer, setLayer] = useState<S2LayerMode>('split');
  const [brushTool, setBrushTool] = useState<S2BrushTool>('none');
  const [dbFloor, setDbFloor] = useState<-30 | -40 | -60>(-40);
  const [showVerticalCut, setShowVerticalCut] = useState(true);
  const [brush, setBrush] = useState<BrushOverride>(() => createEmptyBrush(64));
  const [hasBrushEdits, setHasBrushEdits] = useState(false);
  const [undoStack, setUndoStack] = useState<BrushOverride[]>([]);
  const [activeNote, setActiveNote] = useState('');

  const apCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const uvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const apAmpOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);
  const apPhaseOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);
  const uvOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; size: number } | null>(null);

  const run = useMemo(() => ({ config, brush, hasBrushEdits, rightPhase }), [config, brush, hasBrushEdits, rightPhase]);
  const current = useDeferredValue(run);
  const result = useMemo(
    () => computeAperture2D({
      ...current.config, ...s2Sampling(current.config), rightPhaseDeg: current.rightPhase,
    }, current.brush, current.hasBrushEdits, 1001),
    [current],
  );
  const twin = current.rightPhase === 180 && !current.hasBrushEdits && !current.config.randomEpsLambda &&
    !current.config.tiltU0 && !current.config.tiltV0 && Math.abs(result.peakU) > 0 && Math.abs(result.sllXDb) < 0.01;
  const limitU = Math.sqrt(Math.max(0, 1 - result.uCutAtV ** 2));
  const u = Math.max(-limitU, Math.min(limitU, probeU));
  const probe = useMemo(() => apertureProbe(result, u, result.uCutAtV), [result, u]);
  const opening = openingCut && !hasBrushEdits && !rightPhase ? openingCut : null;
  const importedField = useMemo(
    () => opening ? apertureProbe(result, opening.u, 0) : null, [result, opening],
  );

  useEffect(() => {
    if (run !== current) return;
    onMetricsUpdate?.({
      shape: config.shape,
      aLambda: config.aLambda,
      sllXDb: result.sllXDb,
      etaT: result.etaT,
      hpbwXDeg: result.hpbwXDeg,
    });
  }, [run, current, config, result, onMetricsUpdate]);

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
          } else if (amp === 0) {
            // Blocked region
            d[pIdx] = isDark ? 45 : 70;
            d[pIdx + 1] = isDark ? 48 : 74;
            d[pIdx + 2] = isDark ? 56 : 84;
            d[pIdx + 3] = 255;
          } else if (mode === 'amp') {
            // A monotone blue ramp for amplitude and a separate cyclic palette for phase.
            const t = Math.min(1, amp);
            if (isDark) {
              d[pIdx] = Math.round(21 + (134 - 21) * t);
              d[pIdx + 1] = Math.round(25 + (201 - 25) * t);
              d[pIdx + 2] = Math.round(32 + (240 - 32) * t);
            } else {
              d[pIdx] = Math.round(251 + (67 - 251) * t);
              d[pIdx + 1] = Math.round(250 + (133 - 250) * t);
              d[pIdx + 2] = Math.round(247 + (178 - 247) * t);
            }
            d[pIdx + 3] = 255;
          } else {
            // Cyclic phase wheel matching Chapter 5 S5 phase legend
            const hue = ((phaseGrid[sIdx] + Math.PI) / (2 * Math.PI)) * 360;
            const [r, g, b] = hslToRgb(hue, 0.64, isDark ? 0.64 : 0.53);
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

    if (brushTool !== 'none') {
      ctx.strokeStyle = isDark ? '#fff' : '#222';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 2]);
      const boxes = layer === 'split' ? [[4, 12, 152], [164, 12, 152]] : [[26, 14, 240]];
      for (const [x, y, side] of boxes) {
        ctx.beginPath();
        ctx.arc(x + side * pen.x, y + side * pen.y, side * 5.5 / brush.size, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.restore();
  }, [result, layer, brushTool, pen, brush.size, theme]);

  // Render u-v Heatmap Canvas
  useEffect(() => {
    const canvas = uvCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!result.previewUV) return;
    const { db: imageDb, range: uvRange, size: outN } = result.previewUV;
    const isDark = document.documentElement.dataset.theme === 'dark';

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

    for (let iy = 0; iy < outN; iy++) {
      const v = uvRange - (2 * uvRange * iy) / (outN - 1);
      for (let ix = 0; ix < outN; ix++) {
        const u = -uvRange + (2 * uvRange * ix) / (outN - 1);
        const pIdx = (iy * outN + ix) * 4;
        const r2 = u * u + v * v;
        const db = imageDb[iy * outN + ix];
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
    if (twin) {
      ctx.beginPath();
      ctx.arc(2 * cx - px, py, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx + rVis * u, cy - rVis * result.uCutAtV, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#9b3423';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isDark ? '#D5DEEE' : '#374353';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText('u', cw - 12, cy - 4);
    ctx.fillText('v', cx + 5, 12);
    ctx.fillText('u²+v²≤1', 6, 15);
    ctx.font = '11px "Inter", sans-serif';
    ctx.fillText('圆外为消逝谱', 8, ch - 8);
    ctx.restore();
  }, [result, dbFloor, twin, u, theme]);

  // Brush interaction on aperture canvas
  const pointerPosition = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = 320 * (e.clientX - rect.left) / rect.width;
    const y = (layer === 'split' ? 168 : 268) * (e.clientY - rect.top) / rect.height;
    const nx = layer === 'split' ? (x - (x < 160 ? 4 : 164)) / 152 : (x - 26) / 240;
    const ny = layer === 'split' ? (y - 12) / 152 : (y - 14) / 240;
    return nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1 ? { x: nx, y: ny } : null;
  };

  const applyBrushAt = (point: typeof pen) => {
    if (brushTool === 'none') return;
    setPen(point);
    setActiveNote('');
    const bxCenter = point.x * brush.size - 0.5;
    const byCenter = (1 - point.y) * brush.size - 0.5;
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

  const beginStroke = (point: typeof pen) => {
    setUndoStack((s) => [...s.slice(-19), brush]);
    applyBrushAt(point);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (brushTool === 'none') return;
    const point = pointerPosition(e);
    if (!point) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    beginStroke(point);
  };

  const handlePenKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (brushTool === 'none') return;
    const step = 2 / brush.size;
    const { x, y } = pen;
    switch (e.key) {
      case 'ArrowLeft': setPen({ x: Math.max(0, x - step), y }); break;
      case 'ArrowRight': setPen({ x: Math.min(1, x + step), y }); break;
      case 'ArrowUp': setPen({ x, y: Math.max(0, y - step) }); break;
      case 'ArrowDown': setPen({ x, y: Math.min(1, y + step) }); break;
      case 'Enter': case ' ': beginStroke(pen); break;
      default: return;
    }
    e.preventDefault();
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const last = undoStack[undoStack.length - 1];
    setBrush(last);
    setHasBrushEdits(last.ampMul.some(a => a !== 1) || last.phaseAdd.some(a => a !== 0));
    setUndoStack(undoStack.slice(0, -1));
  };

  const clearBrush = () => {
    setBrush(createEmptyBrush(64));
    setHasBrushEdits(false);
    setUndoStack([]);
  };

  const resetTo = (preset: S2PresetMeta) => {
    setDbFloor(-40);
    setPane('field');
    clearBrush();
    setLayer('split');
    setPen({ x: .5, y: .5 });
    setBrushTool('none');
    setRightPhase(0);
    setProbeU(0);
    setShowVerticalCut(true);
    setActiveNote(preset.note);
    onChange({ ...preset.patch, reflectorFeed: undefined, rightPhaseDeg: undefined, obliquityOn: false });
  };

  const change = (patch: Partial<ApertureConfig>) => {
    setActiveNote('');
    onChange(patch.shape || patch.taper ? { ...patch, reflectorFeed: undefined } : patch);
  };

  // Build principal cut SVG paths
  const cutPaths = useMemo(() => {
    const W = 420;
    const H = 172;
    const padL = 34;
    const padR = 12;
    const padT = 12;
    const padB = 22;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const toX = (u: number) => padL + ((u + 1) / 2) * pw;
    const toY = (db: number) => padT + ((0 - Math.max(dbFloor, Math.min(0, db))) / (0 - dbFloor)) * ph;

    const pU: string[] = [];
    const pV: string[] = [];
    for (let i = 0; i < result.cutAxis.length; i++) {
      const u = result.cutAxis[i];
      const x = toX(u).toFixed(1);
      if (u ** 2 + result.uCutAtV ** 2 <= 1 + 1e-12) pU.push(`${!pU.length ? 'M' : 'L'}${x},${toY(result.cutUDb[i]).toFixed(1)}`);
      if (u ** 2 + result.vCutAtU ** 2 <= 1 + 1e-12) pV.push(`${!pV.length ? 'M' : 'L'}${x},${toY(result.cutVDb[i]).toFixed(1)}`);
    }
    return { W, H, padL, padR, padT, padB, toX, toY, uPath: pU.join(' '), vPath: pV.join(' ') };
  }, [result, dbFloor]);

  // Iron Rule #1: Check reconciliation errors
  const ana = result.firstNullU !== null && result.sllXDb > -79 ? result.analytic : null;
  const hpbwErrPct = ana ? (Math.abs(result.hpbwXDeg - ana.hpbwXDeg) / ana.hpbwXDeg) * 100 : null;
  const sllErrDb = ana ? Math.abs(result.sllXDb - ana.sllXDb) : null;
  const etaErr = ana ? Math.abs(result.etaT - ana.etaT) : null;
  const reconcilePass = hpbwErrPct !== null && sllErrDb !== null && hpbwErrPct <= 0.5 && sllErrDb <= 0.1;
  const lowResolution = config.shape === 'rect' &&
    Math.min(config.aLambda, config.bLambda) < 12 * result.widthLambda / result.ns;
  const smallApertureWarn = Math.min(config.aLambda, config.shape === 'rect' ? config.bLambda : config.aLambda) < 2.0;

  const simpleRect = config.shape === 'rect' && !hasBrushEdits && !rightPhase && !config.tiltU0 &&
    !config.tiltV0 && !config.defocusSx && !config.defocusSy && !config.randomEpsLambda &&
    !config.strutWidthLambda && !config.blockageRatio && !config.obliquityOn;
  const toggleEdge = () => {
    const cosine = config.taper === 'uniform';
    change({ taper: cosine ? 'te10' : 'uniform' });
    setLayer('split');
    if (!simpleRect) return;
    setProbeU(1 / config.aLambda);
    setActiveNote(cosine
      ? '探针对准均匀照明的第一零点。压低边缘后，两半口径的合场幅值仍相等，两支箭头还恰好反向吗？'
      : '恢复均匀照明，探针又落回第一零点。试试再把边缘压低，横向副瓣和束宽各往哪边变？');
  };

  const referenceField = simpleRect && config.taper === 'uniform' ? config.aLambda * config.bLambda / (4 * 2) : null;
  const halve = config.bLambda >= 4;
  const height = halve ? config.bLambda / 2 : config.bLambda * 2;
  const selectPhase = (value: number) => {
    setRightPhase(value);
    setActiveNote('');
    setProbeU(0);
    if (layer === 'amp') setLayer('split');
  };

  return (
    <div className="sb" id="sb-S2" data-no-math="true">
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">从口面场计算远区方向图</span>
        <span className="sb-sub">两半口径发出的波，在哪个方向相加？选预设会清除画笔和额外相位。</span>
        <span className="sp" />
        <span className="fwd-tag">↩ 5.4 可见区</span>
        <span className="fwd-tag">▶ 8.4 近场平面波谱</span>
      </div>

      <div className="s2-intro">
        <div className="s2-actions">
          <button type="button" className="ibtn" onClick={() => resetTo(openingPreset)}>{openingPreset.label}</button>
          {config.shape === 'rect' &&
            <button type="button" className="ibtn" onClick={() => change({ bLambda: height })}>
              {halve ? '只把高度减半' : '只把高度加倍'}
            </button>}
          {config.shape === 'rect' && (config.taper === 'uniform' || config.taper === 'te10') &&
            <button type="button" className="ibtn" onClick={toggleEdge}>
              {config.taper === 'uniform' ? '只压低左右边缘' : '恢复均匀幅度'}
            </button>}
          <button type="button" className="ibtn" aria-pressed={rightPhase === 180} onClick={() => selectPhase(rightPhase === 180 ? 0 : 180)}>
            {rightPhase === 180 ? '撤销右半翻相' : '右半翻相 180°'}
          </button>
          <div className="sl" data-tok="phase">
            <label htmlFor="s2-right-phase">右半附加相位</label>
            <input type="range" id="s2-right-phase" min={0} max={180} step={5} value={rightPhase}
              style={{ '--p': (rightPhase / 1.8) + '%' } as React.CSSProperties}
              onChange={(e) => selectPhase(Number(e.target.value))} />
            <output>{rightPhase}°</output>
          </div>
        </div>

        <FeedNote config={config} />
        {opening && importedField && <div className="s2-caption">
          开场选定 u = {Number(opening.u.toFixed(4))}，v = 0。以同一照明正前方的场幅为 1，
          连续口径解析值为 {opening.expected.toFixed(3)}，网格逐点相加得 {Math.sqrt(importedField.power / result.broadside.power).toFixed(3)}。
        </div>}
        <div className="s2-summary" aria-live="polite" aria-atomic="true">
          <div>轴向功率<b>{percent(result.broadside.power)}</b></div>
          <div>峰值功率<b>{percent(result.broadside.peakPower)}</b></div>
          <div>峰位 u<b>{twin ? '±' + Math.abs(result.peakU).toFixed(3) : result.peakU.toFixed(3)}</b></div>
          <div>横向束宽<b>{result.hpbwXDeg.toFixed(2)}°</b></div>
          <div>纵向束宽<b>{result.hpbwYDeg.toFixed(2)}°</b></div>
        </div>
        <div className="s2-caption">上方功率以同面积、同口面总功率的均匀同相口径在正前方产生的功率密度为 100%。束宽按各自波峰的半功率点测量。</div>
        {referenceField !== null && <div className="s2-caption" aria-live="polite">
          <strong>沿用原来的 4λ × 2λ 作参照</strong>　保持口面场强，面积是原来的 {Number(referenceField.toFixed(3))} 倍，
          正前方场幅为原来的 {percent(referenceField)}，功率密度为原来的 <b>{percent(referenceField ** 2)}</b>。
        </div>}
        <div className="s2-prompt">
          {twin && result.broadside.power < 1e-14
            ? '幅度图没变，轴向却成了零点。切到波峰，看左右两半的相量怎样重新相加。'
            : activeNote || (hasBrushEdits ? '画笔留下的局部变化打破了哪些对称性？撤销一笔，比较波峰和副瓣。'
            : rightPhase ? '看正前方的两支箭头。右半继续转动时，合场幅值和轴向功率会等比例变化吗？'
            : simpleRect && config.taper === 'uniform'
              ? '只改高度，观察横向和纵向束宽。再保持口径不动，只改变右半的相位。'
              : '移动横向探针。经过亮区和暗区时，左右两半的相量怎样叠加？')}
        </div>
        <div className="s2-presets">
          <span>换个口径</span>
          {S2_PRESETS.map((preset) =>
            <button key={preset.id} type="button" className="ibtn sm" onClick={() => resetTo(preset)}>{preset.label}</button>)}
        </div>
        <div className="seg s2-mobile" role="group" aria-label="切换实验视图">
          {(['aperture', 'field', 'readings'] as const).map((name, i) =>
            <button key={name} type="button" aria-pressed={pane === name} onClick={() => setPane(name)}>{['调口径', '看远场', '看相量与核验'][i]}</button>)}
        </div>
      </div>
      <div className="s2-work" data-pane={pane}>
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
            aria-label="口径场。开启画笔后，用方向键移动，回车落笔。"
            tabIndex={brushTool === 'none' ? -1 : 0}
            onKeyDown={handlePenKey}
            ref={apCanvasRef}
            data-testid="s2-aperture-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              const point = pointerPosition(e);
              if (point) applyBrushAt(point);
            }}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
            onLostPointerCapture={() => {
              drawingRef.current = false;
            }}
            style={{
              width: '100%',
              maxWidth: 320,
              margin: '0 auto',
              touchAction: brushTool === 'none' ? 'auto' : 'none',
              cursor: brushTool === 'none' ? 'default' : 'crosshair',
              borderRadius: 6,
            }}
          />

          <div className="s2-caption">
            <div>横轴 x′，纵轴 y′。画幅随尺寸缩放，边长 {result.widthLambda.toFixed(2)}λ。</div>
            蓝色表示场幅，1 以上饱和。<span className="s2-legend"><span className="s2-wheel" /> −π · 0 · π</span>
            {brushTool !== 'none' && <div>在任一图上拖动，或用方向键移笔、回车落笔。两图同步修改。</div>}
          </div>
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
                    onClick={() => change({ shape: sh })}
                  >
                    {sh === 'rect' ? '矩形' : sh === 'circle' ? '圆形' : '圆环'}
                  </button>
                ))}
              </div>
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s2-a">{config.shape === 'rect' ? '宽 a' : config.shape === 'array16' ? '阵长 L' : '直径 Dₐ'}</label>
              <input
                id="s2-a"
                type="range"
                min={1}
                max={S2_MAX_DIAMETER}
                step={0.5}
                value={config.aLambda}
                style={{ '--p': `${((config.aLambda - 1) / (S2_MAX_DIAMETER - 1)) * 100}%` } as React.CSSProperties}
                onChange={(e) => change({ aLambda: Number(e.target.value) })}
              />
              <output>{Number(config.aLambda.toFixed(2))} λ</output>
            </div>

            {config.shape === 'rect' && (
              <div className="sl" data-tok="geom">
                <label htmlFor="s2-b">高 b</label>
                <input
                  id="s2-b"
                  type="range"
                  min={1}
                  max={S2_MAX_DIAMETER}
                  step={0.5}
                  value={config.bLambda}
                  style={{ '--p': `${((config.bLambda - 1) / (S2_MAX_DIAMETER - 1)) * 100}%` } as React.CSSProperties}
                  onChange={(e) => change({ bLambda: Number(e.target.value) })}
                />
                <output>{Number(config.bLambda.toFixed(2))} λ</output>
              </div>
            )}

            <div className="row" style={{ gap: 6 }}>
              <label htmlFor="s2-taper" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>锥削</label>
              <select
                id="s2-taper"
                value={config.reflectorFeed ? 'reflector' : config.taper}
                onChange={(e) => change({ taper: e.target.value as ApertureTaperType })}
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
                {config.reflectorFeed && <option value="reflector">共享反射面照明</option>}
                <option value="uniform">均匀照射 (1)</option>
                <option value="te10">TE₁₀ 余弦 (x 向 cos)</option>
                <option value="cos2">二维余弦平方 (cos²)</option>
                <option value="parabolic1">圆抛物线 (1−ρ²)</option>
                <option value="parabolic2">重锥削 (1−ρ²)²</option>
                <option value="pedestal">基座 + 抛物线</option>
                <option value="gaussian">高斯锥削</option>
              </select>
            </div>

            {!config.reflectorFeed && (config.taper === 'pedestal' || config.taper === 'gaussian') && (
              <div className="sl" data-tok="amp">
                <label htmlFor="s2-edge">边缘电平</label>
                <input
                  id="s2-edge"
                  type="range"
                  min={-40}
                  max={0}
                  step={0.5}
                  value={config.edgeDb}
                  style={{ '--p': `${((config.edgeDb + 40) / 40) * 100}%` } as React.CSSProperties}
                  onChange={(e) => change({ edgeDb: Number(e.target.value) })}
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
                onChange={(e) => change({ tiltU0: Number(e.target.value) })}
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
                onChange={(e) => change({ defocusSx: Number(e.target.value) })}
              />
              <output>{config.defocusSx.toFixed(2)} λ</output>
            </div>

            <div className="sl" data-tok="warn">
              <label htmlFor="s2-block">中心遮挡</label>
              <input
                id="s2-block"
                type="range"
                min={0}
                max={S2_MAX_BLOCKAGE}
                step={0.01}
                value={config.blockageRatio}
                style={{ '--p': `${(config.blockageRatio / S2_MAX_BLOCKAGE) * 100}%` } as React.CSSProperties}
                onChange={(e) => change({ blockageRatio: Number(e.target.value) })}
              />
              <output>{(config.blockageRatio * 100).toFixed(0)}%</output>
            </div>

            <div className="sl" data-tok="warn">
              <label htmlFor="s2-rand">随机误差 ε/λ</label>
              <input
                id="s2-rand"
                type="range"
                min={0}
                max={S2_MAX_EPS}
                step={0.005}
                value={config.randomEpsLambda}
                style={{ '--p': `${(config.randomEpsLambda / S2_MAX_EPS) * 100}%` } as React.CSSProperties}
                onChange={(e) => change({ randomEpsLambda: Number(e.target.value) })}
              />
              <output>{config.randomEpsLambda.toFixed(4)} λ</output>
            </div>
          </div>

          {lowResolution && <div className="s2-caption">短边不足 12 个网格。此时应优先用解析值核对束宽和副瓣。</div>}
          {smallApertureWarn && (
            <div style={{ fontSize: 11, color: 'var(--c-geom)', background: 'var(--c-sunk)', padding: '6px 8px', borderRadius: 6, display: 'flex', gap: 5, alignItems: 'center' }}>
              <AlertTriangle size={13} />
              短边小于 2λ 时口径近似误差增大，第一副瓣可能落在可见区外。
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
            aria-label="远场强度图，橙环为波峰，白点为横切面探针。"
            ref={uvCanvasRef}
            data-testid="s2-uv-canvas"
            style={{ width: 248, maxWidth: '100%', height: 'auto', aspectRatio: 1, margin: '0 auto', borderRadius: 6, border: '1px solid var(--c-rule)' }}
          />

          <div className="s2-caption">橙环标波峰，白点是探针。蓝色表示相对强度，圆外方向不传播。</div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={config.obliquityOn}
                onChange={(e) => change({ obliquityOn: e.target.checked })}
              />
              倾斜因子 ½(1+cosθ)
            </label>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={showVerticalCut}
                onChange={(e) => setShowVerticalCut(e.target.checked)}
              />
              叠加纵切面
            </label>
          </div>

          {/* Dual Principal Cuts SVG */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)', marginBottom: 4 }}>
              <span>
                <span style={{ color: 'var(--c-beam)', fontWeight: 600 }}>— 横切面 v = {result.uCutAtV.toFixed(3)}</span>{' '}
                {showVerticalCut && <span style={{ color: 'var(--c-hfield)', fontWeight: 600 }}>- - 纵切面 u = {result.vCutAtU.toFixed(3)}</span>}
              </span>
              <span className="num">dB</span>
            </div>
            <svg viewBox={`0 0 ${cutPaths.W} ${cutPaths.H}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {[0, -10, -20, -30, dbFloor].filter((v, i, a) => a.indexOf(v) === i && v >= dbFloor).map((db) => {
                const y = cutPaths.toY(db);
                return (
                  <g key={db}>
                    <line x1={cutPaths.padL} y1={y} x2={cutPaths.W - cutPaths.padR} y2={y} stroke="var(--c-rule)" strokeDasharray="2 3" />
                    <text x={cutPaths.padL - 4} y={y + 3} textAnchor="end" fontSize={12} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{db}</text>
                  </g>
                );
              })}
              {/* -3 dB line */}
              <line x1={cutPaths.padL} y1={cutPaths.toY(-3)} x2={cutPaths.W - cutPaths.padR} y2={cutPaths.toY(-3)} stroke="var(--c-ok)" strokeDasharray="3 3" opacity={0.6} />
              {[-1, -0.5, 0, 0.5, 1].map((u) => (
                <text key={u} x={cutPaths.toX(u)} y={cutPaths.H - 6} textAnchor="middle" fontSize={12} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  {u.toFixed(1)}
                </text>
              ))}
              <path d={cutPaths.uPath} fill="none" stroke="var(--c-beam)" strokeWidth={2} />
              {showVerticalCut && (
                <path d={cutPaths.vPath} fill="none" stroke="var(--c-hfield)" strokeWidth={2.1} strokeDasharray="5 4" />
              )}
              {opening && <line aria-label="开场的观察方向" x1={cutPaths.toX(opening.u)} x2={cutPaths.toX(opening.u)}
                y1={cutPaths.padT} y2={cutPaths.H - cutPaths.padB} stroke="var(--c-copper)" strokeWidth={2} strokeDasharray="4 2" />}
              <line x1={cutPaths.toX(u)} x2={cutPaths.toX(u)} y1={cutPaths.padT} y2={cutPaths.H - cutPaths.padB} stroke="var(--c-copper)" />
              <circle cx={cutPaths.toX(u)} cy={cutPaths.toY(10 * Math.log10(Math.max(1e-12, probe.power / Math.max(1e-12, result.uCutPeakPower))))}
                r={4.5} fill="var(--c-paper)" stroke="var(--c-copper)" strokeWidth={2} />
            </svg>
            <div className="s2-caption">各切面以自身波峰为 0 dB，低于 {dbFloor} dB 的部分贴底显示。{twin && '纵切面经过其中一个峰。'}</div>
          </div>
        </div>

        {/* Column 3: Reconciliation and diagnostics */}
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="s2-probe">
            <div className="sl" data-tok="geom">
              <label htmlFor="s2-probe">横向探针 u</label>
              <input id="s2-probe" type="range" min={-1} max={1} step={.002} value={u}
                style={{ '--p': ((1 + u) * 50) + '%' } as React.CSSProperties}
                onChange={(e) => setProbeU(Math.min(limitU, Math.max(-limitU, Number(e.target.value))))} />
              <output>{Number(u.toFixed(4))}</output>
            </div>
            <div className="row">
              <button type="button" className="ibtn sm" onClick={() => setProbeU(0)}>{result.uCutAtV ? '回到 u = 0' : '正前方'}</button>
              <button type="button" className="ibtn sm" onClick={() => setProbeU(result.peakU)}>{twin ? '一侧波峰' : '横切面波峰'}</button>
              {twin && <button type="button" className="ibtn sm" onClick={() => setProbeU(-result.peakU)}>另一侧波峰</button>}
              {opening && <button type="button" className="ibtn sm" onClick={() => setProbeU(opening.u)}>开场方向</button>}
            </div>
            <PhasorSum probe={probe} />
            <div className="s2-caption" aria-live="polite">箭头已计入传播路差。合场幅值的平方给出探针处相对功率 <strong>{percent(probe.power)}</strong>，与上方轴向功率使用同一参考。</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>解析与网格核验</span>
            {ana ? (
              <span className={`tag-badge${reconcilePass ? ' ok' : ' warn'}`}>
                {reconcilePass && <CheckCircle2 size={11} />}
                {reconcilePass ? '核验通过' : '偏差超限'}
              </span>
            ) : (
              <span className="tag-badge">数值计算</span>
            )}
          </div>

          {ana ? (
            <div style={{ fontSize: 12 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)', marginBottom: 6 }}>{ana.label}</div>
              <table className="cmp" data-testid="s2-reconcile-table" style={{ margin: 0, fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>指标</th>
                    <th className="num">网格</th>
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
                核验标准为横向束宽偏差 ≤ 0.5%，副瓣偏差 ≤ 0.1 dB。
              </div>
            </div>
          ) : (
            <div className="ro-list">
              <div className="ro">
                <span className="k">HPBW<sub>x</sub> / HPBW<sub>y</sub></span>
                <span className="v">{result.hpbwXDeg.toFixed(2)}° / {result.hpbwYDeg.toFixed(2)}°</span>
              </div>
              <div className="ro">
                <span className="k">横切面最大副瓣</span>
                <span className="v">{twin ? '双主峰' : result.firstNullU === null || result.sllXDb < -79 ? '未分辨' : result.sllXDb.toFixed(2) + ' dB'}</span>
              </div>
              <div className="ro">
                <span className="k">波束指向 (u, v)</span>
                <span className="v">({twin ? '±' + Math.abs(result.peakU).toFixed(3) : result.peakU.toFixed(3)}, {result.peakV.toFixed(3)})</span>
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

          <div className="s2-caption">
            口面采样 {result.ns} × {result.ns}，间距 {(result.widthLambda / result.ns).toFixed(3)}λ。
            补零到 {result.nf} × {result.nf} 后，热图网格 Δu = {result.du.toFixed(4)}。
            热图按复场插值，切面另按 0.002 步长求和，探针按选定方向直接求和。
            补零不能恢复小于网格的细节。方向性取口径近似值，未计馈电等损耗。
          </div>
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
  );
}
