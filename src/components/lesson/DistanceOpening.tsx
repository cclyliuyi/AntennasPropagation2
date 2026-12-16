import { useId, useMemo, useState, type PointerEvent } from 'react';
import { useProbeTrack } from './useProbeTrack.ts';
import { ArrowRight, Pause, Play, StepForward } from 'lucide-react';
import { cInstant, type Complex } from '../../kernel/radiation/complex.ts';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import { OpeningPage } from './OpeningPage.tsx';
import { fractionLabel, initialDistance, probeReading } from './distance.ts';
import { useCycle } from './useCycle.ts';
import '../../styles/distanceOpening.css';

const reference = probeReading(initialDistance);
const mint = '#8affdf', gold = '#ffd18d', white = '#e6f4f4';
const tau = 2 * Math.PI;
const from = 54, width = 394;
const distance = (r: number) => r.toFixed(2) + ' λ';
const percent = (v: number) => (v * 100).toFixed(1) + '%';

function VerticalArrow({ x, length, color }: { x: number; length: number; color: string }) {
  const h = Math.abs(length);
  if (h < .5) return null;
  const tip = Math.min(7, h);
  return <g transform={'translate(' + x + ' 76) scale(1 ' + -Math.sign(length) + ')'} fill={color}>
    <path d={'M0 0V' + (h - tip / 2)} stroke={color} strokeWidth="3" />
    <path d={'M0 ' + h + 'l-5 ' + -tip + 'h10z'} />
  </g>;
}

// A fixed time axis makes the phase shift and amplitude change independently visible.
function waveform(signal: Complex, gain: number) {
  return Array.from({ length: 121 }, (_, i) => {
    const y = 235 - gain * cInstant(signal, tau * i / 120);
    return (from + width * i / 120).toFixed(2) + ',' + y.toFixed(2);
  }).join(' ');
}

function FieldProbe({ r, move }: { r: number; move: (x: number) => void }) {
  const { ref, time, running, play, seek } = useCycle(4500, .625);
  const [wide, zoomOut] = useState(false);
  const metal = useId();
  const span = wide || r > .4 ? 1.5 : .4;
  const pos = (v: number) => from + width * v / span;
  const { field, amplitude } = useMemo(() => probeReading(r), [r]);
  // Draw the field on one spatial cut, only over the measured part of the rail.
  const samples = useMemo(() => {
    const start = Math.min(r, initialDistance);
    return Array.from({ length: 97 }, (_, i) => {
      const d = start + (span - start) * i / 96;
      return { d, field: probeReading(d).field };
    });
  }, [r, span]);
  const peak = Math.max(1, amplitude);
  const profile = samples.map(s => pos(s.d).toFixed(2) + ',' +
    (76 - 36 * cInstant(s.field, time * tau) / peak).toFixed(2)).join(' ');
  const gain = 43 / peak;
  const original = useMemo(() => waveform(reference.field, gain), [gain]);
  const current = useMemo(() => waveform(field, gain), [field, gain]);
  const a = cInstant(reference.field, time * tau);
  const b = cInstant(field, time * tau);
  const x = from + width * time;
  const same = r === initialDistance;
  const ticks = span < 1 ? [0, .1, .2, .3, .4] : [0, .3, .6, .9, 1.2, 1.5];

  function drag(e: PointerEvent<SVGGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    move(Math.min(span, Math.max(.05, Math.round((p.x - from) * span * 100 / width) / 100)));
  }

  const track = useProbeTrack(e => {
    if (r > .4) zoomOut(true);
    drag(e);
  });
  return <div className="field-motion" ref={ref}>
    <svg className="moving-field probe-plot" viewBox="0 0 480 313" role="img"
      aria-label={'竖直交变电流元及侧面的探针。初始距离 0.10 λ，当前 ' + distance(r) + '。一个周期内的合成电场波形对照。'}>
      <defs>
        <linearGradient id={metal}>
          <stop stopColor="#4a8189"/><stop offset=".38" stopColor="#d1f3f2"/>
          <stop offset=".65" stopColor="#57959f"/><stop offset="1" stopColor="#254e59"/>
        </linearGradient>
      </defs>
      <g fill={white}>
        <text x="18" y="25">交变电流</text>
        <text x="220" y="25" textAnchor="middle" fill={mint}>此刻沿线电场</text>
        <text x="460" y="25" textAnchor="end" fill={gold}>探针　{distance(r)}</text>
      </g>
      <rect x="47" y="37" width="14" height="78" rx="5" stroke="#a7d8db" fill={'url(#' + metal + ')'} />
      <VerticalArrow x={33} length={36 * Math.cos(tau * time)} color={gold} />
      <path d="M61 76H448" stroke="#97cdc8" strokeDasharray="2 4" />
      <polygon points={pos(samples[0].d) + ',76 ' + profile + ' 448,76'} fill="#6effd723"/>
      <polyline points={profile} stroke={mint} opacity=".7" strokeWidth="1.8" fill="none"/>
      <g fill="#c2dfda" textAnchor="middle" fontSize="14.5">
        <path d="M54 120H448" stroke="#94c0bd"/>
        {ticks.map(v => <g key={v} transform={'translate(' + pos(v) + ' 120)'}>
          <path d="M0 -4V5" stroke="#94c0bd" />
          <text y="23">{v ? v.toFixed(1) + 'λ' : '0'}</text>
        </g>)}
      </g>
      {same && span < 1 && <g stroke={gold} fill="none" strokeDasharray="4 4">
        <path d="M170 120H235"/><circle cx={pos(.2)} cy="120" r="9"/>
        <path d="M225 113l10 7-10 7" strokeDasharray="none"/>
      </g>}
      {!same && <g>
        <path d={'M' + pos(.1) + ' 38v82'} stroke={white} strokeDasharray="3 4" opacity=".6"/>
        <VerticalArrow x={pos(.1)} length={36 * a / peak} color={white}/>
        <circle cx={pos(.1)} cy="120" r="5" fill="#113b40" stroke={white} strokeWidth="1.6"/>
      </g>}
      <g className="probe-handle" {...track}>
        <path d={'M' + pos(r) + ' 36v84'} stroke={gold} strokeWidth="1.3" opacity=".76"/>
        <VerticalArrow x={pos(r)} length={36 * b / peak} color={mint} />
        <circle cx={pos(r)} cy="120" r="10" fill="#ffe5b218" stroke={gold} opacity=".85" />
        <circle cx={pos(r)} cy="120" r="6.5" stroke="#113b40" strokeWidth="1.5" fill={gold} />
        <rect x="54" y="32" width="410" height="114" fill="transparent"/>
      </g>
      <path d="M16 156H464" stroke="#c9eee232"/>
      <g fill={white} fontSize="15">
        <text x="16" y="179">探针电场</text>
        <path d="M134 174h28" stroke={white} strokeDasharray="4 4" strokeWidth="2"/>
        <text x="169" y="179">起点</text>
        <path d="M225 174h27" stroke={mint} strokeWidth="2.5"/>
        <text x="260" y="179" fill={mint}>当前</text>
        <text x="463" y="179" fill={mint} textAnchor="end">幅度 {percent(amplitude)}</text>
      </g>
      <g stroke="#a8cbc452" fill="none">
        <path d="M54 189V282M54 235H448M251 189V282M448 189V282"/>
        <path d="M54 192H448M54 278H448" strokeDasharray="3 5"/>
        <polyline points={original} stroke={white} strokeDasharray="5 5" strokeWidth="1.8" />
        <polyline points={current} stroke={mint} strokeWidth="2.6"/>
        <path d={'M' + x + ' 189v93'} stroke={gold} opacity=".7"/>
      </g>
      {!same && <circle cx={x} cy={235 - a * gain} r="4.5" fill="#123c42" stroke={white} strokeWidth="2"/>}
      <circle cx={x} cy={235 - b * gain} r="5" stroke="#10393e" fill={mint} strokeWidth="1.5"/>
      <g fill="#bdddd9" textAnchor="middle" fontSize="14">
        <text x="32" y="197">+{Number(peak.toFixed(1))}</text>
        <text x="32" y="240">0</text><text x="32" y="281">−{Number(peak.toFixed(1))}</text>
        <text x={from} y="302">0</text><text x="251" y="302">半周期</text><text x="448" y="302">T</text>
      </g>
    </svg>
    <div className="motion-tools">
      <button type="button" onClick={() => play(!running)}>{running ? <Pause size={14}/> : <Play size={14}/>}{running ? '暂停' : '播放'}</button>
      <button type="button" onClick={() => seek((time + .25) % 1)}><StepForward size={14}/>前进 ¼ 周期</button>
      <button type="button" onClick={() => seek((1 - Math.atan2(field.im, field.re) / tau) % 1)}>定格当前波峰</button>
    </div>
    <div className="story-control distance-controls">
      <label>距离 <output>{distance(r)}</output>
        <input type="range" aria-label="探针距离" aria-valuetext={distance(r)} min=".05" max={span}
          step=".01" value={r} onChange={e => { zoomOut(span > 1); move(+e.target.value); }} />
      </label>
      <div>
        {([.1, .2, .4] as const).map((v, i) => <button type="button" key={v} aria-pressed={r === v}
          onClick={() => { zoomOut(false); move(v); }}>{['起点', '加倍', '四倍'][i]}<span> {v.toFixed(2)} λ</span></button>)}
        <button type="button" onClick={() => {
          zoomOut(span < 1);
          if (r > .4) move(.4);
        }}>{span < 1 ? '看至 1.5 λ' : '看至 0.4 λ'}</button>
      </div>
    </div>
  </div>;
}

function Comparison({ r, shared, compare }: {
  r: number; shared: boolean; compare: (shared: boolean) => void;
}) {
  const { terms, amplitude, kr } = probeReading(r);
  const max = Math.max(...terms.flatMap(t => shared ? [t.start, t.value] : [1, t.fraction]));
  const length = (v: number) => (100 * v / max) + '%';
  const start = r === initialDistance;
  return <div className="story-copy distance-terms">
    <div className="story-choices" role="group" aria-label="三项幅度的比较方式">
      <button type="button" aria-pressed={!shared} onClick={() => compare(false)}>各自还剩多少</button>
      <button type="button" aria-pressed={shared} onClick={() => compare(true)}>用同一把尺</button>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <span className="scale-key">{shared ? '以起点的辐射项为 1，虚框保留原长' : '各项以自己在 0.10 λ 处的幅度为 100%'}</span>
      {terms.map(t => <div className="distance-row" key={t.name}>
        <span>{t.name}</span>
        <b>{shared ? Number(t.value.toPrecision(3)) : fractionLabel(t.fraction)}</b>
        <div>
          <i style={{ width: length(shared ? t.start : 1) }} />
          <em style={{ width: length(shared ? t.value : t.fraction) }} />
        </div>
      </div>)}
    </div>
    <div>
      <strong className="story-result">{shared
        ? Math.abs(kr - 1) < .05 ? '三项几乎一样长。' : kr > 1 ? '现在辐射项最长。' : '现在准静态项最长。'
        : start ? '你猜哪一项会缩得最快？' : '合成场幅度是起点的 ' + percent(amplitude) + '。'}</strong>
      <p>{shared
        ? Math.abs(kr - 1) < .05 ? '试着左右挪一格。虚框不动，三条实线的长短次序却会交换。' :
          kr < 1 ? '先记下三条实线的次序，再把探针移到 0.20 λ。哪两项交换了位置？' :
          '三项都在减小。辐射项减得最慢，逐渐超过另外两项。它们要小到什么程度，才可以忽略？'
        : start ? '点“加倍”，比较三条实线和各自的虚框。探针只能测到一个电场，这三项来自同一条公式。' :
          r === .2 ? '辐射项还剩一半，探针却连原来的两成都没读到。切到“用同一把尺”，看看起点处哪一项最大。' :
          r === .4 ? '和 0.20 λ 处相比，三项又各缩短了一次。总场幅度会不会也按固定的倍数变化？' :
          '波形的高度由三项一起决定。试着用同一把尺比较它们，再回到起点。'}</p>
    </div>
  </div>;
}

export function DistanceOpening({ position: r, observation, setPosition, go, onTransfer }: LessonOpeningProps) {
  const { kr, amplitude, radiationOnly: estimate } = probeReading(r);
  const error = Math.abs(estimate / amplitude - 1);
  return <OpeningPage id="1.5" go={go}
    lead="把金色探针从 0.10 λ 拉到 0.20 λ。距离加倍，测到的电场幅度也会刚好减半吗？">
    <div className="story-pair">
      <div className="story-stage"><FieldProbe r={r} move={setPosition} /></div>
      <Comparison r={r} shared={observation?.kind === 'distance' && observation.shared}
        compare={shared => setPosition(r, { kind: 'distance', shared })} />
    </div>
    <p className="story-caption">固定电流幅度和波长 λ，在理想电流元侧面测竖直电场。上图看同一时刻的不同位置，下图看同一位置的一个周期，虚线保留起点记录。两条波形均以起点的合成场幅度为 1。</p>
    <details>
      <summary>一支探针只有一个读数，为什么要拆成三项？</summary>
      <p>在同一地点，把电场记录一个周期，只会得到一条正弦曲线。换到另一个地点，波峰变矮，到达的时刻也变了。要预测下一条曲线，得知道各项随距离怎样变，还得保留它们的相位。</p>
      <p>设一项的幅度与距离的 n 次方成反比。固定方向和电流，把新旧读数相除，和距离无关的系数就消去了。</p>
      <Formula display tex="\frac{|E_n(2r)|}{|E_n(r)|}=\frac{1/(2r)^n}{1/r^n}=2^{-n}" />
      <p>准静态、感应、辐射三项依次取 n = 3、2、1。先预测移到 0.40 λ 时，哪一项只剩起点的 1/16。再点“四倍”核对。</p>
      <p>要把三项放回同一把尺，取当地辐射项的相量为 1，令 k = 2π/λ。三项共享的传播相位也跟着约掉了。</p>
      <Formula display tex="\frac{E_\theta}{E_{\rm rad}}=-\frac{1}{(kr)^2}-\frac{j}{kr}+1" />
      <p>准静态项与辐射项反向，感应项与它们垂直。先让反向的两项相减，再用勾股定理求长度。直接把三个正数相加，会高估探针的读数。</p>
      <Formula display tex="\frac{|E_\theta|}{|E_{\rm rad}|}=\sqrt{\left(1-\frac{1}{(kr)^2}\right)^2+\frac{1}{(kr)^2}}" />
    </details>
    <details>
      <summary>辐射项最长，就能只留这一项吗？</summary>
      <p>把探针放在 0.20 λ，再移到 0.40 λ。两处都是辐射项最大。比较只留这一项时，对场幅的估计能差多少。</p>
      <div className="story-choices">
        {[.1, .2, .4, 1.5].map(v => <button key={v} type="button" aria-pressed={r === v} onClick={() => setPosition(v)}>{distance(v)}</button>)}
      </div>
      <p role="status">现在 kr = {kr.toFixed(3)}。以起点合成场幅度为基准，只留辐射项得到 <b>{percent(estimate)}</b>，保留三项得到 <b>{percent(amplitude)}</b>。相对于完整场幅，估计误差为 <b>{percent(error)}</b>。</p>
      <p>在 kr = 1 处，三项等长，两支反向相量恰好抵消。此时只看幅度，辐射项的长度碰巧和合成场相同，两者的相位却相差 90°。判断远场近似还要检查相位、天线尺寸和允许误差。</p>
    </details>
    {onTransfer && <button type="button" className="story-repeat transfer-link" onClick={() => onTransfer(r)}>
      带着 {distance(r)} 去 S5，找三项等幅的位置 <ArrowRight size={15}/>
    </button>}
  </OpeningPage>;
}
