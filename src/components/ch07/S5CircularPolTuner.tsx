import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  type CpFeedScheme, type CpSense, type CpPointResult,
  cpAxialRatio, cpArBandwidth, cpGeometryFromSplit, cpSweep,
} from '../../kernel/patch/cp.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import './S5CircularPolTuner.css';

export interface S5State {
  Q: number;
  splitPct: number;
  imbalanceDb: number;
  sense: CpSense;
  feedScheme: CpFeedScheme;
  fCursorNorm: number;
  geomStyle: 'corner' | 'near-square';
}

interface S5CircularPolTunerProps {
  state: S5State;
  onChange: (next: S5State) => void;
  onGateG3Pass?: () => void;
  g3Passed?: boolean;
}

const reset: S5State = {
  Q: 40, splitPct: 0, imbalanceDb: 0, sense: 'RHCP', feedScheme: 'single', fCursorNorm: 1, geomStyle: 'corner',
};
const colorA = 'var(--p7-blue, #166590)';
const colorB = 'var(--p7-orange, #b2461b)';
const arLabel = (db: number) => db >= 60 ? '≥60 dB' : db.toFixed(2) + ' dB';
const phase = (deg: number) => (deg >= .05 ? '+' : '') + deg.toFixed(1) + '°';
const splitLimit = (q: number) => Number((300 / q).toFixed(2));

function Control({ name, text, val, min, max, step, change }: {
  name: string; text: string; val: number; min: number; max: number; step: number;
  change: (v: number) => void;
}) {
  return <label className="cpt-slider">
    <span>{name}<output>{text}</output></span>
    <input type="range" min={min} max={max} step={step} value={val} aria-label={name} aria-valuetext={text}
      onChange={e => change(e.currentTarget.valueAsNumber)}/>
  </label>;
}

function Patch({ state, setSplit }: { state: S5State; setSplit: (splitPct: number) => void }) {
  const dual = state.feedScheme === 'dual-hybrid';
  const corner = !dual && state.geomStyle === 'corner';
  const right = state.sense === 'RHCP';
  const split = dual ? 0 : state.splitPct / 100;
  const geom = cpGeometryFromSplit(split, state.Q);
  // Two equal triangular cuts remove c² altogether. Draw c/L = √(ΔS/S) without magnification.
  const edge = 144;
  const c = Math.sqrt(split / 2) * edge;
  const w = edge * (corner || !right ? 1 : geom.aspectRatio);
  const h = edge * (corner || right ? 1 : geom.aspectRatio);
  const x = 130 - w / 2, y = 108 - h / 2;
  const grab = useRef<{ x: number; y: number; cut: number; dx: number; dy: number } | null>(null);
  function drag(event: PointerEvent<SVGCircleElement>) {
    const grip = grab.current;
    const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!grip || !matrix || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const delta = ((event.clientX - grip.x) * grip.dx + (event.clientY - grip.y) * grip.dy) / matrix.a;
    const next = Math.max(0, grip.cut + delta);
    setSplit(Math.min(splitLimit(state.Q), Number((200 * (next / edge) ** 2).toFixed(2))));
  }
  return <div className="cpt-patch">
    <svg viewBox="0 0 260 215" role="img" aria-label={dual ? '方形贴片，两个馈点相差九十度' :
      corner ? '橙色圆点位于一对角，拖向中心加大切角。也可使用下方的分裂量滑块。' : '微调两条边的长宽比，分开两个谐振频率'}>
      <rect x={14} y={4} width={232} height={208} rx={8} fill="#f2f1e8" stroke="#dfddcc"/>
      {corner && <rect x={x} y={y} width={w} height={h} fill="#f59e69" stroke={colorB} strokeDasharray="3 3"/>}
      <g transform={right ? undefined : 'translate(260 0) scale(-1 1)'}>
        {corner ? <polygon points={`${x+c},${y} ${x+w},${y} ${x+w},${y+h-c} ${x+w-c},${y+h} ${x},${y+h} ${x},${y+c}`}
          fill="#f3d198" stroke="#946934" strokeWidth={1.6}/>
          : <rect x={x} y={y} width={w} height={h} fill="#f3d198" stroke="#946934" strokeWidth={1.6}/>}
      </g>
      <g transform={corner ? 'rotate(-45 130 108)' : undefined} strokeWidth={2}>
        <path d="M70,108H190" stroke={colorA}/>
        <path d="M130,48V168" stroke={colorB} strokeDasharray="6 3"/>
      </g>
      <text x={corner ? 168 : 175} y={corner ? 95 : 99} fill={colorA}>A</text>
      <text x={corner ? 78 : 138} y={corner ? 95 : 64} fill={colorB}>B</text>
      {dual ? <>
        <circle cx={130} cy={153} r={6} fill={colorB} stroke="white" strokeWidth="2"/>
        <circle cx={175} cy={108} r={6} fill={colorA} stroke="white" strokeWidth="2"/>
        <text x={145} y={158}>{right ? '+90°' : '−90°'}</text>
      </> : <circle cx={corner ? 130 : 169} cy={147} r={6} fill="#374956" stroke="white" strokeWidth="2"/>}
      {corner && [-1,1].map(sign => {
        const dx = sign * (right ? 1 : -1);
        const cx = 130 - dx * ((edge - c) / 2 + 12);
        const cy = 108 - sign * ((edge - c) / 2 + 12);
        return <g key={sign}>
          <path d={`M${cx},${cy}l${12 * dx},${12 * sign}`} stroke={colorB} strokeWidth="2"/>
          <circle cx={cx} cy={cy} r={7} fill="#fff" stroke="var(--p7-orange, #b2461b)" strokeWidth="3"/>
          <circle className="cpt-grip" cx={cx} cy={cy} r={20} fill="transparent"
            style={{ cursor: right ? 'nwse-resize' : 'nesw-resize' }}
            onPointerDown={e => {
              grab.current = { x: e.clientX, y: e.clientY, cut: c, dx, dy: sign };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={drag} onLostPointerCapture={() => { grab.current = null; }}/>
        </g>;
      })}
    </svg>
    <div className="cpt-line">{dual ? '理想电桥 · 双馈点' : corner ?
      <><span>切角边长 c/L ≈ {(100 * c / edge).toFixed(1)}%</span><b>ΔS/S ≈ {geom.cornerAreaPct.toFixed(2)}%</b></>
      : <><span>长边 / 短边</span><b>≈ {geom.aspectRatio.toFixed(4)}</b></>}</div>
  </div>;
}

// Keep the animation local so stepping time never regenerates the sweep or searches bandwidth edges.
function Trace({ point }: { point: CpPointResult }) {
  const rootRef = useRef<SVGSVGElement>(null);
  const visible = useElementVisible(rootRef);
  const reduced = usePrefersReducedMotion();
  const [playing, toggle] = useState(!reduced);
  const [wt, setWt] = useState(0);
  useEffect(() => { if (reduced) toggle(false); }, [reduced]);
  useEffect(() => {
    if (!playing || !visible) return;
    let raf = 0, last = performance.now();
    function tick(now: number) {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      setWt(t => (t + dt * 2.8) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, visible]);

  const rad = point.phaseDiffDeg * Math.PI / 180;
  const norm = Math.max(point.ampA, point.ampB);
  const a = point.ampA / norm * 70;
  const b = point.ampB / norm * 70;
  const path = useMemo(() => Array.from({ length: 97 }, (_, i) => {
    const t = i / 96 * Math.PI * 2;
    return `${130 + a * Math.cos(t)},${108 - b * Math.cos(t + rad)}`;
  }).join(' '), [a, b, rad]);
  const x = 130 + a * Math.cos(wt);
  const y = 108 - b * Math.cos(wt + rad);

  return <div className="cpt-traceview">
    <svg ref={rootRef} role="img" aria-label="沿传播方向看，电场端点的轨迹，蓝色表示 A 分量，橙色表示 B 分量" viewBox="0 0 260 215">
      <circle cx={130} cy={108} r={70} stroke="#9aadb2" strokeDasharray="5 4" fill="none"/>
      <path d="M34,108H224 M130,14V202" stroke="#b7c6c9"/>
      <text x={231} y={114} fill={colorA}>A</text>
      <text x={139} y={25} fill={colorB}>B</text>
      <polyline points={path} stroke="var(--p7-line, #284d65)" strokeWidth="2.6" fill="var(--p7-ellipse, #e6eff58a)"/>
      <path d={`M${x},108V${y}H130`} stroke="#768891" strokeDasharray="4 3" fill="none"/>
      <path d={`M130,108H${x}`} stroke={colorA} strokeWidth="4"/>
      <path d={`M130,108V${y}`} stroke={colorB} strokeWidth="4"/>
      <path d={`M130,108L${x},${y}`} stroke="var(--p7-line, #213b46)" strokeWidth="2.5"/>
      <circle cx={x} cy={y} r={6} fill="#142e42" stroke="white" strokeWidth="2"/>
    </svg>
    <div className="cpt-row">
      <button type="button" onClick={() => toggle(v => !v)}>
        {playing ? <Pause size={13}/> : <Play size={13}/>} {playing ? '暂停' : '播放'}
      </button>
      <button type="button" onClick={() => { toggle(false); setWt(t => (t + Math.PI / 2) % (Math.PI * 2)); }}>走 ¼ 周</button>
      <span>{point.arDb > 18 ? '近线极化' : point.sense === 'RHCP' ? '顺时针 ↻' : '逆时针 ↺'}</span>
    </div>
  </div>;
}

function Curves({ sweep, point, dual, matchWidth }: { sweep: CpPointResult[]; point: CpPointResult; dual: boolean; matchWidth: number }) {
  const fMin = sweep[0].fNorm;
  const fMax = sweep[sweep.length - 1].fNorm;
  const fx = (f: number) => 44 + 252 * (f - fMin) / (fMax - fMin);
  const amp = (a: number) => 94 - 54 * a;
  const ph = (p: number) => 165 - p * (dual ? .30 : .56);
  const ar = (d: number) => 320 - Math.min(12, d) * 6;
  const series = [
    { value: (p: CpPointResult) => amp(p.ampA), color: colorA },
    { value: (p: CpPointResult) => amp(p.ampB), color: colorB, dashed: true },
    { value: (p: CpPointResult) => ph(p.phaseADeg), color: colorA },
    { value: (p: CpPointResult) => ph(p.phaseBDeg), color: colorB, dashed: true },
    { value: (p: CpPointResult) => ar(p.arDb), color: 'var(--p7-purple, #694e8f)' },
  ];
  return <svg className="cpt-plot" viewBox="0 0 310 353" role="img" aria-label="上图为两模幅度，中图为相位，下图为轴比。竖线是同一个工作频率，绿色虚线是三分贝界限。">
    <rect x={fx(1 - matchWidth / 2)} y={248} width={fx(1 + matchWidth / 2) - fx(1 - matchWidth / 2)}
      height={72} fill="var(--p7-stripe, #dfe7eb)"/>
    <path d="M44,94H296 M44,165H296 M44,320H296" stroke="#bdc6c9"/>
    <text x={44} y={15}>相对幅度</text>
    <text x={44} y={112}>相位 / °</text>
    <text x={44} y={238}>轴比 / dB</text>
    <g textAnchor="end">
      <text x={36} y={amp(1) + 5}>1</text><text x={36} y={99}>0</text>
      <text x={36} y={170}>0</text>
      {[-1,1].map(s => {
        const v = s * (dual ? 90 : 45);
        return <g key={s}>
          <text x={38} y={ph(v) + 5}>{phase(v).replace('.0','')}</text>
          <path d={`M44,${ph(v)}H296`} stroke="var(--p7-rule, #d3dadd)" strokeDasharray="4 3"/>
        </g>;
      })}
      <text x={36} y={ar(12) + 5}>12</text><text x={36} y={325}>0</text>
      <text x={36} y={ar(3) + 5} fill="var(--p7-green, #286744)">3</text>
    </g>
    <path d={`M44,${ar(3)}H296`} stroke="var(--p7-green, #286744)" strokeDasharray="5 3"/>
    <path d={`M${fx(point.fNorm)},18V320`} stroke="var(--p7-line, #535c60)" strokeWidth="1.5" strokeDasharray="3 3"/>
    {series.map(({ value, color, dashed },i) => <g key={i}>
      <polyline points={sweep.map(p => `${fx(p.fNorm).toFixed(1)},${value(p).toFixed(2)}`).join(' ')}
        fill="none" stroke={color} strokeWidth="2.7" strokeDasharray={dashed ? '6 3' : undefined}/>
      <circle cx={fx(point.fNorm)} cy={value(point)} r={4} fill={color} stroke="white"/>
    </g>)}
    <text x={44} y={343}>{fMin.toFixed(3)}</text>
    <text x={170} y={343} textAnchor="middle">f / f₀</text>
    <text x={296} y={343} textAnchor="end">{fMax.toFixed(3)}</text>
  </svg>;
}

export function S5CircularPolTuner({ state, onChange, onGateG3Pass, g3Passed = false }: S5CircularPolTunerProps) {
  const { Q, splitPct, imbalanceDb, sense, feedScheme, fCursorNorm, geomStyle } = state;
  const dual = feedScheme === 'dual-hybrid';
  const splitFrac = dual ? 0 : splitPct / 100;
  const patch = (delta: Partial<S5State>) => onChange({ ...state, ...delta });
  const params = useMemo(() => ({ Q, splitFrac, imbalanceDb, sense, feedScheme }), [Q, splitFrac, imbalanceDb, sense, feedScheme]);
  const point = cpAxialRatio({ ...params, fNorm: fCursorNorm });
  const bw = useMemo(() => cpArBandwidth(params), [params]);
  const sweep = useMemo(() => cpSweep({ ...params, nPoints: 301 }), [params]);
  const current = 100 * (fCursorNorm - 1);
  const fRange = Math.round((1 - sweep[0].fNorm) * 1e4) / 1e4;
  const impFbwPct = 100 / (Math.SQRT2 * Q);
  const optimal = Number((100 / Q).toFixed(2));
  const freqA = 1 - (sense === 'RHCP' ? 1 : -1) * splitFrac / 2;
  const freqB = 2 - freqA;
  const pass = !dual && bw.arAtF0Db <= 1;
  useEffect(() => { if (pass && !g3Passed) onGateG3Pass?.(); }, [pass, g3Passed, onGateG3Pass]);

  function setQ(q: number) {
    const span = Math.min(.2, Math.max(.03, 3 / q));
    patch({ Q: q, fCursorNorm: Math.max(1 - span, Math.min(1 + span, fCursorNorm)) });
  }
  const hint = dual && imbalanceDb > 0 ? '理想电桥保持 90° 相差。把不平衡调回 0 dB，再看椭圆的短轴和长轴。'
    : dual ? '两峰重合，电桥直接给出四分之一周的相位差。把 B 的激励再调大，场端点还能画圆吗？'
    : splitPct === 0 ? '两峰重合，分量同步过零。试着把两峰稍微分开。'
    : Math.abs(current) > .001 && Math.abs(current) <= impFbwPct / 2 && point.arDb > 3 ? '游标还在估算的匹配区内，轴比却超过了 3 dB。观察两模幅度和相位差，哪一项偏离得更多？'
    : Math.abs(current) > .001 ? '频率游标离开了中心。比较两种颜色的幅度，再看相位差，哪个条件被破坏了？'
    : imbalanceDb > 0 ? '比较两路幅度。即便相位相差四分之一周，幅度不等仍会画出椭圆。'
    : pass ? '两个分量近乎等幅，峰值错开约四分之一周。再加大分裂量，轨迹还会更圆吗？'
    : splitPct < optimal ? '相位差还不到四分之一周。再分开一点，看椭圆的短轴会怎样变化。'
    : '相位差已经超过四分之一周。把两个谐振峰往回收一点。';

  return <div className="sb wide cpt-lab" id="sb-S5" data-no-math="true">
    <div className="sb-head">
      <span className="sb-id">S5</span>
      <span className="sb-title">圆极化调谐器</span>
      <div className="cpt-row" role="group" aria-label="圆极化馈电方案">
        <button type="button" aria-pressed={!dual} onClick={() => patch({ feedScheme: 'single' })}>单馈微扰</button>
        <button type="button" aria-pressed={dual} onClick={() => patch({ feedScheme: 'dual-hybrid' })}>双馈 + 90° 电桥</button>
      </div>
      <span className="sp"/>
      <button type="button" onClick={() => onChange(reset)}><RotateCcw size={13}/> 复位 Δ=0</button>
    </div>
    <div className="cpt-prompt">
      <strong>{dual ? '两峰重合也能画圆吗？' : geomStyle === 'corner'
        ? '把任一橙色圆点往里拖，看一对切角怎样改变场端点轨迹。'
        : '把方片稍微拉长，两个谐振峰还重合吗？'}</strong>
      <span>{dual ? '理想电桥使方片保持对称。切回单馈可恢复刚才的微扰。' : '可从 Q = 40 试起。让中心频率上的轴比降到 1 dB 以内。'}</span>
    </div>
    <div className="cpt-body">
      <div className="cpt-piece">
        {dual ? <b>对称方片 · 两个馈点</b> : <div className="cpt-row" role="group" aria-label="几何微扰结构">
          <button type="button" aria-pressed={geomStyle === 'corner'} onClick={() => patch({ geomStyle: 'corner' })}>切角方片</button>
          <button type="button" aria-pressed={geomStyle === 'near-square'} onClick={() => patch({ geomStyle: 'near-square' })}>近方形</button>
        </div>}
        <Patch state={state} setSplit={splitPct => patch({ splitPct })}/>
        {!dual && <Control name="模式分裂量 Δ" text={splitPct.toFixed(2) + '%'} val={splitPct} min={0}
          max={Math.max(splitLimit(Q), splitPct)} step={.01} change={splitPct => patch({ splitPct })}/>}
        <div className="cpt-note">{dual ? '切换旋向会改变电桥相位差的符号。'
          : geomStyle === 'corner' ? '两角共切下 ΔS = c²。小切角时 Δ ≈ 2ΔS/S，改切另一对角会交换两峰的先后。'
          : '微扰很小时，长短边之比约为 1 + Δ。切换旋向会交换长短边。'}</div>
        <div className="cpt-row" role="group" aria-label="旋向">
          <button type="button" aria-pressed={sense === 'RHCP'} onClick={() => patch({ sense: 'RHCP' })}>右旋 RHCP</button>
          <button type="button" aria-pressed={sense === 'LHCP'} onClick={() => patch({ sense: 'LHCP' })}>左旋 LHCP</button>
        </div>
        <Control name="谐振器 Q" text={String(Q)} val={Q} min={Math.min(10, Q)} max={Math.max(120,Q)}
          step={1} change={setQ}/>
        <Control name="激励不平衡 B/A" text={imbalanceDb.toFixed(1) + ' dB'} val={imbalanceDb} min={0}
          max={3} step={.1} change={imbalanceDb => patch({ imbalanceDb })}/>
      </div>
      <div className="cpt-piece cpt-curves">
        <b>两模响应 · 频率相对 f₀</b>
        <div className="cpt-line">
          <b style={{ color: colorA }}>━ A　{freqA.toFixed(4)}</b>
          <b style={{ color: colorB }}>┄ B　{freqB.toFixed(4)}</b>
        </div>
        <Curves sweep={sweep} point={point} dual={dual} matchWidth={impFbwPct / 100}/>
        <Control name="频率游标 f / f₀" text={fCursorNorm.toFixed(4)} val={fCursorNorm}
          min={1 - fRange} max={1 + fRange} step={.0001} change={fCursorNorm => patch({ fCursorNorm })}/>
        <div className="cpt-line"><button type="button" onClick={() => patch({ fCursorNorm: 1 })}>回到 f₀</button>
          <span>偏离中心 {current.toFixed(2)}%</span></div>
        <div className="cpt-note">竖线是同一个游标。下图灰带为单谐振估算的匹配区，虚线标出 3 dB，超过 12 dB 的部分压在图顶。调 Q 会改变扫频范围，越界的游标移到边界。</div>
      </div>
      <div className="cpt-piece cpt-trace">
        <b>沿波传播方向看场端点</b>
        <Trace point={point}/>
        <div className="cpt-line">
          <span style={{ color: colorA }}>A　{point.ampA.toFixed(2)} ∠{phase(point.phaseADeg)}</span>
          <span style={{ color: colorB }}>B　{point.ampB.toFixed(2)} ∠{phase(point.phaseBDeg)}</span>
        </div>
        <div className="cpt-line">相位差 ∠B − ∠A<b>{phase(point.phaseDiffDeg)}</b></div>
        <div className="cpt-line">游标轴比 AR<b>{!dual && splitPct === 0 ? '∞ · 直线' : arLabel(point.arDb)}</b></div>
        <div className="cpt-feedback">{hint}</div>
        <div className="cpt-line">中心轴比 AR(f₀)<b>{!dual && splitPct === 0 ? '∞' : arLabel(bw.arAtF0Db)}</b></div>
        <div className="cpt-line">{dual ? '轴比与匹配共同可用' : '3 dB 轴比带宽'}<b>{bw.arBwPct.toFixed(3)}%</b></div>
        <div className="cpt-line">阻抗带宽估算<b>{impFbwPct.toFixed(2)}%</b></div>
      </div>
    </div>
    <div className="cpt-prompt">
      <button type="button" onClick={() => patch({ feedScheme: 'single', splitPct: optimal, fCursorNorm: 1, imbalanceDb: 0 })}>
        设为最佳 Δ = 1/Q ({optimal.toFixed(2)}%)</button>
      <span>同时切到单馈、等幅激励和中心频率。复位会回到 Q = 40 的未切角方片。</span>
    </div>
    <div className="cpt-note cpt-foot">
      场轨迹以较大分量的峰值归一化。将正交模轴转到 A 向右、B 向上，沿传播方向看，顺时针为右旋。此时 B 轴相当于第 3 章的 −y 轴，故 ∠B − ∠A = +90° 对应右旋。
      {dual ? '理想电桥的轴比只取决于激励不平衡，可用带宽按驻波比不超过 2 估算。'
        : '几何换算只用于小扰动初估。单馈、等幅且 Δ ≈ 1/Q 时，3 dB 轴比相对带宽约为 0.347/Q。'}
    </div>
    <KernelPeek
      modelName="两模简并微扰谐振器模型（D7）"
      validity="忽略强模间耦合。几何量只提供小扰动下的起点，实际切角或长宽比须经全波仿真与样机复核。"
      formulas={[
        'Aₘ(f) = 1 / [1 + j Q (f/fₘ − fₘ/f)]',
        'Δ_opt ≈ 1 / Q, ΔS / S ≈ 1 / (2Q), L / W ≈ 1 + 1 / Q',
        '单馈等幅最佳扰动时，3 dB 轴比相对带宽 ≈ 0.347 / Q',
      ]}
      metrics={[
        { label: 'Q / Δ', value: `${Q} / ${(100 * splitFrac).toFixed(2)}%` },
        { label: 'AR(f₀)', value: !dual && splitPct === 0 ? '∞' : arLabel(bw.arAtF0Db) },
        { label: dual ? '共同可用带宽' : '3 dB AR BW', value: `${bw.arBwPct.toFixed(3)}% (${bw.arBwTimesQ.toFixed(3)}/Q)` },
      ]}
    />
  </div>;
}
