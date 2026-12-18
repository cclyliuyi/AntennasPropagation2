import { ChapterQuestionMap } from '../../publication/ChapterQuestionMap.tsx';
import { useState, type ReactNode } from 'react';
import { metricsSections } from '../../data/ch03Outline.ts';
import { scrollToChapterTarget as jumpTo } from '../scrollToChapterTarget.ts';

export function Title({ index }: { index: number }) {
  const [num, title] = metricsSections[index];
  return <h2 className="r2-title"><span>{num}</span>{title}</h2>;
}

export function More({ title, children }: { title: string; children: ReactNode }) {
  return <details className="m3-more"><summary>{title}</summary>{children}</details>;
}

export function MetricChoice({ ask, options, answer }: {
  ask: string;
  options: readonly [string, string][];
  answer: number;
}) {
  const [pick, setPick] = useState<number>();
  return <div className="r2-guess" data-no-math="true">
    <p>{ask}</p>
    <div role="group" aria-label={ask}>
      {options.map(([option], i) => <button type="button" className="ibtn sm" key={option}
        aria-pressed={pick === i} onClick={() => setPick(i)}>{option}</button>)}
    </div>
    <output>{pick !== undefined && <>{pick === answer && <strong>判断正确。</strong>}{options[pick][1]}</>}</output>
  </div>;
}

export function Opening() {
  return <>
    <article className="r2-reading">
      <Title index={0}/>
      <p>在上图里找一个偏离波束中心的方向。假设书桌就在中心，沙发在你选的方向。只把波束收窄，哪一处的手机会先失去信号？</p>
      <p>卫星地面站可以用窄波束一直跟踪卫星。车顶的竖直拉杆却要在车子转弯时，仍能收到同一个电台。把一副天线的峰值做得很高，并不能保证它适合这三种场合。</p>
      <p>评价一副天线，得先说清楚要把能量送到哪里。第二章给了我们任意一点的场，可是只报出一个场强，别人既不知道你离天线多远，也不知道你给了它多大的电流。怎样把这些测试条件与天线本身的性能分开？</p>
      <div className="r2-key">
        <strong>保留第二章的电流元，换掉三米外的探针</strong>
        <p>波长 1 m，竖直电流元长 2 cm，均匀电流峰值 1 A。正侧面三米处，平均能流密度约为 2.093 mW/m²，是球面平均值的 1.5 倍。把同样的短振子接到收音机上，能给负载送去多少毫瓦？</p>
        <p>先在自由空间中估算，忽略两副天线之间的反复散射。最后把接收功率降到一半。到那时，你要能提出一项测量，区分几种不同的原因。</p>
      </div>
    </article>
    <ChapterQuestionMap chapter={3} />
  </>;
}

const links = [
  [1, '场强随电流和距离变', '归一化方向图', '同一副天线往哪里辐射得最强？'],
  [1, '峰值方向只有一条射线', '波束宽度、副瓣与前后比', '主瓣覆盖多宽，其他方向还剩多少？'],
  [2, '两幅图的主瓣一样宽', '波束立体角与方向性系数 D', '同样辐射 1 W，谁在目标方向更强？'],
  [2, 'D 看不出内部发热', '辐射效率与增益 G', '同样接受 1 W，谁在目标方向更强？'],
  [3, 'G 没算端口反射', '阻抗、反射系数与实现增益', '同样入射 1 W，最终能得到多强的辐射？'],
  [3, '中心频点匹配不保证整个频带匹配', '驻波比与阻抗带宽', '在哪些频率上，反射低于约定上限？'],
  [4, '方向和强度相同，杆上电压仍会变', '极化与失配因子 PLF', '电场有多大比例能与接收天线耦合？'],
  [5, '极化因子只给出比例', '有效长度与有效面积', '每伏每米产生多少电压，每瓦每平方米能取出多少瓦？'],
  [6, '接收端未必有场强计', '弗里斯传输方程', '能否从电台功率、两端增益和距离直接求接收功率？'],
  [7, '相同的接收功率，清晰度不同', '噪声温度、信噪比与余量', '还能承受多少额外损耗？'],
] as const;

export function ParameterReview() {
  return <article className="r2-reading">
    <h3>回到空地上的收音机</h3>
    <p>拉杆从竖直转到水平时，若一直与传播方向垂直，理想短振子的来波方向增益保持不变。水平极化来波沿杆的投影却从零变成最大，接收功率随之恢复。若在金属墙旁移动收音机，即使拉杆没转，直达波和反射波的叠加也可能改变。第九章再来检验这个解释。</p>
    <MetricChoice ask="刚才一次只藏了一个故障。现在只把拉杆重新对准，读数从 0.0625 mW 增到 0.125 mW，仍不到基准的 0.250 mW。能确定什么？"
      answer={1} options={[
        ['只差极化对准', '对准后仍少一半。用恢复后的功率除以基准值，再检查端口、距离和指向。'],
        ['还有一项或多项损失', '消掉极化损失才恢复 3 dB。保持对准，查反射、距离和姿态，每次只改一个条件。'],
        ['距离一定加倍了', '在 3.6 只把距离加倍，读数会降到四分之一。这里只能确认还有约 3 dB 的差额。'],
      ]}/>
    <h3>遇到这个问题，你会查哪个参数？</h3>
    <div className="m3-index" data-no-math="true">
      {links.map(([index, limit, parameter, question]) =>
        <button type="button" key={parameter} onClick={() => jumpTo(metricsSections[index][5])}>
          <span>{limit}</span><strong>{parameter}</strong><span>{question}</span><em>{metricsSections[index][0]} ↗</em>
        </button>)}
    </div>
    <div className="r2-key">
      <strong>把任务交给第四章</strong>
      <p>车在路口转了 90°，远方电台相对于车头的方位也变了。如果电台发射竖直极化波，车顶竖直金属杆在水平面内近似全向，就很有吸引力。可是把杆做长，电流还沿杆均匀分布吗？方向图和输入阻抗会一起怎样变化？</p>
    </div>
  </article>;
}

