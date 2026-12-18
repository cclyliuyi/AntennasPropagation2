import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Formula } from '../../components/Formula.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { Bridge, LessonHead, Prediction, type LessonSlots } from './Reading.tsx';

// Static frames are meaningful on first read. Motion begins only on a reader's request.
function usePlayback(initial: number, end: number, durationMs: number, loop = false) {
  const ref = useRef<HTMLElement>(null);
  const visible = useElementVisible(ref, '0px');
  const [time, changeTime] = useState(initial);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || !visible) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      if (elapsed >= 32) {
        last = now;
        changeTime(t => {
          const next = t + Math.min(elapsed, 80) * end / durationMs;
          return loop ? next % end : Math.min(end, next);
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, visible, end, durationMs, loop]);

  useEffect(() => {
    if (time === end && !loop) setPlaying(false);
  }, [time, end, loop]);
  const seek = (t: number) => { setPlaying(false); changeTime(t); };
  const playButton = <button type="button" onClick={() => {
    if (time === end) changeTime(0);
    setPlaying(!playing);
  }}>
    {playing ? <Pause size={15} /> : <Play size={15} />}
    {playing ? '暂停' : time === end ? '重播' : '播放'}
  </button>;
  return { ref, time, seek, playButton };
}

const probes = [{ name: '甲', distance: 3 }, { name: '乙', distance: 6 }];
const lightSpeed = 0.30; // m/ns in this example
const pulseLength = 2;
const recordLength = 5;

export function pulseAt(distance: number, time: number, start: number) {
  const arrival = distance / lightSpeed;
  const departure = arrival + pulseLength;
  const before = arrival - start;
  const after = start + recordLength - departure;
  const captured = Math.max(0, Math.min(start + recordLength, departure) - Math.max(start, arrival));
  return {
    arrival, departure, before, after, captured, peak: 3 / distance,
    state: time < arrival ? '尚未到达' : time < departure ? '正在接收' : '已经通过',
    complete: before >= 0.5 && after >= 0.5,
  };
}

function PulseTravel() {
  const { ref, time, seek, playButton } = usePlayback(15, 30, 10000);
  const [start, setStart] = useState(9);
  const sourceX = 56;
  const x = (ns: number) => sourceX + ns * 15;
  const front = x(time);
  const tail = x(Math.max(0, time - pulseLength));
  const traces = probes.map(p => ({ ...p, ...pulseAt(p.distance, time, start) }));
  const second = traces[1];
  const reading = second.captured === 0
    ? (second.before > 0 ? '乙还没收到，记录就结束了。' : '开始得太晚，脉冲已经过去。')
    : second.captured < pulseLength
      ? (second.before < 0 ? '漏了前沿。把起点往前移。' : '漏了后沿。把起点往后移。')
      : second.complete ? '两条边都录到了，前后也各有一段基线。'
        : second.before < 0.5 ? '前沿贴着左边界，少了前面的基线。' : '后沿贴着右边界，少了后面的基线。';
  return <figure className="wide ch1-rad ch1-flight" ref={ref} data-no-math="true">
    <div className="ch1-replay">
      <figcaption>同一次加速，两支侧向探针 <span>t = {time.toFixed(1)} ns</span></figcaption>
      <svg viewBox="0 0 530 278" role="img" aria-label={'扰动前沿已走 ' + (time * lightSpeed).toFixed(2)
        + ' 米。甲' + traces[0].state + '，乙' + second.state + '。下图是两支探针的辐射场幅度，记录窗从 ' + start + ' 纳秒开始。'}>
        <path d="M56 54H506" stroke="currentColor" strokeOpacity=".5" strokeDasharray="5 4"/>
        <g fill="var(--c-copper)">
          <path d="M56 72V28m-5 6 5-8 5 8" fill="none" stroke="currentColor" strokeWidth="1.8"/>
          <circle cx="56" cy="54" r="10"/>
          <path d="M51 54H61M56 49V59" stroke="var(--c-sheet)" strokeWidth="1.8"/>
          <text x="56" y="94" textAnchor="middle">源</text>
          <rect x={tail} y="32" width={front-tail} height="44" fillOpacity=".18"/>
          <path d={'M' + front + ' 32v44 M' + tail + ' 32v44'} stroke="var(--c-copper)" strokeWidth="2"/>
        </g>
        {traces.map(p => <g key={p.name} transform={'translate(' + x(p.arrival) + ' 54)'} textAnchor="middle">
          <path d="M0 -19V19M-10 -19H10M-10 19H10" stroke="currentColor" strokeWidth="2.4"/>
          <circle r="6" fill={p.state === '正在接收' ? 'var(--c-copper)' : 'var(--c-sheet)'} stroke="currentColor" strokeWidth="2"/>
          <text y="-34" fontWeight="600">{p.name} · {p.distance} m</text>
          <text y="40" fill={p.state === '正在接收' ? 'var(--c-copper)' : 'currentColor'}>{p.state}</text>
        </g>)}
        <g fill="var(--c-caption)" fontSize="14">
          <text x="56" y="124">辐射场幅度 · 以甲的峰值为 1</text>
          <text x="506" y="124" textAnchor="end" fill="var(--c-copper)">乙的记录窗</text>
        </g>
        {[0, 5, 10, 15, 20, 25, 30].map(t => <g key={t}>
          <path d={'M' + x(t) + ' 133V250'} stroke="var(--c-binding)"/>
          <text x={x(t)} y="269" textAnchor="middle" fontSize="15">{t}</text>
        </g>)}
        <text x="15" y="269" fontSize="15">ns</text>
        <rect x={x(start)} y="192" width={recordLength * 15} height="56" fill="var(--c-copper)" fillOpacity=".12" stroke="var(--c-copper)" strokeDasharray="4 3"/>
        {traces.map((p, i) => {
          const base = 179 + i * 58;
          const height = 37 * p.peak;
          const active = p.state === '正在接收';
          return <g key={p.name}>
            <text x="21" y={base - 8} fontWeight="600">{p.name}</text>
            <path d={'M56 ' + base + 'H' + x(p.arrival) + 'v-' + height + 'h' + pulseLength * 15 + 'v' + height + 'H506'}
              stroke={i ? 'var(--c-beam)' : 'currentColor'} strokeWidth="2.6" fill="none"/>
            <text x={x(p.arrival) + 36} y={base-height+3} fontSize="15">{p.peak.toFixed(1)}</text>
            <circle cx={front} cy={base - (active ? height : 0)} r="5" fill="var(--c-copper)" stroke="var(--c-sheet)" strokeWidth="1.5"/>
          </g>;
        })}
        <path d={'M' + front + ' 133V248'} stroke="var(--c-copper)" strokeWidth="1.6"/>
      </svg>
      <label className="ch1-rad-seek">回放时刻
        <input type="range" min={0} max={30} step={0.1} value={time}
          aria-valuetext={time.toFixed(1) + ' 纳秒'} onChange={e => seek(+e.target.value)} />
      </label>
      <div className="ch1-rad-buttons">
        {playButton}
        {[0, 11, 15, 21].map(t => <button key={t} type="button" onClick={() => seek(t)} aria-pressed={time === t}>
          {t === 0 ? '从头看' : t + ' ns'}
        </button>)}
      </div>
    </div>
    <div className="ch1-recorder">
      <h4>乙的 5 ns 记录 · 放大</h4>
      <p>移动记录窗，让脉冲前后各留至少 0.5 ns 的基线，以便认清两个边沿。</p>
      <svg viewBox="0 0 280 124" role="img" aria-label={'记录到 ' + second.captured + ' 纳秒的脉冲'}>
        <rect x="15" y="9" width="250" height="86" fill="var(--c-sheet)" stroke="var(--c-binding)"/>
        {[1,2,3,4].map(t => <path key={t} d={'M' + (15+t*50) + ' 9v86'} stroke="var(--c-binding)" strokeDasharray="3 3"/>)}
        <path d={'M15 79H265M15 29H265'} stroke="var(--c-binding)"/>
        <path stroke="var(--c-beam)" strokeWidth="3" fill="none"
          d={second.captured === 0 ? 'M15 79H265' :
            (second.before < 0 ? 'M15 29' : 'M15 79H' + (15+second.before*50) + 'V29') +
            (second.after < 0 ? 'H265' : 'H' + (265-second.after*50) + 'V79H265')}/>
        <text x="15" y="116">{start.toFixed(1)} ns</text>
        <text x="265" y="116" textAnchor="end">{(start+recordLength).toFixed(1)} ns</text>
      </svg>
      <label className="ch1-rad-seek">记录起点
        <input type="range" min={0} max={22} step={0.5} value={start}
          aria-valuetext={start + ' 纳秒'} onChange={e => setStart(+e.target.value)} />
      </label>
      <div className="ch1-rad-buttons">
        {[9,19,21].map(t => <button key={t} type="button" onClick={() => setStart(t)}
          aria-pressed={start === t}>{t}–{t + recordLength} ns</button>)}
      </div>
      <div className="ch1-capture" role="status" data-complete={second.complete}>
        <b>已录到 {second.captured.toFixed(1)} / 2 ns</b>{reading}
      </div>
    </div>
  </figure>;
}

function KinkGeometry() {
  const [far, setFar] = useState(false);
  const distance = far ? 6 : 3;
  const height = far ? 80 : 40;
  const top = 109 - height;
  return <figure className="ch1-rad ch1-kink" data-no-math="true">
    <figcaption>把脉冲经过时的场线放大 <span>R = {distance} m</span></figcaption>
    <div className="ch1-kink-body">
      <svg viewBox="0 0 400 161" role="img" aria-label={'过渡层厚度相同，横向错开量约为 ' + (distance * .05).toFixed(2) + ' 米。'}>
        <rect x="102" y="12" width="138" height="114" fill="var(--c-copper)" opacity=".08"/>
        <path d="M102 12V126M240 12V126M102 109H240" fill="none" stroke="currentColor" opacity=".5" strokeDasharray="4 4"/>
        <path d="M112 109v-10h-10" fill="none" stroke="currentColor"/>
        <path d={'M10 ' + top + 'H102M240 109H386'} fill="none" stroke="currentColor" strokeWidth="2.8"/>
        <path d={'M102 ' + (far ? 69 : 29) + 'L240 109'} stroke="var(--c-caption)" strokeDasharray="5 5" opacity=".7"/>
        <path d={'M102 ' + top + 'L240 109'} stroke="var(--c-copper)" strokeWidth="3.5"/>
        <path d={'M102 128v8m0-4H240m0-4v8M249 ' + top + 'h8m-4 0V109m-4 0h8'} stroke="var(--c-copper)"/>
        <path d={'M102 ' + top + 'H253'} stroke="currentColor" opacity=".4" strokeDasharray="4 4"/>
        <g fontSize="15" textAnchor="middle">
          <text x="53" y={top-10}>近处</text><text x="329" y="130">远处</text>
          <text x="186" y="23">过渡层</text>
          <text x="171" y="155">厚度 ≈ 0.60 m</text>
          <text x="323" y={top + height / 2+5}>错开约 {(distance * .05).toFixed(2)} m</text>
        </g>
      </svg>
      <div>
        <div className="ch1-rad-buttons">
          <button type="button" aria-pressed={!far} onClick={() => setFar(false)}>甲 · 3 m</button>
          <button type="button" aria-pressed={far} onClick={() => setFar(true)}>乙 · 6 m</button>
        </div>
        <div className="ch1-slope" role="status">
          <span>传播时间 <b>{distance / lightSpeed} ns</b></span>
          <span>错开量 ÷ 厚度 <b>{far ? '0.50' : '0.25'}</b></span>
          <span>径向场相对甲 <b>{far ? '1/4' : '1'}</b></span>
          <span>辐射项相对甲 <b>{far ? '1/2' : '1'}</b></span>
        </div>
      </div>
    </div>
    <p>末速度取 0.05 c。虚线供对照，横向间距略放大。切到乙，比较三角形的底边和高。</p>
  </figure>;
}

export function AccelerationLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.4" question="甲录到了一个脉冲，乙只录到一条直线。脉冲在半路消失了吗？"
      goal="你能给乙选一个合适的记录时段，并解释为什么它收到的辐射场只有甲的一半。">
      <p>沿用上节的两支探针。让一个正电荷从静止开始，向上匀加速 2 ns，随后匀速直行。在起点右侧 3 m 处放甲，6 m 处放乙。两台记录器都从第 9 ns 开始，只保存 5 ns。</p>
    </LessonHead>
    {opening}
    <p>先点 11 ns，再点 21 ns。色带表示向外传播的扰动。下方两条曲线按低速近似画出两处完整的<strong>辐射场</strong>波形。铜色框圈出乙保存的部分。试着只改记录起点，把乙漏掉的脉冲找回来。</p>
    <PulseTravel />
    <p>真空中，扰动每纳秒约走 0.30 m。前沿到甲要 10 ns，到乙要 20 ns。定格在 15 ns，甲处的脉冲已经过去，乙处的电场还保持着电荷静止时的样子。乙的记录器早在第 14 ns 就停了。</p>
    <p>把乙改到 <strong>19–24 ns</strong>，便能在两段平直的基线之间看清 20–22 ns 的完整脉冲。可细看两条波形，还有两件事值得追问。电荷一直在走，为什么脉冲只持续了 2 ns？乙离得远了一倍，峰值为什么只减半？</p>

    <h3>电荷还在走，为什么脉冲已经结束？</h3>
    <p>先把探针放在电荷运动路径的侧面。电荷匀速经过，先靠近它，再远离它，探针读到的总场也会变。单凭这点，能判断电荷在辐射吗？</p>
    <Prediction defer prompt="两次经过的末速度相同。哪一次能在侧面收到辐射脉冲？"
      options={['一直匀速', '从静止加速后匀速', '两次都能']} answer={1}
      explanation="在下面依次点两次定格，对照总横向场和辐射项。再把探针移到运动轴上。" />
    <p>把电荷发出信号时的位置和探针连起来，沿连线的方向叫径向，与它垂直的方向叫横向。实验把加速度产生的那部分场单列为<strong>辐射项</strong>。下图把电荷的运动方向画成水平，甲放在正上方，仍从侧面观测。两次都定格在第 11 ns。取 1 m 为长度单位，光走完 1 m 的时间记作 <Formula tex="T_0" />。</p>
    {lab}
    <p>在「定格匀速经过」中，总横向场有读数，辐射项却是零。切到「定格加速脉冲」，电荷此刻也在匀速直行，可甲收到的是约 10 ns 前发出的场。那时电荷还在加速。只有这段加速的消息经过甲，辐射项才出现。</p>
    <p>移到运动轴上，辐射项又消失了。从这个方向看，电荷只沿着视线运动。再回到侧面，看看横向的变化怎样传到远方。</p>

    <h3>多走了 3 m，峰值为什么还剩一半？</h3>
    <p>回到开头那幅图。色带前方的场线向后延长，仍通过电荷原来的位置。在色带后面，场线已随电荷的新位置偏移。连接两段场线的过渡层有多厚？最早和最晚发出的扰动相隔 2 ns，因而相距约 <Formula tex="c\Delta t=0.60\,\mathrm{m}" />。到甲和到乙时，这个厚度几乎相同。</p>
    <p>电荷却有了更多时间向上走。设末速度为 <Formula tex="\Delta v" />，远小于光速。经过时间 <Formula tex="T" />，当 <Formula tex="T\gg\Delta t" /> 时，两段场线在侧面横向错开约 <Formula tex="\Delta v\,T" />。扰动走得越远，连接它们的这一段就越陡。</p>
    <KinkGeometry />
    <p>电场方向沿场线的切线。用三角形的高除以底，便能估计侧面辐射项与径向场的比值。代入 <Formula tex="a=\Delta v/\Delta t" /> 和 <Formula tex="T\approx R/c" />，有</p>
    <Formula display tex="\frac{|E_{\mathrm{rad}}|}{|E_r|}\approx\frac{\Delta v\,T}{c\,\Delta t}\approx\frac{aR}{c^2}" />
    <p>从甲到乙，径向场按库仑定律减到四分之一，过渡层里场线的斜率却增到两倍。两者相乘，辐射项就剩 <Formula tex="\tfrac14\times 2=\tfrac12" />。这就解释了回放中 1.0 和 0.5 两个峰值。</p>
    <p>换个方向，只取垂直于视线的加速度 <Formula tex="\mathbf a_\perp" />。在真空中，若电荷低速运动，且位移相对观察距离很小，电荷量为 <Formula tex="q" /> 的点电荷产生的辐射场大小近似为</p>
    <Formula display tex="\boxed{|\mathbf E_{\mathrm{rad}}(R,t)|\simeq\frac{|q|\,|\mathbf a_\perp(t-R/c)|}{4\pi\varepsilon_0 c^2 R}}" eqNum="1.4-1" />
    <p>式中 <Formula tex="\varepsilon_0" /> 是真空介电常数。试着用乙的记录读这个式子。乙在 21 ns 收到的场，对应的<strong>推迟时刻</strong>是 <Formula tex="t-R/c=21\,\mathrm{ns}-20\,\mathrm{ns}=1\,\mathrm{ns}" />。分子告诉你当时电荷怎样加速，分母里的 <Formula tex="R" /> 告诉你这段信号走了多远。</p>
    <Prediction prompt="把乙移至同一方向的 9 m 处，仍只保存 5 ns。哪一段能录全脉冲，并在前后各留至少 0.5 ns 的基线？"
      options={['19–24 ns', '29–34 ns', '31–36 ns']} answer={1}
      explanation={['这个设置适合 6 m。多出来的 3 m 还要走 10 ns。','前沿在 30 ns 到达，后沿在 32 ns 到达。前面留出 1 ns，后面留出 2 ns。','31 ns 开始时，前沿已经过去 1 ns，记录里会缺掉脉冲的前半段。']} />
    {checks}
    {extras}
    <Bridge id="1.4" takeaway="甲和乙收到的是同一次加速。乙晚了 10 ns，辐射场峰值减半。靠近短导线时，探针还会测到衰减更快的场，合成场就未必减半。"
      next="把一次加速换成周期性的往复运动。电子到了最高点，一瞬间停住了，这一刻发出的辐射也会消失吗？" />
  </>;
}

// A side probe records the vertical field of an electron. For q < 0 the
// radiation field points along a_perp. The curves share a time axis, not a unit.
const delay = 10.25;
const traces = ['位移 z', '速度 v', '加速度 a', '辐射电场 E', '能流密度 S'];
export function electronReadings(cycles: number, aligned: boolean) {
  const phase = 2 * Math.PI * cycles;
  const emitted = aligned ? phase : 2 * Math.PI * (cycles - delay);
  const e = -Math.cos(emitted);
  return [Math.cos(phase), -Math.sin(phase), -Math.cos(phase), e, e * e];
}

function makePaths(aligned: boolean) {
  const samples = Array.from({ length: 161 }, (_, i) => electronReadings(i / 160, aligned));
  return traces.map((_, row) => samples.map((sample, i) =>
    (i === 0 ? 'M' : 'L') + (i * 2.5) + ' ' + (25 - 20 * sample[row]).toFixed(2)).join(''));
}
const rawPaths = makePaths(false);
const alignedPaths = makePaths(true);

function OscillatingElectron() {
  const [aligned, setAligned] = useState(false);
  const { ref, time, seek, playButton } = usePlayback(0, 1, 6800, true);
  const values = electronReadings(time, aligned);
  const paths = aligned ? alignedPaths : rawPaths;
  return <figure ref={ref} className="ch1-rad ch1-traces" data-no-math="true">
    <figcaption>把电子和探针的记录放在同一条时间轴上</figcaption>
    <div className="ch1-rad-buttons">
      {playButton}
      {['最高点', '向下过中点', '最低点', '向上过中点'].map((label, i) =>
        <button key={label} type="button" aria-pressed={time % 1 === i / 4} onClick={() => seek(i / 4)}>{label}</button>
      )}
    </div>
    <div className="ch1-source-meter">
      <svg viewBox="0 0 68 90" role="img" aria-label={'电子的归一化高度为 ' + values[0].toFixed(2)}>
        <path d="M34 12V78M18 12H50M18 78H50" stroke="currentColor" opacity=".45"/>
        <path d="M4 45H64" stroke="currentColor" strokeDasharray="3 3" opacity=".6"/>
        <g transform={'translate(34 ' + (45 - values[0] * 33) + ')'}>
          <circle r="10" fill="var(--c-copper)"/>
          <path d="M-5 0H5" stroke="var(--c-sheet)" strokeWidth="2"/>
        </g>
      </svg>
      <div><b>振动轴向上为正　t = {time.toFixed(2)} T</b>
        <p>前三行是电子的运动，后两行是远处侧向探针的记录。每一行都除以该量的最大绝对值。</p>
      </div>
    </div>
    <div className="ch1-trace-area">
      {traces.map((name, i) => <div key={name} className="ch1-trace">
        <div>{name}<b>{Math.abs(values[i]) < 0.005 ? '0.00' : values[i].toFixed(2)}</b></div>
        <div className="ch1-trace-strip">
          <svg viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 25H400" stroke="currentColor" strokeWidth="1" opacity=".3" vectorEffect="non-scaling-stroke"/>
            <path d={paths[i]} stroke="currentColor" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <span style={{ left: time * 100 + '%' }}><i style={{ top: (50 - values[i] * 40) + '%' }} /></span>
        </div>
      </div>)}
      <div className="ch1-trace-axis"><span>0</span><span>¼T</span><span>½T</span><span>¾T</span><span>T</span></div>
      <label className="ch1-trace-slider">
        <input type="range" aria-label="电子振动时刻" min={0} max={1} step={0.005} value={time}
          aria-valuetext={time.toFixed(2) + ' 个周期'} onChange={e => seek(+e.target.value)}/>
      </label>
    </div>
    <div className="ch1-rad-buttons">
      <button type="button" aria-pressed={!aligned} onClick={() => setAligned(false)}>同一时刻</button>
      <button type="button" aria-pressed={aligned} onClick={() => setAligned(true)}>校正传播延迟</button>
    </div>
    <p>{aligned
      ? '下两行向左平移了 10.25 T。现在竖线穿过的加速度和辐射电场对应同一次发射，峰值对齐。'
      : '探针距源 10.25 λ。同一时刻，探针记录的是早 10.25 个周期发出的场。试试校正传播延迟。'}</p>
  </figure>;
}

export function OscillationLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.5" question="电子到了最高点，速度为零。它此刻发出的辐射也为零吗？"
      goal="你能把电子的加速度与探针收到的波形对应起来，并判断改变观察方向后场幅和辐射强度如何变化。">
      <p>回到天线里的正弦电流。电流反复改变方向，导电电子的平均漂移速度也跟着改变。我们先把大量电子的集体运动简化为真空中一个电子沿竖直方向的小幅简谐振动，取速度远小于光速。这里只追踪受驱动的往复运动，暂不讨论导体中复杂的微观碰撞。</p>
    </LessonHead>
    <Prediction defer prompt="在远处的侧面观察，哪个时刻发出的辐射电场绝对值最大？"
      options={['经过平衡位置时', '到达上下转折点时', '整个周期内一样大']} answer={1}
      explanation="先定格最高点，再看经过中点时速度和加速度的大小。要让探针记录对应发射时刻，记得校正传播延迟。" />
    <OscillatingElectron />
    <h3>哪条曲线跟着辐射电场一起变？</h3>
    <p>取竖直向上为正方向。电子从最高点出发，振幅为 <Formula tex="z_0" />，周期为 <Formula tex="T" />，角频率为 <Formula tex="\omega=2\pi/T" />。对位移求一次时间导数得到速度，再求一次得到加速度。</p>
    <Formula display tex="\begin{aligned}z(t)&=z_0\cos\omega t\\v(t)&=-\omega z_0\sin\omega t\\a(t)&=-\omega^2 z_0\cos\omega t=-\omega^2 z(t)\end{aligned}" eqNum="1.5-1" />
    <p>到达最高点时，电子随即要掉头向下。它的速度恰好为零，向下的加速度大小却达到最大。经过平衡位置时，电子的速率最大，加速度恰好为零。因此，<strong>从上下两个转折点发出的辐射场绝对值最大</strong>。</p>
    <p>为什么图中刚开始时，电子在最高点，探针的辐射电场却读零？波从电子到探针要走 <Formula tex="10.25\lambda" />，用时 <Formula tex="10.25T" />。对于持续的周期振动，前十个整周期不改变相位，余下四分之一周期恰好把峰值错开到了过零点。</p>
    <p>把两行接收记录向左移 <Formula tex="R/c" />，就能将接收时刻还原到相应的发射时刻。上节只算了场的大小。若保留方向，侧面的辐射电场沿竖直轴的分量正比于 <Formula tex="-q\,a(t-R/c)" />。电子带负电，辐射电场与发射时刻的加速度同向，图中校正延迟后的两条归一化曲线便重合了。</p>
    <p>最后一行表示向外的瞬时能流密度。它在远区近似为 <Formula tex="S=E_{\mathrm{rad}}^2/\eta_0" />，其中 <Formula tex="\eta_0" /> 是自由空间的波阻抗。电场反向时，磁场也反向，能量仍向外传。一个周期内，电场的正峰和负峰各对应一次能流峰值。</p>

    <h3>同一颗电子，为什么从正上方看不到辐射？</h3>
    <p>让电子继续竖直振荡，保持观察距离不变，把探针从侧面沿半圆移到正上方。先看橙色的加速度箭头，再观察其中垂直于视线的那一部分。这里比较一个周期内的场幅，避免把某个瞬间的过零当成方向上的零点。</p>
    <p>再替测试架选一个安装孔。上方有两个孔，与竖直轴分别成 30° 和 60°，到振动中心的距离相同。要让辐射强度至少达到侧面的六成，哪个孔能用？</p>
    {opening}
    <p>上节公式中的横向加速度在这里有了直接的几何含义。设视线与振动轴正向成 <Formula tex="\theta" /> 角，加速度沿视线的分量没有横向投影，垂直于视线的分量大小为 <Formula tex="|a|\sin\theta" />。沿轴线看，这个投影在整个周期都为零。电子仍在加速，只是这个方向没有辐射场。</p>
    <p>同一远区距离上，辐射电场的峰值随投影长度变化。把每单位立体角内的平均辐射功率称为<strong>辐射强度</strong>，记作 <Formula tex="U" />。由于它与场幅的平方成正比，以侧向最大值为参照，就有</p>
    <Formula display tex="\frac{E_{\rm peak}(\theta)}{E_{\rm peak}(90^\circ)}=\sin\theta,\qquad\frac{U(\theta)}{U(90^\circ)}=\sin^2\theta" eqNum="1.5-2" />
    {lab}
    <p>30° 时，场幅是一半，强度只有四分之一。60° 时，强度达到 75%，比六成的要求多 15 个百分点。若能另钻一个孔，最小的合格整数角是 51°。回到图中比较 50° 和 51°，别把场幅读成强度。</p>
    <Prediction prompt="把探针移到与振动轴成 150° 的方向。场幅、辐射强度分别是侧面读数的多少？"
      options={['一半、一半', '一半、四分之一', '四分之一、一半']} answer={1}
      explanation={['点“斜下方”。场幅是正弦值，强度随它的平方变化。两条色带的长度还相等吗？','sin 150° 等于 sin 30°。点“斜上方 30°”和“斜下方”，场幅都是 50%，强度都是 25%。','四分之一来自平方，属于强度。先读场幅，再看第二条读数。']} />
    <p>只凭强度，能分辨探针在斜上方还是斜下方吗？再想一想还要记录哪个位置条件。</p>
    {checks}
    {extras}
    <Bridge id="1.5" takeaway="先看电子在发射时刻的加速度，再取垂直于视线的分量。这个分量决定了远处探针在传播延迟之后收到的辐射场。"
      next="把电子放回金属导线。馈线上和天线上都有大量电子在往复运动，它们各自产生的场到达同一支探针时，会怎样叠加？" />
  </>;
}
