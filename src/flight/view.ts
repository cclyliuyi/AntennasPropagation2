import * as T from 'three';
import { environment, aerial, line, glow } from './world.ts';
import { packet, skyPath, weather, fieldRatio, projection } from './propagation.ts';

const elem=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>elem(id) as HTMLInputElement;
const canvas=document.querySelector('canvas')!;
if(window.parent!==window){
  const exit=()=>window.parent.postMessage('close-wave-flight','*');
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!document.querySelector('dialog[open]'))exit();
  });
  const back=document.querySelector<HTMLAnchorElement>('#fallback a')!;
  back.textContent='返回封面';
  back.onclick=event=>{event.preventDefault();exit()};
}
if(!canvas.getContext('webgl2',{antialias:true})){
  document.querySelectorAll<HTMLElement>('canvas,header,footer,#hint,#legend').forEach(el=>el.hidden=true);
  elem('fallback').hidden=false;
}else init();

function init(){
  const V=T.Vector3, tau=2*Math.PI;
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.035,510);
  const backdrop=environment(scene),tx=aerial(scene,true),rx=aerial(scene,false);
  function size(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  size();addEventListener('resize',size);
  const freq=input('freq'),rain=input('rain'),angle=input('angle'),rail=input('rail');
  const follow=elem('follow'),pause=elem('pause'),tag=elem('target');
  const dialog=document.querySelector('dialog')!;
  const compare=elem('compare'),surfaceKey=elem('surfaceKey');
  const presets=compare.querySelectorAll('button');
  const pressed=(id:string,yes:boolean)=>elem(id).setAttribute('aria-pressed',String(yes));
  const N=900, clamp=(x:number)=>Math.max(0,Math.min(1,x));
  const pts=Array.from({length:N+1},()=>new V()),normals=pts.map(()=>new V());
  const gain=new Float32Array(N+1);
  const base=line(pts,0xe6f8ff,.41);scene.add(base);
  const pen=glow(0x86f8ff,1.6,.87);scene.add(pen);
  const waveColors=[0x69ffea,0xffbd69];
  const waves=waveColors.map(color=>{
    const trace=line(pts,color);trace.frustumCulled=false;
    const buffer=new T.BufferGeometry();
    buffer.setAttribute('position',new T.BufferAttribute(new Float32Array(6*(N+1)),3));
    const indices=[];
    for(let i=0;i<N;i++) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+2,i*2+3);
    buffer.setIndex(indices);
    const sheet=new T.Mesh(buffer,new T.MeshBasicMaterial({side:T.DoubleSide,color,transparent:true,opacity:.17,depthWrite:false}));
    const ticks=new T.LineSegments(buffer.clone().setIndex(null),new T.LineBasicMaterial({color,transparent:true,opacity:.54,depthWrite:false}));
    ticks.geometry.setAttribute('position',buffer.attributes.position);
    ticks.geometry.setIndex(Array.from({length:2*151},(_,i)=>12*Math.floor(i/2)+i%2));
    sheet.frustumCulled=ticks.frustumCulled=false;
    scene.add(sheet,trace,ticks);
    return {trace:trace.geometry.attributes.position,pos:buffer.attributes.position};
  });
  const fronts=Array.from({length:5},()=>{
    const ring=line(Array.from({length:129},(_,j)=>new V(Math.cos(tau*j/128),0,Math.sin(tau*j/128))),0x6cf4ef);
    scene.add(ring);return ring;
  });
  const markers=[{label:'电子振荡',p:0},{label:'辐射场',p:.1},{label:'云层',p:.3},{label:'雨区',p:.65},{label:'接收天线',p:1}];
  let space=false,ray=skyPath(12),loss=weather(20,25),length=80,phase=0,time=0,progress=0,goal=0;
  let burst=false,front=0;
  const pulse=elem('pulse');
  function envelope(distance:number){return burst?packet(front-distance):1;}
  function continuous(){burst=false;pulse.textContent='发射脉冲';}
  let auto=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw=-.82,pitch=.24,zoom=1,overview=false;
  const dist=new Float32Array(N+1);
  let places=markers;
  function jump(p:number){
    navigate(p);zoom=1;yaw=-.82;pitch=.24;overview=false;
  }
  function links(){
    places=space?[markers[0],{label:'上行',p:.24},{label:'电离层',p:.5},{label:ray.returned?'下行':'穿透',p:.78},{label:ray.returned?'落点':'高空',p:1}]:markers;
    elem('places').replaceChildren(...places.map(({label,p})=>{
      const b=document.createElement('button');b.textContent=label;
      b.onclick=()=>jump(p);
      return b;
    }));
  }
  function update(){
    const f=+freq.value;
    elem('freqOut').textContent=f+(space?' MHz':' GHz');
    elem('rainOut').textContent=rain.value+' mm/h';

    if(space)ray=skyPath(f);else loss=weather(f,+rain.value);
    tx.arms.rotation.z=space?Math.PI/6:0;
    const path=space?new T.CatmullRomCurve3(ray.points.map(p=>new V(p.sKm*.08,p.hKm*.08,0))):null;
    if(path)path.arcLengthDivisions=1500;
    for(let i=0;i<=N;i++){
      const t=i/N,p=pts[i];
      if(path)path.getPointAt(t,p);else p.set(80*t,0,0);
      dist[i]=i===0?0:dist[i-1]+p.distanceTo(pts[i-1]);
      gain[i]=space?1:fieldRatio(loss(t));
      base.geometry.attributes.position.setXYZ(i,p.x,p.y,p.z);
    }
    length=dist[N];base.geometry.attributes.position.needsUpdate=true;
    base.frustumCulled=false;
    for(let i=0;i<=N;i++){
      const d=normals[i].subVectors(pts[Math.min(N,i+1)],pts[Math.max(0,i-1)]).normalize();
      d.set(-d.y,d.x,0);
    }
    rx.group.visible=!space||ray.returned;rx.group.position.copy(pts[N]);
    orient();
    rx.arms.rotation.z=space?Math.atan2(-normals[N].x,normals[N].y):0;
    links();
  }
  function orient(){
    const deg=+angle.value,ratio=projection(deg);
    rx.arms.rotation.x=space?0:deg*Math.PI/180;
    elem('angleOut').textContent=deg+'°';
    elem('projected').textContent=+(100*ratio).toFixed(1)+'%';
    elem('power').textContent=+(100*ratio**2).toFixed(1)+'%';
    compare.style.setProperty('--amplitude',String(ratio));
    compare.style.setProperty('--power',String(ratio**2));
    for(const btn of presets)btn.setAttribute('aria-pressed',String(+btn.value===deg));
  }
  function turn(){
    if(!space&&(goal<.94||auto))jump(1);
    orient();
  }
  freq.oninput=rain.oninput=update;
  angle.oninput=turn;
  for(const btn of presets)btn.onclick=()=>{angle.value=btn.value;turn()};
  function stop(v:boolean){
    paused=v;pause.textContent=v?'继续':'暂停';
  }
  function fly(v:boolean){
    auto=v;follow.textContent=auto?'Ⅱ　停驻':'▷　随波飞行';
    if(v){if(burst&&front>=length+24)front=phase=progress=0;
      if(progress>.999||overview)progress=0;goal=progress;stop(false);overview=false;}
  }
  function navigate(p:number){fly(false);goal=clamp(p);}
  function choose(isSky:boolean){
    continuous();pulse.hidden=isSky;
    space=isSky;pressed('ion',space);pressed('air',!space);
    freq.max=space?'30':'40';freq.value=space?'12':'20';
    elem('rainBox').hidden=elem('angleBox').hidden=space;
    update();overview=space;zoom=1;pitch=space?.26:.24;yaw=space?-.09:-.82;
    navigate(space?.5:0);progress=goal;
  }
  pulse.onclick=()=>{
    if(burst){continuous();fly(false);return}
    progress=goal=front=phase=0;
    zoom=1;yaw=-.82;pitch=.24;
    burst=true;pulse.textContent='连续波';fly(true);
  };
  elem('air').onclick=()=>choose(false);elem('ion').onclick=()=>choose(true);
  elem('reset').onclick=()=>{rain.value='25';angle.value='0';choose(space);stop(false)};
  elem('help').onclick=()=>dialog.showModal();elem('close').onclick=()=>dialog.close();
  pause.onclick=()=>stop(!paused);follow.onclick=()=>fly(!auto);
  rail.oninput=()=>{navigate(+rail.value/1000);progress=goal;overview=false};
  const keys=new Set<string>();
  addEventListener('keydown',e=>{
    if(dialog.open)return;
    if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();stop(!paused)}
    if(['KeyW','KeyS'].includes(e.code)){keys.add(e.code);fly(false);overview=false}
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  const fingers=new Map<number,T.Vector2>();
  const span=()=>{const a=[...fingers.values()];return a[0].distanceTo(a[1])};
  const magnify=(factor:number)=>{zoom=Math.min(12,Math.max(.46,zoom*factor))};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))};
  canvas.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;
    const old=fingers.size===2?span():0;
    if(fingers.size===1){
      yaw-=(e.clientX-p.x)*.006;
      pitch=Math.max(-.32,Math.min(1.42,pitch+(e.clientY-p.y)*.005));
    }
    p.set(e.clientX,e.clientY);if(old)magnify(old/Math.max(1,span()));
  };
  canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(e.deltaY*.001))};
  choose(false);stop(paused);
  function openReceiver(){if(location.hash==='#rx'){choose(false);progress=goal=1}}
  openReceiver();
  addEventListener('hashchange',openReceiver);
  const focus=new V(),eye=new V(),look=new V(),desired=new V();
  let prev=performance.now(),first=true;
  function frame(now:number){
    const dt=Math.min(.07,(now-prev)/1000);prev=now;
    if(dialog.open){requestAnimationFrame(frame);return}
    if(!paused){
      time+=dt;phase+=dt*tau*.57;
      if(burst){
        front+=dt*4.56;
        if(auto)goal=progress=clamp((front-12)/length);
        if(front>=length+24 && auto)fly(false)
      }else if(auto){goal=progress=Math.min(1,progress+dt*4.56/length);if(progress>=1)fly(false)}
    }
    if(keys.size)goal=progress=clamp(progress+dt*.12*(+keys.has('KeyW')-+keys.has('KeyS')));
    progress+=(goal-progress)*(1-Math.exp(-dt*5));
    if(Math.abs(goal-progress)<.0001)progress=goal;
    rail.value=String(Math.round(progress*1000));
    const ix=Math.round(progress*N),p=pts[ix];
    const rxAmplitude=envelope(length)*gain[N]*(space?1:projection(+angle.value));

    fronts.forEach((ring,i)=>{
      const radius=(i*4+phase/tau*8)%20;
      ring.scale.setScalar(radius);ring.material.opacity=.72*(1-radius/20)**2*envelope(radius);
    });
    for(let i=0;i<=N;i++){
      const point=pts[i],n=normals[i];
      const wave=1.1*gain[i]*envelope(dist[i])*Math.sin(phase-tau*dist[i]/8);
      for(let j=0;j<2;j++){
        const w=waves[j],x=point.x+(j?0:wave*n.x),y=point.y+(j?0:wave*n.y),z=j?wave:0;
        w.trace.setXYZ(i,x,y,z);w.pos.setXYZ(2*i,point.x,point.y,0);w.pos.setXYZ(2*i+1,x,y,z);
      }
    }
    for(const w of waves)w.trace.needsUpdate=w.pos.needsUpdate=true;
    const mobile=camera.aspect<.9,near=Math.min(1,Math.min(progress,1-progress)*9);
    focus.copy(p);pen.position.copy(p);pen.visible=progress>.02&&progress<.98;
    if(overview){
      focus.lerpVectors(pts[0],pts[N],.5);focus.y=ray.returned?ray.apogeeKm*.041:pts[N].y*.5;
    }else{
      focus.x+=(progress<.5?1:-1)*(1-near)*(mobile?(progress>.5?.04:.65):1.7);
      focus.y-=mobile&&progress>.9?(innerHeight<740?1:.56):.25;
    }
    const endView=space?0:clamp((progress-.88)/.12);
    const closeUp=mobile?Math.max(11,5.5/camera.aspect,5.1*innerHeight/Math.max(150,innerHeight-440)):8.5-2.35*endView;
    const d=zoom*(overview?Math.max(65,length*.87/camera.aspect,ray.returned?0:94):(closeUp+near*(space?20:3)));
    const azimuth=yaw-.34*endView, elevation=pitch-.11*endView;
    desired.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(d).add(focus);
    desired.y=Math.max(-3.1,desired.y);
    const f=first?1:1-Math.exp(-dt*9);first=false;
    eye.lerp(desired,f);look.lerp(focus,f);camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld();
    tx.oscillate(phase,envelope(0),eye);
    rx.oscillate(phase-tau*length/8,rxAmplitude,eye);
    backdrop(camera,space,time,+rain.value);
    const active=space?places.reduce((a,b)=>Math.abs(a.p-progress)<Math.abs(b.p-progress)?a:b)
      :markers[progress<.05?0:progress>=.94?4:progress>=.2&&progress<=.4?2:progress>=.55&&progress<=.75?3:1];
    for(let j=0;j<places.length;j++)elem('places').children[j].setAttribute('aria-pressed',String(places[j]===active));
    elem('name').textContent=overview?(ray.returned?'电离层折返':'穿透电离层'):active.label;
    const received=100*rxAmplitude**2;
    elem('data').textContent=space?
      (overview?(ray.returned?'落距 '+ray.groundRangeKm.toFixed(0)+' km　顶高 '+ray.apogeeKm.toFixed(0)+' km':'仰角 30°　未返回地面'):
      '高度 '+(p.y/.08).toFixed(0)+' km　地距 '+(p.x/.08).toFixed(0)+' km'):
      (progress>.93?'总接收功率比 '+received.toFixed(2)+'%':
       '已行 '+(progress*10).toFixed(2)+' km　云雨衰减 '+loss(progress).toFixed(2)+' dB');
    compare.hidden=space||progress<.94;
    surfaceKey.hidden=overview||(progress>.05&&(progress<.94||!rx.group.visible));
    tag.hidden=!overview;
    if(!tag.hidden){
      const pt=p.clone();
      pt.project(camera);
      tag.textContent='F2 · '+freq.value+' MHz';
      const x=(.5+.5*pt.x)*innerWidth,y=(.5-.5*pt.y)*innerHeight;
      tag.hidden=pt.z>1||x<10||x>innerWidth-100||y>innerHeight-135||y<100;
      tag.style.left=x+29+'px';tag.style.top=y-34+'px';
    }
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
