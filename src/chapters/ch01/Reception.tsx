import { useState } from 'react';
import { Formula } from '../../components/Formula.tsx';
import { Bridge, Example, LessonHead, Prediction, type LessonSlots } from './Reading.tsx';
import { SignalPath } from './Introduction.tsx';

export function signalAtAngle(angle:number) {
  const voltage = angle===90 ? 0 : Math.cos(angle*Math.PI/180);
  const microwatts = 4 * voltage**2;
  // cos(120°) is slightly above −0.5 in binary floating point.
  return { voltage, microwatts, meets: microwatts >= 1 - 1e-12 };
}

export function ReceivingProbe() {
  const [angle, turn] = useState(0);
  const { voltage:v, microwatts, meets } = signalAtAngle(angle);
  const mag = Math.abs(v);
  const power = 100 * v * v;
  return <figure className="ch1-receiver">
    <figcaption>只转动接收天线，发射端保持不变</figcaption>
    <div>
      <svg viewBox="0 0 300 255" role="img" aria-label={'迎着来波看，接收振子与竖直电场相差 ' + angle + '°'}>
        <circle cx="150" cy="128" r="100" fill="none" stroke="currentColor" strokeOpacity=".22"/>
        {Array.from({length:36}, (_,i) => <path key={i} d={i % 3 === 0 ? 'M150 28v9' : 'M150 28v4'} transform={'rotate('+10*i+' 150 128)'} stroke="currentColor" opacity=".5"/>)}
        <path d="M150 28v200M50 128h200" stroke="currentColor" strokeDasharray="3 5" opacity=".32"/>
        <g fill="var(--c-copper)">
          <path d="M26 200V56" stroke="currentColor" strokeWidth="2" />
          <path d="M26 48l-6 13h12Z" />
          <text x="26" y="37" textAnchor="middle" fontSize="14">电场</text>
          <path d="M150 58L150 128" stroke="var(--c-copper)" strokeOpacity=".45" strokeWidth="4"/>
          <path d="M150 48l-6 12h12Z"/>
        </g>
        <g transform={'rotate('+angle+' 150 128)'} stroke="currentColor" strokeLinecap="round">
          <path d="M150 47v74m0 14v74" strokeWidth="8" />
          <circle cx="150" cy="128" r="4" fill="var(--c-sheet)" strokeWidth="1.5" />
          <path d="M150 48h13" strokeWidth="2" />
          <text x="169" y="53" fontSize="15" stroke="none" fill="currentColor">+</text>
        </g>
        <path d={'M150 ' + (128-81*v) + 'H' + (150+81*Math.sin(angle*Math.PI/180))} fill="none" stroke="var(--c-copper)" strokeDasharray="3 4"/>
        <path d={'M150 128V' + (128-81*v)} fill="none" stroke="var(--c-copper)" strokeWidth="4" strokeLinecap="round"/>
        <text x="150" y="19" fontSize="13" fill="currentColor" textAnchor="middle">0°</text>
        <text x="258" y="133" fontSize="13" fill="currentColor">90°</text>
        <text x="150" y="246" fontSize="13" fill="currentColor" textAnchor="middle">180°</text>
      </svg>
      <div>
        <label>振子与电场的夹角　<strong>{angle}°</strong>
          <input type="range" min={0} max={180} step={1} value={angle} aria-label="接收振子与电场的夹角" onChange={e=>turn(e.currentTarget.valueAsNumber)}/>
        </label>
        <div className="ch1-angles">{[0,45,60,61,90,120,180].map(x => <button key={x} type="button" aria-pressed={angle===x} onClick={()=>turn(x)}>{x}°</button>)}</div>
        <output>
          <span>感应电压幅度 <b>{(100*mag).toFixed(1)}%</b></span>
          <meter aria-label="相对电压幅度" min={0} max={1} value={mag}/>
          <span>负载接收功率 <b>{power.toFixed(1)}%</b></span>
          <meter aria-label="相对接收功率" min={0} max={100} value={power}/>
          <div className="ch1-load" role="status">
            <strong>{microwatts.toFixed(2)} μW</strong>　{meets ? '达到 1 μW 门槛' : '低于 1 μW 门槛'}
            <br/>平行时为 4 μW。{angle===60 || angle===120 ? '刚好达到门槛。向 90° 靠近一度，功率还够吗？' :
              angle===61 ? '只多转了 1°，电压幅度已经不到一半。' : '保持来波不变，试试相邻的 60° 和 61°。'}
          </div>
          <small>{angle === 90 ? '两臂沿电场方向的投影为零。空间中的波依然存在。' :
            angle > 90 ? '标有正号的一端转到了下方。相对初始接线，感应电压反相，功率仍取决于幅度的平方。' :
            '橙色线段表示上臂在电场方向上的投影。两项读数都以平行时为 100%。'}</small>
        </output>
      </div>
    </div>
  </figure>;
}

export function ReceptionLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.8" question="发射机一直开着，只把接收天线转过一个角度，声音怎么就消失了？"
      goal="从入射电场的方向判断接收天线两端的感应电压，区分空间中的电场和负载得到的功率。">
      <p>一台收音机在两处都没了声音。把竖直的拉杆放平，空地上立刻能听清，墙边却依然安静。先留在空地上。发射台没有变化，为什么只转一下拉杆，接收功率就变了？</p>
    </LessonHead>
    <Prediction defer prompt="先换成方向已知的竖直电场做标定。接收振子从竖直转到水平，端口电压幅度会怎样变化？"
      options={['逐渐增大','逐渐减小','保持不变']} answer={1} explanation="把角度从 0° 调到 90°，对照橙色投影和电压读数。"/>
    {opening}
    <h3>接收天线把哪一部分场变成电压？</h3>
    <p>用一副很短的直线振子做接收天线。把它放在自由空间远区，来波沿着垂直于屏幕的方向到达。电场在固定的直线上往复变化，这叫作<strong>线极化</strong>。当电场沿着振子时，金属中的自由电子受到沿导线方向的电场力，两臂上的电荷重新分布，开路端口便出现交变电压。</p>
    <p>架好一副接收振子。平行时负载得到 4 μW，接收机至少需要 1 μW。把它从竖直位置慢慢转向水平，找出还能接收的最大偏角。</p>
    {lab}
    <p>设振子与电场的夹角为 <Formula tex="\alpha" />。沿导线方向的场分量为 <Formula tex="E\cos\alpha" />。其他条件相同时，感应电压随这个分量改变。接上相同的匹配负载，功率与电压幅度的平方成正比。</p>
    <Formula display tex="\frac{|V|}{|V_0|}=|\cos\alpha|,\qquad\frac{P}{P_0}=\cos^2\alpha" />
    <Example title="支架再偏一度，声音还能保持吗？">
      <p>60° 时电压幅度降到一半，功率只剩 1 μW。61° 时约为 0.94 μW，已低于门槛。装支架要给风吹摆动留些空间。继续转过 90°，到 120° 时电压反相，功率又回到 1 μW。</p>
    </Example>
    <p>回到空地上的收音机。若当地来波的电场是水平的，竖直拉杆正好与它垂直。现在能解释这一次的零读数了。墙边那一次却有些不同，反射回来的波可能恰好抵消了此处的电场。第 3 章会量化极化的影响，第 9 章再追踪反射波的路程。</p>
    <Prediction prompt="把一副接收振子从平行转到 45°，功率还剩多少？"
      options={['约 71%', '50%', '25%']} answer={1} explanation={['约 71% 是电压幅度。点 45°，比较两个进度条，再把电压比平方。','cos 45° 约为 0.707，平方后功率剩一半。原来 4 μW 的负载此时能得到 2 μW。','切回 60° 才得到 25%。45° 更接近平行，沿天线的电场分量会更大。']} />
    {checks}{extras}
    <Bridge id="1.8" takeaway="接收端把沿天线方向的电场转为感应电压。接收机读不到信号时，先检查天线方向和当地的电场。"
      next="从按下发送键到基站收到信号，中间经历了哪些变化？如果测量结果突然为零，你会从哪一步查起？"/>
  </>;
}

export function ReviewLesson({ opening, lab, checks, extras }: LessonSlots) {
  return <>
    <LessonHead id="1.9" question="一条语音从手机到基站，离开手机的那一刻发生了什么？"
      goal="画出无线传输过程，区分没有向这个方向辐射、波在当地相消、接收天线方向不合适这三种情况。">
      <p>先试着合上笔记，向同学解释一件事。手机天线里的电子只在很小范围内往复运动，基站里的接收电路怎么会得到一段带着你声音信息的信号？</p>
    </LessonHead>
    <SignalPath />
    <p>手机把语音信息调制到高频信号上，馈线把能量送到天线。金属中电子的平均漂移速度随时间改变。各处电流产生的场在空间叠加，一部分能量随辐射场传向远方。基站天线在来波中感应出电压，接收机从中恢复信息。</p>
    <p>这条路上，每一处都可以测量。在馈线上测电流，在两处相距 3 m 的探针上比较同一脉冲的到达时刻，在接收端测电压。如果两支探针沿波的传播方向排列，怎样将两段记录对齐？在自由空间里，较远的探针要晚约 10 ns 才能收到同一个脉冲。</p>
    <h3>同样读零，怎样找出原因？</h3>
    <p>先排除接收方向的影响。这次用两支方向已经调好的电场探针。甲在短振子的轴线上，乙在金属反射板前。两支探针都读零。现在只能先做一次排查。哪一个动作能让你认出驻波造成的零点？</p>
    <Prediction defer prompt="只撤去乙旁边的反射板，哪一支探针会重新读到电场？"
      options={['只有甲','只有乙','两支都会']} answer={1} explanation="先撤去反射板，再回到初始状态。每次只改变一个条件。" />
    {opening}
    <p>回到初始状态。把甲沿等距离圆弧移向侧面，把乙沿平行于板面的方向移动。哪一支先恢复？</p>
    <p><strong>甲要换个观察方向。</strong>短振子沿轴线的远区辐射场为零，移到侧面才有读数。沿轴线即使换一支更灵敏的探针，也无法改变波源的辐射方向。</p>
    <p><strong>乙要改变反射条件。</strong>在理想金属板前半个波长处，垂直入射的电场与反射电场等幅反向。沿板面移动仍在波节上，撤去反射板后读数恢复。这和空地上的收音机只需转动拉杆就能恢复的情形不同。</p>
    <Prediction prompt="接收机在原地转过 90° 后恢复信号。若当地只有一列线极化平面波，最先应检查什么？"
      options={['发射机停播','接收天线与电场的方向','传播速度改变']} answer={1} explanation={['若发射机停播，转动接收振子也收不到这列波。先确认改变的是哪一端。','来波已经到达。回到 1.8 节，把振子从 90° 转回 0°，核对端口电压。','同一点的介质未变。传播速度影响到达时间，转动振子改变的则是电场的投影。']} />
    {checks}{extras}
    <h3>最后，把一副天线缩成一小段电流</h3>
    <p>再看 1.3 节的那道题。我们给出的条件只有导线的方向、长度 <Formula tex="\ell\ll\lambda" /> 和电流 <Formula tex="I(t)=I_0\cos\omega t" />。现在你知道，远处探针记录的是更早时刻的源产生的场，观察角度也会影响读数。</p>
    <p>把探针放在电流元侧面 3 m 处。若在 120 ns 读表，按每纳秒约走 0.30 m 算，要回查约 110 ns 时的电流。时间找到了，电压表的量程却还选不出来。第二章沿用这个测点，先算出这里的电场和磁场，再判断哪些近似会让读数失真。</p>
    {lab}
  </>;
}
