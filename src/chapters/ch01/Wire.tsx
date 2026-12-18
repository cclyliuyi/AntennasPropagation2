import { useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { Formula } from '../../components/Formula.tsx';
import { C0 } from '../../kernel/constants.ts';
import { dipoleReading } from '../../kernel/dipolePlate.ts';
import { Bridge, Example, Further, LessonHead, Prediction, type LessonSlots } from './Reading.tsx';

interface WithReading extends LessonSlots {
  value: number;
  setValue: (value: number) => void;
}

function Ruler({ mhz, set }: { mhz: number; set: (f: number) => void }) {
  const lambda = C0 / (mhz * 1e4);
  return <figure className="ch1-ruler">
    <figcaption>把频率代入公式，和上图一起读</figcaption>
    <div>
      <Formula tex="\lambda_0 = \dfrac{c}{f}" />
      <span aria-hidden="true">→</span>
      <div>
        {[500, 1000, 2000].map(f => <button key={f} type="button" aria-pressed={mhz === f}
          onClick={() => set(f)}>{f === 500 ? '500 MHz' : f / 1000 + ' GHz'}</button>)}
      </div>
    </div>
    <output aria-live="polite">
      <span>频率 {mhz} MHz</span>
      <span>周期 {(1000 / mhz).toFixed(2)} ns</span>
      <span>波长 {lambda.toFixed(2)} cm</span>
      <span>15 cm ≈ {(15 / lambda).toFixed(2)} λ₀</span>
    </output>
  </figure>;
}

export function ScaleLesson({ opening, lab, checks, extras, value, setValue }: WithReading) {
  const [guess, setGuess] = useState<number>();
  return <>
    <LessonHead id="1.7" question="同一根导线，换个频率会变长吗？"
      goal="你能根据频率算出波长，用波长衡量结构的大小，并估算一根直天线需要多少空间。">
      <p>上节我们把两臂张开，改变了电流的方向。现在把它们拉直，固定总长度为 15 cm。用刻度尺量，答案始终是 15 cm。现在让一列电磁波沿着尺子前进。波峰经过铜线左端时，右端对应的是另一个波峰，还是波谷？</p>
      <p>回忆 1.3 节的平面波，相邻两个波峰的距离就是<strong>波长</strong>。先把铜线放在图里作长度参照，只改变波的频率。</p>
    </LessonHead>
    <fieldset className="ch1-predict">
      <legend>先猜一猜</legend>
      <p>从 500 MHz 调到 1 GHz，15 cm 占一个波长的比例会怎样变？</p>
      <div>{['变为两倍', '减为一半', '保持不变', '还拿不准'].map((option, i) =>
        <button type="button" key={option} aria-pressed={guess === i} onClick={() => setGuess(i)}>
          <span>{'ABCD'[i]}</span>{option}
        </button>)}</div>
      <div role="status">{guess !== undefined && '先保留这个判断。切换图中的两个频率，比较金线长度与波峰间距。'}</div>
    </fieldset>
    {opening}
    <h3>频率越高，一个周期越短</h3>
    <p>{guess === 0 ? '你的预测和读数相符。' : guess === 1 ? '减半的是波长。再看分母变小后，比例会怎样变。' : guess === 2 ? '保持不变的是铜线的长度。再看看相邻波峰之间的距离。' : ''}
      在 500 MHz 时，两个波峰相距约 60 cm，铜线占四分之一个波长。调到 1 GHz 后，波峰间距缩短到约 30 cm，同一根铜线便占了半个波长。再调到 2 GHz，一个完整的波长就能落在这根线上。</p>
    <p>每次单步都是 0.25 ns，波峰前进约 7.5 cm。在 500 MHz 时要走八步才满一个周期，到了 2 GHz 只要两步。频率升高，缩短的是一个周期所用的时间，真空中的波速保持不变。</p>
    <p>回到章首的两个频点。自由空间中，100 MHz 对应约 3 m，2.4 GHz 对应约 12.5 cm。把两根都截成四分之一波长，章首的 24 小段正好拼成一根长杆。</p>
    <Formula display tex="\boxed{\lambda_0=cT=\frac{c}{f}}" eqNum="1.7-1" />
    <p>下标 0 表示自由空间。代入以 Hz 表示的频率，得到以米表示的波长。频率翻倍，传播速度不变，每次振荡所用的时间减半，波长也就减半。</p>
    <Ruler mhz={value} set={setValue} />
    <h3>为什么要把长度除以波长？</h3>
    <p>沿传播方向走过一整个波长，波恰好完成一次振荡，相位变化一整周。走过半个波长，正好从波峰到波谷。用结构长度 <Formula tex="L" /> 除以当地波长 <Formula tex="\lambda" />，就知道这段长度跨过了多少个周期。我们用这个无量纲的比值描述结构的<strong>电尺寸</strong>。</p>
    <Formula display tex="\frac{L}{\lambda}=\frac{Lf}{v},\qquad \Delta\varphi=2\pi\frac{L}{\lambda}" eqNum="1.7-2" />
    <p>这里 <Formula tex="v" /> 是相速度，<Formula tex="\Delta\varphi" /> 是行波沿这段距离积累的相位变化量，单位是弧度。上图的参考波经过 15 cm，在 500 MHz 时相位变化约 90°，到 1 GHz 就是约 180°。实际导线上的电流还取决于馈电、反射和边界条件。</p>
    <p>当传播延迟相对周期很小时，常可把一段连接线近似看作同时响应，这叫<strong>集总近似</strong>。工程上有时先用 <Formula tex="L/\lambda&lt;0.1" /> 筛查，但 0.1 个波长已对应 36° 的相位变化。精度要求越高，允许的电尺寸就越小。</p>
    <Further label="选读 · 介质如何改变波长？">
    <h3>换一种材料，波长也会改变</h3>
    <p>如果波从空气进入一块均匀的低损耗非磁性材料，边界两侧的场必须按相同的节奏变化，频率仍由信号源决定。材料的相对介电常数 <Formula tex="\varepsilon_r" /> 会改变传播速度，进而改变波长。</p>
    <Formula display tex="v\approx\frac{c}{\sqrt{\varepsilon_r}},\qquad \lambda\approx\frac{\lambda_0}{\sqrt{\varepsilon_r}}" />
    <p>例如，在 1 GHz、<Formula tex="\varepsilon_r=4" /> 的均匀介质中，波长从约 30 cm 缩至约 15 cm。原来占半个波长的铜线，现在占了一个波长。实际电路板上的场往往同时分布在空气和基板中，计算时还要考虑这种分布。</p>
    </Further>
    <Example title="手机里为什么能装下 Wi-Fi 天线？">
      <p>先选一个简单模型。把直导线竖在足够大的理想导电平面上，从底部馈电，导线顶端开路，那里电流为零。要让电流从馈点附近的峰值过渡到端点的零值，最短的正弦驻波段约占四分之一个波长。这给出了常见单极天线的初始长度。</p>
      <Formula display tex="\lambda_0\approx\frac{3.0\times10^8}{2.4\times10^9}=0.125\,\mathrm{m}" />
      <p>在 2.4 GHz 下，取四分之一得到约 <strong>3.1 cm</strong>。用同一模型估算 100 MHz 的车载广播天线，得到约 75 cm。若把这两根线放在一起比较，物理长度相差很大，电尺寸却相同。手机的金属边框、介质和握持方式都会改变实际谐振长度。</p>
    </Example>
    
    <h3>反过来算，12 cm 的空间够用吗？</h3>
    <p>若一根直线单极子沿机身最多能放下 12 cm，仍按自由空间四分之一波长估算，可以把频率降到多低？在 S1 先选 600 MHz，再试 625 MHz 和“1 GHz 对照”。注意区分“已经放得下”和“刚好放得下”。</p>
    {lab}
    <p>把空间限制写成不等式，最小频率正对应等号成立的情形。</p>
    <Formula display tex="\frac{c}{4f}\leq 0.12\,\mathrm m\quad\Longrightarrow\quad f\geq\frac{c}{4\times0.12\,\mathrm m}\approx625\,\mathrm{MHz}" />
    <p>这个下限只适用于刚才假设的直线尺寸。若改用弯折导线或介质加载，设计条件就变了，实际性能还要看带宽和效率。</p>
    <p>600 MHz 时需要约 12.49 cm，安装空间不够。试 625 MHz，长度约 11.99 cm，已经很接近边界。若两端合计还要留 1 cm，计算时就只能用 11 cm，频率下限随之升至约 681 MHz。</p>
    <Prediction prompt="保持介质不变，把导线剪短一半，怎样让它仍占原来的波长比例？"
      options={['频率加倍', '频率减半', '频率不变']} answer={0}
      explanation={['用 S1 比较 15 cm 配 1 GHz 和 7.5 cm 配 2 GHz。长度与频率的乘积相同，电尺寸也相同。','频率减半使波长加倍，导线又缩短一半。代回 L/λ，最后只剩原来的四分之一。','频率不变，波长就不变。在 S1 只改导线长度，电尺寸会跟着减半。']} />
    {checks}
    {extras}
    <Bridge id="1.7" takeaway="频率决定振荡的节奏，传播速度决定一个周期能走多远。用结构长度除以波长，就能在同一尺度上比较不同频段的天线。"
      next="我们已经知道电流怎样产生辐射。走到这条无线链路的另一端，接收天线怎样把到达这里的场变回电信号？" />
  </>;
}

const wireExamples = [
  { name: '直振子', src: new URL('../../../antenna-museum/images/002_halfwave_dipole.webp', import.meta.url).href,
    alt: '两根铜臂向左右伸开，馈线接口在中心座的下方' },
  { name: '倒 V 形振子', src: new URL('../../../antenna-museum/images/012_inverted_v_dipole.webp', import.meta.url).href,
    alt: '两根导线从黑色中心座斜向下伸出，末端各有一个绝缘子' },
];

function WireExamples() {
  const modal = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState(0);
  const item = wireExamples[selected];
  return <figure className="wire-objects">
    {wireExamples.map(({name, src, alt}, i) =>
      <button type="button" key={name} aria-label={'放大查看' + name} onClick={() => {
        select(i);
        modal.current?.showModal();
      }}>
        <img src={src} loading="lazy" alt={alt}/>
        <span>{name}<Maximize2 size={15} aria-hidden="true"/></span>
      </button>
    )}
    <figcaption>结构渲染图，未按同一比例绘制。先找到中心座下的馈线接口，再沿两臂找到末端。哪一种装法能让两个末端靠得更近？</figcaption>
    <dialog ref={modal} aria-label={item.name + '结构渲染图'} onClick={e => {
      if (e.target === e.currentTarget) modal.current?.close();
    }}>
      <button type="button" aria-label="关闭放大图" onClick={() => modal.current?.close()}><X size={20}/></button>
      <img alt={item.alt} src={item.src} loading="lazy"/>
    </dialog>
  </figure>;
}

// Two equal unit currents at corresponding points, viewed along the y axis.
function Projection({ angle, set }: { angle: number; set: (v: number) => void }) {
  const half = angle * Math.PI / 360;
  const dx = 80 * Math.cos(half), dy = 80 * Math.sin(half);
  const { normal, total } = dipoleReading(angle);
  return <figure className="ch1-projection">
    <figcaption>沿法向看，把两支等长的电流箭头移到同一起点</figcaption>
    <div>
      <svg viewBox="0 0 286 147" role="img" aria-label={'半张角 ' + angle / 2 + '°，两支箭头的竖直投影均为 ' + Math.sin(half).toFixed(3)}>
        <path d="M12 110h262M143 12v114" stroke="currentColor" opacity=".25" strokeDasharray="4 4"/>
        {[-1,1].map((sign, i) => {
          const x = 143 + sign * dx;
          return <g key={i} fill="currentColor">
            <path d={'M143 110L' + x + ' ' + (110-dy)} stroke="currentColor" strokeWidth="2.5" />
            <path d="M0 0l-10 -4v8z" transform={'translate(' + x + ' ' + (110-dy) + ') rotate(' + (i ? -angle/2 : angle/2-180) + ')'}/>
            <line x1={x} y1={110-dy} x2={143} y2={110-dy} stroke="currentColor" strokeDasharray="3 3" opacity=".6"/>
            <line x1={143+sign*5} x2={143+sign*5} y1="110" y2={110-dy} stroke="var(--c-copper)" strokeWidth="3" />
          </g>;
        })}
        <text x="143" y="139" fontSize="13" textAnchor="middle" fill="currentColor">水平相消，竖直相加</text>
      </svg>
      <div>
        <label>两臂张角 γ　{angle}°
          <input type="range" min={0} max={180} step={1} value={angle} onChange={e => set(+e.target.value)} />
        </label>
        <div className="wire-presets">
          {[[180,'拉直'],[90,'直角'],[0,'并拢']].map(([deg, label]) =>
            <button type="button" key={deg} aria-pressed={angle === deg} onClick={()=>set(+deg)}>{label} {deg}°</button>)}
        </div>
        <p>竖直投影比　<b>sin {angle/2}° ≈ {Math.sin(half).toFixed(3)}</b></p>
        <p>法向强度　<b>{(100 * normal).toFixed(1)}%</b>　总功率　<b>{(100 * total).toFixed(1)}%</b></p>
      </div>
    </div>
  </figure>;
}

function WireQuestion({ prompt, choices, answer }: {
  prompt: string;
  choices: [string, string][];
  answer: number;
}) {
  const [pick, choose] = useState<number>();
  return <fieldset className="ch1-predict">
    <legend>想一想</legend>
    <p>{prompt}</p>
    <div>{choices.map(([label], i) =>
      <button type="button" key={label} aria-pressed={pick === i} onClick={()=>choose(i)}>
        <span>{String.fromCharCode(65 + i)}</span>{label}
      </button>)}</div>
    <div role="status">{pick !== undefined && <><strong>{pick === answer ? '判断正确。' : '再核对一下。'}</strong>{choices[pick][1]}</>}</div>
  </fieldset>;
}

export function WireLesson({ opening, lab, checks, extras, value, setValue }: WithReading) {
  return <>
    <LessonHead id="1.6" question="馈线和天线上都有振荡电流，为什么沿线的辐射很弱，到了天线却能把能量送远？"
      goal="你能从两臂的电流方向判断远场怎样叠加，并为跨度受限的支架选择一个张角。">
      <p>看图中馈线接入的位置。天线的两臂从这里向两边张开。现在要换个窄支架，导线不许剪短，只能把两臂往中间收。省下了空间，辐射功率会少多少？</p>
      <WireExamples/>
    </LessonHead>
    <p>取一根长 15 cm 的细导线，在中点断开，接上交流信号源。接入处叫作<strong>馈点</strong>。波长取 30 cm，频率约 1 GHz。两臂各长四分之一波长，拉直时就是一副<strong>半波对称振子</strong>。</p>
    <p>把直振子竖起来，让两臂在纸面内转动。保持馈点电流峰值为 1 A。<strong>张角从 180° 减到 90°，总辐射功率也会减半吗？</strong>点“拉直”，选一个估计值，图中的振子会随即折成直角。</p>
    {opening}

    <h3>1.6.1　一个方向的强度为什么恰好减半？</h3>
    <p>想象一支探针正对纸面，远远地看着馈点。这个垂直于两臂所在平面的方向叫作<strong>法向</strong>，图中标为 y。两臂上离馈点同样远的两小段，到探针的路程相同。它们的波同时到达，方向却未必相同。</p>
    <p>看同一瞬间的电流箭头。电流沿下臂流向馈点，再从馈点流入上臂。拉直时，两支箭头都朝上。折成直角后，水平分量相反，竖直分量仍然同向。要算探针的读数，先把两路电场按方向和相位相加。</p>
    <Formula display tex="\mathbf E=\mathbf E_1+\mathbf E_2" />
    <Projection angle={value} set={setValue}/>
    <p>设张角为 <Formula tex="\gamma"/>。每支箭头的竖直投影占原长的 <Formula tex="\sin(\gamma/2)"/>。假设电流沿两臂按相同的正弦规律分布，折弯时分布保持不变。沿法向观察，每一对小段都留下同样比例的场幅。把这支探针测到的电场记作 <Formula tex="E_\perp"/>。</p>
    <Formula display tex="\frac{|E_\perp(\gamma)|}{|E_\perp(180^\circ)|}=\sin\frac{\gamma}{2}" eqNum="1.6-1" />
    <p>直角时，场幅还剩 <Formula tex="\sin45^\circ\approx 0.707"/>。回想 1.5 节，远区同一距离上，辐射强度与场幅的平方成正比。平方后，法向强度恰好剩下 <strong>50.0%</strong>。</p>
    <p>再点“并拢”。两支箭头完全反向，竖直投影也消失了。图中两臂重合，所有方向上的场都相消。实际平衡双线有很小的间距，如果两线电流等大反向、间距远小于波长，两路波的路程几乎相同，远场就很弱。馈线周围的场仍能沿线向负载输送能量。</p>

    <h3>1.6.2　另外 4.8 个百分点从哪里来？</h3>
    <p>回到开头，交替点“拉直”和“直角”，转动曲面找一找 z 轴。拉直时，沿着导线看，场幅为零。折成直角后，曲面在这个方向也鼓了出来。换个观察方向，两段电流的投影和到探针的路程差都可能改变。怎样把每个方向都算进去？</p>
    <p>用一个大球面包住振子。球面上一小块从球心看去张开的角度范围叫作<strong>立体角</strong>，记作 <Formula tex="\Delta\Omega"/>。辐射强度 <Formula tex="U"/> 表示每单位立体角内的平均辐射功率。每一小块贡献约 <Formula tex="U\,\Delta\Omega"/>，加遍整球就得到</p>
    <Formula display tex="P_{\mathrm{rad}}=\int_{4\pi} U(\theta,\varphi)\,\mathrm{d}\Omega" eqNum="1.6-2" />
    <p>两个角度指定方向，<Formula tex="4\pi"/> 代表整个球面。按这个模型积分，折成直角后，<strong>总辐射功率还剩 54.8%</strong>。如果只用法向的读数来估算，就少算了 4.8 个百分点。</p>
    <p>也可以从馈点计量这份功率。设想让同一电流流过一个电阻，使它消耗的平均功率等于总辐射功率。这个等效电阻叫作<strong>辐射电阻</strong>。导线发热要另计损耗电阻。用正弦电流峰值 <Formula tex="I_{\mathrm{in}}"/> 写出平均功率，便有</p>
    <Formula display tex="P_{\mathrm{rad}}=\tfrac12 |I_{\mathrm{in}}|^2R_{\mathrm{rad}}" />
    <Further label="用两组电阻读数核对 54.8%">
      <p>馈点电流峰值固定为 1 A。拉直时，73.08 Ω 对应 36.54 W。折成直角，40.03 Ω 对应约 20.02 W。同一个电流因子在相除时消去。</p>
      <Formula display tex="\frac{P_{90^\circ}}{P_{180^\circ}}=\frac{R_{90^\circ}}{R_{180^\circ}}\approx\frac{40.03}{73.08}\approx 0.548"/>
      <p>如果换成同一台定压源直接驱动，折弯也会改变端口电流。这时还需要测量输入阻抗。</p>
    </Further>

    <h3>1.6.3　给 12 cm 的支架选一个张角</h3>
    <p>在 S2 点“复位到拉直”，记下总辐射功率，再点“90°”。每次改变张角，切面图都会把当前切面上的最大场幅画到外圈。要比较功率，得看以瓦为单位的读数。</p>
    <p>现在只调张角。支架按整度调节，两臂末端的跨度最多 <strong>12 cm</strong>。每臂长 7.5 cm，把两臂在竖直方向的投影长度相加，跨度就是 <Formula tex="15\sin(\gamma/2)\,\mathrm{cm}"/>。</p>
    <p>准备接入 50 Ω 馈线，先筛出辐射电阻在 48 至 52 Ω 之间的方案。在装得下的方案里，哪个角度能让总辐射功率最大？</p>
    {lab}
    <p><strong>106° 和 107° 都通过了电阻初筛。</strong>前者为 49.78 Ω，跨度 11.98 cm。再张开一度，电阻升至 50.36 Ω，跨度却达到 12.06 cm。按模型选 106°，总辐射功率约 24.89 W，比拉直时少了约 11.65 W。</p>
    <p>这个方案只余约 0.2 mm 的安装空间。若装配还要留 1.5 mm，先试 105°，再收拢一度。两次都能装下，哪一次还留得出余量？实际接线前还要测输入电抗和损耗电阻。第 3 章会说明怎样判断匹配。</p>
    <WireQuestion prompt="保持每臂长 0.25λ、馈点电流峰值 1 A，把张角改为 60°。哪个量恰好剩下拉直时的 25%？"
      choices={[
        ['法向强度', '半张角为 30°，法向场幅减半，强度剩四分之一。回到 S2 点“60°”，比较法向强度与总功率。'],
        ['总辐射功率', '你把法向探针当成了整个球面。点 S2 的“60°”，用 10.49 W 除以拉直时的 36.54 W，总功率还剩约 28.7%。'],
        ['两者都是', '只有沿法向看，各对小段才都按这个投影比例相加。点 S2 的“60°”，核对法向的 25.0% 和整球的 28.7%。'],
      ]} answer={0}/>
    <WireQuestion prompt="在 S2 点“0°”，两根平行线仍有间距。保持电流和频率不变，把间距从 0.01λ 缩到 0.005λ，沿 z 轴的残余场幅约变为原来的多少？"
      choices={[
        ['四分之一', '你算的是该方向的辐射强度。S2 给出的残余场幅比由 0.0628 降到约 0.0314，强度还要平方。'],
        ['一半', '沿间距方向看，路程差减半。间距远小于波长时，剩下的场幅也近似减半。回到 S2 比较两次读数。'],
        ['零', '开头的两臂在模型里完全重合。这里还隔着 0.005λ，沿 z 轴的两路波仍有少许路程差。'],
      ]} answer={1}/>
    {checks}
    {extras}
    <Bridge id="1.6" takeaway="要估计远处某一点的场，先看电流方向和两路波的路程差。要估计整副天线的总功率，还得把各个方向都算进去。"
      next="刚才用一根 15 cm 的导线做出了半波振子。导线不动，只把频率变成原来的一半，它还算半波振子吗？" />
  </>;
}
