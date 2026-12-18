import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { solveYagi, YAGI_PRESETS, type YagiResult } from '../../kernel/wire/yagi.ts';
import { currentPhase, type S5State } from '../../components/ch04/S5YagiStudio.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { CurrentArrow, degrees, LengthOrAngle, blue, ink, muted, orange, paper, rule } from './TrialFigure.tsx';

type Layout = 'single' | 'with_reflector' | 'with_director' | 'yagi3';
const isolated = solveYagi(YAGI_PRESETS.single.elements, {aLambda:.003});

export function smallYagi(layout: Layout, length: number) {
  const { elements, aLambda } = YAGI_PRESETS[layout];
  const config: S5State = {
    elements: elements.map(e => e.x < 0 ? {...e, L:length} : {...e}), aLambda, foldedDriven:false, z0:50,
  };
  const result = solveYagi(config.elements, config);
  // Same radiated power and range. Directivity, not a per-plot normalization, sets the scale.
  const power = (i: number) => result.directivity * result.ePlane[i].mag ** 2 / isolated.directivity;
  return { config, result, back: power(180), front: power(0) };
}

function outline(result: YagiResult) {
  return result.ePlane.map(({angleDeg, mag}) => {
    const angle = angleDeg * degrees;
    const radius = 56 * mag * Math.sqrt(result.directivity / isolated.directivity);
    return (171 + radius*Math.cos(angle)).toFixed(2)+','+(110 - radius*Math.sin(angle)).toFixed(2);
  }).join(' ');
}

const singleContour = outline(isolated);
const Directivity = memo(function Directivity({ reading }: {reading: ReturnType<typeof smallYagi>}) {
  const {result, front, back} = reading;
  return <div className="ya-polar">
    <svg viewBox="0 0 342 245" role="img" aria-label={'前后功率密度分别为单振子的 '+front.toFixed(2)+' 倍、'+back.toFixed(2)+' 倍'}>
      <text x="171" y="18" fill={ink}>方向图 · 振子所在平面</text>
      {[56,112].map(r => <circle key={r} cx="171" cy="110" r={r} stroke={rule} fill="none" strokeDasharray="2 4" clipPath="inset(12% 0 12% 0)"/>)}
      <path d="M12 110H330 M171 30V190" fill="none" stroke={rule}/>
      <polygon points={outline(result)} fill={blue} fillOpacity=".14" stroke={blue} strokeWidth="2.2"/>
      {result.elements.length > 1 && <polygon points={singleContour} fill="none" stroke={muted} strokeWidth="1.4" strokeDasharray="4 4"/>}
      {[back,front].map((r,i) => <g key={i}>
        <circle cy="110" cx={171+(i?1:-1)*56*Math.sqrt(r)} r="4.5" fill={orange} stroke={paper} strokeWidth="1.5"/>
        <text x={i?264:78} y="216" fill={muted}>{i?'前方 →':'← 后方'}</text>
        <text x={i?264:78} y="237" fill={ink} fontSize="18" fontWeight="650">{r.toFixed(2)} 倍</text>
      </g>)}
    </svg>
  </div>;
});

// Show the instantaneous centre currents. A moving dot locates the same instant on every trace.
function CurrentClock({ result }: {result:YagiResult}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(ref);
  const reduced = usePrefersReducedMotion();
  const [playing, run] = useState(!reduced);
  const [phase, set] = useState(180);
  useEffect(()=>{
    if (!playing || !visible) return;
    let start = performance.now();
    let id = 0;
    function frame(t:number) {
      if (t - start >= 30) {
        const step = Math.min(100,t-start)*.06;
        start = t;
        set(old=>(old+step)%360);
      }
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[playing,visible]);
  // Keep the reference positive crest at the centre so lead and lag read left to right.
  const axes = useMemo(()=>result.elements.map(e => {
    const color = e.driven ? orange : blue;
    const name = e.driven ? '有源振子' : '后杆';
    const value = (phase:number)=>e.iRelMag*Math.cos((phase-180+e.iRelPhaseDeg)*degrees);
    const path = Array.from({length:121},(_,i)=>(i*2.4).toFixed(1)+','+(-value(i*3)*21).toFixed(2)).join(' ');
    return {e,color,name,value,path,x:195+e.x*192};
  }),[result]);
  return <div ref={ref} className="ya-clock">
    <svg viewBox="0 0 342 245" aria-hidden="true">
      <text x="171" y="18" fill={ink}>杆中央的电流</text>
      <path d="M147 144v9m0 -4h48m0 -5v9" stroke={muted}/>
      <text x="171" y="170" fill={muted}>间距 0.25 λ</text>
      {axes.length===1 && <g>
        <path d="M147 34v96" stroke={rule} strokeWidth="3" strokeDasharray="4 4"/>
        <text x="76" y="87" fill={muted}>后杆位置</text>
      </g>}
      {axes.map(({e,color,name,value,x})=>{
        const h = 96*e.L;
        const labelX = e.driven ? 266 : 76;
        return <g key={x}>
          <path d={'M'+x+' '+(82-h)+'v'+2*h} stroke={color} strokeWidth="5" strokeLinecap="round"/>
          <circle cx={x} cy="82" r={e.driven?6:3} fill={paper} stroke={color} strokeWidth="2" />
          <CurrentArrow x={x+(e.driven?14:-14)} from={82} to={82-36*value(phase)} color={color}/>
          <text x={labelX} y="76" fill={color} fontWeight="650">{name}</text>
          <text x={labelX} y="97" fill={ink}>{e.L.toFixed(e.driven?2:3)} λ</text>
        </g>;
      })}
      <g transform="translate(27 211)">
        <path d="M0 0H288 M144 -24V24" stroke={rule}/>
        {axes.map(({e,color,path})=> <polyline key={e.index} points={path} fill="none" stroke={color} strokeWidth="2"/>)}
        <path d={'M'+phase*.8+' -25v50'} stroke={muted} strokeDasharray="2 2"/>
        {axes.map(({e,color,value})=> <circle key={e.index} cx={phase*.8} cy={-21*value(phase)} r="4" fill={color} stroke={paper} />)}
      </g>
    </svg>
    <div className="ya-time">
      <button type="button" onClick={()=>run(!playing)}>{playing?<Pause size={13}/>:<Play size={13}/>}{playing?'暂停':'慢放'}</button>
      <input type="range" aria-label="观察一个周期内的电流" min="0" max="360" step="1" value={Math.round(phase)}
        aria-valuetext={'周期的 '+(phase/3.6).toFixed(0)+'%'} onChange={e=>{run(false);set(e.target.valueAsNumber)}} />
      <span>一周期</span>
    </div>
    <div className="ya-peaks">
      <span>停在正峰</span>
      {axes.map(({e,color,name}) => <button key={name} type="button"
        aria-label={'停在'+name+'的电流正峰'} style={{color}}
        onClick={()=>{run(false);set(180-e.iRelPhaseDeg)}}>{name}</button>)}
    </div>
  </div>;
}

export function YagiTrial() {
  const [installed, install] = useState(false);
  const [length, setLength] = useState(.50);
  const reading = useMemo(()=>smallYagi(installed?'with_reflector':'single',length),[installed,length]);
  const {result,front,back} = reading;
  const rear = result.elements.find(e=>!e.driven);
  return <figure className="wt-trial ya-start" data-no-math="true">
    <figcaption>后面放一根没接线的金属杆，前方会变强吗？</figcaption>
    <p>右边是发射塔的方向。先不动杆长，放入后杆，比较前后读数。再把两根杆的电流分别停在正峰，看谁先到。</p>
    <div className="wt-controls">
      <button type="button" className="wt-act" onClick={()=>install(!installed)}>{installed?'取下后杆':'放入后杆'}</button>
      <LengthOrAngle name="左杆总长" min={.40} max={.56} step={.005} value={length} display={length.toFixed(3)+' λ'}
        labels={['0.40 λ','0.48 λ','0.56 λ']} change={l=>{install(true);setLength(l)}}/>
    </div>
    <div className="ya-split">
      <CurrentClock result={result}/>
      <Directivity reading={reading}/>
    </div>
    <div className="wt-result ya-display" role="status">
      {rear ? <>
        后杆电流幅度是有源振子的 <b>{rear.iRelMag.toFixed(2)} 倍</b>，相位<b>{currentPhase(rear)}</b>。
        {Math.abs(front-back)<.02 ? '两边几乎一样强。再缩短一点，哪边更强？' :
          front>back ? '前方更强。把后杆缩短到 0.44 λ，结果会反过来吗？' :
          '现在后方更强。只把杆长改回 0.50 λ，再看前后读数。'}
      </> : '只有橙色振子接电源，两个方向的读数相同。'}
    </div>
    <div className="wt-note">波峰越靠左，电流越早达到正峰。方向图半径表示场幅，虚线为单振子。两侧的功率密度以单振子为 1，比较时保持总辐射功率和距离相同。</div>
  </figure>;
}
