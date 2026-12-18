import { useState, type PointerEvent } from 'react';
import type { S2State } from '../../components/ch04/S2GroundImage.tsx';
import { monopoleOverPec } from '../../kernel/wire/ground.ts';
import {
  blue, CurrentArrow, degrees, halfWave, halfWavePower, ink, LengthOrAngle, muted, orange, paper, powerContour, rule, useFigureWidth,
} from './TrialFigure.tsx';

const monopole = monopoleOverPec(.25);
const angleText = (a: number) => (a < 0 ? '−' : '') + Math.abs(a) + '°';
const intensityText = (u: number) => (u * 1e3).toFixed(2);

// Free-space reference radiates 1 W. Current is RMS, losses are omitted.
// The image replaces the plane only for calculating the upper half-space.
export function mirrorReading(angle: number, roof: boolean, fixedPower: boolean) {
  const current = Math.sqrt((roof && fixedPower ? 2 : 1) / halfWave.rrOhm);
  const radiation = roof ? monopole.zin.re : halfWave.rrOhm;
  const power = current ** 2 * radiation;
  const D = roof ? monopole.directivity : halfWave.directivity;
  const shape = roof ? monopole.pattern(angle * degrees) ** 2 : halfWavePower(angle * degrees);
  return { current, power, D, U: power * D * shape / (4 * Math.PI) };
}

function Mast({ width, roof, image, fixedPower }: { width: number; roof: boolean; image: boolean; fixedPower: boolean }) {
  const x = width * .52, y = 143, compact = width < 164;
  const currentWidth = Math.min(40, width * .23) * (roof && fixedPower ? Math.SQRT2 : 1);
  const arm = (side: number) => {
    const virtual = side === 1 && roof;
    const color = virtual ? orange : blue;
    const curve = Array.from({ length: 41 }, (_, i) => {
      const v = Math.cos(i * Math.PI / 80);
      return (x + currentWidth * v).toFixed(2) + ' ' + (y + side * i * 2);
    }).join('L');
    return <g>
      <path d={`M${x} ${y}L${curve}Z`} fill={color} opacity=".13" />
      <path d={'M' + curve} stroke={color} fill="none" strokeDasharray={virtual ? '4 3' : undefined} strokeWidth="1.8" />
      <line x1={x} x2={x} y1={y + 6 * side} y2={y + 80 * side} stroke={virtual ? orange : ink}
        strokeDasharray={virtual ? '5 5' : undefined} strokeWidth={virtual ? 2.4 : 4.5} />
      <CurrentArrow x={x + currentWidth * .48} from={y + side * 33 + 14} to={y + side * 33 - 14} color={color} />
      <text x={x - 10} y={y + side * 43 + 4} fill={color} textAnchor="end" fontSize="12">
        {virtual ? '镜像' : compact ? 'λ/4' : '约 75 cm'}
      </text>
    </g>;
  };
  return <g>
    <text x={width / 2} y={19} fontSize={compact ? 12 : 14}>{roof ? '车顶单极子' : '自由空间振子'}</text>
    {roof && <>
      <path d={`M3 ${y} H${width - 5} v7 H3Z`} fill={rule} />
      <path d={`M3 ${y} H${width - 5}`} stroke={ink} strokeWidth="2" />
      <path d={`M5 185L${width * .18} 159 Q${width * .21} 153 ${width * .25} 153 H${width * .77} Q${width * .83} 153 ${width * .86} 160 L${width - 6} 185`}
        stroke={muted} strokeWidth="1.4" opacity=".65" fill="none" />
    </>}
    {arm(-1)}
    {(!roof || image) && arm(1)}
    <circle cx={x} cy={y} r={5.5} stroke={ink} strokeWidth="1.6" fill={paper} />
    <path d={`M${x - 2} ${y}h4`} stroke={ink} />
    <text x={width / 2} y={260} fontSize="12" fill={muted}>{roof ? '理想导电平面' : '两臂各约 75 cm'}</text>
  </g>;
}

function Probe({ angle, roof, image, fixedPower, setAngle }: {
  angle: number; roof: boolean; image: boolean; fixedPower: boolean; setAngle: (angle: number) => void;
}) {
  const { ref, width } = useFigureWidth();
  const split = Math.round(Math.min(240, Math.max(104, width * .36)));
  const y = 143, cx = (split + width) / 2, r = Math.min(101, (width - split) / 2 - 22);
  const px = cx + r * Math.cos(angle * degrees), py = y - r * Math.sin(angle * degrees);
  // Keep both contours on one unchanged scale, including when the student changes drive.
  const unit = r * .47;
  const original = powerContour(cx, y, unit, halfWavePower);
  const cut = roof ? powerContour(cx, y, unit * (fixedPower ? 2 : 1), halfWavePower, true) : original;
  const amp = roof && angle < 0 ? 0 : unit * halfWavePower(angle * degrees) * (roof && fixedPower ? 2 : 1);
  const update = (event: PointerEvent<SVGCircleElement>) => {
    if (!event.isPrimary || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const dx = event.clientX - rect.left - cx, dy = rect.top + y - event.clientY;
    if (Math.hypot(dx, dy) > 8) setAngle(Math.round(Math.atan2(dy, Math.max(0, dx)) / degrees));
  };
  return <div className="wt-plot" ref={ref}>
    <svg width="100%" viewBox={`0 0 ${width} 276`} role="img" aria-label={
      (roof ? '车顶单极子只向上半空间辐射。' : '半波振子上下对称辐射。') +
      (roof && image ? '下方虚线为等效镜像，电流与上方同向。' : '') +
      '探针位于 ' + angleText(angle) + '。'}>
      <Mast width={split} roof={roof} image={image} fixedPower={fixedPower} />
      <path d={`M${split} 4V270`} stroke={rule} />
      <text x={cx} y="19" fontSize={width < 440 ? 12 : 14}>功率方向图 · {angleText(angle)}</text>
      <circle cx={cx} cy={y} r={r} fill="none" stroke={rule} />
      <circle cx={cx} cy={y} r={unit} fill="none" stroke={rule} />
      {[-60, -30, 0, 30, 60, 90].map(a => {
        const dx = r * Math.cos(a * degrees), dy = r * Math.sin(a * degrees);
        return <line key={a} x1={cx - dx} y1={y + dy} x2={cx + dx} y2={y - dy} stroke={rule} strokeDasharray="2 4" />;
      })}
      {roof && <path d={original} stroke={muted} fill="none" strokeDasharray="4 4" strokeWidth="1.5" />}
      <path d={cut} fill={blue} fillOpacity=".13" stroke={blue} strokeWidth="2.2" />
      {roof && <path d={`M${cx - r - 5} ${y} H${cx + r + 5}`} stroke={ink} />}
      <line x1={cx} y1={y} x2={px} y2={py} stroke={orange} strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx={cx + amp * Math.cos(angle * degrees)} cy={y - amp * Math.sin(angle * degrees)} r="4" stroke={paper} fill={orange} />
      <circle cx={px} cy={py} r="8" fill={paper} stroke={orange} strokeWidth="2.5" />
      <circle cx={px} cy={py} r="3" fill={orange} />
      <text x={cx} y="265" fontSize="12" fill={orange}>拖动圆环上的探针</text>
      <circle cx={px} cy={py} r="23" className="wt-probe" fill="transparent" onPointerDown={e => {
        if (e.isPrimary && e.button === 0) e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerMove={update} />
    </svg>
  </div>;
}

export function MirrorTrial({ state, onChange }: { state: S2State; onChange: (next: Partial<S2State>) => void }) {
  const [roof, setRoof] = useState(false);
  const [image, setImage] = useState(true);
  const [fixedPower, setFixedPower] = useState(false);
  // S2 models only the upper hemisphere. Keep the probe's hemisphere local to this comparison.
  const [below, setBelow] = useState(false);
  const angle = below ? -state.probeDeg : state.probeDeg;
  const setAngle = (next: number) => {
    setBelow(next < 0);
    onChange({ probeDeg: Math.abs(next) });
  };
  const original = mirrorReading(angle, false, false), measured = mirrorReading(angle, roof, fixedPower);
  const u = intensityText(measured.U), u0 = intensityText(original.U);
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>车顶只留上半根，<wbr />原来的探针会读到多少？</figcaption>
    <p>让 100 MHz 的半波振子辐射 1 W。把车顶当作无限大理想导电平面，在相同距离上比较辐射强度。</p>
    <div className="wt-plate">
      <div className="wt-actions" role="group" aria-label="选择天线结构">
        <button type="button" aria-pressed={!roof} onClick={() => setRoof(false)}>完整振子</button>
        <button type="button" aria-pressed={roof} onClick={() => setRoof(true)}>上半根装到车顶</button>
        {roof && <label><input type="checkbox" checked={image} onChange={e => setImage(e.currentTarget.checked)} />显示镜像电流</label>}
      </div>
      <Probe angle={angle} roof={roof} image={image} fixedPower={fixedPower} setAngle={setAngle} />
      <LengthOrAngle name="探针仰角" min={-90} max={90} value={angle} display={angleText(angle)} step={1}
        labels={['−90°', '0°', '90°']} change={setAngle} />
    </div>
    <div className="wt-actions" role="group" aria-label="保持哪个量相同">
      <button type="button" aria-pressed={!fixedPower} onClick={() => setFixedPower(false)}>相同馈电电流</button>
      <button type="button" aria-pressed={fixedPower} onClick={() => setFixedPower(true)}>相同总辐射功率</button>
    </div>
    <p role="status">
      {roof ? <>{u0 === u ? <>探针读数仍为 <strong>{u} mW/sr</strong>。</> : <>探针读数从 {u0} 变为 <strong>{u} mW/sr</strong>。</>}{
        Math.abs(angle) === 90 ? '这里正对振子轴线。把探针移到斜上方再比较。'
          : angle < 0 ? '下方虚线保留原振子的轮廓。理想导电平面下没有辐射，镜像只用于计算上方的场。'
            : fixedPower ? '保持总辐射功率为 1 W，馈电电流增至原来的 √2 倍。上半空间同一方向的辐射强度随之加倍。'
              : '上半空间的场保持不变。对照原振子的虚线轮廓，把探针拖到水平线下方再试试。'
      }</> : <>探针读数为 <strong>{u0} mW/sr</strong>。{fixedPower ? '仍然辐射 1 W，' : '保持馈电电流不变，'}换成车顶单极子，读数会减半吗？</>}
    </p>
    {roof && <table className="wt-pair">
      <thead><tr><th scope="col">比较量</th><th scope="col">完整振子</th><th scope="col">车顶单极子</th></tr></thead>
      <tbody>
        <tr><th scope="row">电流有效值</th><td>{(original.current * 1000).toFixed(1)} mA</td><td>{(measured.current * 1000).toFixed(1)} mA</td></tr>
        <tr><th scope="row">总辐射功率</th><td>1.00 W</td><td>{measured.power.toFixed(2)} W</td></tr>
        <tr><th scope="row">最大方向性系数</th><td>{original.D.toFixed(2)}</td><td>{measured.D.toFixed(2)}</td></tr>
      </tbody>
    </table>}
    {roof && <p>最大方向性系数取决于峰值与全空间平均辐射强度的比。{fixedPower
      ? '平均值相同，峰值加倍，方向性系数随之加倍。'
      : '峰值不变，总功率减半，平均值也减半，方向性系数就加倍了。'}</p>}
  </figure>;
}

// A reflected velocity reverses its normal component. Multiplication by −q
// reverses the other component of the current. The drawing shows one instant.
export function imageComponents(angle:number) {
  const x=Math.cos(angle*degrees), z=Math.sin(angle*degrees);
  return {x,z,vx:x, vz:-z, jx:-x, jz:z};
}

export function ImageDirection() {
  const [angle, rotate] = useState(0);
  const v = imageComponents(angle);
  const vector=(x:number,y:number,dx:number,dz:number,negative:boolean,color:string)=>{
    const px=dx*48, py=-dz*48;
    return <g transform={'translate('+x+' '+y+')'}>
      <path d={'M0 0H'+px+'V'+py} fill="none" stroke={muted} strokeDasharray="3 4"/>
      <path d="M0 0H48m-9 -5 9 5-9 5" transform={'rotate('+Math.atan2(py,px)/degrees+')'}
        stroke={color} strokeWidth="3" strokeLinecap="round" fill="none"/>
      <circle r="10" fill={paper} stroke={color} strokeWidth="1.6"/>
      <text y="5" fill={color} fontWeight="650" textAnchor="middle">{negative?'−':'+'}</text>
    </g>
  };
  return <figure className="wt-trial gi-motion" data-no-math="true">
    <figcaption>把正电荷的运动方向转过来，镜像电流跟着怎么转？</figcaption>
    <svg viewBox="0 0 390 246" role="img" aria-label="上方是正电荷，下方是镜像负电荷。镜像速度上下翻转，镜像电流左右翻转。">
      <rect x="3" y="132" width="384" height="110" rx="4" fill={rule} opacity=".54"/>
      <g textAnchor="middle" fill={ink} fontSize="15">
        <text x="128" y="18">速度 v</text><text x="298" y="18">电流方向 qv</text>
        <text x="32" y="89" fill={muted}>实源</text><text x="32" y="191" fill={muted}>镜像</text>
        <path d="M3 132H387" stroke={ink} strokeWidth="1.6"/>
        <path d="M213 32V236" stroke={rule} strokeDasharray="3 5"/>
        {vector(128,85,v.x,v.z,false,blue)}{vector(298,85,v.x,v.z,false,orange)}
        {vector(128,185,v.vx,v.vz,true,blue)}{vector(298,185,v.jx,v.jz,true,orange)}
      </g>
    </svg>
    <LengthOrAngle name="运动方向与平面的夹角" min={0} max={90} step={1} value={angle} display={angle+'°'}
      labels={['水平','斜向','竖直']} change={rotate}/>
    <div className="wt-result" role="status">{angle===0?'两个电荷都向右走。下方是负电荷，所以镜像电流朝左。':
      angle===90?'镜像电荷向下走，又带负电，电流便和上方一样朝上。':
      '看右图的虚线投影。两个电流的水平分量反向，竖直分量同向。'}</div>
  </figure>;
}
