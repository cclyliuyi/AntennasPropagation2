import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_NEAR_FIELD_PARAMS,
  computeNearFieldGrid2D,
  evaluateNearFieldFocusing,
  type NearFieldFocusingParams,
  type NearFieldFocusingResult,
} from '../kernel/frontier6g/nearFieldFocusing.ts';
import { Formula } from './Formula.tsx';

type ViewMode = 'nf' | 'ff';

interface NearFieldFocusingSandboxProps {
  preset?: NearFieldFocusingParams;
  onResultChange?: (result: NearFieldFocusingResult) => void;
}

export const NearFieldFocusingSandbox = memo(function NearFieldFocusingSandbox({
  onResultChange, preset,
}: NearFieldFocusingSandboxProps) {
  const [params, setParams] = useState<NearFieldFocusingParams>({
    ...DEFAULT_NEAR_FIELD_PARAMS,
  });
  useEffect(()=>{if(preset)setParams(preset)},[preset]);
  const [mapMode, setMapMode] = useState<ViewMode>('nf');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; w: number; h: number } | null>(null);

  const result = useMemo(() => evaluateNearFieldFocusing(params), [params]);
  const grid = useMemo(() => computeNearFieldGrid2D(params, 84, 60), [params]);

  useEffect(() => {
    onResultChange?.(result);
  }, [result, onResultChange]);

  // Draw 2D focal intensity heatmap onto canvas whenever grid or view mode changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nx, ny, xMinM, xMaxM, yMinM, yMaxM, nfValues, ffValues } = grid;
    const vals = mapMode === 'nf' ? nfValues : ffValues;
    let slot = offRef.current;
    if (!slot || slot.w !== nx || slot.h !== ny) {
      const offscreen = document.createElement('canvas');
      offscreen.width = nx;
      offscreen.height = ny;
      const octx = offscreen.getContext('2d')!;
      slot = { canvas: offscreen, ctx: octx, img: octx.createImageData(nx, ny), w: nx, h: ny };
      offRef.current = slot;
    }
    const { canvas: offscreen, ctx: octx, img } = slot;

    for (let iy = 0; iy < ny; iy++) {
      // Flip y so +y is at top
      const srcY = ny - 1 - iy;
      for (let ix = 0; ix < nx; ix++) {
        const g = vals[srcY * nx + ix];
        // Map dB in [-22, 0] to [0, 1]
        const db = 10 * Math.log10(Math.max(1e-4, g));
        const t = Math.max(0, Math.min(1, (db + 22) / 22));

        // Light paper for weak fields, blue intermediate contours and warm focus.
        const u = Math.min(1,t/.72), v = Math.max(0,(t-.72)/.28);
        const r = Math.round(244-198*u+199*v);
        const gr = Math.round(248-120*u+13*v);
        const b = Math.round(252-59*u-151*v);

        const off = (iy * nx + ix) * 4;
        img.data[off] = Math.min(255, r);
        img.data[off + 1] = Math.min(255, gr);
        img.data[off + 2] = Math.min(255, b);
        img.data[off + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(offscreen, 0, 0, cw, ch);

    const toX = (xm: number) => ((xm - xMinM) / (xMaxM - xMinM)) * cw;
    const toY = (ym: number) => ((yMaxM - ym) / (yMaxM - yMinM)) * ch;

    // Draw array aperture bar at x = xMinM
    const apHalf = result.apertureM / 2;
    ctx.strokeStyle = '#132d41';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(4, toY(apHalf));
    ctx.lineTo(4, toY(-apHalf));
    ctx.stroke();

    // Draw focal point crosshair (r_0, theta_0)
    const rad = (result.params.focalAngleDeg * Math.PI) / 180;
    const fx = toX(result.params.focalRangeM * Math.cos(rad));
    const fy = toY(result.params.focalRangeM * Math.sin(rad));

    ctx.strokeStyle = '#132d41';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.moveTo(fx - 13, fy);
    ctx.lineTo(fx + 13, fy);
    ctx.moveTo(fx, fy - 13);
    ctx.lineTo(fx, fy + 13);
    ctx.stroke();

    // Draw co-angle User 2 marker if inside view
    const u2xM = result.params.user2RangeM * Math.cos(rad);
    const u2yM = result.params.user2RangeM * Math.sin(rad);
    if (u2xM <= xMaxM && Math.abs(u2yM) <= yMaxM) {
      const u2x = toX(u2xM);
      const u2y = toY(u2yM);
      ctx.strokeStyle = 'rgba(19,45,65,0.75)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(u2x, u2y, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw Fraunhofer R_ff vertical dashed line if inside view
    if (result.fraunhoferDistM <= xMaxM) {
      const rffX = toX(result.fraunhoferDistM);
      ctx.strokeStyle = 'rgba(19,45,65,0.65)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rffX, 0);
      ctx.lineTo(rffX, ch);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [grid, mapMode, result]);

  // 1D radial profile SVG geometry
  const PW = 400;
  const PH = 230;
  const pL = 44;
  const pR = 14;
  const pT = 18;
  const pB = 34;
  const inW = PW - pL - pR;
  const inH = PH - pT - pB;

  const rMin = result.radialProfile[0]?.rangeM ?? 0.4;
  const rMax = result.radialProfile[result.radialProfile.length - 1]?.rangeM ?? 25;
  const pxScale = (r: number) => pL + ((r - rMin) / Math.max(0.1, rMax - rMin)) * inW;
  const pyScale = (db: number) =>
    pT + ((0 - Math.max(-25, Math.min(0, db))) / 25) * inH;

  const nfRadialPts = result.radialProfile
    .map((pt) => `${pxScale(pt.rangeM).toFixed(1)},${pyScale(pt.nfGainDb).toFixed(1)}`)
    .join(' ');
  const ffRadialPts = result.radialProfile
    .map((pt) => `${pxScale(pt.rangeM).toFixed(1)},${pyScale(pt.ffGainDb).toFixed(1)}`)
    .join(' ');

  return (
    <div
      className="t2-sandbox"
      id="sb-t2-nearfield-focus"
      data-testid="nearfield-focusing-sandbox"
    >
      <div className="t2-sandbox-head">
        <div>
          <div className="t2-sandbox-kicker">
            6G 前沿主线 · 超大规模阵列（XL-MIMO）辐射近场球面波束聚焦
          </div>
          <h3>从远场“角度定向”到近场“三维点聚焦”</h3>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => setParams({ ...DEFAULT_NEAR_FIELD_PARAMS })}
        >
          <RotateCcw size={13} />
          28 GHz / 64 元基准
        </button>
      </div>

      {/* Key KPI Strip */}
      <div className="t2-kpi-grid">
        <div className="t2-kpi-card">
          <span>夫琅禾费远场边界 <Formula tex="2D^2/\lambda" /></span>
          <strong className="num">{result.fraunhoferDistM.toFixed(2)} m</strong>
          <small>
            口径 <span className="num">{(result.apertureM * 100).toFixed(1)} cm</span> · 菲涅耳下界{' '}
            <span className="num">{result.fresnelBoundM.toFixed(2)} m</span>
          </small>
        </div>
        <div className="t2-kpi-card">
          <span>当前焦点 <Formula tex="r_0" /> 处平面波失配损耗</span>
          <strong className={`num ${result.farFieldLossDb < -3 ? 'c-warn' : 'c-ok'}`}>
            {result.farFieldLossDb.toFixed(2)} dB
          </strong>
          <small>
            边缘二次相位差 <span className="num">{result.edgePhaseErrorDeg.toFixed(1)}°</span> · {result.zoneLabel}
          </small>
        </div>
        <div className="t2-kpi-card">
          <span>同角度双用户距离隔离 SIR</span>
          <strong className="num c-beam">+{result.user2SirNfDb.toFixed(1)} dB</strong>
          <small>
            用户 1（<span className="num">{result.params.focalRangeM.toFixed(1)} m</span>）vs 用户 2（
            <span className="num">{result.params.user2RangeM.toFixed(1)} m</span>）· 远场平面波{' '}
            <span className="num">{result.user2SirFfDb.toFixed(1)} dB</span>
          </small>
        </div>
      </div>

      {/* Dual visual: 2D Spatial Heatmap + 1D Radial Profile */}
      <div className="t2-dual-viz">
        <div className="t2-viz-pane">
          <div className="t2-pane-head">
            <span>二维空间聚焦强度分布 <Formula tex="(x,y)" /></span>
            <div className="t2-mini-seg" role="tablist" aria-label="波束权值模式">
              <button
                type="button"
                role="tab"
                aria-selected={mapMode === 'nf'}
                className={mapMode === 'nf' ? 'on' : ''}
                onClick={() => setMapMode('nf')}
              >
                近场球面聚焦
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mapMode === 'ff'}
                className={mapMode === 'ff' ? 'on' : ''}
                onClick={() => setMapMode('ff')}
              >
                传统远场平面波
              </button>
            </div>
          </div>

          <div className="t2-canvas-wrap">
            <canvas
              ref={canvasRef}
              width={420}
              height={230}
              className="t2-heatmap-canvas"
            />
            <div className="t2-canvas-caption">
              <span>x ∈ [{grid.xMinM.toFixed(1)}, {grid.xMaxM.toFixed(1)}] m（十字：目标焦点 r₀）</span>
              <span>y ∈ [−{grid.yMaxM.toFixed(1)}, +{grid.yMaxM.toFixed(1)}] m</span>
            </div>
          </div>
        </div>

        <div className="t2-viz-pane">
          <div className="t2-pane-head">
            <span>沿 <Formula tex="\theta_0" /> 方向的径向增益剖面（dB）</span>
            <span className="t2-inline-leg">
              <b style={{ color: 'var(--c-beam)' }}>— 球面聚焦</b>
              <b style={{ color: 'var(--c-warn)' }}>-- 远场平面波</b>
            </span>
          </div>

          <svg
            viewBox={`0 0 ${PW} ${PH}`}
            className="t2-svg"
            role="img"
            aria-label="近场球面聚焦与远场平面波径向归一化增益曲线对比"
          >
            {[0, -5, -10, -15, -20, -25].map((db) => (
              <g key={db}>
                <line
                  x1={pL}
                  y1={pyScale(db)}
                  x2={pL + inW}
                  y2={pyScale(db)}
                  stroke="var(--c-rule)"
                  strokeWidth={0.8}
                />
                <text
                  x={pL - 6}
                  y={pyScale(db) + 3.5}
                  textAnchor="end"
                  className="t2-svg-axis"
                >
                  {db}
                </text>
              </g>
            ))}

            {/* -3 dB reference */}
            <line
              x1={pL}
              y1={pyScale(-3)}
              x2={pL + inW}
              y2={pyScale(-3)}
              stroke="var(--c-rule2)"
              strokeDasharray="3 3"
              strokeWidth={0.9}
            />

            {/* Focal range marker */}
            <line
              x1={pxScale(result.params.focalRangeM)}
              y1={pT}
              x2={pxScale(result.params.focalRangeM)}
              y2={pT + inH}
              stroke="var(--c-beam)"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
            <text
              x={Math.min(pL + inW - 58, pxScale(result.params.focalRangeM) + 5)}
              y={pT + inH - 6}
              className="t2-svg-note"
              fill="var(--c-beam)"
            >
              r₀={result.params.focalRangeM.toFixed(1)} m
            </text>

            {/* Fraunhofer marker if visible */}
            {result.fraunhoferDistM <= rMax && (
              <>
                <line
                  x1={pxScale(result.fraunhoferDistM)}
                  y1={pT}
                  x2={pxScale(result.fraunhoferDistM)}
                  y2={pT + inH}
                  stroke="var(--c-ink3)"
                  strokeDasharray="2 3"
                  strokeWidth={1}
                />
                <text
                  x={pxScale(result.fraunhoferDistM) - 4}
                  y={pT + inH - 6}
                  textAnchor="end"
                  className="t2-svg-note"
                  fill="var(--c-ink3)"
                >
                  R_ff={result.fraunhoferDistM.toFixed(1)} m
                </text>
              </>
            )}

            <polyline
              fill="none"
              stroke="var(--c-warn)"
              strokeWidth={1.8}
              strokeDasharray="6 3"
              points={ffRadialPts}
            />
            <polyline
              fill="none"
              stroke="var(--c-beam)"
              strokeWidth={2.3}
              points={nfRadialPts}
            />

            {/* Focus dots */}
            <circle
              cx={pxScale(result.params.focalRangeM)}
              cy={pyScale(result.nfGainAtFocusDb)}
              r={4}
              fill="var(--c-beam)"
            />
            <circle
              cx={pxScale(result.params.focalRangeM)}
              cy={pyScale(result.ffGainAtFocusDb)}
              r={4}
              fill="var(--c-warn)"
            />

            <text
              x={pL + inW / 2}
              y={PH - 6}
              textAnchor="middle"
              className="t2-svg-caption"
            >
              径向距离 r（m）
            </text>
          </svg>
        </div>
      </div>

      {/* Controls */}
      <div className="t2-controls-grid">
        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>载频 <Formula tex="f" /></span>
            <strong className="num">{result.params.freqGhz.toFixed(1)} GHz</strong>
          </div>
          <input
            type="range"
            min={3.5}
            max={60}
            step={0.5}
            value={result.params.freqGhz}
            onChange={(e) =>
              setParams((p) => ({ ...p, freqGhz: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>阵元规模 <Formula tex="N" />（<Formula tex="d=\lambda/2" />）</span>
            <strong className="num">{result.params.nElements} 元</strong>
          </div>
          <input
            type="range"
            min={16}
            max={128}
            step={8}
            value={result.params.nElements}
            onChange={(e) =>
              setParams((p) => ({ ...p, nElements: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>聚焦距离 <Formula tex="r_0" /></span>
            <strong className="num">{result.params.focalRangeM.toFixed(1)} m</strong>
          </div>
          <input
            type="range"
            min={0.8}
            max={25}
            step={0.2}
            value={result.params.focalRangeM}
            onChange={(e) =>
              setParams((p) => ({ ...p, focalRangeM: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>聚焦方位角 <Formula tex="\theta_0" /></span>
            <strong className="num">{result.params.focalAngleDeg}°</strong>
          </div>
          <input
            type="range"
            min={-40}
            max={40}
            step={2}
            value={result.params.focalAngleDeg}
            onChange={(e) =>
              setParams((p) => ({ ...p, focalAngleDeg: Number(e.target.value) }))
            }
          />
        </label>
      </div>

      <div className="t2-takeaway">
        <strong>与第 2 章边界贯通：</strong>
        在 28 GHz、64 元半波长阵列下，仅 <span className="num">33.7 cm</span> 的孔径就把远场边界推到了{' '}
        <span className="num">21.25 m</span>——几乎覆盖整个室内外微小区。此时继续套用远场平面波相位权值，会在{' '}
        <span className="num">2.0 m</span> 处损失 <span className="num">−7.70 dB</span> 增益；而改用球面波共轭聚焦后，波束不仅在焦点满增益汇聚，还能在<strong>同一方向角上按距离区分多个用户</strong>，打开 6G 距离维空间复用自由度。
      </div>
    </div>
  );
});
