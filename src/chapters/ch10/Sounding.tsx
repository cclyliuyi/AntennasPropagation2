import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { saturationVaporPressure } from '../../kernel/propAtmo/refractivity.ts';
import { decodeDesign, designKey, terrainNames, validDesign, valleyTrial, type RelayDesign } from '../ch09/design.ts';
import {
  atmosphereFor,
  changeProbe,
  flatG,
  constructionHeights,
  inspectPath,
  N,
  relative,
  relay,
  sample,
  slice,
  sounding,
  standardG,
  validAir,
  type Path,
  type Probe,
  type Sounding,
} from './air.ts';

const storage = 'em_ch10_sounding_v1';
type Trial = { air: Sounding; line: RelayDesign };
function restore(): Trial {
  try {
    const v = JSON.parse(localStorage.getItem(storage) ?? 'null');
    if (validAir(v?.air) && validDesign('W1', v.line)) return v;
  } catch {
    /* volatile reading */
  }
  return { air: sample, line: relay };
}
function savedRelay() {
  try {
    return decodeDesign(localStorage.getItem(designKey)).saved.W1;
  } catch {
    return undefined;
  }
}
function useStationState() {
  const [draft, setDraft] = useState(restore);
  const [pin, setPin] = useState<Trial>();
  const [fixedRh, setRh] = useState(false);
  const { air, line } = draft;
  const out = useMemo(() => sounding(air), [air]);
  const path = useMemo(() => inspectPath(line, out.gradient), [line, out.gradient]);
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(draft));
    } catch {
      /* allow local file reading */
    }
  }, [draft]);
  function setAir(air: Sounding) {
    if (validAir(air)) setDraft((prev) => ({ ...prev, air }));
  }
  function setLine(line: RelayDesign) {
    if (validDesign('W1', line)) setDraft((prev) => ({ ...prev, line }));
  }
  return {
    air,
    line,
    out,
    path,
    pin,
    setAir,
    setLine,
    setRh,
    fixedRh,
    keep: () => setPin(draft),
    swap: () => {
      if (pin) {
        setDraft(pin);
        setPin(draft);
      }
    },
    reset: () => {
      setDraft({ air: sample, line: relay });
      setRh(false);
      setPin(undefined);
    },
  };
}
const Station = createContext<ReturnType<typeof useStationState> | null>(null);
export const useStation = () => useContext(Station)!;
export function StationProvider({ children }: { children: ReactNode }) {
  return <Station.Provider value={useStationState()}>{children}</Station.Provider>;
}
function Scale({
  label,
  unit,
  value,
  min,
  max,
  step,
  change,
  places = 1,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  change: (n: number) => void;
  places?: number;
}) {
  return (
    <label className="at-scale">
      <span>
        {label}
        <b>
          {value.toFixed(places)} {unit}
        </b>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
function Buttons({
  choices,
  value,
  choose,
}: {
  choices: string[];
  value: number;
  choose: (i: number) => void;
}) {
  return (
    <div className="at-row">
      {choices.map((c, i) => (
        <button key={c} type="button" aria-pressed={i === value} onClick={() => choose(i)}>
          {c}
        </button>
      ))}
    </div>
  );
}
function ProbeControls({ level }: { level: 'top' | 'bottom' }) {
  const { air, setAir, fixedRh } = useStation();
  const s = air[level],
    name = level === 'top' ? '百米' : '地面';
  const edit = (c: Partial<Probe>) => setAir({ ...air, [level]: changeProbe(s, c, fixedRh) });
  const limit = saturationVaporPressure(s.t);
  return (
    <div className="at-probe">
      <div className="at-band">
        <strong>{level === 'top' ? '100 m 高处' : '地面 · 0 m'}</strong>
        <span>N = {N(s).toFixed(3)}</span>
      </div>
      <Scale
        label={name + '气压'}
        unit="hPa"
        min={500}
        max={1050}
        step={0.25}
        places={2}
        value={s.p}
        change={(p) => edit({ p })}
      />
      <Scale
        label={name + '气温'}
        unit="℃"
        min={-30}
        max={45}
        step={0.05}
        places={2}
        value={s.t}
        change={(t) => edit({ t })}
      />
      {fixedRh ? (
        <Scale
          label={name + '相对湿度'}
          unit="%"
          min={0}
          max={100}
          step={0.1}
          value={relative(s)}
          change={(rh) => edit({ e: (limit * rh) / 100 })}
        />
      ) : (
        <Scale
          label={name + '水汽压'}
          unit="hPa"
          min={0}
          max={limit}
          step={0.01}
          places={3}
          value={s.e}
          change={(e) => edit({ e })}
        />
      )}
      <small>
        {fixedRh ? '水汽压 ' + s.e.toFixed(3) + ' hPa' : '相对湿度 ' + relative(s).toFixed(1) + '%'} ·
        饱和上限 {limit.toFixed(2)} hPa
      </small>
    </div>
  );
}

function Crossing({
  path,
  straighten,
  position,
  move,
  construction = false,
}: {
  construction?: boolean;
  path: Path;
  straighten: number;
  position: number;
  move?: (f: number) => void;
}) {
  const p = path.profile,
    n = p.samples - 1,
    k = Math.round(n * position);
  const pr = slice(path, k, straighten);
  const rows = useMemo(
    () => Array.from({ length: 201 }, (_, i) => slice(path, Math.round((n * i) / 200), straighten)),
    [path, n, straighten],
  );
  // Both views use identical vertical scales, including throughout the morph.
  const extent = useMemo(
    () =>
      [0, 1].flatMap((v) => Array.from({ length: 201 }, (_, i) => slice(path, Math.round((n * i) / 200), v))),
    [path, n],
  );
  const hi = Math.max(...extent.map((r) => Math.max(r.ray + r.r, r.ground)), 20);
  const lo = Math.min(0, ...extent.map((r) => r.ray - r.r));
  const X = (f: number) => 46 + 568 * f,
    Y = (z: number) => 236 - (176 * (z - lo)) / (hi - lo);
  const curve = (v: (r: typeof pr) => number) => rows.map((r, i) => X(i / 200) + ',' + Y(v(r))).join(' ');
  const ribbon = (a: string, b: string) => a + ' ' + b.split(' ').reverse().join(' ');
  const r1 = curve((r) => r.ray + r.r),
    r2 = curve((r) => r.ray - r.r);
  const ground = curve((r) => r.ground),
    surf = curve((r) => r.surface);
  const x = X(position),
    okay = pr.hc >= pr.r * path.d.criterionFrac;
  const ink = okay ? '#136c56' : '#ae431c';
  function point(e: React.PointerEvent<SVGSVGElement>) {
    const m = e.currentTarget.getScreenCTM();
    if (!m || !move) return;
    const t = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    move(Math.max(0.01, Math.min(0.99, (t.x - 46) / 568)));
  }
  return (
    <svg
      viewBox="0 0 660 276"
      className="at-cut"
      aria-label={construction ? '双塔射线、地表和两端连线的相对高度' : '收发塔、地形和第一菲涅耳区剖面'}
      role="img"
      style={{ touchAction: move ? 'pan-y' : 'auto', cursor: move ? 'ew-resize' : 'default' }}
      onPointerDown={(e) => {
        if (move) {
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e);
        }
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
      }}
    >
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={X(f)} x2={X(f)} y1="40" y2="242" stroke="#c7ddea" strokeDasharray="3 5" />
      ))}
      <polygon points={surf + ' 614,246 46,246'} fill="#dfd4bd" />
      <polygon points={ribbon(ground, surf)} fill="#d0b58d" stroke="#a58252" />
      <polyline points={surf} fill="none" stroke="#92704a" strokeWidth="1.7" />
      {construction ? (
        <g stroke="#627583" strokeDasharray="5 4" strokeWidth="1.5" fill="none">
          <path d={'M46 ' + Y(0) + 'H614 M46 ' + Y(rows[0].ray) + ' L614 ' + Y(rows[200].ray)} />
          {straighten > 0 && (
            <>
              <polyline points={curve((r) => r.bulge)} stroke="#987652" />
              <polyline points={curve((r) => r.ray + straighten * r.arch)} stroke="#598bae" />
            </>
          )}
          <path
            strokeDasharray="none"
            stroke="#866433"
            d={'M' + (x + 8) + ' ' + Y(0) + ' V' + Y(pr.surface)}
          />
          <path
            strokeDasharray="none"
            stroke="#186192"
            d={'M' + (x + 8) + ' ' + Y(pr.ray) + ' V' + Y(pr.ray - (1 - straighten) * pr.arch)}
          />
        </g>
      ) : (
        <>
          <polygon
            points={ribbon(r1, r2)}
            fill="#4ba0db"
            fillOpacity=".15"
            stroke="#66a9d2"
            strokeDasharray="5 4"
          />
          <polyline
            points={curve((r) => r.ray - r.r * path.d.criterionFrac)}
            fill="none"
            stroke="#ba6626"
            strokeWidth="1.75"
            strokeDasharray="6 4"
          />
        </>
      )}
      <polyline points={curve((r) => r.ray)} fill="none" stroke="#1265ab" strokeWidth="3" />
      {[0, 1].map((f) => {
        const end = rows[f * 200],
          base = Y(end.ground),
          h = Y(end.ray);
        return (
          <g key={f} transform={'translate(' + X(f) + ' 0)'} stroke="#365b73" fill="none">
            <path d={'M-10 ' + base + ' L0 ' + h + ' L10 ' + base + ' Z'} strokeWidth="2" />
            {[1, 2, 3, 4].map((j) => (
              <path
                key={j}
                d={
                  'M' +
                  -2 * j +
                  ' ' +
                  (h + ((base - h) * j) / 5) +
                  ' L' +
                  (2 * j + 2) +
                  ' ' +
                  (h + ((base - h) * (j + 1)) / 5) +
                  ' H' +
                  (-2 * j - 2)
                }
              />
            ))}
            <circle cy={h} r="5" fill="#1265ab" stroke="white" />
            <text x={f ? -12 : 12} y={h - 10} textAnchor={f ? 'end' : 'start'} fill="#173d5a" stroke="none">
              {f ? path.d.h2 : path.d.h1} m
            </text>
          </g>
        );
      })}
      <g stroke={ink} strokeWidth="2.5">
        <path d={'M' + x + ' ' + Y(pr.ray) + ' V' + Y(pr.ground)} />
        {[pr.ground, pr.ray].map((h, i) => (
          <path key={i} d={'M' + (x - 6) + ' ' + Y(h) + 'h12'} />
        ))}
      </g>
      <g transform={'translate(' + Math.max(128, Math.min(x, 532)) + ' 21)'}>
        <rect x="-89" y="-17" width="178" height="31" rx="6" fill="#fff" stroke={ink} />
        <text textAnchor="middle" y="5" fill={ink} fontWeight="700">
          余隙 {pr.hc.toFixed(2)} m
        </text>
      </g>
      <g fill="#304e65" textAnchor="middle">
        <text x="46" y="267">
          0 km
        </text>
        <text x="330" y="267">
          测点 {pr.x.toFixed(2)} km
        </text>
        <text x="614" y="267">
          {path.d.dKm} km
        </text>
      </g>
    </svg>
  );
}
function Legend({ d }: { d: RelayDesign }) {
  return (
    <div className="at-legend">
      <span>━ 直射路径</span>
      <span>浅蓝带 · 第一菲涅耳区</span>
      <span>┄ {d.criterionFrac.toFixed(2)} r₁ 下界</span>
      <span>纵向放大</span>
    </div>
  );
}
function Gauge({ path }: { path: Path }) {
  const w = path.profile.worst;
  return (
    <div className="at-facts" aria-live="polite">
      <span>
        最紧处 · {w.xKm.toFixed(2)} km<b>{w.hcM.toFixed(2)} m</b>
      </span>
      <span>
        此处要求<b>≥ {path.min.toFixed(2)} m</b>
      </span>
      <span>
        判定<b style={{ color: path.extra > 0 ? '#aa4418' : '#176c56' }}>{path.verdict}</b>
      </span>
    </div>
  );
}
export function OpeningTrial() {
  const [pick, set] = useState(0);
  const path = useMemo(() => inspectPath(relay, [standardG, 0, 40][pick])!, [pick]);
  return (
    <figure className="at-lab at-opening">
      <figcaption>
        <strong>山顶还剩多少空间？</strong> 6 GHz · 相距 40 km · 中点山包 20 m
      </figcaption>
      <Buttons choices={['昨天 · 标准折射', '上下层完全一样', '上层折射率更大']} value={pick} choose={set} />
      <Crossing path={path} straighten={0} position={0.5} />
      <Legend d={relay} />
      <Gauge path={path} />
      <p>
        {
          [
            '先猜一猜。让上下两层空气完全一样，山顶的空间会变大还是变小？',
            '路径变直了，直射线仍能越过山顶，橙色虚线却已穿进山体。通视只回答了第一个问题。',
            '收发端不动，连接两端的射线向上弯，中点落到两端连线的下方。负余隙表示假想直射路径穿过了山体。',
          ][pick]
        }
      </p>
    </figure>
  );
}

const signed = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2);
export function WaveLab() {
  const { out, setAir } = useStation();
  const [time, seek] = useState(0.74),
    [play, run] = useState(false),
    [race, setRace] = useState(true);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!play || !root.current) return;
    let tick = 0,
      prev = 0;
    function advance(now: number) {
      if (prev) {
        const dt = Math.min(60, now - prev) / 6000;
        seek((t) => (t + dt) % 1);
      }
      prev = now;
      tick = requestAnimationFrame(advance);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(tick);
      prev = 0;
      if (entry.isIntersecting) tick = requestAnimationFrame(advance);
    });
    observer.observe(root.current);
    return () => {
      cancelAnimationFrame(tick);
      observer.disconnect();
    };
  }, [play]);
  const lag = ((out.b * 1e-6 * 40000) / 299792458) * 1e9;
  const travel = 410 * time;
  // Local wavefronts perpendicular to a family of concentric arcs. Exaggerate
  // the curvature on the page, keep the measured gradient and delays physical.
  const turn = 0.32 * Math.tanh(-out.gradient / 45);
  const arc = (t: number, offset = 0) => {
    const a = t * turn,
      R = turn === 0 ? 0 : 410 / turn;
    return [
      90 + (R ? R * Math.sin(a) : 410 * t) - offset * Math.sin(a),
      145 + (R ? R * (1 - Math.cos(a)) : 0) + offset * Math.cos(a),
    ];
  };
  const path = (offset: number) =>
    Array.from({ length: 61 }, (_, i) => arc((time * i) / 60, offset).join(',')).join(' ');
  const head = arc(time);
  return (
    <figure className="at-lab" ref={root}>
      <Buttons
        choices={['同程比较', '上下两层的波前']}
        value={race ? 0 : 1}
        choose={(i) => {
          setRace(i === 0);
          seek(0.74);
          run(false);
        }}
      />
      <svg
        viewBox="0 0 610 278"
        role="img"
        aria-label={race ? '电波经过真空与地面空气的时延差' : '不同高度波速使波前旋转，射线始终垂直波前'}
      >
        <defs>
          <linearGradient id="atmo-dn" x2="0" y2="1">
            <stop stopColor={out.u > out.b ? '#bdddf4' : '#fbfdff'} />
            <stop offset="1" stopColor={out.u < out.b ? '#bdddf4' : '#fbfdff'} />
          </linearGradient>
        </defs>
        {race ? (
          <g>
            {['真空', '空气'].map((name, i) => {
              const x = 90 + travel * (i ? 1 - out.b * 1e-6 * 400 : 1);
              return (
                <g key={name} transform={'translate(0 ' + (70 + 115 * i) + ')'}>
                  <text x="18" y="6" fill="#133d5c">
                    {name}
                  </text>
                  <rect x="90" y="-33" width="410" height="66" rx="6" fill={i ? '#d6e9f9' : '#fff'} />
                  <line x1="90" y1="0" x2={x} y2="0" stroke="#236aa6" strokeDasharray="5 4" />
                  {[0, 1, 2, 3, 4]
                    .filter((j) => x - 21 * j >= 90)
                    .map((j) => (
                      <path
                        key={j}
                        d={'M' + (x - 21 * j) + ' -26v52'}
                        stroke={i ? '#c45818' : '#176eb1'}
                        strokeWidth={j ? 1.6 : 4}
                      />
                    ))}
                  <text x="90" y="55" fill="#264a61">
                    n = {(1 + i * out.b * 1e-6).toFixed(7)}
                  </text>
                </g>
              );
            })}
            <path d="M500 22V228" stroke="#395570" strokeDasharray="4 3" />
            <text x="510" y="125" fill="#234c64">
              40 km
            </text>
          </g>
        ) : (
          <g>
            <rect x="12" y="8" width="586" height="258" rx="8" fill="url(#atmo-dn)" />
            <g fill="#174666">
              <text x="30" y="36">
                上层 N = {out.u.toFixed(2)}　
                {Math.abs(out.gradient) < 0.001 ? '同速' : out.u < out.b ? '较快' : '较慢'}
              </text>
              <text x="30" y="254">
                下层 N = {out.b.toFixed(2)}　
                {Math.abs(out.gradient) < 0.001 ? '同速' : out.u > out.b ? '较快' : '较慢'}
              </text>
            </g>
            {[-54, 0, 54].map((o) => (
              <polyline
                key={o}
                points={path(o)}
                fill="none"
                stroke="#116eb6"
                strokeWidth={o ? 1.4 : 3}
                strokeDasharray={o ? '5 4' : undefined}
              />
            ))}
            {Array.from({ length: 10 }, (_, i) => time - i / 10)
              .filter((t) => t >= 0)
              .map((t, i) => (
                <path
                  key={i}
                  d={'M' + arc(t, -58) + ' L' + arc(t, 58)}
                  stroke={i ? '#819eba' : '#bb5315'}
                  strokeWidth={i ? 2 : 5}
                />
              ))}
            <g
              transform={'translate(' + head + ') rotate(' + (turn * time * 180) / Math.PI + ')'}
              fill="#0d609e"
            >
              <path d="M0 -2H47V-8L62 0 47 8V2H0Z" />
              <path d="M0 -13H13V0" stroke="#154f7a" fill="none" />
            </g>
          </g>
        )}
      </svg>
      <div className="at-row">
        <button onClick={() => run(!play)}>{play ? '暂停' : '慢放'}</button>
        <button
          onClick={() => {
            run(false);
            seek((t) => (t >= 1 ? 0 : Math.min(1, t + 0.05)));
          }}
        >
          推进一帧
        </button>
        <input
          type="range"
          aria-label="波前推进时间"
          min={0}
          max={1}
          step={0.001}
          value={time}
          onChange={(e) => {
            run(false);
            seek(+e.target.value);
          }}
        />
        <button
          onClick={() => {
            run(false);
            seek(0);
          }}
        >
          回到起点
        </button>
      </div>
      {race ? (
        <p>
          若 40 km 全程都充满同一种地面空气，到达时间比真空晚 <b>{lag.toFixed(2)} ns</b>。画面将一阶速度差放大
          400 倍。切到「上下两层的波前」，看同一波面的两端。
        </p>
      ) : (
        <>
          <div className="at-row">
            <button aria-pressed={out.gradient < -0.001} onClick={() => setAir(atmosphereFor(-42))}>
              上层较快
            </button>
            <button aria-pressed={Math.abs(out.gradient) < 0.001} onClick={() => setAir(atmosphereFor(0))}>
              上下同速
            </button>
            <button aria-pressed={out.gradient > 0.001} onClick={() => setAir(atmosphereFor(39))}>
              上层较慢
            </button>
          </div>
          <p>
            橙线是同一时刻的波前，蓝箭头是传播方向。
            {Math.abs(out.gradient) < 0.001
              ? '两端齐头并进，传播方向不变。'
              : out.gradient < 0
                ? '上端走得更远，法线向下转。'
                : '下端走得更远，法线向上转。'}{' '}
            示意图放大了弯曲角度。三个对照均用同一组气压、气温与地面水汽压，只改变百米水汽压，也会更新下文探头。
          </p>
        </>
      )}
    </figure>
  );
}

function Contrast() {
  const { air, out, pin, path, keep, swap } = useStation();
  const saved = useMemo(() => (pin ? inspectPath(pin.line, sounding(pin.air).gradient) : null), [pin]);
  return (
    <>
      <div className="at-row">
        <button onClick={keep}>留作对照</button>
        {pin && <button onClick={swap}>交换两次设计</button>}
      </div>
      {pin && (
        <p className="at-caption">
          对照　{pin.line.h1} / {pin.line.h2} m · 百米水汽压 {pin.air.top.e.toFixed(3)} hPa · G ={' '}
          {signed(sounding(pin.air).gradient)} N/km ·{' '}
          {saved ? saved.profile.worst.hcM.toFixed(2) + ' m' : '分层追踪'}
          <br />
          当前　百米水汽压 {air.top.e.toFixed(3)} hPa · G = {signed(out.gradient)} N/km{' '}
          {path && saved
            ? ' · 最紧处余隙变化 ' + signed(path.profile.worst.hcM - saved.profile.worst.hcM) + ' m'
            : ''}
        </p>
      )}
    </>
  );
}

// A common picture for gas perturbations and the link. Each height is
// sampled from the current sounding, and the same G sets the wavefront tilt.
function SoundingPlot() {
  const { out, path } = useStation();
  const b = out.b,
    u = out.u,
    mid = (b + u) / 2,
    span = Math.max(5, Math.abs(b - u));
  const X = (q: number) => 110 + (110 * (q - mid)) / span;
  const a = Math.tanh(-out.gradient / 65);
  const tipX = 480,
    tipY = 101 + 40 * a;
  const theta = Math.atan((80 * a) / 220);
  const neutral = Math.abs(out.gradient) < 0.001;
  return (
    <svg viewBox="0 0 600 214" role="img" aria-label="上、下气层的折射度与波前，改变探头参数观察法线方向">
      <path d="M14 34H580 M14 170H580" stroke="#98bfd9" strokeDasharray="5 4" />
      <path d="M110 34V170" stroke="#758d9f" strokeDasharray="4 4" />
      <path d={'M' + X(b) + ' 170L' + X(u) + ' 34'} stroke="#165e93" strokeWidth="3" />
      {[u, b].map((v, i) => (
        <g key={i} fill="#15486d">
          <circle cx={X(v)} cy={i ? 170 : 34} r="6" stroke="#fff" strokeWidth="2" />
          <text x="17" y={i ? 198 : 23}>
            {i ? '地面' : '百米'} N = {v.toFixed(2)}
          </text>
        </g>
      ))}
      <path d="M206 28V188" stroke="#b8ccdb" />
      <path d="M260 101H570" stroke="#7294ae" strokeDasharray="5 4" />
      <path d={'M260 101Q370 101 480 ' + tipY} stroke="#1468a3" strokeWidth="3" fill="none" />
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <path
          key={t}
          transform={
            'translate(' +
            (260 + 220 * t) +
            ' ' +
            (101 + 40 * a * t * t) +
            ') rotate(' +
            (Math.atan((80 * a * t) / 220) * 180) / Math.PI +
            ')'
          }
          d="M0 -48V48"
          stroke={t === 1 ? '#bb4d14' : '#789eb9'}
          strokeWidth={t === 1 ? 4 : 2}
        />
      ))}
      <path
        transform={'translate(' + tipX + ' ' + tipY + ') rotate(' + (theta * 180) / Math.PI + ')'}
        d="M0 -2H46V-8L60 0 46 8V2H0Z"
        fill="#1468a3"
      />
      <text x="255" y="23" fill="#214861">
        {neutral ? '两端同速' : a > 0 ? '上端较快' : '上端较慢'} ·{' '}
        {neutral ? '方向不变' : a > 0 ? '向下弯' : '向上弯'}
      </text>
      <text x="255" y="198" fill="#204968">
        {path ? '双塔最紧处 ' + path.profile.worst.hcM.toFixed(2) + ' m' : '临界或强折射，需分层追踪'}
      </text>
    </svg>
  );
}

export function AirControls() {
  const { out, air, setAir, setRh, fixedRh } = useStation();
  return (
    <div className="at-lab" id="at-probes">
      <div className="at-row">
        <strong>两支探头</strong>
        <Buttons choices={['锁水汽压', '锁相对湿度']} value={+fixedRh} choose={(i) => setRh(!!i)} />
      </div>
      <div className="at-probes-layout">
        <div className="at-plot">
          <SoundingPlot />
          <small>
            左侧为 N 随高度的变化，向右增大。右侧蓝线为射线，橙线是波前。弯曲角度已放大。净空按下方“双塔验收”中的当前线路计算。
          </small>
        </div>
        <div className="at-grid">
          <ProbeControls level="bottom" />
          <ProbeControls level="top" />
        </div>
      </div>
      <div className="at-row">
        <button
          onClick={() => {
            setAir(sample);
            setRh(false);
          }}
        >
          恢复探空例
        </button>
        <button onClick={() => setAir({ ...air, top: { ...air.bottom } })}>上下层完全相同</button>
        <button onClick={() => setAir(atmosphereFor(standardG))}>标准折射 · 4/3</button>
      </div>
      <div className="at-facts">
        {['先改变气压', '再改变气温', '最后改变水汽压'].map((name, i) => {
          const val = [out.pressure, out.temperature, out.vapour][i];
          return (
            <span key={name}>
              {name}
              <b>{signed(val)}</b>
              <i className="at-change">
                <em
                  style={{
                    left: val < 0 ? 'auto' : '50%',
                    right: val < 0 ? '50%' : 'auto',
                    width: Math.abs(Math.tanh(val / 4)) * 50 + '%',
                    background: val < 0 ? '#2770a6' : '#bd5417',
                  }}
                />
              </i>
            </span>
          );
        })}
      </div>
      <p>
        折射度从 {out.b.toFixed(3)} 变到 {out.u.toFixed(3)}。将差值除以 0.100 km，得到{' '}
        <b>G = {signed(out.gradient)} N/km</b>。
        {Math.abs(out.gradient) < 0.001
          ? '整层同速，只有传播时延。'
          : out.gradient < 0
            ? '上层较快，波前向下转。'
            : '下层较快，波前向上转。'}
      </p>
      <small>
        按上面的顺序逐项代入，分项会随顺序变，总差不变。
        {fixedRh ? '改温度时水汽压随饱和水汽压改变。' : '降温达到饱和时，水汽压自动降到饱和值。'}{' '}
        两点间用线性折射度近似，默认值是合成气象数据。
      </small>
    </div>
  );
}

export function EqualEarth() {
  // Independent reference enables direct comparison with a modified sounding.
  const [f, move] = useState(0.5),
    [blend, set] = useState(0),
    [choice, choose] = useState(0);
  const { out } = useStation();
  const g = [standardG, 0, out.gradient][choice];
  const path = useMemo(() => inspectPath(relay, g), [g]);
  const q = path && slice(path, Math.round((path.profile.samples - 1) * f), blend);
  return (
    <figure className="at-lab" id="at-bend">
      <figcaption>
        <strong>把射线拉直</strong>　第九章的 57 m 双塔 · 山顶的尺子会变短吗？
      </figcaption>
      <Buttons choices={['标准折射', '均匀空气', '用我的探空数据']} value={choice} choose={choose} />
      {path && q ? (
        <>
          <Crossing path={path} position={f} move={move} straighten={blend} construction />
          <div className="at-legend">
            <span>━ 射线</span>
            <span>灰虚线 · 两端连线</span>
            <span>棕线 · 地表</span>
            <span>纵向放大</span>
          </div>
          <div className="at-legend">
            G = {signed(g)} N/km　等效半径系数 {path.ke.toFixed(3)}　
            {blend > 0 ? '弧形虚线保留原位置' : '拖动下方滑块拉直射线'}
          </div>
          <div className="at-row">
            <button aria-pressed={blend === 0} onClick={() => set(0)}>
              真实地球
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={blend}
              aria-label="逐渐拉直射线"
              onChange={(e) => set(+e.target.value)}
            />
            <button aria-pressed={blend === 1} onClick={() => set(1)}>
              等效地球
            </button>
          </div>
          <Scale
            label="沿线移动量尺"
            unit="km"
            min={0.4}
            max={39.6}
            step={0.1}
            value={40 * f}
            change={(x) => move(x / 40)}
          />
          <div className="at-facts">
            <span>
              地表凸起<b>{q.surface.toFixed(2)} m</b>
            </span>
            <span>
              射线相对弦线拱高<b>{(q.arch * (1 - blend)).toFixed(2)} m</b>
            </span>
            <span>
              两者之差<b>{(q.bulge - q.arch).toFixed(2)} m</b>
            </span>
          </div>
          <p>
            {blend === 0
              ? '先记下余隙，再点「等效地球」。'
              : '同一竖线上的地表、山和射线都' +
                (q.arch >= 0 ? '减去' : '加上') +
                ' ' +
                Math.abs(q.arch * blend).toFixed(2) +
                ' m，量尺两端一起移动。'}
            {Math.abs(q.x - 20) < 1e-7
              ? '山顶余隙 = 57 − 20 − ' + (q.bulge - q.arch).toFixed(2) + ' = ' + q.hc.toFixed(2) + ' m。'
              : '拖回 20 km 处，再扣掉山包高度。'}
          </p>
          {choice === 0 && (
            <p>
              射线抵消了地球凸起的四分之一，剩下的曲率是原来的 3/4。半径与曲率互为倒数，所以等效半径是原来的{' '}
              <strong>4/3</strong>。
            </p>
          )}
        </>
      ) : (
        <p>你的剖面已经接近或越过临界梯度。请在下面的 S1 查看分层射线。</p>
      )}
    </figure>
  );
}

export function WeatherLink() {
  const { air, setAir, out, line, path, setLine, reset } = useStation();
  const [loaded] = useState(savedRelay);

  const [pick, setPick] = useState<number>();
  const ceiling = saturationVaporPressure(air.top.t);
  const minE = Math.max(0, Math.min(8, air.top.e));
  const maxE = Math.min(ceiling, Math.max(13, air.top.e));
  const snapped =
    N(air.bottom) === N(sample.bottom) && air.top.p === sample.top.p && air.top.t === sample.top.t;
  return (
    <div className="at-lab" id="at-verify">
      <figcaption>
        <strong>双塔验收</strong>　{line.freqGhz} GHz · {line.dKm} km ·{' '}
        {terrainNames[line.preset]}
      </figcaption>
      <div className="at-row">
        <button
          onClick={() => {
            setLine(relay);
            setPick(undefined);
          }}
        >
          只恢复课本双塔
        </button>
        <button type="button" onClick={() => { setLine(valleyTrial(67.5)); setPick(undefined); }}>
          9.7 双塔 67.5 m
        </button>
        <button type="button" onClick={() => { reset(); setPick(undefined); }}>
          复位探头与双塔
        </button>
        <button
          disabled={!loaded}
          onClick={() => {
            if (loaded) {
              setLine(loaded);
              setPick(undefined);
            }
          }}
        >
          带入第九章已采用的 W1
        </button>
        <small>
          {loaded && line === loaded
            ? '已复制线路，当前天气决定折射条件。修改不会写回第九章。'
            : loaded
              ? '可复制塔高、地形、净空要求与频率。'
              : '第九章采用 W1 后可带入地形和塔高。'}
        </small>
      </div>
      <div className="at-station">
        <div className="at-side">
          <strong>先只改变上层的水汽</strong>
          <div className="at-row">
            {[9.8, 10.2, 11.6].map((e) => (
              <button
                key={e}
                aria-pressed={Math.abs(air.top.e - e) < 1e-6}
                disabled={ceiling < e}
                onClick={() => setAir({ ...air, top: { ...air.top, e } })}
              >
                {e} hPa
              </button>
            ))}
          </div>
          <Scale
            label="100 m 水汽压"
            unit="hPa"
            min={minE}
            max={maxE}
            step={0.01}
            places={2}
            value={air.top.e}
            change={(e) => setAir({ ...air, top: { ...air.top, e } })}
          />
          <div className="at-chain">
            <span>
              地面 N<b>{out.b.toFixed(2)}</b>
            </span>
            <span>
              百米 N<b>{out.u.toFixed(2)}</b>
            </span>
            <span>
              梯度 G<b>{signed(out.gradient)} N/km</b>
            </span>
            <span>
              等效系数 kₑ<b>{path ? path.ke.toFixed(3) : '转分层追踪'}</b>
            </span>
          </div>
          <details>
            <summary>调整两层温度、气压和湿度</summary>
            <ProbeControls level="top" />
            <ProbeControls level="bottom" />
          </details>
          {!snapped && <small>三个水汽读数沿用当前气压与温度，超出饱和值的选项会停用。</small>}
        </div>
        <div>
          {path ? (
            <>
              <Crossing
                path={path}
                straighten={0}
                position={pick ?? path.profile.worst.xKm / line.dKm}
                move={setPick}
              />
              <Legend d={line} />
              <Gauge path={path} />
              <div className="at-row">
                <button onClick={() => setPick(undefined)}>量尺跟随最紧处</button>
                <input
                  aria-label="链路测距尺"
                  type="range"
                  min={0.01}
                  max={0.99}
                  step={0.001}
                  value={pick ?? path.profile.worst.xKm / line.dKm}
                  onChange={(e) => setPick(+e.target.value)}
                />
              </div>
            </>
          ) : (
            <p>
              {Math.abs(out.gradient - flatG) < 0.051 ? '电波和地表的曲率几乎相等。' : '射线比地球弯得更快。'}
              单个正半径不再适用，向下查看 M 剖面与射线扇。即使出现波导，也不能据此断言链路可用。
            </p>
          )}
        </div>
      </div>
      <div className="at-grid">
        <Scale
          label="发射塔"
          unit="m"
          min={0}
          max={150}
          step={0.1}
          value={line.h1}
          change={(h1) => setLine({ ...line, h1 })}
        />
        <Scale
          label="接收塔"
          unit="m"
          min={0}
          max={150}
          step={0.1}
          value={line.h2}
          change={(h2) => setLine({ ...line, h2 })}
        />
      </div>
      {path && (
        <details>
          <summary>两端等量加高，至少还差多少？</summary>
          <p>
            逐点计算所需净空与实际余隙的差，取最大正缺口。两塔各升高 1 m，沿线射线也整体抬高 1 m。
            {path.extra > 0
              ? '本次至少各加 ' + path.extra.toFixed(3) + ' m，施工高度要向上取整。'
              : '当前已满足净空要求。'}
          </p>
          {path.extra > 0 && Math.max(line.h1, line.h2) + path.extra <= 150 && (
            <button
              onClick={() =>
                setLine(constructionHeights(line, path.extra))
              }
            >
              两塔按整米补足
            </button>
          )}
        </details>
      )}
      <Contrast />
      <small>
        这里仅校核净空。沿用第九章地形采样与菲涅耳近似，将两点梯度沿全程、全高度外推。大跨度、强折射或分层天气还需实测剖面与路径追踪。
      </small>
    </div>
  );
}

export function LinkQuestion({ ask, options, answer }: {
  ask: string; options: [string, string][]; answer: number;
}) {
  const [choice, set] = useState(-1);
  return <div className="at-test" data-no-math="true">
    <strong>{ask}</strong>
    <Buttons choices={options.map(([label]) => label)} value={choice} choose={set} />
    {choice >= 0 && <p role="status"><b>{choice === answer ? '判断正确。' : '再想一步。'}</b>{options[choice][1]}</p>}
  </div>;
}

export function ClosingQuestion() {
  const [answer, set] = useState(-1);
  return (
    <div className="at-test">
      <strong>换一种天气</strong>
      <p>两支探头读到的折射度都上升了 8，原来上低下高的差值没变。在本节近似下，双塔净空会怎样？</p>
      <Buttons choices={['增大', '几乎不变', '减小']} choose={set} value={answer} />
      {answer >= 0 && (
        <p aria-live="polite">
          {
            [
              '绝对折射度上升会增加时延。再算一次两支探头之差，看梯度变了没有。',
              '对，两层都变慢了，但决定相对弯曲的梯度没变。若只改上层水汽压，结论就会不同。',
              '向上弯得更多需要上层相对下层的折射度增大。两处同加 8，差值仍与原来相同。',
            ][answer]
          }
        </p>
      )}
    </div>
  );
}
