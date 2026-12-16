import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Box, Check, CheckCheck, ChevronRight, CircleHelp, CircleCheck,
  CloudRain, ExternalLink, Globe2, Maximize, Minimize, Mountain, Orbit, Plane, Radar, RadioTower,
  RotateCcw, Satellite, SatelliteDish, ScanLine, SlidersHorizontal, Trophy, Waves, X, AudioLines
} from 'lucide-react';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { platforms, ids, preview, type Platform } from './platforms.ts';
import { missions, reading, type Mission } from './missions.ts';
import { sources } from './sources.ts';
import Panorama, {type Layer} from './Panorama.tsx';
import { Trace } from './Trace.tsx';
import './spectrum.css';

const ModelStage = lazy(()=>import('./ModelStage.tsx'));
const icons = [SatelliteDish,RadioTower,Mountain,Waves,Plane,Radar,Satellite,AudioLines];
const number = (n:number)=>String(n+1).padStart(2,'0');
const progressKey = 'em_spectrum_v1';
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) ?? '{}');
    const index = missions.findIndex(m=>m.id===saved?.active);
    return {index:Math.max(0,index), done:missions.filter(m=>Array.isArray(saved?.done) && saved.done.includes(m.id)).map(m=>m.id)};
  } catch { return {index:0,done:[]}; }
}

function Details({mission,platform,selected,close}:{
  mission:Mission;platform:Platform|null;selected:number;close:()=>void
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [all,setAll] = useState(false);
  const keys = platform ? platforms[platform].antennas[selected][3] : mission.refs;
  useEffect(()=>{
    const d = dialog.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  return <dialog className="sp-dialog" ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}} aria-label="模型与资料">
    <div>
      <header><h2>{platform?platforms[platform].name:mission.title}</h2><button onClick={close} aria-label="关闭"><X size={22}/></button></header>
      <article>
        <h3>模型说明</h3>
        <p>{platform ? platforms[platform].antennas[selected][2] : mission.method}</p>
        <p>这片海岸是虚构的教学场景。全景压缩了高度、距离和时间，平台与天线适当放大。光点表示传播方向，线宽与动画速度不表示实际功率或波速。</p>
        <p>平台汇集多种公开设备实例，安装位置和外形经过简化。不同厂商的设备并不必然互通。通信图层中，空海线仅示意具备相容设备的海上安全业务，空地线示意独立航空电台。</p>
        <div className="sp-citations"><h3>公开资料</h3><button onClick={()=>setAll(!all)}>{all?'只看相关资料':'全部 '+Object.keys(sources).length+' 条'}</button></div>
        {(all?Object.keys(sources):keys).map(k=><div className="sp-citation" key={k}>
          <a href={sources[k].url} target="_blank" rel="noopener noreferrer">{sources[k].title}<ExternalLink size={14}/></a>
          <p>{sources[k].note}</p>
        </div>)}
      </article>
    </div>
  </dialog>;
}

export interface SpectrumProps {
  onHome:()=>void;
  onChapter:(ch:ActiveChapter,section:string)=>void;
}
export default function Spectrum({onHome,onChapter}:SpectrumProps) {
  const [progress,setProgress] = useState(load);
  const {index,done} = progress;
  const mission = missions[index];
  const [x,setX] = useState(mission.knob[3]);
  const [choice,setChoice] = useState(0);
  const [checked,setChecked] = useState(false);
  const [platform,setPlatform] = useState<Platform|null>(null);
  const [selected,setSelected] = useState(0);
  const [details,setDetails] = useState(false);
  const [layer,setLayer] = useState<Layer>('任务');
  const [paused,setPaused] = useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [fullscreen,setFullscreen] = useState(false);
  const [label,min,max,initial,unit] = mission.knob;
  const scene = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const result = reading(mission.id,x,choice);
  const solved = checked && result.ok;
  const complete = done.length===missions.length;
  const info = platform && platforms[platform];
  const antenna = info && info.antennas[selected];

  useEffect(()=>{
    try { localStorage.setItem(progressKey,JSON.stringify({active:mission.id,done})); } catch { /* Private browsing. */ }
  },[progress,mission,done]);
  useEffect(()=>{
    const keys = (e:KeyboardEvent)=>{if(e.key==='Escape' && !details)setPlatform(null)};
    const fs = ()=>setFullscreen(!!document.fullscreenElement);
    document.addEventListener('keydown',keys);
    document.addEventListener('fullscreenchange',fs);
    return ()=>{document.removeEventListener('keydown',keys);document.removeEventListener('fullscreenchange',fs)};
  },[details]);
  useEffect(()=>{
    if(panel.current) panel.current.scrollTop=0;
    const active = nav.current?.querySelector<HTMLElement>('button[aria-current="true"]');
    const strip = nav.current;
    if(active && strip) strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2;
  },[index,platform]);
  useEffect(()=>{
    if (checked && panel.current) panel.current.scrollTop=panel.current.scrollHeight;
  },[checked]);
  function inspect(id:Platform) {
    setPlatform(id);
    const focus: Partial<Record<Platform, number>> = {
      rain: { truck:choice, ship:choice===0?0:3 },
      sky: { ship:2 },
      ridge: { coast:1,ship:1 },
      sea: { coast:1,ship:1 },
      noise: { coast:1,ship:1 },
      air: { plane:1,survey:1 },
      cloud: {},
      image: {},
    }[mission.id];
    setSelected(focus[id] ?? 0);
  }
  function setMission(i:number) {
    setProgress({...progress,index:i});
    setX(missions[i].knob[3]);
    setChoice(0);
    setChecked(false);
    setLayer('任务');
    setPlatform(null);
  }
  function check() {
    if (solved) {
      const next = missions.findIndex((m,i)=>i>index && !done.includes(m.id));
      const other = missions.findIndex(m=>!done.includes(m.id));
      setMission(next>=0?next:other>=0?other:(index+1)%missions.length);
      return;
    }
    if(checked) { setChecked(false); return; }
    setChecked(true);
    if (result.ok && !done.includes(mission.id)) setProgress({...progress,done:[...done,mission.id]});
  }
  function select(i:number) {
    setChoice(i);setChecked(false);setLayer('任务');
  }
  function change(value:number) {
    setX(value);setChecked(false);setLayer('任务');
  }
  async function expand() {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await scene.current?.requestFullscreen();
  }
  const stageLoading=<div className="sp-wait" role="status">正在载入三维模型…</div>;
  return <main className="spectrum-lab" id="spectrum" ref={scene}>
    <header className="sp-bar">
      <div className="sp-brand">
        <button className="sp-home" onClick={onHome} aria-label="返回教材" title="返回教材"><ArrowLeft size={20}/><span>教材</span></button>
        <Orbit size={26}/><h1>电磁空间大作战</h1>
      </div>
      <div className="sp-tabs">
        <button aria-pressed={!platform} onClick={()=>setPlatform(null)}><Globe2 size={17}/>全景演练</button>
        <button aria-pressed={!!platform} onClick={()=>{if(!platform)inspect(mission.targets[0])}}><Box size={17}/>天线图鉴</button>
      </div>
      <div className="sp-tools">
        <button onClick={()=>setDetails(true)} aria-label="模型与资料"><BookOpen size={17}/><span>模型与资料</span></button>
        {document.fullscreenEnabled && <button onClick={()=>void expand().catch(()=>{})} title="全屏切换" aria-label="全屏切换">{fullscreen?<Minimize size={18}/>:<Maximize size={18}/>}</button>}
      </div>
    </header>
    <section className="sp-map" aria-label={info?info.name+'三维特写':'海陆空天全景'}>
      {platform && info ? <>
        <Suspense fallback={stageLoading}><ModelStage key={platform} id={platform} selected={selected} onSelect={setSelected}/></Suspense>
        <button className="sp-return" onClick={()=>setPlatform(null)}><ArrowLeft size={16}/>返回全景</button>
      </> : <Panorama mission={mission} x={x} choice={choice} layer={layer} setLayer={setLayer}
        inspect={inspect} paused={paused} toggle={()=>setPaused(!paused)}/>}
    </section>
    <aside ref={panel} className="sp-panel">
      {info && antenna && platform ? <div key={platform} className="sp-inspect">
        <div className="sp-eyebrow"><span>{info.domain}平台</span><b>{info.antennas.length} 组天线</b></div>
        <h2>{info.name}</h2>
        <div className="sp-list">
          {info.antennas.map(([name],i)=><button key={name} aria-pressed={selected===i} onClick={()=>setSelected(i)}>
            <b>{number(i)}</b>{name}<ChevronRight size={16}/>
          </button>)}
        </div>
        <div className="sp-description">
          <h3><ScanLine size={17}/>{antenna[1]}</h3>
          <p>{antenna[2]}</p>
          <button className="sp-source" onClick={()=>setDetails(true)}>查阅实物资料 <ExternalLink size={14}/></button>
        </div>
        <button className="sp-primary" onClick={()=>setPlatform(null)}><ArrowLeft size={17}/>继续当前演练</button>
      </div> : <div className="sp-task" key={index}>
        <div className="sp-eyebrow"><span>任务 {number(index)} <em>/ 0{missions.length}</em></span>
          <b title="已完成任务"><Trophy size={15}/>{done.length} / {missions.length} 已完成</b>
        </div>
        <h2>{mission.title}</h2>
        <p>{mission.prompt}</p>
        <div className="sp-setting">
          <label htmlFor="sp-knob">{mission.id==='rain'?<CloudRain size={18}/>:<SlidersHorizontal size={16}/>}{label}
            <output>{x} {unit}</output>
          </label>
          <input id="sp-knob" type="range" min={min} max={max} value={x} onChange={event=>change(+event.target.value)}
            style={{background:'linear-gradient(to right,#51e4e5 '+100*(x-min)/(max-min)+'%,#30465b 0)'}}/>
          <div><span>{min} {unit}</span><button title="恢复预设" onClick={()=>{change(initial);setChoice(0)}}><RotateCcw size={12}/>复位</button><span>{max} {unit}</span></div>
        </div>
        <div className="sp-choices" role="group" aria-label="选择方案">
          {mission.choices.map(([name,small],i)=><button key={name} onClick={()=>select(i)} aria-pressed={choice===i}>
            <span><strong>{name}</strong><small>{small}</small></span>
            {choice===i?<CircleCheck size={19}/>:<i/>}
          </button>)}
        </div>
        <div className="sp-reading" aria-live="polite">
          <div><span>{result.label}</span><strong>{result.value}</strong></div>
          <small>{result.note}</small>
          {!checked && <Trace mission={mission} x={x} choice={choice}/>}
        </div>
        {checked && <div className={'sp-answer'+(solved?' is-right':'')} role="status">
          <strong>{solved?<CheckCheck size={16}/>:<CircleHelp size={16}/>}{solved?(complete?'全部任务已完成':'判断正确'):'再观察一下'}</strong>
          {result.why}
        </div>}
        <button className="sp-primary" onClick={check}>
          {solved?(complete?'继续自由探索':'下一个任务'):checked?'重新判断':'验证选择'} {solved?<ArrowRight size={18}/>:<Check size={18}/>}
        </button>
        <div className="sp-links">
          <button onClick={()=>setDetails(true)}><CircleHelp size={15}/>原理与依据</button>
          <button onClick={()=>onChapter(Number(mission.lesson.split('.')[0]) as ActiveChapter,mission.lesson)}>教材 §{mission.lesson}<ChevronRight size={14}/></button>
        </div>
      </div>}
    </aside>
    <nav className={'sp-nav'+(platform?' is-gallery':'')} ref={nav} aria-label={platform?'选择平台':'选择任务'}>
      {platform ? ids.map(id=><button key={id} aria-current={id===platform} onClick={()=>inspect(id)}>
        <img src={preview(id)} alt=""/><span>{platforms[id].name}</span>
      </button>) : missions.map((m,i)=>{
        const Icon=icons[i];
        return <button key={m.id} aria-current={i===index} onClick={()=>setMission(i)}>
          <Icon size={23} strokeWidth={1.6}/><span><small>{number(i)} {done.includes(m.id)&&<Check size={12}/>}</small>{m.name}</span>
        </button>;
      })}
    </nav>
    {details && <Details mission={mission} platform={platform} selected={selected} close={()=>setDetails(false)}/>}
  </main>;
}
