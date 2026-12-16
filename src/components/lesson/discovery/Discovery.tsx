import { useState, type Ref, useImperativeHandle, type ComponentType } from 'react';
import { ArrowLeftRight, ArrowRight, Pause, Pin, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import { BOOK_CHAPTERS, type ActiveChapter } from '../../../data/bookCatalog.ts';
import { inquiries } from '../../../data/inquiries.ts';
import { usePublication } from '../../../publication/PublicationContext.tsx';
import { Formula } from '../../Formula.tsx';
import { useCycle } from '../useCycle.ts';
import type { LessonOpeningProps } from '../InquiryLesson.tsx';
import { axisText, positions, stepTo, studyPositions, type Axis, type Positions, type Study } from './study.ts';
import { studies } from './registry.ts';
import '../../../styles/radiationOpenings.css';
import '../../../styles/discovery.css';

type Move = (index: number, value: number) => void;
function Setting({ axis, value, set }: { axis: Axis; value: number; set: (value: number) => void }) {
  const label = axisText(axis, value);
  return (
    <>
      {!axis.choices && (
        <label className="disc-scale">
          <span>{axis.name}</span>
          <output>{label}</output>
          <input
            type="range"
            min={axis.min}
            max={axis.max}
            step={axis.step}
            value={value}
            aria-label={axis.name}
            aria-valuetext={label}
            onChange={e => set(+e.target.value)}
          />
        </label>
      )}
      <div className="story-choices" role="group" aria-label={axis.name + '的选项'}>
        {axis.marks.map(([position, name]) => (
          <button
            key={position}
            type="button"
            aria-pressed={Math.abs(value - position) < 1e-7}
            onClick={() => set(position)}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}

function Display({
  study,
  p,
  set,
  setXY,
  pause,
}: {
  study: Study;
  p: Positions;
  set: Move;
  setXY: Move;
  pause?: Ref<() => void>;
}) {
  const { id, period, picture, primary = 0, axes } = study;
  const cycle = useCycle(period || 1, 0.16, !!period);
  useImperativeHandle(pause, () => () => cycle.play(false), [cycle.play]);
  const [x, y, z] = p;
  const description = study
    .readings(...p)
    .map(r => r.join(' '))
    .join('，');
  return (
    <div className="story-stage" ref={cycle.ref}>
      <svg viewBox="0 0 500 310" className="disc-figure" role="img" aria-label={id + '　' + description}>
        {picture({ x, y, z, t: cycle.time, set, setXY })}
      </svg>
      {period && (
        <div className="disc-transport">
          <button type="button" onClick={() => cycle.play(!cycle.running)}>
            {cycle.running ? <Pause size={14} /> : <Play size={14} />}
            {cycle.running ? '暂停' : '播放'}
          </button>
          <input
            type="range"
            aria-label="演示进度"
            min="0"
            max="1"
            step=".005"
            value={cycle.time}
            onChange={e => cycle.seek(+e.target.value)}
          />
          <button type="button" onClick={() => cycle.seek((cycle.time + 0.125) % 1)}>
            <SkipForward size={14} />
            单步
          </button>
        </div>
      )}
      <div className="story-control">
        <Setting axis={axes[primary]!} value={p[primary]} set={value => set(primary, value)} />
      </div>
    </div>
  );
}

const headings = new Map(BOOK_CHAPTERS.flatMap(c => c.sections.map(s => [s.num, s.title] as const)));

interface Comparison {
  before?: Positions;
  keep: () => void;
  exchange: () => void;
  clear: () => void;
}

function ComparisonTable({ study, p, before }: { study: Study; p: Positions; before: Positions }) {
  const changed = study.axes.map((axis, i) =>
    axis && p[i] !== before[i] ? [axis.name, axisText(axis, before[i]), axisText(axis, p[i])] : undefined,
  );
  const old = study.readings(...before);
  return (
    <table className="disc-table" aria-label="图中两次读数">
      <thead>
        <tr>
          <th scope="col">条件与读数</th>
          <th scope="col">参照</th>
          <th scope="col">现在</th>
        </tr>
      </thead>
      <tbody>
        {changed.map(
          (item, i) =>
            item && (
              <tr key={'in' + i}>
                <th scope="row">{item[0]}</th>
                <td>{item[1]}</td>
                <td>{item[2]}</td>
              </tr>
            ),
        )}
        {study.readings(...p).map(([key, value], i) => (
          <tr key={'out' + i}>
            <th scope="row">{key}</th>
            <td>{old[i][1]}</td>
            <td data-changed={old[i][1] !== value}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Discovery({
  study,
  p,
  change,
  go,
  pause,
  comparison,
}: {
  comparison?: Comparison;
  study: Study;
  p: Positions;
  change: (p: Positions) => void;
  go?: LessonOpeningProps['go'];
  pause?: Ref<() => void>;
}) {
  const { onSelectChapter } = usePublication();
  const { id, axes, primary = 0, lead, caption, why, test, next } = study;
  const [finding, follow] = study.notice(...p);
  const rows = study.readings(...p);
  const before = comparison?.before;
  const differs = before && p.some((v, i) => v !== before[i]);
  const onlyView = before && differs && p.every((v, i) => v === before[i] || axes[i]?.displayOnly);
  function set(i: number, v: number) {
    const a = axes[i];
    if (!a || !Number.isFinite(v)) return;
    const next: Positions = [...p];
    next[i] = stepTo(a, v);
    change(next);
  }
  // A drag in a plane is one observation. Two independent updates in the
  // same pointer event would both start from the previous coordinates.
  function setXY(x: number, y: number) {
    if (axes[1] && Number.isFinite(x) && Number.isFinite(y))
      change([stepTo(axes[0], x), stepTo(axes[1], y), p[2]]);
  }
  function visit() {
    onSelectChapter(Number(next[0].split('.')[0]) as ActiveChapter, next[0]);
  }
  return (
    <div className="opening-story discovery" data-discovery={id}>
      <h2>
        <span>{id}</span>
        {headings.get(id)}
      </h2>
      <p className="story-lead">{lead}</p>
      <div className="story-pair">
        <Display study={study} p={p} set={set} setXY={setXY} pause={pause} />
        <div className="story-copy">
          {axes.map(
            (a, i) =>
              a &&
              i !== primary && (
                <div key={i} className="disc-switch">
                  <Setting axis={a} value={p[i]} set={value => set(i, value)} />
                </div>
              ),
          )}
          {before ? (
            <ComparisonTable study={study} p={p} before={before} />
          ) : (
            <dl className="disc-values">
              {rows.map(([key, value], i) => (
                <div key={i}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="disc-finding" aria-live="polite">
            <strong className="story-result">{finding}</strong>
            <p>{follow}</p>
          </div>
          <div className="disc-tools">
            <button type="button" className="disc-reset" onClick={() => change(positions(study))}>
              <RotateCcw size={14} />
              复位
            </button>
            {comparison &&
              (!before ? (
                <button
                  type="button"
                  onClick={comparison.keep}
                  title={go ? '和本节探究笔记一起保存在本机' : '在本页临时保留，刷新或关闭页面后清除'}
                >
                  <Pin size={14} />
                  {go ? '留作参照' : '临时对照'}
                </button>
              ) : (
                <>
                  {differs && (
                    <button type="button" onClick={comparison.exchange}>
                      <ArrowLeftRight size={14} />
                      交换
                    </button>
                  )}
                  <button type="button" onClick={comparison.clear}>
                    <X size={14} />
                    清除参照
                  </button>
                </>
              ))}
            {before && !differs && <small>试着只改一个条件</small>}
            {onlyView && <small>只换了看图方式，物理条件相同</small>}
          </div>
        </div>
      </div>
      <p className="story-caption">{caption}</p>
      <details className="disc-why">
        <summary>{why[0]}</summary>
        <p>{why[1]}</p>
        {why[2] && <Formula display tex={why[2]} />}
        <p>{why[3]}</p>
      </details>
      <details className="disc-test">
        <summary>{test[0]}</summary>
        <p>{test[1]}</p>
      </details>
      <div className="story-path">
        {go && (
          <>
            <button type="button" onClick={() => go(0)}>
              预测练习
            </button>
            <button type="button" onClick={() => go(2)}>
              对照曲线
            </button>
            <button type="button" onClick={() => go(3)}>
              逐步看公式
            </button>
          </>
        )}
        <button type="button" className="story-next" onClick={visit}>
          {next[0]}　{next[1]} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

// Stable component identities keep playback, focus and open explanations intact
// when a reading changes. The original exercise still owns the first coordinate.
export const discoveryOpenings = new Map<string, ComponentType<LessonOpeningProps>>();
for (const [id, study] of studies) {
  if (!inquiries.has(id)) continue;
  discoveryOpenings.set(
    id,
    function BookExperiment({ position, observation, setPosition, go, pauseForReading, reference }) {
      const p = studyPositions(study, position, observation);
      const held = reference?.reading;
      const before = held && studyPositions(study, held.position, held.observation);
      return (
        <Discovery
          study={study}
          p={p}
          go={go}
          pause={pauseForReading}
          comparison={reference && { ...reference, before }}
          change={([x, y, z]) => setPosition(x, { kind: 'instrument', section: id, y, z })}
        />
      );
    },
  );
}

// A detour to a related chapter should not erase a comparison. Keep at
// most one current and one pinned reading per intro/review in this page.
// Nothing is written to disk or mixed into the 92 assessed lessons.
type TemporaryReading = { p: Positions; before?: Positions };
const temporaryReadings = new Map<string, TemporaryReading>();

function TemporaryExperiment({ study }: { study: Study }) {
  const { id } = study;
  const [{ p, before }, render] = useState<TemporaryReading>(
    () => temporaryReadings.get(id) ?? { p: positions(study) },
  );
  function update(next: TemporaryReading) {
    temporaryReadings.set(id, next);
    render(next);
  }
  return (
    <div className="inquiry wide disc-review" data-no-math="true">
      <Discovery
        study={study}
        p={p}
        change={next => update({ p: next, before })}
        comparison={{
          before,
          keep: () => update({ p, before: p }),
          clear: () => update({ p }),
          exchange: () => {
            if (before) update({ p: before, before: p });
          },
        }}
      />
    </div>
  );
}

export function ChapterExperiment({ id }: { id: string }) {
  const study = studies.get(id);
  return study ? <TemporaryExperiment key={id} study={study} /> : null;
}
