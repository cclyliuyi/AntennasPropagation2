import {
  useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode,
} from 'react';
import {
  drawTarget, LAST_STEP, synthesize, TARGET_INTERVALS, targetPreset, trackingRun,
  ZENITH_CASES, zenithPattern, type Disturbance, type PencilPoint, type TargetPreset,
  type ZenithChange,
} from './modelsC.ts';
import { FeedbackSetup, SynthesisSetup } from './SetupC.tsx';

import { ZenithSetup } from './ZenithSetup.tsx';

type LabProps = { onExplore: () => void; prediction?: ReactNode };
const ink = 'var(--c-ink2)';
const accent = 'var(--iq-accent)';
const alt = 'var(--iq-alt)';
const rule = 'var(--iq-rule)';

function LabStyle() {
  return <style>{`
    .inq-c svg.iq-chart { display:block; color:var(--c-ink2); font:12px var(--f-ui); }
    .inq-c .inq-c-labels { display:flex; align-items:center; gap:5px 18px; flex-wrap:wrap; font-size:12px; color:var(--c-ink2); }
    .inq-c .inq-c-labels > span { display:inline-flex; align-items:center; gap:6px; }
    .inq-c .inq-c-labels i { display:inline-block; width:21px; border-top:2px solid; }
    .inq-c .inq-c-cols { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr)); gap:8px 18px; }
    .inq-c .inq-c-pair { display:flex; justify-content:center; gap:14px; }
    .inq-c .inq-c-polar { min-width:0; flex:1; max-width:356px; text-align:center; font-size:13px; font-variant-numeric:tabular-nums; }
    .inq-c .inq-c-polar b { font-size:16px; }
    .inq-c .inq-c-polar .inq-c-labels { justify-content:space-between; gap:2px; }
    .inq-c .inq-c-polar .iq-chart { margin:4px 0; }
    .inq-c .inq-c-fold { border-top:1px solid var(--iq-rule); padding-top:8px; font-size:13px; }
    .inq-c .inq-c-fold summary { color:var(--c-ink2); cursor:pointer; list-style:revert; }
    .inq-c .inq-c-vector { display:grid; grid-template-columns:repeat(auto-fit,minmax(116px,1fr)); gap:6px; margin-top:8px; }
    .inq-c .inq-c-vector span { display:grid; grid-template-columns:28px 1fr; align-items:center; font:12px var(--f-mono); color:var(--c-ink); }
    .inq-c .inq-c-vector small { color:var(--c-ink2); font-size:12px; }
    @media (prefers-reduced-motion: no-preference) {
      @keyframes inq-c-draw { from { stroke-dashoffset:1 } to { stroke-dashoffset:0 } }
      .inq-c .inq-c-trace { stroke-dasharray:1; animation:inq-c-draw .48s ease-out; }
    }
  `}</style>;
}

// Keep text in screen pixels, including inside the chapter 5 iframe.
function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(540);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(210, el.clientWidth));
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function polyline<T>(items: T[], x: (item: T) => number, y: (item: T) => number) {
  return items.map(p => x(p).toFixed(2) + ',' + y(p).toFixed(2)).join(' ');
}

const tests: [ZenithChange, string][] = [
  ['initial', '原始状态'], ['current', '电流均增 25%'], ['phase', '只调为同相'],
  ['plate', '只把板距设为 λ/4'], ['both', '同相且板距 λ/4'],
];
const angles = Array.from({ length: 181 }, (_, i) => (i - 90) * Math.PI / 180);
const px = (a: number, r: number) => 160 + 150 * r * Math.sin(a);
const py = (a: number, r: number) => 158 - 150 * r * Math.cos(a);
function polarPath(field: (angle: number) => number) {
  return 'M' + polyline(angles, a => px(a, field(a)), a => py(a, field(a))) + 'Z';
}

function useZenithProgress(change: ZenithChange) {
  const [fraction, setFraction] = useState(1);
  useLayoutEffect(() => {
    if (change === 'initial' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFraction(1);
      return;
    }
    const start = performance.now();
    let frame: number;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 600));
      setFraction(t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick(start);
    return () => cancelAnimationFrame(frame);
  }, [change]);
  return fraction;
}

function ZenithPair({ third, change, fraction }: { third: boolean; change: ZenithChange; fraction:number }) {
  return <div className="inq-c-pair">
    {(third ? [ZENITH_CASES[2]] : ZENITH_CASES.slice(0, 2)).map((setup, i) => {
      const initial = zenithPattern(setup, 'initial');
      const now = zenithPattern(setup, change, fraction);
      const color = i === 0 ? accent : alt;
      return <div key={setup.name} className="inq-c-polar">
        <div><b style={{ color }}>{setup.name}</b>　天顶 <b>{now.zenith.toFixed(2)}</b></div>
        <svg className="iq-chart" viewBox="0 0 320 165" role="img"
          aria-label={setup.name + '组 H 面远场，正上方为天顶'}>
          <g fill="none" stroke={rule}>
            {[0.25, 0.5, 0.75, 1].map(s => <path key={s}
              d={`M${160 - 150 * s},158 a${150 * s},${150 * s} 0 0,1 ${300 * s},0`} />)}
            {[-3,-2,-1,0,1,2,3].map(n => <line key={n} x1="160" y1="158"
              x2={px(n * Math.PI / 6, 1)} y2={py(n * Math.PI / 6, 1)} />)}
          </g>
          <path d={polarPath(now.amplitude)} fill={color} fillOpacity=".15"
            stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {change !== 'initial' && <path d={polarPath(initial.amplitude)} fill="none"
            stroke={ink} strokeWidth="1.2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          <path d="M160 5V158" stroke={ink} strokeDasharray="3 4" opacity=".6"/>
          <circle cx="160" cy={py(0, now.zenith)} r="5.5" fill={color} stroke="var(--iq-paper)" />
        </svg>
        <div className="inq-c-labels"><span>−90°</span><span>0°</span><span>90°</span></div>
      </div>;
    })}
  </div>;
}

export function ZenithLab({ onExplore, prediction }: LabProps) {
  const [third, setThird] = useState(false);
  const [change, setChange] = useState<ZenithChange>('initial');
  const [group, choose] = useState<number|null>(null);
  const progress = useZenithProgress(change);
  const [trials, setTrials] = useState<ZenithChange[][]>([[], []]);
  const history = trials[Number(third)];
  const cases = third ? [ZENITH_CASES[2]] : ZENITH_CASES.slice(0, 2);
  return <>
    <ZenithSetup third={third} change={change} progress={progress} group={group} choose={choose}/>
    {prediction}
    <div className="iq-lab inq-c">
    <LabStyle />
    <div className="iq-controls" role="group" aria-label="选择天线调整方式">
      {tests.map(([action, label]) => <button type="button" className="iq-choice" key={action}
        aria-pressed={action === change} onClick={() => {
          if (action === change) return;
          setChange(action);
          if (action!=='initial') {
            // Show the group in which the chosen adjustment makes a difference.
            choose(third?2:action==='phase'?0:action==='plate'?1:group??0);
          }
          if (action !== 'initial') setTrials(prev => prev.map((items,i) => i === Number(third)
            ? [action, ...items.filter(a => a !== action)] : items));
          onExplore();
        }}>{label}</button>)}
    </div>
    <ZenithPair third={third} change={change} fraction={progress}/>
    <div className="inq-c-labels">
      <span>每次从原始状态出发</span>
      {change !== 'initial' && <span><i style={{ borderTopStyle: 'dashed' }} />原始方向图</span>}
    </div>
    <div className="iq-hint">两阵元等幅。图示 H 面远场，场幅以初始电流下自由空间单元天顶场幅的 4 倍为单位。</div>
    {history.length > 0 && <div className="iq-hint" aria-live="polite">
      {history.map(action => <div key={action}>
        {tests.find(([a]) => a === action)?.[1]}　{cases.map(c => c.name + ' ' + zenithPattern(c, action).zenith.toFixed(2)).join('　')}
      </div>)}
    </div>}
    <div className="iq-controls">
      <button type="button" className="iq-choice" onClick={() => {
        setThird(!third); setChange('initial'); choose(null); onExplore();
      }}>{third ? '回到甲、乙两组' : '换丙组试试'}</button>
    </div>
  </div></>;
}

const presets: [TargetPreset, string][] = [['narrow','窄波束'], ['pair','双波束'], ['flat','平顶波束']];
const unit = (v: number) => Math.min(1, Math.max(0, v));

export function SynthesisLab({ onExplore, prediction }: LabProps) {
  const [preset, setPreset] = useState<TargetPreset | 'custom'>('narrow');
  const [target, setTarget] = useState(() => targetPreset('narrow'));
  const [count, setCount] = useState<5 | 11 | 21>(5);
  const [index, setIndex] = useState(TARGET_INTERVALS / 2);
  const previous = useRef<PencilPoint | null>(null);
  const { width, ref } = useChartWidth();
  const { curve, weights, rms } = useMemo(() => synthesize(target, count), [target, count]);
  const peak = Math.max(...curve.map(p => p.amplitude));
  const peakWeight = Math.max(1e-12, ...weights.map(w => Math.hypot(w.re, w.im)));
  const cell = Math.min(34, width / count);
  const radius = cell * 0.39;
  const top = Math.max(1.16, peak + 0.1);
  const plotHeight = width < 480 ? 148 : 180;
  const x = (u: number) => 31 + (u + 1) * (width - 47) / 2;
  const y = (amp: number) => 6 + plotHeight * (1 - amp / top);
  const height = y(0) + 28;
  const selected = target[index % TARGET_INTERVALS];
  const edit = (point: PencilPoint, from?: PencilPoint) => {
    setPreset('custom');
    setIndex(point.index);
    setTarget(old => drawTarget(old, point, from));
    onExplore();
  };
  const draw = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const atX = (event.clientX - bounds.left) * width / bounds.width;
    const atY = (event.clientY - bounds.top) * height / bounds.height;
    const point = {
      index: Math.round(TARGET_INTERVALS * unit((atX - x(-1)) / (x(1) - x(-1)))),
      value: Math.round(100 * unit((y(0) - atY) / (y(0) - y(1)))) / 100,
    };
    edit(point, previous.current ?? point);
    previous.current = point;
  };

  return <>
    <SynthesisSetup width={width} u={index * 2 / TARGET_INTERVALS - 1} weights={weights} curve={curve} />
    {prediction}
    <div className="iq-lab inq-c">
    <LabStyle />
    <div className="iq-controls" role="group" aria-label="目标场">
      {presets.map(([id, title]) => <button type="button" key={id} className="iq-choice"
        aria-pressed={preset === id} onClick={() => {
          if (id === preset) return;
          setPreset(id); setTarget(targetPreset(id)); setIndex(TARGET_INTERVALS / 2); onExplore();
        }}>{title}</button>)}
    </div>
    <div className="inq-c-labels">
      <span><i style={{ color:alt, borderTopStyle:'dashed' }} />目标场幅</span>
      <span><i style={{ color:accent }} />合成场幅</span>
      <span>拖动画出目标，横轴 u = sin θ</span>
    </div>
    <div ref={ref} style={{ minWidth:0 }}>
      <svg className="iq-chart" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label="目标与合成场幅。可在图上拖动，或展开下方的逐点编辑。"
        style={{ cursor:'crosshair', touchAction:'none' }}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          previous.current = null;
          draw(e);
        }}
        onPointerMove={e => { if (e.isPrimary && previous.current && e.currentTarget.hasPointerCapture(e.pointerId)) draw(e); }}
        onLostPointerCapture={() => { previous.current = null; }}>
        {[0, 0.5, 1].map(v => <g key={v}>
          <line x1={x(-1)} x2={x(1)} y1={y(v)} y2={y(v)} stroke={rule} />
          <text fill={ink} x={x(-1)-7} y={y(v)+4} textAnchor="end">{v}</text>
        </g>)}
        {[-1,-0.5,0,0.5,1].map(u => <g key={u}>
          <line x1={x(u)} x2={x(u)} y1={y(0)} y2={y(1)} stroke={rule} />
          <text fill={ink} x={x(u)} y={y(0)+19} textAnchor="middle">{u}</text>
        </g>)}
        <polygon points={polyline(curve, p => x(p.u), p => y(p.amplitude)) + ` ${x(1)},${y(0)} ${x(-1)},${y(0)}`}
          fill={accent} fillOpacity=".1" />
        <polyline key={preset + count} className={preset === 'custom' ? undefined : 'inq-c-trace'} pathLength={1}
          points={polyline(curve, p => x(p.u), p => y(p.amplitude))}
          fill="none" stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
        <polyline points={polyline(curve, p => x(p.u), p => y(p.requested))}
          fill="none" stroke={alt} strokeDasharray="6 4" strokeWidth="2.1" strokeLinejoin="round" />
        {target.map((v,i) => <circle key={i} cx={x(2*i/TARGET_INTERVALS-1)} cy={y(v)}
          fill={alt} r={i === index ? 4 : 1.65} />)}
        <circle cx={x(1)} cy={y(target[0])} fill={alt} r={index === TARGET_INTERVALS ? 4 : 1.65} />
      </svg>
    </div>
    <div className="iq-controls" role="group" aria-label="半波间距直线阵的阵元数">
      {([5,11,21] as const).map(n => <button type="button" key={n} className="iq-choice"
        aria-pressed={count === n} onClick={() => { if (count !== n) { setCount(n); onExplore(); } }}>{n} 元</button>)}
      <span className="iq-hint">阵元间距 λ/2</span>
    </div>
    <div className="iq-reading" aria-live="polite">
      <span>合成峰值 <b>{peak.toFixed(3)}</b></span>
      <span>复场均方根误差 <b>{rms.toFixed(3)}</b></span>
    </div>
    <div className="iq-hint">设目标相位为零。在 u 轴等距取样，反算各阵元的复权，再用同一标尺比较场幅。</div>
    <div>
      <div className="inq-c-labels">反算馈电相量 · 线长表示相对幅度，向右为 0°</div>
      <svg className="iq-chart" viewBox={`0 0 ${width} ${cell + 4}`} role="img" aria-label={count + ' 个阵元的馈电相量'}>
        {weights.map(({ re, im }, i) => {
          const dx = radius * re / peakWeight;
          const dy = -radius * im / peakWeight;
          return <g key={i} transform={`translate(${width/2 + cell * (i-(count-1)/2)},${cell/2+2})`}>
            <circle r={radius} fill="none" stroke={rule}/>
            <path d={`M0 0H${radius}`} stroke={rule} />
            <path d={`M0 0L${dx},${dy}`} stroke={accent} strokeWidth="2"/>
            <circle r={Math.min(2.4, radius/4)} cx={dx} cy={dy} fill={accent} />
          </g>;
        })}
      </svg>
    </div>
    <details className="inq-c-fold">
      <summary>查看 {count} 个权重的幅度和相位</summary>
      <div className="inq-c-vector">
        {weights.map(({ re, im }, i) => {
          const amplitude = Math.hypot(re, im);
          const angle = Math.round(Math.atan2(im, re) * 180 / Math.PI);
          return <span key={i}>
            <small>{i - (count - 1) / 2}</small>
            {amplitude < 1e-9 ? '0' : amplitude.toFixed(3) + '∠' + (angle === -180 ? 180 : angle) + '°'}
          </span>;
        })}
      </div>
    </details>
    <details className="inq-c-fold">
      <summary>逐点编辑目标场幅</summary>
      <div className="inq-c-cols">
        <label className="iq-slider"><span>方向 u　{(index * 2 / TARGET_INTERVALS - 1).toFixed(2)}</span>
          <input type="range" min="0" max={TARGET_INTERVALS} value={index}
            onChange={e => setIndex(e.target.valueAsNumber)} />
        </label>
        <label className="iq-slider"><span>目标场幅　{selected.toFixed(2)}</span>
          <input type="range" min="0" max="1" step=".01" value={selected}
            onChange={e => edit({ index, value:e.target.valueAsNumber })} />
        </label>
      </div>
      <div className="iq-hint">半波间距使 u = −1 与 +1 的响应相同，两个端点同步编辑。</div>
    </details>
    </div>
  </>;
}

export function FeedbackLab({ onExplore, prediction }: LabProps) {
  const [mode, setMode] = useState<Disturbance>('step');
  const [gain, setGain] = useState(0.7);
  const [delay, setDelay] = useState(0);
  const [step, setStep] = useState(LAST_STEP);
  const [playing, setPlaying] = useState(false);
  const { width, ref } = useChartWidth();
  const series = useMemo(() => trackingRun(mode, gain, delay), [mode, gain, delay]);
  const current = series[step];
  const prior = series[step - delay];
  const height = width < 480 ? 190 : 222;
  const x = (k: number) => 35 + k * (width - 51) / LAST_STEP;
  const y = (deg: number) => 10 + (height - 37) * (35 - deg) / 70;
  const meanPower = (key: 'fixed' | 'tracked') => {
    const run = series.slice(4);
    return (100 * run.reduce((total,s) => total + s[key], 0) / run.length).toFixed(1) + '%';
  };
  useEffect(() => {
    if (!playing) return;
    if (step === LAST_STEP) { setPlaying(false); return; }
    const timeout = window.setTimeout(() => setStep(step + 1), 235);
    return () => window.clearTimeout(timeout);
  }, [playing, step]);

  return <>
    <FeedbackSetup width={width} sample={current} />
    {prediction}
    <div className="iq-lab inq-c">
    <LabStyle />
    <div className="iq-controls" role="group" aria-label="选择来波变化方式">
      {(['step','turns'] as const).map(k => <button type="button" key={k} className="iq-choice"
        aria-pressed={k === mode} onClick={() => { if (mode !== k) { setMode(k); onExplore(); } }}>
        {k === 'step' ? '一次突变' : '反复转向'}
      </button>)}
      <span className="iq-hint">8 元等幅直线阵 · 间距 λ/2</span>
    </div>
    <div className="inq-c-labels">
      <span><i style={{ color:alt, borderTopStyle:'dashed' }} />来波方向</span>
      <span><i style={{ color:accent }} />闭环指向</span>
      <span><i style={{ color:ink, borderTopStyle:'dotted' }} />开环固定 0°</span>
    </div>
    <div ref={ref} style={{ minWidth:0 }}>
      <svg className="iq-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="第 0 至 48 拍来波角度与开、闭环波束指向">
        {[-35,-15,0,15,35].map(angle => <g key={angle}>
          <line x1={x(0)} x2={x(LAST_STEP)} y1={y(angle)} y2={y(angle)} stroke={rule} />
          <text x={x(0)-7} y={y(angle)+4} textAnchor="end" fill={ink}>{angle}°</text>
        </g>)}
        {[0,12,24,36,48].map(t => <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y(35)} y2={y(-35)} stroke={rule} />
          <text x={x(t)} y={height-7} fill={ink} textAnchor="middle">{t}</text>
        </g>)}
        <line x1={x(0)} x2={x(LAST_STEP)} y1={y(0)} y2={y(0)} stroke={ink} strokeWidth="1.8" strokeDasharray="2 3" />
        <polyline points={polyline(series, s => x(s.step), s => y(s.beam))} fill="none" stroke={accent} strokeWidth="2.6" strokeLinejoin="round" />
        <path d={`M${x(0)},${y(0)}` + series.map(s => `H${x(s.step)}V${y(s.arrival)}`).join('')}
          fill="none" stroke={alt} strokeWidth="2" strokeDasharray="5 5" />
        <rect x={x(step)} width={x(LAST_STEP)-x(step)} y={y(35)-3} height={y(-35)-y(35)+6} fill="var(--iq-paper)" opacity=".65" />
        {delay > 0 && prior && <g>
          <rect x={x(prior.step)} width={x(step)-x(prior.step)} y={y(35)} height={y(-35)-y(35)} fill={alt} opacity=".08" />
          <path d={`M${x(prior.step)},${y(prior.beam)}V${y(prior.arrival)}`} stroke={alt} strokeWidth="2" />
        </g>}
        <line x1={x(step)} x2={x(step)} y1={y(35)} y2={y(-35)} stroke={ink} strokeDasharray="3 3" />
        <circle cx={x(step)} cy={y(current.arrival)} r="6" stroke={alt} strokeWidth="2" fill="var(--iq-paper)" />
        <circle cx={x(step)} cy={y(current.beam)} r="3.6" fill={accent} />
      </svg>
    </div>
    <div className="iq-controls">
      <button type="button" className="iq-choice" onClick={() => {
        if (step === LAST_STEP) setStep(0);
        setPlaying(!playing); onExplore();
      }}>{playing ? '暂停' : step === LAST_STEP ? '逐拍回放' : '继续播放'}</button>
      <label className="iq-slider" style={{ flex:'1 1 132px' }}>
        <span>第 {step} 拍</span>
        <input type="range" min="0" max={LAST_STEP} value={step}
          onChange={e => { setPlaying(false); setStep(e.target.valueAsNumber); onExplore(); }} />
      </label>
    </div>
    <div className="iq-reading">
      <span>来波 {current.arrival}°</span>
      <span>指向 {current.beam.toFixed(1)}°</span>
      <span>{prior ? `用第 ${prior.step} 拍偏差 ${prior.error.toFixed(1)}°` : '等待首个反馈'}</span>
      {prior && <span>拟修正 {current.correction.toFixed(1)}°</span>}
    </div>
    <div className="inq-c-cols">
      <label className="iq-slider"><span>纠偏增益　{gain.toFixed(1)}</span>
        <input type="range" min="0" max="1.5" step=".1" value={gain}
          onChange={e => { setGain(e.target.valueAsNumber); onExplore(); }} />
      </label>
      <label className="iq-slider"><span>反馈时延　{delay} 拍</span>
        <input type="range" min="0" max="4" step="1" value={delay}
          onChange={e => { setDelay(e.target.valueAsNumber); onExplore(); }} />
      </label>
    </div>
    <div className="iq-reading" aria-live="polite">
      <span>第 4–48 拍平均接收功率</span>
      <span>开环 <b>{meanPower('fixed')}</b></span>
      <span>闭环 <b>{meanPower('tracked')}</b></span>
    </div>
    <div className="iq-hint">以每拍完全对准时的功率为 100%。假定可准确测得带方向的角度偏差，本拍收到的反馈用于下一拍，指向限于 ±35°。</div>
    </div>
  </>;
}
