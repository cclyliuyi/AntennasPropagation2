import { useId, type PointerEvent } from 'react';
import { useProbeTrack } from './useProbeTrack.ts';
import { sampleAt, sampleScan, scanPosition } from './sampling.ts';

const colors = ['#85f5dc', '#ffca86'] as const;
const line = '#add8d460';
const xPos = (x: number) => 119 + 69 * x;

function IncidentWave({ angle, time, color }: { angle: number; time: number; color: string }) {
  const id = useId();
  return <g>
    <defs><clipPath id={id}><circle r="33" /></clipPath></defs>
    <circle r="33" stroke={line} fill="#0a2c33"/>
    <path d="M0 -36V36" stroke="#c6e8e2" strokeDasharray="2 4" opacity=".6"/>
    <g transform={'rotate(' + angle + ')'} clipPath={'url(#' + id + ')'}>
      {[-2,-1,0,1,2].map(i =>
        <path key={i} d={'M-34 ' + (i + time - .25) * 35 + 'h68'} stroke={color} opacity=".48" strokeWidth="2.5"/>)}
      <path d="M0 -22V23m-6 -10L0 23l6 -10" stroke={color} fill="none" strokeWidth="3" strokeLinejoin="round"/>
    </g>
  </g>;
}

export function SamplingDiagram({ theta, t, extra, reveal, move }: {
  theta: number; t: number; extra: number | null; reveal: boolean;
  move: (x: number) => void;
}) {
  const { base, added } = sampleScan(theta, t, extra);
  const samples = added ? [...base, added] : base;
  function drag(e: PointerEvent<SVGGElement>, tap: boolean) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const value = (p.x - xPos(0)) / 69;
    // Give a tap on the empty end station a finger-sized target. During a
    // drag keep the full 0.05-wavelength resolution all the way to the edge.
    move(tap && value > 4.8 ? 5 : scanPosition(value));
  }
  const track = useProbeTrack(drag);
  const label = added ? '，补测位置 ' + added.x + ' λ' : '';
  return <svg viewBox="0 0 500 330" className="moving-field sampling-diagram" role="img"
    aria-label={'同频等幅平面波分别从正负 ' + theta + ' 度入射。五个采样点相距一个波长' + label +
      '。圆点是瞬时采样，' + (reveal ? '实线是连续场。' : '连续场已隐藏。')}>
    <g fill="#deefeb" fontSize="15.5">
      <text x="18" y="26">来向</text>
      <text x="106" y="26">沿扫描线的位置 x</text>
      <text x="482" y="26" textAnchor="end">{reveal ? '实线 · 模型' : '圆点 · 采样'}</text>
    </g>
    <path d="M119 48H464" stroke={line} strokeWidth="2"/>
    {[0,1,2,3,4,5].map(x => <g key={x} transform={'translate(' + xPos(x) + ' 48)'} opacity={x === 5 && extra !== 5 ? .38 : 1}>
      <path d="M0 6V226" stroke={line} strokeDasharray="3 4" />
      <rect x="-4.5" y="-5" width="9" height="10" rx="2" fill={x === 5 ? 'none' : '#c2e0db'} stroke="#deefeb" />
      <text y="253" textAnchor="middle" fontSize="15" fill="#deefeb">{x === 0 ? '0' : (x > 1 ? x : '') + 'λ'}</text>
    </g>)}
    {added && <g transform={'translate(' + xPos(added.x) + ' 48)'}>
      <path d="M0 5V226" stroke="#fff6d6" strokeWidth="1.4" strokeDasharray="4 3"/>
      <path d="M0 -8l8 8-8 8-8 -8z" fill="#fff6d6" stroke="#12373c" strokeWidth="1.6"/>
    </g>}
    {(['a','b'] as const).map((key, i) => {
      const color = colors[i];
      const baseline = 111 + i * 117;
      const points = reveal ? Array.from({ length: 261 }, (_, j) => {
        const x = j / 52;
        return xPos(x).toFixed(2) + ',' + (-42 * sampleAt(x, t, theta)[key]).toFixed(2);
      }).join(' ') : '';
      return <g key={key} transform={'translate(0 ' + baseline + ')'}>
        <g transform="translate(45 -8)">
          <IncidentWave angle={i ? -theta : theta} color={color} time={t}/>
        </g>
        <text x="45" y="47" fill={color} fontSize="17" textAnchor="middle">{i ? 'B　−' : 'A　+'}{theta}°</text>
        <g fill="#c7dfde" textAnchor="end" fontSize="13">
          <text x="102" y="-37">+1</text>
          <text x="102" y="5">0</text>
          <text x="102" y="47">−1</text>
        </g>
        <path d="M110 0H478" stroke="#b9dedb9c" strokeWidth="1.1" />
        <path d="M110 -42H478M110 42H478" stroke={line} opacity=".6" strokeDasharray="2 5"/>
        {reveal && <polyline stroke={color} fill="none" strokeWidth="2.25" points={points}/>}
        {samples.map(s => <g key={s === added ? 'extra' : s.x} transform={'translate(' + xPos(s.x) + ' 0)'}>
          <path d={'M0 0V' + -42 * s[key]} stroke={color} strokeWidth="2.5"/>
          <circle cy={-42 * s[key]} r={s === added ? 7 : 5.5} fill={color}
            stroke={s === added ? '#fffbea' : '#10333b'} strokeWidth={s === added ? 2.4 : 1.4}/>
        </g>)}
      </g>;
    })}
    <g className="extra-probe" {...track}>
      <title>在扫描线任意位置点击或拖动，补测一处</title>
      <rect x="108" y="33" width="383" height="274" fill="transparent"/>
    </g>
  </svg>;
}
