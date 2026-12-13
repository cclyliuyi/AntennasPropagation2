import { Fragment, type ReactNode } from 'react';
import { cut, arc } from '../journey/physics.ts';
import { rad, tau } from '../field/models.ts';
import type { Inquiry } from '../../data/inquiries.ts';
const { sin, cos, PI, sqrt, hypot, abs } = Math;
const green = 'var(--sc-teal, #0f6b67)',
  gold = 'var(--sc-copper, #b84b18)',
  pale = 'var(--sc-ink, #173a3b)',
  fine = 'var(--sc-grid, rgba(19, 63, 64, 0.18))',
  copperDeep = 'var(--sc-copper-deep, #8f3b13)',
  copperLight = 'var(--sc-copper-light, #f4ba86)',
  dotBg = 'var(--sc-dot-bg, #fffcf7)',
  greenSoft = 'var(--sc-teal-soft, rgba(15, 107, 103, 0.12))',
  goldSoft = 'var(--sc-copper-soft, rgba(184, 75, 24, 0.12))';
type Point = [number, number];
const point = (a: number, r: number, cx = 124, cy = 107): Point => [cx + r * sin(a), cy - r * cos(a)];
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const curve = (f: (u: number) => Point, ink = green, n = 200, fill = 'none') => (
  <polyline
    points={seq(n + 1)
      .map((i) => f(i / n).join(','))
      .join(' ')}
    fill={fill}
    stroke={ink}
    strokeWidth="2.5"
  />
);
const line = (a: Point, b: Point, color = fine, width = 1.5, dash = '') => (
  <line
    x1={a[0]}
    y1={a[1]}
    x2={b[0]}
    y2={b[1]}
    stroke={color}
    strokeWidth={width}
    strokeDasharray={dash}
  />
);
const dot = ([cx, cy]: Point, fill = gold, r = 4) => <circle {...{ cx, cy, fill, r }} />;
const label = (x: number, y: number, s: string, color = pale) => (
  <text x={x} y={y} textAnchor="middle" fill={color}>
    {s}
  </text>
);
const ring = (cx: number, cy: number, r: number) => (
  <circle {...{ cx, cy, r }} stroke={fine} fill="none" />
);
function pointer(a: Point, b: Point, color = gold) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (hypot(b[0] - a[0], b[1] - a[1]) < 9) return line(a, b, color, 3);
  return (
    <>
      {line(a, b, color, 3)}
      <path
        transform={'translate(' + b.join(' ') + ') rotate(' + angle / rad + ')'}
        d="M1 0L-10 -5L-10 5Z"
        fill={color}
      />
    </>
  );
}
const plates: Record<string, (x: number, y: number) => ReactNode> = {
  '1.3': (x, y) => {
    const a = x * rad,
      o: Point = [124, 107],
      v: Point = [124, 24],
      s = point(a, 83 * cos(a));
    return (
      <>
        {ring(...o, 83)}
        {line(point(a, -92), point(a, 92), pale, 1.5, '5 5')}
        {/* Physical miniature vertical dipole rod at center */}
        {line([124, 83], [124, 102], copperDeep, 5)}
        {line([124, 112], [124, 131], copperDeep, 5)}
        {line([124, 83], [124, 102], copperLight, 1.6)}
        {line([124, 112], [124, 131], copperLight, 1.6)}
        {pointer(o, v, green)}
        {pointer(s, v, gold)}
        {dot(o, dotBg, 4.5)}
        {dot(o, pale, 2.5)}
        {label(363, 56, '横向加速度分量  a⊥ = a·sinθ', green)}
        {line([273, 78], [455, 78], fine, 9)}
        {line([273, 78], [273 + 182 * sin(a), 78], green, 9)}
        {label(363, 136, '远区相对强度  U ∝ sin²θ', gold)}
        {line([273, 158], [455, 158], fine, 9)}
        {line([273, 158], [273 + 1.82 * y, 158], gold, 9)}
        {label(124, 224, '振子电荷加速度 a 与观测视线')}
        {label(363, 224, '当前 θ = ' + x + '°', gold)}
      </>
    );
  },
  '2.5': (x, y) => {
    const a = x * rad;
    return (
      <>
        {line([28, 55], [472, 55])}
        {line([28, 157], [472, 157])}
        {curve((u) => [28 + 444 * u, 55 - 32 * cos(tau * u)])}
        {curve((u) => [28 + 444 * u, 55 - 32 * cos(tau * u - a)], gold)}
        {curve((u) => [28 + 444 * u, 157 - 26 * (cos(a) + cos(2 * tau * u - a))], pale)}
        {line([28, 157 - 26 * y], [472, 157 - 26 * y], gold, 2.5, '8 5')}
        {label(112, 228, '电场 E / 磁场 H', green)}
        {label(276, 228, '瞬时坡印廷能流 S(t)')}
        {label(412, 228, '周期均值', gold)}
      </>
    );
  },
  '3.3': (x) => {
    const a = x * rad,
      o: Point = [124, 107],
      v: Point = [124 + 87 * cos(a), 107 - 43.5 * sin(a)],
      ca = cos(a),
      sa = sin(a);
    return (
      <>
        {ring(...o, 87)}
        <ellipse cx="124" cy="107" rx="87" ry="43.5" fill="none" stroke={green} strokeWidth="2.5" />
        {line([22, 107], [226, 107])}
        {line([124, 8], [124, 205])}
        {/* Physical copper receiving dipole antenna arms with central feed gap */}
        {line([124 - 92 * ca, 107 + 92 * sa], [124 - 9 * ca, 107 + 9 * sa], copperDeep, 6)}
        {line([124 + 9 * ca, 107 - 9 * sa], [124 + 92 * ca, 107 - 92 * sa], copperDeep, 6)}
        {line([124 - 92 * ca, 107 + 92 * sa], [124 - 9 * ca, 107 + 9 * sa], copperLight, 2)}
        {line([124 + 9 * ca, 107 - 9 * sa], [124 + 92 * ca, 107 - 92 * sa], copperLight, 2)}
        {dot(o, dotBg, 6)}
        <circle cx="124" cy="107" r="6" fill="none" stroke={gold} strokeWidth="1.5" />
        {ring(366, 107, 87)}
        {line([266, 107], [466, 107])}
        {line([366, 8], [366, 205])}
        {line([366, 107], [242 + v[0], 107], green, 4)}
        {line([242 + v[0], 107], [242 + v[0], v[1]], gold, 4)}
        {pointer([366, 107], [242 + v[0], v[1]], pale)}
        {label(124, 225, '迎面椭圆波与接收偶极子 (ψ=' + x + '°)')}
        {label(366, 225, '端口复电压的正交分量')}
      </>
    );
  },
  '4.1': (x, y) => {
    const a = x * rad;
    return (
      <>
        {/* Copper half-wave dipole conductor with central feed gap */}
        {line([101, 20], [101, 101], copperDeep, 6)}
        {line([101, 115], [101, 196], copperDeep, 6)}
        {line([101, 20], [101, 101], copperLight, 2)}
        {line([101, 115], [101, 196], copperLight, 2)}
        {dot([101, 108], dotBg, 5.5)}
        <circle cx="101" cy="108" r="5.5" fill="none" stroke={gold} strokeWidth="1.5" />
        {curve((u) => [101 + 79 * sin(PI * u), 20 + 176 * u])}
        {seq(11).map((i) => (
          <Fragment key={i}>
            {line([101, 20 + 17.6 * i], [101 + 79 * sin((PI * i) / 10), 20 + 17.6 * i], green, 1.4)}
          </Fragment>
        ))}
        {ring(356, 108, 94)}
        {line([356, 10], [356, 206])}
        {curve((u) => point(tau * u, 94 * cut(0.5, tau * u), 356, 108), gold, 360, goldSoft)}
        {line([356, 108], point(a, 95, 356, 108), pale, 1.5, '4 4')}
        {dot(point(a, 94 * y, 356, 108))}
        {label(126, 225, '半波铜振子与驻波电流', green)}
        {label(356, 225, '远区 E 面方向图', gold)}
      </>
    );
  },
  '5.3': (x) => {
    let sx = 0,
      sy = 0;
    const pts: Point[] = [[0, 0]];
    for (let n = 0; n < 8; n++) {
      sx += cos(n * x * rad);
      sy -= sin(n * x * rad);
      pts.push([sx, sy]);
    }
    const px = pts.map((p) => p[0]),
      py = pts.map((p) => p[1]);
    const w = Math.max(...px) - Math.min(...px),
      h = Math.max(...py) - Math.min(...py);
    const scale = Math.min(68, 424 / w, 168 / h);
    const xy = pts.map(([a, b]): Point => [
      250 + (a - Math.min(...px) - w / 2) * scale,
      105 + (b - Math.min(...py) - h / 2) * scale,
    ]);
    return (
      <>
        {seq(8).map((i) => (
          <Fragment key={i}>
            {pointer(xy[i], xy[i + 1], green)}
            {dot(xy[i], green, 3)}
          </Fragment>
        ))}
        {line(xy[0], xy[8], gold, 2, '5 5')}
        {dot(xy[0], pale, 7)}
        {dot(xy[8])}
        {label(128, 224, '八个单位相量', green)}
        {label(368, 224, '首尾连线为 S', gold)}
      </>
    );
  },
  '6.2': (x) => {
    // Isotropic scale keeps phasor lengths and circle geometry comparable.
    const p = (s: number): Point => {
      const [a, b] = arc(x, s);
      return [308 + 122 * a, 109 - 122 * b];
    };
    return (
      <>
        {seq(13).map((i) => (
          <Fragment key={i}>
            {line([18 + i * 17, 57], [18 + i * 17, 164])}
            {pointer(
              [18 + i * 17, 110],
              point(PI / 2 - (tau * x * i) / 12, 27, 18 + i * 17, 110),
              green,
            )}
          </Fragment>
        ))}
        {line([254, 110], [478, 110])}
        {line([308, 13], [308, 201])}
        {curve(p)}
        {line(p(0), p(1), gold, 3)}
        {dot(p(0), pale, 6)}
        {dot(p(1))}
        {label(125, 225, '口径上的相位', green)}
        {label(360, 225, '积分轨迹与合成场', gold)}
      </>
    );
  },
  '7.4': (x, y) => {
    const a = 38 + 424 * x;
    return (
      <>
        {seq(106).map((i) => (
          <rect
            key={i}
            x={38 + i * 4}
            y="21"
            width="4.2"
            height="68"
            fill={i < 53 ? green : gold}
            opacity={0.1 + 0.65 * abs(cos((PI * i) / 106))}
          />
        ))}
        {line([38, 157], [462, 157])}
        {line([250, 10], [250, 206], pale, 1, '5 5')}
        {curve((u) => [38 + 424 * u, 157 - 45 * cos(PI * u)])}
        {line([a, 13], [a, 157 - 45 * sqrt(y / 200)], gold, 2)}
        {dot([a, 55], gold, 7)}
        {dot([a, 157 - 45 * sqrt(y / 200)])}
        {label(75, 225, '馈入边')}
        {label(250, 225, '中心节点')}
        {label(426, 225, '另一边')}
      </>
    );
  },
  '8.1': (x, y) => {
    const a = sqrt(1 + x),
      b = sqrt(y);
    return (
      <>
        {line([28, 109], [220, 109])}
        {line([124, 13], [124, 205])}
        {curve(
          (u) => [
            124 + 57 * (a * cos(tau * u) + b * sin(tau * u)),
            109 - 57 * (a * cos(tau * u) - b * sin(tau * u)),
          ],
          green,
          160,
          greenSoft,
        )}
        {pointer([124, 109], [124 + 57 * a, 109 - 57 * a], green)}
        {pointer([124, 109], [124 + 57 * b, 109 + 57 * b])}
        {label(365, 63, '强模态   1 + |ρ|', green)}
        {line([274, 83], [458, 83], fine, 9)}
        {line([274, 83], [274 + 92 * (1 + x), 83], green, 9)}
        {label(365, 143, '弱模态   1 − |ρ|', gold)}
        {line([274, 163], [458, 163], fine, 9)}
        {line([274, 163], [274 + 92 * y, 163], gold, 9)}
        {label(250, 225, '相位对齐后，椭圆半轴为标准差')}
      </>
    );
  },
  '9.3': (x, y) => {
    const u = x / 10,
      a = 25 + 450 * u,
      b = 109 - 5 * y;
    return (
      <>
        {line([25, 109], [475, 109])}
        <ellipse
          cx="250"
          cy="109"
          rx="225"
          ry={5 * sqrt(250)}
          fill={greenSoft}
          stroke={green}
          strokeWidth="2"
        />
        {line([25, 109], [a, b], pale, 2)}
        {line([a, b], [475, 109], pale, 2)}
        {line([a, b], [a, 109], gold, 3)}
        {dot([a, b])}
        {dot([25, 109], green)}
        {dot([475, 109], green)}
        {label(250, 225, '金线为第一带半径，纵向放大', gold)}
      </>
    );
  },
  '10.5': (x, y) => {
    const k = 0.16,
      a = x * rad,
      o: Point = [49, 188],
      v: Point = [49 + k * y * cos(a), 188 - k * y * sin(a)];
    const surface = (r: number, u: number): Point => [
      49 + r * k * sin(u),
      188 + 6371 * k - r * k * cos(u),
    ];
    return (
      <>
        {curve((u) => surface(6371, 0.28 * u), green)}
        {curve((u) => surface(6971, 0.46 * u), pale)}
        {line(o, [483, 188], fine, 1.5, '5 4')}
        {line(o, v, gold, 3)}
        {dot(o, green, 6)}
        {dot(v, gold, 6)}
        {label(83, 61, '轨道')}
        {label(394, 223, '当地水平线')}
        {label(218, 38, '星地斜距', gold)}
      </>
    );
  },
  '11.3': (x) => {
    const a = x * rad;
    return (
      <>
        {ring(125, 112, 91)}
        {line([125, 15], [125, 205], pale, 1.5, '5 5')}
        {pointer([125, 112], point(a, 91, 125, 112), green)}
        {line(point(a, 91, 125, 112), [125, 112 - 91 * cos(a)], fine, 1.5, '4 4')}
        {line([125, 112], [125, 112 - 91 * cos(a)], gold, 3)}
        {label(125, 227, '法向投影 cos i', gold)}
        {curve((u) => [274 + 188 * u, 193 - 57 / cos(70 * rad * u)])}
        {dot([274 + (188 * x) / 70, 193 - 57 / cos(a)])}
        {line([274, 193], [462, 193])}
        {label(367, 227, '频率上限随角度变化')}
      </>
    );
  },
  '12.3': (x, y) => {
    const span = Math.max(5, 1.85 * y),
      d = (448 * y) / span;
    return (
      <>
        {line([26, 176], [474, 176])}
        {curve((u) => [26 + 448 * u, 176 - 128 * squareCos(PI * x * span * u)])}
        {seq(2).map((i) => (
          <Fragment key={i}>
            {dot([26 + d * (i + 0.5), 176])}
            {line([26 + d * (i + 0.5), 24], [26 + d * (i + 0.5), 176], fine, 1, '4 4')}
          </Fragment>
        ))}
        {line([26 + d / 2, 23], [26 + 1.5 * d, 23], gold, 2)}
        {dot([26 + d / 2, 23])}
        {dot([26 + 1.5 * d, 23])}
        {label(447, 29, 'Δf', gold)}
        {seq(5).map((i) => (
          <Fragment key={i}>
            {label(26 + i * 112, 200, Number(((span * i) / 4).toPrecision(3)) + '')}
          </Fragment>
        ))}
        {label(250, 233, '等幅同相起点　频率 / MHz')}
      </>
    );
  },
};
function squareCos(a: number) {
  return cos(a) ** 2;
}
export const highlights = Object.keys(plates);
function chords(x: number, n: number, cx: number) {
  const a = n * x * rad;
  const origin: Point = [cx, 104],
    end: Point = [cx + 83 * cos(a), 104 - 83 * sin(a)],
    one: Point = [cx + 83, 104];
  return (
    <>
      {ring(...origin, 83)}
      {pointer(origin, one, pale)}
      {pointer(origin, end, green)}
      {line(one, end, gold, 3)}
      {dot(one, pale, 5)}
      {dot(end, gold, 3)}
      {label(
        cx,
        222,
        (n === 1 ? '|1 − z|' : '|1 − z⁸|') + ' = ' + Number((2 * abs(sin(a / 2))).toFixed(3)),
        gold,
      )}
    </>
  );
}
export function Plate({ q, x, step }: { q: Inquiry; x: number; step: number }) {
  if (q.id === '5.3' && step === 1)
    return (
      <svg viewBox="0 0 500 244" role="img" aria-label="分母与分子的单位圆弦长">
        {chords(x, 1, 125)}
        {chords(x, 8, 375)}
      </svg>
    );
  return (
    <svg viewBox="0 0 500 244" aria-label={q.question + ' 图解'} role="img">
      {plates[q.id](x, q.evaluate(x))}
    </svg>
  );
}
