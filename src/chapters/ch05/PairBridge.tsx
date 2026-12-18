import { memo, useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, Pause, Play, RotateCcw } from 'lucide-react';

const DEG = Math.PI / 180;
const SPACING = 0.25;
const A = 'var(--pb-a)', B = 'var(--pb-b)', SUM = 'var(--pb-sum)';
const EDGE = 'var(--pb-edge)', NOTE = 'var(--pb-note)', PAPER = 'var(--pb-paper)';
const signed = (angle: number) => (angle > 0 ? '+' : '') + String(angle).replace('-', '−') + '°';
const round = (n: number) => Math.round(n * 10) / 10;
const cos = (angle: number) => Math.cos(angle * DEG);

// A is the reference. The positive path difference rA - rB means that B travels less.
export function pairField(beta: number, amplitude: number, theta: number) {
  const path = SPACING * Math.sin(theta * DEG);
  const phase = beta + 360 * path;
  const re = 1 + amplitude * cos(phase);
  const im = amplitude * Math.sin(phase * DEG);
  const magnitude = Math.hypot(re, im);
  return { path, phase, magnitude: magnitude < 1e-12 ? 0 : magnitude };
}

export function pairTankSettings(beta: number, amplitude: number, theta: number) {
  if (amplitude !== 1) return null; // S1 supports equal amplitudes only.
  return { N: 2, d: SPACING, beta, probeTheta: theta, view: 'field', show_rays: true };
}

function fieldLabel(value: number, digits = 2) {
  const halfUnit = .5 * 10 ** -digits;
  if (value > 0 && value < halfUnit) return '<' + halfUnit;
  return value.toFixed(digits);
}

// One period. The two panels use the same clock after subtracting A's common propagation delay.
const traces = Array.from({ length: 97 }, (_, i) => i / 96);
const Wave = memo(function Wave({ phase, amplitude, arrived }: {
  phase: number, amplitude: number, arrived: boolean,
}) {
  function line(offset: number, scale: number, sample: (angle: number) => number) {
    return traces.map(f => (48 + 234 * f) + ',' + (offset - scale * sample(360 * f)).toFixed(2)).join(' ');
  }
  const peak = arrived ? 17 : 31;
  const level = arrived ? 172 : 205;
  const currentB = (a: number) => amplitude * cos(a + phase);
  return <g fontSize="14">
    <path d={arrived ? 'M48 172H282 M48 236H282' : 'M48 205H282'} stroke={EDGE} />
    {[0, 1, 2, 3, 4].map(i => <path key={i} d={'M' + (48 + i * 58.5) + ' 150V272'} stroke={EDGE} strokeDasharray="2 4"/>)}
    <text x="24" y={level - 6} fill={A} fontWeight="700">A</text>
    <text x="24" y={level + 17} fill={B} fontWeight="700">B</text>
    <polyline points={line(level, peak, cos)} stroke={A} strokeWidth="2.7" fill="none"/>
    <polyline points={line(level, peak, currentB)} stroke={B} strokeWidth="2.8" strokeDasharray="6 3" fill="none"/>
    {arrived ? <>
      <text x="24" y="241" fill={SUM}>合场</text>
      <polyline points={line(236, peak, t => cos(t) + currentB(t))} stroke={SUM} strokeWidth="3" fill="none"/>
    </> : <>
      <text x="48" y="269" fill={NOTE}>0</text>
      <text x="165" y="269" fill={NOTE}>半周期</text>
      <text x="276" y="269" fill={NOTE}>T</text>
    </>}
  </g>;
});

function TimeMark({ fraction }: { fraction: number }) {
  const x = 48 + 234 * fraction;
  return <g stroke={NOTE} fill={NOTE}>
    <path d={'M' + x + ' 155v113'} strokeDasharray="4 3"/>
    <path d={'M' + (x - 4) + ' 152h8l-4 6z'}/>
  </g>;
}

type Demo = { beta: number, amplitude: number, theta: number };

function Feed({ beta, amplitude, fraction }: Omit<Demo, 'theta'> & { fraction: number }) {
  return <svg viewBox="0 0 300 282" role="img" aria-label="两根平行振子沿 y 放置，相距四分之一波长。箭头表示馈点瞬时电流，下方是一个周期内的两路电流。">
    <path d="M93 12H207 M93 7v10 M207 7v10" stroke={NOTE} fill="none"/>
    <rect x="118" y="0" width="64" height="25" fill={PAPER}/>
    <text x="150" y="17">λ / 4</text>
    {[0, 1].map(i => {
      const color = i ? B : A;
      const current = (i ? amplitude : 1) * cos(360 * fraction + (i ? beta : 0));
      const y = -current * 50;
      const side = i ? 1 : -1;
      return <g key={i} transform={'translate(' + (93 + 114 * i) + ' 73)'}>
        <path d="M0 -52V-6 M0 6V52" stroke={NOTE} strokeWidth="8" strokeLinecap="round"/>
        <path d="M-1 -52V-6 M-1 6V52" stroke={PAPER} strokeOpacity=".65" strokeWidth="2" strokeLinecap="round"/>
        <path d={'M0 -5h' + (-side * 14) + 'v68 M0 5h' + (-side * 8) + 'v58'} stroke={color} strokeWidth="2" fill="none"/>
        <circle r="5" fill={color} stroke={PAPER} strokeWidth="1.5"/>
        <g transform={'translate(' + 22 * side + ' 0)'} fill={color}>
          {Math.abs(y) > 4 ? <>
            <line y2={y} stroke={color} strokeWidth="4" strokeLinecap="round"/>
            <path transform={'translate(0 ' + y + ') scale(1 ' + Math.sign(y) + ')'} d="M0 4L-6 -6H6Z"/>
          </> : <circle r="2.5"/>}
          <text x={side * 27} y="5" fontSize="18" fontWeight="700">{i ? 'B' : 'A'}</text>
        </g>
      </g>;
    })}
    <Wave phase={beta} amplitude={amplitude} arrived={false}/>
    <TimeMark fraction={fraction}/>
  </svg>;
}

// Top view. Extend both rays to a plane normal to the probe direction.
// Keep the longer ray's extra travel highlighted, including the collinear endfire case.
function Paths({ theta }: { theta: number }) {
  const u = Math.sin(theta * DEG), v = cos(theta);
  const extra = 80 * Math.abs(u);
  const from = u < 0 ? 190 : 110;
  const to = 300 - from;
  const px = from + extra * u, py = 86 - extra * v;
  return <g>
    <path d={'M' + to + ' 86L' + px + ' ' + py} stroke={NOTE} strokeDasharray="4 3"/>
    <path d={'M' + from + ' 86L' + px + ' ' + py} stroke={SUM} strokeWidth="7" opacity=".38"/>
    {[110, 190].map((x, i) => {
      const length = 34 + (x === from ? extra : 0);
      return <g key={x}>
        <g transform={'translate(' + x + ' 86) rotate(' + theta + ')'} fill={i ? B : A}>
          <path d={'M0 0V-' + length} stroke={i ? B : A} strokeWidth="2" strokeDasharray={i ? '6 3' : undefined}/>
          <path transform={'translate(0 -' + length + ')'} d="M0 -4L-5 5H5Z"/>
        </g>
        <circle cx={x} cy="86" r="6" fill={i ? B : A} stroke={PAPER} strokeWidth="1.6"/>
        <text x={x} y="107" fill={i ? B : A} fontWeight="700">{i ? 'B' : 'A'}</text>
      </g>;
    })}
  </g>;
}

function Arrival({ beta, amplitude, theta, fraction }: Demo & { fraction: number }) {
  const { path, phase } = pairField(beta, amplitude, theta);
  const travel = theta === 0 ? '两路等长' : 'B ' + (theta > 0 ? '少' : '多') + '走 ' + Math.abs(path).toFixed(3) + ' λ';
  const formula = signed(beta) + (path < 0 ? ' − ' : ' + ') + Math.abs(round(360 * path)) + '° = ' + signed(round(phase));
  return <svg viewBox="0 0 300 282" role="img" aria-label={travel + '。到达相位差 ' + formula + '。两路场随时间叠加得到合场。'}>
    <Paths theta={theta}/>
    <text x="150" y="15" fill={NOTE}>{travel}</text>
    <g fontSize="13" fill={NOTE}>
      <text x="55" y="124">馈电 β</text>
      <text x="145" y="124">传播</text>
      <text x="241" y="124">到达 ψ</text>
    </g>
    <g fontSize="17" fontWeight="650">
      <text x="55" y="144">{signed(beta)}</text>
      <text x="100" y="144">{path < 0 ? '−' : '+'}</text>
      <text x="145" y="144">{Math.abs(round(360 * path))}°</text>
      <text x="189" y="144">=</text>
      <text x="241" y="144" fill={SUM}>{signed(round(phase))}</text>
    </g>
    <Wave phase={phase} amplitude={amplitude} arrived/>
    <TimeMark fraction={fraction}/>
  </svg>;
}

const polar = (angle: number, r: number) => ({
  x: 150 + r * Math.sin(DEG * angle), y: 164 - r * cos(angle),
});

const Plot = memo(function Plot({ beta, amplitude }: Omit<Demo, 'theta'>) {
  const points = Array.from({length: 181}, (_, i) => {
    const theta = i - 90;
    const p = polar(theta, 64 * pairField(beta, amplitude, theta).magnitude);
    return p.x.toFixed(2) + ',' + p.y.toFixed(2);
  });
  return <>
    <path d="M22 164A128 128 0 0 1 278 164H22Z M86 164A64 64 0 0 1 214 164" stroke={EDGE} fill="none"/>
    {[-60, -30, 0, 30, 60].map(angle => {
      const p = polar(angle, 128);
      const label = polar(angle, 150);
      return <g key={angle}>
        <line x1="150" y1="164" x2={p.x} y2={p.y} stroke={EDGE} strokeDasharray="3 3"/>
        <text x={label.x} y={label.y + 5} fontSize="13" fill={NOTE}>{signed(angle)}</text>
      </g>;
    })}
    <polygon points={points.join(' ')} fill={SUM} fillOpacity=".12"/>
    <polyline points={points.join(' ')} stroke={SUM} strokeWidth="3" fill="none"/>
  </>;
});

const Pattern = memo(function Pattern({ beta, amplitude, theta, setTheta }: Demo & { setTheta: (theta: number) => void }) {
  const field = (angle: number) => pairField(beta, amplitude, angle).magnitude;
  const tip = polar(theta, 128), dot = polar(theta, 64 * field(theta));
  function move(e: PointerEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const transform = svg.getScreenCTM();
    if (!transform) return;
    const point = svg.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;
    const { x, y } = point.matrixTransform(transform.inverse());
    if (Math.hypot(x - 150, y - 164) < 8) return;
    setTheta(Math.round(Math.atan2(x - 150, Math.max(0, 164 - y)) / DEG));
  }
  return <svg viewBox="0 0 300 282" role="img" aria-label={'远场场幅，左端 ' + fieldLabel(field(-90)) + '，右端 ' + fieldLabel(field(90)) + '，探针 ' + fieldLabel(field(theta))}
    className="pb-polar"
    onPointerDown={event => {
      if (event.button || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    }}
    onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event); }}>
    <Plot amplitude={amplitude} beta={beta}/>
    <line x1="150" y1="164" x2={tip.x} y2={tip.y} stroke={NOTE} strokeWidth="1.7" strokeDasharray="5 3"/>
    <circle cx={tip.x} cy={tip.y} r="9" stroke={B} strokeWidth="2.5" fill={PAPER}/>
    <circle cx={dot.x} cy={dot.y} r="5" fill={SUM} stroke={PAPER} strokeWidth="1.5"/>
    {[-90, theta, 90].map((t, i) => <g key={i} transform={'translate(' + (45 + i * 105) + ' 203)'}>
      <text fill={i === 1 ? B : NOTE} fontSize="14">{['左 −90°', '探针 ' + signed(theta), '右 +90°'][i]}</text>
      <text y="29" fontSize="24" fontWeight="650" fill={i === 1 ? SUM : undefined}>{fieldLabel(field(t))}</text>
    </g>)}
    <text x="150" y="268" fontSize="14" fill={NOTE}>内圈 1，外圈 2。拖圆环移探针</text>
  </svg>;
});

function Stream({ demo, active, reset }: { demo: Demo, active: number, reset: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);
  const [fraction, setFraction] = useState(.18);
  useEffect(() => { setPlay(false); setFraction(.18); }, [reset]);
  useEffect(() => {
    const element = ref.current;
    const host = element?.ownerDocument.defaultView;
    if (!element || !host || !play) return;
    let last = 0, raf = 0;
    const advance = (stamp: number) => {
      if (last && stamp - last < 1000 / 30) {
        raf = host.requestAnimationFrame(advance);
        return;
      }
      const dt = last ? Math.min(stamp - last, 100) : 0;
      last = stamp;
      setFraction(t => (t + dt / 4000) % 1);
      raf = host.requestAnimationFrame(advance);
    };
    const observer = new host.IntersectionObserver(([entry]) => {
      host.cancelAnimationFrame(raf);
      last = 0;
      if (entry.isIntersecting) raf = host.requestAnimationFrame(advance);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      host.cancelAnimationFrame(raf);
    };
  }, [play]);
  return <div className="pb-stream" data-active={active < 2} ref={ref}>
    <div className="pb-pane" data-active={active === 0}>
      <div className="pb-heading">馈点电流 · 正视
        <button type="button" onClick={() => setPlay(!play)} aria-pressed={play}>
          {play ? <Pause size={14}/> : <Play size={14}/>}{play ? '暂停' : '慢放'}
        </button>
      </div>
      <Feed {...demo} fraction={fraction}/>
    </div>
    <div className="pb-pane" data-active={active === 1}>
      <div className="pb-heading">到达探针 · 俯视
        <button className="pb-small" type="button" onClick={() => setPlay(!play)} aria-pressed={play}>
          {play ? <Pause size={14}/> : <Play size={14}/>}{play ? '暂停' : '慢放'}
        </button>
      </div>
      <Arrival {...demo} fraction={fraction}/>
    </div>
  </div>;
}

function insight({ beta, amplitude, theta }: Demo) {
  const { phase, magnitude } = pairField(beta, amplitude, theta);
  if (amplitude === 0) return '关掉 B，只剩 A。沿这一圈移动探针，场幅始终为 1。';
  if (magnitude === 0) return 'A 的波峰遇到 B 的波谷，合场始终为零。只把 B 的幅度改成 0.80，合场还能是一条平线吗？';
  if (Math.abs(phase) === 180) return '到达时仍差半周，B 的波谷却不够深。剩下 1 − ' + amplitude.toFixed(2) + ' = ' + fieldLabel(magnitude) + '。恢复等幅试试。';
  if (Math.abs(beta) === 90) {
    const side = beta > 0 ? '右' : '左';
    return (Math.abs(phase) < 1e-9 ? '这边两路同时到峰。' : '') + '把探针拖到' + side + '端，两路就会反相。' + (amplitude === 1 ? '把 B 的幅度调到 0.80 再看零点。' : '要完全抵消，还缺什么条件？');
  }
  if (beta === 0) return '两根杆同时起振。探针移到 0° 时两路等长，波峰也同时到。再试试给 B 加一点相位。';
  return '传播最多补偿 90°。' + (Math.abs(beta) > 90 ? '这时两路在哪个方向都不能同相。' : '移动探针，找出恰好抵消馈电相位差的方向。');
}

const initial: Demo = { beta: -90, amplitude: 1, theta: -90 };

export function PairBridge({ onTransfer }: { onTransfer: (settings: Record<string, unknown>) => void }) {
  const [demo, setDemo] = useState(initial);
  const [active, setActive] = useState(2);
  const [reset, setReset] = useState(0);
  const { beta, amplitude, theta } = demo;
  const settings = pairTankSettings(beta, amplitude, theta);
  const update = (patch: Partial<Demo>) => setDemo(current => ({ ...current, ...patch }));
  const slider = (key: keyof Demo, label: string, max: number, value: string) =>
    <label><span>{label}<output>{value}</output></span>
      <input type="range" aria-label={label} min={key === 'amplitude' ? 0 : -max}
        max={max} step={key === 'amplitude' ? .01 : 1} value={demo[key]} aria-valuetext={value}
        onChange={event => update({ [key]: Number(event.target.value) })}/>
    </label>;
  return <figure className="pair-bridge" data-no-math="true">
    <figcaption>振子不动，零点能左右换边吗？</figcaption>
    <div className="pb-intro">把八木天线的寄生杆换成第二根相同的有源振子。先只点“B 超前 90°”，看左右场幅怎样变。</div>
    <div className="pb-actions">
      <div role="group" aria-label="只改 B 的馈电相位">
        {[-90, 0, 90].map((v, i) => <button type="button" key={v} aria-pressed={beta === v} onClick={() => update({beta: v})}>
          {['B 滞后 90°', '同相', 'B 超前 90°'][i]}
        </button>)}
      </div>
      <div role="group" aria-label="只改 B 的幅度">
        <button type="button" aria-pressed={amplitude === .8} onClick={() => update({amplitude: .8})}>B 幅度 0.80</button>
        <button type="button" aria-pressed={amplitude === 1} onClick={() => update({amplitude: 1})}>恢复等幅</button>
      </div>
      <button type="button" className="pb-reset" onClick={() => { setDemo(initial); setActive(2); setReset(n => n + 1); }}>
        <RotateCcw size={14}/>复位
      </button>
    </div>
    <div className="pb-small pb-tabs" role="group" aria-label="切换观察视图">
      {['馈电电流', '传播叠加', '方向图'].map((name, i) => <button key={name} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>{name}</button>)}
    </div>
    <div className="pb-panels">
      <Stream active={active} demo={demo} reset={reset}/>
      <div className="pb-pane" data-active={active === 2}>
        <div className="pb-heading">远场场幅 · 俯视</div>
        <Pattern {...demo} setTheta={theta => update({ theta })}/>
      </div>
    </div>
    <div className="pb-controls">
      {slider('beta', 'B 相对 A 的相位 β', 180, signed(beta))}
      {slider('amplitude', '幅度比 B / A', 1, amplitude.toFixed(2))}
      {slider('theta', '探针方向 θ', 90, signed(theta))}
    </div>
    <div className="pb-insight" role="status">{insight(demo)}</div>
    <div className="pb-note">分别控制两杆电流，忽略互耦。两杆沿 y，俯视 xz 面，从 +z 向右量正角。波形扣除 A 的传播延时，场幅以 A 单独辐射为 1。</div>
    <div className="pb-transfer">
      <span>{settings ? '把探针场幅除以 2，S1 的 |AF| / N 应读到 ' + fieldLabel(pairField(beta, amplitude, theta).magnitude / settings.N, 3) + '。' : '水槽只用等幅波源，请先恢复等幅。'}</span>
      <button type="button" disabled={!settings} onClick={() => settings && onTransfer(settings)}>带入 S1 波纹水槽<ArrowDown size={15}/></button>
    </div>
  </figure>;
}
