import type { ActiveChapter } from '../../data/bookCatalog.ts';
import {
  path,
  dot,
  glow,
  arrow,
  text,
  samples,
  back,
  gold,
  mint,
  inkText,
  soft,
  blue,
  grid,
  renderer,
  W,
  H,
  type C,
  type Point,
} from '../field/paint.ts';
import { rad, tau } from '../field/models.ts';
import {
  arc,
  cut,
  wire,
  response,
  echoAt,
  message,
  pulse,
  rain,
  near,
  sea,
  received,
  decode,
} from './physics.ts';
const { sin, cos, PI, hypot, abs, sqrt } = Math;
type Frame = (c: C, x: number, m: number, t: number) => void;
const plates = { 5: renderer('5.6'), 11: renderer('11.3') };
function lamp(c: C, x: number, y: number, color: string) {
  glow(c, x, y, 24, color + '88');
  dot(c, x, y, 5, color);
  dot(c, x, y, 2, inkText);
}
function axis(c: C, x: number, y: number, r: number) {
  for (let i = 1; i <= 4; i++) dot(c, x, y, (i * r) / 4, grid, 1.3);
  for (let a = 0; a < PI; a += PI / 6)
    path(
      c,
      [
        [x - r * cos(a), y + r * sin(a)],
        [x + r * cos(a), y - r * sin(a)],
      ],
      grid,
    );
}
function pair(c: C, a: string, b: string) {
  text(c, a, 197, 40, mint, 'center', 22);
  text(c, b, 583, 40, gold, 'center', 22);
  path(
    c,
    [
      [390, 26],
      [390, 434],
    ],
    grid,
  );
}
function bar(c: C, y: number, label: string, value: number, color: string) {
  text(c, label, 430, y - 35, color, 'left', 21);
  path(
    c,
    [
      [430, y],
      [732, y],
    ],
    grid,
    10,
  );
  if (value > 0)
    path(
      c,
      [
        [430, y],
        [430 + 302 * value, y],
      ],
      color,
      10,
    );
}
function station(c: C, x: number, y: number, color: string, h: number) {
  path(
    c,
    [
      [x - 23, y],
      [x, y - h],
      [x + 23, y],
      [x - 23, y],
      [x + 14, y - h * 0.4],
      [x - 8, y - h * 0.65],
      [x + 5, y - h * 0.8],
    ],
    color,
    1.8,
  );
  path(
    c,
    [
      [x + 23, y],
      [x - 14, y - h * 0.4],
      [x + 8, y - h * 0.65],
      [x - 5, y - h * 0.8],
    ],
    color,
    1.8,
  );
  lamp(c, x, y - h, color);
}
// A single normalized clock drives the space-time slice and both traces.
const transit: Frame = (c, x, m) => {
  text(c, '发射', 66, 34, mint, 'center', 22);
  text(c, '接收', 714, 34, gold, 'center', 22);
  text(c, '传播时延   200 ns', 390, 34, inkText, 'center', 21);
  path(
    c,
    [
      [66, 127],
      [714, 127],
    ],
    soft,
    1,
    '',
    [5, 7],
  );
  for (const side of [-1, 1]) {
    path(
      c,
      samples(300, (u) => [66 + 648 * u, 127 + side * 69 * pulse(x / 100 - 2 * u)]),
      mint + '90',
      1.4,
    );
  }
  path(
    c,
    samples(900, (u) => {
      const v = x / 100 - 2 * u;
      return [66 + 648 * u, 127 - 69 * pulse(v) * sin(tau * 8 * v)];
    }),
    mint,
    2.4,
  );
  for (const [i, pos] of [66, 714].entries()) {
    const a = pulse(x / 100 - 2 * i) * (i && m ? 0 : 1),
      ink = i ? gold : mint;
    glow(c, pos, 127, 37 + 58 * a, ink + '55');
    if (i && m) {
      dot(c, pos, 127, 12, gold, 2);
      dot(c, pos, 127, 4, gold);
      continue;
    }
    for (const sign of [-1, 1])
      path(
        c,
        [
          [pos, 127 + sign * 6],
          [pos, 127 + sign * 66],
        ],
        ink,
        5,
      );
  }
  // Locally normalized, cycle-averaged power density follows |E|².
  for (let k = 0; k < 21; k++) {
    const u = (k + 0.5) / 21;
    const power = pulse(x / 100 - 2 * u) ** 2;
    const left = 66 + 648 * u - 12;
    arrow(c, left, 204, left + 25 * power, 204, gold, 2.6);
  }
  const px = 125 + x;
  for (let i = 0; i <= 6; i++) {
    path(
      c,
      [
        [125 + i * 100, 222],
        [125 + i * 100, 404],
      ],
      grid,
    );
    text(c, i * 100 + '', 125 + i * 100, 430, soft);
  }
  text(c, 't / ns', 60, 430, soft);
  const bits = received(x, m);
  for (const i of [0, 1]) {
    const y = 286 + 108 * i,
      ink = i ? gold : mint;
    text(c, i ? '接收' : '发射', 60, y - 25, ink, 'center', 21);
    const v = (k: number) => (i && m ? 0 : pulse(k / 100 - 2 * i));
    path(
      c,
      [
        [125, y],
        [725, y],
      ],
      grid,
      2,
    );
    const curve = (k: number): Point => [125 + k, y - 48 * v(k)];
    path(
      c,
      samples(420, (k) => curve(600 * k)),
      ink + '55',
      2,
    );
    path(
      c,
      samples(420, (k) => curve(x * k)),
      ink,
      3,
    );
    lamp(c, ...curve(x), ink);
    message.forEach((bit, j) => {
      const k = 50 + j * 100 + i * 200;
      text(c, i ? bits[j] : String(bit), 125 + k, y - 63, i ? gold : mint, 'center', 21);
      if (i && k <= x) dot(c, ...curve(k), 4, inkText);
    });
  }
  path(
    c,
    [
      [px, 212],
      [px, 403],
    ],
    inkText,
    1.6,
    '',
    [4, 4],
  );
};
const terms: Frame = (c, x) => {
  pair(c, '横向电场相量', '各项相对幅度');
  const { re, im } = near(x),
    k = 151 / Math.max(1, 1 - re, hypot(re, im));
  axis(c, 197, 235, 156);
  arrow(c, 197, 235, 197 + k, 235, mint, 4);
  arrow(c, 197, 235, 197 - (1 - re) * k, 235, blue, 4);
  arrow(c, 197, 235, 197, 235 - k * im, gold, 4);
  path(
    c,
    [
      [197 + k * re, 235],
      [197 + k * re, 235 - k * im],
      [197, 235 - k * im],
    ],
    inkText,
    1,
    '',
    [5, 6],
  );
  arrow(c, 197, 235, 197 + k * re, 235 - k * im, inkText, 2);
  lamp(c, 197 + k * re, 235 - k * im, inkText);
  text(c, '深蓝  ·  合成场', 197, 424, inkText);
  bar(c, 142, '1/r      辐射', k / 151, mint);
  bar(c, 253, '1/r²     感应', k / 151 / x, gold);
  bar(c, 364, '1/r³     静电', k / 151 / x ** 2, blue);
};
const polar: Frame = (c, x, m) => {
  pair(c, '沿接收轴投影', '相对读数');
  const a = x * rad,
    u = cos(a),
    v = sin(a),
    r = 151 / (1 + m),
    q = response(x, m);
  axis(c, 197, 235, 151);
  path(
    c,
    [
      [197 - 163 * v, 235 + 163 * u],
      [197 + 163 * v, 235 - 163 * u],
    ],
    soft,
    4,
  );
  arrow(c, 197, 235, 197, 235 - r, mint, 5);
  const px = 197 + r * u * v,
    py = 235 - r * u * u;
  path(
    c,
    [
      [197, 235 - r],
      [px, py],
    ],
    inkText,
    1.5,
    '',
    [5, 5],
  );
  arrow(c, 197, 235, px, py, gold, 3);
  lamp(c, px, py, gold);
  text(c, '来波电场', 110, 422, mint);
  text(c, '接收分量', 276, 422, gold);
  bar(c, 142, '入射场幅', 1 / (1 + m), mint);
  bar(c, 253, '端口电压', q, gold);
  bar(c, 364, '接收功率', q * q, inkText);
};
const dipole: Frame = (c, x, _, t) => {
  pair(c, '有符号电流', '归一化场幅');
  const h = 164;
  path(
    c,
    [
      [197, 235 - h],
      [197, 235 + h],
    ],
    inkText,
    4,
  );
  for (const s of [-1, 1]) {
    const points = samples(120, (k) => [197 + 132 * wire(x, k), 235 + s * k * h]);
    path(c, [[197, 235], ...points], mint, 0, mint + '21');
    path(c, points, mint, 2.8);
    for (let k = 0; k < 13; k++) {
      const z = k / 13;
      dot(c, 197, 235 + s * h * z - 5 * wire(x, z) * sin(t * tau), 3.6, gold);
    }
  }
  text(c, '轴向坐标按线长缩放', 197, 429);
  axis(c, 583, 235, 156);
  const max = Math.max(...Array.from({ length: 721 }, (_, i) => cut(x, (i * PI) / 720)));
  path(
    c,
    samples(1000, (k) => {
      const a = k * tau,
        r = (156 * cut(x, a)) / max;
      return [583 + r * sin(a), 235 - r * cos(a)];
    }),
    gold,
    2.5,
    gold + '23',
  );
  text(c, '竖直轴  ·  振子方向', 583, 429);
};
const aperture: Frame = (c, x, _, t) => {
  pair(c, '复场累加轨迹', '归一化场幅');
  const a = (s: number): Point => {
    const [u, v] = arc(x, s);
    return [118 + 230 * u, 309 - 230 * v];
  };
  path(
    c,
    [
      [42, 309],
      [351, 309],
    ],
    grid,
  );
  path(
    c,
    [
      [118, 67],
      [118, 389],
    ],
    grid,
  );
  path(c, samples(400, a), mint, 3);
  arrow(c, ...a(0), ...a(1), gold, 3);
  lamp(c, ...a(0), inkText);
  lamp(c, ...a(1), gold);
  lamp(c, ...a(t), mint);
  text(c, '橙色弦长  =  合成场幅', 197, 418, gold);
  const b = (s: number): Point => [431 + 99 * s, 366 - 265 * hypot(...arc(s, 1))];
  for (let i = 0; i <= 3; i++) {
    path(
      c,
      [
        [431 + i * 99, 101],
        [431 + i * 99, 366],
      ],
      grid,
    );
    text(c, i + '', 431 + i * 99, 392);
  }
  path(
    c,
    [
      [431, 366],
      [728, 366],
    ],
    soft,
  );
  path(
    c,
    samples(450, (k) => b(3 * k)),
    gold,
    3,
  );
  path(c, [b(x), [b(x)[0], 366]], inkText, 1.4);
  lamp(c, ...b(x), inkText);
  text(c, 'Δ / λ', 580, 430);
};
const feed: Frame = (c, x) => {
  text(c, '贴片主模  ·  电场分布', 390, 38, inkText, 'center', 22);
  for (let i = 0; i < 300; i++) {
    const e = cos((PI * i) / 300);
    c.fillStyle =
      (e > 0 ? mint : blue) +
      Math.round(abs(e) * 170 + 10)
        .toString(16)
        .padStart(2, '0');
    c.fillRect(90 + 2 * i, 78, 2, 156);
  }
  c.strokeStyle = soft;
  c.strokeRect(90, 78, 600, 156);
  text(c, '+', 128, 156, inkText, 'center', 36);
  text(c, '−', 652, 156, inkText, 'center', 36);
  path(
    c,
    [
      [90, 332],
      [690, 332],
    ],
    soft,
  );
  path(
    c,
    [
      [390, 68],
      [390, 414],
    ],
    soft,
    1,
    '',
    [5, 5],
  );
  path(
    c,
    samples(180, (k) => [90 + 600 * k, 332 - 67 * cos(PI * k)]),
    mint,
    3,
  );
  const a = 90 + x * 600;
  path(
    c,
    [
      [a, 77],
      [a, 332 - 67 * cos(PI * x)],
    ],
    gold,
    2,
  );
  lamp(c, a, 156, gold);
  dot(c, a, 156, 13, gold, 3);
  lamp(c, a, 332 - 67 * cos(PI * x), gold);
  text(c, '馈点', a + 22, 155, gold, 'left', 21);
  text(c, '0', 90, 430);
  text(c, 'L / 2', 390, 430);
  text(c, 'L', 690, 430);
};
const cloud: Frame = (c, x) => {
  pair(c, '双通道样本', '正交方向上的方差');
  const a = sqrt(1 + x),
    b = sqrt(1 - x);
  for (const s of [-1, 1])
    path(
      c,
      [
        [43, 235 + s * 154],
        [351, 235 - s * 154],
      ],
      grid,
    );
  path(
    c,
    [
      [43, 235],
      [351, 235],
    ],
    soft,
  );
  path(
    c,
    [
      [197, 81],
      [197, 389],
    ],
    soft,
  );
  const coord = (u: number, v: number): Point => [197 + 29 * (u * a + v * b), 235 - 29 * (u * a - v * b)];
  for (let i = 0; i < 780; i++) {
    const r = sqrt(-2 * Math.log((i + 0.5) / 780)),
      k = i * 2.399963;
    dot(c, ...coord(r * cos(k), r * sin(k)), 2.25, mint + 'ae');
  }
  path(
    c,
    samples(200, (k) => coord(2 * cos(tau * k), 2 * sin(tau * k))),
    inkText,
    1.5,
  );
  arrow(c, 197, 235, ...coord(2, 0), gold, 3);
  arrow(c, 197, 235, ...coord(0, 2), blue, 3);
  bar(c, 181, '和通道   (X + Y) / √2', (1 + x) / 2, gold);
  bar(c, 324, '差通道   (X − Y) / √2', (1 - x) / 2, blue);
  text(c, '满刻度  2', 581, 408);
};
const seaPath: Frame = (c, x) => {
  pair(c, '海面双径示意', '复场相加');
  station(c, 57, 328, mint, 167);
  station(c, 337, 328, inkText, 167);
  for (let i = 0; i < 11; i++)
    path(
      c,
      samples(120, (k) => [27 + 339 * k, 328 + i * 7 + 2 * sin(34 * k + i)]),
      i ? grid : soft,
    );
  path(
    c,
    [
      [57, 161],
      [337, 161],
    ],
    mint,
    3,
  );
  path(
    c,
    [
      [57, 161],
      [197, 328],
      [337, 161],
    ],
    gold,
    3,
  );
  text(c, '直达', 197, 136, mint);
  text(c, '反射', 197, 273, gold);
  axis(c, 612, 235, 140);
  const { re, im } = sea(x),
    p = 452 + 160 * re,
    q = 235 - 160 * im;
  dot(c, 612, 235, 128, grid, 1.5);
  arrow(c, 452, 235, 612, 235, mint, 6);
  arrow(c, 612, 235, p, q, gold, 4);
  arrow(c, 452, 235, p, q, inkText, 2);
  lamp(c, p, q, inkText);
  text(c, '深蓝  ·  合成场', 583, 422, inkText);
};
const storm: Frame = (c, x, _, t) => {
  const g = rain(x);
  for (let i = 0; i < 4; i++)
    path(
      c,
      [
        [0, 246],
        ...samples(280, (k) => [
          W * k,
          179 + i * 17 + 18 * sin(13 * k + i) + 7 * sin(k * 31 + i) + 4 * sin(k * 77),
        ]),
        [W, 246],
      ],
      grid,
      1,
      ['#b6d5ef', '#cfe3f4', '#dfedf8', '#f2f7fb'][i],
    );
  for (let i = 0; i < 6 * x; i++) {
    const a = (i * 107.33) % W,
      b = 246 * ((t * 2 + i * 0.618) % 1);
    path(
      c,
      [
        [a, b],
        [a + 3, b - 10],
      ],
      mint + '56',
      1.4,
    );
  }
  station(c, 89, 215, mint, 120);
  station(c, 691, 215, gold, 120);
  path(
    c,
    [
      [89, 95],
      [691, 95],
    ],
    mint,
    2,
  );
  text(c, '20 GHz    ·    2 km', 390, 61, inkText, 'center', 23);
  const line = (u: number): Point => [89 + 602 * u, 398 - 128 * 10 ** ((-g * 2 * u) / 10)];
  path(
    c,
    [
      [89, 270],
      [89, 398],
      [691, 398],
    ],
    soft,
  );
  path(
    c,
    [
      [89, 385.2],
      [691, 385.2],
    ],
    gold,
    1.5,
    '',
    [7, 7],
  );
  text(c, '10%', 77, 385, gold, 'right');
  text(c, '100%', 77, 270, mint, 'right');
  path(c, samples(300, line), mint, 3);
  lamp(c, ...line(1), inkText);
  for (let i = 0; i <= 2; i++) text(c, i + ' km', 89 + i * 301, 427);
};
const echoes: Frame = (c, x, m) => {
  const code = decode(x, m).raw;
  const row = (y: number, name: string, fn: (t: number) => number, color: string) => {
    text(c, name, 32, y - 12, color, 'left', 21);
    path(
      c,
      [
        [148, y],
        [736, y],
      ],
      grid,
    );
    path(
      c,
      samples(600, (k) => [148 + k * 588, y - 55 * fn(k * 6)]),
      color,
      3,
    );
  };
  for (let i = 0; i <= 6; i++) {
    path(
      c,
      [
        [148 + 98 * i, 42],
        [148 + 98 * i, 399],
      ],
      grid,
    );
    text(c, i + '', 148 + 98 * i, 428);
  }
  text(c, 't / T', 66, 428);
  row(102, '直达', pulse, mint);
  row(211, '回波', (u) => (m ? -0.7 : 0.7) * pulse(u - x), blue);
  row(351, '叠加', (u) => echoAt(u, x, m), gold);
  for (const s of [-1, 1])
    path(
      c,
      [
        [148, 351 + s * 27.5],
        [736, 351 + s * 27.5],
      ],
      soft,
      1,
      '',
      [4, 6],
    );
  message.forEach((b, i) => {
    const pos = 197 + i * 98;
    text(c, String(b), pos, 25, mint, 'center', 22);
    const ink = b === +code[i] ? inkText : '#b3332c';
    lamp(c, pos, 351 - 55 * echoAt(i + 0.5, x, m), ink);
    text(c, code[i], pos, 401, ink, 'center', 22);
  });
};
const frames: Record<ActiveChapter, Frame> = {
  1: transit,
  2: terms,
  3: polar,
  4: dipole,
  5: plates[5],
  6: aperture,
  7: feed,
  8: cloud,
  9: seaPath,
  10: storm,
  11: plates[11],
  12: echoes,
};
export function draw(c: C, ch: ActiveChapter, x: number, m: number, t: number) {
  if (ch === 5 || ch === 11) return frames[ch](c, x, m, t);
  c.save();
  c.scale(c.canvas.width / W, c.canvas.height / H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  back(c);
  frames[ch](c, x, m, t);
  c.restore();
}
