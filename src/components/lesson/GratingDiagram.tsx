import type { PointerEvent } from 'react';
import { useProbeTrack } from './useProbeTrack.ts';
import { beamAmplitude, dragCopy, gratingCount, gratingReading, phaseTurns, signedAngle } from './grating.ts';

const sea = 'var(--c-beam)', amber = 'var(--c-copper)', silver = 'var(--c-caption)', ink = 'var(--c-pine)';
const cx = 323, cy = 175, radius = 137;
const X = (u: number) => cx + u * radius;
const coords = (x: number, y: number) => x.toFixed(2) + ' ' + y.toFixed(2);
function path(n: number, at: (f: number) => string) {
  return 'M' + Array.from({ length: n + 1 }, (_, i) => at(i / n)).join('L');
}

type DiagramProps = { angle: number; spacing: number; setSpacing: (spacing: number) => void };
export function GratingDiagram({ angle, spacing, setSpacing }: DiagramProps) {
  const { main, left, copies } = gratingReading(angle, spacing);
  const move = (e: PointerEvent<SVGGElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    const screen = svg?.getScreenCTM();
    if (!screen || !svg) return;
    const point = svg.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;
    setSpacing(dragCopy(main, (point.matrixTransform(screen.inverse()).x - cx) / radius));
  };
  const polar = path(720, f => {
    const t = (f - .5) * Math.PI;
    const u = Math.sin(t);
    const r = radius * beamAmplitude(u, main, spacing);
    return coords(cx + u * r, cy - r * Math.cos(t));
  });
  const trace = (start: number, end: number) => path(480, f => {
    const u = start + (end - start) * f;
    return coords(X(u), 316 - 77 * beamAmplitude(u, main, spacing));
  });
  const others = copies.map(p => signedAngle(p.angle));
  const track = useProbeTrack((e, tap) => { if (!tap) move(e); });
  return <svg className="grating-plot" viewBox="0 0 500 365" role="img"
    aria-label={'指向 ' + signedAngle(angle) + '。' + (others.length ? '等高峰还在 ' + others.join('、') : '没有其他等高峰') +
      '。左侧第一个复制峰的方向余弦为 ' + left.toFixed(4) + '。'}>
    <g fill={ink}>
      <text x={19} y={36}>指向</text>
      <text x={19} y={64} fill={sea} fontSize={22}>{signedAngle(angle)}</text>
      <text x={19} y={103}>其他等高峰</text>
      {others.length ? others.map((a, i) =>
        <text key={i} x={19} y={132 + i * 26} fill={amber} fontSize={21}>{a}</text>
      ) : <text x={19} y={132} fill={silver} fontSize={19}>无</text>}
    </g>
    <g stroke={silver} opacity={.42} fill="none">
      {[.5, 1].map(t => <path key={t} d={'M' + X(-t) + ' ' + cy + ' A' + radius * t + ' ' + radius * t + ' 0 0 1 ' + X(t) + ' ' + cy} />)}
      {[-60, -30, 0, 30, 60].map(a => {
        const t = a * Math.PI / 180;
        return <path key={a} d={'M' + cx + ' ' + cy + 'L' + coords(X(Math.sin(t)), cy - radius * Math.cos(t))} strokeDasharray="3 4" />;
      })}
      <path d={'M' + X(-1) + ' ' + cy + 'H' + X(1)} />
    </g>
    <g textAnchor="middle" fill={silver} fontSize={14}>
      <text x={cx} y={26}>0°</text>
      <text x={X(-1)} y={166} textAnchor="end">−90°</text>
      <text x={X(1)} y={166} textAnchor="start">90°</text>
    </g>
    <path d={polar + 'Z'} fill={sea} fillOpacity={.16} stroke={sea} strokeLinejoin="round" strokeWidth={1.8} />
    {[{ m: 0, u: main }, ...copies].map(({ m, u }) => {
      const y = cy - radius * Math.sqrt(1 - u * u);
      const color = m ? amber : sea;
      return <g key={m}>
        <path d={'M' + cx + ' ' + cy + 'L' + coords(X(u), y)} stroke={color} strokeWidth={3}/>
        <circle cx={X(u)} cy={y} r={5} fill={color} />
        <path d={'M' + X(u) + ' ' + (y + 8) + 'V235'} stroke={color} strokeDasharray="3 5" opacity={.6} />
        <circle cx={X(u)} cy={239} r={4} fill={color}/>
      </g>;
    })}
    {Array.from({ length: gratingCount }, (_, i) => <rect key={i} fill={ink}
      x={cx + (i - 5.5) * spacing * 11 - 1.8} y={175} width={3.6} height={10} rx={1.3}/>)}
    <g fill={ink}>
      <text x={19} y={216} fill={amber}>拖动橙色峰</text>
      <text x={cx} y={216} textAnchor="middle">可见区</text>
    </g>
    <rect x={X(-1)} y={223} width={2 * radius} height={93} fill={sea} opacity={.09} />
    <g stroke={silver} opacity={.8}><path d="M26 316H479" />
      {[-1, 1].map(u => <line key={u} x1={X(u)} x2={X(u)} y1={223} y2={320} strokeDasharray="4 3" />)}
    </g>
    <g fill="none" strokeWidth={2} strokeLinejoin="round">
      <path d={trace(-2.16, -1)} stroke={silver} opacity={.58}/>
      <path d={trace(-1, 1)} stroke={sea}/>
      <path d={trace(1, 1.14)} stroke={silver} opacity={.58}/>
    </g>
    <g textAnchor="middle" fill={ink} fontSize={15}>
      {[-2, -1, 0, 1].map(u => <text key={u} x={X(u)} y={341}>{u}</text>)}
      <text x={X(-.5)} y={341} fill={silver}>u = sin θ</text>
    </g>
    <g className="grating-handle" {...track}>
      <path d={'M' + X(left) + ' 239V316'} stroke={amber} strokeWidth={2.5} />
      <circle cx={X(left)} cy={239} r={11} fill={amber} opacity={.24}/>
      <circle cx={X(left)} cy={239} r={6.5} fill={amber} />
      <rect x={X(left) - 23} y={218} width={46} height={98} fill="transparent"/>
    </g>
  </svg>;
}

export function PhaseRecords({ angle, spacing }: Pick<DiagramProps, 'angle' | 'spacing'>) {
  const { main, left, copies } = gratingReading(angle, spacing);
  const other = copies.find(p => p.m === -1);
  const rows = [{ angle, u: main }, other ?? { angle: -90, u: -1 }];
  return <>
    <svg viewBox="0 0 465 120" className="grating-records" role="img"
      aria-label={'前六个阵元的相位。两行' + (other ? '相同' : '不同')}>
      {rows.map((row, i) => <g key={i} fill={i ? amber : sea} transform={'translate(0,' + (32 + i * 56) + ')'}>
        <text x={90} y={6} textAnchor="end">{signedAngle(row.angle)}</text>
        {Array.from({ length: 6 }, (_, n) => {
          const turns = phaseTurns(n, row.u, spacing);
          return <g key={n} transform={'translate(' + (130 + n * 58) + ',0)'}>
            <circle r="21" fill="none" stroke={silver} strokeWidth="1.2" />
            <circle r="2.4"/>
            <path d="M0 1V-16M-4 -11L0 -16L4 -11" stroke={i ? amber : sea} fill="none"
              strokeWidth="2.6" strokeLinecap="round" transform={'rotate(' + (-360 * turns) + ')'} />
          </g>;
        })}
      </g>)}
    </svg>
    <p>{other ? '两行指针逐个重合。下排每往右走一格，都比上排少转整整一圈。' :
      '左侧等高峰还在可见区外。暂用 −90° 的来波作比较，第二根指针已经不同。'}
      相邻阵元的相位增量相差 {((main - Math.max(left, -1)) * spacing).toFixed(4)} 圈。</p>
  </>;
}
