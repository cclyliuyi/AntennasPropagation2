import { useState, type PointerEvent } from 'react';
import { useProbeTrack } from './useProbeTrack.ts';
import { accumulateAperture, apertureAngle, apertureWidth, pairReading, type ApertureState } from './aperture.ts';

const mint = '#85f3dc', copper = '#ffbc8b', ink = '#e7faf5', gold = '#ffdf95';
const tau = Math.PI * 2;
const width = 384, left = 58;

function wave(s: number, delta: number, weight: number) {
  return Array.from({ length: 121 }, (_, i) => {
    const x = left + i / 120 * width;
    const y = 264 - 38 * weight * Math.cos(tau * (i / 120 + s * delta));
    return x.toFixed(1) + ',' + y.toFixed(1);
  }).join(' ');
}

export function ApertureDiagram({ delta, state, choose, point }: {
  delta: number;
  state: ApertureState;
  choose: (s: number) => void;
  point: (path: number) => void;
}) {
  const { pair, cosine } = state;
  const { left: w1, right: w2 } = pairReading(delta, state);
  const theta = apertureAngle(delta);
  function drag(e: PointerEvent<SVGGElement>, control: 'strip' | 'ray', startX = e.clientX) {
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    if (control === 'strip') {
      const x = (p.x - left) / width;
      const initial = new DOMPoint(startX, e.clientY).matrixTransform(ctm.inverse());
      const second = initial.x > left + width / 2;
      const pos = Math.max(0, Math.min(.5, x - (second ? .5 : 0)));
      choose(Math.round(pos * 200) / 200);
    } else {
      const angle = Math.atan2(p.x - 250, Math.max(5, 130 - p.y));
      const value = Math.min(3, Math.max(-3, apertureWidth * Math.sin(angle)));
      const nearest = Math.round(value * 2) / 2;
      point(Math.abs(value - nearest) < .065 ? nearest : Math.round(value * 100) / 100);
    }
  }

  const ray = useProbeTrack(e => drag(e, 'ray'));
  const strips = useProbeTrack((e, _, startX) => drag(e, 'strip', startX));
  return <svg className="moving-field aperture-diagram" viewBox="0 0 500 344" role="img"
    aria-label={'宽 4 波长的口径。观察角 ' + theta.toFixed(2) + ' 度。两条色带相距半个口径，下方比较它们在远处的波形。'}>
    <g fontSize="16" fill={ink}>
      <text x="18" y="26">观察角 θ</text>
      <text x="18" y="51" fill={gold} fontSize="19">{theta.toFixed(2)}°</text>
      <text x="482" y="26" textAnchor="end">两端路差 Δ</text>
      <text x="482" y="51" textAnchor="end" fill={gold} fontSize="19">{delta.toFixed(2)} λ</text>
    </g>
    <g fill="none" stroke="#b7e5dd66">
      <path d="M250 18V160" strokeDasharray="3 4"/>
      <path d="M166.67 57.24A110.62 110.62 0 0 1 333.33 57.24"/>
      <path d="M58 176v8M58 180H442M442 176v8"/>
    </g>
    <g transform={'rotate(' + theta + ' 250 130)'}>
      <path d="M250 126V20" stroke={gold} strokeWidth="2.4"/>
      <circle cx="250" cy="20" r="7" fill={gold} stroke="#143d42" strokeWidth="1.4"/>
    </g>
    <g className="aperture-pick" {...ray}>
      <title>沿圆弧转动观察方向</title>
      <rect x="120" width="260" height="97" fill="transparent"/>
    </g>
    {Array.from({ length: 96 }, (_, i) => <rect key={i} x={left + i * 4} y="121" width="4.3" height="34"
      opacity={cosine ? .07 + .65 * Math.sin((i + .5) * Math.PI / 96) : .72} fill="#77bdba"/>)}
    <rect x="58" y="121" width="384" height="34" stroke="#ceece3" fill="none"/>
    {[pair, pair + .5].map((s, i) => <g key={i} transform={'translate(' + (left + s * width) + ' 121)'}>
      <path d="M0 0v34" stroke={i ? copper : mint} strokeWidth="8"/>
      <circle cy="17" r="7" fill={i ? copper : mint} stroke="#0b383c" strokeWidth="1.7"/>
      <g transform={'rotate(' + theta + ')'}>
        <path d="M0 -4V-52m-5 9 5-9 5 9" fill="none" stroke={i ? copper : mint} strokeWidth="2.7"/>
      </g>
    </g>)}
    <g className="aperture-pick" {...strips}>
      <title>沿口径拖动一支色标，同时移动相距半个口径的另一支</title>
      <rect x="46" y="103" width="408" height="65" fill="transparent"/>
    </g>
    <rect x="200" y="165" width="100" height="28" fill="#10343a" rx="4"/>
    <text x="250" y="185" fill={ink} textAnchor="middle" fontSize="16">宽 4 λ</text>
    <text x="18" y="211" fill={ink} fontSize="15">两处到达远方的波</text>
    <text x="475" y="211" textAnchor="end" fill={ink} fontSize="15">相差 {Number((delta * 180).toFixed(1))}°</text>
    <path d="M58 226H442M58 302H442M250 226V302" stroke="#acddce44" strokeDasharray="4 4"/>
    <path d="M58 225V304M58 264H442" stroke="#c7ebde8a"/>
    <polyline points={wave(pair,delta,w1)} fill="none" stroke={mint} strokeWidth="3"/>
    <polyline points={wave(pair+.5,delta,w2)} fill="none" stroke={copper} strokeWidth="3.2" strokeDasharray="6 6"/>
    <g fontSize="14" fill={ink} textAnchor="middle">
      <text x="37" y="231">+1</text><text x="37" y="269">0</text><text x="37" y="306">−1</text>
      <text x="58" y="325">0</text><text x="250" y="325">半周期</text><text x="442" y="325">T</text>
    </g>
  </svg>;
}

export function ApertureSum({ delta, state, change }: {
  delta: number; state: ApertureState; change: (patch: Partial<ApertureState>, value?: number) => void;
}) {
  const [n, divide] = useState<number | null>(8);
  const { cosine } = state;
  const points = accumulateAperture(delta, n, cosine);
  const curve = accumulateAperture(delta, null, cosine);
  const end = points[points.length - 1];
  const xs = [...curve, ...points].map(p => p.x), ys = [...curve, ...points].map(p => p.y);
  const scale = 173 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const x0 = 110 - (Math.max(...xs) + Math.min(...xs)) * scale / 2;
  const y0 = 106 + (Math.max(...ys) + Math.min(...ys)) * scale / 2;
  const line = (a: typeof points) => a.map(p => (p.x * scale).toFixed(3) + ',' + (-p.y * scale).toFixed(3)).join(' ');
  const result = Math.hypot(end.x, end.y);
  return <div className="aperture-sum">
    <svg viewBox="0 0 220 212" role="img" aria-label={n ? n + ' 条窄带的相量和与积分曲线对照' : '连续口径的累加曲线'}>
      <path d={'M10 ' + y0 + 'H210M' + x0 + ' 10V202'} stroke="#c9e6df42" />
      <g transform={'translate(' + x0 + ' ' + y0 + ')'}>
        <polyline points={line(curve)} fill="none" stroke="#baeadd" strokeWidth="1.5" strokeDasharray="3 4"/>
        <polyline points={line(points)} fill="none" stroke={mint} strokeWidth="2.4"/>
        {n && points.map(({x,y},i) => <circle key={i} cx={x * scale} cy={-y * scale} r="2.2" fill={mint}/>)}
        <path d={'M0 0L' + end.x * scale + ' ' + -end.y * scale} stroke={gold} strokeWidth="2.3"/>
        <circle r="5.5" stroke={ink} strokeWidth="1.8" fill="#183938" />
        <circle cx={end.x * scale} cy={-end.y * scale} r="3.5" fill={gold}/>
      </g>
    </svg>
    <div>
      <div className="story-choices">
        {([8,16,64,null] as const).map(count => <button type="button" key={String(count)}
          aria-pressed={n === count} onClick={() => divide(count)}>{count ? count + ' 条' : '连续'}</button>)}
      </div>
      <div className="story-choices">
        {[0,.5,1,1.5].map(u => <button type="button" key={u} aria-pressed={u === delta} onClick={() => change({}, u)}>路差 {u} λ</button>)}
      </div>
      <div className="story-choices" role="group" aria-label="相量求和的照明方式">
        <button type="button" aria-pressed={!cosine} onClick={() => change({ cosine: false })}>均匀照明</button>
        <button type="button" aria-pressed={cosine} onClick={() => change({ cosine: true })}>压低边缘</button>
      </div>
      <p role="status">{cosine ? '余弦' : '均匀'}照明，路差 {delta} λ。
        {n && <>{n} 条相加得到 <b>{result.toFixed(4)}</b>，</>}
        连续积分得到 <b>{pairReading(delta, state).all.toFixed(4)}</b>。
        {cosine && Math.abs(delta) === 1 && '每次转角不变，靠近两端的箭头变短了。终点还在起点上吗？'}
      </p>
      <p>白圈是起点，橙点是终点。虚线保留连续积分的轨迹。换路差时图形会缩放，比较大小请看读数。</p>
    </div>
  </div>;
}

