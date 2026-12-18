import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { extractCriticalFreqs, profileNe, plasmaDispersion, plasmaFreqMhz } from '../../kernel/propIono/index.ts';
import type { S1ProfileState } from '../../components/ch11/profile.ts';
import { columnReadings, packet, planeRay, referenceLayer, tiltProfile, type Column, type TiltMode } from './design.ts';

type Readings = ReturnType<typeof columnReadings>;
const blue = '#14659c',
  rust = '#b34810',
  ink = '#15384e',
  grey = '#617685';
const wavePoints = (num: number, xy: (i: number) => [number, number]) =>
  Array.from({ length: num }, (_, i) => xy(i).join(',')).join(' ');
const describe = (state: S1ProfileState) =>
  state.driveMode === 'manual'
    ? '手动 · ' +
      (state.manualLayers
        .filter((l) => state.layerToggles[l.id])
        .map((l) => l.id)
        .join(' + ') || '各层已关闭')
    : '日变 · ' + String(Math.floor(state.localTimeH)).padStart(2, '0') + (state.localTimeH % 1 ? ':30' : ':00');
function useClock(initial: number, seconds: number, loop = false) {
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(initial);
  const [playing, play] = useState(false);
  const [visible, show] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => show(e.isIntersecting));
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !playing) return;
    let prev = performance.now(),
      frame = 0;
    function tick(now: number) {
      const dt = Math.min(80, now - prev) / 1000 / seconds;
      prev = now;
      setT((t) => (loop ? (t + dt) % 1 : Math.min(1, t + dt)));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, visible, seconds, loop]);
  useEffect(() => {
    if (t === 1 && !loop) play(false);
  }, [t, loop]);
  function move(t: number) {
    play(false);
    setT(t);
  }
  const control = (
    <div className="sky11-tools">
      <button
        type="button"
        onClick={() => {
          if (t === 1) setT(0);
          play(!playing);
        }}
      >
        {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? '暂停' : t === 1 ? '重播' : '播放'}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={t}
        aria-label={loop ? '电子振动周期' : '波包传播进度'}
        onChange={(e) => move(+e.target.value)}
      />
      <button type="button" onClick={() => move(0)}>
        <RotateCcw size={14} /> 起点
      </button>
    </div>
  );
  return { ref, t, control, move };
}

export function SkyDecision({ question, choices, correct }: {
  question: string;
  choices: readonly [string, string][];
  correct: number;
}) {
  const [selection, select] = useState<number>();
  return <div className="col sky11-decision" data-no-math="true">
    <p>{question}</p>
    <div role="group" className="sky11-tools" aria-label={question}>
      {choices.map(([text], i) => <button key={text} type="button"
        aria-pressed={selection === i} onClick={() => select(i)}>{text}</button>)}
    </div>
    <output>{selection !== undefined && <>{selection === correct && <b>正确。</b>}{choices[selection][1]}</>}</output>
  </div>;
}

export function SmallHeading({ no, children }: { no: string; children: ReactNode }) {
  return (
    <div className="wide">
      <h2 className="sky11-heading">
        <span>{no}</span>
        {children}
      </h2>
    </div>
  );
}

export function ProfileLine({
  current,
  readings,
  follow,
  restore,
  saved,
  save,
  reset,
  standard,
}: {
  current: S1ProfileState;
  readings: Readings;
  follow: () => void;
  restore: () => void;
  saved: S1ProfileState | null;
  save: () => void;
  reset: () => void;
  standard: () => void;
}) {
  return (
    <div className="sky11-line" data-no-math="true">
      <div>
        <strong>全章剖面</strong>　{describe(current)}　峰值频率 {readings.foMax.toFixed(2)} MHz
        　VTEC {readings.vtec.toFixed(2)} TECU
      </div>
      <div className="sky11-tools">
        <button type="button" title="保留实验参数，退出各仪器的独立算例" onClick={follow}>
          各实验跟随剖面
        </button>
        <details>
          <summary>切换与保存</summary>
          <div className="sky11-tools">
            <button type="button" onClick={save}>
              记住当前剖面
            </button>
            <button type="button" disabled={!saved} onClick={restore}>
              {saved ? '交换 · ' + describe(saved) : '暂无记录'}
            </button>
            <button type="button" onClick={standard}>
              单层 F₂ · 50 km
            </button>
            <button type="button" onClick={reset}>
              恢复日变正午
            </button>
          </div>
          <small>独立算例只改本台仪器。切换全章预设前会暂存原设计，可交换回来。</small>
        </details>
      </div>
    </div>
  );
}

export function PeakArea({
  column,
  readings,
  choose,
  restore,
  canReturn,
}: {
  column: Column;
  readings: Readings;
  choose: (H: number) => void;
  restore: () => void;
  canReturn: boolean;
}) {
  const ref = useMemo(() => referenceLayer(25).manualLayers, []);
  const narrow = useMemo(() => columnReadings({ layers: ref, chiDeg: 0 }), [ref]);
  const active = column.layers[3];
  const exact =
    column.chiDeg === 0 &&
    active.enabled &&
    active.Nm === 1e12 &&
    active.hm === 300 &&
    column.layers.every((l) => l.id === 'F2' || !l.enabled);
  const h = active.H;
  const max = Math.max(1, (readings.foMax / plasmaFreqMhz(1e12)) ** 2) * 1.09;
  const path = (c: Column) =>
    wavePoints(301, (i) => [50 + (300 * profileNe(c.layers, i * 3, c.chiDeg)) / 1e12 / max, 267 - i * 0.76]);
  const pts = path(column);
  const pair = (label: string, a: string, b: string) => (
    <tr>
      <th scope="row">{label}</th>
      <td>{a}</td>
      <td>{b}</td>
    </tr>
  );
  return (
    <div className="wide">
      <figure className="sky11-card" data-no-math="true">
        <figcaption>峰值没变，手表多测的距离会变吗？</figcaption>
        <div className="sky11-tools">
          <button type="button" aria-pressed={exact && h === 25} onClick={() => choose(25)}>
            单层 F₂ · 25 km
          </button>
          <button type="button" aria-pressed={exact && h === 50} onClick={() => choose(50)}>
            加宽至 50 km
          </button>
          {canReturn && (
            <button type="button" onClick={restore}>
              换回已存剖面
            </button>
          )}
        </div>
        <div className="sky11-grid">
          <div>
            <svg
              viewBox="0 0 380 310"
              role="img"
              aria-label="高度为纵轴，电子密度为横轴。阴影是垂直电子含量，虚线为标高 25 km 的固定参考。"
            >
              <text x="14" y="20">
                高度 / km
              </text>
              {[0, 300, 600, 900].map((k) => (
                <g key={k}>
                  <path d={'M50 ' + (267 - (k * 0.76) / 3) + 'h304'} stroke="#c3d8e2" />
                  <text x="40" y={272 - (k * 0.76) / 3} textAnchor="end">
                    {k}
                  </text>
                </g>
              ))}
              <polygon points={'50,267 ' + pts + ' 50,39'} fill="#bbddef" opacity=".8" />
              <polyline fill="none" points={pts} stroke={blue} strokeWidth={3} />
              <polyline
                fill="none"
                points={path({ layers: ref, chiDeg: 0 })}
                stroke={rust}
                strokeDasharray="5 4"
                strokeWidth={2}
              />
              <path d="M50 39V267H355" stroke={grey} fill="none" />
              <text x="50" y="291">
                0
              </text>
              <text x="208" y="291" textAnchor="middle">
                电子密度 / 10¹² m⁻³
              </text>
              <text x="352" y="291" textAnchor="end">
                {max.toFixed(2)}
              </text>
            </svg>
          </div>
          <div>
            <table>
              <thead>
                <tr>
                  <th>天顶对照</th>
                  <th style={{ color: rust }}>虚线 25 km</th>
                  <th style={{ color: blue }}>当前剖面</th>
                </tr>
              </thead>
              <tbody>
                {pair('垂直临频', '8.98 MHz', readings.foMax.toFixed(2) + ' MHz')}
                {pair('7 MHz 回波', '有', readings.echo.penetrates ? '无' : '有')}
                {pair('VTEC / TECU', narrow.vtec.toFixed(2), readings.vtec.toFixed(2))}
                {pair(
                  'L1 码延迟',
                  narrow.l1.codeDelayNs.toFixed(2) + ' ns',
                  readings.l1.codeDelayNs.toFixed(2) + ' ns',
                )}
                {pair('伪距增量', narrow.l1.codeDelayM.toFixed(2) + ' m', readings.l1.codeDelayM.toFixed(2) + ' m')}
              </tbody>
            </table>
            {exact ? (
              <>
                <label>
                  只改变标高 H　<strong>{h} km</strong>
                  <input
                    type="range"
                    aria-label="全章单层标高"
                    min={Math.min(h, 20)}
                    max={Math.max(h, 70)}
                    step={1}
                    value={h}
                    onChange={(e) => choose(+e.target.value)}
                  />
                </label>
                <p>
                  两条曲线最右端都在 10¹² m⁻³。当前电子柱含量为参考的{' '}
                  <b>{(readings.vtec / narrow.vtec).toFixed(2)} 倍</b>。检查 L1 伪距增量是否也按这个比例变化。
                </p>
              </>
            ) : (
              <p>先选 25 km，再加宽至 50 km。只保留 F₂ 层，固定峰高 300 km、峰值 10¹² m⁻³，排除其余差异。</p>
            )}
          </div>
        </div>
        <small>
          蓝色阴影画到 900 km，表中积分至 1500 km。这里用天顶卫星，斜向路径另算。改动同步到全章，原设计可换回。
        </small>
      </figure>
    </div>
  );
}

export function Electron({ fp }: { fp: number }) {
  const [hf, set] = useState(12);
  const [l1, navigate] = useState(false);
  const f = l1 ? 1575.42 : hf;
  const { ref, t, control } = useClock(0.125, 4, true);
  const w = 2 * Math.PI * t,
    cos = Math.cos(w),
    sin = Math.sin(w);
  const { X, epsR, cutoff, n } = plasmaDispersion(f, fp);
  const alpha = 1 / Math.max(1, X);
  const row = (y: number, name: string, amount: number, color: string) => {
    const end = 294 + amount * 144;
    return (
      <g>
        <text x={10} y={y + 5}>
          {name}
        </text>
        <path d={'M148 ' + y + 'H440'} stroke="#cedde3" />
        <line x1={294} y1={y} x2={end} y2={y} stroke={color} strokeWidth={4} strokeLinecap="round" />
        {Math.abs(amount) > 0.035 && (
          <path d={'M' + end + ' ' + y + 'l' + -Math.sign(amount) * 10 + ' -6v12Z'} fill={color} />
        )}
      </g>
    );
  };
  const x = 294 + cos * 125 * (4 / f) ** 2;
  return (
    <div className="wide" ref={ref}>
      <figure className="sky11-card" data-no-math="true">
        <figcaption>电子电流和位移电流，方向相同吗？</figcaption>
        <div className="sky11-grid">
          <div>
            <svg
              viewBox="0 0 460 281"
              role="img"
              aria-label="电场驱动负电子，速度与电流反向。电子电流与真空位移电流反向。"
            >
              <path d="M294 12V265" stroke="#a5bfcf" strokeDasharray="4 4" />
              {row(27, '电场 E', cos, ink)}
              <text x="10" y="76">
                电子位移
              </text>
              <circle cx={x} cy="70" r="12" fill={blue} />
              <path d={'M' + (x - 6) + ' 70h12'} stroke="white" strokeWidth={2} />
              {row(113, '电子速度 v', (-sin * 4) / f, blue)}
              {row(158, '电子电流 J', sin * X * alpha, rust)}
              {row(201, '位移电流 ∂D₀/∂t', -sin * alpha, blue)}
              <path d="M10 222H442" stroke="#c4d4dc" />
              {row(249, '合成电流', -sin * epsR * alpha, ink)}
            </svg>
            {control}
          </div>
          <div>
            <label>
              {l1 ? '卫星下行' : '短波发射频率'}　<strong>{f} MHz</strong>
              <input
                type="range"
                aria-label="电子响应发射频率"
                min={4}
                max={24}
                step={0.1}
                value={hf}
                disabled={l1}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
            <div className="sky11-tools">
              {[7, 12, 18].map((x) => (
                <button
                  type="button"
                  key={x}
                  aria-pressed={f === x}
                  onClick={() => {
                    navigate(false);
                    set(x);
                  }}
                >
                  {x} MHz
                </button>
              ))}
              <button type="button" aria-pressed={l1} onClick={() => navigate(true)}>
                GPS L1
              </button>
            </div>
            <p>
              取全章剖面最密处，当地等离子体频率为 <b>{fp.toFixed(2)} MHz</b>
              。下三行按同一尺度画，电子电流振幅是位移电流的 <b>{X.toFixed(l1 ? 7 : 2)} 倍</b>。
            </p>
            <p>
              {cutoff
                ? epsR === 0
                  ? '两股电流相消，达到截止。'
                  : '电子电流占优，合成电流反向。这里的波数成为虚数，场随深度衰减。'
                : l1
                  ? '电子电流太小，在图中几乎看不见。即使在最密处，n 也有 ' +
                    n.toFixed(7) +
                    '，沿途没有截止点。它穿过之后，测距就一定准确吗？'
                  : '位移电流占优，波能在此传播。相折射率为 ' + n.toFixed(3) + '。'}
            </p>
          </div>
        </div>
        <small>
          各频率按相同周期时长慢放。固定局部电场幅度，比较受迫稳态响应。位移、速度各自定标，箭头向右为正。电子带负电，受力方向与电场相反。
        </small>
      </figure>
    </div>
  );
}

export function Tilt({ column: shared, followRevision, send }: {
  column: Column;
  followRevision: number;
  send: (angle: number, mode: TiltMode) => void;
}) {
  const [selection, select] = useState<{ mode: TiltMode; revision: number }>({ mode: 'singleF2', revision: followRevision });
  const mode = selection.revision === followRevision ? selection.mode : 'global';
  const column = useMemo(() => tiltProfile(shared, mode), [shared, mode]);
  const peak = useMemo(() => extractCriticalFreqs(column.layers, column.chiDeg).foMax, [column]);
  const [a, setA] = useState(90);
  const [steps, divide] = useState(620);
  const [probe, point] = useState(1);
  const { points, kx, top, turns, required } = useMemo(() => planeRay(column, 12, a, steps), [column, a, steps]);
  const mark = points[Math.round(probe * (points.length - 1))];
  const span = Math.max(1030, top.x * (turns ? 2 : 1) * 1.1);
  const x = (u: number) => 32 + (426 * u) / span,
    y = (h: number) => 256 - h * 0.35;
  const xy = points.map((p) => [x(p.x), y(p.h)]);
  if (turns)
    xy.push(
      ...points
        .slice()
        .reverse()
        .map((p) => [x(2 * top.x - p.x), y(p.h)]),
    );
  const n = Math.hypot(kx, mark.kz);
  return (
    <div className="wide">
      <figure className="sky11-card" data-no-math="true">
        <figcaption>固定 12 MHz，只压低发射仰角，会怎样？</figcaption>
        <div className="sky11-tools">
          {(['singleF2', 'global'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={mode === value}
              onClick={() => { select({ mode: value, revision: followRevision }); point(1); }}>
              {value === 'singleF2' ? '单层 F₂' : '全章剖面'}
            </button>
          ))}
          峰值频率 {peak.toFixed(2)} MHz
        </div>
        <div className="sky11-grid">
          <div>
            <svg viewBox="0 0 484 304" role="img" aria-label="平面分层模型中的上行射线、沿途探针与转向后的轨迹">
              {Array.from({ length: steps < 100 ? steps : 100 }, (_, i) => {
                const num = Math.min(100, steps),
                  h = (620 * (i + 0.5)) / num;
                return (
                  <rect
                    key={i}
                    x="32"
                    width="426"
                    y={y((620 * (i + 1)) / num)}
                    height={217 / num + 0.5}
                    fill="#408fc7"
                    fillOpacity={Math.min(0.48, (0.42 * profileNe(column.layers, h, column.chiDeg)) / 1e12)}
                  />
                );
              })}
              <text x="32" y="23">
                高度 / km
              </text>
              {[200, 400, 600].map((k) => (
                <g key={k}>
                  <text x="29" y={y(k) + 4} textAnchor="end" fontSize="12">
                    {k}
                  </text>
                  <path d={'M32 ' + y(k) + 'H458'} stroke="#b5cedb" strokeDasharray="4 4" />
                </g>
              ))}
              <path d="M32 256H458" stroke={ink} strokeWidth={2} />
              <polyline points={xy.map((p) => p.join(',')).join(' ')} stroke={blue} strokeWidth={3} fill="none" />
              <circle cx={x(mark.x)} cy={y(mark.h)} r="6" stroke="white" strokeWidth="2" fill={rust} />
              <text x="32" y="282">
                发射站
              </text>
              <text x="458" y="282" textAnchor="end">
                水平距离 / km　{span.toFixed(0)}
              </text>
              <text x="452" y="23" textAnchor="end" fill={blue}>
                {turns ? '转向高度约 ' + top.h.toFixed(0) + ' km' : '到图顶仍向上'}
              </text>
            </svg>
            <label>
              沿上行射线移动探针　{mark.h.toFixed(1)} km
              <input
                type="range"
                min="0"
                max="1"
                step=".001"
                value={probe}
                onChange={(e) => point(+e.target.value)}
              />
            </label>
          </div>
          <div>
            <label>
              离开水平面的仰角　<strong>{a}°</strong>
              <input
                aria-label="平面射线发射仰角"
                type="range"
                min="15"
                max="90"
                step=".5"
                value={a}
                onChange={(e) => {
                  setA(+e.target.value);
                  point(1);
                }}
              />
            </label>
            <div className="sky11-tools">
              {[90, 60, 30].map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={a === k}
                  onClick={() => {
                    setA(k);
                    point(1);
                  }}
                >
                  {k}°
                </button>
              ))}
            </div>
            <svg
              viewBox="0 0 330 132"
              role="img"
              aria-label="波矢直角三角形，水平分量沿途相同，竖直分量在转向点为零"
            >
              <path d="M20 8V112H130" stroke="#a8bdce" fill="none" />
              <line x1="20" y1="112" x2={20 + kx * 95} y2={112 - mark.kz * 95} stroke={ink} strokeWidth={2.5} />
              <line x1="20" y1="112" x2={20 + kx * 95} y2="112" stroke={blue} strokeWidth={3} />
              <line
                x1={20 + kx * 95}
                y1="112"
                x2={20 + kx * 95}
                y2={112 - mark.kz * 95}
                stroke={rust}
                strokeWidth={3}
              />
              <circle cx={20 + kx * 95} cy={112 - mark.kz * 95} r="4" fill={ink} />
              <text x="147" y="36" fill={blue}>
                水平 kₓ / k₀　{kx.toFixed(3)}
              </text>
              <text x="147" y="69" fill={rust}>
                竖直 k
                <tspan baselineShift="sub" fontSize="11">
                  z
                </tspan>{' '}
                / k₀　{mark.kz.toFixed(3)}
              </text>
              <text x="147" y="102">
                折射率 n　　{n.toFixed(3)}
              </text>
            </svg>
            <p>
              要在途中转向，当地等离子体频率须达到 <b>{required.toFixed(2)} MHz</b>。
              {turns
                ? a === 90
                  ? '垂直入射，局部波数减至零。'
                  : `在最高点，波矢只剩水平分量。按平面分层模型，单跳落点距发射台约 ${(2 * top.x).toFixed(0)} km。`
                : peak < required
                  ? '峰值低于这个门槛，射线穿透。'
                  : '这组分层没有捕捉到转向。请加密分层，再对照峰值。'}
            </p>
          </div>
        </div>
        <div className="sky11-tools">
          分层近似
          {[5, 20, 100, 620].map((k) => (
            <button key={k} type="button" aria-pressed={steps === k} onClick={() => divide(k)}>
              {k === 620 ? '连续近似' : k + ' 层'}
            </button>
          ))}
          <button type="button" onClick={() => send(a, mode)}>
            带着 {a}° 去球形地球核验 <ArrowRight size={14} />
          </button>
        </div>
        <small>
          这里切换剖面不改变 S1。层内用电子密度线性插值，粗分层可能漏掉窄峰。横轴自适应，角度以等比例波矢图为准。带到 S3 时保留剖面与仰角，
          还会计入地球曲率。
        </small>
      </figure>
    </div>
  );
}

export function WavePacket({ fp }: { fp: number }) {
  const { ref, t, control, move } = useClock(0.48, 8);
  const [mode, select] = useState<'demo' | 'l1' | 'vac'>('demo');
  const [carrier, show] = useState(true);
  const f = mode === 'l1' ? 1575.42 : Math.max(15, fp / 0.6);
  const { n } = plasmaDispersion(f, mode === 'vac' ? 0 : fp);
  const { crest, vacuum, envelope } = packet(t * 242, n);
  const x0 = 110,
    v = x0 + vacuum,
    g = x0 + envelope,
    c = x0 + crest;
  // Keep one horizontal reference wavelength across bands. The unmodulated
  // phase marker remains trackable after it leaves the finite wave packet.
  const gaussian = (x: number) => Math.exp(-0.5 * ((x - g) / 43) ** 2);
  const osc = (x: number) => Math.cos((2 * Math.PI * n * (x - c)) / 22);
  const curve = (fn: (x: number) => number) => wavePoints(905, (i) => [i / 2 + 12, fn(i / 2 + 12)]);
  const digits = mode === 'l1' ? 7 : 3;
  return (
    <div className="wide" ref={ref}>
      <figure className="sky11-card" data-no-math="true">
        <figcaption>哪一个先到？给同一个波峰和包络中心各做一个记号。</figcaption>
        <div className="sky11-tools">
          {(['demo', 'vac', 'l1'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => select(m)}>
              {m === 'demo'
                ? '放慢观察 · ' + f.toFixed(2) + ' MHz'
                : m === 'vac'
                  ? '抽去电子'
                  : 'GPS L1 · 1575.42 MHz'}
            </button>
          ))}
        </div>
        <div className="sky11-grid">
          <div>
            <svg
              viewBox="0 0 478 304"
              role="img"
              aria-label="上图跟踪载波同一波峰，下图跟踪波包包络中心，虚线为真空光速位置"
            >
              <text x="12" y="22" fill={rust}>
                载波 · 同一相位
              </text>
              <text x="12" y="159" fill={blue}>
                信号 · 包络中心
              </text>
              <path d="M12 81H464M12 224H464" stroke="#c6d4de" />
              <path d={'M' + v + ' 31V277'} stroke={grey} strokeWidth="1.8" strokeDasharray="5 4" />
              <text x={v} y="296" fontSize="14" textAnchor="middle">
                真空参考
              </text>
              <polyline points={curve((x) => 81 - 32 * osc(x))} fill="none" stroke={rust} strokeWidth="1.8" />
              <circle cx={c} cy={49} r="6.5" fill={rust} stroke="white" strokeWidth="2" />
              {carrier && (
                <polyline
                  points={curve((x) => 224 - 44 * gaussian(x) * osc(x))}
                  fill="none"
                  stroke="#5590b4"
                  strokeWidth="1.7"
                />
              )}
              {[1, -1].map((s) => (
                <polyline
                  key={s}
                  points={curve((x) => 224 + s * 44 * gaussian(x))}
                  fill="none"
                  stroke={blue}
                  strokeWidth={2.2}
                />
              ))}
              <circle cx={g} cy="180" r="6.5" fill={blue} stroke="white" strokeWidth="2" />
            </svg>
            {control}
          </div>
          <div>
            <p style={{ color: rust }}>
              波峰相速度　<b>{(1 / n).toFixed(digits)} c</b>
            </p>
            <p style={{ color: blue }}>
              包络群速度　<b>{n.toFixed(digits)} c</b>
            </p>
            <p>
              {n === 1
                ? '两个标记与真空参考一起移动。'
                : mode === 'l1'
                  ? '刻度上几乎重合。读数看小数点后第 5 位，再把沿途每一段的额外时间加起来。'
                  : '暂停后拖动时间。橙点可以跑出这段包络，接收机仍要等到蓝色包络送来测距码，才能识别这次发送。'}
            </p>
            <div className="sky11-tools">
              <button type="button" onClick={() => show(!carrier)}>
                {carrier ? '只看包络' : '叠加载波'}
              </button>
              <button type="button" onClick={() => move(1)}>
                停在末帧
              </button>
            </div>
          </div>
        </div>
        <small>
          取当前剖面峰值处的一小段均匀介质，fₚ = {fp.toFixed(2)}{' '}
          MHz。上图单独延长载波以追踪相位。下图采用窄带近似，忽略波包展宽。各频段以各自真空波长和周期归一化，图中位移不能直接当成米。
        </small>
      </figure>
    </div>
  );
}

export function Sunlight() {
  const [z, move] = useState(1);
  const gas = Math.exp(-z),
    light = Math.exp(-gas);
  return (
    <div className="wide">
      <figure className="sky11-card" data-no-math="true">
        <figcaption>往太阳的方向升高，单位体积里会产生更多电子吗？</figcaption>
        <div className="sky11-grid">
          <svg viewBox="0 0 420 255" role="img" aria-label="太阳直射时，单位体积电离产生率在相对高度零处最高">
            <path d="M54 22V220H397" stroke={grey} fill="none" />
            <text x="18" y="16">
              相对高度
            </text>
            <text x="392" y="244" textAnchor="end">
              电离产生率 / 峰值
            </text>
            {[-2, -1, 0, 1, 2, 3].map((h) => (
              <text key={h} x="45" y={147 - h * 39} textAnchor="end">
                {h}
              </text>
            ))}
            <polyline
              points={wavePoints(151, (i) => {
                const h = i / 30 - 2;
                return [54 + 317 * Math.exp(1 - h - Math.exp(-h)), 142 - 39 * h];
              })}
              stroke={blue}
              strokeWidth={3}
              fill="none"
            />
            <path d={'M54 ' + (142 - z * 39) + 'H396'} stroke={rust} strokeDasharray="6 3" />
            <circle cx={54 + 317 * gas * light * Math.E} cy={142 - z * 39} r={6} fill={rust} />
          </svg>
          <div>
            <label>
              相对高度 z　<b>{z.toFixed(1)}</b>
              <input type="range" min={-2} max={3} step={0.1} value={z} onChange={(e) => move(+e.target.value)} />
            </label>
            <p>
              中性粒子密度为峰高处的 <b>{gas.toFixed(2)} 倍</b>。穿到这里的辐射还剩{' '}
              <b>{(100 * light).toFixed(1)}%</b>。
            </p>
            <p>
              两者相乘，再用最大值归一化，这里的电离产生率是峰值的 <b>{(100 * light * gas * Math.E).toFixed(1)}%</b>
              。
            </p>
          </div>
        </div>
        <small>
          太阳直射的理想单层。z 每增加 1，探针升高一个标高 H。将探针从 −2 推到 +3，留意先后限制电离的两个因素。
        </small>
      </figure>
    </div>
  );
}
