import { useMemo, useState, type PointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Inquiry } from '../../data/inquiries.ts';
import { ApparatusScene, getLessonScene } from '../proof/ApparatusScene.tsx';
import { fmt, type Entry } from './record.ts';

export function Trace({
  q,
  x,
  setX,
  measurement,
  step = 2,
}: {
  q: Inquiry;
  x: number;
  setX: (value: number) => void;
  measurement?: Entry['measurement'];
  step?: number;
}) {
  const [held, setHeld] = useState<number | null>(null);
  const [showSceneOverride, setShowSceneOverride] = useState<boolean | null>(null);
  const apparatus = getLessonScene(q.id);
  const showScene = showSceneOverride ?? step === 1;
  const n = Math.round((q.max - q.min) / q.step);
  const points = useMemo(() => {
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = Number((q.min + i * q.step).toFixed(8));
      return { x: t, y: q.evaluate(t) };
    });
  }, [q, n]);
  const project = useMemo(() => {
    const ys = points.map((p) => p.y);
    if (measurement) ys.push(measurement.value);
    const min = Math.min(...ys),
      max = Math.max(...ys);
    const px = (v: number) => 68 + (404 * (v - q.min)) / (q.max - q.min);
    const py = (v: number) => 186 - (146 * (v - min)) / (max - min || 1);
    const path = points.map((p) => px(p.x).toFixed(2) + ',' + py(p.y).toFixed(2)).join(' ');
    return { px, py, path, min, max };
  }, [points, measurement, q]);
  const { px, py, path, min, max } = project;
  const y = q.evaluate(x);
  const normX = (x - q.min) / (q.max - q.min || 1);
  const refY = q.evaluate(q.reference);
  const trialY = q.evaluate(q.trial);
  const label = q.id.replace('.', '-');
  const discrete = q.id === '4.6' || q.id === '5.7' || q.id === '5.10' || q.id === '8.3';

  function seek(e: PointerEvent<SVGSVGElement>) {
    const el = e.currentTarget;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse());
    const idx = Math.round(n * Math.min(1, Math.max(0, (p.x - 68) / 404)));
    setX(Number((q.min + idx * q.step).toFixed(9)));
  }

  return (
    <div className="iq-trace">
      <div className="iq-scene-tag">
        <strong>{apparatus.device}</strong>
        <button
          type="button"
          className="iq-scene-toggle"
          aria-pressed={showScene}
          onClick={() => setShowSceneOverride(!showScene)}
        >
          {showScene ? '隐藏示意' : '显示物理示意'}
        </button>
      </div>
      {showScene && (
        <ApparatusScene lessonId={q.id} x={x} normX={normX} result={y} minimal />
      )}
      <div className="iq-value">
        <span>{q.output}</span>
        <output htmlFor={'sweep-' + q.id}>{fmt(y)}</output>
      </div>
      <svg
        viewBox="0 0 506 244"
        className="dv-graph"
        role="img"
        aria-label={q.input + ' 取 ' + fmt(x) + ' 时，' + q.output + ' 为 ' + fmt(y)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seek(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
        }}
      >
        <defs>
          <linearGradient id={'fill-' + label} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--sc-teal, #0f6b67)" stopOpacity=".24" />
            <stop offset="1" stopColor="var(--sc-teal, #0f6b67)" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <text x="68" y="20" textAnchor="start" className="iq-axis-title">
          纵轴：{q.output}
        </text>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const a = q.min + t * (q.max - q.min),
            b = min + t * (max - min);
          return (
            <g key={t}>
              <path
                fill="none"
                d={`M68 ${py(b)}H472 M${px(a)} 40V186`}
                stroke="var(--sc-grid, rgba(19, 63, 64, 0.16))"
                strokeDasharray={t ? '2 4' : ''}
              />
              <text textAnchor="end" x="58" y={py(b) + 4}>
                {Number(b.toPrecision(3))}
              </text>
              <text textAnchor="middle" x={px(a)} y="208">
                {Number(a.toPrecision(5))}
              </text>
            </g>
          );
        })}
        <text x="270" y="232" textAnchor="middle" className="iq-axis-title">
          横轴：{q.input}
        </text>
        {discrete ? (
          points.map((p) => (
            <g key={p.x}>
              <path d={`M${px(p.x)} 186V${py(p.y)}`} stroke="var(--sc-teal, #0f6b67)" />
              <circle cx={px(p.x)} cy={py(p.y)} r="3.5" fill="var(--sc-teal, #0f6b67)" />
            </g>
          ))
        ) : (
          <>
            <polygon points={'68,186 ' + path + ' 472,186'} fill={'url(#fill-' + label + ')'} />
            <polyline
              points={path}
              fill="none"
              stroke="var(--sc-teal, #0f6b67)"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </>
        )}
        {/* Reference A and trial B markers */}
        {[
          { tag: 'A', vx: q.reference, vy: refY },
          { tag: 'B', vx: q.trial, vy: trialY },
        ].map((pt) => (
          <g key={pt.tag}>
            <circle
              cx={px(pt.vx)}
              cy={py(pt.vy)}
              r="4.2"
              fill="var(--sc-dot-bg, #fffcf7)"
              stroke="var(--sc-teal, #0f6b67)"
              strokeWidth="2"
            />
            <text
              x={px(pt.vx)}
              y={py(pt.vy) < 62 ? py(pt.vy) + 17 : py(pt.vy) - 10}
              textAnchor="middle"
              className="iq-pin-tag"
            >
              {pt.tag}
            </text>
          </g>
        ))}
        {held !== null && (
          <g stroke="var(--sc-ink, #173a3b)" fill="none" strokeWidth="1.8">
            <path strokeDasharray="5 4" d={`M${px(held)} 186V${py(q.evaluate(held))}`} />
            <rect x={px(held) - 5} y={py(q.evaluate(held)) - 5} width="10" height="10" />
          </g>
        )}
        <path
          fill="none"
          d={`M68 ${py(y)}H${px(x)}V186`}
          stroke="var(--sc-copper, #b84b18)"
          strokeDasharray="5 3"
        />
        <circle cx={px(x)} cy={py(y)} r="10" fill="var(--sc-copper-soft, rgba(184, 75, 24, 0.14))" />
        <circle
          cx={px(x)}
          cy={py(y)}
          r="5"
          fill="var(--sc-copper, #b84b18)"
          stroke="var(--sc-dot-bg, #fffcf7)"
          strokeWidth="1.6"
        />
        {measurement && (
          <path
            d={`M${px(measurement.x)} ${py(measurement.value) - 8}l8 8 -8 8 -8 -8Z`}
            stroke="var(--sc-ink, #173a3b)"
            strokeWidth="2"
            fill="none"
          />
        )}
      </svg>
      <div className="iq-controls">
        <label htmlFor={'sweep-' + q.id}>
          {q.input}
          <b>{fmt(x)}</b>
        </label>
        <input
          id={'sweep-' + q.id}
          type="range"
          min={q.min}
          max={q.max}
          step={q.step}
          value={x}
          onChange={(e) => setX(e.target.valueAsNumber)}
        />
        <div className="iq-row">
          <button
            type="button"
            aria-pressed={held !== null}
            onClick={() => setHeld(held === null ? x : null)}
          >
            {held === null ? '固定对照点' : '清除对照点'}
          </button>
          {held !== null && (
            <span>
              □ {fmt(held)}　差值 {fmt(y - q.evaluate(held))}
            </span>
          )}
          <button
            type="button"
            title="复位"
            aria-label="复位曲线"
            onClick={() => {
              setHeld(null);
              setX(q.reference);
            }}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
