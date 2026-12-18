import { useState } from 'react';

type Choice = [label: string, reply: string];

export function ProbeCheck({ask, choices, answer}: {
  ask: string; choices: Choice[]; answer: number;
}) {
  const [choice, pick] = useState<number>();
  return <fieldset className="r2-guess" data-no-math="true">
    <legend>{ask}</legend>
    <div>{choices.map(([label], i) =>
      <button type="button" key={label} className="ibtn sm" aria-pressed={choice === i} onClick={() => pick(i)}>{label}</button>)}</div>
    <output aria-live="polite">{choice !== undefined &&
      <><b>{answer === choice ? '判断正确。' : '再想一步。'}</b>{choices[choice][1]}</>}</output>
  </fieldset>;
}
