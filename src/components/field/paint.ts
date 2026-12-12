import { arrayField, beam, edgeField, projection, rad, ray, tau } from './models.ts';
type C = CanvasRenderingContext2D;
type Point = [number, number];
export const W = 780,
  H = 460;
const { sin, cos, PI, hypot, abs } = Math;
const gold = '#ffbf78',
  mint = '#80ead9',
  white = '#ecf6eb',
  soft = '#a9c9c4',
  blue = '#aebffe',
  grid = '#a5dbdb34';
function path(c: C, points: Point[], ink: string, width = 1, fill = '', dash: number[] = []) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (width) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }
}
function dot(c: C, x: number, y: number, r: number, ink: string, line = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke();
  } else {
    c.fillStyle = ink;
    c.fill();
  }
}
function glow(c: C, x: number, y: number, r: number, ink: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, ink);
  g.addColorStop(1, ink.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function arrow(c: C, x: number, y: number, a: number, b: number, ink: string, w = 2) {
  const l = hypot(a - x, b - y);
  if (l < 1) return;
  const u = (a - x) / l,
    v = (b - y) / l,
    s = Math.min(11, l * 0.6);
  path(
    c,
    [
      [x, y],
      [a - s * 0.6 * u, b - s * 0.6 * v],
    ],
    ink,
    w,
  );
  path(
    c,
    [
      [a, b],
      [a - s * u + s * 0.42 * v, b - s * v - s * 0.42 * u],
      [a - s * u - s * 0.42 * v, b - s * v + s * 0.42 * u],
    ],
    ink,
    0,
    ink,
  );
}
function text(
  c: C,
  s: string,
  x: number,
  y: number,
  ink = soft,
  align: CanvasTextAlign = 'center',
  size = 18,
) {
  c.font = '500 ' + size + 'px "IBM Plex Mono","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = ink;
  c.fillText(s, x, y);
}
function samples(n: number, fn: (t: number) => Point): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n));
}
function gridDots(c: C) {
  c.fillStyle = '#c5ebde26';
  for (let y = 10; y < H; y += 20) for (let x = 10; x < W; x += 20) c.fillRect(x, y, 1.3, 1.3);
}
function back(c: C) {
  c.fillStyle = '#08252c';
  c.fillRect(0, 0, W, H);
  glow(c, 390, 172, 490, '#1f63616a');
  gridDots(c);
}
// A symmetric angular mask is independent of phase. Draw the radial phase
// once per frame and multiply by this mask, avoiding seams between sectors.
function radiationRenderer() {
  let mask: HTMLCanvasElement | undefined, layer: HTMLCanvasElement | undefined;
  return function radiation(c: C, x: number, m: number, t: number) {
    const cx = W / 2,
      cy = 230,
      R = 179;
    const at = (a: number, r: number): Point => [cx + r * sin(a), cy - r * cos(a)];
    // Signed far-zone field, weighted by the transverse projection in each direction.
    if (!m) {
      if (!mask || !layer) {
        mask = c.canvas.ownerDocument.createElement('canvas');
        layer = c.canvas.ownerDocument.createElement('canvas');
        mask.width = layer.width = W;
        mask.height = layer.height = H;
        const ctx = mask.getContext('2d')!,
          img = ctx.createImageData(W, H);
        for (let v = 0; v < H; v++)
          for (let u = 0; u < W; u++) {
            const dx = u + 0.5 - cx,
              dy = v + 0.5 - cy;
            img.data[(v * W + u) * 4 + 3] = Math.round((255 * abs(dx)) / hypot(dx, dy));
          }
        ctx.putImageData(img, 0, 0);
      }
      const g2 = layer.getContext('2d')!;
      const g = g2.createRadialGradient(cx, cy, 0, cx, cy, 447);
      for (let k = 0; k <= 300; k++) {
        const r = (447 * k) / 300;
        const field = cos(tau * (t - r / 59));
        const weight = Math.min(1, Math.max(0, (r - 30) / 55)) * Math.max(0, 1 - ((r - 80) / 367) ** 2);
        g.addColorStop(
          k / 300,
          (field > 0 ? 'rgba(95,231,212,' : 'rgba(255,183,113,') +
            weight * (0.035 + 0.49 * abs(field) ** 3) +
            ')',
        );
      }
      g2.clearRect(0, 0, W, H);
      g2.fillStyle = g;
      g2.fillRect(0, 0, W, H);
      g2.globalCompositeOperation = 'destination-in';
      g2.drawImage(mask, 0, 0);
      g2.globalCompositeOperation = 'source-over';
      c.drawImage(layer, 0, 0);
    }
    for (let r of [59, 119, R]) dot(c, cx, cy, r, grid, 1.1);
    for (let j = 0; j < 360; j += 5)
      path(c, [at(j * rad, R), at(j * rad, R + (j % 30 === 0 ? 10 : 4))], soft, 1);
    for (let a = 0; a < 360; a += 30) path(c, [[cx, cy], at(a * rad, R)], grid, 1, '', [3, 5]);
    if (!m)
      for (let j = 0; j < 7; j++) {
        const r = (j + t) * 59;
        for (let s of [-1, 1]) {
          c.save();
          c.globalAlpha = Math.min(1, r / 80) * Math.max(0, 1 - (r / 390) ** 2);
          path(
            c,
            samples(75, (k) => at(s * (0.12 + 0.76 * k) * PI, r)),
            '#88ecda9c',
            1.35,
          );
          path(
            c,
            samples(75, (k) => at(s * (0.18 + 0.64 * k) * PI, r + 29.5)),
            '#ffc08080',
            1,
          );
          c.restore();
        }
      }
    if (m) {
      for (let i = 1; i <= 7; i++) {
        path(
          c,
          samples(256, (k) => at(k * tau, (R * sin(k * tau) ** 2 * i) / 7)),
          i === 7 ? mint : '#8ddfc856',
          i === 7 ? 2.5 : 1,
          '#70d9b20a',
        );
      }
    }
    path(
      c,
      [
        [cx, 24],
        [cx, 436],
      ],
      soft,
      1,
      '',
      [5, 6],
    );
    text(c, '0°', cx, 19);
    text(c, '180°', cx, 440);
    text(c, '90°', 605, 230);
    text(c, '加速度轴', cx - 30, 24, soft, 'right', 17);
    const a = x * rad;
    const [px, py] = at(a, m ? R * sin(a) ** 2 : R);
    if (m) path(c, [[cx, cy], at(a, R)], gold, 1.2, '', [4, 5]);
    path(
      c,
      [
        [cx, cy],
        [px, py],
      ],
      gold,
      2,
    );
    path(
      c,
      samples(55, (k) => at(a * k, 52)),
      gold,
      1.5,
    );
    const E = sin(a) * cos(tau * (t - R / 59));
    if (!m) arrow(c, px, py, px + 64 * E * cos(a), py + 64 * E * sin(a), white, 3.2);
    glow(c, px, py, 24, '#ffc67c80');
    dot(c, px, py, 5, gold);
    const sy = m ? cy : cy + 12 * cos(tau * t);
    glow(c, cx, sy, 46, '#ffe0947a');
    dot(c, cx, sy, 8, white);
    dot(c, cx, sy, 13, '#ffecccb5', 1.2);
    text(c, m ? '强度  ∝  sin²θ' : 'r Eθ', 25, 35, white, 'left', 21);
    text(c, m ? '外轮廓为归一化强度' : '青 / 正　橙 / 负', 25, 65, soft, 'left', 17);
    if (m) dot(c, px, py, 6, gold);
    text(c, 'θ = ' + x + '°', 752, 425, gold, 'right', 22);
  };
}
function polarization(c: C, x: number, m: number, t: number) {
  for (const sense of [1, -1] as const) {
    const cx = sense === 1 ? 202 : 578,
      cy = 161,
      r = 130,
      ink = sense === 1 ? mint : blue;
    const p = projection(x, t * tau, sense),
      { u, v, voltage } = p;
    text(c, sense === 1 ? 'A   ↺' : 'B   ↻', cx, 28, ink, 'center', 22);
    path(
      c,
      [
        [cx - 164, cy],
        [cx + 164, cy],
      ],
      grid,
    );
    path(
      c,
      [
        [cx, cy - 108],
        [cx, cy + 108],
      ],
      grid,
    );
    for (let n = 1; n <= 4; n++) {
      c.beginPath();
      c.ellipse(cx, cy, (r * n) / 4, (r * n) / 8, 0, 0, tau);
      c.strokeStyle = n === 4 ? ink : '#9ec9c837';
      c.lineWidth = n === 4 ? 2 : 1;
      c.stroke();
    }
    path(
      c,
      [
        [cx - u * 138, cy + v * 138],
        [cx + u * 138, cy - v * 138],
      ],
      gold,
      2,
    );
    for (let i = 0; i < 36; i++) {
      const q = projection(x, t * tau - i * 0.039, sense);
      c.globalAlpha = (36 - i) / 60;
      dot(c, cx + r * q.ex, cy - r * q.ey, 3.5 - i * 0.06, ink);
    }
    c.globalAlpha = 1;
    const ax = cx + r * p.ex,
      ay = cy - r * p.ey,
      bx = cx + r * u * voltage,
      by = cy - r * v * voltage;
    path(
      c,
      [
        [ax, ay],
        [bx, by],
      ],
      white,
      1.4,
      '',
      [4, 4],
    );
    arrow(c, cx, cy, ax, ay, ink, 3);
    dot(c, cx, cy, 3, white);
    glow(c, bx, by, 18, '#ffca8277');
    dot(c, bx, by, 5.5, gold);
    const curve = (z: number): Point => {
      const val = projection(x, z * tau, sense).voltage;
      return [cx - 146 + 292 * z, (m ? 402 : 362) - (m ? 83 * val ** 2 : 46 * val)];
    };
    for (let i = 0; i <= 4; i++)
      path(
        c,
        [
          [cx - 146 + i * 73, 308],
          [cx - 146 + i * 73, 408],
        ],
        grid,
      );
    path(
      c,
      [
        [cx - 146, m ? 402 : 362],
        [cx + 146, m ? 402 : 362],
      ],
      soft,
    );
    path(c, samples(128, curve), ink, 2.5);
    const [tx, ty] = curve(t);
    path(
      c,
      [
        [tx, 307],
        [tx, 409],
      ],
      gold,
      1,
    );
    dot(c, tx, ty, 5, gold);
    text(c, m ? 'v²(t)' : 'v(t)', cx - 145, 432, ink, 'left');
    text(c, 'T', cx + 145, 432, soft, 'right');
    if (m)
      path(
        c,
        [
          [cx - 146, 402 - (83 * p.power) / 2],
          [cx + 146, 402 - (83 * p.power) / 2],
        ],
        white,
        1,
        '',
        [6, 5],
      );
  }
  path(
    c,
    [
      [390, 32],
      [390, 428],
    ],
    grid,
  );
}
function array(c: C, x: number, m: number, t: number) {
  const spacing = [0.5, 0.7, 0.9][m],
    b = beam(x, spacing);
  const cx = 390,
    cy = 333,
    R = 284;
  const at = (a: number, r: number): Point => [cx + r * sin(a), cy - r * cos(a)];
  for (let a = -90; a <= 90; a += 15) {
    path(c, [[cx, cy], at(a * rad, R)], grid);
    if (a % 30 === 0) text(c, (a === -90 ? '−90' : a) + '°', ...at(a * rad, R + 26));
  }
  for (let i = 1; i <= 4; i++)
    path(
      c,
      samples(144, (k) => at((k - 0.5) * PI, (R * i) / 4)),
      grid,
      1.3,
    );
  for (let a = -90; a <= 90; a += 1)
    path(c, [at(a * rad, R), at(a * rad, R + (a % 5 === 0 ? 8 : 3))], soft);
  const pts = samples(900, (k) => {
    const a = (k - 0.5) * PI;
    return at(a, R * arrayField(sin(a), b.u, spacing));
  });
  path(c, [[cx, cy], ...pts, [cx, cy]], mint, 2.3, '#69e9cf3a');
  for (const [a, color] of [
    [x, gold],
    [b.alias, blue],
  ] as const) {
    if (a === null) continue;
    const angle = a * rad;
    path(c, [[cx, cy], at(angle, R)], color, 1.6, '', [5, 5]);
    for (let i = 0; i < 6; i++) {
      const r = ((i + t) * R) / 6;
      const [px, py] = at(angle, r);
      const d = 8 + (12 * r) / R;
      c.globalAlpha = (1 - r / R) * 0.8 + 0.16;
      path(
        c,
        [
          [px - d * cos(angle), py - d * sin(angle)],
          [px + d * cos(angle), py + d * sin(angle)],
        ],
        color,
        2,
      );
    }
    c.globalAlpha = 1;
    glow(c, ...at(angle, R), 24, color + 'c0');
    dot(c, ...at(angle, R), 5, color);
  }
  path(
    c,
    [
      [45, 356],
      [735, 356],
    ],
    grid,
  );
  for (let i = 0; i < 12; i++) {
    const px = cx + (i - 5.5) * 64 * spacing,
      phi = -tau * i * spacing * b.u;
    dot(c, px, 391, 13, '#8ce3cb77', 1.4);
    dot(c, px, 391, 2, soft);
    path(
      c,
      [
        [px, 391],
        [px + 11 * cos(phi), 391 - 11 * sin(phi)],
      ],
      gold,
      2.3,
    );
  }
  text(c, '激励相位　·　12 元等幅线阵', cx, 434, soft);
  text(c, '主峰', 25, 30, gold, 'left');
  text(c, b.alias === null ? '' : '复制峰', 750, 30, blue, 'right');
}

// A single sampled complex field suffices for every phase in a cycle.
const edgeTable = Array.from({ length: 2801 }, (_, i) => edgeField((i - 1400) / 100, 0, 1));
function edgeRenderer() {
  const width = 390,
    height = 230,
    cut = 109;
  let cache = NaN,
    layer: HTMLCanvasElement | null = null;
  const re = new Float32Array(width * height),
    im = new Float32Array(width * height);
  return (c: C, x: number, m: number, t: number) => {
    layer ??= c.canvas.ownerDocument.createElement('canvas');
    if (layer.width !== width) {
      layer.width = width;
      layer.height = height;
    }
    const ctx = layer.getContext('2d')!;
    const pixels = ctx.createImageData(width, height);
    if (cache !== x) {
      cache = x;
      for (let i = 0; i < width; i++) {
        const d = (i - cut) / (345 - cut),
          angle = -tau * 6 * d,
          cr = cos(angle),
          si = sin(angle);
        for (let j = 0; j < height; j++) {
          const k = j * width + i;
          const nu = (x + (j - 119) / 26) / Math.sqrt(Math.max(d, 0.000001));
          const f =
            i <= cut || nu < -14
              ? { re: 1, im: 0 }
              : nu > 14
                ? { re: 0, im: 0 }
                : edgeTable[Math.round(nu * 100) + 1400];
          re[k] = f.re * cr - f.im * si;
          im[k] = f.re * si + f.im * cr;
        }
      }
    }
    const u = cos(tau * t),
      v = sin(tau * t);
    for (let i = 0; i < re.length; i++) {
      const amp = m ? re[i] ** 2 + im[i] ** 2 : re[i] * u - im[i] * v;
      const w = Math.min(1, abs(amp) * 0.78);
      pixels.data[4 * i] = 8 + (amp < 0 ? 221 : 82) * w;
      pixels.data[4 * i + 1] = 36 + (amp < 0 ? 130 : 186) * w;
      pixels.data[4 * i + 2] = 44 + (amp < 0 ? 50 : 150) * w;
      pixels.data[4 * i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    c.drawImage(layer, 0, 0, W, H);
    const edge = 238 - 52 * x;
    path(
      c,
      [
        [218, edge],
        [W, edge],
      ],
      white,
      1.5,
      '',
      [6, 6],
    );
    path(
      c,
      [
        [0, 238],
        [690, 238],
      ],
      gold,
      1.7,
      '',
      [7, 5],
    );
    path(
      c,
      [
        [218, H],
        [218, edge],
      ],
      '#09212a',
      10,
    );
    path(
      c,
      [
        [218, H],
        [218, edge],
      ],
      white,
      2.5,
    );
    dot(c, 218, edge, 5, white);
    dot(c, 690, 238, 11, '#0b2633');
    dot(c, 690, 238, 5, gold);
    c.shadowBlur = 6;
    c.shadowColor = '#051b21';
    text(c, '刃顶', 201, edge - 18, white, 'right');
    text(c, '接收点', 690, 209, white);
    text(c, '入射方向', 29, 55, white, 'left');
    arrow(c, 30, 82, 126, 82, white);
    text(c, '几何影界', 575, edge + 19, white, 'right', 17);
    text(c, m ? '亮度 ∝ 相对功率' : '瞬时场　青 / 正　橙 / 负', 752, 428, white, 'right', 17);
    c.shadowBlur = 0;
  };
}
function ion(c: C, x: number, m: number, t: number) {
  const r = ray(x, [8, 10, 14][m]);
  const ground = 405,
    h = 0.76;
  const extent = Math.max(650, Math.ceil(r.position(r.duration).x / 200) * 200);
  const sx = (v: number) => 84 + (v * 634) / extent;
  const sy = (z: number) => ground - h * z;
  for (let j = 0; j < 150; j++) {
    const u = (j * 137.039) % W,
      v = (j * 89.321) % (ground - 20);
    dot(c, u, v, j % 4 === 0 ? 1.3 : 0.65, '#c6e3e599');
  }
  for (let z = 100; z < 400; z++) {
    const n = 1 - ((z - 250) / 150) ** 2;
    c.fillStyle = 'rgba(84,186,190,' + 0.37 * n + ')';
    c.fillRect(0, sy(z), W, h + 0.35);
  }
  for (let z = 100; z <= 400; z += 10) {
    path(
      c,
      [
        [63, sy(z)],
        [W, sy(z)],
      ],
      z === 250 ? '#eed7a188' : '#bdffea21',
      1,
      '',
      [2, 6],
    );
  }
  for (const z of [0, 100, 250, 400]) text(c, '' + z, 55, sy(z), soft, 'right', 17);
  text(c, 'km', 52, 46, soft, 'right', 16);
  path(
    c,
    [
      [72, sy(455)],
      [72, ground],
    ],
    soft,
  );
  text(c, '电子密度峰', 755, sy(250) - 16, white, 'right', 17);
  const pt = (k: number): Point => {
    const p = r.position(k * r.duration);
    return [sx(p.x), sy(p.z)];
  };
  path(
    c,
    samples(160, (k) => [k * W, ground + 6 + 3 * sin(70 * k) + 1.2 * sin(k * 132)]),
    '#74bcb2',
    1,
    '#0e3038',
  );
  path(
    c,
    [
      [0, ground],
      [W, ground],
    ],
    mint,
    1.6,
  );
  for (let i = 0; i <= 4; i++)
    text(
      c,
      Math.round((i * extent) / 4) + (i === 4 ? ' km' : ''),
      sx((i * extent) / 4),
      435,
      soft,
      'center',
      16,
    );
  path(c, samples(300, pt), gold, 2.7);
  for (let j = 1; j < 38; j++) {
    if (t - j * 0.002 < 0) break;
    c.globalAlpha = 1 - j / 38;
    dot(c, ...pt(t - j * 0.002), 4, white);
  }
  c.globalAlpha = 1;
  glow(c, ...pt(t), 25, '#fff4b296');
  dot(c, ...pt(t), 5.5, white);
  if (r.turn !== null) {
    const [px, py] = pt(0.5);
    dot(c, px, py, 5, white);
    text(c, '转向 ' + r.turn.toFixed(0) + ' km', px, py - 23, white);
  }
  dot(c, ...pt(0), 6, gold);
  dot(c, ...pt(1), 5, gold);
  text(c, 'f  =  ' + [8, 10, 14][m] + ' MHz', 102, 43, gold, 'left', 21);
  text(
    c,
    r.kind === 'return' ? '折返' : r.kind === 'escape' ? '穿透' : '临界',
    752,
    43,
    white,
    'right',
    21,
  );
}
export function renderer(id: string) {
  const draw: Record<string, (c: C, x: number, m: number, t: number) => void> = {
    '1.3': radiationRenderer(),
    '3.3': polarization,
    '5.6': array,
    '9.5': edgeRenderer(),
    '11.3': ion,
  };
  const fn = draw[id];
  return (c: C, x: number, m: number, t: number) => {
    c.save();
    c.scale(c.canvas.width / W, c.canvas.height / H);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    back(c);
    fn(c, x, m, t);
    c.restore();
  };
}

export {path,dot,glow,arrow,text,samples,back,gold,mint,white,soft,blue,grid};
export type {C,Point};
