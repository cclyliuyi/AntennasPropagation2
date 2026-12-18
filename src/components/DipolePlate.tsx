import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUp, Move, Pause, Play } from 'lucide-react';
import { scrollToChapterTarget } from '../chapters/scrollToChapterTarget.ts';
import { dipoleReading, reflectedFraction } from '../kernel/dipolePlate.ts';
import { useElementVisible, usePrefersReducedMotion } from '../hooks/useElementVisible.ts';
import { DipoleSurface } from './DipoleSurface.tsx';
import { Formula } from './Formula.tsx';
import '../styles/dipolePlate.css';

const pct = (x:number) => (100*x).toFixed(1)+'%';

export function CurrentSketch({gamma}:{gamma:number}) {
  const metal = useId();
  const angle = gamma*Math.PI/360;
  const dx = 66*Math.cos(angle), dy = 66*Math.sin(angle);
  return <svg className="dip-sketch" viewBox="0 0 400 316" role="img" aria-label={`两臂在 xz 平面张开 ${gamma}°，下臂电流流向馈点，上臂电流从馈点流出`}>
    <defs>
      <linearGradient id={metal} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fdd7a9"/><stop offset=".5" stopColor="#f2a063"/><stop offset="1" stopColor="#ad562c"/>
      </linearGradient>
    </defs>
    <g transform="translate(166 158)">
      {[68,130].map(r=><circle key={r} r={r} stroke="var(--wire-grid)" fill="none" strokeDasharray="2 4"/>)}
      {Array.from({length:72},(_,i)=><path key={i} transform={`rotate(${i*5})`} d={`M137 0 h${i%6?3:8}`} stroke="var(--wire-grid)"/>)}
      <path d="M0 -150V150 M-143 0H202" stroke="var(--wire-grid)" strokeDasharray="3 5"/>
      <g fill="var(--wire-ink)" fontFamily="Georgia" fontSize="20" fontStyle="italic">
        <text x="10" y="-140">z</text><text x="199" y="5">x</text>
      </g>
      <path d="M-102 -5H-3 M-102 5H-3" stroke="var(--wire-blue)" strokeWidth="2"/>
      <circle cx="-114" r="13" stroke="var(--wire-blue)" fill="var(--wire-paper)"/>
      <path d="M-122 0q4 -10 8 0t8 0" stroke="var(--wire-ink)" fill="none"/>
      {gamma>0 && <path d={`M0 0L${dx} ${-dy}A66 66 0 0 1 ${dx} ${dy}Z`} fill="var(--wire-tint)" stroke="var(--wire-blue)" strokeWidth="1.1"/>}
      {[-1,1].map(sign=><g key={sign} transform={`translate(0 ${sign*3}) rotate(${sign*gamma/2})`}>
        <rect x="3" y="-3" rx="3" width="127" height="6" fill={`url(#${metal})`}/>
        <circle cx="130" r="3.2" fill="var(--wire-copper)"/>
        {[22,51,80,108].map(t=><g key={t} transform={`translate(${t} ${sign*13}) scale(${-sign*Math.cos(t*Math.PI/260)} 1)`}>
          <path d="M-11 0H10 M4 -4L11 0L4 4" stroke="var(--wire-copper)" strokeWidth="2.6" fill="none" strokeLinecap="round"/>
        </g>)}
      </g>)}
      <circle r="6" stroke="var(--wire-copper)" strokeWidth="2" fill="var(--wire-paper)"/>
      {gamma>29 && <text x="43" y="7" fill="var(--wire-ink)" fontSize="23" fontFamily="Georgia" fontStyle="italic">γ</text>}
      <text x="-67" y="31" textAnchor="middle" fill="var(--wire-ink)" fontSize="17">馈线</text>
    </g>
  </svg>;
}

const stops = [
  { angle: 180, label: '拉直', title: '沿着导线一进一出，在空间里却同向。',
    text: '从馈点看，电流沿下臂流入、上臂流出。从空间看，这一瞬间两支箭头都指向上方。垂直于振子的各个方向辐射最强，沿振子轴线却测不到远场。' },
  { angle: 90, label: '直角', title: '一个方向，能代表整个空间吗？',
    text: '沿垂直于两臂所在平面的 y 轴观察，两臂的水平分量相消，竖直分量相加。场幅是拉直时的 0.707 倍，辐射强度恰好减半。换个方向，相位差也会变。把所有方向加起来，总辐射功率还剩 54.8%。' },
  { angle: 0, label: '并拢', title: '两根线都有电流，为什么远方一片寂静？',
    text: '在两臂重合的数学极限下，两股电流等大反向，到观察点的路程也相同。它们激发的远场处处相消。真实双线有间距，远处仍可能测到微弱的场。' },
];

function CompareCurves() {
  const [step,setStep] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const samples = useMemo(()=>Array.from({length:31},(_,i)=>dipoleReading(6*i)),[]);
  const active = samples[stops[step].angle/6];
  const y = (v:number)=>215-182*v;
  const x = (v:number)=>48+v*2;
  useEffect(()=>{
    const sections = Array.from(root.current!.querySelectorAll<HTMLElement>('article'));
    let frame = 0;
    const measure = ()=>{
      frame = 0;
      const rects = sections.map(s=>s.getBoundingClientRect());
      const focus = innerHeight*(innerWidth<=760?.72:.54);
      if (rects[0].top > innerHeight || rects[2].bottom < 0) return;
      setStep(Math.max(0,rects.filter(r=>r.top<=focus).length-1));
    };
    const schedule = ()=>{ if(!frame) frame=requestAnimationFrame(measure); };
    schedule();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
    };
  },[]);
  return <div className="dip-story" ref={root}>
    <div className="dip-chart">
      <div className="dip-key"><span>法向辐射强度</span><span>全空间辐射功率</span></div>
      <svg viewBox="0 0 450 254" role="img" aria-label="两条曲线均以拉直时的值为百分之百。直角时法向辐射强度为 50%，总功率为 54.8%。">
        {[0,.25,.5,.75,1].map(v=><g key={v}>
          <path d={`M48 ${y(v)}H408`} stroke="var(--c-binding)" strokeDasharray={v?'3 4':''}/>
          <text x="38" y={y(v)+4} textAnchor="end">{v*100}%</text>
          <text x={x(180*v)} y="237" textAnchor="middle">{v*180}°</text>
        </g>)}
        <path d={`M${x(active.gamma)} 25V215`} stroke="var(--c-caption)" strokeWidth="1" strokeDasharray="2 3"/>
        {(['total','normal'] as const).map((k,i)=><g key={k} stroke={i?'var(--c-copper)':'var(--c-pine)'} strokeWidth="2.6">
          <polyline points={samples.map(s=>[x(s.gamma),y(s[k])].join(',')).join(' ')} strokeDasharray={i?'5 4':''} fill="none"/>
          <circle cx={x(active.gamma)} cy={y(active[k])} r={i?3:5.5} fill="var(--c-sheet)"/>
        </g>)}
      </svg>
      <div className="dip-caption">γ = {active.gamma}°　·　法向 {pct(active.normal)}　·　全空间 {pct(active.total)}</div>
    </div>
    <div className="dip-passages">
      {stops.map((s,i)=><article key={s.angle} data-active={i===step}>
        <span>0{i+1}　/　{s.label}　{s.angle}°</span>
        <h4>{s.title}</h4>
        <p>{s.text}</p>
        {i===2 && <button type="button" className="dip-story-link" onClick={()=>scrollToChapterTarget('hertz-notes')}>延伸实验　/　赫兹如何寻找驻波？</button>}
        {i===1 && <Formula tex="U_y(\gamma)/U_y(180^\circ)=\sin^2(\gamma/2)"/>}
      </article>)}
    </div>
  </div>;
}

export const DipolePlate = memo(function DipolePlate({initialAngle,onAngle,onTransfer}:{initialAngle:number;onAngle:(angle:number)=>void;onTransfer:(angle:number)=>void}) {
  const [gamma,setGamma] = useState(initialAngle);
  const [playing,setPlaying] = useState(false);
  const elapsed = useRef(0);
  const reduced = usePrefersReducedMotion();
  const plate = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(plate);
  const metrics = useMemo(()=>dipoleReading(gamma),[gamma]);
  useEffect(() => {
    // Presets in the lesson can also change the angle while the plate is open.
    elapsed.current = 0;
    setPlaying(false);
    setGamma(initialAngle);
  }, [initialAngle]);
  useEffect(()=>{
    if(!visible || !playing || reduced) return;
    let frame = 0;
    const started = performance.now() - elapsed.current;
    const tick = (now:number)=>{
      elapsed.current = Math.max(0, now-started);
      const t = Math.min(1,elapsed.current/6000);
      setGamma(Math.round(90*(1+Math.cos(Math.PI*t))));
      if (t===1) { elapsed.current=0; setPlaying(false);onAngle(0); }
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[visible,playing,reduced]);
  function select(g:number){elapsed.current=0;setPlaying(false);setGamma(g);onAngle(g);}
  return <div className="wide dip-exhibit">
    <div className="dip-heading">
      <p>保持馈点电流不变，每臂长 λ/4。拖动张角，看看两股电流怎样共同塑造远场。</p>
    </div>
    <div className="dip-instrument" ref={plate}>
      <div className="dip-views">
        <div>
          <div className="dip-tag"><span>01</span>导线与电流 <small>x–z 平面</small></div>
          <CurrentSketch gamma={gamma}/>
        </div>
        <div>
          <div className="dip-tag"><span>02</span>远场幅度 <small><Move size={13}/> 拖动旋转</small></div>
          <DipoleSurface gamma={gamma}/>
        </div>
      </div>
      <div className="dip-controls">
        <label htmlFor="dip-angle">张角 γ <output>{gamma}°</output></label>
        <input id="dip-angle" type="range" min="0" max="180" value={gamma} aria-valuetext={gamma+'°'} onChange={e=>select(+e.target.value)}/>
        <div>
          {stops.map(s=><button key={s.angle} type="button" aria-pressed={s.angle===gamma} onClick={()=>select(s.angle)}>{s.label}</button>)}
          {!reduced && <button type="button" className="dip-play" aria-label={playing?'暂停合拢':'演示从拉直到并拢'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={15}/>:<Play size={15}/>} {playing?'暂停':'演示'}</button>}
        </div>
      </div>
    </div>
    <div className="dip-meters">
      <div>法向辐射强度 <b>{pct(metrics.normal)}</b></div>
      <div>总辐射功率 <b>{pct(metrics.total)}</b></div>
      <div>辐射电阻 <b>{metrics.rRadOhm.toFixed(2)} Ω</b></div>
    </div>
    <div className="dip-legend">橙色箭头表示同一瞬间的电流，曲面半径表示远场幅度，橙线标出 x–y 切面。虚线球面取拉直时的最大幅度，两个百分数各以拉直时的读数为基准。<button type="button" onClick={()=>{ setPlaying(false); onTransfer(gamma); }}>带入 S2 实验 <ArrowUp size={14}/></button></div>
    <CompareCurves/>
  </div>;
});

export function MatchExample() {
  const [x,setX] = useState(50);
  const [answer,setAnswer] = useState<boolean|null>(null);
  return <div className="dip-match">
    <span>思想实验　 /　 从辐射到端口</span>
    <h3>辐射电阻等于 50 Ω，就匹配了吗？</h3>
    <p>假设天线无损，接在 50 Ω 馈线上。固定辐射电阻为 50 Ω，给输入阻抗加上 50 Ω 的感抗，馈线里会有反射吗？</p>
    <div className="dip-options">
      {[false,true].map(v=><button type="button" key={String(v)} aria-pressed={v===answer} onClick={()=>{setAnswer(v);setX(50);}}>{v?'有反射':'无反射'}</button>)}
    </div>
    {answer!==null && <div aria-live="polite">
      <p>{answer?'判断正确。':'再看输入阻抗的虚部。'}当输入阻抗为 50 + j50 Ω 时，入射功率的 20% 被反射。拖动电抗，试着把反射降到零。</p>
      <label htmlFor="dip-reactance">输入电抗 X　{x} Ω</label>
      <input type="range" id="dip-reactance" min="-100" max="100" step="5" value={x} onChange={e=>setX(+e.target.value)}/>
      <div className="dip-energy"><div style={{width:pct(reflectedFraction(x))}}/></div>
      <div className="dip-energy-labels"><b>反射 {pct(reflectedFraction(x))}</b><b>天线吸收 {pct(1-reflectedFraction(x))}</b></div>
      <Formula tex="|\Gamma|^2=\left|\frac{Z_{\mathrm{in}}-Z_0}{Z_{\mathrm{in}}+Z_0}\right|^2=\frac{X^2}{100^2+X^2}"/>
      <p>这个例子单独指定了电抗。实际天线还要计入损耗，<Formula tex="Z_{\mathrm{in}}=R_{\mathrm{rad}}+R_{\mathrm{loss}}+\mathrm{j}X"/>。前面的辐射积分只能给出其中一项。</p>
    </div>}
  </div>;
}
