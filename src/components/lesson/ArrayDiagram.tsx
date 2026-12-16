import { useMemo, type PointerEvent } from 'react';
import { rotaryDrag } from './rotaryDrag.ts';
import { chainLayout, lookFromPhase, phaseFromLook, uniformAmplitude } from './arrayExperiment.ts';

const deg = Math.PI / 180;
const ink = '#def5ed', cyan = '#78f1d3', gold = '#ffca87', grid = '#91bdb97d';
const cx = 240, cy = 147, radius = 116;
const eight = Array.from({ length: 8 }, (_, i) => i);
const ray = (angle: number, r: number) => [
  cx + r * Math.sin(angle * deg), cy - r * Math.cos(angle * deg),
];

function traceLobes(count: number) {
  return Array.from({ length: 541 }, (_, i) => {
    const angle = i / 3 - 90;
    const magnitude = count * uniformAmplitude(count, phaseFromLook(angle)) / 8;
    return ray(angle, radius * magnitude).map(n => n.toFixed(2)).join(',');
  }).join(' ');
}

function Arrow({ len, color, width = 2 }: { len: number; color: string; width?: number }) {
  if (len < .2) return null;
  const head = Math.min(8, .42 * len), side = .53 * head;
  return <>
    <path d={'M0 0H' + (len - .8 * head)} stroke={color} strokeWidth={width} />
    <path d={'M' + len + ' 0l-' + head + ' ' + side + 'v-' + 2 * side + 'z'} fill={color}/>
  </>;
}

function Chain({ psi, count }: { psi: number; count: number }) {
  const { points, point, x0, y0, endX, endY, scale, length, angle, collinear, offset, closed, separateLast } = chainLayout(psi, count);
  return <g>
    <path d="M16 218H464" stroke="#c9eee23b" />
    <g fill={ink} fontSize="15">
      <text x="16" y="252">首尾相接</text>
      <circle cx="22" cy="282" r="4" fill="#0e3840" stroke={ink} strokeWidth="2"/>
      <text x="36" y="287">起点</text>
      <circle cx="22" cy="309" r="4" fill={gold}/>
      <text x="36" y="314">终点</text>
      <text x="16" y="351" fill={gold}>{closed ? '首尾重合' : '合成场'}</text>
    </g>
    {closed && <polygon points={points.slice(0, count).map((_, i) => point(i).join(',')).join(' ')}
      fill="#81eedc17" />}
    {eight.map(i => <g key={i} transform={'translate(' + point(i).join(' ') + ') rotate(' + -i * psi + ')'}>
      {i < count ? <Arrow len={scale} color={cyan} width={2.6}/> :
        <g fill="none" stroke="#d5eaeac7" strokeWidth="2">
          {separateLast && <path d={'M0 0v11M' + scale + ' 0v11'} stroke={grid} strokeWidth="1.4"/>}
          <g transform={separateLast ? 'translate(0 11)' : undefined}>
            <path d={'M0 0H' + scale} strokeDasharray="4 4"/>
            <path d={'M' + (scale - 7) + ' -4l7 4-7 4'}/>
          </g>
        </g>}
    </g>)}
    {!closed && <g>
      {collinear && <path stroke={grid} strokeDasharray="3 3" d={'M' + x0 + ' ' + y0 + 'v' + offset + 'M' + endX + ' ' + endY + 'v' + offset}/>}
      <g transform={'translate(' + x0 + ' ' + (y0 + offset) + ') rotate(' + angle + ')'}>
        <Arrow len={length} color={gold} width={3.2} />
      </g>
    </g>}
    <circle cx={x0} cy={y0} r={closed ? 8 : 5} fill="#10383f" stroke={ink} strokeWidth="2"/>
    <circle cx={endX} cy={endY} r={4} fill={gold}/>
  </g>;
}

export function ArrayDiagram({ psi, count, set }: {
  psi: number; count: number; set: (value: number) => void;
}) {
  const lobes = useMemo(() => traceLobes(count), [count]);
  const theta = lookFromPhase(psi);
  const [x, y] = ray(theta, radius);
  const [u, v] = ray(theta, radius * count * uniformAmplitude(count, psi) / 8);

  function drag(e: PointerEvent<SVGGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const angle = Math.atan2(Math.max(0, p.x - cx), Math.max(0, cy - p.y));
    const psiAtPoint = 180 * Math.sin(angle);
    const zero = Math.round(psiAtPoint * count / 360) * 360 / count;
    // Snap only to reachable integer-degree nulls. The slider still exposes every degree.
    set(Number.isInteger(zero) && zero <= 180 && Math.abs(zero - psiAtPoint) < 3 ? zero : Math.round(psiAtPoint));
  }

  return <svg className="moving-field array-plot" viewBox="0 0 480 382" role="img"
    aria-label={count + ' 副等幅天线。观察方向偏离法线 ' + theta.toFixed(2) +
      ' 度，相邻场的相位差 ' + psi + ' 度。上图为相对八副同向时的远场幅度，下图为相量相加。'}>
    <g stroke={grid} fill="none">
      {[.5, 1].map(r => <path key={r} d={'M' + (cx - r * radius) + ' ' + cy + 'a' + r * radius + ' ' + r * radius + ' 0 0 1 ' + 2 * r * radius + ' 0'} strokeDasharray={r === 1 ? 'none' : '3 4'}/>)}
      {[-90,-60,-30,0,30,60,90].map(t => <path key={t} d={'M240 147L' + ray(t, radius).join(' ')} strokeDasharray="3 4" />)}
    </g>
    <g fill={ink} fontSize="14" textAnchor="middle">
      {[0, 30, 60, 90].map(t => <text key={t} x={ray(t, 135)[0]} y={ray(t, 135)[1]+6}>{t}°</text>)}
    </g>
    <polyline points={lobes} fill="#65fbd427" stroke={cyan} strokeWidth="1.9" />
    <g fill={ink} fontSize="15">
      <text x="16" y="32">观察角 θ</text>
      <text x="16" y="58" fill={gold} fontSize="22">{theta.toFixed(2)}°</text>
      <text x="16" y="98" fill={cyan}>远场幅度</text>
      <text x="464" y="32" textAnchor="end">相位差 ψ</text>
      <text x="464" y="58" textAnchor="end" fill={gold} fontSize="22">{psi}°</text>
      <text x="16" y="152">阵元</text>
      <text x="16" y="197">到达相位</text>
    </g>
    {eight.map(i => {
      const active = i < count;
      const xEl = cx + (i - 3.5) * 25, xArrow = cx + (i - 3.5) * 39;
      return <g key={i} opacity={active ? 1 : .32}>
        <path d={'M' + xEl + ' 151L' + xArrow + ' 175'} stroke={grid} />
        <circle cx={xEl} cy={cy} r={5} stroke={ink} fill={active ? cyan : 'none'}/>
        <g transform={'translate(' + xArrow + ' 192) rotate(' + -i * psi + ')'}>
          <circle r="16" fill="#102f35" stroke={grid}/>
          {active ? <Arrow len={14} width={2.2} color={cyan}/> : <path d="M-8 0H8" stroke={ink}/>}
        </g>
      </g>;
    })}
    <path d={'M240 147L' + x + ' ' + y} stroke={gold} strokeWidth="1.6" />
    <circle cx={u} cy={v} r="4" fill={cyan} stroke="#0d3237"/>
    <circle cx={x} cy={y} r="8" fill={gold} stroke="#123840" strokeWidth="2"/>
    <g ref={rotaryDrag} className="look-handle" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}>
      <path d="M240 31 A116 116 0 0 1 356 147" fill="none" stroke="transparent" strokeWidth="42" />
      <path d="M240 147V31A116 116 0 0 1 356 147Z" fill="transparent"/>
    </g>
    <Chain psi={psi} count={count}/>
  </svg>;
}
