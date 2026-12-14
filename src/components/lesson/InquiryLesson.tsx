import { openingPositions } from './radiation.ts';
import { FieldPlate } from '../field/FieldPlate.tsx';
import { byLesson } from '../field/stories.ts';
import { memo, useEffect, useState, useRef, type ReactNode, type ComponentType } from 'react';
import { ArrowRight, ArrowLeft, ArrowDown, NotebookPen, Sparkles, Check } from 'lucide-react';
import { inquiries } from '../../data/inquiries.ts';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { getLessonHardware } from '../../data/hardwareRealismCatalog.ts';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { ChapterEtching } from '../../publication/ChapterEtching.tsx';
import { RichText } from '../RichText.tsx';
import { Proof } from '../proof/Proof.tsx';
import { ApparatusScene } from '../proof/ApparatusScene.tsx';
import { Trace } from './Trace.tsx';
import { direction, fmt, predictions, readEntry, writeEntry, type Entry } from './record.ts';
import { buildInquiryAiPrompt } from '../../utils/aiContextPack.ts';
import { copyTextToClipboard } from '../../utils/dataExport.ts';

export const phases = ['提出问题', '建立直觉', '动手探索', '公式链', '实验验证'];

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
  setPosition: (x: number) => void;
  go: (step: number) => void;
};

export const InquiryLesson = memo(function InquiryLesson({
  id,
  opening: Opening,
  children,
}: {
  id: string;
  opening?: ComponentType<LessonOpeningProps>;
  children?: (x: number, setX: (value: number) => void) => ReactNode;
}) {
  const q = inquiries.get(id)!;
  const ch = BOOK_CHAPTERS[Number(id.split('.')[0]) - 1];
  const title = ch.sections.find((s) => s.num === id)?.title ?? q.question;
  const specimen = getLessonHardware(id);
  const [step, setStep] = useState(Opening ? -1 : 0);
  const [record, store] = useState(() => readEntry(id));
  const [saved, confirm] = useState(true);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [hasFollowingLab, setHasFollowingLab] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState(() => readEntry(id).note ?? '');
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saved'>('idle');
  const [copiedAi, setCopiedAi] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const labRef = useRef<HTMLElement | null>(null);
  const recordRef = useRef(record);
  recordRef.current = record;

  useEffect(() => {
    const lab = findFollowingLab(panel.current);
    labRef.current = lab;
    setHasFollowingLab(Boolean(lab));
  }, [id]);

  // Debounced auto-save for personal inquiry notes (Audit #5)
  useEffect(() => {
    if (noteDraft === (recordRef.current.note ?? '')) return;
    const timer = window.setTimeout(() => {
      const next = { position: Opening ? openingPositions[id] : undefined, ...recordRef.current, note: noteDraft };
      store(next);
      confirm(writeEntry(id, next));
      setNoteStatus('saved');
      window.setTimeout(() => setNoteStatus('idle'), 1600);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [id, noteDraft, Opening]);

  const activePhases = hasFollowingLab ? phases.slice(0, 4) : phases;
  const lastStepIndex = activePhases.length - 1;
  const safeStep = Math.min(step, lastStepIndex);

  const x = record.position ?? (Opening ? openingPositions[id] : undefined) ?? q.reference;
  const [inputName, inputUnit = ''] = q.input.split(' / ');
  const [outputName, outputUnit = ''] = q.output.split(' / ');
  const answer = direction(q);
  const prediction = record.prediction;
  const m = record.measurement;
  const update = (patch: Partial<Entry>) => {
    const next = { ...recordRef.current, ...patch };
    store(next);
    confirm(writeEntry(id, next));
  };
  const setX = (value: number) => {
    update({ position: value });
    setDraft('');
    setError('');
  };
  function go(n: number) {
    const clamped = Math.max(Opening ? -1 : 0, Math.min(n, lastStepIndex));
    if (Opening && record.position === undefined && clamped >= 2) update({ position: x });
    else if (clamped === 2 && children && record.position === undefined) update({ position: q.trial });
    setStep(clamped);
    const root = panel.current;
    if (root) {
      const top = root.getBoundingClientRect().top;
      if (top < 54 || top > 155) root.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  function jumpToFollowingLab() {
    const target = labRef.current ?? findFollowingLab(panel.current);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  async function handleCopyForAi() {
    const prompt = buildInquiryAiPrompt({
      inquiry: q,
      entry: { ...recordRef.current, note: noteDraft },
      x,
      sectionTitle: title,
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedAi(true);
      window.setTimeout(() => setCopiedAi(false), 2000);
    }
  }
  const pair = (
    <div className="iq-pair">
      {[q.reference, q.trial].map((t, i) => (
        <button type="button" key={t} aria-pressed={x === t} onClick={() => setX(t)}>
          <span>
            {i ? 'B' : 'A'}　{fmt(t)}
          </span>
          <b>{fmt(q.evaluate(t))}</b>
        </button>
      ))}
    </div>
  );
  const plate = byLesson.get(id);
  const special = (children || plate) && safeStep === 2;
  const hasNote = noteDraft.trim().length > 0;
  return (
    <div className="wide inquiry" data-lesson={id} data-no-math="true" ref={panel}>
      {Opening && (
        <div hidden={safeStep !== -1}>
          <Opening position={x} setPosition={setX} go={go} />
        </div>
      )}
      {safeStep >= 0 && Opening && (
        <button type="button" className="reading-back" onClick={() => go(-1)}>
          <ArrowLeft size={15} /> 返回图解
        </button>
      )}
      {safeStep >= 0 && <header className="iq-head">
        <div>
          <div className="iq-folio">
            <b>{id}</b>
            <span />
            <RichText text={title} />
          </div>
          <h2>{q.question}</h2>
        </div>
        {safeStep !== 0 && <ChapterEtching id={ch.id} />}
      </header>}
      {safeStep >= 0 && <nav className="iq-steps" aria-label={id + ' 学习过程'}>
        {activePhases.map((name, i) => (
          <button
            type="button"
            key={name}
            aria-current={safeStep === i ? 'step' : undefined}
            onClick={() => go(i)}
          >
            <span>0{i + 1}</span>
            {name}
            {i === 2 && plate && (
              <span className="field-dot" aria-label="动态图解">
                ◉
              </span>
            )}
          </button>
        ))}
      </nav>}
      {safeStep === 0 && (
        <HardwareSpecimenStrip specimen={specimen} variant="inquiry" />
      )}
      {special && children?.(x, setX)}
      {special && plate && (
        <FieldPlate
          plate={plate}
          x={x}
          mode={record.mode ?? plate.steps[0].mode}
          onChange={(position, mode) => {
            update({ position, mode });
            setDraft('');
            setError('');
          }}
        />
      )}
      {safeStep === 3 && (
        <>
          <Proof q={q} x={x} setX={setX} />
          <div className="iq-turn">
            <button type="button" onClick={() => go(2)}>
              <ArrowLeft size={15} />
              动手探索
            </button>
            {hasFollowingLab ? (
              <button
                type="button"
                className="iq-jump-lab"
                onClick={jumpToFollowingLab}
              >
                进入下方实景实验台
                <ArrowDown size={15} />
              </button>
            ) : (
              <button type="button" onClick={() => go(4)}>
                实验验证
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </>
      )}
      {safeStep >= 0 && !special && safeStep !== 3 && (
        <div className="iq-panel">
          {safeStep === 0 ? (
            <div className="iq-front">
              <div className="iq-front-scene">
                <ApparatusScene
                  lessonId={q.id}
                  x={q.reference}
                  normX={(q.reference - q.min) / (q.max - q.min || 1)}
                  result={q.evaluate(q.reference)}
                  compact
                />
              </div>
              <div className="iq-known">
                <span />
                <span>{q.input}</span>
                <span>{q.output}</span>
                <b>A</b>
                <strong>{fmt(q.reference)}</strong>
                <strong>{fmt(q.evaluate(q.reference))}</strong>
                <b>B</b>
                <strong>{fmt(q.trial)}</strong>
                <strong>?</strong>
              </div>
            </div>
          ) : (
            <Trace q={q} x={x} setX={setX} measurement={m} step={safeStep} />
          )}
          <div className="iq-copy">
            {safeStep === 0 && (
              <>
                <h3>先做一个预测</h3>
                <details>
                  <summary>查看参数范围与对照条件</summary>
                  <p>
                    自变量范围 {fmt(q.min)}–{fmt(q.max)} {inputUnit}。先比较基准工况 A 与试探工况 B 下「
                    {outputName}」的定性变化方向，再进入模型核验。
                  </p>
                </details>
                <p>
                  将{inputName}从 {fmt(q.reference)} {inputUnit} 调到 {fmt(q.trial)} {inputUnit}，
                  <strong>{outputName}</strong>会怎样变化？
                </p>
                <div className="iq-options">
                  {predictions.map((v, i) => (
                    <button
                      type="button"
                      key={v}
                      aria-pressed={prediction === i - 1}
                      onClick={() => {
                        update({ prediction: i - 1, position: q.trial });
                        setDraft('');
                        setError('');
                        go(1);
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </>
            )}
            {safeStep === 1 && (
              <>
                <h3>
                  {prediction === undefined
                    ? '比较两次读数'
                    : prediction === answer
                      ? '预测与模型一致'
                      : '再看一眼变化的方向'}
                </h3>
                <p>{q.intuition}</p>
                {pair}
                <p>
                  {prediction !== undefined && <>你的预测是{predictions[prediction + 1]}。</>}从 A 到
                  B，模型给出的结果是<b>{predictions[answer + 1]}</b>。点选读数可在图中定位。
                </p>
              </>
            )}
            {safeStep === 2 && (
              <>
                <h3>只改变一个条件</h3>
                <p>
                  保持其余条件不变，拖动滑块观察「{inputName}」变化对「{outputName}」的定量敏感度。
                </p>
                <p>点选 A，再按「固定对照点」。移到 B，记下差值。把滑块往回调一格，读数变化了多少？</p>
                {pair}
              </>
            )}
            {safeStep === 4 && (
              <>
                <h3>用另一份读数核对</h3>
                <p>
                  将{inputName}固定在 {fmt(x)} {inputUnit}
                  。输入独立计算、仿真或实测的同单位数值，与曲线比较。
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const value = Number(draft);
                    if (!draft.trim() || !Number.isFinite(value) || Math.abs(value) > 1e12) {
                      setError('请填写有效的有限数值。');
                      return;
                    }
                    update({ measurement: { x, value } });
                    setDraft('');
                    setError('');
                  }}
                >
                  <label htmlFor={'compare-' + id}>{q.output}</label>
                  <div className="iq-row">
                    <input
                      type="number"
                      step="any"
                      value={draft}
                      id={'compare-' + id}
                      placeholder="填写对照值"
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <button type="submit">核对</button>
                  </div>
                </form>
                <div className="iq-verify-helpers">
                  <button
                    type="button"
                    className="iq-fill-ref"
                    onClick={() => {
                      update({ position: q.trial });
                      setDraft(fmt(q.evaluate(q.trial)));
                      setError('');
                    }}
                  >
                    填入 B 点参考值（{fmt(q.evaluate(q.trial))} {outputUnit}）
                  </button>
                </div>
                <div role="status">
                  {error ||
                    (m && (
                      <>
                        ◇ {inputName}为 {fmt(m.x)} {inputUnit} 时，记录值为 {fmt(m.value)}，与模型值{' '}
                        {fmt(q.evaluate(m.x))} 的差为{' '}
                        <b>
                          {fmt(m.value - q.evaluate(m.x))} {outputUnit}
                        </b>
                        。
                        <button type="button" onClick={() => update({ measurement: undefined })}>
                          清除记录
                        </button>
                      </>
                    ))}
                </div>
              </>
            )}
            {!saved && <small>本机存储不可用，当前记录仅保存在本次会话中。</small>}
            <div className="iq-turn">
              {safeStep > 0 && (
                <button type="button" onClick={() => go(safeStep - 1)}>
                  <ArrowLeft size={15} />
                  上一步
                </button>
              )}
              {safeStep < lastStepIndex ? (
                <button type="button" onClick={() => go(safeStep + 1)}>
                  {safeStep === 0 ? '直接看模型' : safeStep === 1 && plate ? '进入动态图解' : activePhases[safeStep + 1]}
                  <ArrowRight size={15} />
                </button>
              ) : (
                <button type="button" onClick={() => go(0)}>
                  回到问题
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {special && (
        <div className="iq-turn">
          <button type="button" onClick={() => go(1)}>
            <ArrowLeft size={15} />
            上一步
          </button>
          <button type="button" onClick={() => go(safeStep + 1)}>
            {activePhases[safeStep + 1]}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      <div className="iq-utility-bar">
        <button
          type="button"
          className="iq-util-btn"
          aria-expanded={noteOpen}
          onClick={() => setNoteOpen((v) => !v)}
        >
          <NotebookPen size={14} />
          <span>探究笔记{hasNote ? '（已记）' : ''}</span>
        </button>
        <button
          type="button"
          className="iq-util-btn iq-util-ai"
          onClick={handleCopyForAi}
          title="将本节物理问题、公式链与当前参数打包为 Markdown 提示词，粘贴给任意 AI 或右侧 AI 导师"
        >
          {copiedAi ? <Check size={14} /> : <Sparkles size={14} />}
          <span>{copiedAi ? '已复制 AI 提示词' : '复制给 AI'}</span>
        </button>
      </div>
      {noteOpen && (
        <div className="iq-note-drawer">
          <div className="iq-note-prompt">
            <span>延伸思考：</span>
            {q.reflection}
          </div>
          <textarea
            rows={3}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="记录你的物理直觉、实验观察或疑问（自动保存，可在首页学习档案一键导出 Markdown 笔记）..."
            aria-label={id + ' 探究笔记'}
          />
          <div className="iq-note-foot">
            <span>{noteStatus === 'saved' ? '已自动保存到本机学习档案' : '自动保存 · 支持首页「导出探究笔记 (.md)」'}</span>
          </div>
        </div>
      )}
    </div>
  );
});


