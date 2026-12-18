import { ChapterQuestionMap } from '../../publication/ChapterQuestionMap.tsx';
import { useState, type ReactNode } from 'react';
import { wireSections } from '../../data/ch04Outline.ts';
import { Formula } from '../../components/Formula.tsx';
import { scrollToChapterTarget as jumpTo } from '../scrollToChapterTarget.ts';

export function Title({ index }: { index: number }) {
  const [num, title] = wireSections[index];
  return <h2 className="r2-title"><span>{num}</span>{title}</h2>;
}

export function More({ title, children }: { title: string; children: ReactNode }) {
  return <details className="w4-fold"><summary>{title}</summary>{children}</details>;
}

export function Question({ ask, options, answer, explain }: {
  ask: string; options: string[]; answer: number; explain: string[];
}) {
  const [choice, choose] = useState<number>();
  return <fieldset className="w4-question" data-no-math="true">
    <legend>{ask}</legend>
    <div>{options.map((item, index) =>
      <button type="button" key={item} aria-pressed={choice === index}
        onClick={() => choose(index)}>{item}</button>)}</div>
    <output aria-live="polite">{choice !== undefined &&
      <><b>{choice === answer ? '判断正确。' : '再想一步。'}</b>{explain[choice]}</>}</output>
  </fieldset>;
}

export function Opening() {
  return <>
    <article className="r2-reading">
      <Title index={0} />
      <p>还记得第三章路口的那辆车吗？电台原来在正前方，现在到了车窗一侧。切换上图的两种车头朝向，目光停在竖杆上。随车一起转了 90° 的是车头，竖杆仍然竖直。假设来波为竖直极化，一根绕自身轴线对称的竖杆，对水平面内各个方位有相同的响应。</p>
      <p>现实的车顶有边缘，杆也可能偏离车身中心。图中的圆环标出我们希望达到的水平面方向图。<strong>实际装车后能否接近这个圆，还得测量。</strong></p>
      <p>第三章算链路余量时，天线增益是已知数。现在轮到你选杆了。它能把多少功率送进馈线，车转弯时信号会不会忽强忽弱，都要从实际结构上量出来。先从电台频率 100 MHz 算起。</p>
      <Formula display tex="\lambda=\frac{c}{f}\approx\frac{3\times10^8}{100\times10^6}\,\mathrm{m}=3\,\mathrm{m}" />
      <p>波长告诉我们一个周期内电波在空间中走了多远。它还没有告诉我们，金属杆该截多长。上图的杆可以伸缩，先为自己选一个长度，想一想你会用什么读数说服同伴。</p>
      <div className="r2-key">
        <strong>读完这一章，你会给这辆车选多长的杆？</strong>
        <p>为 100 MHz 电台估算竖杆的起始长度，说明车身怎样参与工作，并提出两项装车后要做的测量。最后换一个电台，看原来的选择还能不能用。</p>
      </div>
      <p>先研究一根直导线，再把车身和馈线接回来。接着换几个任务，看看工程师怎样让导线定向辐射、改变极化或覆盖多个频段。每次遇到新结构，都先找电流，再判断它在目标方向产生的场。</p>
    </article>
    <ChapterQuestionMap chapter={4} />
  </>;
}

const decisions = [
  [1, '杆越长，车边的信号越强？', '固定总辐射功率，读水平方向的功率密度。'],
  [2, '车身究竟做了什么？', '追踪回流路径，用镜像预测导电平面上方的场。'],
  [3, '馈线也在辐射？', '分清端口阻抗与共模电流，分别处理。'],
  [4, '只有一根杆接了电源？', '检查其他杆的感应电流和前后场的相位。'],
  [5, '改变绕向能改变极化吗？', '先确认工作模式，再对照旋向和轴比。'],
  [6, '换台后哪一段在起作用？', '找与当前波长相称的活动区。'],
  [7, '缩小后驻波合格就够了？', '同时看效率、带宽和整个辐射结构的尺寸。'],
] as const;

export function ReviewLinks() {
  return <nav className="w4-links" aria-label="按问题返回正文">
    {decisions.map(([i, q, method]) => <button type="button" key={i} onClick={() => jumpTo(wireSections[i][3])}>
      <span>{wireSections[i][0]}</span><b>{q}</b><span>{method}</span>
    </button>)}
  </nav>;
}

