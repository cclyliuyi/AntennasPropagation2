import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { inquiries } from '../../data/inquiries.ts';
import { beam, ray, rad, tau } from '../field/models.ts';

const { cos, sin, abs, PI, hypot } = Math;
export const message = [1, 0, 1, 1];
// Time is measured in symbols. The receive clock is locked to the direct path.
export function pulse(t: number) {
  return t < 0 || t >= message.length ? 0 : message[Math.floor(t)] * sin(PI * t) ** 2;
}
const decide = (x: number) => (abs(x) >= 0.5 - 1e-12 ? 1 : 0);
export function received(ns: number, mode: number) {
  return message.map((_, i) => (ns < 250 + i * 100 ? '·' : decide(mode ? 0 : pulse(i + 0.5)))).join('');
}
export function echoAt(t: number, delay: number, mode: number) {
  return pulse(t) + (mode ? -0.7 : 0.7) * pulse(t - delay);
}
export function decode(delay: number, mode: number) {
  const values = message.map((_, i) => echoAt(i + 0.5, delay, mode));
  let previous = 0;
  const corrected =
    delay === 1
      ? values
          .map((v) => {
            previous = v - (mode ? -0.7 : 0.7) * previous;
            return decide(previous);
          })
          .join('')
      : '—';
  return { raw: values.map(decide).join(''), corrected };
}
export function near(kr: number) {
  return { re: 1 - 1 / (kr * kr), im: -1 / kr };
}
export function response(angle: number, mode: number) {
  return cos(angle * rad) / (1 + mode);
}
export function wire(x: number, z: number) {
  return sin(PI * x * (1 - abs(z)));
}
export function cut(x: number, a: number) {
  return abs(sin(a)) < 1e-10 ? 0 : abs((cos(PI * x * cos(a)) - cos(PI * x)) / sin(a));
}
export function arc(x: number, s: number): [number, number] {
  return x === 0 ? [s, 0] : [sin(tau * x * s) / (tau * x), (1 - cos(tau * x * s)) / (tau * x)];
}
export function patch(x: number) {
  return inquiries.get('7.4')!.evaluate(x);
}
export function sea(x: number) {
  return { re: 1 - 0.8 * cos(tau * x), im: 0.8 * sin(tau * x) };
}
export function rain(x: number) {
  return inquiries.get('10.3')!.evaluate(x);
}
const pct = (n: number) => (n * 100).toFixed(1) + '%';
export function readings(ch: ActiveChapter, x: number, m: number): [string, string][] {
  switch (ch) {
    case 1:
      return [
        ['发射包络', pulse(x / 100).toFixed(2)],
        ['接收包络', (m ? 0 : pulse(x / 100 - 2)).toFixed(2)],
        ['已读消息', received(x, m)],
      ];
    case 2: {
      const { re, im } = near(x);
      return [
        ['感应项幅度', abs(im).toFixed(2)],
        ['静电项幅度', (1 - re).toFixed(2)],
        ['合成相角', Math.round(Math.atan2(im, re) / rad) + '°'],
      ];
    }
    case 3:
      return [
        ['极化效率', pct(response(x, 0) ** 2)],
        ['相对电压', response(x, m).toFixed(2)],
        ['相对功率', pct(response(x, m) ** 2)],
      ];
    case 4:
      return [
        ['单臂长度', (x / 2).toFixed(3) + ' λ'],
        ['馈点电流 / I₀', (abs(wire(x, 0)) < 1e-9 ? 0 : wire(x, 0)).toFixed(2)],
        ['轴向场幅', '0'],
      ];
    case 5: {
      const r = beam(x, [0.5, 0.7, 0.9][m]);
      return [
        ['扫描角', x + '°'],
        ['间距临界值', r.limit.toFixed(3) + ' λ'],
        ['复制峰', r.alias == null ? '无' : r.alias.toFixed(1) + '°'],
      ];
    }
    case 6: {
      const a = hypot(...arc(x, 1));
      return [
        ['相位跨度', (x * 360).toFixed(1) + '°'],
        ['相对场幅', a.toFixed(3)],
        ['相对功率', pct(a * a)],
      ];
    }
    case 7: {
      const r = patch(x);
      return [
        ['局部场幅', cos(PI * x).toFixed(3)],
        ['输入电阻', r.toFixed(1) + ' Ω'],
        ['反射功率', pct(((r - 50) / (r + 50)) ** 2)],
      ];
    }
    case 8:
      return [
        ['和通道方差', (1 + x).toFixed(2)],
        ['差通道方差', (1 - x).toFixed(2)],
        ['总方差', '2.00'],
      ];
    case 9: {
      const r = sea(x),
        a = hypot(r.re, r.im);
      return [
        ['附加路差', x.toFixed(2) + ' λ'],
        ['合成场幅', a.toFixed(2)],
        ['相对功率', (a * a).toFixed(2) + ' 倍'],
      ];
    }
    case 10: {
      const g = rain(x);
      return [
        ['比衰减', g.toFixed(2) + ' dB/km'],
        ['两公里雨衰', (g * 2).toFixed(2) + ' dB'],
        ['剩余余量', (10 - g * 2).toFixed(2) + ' dB'],
      ];
    }
    case 11: {
      const r = ray(x, [8, 10, 14][m]);
      return [
        ['等效垂直频率', r.vertical.toFixed(1) + ' MHz'],
        ['频率上限', r.limit.toFixed(1) + ' MHz'],
        [
          '转向高度',
          r.turn == null ? (r.kind === 'escape' ? '穿透' : '临界') : r.turn.toFixed(0) + ' km',
        ],
      ];
    }
    case 12: {
      const d = decode(x, m);
      return [
        ['发送消息', message.join('')],
        ['直接判读', d.raw],
        ['单时隙校正', d.corrected],
      ];
    }
  }
}
