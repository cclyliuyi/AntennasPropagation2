import { useState } from 'react';
import { Layers, MousePointerClick, Tags, Pause, Play } from 'lucide-react';
import { platforms, ids, preview, type Platform } from './platforms.ts';
import { beamSpan, broadcast, type Mission, ridgeAmplitude, seaPower } from './missions.ts';
import { ray } from '../field/models.ts';

const layers = ['任务','通信','气象','遥感','隐藏'] as const;
export type Layer = typeof layers[number];
const cyan = '#55f0ff', amber = '#ffc263', lime = '#74ffb1';
function Path({d,color=cyan,weight=1}:{d:string;color?:string;weight?:number}) {
  return <g fill="none" strokeLinecap="round" opacity={weight}>
    <path d={d} stroke="#043455" strokeWidth="5" opacity=".5"/>
    <path d={d} stroke={color} strokeWidth="7" opacity=".2"/>
    <path d={d} stroke={color} strokeWidth="2"/>
    <path d={d} className="sp-signal" stroke="#fff" strokeWidth="3.4" strokeDasharray="9 54"/>
  </g>;
}
function Rain({rate}:{rate:number}) {
  return <g opacity={Math.min(1,rate/60+.24)}>
    <ellipse cx="269" cy="352" rx="168" ry="174" fill="url(#sp-shower)" />
    {Array.from({length:Math.round(20+rate*1.4)},(_,i) =>
      <path key={i} className="sp-drops" d={'M'+(179+(i*113)%214)+' 288 l-51 224'}
        stroke="#d2ecff" strokeWidth={i%3===0?1.4:.8} opacity={.23+i%5*.09}
        strokeDasharray={(6+i%11)+' '+(75-i%11)} style={{animationDelay:-(i%23)*.09+'s'}}/>)}
    <image href={preview('cloud')} x="127" y="197" width="340" height="142"/>
  </g>;
}
function Beams({kind, x, choice,layer}:{kind:Mission['id'];x:number;choice:number;layer:Layer}) {
  const task = layer==='任务';
  const sat = task && kind==='rain';
  const cloud = layer==='气象' || task && kind==='cloud';
  const image = layer==='遥感' || task && kind==='image';
  const comm = layer==='通信';
  const hf = task && kind==='sky' ? ray(x,broadcast[choice]) : null;
  // Keep the textbook height profile. Rescale horizontal range to the
  // compressed scene, whose land and sea are drawn at different heights.
  const skyPath = hf && Array.from({length:81},(_,i)=>{
    const t = i/80;
    const {z}=hf.position(t*hf.duration);
    const height=z<100?z*1.91:191+(z-100)*.92;
    return (i===0?'M':'L')+(470+t*324)+' '+(428+52*t-height);
  }).join(' ');
  const ridge = task && kind==='ridge';
  const sea = task && kind==='sea';
  const air = task && kind==='air';
  const start = ridge && choice ? 424-40*1.1 : 424;
  const top = 438-x*1.1;
  const weatherWidth = 11.5 * beamSpan(kind==='cloud'?x:20,7.8)/beamSpan(100,.95);
  return <svg aria-hidden="true" className="sp-beams" viewBox="0 0 1000 700" preserveAspectRatio="none">
    <defs>
      <radialGradient id="sp-shower"><stop stopColor="#00142c" stopOpacity=".76"/><stop offset="1" stopColor="#081c38" stopOpacity="0"/></radialGradient>
      <linearGradient id="sp-haze" x2="0%" y2="100%"><stop stopColor="#61f5ff" stopOpacity="0"/><stop offset=".6" stopColor="#7ffff1" stopOpacity=".45"/><stop offset="1" stopColor="#90ddff" stopOpacity="0"/></linearGradient>
      <linearGradient id="sp-sar-light" x2="0%" y2="100%"><stop stopColor="#52ffd5" stopOpacity=".02"/><stop offset="1" stopColor="#4dff9d" stopOpacity=".5"/></linearGradient>
    </defs>
    <g fill="white">{Array.from({length:95},(_,i)=><circle key={i} cx={i*67%1003} cy={(i*i*13)%144} r={i%7===0?1.25:.69} opacity={.2+i%5*.115}/>)}</g>
    {(cloud || sat && x>0) && <Rain rate={sat?x:52}/>}
    {(sat || comm) && <>
      <Path d="M211 482 L490 99" color={sat && x>0 && !choice ? amber:cyan}/>
      <Path d="M490 99 L795 480"/>
    </>}
    {comm && <>
      <Path d="M178 161 L470 422"/>
      <Path d="M179 161 L785 478" color={amber}/>
    </>}
    {(comm || air) && <Path d="M183 161 L789 259"/>}
    {air && <g transform="translate(494 210)">
      <circle r="52" fill="#06182c" opacity=".8" stroke="white"/>
      <path d="M0 -44V44 M-44 0H44" stroke="#eaffff" strokeOpacity=".7" strokeDasharray="4 3"/>
      <path d={choice?'M0 0H'+44*Math.sin(x*Math.PI/180):'M0 0V'+(-44*Math.cos(x*Math.PI/180))} stroke={amber} strokeWidth="6"/>
      <path d="M0 0V-44" stroke={cyan} strokeWidth="4" transform={'rotate('+x+')'}/>
    </g>}
    {hf && <>
      <path d="M0 198 Q470 32 1000 163 L1000 258 Q500 131 0 298Z" fill="url(#sp-haze)"/>
      <Path d={skyPath!} color={hf.turn ? cyan:amber}/>
    </>}
    {ridge && <>
      <path d={'M530 520L601 '+(top+20)+'L630.5 '+top+'L706 520Z'} fill="#163a47" stroke={amber} strokeWidth="2" opacity=".93"/>
      <path d={'M470 '+start+'L791 452'} fill="none" stroke="white" strokeDasharray="5 4" strokeWidth="2"/>
      <Path d={'M470 '+start+'L630.5 '+Math.min(top,(start+452)/2)}/>
      <Path d={'M630.5 '+Math.min(top,(start+452)/2)+' L791 452'} color={ridgeAmplitude(x-choice*20)<.5?amber:cyan}/>
    </>}
    {(sea || comm || task && kind==='noise') && <Path d="M470 424 L791 452"/>}
    {task && kind==='noise' && x>0 && <g transform="translate(811 466)" fill="none" stroke={amber} opacity={.45+x*.025}>
      {[0,1,2,3].map(i=><circle r={16+i*(5+x*.8)} key={i} strokeWidth="2" strokeDasharray="7 6" className="sp-signal"/>)}
    </g>}
    {sea && <>
      <Path d="M470 424 L632 539 L791 452" color={amber}/>
      <ellipse cx="632" cy="539" rx="34" ry="9" fill="none" stroke={amber} strokeWidth="2"/>
      <circle cx="791" cy="452" r={13+Math.sqrt(seaPower(x))*24} fill={cyan} fillOpacity=".22" stroke={cyan}/>
    </>}
    {cloud && <>
      <path d="M337 239 L489 101" stroke="#f6fcff" opacity=".85" strokeDasharray="3 5" strokeWidth="2"/>
      <path d="M330 233L315 255L325 253L318 270L340 246L330 247Z" fill="#fff9be"/>
      <g opacity={!task||!choice?1:.3}>
        <path d="M107 311 L319 245.5 V268.5Z" fill={lime} stroke={lime} opacity=".65"/>
        <Path d="M107 311 L319 257" color={lime}/>
      </g>
      <g opacity={!task||choice?1:.3}>
        <path d={'M702 253L319 '+(257-weatherWidth)+'V'+(257+weatherWidth)+'Z'} fill={amber} stroke={amber} opacity=".62"/>
        <Path d="M702 253 L319 257" color={amber}/>
      </g>
    </>}
    {image && <>
      {(!task || !choice) && <g>
        <path fill="url(#sp-sar-light)" d="M840 97L316 411L540 373Z"/>
        <path fill={lime} fillOpacity=".3" stroke={lime} strokeWidth="2" d="M316 411L540 373L575 397L351 435Z"/>
        <Path d="M840 97 L428 393" color={lime}/>
      </g>}
      {(!task || choice===1) && <g>
        <path fill="url(#sp-sar-light)" d="M181 179L281 388L456 354Z"/>
        <path fill={amber} fillOpacity=".33" stroke={amber} strokeWidth="2" d="M281 388L456 354L489 376L314 410Z"/>
        <Path d="M181 179 L368 371" color={amber}/>
      </g>}
    </>}
  </svg>;
}

interface Props {
  mission: Mission;
  x: number;
  choice: number;
  layer: Layer;
  setLayer: (layer:Layer)=>void;
  inspect: (id:Platform)=>void;
  paused: boolean;
  toggle: ()=>void;
}
export default function Panorama({mission,x,choice,layer,setLayer,inspect,paused,toggle}: Props) {
  const [labels,setLabels] = useState(true);
  const task = layer==='任务';
  const weatherView = layer==='气象' || task && mission.id==='cloud';
  const focus: Platform[] = task ? mission.targets : layer==='隐藏' ? []
    : layer==='通信' ? ['ship','plane','relay','coast','truck','survey'] : layer==='气象' ? ['weather','plane','meteo'] : ['sar','survey'];
  return <div className={'sp-panorama'+(paused?' sp-paused':'')}>
    <div className="sp-landscape">
      <img className="sp-land" src={preview('panorama')} alt="俯瞰山地、河谷和近岸海湾的教学全景"/>
      <div className="sp-vignette"/>
      <Beams kind={mission.id} x={x} choice={choice} layer={layer}/>
      {ids.map(id => {
        if (id===(weatherView?'relay':'meteo')) return null;
        const p = platforms[id], [left,top,width] = p.pos;
        const targeted = focus.includes(id);
        return <button type="button" key={id} title={'查看'+p.name+'天线'} aria-label={'查看'+p.name+'天线'}
          onClick={()=>inspect(id)} className={'sp-actor sp-'+id+(targeted?' is-lit':'')}
          style={{left:left+'%',top:top+'%',width:'min('+width+'%, '+(width*1.8)+'cqh)'}}>
          <span className="sp-motion">
            <img src={preview(id)} alt="" draggable={false}/>
            {labels && <span className="sp-name"><i/>{p.name}</span>}
          </span>
        </button>;
      })}
      {labels && layer!=='隐藏' && <>
        {task && mission.id==='rain' && <><b className="sp-tag sp-uplink">{choice?'L':'Ku'} 上行</b><b className="sp-tag sp-downlink">卫星下行</b></>}
        {task && mission.id==='sky' && <b className="sp-tag sp-ion">电离层</b>}
        {weatherView && <b className="sp-tag sp-optical">闪电光学观测</b>}
        {task && mission.id==='sea' && <b className="sp-tag sp-reflect">海面反射</b>}
        {layer==='通信' && <b className="sp-tag sp-safety">海上安全通信</b>}
        {(task && mission.id==='image'||layer==='遥感') && <b className="sp-tag sp-strip">河谷观测带</b>}
      </>}
    </div>
    <div className="sp-overlay-tools">
      <button onClick={toggle} title={paused?'播放':'暂停'} aria-label={paused?'播放':'暂停'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
      <button onClick={()=>setLabels(!labels)} title="平台标注" aria-label="平台标注" aria-pressed={labels}><Tags size={17}/></button>
    </div>
    <div className="sp-hint"><MousePointerClick size={16}/>点击平台查看天线</div>
    <div className="sp-layers" role="group" aria-label="波路图层">
      <span><Layers size={16}/>波路</span>
      {layers.map(l=><button key={l} aria-pressed={l===layer} onClick={()=>setLayer(l)}>{l}</button>)}
    </div>
  </div>;
}
