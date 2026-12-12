import { memo, useState } from 'react';
import { mirrorWave } from '../kernel/mirrorWave.ts';
import { Formula } from './Formula.tsx';

const distances = Array.from({length:201},(_,i)=>i/200);
const plotX = (d:number)=>42+404*d;
const plotY = (amplitude:number)=>193-78*amplitude;

export const HertzNotebook = memo(function HertzNotebook() {
  const [x,setX] = useState(.5);
  const [mirror,setMirror] = useState(true);
  const [showH,setShowH] = useState(false);
  const reading = mirrorWave(x, mirror);
  return <div className="wide hertz-notes" id="hertz-notes">
    <div className="hertz-prose">
      <span>实验手记　/　卡尔斯鲁厄 · 1888</span>
      <h3>探针读数为零，波就消失了吗？</h3>
      <p>赫兹研究空气中的电磁波时，让波从金属板反射回来，在不同位置观察火花的变化。我们把这个问题搬到理想实验台上。</p>
      <p>让平面波垂直射向理想导体。距板半个波长处，电场探针读数为零。先想想还有什么解释，再试试移动探针、测量磁场，或移走反射板。</p>
      <div className="hertz-credit">据 H. Hertz, <i>On Electromagnetic Waves in Air and Their Reflection</i>（1888）。图中为单频平面波模型，读数以各自的入射场幅度为单位。<a href="https://www.hhi.fraunhofer.de/en/fraunhofer-hhi-the-institute/about-us/history-of-hhi/the-most-important-experiments-of-heinrich-hertz.html" target="_blank" rel="noreferrer">查阅实验年表 ↗</a></div>
    </div>
    <div className="hertz-lab">
      <div className="hertz-readings">
        <span>电场幅度　{reading.e.toFixed(2)}</span>
        {showH && <span>磁场幅度　{reading.h.toFixed(2)}</span>}
      </div>
      <svg viewBox="0 0 484 236" role="img" aria-label={`${mirror?'有':'无'}反射板。探针位置 ${x} 倍波长，电场幅度 ${reading.e.toFixed(2)}`}>
        {[0,.25,.5,.75,1].map(v=><g key={v}>
          <path d={`M42 ${plotY(v*2)}H446M${plotX(v)} 37V193`} stroke="var(--c-binding)" strokeDasharray="3 4"/>
          <text x="27" y={plotY(v*2)+4} textAnchor="end">{2*v}</text>
          <text x={plotX(v)} y="218" textAnchor="middle">{v}λ</text>
        </g>)}
        {mirror && <path d="M38 22V194" stroke="var(--c-caption)" strokeWidth="6"/>}
        <path d={`M${plotX(x)} 20V193`} stroke="var(--c-caption)" strokeDasharray="4 4"/>
        {(['e','h'] as const).map((k,i)=>(showH || !i) && <g key={k} stroke={i?'var(--c-copper)':'var(--c-pine)'} strokeWidth="3" fill="none">
          <polyline strokeDasharray={i?'7 4':''} points={distances.map(d=>[plotX(d),plotY(mirrorWave(d,mirror)[k])].join(',')).join(' ')}/>
          <circle cx={plotX(x)} cy={plotY(reading[k])} r={i?5:8} fill="var(--c-sheet)"/>
        </g>)}
      </svg>
      <label htmlFor="hertz-x">探针位置　{x.toFixed(2)} λ</label>
      <input id="hertz-x" type="range" min="0" max="1" step=".01" value={x} onChange={e=>setX(+e.target.value)}/>
      <div className="dip-options">
        <button type="button" aria-pressed={showH} onClick={()=>setShowH(!showH)}>磁场探针</button>
        <button type="button" onClick={()=>setMirror(!mirror)}>{mirror?'移走反射板':'放回反射板'}</button>
        <button type="button" onClick={()=>{setX(.5); setMirror(true); setShowH(false);}}>复位</button>
      </div>
      <p aria-live="polite">{!mirror?'只剩入射行波。移动探针，各处的幅度都一样。':showH?'电场波节与磁场波腹重合。一个探针的零读数，无法证明那里没有电磁场。':'实线表示电场幅度。沿横轴找一找，相邻两个零点相隔多远？'}</p>
      {mirror && showH && <Formula tex="|E|/E_0=2|\sin kx|,\quad |H|/H_0=2|\cos kx|"/>}
    </div>
  </div>;
});
