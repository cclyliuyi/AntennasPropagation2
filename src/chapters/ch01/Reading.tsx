import { useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { CH01_SECTIONS } from '../../data/ch01Data.ts';
import { usePublication } from '../../publication/PublicationContext.tsx';

export interface LessonSlots {
  opening: ReactNode;
  lab: ReactNode;
  checks: ReactNode;
  extras: ReactNode;
}

export function LessonHead({ id, question, goal, children }: {
  id: string; question: string; goal: string; children: ReactNode;
}) {
  const section = CH01_SECTIONS.find(item => item.num === id)!;
  return <>
    <header className="ch1-head">
      <h2><span>{id}</span>{section.title}</h2>
      <p>{question}</p>
    </header>
    {children}
    <div className="ch1-goal"><b>读完这一节</b><span>{goal}</span></div>
  </>;
}

// A guess is for reflection. Only the existing assessed activities write to chapter progress.
export function Prediction({ prompt, options, answer, explanation, defer = false }: {
  prompt: string; options: string[]; answer: number; explanation: string | readonly string[]; defer?: boolean;
}) {
  const [choice, setChoice] = useState<number>();
  const correct = choice === answer;
  return <fieldset className="ch1-predict" data-retry={!defer && choice!==undefined && !correct}>
    <legend>{defer ? '先猜一猜' : '想一想'}</legend>
    <p>{prompt}</p>
    <div>
      {options.map((name, i) => <button key={name} type="button" aria-pressed={choice === i}
        onClick={() => setChoice(i)}><span>{choice === i && correct && !defer ? <Check size={14}/> : String.fromCharCode(65 + i)}</span>{name}</button>)}
    </div>
    <div role="status">{choice !== undefined && (
      <>{defer ? '先保留这个判断。' : <strong>{correct ? '判断正确。' : '再核对一下。'}</strong>}
        {typeof explanation === 'string' ? explanation : explanation[choice]}</>
    )}</div>
  </fieldset>;
}

export function Example({ title, children }: { title: string; children: ReactNode }) {
  return <div className="ch1-example">
    <h4>{title}</h4>
    {children}
  </div>;
}

export function Further({ label, children }: { label: string; children: ReactNode }) {
  return <details className="wide ch1-further">
    <summary><span>{label}</span><ChevronDown size={17} aria-hidden="true"/></summary>
    {children}
  </details>;
}

export function Bridge({ id, takeaway, next }: { id: string; takeaway: string; next: string }) {
  const { onSelectChapter } = usePublication();
  const target = CH01_SECTIONS[CH01_SECTIONS.findIndex(item => item.num === id) + 1];
  return <footer className="ch1-bridge">
    <b>回看 {id}</b>
    <p>{takeaway}</p>
    <p>{next}</p>
    <button type="button" onClick={() => onSelectChapter(1, target.num)}>
      {target.num}　{target.title}<ArrowRight size={17} aria-hidden="true"/>
    </button>
  </footer>;
}
