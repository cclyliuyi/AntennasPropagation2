import { hertzTerms } from '../../kernel/hertz.ts';
import { hertzFieldsPhasor } from '../../kernel/radiation/hertz.ts';
import { cAbs, cScale } from '../../kernel/radiation/complex.ts';

export const initialDistance = 0.1;
const ref = hertzTerms(initialDistance);
const referenceAmplitude = cAbs(hertzFieldsPhasor(initialDistance, Math.PI / 2).Etheta);

// r is in wavelengths. The shared unit is |E_rad(r₀)|. The waveform is
// separately referred to the measured total |E(r₀)|, with +z pointing up.
export function probeReading(r: number) {
  const { kr, term3, term2, term1 } = hertzTerms(r);
  const factor = initialDistance / r;
  const field = cScale(hertzFieldsPhasor(r, Math.PI / 2).Etheta, -1 / referenceAmplitude);
  const terms = [
    { name: '准静态项', value: term3 * factor, start: ref.term3 },
    { name: '感应项', value: term2 * factor, start: ref.term2 },
    { name: '辐射项', value: term1 * factor, start: ref.term1 },
  ].map(t => ({ ...t, fraction: t.value / t.start }));
  const atStart = Math.hypot(ref.term1 - ref.term3, ref.term2);
  return { field, kr, terms, amplitude: cAbs(field), radiationOnly: factor / atStart };
}

export function fractionLabel(value: number) {
  const inverse = 1 / value;
  if (Math.abs(value - 1) < 1e-9) return '100%';
  if (inverse > 1 && Math.abs(inverse - Math.round(inverse)) < 1e-8) {
    return '1/' + Math.round(inverse);
  }
  return Number((100 * value).toPrecision(3)) + '%';
}

export function distanceSummary(r: number, shared = false) {
  const { terms, amplitude, kr } = probeReading(r);
  return '侧面探针距电流元 ' + Number(r.toFixed(5)) + ' λ，kr = ' + kr.toFixed(3) +
    '。以 0.10 λ 处各自的幅度为基准，' +
    terms.map(t => t.name + ' ' + fractionLabel(t.fraction)).join('、') +
    '。计入相位后，合成电场幅度为初始合成场的 ' + (100 * amplitude).toFixed(1) + '%。' +
    (shared ? '若以起点辐射项为 1，三项幅度依次为 ' +
      terms.map(t => Number(t.value.toPrecision(3))).join('、') + '。' : '');
}
