import type { PhaseQuantBits } from '../../kernel/channel/ris.ts';

const rad = Math.PI / 180;
const wrap = (v: number) => ((v % 360) + 360) % 360;
export type Surface = 'wall' | 'metal' | 'ris';

// Both sight angles are measured looking outwards from the surface, not along
// the incident ray. The projected path contributions therefore add.
export function phaseRamp(userDeg: number, tiltDeg: number) {
  const delta = 180 * (Math.sin((-30 - tiltDeg) * rad) + Math.sin((userDeg - tiltDeg) * rad));
  return Array.from({ length: 8 }, (_, i) => i * delta);
}

export function panelField(
  userDeg: number,
  tiltDeg: number,
  commands: number[],
  surface: Surface,
  bits: PhaseQuantBits,
) {
  const step = bits ? 360 / 2 ** bits : 0;
  const volt = surface === 'wall' ? 0.5 : 1;
  const cells = phaseRamp(userDeg, tiltDeg).map((delay, i) => {
    const command = surface === 'ris' ? commands[i] : 0;
    const set = wrap(step ? step * Math.round(command / step) : command);
    const angle = wrap(delay + set);
    return { set, angle, re: volt * Math.cos(angle * rad), im: volt * Math.sin(angle * rad) };
  });
  const re = cells.reduce((v, c) => v + c.re, 0) / cells.length;
  const im = cells.reduce((v, c) => v + c.im, 0) / cells.length;
  const power = re * re + im * im;
  return { cells, re, im, power: power < 1e-24 ? 0 : power };
}

export function focusPanel(userDeg: number, tiltDeg: number) {
  return phaseRamp(userDeg, tiltDeg).map((phase) => wrap(-phase));
}
