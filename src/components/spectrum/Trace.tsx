import { C0 } from '../../kernel/constants.ts';
import { specificRain } from '../../kernel/propAtmo/rain.ts';
import { ray } from '../field/models.ts';
import { beamSpan, broadcast, type Mission, ridgeAmplitude, seaPower, sinrDb } from './missions.ts';

// The chart follows the same slider as the scene. Each ordinate is normalized
// to the displayed range, never to the current value.
export function Trace({mission,x,choice}:{mission:Mission;x:number;choice:number}) {
  const [,min,max,,unit] = mission.knob;
  const u = (x-min)/(max-min);
  const first = choice===0;
  if(mission.id==='image') {
    const wave = C0 / ((first?5.405:1.26)*1e7);
    return <svg className="sp-trace" viewBox="0 0 300 54" aria-label="波长与参考尺寸的长度对比">
      <text x="0" y="17">波长</text><text x="0" y="43">参考尺寸</text>
      <path stroke="#7cece7" strokeWidth="5" d={'M70 13h'+wave*5.5}/>
      <path stroke="#ffce7c" strokeWidth="5" d={'M70 39h'+x*5.5}/>
    </svg>;
  }
  let fn:(t:number)=>number, top:string, reference:number|undefined;
  switch(mission.id){
    case 'rain': {
      const frequency=first?14:1.64;
      fn=t=>specificRain(frequency,t,'C')/8;
      top='8';
      break;
    }
    case 'sky':
      fn=t=>ray(t,broadcast[choice]).vertical/10;top='10';reference=.6;break;
    case 'ridge':
      fn=t=>ridgeAmplitude(t-20*choice)/1.3;top='130%';reference=.5/1.3;break;
    case 'sea':
      fn=t=>seaPower(t)/3;top='3 倍';reference=1/3;break;
    case 'air':
      fn=t=>Math.cos((first?t:90-t)*Math.PI/180)**2;top='100%';reference=.5;break;
    case 'cloud':
      fn=t=>(first?beamSpan(100,.95):beamSpan(t,7.8))/6;top='6';reference=beamSpan(100,.95)/6;break;
    case 'noise':
      fn=t=>sinrDb(t)/20;top='20';break;
  }
  const ordinate = (v:number)=>52-46*v;
  const d=Array.from({length:81},(_,i)=>(i===0?'M':'L')+(58+2.9*i)+' '+ordinate(fn(min+(max-min)*i/80))).join(' ');
  const cursor = 58+u*232;
  return <svg className="sp-trace" viewBox="0 0 300 74" role="img"
    aria-label={mission.knob[0]+'与'+mission.title+'当前读数的关系，白点为当前值'}>
    <path d="M58 6H290M58 29H290M58 52H290" stroke="#30485b" fill="none"/>
    <text x="50" y="10" textAnchor="end">{top}</text>
    <text x="50" y="55" textAnchor="end">0</text>
    <text x="58" y="70">{min} {unit}</text>
    <text x="290" y="70" textAnchor="end">{max} {unit}</text>
    {reference!==undefined&&<path stroke="#f9bd6d" strokeDasharray="4 4" d={'M58 '+ordinate(reference)+'h232'}/>}
    <path d={d+' L290 52 L58 52Z'} fill="#4bdfeb" opacity=".11"/>
    <path d={d} stroke="#66eae4" strokeWidth="2" fill="none"/>
    <path d={'M'+cursor+' 6V52'} stroke="#cfefef" strokeDasharray="3 3" opacity=".6"/>
    <circle cx={cursor} cy={ordinate(fn(x))} r="4" fill="white" stroke="#135b6d" strokeWidth="1.5"/>
  </svg>;
}
