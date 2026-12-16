import { gratingPresets } from '../lesson/grating.ts';
import { beam, projection, transverse, ray } from './models.ts';
import { diffractionF } from '../../kernel/propGround/knifeedge.ts';

type Scene = { x: number; mode: number; label: string; text: string };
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
  steps: Scene[];
  prompt: string;
  read: (x: number, mode: number) => [string, string][];
};
const percent = (n: number) => (100 * n).toFixed(1) + '%';
export const plates: Plate[] = [
  {
    id: '1.3',
    num: '01',
    topic: '辐射',
    title: '轴线上，为什么听不见？',
    symbol: '观测角 θ',
    unit: '°',
    caption:
      '电荷沿竖直振子轴做简谐振动，电力线因光速有限而向外传播横向弯折（Kink 波）。弯折幅度正比于 sinθ：90° 侧向最强，0°/180° 轴线上保持笔直无辐射。',
    modeLabel: '显示',
    modes: ['Kink 场线', '强度包络'],
    steps: [
      {
        x: 90,
        mode: 0,
        label: '横看',
        text: '站在电荷振动的侧面（90°）。每条辐射出去的电力线都带有明显的横向弯折（Kink），以光速向外传播，并在观察点形成垂直于视线的横向电场 Eθ。',
      },
      {
        x: 30,
        mode: 1,
        label: '斜看',
        text: '把视线移到与振子轴成 30° 的位置。加速度的横向投影只剩一半，电力线弯折幅度减半；取平方后，辐射强度只剩侧向峰值的四分之一。',
      },
      {
        x: 0,
        mode: 0,
        label: '沿轴',
        text: '沿加速度轴线（0° 与 180°）观察，电力线始终笔直、没有横向弯折，远区辐射场 Eθ 恒为零。',
      },
    ],
    prompt: '探针在一个方向读零，能否据此断言源没有加速？',
    read: (x) => [
      ['横向投影', transverse(x).amplitude.toFixed(3)],
      ['相对强度', percent(transverse(x).power)],
    ],
  },
  {
    id: '3.3',
    num: '02',
    topic: '极化',
    title: '两种旋向，同一份功率',
    symbol: '接收天线倾角 ψ',
    unit: '°',
    caption:
      '两列轴比为 2、旋向相反的椭圆极化波迎面（⊙）射向同一副可旋转铜质半波偶极子接收天线。来波电场投影到振子两臂并经中心馈电缝隙输出端口电压 v(t)；周期平均功率由下方白色虚线标出。',
    modeLabel: '端口读数',
    modes: ['端口电压', '端口功率'],
    steps: [
      {
        x: 0,
        mode: 0,
        label: '水平放置',
        text: '将偶极子接收天线水平放置（ψ = 0°）。两列迎面入射波的电场矢量沿同一椭圆反向旋转，但投影到水平振子臂上的瞬时端口电压完全一致。',
      },
      {
        x: 45,
        mode: 0,
        label: '旋转 45°',
        text: '把偶极子接收天线转过 45°。左右两端口的感应电压波形开始错开相位，但峰值幅度仍然相同。只看平均功率计时，能区分左旋还是右旋吗？',
      },
      {
        x: 90,
        mode: 1,
        label: '竖直放置',
        text: '将偶极子竖直放置（ψ = 90°）。两列波在振子端口感应出大小相等、极性相反的电压，取平方后的功率曲线再次完全重合。',
      },
    ],
    prompt: '若改用两副正交偶极子并保留相位差，怎样区分这两种旋向？',
    read: (x) => [
      ['A · 相对平均功率', percent(projection(x, 0, 1).power)],
      ['B · 相对平均功率', percent(projection(x, 0, -1).power)],
    ],
  },
  {
    id: '5.6',
    num: '03',
    topic: '阵列',
    title: '第二束波从何而来？',
    symbol: '扫描角 θ₀',
    unit: '°',
    caption:
      '12 元等幅理想线阵，角度从法线量起。半圆半径表示归一化场幅，阵元短针表示激励相位。行进的线条只标识等高主峰的方向。',
    modeLabel: '阵元间距',
    modes: gratingPresets.map(d => d.toFixed(2) + ' λ'),
    steps: [
      {
        x: 30,
        mode: 0,
        label: '单峰',
        text: '先用半波长间距。让主瓣向右转，留意幅度较低的旁瓣。它们没有达到主峰的高度。',
      },
      {
        x: 30,
        mode: 1,
        label: '复制峰',
        text: '保持 30°，间距变成 0.70 λ。左侧出现一束等高波束。两个方向的相邻阵元相位增量恰好相差一周。',
      },
      {
        x: 25,
        mode: 1,
        label: '找边界',
        text: '将扫描角从 25° 增加到 26°。最左侧复制峰的中心刚好跨入可见区。回到 25°，观察峰中心移出后仍留下的裙边。',
      },
    ],
    prompt: '方向图中一束波较弱，是否足以证明两方向的阵元相位可以区分？',
    read: (x, m) => {
      const b = beam(x, gratingPresets[m]);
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
    title: '山脊背后，信号为何还在？',
    symbol: '归一化刃高 ν',
    unit: '',
    caption:
      '平面波从左入射，采用标量菲涅耳半平面模型。虚线标出视线和几何影界。竖向按接收距离处的菲涅耳尺度放大。瞬时场用双色区分正负，功率图按相对值着色。',
    modeLabel: '场图',
    modes: ['瞬时场', '相对功率'],
    steps: [
      {
        x: -1,
        mode: 1,
        label: '刃顶在下',
        text: '刃顶低于视线，刃边上方仍出现明暗相间的条带。比较接收点与入射波，有些位置的局部功率甚至会超过无遮挡时的值。',
      },
      {
        x: 0,
        mode: 0,
        label: '恰好擦过',
        text: '让刃顶刚好碰到视线。被遮掉的两半波前原本关于视线对称。场幅剩一半，功率剩四分之一，损耗约为 6.02 dB。',
      },
      {
        x: 1,
        mode: 1,
        label: '进入阴影',
        text: '刃顶高于视线。几何光学画出的阴影边界很清楚，实际场强却连续变化。把刃顶再抬高，看看接收点是否立刻变暗到零。',
      },
    ],
    prompt: '测到的“损耗”如果小于零，能说刃边制造了能量吗？',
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
    title: '天空何时把波送回来？',
    symbol: '入射角 i',
    unit: '°',
    caption:
      '无磁、无碰撞的平面分层模型。100 至 400 km 间电子密度呈抛物线，峰值对应 6 MHz。横纵比例不同，光点按群时延推进。忽略地球曲率与吸收。',
    modeLabel: '工作频率',
    modes: ['8 MHz', '10 MHz', '14 MHz'],
    steps: [
      {
        x: 20,
        mode: 1,
        label: '穿透',
        text: '10 MHz 的波接近垂直入射，等效垂直频率高于 6 MHz。穿过密度峰后，波逐渐恢复原来的行进方向。',
      },
      {
        x: 60,
        mode: 1,
        label: '折返',
        text: '保持 10 MHz，改为与法线成 60°。等效垂直频率降至 5 MHz。光点还没有抵达密度峰，就已经转向地面。',
      },
      {
        x: 60,
        mode: 2,
        label: '再穿透',
        text: '角度保持 60°，此时上限是 12 MHz。改用 14 MHz，原来可以返回的路径再次穿透。再试着调整角度，让它重新折返。',
      },
    ],
    prompt: '若只知道落点，能唯一确定发射角和电子密度剖面吗？',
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
        ? '虚线给出一周期内电压平方的平均值。两支探针的虚线始终等高，旋向信息在取平均时丢失了。'
        : '暂停演示，沿时间轴拖动。金点代表线探针读到的分量。比较两条曲线的峰值，再比较它们过零的时刻。';
    case '5.6': {
      const b = beam(x, gratingPresets[m]);
      return b.alias === null
        ? '临界间距大于当前间距。复制峰中心仍在可见区外。把波束向右转，观察另一侧的变化。'
        : '一个相位序列同时指向两个方向。把间距缩小或减小扫描角度，观察复制峰中心何时移出可见区。';
    }
    case '9.5':
      return x < 0
        ? '几何视线仍然畅通。试着缓慢升降刃顶，观察接收功率的起伏。负的分贝损耗表示该点比无遮挡时更亮。'
        : x === 0
          ? '刃边恰好遮住一半波前。把场幅之比平方，得到功率之比。'
          : '接收点落在几何阴影内。比较不同刃高下的接收功率，再与无遮挡的参考值比较。';
    default: {
      const r = ray(x, [8, 10, 14][m]);
      return r.kind === 'return'
        ? '等效垂直频率低于 6 MHz。射线在电子密度达到峰值之前折返。观察转向高度随角度怎样变化。'
        : '等效垂直频率高于 6 MHz。波能穿过密度峰。保持工作频率，再让入射方向逐渐偏离法线。';
    }
  }
}
