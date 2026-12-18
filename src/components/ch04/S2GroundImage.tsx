import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  elevationPattern,
  groundFactor,
  groundReflectionCoeff,
  heightForLowestLobeDeg,
  type GroundAntennaType,
  type GroundConfig,
  type GroundSurfaceType,
} from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { LabExpand } from './LabExpand.tsx';
import { MathProse } from '../RichText.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S2State {
  type: GroundAntennaType;
  h: number;
  probeDeg: number;
  ground: GroundSurfaceType;
  freqMhz: number;
  epsR: number;
  sigma: number;
  viewMode: 'geometry' | 'ripple';
}

interface S2GroundImageProps {
  state: S2State;
  onChange: (next: Partial<S2State>) => void;
  onJumpToLineage?: () => void;
}

export const initialGround: S2State = {
  type:'horizontal_halfwave', h:.50, probeDeg:30, ground:'pec',
  freqMhz:100, epsR:15, sigma:.005, viewMode:'geometry',
};

const ANTENNA_TYPES: Array<{ id: GroundAntennaType; label: string; short: string }> = [
  { id: 'horizontal_halfwave', label: '水平半波振子', short: '水平 λ/2' },
  { id: 'vertical_short', label: '垂直短振子', short: '垂直短' },
  { id: 'monopole_qwave', label: 'λ/4 单极子 (h=0)', short: 'λ/4 单极' },
  { id: 'vertical_halfwave', label: '垂直半波振子', short: '垂直 λ/2' },
];

const GROUND_SURFACES: Array<{ id: GroundSurfaceType; label: string }> = [
  { id: 'pec', label: '理想导电 (PEC)' },
  { id: 'sea', label: '海水' },
  { id: 'average', label: '中等土壤' },
  { id: 'dry', label: '干土' },
  { id: 'custom', label: '自定义' },
];

const NARRATIVE_PRESETS: Array<{ label: string; note: string; patch: Partial<S2State> }> = [
  { label: 'A · 水平 h=0.25λ', note: '单瓣朝天 90°，D=7.48 dBi', patch: { type: 'horizontal_halfwave', h: 0.25, ground: 'pec', probeDeg: 90 } },
  { label: 'B · 水平 h=0.50λ', note: '主瓣 30°，0°/90° 零点，D=8.42 dBi', patch: { type: 'horizontal_halfwave', h: 0.5, ground: 'pec', probeDeg: 30 } },
  { label: 'C · 水平 h=1.00λ', note: '双瓣 14.5°/48.6°，30° 处恰为零点！', patch: { type: 'horizontal_halfwave', h: 1.0, ground: 'pec', probeDeg: 30 } },
  { label: 'D · λ/4 单极子', note: 'h=0，阻抗减半 36.5+j21.3 Ω，D 加倍 5.16 dBi', patch: { type: 'monopole_qwave', h: 0, ground: 'pec', probeDeg: 0 } },
];


const rad = Math.PI / 180;
const deg = (v:number) => Math.abs(v)<.05 ? '0°' : v.toFixed(1)+'°';
const fmtDb = (norm:number) => norm < 1e-10 ? '零点' : norm < 1e-3 ? '低于 −60 dB'
  : (norm >= .9995 ? '0.0' : (20*Math.log10(norm)).toFixed(1))+' dB';

export function groundArrival(state:S2State) {
  const {type,ground:surface,freqMhz,epsR,sigma,probeDeg}=state;
  const h = type==='monopole_qwave' ? 0 : Math.max(type==='vertical_halfwave' ? .25 : .01,state.h);
  const distance = 2*h*Math.sin(probeDeg*rad);
  const factor = groundFactor(h,probeDeg*rad,type==='horizontal_halfwave'?'H':'V',{surface,freqMhz,epsR,sigma});
  const phase = factor.gammaPhaseDeg - distance*360;
  const lag = Math.atan2(Math.sin(phase*rad),Math.cos(phase*rad))/rad;
  return {distance,lag, ...factor};
}

type Arrival = ReturnType<typeof groundArrival>;
type Result = ReturnType<typeof elevationPattern>;
type Change = S2GroundImageProps['onChange'];

function SourceGeometry({state, res}:{state:S2State;res:Result}) {
  const {type,probeDeg,ground}=state;
  const single=type==='monopole_qwave', flat=type==='horizontal_halfwave', ideal=ground==='pec';
  const h = res.hLambda;
  const x=102, plane=114;
  // 0.25, 0.50 and 1.00 λ use a common scale. Fit unusually high or low mounts into the drawing.
  const offset=single ? 0 : Math.max(flat ? 14+24*h : 28, Math.min(80+4*(h-1),h*80));
  const a=plane-offset, b=plane+offset;
  const dx=Math.cos(probeDeg*rad), dy=-Math.sin(probeDeg*rad);
  const proj=2*offset*Math.sin(probeDeg*rad);
  const nearX=x+proj*dx, nearY=b+proj*dy;
  const ray=(start:number,ghost:boolean)=>{
    const length=Math.min(217,(start-8)/Math.max(.001,-dy));
    return <g transform={'translate('+x+' '+start+') rotate('+(-probeDeg)+')'} stroke="var(--w-blue)" fill="none">
      <path d={'M0 0H'+length} strokeWidth="2" strokeDasharray={ghost?'6 4':undefined}/>
      <path d={'M'+(length-8)+' -4l8 4-8 4'} strokeWidth="2"/>
    </g>
  };
  const source = (y:number,img:boolean) => {
    const sign = img && flat ? -1 : 1;
    const color=img?'var(--w-blue)':'var(--w-orange)';
    return <g transform={'translate('+x+' '+y+')'} stroke={color} strokeWidth="2">
      {flat ? <>
        <circle r="10" fill="var(--w-paper)" strokeDasharray={img?'4 2':undefined}/>
        {img && !ideal ? <text x="0" y="5" textAnchor="middle" fill={color} stroke="none">Γ</text> :
          sign===1 ? <circle r="3" fill={color}/> : <path d="M-5 -5L5 5M5 -5L-5 5"/>}
      </> : <>
        <path d={type==="vertical_short"?"M0 -15V15":"M0 -22V22"} strokeWidth="4" strokeDasharray={img?'5 3':undefined}/>
        {(!img||ideal) && <path d="M-11 15V-15m-4 7 4-7 4 7" fill="none"/>}
      </>}
      <text x="-23" y="4" stroke="none" textAnchor="end" fill={color}>{img?(ideal?'镜像':'虚拟路径'):'实源'}</text>
    </g>
  };
  return <svg viewBox="0 0 332 228" aria-label="实源、镜像和通向探针的平行射线" role="img">
    <rect x="0" width="332" y={plane} height="114" fill="var(--w-line)" opacity=".55" rx="3"/>
    <path d="M0 114H332" stroke="var(--w-ink)" strokeWidth="2"/>
    <text x="318" y="156" textAnchor="end" fill="var(--w-muted)">{ideal?'理想导体':'地面'}</text>
    {ray(a,false)}
    {single ? <>
      <path d="M102 110V36" stroke="var(--w-ink)" strokeWidth="5"/>
      <path d="M102 118V192" stroke="var(--w-blue)" strokeWidth="4" strokeDasharray="5 4"/>
      <circle cx="102" cy="114" r="5" fill="var(--w-orange)"/>
      <path d="M86 92V50m-4 7 4-7 4 7M86 178V136m-4 7 4-7 4 7" stroke="var(--w-orange)" fill="none" strokeWidth="2"/>
      <text x="72" y="64" textAnchor="end" fill="var(--w-ink)">λ/4</text>
      <text x="122" y="166" fill="var(--w-blue)">{ideal?'同向的虚拟下臂':'以理想镜像为参照'}</text>
    </> : <>
      {ray(b,true)}
      <path d={'M'+x+' '+a+'L'+nearX+' '+nearY} stroke="var(--w-muted)" strokeDasharray="3 4" fill="none"/>
      <path d={'M'+x+' '+b+'L'+nearX+' '+nearY} stroke="var(--w-orange)" strokeWidth="5" strokeLinecap="round"/>
      {source(a,false)}{source(b,true)}
      <path d={'M12 '+a+'v'+offset+'m-4 0h8M8 '+a+'h8'} fill="none" stroke="var(--w-muted)"/>
      <text x="18" y={(a+plane)/2+3} fill="var(--w-muted)">h</text>
      <text x="318" y="208" textAnchor="end" fill="var(--w-muted)">下方为等效构造</text>
    </>}
  </svg>;
}

function WaveAddition({arrival, single, verticalNull}:{arrival:Arrival;single:boolean;verticalNull:boolean}) {
  // Time runs left to right. With e^(jωt), the extra distance gives a negative phase.
  const reflected = (x:number)=>arrival.gammaMag*Math.cos(x+arrival.lag*rad);
  const direct = (x:number)=>Math.cos(x);
  const scale = verticalNull ? 0 : single ? .5 : 1;
  const trace=(y:number,fn:(x:number)=>number)=>Array.from({length:131},(_,i)=>
    (26+2*i)+','+(y-29*scale*fn(i*Math.PI/65)).toFixed(2)).join(' ');
  return <svg viewBox="0 0 312 228" role="img" aria-label={'两路场的时间波形，相差 '+deg(Math.abs(arrival.lag))+'，下方是逐点相加的结果'}>
    <g stroke="var(--w-line)">
      {[26,91,156,221,286].map(x=><line key={x} x1={x} x2={x} y1="18" y2="205" strokeDasharray="3 4"/>)}
      <path d="M12 51H300M12 146H300"/>
    </g>
    <g fill="none" strokeWidth="2.6">
      <polyline points={trace(51,direct)} stroke="var(--w-blue)"/>
      <polyline points={trace(51,reflected)} stroke="var(--w-orange)" strokeDasharray="7 5"/>
      <polyline points={trace(146,x=>direct(x)+reflected(x))} stroke="var(--w-ink)"/>
    </g>
    <text x="10" y="105" fill="var(--w-muted)">合成</text>
    <text x="156" y="222" textAnchor="middle" fill="var(--w-muted)">{verticalNull?'此处振子自身的场为零':'时间向右 · 一个周期'}</text>
  </svg>
}

function ProbeCut({pattern,reference,angle,change}:{pattern:Result;reference?:Result;angle:number;change:Change}){
  const path=(p:Result)=>{
    const half = p.samples.map(s=>[112*s.norm*Math.cos(s.elevDeg*rad),-112*s.norm*Math.sin(s.elevDeg*rad)]);
    return [...half,...half.slice(0,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
  };
  const aim=(e:React.PointerEvent<SVGSVGElement>)=>{
    const svg=e.currentTarget, ctm=svg.getScreenCTM();
    if(!ctm || !svg.hasPointerCapture(e.pointerId)) return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());
    if(Math.hypot(p.x,p.y)>14) change({probeDeg:Math.round(Math.atan2(Math.max(0,-p.y),Math.abs(p.x))/rad)});
  };
  return <svg className="gi-probe" role="img" viewBox="-156 -164 312 228" aria-label={'仰角方向图，拖动半圆选取方向，当前 '+angle+'°'}
    onPointerDown={e=>{if(e.button===0 && e.isPrimary){e.currentTarget.setPointerCapture(e.pointerId);aim(e)}}} onPointerMove={aim}>
    <g fill="none" stroke="var(--w-line)">
      {[28,56,84,112].map(r=><path key={r} d={'M-'+r+' 0a'+r+' '+r+' 0 0 1 '+(2*r)+' 0'}/>)}
      {[30,60,90,120,150].map(d=><path key={d} transform={'rotate(-'+d+')'} d="M0 0H112" strokeDasharray="4 3"/>)}
    </g>
    {[0,30,60,90,120,150,180].map(d=><text key={d} x={132*Math.cos(d*rad)} y={5-132*Math.sin(d*rad)} fill="var(--w-muted)" textAnchor="middle">{d>90?180-d:d}°</text>)}
    <polygon points={path(pattern)} fill="var(--w-blue)" fillOpacity=".15" stroke="var(--w-blue)" strokeWidth="2.1"/>
    {reference && <polygon points={path(reference)} fill="none" stroke="var(--w-muted)" strokeDasharray="5 4" strokeWidth="1.6"/>}
    {pattern.peakElevDeg.map(pk=><circle key={pk} r="3" fill="var(--w-blue)"
      cx={112*pattern.samples[Math.round(pk)].norm*Math.cos(pk*rad)} cy={-112*pattern.samples[Math.round(pk)].norm*Math.sin(pk*rad)}/>)}
    <path d="M-114 0H114" stroke="var(--w-muted)" />
    <g transform={'rotate(-'+angle+')'} stroke="var(--w-orange)" strokeWidth="2">
      <path d="M0 0H112" strokeDasharray="4 3"/>
      <circle cx={112*pattern.samples[angle].norm} r="5" fill="var(--w-orange)"/>
      <circle cx="112" r="7" fill="var(--w-paper)"/>
    </g>
    <text x="0" y="33" textAnchor="middle" fill="var(--w-orange)">拖动探针 · 仰角 {angle}°</text>
  </svg>
}
/**
 * S2: Ground Image Theory, Monopole & Elevation Lobe Interference Sandbox (Spec §8 S2).
 * Supports both geometric ray/path-difference view and 2D wave-ripple interference canvas,
 * plus PEC and Chapter 9 Fresnel real-ground reflection overlay.
 */
export const S2GroundImage = memo(function S2GroundImage({ state, onChange, onJumpToLineage }: S2GroundImageProps) {
  const { type, h, probeDeg, ground, freqMhz, epsR, sigma, viewMode } = state;
  const [ripplePlaying, setRipplePlaying] = useState(false);
  const [mobilePanel, panel] = useState(1);
  const [sweeping, sweep] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rippleCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgDataRef = useRef<ImageData | null>(null);
  const phaseRef = useRef(0);
  const isVisible = useElementVisible(rootRef, '180px');

  useEffect(()=>{
    if (!sweeping) return;
    if (!isVisible || h>=1 || type!=='horizontal_halfwave' || ground!=='pec' || probeDeg!==30) {
      sweep(false);
      return;
    }
    const timer=window.setTimeout(()=>onChange({h:Math.min(1,Math.round(h*100+1)/100)}),85);
    return ()=>window.clearTimeout(timer);
  },[sweeping,isVisible,h,type,ground,probeDeg,onChange]);

  const groundCfg: GroundConfig = useMemo(
    () => ({ surface: ground, freqMhz, epsR, sigma }),
    [ground, freqMhz, epsR, sigma],
  );

  const res = useMemo(() => elevationPattern(type, h, groundCfg), [type, h, groundCfg]);
  const pecRef = useMemo(
    () => (ground === 'pec' ? res : elevationPattern(type, h, { surface: 'pec' })),
    [type, h, ground, res],
  );

  const isHorizontal = type === 'horizontal_halfwave';
  const pol: 'H' | 'V' = isHorizontal ? 'H' : 'V';
  const effH = res.hLambda;
  const probeRad = (probeDeg * Math.PI) / 180;
  const probeGamma = useMemo(
    () => groundReflectionCoeff(probeRad, pol, groundCfg),
    [probeRad, pol, groundCfg],
  );
  const probeSample = res.samples[Math.max(0, Math.min(90, Math.round(probeDeg)))] ?? res.samples[0];


  // Render 2D wave-ripple interference field (real source + image source)
  useEffect(() => {
    if (viewMode !== 'ripple') return;
    const canvas = rippleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 280;
    const H = 180;
    let img = imgDataRef.current;
    if (!img || img.width !== W || img.height !== H) {
      img = ctx.createImageData(W, H);
      imgDataRef.current = img;
    }
    const data = img.data;
    const k = 2 * Math.PI;
    const hSim = effH;
    // Half-width in wavelengths shown on canvas
    const xSpan = Math.max(2.6, hSim * 2.2 + 1.4);
    const zSpan = xSpan * (2 * Math.round(H * .78) / W);
    const groundRow = Math.round(H * 0.78);
    // Representative reflection sign for ripple view
    const gRe = ground === 'pec' ? (isHorizontal ? -1 : 1) : probeGamma.re;
    const gIm = ground === 'pec' ? 0 : probeGamma.im;

    const drawFrame = (omegaT: number) => {
      for (let py = 0; py < H; py++) {
        const z = ((groundRow - py) / groundRow) * zSpan;
        const dz1 = z - hSim;
        const dz2 = z + hSim;
        const dz1_2 = dz1 * dz1;
        const dz2_2 = dz2 * dz2;
        for (let px = 0; px < W; px++) {
          const idx = (py * W + px) * 4;
          if (py >= groundRow) {
            // Subsurface earth shading
            const depth = (py - groundRow) / (H - groundRow);
            data[idx] = (196 - depth * 28 + 0.5) | 0;
            data[idx + 1] = (182 - depth * 28 + 0.5) | 0;
            data[idx + 2] = (160 - depth * 26 + 0.5) | 0;
            data[idx + 3] = 255;
            continue;
          }
          const x = ((px - W / 2) / (W / 2)) * xSpan;
          const x2 = x * x;
          const r1Raw = Math.sqrt(x2 + dz1_2);
          const r2Raw = Math.sqrt(x2 + dz2_2);
          const r1 = r1Raw > 0.08 ? r1Raw : 0.08;
          const r2 = r2Raw > 0.08 ? r2Raw : 0.08;
          const ph1 = omegaT - k * r1;
          const ph2 = omegaT - k * r2;
          const inv1 = 1 / Math.sqrt(r1 + 0.12);
          const inv2 = 1 / Math.sqrt(r2 + 0.12);

          // Real field Re[ (e^{j ph1}/sqrt(r1)) + (gRe + j gIm)*(e^{j ph2}/sqrt(r2)) ]
          const c2 = Math.cos(ph2);
          const s2 = Math.sin(ph2);
          const val = Math.cos(ph1) * inv1 + (gRe * c2 - gIm * s2) * inv2;
          const clamped = Math.max(-1, Math.min(1, val * 0.62));

          // Editorial warm-cream / beam-blue / current-vermilion wave palette
          if (clamped >= 0) {
            const t = clamped;
            data[idx] = Math.round(246 - t * 204);
            data[idx + 1] = Math.round(243 - t * 145);
            data[idx + 2] = Math.round(237 - t * 55);
          } else {
            const t = -clamped;
            data[idx] = Math.round(246 - t * 32);
            data[idx + 1] = Math.round(243 - t * 172);
            data[idx + 2] = Math.round(237 - t * 178);
          }
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      // Overlay ground line, real source, and image ghost
      ctx.strokeStyle = '#3a342c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundRow);
      ctx.lineTo(W, groundRow);
      ctx.stroke();

      const syReal = groundRow - (hSim / zSpan) * groundRow;
      const syImg = groundRow + (hSim / zSpan) * groundRow;
      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.arc(W / 2, syReal, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#d9483b';
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(W / 2, syImg, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    drawFrame(phaseRef.current);
    if (!ripplePlaying || !isVisible) return;

    let alive = true;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      phaseRef.current += dt * 4.2;
      drawFrame(phaseRef.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [viewMode, ripplePlaying, isVisible, effH, type, ground, isHorizontal, probeGamma.re, probeGamma.im]);


  const [pinned,pin] = useState<{pattern:Result;label:string}|null>(null);
  const single=type==='monopole_qwave';
  const verticalNull=!isHorizontal && probeDeg===90;
  const ideal=ground==='pec';
  const arrival=groundArrival(state);
  const add=single ? arrival.mag/2 : arrival.mag;
  const surface=GROUND_SURFACES.find(s=>s.id===ground)!.label;
  const snapshot=ANTENNA_TYPES.find(t=>t.id===type)!.short+' · '+surface+(single?'':' · '+effH.toFixed(2)+' λ');
  const overlay=pinned?.pattern ?? (!ideal ? pecRef : undefined);
  const peakTarget = heightForLowestLobeDeg(probeDeg);
  const normalized=probeSample.norm;
  const why = verticalNull ? '这里正对竖直振子的轴线。即使两路同相，每一路的场本身也是零。试着降低仰角。'
    : single ? ideal ? '竖杆和同向镜像合成半波振子。在水平面上读最大值，再把探针抬向天顶。'
      : '此处仅估算地面反射对方向图的影响。真实馈点阻抗还取决于地网和损耗。'
    : arrival.mag<1e-8 ? '两路等幅反相，探针正好落在零点。保持仰角不变，微调高度，看合成波重新出现。'
    : arrival.gammaMag<.05 ? '反射波很弱，场主要来自直达波。'
    : Math.abs(arrival.lag)<1 ? '两路波峰同时到达，场幅相加。只改高度，看看波峰何时碰上波谷。'
    : Math.abs(arrival.lag)>165 ? '两路接近反相。若振幅不同，抵消后仍会留下一部分场。'
    : '两路的波峰错开了。保持探针不动，调节高度，看合成波的振幅怎样变化。';
  return <MathProse>
    <div ref={rootRef} className="sbx gi-lab" id="S2" data-no-math="true">
      <div className="sbx-h">
        <span className="tag">S2 · 旗舰</span><strong>地面镜像干涉模拟器</strong>
        <span style={{flex:1}}/>
        <ModelValidityBadge modelValid label={ideal?'理想导体镜像':'菲涅耳反射近似'}
          scopeNote={ideal?'无限大理想导电平面，给定源电流，观察上半空间远场。垂直单极子取底部馈电，其余振子高度从中心量起。':
           '采用第九章平整地面的复反射系数，忽略粗糙度、地表波和天线电流变化。单极子只对理想图乘以 |1+Γᵥ|/2，不预测实际输入阻抗。'}
          shapeLabel="实物与结构" onJumpToLineage={onJumpToLineage}/>
        <LabExpand/>
      </div>
      <div className="sbx-b">
        <div className="gi-row" role="group" aria-label="架高与单极子预设">
          {NARRATIVE_PRESETS.map(p=><button type="button" key={p.label} title={p.note}
            aria-pressed={p.patch.type===type && p.patch.h===effH && p.patch.probeDeg===probeDeg && ideal}
            onClick={()=>{sweep(false);onChange(p.patch)}}>{p.label}</button>)}
          <button type="button" aria-pressed={sweeping} onClick={()=>{
            if(!sweeping) onChange(NARRATIVE_PRESETS[1].patch);
            sweep(!sweeping);
          }}>{sweeping?<Pause size={13}/>:<Play size={13}/>}{sweeping?'暂停升高':'慢放 B → C'}</button>
          <button type="button" onClick={()=>pin(pinned?null:{pattern:res,label:snapshot})}>{pinned?'清除对照':'锁定本图作对照'}</button>
          <button type="button" onClick={()=>{sweep(false);onChange(initialGround);pin(null);setRipplePlaying(false);panel(1)}}><RotateCcw size={13}/>重置</button>
        </div>
        <div className="gi-row gi-mini" role="group" aria-label="切换观察图">
          {['几何与波纹','场的叠加','方向图'].map((title,index)=>
            <button type="button" key={title} aria-pressed={mobilePanel===index} onClick={()=>panel(index)}>{title}</button>)}
        </div>
        <div className="gi-panels" data-active={mobilePanel}>
          <div className="gi-panel">
            <div className="gi-row" role="group" aria-label="视图模式">
              <button type="button" aria-pressed={viewMode==='geometry'} onClick={()=>onChange({viewMode:'geometry'})}>几何与程差</button>
              <button type="button" aria-pressed={viewMode==='ripple'} onClick={()=>onChange({viewMode:'ripple'})}>波纹干涉</button>
              {viewMode==='ripple' && <button type="button" onClick={()=>setRipplePlaying(!ripplePlaying)}>
                {ripplePlaying?<Pause size={12}/>:<Play size={12}/>}{ripplePlaying?'暂停':'播放'}</button>}
            </div>
            {viewMode==='geometry'?<SourceGeometry state={state} res={res}/>:
              <canvas ref={rippleCanvasRef} width={280} height={180} aria-label="两路标量波的干涉示意，蓝红表示正负"/>}
            <div className="gi-detail">
              {viewMode==='ripple'?'蓝、红表示正负场。标量波纹只示意干涉，反射系数取探针方向。'
                : single?'馈点在导体表面，杆长 λ/4。'
                : <>{ideal ? isHorizontal?'⊙ 出纸面，⊗ 入纸面，像电流反向。':'垂直电流与镜像同向。':'虚线表示反射路径的延长线。'}<br/>
                橙色段为程差 <b>{arrival.distance.toFixed(3)} λ</b></>}
            </div>
          </div>
          <div className="gi-panel">
            <div className="gi-key"><span>━ 直达</span><span>┄ {single&&ideal?'镜像':'反射'}</span><strong>场的叠加</strong></div>
            <WaveAddition arrival={arrival} single={single} verticalNull={verticalNull}/>
            <div className="gi-detail">反射相移 {deg(arrival.gammaPhaseDeg)}，传播滞后 {deg(360*arrival.distance)}<br/>
              到达相差 <b>{deg(Math.abs(arrival.lag))}</b>，{single?'修正因子':'地面因子'} <b>{add.toFixed(2)}</b>
            </div>
          </div>
          <div className="gi-panel">
            <div className="gi-key"><strong>仰角方向图</strong><b>{fmtDb(normalized)}</b></div>
            <ProbeCut pattern={res} reference={overlay} angle={probeDeg} change={v=>{sweep(false);onChange(v)}}/>
            <div className="gi-detail">半径为归一化场幅。蓝点标波峰。<br/>
              {overlay?'虚线为'+(pinned?.label??'同高度理想导体')+'，各图按自身峰值归一。':'橙点为探针读数，相对本图峰值。'}
            </div>
          </div>
        </div>
        <div className="gi-sliders">
          <label>{single?'馈点高度':'中心高度'} h <b>{single?'单极子底部接地':effH.toFixed(2)+' λ'}</b>
            <input type="range" aria-label="架设高度" min={type==='vertical_halfwave' ? .25 : single?0:.05} max="3" step=".01"
              disabled={single} value={effH} onChange={e=>{sweep(false);onChange({h:e.target.valueAsNumber})}}/>
          </label>
          <label>探针仰角 Δ <b>{probeDeg}°</b>
            <input type="range" aria-label="S2 探针仰角" min="0" max="90" step="1" value={probeDeg}
              onChange={e=>{sweep(false);onChange({probeDeg:e.target.valueAsNumber})}}/>
          </label>
        </div>
        <p role="status" aria-live={sweeping?'off':'polite'} className="gi-observe">
          <b>{probeDeg}° 方向　{fmtDb(normalized)}。</b>{why}
          {pinned && <span> 对照图在同一仰角为 {fmtDb(pinned.pattern.samples[probeDeg].norm)}（各自峰值为 0 dB）。</span>}
        </p>
        <div className="gi-row" role="group" aria-label="天线类型与朝向">
          <strong>振子</strong>
          {ANTENNA_TYPES.map(t=><button type="button" key={t.id} aria-pressed={type===t.id}
            onClick={()=>onChange({type:t.id,h:t.id==='monopole_qwave'?0:single ? .5 : Math.max(t.id==='vertical_halfwave' ? .25 : .05,effH)})}>{t.label}</button>)}
        </div>
        <div className="gi-row" role="group" aria-label="地面类型">
          <strong>地面</strong>
          {GROUND_SURFACES.map(item=><button type="button" key={item.id} aria-pressed={ground===item.id}
            onClick={()=>onChange({ground:item.id})}>{item.label}</button>)}
          {!ideal && <span>Γ = {arrival.gammaMag.toFixed(3)} ∠ {deg(arrival.gammaPhaseDeg)}</span>}
        </div>
        {!ideal && <div className="gi-sliders">
          <label>工作频率 <b>{freqMhz.toFixed(1)} MHz</b>
            <input type="range" min="3" max="300" step=".5" value={freqMhz} onChange={e=>onChange({freqMhz:e.target.valueAsNumber})}/></label>
          {ground==='custom' && <>
            <label>相对介电常数 <b>{epsR.toFixed(1)}</b>
              <input type="range" min="2" max="81" step=".5" value={epsR} onChange={e=>onChange({epsR:e.target.valueAsNumber})}/></label>
            <label>电导率 <b>{sigma.toPrecision(3)} S/m</b>
              <input type="range" min=".0005" max="5" step=".0005" value={sigma} onChange={e=>onChange({sigma:e.target.valueAsNumber})}/></label>
          </>}
        </div>}
        <div className="gi-meters">
          <div>最低波瓣仰角<b>{deg(res.lowestLobeDeg)}</b></div>
          <div>各波瓣峰值方向<b>{res.peakElevDeg.map(deg).join(' / ')}</b></div>
          <div>{ideal&&isHorizontal?'零点仰角':'零点或深谷'}<b>{res.nullElevDeg.map(deg).join(' / ')||'无'}</b></div>
          {res.directivityDbi!==null && <div>最大方向性 D<b>{res.directivity!.toFixed(2)}（{res.directivityDbi.toFixed(2)} dBi）</b></div>}
          {ideal && res.zin && <div>单极子输入阻抗<b>{res.zin.re.toFixed(2)} + j{res.zin.im.toFixed(2)} Ω</b></div>}
        </div>
        {ideal && isHorizontal && <div className="gi-row">
          <span>要把最低波瓣对准 {probeDeg}°，{peakTarget>3?'无法在 3λ 内实现。':'取 h ≈ '+peakTarget.toFixed(3)+' λ。'}</span>
          <button type="button" disabled={peakTarget>3} onClick={()=>{sweep(false);onChange({h:Math.round(peakTarget*100)/100})}}>试装到这个高度</button>
          <button type="button" onClick={()=>onChange({probeDeg:15})}>试试 15°</button>
        </div>}
        <p className="gi-detail">{single?'上图用等效半波振子的场乘以修正因子，图中两项各按一半权重画出。':
        '中图把直达波幅度取作 1，方向图还要乘上振子本身的场因子。'}{!ideal && ' 有限电导地面采用平面波反射近似，仅比较图形。改变频率时保持 h/λ 不变。'}</p>
      </div>
    </div>
  </MathProse>;
});
