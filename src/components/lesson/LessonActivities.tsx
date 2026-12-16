import { useEffect, useState } from 'react';
import { ArrowUpLeft, Download } from 'lucide-react';
import type { Inquiry } from '../../data/inquiries.ts';
import { downloadTextFile } from '../../utils/dataExport.ts';
import { direction, fmt, notebook, predictions, type Entry } from './record.ts';
import { Trace } from './Trace.tsx';
import { transferCases } from './transferCases.ts';

type ActivityProps = {
  q: Inquiry;
  record: Entry;
  update: (patch: Partial<Entry>) => void;
};
type ExperimentProps = ActivityProps & { x: number; setX: (x: number) => void };

function reading(label: string, n: number) {
  const [, unit] = label.split(' / ');
  return fmt(n) + (unit ? (unit === '°' || unit === '%' ? '' : ' ') + unit : '');
}

function Choices({ label, value, choose }: {
  label: string;
  value?: number;
  choose: (prediction: number) => void;
}) {
  return (
    <div className="iq-options" role="group" aria-label={label}>
      {predictions.map((name, i) => (
        <button key={name} type="button" aria-pressed={value === i - 1} onClick={() => choose(i - 1)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function CompareReadings({ q, x, setX, record, update }: ExperimentProps) {
  const { prediction } = record;
  // Exploring the opening can set position before the reader has tried the A/B exercise.
  const [checkedB, setCheckedB] = useState(false);
  const reveal = prediction !== undefined || checkedB;
  const answer = direction(q);
  const [input] = q.input.split(' / ');
  const [output] = q.output.split(' / ');
  return (
    <div className="iq-copy iq-compare">
      <h3>从 A 调到 B</h3>
      <p>把{input}从 {reading(q.input, q.reference)} 调到 {reading(q.input, q.trial)}，
        <strong>{output}</strong>会怎样变化？</p>
      <Choices label="预测从 A 到 B 的变化" value={prediction}
        choose={value => update({ prediction: value, position: q.trial })} />
      <div className="iq-pair" role="group" aria-label="切换实验条件">
        {[q.reference, q.trial].map((t, i) => (
          <button type="button" key={t} aria-pressed={x === t} onClick={() => {
            if (i === 1) setCheckedB(true);
            setX(t);
          }}>
            <span>{i ? 'B' : 'A'}　{reading(q.input, t)}</span>
            <b>{i && !reveal ? '？' : reading(q.output, q.evaluate(t))}</b>
          </button>
        ))}
      </div>
      <div className="iq-observation" role="status">
        {reveal ? (
          <>
            <strong>{prediction === undefined ? '观察结果' : prediction === answer ? '预测与读数一致' : '再比较一下 A 和 B'}</strong>
            <p>从 A 到 B，{output}{predictions[answer + 1]}。{q.intuition}</p>
          </>
        ) : (
          <p>选一个预测，或直接点 B 看结果。拖动滑块，观察两次读数之间发生了什么。</p>
        )}
      </div>
    </div>
  );
}

export function Verification({ q, x, setX, record, update }: ExperimentProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setDraft(''); setError(''); }, [x]);
  const m = record.measurement;
  const [input] = q.input.split(' / ');
  return (
    <div className="iq-panel">
      <Trace q={q} x={x} setX={setX} measurement={m} startWithCurve />
      <div className="iq-copy">
        <h3>对照一次独立读数</h3>
        <p>将{input}固定在 {reading(q.input, x)}，输入独立计算、仿真或实测的同单位数值，与模型曲线比较。</p>
        <form noValidate onSubmit={e => {
          e.preventDefault();
          const value = Number(draft);
          if (!draft.trim() || !Number.isFinite(value) || Math.abs(value) > 1e12) {
            setError('请输入有效数值，绝对值不超过 10¹²。');
            return;
          }
          update({ measurement: { x, value } });
          setDraft('');
          setError('');
        }}>
          <label htmlFor={'compare-' + q.id}>{q.output}</label>
          <div className="iq-row">
            <input type="number" step="any" value={draft} id={'compare-' + q.id} placeholder="填写对照值"
              onChange={e => { setDraft(e.target.value); setError(''); }} />
            <button type="submit">核对</button>
          </div>
        </form>
        <div role="status">
          {error || (m && (
            <>
              ◇ {input}为 {reading(q.input, m.x)} 时，记录值为 {reading(q.output, m.value)}，
              减去模型值 {reading(q.output, q.evaluate(m.x))}，差为{' '}
              <b>{reading(q.output, m.value - q.evaluate(m.x))}</b>。
              <button type="button" onClick={() => update({ measurement: undefined })}>清除记录</button>
            </>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Transfer({ q, record, update, revisit, saved }: ActivityProps & { revisit: (value: number) => void; saved: boolean }) {
  const { c, principle, discussion } = transferCases[q.id];
  const prediction = record.transferPrediction;
  const answer = direction(q, q.trial, c);
  const [input] = q.input.split(' / ');
  const [output] = q.output.split(' / ');
  return (
    <div className="iq-transfer">
      <div className="iq-copy">
        <span className="iq-eyebrow">从这次实验提炼方法</span>
        <h3>{principle}</h3>
        <p>{q.argument}</p>
        <div className="iq-test">
          <h4>换一个数值试试</h4>
          <p>其他条件不变。把{input}从 B 的 {reading(q.input, q.trial)} 调到 C 的{' '}
            {reading(q.input, c)}，{output}会怎样变化？</p>
          <Choices label="预测从 B 到 C 的变化" value={prediction}
            choose={value => update({ transferPrediction: value })} />
          {prediction !== undefined && (
            <div className="iq-observation" role="status">
              <strong>{prediction === answer ? '判断一致' : '核对读数'}　{predictions[answer + 1]}</strong>
              <p>B　{reading(q.output, q.evaluate(q.trial))}　→　C　{reading(q.output, q.evaluate(c))}</p>
              <button type="button" onClick={() => revisit(c)}><ArrowUpLeft size={15} />回到实验观察 C</button>
            </div>
          )}
        </div>
      </div>
      <div className="iq-copy">
        <span className="iq-eyebrow">换个情境再想想</span>
        <h3><label htmlFor={'reflect-' + q.id}>{q.reflection}</label></h3>
        <textarea id={'reflect-' + q.id} value={record.note ?? ''}
          placeholder="写下你的判断、成立的条件，以及可以怎样验证。"
          onChange={e => update({ note: e.target.value })} />
        <details>
          <summary>对照一种思路</summary>
          <p>{discussion}</p>
        </details>
        <div className="iq-row">
          {saved && <small>笔记随写随存，仅保留在本机。</small>}
          <button type="button" onClick={() => downloadTextFile('天线与电波传播·探究笔记.md', notebook(), 'text/markdown;charset=utf-8')}>
            <Download size={16} />导出全书探究笔记
          </button>
        </div>
      </div>
    </div>
  );
}
