import { useMemo, useRef, type PointerEvent } from 'react';
import type { S1State } from '../../components/ch04/S1DipoleFission.tsx';
import { dipoleCurrentSample, dipoleMetrics, dipolePattern } from '../../kernel/wire/dipole.ts';
import {
  blue, CurrentArrow, degrees, halfWave, halfWavePower, ink, LengthOrAngle, muted, orange, paper, powerContour, rule, useFigureWidth,
} from './TrialFigure.tsx';

const pct = (v: number) => Math.round(v * 100) + '%';
const trialLength = (L: number) => Math.max(.5, Math.min(1.5, L));

// Unlike each antenna's normalized pattern, these curves share the half-wave broadside value.
// For fixed P_rad the antinode amplitude is proportional to 1/sqrt(R_r).
export function dipoleReading(L: number) {
  const m = dipoleMetrics(L);
  const current = Math.sqrt(halfWave.rrOhm / m.rrOhm);
  // At broadside the propagation phases are equal. Split ∫I(z)dz at the current nodes.
  // For 1 < L/λ ≤ 1.5, the two outer half-waves contribute 2 and the middle contributes −(1+cos πL).
  const phase = Math.cos(Math.PI * L);
  const outer = (L <= 1 ? 1 - phase : 2) * current;
  const reverse = L <= 1 ? 0 : (1 + phase) * current;
  return {
    current, outer, reverse, field: outer - reverse,
    horizontal: m.d90 / halfWave.d90,
    peak: m.directivity / halfWave.d90,
    elevation: Math.abs(90 - m.mainLobeThetaDeg),
  };
}

type Reading = ReturnType<typeof dipoleReading>;

function Arm({ L, x, y, sign, half, amplitude }: {
  L: number; x: number; y: number; sign: number; half: number; amplitude: number;
}) {
  const node = L <= 1 ? 0 : half * (1 - 1 / L);
  const ribbon = (from: number, to: number, dir: number, color: string) => {
    if (to <= from) return null;
    const curve = Array.from({ length: 49 }, (_, i) => {
      const t = from + (to - from) * i / 48;
      return (x + amplitude * dipoleCurrentSample(L, t / half)).toFixed(2) + ' ' + (y + sign * t).toFixed(2);
    }).join('L');
    const mid = y + sign * (from + to) / 2, span = Math.min(13, .23 * (to - from)) * dir;
    return <g>
      <path d={`M${x} ${y + sign * from}L${curve}L${x} ${y + sign * to}Z`} fill={color} fillOpacity=".15" />
      <path d={'M' + curve} fill="none" stroke={color} strokeWidth="1.8" />
      {to - from >= 12 && <CurrentArrow x={x + dir * amplitude * .48} from={mid + span} to={mid - span} color={color} />}
    </g>;
  };
  return <g>
    {ribbon(0, node, -1, orange)}
    {ribbon(node, half, 1, blue)}
    <path d={`M${x} ${y + sign * 5} V${y + sign * half}`} stroke={ink} strokeWidth="5" />
    <path d={`M${x - 1} ${y + sign * 5} V${y + sign * half}`} stroke={paper} strokeWidth="1.5" opacity=".6" />
  </g>;
}

function DipolePlot({ L, reading, setLength }: { L: number; reading: Reading; setLength: (L: number) => void }) {
  const { width, ref } = useFigureWidth();
  const drag = useRef<{ id: number; startY: number; length: number; sign: number } | null>(null);
  const compact = width < 485;
  const height = compact ? 269 : 294, y = compact ? 128 : 151;
  const split = Math.round(Math.min(180, Math.max(78, width * .265))), x = Math.round(split * .48);
  const cap = compact ? 80 : 96, half = cap * L / 1.5;
  const right = width - (compact ? 6 : 96), left = split + 6, cx = (right + left) / 2;
  const unit = Math.min(98, (right - left) / 4.42);
  const { current, horizontal, peak, elevation } = reading;
  const currentCut = useMemo(() => powerContour(cx, y, unit, e => (dipolePattern(L, Math.PI / 2 - e) * current) ** 2),
    [cx, y, unit, L, current]);
  const originalCut = useMemo(() => powerContour(cx, y, unit, halfWavePower), [cx, y, unit]);
  const tip = cx + horizontal * unit;
  const start = (event: PointerEvent<SVGRectElement>, sign: number) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, startY: event.clientY, length: L, sign };
  };
  const move = (event: PointerEvent<SVGRectElement>) => {
    const d = drag.current;
    if (d?.id !== event.pointerId) return;
    const delta = (event.clientY - d.startY) * d.sign * 1.5 / cap;
    setLength(trialLength(Math.round((d.length + delta) * 100) / 100));
  };
  return <div ref={ref} className="wt-plot">
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} role="img"
      aria-label={`竖直振子总长 ${L} 倍波长，最强方向偏离水平 ${elevation.toFixed(1)} 度。同高处功率密度为起点的 ${pct(horizontal)}。`}>
      <text x={x} y="17" fontSize={compact ? 12 : 14}>{compact ? '线上的电流' : '振子上的电流'}</text>
      <path d={`M${split} 4 V${height - 8}`} stroke={rule} />
      {[-1, 1].map(sign => {
        const end = y + sign * half, limit = y + sign * cap;
        return <g key={sign}>
          <line x1={x - 7} y1={limit} x2={x + 7} y2={limit} stroke={muted} />
          <line x1={x} y1={limit} x2={x} y2={end} stroke={muted} strokeDasharray="2 4" />
          <Arm L={L} x={x} y={y} sign={sign} half={half} amplitude={current * Math.min(45, split * .34)} />
          <circle cx={x} cy={end} r="12" fill="var(--w-soft)" />
          <circle cx={x} cy={end} r="8" fill={paper} stroke={blue} strokeWidth="2" />
          <path d={`M${x - 3} ${end - 1.7}h6m-6 3.4h6`} stroke={blue} strokeWidth="1.4" />
          {cap - half > 26 && <path d={`M${x - 4} ${end + 14 * sign} l4 ${3 * sign} l4 ${-3 * sign} m-8 ${5 * sign} l4 ${3 * sign} l4 ${-3 * sign}`}
            stroke={blue} strokeWidth="1.6" fill="none" />}
          <rect x={x - 26} y={end - 23} width="52" height="46" fill="transparent" className="wt-handle"
            onPointerDown={e => start(e, sign)} onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }} />
        </g>;
      })}
      <circle cx={x} cy={y} r="5" fill={paper} stroke={ink} strokeWidth="1.7" />
      <text x={x} y={height - 12} fill={blue} fontSize={compact ? 12 : 13}>↕ 拖动端点</text>
      <text x={split + 10} y="17" fontSize={width < 390 ? 12 : 14} textAnchor="start">
        {width < 390 ? '功率方向图' : '功率方向图 · 垂直面'}
      </text>
      <line x1={width - 69} x2={width - 50} y1="13" y2="13" stroke={muted} strokeWidth="1.5" strokeDasharray="4 4" />
      <text x={width - 2} y="17" textAnchor="end" fontSize="12" fill={muted}>0.50 λ</text>
      {[1, 2].map(k => {
        const r = k * unit, h = Math.min(r, compact ? 85 : 104), t = Math.sqrt(r * r - h * h);
        return <path key={k} stroke={rule} fill="none"
          d={`M${cx - t} ${y - h} A${r} ${r} 0 0 0 ${cx - t} ${y + h} M${cx + t} ${y - h} A${r} ${r} 0 0 1 ${cx + t} ${y + h}`} />;
      })}
      {[30, 60, 90, 120, 150].map(a => {
        const e = a * degrees, r = Math.min(unit * 2.06, (compact ? 83 : 101) / Math.sin(e));
        const dx = r * Math.cos(e), dy = r * Math.sin(e);
        return <line key={a} x1={cx - dx} y1={y + dy} x2={cx + dx} y2={y - dy} stroke={rule} strokeDasharray="2 4" />;
      })}
      <line x1={cx - 2.06 * unit} x2={cx + 2.06 * unit} y1={y} y2={y} stroke={muted} />
      <path d={currentCut} fill={blue} fillOpacity=".12" stroke={blue} strokeWidth="2.1" />
      {L !== .5 && <path d={originalCut} fill="none" stroke={muted} strokeDasharray="4 4" strokeWidth="1.5" />}
      <line x1={cx} x2={cx} y1={y - 10} y2={y + 10} stroke={ink} strokeWidth="3" />
      <circle cx={cx} cy={y} r="3.5" stroke={ink} fill={paper} />
      {elevation > .2 && [-1, 1].map(sign => {
        const px = cx + unit * peak * Math.cos(elevation * degrees), py = y + sign * unit * peak * Math.sin(elevation * degrees);
        return <g key={sign}>
          <line x1={cx} x2={px} y1={y} y2={py} stroke={blue} strokeDasharray="3 3" />
          <circle cx={px} cy={py} r="3.8" stroke={paper} fill={blue} />
        </g>;
      })}
      {compact ? <>
        <path d={`M${tip} ${y}H${right}V${height - 17}h-10`} fill="none" stroke={orange} strokeDasharray="3 3" />
        <text x={right - 74} y={height - 12} fontSize="12" textAnchor="end">同高测点</text>
        <text x={right - 16} y={height - 11} fontSize="18" fontWeight="650" textAnchor="end" fill={orange}>{pct(horizontal)}</text>
      </> : <>
        <line x1={tip} x2={width - 83} y1={y} y2={y} stroke={orange} strokeWidth="1.5" strokeDasharray="3 4" />
        <text x={width - 43} y={y - 14}>同高测点</text>
        <text x={width - 43} y={y + 14} fill={orange} fontSize="24" fontWeight="650">{pct(horizontal)}</text>
        <text x={cx} y={height - 11} fontSize="12" fill={muted}>圆心到曲线的距离表示该方向的相对功率密度</text>
      </>}
      <circle cx={tip} cy={y} r="8" fill={orange} opacity=".12" />
      <circle cx={tip} cy={y} r="4.5" fill={orange} stroke={paper} strokeWidth="1.3" />
    </svg>
  </div>;
}

function FieldSum({ reading }: { reading: Reading }) {
  const { width, ref } = useFigureWidth();
  const { outer, reverse, field } = reading;
  const x = width < 420 ? 74 : 110, unit = (width - x - 69) / 1.88;
  const upper = x + outer * unit, total = x + field * unit;
  const arrow = (from: number, to: number, y: number, color: string, label: string) => {
    const k = Math.sign(to - from) * Math.min(8, Math.abs(to - from) * .7);
    return <g>
      <line x1={from} x2={to - k / 2} y1={y} y2={y} stroke={color} strokeWidth="3" />
      <path d={`M${to} ${y}L${to - k} ${y + k * .55}v${-1.1 * k}Z`} fill={color} />
      <text x={to + (k < 0 ? -6 : 6)} y={y + 5} fill={color} textAnchor={k < 0 ? 'end' : 'start'}>{label}</text>
    </g>;
  };
  return <div ref={ref} className="wt-plot">
    <div className="wt-subtitle">同高处的电场分量<small>以半波振子同高处的场幅为 1</small></div>
    <svg width="100%" viewBox={`0 0 ${width} 112`} role="img" aria-label="两端区域与反向电流段产生的电场首尾相接">
      <g textAnchor="start">
        <text x="2" y="22">{reverse > 0 ? '两端区域' : '两臂合计'}</text>
        <text x="2" y="56" fill={reverse ? orange : muted}>中间反向段</text>
        <text x="2" y="94">合成电场</text>
      </g>
      <path d={`M${x} 9V100 M${upper} 17V51 M${total} 51V89`} stroke={rule} strokeDasharray="3 3" />
      {arrow(x, upper, 17, blue, '+' + outer.toFixed(4))}
      {reverse > 0 ? arrow(upper, total, 51, orange, '−' + reverse.toFixed(4)) : <text x={x + 10} y="56">0</text>}
      {arrow(x, total, 89, ink, field.toFixed(4))}
    </svg>
    <p>远处的测点与馈点同高，各段电流到测点的路程近似相同。
      {reverse > 0
        ? <>中间一段的电流与两端反向，产生的电场相互抵消了一部分。场幅合成后约为起点的 {field.toFixed(3)} 倍，平方后得到功率密度比 <strong>{pct(reading.horizontal)}</strong>。</>
        : '各段电场同相相加。继续拉长，观察馈点附近的电流箭头。'}
    </p>
  </div>;
}

function Observation({ L, reading }: { L: number; reading: Reading }) {
  const { horizontal, peak, elevation } = reading;
  if (L === .5) return <>把线端向外拉。橙点离圆心越远，同高处就越强。它会一直往外走吗？</>;
  if (elevation > .2) return <>最强方向偏离水平面 <strong>{elevation.toFixed(1)}°</strong>。以半波振子同高处为基准，最强处为 {pct(peak)}，同高处{horizontal < 1 ? '只剩' : '为'} <strong>{pct(horizontal)}</strong>。</>;
  if (L > 1.27) return <>最强方向仍在水平面内，但橙点已经开始往回走。观察导线中间那一段，电流指向哪里？</>;
  if (L > 1) return <>中间的电流已经反向，同高处仍是起点的 <strong>{horizontal.toFixed(2)} 倍</strong>。哪一段的作用更大？</>;
  return <>最强方向仍在水平面内。同高处的功率密度为起点的 <strong>{pct(horizontal)}</strong>。再拉长一点呢？</>;
}

export function DipoleTrial({ state, onChange }: { state: S1State; onChange: (next: Partial<S1State>) => void }) {
  const L = trialLength(state.L);
  const reading = useMemo(() => dipoleReading(L), [L]);
  const setLength = (next: number) => onChange({ L: next });
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>把振子拉到原长的三倍，<wbr />同高处的信号会更强吗？</figcaption>
    <p>在自由空间中，保持频率和总辐射功率不变。以半波振子在远处同高测点的功率密度为 100%。</p>
    <div className="wt-plate">
      <DipolePlot L={L} reading={reading} setLength={setLength} />
      <LengthOrAngle name="振子总长" display={L.toFixed(3).replace(/0$/, '') + ' λ'} min={.5} max={1.5} step={.005} value={L}
        labels={['0.50 λ', '1.00 λ', '1.50 λ']} change={setLength} />
    </div>
    {state.L !== L && <small>进阶实验中的导线长度已超出这张插图的范围，此处显示最接近的边界值。</small>}
    <p role="status"><Observation L={L} reading={reading} /></p>
    <details className="wt-more">
      <summary>看各段电场怎样叠加</summary>
      <FieldSum reading={reading} />
    </details>
  </figure>;
}
