import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { scrollToChapterTarget } from '../scrollToChapterTarget.ts';
import type { RoadDesign } from './design.ts';
import { useRouteDesign } from './SharedDesign.tsx';
import { observe, roadStops, signed, street, startLoss } from './road.ts';

type Trial = Pick<RoadDesign, 'dM' | 'hr' | 'reflection'>;
type Patch = (fields: Partial<RoadDesign>) => void;
const start = { dM: 32, hr: 1.5, reflection: true };
const clip = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const walkKey = 'em_ch09_walk_v1';
const TrialContext = createContext({ trial: start, update: (_: Trial) => {} });
export function WalkProvider({ children }: { children: ReactNode }) {
  const [trial, set] = useState<Trial>(() => {
    try {
      const t = JSON.parse(localStorage.getItem(walkKey) || 'null');
      if (
        t &&
        Number.isFinite(t.dM) &&
        t.dM >= 32 &&
        t.dM <= 35 &&
        t.hr >= 1 &&
        t.hr <= 2 &&
        typeof t.hr === 'number' &&
        typeof t.reflection === 'boolean'
      )
        return { dM: t.dM, hr: t.hr, reflection: t.reflection };
    } catch {
      /* Reading without storage is supported. */
    }
    return start;
  });
  function update(next: Trial) {
    set(next);
    try {
      localStorage.setItem(walkKey, JSON.stringify(next));
    } catch {
      /* session only */
    }
  }
  return <TrialContext.Provider value={{ trial, update }}>{children}</TrialContext.Provider>;
}
function stopName(d: number) {
  const i = roadStops.findIndex((x) => Math.abs(d - x) < 0.001);
  return i < 0 ? '' : 'ABC'[i] + ' 点';
}
const blue = '#1867ac',
  orange = '#c05a15',
  ink = '#123954';
const buildings = [
  [0, 43, 32],
  [39, 75, 47],
  [87, 55, 47],
  [135, 34, 36],
  [188, 60, 68],
  [258, 82, 27],
  [287, 52, 43],
  [338, 32, 54],
  [417, 67, 43],
  [477, 92, 61],
];
function StreetScene({
  route,
  patch,
  show,
  opening = false,
}: {
  route: RoadDesign;
  patch: Patch;
  show: boolean;
  opening?: boolean;
}) {
  const id = useId();
  const { ray } = observe(route);
  const streetView = route.dM >= 30.5 && route.dM <= 36.5;
  const span = streetView ? 38 : route.dM * 1.1;
  const sx = 40,
    base = 178,
    scaleX = 454 / span,
    scaleY = 128 / Math.max(10, route.ht, route.hr);
  const x = sx + route.dM * scaleX,
    y = base - scaleY * route.hr,
    ty = base - scaleY * route.ht;
  const fx = sx + ray.reflectionXM * scaleX;
  const drag = useRef<{ field: 'dM' | 'hr' | 'ht'; x: number; y: number; initial: RoadDesign } | null>(null);
  function begin(e: PointerEvent<SVGGElement>, field: 'dM' | 'hr' | 'ht') {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { field, x: e.clientX, y: e.clientY, initial: route };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current) return;
    const { initial, field, x: x0, y: y0 } = drag.current;
    const k = 520 / e.currentTarget.getBoundingClientRect().width;
    const dx = (e.clientX - x0) * k,
      dy = (y0 - e.clientY) * k;
    if (field === 'ht') patch({ ht: clip(Math.round(initial.ht + dy / 10), 2, 100) });
    else if (Math.abs(dx) >= Math.abs(dy))
      patch({ dM: clip(+(initial.dM + dx / scaleX).toFixed(2), opening ? 32 : 10, opening ? 35 : 30000) });
    else patch({ hr: clip(+(initial.hr + dy / 100).toFixed(2), opening ? 1 : 0.5, opening ? 2 : 20) });
  }
  return (
    <svg
      viewBox="0 0 520 217"
      className="r9-scene"
      role="img"
      aria-label="平地街道示意。拖动手机左右走动或上下微调高度。图下方也可以用键盘调整。"
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <defs>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor="#e6f2fa" />
          <stop offset="1" stopColor="#fffdf5" />
        </linearGradient>
        <pattern id={id + 'win'} width="10" height="12" patternUnits="userSpaceOnUse">
          <rect width="10" height="12" fill="#d5e4eb" />
          <rect x="2" y="4" width="5" height="5" fill="#bed3df" />
        </pattern>
      </defs>
      <rect width="520" height="217" fill={'url(#' + id + 'sky)'} />
      <circle cx="366" cy="49" r="20" fill="#f9db95" />
      <path
        d="M110 50q0-14 17-12q9-22 32-6q17-4 19 9q16-1 17 9Z M279 75q3-10 13-9q15-17 29 1q18-3 18 8Z"
        fill="#fff"
        opacity=".83"
      />
      {buildings.map(([l, h, w], i) => (
        <g key={l} opacity=".73">
          <rect
            x={l}
            y={base - h}
            width={w}
            height={h}
            fill={i % 3 === 0 ? '#dae5e9' : 'url(#' + id + 'win)'}
          />
          <path d={'M' + l + ' ' + (base - h) + 'h' + w} stroke="#aac6d4" strokeWidth="2" />
        </g>
      ))}
      <rect y={base} width="520" height="39" fill="#dbe3e8" />
      <path d="M0 179H520" stroke="#8398a5" strokeWidth="2" />
      <path d="M0 195H520" stroke="white" strokeWidth="2" strokeDasharray="25 18" />
      {[112, 145, 288, 310].map((l, i) => (
        <g key={l} transform={'translate(' + l + ' 178) scale(' + (i % 2 ? 0.7 : 1) + ')'}>
          <path d="M0 0V-18" stroke="#607979" strokeWidth="3" />
          <path d="M-12-20Q-6-48 5-38Q25-10 0-10Q-14-10-12-20" fill="#9ec3b4" />
        </g>
      ))}
      <g stroke="#506c80" strokeWidth="2" fill="none">
        <path
          d={
            'M26 177L40 ' +
            ty +
            'L54 177M30 171L47 ' +
            (ty + (base - ty) * 0.55) +
            'M50 171L33 ' +
            (ty + (base - ty) * 0.55)
          }
        />
      </g>
      <g
        onPointerDown={opening ? undefined : (e) => begin(e, 'ht')}
        style={opening ? {} : { touchAction: 'none', cursor: 'ns-resize' }}
      >
        <rect x="22" y={ty - 19} width="36" height="40" fill="transparent" />
        <rect x="35" y={ty - 12} width="10" height="24" rx="3" stroke={ink} fill="white" strokeWidth="2" />
        {[8, 14].map((n) => (
          <path
            key={n}
            d={'M' + (42 + n) + ' ' + (ty - 9) + 'q6 9 0 18'}
            stroke={blue}
            fill="none"
            strokeWidth="2"
          />
        ))}
      </g>
      <text x="15" y="22" fontSize="14" fill={ink} fontWeight="600">
        基站 · {route.ht} m
      </text>
      {show && (
        <g strokeWidth="2.6" fill="none" pointerEvents="none">
          <path d={'M40 ' + ty + 'L' + x + ' ' + y} stroke={blue} />
          {route.reflection && (
            <>
              <path
                d={'M40 ' + ty + 'L' + fx + ' ' + base + 'L' + x + ' ' + y}
                stroke={orange}
                strokeDasharray="7 4"
              />
              <circle cx={fx} cy={base} r="4" fill={orange} stroke="white" />
            </>
          )}
        </g>
      )}
      <g
        transform={'translate(' + x + ' ' + y + ')'}
        style={{ cursor: 'move', touchAction: 'none' }}
        onPointerDown={(e) => begin(e, 'dM')}
      >
        <circle r="23" fill="transparent" />
        <circle r="17" fill="white" opacity=".78" />
        <rect x="-7.5" y="-13" width="15" height="26" rx="3" fill={ink} />
        <rect x="-5" y="-10" width="10" height="17" rx="1" fill="#98d7ef" />
        <circle cy="10" r="1.4" fill="white" />
      </g>
      <text
        x={Math.min(x + 18, 511)}
        y={y < 82 ? y + 36 : y - 25}
        textAnchor="end"
        fontSize="14"
        fill={ink}
        stroke="#f8fbfa"
        strokeWidth="4"
        paintOrder="stroke"
      >
        {stopName(route.dM)}　{route.hr.toFixed(2)} m
      </text>
      <rect x="8" y="187" width="260" height="23" rx="4" fill="#f7fafb" />
      <text x="17" y="203" fill={ink} fontSize="13">
        水平距离 {route.dM.toFixed(2)} m　·　示意图
      </text>
    </svg>
  );
}
function SegmentPlot({
  route,
  patch,
  limit = 35,
  opening = false,
}: {
  route: RoadDesign;
  patch: Patch;
  limit?: number;
  opening?: boolean;
}) {
  const lo = opening ? 32 : 30.5,
    hi = opening ? 35 : 36.5;
  const visible = route.dM >= lo && route.dM <= hi;
  const scale = (x: number) => 52 + (424 * (x - lo)) / (hi - lo);
  const power = observe(route);
  const ref = opening ? startLoss : observe({ ...route, dM: 33.5, reflection: false }).lossDb;
  const series = useMemo(() => {
    const list = Array.from({ length: 241 }, (_, i) => {
      const dM = lo + ((hi - lo) * i) / 240;
      const o = observe({ ...route, dM });
      return { dM, p: ref - o.lossDb, guide: ref - o.directDb };
    });
    return list;
  }, [
    lo,
    hi,
    ref,
    route.freqMhz,
    route.ht,
    route.hr,
    route.pol,
    route.groundId,
    route.sigmaHM,
    route.epsR,
    route.sigma,
    route.reflection,
    route.sphericalCorrection,
  ]);
  const bottom = Math.min(-20, Math.floor(Math.min(...series.map((v) => v.p), ref - power.lossDb) / 10) * 10);
  const y = (v: number) => 22 + ((8 - v) * 104) / (8 - bottom);
  const line = (only: boolean) =>
    series
      .filter((v) => !opening || v.dM <= limit)
      .map((q, i) => (i ? 'L' : 'M') + scale(q.dM).toFixed(2) + ' ' + y(only ? q.guide : q.p).toFixed(2))
      .join(' ');
  function seek(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 520) / rect.width;
    patch({ dM: +clip(lo + ((hi - lo) * (x - 52)) / 424, lo, hi).toFixed(2) });
  }
  if (!visible) return null;
  return (
    <div className="r9-plot">
      <div>
        <span>接收功率 · dB</span>
        <span>{opening ? '以起点 A 初始功率为 0 dB' : '以 B 点仅有直达波为 0 dB'}</span>
      </div>
      <svg
        viewBox="0 0 520 162"
        role="img"
        aria-label="沿道路接收功率曲线，拖动定位手机"
        style={{ touchAction: 'none', cursor: 'ew-resize' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seek(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
        }}
      >
        {[0, bottom / 2, bottom].map((v) => (
          <g key={v}>
            <path d={'M48 ' + y(v) + 'H486'} stroke="#c6d3dc" strokeDasharray="4 3" />
            <text x="39" y={y(v) + 5} fontSize="14" textAnchor="end" fill="#4c6579">
              {v}
            </text>
          </g>
        ))}
        {roadStops.map((d, i) => (
          <g key={d}>
            <path d={'M' + scale(d) + ' 16V132'} stroke="#b1c5d3" strokeDasharray="2 4" />
            <text x={scale(d)} y="152" fontSize="14" textAnchor="middle" fill={ink}>
              {'ABC'[i]} {d} m
            </text>
          </g>
        ))}
        {!opening && <path d={line(true)} stroke={blue} fill="none" strokeDasharray="5 4" strokeWidth="1.7" />}
        <path d={line(false)} stroke={ink} fill="none" strokeWidth="2.8" strokeLinejoin="round" />
        <path d={'M' + scale(route.dM) + ' 16V130'} stroke={orange} strokeWidth="1.5" />
        <circle
          cx={scale(route.dM)}
          cy={y(ref - power.lossDb)}
          r="6"
          fill={orange}
          stroke="white"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
function WalkControls({
  route,
  patch,
  opening = false,
}: {
  route: RoadDesign;
  patch: Patch;
  opening?: boolean;
}) {
  const [playing, play] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const latest = useRef(patch);
  useEffect(() => {
    latest.current = patch;
  }, [patch]);
  useEffect(() => {
    if (!playing) return;
    const manual = (e: Event) => {
      if (e.target instanceof Element && !e.target.closest('.r9-play')) play(false);
    };
    document.addEventListener('pointerdown', manual);
    const observer = new IntersectionObserver((e) => {
      if (!e[0]?.isIntersecting) play(false);
    });
    if (field.current) observer.observe(field.current);
    const from = route.dM >= 35 || route.dM < 32 ? 32 : route.dM;
    const t0 = performance.now();
    const timer = setInterval(() => {
      const d = from + (performance.now() - t0) / 2400;
      latest.current({ dM: Math.min(35, +d.toFixed(2)) });
      if (d >= 35) play(false);
    }, 60);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener('pointerdown', manual);
    };
  }, [playing]);
  useEffect(() => {
    if (playing && (route.dM > 35 || route.dM < 32)) play(false);
  }, [route.dM, playing]);
  return (
    <div
      ref={field}
      className="r9-controls"
      onPointerDown={(e) => {
        if (!(e.target as Element).closest('.r9-play')) play(false);
      }}
    >
      <div className="r9-buttons">
        {roadStops.map((d, i) => (
          <button
            type="button"
            key={d}
            aria-pressed={route.dM === d}
            onClick={() => {
              play(false);
              patch({ dM: d });
            }}
          >
            {'ABC'[i]} · {d} m
          </button>
        ))}
        <button type="button" className="r9-play" onClick={() => play(!playing)}>
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : '慢走'}
        </button>
      </div>
      <label>
        水平位置
        <input
          type="range"
          aria-label="街道水平位置"
          min={opening ? 32 : 30.5}
          max={opening ? 35 : 36.5}
          step=".01"
          value={route.dM}
          onChange={(e) => {
            play(false);
            patch({ dM: +e.target.value });
          }}
        />
        <b>{route.dM.toFixed(2)} m</b>
      </label>
      <label>
        手机高度
        <input
          type="range"
          aria-label="街道手机高度"
          min={opening ? 1 : Math.min(1, route.hr)}
          max={opening ? 2 : Math.max(2, route.hr)}
          step=".01"
          value={route.hr}
          onChange={(e) => patch({ hr: +e.target.value })}
        />
        <b>{route.hr.toFixed(2)} m</b>
      </label>
      <div className="r9-buttons">
        <button type="button" onClick={() => patch({ reflection: !route.reflection })}>
          {route.reflection ? '关闭地面反射' : '恢复地面反射'}
        </button>
        <button
          type="button"
          disabled={route.hr < (opening ? 1.1 : 0.6)}
          onClick={() => patch({ hr: +(route.hr - 0.1).toFixed(2) })}
        >
          降低 10 cm
        </button>
        <button
          type="button"
          disabled={route.hr > (opening ? 1.9 : 19.9)}
          onClick={() => patch({ hr: +(route.hr + 0.1).toFixed(2) })}
        >
          抬高 10 cm
        </button>
      </div>
    </div>
  );
}
export function StreetOpening() {
  const { trial, update } = useContext(TrialContext);
  const [limit, setLimit] = useState(trial.dM);
  const [show, showRays] = useState(false);
  const route = { ...street, ...trial };
  const current = observe(route);
  const patch: Patch = (fields) => {
    if (fields.dM !== undefined) setLimit((x) => Math.max(x, fields.dM!));
    update({ ...trial, ...fields });
  };
  const answer = !trial.reflection
    ? '只剩直达波。重走 A 到 C，曲线还会像刚才那样起伏吗？'
    : trial.hr !== 1.5
      ? '把手机放回 1.50 m，再试着往相反方向调。两次的读数怎样变？'
      : limit < 33.5
        ? '先走到 B。手机没有转向，基站也一直看得见，功率会降多少？'
        : limit < 35
          ? '再远 1.5 m，会继续变弱，还是恢复？先猜一猜，再走到 C。'
          : '回到 B，试着关闭地面反射。位置不动，少收到一路波，读数竟会怎样变？';
  return (
    <div id="walk-9" className="r9 r9-opening" data-no-math="true">
      <div className="r9-top">
        <strong>沿街走三米</strong>
        <button
          type="button"
          onClick={() => {
            update(start);
            setLimit(32);
            showRays(false);
          }}
        >
          <RotateCcw size={14} />
          重新走
        </button>
      </div>
      <div className="r9-grid">
        <div>
          <StreetScene route={route} patch={patch} opening show={show} />
          <SegmentPlot route={route} patch={patch} limit={limit} opening />
        </div>
        <div className="r9-side">
          <div className="r9-link">
            <span>H =</span>
            <div className="r9-matrix">
              <span>h₁₁</span>
              <span>h₁₂</span>
              <button type="button" aria-pressed={show} onClick={() => showRays(!show)}>
                h₂₁
              </button>
              <span>h₂₂</span>
            </div>
            <span>
              基站 ① → 手机 ②<br />
              {show ? (trial.reflection ? '蓝实线直达，橙虚线反射' : '此时只有直达波') : '点 h₂₁ 查看传播路径'}
            </span>
          </div>
          <div className="r9-number">
            <span>{stopName(route.dM) || '途中'} · 相对 A</span>
            <b>{signed(startLoss - current.lossDb, 2)} dB</b>
          </div>
          <p>{answer}</p>
          <WalkControls route={route} patch={patch} opening />
        </div>
      </div>
      <small>
        只发一路已知导频，始终用手机的第 ② 个端口接收。3.5
        GHz、水平极化，发射功率和天线增益固定。图中楼房仅作背景，模型只计直射和一次平地反射。曲线随高度与反射开关重算，零点始终取最初的
        A。
      </small>
    </div>
  );
}
function VectorDiagram({ angle, ratio }: { angle: number; ratio: number }) {
  const rad = (angle * Math.PI) / 180;
  const x = 123 + ratio * 89 * Math.cos(rad),
    y = 106 - ratio * 89 * Math.sin(rad);
  const id = useId();
  const arrows = [
    [34, 106, 123, 106, blue],
    [123, 106, x, y, orange],
    [34, 106, x, y, ink],
  ] as const;
  return (
    <svg viewBox="0 0 246 213" role="img" aria-label="蓝色为直达场，橙色为反射场，深色为合成场。向量首尾相加。">
      <defs>
        {arrows.map(([, , , , color], i) => (
          <marker
            id={id + i}
            key={i}
            markerWidth="7"
            markerHeight="7"
            refX="7"
            refY="3.5"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path d="M0 0L7 3.5L0 7Z" fill={color} />
          </marker>
        ))}
      </defs>
      <circle cx="123" cy="106" r="89" fill="#f0f5f9" stroke="#d3e1eb" />
      <path d="M123 12V200 M17 106H229" stroke="#b2c8d8" strokeDasharray="3 4" />
      <circle cx="123" cy="106" r={89 * ratio} fill="none" stroke={orange} opacity=".6" strokeDasharray="3 3" />
      {arrows.map(([x1, y1, x2, y2, color], i) => {
        if (Math.hypot(x2 - x1, y2 - y1) < 0.05) return null;
        return (
          <line
            key={i}
            x1={x1}
            x2={x2}
            y1={y1}
            y2={y2}
            stroke={color}
            strokeWidth={i === 2 ? 3.6 : 2.7}
            transform={i === 2 ? 'translate(0 7)' : undefined}
            markerEnd={'url(#' + id + i + ')'}
          />
        );
      })}
      <circle cx="34" cy="106" r="3" fill={blue} />
      <circle cx={x} cy={y} r="3" fill={ratio ? orange : blue} />
      <text x="12" y="97" fontSize="13" fill={ink}>
        起点
      </text>
    </svg>
  );
}

export function RouteQuestion({ ask, options, answer }: {
  ask: string; options: [string, string][]; answer: number;
}) {
  const [choice, pick] = useState<number>();
  return <fieldset className="r9-choice" data-no-math="true">
    <legend>{ask}</legend>
    <div className="r9-buttons">{options.map(([label], i) =>
      <button type="button" className="ibtn sm" key={label} aria-pressed={choice === i}
        onClick={() => pick(i)}>{label}</button>)}</div>
    <output aria-live="polite">{choice !== undefined && <>
      <b>{choice === answer ? '判断正确。' : '再看一次。'}</b>{options[choice][1]}</>}</output>
  </fieldset>;
}

export function PhaseQuestion() {
  const [turn, set] = useState(0);
  const p = observe(street);
  const angle = p.propagation + (p.ray.gammaPhaseDeg * turn) / 180;
  const mag = Math.hypot(
    1 + p.ratio * Math.cos((angle * Math.PI) / 180),
    p.ratio * Math.sin((angle * Math.PI) / 180),
  );
  return (
    <div className="wide r9 r9-question" data-no-math="true">
      <div className="r9-figure">
        <VectorDiagram angle={angle} ratio={p.ratio} />
      </div>
      <div>
        <strong>B 点 · 多走 {p.cycles.toFixed(2)} 个波长，两路场就同向吗？</strong>
        <p>
          蓝箭头是直达场，橙箭头接在它的末端。深色箭头表示合成场，稍向下平移以便辨认。两次比较保持橙箭头等长。
        </p>
        <div className="r9-buttons">
          <button type="button" aria-pressed={turn === 0} onClick={() => set(0)}>
            只计传播相移
          </button>
          <button type="button" aria-pressed={turn === 180} onClick={() => set(180)}>
            再计入反射相移
          </button>
        </div>
        <label className="r9-phase-control">
          附加相移
          <input
            type="range"
            min={0}
            max={180}
            aria-label="逐步加入地面反射相移"
            value={turn}
            onChange={(e) => set(+e.target.value)}
          />
          <b>{turn}°</b>
        </label>
        <div className="r9-number">
          <span>两路相差 {Math.abs(angle).toFixed(1)}°</span>
          <b>{signed(20 * Math.log10(mag), 2)} dB</b>
          <span>相对直达功率</span>
        </div>
        <p>
          {turn > 0 && turn < 180
            ? '这里把反射过程分步演示。拖动滑块只改变橙箭头的方向，看看合场的长度和功率怎样变化。'
            : turn === 180
              ? '反射又使橙箭头转了约半圈。箭头没有完全闭合，因为反射场比直达场弱。这个转角由什么决定？'
              : '暂时假设地面只改变幅度。若这个假设成立，B 点的功率应比直达波单独到达时还高。试试第二个按钮。'}
        </p>
      </div>
    </div>
  );
}
export function StreetLab() {
  const { draft, patch } = useRouteDesign('W2');
  const { trial } = useContext(TrialContext);
  const { ray, cycles, propagation, angle, ratio, magnitude, gainDb, lossDb } = observe(draft);
  const inRange = draft.dM >= 30.5 && draft.dM <= 36.5;
  const [pin, keep] = useState<RoadDesign | null>(null);
  const bDirect = observe({ ...draft, dM: roadStops[1], reflection: false }).lossDb;
  const on = draft.reflection && ratio > 1e-6;
  return (
    <div className="r9 r9-lab" data-no-math="true">
      <div className="r9-buttons">
        <button type="button" onClick={() => patch({ ...street, ...trial })}>
          重现章首 · {trial.dM.toFixed(2)} m
        </button>
        <button type="button" onClick={() => patch(street)}>
          还原 B 点 · 3.5 GHz
        </button>
        {!inRange && (
          <button type="button" onClick={() => patch({ dM: 33.5 })}>
            只回到 33.5 m
          </button>
        )}
        <button type="button" onClick={() => keep({ ...draft })}>
          锁定当前读数
        </button>
        {pin && (
          <>
            <button type="button" onClick={() => patch(pin)}>
              恢复对照
            </button>
            <button type="button" onClick={() => keep(null)}>
              清除对照
            </button>
          </>
        )}
      </div>
      {pin && (
        <div className="r9-pin">
          对照为 {pin.dM.toFixed(2)} m 处、手机高 {pin.hr.toFixed(2)} m、{pin.freqMhz.toFixed(1)} MHz、
          {pin.reflection ? '两径' : '仅直达'}。固定发射功率与增益，当前接收功率比对照{' '}
          <b>{signed(observe(pin).lossDb - lossDb, 2)} dB</b>。
        </div>
      )}
      <div className="r9-grid">
        <div>
          <StreetScene route={draft} patch={patch} show />
          <div className="r9-routes">
            <span>直达 {ray.r1M.toFixed(3)} m</span>
            <span>{draft.reflection ? '反射 ' + ray.r2M.toFixed(3) + ' m' : '反射已关闭'}</span>
          </div>
          {inRange ? (
            <SegmentPlot route={draft} patch={patch} />
          ) : (
            <p>当前位置在街道细扫范围以外。选择距离扫描查看长链路，或只把距离改成 33.5 m。</p>
          )}
          {inRange && (
            <small>
              同一读数，取章首 A 点初始功率为零是 <b>{signed(startLoss - lossDb, 2)} dB</b>，
              取本图 B 点直达功率为零是 <b>{signed(bDirect - lossDb, 2)} dB</b>。
              实线为当前模型，蓝虚线为仅有直达波。改频率或高度时只更新第二个参考。
            </small>
          )}
        </div>
        <div className="r9-side">
          <div className="r9-vector">
            <VectorDiagram ratio={ratio} angle={angle} />
            <dl>
              <dt>程差 {ray.pathDiffM.toFixed(3)} m</dt>
              <dd>{cycles.toFixed(3)} λ</dd>
              <dt>传播相移 · 折回一周</dt>
              <dd>{signed(propagation)}°</dd>
              <dt>地面反射相移</dt>
              <dd>{on ? signed(ray.gammaPhaseDeg) + '°' : '—'}</dd>
              <dt>到达时相对直达</dt>
              <dd>{on ? signed(angle) + '°' : '—'}</dd>
            </dl>
          </div>
          <p className="r9-fields">
            <span>直达 1</span>
            <span>反射 {ratio.toFixed(3)}</span>
            <strong>合场 {magnitude.toFixed(3)}</strong>
          </p>
          <div className="r9-number">
            <span>相比此处只收直达波</span>
            <b>{signed(gainDb, 2)} dB</b>
          </div>
          <p>
            {!draft.reflection
              ? '橙箭头撤走，合场等于直达场。图中程差仍按可能的反射路径计算。'
              : !on
                ? '相干反射场已经很弱，改变它的相位也很难改变总功率。'
                : Math.abs(angle) > 145
                  ? '橙箭头几乎指回起点。试着保持位置，改变高度，让它转过半圈。'
                  : Math.abs(angle) < 40
                    ? '橙箭头和蓝箭头几乎同向。试着关掉反射，这里会变弱。'
                    : '把橙箭头的起点放在蓝箭头末端，深色箭头就是两者的和。'}
          </p>
          {inRange && <WalkControls route={draft} patch={patch} />}
        </div>
      </div>
      <small>
        蓝箭头方向取为
        0°，深色合场平移显示。正角逆时针，传播滞后取负号。拖动手机左右走、上下微调，拖动基站可改变塔高。选择章首或
        B 点会恢复算例的全部环境参数。
      </small>
    </div>
  );
}

export function WalkReview() {
  const { trial } = useContext(TrialContext);
  const [answer, set] = useState(-1);
  const p = observe({ ...street, ...trial });
  return (
    <div className="r9 r9-review" data-no-math="true">
      <strong>第 ② 个端口的深谷，能代表整部手机吗？</strong>
      <p>
        章首停在 {trial.dM.toFixed(2)} m，高 {trial.hr.toFixed(2)} m，
        {trial.reflection ? '有地面反射' : '只有直达波'}。第 ② 个端口的读数相对起点为{' '}
        {signed(startLoss - p.lossDb, 2)} dB。假如第 ② 个端口出现深谷，能用这条记录断定第 ① 个也在深谷吗？
      </p>
      <div className="r9-buttons">
        {['能，同一部手机', '不能，还要测另一端口', '肯定不会同时变弱'].map((s, i) => (
          <button key={s} type="button" onClick={() => set(i)} aria-pressed={i === answer}>
            {s}
          </button>
        ))}
      </div>
      {answer >= 0 && (
        <p role="status">
          {
            [
              '两根天线的位置、极化与方向图可能不同。把两路导频读数分别画在同一条距离轴上再判断。',
              '对。另一个端口可能避开这里的相消，也可能一起变弱。分集能带来多少改善，要看两路的联合变化。判断能否同时分离两路消息还要回到完整的 H。',
              '两路的传播条件可能很接近，共同的遮挡也可能让它们一起变弱。试着同时跟踪两个端口。',
            ][answer]
          }
        </p>
      )}
      <button type="button" onClick={() => scrollToChapterTarget('walk-9')}>
        回到街道重测 <ArrowRight size={14} />
      </button>
    </div>
  );
}
