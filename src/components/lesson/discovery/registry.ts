import { ch01 } from './ch01.tsx';
import { ch02 } from './ch02.tsx';
import { ch03 } from './ch03.tsx';
import { ch04 } from './ch04.tsx';
import { ch05 } from './ch05.tsx';
import { ch06 } from './ch06.tsx';
import { ch07 } from './ch07.tsx';
import { ch08 } from './ch08.tsx';
import { ch09 } from './ch09.tsx';
import { ch10 } from './ch10.tsx';
import { ch11 } from './ch11.tsx';
import { ch12 } from './ch12.tsx';
import type { Study } from './study.ts';
import { studyPositions, tabulate } from './study.ts';
import type { Observation } from '../observation.ts';

// One entry per new section or closing experiment.
// The nine original full-page experiments keep their custom instruments.
const all: Study[] = [
  ...ch01,
  ...ch02,
  ...ch03,
  ...ch04,
  ...ch05,
  ...ch06,
  ...ch07,
  ...ch08,
  ...ch09,
  ...ch10,
  ...ch11,
  ...ch12,
];
export const studies = new Map(all.map(study => [study.id, study]));
if (all.length !== studies.size) throw new Error('开场节号重复');
export function readStudy(id: string, x: number, o?: Observation) {
  const study = studies.get(id);
  if (!study) return;
  return tabulate(study, studyPositions(study, x, o));
}
