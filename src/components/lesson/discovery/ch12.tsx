import {
  type Study,
  view,
  axis,
  choose,
  dial,
  at,
  n,
  pct,
  db,
  lin,
  abs,
  acos,
  clip,
  cos,
  log10,
  pi,
  rad,
  sin,
  span,
  sqrt,
  tau,
} from './study.ts';
import {
  arrow,
  bar,
  box,
  curve,
  dash,
  deep,
  dialFace,
  dot,
  gold,
  grey,
  grid,
  left,
  line,
  many,
  mint,
  pale,
  phasorChain,
  right,
  ring,
  rose,
  ruler,
  tap,
  track,
  txt,
  wave,
} from './drawing.tsx';
import { C0 } from '../../../kernel/constants.ts';

import { createRng } from '../../../kernel/core/prng.ts';

const rng = createRng(4719);
const paths = span(16).map(() => ({ offset: tau * rng.next(), direction: cos(tau * rng.next()) }));
const phases = (w: number) => paths.map(p => p.offset + tau * w * p.direction);
function fading(w: number) {
  let re = 0,
    im = 0;
  for (const p of paths) {
    const a = p.offset + tau * w * p.direction;
    re += cos(a);
    im += sin(a);
  }
  return (re * re + im * im) / paths.length;
}
const dec = (v: number) => db(Math.max(1e-12, v));
const shadow = span(101).reduce<number[]>((s, i) => {
  s.push(i ? 0.92 * s[i - 1] + 2 * sqrt(1 - 0.92 ** 2) * rng.randn() : 0);
  return s;
}, []);
const residual = (r: number) => {
  const q = log10(r) * 100,
    i = Math.min(99, Math.floor(q));
  return shadow[i] + (shadow[i + 1] - shadow[i]) * (q - i);
};
const samples = span(256).map(i => fading(i / 10));
const sampleMean = samples.reduce((s, v) => s + v, 0) / samples.length;
const sequence = samples.map(v => dec(v / sampleMean));
const spectrum = (f: number, delay: number) => cos(pi * f * delay) ** 2;
const drift = (v: number) => at('12.4', v);
// Use the actual deepest sampled minimum in the first 25 cm of this trace.
// Search once, so both clocks and the spatial view always mark the same place.
const walkPower = (distance: number) => dec(fading((distance * 3.5e9) / C0));
const markedDistance = span(2501).reduce(
  (best, i) => {
    const distance = i / 10000;
    const power = walkPower(distance);
    return power < best.power ? { distance, power } : best;
  },
  { distance: 0, power: walkPower(0) },
).distance;
const arrivalMs = (kmh: number) => (markedDistance * 3600) / kmh;
const rate = (bw: number) => bw * at('12.5', lin(at('12.7', bw)));
// The three cases have the same initial power. Each first action changes
// only one known factor, keeping the others fixed for an interpretable trial.
const diagnostics = (caseNo: number, action: number) => {
  const off = acos(0.05),
    restores = action === caseNo + 1;
  const theta = caseNo === 0 && !restores ? off : 0;
  const beta = caseNo === 1 && !restores ? off : 0;
  const echo = caseNo === 2 && !restores ? -0.95 : 0;
  return { theta, beta, echo, power: (cos(theta) * cos(beta) * (1 + echo)) ** 2 };
};
// Each drawing shows one factor, not the whole link. Before a test all
// three hypotheses are shown, independently of the hidden case.
function causeSketch(i: number, centre: number, state: ReturnType<typeof diagnostics>) {
  const y = 211;
  if (i === 0) {
    // Magnitude pattern |cos θ| relative to the direction of peak response.
    const x = centre - 26,
      a = state.theta;
    return (
      <>
        {ring(x + 29, y + 12, 29, mint, 2, mint + '15')}
        {dash(x - 5, y + 12, x + 68, y + 12, grey)}
        {arrow(x, y + 12, x + 58 * cos(a), y + 12 - 58 * sin(a), gold, 2.8)}
        {dot(x + 58 * cos(a) ** 2, y + 12 - 58 * cos(a) * sin(a), pale, 4)}
      </>
    );
  }
  if (i === 1) {
    const a = state.beta,
      dx = 45 * sin(a),
      dy = 45 * cos(a);
    return (
      <>
        {ring(centre, y, 41, grid)}
        {line(centre - dx, y + dy, centre + dx, y - dy, gold, 5)}
        {arrow(centre, y + 30, centre, y - 41, mint, 3)}
        {dot(centre, y, pale, 4)}
      </>
    );
  }
  return (
    <>
      {arrow(centre - 48, y - 24, centre + 48, y - 24, mint, 3)}
      {dash(centre + 48, y - 24, centre + 48, y + 2, grey)}
      {state.echo !== 0 && arrow(centre + 48, y + 2, centre + 48 + 96 * state.echo, y + 2, gold, 3)}
      {arrow(centre - 48, y + 30, centre + 48 + 96 * state.echo, y + 30, pale, 3)}
      {dot(centre - 48, y + 30, pale, 2)}
    </>
  );
}
const diagnosisNames = ['方向图', '极化', '反射'];
const factor = (i: number, s: ReturnType<typeof diagnostics>) =>
  ['方向因子', '极化投影', '合成场幅'][i] + ' ' + n([cos(s.theta), cos(s.beta), 1 + s.echo][i]);

export const ch12: Study[] = [
  {
    id: '12.1',
    lead: '让两条路径在参考点有相同损耗。距离每翻一倍，两条线之间的差距会扩大多少？',
    axes: [axis('12.1', [1, 2, 4, 8, 10], 1), choose('环境', ['只看均值', '叠加阴影样本'])],
    picture: ({ x, y, set }) => {
      const p = 54 + 398 * log10(x),
        h = (v: number) => 245 - 5.7 * v;
      return (
        <>
          {left(24, 30, '相对参考点多损耗 / dB')}
          {right(471, 30, '距离 ' + n(x) + ' 倍', gold)}
          {many(4, i => (
            <>
              {right(43, h(10 * i) + 5, n(10 * i), grey, 15)}
              {line(54, h(10 * i), 452, h(10 * i))}
            </>
          ))}
          {line(54, 245, 452, h(20), pale, 2)}
          {line(54, 245, 452, h(30), mint, 3)}
          {y === 1 && curve(u => [54 + 398 * u, h(30 * u + residual(10 ** u))], gold, 2, 200)}
          {dash(p, 54, p, 245, grey)}
          {dot(p, h(20 * log10(x)), pale, 4)}
          {dot(p, h(at('12.1', x)), mint, 5)}
          {y === 1 && dot(p, h(at('12.1', x) + residual(x)), gold, 5)}
          {[1, 2, 4, 8, 10].map(v => (
            <g key={v}>{txt(54 + 398 * log10(v), 268, n(v), grey, 15)}</g>
          ))}
          {txt(250, 298, '基准线　自由空间　　　青线　指数 3', grey, 15)}
          {track(54, 45, 398, 213, u => set(0, 10 ** u))}
        </>
      );
    },
    readings: (x, y) => [
      ['自由空间', n(20 * log10(x)) + ' dB'],
      ['指数 3 的均值', n(at('12.1', x)) + ' dB'],
      ['所加残差', n(y * residual(x)) + ' dB'],
      ['当前样本', n(at('12.1', x) + y * residual(x)) + ' dB'],
    ],
    notice: (_, y) =>
      y
        ? ['橙线在均值两侧来回摆动。', '观察相邻两点的斜率，再与整条青线比较。']
        : ['对数轴上，1 到 2 与 4 到 8 同样长。', '依次读出 1、2、4、8 倍距离处的损耗，分别做相邻两次的差。'],
    caption:
      '基准线取指数 2，青线取指数 3，横坐标为距离倍率的对数。橙线为固定种子的相关高斯残差示例，从参考点零偏差起步，沿对数轴插值。',
    why: [
      '为什么每次翻倍都多丢同样的分贝数？',
      '先把功率按距离的负幂次写出，再以参考点作比。取对数以后，倍率相同的距离变化对应相同的损耗差。',
      '\\Delta L=10n\\log_{10}(d/d_0),\\quad L(2d)-L(d)=10n\\log_{10}2',
      'n 是环境相关的拟合参数。做对数正态阴影模型时，还需用实际残差检查分贝域的分布和空间相关。',
    ],
    test: [
      '指数 3 环境中，从 2 倍距离走到 8 倍，平均多损失多少？',
      '连续两次翻倍，约 18.06 dB。打开阴影样本，比较单次实测差和这条均值预测。',
    ],
    next: ['3.6', '回到没有遮挡的链路，距离平方项从哪里来？'],
  },
  {
    id: '12.2',
    lead: '十六路来波都没关，合成场却会突然变得很小。回放同一段记录，把门限从 −20 dB 抬到 −10 dB，数一数有多少点没过线。',
    axes: [
      axis('12.2', [-30, -20, -10, -3, 0]),
      dial('回看第', '点', [1, 256, 1, 240], [1, 64, 128, [240, '深谷 240']]),
    ],
    primary: 1,
    picture: ({ x, y, set }) => {
      const h = (v: number) => 227 - 3.2 * v,
        m = y - 1;
      return (
        <>
          {left(22, 27, '逐路相加')}
          {right(474, 27, '第 ' + y + ' 点　' + n(sequence[m], 1) + ' dB', gold)}
          {phasorChain(
            phases(m / 10),
            paths.map(() => 1),
            250,
            88,
            397,
            89,
          )}
          {line(32, h(0) - 52, 468, h(0) - 52)}
          {wave(32, h(0) - 52, 436, 3.2, t => sequence[Math.round(t * 255)], mint, false, 255)}
          {dash(32, h(x) - 52, 468, h(x) - 52, gold, 2)}
          {many(256, i => sequence[i] < x && dot(32 + (436 * i) / 255, h(sequence[i]) - 52, rose, 2.6, 'none'))}
          {dot(32 + (436 * m) / 255, h(sequence[m]) - 52, gold, 5)}
          {txt(250, 297, '橙色虚线　' + n(x) + ' dB　　　红点　低于门限', grey, 15)}
          {track(32, 133, 436, 146, t => set(1, 1 + 255 * t))}
        </>
      );
    },
    readings: (x, y) => [
      ['该点功率', n(sequence[y - 1], 2) + ' dB'],
      ['低于门限', sequence.filter(v => v < x).length + ' / 256'],
      ['这段记录的比例', pct(sequence.filter(v => v < x).length / 256, 2)],
      ['瑞利模型概率', n(at('12.2', x), 3) + '%'],
    ],
    notice: (x, y) => [
      sequence[y - 1] < x ? '橙点已经低于门限。' : '当前橙点仍在门限上方。',
      '拖动下图回看相量。改变门限时，同一位置的相量和功率有没有动？',
    ],
    caption:
      '固定种子的 16 条等幅散射路径，沿线每 0.1 波长取一点，共 256 点，以记录的线性平均功率为 0 dB。相量链按图框缩放，概率曲线采用理想瑞利假设。',
    why: [
      '为什么数出来的比例和公式不完全一致？',
      '理想瑞利包络的功率服从指数分布。把分贝门限换成相对平均功率的线性值，再求累积概率。',
      'P_{\\rm out}=1-\\exp[-10^{L/10}]',
      '有限路径、有限样本和相邻样本相关都会使实测比例偏离理论值。这里统计低于门限的点数，连续中断次数另算。',
    ],
    test: [
      '门限向上调，接收天线的增益会跟着下降吗？',
      '原始功率没有变化。变的是合格条件，原来勉强合格的一些样本也会被计入。',
    ],
    next: ['11.6', '两段记录平均值相同，门限以下的比例会一样吗？'],
  },
  {
    id: '12.3',
    lead: '把第二个回波从 0.5 μs 推到 1 μs。两个回波离得更远，频谱上的凹口也会离得更远吗？',
    axes: [
      axis('12.3', [0.1, 0.25, 0.5, 1, 2]),
      dial('虚线参照时延', 'μs', [0.1, 2, 0.01, 0.5], [0.25, 0.5, 1, 2]),
    ],
    picture: ({ x, y, set }) => (
      <>
        {left(24, 29, '两条等功率路径')}
        {right(475, 29, '第二径 ' + n(x) + ' μs', gold)}
        {line(39, 107, 461, 107)}
        {line(49, 107, 49, 54, pale, 4)}
        {dot(49, 54, pale, 5)}
        {dash(49 + 196 * y, 55, 49 + 196 * y, 107, grey)}
        {line(49 + 196 * x, 107, 49 + 196 * x, 54, gold, 3)}
        {dot(49 + 196 * x, 54)}
        {left(36, 131, '0')}
        {right(456, 131, '2 μs', grey, 15)}
        {wave(41, 245, 414, 84, t => spectrum(5 * t, y), grey, true, 560)}
        {wave(41, 245, 414, 84, t => spectrum(5 * t, x), mint, false, 560)}
        {ruler(41, 455, 247, [0, 1, 2, 3, 4, '5 MHz'])}
        {txt(250, 299, '下图　相对频率与归一化功率', grey, 15)}
        {track(49, 42, 392, 92, u => set(0, 2 * u))}
      </>
    ),
    readings: (x, y) => [
      ['当前凹口间隔', n(at('12.3', x), 3) + ' MHz'],
      ['参照间隔', n(at('12.3', y), 3) + ' MHz'],
      ['第一个凹口', n(0.5 / x, 3) + ' MHz'],
    ],
    notice: x =>
      x < 0.3
        ? ['图中已经放不下两个凹口了。', '由相位再次相差整周的条件，仍能预测下一个凹口在哪里。']
        : ['时间上的间隔增大，频率上的间隔反而缩小。', '点选 1 μs，保留 0.5 μs 的虚线，用标尺分别量相邻两谷。'],
    caption: '上图为两条等功率路径的延迟位置，第一径取零。下图在频偏零处同相，两径相干叠加。虚线保留参照实验。',
    why: [
      '为什么一个域里拉开，另一个域里挤在一起？',
      '每改变一点频率，长路径相对于短路径多转的相位与时延差成正比。相对相位再转一整周，就遇到下一个同类凹口。',
      '2\\pi\\Delta f\\,\\Delta\\tau=2\\pi,\\qquad \\Delta f=1/\\Delta\\tau',
      '两路不等幅时，凹口可能没有那么深。凹口间隔也不等于任意信道按某个相关阈值定义的相干带宽。',
    ],
    test: [
      '时延差只有 0.1 μs，在 5 MHz 内看不到一对凹口，是仪器坏了吗？',
      '相邻零点相隔 10 MHz，第一个刚好在 5 MHz。扫频范围还容不下第二个。',
    ],
    next: ['9.1', '从到达时差反推距离，究竟量到哪一段路？'],
  },
  {
    id: '12.4',
    lead: '以 30 和 60 km/h 各走一次，橙点标出同一个深谷。点图切到“按地点”，两个橙点还错开吗？',
    axes: [axis('12.4', [0, 30, 60, 90, 120], 60), view(choose('横坐标', ['按时间', '按地点']))],
    primary: 1,
    picture: ({ x, y, set }) => {
      return (
        <>
          {left(25, 29, '参照 30 km/h', grey)}
          {right(472, 29, '本次 ' + n(x) + ' km/h', mint)}
          {many(2, i => {
            const v = i ? x : 30,
              h = 92 + 114 * i;
            const spanMetres = y ? 0.5 : (0.03 * v) / 3.6;
            const marker =
              v && spanMetres >= markedDistance ? 37 + (425 * markedDistance) / spanMetres : undefined;
            return (
              <>
                {line(37, h, 462, h)}
                {!v && y
                  ? txt(250, h - 16, '静止，未走完这段路', gold)
                  : wave(
                      37,
                      h,
                      425,
                      2.3,
                      t => clip(walkPower(t * spanMetres), -23, 12),
                      i ? mint : grey,
                      false,
                      620,
                    )}
                {marker !== undefined && (
                  <>
                    {dash(marker, h - 37, marker, h + 48, gold)}
                    {dot(marker, h - 2.3 * clip(walkPower(markedDistance), -23, 12), gold, 5)}
                  </>
                )}
              </>
            );
          })}
          {ruler(37, 462, 264, y ? [0, 10, 20, 30, 40, '50 cm'] : [0, 6, 12, 18, 24, '30 ms'])}
          {tap(29, 46, 438, 205, () => set(1, 1 - y))}
        </>
      );
    },
    readings: x => [
      ['最大多普勒', n(drift(x), 2) + ' Hz'],
      ['30 ms 内位移', n(x / 1.2, 2) + ' cm'],
      ['到同一深谷', x ? n(arrivalMs(x), 2) + ' ms' : '静止'],
      ['走完 50 cm', x ? n(1800 / x, 2) + ' ms' : '静止'],
    ],
    notice: (x, y) =>
      !x
        ? ['位置不动，没有运动引起的相位变化。', '选一个非零速度，再按相同地点比较。']
        : !y && arrivalMs(x) > 30
          ? ['这次还没走到橙点的位置。', '下方只显示前 30 ms。按地点对齐后，再读走到这个谷需要的时间。']
          : y
            ? ['按地点对齐，两次起伏重合。', '点图切回时间。同一个深谷到达的时刻与速度有什么关系？']
            : ['上、下记录都从同一点出发。', '点击图，改用地点对齐。若环境保持不动，原来的谷会在同一位置出现。'],
    caption:
      '载频 3.5 GHz，固定同一组散射路径。橙点标出前 25 cm 内最深的采样谷，距起点 ' +
      n(markedDistance * 100, 2) +
      ' cm。纵轴同标尺，下限 −23 dB。时间窗 30 ms，地点窗 50 cm。频移读数为理论上界。',
    why: [
      '一条空间记录怎样变成快慢不同的时间记录？',
      '沿路径每走一个波长，相位最多变化一个整周。把路程换成速度乘时间，再对时间求变化率。',
      'f_D=(v/\\lambda)\\cos\\theta,\\quad f_m=v f_c/c',
      '实际频移由运动方向与入射方向的夹角决定。若散射体也移动，按地点对齐后仍可能不重合。',
    ],
    test: [
      '把速度从 60 提到 120 km/h，橙点会移到原来的一半路程处吗？',
      '按地点看，两个橙点仍对齐。按时间看，到达时间从约 5.73 ms 缩短到 2.87 ms，多普勒上界翻倍。',
    ],
    next: ['10.5', '卫星斜距相同，怎样判断它在靠近还是远离？'],
  },
  {
    id: '12.5',
    lead: '带宽不动，把线性信噪比从 3 提到 15。多花了五倍的信号功率，理想传输上限能涨五倍吗？',
    axes: [axis('12.5', [1, 3, 7, 15, 31]), dial('信道带宽', 'MHz', [10, 200, 10, 100], [20, 50, 100, 200])],
    picture: ({ x, set }) => {
      const h = (v: number) => 247 - 37 * at('12.5', v),
        p = (v: number) => 50 + 13.25 * v;
      return (
        <>
          {left(25, 30, '频谱效率上界　bit/s/Hz')}
          {right(471, 30, n(at('12.5', x), 2), gold)}
          {many(6, i => (
            <>
              {right(39, 252 - 37 * i, i, grey, 14)}
              {line(50, 247 - 37 * i, 461, 247 - 37 * i)}
            </>
          ))}
          {curve(t => [p(31 * t), h(31 * t)], mint, 3)}
          {[3, 15].map(v => (
            <g key={v}>
              {dash(p(v), h(v), p(v), 247, grey)}
              {ring(p(v), h(v), 7, pale, 1.7)}
            </g>
          ))}
          {dot(p(x), h(x))}
          {[0, 3, 7, 15, 23, 31].map(v => (
            <g key={v}>{txt(p(v), 270, v, grey, 15)}</g>
          ))}
          {txt(250, 299, '线性信噪比', grey, 16)}
          {track(50, 47, 411, 201, u => set(0, 31 * u))}
        </>
      );
    },
    readings: (x, y) => [
      ['线性信噪比', n(x)],
      ['频谱效率上界', n(at('12.5', x), 3) + ' bit/s/Hz'],
      ['容量上界', n(y * at('12.5', x), 2) + ' Mbit/s'],
    ],
    notice: x =>
      x === 15
        ? ['两点的高度从 2 变为 4。', '保持带宽，若还想再增加 1 bit/s/Hz，线性信噪比应调到多少？']
        : ['白圈标出两次准备比较的配置。', '依次拨到 3、7、15、31，每增加同样一格高度，横向要多走多少？'],
    caption:
      '理想加性白高斯噪声信道。横轴是线性功率比，未取分贝。调带宽时暂时保持信噪比不变，这隐含信号功率可相应调整。',
    why: [
      '多加同样一份功率，为什么越往后收益越小？',
      '每增加 1 bit/s/Hz，必须让 1 加线性信噪比翻倍。起点越高，下一步需要增加的功率越多。',
      'C/B=\\log_2(1+\\rho),\\qquad \\rho_{\\rm next}=2\\rho+1',
      '这里给出容量上界。实际吞吐还受实现损耗、编码、重传和协议开销等影响。',
    ],
    test: [
      '把带宽翻倍，固定接收总功率，能直接把这张表的容量乘二吗？',
      '噪声功率也会随带宽变。先重算信噪比，再把带宽与新信噪比一起代入。',
    ],
    next: ['12.7', '接收总功率固定时，改带宽会让哪些读数一起变？'],
  },
  {
    id: '12.6',
    lead: '八块反射单元的相位都偏了 60°。如果四块向左偏、四块向右偏，和全部同向偏的结果一样吗？',
    axes: [
      axis('12.6', [0, 30, 60, 90], 60),
      choose('误差分配', ['全部同向', '两半反向']),
      choose('观察对象', ['仅反射场', '加入等幅直达场']),
    ],
    primary: 1,
    picture: ({ x, y, z }) => {
      const a = x * rad,
        re = cos(a),
        im = y ? 0 : sin(a);
      return (
        <>
          {left(25, 30, '八路相位')}
          {right(476, 30, '场的矢量和', grey)}
          {many(8, i =>
            dialFace(
              60 + (i % 2) * 83,
              78 + 55 * Math.floor(i / 2),
              22,
              i >= 4 && y ? -x : x,
              i >= 4 ? gold : mint,
            ),
          )}
          {ring(350, 158, 103, grid)}
          {line(240, 158, 461, 158)}
          {line(350, 49, 350, 265)}
          {z === 1 && arrow(350, 158, 401.5, 158, grey, 3)}
          {arrow(350 + 51.5 * z, 158, 350 + 51.5 * z + 51.5 * re, 158 - 51.5 * im, mint, 3)}
          {arrow(350, 171, 350 + 51.5 * (re + z), 171 - 51.5 * im, gold, 3.5)}
          {dot(350 + 51.5 * (re + z), 171 - 51.5 * im, gold, 5)}
          {txt(249, 294, '橙色合场箭头下移显示', grey, 15)}
        </>
      );
    },
    readings: (x, y, z) => [
      ['反射合场幅度', n(y ? cos(x * rad) : 1, 3)],
      ['反射功率保留', pct(y ? at('12.6', x) / 100 : 1, 2)],
      ['接收总功率保留', pct(((cos(x * rad) + z) ** 2 + (y ? 0 : sin(x * rad) ** 2)) / (1 + z) ** 2, 2)],
    ],
    notice: (_, y, z) =>
      z
        ? ['直达场提供了另一把相位尺。', '即便八路各自偏差相同，反射合场相对于直达场仍会转动。']
        : y
          ? ['上下两组的竖直投影抵消了。', '改为 60°，反射场幅剩一半，功率还剩多少？']
          : ['八路仍然彼此同相。', '保持 60° 改成两半反向，再比较总功率。'],
    caption:
      '同一观察方向，八路反射等幅，理想反射合场幅为 1。可另加单位幅度、理想时同相的直达场。总功率以当前路径组合在零误差时的值为基准。公式练习只看两半反向的反射场。',
    why: [
      '公共相位为什么有时无关，有时却会改变功率？',
      '只看反射场，全部同向偏转等于把整个相量和旋转同一个角。两半反向时，只剩公共轴上的投影。',
      'E_{\\rm same}=e^{j\\delta},\\qquad E_{\\rm split}=\\tfrac12(e^{j\\delta}+e^{-j\\delta})=\\cos\\delta',
      '加入直达场后要先加上它的复幅度再平方。原先的公共相位此时成了两条传播路径之间的相对相位。',
    ],
    test: [
      '全部同偏 90°，再加入等幅直达场，总功率能保持满格吗？',
      '两单位相量垂直，合场功率为 2。同相基准为 4，所以剩下一半。',
    ],
    next: ['5.10', '离散移相器引入的误差更接近哪一种分配？'],
  },
  {
    id: '12.7',
    lead: '接收信号功率固定。把带宽从 20 MHz 收到 10 MHz，信噪比上去了，能传的数据反而可能变少吗？',
    axes: [
      axis('12.7', [5, 10, 20, 40, 100], 20),
      dial('要求的净速率', 'Mbit/s', [10, 200, 5, 60], [20, 60, 100, 150]),
    ],
    picture: ({ x, y, set }) => (
      <>
        {left(23, 28, '同一信号功率')}
        {right(477, 28, '系统温度 500 K', grey)}
        {box(39, 63, 422, 69, deep, grid)}
        {box(250 - 2.08 * x, 66, 4.16 * x, 63, mint + '2e', mint, 0)}
        {many(81, i =>
          line(
            50 + 5 * i,
            126,
            50 + 5 * i,
            119 - 15 * abs(cos(i * 2.7)),
            abs(200 - i * 5) <= 2.08 * x ? mint : grid,
            2,
          ),
        )}
        {line(250, 126, 250, 74, gold, 4)}
        {dot(250, 74, gold, 5)}
        {left(27, 177, '信噪比　' + n(at('12.7', x), 2) + ' dB')}
        {bar(29, 190, 441, at('12.7', x) / 30, mint, at('12.7', 20) / 30)}
        {left(27, 239, '容量上界　' + n(rate(x), 1) + ' Mbit/s')}
        {bar(29, 251, 441, rate(x) / 260, gold, y / 260)}
        {txt(249, 298, '下方基准线　要求的净速率', grey, 15)}
        {track(39, 58, 422, 78, u => set(0, 200 * abs(u - 0.5)))}
      </>
    ),
    readings: (x, y) => [
      ['噪声功率', n(-85 - at('12.7', x)) + ' dBm'],
      ['接收信噪比', n(at('12.7', x)) + ' dB'],
      ['容量上界', n(rate(x), 2) + ' Mbit/s'],
      ['上界减目标', n(rate(x) - y, 2) + ' Mbit/s'],
    ],
    notice: (x, y) =>
      rate(x) < y
        ? ['连理想上界也低于要求。', '把带宽放宽一些，看看哪一根条变短、哪一根变长。']
        : ['理想上界容得下目标。', '再缩窄带宽。上方基准线保留 20 MHz 的信噪比，下面那根标目标速率。'],
    caption:
      '接收总功率 −85 dBm，系统温度 500 K。假定信号可配合带宽重新设计且功率无损保留，等效噪声带宽与可用信道带宽相同。顶部金标表示总功率固定。',
    why: [
      '信噪比变好，为什么还要看剩下的带宽？',
      '缩窄带宽使 kTB 变小。信噪比的收益只以对数进入容量公式，而带宽本身在外面直接相乘。',
      'N=kTB,\\qquad C=B\\log_2\\!\\left(1+\\frac{P_r}{kTB}\\right)',
      '若用窄滤波器直接切掉原信号的一部分，接收信号功率也会下降。即使上界够高，工程设计还需给编码、衰落和实现留余量。',
    ],
    test: [
      '速率要求 60 Mbit/s，在 20 和 10 MHz 中哪一个已可直接排除？',
      '10 MHz 的理想上界约 55.5 Mbit/s，已低于要求。20 MHz 的上界约 91.6 Mbit/s，还要继续验证可实现速率。',
    ],
    next: ['12.5', '若带宽固定，单靠提高信噪比还能换来多少容量？'],
  },
  {
    id: '12.8',
    lead: '三份记录都只剩 0.25% 的功率。先点下图中一种猜想，再试着只改一项。你能排除什么？',
    axes: [
      choose('未知现场', ['现场甲', '现场乙', '现场丙']),
      choose('只改一项', ['回到原状', '对准主瓣', '对准极化', '移走反射面']),
      choose('先猜哪一项', ['暂不判断', ...diagnosisNames]),
    ],
    primary: 1,
    picture: ({ x, y, z, set }) => {
      const initial = diagnostics(x, 0),
        now = diagnostics(x, y);
      const chosen = y - 1;
      return (
        <>
          {left(23, 25, '现场' + ['甲', '乙', '丙'][x] + '　功率 / dB')}
          {right(474, 25, '0 dB 为理想直达基准', grey, 15)}
          {many(2, i => {
            const v = i ? now.power : initial.power,
              h = 45 + i * 42;
            return (
              <>
                {left(23, h + 13, i ? '复测' : '原来', i ? mint : grey)}
                {bar(87, h, 289, (db(v) + 30) / 30, i ? mint : grey, (db(initial.power) + 30) / 30, 14)}
                {right(474, h + 13, n(db(v), 2), i ? mint : grey)}
              </>
            );
          })}
          {ruler(87, 376, 118, ['−30', '−20', '−10', '0'])}
          {y === 0 ? (
            many(3, i => {
              const c = 94 + 156 * i,
                selected = z === i + 1;
              return (
                <>
                  {box(c - 68, 153, 136, 145, selected ? gold + '15' : deep, selected ? gold : grid, 7)}
                  {causeSketch(i, c, diagnostics(i, 0))}
                  {txt(c, 282, (selected ? '已选　' : '') + diagnosisNames[i], selected ? gold : grey, 17)}
                  {tap(c - 68, 153, 136, 145, () => set(2, selected ? 0 : i + 1))}
                </>
              );
            })
          ) : (
            <>
              {causeSketch(chosen, 119, initial)}
              {arrow(204, 211, 296, 211, grey, 2)}
              {txt(250, 185, ['对准主瓣', '对准极化', '移走反射面'][chosen], gold, 16)}
              {causeSketch(chosen, 381, now)}
              {txt(119, 286, factor(chosen, initial), grey, 17)}
              {txt(381, 286, factor(chosen, now), mint, 17)}
            </>
          )}
        </>
      );
    },
    readings: (x, y, z) => [
      ['原始功率', '0.25%'],
      ['复测功率', pct(diagnostics(x, y).power, 2)],
      ['相对原状', n(db(diagnostics(x, y).power / 0.0025)) + ' dB'],
      [
        '本次判断',
        !y || !z
          ? '待检验'
          : x + 1 === y
            ? z === y
              ? '支持猜测'
              : '另有原因'
            : z === y
              ? '不支持猜测'
              : '尚不能区分',
      ],
    ],
    notice: (x, y) =>
      !y
        ? ['同一个低读数，三种解释都说得通。', '先选原因再选动作。每次改动都从同一份原始记录出发。']
        : y === x + 1
          ? ['只改这一项，读数就恢复了。', '撤销后再做一次。如果现场还有多个因素同时变化，需要补哪项测量？']
          : ['这次复测没有改善。', '在独立控制的前提下，可以排除一个解释。其余两个怎样再分开？'],
    caption:
      '三组单一原因的合成记录。原状下，三幅图都是猜想。复测后只画所选因素的前后变化。方向图上的参照点标出该方向的场幅，极化图的橙线是探针，反射图的合成箭头表示总场。每次从原状重新试验。',
    why: [
      '什么样的证据能把这三种原因分开？',
      '甲沿单元方向图的弱方向，乙的探针与电场几乎正交，两者的场投影都只剩 0.05。丙的反射场与直达反相，合场为 1 − 0.95。',
      'P/P_0=|F(\\theta)|^2\\,|\\hat e_r\\cdot\\hat e_i|^2\\,|1+r|^2',
      '本题给反射和直达相同的方向投影及极化。实际多径要逐路投影再相加。只有改动彼此独立，才可以用一次无变化排除相应的单一原因。',
    ],
    test: [
      '把同一份低读数交给 AI，它列出了五种原因。你准备拿哪两条证据追问？',
      '先写原始值、唯一改动和复测值，再写仍不能排除的解释。要求它给出下一次可逆测量，并预言几种解释下读数会往哪边变。最后亲手核对。',
    ],
    next: ['1.3', '回到第一章，重新检查那一个接近零的投影。'],
  },
];
