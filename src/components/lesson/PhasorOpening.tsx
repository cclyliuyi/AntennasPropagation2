import { ArrowRight } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import { PhaseTrace } from './PhaseTrace.tsx';
import { equalRadius, sidePhasors } from './phasorSum.ts';
import type { LessonOpeningProps } from './InquiryLesson.tsx';

const rad = 'var(--probe-rad)', ind = 'var(--probe-ind)', qs = 'var(--probe-qs)', total = 'var(--probe-sum)';
const stations = [
  [.1, '0.10 λ'], [equalRadius, '等长处'], [.2, '0.20 λ'], [equalRadius * 2, '等长距离 × 2'],
] as const;

function Vector({ x, y, dx, dy, color }: { x: number; y: number; dx: number; dy: number; color: string }) {
  const length = Math.hypot(dx, dy);
  const head = Math.min(length * .55, 12);
  return <g className="sum-vector" style={{ transform: 'translate(' + x + 'px,' + y + 'px)' }}>
    <g transform={'rotate(' + Math.atan2(dy, dx) * 180 / Math.PI + ')'} fill={color}>
      <path d={'M0 0H' + (length-head * .65)} stroke={color} strokeWidth="3.5"/>
      <path d={'M' + length + ' 0l-' + head + ' ' + head * .47 + 'v-' + head * .94 + 'z'}/>
    </g>
  </g>;
}

export function SumDiagram({ r, joined }: { r: number; joined: boolean }) {
  const f = sidePhasors(r);
  const u = Math.min(144, 185 / f.qs, 149 / f.ind);
  const end = [u * f.real, -u * f.imaginary];
  return <svg viewBox="0 0 500 330" role="img" className="moving-field sum-diagram"
    aria-label={'当地辐射项向右，感应项向下，准静态项向左。' + (joined ? '首尾相接时合成长度为 ' + f.amplitude.toFixed(3) : '三支箭头共用起点。')}>
    <g fontSize="16" fill="var(--probe-ink)">
      <text x="20" y="29">横向电场的相量</text>
      <text x="480" y="29" textAnchor="end">kr = {Number(f.kr.toFixed(3))}</text>
    </g>
    <g transform="translate(217 98)">
      <path d="M-201 0H257M0 -50V174" stroke="var(--probe-grid)" fill="none" strokeWidth="1.3"/>
      <g fill="var(--probe-muted)" fontSize="15">
        <text x="258" y="-9" textAnchor="end">实轴</text>
        <text x="-9" y="-38" textAnchor="end">虚轴</text>
      </g>
      <path d={'M' + u + ' -9V9M-' + u + ' -9V9M-9 ' + u + 'H9'} stroke="var(--probe-muted)" fill="none" />
      <text x={u} y="-16" fontSize="16" fill={rad} textAnchor="middle">1</text>
      <text x={-u} y="-16" fontSize="16" fill={qs} textAnchor="middle">−1</text>
      {joined && <g>
        <path d={'M0 ' + end[1] + 'H' + end[0] + 'V0'} fill="none" stroke={total} strokeDasharray="3 4"/>
        <g className="sum-result">
          <Vector x={0} y={0} dx={end[0]} dy={end[1]} color={total}/>
          <circle cx={end[0]} cy={end[1]} r="6" fill="var(--probe-paper)" stroke={total} strokeWidth="2.5"/>
        </g>
      </g>}
      <Vector x={0} y={0} dx={u} dy={0} color={rad}/>
      <Vector x={joined ? u : 0} y={0} dx={0} dy={u * f.ind} color={ind}/>
      <Vector x={joined ? u : 0} y={joined ? u * f.ind : 0} dx={-u * f.qs} dy={0} color={qs}/>
      <circle r="4.8" fill="var(--probe-ink)" stroke="var(--probe-paper)" strokeWidth="1.5"/>
    </g>
    <g fontSize="16" textAnchor="middle">
      <text x="66" y="303" fill={rad}>辐射项 →</text>
      <text x="184" y="303" fill={ind}>感应项 ↓</text>
      <text x="307" y="303" fill={qs}>准静态项 ←</text>
      <text x="436" y="303" fill={joined ? total : 'var(--probe-muted)'}>合成场</text>
    </g>
  </svg>;
}

function ProbePosition({ r }: { r: number }) {
  const x = 46 + r * 355;
  return <svg className="probe-position" viewBox="0 0 350 94" role="img"
    aria-label={'正侧面测量示意图。竖直电流元与探针相距 ' + (r * 100).toFixed(2) + ' 厘米。'}>
    <g fill="var(--probe-muted)" fontSize="14">
      <text x="10" y="17">电流元</text>
      <text x={x + (x > 294 ? -8 : 8)} textAnchor={x > 294 ? 'end' : 'start'} y="17">探针</text>
      <text x="338" y="85" textAnchor="end">侧向距离 / cm</text>
      <path d="M46 45H330" stroke="currentColor" strokeDasharray="4 4"/>
      {[0, 20, 40, 60, 80].map(cm => <g key={cm} transform={'translate(' + (46 + cm * 3.55) + ' 45)'}>
        <path d="M0 0v5" stroke="currentColor"/><text textAnchor="middle" y="22">{cm}</text>
      </g>)}
    </g>
    <path d="M46 32v20" stroke={rad} strokeWidth="6" strokeLinecap="round"/>
    <path d="M32 54V32m-5 6 5-7 5 7" fill="none" stroke={rad} strokeWidth="2"/>
    <path d={'M' + x + ' 24v17'} stroke={total} strokeWidth="3"/>
    <circle cx={x} cy="45" r="5" fill="var(--probe-paper)" stroke={total} strokeWidth="3"/>
  </svg>;
}

export function PhasorOpening({ position: r, observation, setPosition, onTransfer }: LessonOpeningProps) {
  const joined = observation?.kind === 'sum' && observation.joined;
  const { kr, ind, qs, amplitude, phase, versusCrossing } = sidePhasors(r);
  const equal = Math.abs(kr - 1) < 1e-10;
  const twice = Math.abs(kr - 2) < 1e-10;
  const place = (radius: number, join = joined) => setPosition(radius, { kind: 'sum', joined: join });
  return <div className="opening-story">
    <div className="story-pair phase-sum">
      <div className="story-stage">
        <SumDiagram r={r} joined={joined} />
        <div className="story-choices" role="group" aria-label="相量相加的画法">
          <button type="button" aria-pressed={!joined} onClick={() => place(r, false)}>共用起点</button>
          <button type="button" aria-pressed={joined} onClick={() => place(r, true)}>首尾相接</button>
        </div>
      </div>
      <div className="story-copy">
        <ProbePosition r={r}/>
        <div className="story-control">
          <label>探针距离 <output>{(100 * r).toFixed(2)} cm</output>
            <input aria-label="正侧面探针距离" type="range" min=".05" max=".8" step=".001" value={r}
              aria-valuetext={(100 * r).toFixed(2) + ' 厘米'} onChange={e => place(+e.target.value)}/>
          </label>
          <div role="group" aria-label="选择侧面探针距离">
            {stations.map(([x, label]) => <button type="button" key={x} aria-pressed={x === r}
              onClick={() => place(x)}>{label}</button>)}
          </div>
        </div>
        <div className="sum-values">
          <span>三支箭头的长度之和 <b>{(1 + ind + qs).toFixed(3)}</b></span>
          <span>合成场与辐射项的幅度比 <b>{joined ? amplitude.toFixed(3) : '？'}</b></span>
        </div>
        <div aria-live="polite">
          <strong className="story-result">{!joined
            ? equal ? '三支箭头等长，合起来呢？' : '先选“等长处”，再试着相加。'
            : equal ? '只剩一支向下的箭头。' : '合成场相对辐射项落后 ' + Math.abs(phase).toFixed(1) + '°。'}</strong>
          <p>{!joined
            ? equal ? '点“首尾相接”。箭头只平移，不旋转。比较向右和向左的两段各走了多远。'
              : '向右的辐射项定为 1。切换探针位置，看看另外两项相对它怎样变化。'
            : equal ? '向右走一步，向下走一步，再向左走一步。起点与终点之间只差向下的一步。只保留辐射项，长度碰巧对了，相位却差了 90°。'
            : twice ? '辐射项长 1，反向的准静态项长 1/4，感应项向下走了 1/2。现在的 1 代表当地辐射项，比等长处小了一半。'
              : '实心点是起点，空心圆标出终点。试试 0.10 λ 和 0.20 λ，终点在哪一侧？'}</p>
        </div>
      </div>
    </div>
    <p className="story-caption">测量示意图中的电流元和探针已放大。三支箭头都描述同一方向的电场，朝向表示相位。每换一个位置，都把当地辐射项的长度重新定为 1。</p>
    <details>
      <summary>合成场和辐射项一样长，探针记录的波形也一样吗？</summary>
      <PhaseTrace r={r} atEqual={() => place(equalRadius, true)}/>
    </details>
    <details>
      <summary>相邻两项为什么总差四分之一圈？</summary>
      <p>记 k = 2π/λ。把电场三项都除以当地的辐射项，公共的传播相位消去了。从辐射项到感应项，再到准静态项，每一步都乘以 1/(jkr)。</p>
      <Formula display tex="1\quad\xrightarrow{\ \times\,1/(jkr)\ }\quad-\frac{j}{kr}\quad\xrightarrow{\ \times\,1/(jkr)\ }\quad-\frac{1}{(kr)^2}" />
      <p>取时间因子 <Formula tex="e^{j\omega t}"/>。乘以 −j 把箭头顺时针旋转 90°，除以 kr 改变它的长度。只有 kr = 1 时，旋转前后长度不变。下面的完整推导会从电流元的矢量磁位算出这三项。</p>
    </details>
    <details>
      <summary>从等长处再走远一倍，探针的实际读数会减半吗？</summary>
      <p>先猜一次，再切换两个位置。图上每次都把当地辐射项画成 1，真实的辐射项却随距离按 1/r 衰减。要比较不同地点，两处必须共用一个参照。</p>
      <div className="story-choices">
        <button type="button" aria-pressed={equal} onClick={() => place(equalRadius, true)}>等长处</button>
        <button type="button" aria-pressed={twice} onClick={() => place(equalRadius * 2, true)}>距离加倍</button>
      </div>
      <p role="status">当前 kr = {kr.toFixed(3)}。先取图中的合成长度 {amplitude.toFixed(3)}，再乘以辐射项相对等长处的倍数 {Number((1 / kr).toFixed(3))}。实际场幅为等长处的 <b>{(100 * versusCrossing).toFixed(1)}%</b>。</p>
      <Formula display tex="\frac{|E_\theta(r)|}{|E_\theta(1/k)|}=\frac{1}{kr}\sqrt{\left(1-\frac{1}{(kr)^2}\right)^2+\frac{1}{(kr)^2}}" />
    </details>
    {onTransfer && <button className="story-repeat transfer-link" type="button" onClick={() => onTransfer(r)}>
      在 S2 看同一位置的电场线 <ArrowRight size={15}/></button>}
  </div>;
}
