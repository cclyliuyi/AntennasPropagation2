import { arrayField, beam, edgeField, kinkFieldPoint, projection, rad, ray, tau } from './models.ts';
import type { PlateSetting } from './stories.ts';
type C = CanvasRenderingContext2D;
type Point = [number, number];
type Painter = (c: C, x: number, mode: number, t: number, reference?: PlateSetting) => void;
export const W = 780,
  H = 460;
const { sin, cos, PI, hypot, abs } = Math;
const gold = '#af5012',
  mint = '#087979',
  inkText = '#173853',
  soft = '#4c677c',
  blue = '#314f9a',
  trace = '#77499b',
  grid = '#96b2c47d';

// Reference marks share the live diagram's scale and clock. Only compare the
// quantity in view (a voltage curve with a voltage curve, never with power).
function referenceLine(c: C, points: Point[]) {
  path(c, points, '#ffffffd0', 4, '', [7, 6]);
  path(c, points, trace, 2, '', [7, 6]);
}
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
const FONT_STACK = '"IBM Plex Mono","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
function text(
  c: C,
  s: string,
  x: number,
  y: number,
  ink = soft,
  align: CanvasTextAlign = 'center',
  size = 18,
) {
  c.font = `500 ${size}px ${FONT_STACK}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = ink;
  c.fillText(s, x, y);
}
function samples(n: number, fn: (t: number) => Point): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n));
}
function gridDots(c: C) {
  c.fillStyle = '#adc5d16e';
  for (let y = 10; y < H; y += 20) for (let x = 10; x < W; x += 20) c.fillRect(x, y, 1.3, 1.3);
}
function back(c: C) {
  c.fillStyle = '#f2f7fb';
  c.fillRect(0, 0, W, H);
  gridDots(c);
}

function drawDipoleMini(c: C, cx: number, cy: number, sy: number) {
  // Subtle schematic vertical dipole guide rod behind the oscillating charge.
  path(
    c,
    [
      [cx, cy - 30],
      [cx, cy - 5],
    ],
    '#486b84',
    4.2,
  );
  path(
    c,
    [
      [cx, cy + 5],
      [cx, cy + 30],
    ],
    '#486b84',
    4.2,
  );
  path(
    c,
    [
      [cx, cy - 30],
      [cx, cy - 5],
    ],
    '#af5012',
    1.6,
  );
  path(
    c,
    [
      [cx, cy + 5],
      [cx, cy + 30],
    ],
    '#af5012',
    1.6,
  );
  dot(c, cx, cy, 4.2, '#f2f7fb');
  dot(c, cx, cy, 4.2, '#4c677c', 1.2);
  // Oscillating charge +q
  glow(c, cx, sy, 38, '#ffd48a80');
  dot(c, cx, sy, 7.2, inkText);
  dot(c, cx, sy, 11.5, '#a8550ccc', 1.3);
  pillText(c, '+q', cx + 22, sy, '#93420a', 'left', 14);
}

function pillText(
  c: C,
  s: string,
  x: number,
  y: number,
  fill: string,
  align: CanvasTextAlign = 'center',
  size = 15,
) {
  c.save();
  c.font = `500 ${size}px ${FONT_STACK}`;
  const tw = c.measureText(s).width;
  const padX = 7;
  const h = size + 7;
  const rx = align === 'left' ? x - padX : align === 'right' ? x - tw - padX : x - tw / 2 - padX;
  const ry = y - h / 2;
  c.fillStyle = 'rgba(249, 252, 255, 0.94)';
  c.beginPath();
  c.roundRect(rx, ry, tw + padX * 2, h, 4);
  c.fill();
  c.restore();
  text(c, s, x, y, fill, align, size);
}

// Plate 01 (1.3): Harmonically oscillating charge producing propagating transverse "kink" waves
// along radial electric field lines (zero kink along acceleration axis, max kink at broadside 90 deg).
function radiationRenderer() {
  const WL = 68;
  const ANGLES = Array.from({ length: 16 }, (_, i) => i * 22.5);
  return function radiation(c: C, x: number, m: number, t: number, reference?: PlateSetting) {
    const cx = W / 2,
      cy = 230,
      R = 179;
    const at = (a: number, r: number): Point => [cx + r * sin(a), cy - r * cos(a)];

    // Reference polar circles and degree ticks
    for (const r of [68, 136, R]) dot(c, cx, cy, r, grid, 1.05);
    for (let j = 0; j < 360; j += 5)
      path(c, [at(j * rad, R), at(j * rad, R + (j % 30 === 0 ? 10 : 4))], soft, 1);
    for (let a = 0; a < 360; a += 30) path(c, [[cx, cy], at(a * rad, R)], grid, 1, '', [3, 5]);

    if (!m) {
      // Draw propagating bends only in the instantaneous field view.
      const maxR = 400;
      const stepR = 7;
      c.save();
      // 1) Straight axial lines (0° & 180° — zero kink)
      c.beginPath();
      c.strokeStyle = 'rgba(88,124,150,0.48)';
      c.lineWidth = 1.45;
      c.moveTo(cx, cy - 32);
      c.lineTo(cx, cy - maxR);
      c.moveTo(cx, cy + 32);
      c.lineTo(cx, cy + maxR);
      c.stroke();

      // 2) Off-axis kinked field lines batched into positive (mint) and negative (gold) transverse crests
      const posPath = new Path2D();
      const negPath = new Path2D();
      for (const deg of ANGLES) {
        const sinAbs = abs(sin(deg * rad));
        if (sinAbs < 1e-6) continue;
        let prev = kinkFieldPoint(deg, 14, t, WL, 17, 13);
        for (let r1 = 14 + stepR; r1 <= maxR; r1 += stepR) {
          const cur = kinkFieldPoint(deg, r1, t, WL, 17, 13);
          const s = 0.5 * (prev.fieldSign + cur.fieldSign);
          const target = s >= 0 ? posPath : negPath;
          target.moveTo(cx + prev.x, cy + prev.y);
          target.lineTo(cx + cur.x, cy + cur.y);
          prev = cur;
        }
      }
      const radialFade = c.createRadialGradient(cx, cy, 24, cx, cy, maxR);
      radialFade.addColorStop(0, 'rgba(8,121,121,0.88)');
      radialFade.addColorStop(0.62, 'rgba(8,121,121,0.72)');
      radialFade.addColorStop(1, 'rgba(8,121,121,0.06)');
      c.strokeStyle = radialFade;
      c.lineWidth = 1.95;
      c.stroke(posPath);

      const radialFadeNeg = c.createRadialGradient(cx, cy, 24, cx, cy, maxR);
      radialFadeNeg.addColorStop(0, 'rgba(175,80,18,0.88)');
      radialFadeNeg.addColorStop(0.62, 'rgba(175,80,18,0.72)');
      radialFadeNeg.addColorStop(1, 'rgba(175,80,18,0.06)');
      c.strokeStyle = radialFadeNeg;
      c.lineWidth = 1.95;
      c.stroke(negPath);

      // Direction arrows along the local tangent.
      for (const deg of ANGLES) {
        if (abs(sin(deg * rad)) < 1e-6) continue;
        const qa = kinkFieldPoint(deg, 100, t, WL, 17, 13);
        const qb = kinkFieldPoint(deg, 112, t, WL, 17, 13);
        arrow(c, cx + qa.x, cy + qa.y, cx + qb.x, cy + qb.y, qa.fieldSign >= 0 ? '#007777' : '#b55109', 1.6);
      }
      c.restore();
    }

    // Subtle expanding spherical wavefront shells marking wavelength lambda
    if (!m) {
      for (let j = 0; j < 6; j++) {
        const r = (j + (t % 1)) * WL;
        if (r < 24 || r > 395) continue;
        c.save();
        c.globalAlpha = Math.min(1, r / 68) * Math.max(0, 1 - (r / 395) ** 2) * 0.32;
        for (const s of [-1, 1]) {
          path(
            c,
            samples(64, (k) => at(s * (0.14 + 0.72 * k) * PI, r)),
            mint,
            1.1,
            '',
            [4, 6],
          );
        }
        c.restore();
      }
    }

    // Mode 1: normalized sin^2(theta) radiation intensity envelope
    if (m) {
      for (let i = 1; i <= 7; i++) {
        path(
          c,
          samples(256, (k) => at(k * tau, (R * sin(k * tau) ** 2 * i) / 7)),
          i === 7 ? mint : '#14827762',
          i === 7 ? 2.6 : 1,
          '#70c9b212',
        );
      }
    }

    // Vertical acceleration axis
    path(
      c,
      [
        [cx, 26],
        [cx, 434],
      ],
      soft,
      1.1,
      '',
      [5, 6],
    );
    pillText(c, '0°', cx, 18, soft, 'center', 16);
    pillText(c, '180°', cx, 442, soft, 'center', 14.5);
    pillText(c, '90°', 630, 230, mint, 'center', 16);
    pillText(c, '振动轴', cx - 18, 46, soft, 'right', 14);

    if (reference && reference.x !== x) {
      const a0 = reference.x * rad;
      const p0 = at(a0, m ? R * sin(a0) ** 2 : R);
      referenceLine(c, [[cx, cy], p0]);
      dot(c, ...p0, 7, trace, 2);
      if (!m) {
        const field = 62 * sin(a0) * cos(tau * (t - R / WL));
        referenceLine(c, [p0, [p0[0] + field * cos(a0), p0[1] + field * sin(a0)]]);
      }
    }

    // Highlighted observation sightline & transverse E_theta probe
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
      samples(55, (k) => at(a * k, 48)),
      gold,
      1.5,
    );
    const E = sin(a) * cos(tau * (t - R / WL));
    if (!m) {
      // Draw highlighted kink line along the selected observation angle theta = x
      const probeLinePts = samples(76, (k) => {
        const pt = kinkFieldPoint(x, 12 + k * 255, t, WL, 17, 13);
        return [cx + pt.x, cy + pt.y] as Point;
      });
      path(c, probeLinePts, 'rgba(159, 87, 24, 0.72)', 2.1);
      arrow(c, px, py, px + 62 * E * cos(a), py + 62 * E * sin(a), inkText, 3.2);
      if (abs(E) > 0.14) {
        pillText(c, 'Eθ', px + 76 * E * cos(a), py + 76 * E * sin(a), inkText, 'center', 15);
      }
    }
    glow(c, px, py, 24, '#ffc67c80');
    dot(c, px, py, 5.5, gold);

    // Center schematic dipole & oscillating charge
    const sy = m ? cy : cy - 13 * cos(tau * t);
    if (!m) drawDipoleMini(c, cx, cy, sy);

    // Corner legends
    pillText(c, m ? '强度方向图' : '振动电荷的场线示意', 24, 34, inkText, 'left', 20);
    pillText(
      c,
      m ? '半径 ∝ sin²θ' : '青 / Eθ 正向 · 橙 / Eθ 反向',
      24,
      62,
      soft,
      'left',
      15,
    );
    text(c, 'θ = ' + x + '°', 754, 426, gold, 'right', 21);
  };
}

// Draw a recognizable physical half-wave linear dipole receiving antenna along angle (u, -v).
function drawReceivingDipole(
  c: C,
  cx: number,
  cy: number,
  u: number,
  v: number,
  voltage: number,
) {
  const gap = 11;
  const armLen = 118;
  const glowAlpha = Math.min(0.65, 0.12 + 0.55 * abs(voltage));
  // Subtle induced-current aura along dipole arms
  for (const dir of [-1, 1]) {
    path(
      c,
      [
        [cx + dir * u * gap, cy - dir * v * gap],
        [cx + dir * u * armLen, cy - dir * v * armLen],
      ],
      `rgba(255, 191, 120, ${glowAlpha.toFixed(3)})`,
      12,
    );
    // Metallic copper dipole arm body
    path(
      c,
      [
        [cx + dir * u * gap, cy - dir * v * gap],
        [cx + dir * u * armLen, cy - dir * v * armLen],
      ],
      '#c87338',
      6.4,
    );
    // Specular metallic highlight ridge
    path(
      c,
      [
        [cx + dir * u * (gap + 1), cy - dir * v * (gap + 1)],
        [cx + dir * u * (armLen - 1), cy - dir * v * (armLen - 1)],
      ],
      '#803508',
      2.1,
    );
    // Rounded dipole tip cap
    dot(c, cx + dir * u * armLen, cy - dir * v * armLen, 3.6, '#9c4415');
  }
  // Central insulating feed-gap block & twin port terminals
  dot(c, cx, cy, 8.5, '#f2f7fb');
  dot(c, cx, cy, 8.5, '#af5012', 1.5);
  dot(c, cx + u * (gap - 2), cy - v * (gap - 2), 2.5, inkText);
  dot(c, cx - u * (gap - 2), cy + v * (gap - 2), 2.5, inkText);
  // Subtle balanced feeder drop connecting dipole feed port to the waveform meter below
  path(
    c,
    [
      [cx - 3, cy + 9],
      [cx - 3, 286],
    ],
    'rgba(255, 191, 120, 0.34)',
    1.2,
    '',
    [3, 4],
  );
  path(
    c,
    [
      [cx + 3, cy + 9],
      [cx + 3, 286],
    ],
    'rgba(255, 191, 120, 0.34)',
    1.2,
    '',
    [3, 4],
  );
}

// Plate 02 (3.3): Two opposite-sense elliptical waves arriving head-on toward a rotatable linear
// half-wave dipole receiving antenna, with live port voltage / power waveform readouts.
function polarization(c: C, x: number, m: number, t: number, reference?: PlateSetting) {
  // Top physical orientation strip
  text(
    c,
    '面向来波　·　铜杆为接收天线　·　ψ = ' + x + '°',
    W / 2,
    24,
    soft,
    'center',
    14.5,
  );

  for (const sense of [1, -1] as const) {
    const cx = sense === 1 ? 202 : 578,
      cy = 165,
      r = 122,
      ink = sense === 1 ? mint : blue;
    const p = projection(x, t * tau, sense),
      { u, v, voltage } = p;

    // Keep the headings outside the full rotation swept by the antenna.
    const heading = sense === 1 ? 116 : 664;
    text(c, sense === 1 ? '甲 · 逆时针' : '乙 · 顺时针', heading, 24, ink, 'center', 19);
    dot(c, heading - 72, 24, 10, soft, 1.3);
    dot(c, heading - 72, 24, 2.8, ink);

    // Coordinate crosshairs
    path(
      c,
      [
        [cx - 156, cy],
        [cx + 156, cy],
      ],
      grid,
    );
    path(
      c,
      [
        [cx, cy - 92],
        [cx, cy + 92],
      ],
      grid,
    );

    // Polarization ellipse & concentric reference rings
    for (let n = 1; n <= 4; n++) {
      c.beginPath();
      c.ellipse(cx, cy, (r * n) / 4, (r * n) / 8, 0, 0, tau);
      c.strokeStyle = n === 4 ? ink : '#8facc360';
      c.lineWidth = n === 4 ? 2 : 1;
      c.stroke();
    }

    // Static handedness chevron indicator on top of ellipse so rotation sense is visible even when paused
    const chX = cx,
      chY = cy - r / 2;
    arrow(c, chX + sense * 14, chY, chX - sense * 14, chY, ink, 2);

    // Angle arc psi from horizontal axis to dipole arm
    if (x > 3 && x < 177) {
      path(
        c,
        samples(36, (k) => {
          const ang = k * x * rad;
          return [cx + 42 * cos(ang), cy - 42 * sin(ang)];
        }),
        gold,
        1.4,
      );
      text(c, 'ψ', cx + 52 * cos((x * rad) / 2), cy - 52 * sin((x * rad) / 2), gold, 'center', 14);
    }

    // Physical rotatable linear dipole receiving antenna
    drawReceivingDipole(c, cx, cy, u, v, voltage);

    // Instantaneous rotating E-field tip trail
    for (let i = 0; i < 36; i++) {
      const q = projection(x, t * tau - i * 0.039, sense);
      c.globalAlpha = (36 - i) / 58;
      dot(c, cx + r * q.ex, cy - r * q.ey, 3.5 - i * 0.06, ink);
    }
    c.globalAlpha = 1;

    const ax = cx + r * p.ex,
      ay = cy - r * p.ey,
      bx = cx + r * u * voltage,
      by = cy - r * v * voltage;

    // Orthogonal projection drop-line from E(t) tip onto the dipole antenna axis
    path(
      c,
      [
        [ax, ay],
        [bx, by],
      ],
      inkText,
      1.4,
      '',
      [4, 4],
    );
    arrow(c, cx, cy, ax, ay, ink, 3);
    glow(c, bx, by, 18, '#ffca8288');
    dot(c, bx, by, 5.5, gold);

    // Port voltage / instantaneous power oscilloscope below dipole feeder
    const curve = (z: number, angle = x): Point => {
      const val = projection(angle, z * tau, sense).voltage;
      return [cx - 144 + 288 * z, (m ? 404 : 364) - (m ? 80 * val ** 2 : 44 * val)];
    };
    for (let i = 0; i <= 4; i++)
      path(
        c,
        [
          [cx - 144 + i * 72, 310],
          [cx - 144 + i * 72, 410],
        ],
        grid,
      );
    path(
      c,
      [
        [cx - 144, m ? 404 : 364],
        [cx + 144, m ? 404 : 364],
      ],
      soft,
    );
    if (reference && reference.x !== x)
      referenceLine(c, samples(128, z => curve(z, reference.x)));
    path(c, samples(128, curve), ink, 2.5);
    const [tx, ty] = curve(t);
    path(
      c,
      [
        [tx, 309],
        [tx, 411],
      ],
      gold,
      1,
    );
    dot(c, tx, ty, 5, gold);
    text(c, m ? '功率 ∝ v²(t)　白虚线 / 周期平均' : '偶极子端口电压 v(t)', cx - 144, 434, ink, 'left', 14);
    text(c, '一周期 T', cx + 144, 434, soft, 'right', 14);
    if (m) {
      const avgY = 404 - (80 * p.power) / 2;
      path(
        c,
        [
          [cx - 144, avgY],
          [cx + 144, avgY],
        ],
        inkText,
        1.2,
        '',
        [6, 5],
      );
    }
  }
  path(
    c,
    [
      [390, 42],
      [390, 430],
    ],
    grid,
  );
}
const spacings = [0.5, 0.7, 0.9];
function array(c: C, x: number, m: number, t: number, reference?: PlateSetting) {
  const spacing = spacings[m],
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
  const outline = (u: number, d: number) => samples(900, (k) => {
    const a = (k - 0.5) * PI;
    return at(a, R * arrayField(sin(a), u, d));
  });
  if (reference) referenceLine(c, outline(sin(reference.x * rad), spacings[reference.mode]));
  const pts = outline(b.u, spacing);
  path(c, [[cx, cy], ...pts, [cx, cy]], mint, 2.3, '#46b3af3a');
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
    dot(c, px, 391, 13, '#2489808a', 1.4);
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
  return (c: C, x: number, m: number, t: number, reference?: PlateSetting) => {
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
      pixels.data[4 * i] = 244 - (amp < 0 ? 8 : 148) * w;
      pixels.data[4 * i + 1] = 248 - (amp < 0 ? 100 : 48) * w;
      pixels.data[4 * i + 2] = 252 - (amp < 0 ? 172 : 44) * w;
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
      inkText,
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
      '#ffffff',
      10,
    );
    path(
      c,
      [
        [218, H],
        [218, edge],
      ],
      inkText,
      2.5,
    );
    dot(c, 218, edge, 5, inkText);
    if (reference && reference.x !== x) {
      const top = 238 - 52 * reference.x;
      referenceLine(c, [[152, top], [306, top]]);
      dot(c, 218, top, 8, trace, 2);
      pillText(c, '原刃顶', 144, top, trace, 'right', 16);
    }
    dot(c, 690, 238, 11, '#ffffff');
    dot(c, 690, 238, 5, gold);
    c.shadowBlur = 6;
    c.shadowColor = '#ffffff';
    text(c, '刃顶', 201, edge + (edge > 238 && edge < 280 ? 20 : -18), inkText, 'right');
    text(c, '接收点', 690, 209, inkText);
    text(c, '入射方向', 29, 55, inkText, 'left');
    arrow(c, 30, 82, 126, 82, inkText);
    text(c, '几何影界', 575, edge + 19, inkText, 'right', 17);
    text(c, m ? '相对功率　浅 / 低　深 / 高' : '瞬时场　青 / 正　橙 / 负', 752, 428, inkText, 'right', 17);
    c.shadowBlur = 0;
  };
}
const frequencies = [8, 10, 14];
function ion(c: C, x: number, m: number, t: number, reference?: PlateSetting) {
  // Use the same colour key as the chapter's profile and ray probes.
  const soft='#425e72', inkText='#123955', mint='#376d94', gold='#b54b13';
  c.fillStyle='#f2f7fb';
  c.fillRect(0,0,W,H);
  const r = ray(x, frequencies[m]);
  const base = reference && ray(reference.x, frequencies[reference.mode]);
  const ground = 405,
    h = 0.76;
  const extent = Math.max(650, Math.ceil(Math.max(r.position(r.duration).x,
    base ? base.position(base.duration).x : 0) / 200) * 200);
  const sx = (v: number) => 84 + (v * 634) / extent;
  const sy = (z: number) => ground - h * z;
  for (let j = 0; j < 150; j++) {
    const u = (j * 137.039) % W,
      v = (j * 89.321) % (ground - 20);
    dot(c, u, v, j % 4 === 0 ? 1.3 : 0.65, '#c6e3e599');
  }
  for (let z = 100; z < 400; z++) {
    const n = 1 - ((z - 250) / 150) ** 2;
    c.fillStyle = 'rgba(65,141,205,' + 0.37 * n + ')';
    c.fillRect(0, sy(z), W, h + 0.35);
  }
  for (let z = 100; z <= 400; z += 10) {
    path(
      c,
      [
        [63, sy(z)],
        [W, sy(z)],
      ],
      z === 250 ? '#22557ccc' : '#7eacce42',
      1,
      '',
      [2, 6],
    );
  }
  for (const z of [0, 100, 250, 400]) text(c, '' + z, 55, sy(z) - (z === 0 ? 10 : 0), soft, 'right', 17);
  text(c, 'km', 52, 46, soft, 'right', 16);
  path(
    c,
    [
      [72, sy(455)],
      [72, ground],
    ],
    soft,
  );
  text(c, '电子密度峰', 755, sy(250) - 16, inkText, 'right', 17);
  const pt = (k: number, beam = r): Point => {
    const p = beam.position(k * beam.duration);
    return [sx(p.x), sy(p.z)];
  };
  path(
    c,
    samples(160, (k) => [k * W, ground + 6 + 3 * sin(70 * k) + 1.2 * sin(k * 132)]),
    '#ad8b69',
    1,
    '#f4ebd9',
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
  if (base) path(c, samples(300, k => pt(k, base)), '#7b58a1', 2, '', [7, 6]);
  path(c, samples(300, pt), gold, 2.7);
  for (let j = 1; j < 38; j++) {
    if (t - j * 0.002 < 0) break;
    c.globalAlpha = 1 - j / 38;
    dot(c, ...pt(t - j * 0.002), 4, inkText);
  }
  c.globalAlpha = 1;
  glow(c, ...pt(t), 25, '#df8c3d80');
  dot(c, ...pt(t), 5.5, inkText);
  if (r.turn !== null) {
    const [px, py] = pt(0.5);
    dot(c, px, py, 5, inkText);
    text(c, '转向 ' + r.turn.toFixed(0) + ' km', px, py - 23, inkText);
  }
  dot(c, ...pt(0), 6, gold);
  dot(c, ...pt(1), 5, gold);
  text(c, 'f  =  ' + frequencies[m] + ' MHz', 102, 43, gold, 'left', 21);
  text(
    c,
    r.kind === 'return' ? '折返' : r.kind === 'escape' ? '穿透' : '临界',
    752,
    43,
    inkText,
    'right',
    21,
  );
}
export function renderer(id: string) {
  const draw: Record<string, Painter> = {
    '1.3': radiationRenderer(),
    '3.3': polarization,
    '5.6': array,
    '9.5': edgeRenderer(),
    '11.3': ion,
  };
  const fn = draw[id];
  return (c: C, x: number, m: number, t: number, reference?: PlateSetting) => {
    c.save();
    c.scale(c.canvas.width / W, c.canvas.height / H);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (id !== '11.3') back(c);
    fn(c, x, m, t, reference);
    c.restore();
  };
}

export {path,dot,glow,arrow,text,samples,back,gold,mint,inkText,soft,blue,grid};
export type {C,Point};
