import { useEffect, useRef, useState } from 'react';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Formula } from '../../components/Formula.tsx';
import { C0, ETA0 } from '../../kernel/constants.ts';
import { Bridge, Example, LessonHead, Prediction, type LessonSlots } from './Reading.tsx';

const copper = 'var(--c-copper)';
const pine = 'var(--c-pine)';
const paper = 'var(--c-sheet)';
const muted = 'var(--c-caption)';
const phaseTicks = ['0', 'T/4', 'T/2', '3T/4', 'T'];

// Phase is expressed in degrees. Clamp floating-point residue at the quadrant boundaries.
export function cycleReading(degrees: number) {
  const radians = degrees * Math.PI / 180;
  const clean = (v: number) => Math.abs(v) < 1e-12 ? 0 : v;
  const current = clean(Math.cos(radians));
  const charge = clean(Math.sin(radians));
  return { current, charge, drift: -current, displacement: -charge };
}

function useTimeDial() {
  const [degrees, setDegrees] = useState(0);
  const [startPhase, setStartPhase] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(ref);
  useEffect(() => { if (!visible) setStartPhase(null); }, [visible]);
  useEffect(() => {
    if (startPhase === null) return;
    // One slow cycle per request. Manual changes and unmounts both end playback.
    const start = performance.now();
    const timer = window.setInterval(() => {
      const phase = Math.min(360, startPhase + Math.floor((performance.now() - start) / 15));
      setDegrees(phase);
      if (phase === 360) setStartPhase(null);
    }, 40);
    return () => window.clearInterval(timer);
  }, [startPhase]);
  const seek = (phase: number) => { setStartPhase(null); setDegrees(phase); };
  const running = startPhase !== null;
  return { ref, degrees, running, seek, toggle: () => setStartPhase(running ? null : degrees % 360) };
}

function TimeDial({ dial, name }: { dial: ReturnType<typeof useTimeDial>; name: string }) {
  const { degrees, running, seek, toggle } = dial;
  return <div className="fd-dial" ref={dial.ref}>
    <label>
      <span>{name}<b>{degrees}°</b></span>
      <input type="range" min={0} max={360} step={1} value={degrees} aria-label={name}
        aria-valuetext={degrees + ' 度'} onChange={e => seek(+e.target.value)} />
    </label>
    <div className="fd-ticks">
      {phaseTicks.map((label, i) =>
        <button key={label} type="button" aria-pressed={degrees === i * 90}
          onClick={() => seek(i * 90)}>{label}</button>)}
    </div>
    <div className="fd-actions">
      <button type="button" onClick={toggle}>
        {running ? <Pause size={15} /> : <Play size={15} />}{running ? '暂停' : degrees > 0 && degrees < 360 ? '继续播放' : '播放一周期'}
      </button>
      <button type="button" onClick={() => seek((degrees + 180) % 360)}>再过半周期</button>
      <button type="button" aria-label="回到起点" title="回到起点" onClick={() => seek(0)}><RotateCcw size={16} /></button>
    </div>
  </div>;
}

function Arrow({ x, y, length, color, vertical = false }: {
  x: number; y: number; length: number; color: string; vertical?: boolean;
}) {
  const w = Math.abs(length);
  if (w < 0.01) return <circle cx={x} cy={y} r={2.4} fill={color} />;
  const head = Math.min(9, w * 0.55);
  return <g transform={'translate(' + x + ' ' + y + ') rotate(' + ((vertical ? -90 : 0) + (length < 0 ? 180 : 0)) + ')'}>
    <path d={'M0 0H' + (w - head / 2)} stroke={color} strokeWidth={Math.min(3, w / 4)} strokeLinecap="round" />
    <path d={'M' + w + ' 0l-' + head + ' -5v10Z'} fill={color} />
  </g>;
}

const tracePoints = (quantity: 'current' | 'charge') => Array.from({ length: 121 }, (_, n) =>
  (28 + n * 304 / 120) + ',' + (38 - 32 * cycleReading(n * 3)[quantity])).join(' ');
const currentTrace = tracePoints('current');
const chargeTrace = tracePoints('charge');

function Trace({ degrees, second }: { degrees: number; second?: boolean }) {
  const { current, charge } = cycleReading(degrees);
  const x = 28 + degrees * 304 / 360;
  return <g transform="translate(0 142)">
    {phaseTicks.map((t, i) =>
      <g key={t} transform={'translate(' + (28 + i * 76) + ' 0)'}>
        <path d="M0 0V76" stroke={muted} strokeDasharray="2 4" opacity=".45" />
        <text y={94} fill={muted}>{t}</text>
      </g>)}
    <path d="M18 38H342" stroke={muted} opacity=".55" />
    <polyline points={currentTrace} stroke={copper} fill="none" strokeWidth={2.5} />
    {second && <polyline points={chargeTrace} stroke={pine} fill="none" strokeDasharray="6 3" strokeWidth={2.5} />}
    <path d={'M' + x + ' -2v80'} stroke={pine} opacity=".8" />
    <circle cx={x} cy={38 - 32 * current} r={5} fill={copper} stroke={paper} strokeWidth={1.5} />
    {second && <circle cx={x} cy={38 - 32 * charge} r={5} fill={pine} stroke={paper} strokeWidth={1.5} />}
  </g>;
}

const direction = (n: number) => n > 0 ? '向右' : n < 0 ? '向左' : '瞬时为零';

export function scopeReading(ghz:number, windowNs:number) {
  const trough = 0.5/ghz;
  return {trough, captured:trough <= windowNs, cycles:windowNs * ghz};
}

function SignalFigure() {
  const [ghz, tune] = useState(2.4);
  const [windowNs, setWindow] = useState(.25);
  const scope = scopeReading(ghz, windowNs);
  const dial = useTimeDial();
  const { current, displacement, drift } = cycleReading(dial.degrees);
  return <figure className="fd-figure" data-no-math="true">
    <figcaption>同一段导线，一个周期里的两个方向</figcaption>
    <div className="fd-body">
      <svg viewBox="0 0 360 248" role="img" aria-label={'导线内电流' + direction(current) + '，电子平均漂移速度' + direction(drift)}>
        <text x="75" y="22" fill={copper}>电流 I</text>
        <Arrow x={180} y={17} length={79 * current} color={copper} />
        <rect x="14" y="36" width="332" height="46" rx="5" fill={copper} fillOpacity=".095" stroke={copper} strokeOpacity=".48" />
        <path d="M180 33V85" stroke={pine} strokeDasharray="3 3" />
        {Array.from({ length: 9 }, (_, i) => {
          const base = 36 + 36 * i;
          return <g key={i}>
            <circle cx={base} cy={59} r={9} fill="none" stroke={pine} opacity=".42" strokeDasharray="2 2" />
            <g transform={'translate(' + (base + 12 * displacement) + ' 59)'}>
              <circle r={i === 4 ? 10 : 8} fill={pine} opacity={i === 4 ? 1 : 0.65} />
              <path d="M-4 0H4" stroke={paper} strokeWidth={1.8} />
            </g>
          </g>;
        })}
        <Arrow x={180} y={106} length={79 * drift} color={pine} />
        <text x="56" y="111" fill={pine}>电子漂移</text>
        <rect x="28" y="142" width={Math.min(1,scope.cycles)*304} height="76" fill={copper} opacity=".10"/>
        <Trace degrees={dial.degrees} />
        {scope.cycles<1 && <path d={'M'+(28+304*scope.cycles)+' 140v79'} stroke={copper} strokeDasharray="4 3"/>}
      </svg>
      <div>
        <TimeDial dial={dial} name="电流相位" />
        <div className="fd-actions" role="group" aria-label="载波频率">
          {[1.2, 2.4, 4.8].map(f => <button key={f} type="button" aria-pressed={ghz===f} onClick={()=>tune(f)}>{f} GHz</button>)}
        </div>
        <output>经过 {(dial.degrees / (360*ghz)).toFixed(3)} ns　周期 {(1/ghz).toFixed(3)} ns</output>
        <div className="fd-readings">
          <span>电流 I / I₀<b>{current.toFixed(2)}</b></span>
          <span>电子漂移速度<b>{direction(drift)}</b></span>
        </div>
        <p>T 表示一个周期。点“再过半周期”，对照两支箭头。再从起点播放一个周期，追踪中央深色圆点与虚线的距离。</p>
      </div>
    </div>
    <div className="fd-actions fd-window">
      <strong>示波器记录时长</strong>
      {[.25,.50].map(ns=><button type="button" key={ns} aria-pressed={ns===windowNs} onClick={()=>setWindow(ns)}>{ns.toFixed(2)} ns</button>)}
      <span role="status">首个负峰在 {scope.trough.toFixed(3)} ns，{scope.captured ? '录得到' : '已超出记录窗'}。</span>
    </div>
    <small>铜色底标出从正峰开始能录到的部分，图中只画第一周。实线记录固定截面上的电流。圆点只表示电子群的平均漂移，位移已放大，省略了热运动。</small>
  </figure>;
}

export function SignalLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.1" question="收到语音的那一刻，手机里的电子也到了基站吗？"
      goal="你能区分消息、载波和金属里的电流，画出同一截面相隔半个周期的电流方向。">
      <p>想想刚刚发出的那句“我到了”。换成“我快到了”，手机和基站可以继续使用同一个频段。究竟是什么变了？</p>
      <p>麦克风把声音变成电信号，手机把语音编码成一串数字，再按这些数字改变高频振荡的幅度或相位，这个过程叫作<strong>调制</strong>。承载信息的高频振荡叫作<strong>载波</strong>。发射电路将调制后的信号沿馈线送到天线。</p>
    </LessonHead>
    <Prediction defer prompt="若馈线中只有正弦电流，此刻电流向右。过半个周期，电子的平均漂移速度指向哪里？"
      options={['向右', '向左', '恰好为零']} answer={0}
      explanation="先看起点时的两支箭头，再选 T/2。每一次比较都在同一小段金属里进行。" />
    {opening}
    <SignalFigure />
    <h3>固定在一个截面上看电流</h3>
    <p>暂时让发射电路只送出一列振幅和频率都不变的正弦信号。没有调制，它传不了刚才那两句语音之间的差别，却能让我们把一个周期里的运动看清楚。稳定后，在选定的截面上，把向右的电流定为正，从正峰值开始计时，就有</p>
    <Formula display tex="I(t)=I_0\cos(\omega t),\qquad \omega=2\pi f,\qquad T=\frac{1}{f}" />
    <p>这里 <Formula tex="I_0" /> 是电流峰值，<Formula tex="f" /> 是每秒振荡的次数，<Formula tex="T" /> 是一个周期的时长。余弦中的 <Formula tex="\omega t" /> 是相位，用弧度表示。一个周期相位增加 <Formula tex="2\pi" />，半个周期增加 <Formula tex="\pi" />，于是 <Formula tex="I(t+T/2)=-I(t)" />。这种按单一频率正弦变化的电流叫作<strong>时谐电流</strong>。</p>
    <Example title="把图中的一周换成手机里的时间">
      <p>示波器在电流正峰值触发。用 2.4 GHz 信号，能在随后 0.25 ns 的记录窗口里看到第一个负峰吗？在图上点 T/2，读出经过的时间。从起点再等约 0.208 ns，电流已经由向右的正峰值变成向左的负峰值。电子带负电，平均漂移方向与约定的电流方向相反，所以此刻电子群向右漂移。保持 T/2，改选 1.2 GHz。箭头没变，第一次负峰却要等约 0.417 ns。改用 0.50 ns 的窗口，看看铜色底能不能盖住这个峰。</p>
    </Example>
    <h3>电子来回移动，信号却能前进</h3>
    <p>图中深色圆点在前四分之一周期向左移，到 <Formula tex="T/4" /> 停下并折返。半个周期后它回到起点，速度方向已经反转。经过一整周，这段纯交流引起的平均净位移为零。实际金属中还有无规则的热运动，单个电子不会整齐地沿图中的轨迹往返。</p>
    <p>沿馈线向前传播的是电磁场的变化。各段金属中的自由电子响应当地的电场，先后形成电流。能量由馈线周围的电磁场沿线输送，到达天线后，一部分能量随辐射场传向基站。基站的接收天线里本来就有能响应电场的自由电子。</p>
    {lab}
    <Prediction prompt="把载波频率提高一倍，电流仍从正峰值开始。第一次到达负峰值要等多久？"
      options={['原来的一半', '与原来相同', '原来的两倍']} answer={0}
      explanation={['点 T/2，从 2.4 GHz 换到 4.8 GHz。半个周期从 0.208 ns 缩到 0.104 ns。','两个负峰都在 180°，相位相同，实际时间要除以频率。看看图上的纳秒数。','周期与频率成反比。点 1.2 GHz，才会看到等待时间变为 2.4 GHz 时的两倍。']} />
    {checks}{extras}
    <Bridge id="1.1" takeaway="信息由对载波的调制来表达。电磁扰动沿线传播，导体中的电子则在各自所在的局部参与往复漂移。"
      next="沿着馈线走到一根两端敞开的振子。电子不能从末端继续流出去，馈点为什么还能不断送入交变电流？" />
  </>;
}

function ContinuityFigure() {
  const dial = useTimeDial();
  const [wire, setWire] = useState(false);
  const [mhz, tune] = useState(100);
  const { current, charge } = cycleReading(dial.degrees);
  const side = wire ? '左臂' : '左极板';
  return <figure className="fd-figure" data-no-math="true">
    <figcaption>从电容器到振子，跟踪一侧的净电荷</figcaption>
    <div className="fd-body">
      <svg viewBox="0 0 360 248" role="img" aria-label={side + '流入电流相对值 ' + current.toFixed(2) + '，净电荷相对值 ' + charge.toFixed(2)}>
        <g stroke={pine} fill="none" strokeLinecap="round">
          {wire ? <>
            <path d="M22 63H158M202 63H338" strokeWidth={7} />
            <circle cx="180" cy="63" r="21" strokeWidth={1.6} />
            <path d="M166 63q7-14 14 0t14 0" strokeWidth={2} />
          </> : <>
            <path d="M22 63H143M217 63H338" strokeWidth={3} />
            <path d="M143 25V101M217 25V101" strokeWidth={7} />
          </>}
        </g>
        {[-1, 1].map(sign => <g key={sign}>
          <Arrow x={180 + sign * 93 - (wire ? -1 : 1) * 32 * current} y={43}
            length={(wire ? -1 : 1) * 64 * current} color={copper} />
          <text x={180 + sign * 93} y={23} fill={copper}>I</text>
          {charge !== 0 && [-1, 0, 1].map(i =>
            <text key={i} x={wire ? 180 + sign * (130 + 19 * i) : 180 + sign * 53}
              y={wire ? 86 : 69 + i * 22} fill={pine} fontSize={19} opacity={Math.abs(charge)}>
              {charge * sign < 0 ? '+' : '−'}
            </text>)}
        </g>)}
        {!wire && [-1, 0, 1].map(i => <Arrow key={i} x={180 - 25 * current} y={63 + 22 * i}
          length={50 * current} color={copper} />)}
        <text x={180} y={121} fill={muted}>{wire ? '中间接交流源，两端开路' : '极板间的箭头表示位移电流'}</text>
        <Trace degrees={dial.degrees} second />
      </svg>
      <div>
        <div className="fd-actions" role="group" aria-label="选择观察对象">
          <button type="button" aria-pressed={!wire} onClick={() => setWire(false)}>平行板电容器</button>
          <button type="button" aria-pressed={wire} onClick={() => setWire(true)}>中心馈电振子</button>
        </div>
        <TimeDial dial={dial} name="馈电电流相位" />
        <div className="fd-actions" role="group" aria-label="馈电频率">
          {[100,200].map(f => <button type="button" key={f} aria-pressed={mhz===f} onClick={()=>tune(f)}>{f} MHz</button>)}
        </div>
        <output>电流峰值 10 mA，净电荷 {((charge*10000)/(2*Math.PI*mhz)).toFixed(2)} pC</output>
        <div className="fd-readings">
          <span>实线　I / I₀<b>{current.toFixed(2)}</b></span>
          <span>虚线　Q / Q₀<b>{charge.toFixed(2)}</b></span>
        </div>
        <p>流入{side}时 I 为正。定格在 T/4 和 3T/4，比较两次电流过零时，{side}上的电荷符号。</p>
      </div>
    </div>
    <small>电荷符号和深浅表示净电荷的正负与相对大小。振子上箭头表示馈点处的电流方向，未画出电流沿臂的分布。</small>
  </figure>;
}

export function surfaceReading(degrees: number, gap: boolean) {
  const {current, charge} = cycleReading(degrees);
  const wire = gap ? 0 : 10 * current;
  const displacement = gap ? 10 * current : 0;
  return { wire, displacement, total: wire + displacement, pc: charge * 10000 / (2*Math.PI*100) };
}

function SurfaceTrial() {
  const [gap, bulge] = useState(false);
  const [phase, setPhase] = useState(0);
  const {wire, displacement, total, pc} = surfaceReading(phase, gap);
  return <figure className="fd-figure" id="capacitor-surfaces" data-no-math="true">
    <figcaption>圆环不动，只换它围出的曲面</figcaption>
    <div className="fd-body">
      <svg viewBox="0 0 352 198" role="img" aria-label={'曲面穿过'+(gap?'真空间隙':'左导线')+'，左板净电荷 '+pc.toFixed(2)+' 皮库仑，回路所围总电流 '+total+' 毫安'}>
        <path d="M12 98H169M252 98H340" stroke={pine} strokeWidth="4"/>
        <path d="M169 58V138M252 58V138" stroke={pine} strokeWidth="7" strokeLinecap="round"/>
        {gap ? <path d="M80 44C120 18 201 22 209 54Q221 98 209 142C201 174 120 178 80 152A16 54 0 0 0 80 44Z"
          fill={pine} fillOpacity=".1" stroke={pine} strokeDasharray="5 4" /> :
          <ellipse cx="80" cy="98" rx="16" ry="54" fill={pine} fillOpacity=".23" />}
        <path d="M80 44A16 54 0 0 1 80 152" fill="none" stroke={copper} strokeWidth="2.6" strokeDasharray="4 3" />
        <path d="M80 44A16 54 0 0 0 80 152" fill="none" stroke={copper} strokeWidth="2.6"/>
        <text x="55" y="28" fill={copper}>回路 C</text>
        <text x="210" y="190" fill={pine}>{gap?'曲面绕过左板':'曲面截住导线'}</text>
        <text x="293" y="42" fill={muted}>真空间隙</text>
        <path d="M272 47L234 66" stroke={muted}/>
        {total !== 0 && <>
          <Arrow x={80-26*Math.sign(total)} y={82} length={52*Math.sign(total)} color={copper}/>
          {[77,98,119].map(y=><Arrow key={y} x={211-22*Math.sign(total)} y={y} length={44*Math.sign(total)} color={copper}/>)}
        </>}
        {pc !== 0 && [78,102,126].map(y=><g key={y} fill={pine} fontSize="20">
          <text x="185" y={y}>{pc>0?'+':'−'}</text><text x="236" y={y}>{pc>0?'−':'+'}</text>
        </g>)}
      </svg>
      <div>
        <div className="fd-actions" role="group" aria-label="曲面穿过哪里">
          <button type="button" aria-pressed={!gap} onClick={()=>bulge(false)}>截住导线</button>
          <button type="button" aria-pressed={gap} onClick={()=>bulge(true)}>穿过间隙</button>
        </div>
        <div className="fd-actions" role="group" aria-label="比较四个时刻">
          {['起点','T/4','T/2','3T/4'].map((t,i)=><button type="button" key={t}
            aria-pressed={phase===90*i} onClick={()=>setPhase(i*90)}>{t}</button>)}
        </div>
        <div className="fd-readings" aria-live="polite">
          <span>传导电流<b>{wire} mA</b></span><span>位移电流<b>{displacement} mA</b></span>
          <span>两项之和<b>{total} mA</b></span><span>左板电荷<b>{pc.toFixed(2)} pC</b></span>
        </div>
      </div>
    </div>
    <p>{total === 0 ? '极板上的电荷量达到极值。间隙内有电场，但此刻电场不再增加，两张曲面计得的电流都为零。'
      : gap ? '导线没有穿过曲面。橙色箭头表示电位移通量在变，间隙中没有电子通过。'
      : '这张曲面只截住金属线。保持时刻不变，改选“穿过间隙”，看看两项之和。'}</p>
    <small>沿用 100 MHz、10 mA 峰值。忽略边缘场及金属内的位移电流，曲面图为侧视示意。</small>
  </figure>;
}

export function ContinuityLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.2" question="电流在馈点处过零时，振子臂上的电荷也为零吗？"
      goal="你能从电荷守恒判断一臂净电荷的极值时刻，并解释导线和间隙中各有什么电流。">
      <p>在《电磁场与电磁波》里，我们遇到过一段断开的电路。现在让上节那段馈线接到平行板电容器。两块极板之间是真空，导线里的电流表却有读数。电流持续流入左极板的这段时间，电荷去了哪里？</p>
    </LessonHead>
    <Prediction defer prompt="从左极板净电荷为零、流入电流达到正峰值的时刻开始。第一次积累最多的正电荷是在何时？"
      options={['起点', '四分之一周期后', '半周期后']} answer={1}
      explanation="把时间从 0 慢慢移到 T/2。比较电流实线穿过零点的时刻和电荷虚线到达峰值的时刻。" />
    {opening}
    <ContinuityFigure />
    <h3>流入的电荷，怎样记在极板上？</h3>
    <p>用 <Formula tex="Q" /> 表示左极板上的净电荷，约定流入左极板的电流为正。真空间隙没有导电通路，极板上的净电荷增加得多快，正好等于导线每秒送入的净电荷量。这是电荷守恒给出的关系。</p>
    <Formula display tex="\frac{\mathrm{d}Q}{\mathrm{d}t}=I_0\cos\omega t,\qquad Q(t)=\frac{I_0}{\omega}\sin\omega t" />
    <p>这里取 <Formula tex="Q(0)=0" />。在最初的四分之一周期，电流虽然逐渐减小，却一直为正，净电荷仍在增加。到 <Formula tex="T/4" />，电流恰好为零，净电荷达到正峰值 <Formula tex="Q_0=I_0/\omega" />。电流接着反向，极板开始放电。到 <Formula tex="3T/4" />，电荷达到负峰值。</p>
    <h3>圆环不动，换一张曲面会怎样？</h3>
    <p>想象把一只圆环套在左侧导线上。用一张平面薄膜封住圆环，导线穿过薄膜，能数到传导电流。再保持圆环不动，让薄膜向前鼓起，绕过左极板，穿过两板之间的真空。这次没有电子穿过薄膜。沿同一只圆环计算磁场环量，答案会变吗？</p>
    <p>先停在起点，点“穿过间隙”。哪一项变成了零？两项之和呢？再点 T/4，看看板上电荷最多时，电流的箭头还在不在。</p>
    <SurfaceTrial />
    <p>安培–麦克斯韦定律要求把两部分都算上。设闭合回路为 <Formula tex="C" />，它围成的任一固定曲面为 <Formula tex="A" />，穿过曲面的传导电流记作 <Formula tex="I_{\mathrm c}" />，电位移矢量记作 <Formula tex="\mathbf D" />。</p>
    <Formula display tex="\oint_C\mathbf H\cdot\mathrm{d}\boldsymbol\ell=I_{\mathrm c}+\frac{\mathrm{d}}{\mathrm{d}t}\int_A\mathbf D\cdot\mathrm{d}\mathbf A" />
    <p>右边第二项叫作<strong>位移电流</strong>。在理想平行板近似下忽略边缘场，穿过间隙的电位移通量就是极板电荷 <Formula tex="Q" />，它的变化率正好等于导线电流。两张曲面给出相同的环量。极板之间有变化的电场，无须有电子穿越真空。</p>
    <p>起点时，两张曲面各计得 10 mA。到了 T/4，板间电场最强，变化率却为零。把薄膜换回来，导线里的电流也恰好为零。</p>
    <h3>换成从中央馈电的两根金属臂</h3>
    <p>回到本节第一幅图，切到“中心馈电振子”。交流源连接两臂的内端，外端悬空。电荷可以从馈点进入左臂，传导电流到了开路末端必须降为零。流入整条左臂的电流仍等于它的净电荷变化率。右臂则积累相反的电荷。</p>
    <p>振子上的电荷沿导体表面分布，电场也伸展到周围空间。电荷守恒能告诉我们每一臂总共积累了多少电荷。要知道离开金属以后，哪些场能把能量送远，还需要研究电场和磁场怎样一起变化。</p>
    {lab}
    <p>给电荷传感器选量程。设流入一臂的电流峰值为 10 mA，频率为 100 MHz。选“中心馈电振子”，在 T/4 和 3T/4 各读一次。若量程只有 ±10 pC，两次都会超量程。选 ±20 pC 才能记录约 ±15.92 pC 的极值。这里的 1 pC 等于 10⁻¹² C。</p>
    <Prediction prompt="保持馈点电流峰值不变，把频率加倍。一臂上交变净电荷的峰值怎样变？"
      options={['变成两倍', '保持不变', '减为一半']} answer={2}
      explanation={['频率加倍，每次电流持续流入的时间却缩短了。选 T/4，看 200 MHz 时的实际电荷。','归一化的 Q/Q₀ 都能达到 1。比较以 pC 为单位的读数，两个峰值还相等吗？','由 Q₀ = I₀/ω，峰值降到约 7.96 pC。保持 T/4，切到 200 MHz，此时 ±10 pC 的量程就够用。']} />
    {checks}{extras}
    <Bridge id="1.2" takeaway="开路末端的传导电流为零，馈点仍能给整臂充放电。正弦稳态下，馈点电流过零的时刻，一臂的净电荷恰好达到极值。"
      next="现在我们知道了天线上的电流。把探针放到三米外，还缺哪一步才能求出那里有多强的电场？" />
  </>;
}

export function planeWaveReading(peak: number, degrees: number) {
  const e = peak * cycleReading(degrees).current;
  const h = e / ETA0;
  return { e, h, flux: e * h, average: peak ** 2 / (2 * ETA0) };
}

function WaveFigure() {
  const dial = useTimeDial();
  const [peak, setPeak] = useState(1);
  const { e, h, flux, average } = planeWaveReading(peak, dial.degrees);
  const toward = (value: number, axis: string) => value === 0 ? '零' : (value > 0 ? '+' : '−') + axis;
  return <figure className="fd-figure" data-no-math="true">
    <figcaption>看向波传来的方向，让一整周期经过探针</figcaption>
    <div className="fd-body">
      <svg viewBox="0 0 360 265" role="img" aria-label={'电场指向 ' + toward(e, 'x') + '，磁场指向 ' + toward(h, 'y') + '，瞬时能流' + (flux ? '朝向读者' : '为零')}>
        {[47, 94].map(r => <circle key={r} cx="173" cy="126" r={r} stroke={muted}
          strokeDasharray="2 4" opacity=".46" fill="none" />)}
        <path d="M50 126H296m-6 -4 6 4-6 4M173 238V13m-4 6 4-6 4 6" fill="none" stroke={muted} />
        <g fill={muted}>
          <text x="315" y="131">+x</text><text x="194" y="17">+y</text>
        </g>
        <Arrow x={173} y={126} length={e * 47} color={pine} />
        <Arrow x={173} y={126} length={h * ETA0 * 47} color={copper} vertical />
        <circle cx="173" cy="126" r="9" fill={paper} stroke={muted} />
        <circle cx="173" cy="126" r={Math.sqrt(flux * ETA0) * 3.7} fill={pine} />
        <text x={173 + e * 47 + (e < 0 ? -14 : 14)} y={109} fill={pine} fontWeight={700}>E</text>
        <text x={151} y={131 - h * ETA0 * 47} fill={copper} fontWeight={700}>H</text>
        <text x="180" y="258" fill={pine}>{flux === 0 ? '此刻两个场同时过零' : '⊙　能流沿 +z 轴朝向你'}</text>
      </svg>
      <div>
        <div className="fd-actions" role="group" aria-label="电场峰值">
          {[1, 2].map(v => <button type="button" key={v} aria-pressed={peak === v} onClick={() => setPeak(v)}>E₀ = {v} V/m</button>)}
        </div>
        <TimeDial dial={dial} name="原点处的相位" />
        <div className="fd-readings fd-wave">
          <span>电场 Eₓ<b>{e.toFixed(2)} V/m</b></span>
          <span>磁场 Hᵧ<b>{(h * 1000).toFixed(2)} mA/m</b></span>
          <span>瞬时能流密度<b>{(flux * 1000).toFixed(2)} mW/m²</b></span>
          <span>周期平均值<b>{(average * 1000).toFixed(2)} mW/m²</b></span>
        </div>
      </div>
    </div>
    <small>两支箭头按各自的单位绘制。内圈分别表示 1 V/m 和约 2.65 mA/m。切换峰值，比较瞬时值和周期平均值。</small>
  </figure>;
}

function SourceFigure() {
  const [givenField, setGivenField] = useState(true);
  const [alongX, setAlongX] = useState(false);
  const [distance, setDistance] = useState(3);
  const axial = alongX && !givenField;
  const x = axial ? 87 + distance * 26 : 87;
  const y = axial ? 193 : 193 - distance * 26;
  const delay = distance / C0;
  return <figure className="fd-figure" data-no-math="true">
    <figcaption>把电场换成电流，哪些量还算得出来？</figcaption>
    <div className="fd-body">
      <svg viewBox="0 0 360 244" role="img" aria-label={(givenField ? '平面波沿正 z 方向传播' : '沿 x 轴的短电流元位于原点') + '，探针在正' + (axial ? ' x ' : ' z ') + '轴上，距原点 ' + distance + ' 米'}>
        <g stroke={muted} fill="none">
          <path d="M18 193H322m-6 -4 6 4-6 4M87 223V10m-4 6 4-6 4 6" />
          <path d="M87 115A78 78 0 0 1 165 193M87 37A156 156 0 0 1 243 193" strokeDasharray="3 4" opacity=".55" />
        </g>
        <text x="64" y="17" fill={muted}>+z</text><text x="337" y="198" fill={muted}>+x</text>
        <path d={'M87 193L' + x + ' ' + y} stroke={pine} strokeWidth="2" strokeDasharray="5 4" />
        {givenField ? <>
          {[37, 115, 193].map(z => <path key={z} d={'M24 ' + z + 'h116'} stroke={pine} strokeWidth={2} opacity=".5" />)}
          <Arrow x={38} y={169} color={pine} length={50} vertical />
          <text x="36" y="103" fill={pine}>c</text>
          <text x="87" y="228" fill={pine}>平面波　+z</text>
        </> : <>
          <path d="M49 193H125" stroke={copper} strokeWidth="7" strokeLinecap="round" />
          <Arrow x={59} y={176} length={56} color={copper} />
          <text x={87} y={221} fill={copper}>电流元　I₀</text>
        </>}
        {givenField && <g fill={muted}>
          <circle cx="87" cy={193-(9-distance)*26} r="8" stroke={muted} strokeWidth="2" fill={paper}/>
          <text x="149" y={198-(9-distance)*26}>探针　{9-distance} m</text>
        </g>}
        <circle cx={x} cy={y} r="9" stroke={pine} strokeWidth="2" fill={paper} />
        <circle cx={x} cy={y} r="4" fill={pine} />
        <text x={axial ? x : x + 62} y={axial ? y - 22 : y + 5} fill={pine}>探针　{distance} m</text>
      </svg>
      <div>
        <div className="fd-actions" role="group" aria-label="选择题目给定的量">
          <button type="button" aria-pressed={givenField} onClick={() => setGivenField(true)}>给出平面波 E</button>
          <button type="button" aria-pressed={!givenField} onClick={() => setGivenField(false)}>只给电流 I</button>
        </div>
        <div className="fd-actions" role="group" aria-label="探针的位置">
          <button type="button" onClick={()=>{setGivenField(false);setAlongX(false);setDistance(3);}}>复位到侧面</button>
          {[3, 6].map(r => <button type="button" key={r} aria-pressed={r === distance} onClick={() => setDistance(r)}>{r} m</button>)}
          {!givenField && <button type="button" onClick={() => setAlongX(!alongX)}>移到 {axial ? '+z 轴' : '+x 轴'}</button>}
        </div>
        <div className="fd-readings" aria-live="polite">
          <span>传播时间<b>{(delay * 1e9).toFixed(2)} ns</b></span>
          <span>探针处电场峰值<b>{givenField ? '1 V/m' : '待求'}</b></span>
        </div>
        <p>{givenField ? <>以第一个峰经过原点为零时刻。它在 {(delay*1e9).toFixed(2)} ns 经过这里。{distance===3 ? '再过一个周期，这里又出现一个峰。它与 6 m 处的第一个峰几乎同时出现。' : '3 m 处此时已接近第二个峰。两处的峰值仍是 1 V/m。'}</>
          : axial ? '探针位于电流元的延长线上。与侧面相比，传播时间相同，电场也会相同吗？'
          : '探针位于电流元侧面。知道信号何时到达，还缺少把电流换成电场的关系。'}</p>
      </div>
    </div>
    <small>{givenField ? "沿 +z 依次放两支探针。横线标出 100 MHz 平面波的波峰，箭头指向传播方向。" : "从侧面看 xz 平面。虚圆弧距原点 3 m 和 6 m，电流元长度已放大。传播时间以原点为起点。"}</small>
  </figure>;
}

export function PlaneWaveLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.3" question="同一支探针，已知电场和已知天线电流，解法一样吗？"
      goal="你能从平面波的电场求出磁场、传播时延和平均功率密度，并指出给定天线电流时还缺哪一步。">
      <p>先做一道《电磁场与电磁波》里的习题。真空中有一列均匀平面波，坐标轴按右手系排列。题目给出它的电场，要求画出传播方向和磁场方向，再算出每秒通过单位垂直面积的平均能量。</p>
      <Formula display tex="\mathbf E(z,t)=\hat{\mathbf x}\,E_0\cos(\omega t-kz)" />
      <p>这里 <Formula tex="E_0" /> 是电场峰值，<Formula tex="k" /> 是正的波数。跟着一个波峰走，相位 <Formula tex="\omega t-kz" /> 保持不变。时间增加，<Formula tex="z" /> 也要增加，所以波沿 <Formula tex="+z" /> 方向传播。</p>
    </LessonHead>
    <Prediction defer prompt="原点处电场正指向 +x。若要让能量沿 +z 方向传输，磁场应指向哪里？"
      options={['+y', '−y', '+z']} answer={0}
      explanation="让 +z 轴朝向自己，右手从电场方向转向磁场方向。再过半周期，两支箭头都反向，能流会不会也反向？" />
    {opening}
    <WaveFigure />
    <h3>先用已知的场求能流</h3>
    <p>对沿单一方向传播的真空均匀平面波，电场和磁场彼此垂直，都垂直于传播方向，在同一地点同时达峰、同时过零。两者的幅度比是自由空间波阻抗 <Formula tex="\eta_0=\sqrt{\mu_0/\varepsilon_0}\approx377\,\Omega" />。按右手定则，<Formula tex="\hat{\mathbf x}\times\hat{\mathbf y}=\hat{\mathbf z}" />，因而</p>
    <Formula display tex="\mathbf H(z,t)=\hat{\mathbf y}\,\frac{E_0}{\eta_0}\cos(\omega t-kz)" />
    <p>瞬时功率密度用坡印廷矢量 <Formula tex="\mathbf S=\mathbf E\times\mathbf H" /> 表示，单位是瓦每平方米。经过半周期，两个场都反向，叉乘的方向保持不变。将两式相乘得到余弦的平方，它在一个周期内的平均值是二分之一。用尖括号表示周期平均，就有</p>
    <Formula display tex="\langle\mathbf S\rangle=\hat{\mathbf z}\,\frac{E_0^2}{2\eta_0}" />
    <p>当电场峰值由 1 V/m 提到 2 V/m，平均功率密度就从约 1.33 mW/m² 增至 5.31 mW/m²。这里能只凭电场峰值算出能流，是因为题目已经给定了波的类型。到了天线附近，电场和磁场的相位关系可能改变，只看电场有多强就不够了。</p>

    <h3>把三米路程换成时间和相位</h3>
    <p>真空中电磁波的传播速度为 <Formula tex="c=1/\sqrt{\mu_0\varepsilon_0}" />，约为每秒三亿米。沿传播方向把探针移远 <Formula tex="R" />，同一个波峰要多走 <Formula tex="R/c" /> 秒。一个周期内走过的距离是波长，走过一整个波长对应一整周相位变化。</p>
    <Formula display tex="\lambda=cT=\frac{c}{f},\qquad k=\frac{2\pi}{\lambda},\qquad \omega(t-R/c)=\omega t-kR" />
    <Example title="晚到的波峰看上去也可能同相">
      <p>沿着传播方向，在距原点 3 m 和 6 m 处各放一支探针。后一个测点多走了 3 m，同一脉冲要晚到约 10 ns。若换成 100 MHz 连续正弦波，一个周期恰好也是 10 ns。两条波形几乎重合，谁能认出哪两个峰属于同一周？</p>
    </Example>

    <h3>如果题目只给导线上的电流</h3>
    <p>在原点放一段沿 <Formula tex="x" /> 轴的理想短导线，长度 <Formula tex="\ell" /> 远小于波长，各处电流相同。现在只给电流 <Formula tex="I(t)=I_0\cos\omega t" /> 和长度，把探针放在 <Formula tex="+z" /> 轴的远处。先在图中比较 3 m 和 6 m 的记录，再点“只给电流 I”。还能直接写出那里的电场峰值吗？</p>
    <SourceFigure />
    <p>距离仍然能告诉我们传播需要多长时间。可原来题目直接给出的 <Formula tex="E_0" />，现在成了未知量。即使远处一小片区域内可以近似采用平面波关系，也要先求出电流元在这个方向激起了多大的场、相位是多少。换到同样远的轴线上，还得重新判断。</p>
    <h3>从麦克斯韦方程里找到电流</h3>
    <p>上一节的电荷守恒和这里的传播问题可以放在一起看。先写出法拉第定律与安培–麦克斯韦定律的微分形式。左边的旋度描述场在一点附近的环流，右边的偏导数表示在固定地点观察到的变化率。</p>
    <Formula display tex="\nabla\times\mathbf E=-\frac{\partial\mathbf B}{\partial t},\qquad \nabla\times\mathbf H=\mathbf J+\frac{\partial\mathbf D}{\partial t}" />
    <p>在第二式中找到电流密度 <Formula tex="\mathbf J" />。导线中有传导电流，电荷的积累与电流的流入、流出满足 <Formula tex="\partial\rho/\partial t=-\nabla\cdot\mathbf J" />。其中 <Formula tex="\rho" /> 为自由电荷密度。另两条麦克斯韦方程把电位移的散度与电荷联系起来，并说明磁感应线没有孤立的起点或终点。</p>
    <Formula display tex="\nabla\cdot\mathbf D=\rho,\qquad \nabla\cdot\mathbf B=0" />
    <p>远离导线的真空中，<Formula tex="\rho=0" />、<Formula tex="\mathbf J=0" />，而 <Formula tex="\mathbf D=\varepsilon_0\mathbf E" />，<Formula tex="\mathbf B=\mu_0\mathbf H" />。两条旋度方程中的时间变化项仍在，所以无源区可以有传播的电磁波。要确定这副天线实际激起的场，还要给出源的分布、周围的边界，以及波从源向外传播的条件。</p>
    <h3>源和探针同相，波峰就同时到达吗？</h3>
    <p>先把一支探针移到源旁，另一支放在两个波长以外。要让波峰容易辨认，我们换一个能发出平面波的源。无限大的均匀电流片向两侧发波，沿 +x 方向观察时，电场沿 y 轴，磁场沿 z 轴。</p>
    <p>在 S4 点“定格正弦”，看看两条记录的末尾。再点“换成脉冲”，从上面的铜点读到下面的铜点。同一次变化传播了多久？</p>
    {lab}
    <p>在 2λ 处，脉冲峰出现在 2.65T。减去源旁的 0.65T，恰好是两个周期。换成正弦波，新的一峰正好补上旧的一峰。如果只看相位，就会漏掉这段路程。</p>
    <p>把探针放回短导线旁，还得问另一个问题。电流片向两边发出平面波，有限长的天线却要把功率分到不同方向。怎样求某个方向的场，再把穿过整球面的功率加起来？下一节先追踪一次加速，第二章再做完整计算。</p>
    <Prediction prompt="同一列真空平面波沿 +z 传播。把探针沿 +z 移动四分之一波长，波形和平均功率密度怎样变？"
      options={['波形超前四分之一周期，平均值不变', '波形滞后四分之一周期，平均值不变', '波形滞后四分之一周期，平均值减半']} answer={1}
      explanation={['沿传播方向往前走，波峰要多走一段。用 R/c 算出这段时间，再判断谁先收到。','同一波峰晚到 T/4，平均值仍是 E₀²/(2η₀)。回到 S4，点“定格正弦”，把探针从 2λ 移到 2.25λ。','在均匀平面波中移动只改变相位。看波形的峰值是否缩短，注意把瞬时值和周期平均值分开。']} />
    {checks}{extras}
    <Bridge id="1.3" takeaway="已知平面波，可以从电场写出磁场和能流。已知天线上的电流，首先要找出源在探针处产生的场，既要知道强弱，也要知道何时到达。"
      next="先从一颗运动的电荷看起。它突然改变速度，三米外和六米外的探针会同时察觉吗？" />
  </>;
}
