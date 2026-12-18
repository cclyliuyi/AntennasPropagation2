import {
  type Study,
  polarizationAt,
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
  cos,
  deg,
  log10,
  pi,
  rad,
  sin,
  sqrt,
  tau,
} from './study.ts';
import {
  Pad,
  arrow,
  bar,
  box,
  curve,
  dash,
  dot,
  gold,
  grey,
  grid,
  left,
  line,
  many,
  mint,
  pale,
  path,
  polar,
  polarGrid,
  right,
  rose,
  ruler,
  track,
  txt,
  wave,
} from './drawing.tsx';
import { C0, ETA0 } from '../../../kernel/constants.ts';

const cone = (a: number) => Math.max(0, cos(a)) ** 3;
// Offset from the broadside of the Hertzian dipole, |F| = cos(offset).
const halfAngle = (level: number) => acos(lin(level / 2)) / rad;
const lossRange = (margin: number, power: number) => 10 ** (margin / (10 * power));
const linkLoss = (metres: number) => 20 * log10(metres / 100);

// Chapter 2: λ = 1 m, |I| = 1 A (peak), ℓ = 2 cm. The receive antenna is
// another lossless Hertzian dipole, broadside and conjugate matched.
const referenceFlux = ETA0 * (0.02 / 3) ** 2 / 8;
const referenceMw = 1000 * referenceFlux * 3 / (8 * pi);
const faultTests = [
  {
    action: '换无耗振子', cause: '辐射效率低', quantity: '接收天线辐射效率',
    good: '100%', bad: '50%', ratio: 0.5,
    reason: '接收振子的方向性不变，效率从 100% 降到 50% 时，增益和有效面积都减半。',
  },
  {
    action: '对准极化', cause: '极化偏转', quantity: '横截面内的极化夹角',
    good: '0°', bad: '45°', ratio: cos(pi / 4) ** 2,
    reason: '振子仍与传播方向垂直。绕传播方向转过 45°，电场投影剩约 0.707，功率剩 cos²45° = 1/2。',
  },
  {
    action: '转回正侧面', cause: '指向偏离', quantity: '振子轴与来波方向的夹角',
    good: '90°', bad: '45°', ratio: sin(pi / 4) ** 2,
    reason: '振子朝传播方向倾斜，横截面上的投影仍与电场平行。来波从正侧面移到半功率点，接收功率剩 sin²45° = 1/2。',
  },
  {
    action: '调好匹配', cause: '端口失配', quantity: '负载端反射系数的模',
    good: '0', bad: '0.7071', ratio: 1 - Math.SQRT1_2 ** 2,
    reason: '在已匹配的接收馈线上，负载的 |Γ| 为 1/√2，反射功率占一半，送到负载的比例为 1 − |Γ|² = 1/2。',
  },
  {
    action: '移回 3 m', cause: '距离变远', quantity: '收发间距',
    good: '3 m', bad: '3√2 m', ratio: (3 / (3 * Math.SQRT2)) ** 2,
    reason: '沿原方向把间距增加到 3√2 m，约 4.24 m。球面面积扩大到两倍，接收面积不变，收到的功率减半。',
  },
];
const groups = ['甲组', '乙组', '丙组', '丁组', '戊组'];
const groupFault = [2, 3, 1, 4, 0];

// Every intervention starts from the original fault. A diagnosis alone
// never changes a physical quantity or reveals an unmeasured parameter.
function measureLink(group: number, trial: number) {
  const fault = faultTests[groupFault[group]];
  const probe = faultTests[trial - 1];
  const restored = probe === fault;
  const ratio = restored ? 1 : fault.ratio;
  return {
    fault, probe, restored, ratio,
    before: (referenceMw * fault.ratio).toFixed(3) + ' mW',
    after: (referenceMw * ratio).toFixed(3) + ' mW',
    change: probe ? (restored ? probe.bad : probe.good) + ' → ' + probe.good : '未测量',
  };
}

export const ch03: Study[] = [
  {
    id: '3.1',
    lead: '让第二章的探针沿三米球面从正侧面向两边移动。把读数调到约 −3 dB，看看哪两个方向收到的功率是峰值的一半。再切换到场幅。数字怎么变了？',
    axes: [axis('3.1', [-6, [-3, '约半功率'], -1]), view(choose('纵轴', ['看功率', '看场幅']))],
    picture: ({ x, y, set }) => {
      const move = (px: number) => {
        const u = Math.min(1, Math.max(0, (px - 43) / 414));
        set(0, 20 * log10(Math.max(1e-6, abs(sin(pi * u)))));
      };
      const a = halfAngle(x),
        frac = lin(x / (y ? 2 : 1)),
        yy = 242 - 176 * frac;
      return (
        <>
          {left(21, 30, y ? '相对场幅' : '相对功率')}
          {right(476, 30, '两点相隔 ' + deg(2 * a), gold)}
          {line(43, 66, 43, 242, grey)}
          {ruler(43, 457, 242, ['0°', '45°', '90°', '135°', '180°'])}
          {dash(43, 154, 457, 154, grey)}
          {left(47, 147, '50%', grey, 15)}
          {wave(43, 242, 414, 176, t => sin(pi * t) ** (y ? 1 : 2))}
          {line(43, yy, 457, yy, gold, 1.5)}
          {many(2, i => {
            const pos = 250 + ((i ? 1 : -1) * 207 * a) / 90;
            return (
              <>
                {dash(pos, yy, pos, 242, gold)}
                {dot(pos, yy)}
              </>
            );
          })}
          {txt(250, 296, '极角 θ 从振子正轴量起　·　拖动橙点', grey, 15)}
          {track(43, 51, 414, 193, u => move(43 + 414 * u))}
          {/* At half power the slope is steep. Fingers often follow the curve
              diagonally. Capture both axes only when starting on a cursor. */}
          {many(2, i => {
            const pos = 250 + ((i ? 1 : -1) * 207 * a) / 90;
            return <Pad x={pos - 18} y={yy - 18} w={36} h={36} onMove={move} />;
          })}
        </>
      );
    },
    readings: x => [
      ['功率占峰值', pct(lin(x), 2)],
      ['场幅占峰值', pct(lin(x / 2), 2)],
      ['两点夹角', deg(2 * halfAngle(x), 2)],
    ],
    notice: (x, y) =>
      abs(x + 3) < 0.02
        ? [
            y ? '已经超过半高，角度却没变。' : '橙点落在半高线附近。',
            '精确半功率为 −3.0103 dB，对应场幅约 70.71%。两个方向是 45° 和 135°，相隔 90°。游标按 0.1 dB 取整，读数略有差异。',
          ]
        : ['先找准半功率。', '选“看功率”，沿水平方向移橙点。落到 50% 的刻线时，读一下分贝值。'],
    caption:
      '沿基本振子的子午面取样。功率密度正比于 sin²θ，辐射电场幅度正比于 sinθ。两个半功率点之间的夹角称为半功率波束宽度。',
    why: [
      '同样是 −3 dB，为什么有两种高度？',
      '功率与场幅平方成正比。先对功率取对数，平方就把场幅前面的系数从 10 变成了 20。',
      '10\\log_{10}(P/P_0)=20\\log_{10}(|E|/|E_0|)',
      '场幅和功率必须是同一方向、同一介质下相对于各自峰值的比。',
    ],
    test: [
      '若误把场幅半高当半功率，波束会量宽还是量窄？',
      '把电平选到 −6 dB，此时场幅约一半。游标更靠外，波束会被量宽。',
    ],
    next: ['3.2', '知道半功率波束宽度，就能确定能量有多集中吗？'],
  },
  {
    id: '3.2',
    lead: '把第二章的电流元换成一副方向性系数为 8 的天线。辐射效率减半时，归一化的方向图里能看出损失吗？',
    axes: [axis('3.2', [[100, '无耗'], 50, 25]), view(choose('方向图标尺', ['归一化形状', '绝对强度']))],
    picture: ({ x, y }) => (
      <>
        {left(25, 32, '固定方向性 D = 8')}
        {right(474, 32, y ? '共用标尺' : '各自归一', gold)}
        {polarGrid(140, 218, 116)}
        {polar(140, 218, 116, cone, grey, true)}
        {polar(140, 218, 116, a => cone(a) * (y ? x / 100 : 1))}
        {txt(140, 254, '虚线　无耗时', grey, 15)}
        {left(285, 98, '辐射 ' + pct(x / 100), mint)}
        {bar(285, 114, 185, x / 100)}
        {left(285, 171, '耗散 ' + pct(1 - x / 100), rose)}
        {bar(285, 187, 185, 1 - x / 100, rose)}
        {txt(379, 254, '共接受 1 W', grey)}
      </>
    ),
    readings: x => [
      ['方向性', n(db(8)) + ' dBi'],
      ['峰值增益', n(at('3.2', x)) + ' dBi'],
      ['相对无耗的变化', n(db(x / 100)) + ' dB'],
    ],
    notice: (x, y) =>
      x === 100
        ? ['两个数现在相等。', '把效率调到一半，看看哪个数先变。']
        : [
            '方向性一直没变。',
            y ? '虚线记着原来的峰值。少掉的功率去了右边哪一条？' : '换到绝对强度，看看归一化曲线隐藏了什么。',
          ],
    caption: '方向性和辐射形状固定，接受功率 1 W。图示前半空间的功率方向图，后半空间取零。增益不计端口失配。',
    why: [
      '方向性和增益，分母有何不同？',
      '同一个峰值辐射强度，用总辐射功率归一得到方向性，用端口接受功率归一得到增益。',
      'D=4\\pi U_{\\max}/P_{\\rm rad},\\qquad G=\\eta D',
      '效率 η 是辐射功率除以接受功率。数字换成 dB 后相乘变相加。',
    ],
    test: ['效率再减半，增益再降几分贝？', '从 50% 切到 25%。每次乘 1/2 都对应约 −3.01 dB，与起点无关。'],
    next: ['3.4', '馈线送来的功率，天线全都接受了吗？'],
  },
  {
    id: '3.3',
    lead: '第二章的电流元在正侧面产生线极化波。现在增加一个正交电场分量，幅度为原来的一半，相位相差 90°。转动接收振子，只测功率能分辨电场的旋向吗？',
    axes: [axis('3.3', [[0, '长轴'], 45, [90, '短轴'], 180]), choose('电场旋向', ['画面顺时针', '画面逆时针'])],
    period: 4600,
    picture: ({ x, y, t, set }) => {
      const [px, py] = polarizationAt(t, ((y ? -1 : 1) * pi) / 2, 0.5);
      const u = cos(x * rad),
        v = sin(x * rad);
      const ex = 86 * px,
        ey = 86 * py,
        proj = ex * u + ey * v;
      return (
        <>
          {txt(125, 30, '电场端点与投影')}
          {txt(368, 30, '接收功率')}
          {curve(t => [124 + 86 * cos(tau * t), 152 - 43 * sin(tau * t)], grey, 1.8)}
          {line(124 - 97 * u, 152 + 97 * v, 124 + 97 * u, 152 - 97 * v, gold, 3)}
          {arrow(124, 152, 124 + ex, 152 - ey, mint, 3)}
          {dot(124 + ex, 152 - ey, mint, 4)}
          {dash(124 + ex, 152 - ey, 124 + proj * u, 152 - proj * v, grey)}
          {dot(124 + proj * u, 152 - proj * v, gold, 5)}
          {line(244, 58, 244, 257)}
          {wave(272, 222, 196, 138, u => at('3.3', 180 * u) / 100, mint)}
          {y === 1 && wave(272, 222, 196, 138, u => at('3.3', 180 * u) / 100, gold, true)}
          {dot(272 + (196 * x) / 180, 222 - at('3.3', x) * 1.38)}
          {ruler(272, 468, 222, ['0°', '90°', '180°'])}
          {txt(124, 286, '橙线　接收天线', gold, 15)}
          {txt(371, 286, y ? '反转后叠放' : '顺时针记录', grey, 15)}
          {track(272, 58, 196, 181, u => set(0, 180 * u))}
        </>
      );
    },
    readings: (x, y) => [
      ['纵分量相对横分量', y ? '−90°' : '+90°'],
      ['相对峰值功率', pct(at('3.3', x) / 100)],
    ],
    notice: (_, y) =>
      y
        ? ['转动方向变了，功率曲线重合。', '暂停，单步看绿色箭头往哪边走。功率计保留了转动的先后顺序吗？']
        : ['长轴最强，短轴仍能接收。', '沿右图拖动橙点，看看左边橙线怎样转。再把电场的旋向反过来。'],
    caption:
      '固定视向，向右为 x 正向，向上为 y 正向。纵分量超前记为正，峰值为横分量的一半。左图是瞬时场，右图为理想线天线的周期平均功率。',
    why: [
      '功率记录丢掉了哪条信息？',
      '沿橙线的两个投影相差四分之一周期，乘积的周期平均为零。把相位差反号，平方平均仍相同。',
      'P/P_{\\max}=\\cos^2\\psi+\\tfrac14\\sin^2\\psi',
      '测出最大与最小功率之比可以估计轴比。确定旋向还需要相干地测正交分量的相对相位，或使用已知旋向的天线。',
    ],
    test: [
      '只要把角度扫得更密，就能把两条记录分开吗？',
      '任选一个角度，来回切换旋向。每一点的平均功率都相同，加密角度补不回相位符号。',
    ],
    next: ['3.5', '把接收振子对准来波后，有多少功率能送到负载？'],
  },

  {
    id: '3.4',
    lead: '把反射系数调到零，再把天线换成同样匹配的屏蔽负载。驻波表和三米外的探针，哪一个能分辨出这次换接？',
    axes: [
      axis('3.4', [[0, '匹配'], [0.5, '反射一半电压'], 0.8], 0),
      choose('端口接入', ['理想天线', '屏蔽负载']),
    ],
    primary: 1,
    period: 4000,
    picture: ({ x, y, t }) => {
      const p = 1 - x * x;
      return (
        <>
          {left(23, 31, '馈线上的电压包络')}
          {right(476, 31, '驻波比 ' + n(at('3.4', x)), gold)}
          {line(32, 111, 468, 111)}
          {many(2, i =>
            wave(32, 111, 436, (i ? 1 : -1) * 34, u => sqrt(1 + x * x + 2 * x * cos(4 * pi * u)), grey, true),
          )}
          {wave(32, 111, 436, 34, u => cos(tau * (t - u)) + x * cos(tau * (t + u)), mint)}
          {left(23, 212, y ? '电阻发热' : '天线辐射', y ? rose : mint)}
          {bar(25, 232, 170, p, y ? rose : mint)}
          {txt(109, 276, n(p, 3) + ' W')}
          {txt(351, 211, '远处探针')}
          {line(236, 257, 466, 257)}
          {wave(236, 257, 230, 32, u => (y ? 0 : sqrt(p) * sin(tau * (2 * u - t))), gold)}
        </>
      );
    },
    readings: (x, y) => [
      ['驻波比', n(at('3.4', x))],
      ['端口接受', n(1 - x * x, 3) + ' W'],
      ['辐射功率', n(y ? 0 : 1 - x * x, 3) + ' W'],
    ],
    notice: (_, y) =>
      y
        ? ['表上没变，远处却安静了。', '屏蔽负载把接受的功率变成热。接回天线时，只改了端口后面的去向。']
        : ['表只看得到反射。', '把端口接到屏蔽负载。换接时保持反射系数不变。'],
    caption: '入射功率 1 W，忽略馈线损耗。同一反射系数下，假设天线无耗，屏蔽负载不辐射。探针在同一非零方向。',
    why: [
      '驻波表究竟测了什么？',
      '驻波比取馈线电压包络的最大值与最小值之比。两者只和入射波与反射波的幅度有关。',
      'S=\\frac{1+|\\Gamma|}{1-|\\Gamma|}',
      '两种端接即使辐射效率完全不同，也可以有相同的反射系数。还要做辐射测量才能判断天线表现。',
    ],
    test: [
      '把反射电压改到一半，再换端接呢？',
      '两次驻波比都为 3。端口均接受 0.75 W，一次用于辐射，一次用于发热。',
    ],
    next: ['3.3', '端口匹配后，为什么转一下接收振子，读数就会变？'],
  },
  {
    id: '3.5',
    lead: '把接收增益固定在 10 dBi，从 2 GHz 切到 4 GHz。相同的来波功率密度，还能收下一样多的功率吗？',
    axes: [axis('3.5', [1, 2, 4, 8]), choose('保持不变', ['增益不变', '有效面积不变'])],
    picture: ({ x, y }) => {
      const side = 112 * (y ? 1 : 2 / x);
      return (
        <>
          {left(23, 31, '等效收集面积')}
          {right(478, 31, '虚线　2 GHz', grey)}
          {many(5, i => arrow(37, 75 + i * 45, 143, 75 + i * 45, mint))}
          {box(215, 53, 224, 224, '#134044', grid, 0)}
          {box(327 - side / 2, 165 - side / 2, side, side, mint + '3c', mint, 0)}
          {path('M271 109H383V221H271Z', grey, 2, 'none', '5 4')}
          {txt(327, side < 100 ? 246 : 171, n(at('3.5', y ? 2 : x), 1) + ' cm²', pale, 17)}
          {txt(96, 290, '功率密度相同', grey, 15)}
        </>
      );
    },
    readings: (x, y) => [
      ['波长', n(C0 / (x * 1e7), 2) + ' cm'],
      ['接收增益', n(10 + (y ? 20 * log10(x / 2) : 0)) + ' dBi'],
      ['有效面积', n(at('3.5', y ? 2 : x), 2) + ' cm²'],
    ],
    notice: (_, y) =>
      y
        ? ['面积被锁住，增益要跟着变。', '频率从 2 到 4 GHz，查一下增益增加了几分贝。']
        : ['边长与波长一起变化。', '试着把频率翻倍。正方形的边长减半，面积又剩多少？'],
    caption:
      '方框用面积等值的正方形表示接收能力，外框为 1 GHz、10 dBi 时的面积。极化匹配、共轭匹配且沿增益指定方向。公式练习固定增益。',
    why: [
      '为什么公式里有波长的平方？',
      '用接收功率除以来波功率密度，得到有效面积。第二章的基本振子在无耗、正侧面接收、极化和负载均匹配时，增益为 1.5。波长取 1 m，有效面积约 0.119 m²。',
      'A_e=\\frac{G\\lambda^2}{4\\pi},\\qquad G=10^{G_{\\rm dBi}/10}',
      '在固定物理口径且口径效率近似不变时，有效面积可近似不变。此时不能再假设增益不变。',
    ],
    test: [
      '在 8 GHz 仍想收下 2 GHz 那么多的功率，增益应增加多少？',
      '固定有效面积再切到 8 GHz。频率为四倍，需要十六倍线性增益，约增加 12 dB。',
    ],
    next: ['3.6', '接收面积不变，把距离拉大一倍还能收到多少功率？'],
  },
  {
    id: '3.6',
    lead: '第二章把观察球半径从 3 m 加到 6 m，平均功率密度变成四分之一。现在把接收机从 100 m 拖到 200 m，读数也遵循这个规律吗？',
    axes: [axis('3.6', [100, 200, 400, 800])],
    picture: ({ x, set }) => {
      const u = 41 + (395 * x) / 1000,
        h = (91 * x) / 1000,
        prop = (100 / x) ** 2;
      return (
        <>
          {left(23, 32, '同一束立体角')}
          {right(476, 32, '接收距离 ' + n(x) + ' m', gold)}
          {path('M41 146L436 55V237Z', grid, 1, mint + '0a')}
          {many(5, i => line(41, 146, 436, 55 + i * 45.5, grid))}
          {dash(80.5, 136.9, 80.5, 155.1, grey, 3)}
          {line(u, 146 - h, u, 146 + h, mint, 3)}
          {dot(41, 146, pale, 5)}
          {dot(u, 146)}
          {left(27, 251, '相对 100 m 的功率')}
          {right(473, 251, pct(prop, 2), mint)}
          {bar(29, 265, 442, prop, mint, 0.25)}
          {track(41, 54, 395, 175, t => set(0, t * 1000))}
        </>
      );
    },
    readings: x => [
      ['覆盖面积倍数', n((x / 100) ** 2)],
      ['接收功率比', pct((100 / x) ** 2, 2)],
      ['电平变化', n(-linkLoss(x)) + ' dB'],
    ],
    notice: x =>
      x === 100
        ? ['基准线是 100 m 的截面。', '拖动橙点，观察截面变宽。别忘了垂直屏幕方向也在变宽。']
        : ['截面向两个方向一起张开。', '试着再让距离翻倍。每次少掉的瓦数不同，分贝差会变吗？'],
    caption:
      '仅画球面扩散的一个切面。真空远区，固定功率、频率、增益、朝向和极化。短刻线标出起始功率的四分之一。',
    why: [
      '距离加倍为什么约少 6 dB？',
      '同一立体角的面积正比于距离平方。有效面积未变，所以接收功率反比于距离平方。',
      'P_r/P_{r0}=(R_0/R)^2,\\qquad \\Delta P_{\\rm dB}=-20\\log_{10}(R/R_0)',
      '没有额外的反射与遮挡。在有多径的环境中，后退一点也可能离开干涉谷。',
    ],
    test: ['从 200 m 到 800 m 会少多少？', '四倍距离相当于连续翻倍两次。比较两次读数，应相差约 12.04 dB。'],
    next: ['3.7', '多出 6 dB 的余量，能让通信距离加倍吗？'],
  },
  {
    id: '3.7',
    lead: '一条链路在 100 m 处刚好够用。再给 6 dB 余量，把接收点拖到门限边，看看能走多远。',
    axes: [
      axis('3.7', [0, 3, 6, 12], 0),
      dial('接收距离', 'm', [100, 3200, 1, 100], [100, 200, 400]),
      choose('传播模型', ['自由空间', '损耗指数 3']),
    ],
    picture: ({ x, y, z, set }) => {
      const k = 2 + z,
        u = 36 + (428 * log10(y / 100)) / log10(32),
        limit = 36 + (428 * x) / (10 * k * log10(32));
      const base = 78 + x * 3.7;
      return (
        <>
          {left(22, 31, '可用余量与距离')}
          {right(476, 31, '横轴每格翻倍', grey, 15)}
          {line(36, base, 464, base, gold, 2)}
          {left(40, base - 8, '门限', gold, 15)}
          {wave(36, 78, 428, -3.7, t => 10 * k * t * log10(32))}
          {dash(limit, base, limit, 250, mint)}
          {dash(u, 58, u, 250, gold)}
          {dot(u, 78 + 3.7 * 10 * k * log10(y / 100))}
          {ruler(36, 464, 252, ['100', '200', '400', '800', '1600', '3200'])}
          {right(472, 299, '距离 / m', grey, 15)}
          {track(36, 50, 428, 200, t => set(1, 100 * 32 ** t))}
        </>
      );
    },
    readings: (x, y, z) => [
      ['可达距离', n(100 * lossRange(x, z + 2), 1) + ' m'],
      ['接收点剩余', n(x - 10 * (z + 2) * log10(y / 100)) + ' dB'],
    ],
    notice: (x, y, z) =>
      x < 10 * (z + 2) * log10(y / 100)
        ? ['已经越过门限。', '缓慢往回拖，直到剩余量刚好不再为负。6 dB 与精确翻倍差一点。']
        : ['在门限上方或刚好达标。', '换成损耗指数 3，比较相同余量能换来的距离。'],
    caption: '横轴为对数距离。圆点表示接收机，曲线与门限交点下方的虚线标出理论极限。所有余量只用于补偿路径损耗。公式练习固定自由空间。',
    why: [
      '分贝怎样换成可用距离？',
      '若功率随距离的 n 次方反比衰减，把余量 M 用完时，新增路径损耗恰好为 M。',
      'M=10n\\log_{10}(R/R_0),\\qquad R/R_0=10^{M/(10n)}',
      '自由空间取 n = 2。实际还要留出衰落、遮挡和安装误差的余量。',
    ],
    test: [
      '6 dB 能否保证 200 m 达标？',
      '在自由空间约为 199.53 m。严格翻倍需 6.0206 dB。指数为 3 时，同样的 6 dB 只能到约 158.49 m。',
    ],
    next: ['3.8', '实测功率只有预期的一半，原因一定是距离变远了吗？'],
  },

  {
    id: '3.8',
    lead: '三米外的接收振子原本能送给负载 0.250 mW，现在只剩一半。甲至戊每组只改了一个条件。先选一项复测，再根据前后的功率判断原因。',
    axes: [
      choose('待查链路', groups),
      choose('单项复测', ['原读数', ...faultTests.map(item => item.action)]),
      choose('我的判断', ['待判因', ...faultTests.map(item => item.cause)]),
    ],
    picture: ({ x, y }) => {
      const { probe, restored, change, ratio, before, after } = measureLink(x, y);
      return (
        <>
          {left(24, 32, groups[x] + '　接收功率', pale, 19)}
          {right(476, 32, '基准  ' + referenceMw.toFixed(3) + ' mW', grey)}
          {line(24, 48, 476, 48)}
          {left(24, 78, '原读数', grey)}
          {right(476, 78, before, gold, 21)}
          {bar(25, 92, 450, 0.5, gold, undefined, 17)}
          {left(24, 148, probe ? '只做一项　' + probe.action : '等待复测', grey)}
          {right(476, 148, probe ? after : '—', restored ? mint : gold, 21)}
          {bar(25, 162, 450, probe ? ratio : 0, restored ? mint : gold, 0.5, 17)}
          {txt(250, 207, '50%', grey, 15)}
          {right(475, 207, '100%', grey, 15)}
          {box(24, 225, 452, 61, '#092b34', grid, 7)}
          {probe ? (
            <>
              {left(40, 263, probe.quantity, pale, 16)}
              {right(460, 263, change, restored ? mint : gold, 18)}
            </>
          ) : txt(250, 263, '选一项操作，比较校正前后的参数。', pale, 17)}
        </>
      );
    },
    readings: (x, y) => {
      const { probe, ratio, after } = measureLink(x, y);
      return [
        ['负载功率', after],
        ['相对三米基准', pct(ratio) + '（' + n(db(ratio)) + ' dB）'],
        ['本次复测', probe ? probe.action : '未操作'],
      ];
    },
    notice: (x, y, z) => {
      const { probe, fault, restored } = measureLink(x, y);
      const guess = faultTests[z - 1];
      if (!probe) {
        return guess
          ? ['先用一次复测验证判断。', '如果确实是' + guess.cause + '，只做“' + guess.action + '”，功率应该回到基准。']
          : ['五组原读数都是 0.125 mW。', '试着只改变一个条件。哪项操作能让读数回到 0.250 mW？'];
      }
      if (!restored) {
        return [
          '功率没变，可以排除' + probe.cause + '。',
          guess && guess !== probe
            ? '你怀疑' + guess.cause + '。从原读数出发，试试只做“' + guess.action + '”。'
            : '测得的' + probe.quantity + '原本就符合要求。换一项复测，其他条件会自动恢复原状。',
        ];
      }
      if (!guess) return ['功率恢复了，请选出原因。', '对照图下方参数的前后读数。是哪一个量使功率加倍？'];
      return guess === fault
        ? [groups[x] + '判断正确，原因是' + fault.cause + '。', fault.reason]
        : ['再核对一次你的判断。', '只做“' + probe.action + '”就恢复了基准。若怀疑' + guess.cause + '，可单独试试“' + guess.action + '”。'];
    },
    caption: '沿用第二章的源和三米正侧面基准。接收端原为无耗、正侧面入射、极化对准且负载匹配。每次复测只校正一项。换组保留所选操作和判断，点“原读数”撤销校正，点“复位”回到甲组。',
    why: [
      '五个不同的原因为什么都能使功率减半？',
      '在自由空间远区固定发射方向和功率。接收端的辐射效率、极化投影、指向、匹配以及距离分别贡献一个乘数。三米基准下这些乘数都等于 1。',
      'P_r/P_{r0}=\\eta_{\\rm rad}\\cos^2\\psi\\,\\sin^2\\theta\\,(1-|\\Gamma|^2)(3\\,\\mathrm m/R)^2',
      'θ 从接收振子的轴线量起，ψ 在垂直于传播方向的平面内量取。Γ 在接收端匹配馈线的负载处测得。这个模型把各因素独立控制，实际换天线时要重新核对其他条件。',
    ],
    test: [
      '如果极化夹角为 45°，接收振子的辐射效率也只有一半呢？',
      '两项相乘后只剩基准的四分之一，约 0.0625 mW。只对准极化会回到 0.125 mW。真实链路可能同时存在多个原因。',
    ],
    next: ['4.1', '把振子拉长，方向图和输入阻抗会怎样改变？'],
  },
];
