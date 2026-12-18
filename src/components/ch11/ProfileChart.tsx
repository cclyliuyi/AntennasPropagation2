import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  chapmanPeak,
  chapmanLayerNe,
  profileNe,
  plasmaFreqMhz,
  electronDensityFromFpMhz,
  type ChapmanLayerParams,
  type IonoLayerId,
} from '../../kernel/propIono/index.ts';

export const layerColors = { D: '#a95620', E: '#17756a', F1: '#885199', F2: '#2667ac' };
const bands = { D: [60, 90], E: [90, 140], F1: [140, 210], F2: [210, 500] };
const axes = { linear: '密度', ne: '密度 · 对数', fp: '等离子体频率' };
type Axis = keyof typeof axes;
const ticks = {
  linear: ['0', '0.6', '1.2', '1.8', '2.4', '3.0'],
  ne: ['10⁸', '10⁹', '10¹⁰', '10¹¹', '10¹²', '10¹³'],
  fp: ['0', '3.2', '6.4', '9.6', '12.8', '16'],
};
const titles = { linear: '电子密度 Nₑ / (10¹² m⁻³)', ne: '电子密度 Nₑ / m⁻³（对数）', fp: '等离子体频率 fₚ / MHz' };
const x0 = 43,
  width = 358,
  floor = 348,
  scale = 0.49;
const y = (h: number) => floor - scale * h;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const limits = {
  D: { maxNe: 3e9, minH: 2, maxH: 10, minHm: 60, maxHm: 110 },
  E: { maxNe: 4e11, minH: 4, maxH: 20, minHm: 90, maxHm: 165 },
  F1: { maxNe: 6e11, minH: 8, maxH: 40, minHm: 140, maxHm: 310 },
  F2: { maxNe: 3e12, minH: 15, maxH: 80, minHm: 220, maxHm: 450 },
};

interface ChartProps {
  layers: ChapmanLayerParams[];
  chi: number;
  layer: ChapmanLayerParams;
  highlight: IonoLayerId | null;
  onHighlight?: (id: IonoLayerId | null) => void;
  onEdit: (patch: Partial<ChapmanLayerParams>) => void;
}

export function ProfileChart({ layers, chi, layer, highlight, onHighlight, onEdit }: ChartProps) {
  const [axis, setAxis] = useState<Axis>('linear');
  const [probe, setProbe] = useState(200);
  const drag = useRef<{ kind: 'peak' | 'width' | 'probe'; dx: number; dy: number } | null>(null);
  const x = (ne: number) => {
    const normalized =
      axis === 'ne' ? (Math.log10(Math.max(1e8, ne)) - 8) / 5 : axis === 'fp' ? plasmaFreqMhz(ne) / 16 : ne / 3e12;
    return x0 + width * clamp(normalized, 0, 1);
  };
  const { NmPeak, hmPeakKm } = chapmanPeak(layer, chi);
  const peakX = x(NmPeak),
    peakY = y(hmPeakKm);
  const shoulderH = hmPeakKm + 2 * layer.H;
  const shoulderX = x(chapmanLayerNe(shoulderH, layer, chi));
  const plots = useMemo(() => {
    const h = Array.from({ length: 326 }, (_, i) => i * 2);
    const line = (ne: (a: number) => number) =>
      'M' + h.map((a) => x(ne(a)).toFixed(2) + ',' + y(a).toFixed(2)).join(' L');
    return {
      full: line((a) => profileNe(layers, a, chi)),
      parts: layers
        .filter((l) => l.enabled && l.Nm > 0)
        .map((l) => ({ id: l.id, d: line((a) => chapmanLayerNe(a, l, chi)) })),
    };
  }, [layers, chi, axis]);

  const coordinates = (e: PointerEvent<SVGGraphicsElement>) => {
    const matrix = e.currentTarget.getScreenCTM()!;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  };
  function begin(e: PointerEvent<SVGGraphicsElement>, kind: 'peak' | 'width' | 'probe') {
    if (!e.isPrimary) return;
    e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
    const point = coordinates(e);
    drag.current = { kind, dx: point.x - peakX, dy: point.y - (kind === 'peak' ? peakY : y(shoulderH)) };
    if (kind === 'probe') setProbe(clamp(Math.round((floor - point.y) / scale), 0, 650));
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    const point = coordinates(e);
    const height = (floor - point.y) / scale;
    if (d.kind === 'probe') return setProbe(clamp(Math.round(height), 0, 650));
    const { minHm, maxHm, maxNe, minH, maxH } = limits[layer.id];
    const logSec = -Math.log(Math.cos((chi * Math.PI) / 180));
    const h = height + d.dy / scale;
    if (d.kind === 'width') {
      onEdit({ H: clamp(Math.round((h - layer.hm) / (2 + logSec)), minH, maxH) });
      return;
    }
    const norm = clamp((point.x - d.dx - x0) / width, 0, 1);
    const ne =
      axis === 'ne' ? 10 ** (8 + 5 * norm) : axis === 'fp' ? electronDensityFromFpMhz(16 * norm) : 3e12 * norm;
    // Undo the current solar-angle correction to edit the zenith parameters.
    const step = maxNe / 300;
    const hm = clamp(Math.round(h - layer.H * logSec), minHm, maxHm);
    const Nm = clamp(Math.round((ne * Math.exp(0.5 * logSec)) / step) * step, step, maxNe);
    onEdit({
      ...(Math.abs(point.y - d.dy - peakY) >= 0.45 ? { hm } : {}),
      ...(Math.abs(point.x - d.dx - peakX) >= 0.5 ? { Nm } : {}),
    });
  }
  const probeNe = profileNe(layers, probe, chi);
  const handles = layer.enabled && NmPeak > 0;
  const markedBands = (Object.keys(bands) as IonoLayerId[]).filter(
    (id) => id === highlight || layers.some((l) => l.id === id && l.enabled && l.Nm > 0),
  );
  return (
    <div className="s1-profile-chart">
      <div className="seg">
        {(Object.keys(axes) as Axis[]).map((k) => (
          <button key={k} type="button" aria-pressed={axis === k} onClick={() => setAxis(k)}>
            {axes[k]}
          </button>
        ))}
      </div>
      <button type="button" className="ibtn sm" aria-pressed={axis === 'ne' && probe === 80}
        onClick={() => { setAxis('ne'); setProbe(80); }}>对照 80 km</button>
      <svg
        viewBox="0 0 440 399"
        role="img"
        aria-label="电离层高度剖面。实线是总量，虚线是各层，图下可调探针与层参数。"
        onPointerMove={move}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <text x="8" y="19" fill="#465c72">
          高度 / km
        </text>
        {markedBands.map((id) => (
          <rect
            key={id}
            x={x0}
            y={y(bands[id][1])}
            width={width}
            height={scale * (bands[id][1] - bands[id][0])}
            fill={layerColors[id]}
            opacity={id === highlight ? 0.17 : 0.048}
          />
        ))}
        {[0, 100, 200, 300, 400, 500, 600].map((h) => (
          <g key={h}>
            <line x1={x0} y1={y(h)} x2={401} y2={y(h)} stroke="#c9d6e0" strokeDasharray="4 4" />
            <text x="36" y={y(h) + 5} textAnchor="end" fill="#465c72">
              {h}
            </text>
          </g>
        ))}
        {ticks[axis].map((v, i) => (
          <g key={i}>
            <line x1={x0 + (width * i) / 5} x2={x0 + (width * i) / 5} y1={y(650)} y2={floor} stroke="#d9e2ea" />
            <text x={x0 + (width * i) / 5} textAnchor="middle" y="367" fill="#465c72">
              {v}
            </text>
          </g>
        ))}
        <text x="220" y="391" textAnchor="middle" fill="#344e69">
          {titles[axis]}
        </text>
        {axis === 'linear' && <path d={plots.full + ' L43 ' + y(650) + ' V348 Z'} fill="#559dd5" opacity=".24" />}
        <path d={plots.full} stroke="#155991" fill="none" strokeWidth="3" />
        {plots.parts.map(({ id, d }) => (
          <path
            key={id}
            d={d}
            fill="none"
            stroke={layerColors[id]}
            strokeWidth={highlight === id ? 2.5 : 1.5}
            strokeDasharray="5 4"
          />
        ))}
        {markedBands.map((id) => (
          <text
            key={id}
            x={407}
            y={y((bands[id][0] + bands[id][1]) / 2) + 5}
            fill={layerColors[id]}
            style={{ cursor: 'pointer' }}
            fontWeight="bold"
            onClick={() => onHighlight?.(highlight === id ? null : id)}
          >
            {id}
          </text>
        ))}
        <line x1={x0} x2="401" y1={y(probe)} y2={y(probe)} stroke="#8f561c" strokeDasharray="3 2" />
        <circle cx={x(probeNe)} cy={y(probe)} r={4.5} fill="#a85c18" stroke="white" strokeWidth="1.8" />
        <rect
          x={x0}
          y={y(650)}
          width={width}
          height={650 * scale}
          fill="transparent"
          style={{ cursor: 'ns-resize', touchAction: 'pan-x' }}
          onPointerDown={(e) => begin(e, 'probe')}
        />
        {handles && (
          <>
            {shoulderH <= 650 && (layer.id === 'F2' || layer.H >= 25) && (
              <g>
                <path
                  d={'M' + shoulderX + ',' + y(shoulderH) + 'V' + peakY + 'H' + peakX}
                  stroke="#2974b8"
                  strokeDasharray="3 4"
                  fill="none"
                  pointerEvents="none"
                />
                <rect
                  x={shoulderX - 5}
                  y={y(shoulderH) - 5}
                  width="10"
                  height="10"
                  fill="white"
                  stroke="#2175b8"
                  strokeWidth="2"
                />
                {shoulderX < 259 && Math.abs(probe - shoulderH) > 22 && layer.H > 21 && (
                  <text x={shoulderX + 15} y={y(shoulderH) + 4} fill="#20639a" pointerEvents="none">
                    ↕ 调标高 H = {layer.H} km
                  </text>
                )}
                <circle
                  cx={shoulderX}
                  cy={y(shoulderH)}
                  r="16"
                  fill="transparent"
                  style={{ cursor: 'ns-resize', touchAction: 'none' }}
                  onPointerDown={(e) => begin(e, 'width')}
                >
                  <title>上下拖方块调节标高 H</title>
                </circle>
              </g>
            )}
            {peakX < 240 && Math.abs(probe - hmPeakKm) > 22 && (
              <text x={peakX + 18} y={peakY + 4} fill="#18578a" pointerEvents="none">
                {layer.id} 峰 · {hmPeakKm.toFixed(0)} km
              </text>
            )}
            <circle cx={peakX} cy={peakY} r={8} fill="#18578a" stroke="white" strokeWidth="2.5" />
            <circle
              cx={peakX}
              cy={peakY}
              r={18}
              fill="transparent"
              style={{ cursor: 'move', touchAction: 'none' }}
              onPointerDown={(e) => begin(e, 'peak')}
            >
              <title>左右改峰值，上下改峰高</title>
            </circle>
          </>
        )}
      </svg>
      <label className="sl">
        <span className="lb">
          <span>
            高度探针 <b>{probe} km</b>
          </span>
          <span>Nₑ {probeNe.toExponential(2)} m⁻³{axis === 'ne' && probeNe < 1e8 && '（低于对数轴下限，标在左边界）'}</span>
          <span>fₚ {plasmaFreqMhz(probeNe).toFixed(2)} MHz</span>
        </span>
        <input
          type="range"
          aria-label="高度探针"
          min={0}
          max={650}
          value={probe}
          onChange={(e) => setProbe(+e.target.value)}
        />
      </label>
    </div>
  );
}
