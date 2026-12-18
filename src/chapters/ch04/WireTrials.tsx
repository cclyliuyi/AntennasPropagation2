import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { C0 } from '../../kernel/constants.ts';
import { blue, degrees, ink, LengthOrAngle, muted, orange, paper, rule, useFigureWidth } from './TrialFigure.tsx';
import type { S5State } from '../../components/ch04/S5YagiStudio.tsx';
import {
  designLpda, dipoleResonantLength, gammaFromZ, evalYagiField, evaluateChuLimit, helixGeometry, kaFromMaxDim,
  solveFoldedDipole, solveLpdaCarrel, solveYagi, YAGI_PRESETS,
} from '../../kernel/wire/index.ts';

const fmt = (x: number, digits = 1) => x.toFixed(digits).replace('-', '−');
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));

// Keep labels at book text size even when the reader narrows the page.
function Drawing({ describe, sketch }: {
  describe: string;
  sketch: (width: number) => { h: number; drawing: ReactNode };
}) {
  const { ref, width } = useFigureWidth();
  const { h, drawing } = sketch(width);
  return <div ref={ref} className="wt-plot wt-structure">
    <svg role="img" aria-label={describe} viewBox={'0 0 ' + width + ' ' + h}>{drawing}</svg>
  </div>;
}

function Arrow({ x, y, dx, dy, color, dashed }: {
  x: number; y: number; dx: number; dy: number; color: string; dashed?: boolean;
}) {
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) / degrees;
  const head = Math.min(8, length * .4);
  return <g transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'}>
    <line x2={length - head / 2} stroke={color} strokeWidth="2.5" strokeDasharray={dashed ? '4 3' : undefined} />
    <path d={'M' + length + ' 0l-' + head + ' -4v8Z'} fill={color} />
  </g>;
}

// Pointer drag is a shortcut for the adjacent keyboard-accessible range input.
function Grip({ x, y, horizontal = false, origin, change, slope }: {
  x: number; y: number; origin: number; slope: number; horizontal?: boolean; change: (v: number) => void;
}) {
  const drag = useRef({ start: 0, value: 0 });
  const coordinate = (ev: PointerEvent<SVGGElement>) => horizontal ? ev.clientX : ev.clientY;
  return <g className={'wt-knob' + (horizontal ? ' wt-knob-h' : '')}
    transform={'translate(' + x + ' ' + y + ') rotate(' + (horizontal ? 90 : 0) + ')'}
    onPointerDown={ev => {
      if (ev.button !== 0 || !ev.isPrimary) return;
      drag.current = { start: coordinate(ev), value: origin };
      ev.currentTarget.setPointerCapture(ev.pointerId);
      change(origin);
    }}
    onPointerMove={ev => {
      if (!ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
      change(drag.current.value + slope * (coordinate(ev) - drag.current.start));
    }}>
    <circle r="8" fill={paper} stroke={blue} strokeWidth="2" className="wt-grip" />
    <path d="M-3 -2h6M-3 2h6M-4 -13l4 -3 4 3M-4 13l4 3 4 -3" stroke={blue}
      strokeWidth="1.6" strokeLinecap="round" fill="none"/>
    <rect x="-23" y="-23" width="46" height="46" fill="transparent"/>
  </g>;
}

// 4.3. Use the real part of the input impedance, not the magnitude, for average power.
const pair = solveFoldedDipole({ lLambda: .5 });
export function feedAtOneWatt(folded: boolean) {
  const z = folded ? pair.zin : pair.zd;
  const current = 1 / Math.sqrt(z.re);
  return { current, total: current * (folded ? 2 : 1), resistance: z.re, voltage: current * Math.hypot(z.re, z.im) };
}

export function FoldTrial() {
  const [folded, setFolded] = useState(false);
  const { current, total, resistance, voltage } = feedAtOneWatt(folded);
  const mA = fmt(1000 * current) + ' mA';
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>多接一根导线，馈线上的电流会更大吗？</figcaption>
    <div className="wt-note">每次都调节电源，让天线辐射 1 W。这里固定总长 0.500λ，比较无耗单杆和等径折合振子。电流和电压均为有效值。</div>
    <Drawing describe={(folded ? '折合' : '普通') + '振子，馈电电流 ' + mA} sketch={w => {
      const c = w / 2;
      const half = Math.min(w * .42, 235);
      const length = half * (folded ? .36 : .72);
      const wire = (yy: number) => <g>
        {[-1, 1].map(side => <Arrow key={side} x={c + side * half / 2 - length / 2} y={yy}
          dx={length} dy={0} color={blue}/>)}
        <text x={c} y={yy - 8} fill={blue}>{mA}</text>
      </g>;
      return { h: 190, drawing: <>
        <path d={'M' + (c - half) + ' 104V46H' + (c + half) + 'V104'}
          stroke={folded ? ink : muted} strokeDasharray={folded ? undefined : '5 6'}
          opacity={folded ? 1 : .5} strokeWidth={folded ? 4 : 1.5} fill="none" strokeLinejoin="round" />
        {folded ? wire(31) : <text x={c} y="28" fill={muted}>预留第二根导线的位置</text>}
        <path d={'M' + (c - half) + ' 104H' + (c - 11) + 'M' + (c + 11) + ' 104H' + (c + half)}
          stroke={ink} strokeWidth="4" strokeLinecap="round" />
        {wire(88)}
        <path d={'M' + (c - 11) + ' 104v53M' + (c + 11) + ' 104v53'} stroke={muted} strokeWidth="2"/>
        {[-1, 1].map(s => <circle key={s} cx={c + 11 * s} cy="104" r="4" stroke={orange} fill={paper} strokeWidth="2"/>)}
        <circle cx={c} cy="156" r="16" fill={paper} stroke={orange} strokeWidth="2"/>
        <path d={'M' + (c - 9) + ' 156q4.5 -12 9 0t9 0'} fill="none" stroke={orange} strokeWidth="1.7"/>
        <text x={c - 30} y="142" fill={muted} textAnchor="end">馈口电流</text>
        <text x={c - 30} y="165" fill={orange} textAnchor="end" className="wt-value">{mA}</text>
        <text x={c + 30} y="142" fill={muted} textAnchor="start">馈口电压</text>
        <text x={c + 30} y="165" fill={orange} textAnchor="start" className="wt-value">{fmt(voltage, 2)} V</text>
      </> };
    }}/>
    <div className="wt-controls">
      <button type="button" className="wt-act" onClick={() => setFolded(!folded)}>{folded ? '移走第二根导线' : '接上第二根导线'}</button>
      <span>同向电流之和　{fmt(total * 1000)} mA</span><span>输入电阻　{fmt(resistance)} Ω</span>
    </div>
    <div className="wt-result" role="status">{folded
      ? <>两条线平分同向电流。馈口电流<b>减半</b>，端口电压变为两倍。固定辐射功率，按电流平方反推的电阻会变成几倍？</>
      : <>先看蓝箭头，长度表示导线中部的电流大小。把相邻导线的两端接上，比较馈口和整副天线的读数。</>}</div>
    <div className="wt-note">两线间距远小于波长，图中放大了间距。输入电阻只取阻抗实部，电压读数保留电抗的影响。</div>
  </figure>;
}

export function foldedMatch(shortened:boolean, includeX:boolean) {
  const length = shortened ? dipoleResonantLength(.001).lRes : .5;
  const {zd, zin} = solveFoldedDipole({lLambda:length, sLambda:.02, a1Lambda:.001, radiusRatio:1});
  const reflected = 100 * gammaFromZ(zin.re, includeX ? zin.im : 0, 300).mag ** 2;
  return {length, single:zd.re, resistance:zin.re, x:zin.im, reflected};
}

export function FoldComparison() {
  const [includeX, reveal] = useState(false);
  const pair = useMemo(()=>[foldedMatch(false,includeX), foldedMatch(true,includeX)],[includeX]);
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>接上 300 Ω 平衡线，哪一副反射得少？</figcaption>
    <div className="wt-controls">
      <button type="button" aria-pressed={!includeX} onClick={()=>reveal(false)}>暂把电抗当成零</button>
      <button type="button" aria-pressed={includeX} onClick={()=>reveal(true)}>计入电抗</button>
    </div>
    <div className="wt-compare" role="group" aria-label="两种长度的等径折合振子">
      {pair.map((v,i)=><div key={i}>
        <strong>{i?'缩至单杆谐振长度':'几何半波'} · {fmt(v.length,4)}λ</strong>
        <span>单杆电阻　{fmt(v.single)} Ω</span>
        <span>折合电阻　{fmt(v.resistance)} Ω</span>
        <span>折合电抗　{includeX?'+'+fmt(v.x)+' Ω':'暂略'}</span>
        <span>{includeX?'反射功率占比':'仅按电阻估计'}　<b>{fmt(v.reflected,2)}%</b></span>
        <span className="wt-fill" aria-hidden="true"><i style={{width:(v.reflected*10)+'%'}}/></span>
      </div>)}
    </div>
    <div className="wt-result" role="status">{includeX
      ? '几何半波的电阻更接近 300 Ω，但还带有约 170 Ω 电抗。短一些的那副，反射功率反而更小。'
      : '只看电阻，几何半波占优。现在把电抗放回去，看两根功率条会不会交换长短。'}</div>
    <div className="wt-note">每格用同一标尺，满条为入射功率的 10%。两线半径均为 0.001λ，间距 0.02λ。单杆谐振时，折合后的电抗仍可能略偏离零。</div>
  </figure>;
}

// 4.4. Phasors are normalized to the field from the actual driven current in
// this configuration. Both observation directions use this same reference.
export function twoRods(length: number, installed: boolean, spacing=.20) {
  const { elements, aLambda } = YAGI_PRESETS.gate_g3;
  const rods = installed ? [{ ...elements[0], L: length, x:-spacing }, { ...elements[1] }] : [{ ...elements[1] }];
  const config: S5State = { elements: rods, aLambda, foldedDriven: false, z0: 50 };
  const solution = solveYagi(config.elements, config);
  const driven = solution.elements[solution.drivenIndex];
  const passive = solution.elements.find(e => !e.driven);
  function observe(phi: number) {
    const source = evalYagiField([driven], Math.PI / 2, phi);
    const induced = evalYagiField(passive ? [passive] : [], Math.PI / 2, phi);
    const scale = source.re ** 2 + source.im ** 2;
    const re = (source.re * induced.re + source.im * induced.im) / scale;
    const im = (source.re * induced.im - source.im * induced.re) / scale;
    return { re, im, amplitude: Math.hypot(1 + re, im), separation: Math.abs(Math.atan2(im, re) / degrees) };
  }
  return { config, passive, before: observe(Math.PI / 2), back: observe(Math.PI), front: observe(0), fb: solution.fbDb };
}

type FieldPair = ReturnType<typeof twoRods>['front'];

function RodField({ x, forward, field, propagated, unit }: {
  x:number; forward: boolean; field: FieldPair; propagated:boolean; unit:number;
}) {
  const y = 93, ox = x - unit * .68;
  const dx = unit * field.re, dy = -unit * field.im;
  return <g>
    <text x={x} y="16">{forward ? '前方　+x' : '后方　−x'}</text>
    <text x={x} y="38" fill={muted}>{!propagated ? '尚未计入路程差' : forward ? '多走 λ/4，减 90°' : '少走 λ/4，加 90°'}</text>
    <Arrow x={ox} y={y} dx={unit} dy={0} color={orange}/>
    <Arrow x={ox+unit} y={y} dx={dx} dy={dy} color={blue}/>
    {propagated && <>
      <Arrow x={ox} y={y} dx={dx+unit} dy={dy} color={ink} dashed/>
      <text x={x} y="165" className="wt-value">{'合成 '+fmt(field.amplitude,2)+' 倍'}</text>
    </>}
    <circle cx={ox} cy={y} r="3" fill={orange}/>
    <text x={x} y="142" fill={muted}>{'夹角 '+fmt(field.separation)+'°'}</text>
  </g>;
}

export { YagiTrial } from './YagiTrial.tsx';

export function YagiArrival() {
  const [propagated, apply] = useState(true);
  const {before,front,back} = useMemo(()=>twoRods(.5,true,.25),[]);
  return <figure className="wt-trial ya-arrival" data-no-math="true">
    <figcaption>同一对电流，为什么在前方相长、后方相消？</figcaption>
    <div className="ya-choices" role="group" aria-label="比较传播前后的场相量">
      <button type="button" aria-pressed={!propagated} onClick={()=>apply(false)}>先看两杆的初相差</button>
      <button type="button" aria-pressed={propagated} onClick={()=>apply(true)}>计入传播路程差</button>
    </div>
    <Drawing describe={propagated?'前方场幅为有源振子贡献的 1.56 倍，后方只有约 0.53 倍':'两根杆的电流初相差均为 115.4 度'} sketch={w=>{
      const unit=Math.min(75,w*.22);
      return {h:170,drawing:<>
        <line x1={w/2} x2={w/2} y1="6" y2="166" stroke={rule}/>
        <RodField x={w*.25} forward={false} field={propagated?back:before} propagated={propagated} unit={unit}/>
        <RodField x={w*.75} forward field={propagated?front:before} propagated={propagated} unit={unit}/>
      </>};
    }}/>
    <div className="wt-signs"><span>有源振子的场</span><span>后杆的场</span>{propagated&&<span>合成场</span>}</div>
    <div className="wt-result" role="status">{!propagated
      ? '把有源振子的场幅记作 1。后杆的场相量从橙色箭头的尖端出发，逆时针转过 115.4°。现在让它们分别走到两个观察点。'
      : '前方相差 25.4°，两个箭头接近同向。后方相差 205.4°，两箭头的较小夹角为 154.6°，彼此抵消了一部分。图中倍数都以此时有源振子单独贡献的场幅为 1。'}</div>
  </figure>;
}

// 4.5. The sloping line is the same conductor, drawn on the unwrapped cylinder.
export function turnAtPitch(pitch: number) {
  return helixGeometry(1, Math.atan(pitch) / degrees, 1);
}

export function HelixTrial() {
  const [pitch, setPitch] = useState(.20);
  const adjust = (v: number) => setPitch(Math.round(clamp(v, .10, .50) * 100) / 100);
  const shape = turnAtPitch(pitch);
  const length = fmt(shape.l0Lambda, 3) + ' λ';
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>把螺距拉到两倍，一圈导线也变成两倍长吗？</figcaption>
    <div className="wt-note">固定圆周长为 1 λ。拖动螺旋末端，让螺距从 0.20 λ 变到 0.40 λ。对照同一圈导线的展开图。</div>
    <Drawing describe={'沿线长 ' + length + '，轴向间距 ' + fmt(pitch, 2) + ' λ'} sketch={w => {
      const small = w < 410;
      const center = small ? w / 2 : w * .21;
      const scale = Math.min(258, small ? w * .78 : w * .49);
      const radius = scale / (2 * Math.PI), y = 94;
      const start = center - .25 * scale, end = start + pitch * scale;
      const x1 = (small ? w / 2 : w * .715) - scale / 2, x2 = x1 + scale;
      const base = (small ? 165 : 0) + Math.max(120, scale / 2 + 34);
      const top = base - scale * pitch;
      const halfTurn = (offset: number) => Array.from({ length: 51 }, (_, j) => {
        const f = j / 100 + offset;
        const angle = 2 * Math.PI * f;
        return (j ? 'L' : 'M') + (start + f * (end - start) - .28 * radius * Math.sin(angle)) + ' ' + (y - radius * Math.cos(angle));
      }).join('');
      return { h: Math.max(183, base + 36), drawing: <>
        <text x={center} y="16">圆柱上的一圈</text>
        <line x1={start - 24} x2={center + .25 * scale + 24} y1={y} y2={y} stroke={muted} strokeDasharray="3 4"/>
        {[start, end].map(x => <ellipse key={x} cx={x} cy={y} rx={.28 * radius} ry={radius} fill="none" stroke={muted} opacity=".55"/>)}
        <path d={halfTurn(.5)} fill="none" stroke={blue} strokeWidth="2.5" strokeDasharray="5 3"/>
        <path d={halfTurn(0)} fill="none" stroke={blue} strokeWidth="3.5"/>
        <circle cx={start} cy={y - radius} r="4" fill={blue}/>
        <path d={'M' + start + ' ' + (y + radius + 8) + 'v8h' + (end - start) + 'v-8'}
          fill="none" stroke={orange} strokeWidth="2"/>
        <Grip x={end} y={y - radius} origin={pitch} slope={1 / scale} horizontal change={adjust}/>
        <text x={center} y={y + radius + 36} fill={orange}>轴向前进 {fmt(pitch, 2)} λ</text>
        <path d={'M' + x1 + ' ' + base + 'L' + x2 + ' ' + top + 'V' + base + 'Z'} fill={blue} fillOpacity=".06"/>
        <line x1={x1} y1={base} x2={x2} y2={base} stroke={muted} strokeWidth="1.5"/>
        <line x1={x2} x2={x2} y1={top} y2={base} stroke={orange} strokeWidth="3"/>
        <path d={'M' + (x2 - 8) + ' ' + base + 'v-8h8'} stroke={muted} fill="none"/>
        <line x1={x1} x2={x2} y1={base} y2={top} stroke={blue} strokeWidth="3"/>
        <g transform={'translate(' + ((x1 + x2) / 2) + ' ' + ((top + base) / 2) + ') rotate(-' + shape.alphaDeg + ')'}>
          <text y="-12" fill={blue}>沿线走 {length}</text>
        </g>
        <text x={(x1 + x2) / 2} y={base + 24} fill={muted}>圆周展开　1 λ</text>
      </> };
    }}/>
    <LengthOrAngle name="螺距" min={.1} max={.5} step={.01} value={pitch} display={fmt(pitch, 2) + ' λ'}
      labels={['0.10 λ', '0.30 λ', '0.50 λ']} change={adjust}/>
    <div className="wt-result" role="status">相邻两圈的对应点沿导线相隔 <b>{length}</b>，朝轴向远处的观察点却只近了 <b>{fmt(pitch, 2)} λ</b>。算相位时，哪一段用沿线的波速，哪一段用自由空间波速？</div>
  </figure>;
}

// 4.6. The current maximum need not sit on the exact half-wave element.
// Use actual currents from the same mutual-impedance network as the full lab.
const lpda = designLpda({ tau: .85, sigma: .16, fMinMhz: 100, fMaxMhz: 300 });
export function scanArray(freqMhz: number) {
  const result = solveLpdaCarrel({ design: lpda, freqMhz });
  const active = result.elements[result.activeElementIndex - 1];
  return { ...result, active };
}

export function BandTrial() {
  const [frequency, tune] = useState(100);
  const { elements, active, lambdaM } = useMemo(() => scanArray(frequency), [frequency]);
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>保持导线不动，把频率调高，电流集中到哪里？</figcaption>
    <div className="wt-note">12 根振子共用一对交叉馈线。每根长度都是前一根的 0.85 倍。蓝线越粗，中点电流越大，橙点标出最大值。</div>
    <Drawing describe={'最大电流在第 ' + active.index + ' 根振子上。'} sketch={w => {
      const narrow = w < 460;
      const head = narrow ? 40 : 70;
      const tail = w - (narrow ? 10 : 28);
      const half = Math.min(105, w * .24);
      const cy = half + 16;
      const xpos = (v: number) => head + (tail - head) * v / lpda.boomLengthM;
      const height = (v: number) => half * v / elements[0].lengthM;
      const mark = height(lambdaM / 2);
      const guideX = head * .38;
      const ax = xpos(active.xAlongBoomM);
      const barTop = cy - height(active.lengthM);
      return { h: cy + half + 37, drawing: <>
        <path d={'M' + (guideX + 6) + ' ' + (cy - mark) + 'h-6v' + (2 * mark) + 'h6'} stroke={orange} strokeWidth="1.5" fill="none"/>
        <text x={guideX} y={cy + half + 26} fill={orange} className="wt-small">λ/2</text>
        <g fill="none" stroke={muted} opacity=".65" strokeWidth="1.25">
          {[-1, 1].map(sign => <path key={sign} d={elements.map((el, i) =>
            (i ? 'L' : 'M') + xpos(el.xAlongBoomM) + ' ' + (cy + (i % 2 ? -sign : sign) * 3.5)).join('')}/>)}
        </g>
        {elements.map(el => {
          const x = xpos(el.xAlongBoomM), h = height(el.lengthM);
          return <g key={el.index}>
            <line x1={x} x2={x} y1={cy - h} y2={cy + h} stroke={muted} strokeWidth="1.25" strokeLinecap="round"/>
            <line x1={x} x2={x} y1={cy - h} y2={cy + h} stroke={blue}
              strokeWidth={1 + (narrow ? 5 : 8) * el.iNorm} strokeOpacity={el.iNorm} strokeLinecap="round"/>
          </g>;
        })}
        <circle cx={ax} cy={cy} r="5" stroke={paper} strokeWidth="1.5" fill={orange}/>
        {barTop > 35 && <line x1={ax} y1="24" x2={ax} y2={barTop - 7} stroke={orange} strokeDasharray="2 3"/>}
        <text x={ax} y="16" fill={orange}>第 {active.index} 根</text>
        <text x={head} y={cy + half + 26} textAnchor="start" fill={muted}>长端</text>
        <text x={tail} y={cy + half + 26} textAnchor="end" fill={muted}>短端</text>
      </> };
    }}/>
    <LengthOrAngle name="工作频率" min={100} max={300} step={1} value={frequency} display={frequency + ' MHz'}
      labels={['100', '200', '300']} change={tune}/>
    <div className="wt-result" role="status">此时半波长为 <b>{fmt(lambdaM * 50)} cm</b>。第 <b>{active.index}</b> 根电流最大，长度 {fmt(active.lengthM * 100)} cm，约为 {fmt(active.lLambda, 2)} λ。
      {frequency === 100 ? '把频率调到 200 MHz，观察左侧的半波标尺和电流较强的几根振子。' : '最粗的一根不一定恰好等于半波长。留意它旁边的几根，它们也参与辐射。'}</div>
    <div className="wt-note">每个频点都用当时最大的电流作参考，只比较同一频点下各杆的电流大小。单元间的耦合可能让峰值在相邻振子间跳动。</div>
  </figure>;
}

// A size estimate only. A truncated spiral does not have a sharp passband edge here.
export function spiralScale(mhz:number) {
  const lambdaCm=C0 / (mhz*1e4);
  const radius=lambdaCm / (2*Math.PI);
  return {lambdaCm,radius,inside:radius>=18 && radius<=52};
}

export function SpiralTrial() {
  const [mhz,tune] = useState(100);
  const {lambdaCm,radius,inside}=spiralScale(mhz);
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>找一个周长约等于波长的圆</figcaption>
    <div className="wt-note">保持双臂等角螺旋不动，频率从 100 MHz 加倍。橙圈的半径会减半吗？</div>
    <Drawing describe={'橙圈半径 '+fmt(radius)+' cm，'+(inside?'落在螺旋范围内':'已进入内侧空白')} sketch={w=>{
      const s = Math.min((w-24)/108,2.5);
      const c=w/2, y=56*s;
      const arm = Array.from({length:321},(_,i)=>{
        const u=i/320, a=u*4*Math.PI, r=18*Math.pow(52/18,u)*s;
        return (r*Math.cos(a)).toFixed(2)+','+(r*Math.sin(a)).toFixed(2);
      }).join(' ');
      return {h:2*y+32,drawing:<g transform={'translate('+c+' '+y+')'}>
        {[18,52].map(r=><circle key={r} r={r*s} stroke={muted} fill="none" strokeDasharray="3 4"/>)}
        {[0,180].map(a=><polyline key={a} points={arm} transform={'rotate('+a+')'} stroke={blue} strokeWidth="2.6" fill="none" strokeLinecap="round"/>)}
        <circle r={radius*s} stroke={orange} strokeWidth="3.5" fill="none" strokeDasharray={inside?undefined:'6 3'}/>
        <circle r="3.3" fill={orange}/>
        <Arrow x={0} y={0} dx={radius*s} dy={0} color={orange}/>
        <text y={y+16} fill={orange}>r ≈ {fmt(radius)} cm　周长 ≈ {fmt(lambdaCm)} cm</text>
      </g>};
    }}/>
    <LengthOrAngle name="螺旋工作频率" min={100} max={300} step={1} value={mhz} display={mhz+' MHz'}
      labels={['100','200','300']} change={tune} />
    <div className="wt-controls">{[100,200,240,300].map(f=><button key={f} type="button"
        aria-pressed={mhz===f} onClick={()=>tune(f)}>{f} MHz</button>)}</div>
    <div className="wt-result" role="status">估计半径 <b>{fmt(radius)} cm</b>。{!inside
      ? '橙圈已经落在 18 cm 的内缘以内。再提高频率，不能继续按完整螺旋来推断。'
      : mhz===100 ? '先记住外缘附近的圆，再点 200 MHz。' : '圆沿半径连续移动。慢慢拖向 300 MHz，看看它在什么地方离开螺旋。'}</div>
    <div className="wt-note">灰色虚线是 18 cm 和 52 cm 的截断边界。橙圈按 2πr ≈ λ 估计活动区的位置，不表示电流只在圈上流动。图中省略了馈电结构。</div>
  </figure>;
}

// 4.7. This example bounds the complete free-space radiator, not just the
// exposed part of a vehicle antenna. The single-resonance estimate is not a
// guarantee of attainable bandwidth for any given construction.
export function sizeAt100MHz(diameterCm: number) {
  const centerMHz = 100;
  const ka = kaFromMaxDim(diameterCm / 100, centerMHz);
  const limit = evaluateChuLimit({ ka, etaRad: 1, pol: 'linear', vswr: 2 });
  return { ka, q: limit.qMinLossless, bandwidthMHz: centerMHz * limit.fbwMaxLosslessPct / 100 };
}

const fullSize = sizeAt100MHz(60);
export function SizeTrial() {
  const [cm, set] = useState(60);
  const adjust = (v: number) => set(Math.round(clamp(v, 10, 60)));
  const { ka, bandwidthMHz } = sizeAt100MHz(cm);
  const fraction = bandwidthMHz / fullSize.bandwidthMHz;
  const targetMHz = 3;
  return <figure className="wt-trial" data-no-math="true">
    <figcaption>包围球直径减半，带宽也只会减半吗？</figcaption>
    <div className="wt-note">把整副独立天线连同回流导体装进一个球。中心频率固定在 100 MHz，把球径从 60 cm 缩至 30 cm，能保住 3 MHz 的带宽吗？</div>
    <Drawing describe={'直径 ' + cm + ' 厘米，带宽上限估计为 ' + fmt(bandwidthMHz, 2) + ' MHz'} sketch={w => {
      const stacked = w < 490;
      const cx = stacked ? w / 2 : w * .17, cy = 80;
      const r = 67 * cm / 60;
      const x = stacked ? w / 2 : w * .675;
      const t = stacked ? 187 : 0;
      const span = (stacked ? w - 54 : w * .57) / 2;
      const bar = (p: number, y: number, color: string, text: string) => <g className="wt-band">
        <line x1={x - span} x2={x + span} y1={y} y2={y} stroke={rule} strokeLinecap="butt" strokeWidth="9" />
        <line x1={x - span * p} x2={x + span * p} y1={y} y2={y} stroke={color} strokeWidth="9" />
        <text x={x} y={y - 17} fill={color}>{text}</text>
      </g>;
      return { h: t + 180, drawing: <>
        <circle cx={cx} cy={cy} r="67" fill="none" stroke={muted} opacity=".6" strokeDasharray="3 4"/>
        <circle cx={cx} cy={cy} r={r} fill={blue} fillOpacity=".07" stroke={blue} strokeWidth="1.6"/>
        <ellipse cx={cx} cy={cy} rx={r} ry={r * .27} stroke={blue} strokeDasharray="4 4" fill="none"/>
        <line x1={cx - r} x2={cx + r} y1={cy} y2={cy} stroke={blue} strokeWidth="1.8"/>
        <circle cx={cx} cy={cy} r="2.5" fill={ink}/>
        <Grip x={cx + r} y={cy} origin={cm} slope={60 / 67} horizontal change={adjust}/>
        <text x={cx} y="171" fill={muted}>电尺寸 ka = {fmt(ka, 3)}</text>
        <text x={x} y={t + 18}>带宽上限估计</text>
        {bar(1, t + 70, muted, '60 cm　' + fmt(fullSize.bandwidthMHz, 2) + ' MHz')}
        {bar(fraction, t + 132, orange, cm + ' cm　' + fmt(bandwidthMHz, 2) + ' MHz')}
        {[-1,1].map(side=><line key={side}
          x1={x+side*span*targetMHz/fullSize.bandwidthMHz} x2={x+side*span*targetMHz/fullSize.bandwidthMHz}
          y1={t+120} y2={t+145} stroke={blue} strokeWidth="2"/>)}
        <text x={x} y={t + 168} fill={blue}>蓝色刻线之间为 3 MHz</text>
      </> };
    }}/>
    <LengthOrAngle name="包围球直径" min={10} max={60} step={1} value={cm} display={cm + ' cm'}
      labels={['10', '35', '60']} change={adjust}/>
    <div className="wt-result" role="status">
      {cm < 60 ? <>带宽上限约为起点的 <b>{fmt(fraction * 100)}%</b>。
        {bandwidthMHz < targetMHz ? '橙线够不到蓝色刻线了。少了这一点空间，为什么会损失这么多带宽？' :
          '橙线还够得着两端的蓝色刻线。再缩小一点试试。'}</>
        : '先猜橙线还能剩多长，再向左拖动球的右边缘。'}</div>
    <div className="wt-note">这里按无耗单模、中心匹配、单谐振估算驻波比不超过 2 的带宽上限。</div>
  </figure>;
}

