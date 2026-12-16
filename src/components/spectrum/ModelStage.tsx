import { useEffect, useRef, useState } from 'react';
import { Box, Focus, Rotate3D, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeAir } from './airModels.ts';
import { makeSurface } from './surfaceModels.ts';
import { platforms, preview, type Platform } from './platforms.ts';

type Props = {id:Platform; selected:number; onSelect:(n:number)=>void};
type Focus = {selected:number; close:boolean; open:boolean};
function createStage(canvas:HTMLCanvasElement, marker:HTMLSpanElement, id:Platform, pick:(index:number)=>void) {
  const context = canvas.getContext('webgl2',{alpha:true,antialias:true});
  if (!context) return null;
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(1.75,window.devicePixelRatio));
  const scene = new T.Scene();
  const root = ['truck','ship','weather','coast'].includes(id)
    ? makeSurface(id as Parameters<typeof makeSurface>[0])
    : makeAir(id as Parameters<typeof makeAir>[0]);
  const sun = new T.DirectionalLight(0xfff2dc,2.6);
  sun.position.set(6,9,5);
  const edge = new T.DirectionalLight(0x9bcfff,2.2);
  edge.position.set(-4,3,-6);
  scene.add(root, new T.HemisphereLight(0xf4f9ff,0x9aadcb,1.94),sun,edge);
  const camera = new T.PerspectiveCamera(34,1,.018,180);
  camera.position.set(8,4,16);
  const orbit = new OrbitControls(camera,canvas);
  orbit.enablePan = false;
  orbit.minDistance = 1;
  orbit.maxDistance = 54;
  const parts = platforms[id].antennas.map((_,i)=>root.getObjectByName('antenna-'+i) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>);
  const hood = root.getObjectByName('radome');
  const sceneBox = new T.Box3().setFromObject(root,true);
  let frame = 0;
  let current: Focus;
  let ratio = 1;

  // No continuous render loop while the model is stationary.
  const target = new T.Vector3(), ndc = new T.Vector3();
  const draw = ()=>{
    renderer.render(scene,camera);
    ndc.copy(target).project(camera);
    marker.hidden = !current || current.close || (current.selected===0 && !!hood && !current.open)
      || Math.abs(ndc.x)>.96 || Math.abs(ndc.y)>.96 || Math.abs(ndc.z)>1;
    marker.style.left = (ndc.x+1)*50+'%';
    marker.style.top = (1-ndc.y)*50+'%';
  };
  const stop = ()=>cancelAnimationFrame(frame);
  function interact() {
    stop();
    if(hood && id==='plane') hood.rotation.z=current.open ? 1.6 : 0;
    draw();
  }
  orbit.addEventListener('start',interact);
  orbit.addEventListener('change',draw);
  function setView(next:Focus, instant=false) {
    stop();
    current = next;
    const {selected,close,open} = next;
    const part = parts[selected];
    const nose = id==='plane' && selected===0;
    const partBounds = new T.Box3().setFromObject(part,true);
    partBounds.getCenter(target);
    if (id==='ship' && (selected===1 || selected===2)) target.z=partBounds.max.z;
    if (id==='coast' && selected===0) target.y=partBounds.max.y-.26;
    const bounds = close ? partBounds : sceneBox;
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const direction = new T.Vector3(7,4.5,14);
    if (id==='survey' && !selected) direction.set(5,-4,14);
    if (id==='meteo') direction.set(5,4,14);
    if (id==='sar' || id==='coast') direction.set(3,3,16);
    if (id==='ship') direction.set(6,4,selected===3?-14:14);
    if (id==='weather') direction.set(4,4,16);
    if (id==='plane' && !close) direction.set(8,4,15);
    if (close && id==='truck') direction.set(4,8,12);
    if (close && nose) {
      center.set(4.3,.13,0);
      direction.set(3,-.4,1.6);
    }
    const span = Math.max(size.y, (Math.max(size.x,size.z))/ratio, size.z*.66);
    const distance = close && nose ? Math.max(3.93,2.8/ratio) :
      Math.max(close?3.7:12,span * (close?2.48:id==='truck'?2.57:2.23));
    const endpoint = direction.setLength(Math.min(orbit.maxDistance,distance)).add(center);
    const from = camera.position.clone(), start = orbit.target.clone();
    const old = hood?.rotation.z ?? 0;
    if (hood && id==='weather') hood.visible = !open;
    parts.forEach((obj,i)=>{
      obj.material.emissive.set(i===selected?0xff992d:0x000000);
      obj.material.emissiveIntensity = close ? .19 : .48;
    });
    const startTime = performance.now();
    const update = (time:number) => {
      const t = instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1,Math.max(0,(time-startTime)/850));
      const ease = t*t*(3-2*t);
      orbit.target.lerpVectors(start,center,ease);
      camera.position.lerpVectors(from,endpoint,ease);
      if (hood && id==='plane') hood.rotation.z = T.MathUtils.lerp(old,open ? 1.6 : 0,ease);
      if (!orbit.update()) draw();
      if (t<1) frame=requestAnimationFrame(update);
    };
    update(startTime);
  }
  let width = 0, height = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w===width && h===height)) return;
    width=w; height=h;
    ratio = w/h;
    camera.aspect = ratio;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    if (current) setView(current,true);
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  let down = new T.Vector2();
  const press = (e:PointerEvent)=>{down.set(e.clientX,e.clientY)};
  const release = (e:PointerEvent)=>{
    if (down.distanceTo(new T.Vector2(e.clientX,e.clientY))>5) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
    const hit = ray.intersectObjects(root.children.filter(obj=>obj.visible),false)[0]?.object.name;
    if (hit==='radome') pick(0);
    if (hit?.startsWith('antenna-')) pick(Number(hit.slice(8)));
  };
  canvas.addEventListener('pointerdown',press);
  canvas.addEventListener('pointerup',release);
  return {
    setView,
    zoom(factor:number) {
      interact();
      camera.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target);
      orbit.update();
    },
    dispose() {
      stop();
      canvas.removeEventListener('pointerdown',press);
      canvas.removeEventListener('pointerup',release);
      resizeObserver.disconnect();
      orbit.dispose();
      root.traverse(o=>{
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

export default function ModelStage({id,selected,onSelect}:Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const stage = useRef<ReturnType<typeof createStage>>(null);
  const pick = useRef(onSelect);
  const pickedPart = useRef<number | null>(null);
  pick.current=onSelect;
  const hasCover = id==='plane' || id==='weather';
  const [fallback,setFallback] = useState(false);
  const [close,setClose] = useState(false);
  const [open,setOpen] = useState(false);
  useEffect(()=>{
    const view = createStage(canvas.current!,marker.current!,id,i=>{
      pickedPart.current=i;
      pick.current(i);
      setClose(true);
      setOpen(i===0);
    });
    stage.current=view;
    setFallback(!view);
    view?.setView({selected,close:false,open:false},true);
    return ()=>{view?.dispose();stage.current=null};
  },[id]);
  useEffect(()=>{
    const automatic = selected===0 && hasCover;
    setOpen(automatic);
    setClose(pickedPart.current===selected || automatic && id==='plane');
    pickedPart.current=null;
  },[selected,id,hasCover]);
  useEffect(()=>{stage.current?.setView({selected,close,open})},[selected,close,open]);
  function whole() {
    setOpen(false);setClose(false);
    stage.current?.setView({selected,close:false,open:false});
  }
  const desc = platforms[id];
  return <div className="sp-model">
    <canvas ref={canvas} aria-label={desc.name+'三维模型'} hidden={fallback}/>
    <span ref={marker} hidden aria-hidden="true" className="sp-pin"/>
    {fallback ? <div className="sp-static">
      <img src={preview(id)} alt={desc.name}/>
      当前浏览器未启用 WebGL 2，显示静态模型。仍可选择天线查看用途。
    </div> : <>
      <div className="sp-zoom">
        <button onClick={()=>stage.current?.zoom(.78)} title="放大" aria-label="放大"><ZoomIn size={19}/></button>
        <button onClick={()=>stage.current?.zoom(1.28)} title="缩小" aria-label="缩小"><ZoomOut size={19}/></button>
        <button onClick={whole} title="复位" aria-label="复位"><RotateCcw size={18}/></button>
      </div>
      <div className="sp-caption"><Rotate3D size={17}/>拖动旋转 · 滚轮或双指缩放</div>
      <div className="sp-model-actions">
        <button onClick={whole} aria-pressed={!close}><Box size={16}/>整机</button>
        <button onClick={()=>{setClose(true);if(hasCover && selected===0)setOpen(true)}} aria-pressed={close}><Focus size={16}/>天线特写</button>
        {hasCover && <button onClick={()=>{if(!open)pick.current(0);setOpen(!open)}}>{open?'合上':'打开'}{id==='plane'?'机鼻':'天线罩'}</button>}
      </div>
    </>}
  </div>;
}
