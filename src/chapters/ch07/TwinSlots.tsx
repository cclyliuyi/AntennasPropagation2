import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { C0 } from '../../kernel/constants.ts';
import { cavityEz } from '../../kernel/patch/cavity.ts';
import { analyzePatch } from '../../kernel/patch/tlmodel.ts';
import { slotPatternE } from '../../kernel/patch/slots.ts';

type Board = { WMm: number; LMm: number; epsR: number; hMm: number; fGhz: number };
const rad = Math.PI / 180;
const E = 'var(--ts-e)', M = 'var(--ts-m)', N = 'var(--ts-n)', ink = 'var(--ts-ink)';
const tidy = (value: number) => Math.abs(value) < 1e-12 ? 0 : value;

// In the xz section, +y goes into the page. Sample the cavity at the two open ends.
export function slotEdges(board: Board, phase: number, wrongNormal: boolean) {
  const time = tidy(Math.cos(phase * rad));
  const field = (fraction: number) =>
    tidy(time * cavityEz(1, 0, fraction * board.LMm, 0, board.LMm, board.WMm));
  const ends = [0, 1].map(i => {
    const nx = i === 1 && !wrongNormal ? 1 : -1;
    const ez = field(i);
    const crossY = tidy(-nx * ez);
    return { nx, ez, crossY, my: tidy(-2 * crossY) };
  });
  return { field, ends };
}

export function slotProbe(board: Board, theta: number, wrongNormal: boolean) {
  const { LeMm, modelValid } = analyzePatch(board.WMm, board.LMm, board.epsR, board.hMm);
  const lambda = C0 / (board.fGhz * 1e6);
  // e^jωt. Left path minus right path. Positive means the right field leads.
  const extra = LeMm * Math.sin(theta * rad);
  const lead = 360 * extra / lambda;
  const amplitude = wrongNormal ? Math.abs(Math.sin(lead * rad / 2))
    : slotPatternE(theta * rad, LeMm, lambda);
  return { LeMm, valid: modelValid && board.hMm / lambda <= .05, lambda, extra, lead,
    field: tidy(2 * amplitude), power: tidy(amplitude ** 2) };
}

function direction(y: number) {
  return y === 0 ? '0' : y < 0 ? '⊙ −y' : '⊗ +y';
}

function Arrow({ x, y, dx = 0, dy = 0, color, weight = 3 }: {
  x: number; y: number; dx?: number; dy?: number; color: string; weight?: number;
}) {
  const length = Math.hypot(dx, dy);
  const head = Math.min(weight * 3, length * .7);
  if (length < 1) return <circle cx={x} cy={y} r="1.6" fill={color} />;
  return <g transform={'translate('+x+' '+y+') rotate('+Math.atan2(dy, dx)/rad+')'} fill={color}>
    <line x2={length - head * .7} stroke={color} strokeWidth={weight} strokeLinecap="round"/>
    <path d={'M'+length+' 0l-'+head+' '+head*.58+'v-'+head*1.16+'Z'} />
  </g>;
}

function EndMark({ x, y, my }: { x: number; y: number; my: number }) {
  return <g transform={'translate('+x+' '+y+') scale('+(my ? Math.min(1, Math.abs(my)) : 1)+')'}>
    <circle r="14" fill="var(--ts-paper)" stroke={M} strokeWidth="2.8"/>
    {my < 0 ? <circle r="5" fill={M}/> : my > 0 ?
      <path d="M-6 -6L6 6M6 -6L-6 6" stroke={M} strokeWidth="3"/> :
      <text y="6" fill={M}>0</text>}
  </g>;
}

function SectionView({ board, phase, stage, wrong }: {
  board: Board; phase: number; stage: number; wrong: boolean;
}) {
  const { field, ends } = slotEdges(board, phase, wrong);
  const zero = !ends[0].ez;
  return <svg viewBox="0 0 440 255" role="img" aria-label={'沿长度剖开贴片，'+
    (zero ? '两端同时过零' : ends[0].ez > 0 ? '左端电场向上，右端向下' : '左端电场向下，右端向上')+
    (stage >= 3 ? '。左端磁流 '+direction(ends[0].my)+'，右端磁流 '+direction(ends[1].my) : '')}>
    <g fill={ink}>
      <Arrow x={25} y={48} dy={-27} color={ink} weight={1.8}/>
      <Arrow x={25} y={48} dx={31} color={ink} weight={1.8}/>
      <text x="25" y="15">z</text><text x="65" y="53">x</text>
      <text x="220" y="25" fontWeight="600">贴片　L = {board.LMm.toFixed(2)} mm</text>
      <path d="M92 57V48H348V57M92 48v-4M348 48v-4" stroke="currentColor" fill="none"/>
      <rect x="12" y="83" width="416" height="112" fill="var(--ts-slab)"/>
      <rect x="92" y="73" width="256" height="10" fill="#bf7943" rx="2"/>
      <path d="M13 199H427" stroke="#996444" strokeWidth="8"/>
      <path d="M92 83v112M348 83v112" stroke={N} strokeWidth="1.6" strokeDasharray="4 4"/>
      <path d="M220 88v101" stroke="var(--ts-rule)" strokeDasharray="3 3"/>
      <text x="220" y="227">接地板</text>
      <text x="92" y="227">左端</text><text x="348" y="227">右端</text>
      <text x="220" y="113" fill={E}>E<tspan dy="3" fontSize="13">z</tspan></text>
      <text x="220" y="164" fill={E}>0</text>
    </g>
    {Array.from({ length: 11 }, (_, j) => {
      const x = 92 + (j + 1) * 256 / 12;
      const v = field((j + 1) / 12);
      return <g key={j} opacity={wrong && j >= 7 ? .12 : Math.abs(v) > .01 ? .78 : .4}>
        <Arrow x={x} y={139 + 38*v} dy={-76*v} color={E} weight={2.1}/>
      </g>;
    })}
    {ends.map(({ nx, ez, crossY, my }, i) => {
      const x = i ? 348 : 92, side = i ? 1 : -1;
      const show = stage >= 2 + i;
      const turn = Math.sign(crossY);
      return <g key={i}>
        <g transform={'translate('+x+' 139) scale('+side+' 1)'} stroke={E} fill="none"
          strokeDasharray="4 3" strokeWidth="1.5" opacity={Math.abs(ez) * (stage ? .28 : .72)}>
          <path d="M0 -59C29 -44 17 28 13 56M0 -64C58 -72 61 -4 47 56M0 -64C84 -97 83 -9 78 56"/>
        </g>
        <Arrow x={x} y={139 + 44*ez} dy={-88*ez} color={E} weight={3.4}/>
        <text x={x+side*28} y={ez >= 0 ? 101 : 188} fill={E} fontWeight="600">
          {zero ? '0' : ez > 0 ? '+z' : '−z'}
        </text>
        {stage >= 1 && <>
          <Arrow x={x} y={139} dx={nx*58} color={N}/>
          <text x={x + nx * 65} y={129} fill={N} fontWeight="600">{nx > 0 ? '+x' : '−x'}</text>
        </>}
        {show && <>
          {Math.abs(ez) > .5 && <g transform={'translate('+x+' 139) scale('+nx+' '+(turn*nx)+')'}>
            <path d="M31 4A31 31 0 0 1 6 30" fill="none" stroke={ink} strokeWidth="1.8"/>
            <path d="M2 31l8 -6 1 9Z" fill={ink}/>
          </g>}
          <EndMark x={x} y={139} my={my}/>
        </>}
      </g>;
    })}
    <text x="220" y="250" fill="var(--ts-muted)" fontSize="15">沿 x 切开，厚度放大</text>
  </svg>;
}

type ProbeProps = { board: Board; theta: number; move: (angle: number) => void; wrong: boolean };

function ProbeView({ board, theta, move, wrong }: ProbeProps) {
  const { LeMm, lambda } = slotProbe(board, theta, wrong);
  const point = (angle: number, radius: number) =>
    [220 + radius*Math.sin(angle*rad), 208 - radius*Math.cos(angle*rad)];
  const [px, py] = point(theta, 170);
  const contour = Array.from({ length: 181 }, (_, i) => {
    const angle = (i - 90) * rad;
    const radius = wrong ? Math.abs(Math.sin(Math.PI * LeMm / lambda * Math.sin(angle)))
      : slotPatternE(angle, LeMm, lambda);
    return point(i - 90, radius * 170).join(',');
  }).join(' ');
  const project = (event: PointerEvent<SVGSVGElement>) => {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const {x, y} = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    move(Math.round(Math.atan2(x - 220, Math.max(0, 208 - y))/rad));
  };
  const sin = Math.sin(theta * rad), cos = Math.cos(theta * rad);
  return <svg className="twin7-sky" viewBox="0 0 440 257" role="img"
    aria-label={'远场探针从正上方向右为正，当前 '+theta+'°。可用下方滑块调节。'}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); project(e); }}
    onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) project(e); }}>
    <path d="M50 208A170 170 0 0 1 390 208M220 38V208" strokeDasharray="5 4" stroke="var(--ts-muted)" fill="none"/>
    <polygon points={contour} stroke={M} strokeWidth="2.1" fill={M} fillOpacity=".10"/>
    <path d="M20 208H420" stroke={ink}/>
    <text x="220" y="19" fill={ink}>+z</text>
    <text x="411" y="198" fill={ink}>+x</text>
    <line x1="220" y1="208" x2={px} y2={py} stroke={ink} strokeWidth="1.6" strokeDasharray="3 3"/>
    <g transform={'translate(220 208) rotate('+theta+')'}>
      <path d={'M'+(-68*cos)+' -113h'+136*cos} stroke={N} strokeWidth="2" strokeDasharray="4 3"/>
    </g>
    {[-68, 68].map(dx => {
      const distance = 113 - dx * sin;
      return <Arrow key={dx} x={220+dx} y={208} dx={distance*sin} dy={-distance*cos} color={E} weight={2.5}/>;
    })}
    <EndMark x={152} y={208} my={-2}/><EndMark x={288} y={208} my={wrong ? 2 : -2}/>
    <text x="220" y="248" fill={ink}>有效间距 {LeMm.toFixed(2)} mm</text>
    <circle cx={px} cy={py} r="16" fill={N} fillOpacity=".18"/>
    <circle cx={px} cy={py} r="8" fill={N} stroke="var(--ts-paper)" strokeWidth="2"/>
  </svg>;
}

function ProbeReadout({ board, theta, wrong }: Omit<ProbeProps, 'move'>) {
  const { extra, lead, field, power, lambda, valid } = slotProbe(board, theta, wrong);
  const sum = (lead + (wrong ? 180 : 0)) * rad / 2;
  const wave = (part: -1 | 0 | 1) => Array.from({ length: 97 }, (_, i) => {
    const phase = i * Math.PI / 48;
    const v = part === 0 ? 2*Math.cos(sum)*Math.cos(phase) : Math.cos(phase + part*sum);
    return (4+i*3)+','+(44-19*v);
  }).join(' ');
  return <>
    <strong>{wrong ? '误把右缝算成反相' : theta ? '同相出发，到达时呢？' : '在正上方，两路同相到达'}</strong>
    <div className="twin7-line">
      {extra === 0 ? '两路等长' : (extra > 0 ? '左' : '右')+'路多走 '+Math.abs(extra).toFixed(2)+' mm'}
      {'，传播相差 '+Math.abs(lead).toFixed(1)+'°'}{wrong ? '，源还相差 180°' : ''}。
    </div>
    <svg viewBox="0 0 296 88" role="img" aria-label="探针处一个周期内，两路同极化电场及其和">
      <path d="M4 44H292" stroke="var(--ts-rule)"/>
      <g fill="none" strokeWidth="2.4">
        <polyline points={wave(-1)} stroke={E} strokeWidth="3.2"/>
        <polyline points={wave(1)} stroke={N} strokeDasharray="6 4"/>
        <polyline points={wave(0)} stroke={M}/>
      </g>
    </svg>
    <div className="twin7-key">
      <span style={{color:E}}>━ 左路</span><span style={{color:N}}>┄ 右路</span>
      <span style={{color:M}}>━ 合成场</span>
    </div>
    <div className="twin7-line">以单缝场幅为 1，合成场幅 <b>{field.toFixed(2)}</b>。功率密度为同相正上方的 <b>{(100*power).toFixed(1)}%</b>。</div>
    <small>{board.fGhz.toFixed(3)} GHz　λ₀ = {lambda.toFixed(2)} mm
      {!valid && '。超出薄基片近似范围，仅观察趋势。'}</small>
  </>;
}

function ProductTable({ board, phase, stage, wrong }: {
  board: Board; phase: number; stage: number; wrong: boolean;
}) {
  const { ends } = slotEdges(board, phase, wrong);
  return <div className="twin7-calc">
    <div><span>方向</span><span><b style={{color:N}}>n</b> × <b style={{color:E}}>E</b></span>
      <span>叉乘结果</span><span style={{color:M}}>取反得 Mₛ</span></div>
    {ends.map(({ nx, ez, crossY, my }, i) => <div key={i}>
      <span>{i ? '右端' : '左端'}</span>
      <span><b style={{color:N}}>{nx === 1 ? '→' : '←'}</b> × <b style={{color:E}}>{!ez ? '0' : ez > 0 ? '↑' : '↓'}</b></span>
      <span>{stage < i + 2 ? '？' : direction(crossY)}</span>
      <b style={{color:M}}>{stage < i + 2 ? '？' : direction(my)}</b>
    </div>)}
    <small>⊙ 朝你，出纸面　⊗ 背你，入纸面</small>
  </div>;
}

export function TwinSlots(board: Board) {
  const container = useRef<HTMLElement>(null);
  const visible = useElementVisible(container, '0px');
  const [stage, setStage] = useState(0);
  const [prediction, predict] = useState('');
  const [phase, setPhase] = useState(0);
  const [playing, play] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [theta, move] = useState(0);
  const observing = stage === 4;
  useEffect(() => {
    if (!playing || !visible) return;
    const id = window.setInterval(() => setPhase(t => (t + 2) % 360), 36);
    return () => window.clearInterval(id);
  }, [playing, visible]);

  const stopAt = (t: number) => { play(false); setPhase(t); };
  const go = (to: number) => {
    play(false);
    setStage(to);
    if (to < 3) setWrong(false);
    if (to === 4) move(0);
    if (!to) { setPhase(0); move(0); predict(''); }
  };
  const zero = phase % 180 === 90;
  return <figure className="twin7" data-no-math="true" ref={container} aria-label="从贴片两端的电场到远场">
    <div className="twin7-heading">
      <span>{observing ? '双缝远场 · xz 面' : 'TM₁₀ · 贴片纵剖面'}</span>
      <button type="button" onClick={() => go(0)}><RotateCcw size={14}/> 重新预测</button>
    </div>
    <div className="twin7-body">
      <div className="twin7-picture">
        {observing ? <>
          <ProbeView board={board} move={move} theta={theta} wrong={wrong}/>
          <div className="twin7-control">
            <button type="button" onClick={() => move(0)}>正上方</button>
            <input type="range" aria-label="远场探针偏离正上方的角度" min="-90" max="90" value={theta}
              aria-valuetext={theta+'°'} onChange={e => move(e.target.valueAsNumber)}/>
            <span>θ = {theta}°</span>
          </div>
        </> : <>
          <SectionView board={board} phase={phase} stage={stage} wrong={wrong}/>
          <div className="twin7-control">
            <button type="button" onClick={() => play(!playing)}>
              {playing ? <><Pause size={14}/>暂停</> : <><Play size={14}/>慢放</>}
            </button>
            <input type="range" aria-label="一个周期内的时间相位" min="0" max="360" value={phase}
              aria-valuetext={phase+'°'} onChange={e => stopAt(e.target.valueAsNumber)}/>
            <span>{phase}°</span>
            <button type="button" onClick={() => stopAt((phase + 180) % 360)}>过半周期</button>
          </div>
        </>}
      </div>
      <div className="twin7-guide">
        <div className="twin7-copy" aria-live="polite">
          {stage === 0 && <>
            <strong>正上方，两路场相加还是抵消？</strong>
            <div className="twin7-line">两端到正上方探针的路程一样长。点“过半周期”，盯住两端的电场箭头，再作判断。</div>
          </>}
          {stage === 1 && <>
            <strong>还要看每条缝朝哪边开</strong>
            <div className="twin7-line">从薄腔内部走出去，左端要向左，右端要向右。这两支<b style={{color:N}}>外法向 n</b> 在两端恰好相反。</div>
            <div className="twin7-line">在每条开口处用 <b style={{color:M}}>Mₛ = −2(n × E)</b> 替代边缘场来算辐射。计入地板镜像后多了系数 2，它不改变方向。</div>
          </>}
          {stage === 2 && <>
            <strong>先用右手定则判断左端</strong>
            <div className="twin7-line">{zero ? '此刻电场为零。拖离零点，才能判断方向。' :
              '右手四指从法向弯向电场，大拇指'+(Math.cos(phase*rad)>0 ? '指入' : '指向')+
              (Math.cos(phase*rad)>0 ? '纸面。' : '纸面外。')+'再用公式前的负号把它反过来。'}</div>
          </>}
          {stage === 3 && <>
            <strong>{wrong ? '把右端法向画反，会怎样？' : '电场反一次，法向也反一次'}</strong>
            <div className="twin7-line">{zero ? '两端同时过零。此刻看不到方向，继续拖动就能看到一起翻转。'
              : wrong ? '右端箭头现在指向腔内。只剩电场反号，算出的两条磁流就反向了。'
              : '从左端换到右端，叉乘的两个因子同时反号，结果不变。再过半周期，两条磁流会一起掉头。'}</div>
          </>}
          {observing && <ProbeReadout board={board} theta={theta} wrong={wrong}/>}
        </div>
        {(stage === 2 || stage === 3) && <ProductTable board={board} phase={phase} stage={stage} wrong={wrong}/>}
        {stage >= 3 && <button type="button" className="twin7-compare" aria-pressed={wrong} onClick={() => setWrong(!wrong)}>
          {wrong ? '恢复正确外法向' : '试错 · 把右端法向画反'}
        </button>}
        <div className="twin7-actions">
          {stage > 0 && <button type="button" onClick={() => go(stage - 1)}><ArrowLeft size={15}/>{observing ? '回看两端' : '上一步'}</button>}
          {stage === 0 ? ['相加', '抵消'].map(s =>
            <button key={s} type="button" onClick={() => { predict(s); go(1); }}>我猜会{s}</button>)
          : !observing && <button type="button" className="twin7-next" onClick={() => go(stage + 1)}>
            {['', '算左端', '验证右端', '去正上方接收'][stage]} <ArrowRight size={15}/>
          </button>}
          {observing && <button type="button" className="twin7-next" onClick={() => move(theta === 60 ? -60 : 60)}>移到 {theta === 60 ? '−60' : '60'}° <ArrowRight size={15}/></button>}
        </div>
      </div>
    </div>
    <figcaption>
      {stage === 0 && '箭头表示贴片和地板之间的瞬时电场。中点是驻波的电场节点，两端的电场最强。'}
      {stage === 1 && '再过半周期，电场翻转。外法向也跟着翻转了吗？'}
      {stage === 2 && '现在把手移到右端。两支箭头都掉了头，拇指会指向哪里？'}
      {stage === 3 && '磁流是计算外部辐射的等效源。实际的贴片上没有挖缝，也没有磁荷在流动。'}
      {observing && <>
        {wrong ? '这是把右端法向取反的错误预测，正上方出现了零点。' :
          prediction === '相加' ? '你猜对了。两缝构成第五章的同相二元阵。' :
          '你猜的抵消只看了电场。把外法向也算进去，两缝构成第五章的同相二元阵。'}
        取左端电场向上为参考。拖动圆点，比较两路到同一参考面的距离。橙线是 TM₁₀ 双缝模型的相对场幅，间距取贴片有效长度。
      </>}
    </figcaption>
  </figure>;
}
