import { adjacentProjection, phaseFromRuler } from './arrayExperiment.ts';
import { useProbeTrack } from './useProbeTrack.ts';

const gold = '#ffca87', cyan = '#81f2d8', ink = '#def5ed', grid = '#91bdb98c';
const lambda = 216, a = 44, b = a + lambda / 2, base = 161, ruler = 264;
const wave = Array.from({ length: 217 }, (_, x) =>
  (ruler + x) + ',' + (103 - 38 * Math.sin(2 * Math.PI * x / lambda)).toFixed(2)).join(' ');
const stops = ['正前方', '多走 λ/8', '多走 λ/4', '多走 λ/2'];

export function ArrayPath({ psi, set }: { psi: number; set: (angle: number) => void }) {
  const { theta, extra, hx, hy } = adjacentProjection(psi);
  const h = a + lambda * hx, y = base - lambda * hy;
  const mark = ruler + lambda * extra;
  const track = useProbeTrack(e => {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    set(phaseFromRuler((p.x - ruler) / lambda));
  });
  const label = psi === 0 ? '0' : psi === 45 ? 'λ/8' : psi === 90 ? 'λ/4' :
    psi === 135 ? '3λ/8' : psi === 180 ? 'λ/2' : extra.toFixed(3) + ' λ';
  return <div className="path-proof">
    <svg viewBox="0 0 506 238" className="array-path" role="img"
      aria-label={'相邻天线 A 和 B 相距半个波长。向右偏 ' + theta.toFixed(2) +
        ' 度，A 比 B 多走 ' + label + '，B 的相位超前 A ' + psi + ' 度。'}>
      <path d="M244 18V221" stroke={grid}/>
      <g fontSize="17" fill={ink}>
        <text x="17" y="29">观察角 θ　<tspan fill={gold}>{theta.toFixed(2)}°</tspan></text>
        <text x="264" y="29">相位差 ψ　<tspan fill={gold}>{psi}°</tspan></text>
      </g>
      <g fill="none" stroke={grid} strokeWidth="1.5">
        <path d="M44 58V161H152" strokeDasharray="4 4" />
        <path d={'M' + h + ' ' + y + 'L' + b + ' ' + base} stroke={ink} strokeDasharray="4 4"/>
        <path d="M44 196v8m0 -4h108m0 -4v8" />
        {psi > 10 && <path d={'M44 129 A32 32 0 0 1 ' + (a + 32 * extra * 2) +
          ' ' + (base - 32 * Math.cos(theta * Math.PI / 180))} stroke={gold}/>}
      </g>
      {[[h, y], [b, base]].map(([x0, y0], i) => <g key={i}
        transform={'translate(' + x0 + ' ' + y0 + ') rotate(' + theta + ')'}>
        <path d="M0 0V-70m-5 9 5-9 5 9" stroke={cyan} strokeWidth="2.5" fill="none" />
        {i === 0 && psi < 177 && <path d="M0 -9H9V0" fill="none" stroke={ink}/>}
      </g>)}
      <path d={'M' + a + ' ' + base + 'L' + h + ' ' + y} stroke={gold} strokeWidth="4"/>
      {[a,b].map((x,i) => <g key={x}>
        <circle cx={x} cy={base} r="5" fill={cyan} stroke="#0e3035"/>
        <text x={x} y="185" fill={ink} textAnchor="middle" fontSize="16">{i ? 'B' : 'A'}</text>
      </g>)}
      <g fill={ink} fontSize="16" textAnchor="middle">
        <text x="98" y="224">d = λ/2</text>
        <text x={ruler} y="185">0</text><text x={ruler + lambda/2} y="185">λ/2</text>
        <text x={ruler + lambda} y="185">λ</text>
        <text x={ruler + lambda/2} y="222" fill={gold}>多走 {label}</text>
      </g>
      <path d="M264 103H480M264 161H480" stroke={grid}/>
      {Array.from({length: 9}, (_,i) => <path key={i} d={'M' + (ruler + i * lambda / 8) + ' 52v114'}
        stroke={grid} strokeDasharray={i % 4 === 0 ? 'none' : '3 4'}/>)}
      <polyline points={wave} stroke={cyan} strokeWidth="2" fill="none"/>
      <path d={'M264 161H' + mark} stroke={gold} strokeWidth="4"/>
      <path d={'M' + mark + ' 161V' + (103 - 38 * Math.sin(psi * Math.PI / 180))} stroke={gold} strokeDasharray="4 3"/>
      <circle cx={mark} cy="161" r="8" fill={gold} stroke="#11363d" strokeWidth="2"/>
      <g {...track} style={{cursor:'ew-resize'}}>
        <rect x="248" y="47" width="143" height="145" fill="transparent"/>
      </g>
    </svg>
    <div className="story-choices" role="group" aria-label="比较相邻两副天线的路程差">
      {[0,45,90,180].map((angle, i) => <button type="button" key={angle} aria-pressed={psi === angle}
        onClick={() => set(angle)}>{stops[i]}</button>)}
    </div>
    <p>{psi === 0 ? '沿法线看，两段路一样长。把金点向右拖一格，看看左边多了哪一段。' :
      'A 多走了 ' + label + '，所以 B 的相位比 A 超前 ' + psi + '°。' +
      (psi === 45 ? '金线正好占一格。一个波长有八格，一整圈也就分成了八份。' :
        psi === 180 ? '沿阵列方向看，A 发出的波要先走到 B 的位置，路程差已经达到上限。' :
        '左图和右图的金线一样长。每多走一个波长，相位就多落后一整圈。')}</p>
  </div>;
}
