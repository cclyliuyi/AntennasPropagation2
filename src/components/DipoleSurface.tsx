import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { fieldRadius } from '../kernel/dipolePlate.ts';

type Point = [number, number, number];
const pi = Math.PI;
const meridians = 80;
const parallels = 48;
const initial = { yaw: -1.06, pitch: .46 };

function point(theta: number, phi: number): Point {
  return [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
}

function mesh(gamma: number) {
  return Array.from({ length: parallels + 1 }, (_, i) =>
    Array.from({ length: meridians + 1 }, (_, j) => {
      const p = point(i * pi / parallels, j * 2 * pi / meridians);
      const r = fieldRadius(gamma, ...p);
      return p.map(v => r * v) as Point;
    }));
}

// Orthographic projection. Rotate projected vertices only, keeping the sampled
// far field and its scale independent of camera position. No WebGL required.
function draw(canvas: HTMLCanvasElement, nodes: Point[][], view: typeof initial) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const dark = canvas.ownerDocument.documentElement.dataset.theme === 'dark';
  const gridInk = dark ? '#a8c8e162' : '#57779272';
  const copper = dark ? '#ffbd81' : '#a3460c';
  const blue = dark ? '#d9ebfa' : '#163f62';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const scale = Math.min(width * .389, height * .495);
  ctx.setTransform(dpr, 0, 0, dpr, width*dpr/2, height*dpr/2);
  const c = Math.cos(view.yaw), s = Math.sin(view.yaw);
  const a = Math.cos(view.pitch), b = Math.sin(view.pitch);
  const project = ([x, y, z]: Point): Point => {
    const depth = c*x + s*y;
    return [(y*c-x*s)*scale, (depth*b-z*a)*scale, depth*a+z*b];
  };
  function stroke(points: Point[], color: string, weight = 1) {
    ctx!.beginPath();
    for (const [x,y] of points) ctx!.lineTo(x,y);
    ctx!.strokeStyle = color;
    ctx!.lineWidth = weight;
    ctx!.stroke();
  }
  ctx.setLineDash([2,4]);
  for (let j = 0; j < 6; ++j) {
    stroke(Array.from({length:121}, (_,i)=>project(point(i*pi/60,j*pi/6))), gridInk, .8);
  }
  for (let j = 1; j < 6; ++j) {
    stroke(Array.from({length:121}, (_,i)=>project(point(j*pi/6,i*pi/60))), gridInk, .8);
  }
  ctx.setLineDash([]);
  const grid = nodes.map(row=>row.map(project));
  const faces = [];
  for (let i=0; i<parallels; i++) {
    for (let j=0; j<meridians; j++) {
      const corners = [grid[i][j], grid[i+1][j], grid[i+1][j+1], grid[i][j+1]];
      const depth = corners.reduce((sum,p)=>sum+p[2],0)/4;
      faces.push({ corners, depth, i, j });
    }
  }
  faces.sort((u,v)=>u.depth-v.depth);
  ctx.lineJoin = 'round';
  for (const { corners, depth, i, j } of faces) {
    const light = .48 + .40*depth - .28*corners[0][1]/scale;
    ctx.beginPath();
    for (const [x,y] of corners) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = 'hsla(205, 62%, '+((dark ? 15 : 40)+33*light)+'%, .78)';
    ctx.fill();
    ctx.strokeStyle = dark ? '#d5edff63' : '#174d773d';
    ctx.lineWidth = .65;
    ctx.stroke();
    if (i === parallels/2) stroke([corners[0],corners[3]], copper, 1.7);
    if (j % 10 === 0) stroke([corners[0],corners[1]], blue+'7a', 1);
  }
  const axes: Point[] = [[1,0,0],[0,1,0],[0,0,1]];
  ctx.font = 'italic 16px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  axes.forEach((axis,i)=>{
    const [x,y] = project(axis);
    const d = Math.hypot(x,y);
    if (d < 20) return;
    const ink = i === 1 ? copper : blue;
    ctx.setLineDash([3,4]);
    stroke([[0,0,0],[x,y,0]],ink+'9a');
    const tx = Math.min(width/2-8,Math.max(8-width/2,x*(1+14/d)));
    const ty = Math.min(height/2-10,Math.max(10-height/2,y*(1+14/d)));
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = dark ? '#152638' : '#f8fbfe';
    ctx.strokeText('xyz'[i], tx, ty);
    ctx.fillStyle = ink;
    ctx.fillText('xyz'[i], tx, ty);
  });
}

export const DipoleSurface = memo(function DipoleSurface({ gamma }: { gamma: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view,setView] = useState(initial);
  const drag = useRef<{x:number; y:number; start:typeof initial} | null>(null);
  const nodes = useMemo(()=>mesh(gamma), [gamma]);
  const rotate = (yaw:number, pitch:number) => setView({yaw, pitch: Math.min(1.52,Math.max(-1.52,pitch))});
  useEffect(()=>{
    const el = canvas.current!;
    const paint = ()=>draw(el,nodes,view);
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    const theme = new MutationObserver(paint);
    theme.observe(el.ownerDocument.documentElement, { attributes:true, attributeFilter:['data-theme'] });
    return ()=>{observer.disconnect(); theme.disconnect();};
  },[nodes,view]);
  return <div className="dip-surface">
    <canvas ref={canvas} tabIndex={0} role="img"
      aria-label={`张角 ${gamma}° 的三维远场幅度方向图。拖动或用方向键旋转，Home 键复位。`}
      onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {x:e.clientX,y:e.clientY,start:view};
      }}
      onPointerMove={e=>{
        const d = drag.current;
        if (d) rotate(d.start.yaw+(e.clientX-d.x)*.012,d.start.pitch+(e.clientY-d.y)*.012);
      }}
      onLostPointerCapture={()=>{ drag.current=null; }}
      onKeyDown={e=>{
        if (e.key === 'Home') setView(initial);
        else if (e.key.startsWith('Arrow')) {
          rotate(view.yaw+(e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0),
            view.pitch+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0));
        } else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    />
    <button type="button" className="dip-reset" onClick={()=>setView(initial)} aria-label="复位三维视角" title="复位视角"><RotateCcw size={16}/></button>
  </div>;
});
