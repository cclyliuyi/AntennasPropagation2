import { beam, projection, transverse, ray } from './models.ts';
import { diffractionF } from '../../kernel/propGround/knifeedge.ts';

export type PlateSetting = { x: number; mode: number };
type Scene = PlateSetting & { label: string; text: string };
export type Plate = {
  id: string;
  num: string;
  topic: string;
  title: string;
  symbol: string;
  unit: string;
  caption: string;
  modeLabel: string;
  modes: string[];
  // Keep a chapter's original reset position when its atlas comparison starts elsewhere.
  lessonStart?: PlateSetting;
  // Each stop changes one condition. The first also supplies the fixed reference for free exploration.
  steps: [Scene, Scene, Scene];
  picture: string;
  guide: (mode: number) => string;
  reference: string;
  prompt: string;
  answer: string;
  read: (x: number, mode: number) => [string, string][];
};
const percent = (n: number) => (100 * n).toFixed(1) + '%';
export const plates: Plate[] = [
  {
    id: '1.3',
    num: '01',
    topic: '辐射',
    picture: '场线与方向图',
    title: '绕着电荷走，哪里最强？',
    symbol: '观测角 θ',
    unit: '°',
    caption:
      '电荷沿竖直轴做低速简谐运动。场线的弯折和电荷的位移经过放大。数值取远区横向电场的振幅和周期平均辐射强度，各以侧向值为 1。',
    modeLabel: '显示',
    modes: ['场线示意', '强度方向图'],
    guide: m => m
      ? '轮廓的半径表示这个方向的相对辐射强度。切回场线图，金点又回到等距离的圆周上。'
      : '金点是观察者。曲线的切向示意当地的电场方向，白箭头是这一刻的横向电场。看它摆动一个周期。',
    reference: '90°',
    steps: [
      {
        x: 90,
        mode: 0,
        label: '侧面 90°',
        text: '从侧面沿圆周走到 30°，离电荷的距离不变，电场振幅会减半。辐射强度也会减半吗？',
      },
      {
        x: 30,
        mode: 0,
        label: '斜看 30°',
        text: '相比侧面，场幅剩一半，强度却只剩四分之一。看一看强度方向图，还能找出另一个同样强的方向吗？',
      },
      {
        x: 0,
        mode: 0,
        label: '沿轴 0°',
        text: '沿着振动轴看，电荷还在动，横向场却始终为零。因为加速度在垂直于视线的方向上没有分量。',
      },
    ],
    prompt: '截一张白箭头消失的图，能证明这个方向没有辐射吗？',
    answer: '在侧面暂停，慢慢拖动时间轴，箭头也会短到看不见，随后反向长出来。要判断一个方向是否始终没有辐射，得比较整周期的振幅，或看强度方向图。',
    read: (x) => [
      ['相对场幅', transverse(x).amplitude.toFixed(3)],
      ['相对强度', percent(transverse(x).power)],
    ],
  },
  {
    id: '3.3',
    num: '02',
    topic: '极化',
    picture: '极化椭圆',
    title: '功率计看得出旋向吗？',
    symbol: '接收天线倾角 ψ',
    unit: '°',
    caption:
      '面向来波，在同一测点分别接收两列轴比为 2、旋向相反的椭圆极化波。水平分量同相，两图共用时钟，平均功率以天线水平时为 100%。',
    modeLabel: '端口读数',
    modes: ['端口电压', '端口功率'],
    guide: m => m
      ? '上方的椭圆是定点处电场箭头尖端的轨迹。下方曲线是瞬时功率，深蓝虚线是周期平均值。'
      : '在同一点看一个周期，电场箭头的尖端画出椭圆。金点是它在铜杆上的投影，下方曲线记录电压。',
    reference: '水平 0°',
    steps: [
      {
        x: 0,
        mode: 0,
        label: '水平 0°',
        text: '两支箭头转向相反，水平天线读到的电压却完全一样。如果把天线转到 45°，两份平均功率会分开吗？',
      },
      {
        x: 45,
        mode: 0,
        label: '斜放 45°',
        text: '电压曲线的波峰在时间上错开了。功率图上，两条深蓝虚线却一样高，都是水平时的 62.5%。',
      },
      {
        x: 90,
        mode: 0,
        label: '竖直 90°',
        text: '竖直时两路电压恰好反号。取平方后，连每一刻的功率都相同。再选一个角度，试着用平均功率判别旋向。',
      },
    ],
    prompt: '只留下一幅椭圆的轮廓，还能认出哪一列波吗？',
    answer: '擦掉时间顺序，两种旋向会留下完全相同的椭圆。转动一根线天线测平均功率，也会得到同一组数。可以同时记录水平、竖直两路电压，在同一时钟上看谁领先。',
    read: (x) => [
      ['甲 · 平均功率', percent(projection(x, 0, 1).power)],
      ['乙 · 平均功率', percent(projection(x, 0, -1).power)],
    ],
  },
  {
    id: '5.6',
    num: '03',
    topic: '阵列',
    picture: '阵列方向图',
    title: '只转一度，多出一个峰？',
    symbol: '扫描角 θ₀',
    unit: '°',
    caption:
      '12 个等幅点源排成直线，角度从阵列法线量起。半径表示归一化阵因子幅度。小表针表示各阵元的激励相位。省略单元方向性和互耦。',
    modeLabel: '阵元间距',
    modes: ['0.50 λ', '0.70 λ', '0.90 λ'],
    lessonStart: { x: 30, mode: 0 },
    guide: () => '沿各个方向从中心量到青色轮廓，越长表示远处同一距离上的场越强。到达最外圈才和主峰等高。',
    reference: '25° · 0.70 λ',
    steps: [
      {
        x: 25,
        mode: 1,
        label: '扫至 25°',
        text: '金点在右边，左边贴近 −90° 处也鼓起一块。保持间距 0.70 λ，再向右扫一度，左边能碰到外圈吗？',
      },
      {
        x: 26,
        mode: 1,
        label: '扫至 26°',
        text: '在约 −82° 处，第二个峰的中心进入可见区。两个方向的相邻阵元相位增量恰好相差一整周，叠加起来同样强。',
      },
      {
        x: 26,
        mode: 0,
        label: '缩小间距',
        text: '仍然指向 26°，把间距缩到半个波长。左边的等高峰退了出去，较低的旁瓣仍在。试着把间距调大，看它从哪边回来。',
      },
    ],
    prompt: '方向图上伸得最远的地方，就是信号能到的最远处吗？',
    answer: '把全部激励电流同时减半，归一化轮廓完全不变，远处的场幅却减半了。要谈能否收到，还要知道发射功率、路径损耗和接收机的灵敏度。',
    read: (x, m) => {
      const b = beam(x, [0.5, 0.7, 0.9][m]);
      return [
        ['临界间距', b.limit.toFixed(4) + ' λ'],
        ['复制峰中心', b.alias === null ? '可见区外' : b.alias.toFixed(1) + '°'],
      ];
    },
  },
  {
    id: '9.5',
    num: '04',
    topic: '绕射',
    picture: '场分布与几何影界',
    title: '进了阴影，信号就断了吗？',
    symbol: '归一化刃高 ν',
    unit: '',
    caption:
      '用薄刃代替山脊，平面波从左入射。采用标量菲涅耳半平面模型，竖向尺度放大。场幅与功率各以移去薄刃时的值为基准，深色区有饱和。',
    modeLabel: '场图',
    modes: ['瞬时场', '相对功率'],
    lessonStart: { x: -1, mode: 1 },
    guide: m => m
      ? '深蓝虚线是按直线传播画出的阴影边界。青色越深，局部功率越大。沿橙色视线找到接收点。'
      : '青、橙分别表示这一刻场的正负。深蓝虚线是几何影界。比较明暗前，先分清瞬时场与平均功率。',
    reference: '刃高 0',
    steps: [
      {
        x: 0,
        mode: 1,
        label: '齐平 0',
        text: '刃顶恰好擦过视线，场幅剩一半，功率剩四分之一。继续把刃顶抬到视线上方，接收功率会立即归零吗？',
      },
      {
        x: 1,
        mode: 1,
        label: '遮住 +1',
        text: '接收点在深蓝线下方，仍有约 4.1% 的功率。慢慢降低刃顶，读数连续变化。再往下，能超过无遮挡时的值吗？',
      },
      {
        x: -1,
        mode: 1,
        label: '让开 −1',
        text: '视线通了，薄刃还在。接收点的功率竟超过了 100%。在相对功率图上沿竖直方向看，旁边还有一道道浅纹。',
      },
    ],
    prompt: '某一点比无遮挡时颜色更深，能说山脊放大了电波吗？',
    answer: '波前各部分到达这里的相位不同。遮去一些原本会抵消的贡献，局部就可能变强。要判断总功率怎样变化，得考察穿过整个截面的能流，不能只读一个点。',
    read: (x) => {
      const f = diffractionF(x);
      return [
        ['场幅比', f.mag.toFixed(4)],
        ['相对功率', percent(f.mag * f.mag)],
        ['损耗', (-20 * Math.log10(f.mag)).toFixed(2) + ' dB'],
      ];
    },
  },
  {
    id: '11.3',
    num: '05',
    topic: '电离层',
    picture: '射线路径',
    title: '天空会把哪束波送回来？',
    symbol: '入射角 i',
    unit: '°',
    caption:
      '平面分层、无磁、无碰撞。100 至 400 km 间电子密度呈抛物线，临界频率 6 MHz。横纵比例不同，光点按群时延推进。忽略地球曲率与吸收。',
    modeLabel: '工作频率',
    modes: ['8 MHz', '10 MHz', '14 MHz'],
    lessonStart: { x: 20, mode: 1 },
    guide: () => '橙线是传播路径。蓝色越深，电子密度越高。入射角从竖直方向量起，实际角度看读数。',
    reference: '60° · 10 MHz',
    steps: [
      {
        x: 60,
        mode: 1,
        label: '发 10 MHz',
        text: '射线还没到电子密度最高处，就在约 167 km 高处转了弯。天线不动，换成 14 MHz，还会落回地面吗？',
      },
      {
        x: 60,
        mode: 2,
        label: '换 14 MHz',
        text: '同样是 60°，折返的频率上限是 12 MHz。14 MHz 穿了过去。如果频率不能改，朝更贴近地面的方向发射呢？',
      },
      {
        x: 70,
        mode: 2,
        label: '改到 70°',
        text: '入射角增大，14 MHz 的等效垂直频率降到约 4.79 MHz，低于 6 MHz，射线又回来了。把角度调小，找出转折的位置。',
      },
    ],
    prompt: '图上有落点，就一定能在那里听到电台吗？',
    answer: '射线只给出在这层假想天空里可能走通的一条路。真实的电子密度会随时间变化。即使路径存在，还要估计吸收、扩散损耗和背景噪声，才能判断消息能否辨认。',
    read: (x, m) => {
      const r = ray(x, [8, 10, 14][m]);
      return [
        ['等效垂直频率', r.vertical.toFixed(2) + ' MHz'],
        ['频率上限', r.limit.toFixed(2) + ' MHz'],
        [
          '路径',
          r.turn === null
            ? r.kind === 'critical'
              ? '临界'
              : '穿透'
            : '折返 ' + r.turn.toFixed(0) + ' km',
        ],
      ];
    },
  },
];
export const byLesson = new Map(plates.map((p) => [p.id, p]));

export function insight(id: string, x: number, m: number) {
  switch (id) {
    case '1.3':
      return x === 0 || x === 180
        ? '视线与加速度共线。横向场为零，轴上没有远区辐射。试试垂直于轴线的 90°。'
        : '把观察点移到 ' + (180 - x) + '°，比较两个方向的横向投影。夹角互补时，投影的大小相同。';
    case '3.3':
      return m
        ? '深蓝虚线标出一周期内的平均功率。两边的深蓝线始终等高，这个读数分不出两种旋向。'
        : '暂停演示，沿时间轴拖动。金点代表线探针读到的分量。比较两条曲线的峰值，再比较它们过零的时刻。';
    case '5.6': {
      const b = beam(x, [0.5, 0.7, 0.9][m]);
      return b.alias === null
        ? '临界间距大于当前间距。复制峰中心仍在可见区外。把波束向右转，观察另一侧的变化。'
        : '一个相位序列同时指向两个方向。把间距缩小或减小扫描角度，观察复制峰中心何时移出可见区。';
    }
    case '9.5':
      return x < 0
        ? '几何视线仍然畅通。试着缓慢升降刃顶，观察接收功率的起伏。负的分贝损耗表示该点比无遮挡时功率更高。'
        : x === 0
          ? '刃边恰好遮住一半波前。把场幅之比平方，得到功率之比。'
          : '接收点落在几何阴影内。比较不同刃高下的接收功率，再与无遮挡的参考值比较。';
    default: {
      const r = ray(x, [8, 10, 14][m]);
      if (r.kind === 'critical') return '等效垂直频率恰好是 6 MHz，射线逐渐逼近电子密度峰。入射角稍有变化，结果就会不同。';
      return r.kind === 'return'
        ? '等效垂直频率低于 6 MHz。射线在电子密度达到峰值之前折返。观察转向高度随角度怎样变化。'
        : '等效垂直频率高于 6 MHz。波能穿过密度峰。保持工作频率，再让入射方向逐渐偏离法线。';
    }
  }
}
