import { useMemo, type PointerEvent } from 'react';
import { fieldAt, rayPhaseDeg, streetPreset, wavelengthM, type Street } from '../../chapters/ch12/channel.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { dbLabel, magnitude2, rad, toDb } from './ScatterModel.tsx';
import './Scatter.css';

export const rayColors = ['#1266ad', '#bd5615', '#7656ab', '#067989', '#89631a'];
export const sumColor = '#ad3452';

export function Arrow({
  x,
  y,
  dx,
  dy,
  color,
  w = 2.4,
  dotted = false,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  w?: number;
  dotted?: boolean;
}) {
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  const head = Math.min(2.3 + w * 2, len / 2);
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + Math.atan2(dy, dx) / rad + ')'}>
      <line
        x2={len - head / 2}
        stroke={color}
        strokeWidth={w}
        strokeLinecap="round"
        strokeDasharray={dotted ? '6 5' : undefined}
      />
      <path d={'M' + len + ' 0l-' + head + ' ' + head * 0.55 + 'v-' + head * 1.1 + 'Z'} fill={color} />
    </g>
  );
}

// SVG stays responsive. Map the pointer through its own viewBox, including letterboxing.
export function scrub(start: number, end: number, move: (fraction: number) => void) {
  const track = (e: PointerEvent<SVGSVGElement>) => {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    move(Math.max(0, Math.min(1, (p.x - start) / (end - start))));
  };
  return {
    onPointerDown(e: PointerEvent<SVGSVGElement>) {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      track(e);
    },
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) track(e);
    },
  };
}

type LessonMode = 'one' | 'two' | 'three';
const modes: [LessonMode, string][] = [
  ['one', '一路'],
  ['two', '两路相向'],
  ['three', '加上侧路'],
];
const marks: [number, string][] = [
  [0, '起点'],
  [0.25, 'λ/4'],
  [0.5, 'λ/2'],
];
const pointX = (u: number) => 96 + u * 520;

function StreetWindow({ s, move }: { s: Street; move: (u: number) => void }) {
  const lambda = wavelengthM(s);
  const scale = magnitude2(s.rays);
  const count = s.rays.length;
  const pointY = (p: number) => 277 - (72 * p) / (count === 3 ? 9 : 4);
  const u = s.xM / lambda;
  const x = pointX(u);
  const y = pointY(fieldAt(s).power * scale);
  const trace = Array.from({ length: 129 }, (_, i) => {
    const j = i / 256;
    const p = scale * fieldAt(s, j * lambda).power;
    return pointX(j) + ',' + pointY(p);
  }).join(' ');
  return (
    <svg
      className="sc-grab"
      viewBox="0 0 452 317"
      role="img"
      aria-label="拖动手机，下面的功率曲线跟踪同一位置"
      {...scrub(pointX(0), pointX(0.5), (f) => {
        // Make the three exact comparison positions easy to hit on touch screens.
        const nearest = count === 3 ? Math.round(f * 6) / 6 : Math.round(f * 2) / 2;
        move((Math.abs(nearest - f) < 0.022 ? nearest : f) / 2);
      })}
    >
      <rect width="452" height="165" rx="9" fill="#edf4fa" />
      <path d="M0 68L88 36H364L452 68V150L364 132H88L0 150Z" fill="#dae6ef" />
      <path d="M4 122H448" stroke="#fff" strokeWidth="2" strokeDasharray="26 13" />
      <path d="M0 152L90 134H362L452 152M0 160L88 141H364L452 160" stroke="#b7ccd9" strokeWidth="1.6" fill="none" />
      {[0, 1].map((b) => (
        <g key={b} transform={b ? 'translate(452 0) scale(-1 1)' : ''}>
          <path d="M0 10H44L64 24V129L44 143H0Z" fill="#c2d6e4" />
          <path d="M44 10L64 24V129L44 143Z" fill="#90b1c6" />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d={'M0 ' + (26 + 18 * i) + 'h33'}
              stroke="#f4f9fc"
              strokeWidth="8"
              strokeDasharray="12 6"
            />
          ))}
          <path d="M44 10V143" stroke="#678ba4" />
        </g>
      ))}
      <text x="75" y="23" fill={rayColors[1]}>
        {count >= 2 ? '② 左侧来波' : ''}
      </text>
      <text x="378" y="23" textAnchor="end" fill={rayColors[0]}>
        ① 右侧来波
      </text>
      <Arrow x={393} y={86} dx={x + 18 - 393} dy={0} color={rayColors[0]} w={3.5} />
      {count >= 2 && <Arrow x={59} y={86} dx={x - 18 - 59} dy={0} color={rayColors[1]} w={3.5} />}
      {count === 3 && <Arrow x={x} y={33} dx={0} dy={25} color={rayColors[2]} w={3} />}
      <g transform={'translate(' + x + ' 86)'}>
        <rect x="-14" y="-24" width="28" height="48" rx="6" fill="#1b3e61" stroke="#fff" strokeWidth="1.5" />
        <rect x="-10" y="-18" width="20" height="34" rx="3" fill="#fff" />
        <circle cy="20" r="1.7" fill="#cedfe9" />
        <circle r="3.6" fill={sumColor} />
        <path d="M-7 -6Q0 -13 7 -6M-4 -3Q0 -7 4 -3" fill="none" stroke={sumColor} strokeWidth="1.6" />
      </g>
      <path d={'M' + x + ' 112V277'} stroke={sumColor} strokeDasharray="4 4" />
      <text x="226" y="154" textAnchor="middle" fill="#375872" paintOrder="stroke" stroke="#edf4fa" strokeWidth="5">
        ← 拖动手机 →
      </text>
      <text x="12" y="192">
        接收功率
      </text>
      <text x="440" y="192" textAnchor="end" fill="#546b80">
        单路功率 = 1
      </text>
      {(count === 3 ? [0, 3, 6, 9] : [0, 1, 2, 3, 4]).map((p) => (
        <g key={p}>
          <line x1="96" x2="356" y1={pointY(p)} y2={pointY(p)} stroke="#d2e1ec" />
          <text x="80" y={pointY(p) + 5} textAnchor="end" fontSize="14">
            {p}
          </text>
        </g>
      ))}
      {marks.map(([at, label]) => (
        <g key={at}>
          <line x1={pointX(at)} x2={pointX(at)} y1="205" y2="277" stroke="#aac1ce" strokeDasharray="3 3" />
          <text x={pointX(at)} y="302" textAnchor="middle">
            {label}
          </text>
        </g>
      ))}
      <polyline points={trace} fill="none" stroke="#16639c" strokeWidth="2.5" />
      <circle cx={x} cy={y} r="6" fill={sumColor} stroke="white" strokeWidth="2" />
    </svg>
  );
}

function BothPhases({ s }: { s: Street }) {
  const centerX = 100,
    centerY = 103,
    scale = 78 / Math.max(2, s.rays.length);
  const { re, im, power } = fieldAt(s);
  const norm = Math.sqrt(magnitude2(s.rays));
  return (
    <svg viewBox="0 0 372 210" role="img" aria-label="逐路相位及合成电场。角度逆时针为正。">
      <circle cx={centerX} cy={centerY} r={78} fill="#f5f9fc" stroke="#cbdce6" />
      <circle cx={centerX} cy={centerY} r={scale} fill="none" stroke="#aac1cf" strokeDasharray="4 4" />
      <path d="M9 103H192M100 10V196" stroke="#a3bccc" />
      <Arrow x={centerX} y={centerY} dx={scale * norm * re} dy={-scale * norm * im} color={sumColor} w={5} dotted />
      {s.rays.map((r, i) => {
        const phase = rayPhaseDeg(s, r);
        const angle = phase * rad;
        return (
          <g key={r.id}>
            <Arrow
              x={centerX}
              y={centerY}
              dx={scale * Math.cos(angle)}
              dy={-scale * Math.sin(angle)}
              color={rayColors[i]}
              w={2.7}
            />
            <text x="204" y={41 + i * 33} fill={rayColors[i]}>
              {['① 右侧', '② 左侧', '③ 侧路'][i]}
            </text>
            <Arrow
              x={286}
              y={35 + i * 33}
              dx={14 * Math.cos(angle)}
              dy={-14 * Math.sin(angle)}
              color={rayColors[i]}
              w={2.2}
            />
            <text x="360" y={41 + i * 33} textAnchor="end" fill={rayColors[i]}>
              {phase > 1e-8 ? '+' : ''}
              {Math.round(phase)}°
            </text>
          </g>
        );
      })}
      <circle
        cx={centerX + scale * norm * re}
        cy={centerY - scale * norm * im}
        r="5"
        fill={sumColor}
        stroke="white"
        strokeWidth="1.6"
      />
      <circle cx={centerX} cy={centerY} r="2" fill="#253955" />
      <path d="M204 126H360" stroke="#cbdce6" />
      <text x="204" y="154" fill={sumColor}>
        合场幅度
      </text>
      <text x="360" y="154" textAnchor="end" fill={sumColor}>
        {(Math.sqrt(power) * norm).toFixed(2)}
      </text>
      <text x="204" y="185">
        功率
      </text>
      <text x="360" y="185" textAnchor="end" fontWeight="700">
        {(power * norm ** 2).toFixed(2)}
      </text>
    </svg>
  );
}

export function ScatterIntro() {
  const { street, update, save, saved } = useStreet();
  const position = street.xM / wavelengthM(street);
  const trial = useMemo(() => streetPreset('two', street.seed), [street.seed]);
  const mode = modes.find(([m]) => {
    const rays = streetPreset(m).rays;
    return (
      rays.length === street.rays.length &&
      street.rays.every(
        (r, i) =>
          !r.direct && r.amp === 1 && r.angleDeg === rays[i].angleDeg && r.phaseDeg === 0 && r.delayNs === 0,
      )
    );
  })?.[0];
  const linked = !!mode && street.freqGhz === 3.5 && !street.offsetMHz && position >= 0 && position <= 0.50000001;
  const s = linked ? street : trial;
  const lambda = wavelengthM(s);
  const u = s.xM / lambda;
  const count = s.rays.length;
  const { power } = fieldAt(s);
  const jumps: [number, string][] =
    count === 3
      ? [
          [0, '起点'],
          [0.25, 'λ/4'],
          [1 / 3, 'λ/3'],
          [0.5, 'λ/2'],
        ]
      : marks;
  const move = (at: number) => {
    if (linked) update({ xM: at * lambda });
  };
  const choose = (key: LessonMode) => {
    if (!linked && !saved) save();
    update({
      rays: streetPreset(key, s.seed).rays,
      offsetMHz: 0,
      freqGhz: 3.5,
      xM: s.xM,
    });
  };

  return (
    <figure className="sc12 sc-intro" data-no-math="true">
      <figcaption>同一部手机，移动几厘米能让两路波完全抵消吗？</figcaption>
      <div className="sc-tools">
        {modes.map(([key, label]) => (
          <button key={key} type="button" onClick={() => choose(key)} aria-pressed={linked && mode === key}>
            {label}
          </button>
        ))}
        <span className="sc-last">3.5 GHz · λ = {(lambda * 100).toFixed(2)} cm</span>
      </div>
      {!linked && (
        <p className="sc-call">
          下方正在用另一组设计。这里暂时只预览，选上方任一示例可把全章切回 3.5 GHz，并重置路径、位置和频偏。
        </p>
      )}
      <div className="sc-compare">
        <div>
          <StreetWindow s={s} move={move} />
          <label className="sc-range">
            向右位移 <output>{(100 * s.xM).toFixed(2)} cm</output>
            <input
              disabled={!linked}
              aria-label="沿街向右移动手机"
              type="range"
              min={0}
              max={0.5}
              step={0.001}
              value={u}
              onChange={(e) => move(+e.target.value)}
            />
          </label>
          <div className="sc-tools sc-center">
            {jumps.map(([at, label]) => (
              <button
                key={at}
                type="button"
                disabled={!linked}
                aria-pressed={linked && Math.abs(at - u) < 1e-8}
                onClick={() => move(at)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="sc-row">
            <strong>各路电场</strong>
            <span>逆时针为超前</span>
          </div>
          <BothPhases s={s} />
          <div className="sc-row">
            <span>{count === 1 ? '相位变化' : '左右两路相位差'}</span>
            <b>{Math.round((count === 1 ? 360 : 720) * u)}°</b>
          </div>
          <p className="sc-call">
            {count === 1
              ? '一路波的相位在转，箭头长度没变。停在 λ/4，再加入左侧来波。'
              : count === 3
                ? !power
                  ? '左右两路转过 ±120°，竖直分量抵消，水平分量相加恰好和侧路反向。三路也能相消。'
                  : '侧路垂直于移动方向，相位保持为零。在 λ/4，左右两路相消后还剩它。再往右拖，能找到新的零点吗？'
                : !power
                  ? '右路近了四分之一波长，左路远了同样的距离。两支箭头反向，合场为零。试试只留一路。'
                  : u > 0.49999
                    ? '两支箭头都调转了方向，又指向同一边。此时的功率与起点相同。'
                    : '向右拖到 λ/4，盯住两支箭头。右路少走的距离与左路多走的距离要一起算。'}
          </p>
          <small>圆点标记合场末端。按全章约定，除以各路功率之和，当前是 {dbLabel(toDb(power))}。</small>
        </div>
      </div>
      <small>
        局部平面波示意，手机行程已放大。各路场等幅，在起点同相。加减来波时，原有每一路的幅度和相位都不变。
      </small>
    </figure>
  );
}
