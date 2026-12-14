import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { accelerationProjection, chargeSample, reflectionSign, waveSample, type Boundary } from './radiation.ts';
import { plateX, probeDistance, probeX, railSpan } from './probeRail.ts';

const cyan='#76f6da', orange='#ffc27f', violet='#c6b5ff', ink='#eefaff';
const tau=2*Math.PI;
const n=(x:number)=>Number(x.toFixed(2));
const pct=(x:number)=>(100*Math.abs(x)).toFixed(1)+'%';
function local(e:PointerEvent<SVGGElement>){
  const matrix=e.currentTarget.getScreenCTM();
  return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null;
}

function Timeline({reflection=false, children}:{
  reflection?:boolean;children:(time:number)=>ReactNode;
}){
  const panel=useRef<HTMLDivElement>(null);
  const [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [time,set]=useState(()=>reflection?(playing?.58:2.125):0);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,last=0;
    const tick=(now:number)=>{
      if(!last)last=now;
      const dt=now-last;
      if(dt>=32){
        last=now;
        set(t=>t+Math.min(dt,80)/(reflection?2250:2650));
      }
      frame=requestAnimationFrame(tick);
    };
    const observer=new IntersectionObserver(([entry])=>{
      cancelAnimationFrame(frame);
      last=0;
      if(entry.isIntersecting)frame=requestAnimationFrame(tick);
    },{threshold:.1});
    observer.observe(panel.current!);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[playing,reflection]);
  return <div className="field-motion" ref={panel}>
    {children(time)}
    <div className="motion-tools">
      <button type="button" onClick={()=>play(!playing)}>{playing?<Pause size={14}/>:<Play size={14}/>}{playing?'暂停':'播放'}</button>
      {reflection?<button type="button" onClick={()=>{set(0);play(true)}}><RotateCcw size={14}/>从头发波</button>:
        <button type="button" onClick={()=>{set(0);play(false)}}>定格分解</button>}
      <button type="button" onClick={()=>{play(false);set(t=>t+.25)}}><StepForward size={14}/>前进 ¼ 周期</button>
      {reflection&&<button type="button" onClick={()=>set(2.125)}>看稳态</button>}
    </div>
  </div>;
}

function Vector({dx,dy,color,width=3}:{dx:number;dy:number;color:string;width?:number}){
  const length=Math.hypot(dx,dy);
  if(length<.4)return null;
  const head=Math.min(10,length*.5);
  return <g transform={`rotate(${Math.atan2(dy,dx)*360/tau})`}>
    <path d={`M0 0H${length-head*.7}`} stroke={color} strokeWidth={width} />
    <path d={`M${length-head} ${-head*.48}l${head} ${head*.48} -${head} ${head*.48}Z`} fill={color}/>
  </g>;
}

export function ElectronMotion({angle,move}:{angle:number;move:(deg:number)=>void}){
  const {u,v}=accelerationProjection(angle);
  const id=useId();
  const drag=(e:PointerEvent<SVGGElement>)=>{
    const p=local(e);
    if(!p)return;
    move(Math.round(Math.atan2(Math.max(0,p.x),-p.y)*360/tau));
  };
  return <Timeline>{time=>{
    const s=chargeSample(angle,time);
    const dx=112*u,dy=-112*v;
    const tx=76*s.transverseX,ty=-76*s.transverseY;
    const lx=76*s.parallelX,ly=-76*s.parallelY;
    const height=140-35*s.displacement;
    // A strip along the chosen sight line. The end is 2.25 displayed cycles
    // behind the source, with the common 1/r factor removed.
    const side=(f:number)=>Math.cos(tau*(time-f*2.25));
    const field=(f:number)=>side(f)*u;
    const trace=(sample:(f:number)=>number)=>Array.from({length:201},(_,i)=>`${i?'L':'M'}${n(30+520*i/200)} ${n(314-30*sample(i/200))}`).join('');
    const current=trace(field);
    return <svg className="moving-field electron-motion" viewBox="0 0 580 360" role="img"
      aria-label={`电子竖直振荡，探针在 ${angle}°，加速度沿视线的分量幅值占 ${pct(v)}，横向占 ${pct(u)}`}>
      <defs>
        <linearGradient id={id}><stop stopColor="#1b4656"/><stop offset=".36" stopColor="#98c3cc"/><stop offset=".65" stopColor="#396479"/><stop offset="1" stopColor="#143e54"/></linearGradient>
      </defs>
      <g fontSize="16" textAnchor="middle">
        <text x="79" y="28" fill={ink}>电子振荡</text>
        <rect x="65" y="44" width="28" height="183" rx="10" fill={`url(#${id})`} stroke="#87c3c7"/>
        <path d="M79 105V175M52 140H107" stroke="#d8f7ff" strokeDasharray="3 4"/>
        <g transform={`translate(79 ${height})`}>
          <Vector dx={0} dy={-79*s.a} color={orange} width={5}/>
          <circle r="21" fill="#81ffff" opacity=".16"/>
          <circle r="12" fill="#e8fffd" stroke="#6ef2e1" strokeWidth="2"/>
          <path d="M-6 0H6" stroke="#103645" strokeWidth="3"/>
        </g>
        <text x="78" y="250" fill={orange}>加速度 a</text>
      </g>
      <path d="M143 28V244" stroke="#a0c5bc40"/>
      <g transform="translate(320 135)">
        <path d="M0 -112 A112 112 0 0 1 0 112" stroke="#fcd99e88" strokeWidth="2" strokeDasharray="4 5" fill="none"/>
        <path d="M0 -114V114M-90 0H112" stroke="#c2e0de42" strokeDasharray="3 4"/>
        <path d={`M${-dx*.77} ${-dy*.77}L${dx} ${dy}`} stroke={violet} strokeWidth="1.6" strokeDasharray="6 4"/>
        <path d={`M${-89*v} ${-89*u}L${89*v} ${89*u}`} stroke={cyan} strokeOpacity=".55" strokeDasharray="4 5"/>
        <path d={`M${tx} ${ty}L0 ${-76*s.a}L${lx} ${ly}`} stroke="#dff7ecaa" strokeDasharray="4 3" fill="none"/>
        <Vector dx={0} dy={-76*s.a} color={orange} width={7}/>
        <Vector dx={lx} dy={ly} color={violet} width={3.5}/>
        <Vector dx={tx} dy={ty} color={cyan} width={3.5}/>
        <circle r="4" fill="#f4f8ee"/>
        <g transform={`translate(${dx} ${dy}) rotate(${angle})`}>
          <path d="M-16 0H16" stroke="#fff3c4" strokeWidth="4" strokeLinecap="round"/>
          <circle r="8" fill="#ffc37a" stroke="#092f35" strokeWidth="2"/>
        </g>
        <g style={{cursor:'grab',touchAction:'none'}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e)}}
          onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}}>
          <rect x="-18" y="-132" width="156" height="264" fill="transparent"/>
        </g>
      </g>
      <g fontSize="16">
        <text x="164" y="38" fill={ink}>分解 a</text>
        <text x="461" y="60" fill={orange}>探针 {angle}°</text>
        <g fill={violet}><text x="461" y="106">沿视线</text><text x="461" y="129" fontSize="19">{pct(v)}</text></g>
        <g fill={cyan}><text x="461" y="173">垂直视线</text><text x="461" y="196" fontSize="19">{pct(u)}</text></g>
      </g>
      <path d="M20 262H560" stroke="#a0c5bc40"/>
      <g fontSize="15" fill={ink}>
        <text x="28" y="284">远区电场</text>
        <path d="M131 279H210l-8 -4m8 4 -8 4" stroke="#c9e7dd" fill="none"/>
        <text x="550" y="284" textAnchor="end" fill={orange}>探针</text>
      </g>
      <path d="M30 314H550M550 289V345" stroke="#bcded6aa" strokeDasharray="4 4"/>
      {angle!==90 && <g stroke="#e1ebfa" opacity=".7">
        <path d={trace(side)} fill="none" strokeWidth="1.8" strokeDasharray="5 5"/>
        <path d="M275 275H310" strokeWidth="1.8" strokeDasharray="5 5"/>
        <text x="320" y="280" fill={ink} stroke="none" fontSize="15">侧面 90°</text>
      </g>}
      <path d={current+'L550 314H30Z'} fill={cyan} opacity=".1"/>
      <path d={current} fill="none" stroke={cyan} strokeWidth="3"/>
      <circle cx="550" cy={314-30*field(1)} r="5" fill={orange}/>
    </svg>
  }}</Timeline>;
}

const xs=Array.from({length:181},(_,i)=>1-i/180);
const baseline=[69,145,236];
const labels=['入射','反射','合成'];
const colors=[cyan,orange,ink];
function path(values:number[],base:number){
  return values.map((y,i)=>`${i?'L':'M'}${n(probeX(xs[i]))} ${n(base-22*y)}`).join('');
}

export function ReflectionMotion({x,move,boundary,magnetic}:{
  x:number;move:(x:number)=>void;boundary:Boundary;magnetic:boolean;
}){
  const id=useId();
  const sign=reflectionSign(boundary,magnetic);
  const plate=boundary!=='open', metal=boundary==='metal';
  const field=magnetic?'磁场':'电场';
  const material=plate?(metal?'金属板':'同相面'):'无板';
  const drag=(e:PointerEvent<SVGGElement>)=>{
    const p=local(e);
    if(p)move(probeDistance(p.x));
  };
  const envelope=(polarity:number)=>path(xs.map(d=>polarity*2*Math.abs(sign===1?Math.cos(tau*d):Math.sin(tau*d))),baseline[2]);
  return <Timeline reflection>{t=>{
    const waves=xs.map(d=>waveSample(d,t,sign));
    const values=[waves.map(w=>w.incident),waves.map(w=>w.reflected),waves.map(w=>w.sum)];
    const point=waveSample(x,t,sign);
    const steady=t>=2&&plate;
    // Mark a single phase crest every two periods, not a travelling charge.
    const age=(t-.25)%2;
    const returning=age>=1;
    const markerX=probeX(Math.abs(age-1));
    const state=!plate?'向右传播':t<1?'尚未到板':t<2?'反射波正在返回':'驻波已形成';
    return <svg className="moving-field echo-motion" viewBox="0 0 460 326" role="img"
      aria-label={`${material}，${field}${!plate?'无反射':sign===1?'同相反射':'反相反射'}。探针距原板面 ${x} 个波长`}>
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#fffef2"/><stop offset=".45" stopColor="#98b7c6"/><stop offset="1" stopColor="#4c6872"/>
        </linearGradient>
      </defs>
      <text x="16" y="23" fontSize="14" fill={ink}>{field}　{state}</text>
      <text x="365" y="23" fontSize="14" fill={orange} textAnchor="end">{plate?(sign===1?'同相  0°':'反相  180°'):'无反射'}</text>
      {plate?<g>
        <rect x={plateX} y="39" width="15" height="245" fill={metal?`url(#${id})`:'#275d68'} stroke="#edf7fc"/>
        {metal?<path d="M372 41V282" stroke="white" opacity=".64"/>:
          Array.from({length:13},(_,i)=><rect x={plateX} y={41+i*18.7} width="7" height="15" fill="#ffd194" key={i}/>)}
      </g>:<path d={`M${plateX} 39V284`} stroke="#cfefff88" strokeDasharray="3 5"/>}
      <text x="417" y="23" fill={ink} fontSize="14" textAnchor="middle">{material}</text>
      <text x="417" y="46" fill="#b9d6d5" fontSize="12" textAnchor="middle">探针值</text>
      <g stroke="#adccc944" strokeDasharray="3 4">
        {[1,.75,.5,.25].map(d=><path key={d} d={`M${probeX(d)} 40V285`}/>)}
      </g>
      {steady&&<g stroke="#fffcd1a8" strokeDasharray="4 4" fill="none">
        <path d={envelope(-1)}/><path d={envelope(1)}/>
      </g>}
      {baseline.map((y,i)=>{
        const curve=path(values[i],y);
        return <g key={i} fill={colors[i]}>
          <text x="33" y={y-2} textAnchor="middle" fontSize="14">{labels[i]}</text>
          <text x="33" y={y+15} textAnchor="middle" fontSize="16">{i===0?'→':i===1?(plate?'←':'—'):'='}</text>
          <path d={`M${plateX-railSpan} ${y}H${plateX}`} stroke="#b6d6dc6b"/>
          {(i!==1||plate)&&<>
            <path d={curve+`L${plateX} ${y}H${plateX-railSpan}Z`} opacity=".1"/>
            <path d={curve} fill="none" stroke={colors[i]} strokeWidth={i===2?2.7:2.1}/>
          </>}
        </g>;
      })}
      {age>=0 && (!returning||plate) && <circle cx={markerX}
        cy={returning?baseline[1]-sign*22:baseline[0]-22}
        r="7" stroke="#fff" strokeWidth="2" fill="none"/>}
      {steady&&(sign===1?[.25,.75]:[0,.5,1]).map(d=><circle key={d} cx={probeX(d)} cy={baseline[2]} r="3.5" fill="#ffbd7c"/>)}
      <path d={`M${probeX(x)} 37V292`} stroke="#fff3b4" strokeWidth="1.4" strokeDasharray="4 3"/>
      {[point.incident,point.reflected,point.sum].map((val,i)=><g key={i}>
        <circle cx={probeX(x)} cy={baseline[i]-val*22} r="4.5" fill={colors[i]} stroke="#14373b" strokeWidth="1.4"/>
        <text x="417" y={baseline[i]+6} fill={colors[i]} fontSize="14" textAnchor="middle">{Math.abs(val)<.005?'0.00':val.toFixed(2)}</text>
      </g>)}
      <path d={`M${plateX-railSpan} 294H${plateX}`} stroke="#cfeeee"/>
      {[1,.75,.5,.25,0].map(d=><g key={d} transform={`translate(${probeX(d)} 294)`}>
        <path d="M0 -3V4" stroke="#cfeeee"/>
        <text textAnchor="middle" y="21" fill={ink} fontSize="13">{d?d+' λ':plate?'板面':'原板面'}</text>
      </g>)}
      <circle cx={probeX(x)} cy="294" r="5" fill={orange}/>
      <g style={{cursor:'ew-resize',touchAction:'pan-y'}}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e)}}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}}>
        <rect x="52" y="37" width="334" height="284" fill="transparent"/>
      </g>
    </svg>
  }}</Timeline>;
}
