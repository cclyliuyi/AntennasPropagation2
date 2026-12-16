import { hertzTerms } from '../../kernel/radiation/hertz.ts';

export const equalRadius = 1 / (2 * Math.PI);

// Use the local radiation term as the real reference for the phase diagram.
// A physical comparison between different radii also needs the 1/r factor.
export function sidePhasors(r: number) {
  const { kr, ind, qs, bracketPhaseDeg, sumOverFar } = hertzTerms(2 * Math.PI * r);
  return {
    kr, ind, qs, real: 1 - qs, imaginary: -ind,
    amplitude: sumOverFar, phase: bracketPhaseDeg,
    versusCrossing: sumOverFar / kr,
  };
}

// Take t = 0 at the local radiation maximum. Both arrows rotate in the
// phase plane, while a physical single-axis probe sees just the real part.
export function rotatingPair(r: number, cycles: number) {
  const f = sidePhasors(r);
  const c = Math.cos(2 * Math.PI * cycles), s = Math.sin(2 * Math.PI * cycles);
  return {
    radiation: { x: c, y: s },
    sum: { x: f.real * c - f.imaginary * s, y: f.real * s + f.imaginary * c },
  };
}

export function phasorSummary(r: number) {
  const { kr, ind, qs, amplitude, phase, versusCrossing } = sidePhasors(r);
  return '侧面探针位于 ' + Number(r.toFixed(5)) + ' λ，kr = ' + kr.toFixed(3) +
    '。取当地辐射项为 1，感应项为 −j' + ind.toFixed(3) + '，准静态项为 −' + qs.toFixed(3) +
    '。合成相量的模为 ' + amplitude.toFixed(3) + '，相位为 ' + phase.toFixed(1) +
    '°。若用等幅处的总场作固定参照，当前总场幅度为它的 ' + (100 * versusCrossing).toFixed(1) + '%。';
}
