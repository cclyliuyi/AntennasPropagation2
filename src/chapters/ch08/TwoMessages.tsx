import { useState, type PointerEvent } from 'react';
import { ArrowRight, ArrowLeftRight, RotateCcw } from 'lucide-react';
import {
  ERROR_BOUND, modeCloud, phaseModes, PHASE_SNR_DB, receivePair, recoverPair, swapTest,
} from './twoMessageModel.ts';

import './twoMessages.css';

type PhaseProps = { phase: number; onPhase: (deg: number) => void };
type ComplexValue = [number, number];
const teal = 'var(--tm-teal)', rust = 'var(--tm-rust)', ink = 'var(--tm-ink)';
const muted = 'var(--tm-muted)', rule = 'var(--tm-rule)', paper = 'var(--tm-paper)', blue = 'var(--tm-blue)';
const rad = Math.PI / 180;

function decimal(v: number, digits = 3) {
  return (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits).replace('-', '−');
}

function complex([re, im]: ComplexValue) {
  const real = decimal(re);
  return Math.abs(im) < .0005 ? real : real + (im < 0 ? ' − ' : ' + ') + decimal(Math.abs(im)) + 'j';
}

function PhaseControl({ phase, onPhase }: PhaseProps) {
  return <div className="tm8-phase">
    <label>
      <span>B 到 ② 的相位</span>
      <input type="range" min="0" max="180" step="1" value={phase}
        aria-valuetext={phase + ' 度'} onChange={e => onPhase(+e.currentTarget.value)} />
      <b>{phase}°</b>
    </label>
    <div className="tm8-presets">
      {[0, 5, 90, 180].map(deg => <button type="button" key={deg} aria-pressed={phase === deg}
        onClick={() => onPhase(deg)}>{deg}°</button>)}
    </div>
  </div>;
}

function LinkPicture({ phase, onPhase, a, b }: PhaseProps & { a: number; b: number }) {
  // The dial is in SVG user coordinates so it also works when the page is zoomed.
  function dial(e: PointerEvent<SVGGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    if (Math.hypot(x, y) < 7) return;
    onPhase(Math.round(Math.atan2(Math.max(0, -y), x) / rad));
  }
  return <svg className="tm8-link" viewBox="0 0 454 248" role="img"
    aria-label={'基站 A 发 ' + a + '，B 发 ' + b + '。手机两个端口分别接收，B 到端口 2 的相位为 ' + phase + ' 度。其余三条路径同相。'}>
    <g stroke={muted} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M11 227H70M19 227L36 39H44L61 227M30 108L53 151H26L57 194H23L60 227M50 108L27 151L56 194L19 227" opacity=".63" />
      <path d="M39 66H67M39 197H67" strokeWidth="4" />
      <rect x="349" y="28" width="95" height="204" rx="15" fill="var(--tm-tint)" />
      <rect x="354" y="33" width="85" height="194" rx="11" stroke={rule} fill={paper} />
      <path d="M386 40H407M381 218H412" strokeWidth="3" />
    </g>
    <g fill={ink}><text x="42" y="19">基站</text><text x="395" y="19">手机</text></g>
    {[0,1].map(i => {
      const y = i ? 197 : 66;
      const v = i ? b : a;
      const color = i ? rust : teal;
      return <g key={i}>
        <g opacity={v ? 1 : .32}>
          <rect x="63" y={y-26} width="14" height="52" rx="4" fill={paper} stroke={color} strokeWidth="3" />
          <path d={'M82 '+(y-10)+'q8 10 0 20M88 '+(y-15)+'q12 15 0 30'} stroke={color} strokeWidth="2.2" fill="none"/>
        </g>
        <text x="115" y={i ? 239 : 30} fill={color} fontWeight="650">{i ? 'B' : 'A'} = {v}</text>
        <path d={'M364 '+(y+(i ? 6:-6))+'v'+(i ? 5:-5)+'h59v'+(i ? -11:11)} stroke={i ? rust : teal} strokeWidth="4" strokeLinecap="round" fill="none"/>
        <circle cx="364" cy={y} r="4" fill={ink} />
        <text x="396" y={i ? y-5 : y+18} fill={ink} fontSize="23">{i ? '②' : '①'}</text>
        {[0,1].map(j => {
          const yEnd = j ? 197 : 66;
          const angle = Math.atan2(yEnd-y,259);
          return <g key={j} opacity={v ? 1 : .16} transform={'translate(100 '+y+') rotate('+angle/rad+')'}>
            <line x2={259/Math.cos(angle)-9} stroke={color} strokeWidth={i && j ? 3.6:2.5} strokeDasharray={i ? '7 5' : undefined} />
            <path d={'M'+259/Math.cos(angle)+' 0l-13 -5v10Z'} fill={color} />
          </g>;
        })}
      </g>;
    })}
    <text x="227" y="54" fill={muted}>0°</text>
    <text x="133" y="118" fill={teal}>0°</text>
    <text x="326" y="118" fill={rust}>0°</text>
    <g transform="translate(230 197)" opacity={b ? 1 : .45}>
      <path d="M-45 0A45 45 0 0 1 45 0Z" fill={paper} stroke={rule} strokeWidth="1.8" />
      <path d={'M45 0A45 45 0 0 0 '+(45*Math.cos(phase*rad))+' '+(-45*Math.sin(phase*rad))}
        fill="none" stroke={rust} strokeWidth="3" />
      <g transform={'rotate('+(-phase)+')'} stroke={rust} strokeWidth="3">
        <line x2="45"/><circle cx="45" r="7" fill={paper} />
      </g>
      <circle r="4" fill={rust}/>
      <text y="28" fill={rust} fontWeight="650">φ = {phase}°</text>
      {b > 0 && <g className="tm8-dial"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dial(e); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) dial(e); }}>
        <path d="M-45 0A45 45 0 0 1 45 0" stroke="transparent" strokeWidth="38" strokeLinecap="round" fill="none" />
      </g>}
    </g>
  </svg>;
}

function PhasorPlot({ y2, other }: { y2: ComplexValue; other: ComplexValue }) {
  // The comparison uses equal axes. A fixed radius displays equal magnitudes on exchange.
  const X = (x: number) => 105+101*x;
  const Y = (y: number) => 165-101*y;
  const r = 101 * Math.hypot(...y2);
  return <svg className="tm8-phasor" viewBox="0 0 350 196" role="img"
    aria-label={'② 当前接收 ' + complex(y2) + '，交换后接收 ' + complex(other) + '。两个复数的模相同。'}>
    <g fill="none" stroke={rule} strokeWidth="1.5">
      <path d="M7 165H342M105 9V181M340 162L344 165L340 168M102 12L105 8L108 12"/>
      <circle cx="105" cy="165" r={r} strokeDasharray="3 5" />
    </g>
    <g fill={muted} fontSize="15">
      <text x="326" y="189">实部</text><text x="80" y="18">虚部</text>
      <text x="105" y="184">0</text>
      <text x="206" y="184">1</text>
      <text x="93" y="68">1</text>
    </g>
    <g stroke={blue} strokeWidth="2.4" strokeDasharray="6 4">
      <line x1="105" y1="165" x2={X(other[0])} y2={Y(other[1])} />
    </g>
    <line x1="105" y1="165" x2={X(y2[0])} y2={Y(y2[1])} stroke={rust} strokeWidth="3.3"/>
    <circle cx="105" cy="165" r="3" fill={ink}/>
    <circle cx={X(other[0])} cy={Y(other[1])} r="8" stroke={blue} strokeWidth="2.5" fill={paper}/>
    <circle cx={X(y2[0])} cy={Y(y2[1])} r="4.8" fill={rust}/>
  </svg>;
}

function ErrorStrip({ separation, overlap, y2, other }: ReturnType<typeof swapTest>) {
  const half = Math.max(.105, separation / 2 + ERROR_BOUND * 1.6);
  const x = 142 * separation / (2 * half), radius = 142 * ERROR_BOUND / half;
  const midpoint: ComplexValue = [(y2[0] + other[0])/2, (y2[1] + other[1])/2];
  return <>
    <svg className="tm8-error" viewBox="0 0 340 90" role="img" aria-label={overlap ? '误差区间重叠' : '误差区间分离'}>
      <path d="M8 49H332M170 29V80" fill="none" stroke={muted} strokeDasharray="3 4"/>
      <text x="170" y="20" fill={muted}>两次读数相距 {decimal(separation,4)}</text>
      {[-1,1].map((dir,i) => <g key={dir} transform={'translate('+(170+dir*x)+' '+(i ? 60:39)+')'} fill={i ? blue : rust}>
        <rect x={-radius} width={2*radius} y="-10" height="20" fillOpacity=".23"/>
        <circle r="4"/>
      </g>)}
      <text x="170" y="89" fill={muted}>中点</text>
    </svg>
    <div>沿两点连线，每次读数最多偏移 {ERROR_BOUND}。{overlap
      ? separation === 0 ? '即使没有误差，两个读数也完全相同。'
        : '各往中间偏 ' + decimal(separation/2,4) + '，手机两次都会读到 ' + complex(midpoint) + '。'
      : '两段误差范围已分开，这一对消息仍能辨认。'}</div>
    <small>示意图随间距缩放。这里只考察 ② 的有界误差。</small>
  </>;
}

function Decode({ phase, y1, y2 }: { phase: number; y1: ComplexValue; y2: ComplexValue }) {
  const result = recoverPair(phase, y1, y2);
  if (!result) return <div>两式相减得到 0 = 0。知道 a + b = 3，仍然无法确定谁发了 2。试把橙色指针转到 180°。</div>;
  return phase === 180 ? <>
    <div>相加消掉 b，相减消掉 a。</div>
    <div className="tm8-eq">a = (y₁ + y₂) / √2 = <b>{Math.round(result.a[0])}</b></div>
    <div className="tm8-eq">b = (y₁ − y₂) / √2 = <b>{Math.round(result.b[0])}</b></div>
  </> : <>
    <div>两式相减，消掉共同的 a。无噪声时可求出</div>
    <div className="tm8-eq">b = √2 (y₂ − y₁) / (e<sup>jφ</sup> − 1) = <b>{Math.round(result.b[0])}</b></div>
    <div className="tm8-eq">a = √2 y₁ − b = <b>{Math.round(result.a[0])}</b></div>
    {phase <= 10 && <small>分母的模只有 {decimal(2*Math.sin(phase*rad/2))}，小误差也会被放大。</small>}
  </>;
}

export function TwoMessages({ phase, onPhase }: PhaseProps) {
  const [step, setStep] = useState<'A'|'B'|'both'>('A');
  const [swaps, setSwaps] = useState(0);
  const [inspect, setInspect] = useState<'decode'|'error'|null>(null);
  const both = step === 'both';
  const swapped = swaps % 2 === 1;
  const trial = swapTest(phase, swapped);
  const [a,b] = both ? [trial.a,trial.b] : step === 'A' ? [1,0] : [0,1];
  const { y1, y2 } = both ? trial : receivePair(phase, a, b);
  function changePhase(deg: number) {
    if (deg === 5) setInspect('error');
    else if (deg === 180 && inspect === 'error') setInspect(null);
    onPhase(deg);
  }
  function reset() {
    setStep('A');
    setSwaps(0);
    setInspect(null);
    onPhase(0);
  }
  return <figure className="tm8" data-no-math="true" aria-label="两副接收天线能分清两条消息吗">
    <div className="tm8-heading">
      <span>基站两发 · 手机两收</span>
      <button type="button" onClick={reset}><RotateCcw/>复位</button>
    </div>
    <div className="tm8-grid tm8-probe">
      <div>
        <LinkPicture a={a} b={b} phase={phase} onPhase={changePhase} />
        {step !== 'A' && <PhaseControl phase={phase} onPhase={changePhase} />}
        <div className="tm8-actions">
          <button type="button" aria-pressed={step === 'A'} onClick={() => setStep('A')}>只发 A</button>
          <button type="button" aria-pressed={step === 'B'} onClick={() => setStep('B')}>只发 B</button>
          <button type="button" aria-pressed={both} onClick={() => setStep('both')}>同时发送</button>
        </div>
      </div>
      <div className="tm8-readout">
        <strong>{step === 'A' ? '手机怎样认出 A？' : step === 'B'
          ? 'B 在手机上留下了什么差别？' : '交换 2 和 1，手机能察觉吗？'}</strong>
        {!both && <div>{step === 'A'
          ? '让 B 静默，A 先发一个已知的 1。手机在两个端口记下读数，这就是用导频探路。'
          : '现在让 B 单独发 1。拖动橙色指针，观察哪一个端口的读数开始变化。'}</div>}
        {both && <div className="tm8-actions">
          <button className="tm8-accent" type="button"
            onClick={() => setSwaps(n => n + 1)}><ArrowLeftRight/>交换 2 和 1</button>
          <b>A = {a}　B = {b}</b>
        </div>}
        <div className="tm8-readings" aria-live="polite">
          <div><span>①　{both ? '(a + b) / √2' : 'y₁'}</span><b>{complex(y1)}</b></div>
          <div><span>②　{both ? (phase === 0 ? '(a + b) / √2' : phase === 180
            ? '(a − b) / √2' : <>(a + b e<sup>jφ</sup>) / √2</>) : 'y₂'}</span><b>{complex(y2)}</b></div>
        </div>
        {!both ? <>
          {step === 'B' && <div>{phase === 0
            ? 'A 和 B 各自发 1，手机两次记录完全相同。'
            : 'B 到 ② 的幅度仍为 1/√2，只有相位转了 ' + phase + '°。'}</div>}
          <div className="tm8-actions">
            <button type="button" className="tm8-accent" onClick={() => setStep(step === 'A' ? 'B':'both')}>
              {step === 'A' ? '换 B 发一个 1' : '让 A 发 2，B 发 1'}<ArrowRight/>
            </button>
          </div>
        </> : <>
          <div aria-live="polite">{phase === 0
            ? swaps ? '交换后，两行读数都没变。拖动橙色指针到 180°，再交换一次。'
              : '先猜一猜，交换后，哪一行会改变？'
            : phase === 180 ? '① 仍然给出和，② 现在给出差。交换后，差的正负号翻转。'
            : '① 始终不变。看看 ② 的两个点，哪一个离原点更远？'}</div>
          {(swaps > 0 || phase !== 0) && <>
            <div className="tm8-actions">
              <button type="button" aria-pressed={inspect === 'decode'}
                onClick={() => setInspect(inspect === 'decode' ? null : 'decode')}>还原两条消息</button>
              <button type="button" aria-pressed={inspect === 'error'}
                onClick={() => setInspect(inspect === 'error' ? null : 'error')}>加入读数误差</button>
            </div>
            {inspect === 'decode' && <div className="tm8-note"><Decode phase={phase} y1={y1} y2={y2}/></div>}
            {inspect === 'error' && <div className="tm8-note"><ErrorStrip {...trial}/></div>}
          </>}
        </>}
      </div>
    </div>
    {both && (swaps > 0 || phase !== 0) && <div className="tm8-grid tm8-comparison">
      <PhasorPlot y2={y2} other={trial.other}/>
      <div>
        <strong>只看 ② 的功率，能分清吗？</strong>
        <div className="tm8-readings">
          <div><span className="tm8-now">● 当前</span><b>{complex(y2)}</b></div>
          <div><span className="tm8-alt">○ 对调后</span><b>{complex(trial.other)}</b></div>
        </div>
        <div>两点到原点的距离都是 {decimal(Math.hypot(...y2))}，功率同为 {decimal(y2[0]**2+y2[1]**2)}。{phase
          ? '要辨认这两种发法，得保留相位。' : '此时连相位也相同。'}</div>
      </div>
    </div>}
    <figcaption>两个接收端口始终匹配。四条路径的幅度均为 1/√2，只调 B 到 ② 的相对相位，逆时针为正。
      读数为归一化复电压，实部向右，虚部向上。{both && phase !== 5 && '试一试 5°，能算出来就一定分得清吗？'}</figcaption>
  </figure>;
}

function Cloud({ phase, turned, singular }: { phase: number; turned: boolean; singular: number[] }) {
  const points = modeCloud(phase, 45);
  const [major, minor] = singular;
  return <svg className="tm8-cloud" viewBox="0 0 372 316" role="img"
    aria-label={'接收点云' + (turned ? '已转到主轴' : '在两端口坐标下') + '，两条主轴的标准差为 ' +
      decimal(major) + ' 和 ' + decimal(minor)}>
    <g transform="translate(181 155)">
      {[-3,-2,-1,1,2,3].map(i => <path key={i} fill="none" stroke={rule} opacity=".6"
        d={'M'+(i*35)+' -131v262M-131 '+(i*35)+'h262'} />)}
      <g stroke={muted} strokeWidth="1.35" fill="none">
        <path d="M-140 0H140L134 -4M140 0L134 4M0 140V-140L-4 -134M0 -140L4 -134" />
      </g>
      <g className="tm8-rotate" style={{ transform: turned ? 'rotate(0deg)' : 'rotate(-45deg)' }}>
        {points.map(([x,y], i) => <circle key={i} cx={35*x} cy={-35*y} r="2.35"
          fill={blue} opacity=".51"/>)}
        <ellipse rx={35*major} ry={35*minor} fill={teal} fillOpacity=".06" stroke={muted} strokeDasharray="3 3" />
        <path d={'M'+(-35*major)+' 0H'+(35*major)} stroke={teal} strokeWidth="4" strokeLinecap="round" />
        <path d={'M0 '+(-35*minor)+'V'+(35*minor)} stroke={rust} strokeWidth="4" strokeLinecap="round" />
      </g>
      <g fill={ink}>
        <text x="161" y="6">{turned ? '和' : 'y₁'}</text>
        <text x="26" y="-134">{turned ? '差' : 'z₂'}</text>
        <text x="35" y="20" fontSize="14">1</text>
        <text x="-13" y="-30" fontSize="14">1</text>
      </g>
    </g>
  </svg>;
}

export function SingularView({ phase, onPhase }: PhaseProps) {
  const [turned, setTurned] = useState(false);
  const { singularValues, pipeCapacities, capacityBpsHz, correlation } = phaseModes(phase);
  return <figure className="tm8" data-no-math="true" aria-label="把接收点云转到主轴，读出两个奇异值">
    <div className="tm8-heading">
      <span>同一部手机 · 连续发送许多对独立符号</span>
      <button type="button" onClick={() => { setTurned(false); onPhase(0); }}><RotateCcw/>复位</button>
    </div>
    <div className="tm8-grid">
      <div>
        <Cloud phase={phase} turned={turned} singular={singularValues}/>
        <div className="tm8-center">{turned ? '横轴 (y₁ + z₂) / √2，纵轴 (z₂ − y₁) / √2' : '横轴为 y₁，纵轴为补偿相位后的 z₂'}</div>
        <div className="tm8-actions">
          <button className="tm8-accent" type="button" aria-pressed={turned}
            onClick={() => setTurned(!turned)}>{turned ? '回到端口坐标' : '把坐标轴转 45°'}</button>
        </div>
        <PhaseControl phase={phase} onPhase={onPhase}/>
      </div>
      <div className="tm8-readout">
        <strong>第二个方向，还剩多少信号？</strong>
        <div>{turned ? '把两个读数相加、相减，就沿着这团点的两条主轴观察。这是本例奇异值分解（SVD）在接收端做的事。彩色线段的半长给出两个奇异值。'
          : '每个点是一对接收样本。先把 ② 的相位转回 ' + decimal(phase / 2,1) +
            '° 得到 z₂，再把坐标轴转到点云的主轴上。'}</div>
        <div className="tm8-values">
          {singularValues.map((sv,i) => <div key={i}>
            <div className="tm8-value">
              <b style={{color:i ? rust:teal}}>{i ? 'σ₂' : 'σ₁'} = {decimal(sv,4)}</b>
              <span>贡献 {decimal(pipeCapacities[i],3)}</span>
            </div>
            <div className="tm8-bar"><div style={{ width: (50*sv*sv) + '%', background: i ? rust:teal }}/></div>
          </div>)}
          <small>条长表示各方向的功率占比 σᵢ² / 2</small>
        </div>
        <div className="tm8-value tm8-total"><span>总频谱效率</span>
          <span><b>{decimal(capacityBpsHz,2)}</b> bit/s/Hz</span></div>
        <div className="tm8-note" aria-live="polite">
          {phase === 0 ? '所有点落在同一直线上。即使有两个接收端口，也只有一个方向携带信息。'
            : phase === 180 ? '点云呈圆形。任意一对正交轴都可以选作主轴，两个方向平分功率。'
            : phase <= 10 ? '点云已经有厚度，信道满秩。但第二个方向的信噪比只有 ' +
              decimal(50*singularValues[1]**2,3) + '（线性值），仍然很弱。'
            : '两端口相关系数的模为 ' + decimal(correlation) + '。把相位调到 180°，看看两个方向怎样分配功率。'}
        </div>
      </div>
    </div>
    <figcaption>点云示意无噪声接收信号的实部，已按每端口单位方差归一化。z₂ = e<sup>−jφ/2</sup> y₂，转轴只改变观察方式。
      频谱效率按等功率独立高斯输入、总信噪比 {PHASE_SNR_DB} dB 计算，每个方向贡献 log₂(1 + 50σᵢ²) bit/s/Hz。</figcaption>
  </figure>;
}
