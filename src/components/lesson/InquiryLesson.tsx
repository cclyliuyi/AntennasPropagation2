import { sectionForActivity } from '../../data/ch01Outline.ts';
import { OpeningPath } from './OpeningPage.tsx';
import { discoveryOpenings } from './discovery/Discovery.tsx';
import { studies } from './discovery/registry.ts';
import { openingPositions } from './radiation.ts';
import { ReadingComparison } from './ReadingComparison.tsx';
import { gratingPresets } from './grating.ts';
import type { Observation } from './observation.ts';
import { FieldPlate } from '../field/FieldPlate.tsx';
import { byLesson } from '../field/stories.ts';
import { memo, useEffect, useState, useRef, type ReactNode, type ComponentType, type Ref } from 'react';
import { ArrowRight, ArrowLeft, ArrowDown } from 'lucide-react';
import { inquiries } from '../../data/inquiries.ts';
import { chapterTasks } from '../inquiry/methods.ts';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { getLessonHardware } from '../../data/hardwareRealismCatalog.ts';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { RichText } from '../RichText.tsx';
import { Proof } from '../proof/Proof.tsx';
import { CompareReadings, Transfer, Verification } from './LessonActivities.tsx';
import { Trace } from './Trace.tsx';
import { readEntry, writeEntry, type Entry } from './record.ts';
import { learningStages } from './transferCases.ts';

function findFollowingLab(panelEl: HTMLElement | null): HTMLElement | null {
  if (!panelEl) return null;
  const host = panelEl.closest<HTMLElement>('[data-inquiry]') ?? panelEl;
  const section = host.closest<HTMLElement>('section, article.section-anchor, [id^="s"]');
  if (!section) return null;

  const isLabCandidate = (el: HTMLElement): boolean => {
    if (el === panelEl || el === host) return false;
    if (el.matches('.inquiry, [data-inquiry], .reinforce-drawer, .deriv-card, .mc-card, .micro-check')) {
      return false;
    }
    if (
      el.matches(
        '.sb, .sbx, .sandbox, .sandbox-card, .ch05-sandbox, .workshop-shell, .t2-shell, .lab-card, [id^="sb-"], [id^="sbx-"], [id^="sandbox-"], [id^="vna-lab"]'
      )
    ) {
      return true;
    }
    if (el.querySelector('[data-hardware-specimen="sandbox"]')) return true;
    const interactive = el.querySelector<HTMLElement>('canvas, input[type="range"], [role="slider"]');
    if (
      interactive &&
      !interactive.closest('.inquiry, [data-inquiry], .reinforce-drawer, .deriv-card, .mc-card')
    ) {
      return true;
    }
    return false;
  };

  let cursor: HTMLElement | null = host;
  while (cursor && cursor !== section) {
    let sib = cursor.nextElementSibling as HTMLElement | null;
    while (sib) {
      if (sib.matches('.inquiry, [data-inquiry], h2, .sec-head')) return null;
      if (isLabCandidate(sib)) return sib;
      if (sib.querySelector('.inquiry, [data-inquiry]')) return null;
      sib = sib.nextElementSibling as HTMLElement | null;
    }
    cursor = cursor.parentElement;
  }
  return null;
}

export type LessonOpeningProps = {
  position: number;
  observation?: Observation;
  setPosition: (x: number, observation?: Observation) => void;
  onTransfer?: (position: number, observation?: Observation) => void;
  pauseForReading?: Ref<() => void>;
  reference?: {
    reading?: Entry['comparison'];
    keep: () => void;
    exchange: () => void;
    clear: () => void;
  };
};

export const InquiryLesson = memo(function InquiryLesson({
  id,
  opening: customOpening,
  workbook = false,
  onTransfer,
  renderReading,
  onReadingChange,
  children,
}: {
  id: string;
  opening?: ComponentType<LessonOpeningProps>;
  /** The section already has a physical experiment. Open its recorded exercises directly. */
  workbook?: boolean | ((book: {
    notebook: ReactNode;
    note: string;
    saveNote: (note: string) => void;
    saved: boolean;
  }) => ReactNode);
  onTransfer?: LessonOpeningProps['onTransfer'];
  // In a continuous chapter the illustration and the optional notebook share one reading.
  renderReading?: (picture: ReactNode, notebook: ReactNode, value: number, setValue: (x: number) => void, observation?: Observation) => ReactNode;
  onReadingChange?: (value: number) => void;
  children?: (x: number, setX: (value: number) => void) => ReactNode;
}) {
  const Opening = workbook ? undefined : customOpening ?? discoveryOpenings.get(id);
  const continuous = !!renderReading;
  const q = inquiries.get(id)!;
  const ch = BOOK_CHAPTERS[Number(id.split('.')[0]) - 1];
  const title = ch.sections.find((s) => s.num === sectionForActivity(id))?.title ?? q.question;
  const specimen = getLessonHardware(id);
  const [step, setStep] = useState(Opening ? -1 : 0);
  const [record, store] = useState(() => readEntry(id));
  const [saved, confirm] = useState(true);
  const [hasFollowingLab, setHasFollowingLab] = useState(false);
  const [insideSupplement, setInsideSupplement] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const pictureRef = useRef<HTMLDivElement>(null);
  const pauseForReading = useRef<(() => void) | null>(null);
  const [recall, setRecall] = useState(0);
  const recordRef = useRef(record);
  const plate = byLesson.get(id);
  const special = !!(children || plate);
  const x = record.position ?? openingPositions[id] ?? studies.get(id)?.axes[0].start
    ?? plate?.lessonStart?.x ?? (children ? q.trial : q.reference);
  const mode = record.mode ?? plate?.lessonStart?.mode ?? plate?.steps[0].mode;

  useEffect(() => {
    const root = panel.current;
    if (continuous) return;
    setHasFollowingLab(Boolean(findFollowingLab(root)));
    setInsideSupplement(Boolean(root?.closest('details')));
    if (!Opening || !root) return;
    const showOpening = () => setStep(-1);
    root.addEventListener('show-lesson-opening', showOpening);
    return () => root.removeEventListener('show-lesson-opening', showOpening);
  }, [id, Opening, continuous]);

  const update = (patch: Partial<Entry>) => {
    const next = { ...recordRef.current, ...patch };
    if (plate && patch.position !== undefined && !('mode' in patch)) next.mode = mode;
    recordRef.current = next;
    if (patch.position !== undefined && patch.position !== record.position) onReadingChange?.(patch.position);
    store(next);
    confirm(writeEntry(id, next));
  };
  const setX = (position: number, observation?: Observation) => {
    if (observation?.kind === 'grating') {
      const preset = gratingPresets.indexOf(observation.spacing);
      update({ position, observation, mode: preset < 0 ? undefined : preset });
    } else update(observation ? { position, observation } : { position });
  };
  const activity = { q, x, setX, record, update };

  function go(index: number) {
    setStep(Math.max(Opening ? -1 : 0, Math.min(index, learningStages.length - 1)));
    const root = renderReading && index === -1 ? pictureRef.current : panel.current;
    if (!root) return;
    const top = root.getBoundingClientRect().top;
    if (top < 54 || top > 155) root.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function keepReading(exchange = false) {
    pauseForReading.current?.();
    const { position = x, observation, comparison } = recordRef.current;
    const current = { position, observation };
    if (exchange && comparison) {
      const obs = comparison.observation;
      const preset = obs?.kind === 'grating' ? gratingPresets.indexOf(obs.spacing) : -1;
      update({
        position: comparison.position, observation: obs, comparison: current,
        ...(id === '5.6' ? { mode: preset < 0 ? undefined : preset } : {}),
      });
      // Recreate visual clocks at their stored time, with autoplay disabled for sampling.
      if (customOpening) setRecall(n => n + 1);
      go(-1);
    } else {
      update({ position, comparison: current });
    }
  }

  const picture = Opening && (
    <div hidden={!renderReading && step !== -1}>
      <Opening
        key={recall}
        pauseForReading={pauseForReading}
        position={x}
        observation={record.observation}
        setPosition={setX}
        onTransfer={onTransfer}
        reference={{
          reading: record.comparison,
          keep: () => keepReading(),
          exchange: () => keepReading(true),
          clear: () => update({ comparison: undefined }),
        }}
      />
      {customOpening && (
        <ReadingComparison
          id={id} position={x} entry={record}
          onKeep={() => keepReading()} onExchange={() => keepReading(true)}
          onReturn={() => go(-1)} onClear={() => update({ comparison: undefined })}
        />
      )}
      {!renderReading && (insideSupplement ? <OpeningPath id={id} go={go} /> :
        <details className="reading-extras">
          <summary>延伸探究与笔记</summary>
          <OpeningPath id={id} go={go} />
        </details>
      )}
    </div>
  );
  const notebook = (
    <div className="wide inquiry" data-lesson={renderReading ? undefined : id} data-no-math="true" ref={panel}>
      {renderReading ? step === -1 && <OpeningPath id={id} go={go} /> : picture}
      {Opening && step >= 0 && (
        <button type="button" className="reading-back" onClick={() => go(-1)}>
          <ArrowLeft size={15} />返回图解
        </button>
      )}
      {step >= 0 && <header className="iq-head">
        <div>
          <div className="iq-folio">
            <b>{sectionForActivity(id)}</b>
            <span />
            <RichText text={title} />
          </div>
          <h2>{q.question}</h2>
        </div>
      </header>}
      {step >= 0 && <nav className="iq-steps" aria-label={sectionForActivity(id) + ' 学习过程'}>
        {learningStages.map((name, i) => (
          <button
            type="button"
            key={name}
            aria-current={step === i ? 'step' : undefined}
            onClick={() => go(i)}
          >
            <span aria-hidden="true">0{i + 1}</span>{name}
          </button>
        ))}
      </nav>}
      {step === 0 && (
        <div className="iq-experiment">
          {special ? (
            <>
              {children?.(x, setX)}
              {plate && (
                <FieldPlate
                  plate={plate}
                  x={x}
                  mode={mode!}
                  onChange={(position, mode) => update({
                    position, mode,
                    ...(id === '5.6' ? { observation: { kind: 'grating', spacing: gratingPresets[mode] } } : {}),
                  })}
                />
              )}
              <details className="iq-fold">
                <summary>用 A、B 两组读数检验预测</summary>
                <CompareReadings {...activity} />
              </details>
            </>
          ) : (
            <div className="iq-panel">
              <Trace q={q} x={x} setX={setX} measurement={record.measurement} />
              <CompareReadings {...activity} />
            </div>
          )}
          <details className="iq-fold iq-hardware">
            <summary>对照实物<span>{specimen.componentName}</span></summary>
            <HardwareSpecimenStrip specimen={specimen} variant="inquiry" />
          </details>
        </div>
      )}
      {step === 1 && (
        <div className="iq-research">
          <Proof q={q} x={x} setX={setX} />
          <details className="iq-fold">
            <summary>用独立读数核对模型<span>{record.measurement ? '已有一条对照记录' : '计算、仿真或实测'}</span></summary>
            <Verification {...activity} />
          </details>
        </div>
      )}
      {step === 2 && (
        <Transfer {...activity} saved={saved} revisit={value => { setX(value); go(0); }} />
      )}
      {!saved && <p className="iq-save-warning" role="status">本机存储不可用，当前记录只保留到本次会话结束。请及时导出探究笔记。</p>}
      {step >= 0 && <div className="iq-turn">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)}>
            <ArrowLeft size={15} />{learningStages[step - 1]}
          </button>
        )}
        {step > 0 && chapterTasks[ch.id].section === id && (
          <button type="button" onClick={() => {
            const target = panel.current?.ownerDocument.querySelector<HTMLElement>(`[data-thought-chapter="${ch.id}"]`);
            const fold = target?.closest('details');
            if (fold) fold.open = true;
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: 'start', behavior: 'instant' });
          }}>
            从公式到思想 <ArrowDown size={15} />
          </button>
        )}
        {hasFollowingLab && (
          <button type="button" className="iq-jump-lab" onClick={() => {
            findFollowingLab(panel.current)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}>
            进入下方实景实验台 <ArrowDown size={15} />
          </button>
        )}
        <button type="button" className="iq-next" onClick={() => go((step + 1) % learningStages.length)}>
          {learningStages[step + 1] ?? '再做一次实验'} <ArrowRight size={15} />
        </button>
      </div>}
    </div>
  );
  if (typeof workbook === 'function') {
    return workbook({notebook, note: record.note ?? '', saveNote: note => update({note}), saved});
  }
  if (!renderReading) return notebook;
  return renderReading(
    <div ref={pictureRef} data-lesson={id} className="wide inquiry" data-no-math="true">
      {picture}
      {!saved && <p role="status">本次读数暂时无法保存在本机。</p>}
    </div>,
    notebook, x, setX, record.observation,
  );
});

