import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Inquiry } from '../../data/inquiries.ts';
import { fmt, type Entry } from './record.ts';

export function Trace({
  q,
  x,
  setX,
  measurement,
}: {
  q: Inquiry;
  x: number;
  setX: (value: number) => void;
  measurement?: Entry['measurement'];
}) {
  const [held, setHeld] = useState<number | null>(null);
  const points = useMemo(() => {
    const n = Math.round((q.max - q.min) / q.step);
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = Number((q.min + i * q.step).toFixed(8));
      return { x: t, y: q.evaluate(t) };
    });
  }, [q]);
  const project = useMemo(() => {
    const ys = points.map((p) => p.y);
    if (measurement) ys.push(measurement.value);
    const min = Math.min(...ys),
      max = Math.max(...ys);
    const px = (v: number) => 64 + (408 * (v - q.min)) / (q.max - q.min);
    const py = (v: number) => 190 - (160 * (v - min)) / (max - min || 1);
    const path = points.map((p) => px(p.x).toFixed(2) + ',' + py(p.y).toFixed(2)).join(' ');
    return { px, py, path, min, max };
  }, [points, measurement, q]);
  const { px, py, path, min, max } = project;
  const y = q.evaluate(x);
  const label = q.id.replace('.', '-');
  const discrete = q.id === '4.6' || q.id === '5.7' || q.id === '5.10' || q.id === '8.3';
  return (
    <div className="iq-trace">
      <div className="iq-value">
        <span>{q.output}</span>
        <output htmlFor={'sweep-' + q.id}>{fmt(y)}</output>
      </div>
      <svg
        viewBox="0 0 506 231"
        role="img"
        aria-label={q.input + ' 取 ' + fmt(x) + ' 时，' + q.output + ' 为 ' + fmt(y)}
      >
        <defs>
          <linearGradient id={'fill-' + label} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#7ddfce" stopOpacity=".35" />
            <stop offset="1" stopColor="#7ddfce" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const a = q.min + t * (q.max - q.min),
            b = min + t * (max - min);
          return (
            <g key={t}>
              <path
                fill="none"
                d={`M64 ${py(b)}H472 M${px(a)} 30V190`}
                stroke="#a9cfc93d"
                strokeDasharray={t ? '2 4' : ''}
              />
              <text textAnchor="end" x="54" y={py(b) + 5}>
                {Number(b.toPrecision(3))}
              </text>
              <text textAnchor="middle" x={px(a)} y="215">
                {Number(a.toPrecision(5))}
              </text>
            </g>
          );
        })}
        {discrete ? (
          points.map((p) => (
            <g key={p.x}>
              <path d={`M${px(p.x)} 190V${py(p.y)}`} stroke="#83dacf" />
              <circle cx={px(p.x)} cy={py(p.y)} r="3.5" fill="#83dacf" />
            </g>
          ))
        ) : (
          <>
            <polygon points={'64,190 ' + path + ' 472,190'} fill={'url(#fill-' + label + ')'} />
            <polyline
              points={path}
              fill="none"
              stroke="#8ee7d7"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </>
        )}
        {held !== null && (
          <g stroke="#f9f6eb" fill="none" strokeWidth="1.8">
            <path strokeDasharray="5 4" d={`M${px(held)} 190V${py(q.evaluate(held))}`} />
            <rect x={px(held) - 5} y={py(q.evaluate(held)) - 5} width="10" height="10" />
          </g>
        )}
        <path fill="none" d={`M64 ${py(y)}H${px(x)}V190`} stroke="#ffbf87" strokeDasharray="5 3" />
        <circle cx={px(x)} cy={py(y)} r="10" fill="#ffb67433" />
        <circle cx={px(x)} cy={py(y)} r="5" fill="#ffc38f" stroke="#112f30" strokeWidth="1.3" />
        {measurement && (
          <path
            d={`M${px(measurement.x)} ${py(measurement.value) - 8}l8 8 -8 8 -8 -8Z`}
            stroke="white"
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
