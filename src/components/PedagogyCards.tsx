import { memo, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, ChevronDown, ArrowRight, RotateCcw, Eye } from 'lucide-react';
import { MisconceptionItem, MicroCheckSpec, WhatIfItem } from '../data/ch01Data.ts';
import { dipolePattern, solveYagi } from '../kernel/wire/index.ts';
import { MathProse } from './RichText.tsx';
import { usePublication } from '../publication/PublicationContext.tsx';
import { createRng } from '../kernel/core/prng.ts';

function shuffledOrder(items: string[], id: string) {
  const result = [...items];
  const seed = Array.from(id).reduce((n, ch) => Math.imul(31, n) + ch.charCodeAt(0), 0);
  const rng = createRng(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result.every((item, i) => item === items[i])) {
    result.push(result.shift()!);
  }
  return result;
}

function PresenterAnswerShield({
  label = '揭晓物理真相与解析',
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  const { presenterMode } = usePublication();
  const [revealed, setRevealed] = useState(false);

  if (!presenterMode || revealed) {
    return <>{children}</>;
  }

  return (
    <div className="t2-presenter-shield">
      <button
        type="button"
        className="ibtn sm pri"
        onClick={() => setRevealed(true)}
      >
        <Eye size={13} />
        {label}
      </button>
      <span>大屏演示模式已遮挡答案，点击向全班揭晓</span>
    </div>
  );
}

interface GateCardProps {
  id: 'G1' | 'G2' | 'G3' | 'G4';
  title: string;
  task: string;
  passed: boolean;
  statusChips: Array<{ label: string; ok?: boolean; warn?: boolean }>;
  hintText?: string;
  passMessage: string;
  extraAction?: { label: string; onClick: () => void };
}

export const GateCard = memo(function GateCard({
  id,
  title,
  task,
  passed,
  statusChips,
  hintText,
  passMessage,
  extraAction,
}: GateCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <MathProse>
    <div
      className={`reinforce-drawer${open ? ' is-open' : ''}${passed ? ' pass' : ''}`}
      id={`gate-${id}`}
      data-reinforce="gate"
    >
      <button
        type="button"
        className="reinforce-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="reinforce-trigger-left">
          <span className="reinforce-kicker">实验挑战 · {id}</span>
          <span className="reinforce-title">{title}</span>
        </span>
        <span className={`reinforce-meta${passed ? ' is-done' : ''}`}>
          {passed ? (
            <>
              <CheckCircle2 size={13} /> 已达标
            </>
          ) : (
            open ? '收起任务' : '展开任务'
          )}
          <ChevronDown
            size={14}
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.16s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div className="reinforce-body">
          <p className="q" style={{ margin: '0 0 10px', fontFamily: 'var(--f-body)', fontSize: 15.5, color: 'var(--c-ink)' }}>
            {task}
          </p>
          <div className="row" style={{ marginBottom: 8 }}>
            {statusChips.map((chip) => (
              <span
                key={chip.label}
                className={`tag-badge num${chip.ok ? ' ok' : chip.warn ? ' warn' : ''}`}
              >
                {chip.label}
              </span>
            ))}
          </div>
          {!passed && hintText && (
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', background: 'var(--c-sunk)', padding: '8px 12px', borderRadius: 6 }}>
              提示：{hintText}
            </div>
          )}
          {passed && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--c-rule)' }}>
              <p style={{ margin: 0, fontFamily: 'var(--f-body)', fontSize: 15.5, lineHeight: '28px', color: 'var(--c-ink)' }}>
                {passMessage}
              </p>
              {extraAction && (
                <button
                  type="button"
                  className="ibtn sm"
                  style={{ marginTop: 10 }}
                  onClick={extraAction.onClick}
                >
                  <ArrowRight size={13} />
                  {extraAction.label}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
    </MathProse>
  );
});

interface MisconceptionCardProps {
  item: MisconceptionItem;
  onTryPreset: (sandboxId: string, preset: Record<string, unknown>) => void;
}

export const MisconceptionCard = memo(function MisconceptionCard({ item, onTryPreset }: MisconceptionCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <MathProse>
    <div
      className={`reinforce-drawer${open ? ' is-open' : ''}`}
      id={`miscon-${item.id}`}
      data-reinforce="misconception"
    >
      <button
        type="button"
        className="reinforce-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="reinforce-trigger-left">
          <span className="reinforce-kicker">易错辨析 · {item.id}</span>
          <span className="reinforce-title">{item.myth}</span>
        </span>
        <span className="reinforce-meta">
          {open ? '收起辨析' : '查看真相'}
          <ChevronDown
            size={14}
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.16s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div className="reinforce-body">
          <PresenterAnswerShield label="揭晓物理真相">
            <p className="truth" style={{ margin: '0 0 8px', color: 'var(--c-ink)', fontSize: 14, lineHeight: '25px' }}>
              <strong style={{ color: 'var(--c-pine)' }}>物理真相：</strong>
              {item.truth}
            </p>
          </PresenterAnswerShield>
          <p style={{ margin: '0 0 12px', color: 'var(--c-ink2)', fontSize: 13, lineHeight: '21px' }}>
            反证思考：{item.question}
          </p>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => onTryPreset(item.targetSandbox, item.preset)}
          >
            <ArrowRight size={13} />
            {item.actionLabel}
          </button>
        </div>
      )}
    </div>
    </MathProse>
  );
});

interface WhatIfStripProps {
  items: WhatIfItem[];
  onApply: (sandboxId: string, preset: Record<string, unknown>) => void;
}

export const WhatIfStrip = memo(function WhatIfStrip({ items, onApply }: WhatIfStripProps) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = items.find((w) => w.id === activeId);

  return (
    <MathProse>
    <div className={`reinforce-drawer${open ? ' is-open' : ''}`} data-reinforce="whatif">
      <button
        type="button"
        className="reinforce-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="reinforce-trigger-left">
          <span className="reinforce-kicker">极限情形 · WHAT-IF</span>
          <span className="reinforce-title">点击极端参数预设，观察边界物理现象</span>
        </span>
        <span className="reinforce-meta">
          {items.length} 组情形 · {open ? '收起' : '展开'}
          <ChevronDown
            size={14}
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.16s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div className="reinforce-body">
          <div className="row" style={{ gap: 8 }}>
            {items.map((w) => (
              <button
                key={w.id}
                type="button"
                className={`ibtn sm${activeId === w.id ? ' pri' : ''}`}
                onClick={() => {
                  setActiveId(w.id);
                  onApply(w.targetSandbox, w.preset);
                }}
              >
                {w.question}
              </button>
            ))}
          </div>
          {active && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                background: 'var(--c-sunk)',
                borderRadius: 6,
                fontSize: 13,
                lineHeight: '22px',
                display: 'grid',
                gap: 6,
              }}
            >
              <div>
                <strong style={{ color: 'var(--c-pine)' }}>现象（已同步至 {active.targetSandbox}）：</strong>
                {active.phenomenon}
              </div>
              <div>
                <strong style={{ color: 'var(--c-pine)' }}>原因：</strong>
                {active.why}
              </div>
              <div>
                <strong style={{ color: 'var(--c-copper)' }}>工程代价：</strong>
                {active.tradeoff}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </MathProse>
  );
});

interface MicroCheckGroupProps {
  section: string;
  checks: MicroCheckSpec[];
  completedIds: Record<string, boolean>;
  onComplete: (id: string, ok: boolean) => void;
}

export const MicroCheckGroup = memo(function MicroCheckGroup({ section, checks, completedIds, onComplete }: MicroCheckGroupProps) {
  const [open, setOpen] = useState(false);
  if (checks.length === 0) return null;
  const passedCount = checks.filter((c) => completedIds[c.id]).length;
  const allPassed = passedCount === checks.length;

  return (
    <div
      className={`reinforce-drawer${open ? ' is-open' : ''}`}
      id={`mc-${section}`}
      data-reinforce="microcheck"
    >
      <button
        type="button"
        className="reinforce-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="reinforce-trigger-left">
          <span className="reinforce-kicker">随堂强化自测 · §{section}</span>
          <span className="reinforce-title">检验本节核心概念（按需作答）</span>
        </span>
        <span className={`reinforce-meta${allPassed ? ' is-done' : ''}`}>
          {passedCount} / {checks.length} 已完成 · {open ? '收起自测' : '开始自测'}
          <ChevronDown
            size={14}
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.16s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div className="reinforce-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {checks.map((mc) => (
            <SingleMicroCheck
              key={mc.id}
              spec={mc}
              passed={!!completedIds[mc.id]}
              onResult={(ok) => onComplete(mc.id, ok)}
            />
          ))}
        </div>
      )}
    </div>
  );
});

function SingleMicroCheck({
  spec,
  passed,
  onResult,
}: {
  spec: MicroCheckSpec;
  passed: boolean;
  onResult: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [mcqAttempts, setMcqAttempts] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [numVal, setNumVal] = useState('');
  const [numRes, setNumRes] = useState<boolean | null>(null);
  const [sortMap, setSortMap] = useState<Record<string, 'lumped' | 'distributed'>>({});
  const [sortChecked, setSortChecked] = useState(false);
  const [triplePicks, setTriplePicks] = useState<Record<number, string>>({});
  const [clickDeg, setClickDeg] = useState<number | null>(null);
  const [pairMap, setPairMap] = useState<Record<string, string>>({});
  const [pairChecked, setPairChecked] = useState(false);
  const [uvClick, setUvClick] = useState<{ u: number; v: number } | null>(null);
  const [pickedEdges, setPickedEdges] = useState<Record<string, boolean>>({});
  const [edgeChecked, setEdgeChecked] = useState(false);
  const [modeMap, setModeMap] = useState<Record<string, string>>({});
  const [modeChecked, setModeChecked] = useState(false);
  const [feedFrac, setFeedFrac] = useState(0.08);
  const [feedChecked, setFeedChecked] = useState(false);
  const [multiPicked, setMultiPicked] = useState<Record<string, boolean>>({});
  const [multiChecked, setMultiChecked] = useState(false);
  const [clockDeg, setClockDeg] = useState(0);
  const [clockChecked, setClockChecked] = useState(false);
  const shuffled = useMemo(() => spec.orderItems ? shuffledOrder(spec.orderItems, spec.id) : [], [spec.orderItems, spec.id]);
  const [orderPicked, setOrderPicked] = useState<string[]>([]);
  const [orderChecked, setOrderChecked] = useState(false);
  const [meridTheta, setMeridTheta] = useState<number | null>(null);
  const [hpbwClicks, setHpbwClicks] = useState<number[]>([]);
  const [polDelta, setPolDelta] = useState(0);
  const [polChecked, setPolChecked] = useState(false);
  // Chapter 4 interactive micro-check states (MC-1, MC-4, MC-14)
  const [wirePts, setWirePts] = useState<[number, number, number]>([0.5, 0.5, 0.5]);
  const [wireChecked, setWireChecked] = useState(false);
  const [patMatchMap, setPatMatchMap] = useState<Record<string, string>>({});
  const [patMatchChecked, setPatMatchChecked] = useState(false);
  const [dirLen, setDirLen] = useState(0.5);
  const [dirChecked, setDirChecked] = useState(false);

  const renderCheck = () => {
  if (spec.kind === 'mcq') {
    const isCorrect = picked === spec.answer;
    const revealed = isCorrect || mcqAttempts >= 2;
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div className="opts">
          {spec.options?.map((opt) => {
            const letter = opt.trim().charAt(0);
            const isMine = picked === letter;
            const isRight = letter === spec.answer;
            const wasWrong = wrongPicks.includes(letter);
            const cls = revealed
              ? isRight
                ? 'right' + (isMine ? ' mine' : '')
                : isMine || wasWrong
                  ? 'wrong mine'
                  : ''
              : wasWrong
                ? 'wrong mine'
                : '';
            return (
              <button
                key={opt}
                type="button"
                className={cls}
                disabled={revealed}
                onClick={() => {
                  if (revealed) return;
                  const nextAttempts = mcqAttempts + 1;
                  setPicked(letter);
                  setMcqAttempts(nextAttempts);
                  if (letter === spec.answer) {
                    onResult(true);
                  } else {
                    setWrongPicks((prev) => (prev.includes(letter) ? prev : [...prev, letter]));
                    if (nextAttempts >= 2) {
                      onResult(false);
                    }
                  }
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {picked && !revealed && (
          <p className="fb no">
            再试一次（第 1 次尝试未命中）：{spec.feedback?.[picked] ?? '请回到物理图像再核对一次关键量级或方向关系，你有一次重新选择的机会。'}
          </p>
        )}
        {picked && revealed && (
          <PresenterAnswerShield label="揭晓随堂自测解析">
            <p className={`fb ${isCorrect ? 'ok' : 'no'}`}>
              {spec.feedback?.[picked] ?? spec.explanation}
            </p>
          </PresenterAnswerShield>
        )}
      </div>
    );
  }

  if (spec.kind === 'multiselect' && spec.options && spec.multiAnswers) {
    const expectedSet = new Set(spec.multiAnswers);
    const chosenLetters = Object.keys(multiPicked).filter((k) => multiPicked[k]);
    const isAllCorrect =
      chosenLetters.length === expectedSet.size && chosenLetters.every((l) => expectedSet.has(l));
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          <span className="tag-badge" style={{ marginLeft: 8 }}>多选</span>
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div className="opts">
          {spec.options.map((opt) => {
            const letter = opt.trim().charAt(0);
            const isMine = !!multiPicked[letter];
            const isRight = expectedSet.has(letter);
            const cls = multiChecked
              ? isRight
                ? 'right' + (isMine ? ' mine' : '')
                : isMine
                  ? 'wrong mine'
                  : ''
              : isMine
                ? 'mine'
                : '';
            return (
              <button
                key={opt}
                type="button"
                className={cls}
                style={!multiChecked && isMine ? { borderColor: 'var(--c-beam)', background: 'var(--c-visible)' } : undefined}
                onClick={() => {
                  setMultiChecked(false);
                  setMultiPicked((p) => ({ ...p, [letter]: !p[letter] }));
                }}
              >
                {isMine ? '☑ ' : '☐ '}
                {opt}
              </button>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={chosenLetters.length === 0}
            onClick={() => {
              setMultiChecked(true);
              onResult(isAllCorrect);
            }}
          >
            核对多选
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setMultiPicked({});
              setMultiChecked(false);
            }}
          >
            <RotateCcw size={12} /> 清空
          </button>
        </div>
        {multiChecked && (
          <p className={`fb ${isAllCorrect ? 'ok' : 'no'}`}>
            {isAllCorrect
              ? `全部选对！${spec.explanation}`
              : `还差一点（正确选项：${spec.multiAnswers.join('、')}）。${spec.explanation}`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'numeric') {
    const check = () => {
      const v = parseFloat(numVal);
      if (!Number.isFinite(v)) return;
      const ok = Math.abs(v - Number(spec.answer)) <= (spec.tolerance ?? 0.1);
      setNumRes(ok);
      onResult(ok);
    };
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div className="row">
          <input
            type="number"
            step="any"
            value={numVal}
            onChange={(e) => setNumVal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && check()}
            placeholder="输入数值"
            style={{ width: 120, height: 32, border: '1px solid var(--c-rule2)', borderRadius: 6, padding: '0 8px', background: 'var(--c-panel)', fontFamily: 'var(--f-mono)' }}
          />
          {spec.unit && <span className="num">{spec.unit}</span>}
          <button type="button" className="ibtn sm pri" onClick={check}>
            核对
          </button>
        </div>
        {numRes !== null && (
          <p className={`fb ${numRes ? 'ok' : 'no'}`}>
            {numRes ? `回答正确！${spec.explanation}` : `还差一点。${spec.explanation}`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'sort' && spec.sortItems) {
    const allAssigned = spec.sortItems.every((it) => sortMap[it.id]);
    const allCorrect =
      allAssigned && spec.sortItems.every((it) => sortMap[it.id] === it.bucket);

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gap: 8 }}>
          {spec.sortItems.map((it) => {
            const cur = sortMap[it.id];
            const wrong = sortChecked && cur !== it.bucket;
            return (
              <div
                key={it.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '6px 10px',
                  border: `1px solid ${wrong ? 'var(--c-warn)' : sortChecked && cur === it.bucket ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                  borderRadius: 6,
                  background: 'var(--c-panel)',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{it.label}</div>
                  {sortChecked && <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{it.detail}</div>}
                </div>
                <div className="seg">
                  <button
                    type="button"
                    aria-pressed={cur === 'lumped'}
                    onClick={() => {
                      setSortChecked(false);
                      setSortMap((p) => ({ ...p, [it.id]: 'lumped' }));
                    }}
                  >
                    集总区
                  </button>
                  <button
                    type="button"
                    aria-pressed={cur === 'distributed'}
                    onClick={() => {
                      setSortChecked(false);
                      setSortMap((p) => ({ ...p, [it.id]: 'distributed' }));
                    }}
                  >
                    分布区
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={!allAssigned}
            onClick={() => {
              setSortChecked(true);
              onResult(allCorrect);
            }}
          >
            检验分类
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setSortMap({});
              setSortChecked(false);
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>
        {sortChecked && (
          <p className={`fb ${allCorrect ? 'ok' : 'no'}`}>
            {allCorrect ? `全部正确！${spec.explanation}` : `有几项归类偏差，请看上方各对象的 ℓ/λ 数值。${spec.explanation}`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'triple' && spec.tripleItems) {
    const allPicked = spec.tripleItems.every((_, i) => triplePicks[i] !== undefined);
    const allRight =
      allPicked && spec.tripleItems.every((it, i) => triplePicks[i] === it.answer);

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gap: 10 }}>
          {spec.tripleItems.map((it, idx) => (
            <div key={it.prompt} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13 }}>{idx + 1}. {it.prompt}</span>
              <div className="seg">
                {it.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={triplePicks[idx] === opt}
                    onClick={() => {
                      const next = { ...triplePicks, [idx]: opt };
                      setTriplePicks(next);
                      const done = spec.tripleItems!.every((_, j) => next[j] !== undefined);
                      if (done) {
                        onResult(spec.tripleItems!.every((t, j) => next[j] === t.answer));
                      }
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {allPicked && (
          <p className={`fb ${allRight ? 'ok' : 'no'}`}>
            {allRight ? `三连全中！${spec.explanation}` : `有几项需要调整：正确答案依次为 ${spec.tripleItems.map(it => it.answer).join('、')}。${spec.explanation}`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'angle-click') {
    const isOk =
      clickDeg !== null &&
      (Math.abs(Math.abs(clickDeg) - 90) <= 15);
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg
            width={168}
            height={168}
            viewBox="-84 -84 168 168"
            style={{ cursor: 'crosshair', border: '1px solid var(--c-rule)', borderRadius: '50%', background: 'var(--c-panel)', flex: 'none' }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const dx = e.clientX - cx;
              const dy = -(e.clientY - cy);
              const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
              setClickDeg(deg);
              onResult(Math.abs(Math.abs(deg) - 90) <= 15);
            }}
          >
            <circle cx={0} cy={0} r={66} fill="none" stroke="var(--c-rule2)" strokeDasharray="3 3" />
            <line x1={-70} y1={0} x2={70} y2={0} stroke="var(--c-rule)" />
            <line x1={0} y1={-70} x2={0} y2={70} stroke="var(--c-rule)" />
            {/* Acceleration arrow along +x */}
            <line x1={0} y1={0} x2={44} y2={0} stroke="var(--c-current)" strokeWidth={2.5} />
            <polygon points="48,0 38,-5 38,5" fill="var(--c-current)" />
            <circle cx={0} cy={0} r={6} fill="var(--c-current)" />
            <text x={44} y={15} fontSize={11} fill="var(--c-current)" fontFamily="var(--f-mono)">a →</text>
            {clickDeg !== null && (
              <>
                <line
                  x1={0}
                  y1={0}
                  x2={62 * Math.cos((clickDeg * Math.PI) / 180)}
                  y2={-62 * Math.sin((clickDeg * Math.PI) / 180)}
                  stroke={isOk ? 'var(--c-ok)' : 'var(--c-warn)'}
                  strokeWidth={2}
                />
                <circle
                  cx={62 * Math.cos((clickDeg * Math.PI) / 180)}
                  cy={-62 * Math.sin((clickDeg * Math.PI) / 180)}
                  r={4.5}
                  fill={isOk ? 'var(--c-ok)' : 'var(--c-warn)'}
                />
              </>
            )}
          </svg>
          <div style={{ flex: 1, minWidth: 180, fontSize: 13, color: 'var(--c-ink2)' }}>
            点击圆盘任意方位（相对加速度夹角 θ）。
            {clickDeg !== null && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                你点击了 θ = {clickDeg.toFixed(0)}°（sin|θ| = {Math.abs(Math.sin((clickDeg * Math.PI) / 180)).toFixed(2)}）。
                {isOk ? `命中！${spec.explanation}` : '再试一次：哪个方向与加速度垂直？'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'pair' && spec.pairItems) {
    const rightChoices = Array.from(new Set(spec.pairItems.map((it) => it.right)));
    const allAssigned = spec.pairItems.every((it) => Boolean(pairMap[it.left]));
    const allCorrect = allAssigned && spec.pairItems.every((it) => pairMap[it.left] === it.right);

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gap: 8 }}>
          {spec.pairItems.map((it) => {
            const cur = pairMap[it.left] ?? '';
            const wrong = pairChecked && cur !== it.right;
            const ok = pairChecked && cur === it.right;
            return (
              <div
                key={it.left}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '6px 10px',
                  border: `1px solid ${wrong ? 'var(--c-warn)' : ok ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                  borderRadius: 6,
                  background: 'var(--c-panel)',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontWeight: 500, fontSize: 13 }}>{it.left}</span>
                <select
                  aria-label={`为「${it.left}」选择对应的方向图变化`}
                  value={cur}
                  onChange={(e) => {
                    setPairChecked(false);
                    setPairMap((p) => ({ ...p, [it.left]: e.target.value }));
                  }}
                  style={{
                    height: 30,
                    border: '1px solid var(--c-rule2)',
                    borderRadius: 6,
                    padding: '0 8px',
                    background: 'var(--c-paper)',
                    fontSize: 12,
                  }}
                >
                  <option value="">请选择对应项…</option>
                  {rightChoices.map((rc) => (
                    <option key={rc} value={rc}>{rc}</option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={!allAssigned}
            onClick={() => {
              setPairChecked(true);
              onResult(allCorrect);
            }}
          >
            检验配对
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setPairMap({});
              setPairChecked(false);
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>
        {pairChecked && (
          <p className={`fb ${allCorrect ? 'ok' : 'no'}`}>
            {allCorrect ? `全部配对正确！${spec.explanation}` : `还有几项错位，对照上方对比表再调一下。`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'uv-click') {
    const r = uvClick ? Math.hypot(uvClick.u, uvClick.v) : null;
    const isOk = r !== null && r > 1.0;
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg
            width={176}
            height={176}
            viewBox="-1.45 -1.45 2.9 2.9"
            style={{ cursor: 'crosshair', border: '1px solid var(--c-rule)', borderRadius: 8, background: 'var(--c-sunk)', flex: 'none' }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const u = ((e.clientX - rect.left) / rect.width - 0.5) * 2.9;
              const v = -(((e.clientY - rect.top) / rect.height - 0.5) * 2.9);
              setUvClick({ u, v });
              onResult(Math.hypot(u, v) > 1.0);
            }}
          >
            <circle cx={0} cy={0} r={1} fill="var(--c-visible)" stroke="var(--c-beam)" strokeWidth={0.03} />
            <line x1={-1.4} y1={0} x2={1.4} y2={0} stroke="var(--c-rule2)" strokeWidth={0.015} />
            <line x1={0} y1={-1.4} x2={0} y2={1.4} stroke="var(--c-rule2)" strokeWidth={0.015} />
            <text x={0.62} y={-0.12} fontSize={0.18} fill="var(--c-beam)" fontFamily="var(--f-mono)">u²+v²=1</text>
            <text x={-1.32} y={-1.18} fontSize={0.16} fill="var(--c-ink3)" fontFamily="var(--f-mono)">(u, v)</text>
            {uvClick && (
              <circle
                cx={uvClick.u}
                cy={-uvClick.v}
                r={0.09}
                fill={isOk ? 'var(--c-ok)' : 'var(--c-warn)'}
                stroke="var(--c-panel)"
                strokeWidth={0.025}
              />
            )}
          </svg>
          <div style={{ flex: 1, minWidth: 180, fontSize: 13, color: 'var(--c-ink2)' }}>
            点击左侧 (u, v) 平面中<strong>对应消逝波（不辐射、只储能）</strong>的区域。
            {uvClick && r !== null && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                你点击了 (u={uvClick.u.toFixed(2)}, v={uvClick.v.toFixed(2)})，u²+v² = {(r * r).toFixed(2)}。
                {isOk ? `正确！${spec.explanation}` : '这里仍在单位圆内（对应真实方向角 θ），请点击单位圆外侧。'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'patch-edge-click') {
    const toggle = (k: string) => {
      setEdgeChecked(false);
      setPickedEdges((p) => ({ ...p, [k]: !p[k] }));
    };
    const isOk = !!pickedEdges.x0 && !!pickedEdges.xL && !pickedEdges.yTop && !pickedEdges.yBot;
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg width={220} height={156} viewBox="0 0 220 156" style={{ background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }}>
            {/* Patch copper body */}
            <rect x={44} y={28} width={132} height={100} fill="color-mix(in srgb, var(--c-geom) 14%, var(--c-panel))" stroke="var(--c-rule2)" strokeWidth={1} />
            <text x={110} y={76} textAnchor="middle" fontSize={12} fill="var(--c-ink2)" fontFamily="var(--f-mono)">TM₁₀ (L 沿 x)</text>
            <text x={110} y={93} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">Ez ∝ cos(πx/L)</text>
            {/* Clickable 4 edges */}
            <line
              x1={44} y1={28} x2={44} y2={128}
              stroke={pickedEdges.x0 ? 'var(--c-hfield)' : 'var(--c-ink3)'}
              strokeWidth={pickedEdges.x0 ? 6 : 4}
              style={{ cursor: 'pointer' }}
              onClick={() => toggle('x0')}
            />
            <line
              x1={176} y1={28} x2={176} y2={128}
              stroke={pickedEdges.xL ? 'var(--c-hfield)' : 'var(--c-ink3)'}
              strokeWidth={pickedEdges.xL ? 6 : 4}
              style={{ cursor: 'pointer' }}
              onClick={() => toggle('xL')}
            />
            <line
              x1={44} y1={28} x2={176} y2={28}
              stroke={pickedEdges.yTop ? 'var(--c-warn)' : 'var(--c-ink3)'}
              strokeWidth={pickedEdges.yTop ? 6 : 4}
              style={{ cursor: 'pointer' }}
              onClick={() => toggle('yTop')}
            />
            <line
              x1={44} y1={128} x2={176} y2={128}
              stroke={pickedEdges.yBot ? 'var(--c-warn)' : 'var(--c-ink3)'}
              strokeWidth={pickedEdges.yBot ? 6 : 4}
              style={{ cursor: 'pointer' }}
              onClick={() => toggle('yBot')}
            />
            <text x={24} y={82} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">x=0</text>
            <text x={196} y={82} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">x=L</text>
            <text x={110} y={18} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">y=+W/2</text>
            <text x={110} y={146} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">y=−W/2</text>
          </svg>
          <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 13, color: 'var(--c-ink2)' }}>
              点击贴片四周的边线（可多选），选出 TM₁₀ 模的<strong>两条辐射边</strong>：
            </div>
            <div className="row">
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setEdgeChecked(true);
                  onResult(isOk);
                }}
              >
                核对所选边
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => {
                  setPickedEdges({});
                  setEdgeChecked(false);
                }}
              >
                <RotateCcw size={12} /> 清空
              </button>
            </div>
            {edgeChecked && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                {isOk ? `准确！${spec.explanation}` : `不对哦：x=0 与 x=L 两条长 W 的边上磁流同向相长，是辐射边；y=±W/2 上磁流前后反向自相抵消。`}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'mode-match') {
    const cards: { id: string; m: number; n: number; answer: string }[] = [
      { id: 'c1', m: 1, n: 0, answer: 'TM10' },
      { id: 'c2', m: 0, n: 1, answer: 'TM01' },
      { id: 'c3', m: 1, n: 1, answer: 'TM11' },
      { id: 'c4', m: 2, n: 0, answer: 'TM20' },
    ];
    const choices = ['TM10', 'TM01', 'TM11', 'TM20'];
    const allChosen = cards.every((c) => Boolean(modeMap[c.id]));
    const allOk = allChosen && cards.every((c) => modeMap[c.id] === c.answer);

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 10 }}>
          {cards.map((c) => {
            const cells: { x: number; y: number; v: number }[] = [];
            const gx = 10;
            const gy = 8;
            for (let j = 0; j < gy; j++) {
              for (let i = 0; i < gx; i++) {
                const u = (i + 0.5) / gx;
                const v = (j + 0.5) / gy;
                cells.push({
                  x: i * 10,
                  y: j * 9,
                  v: Math.cos(c.m * Math.PI * u) * Math.cos(c.n * Math.PI * v),
                });
              }
            }
            const cur = modeMap[c.id] ?? '';
            const ok = modeChecked && cur === c.answer;
            const bad = modeChecked && cur !== c.answer;
            return (
              <div
                key={c.id}
                style={{
                  border: `1px solid ${bad ? 'var(--c-warn)' : ok ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                  borderRadius: 6,
                  padding: 8,
                  background: 'var(--c-panel)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                <svg width={100} height={72} viewBox="0 0 100 72" style={{ borderRadius: 4, border: '1px solid var(--c-rule)' }}>
                  {cells.map((cell, idx) => {
                    const abs = Math.abs(cell.v);
                    const fill = cell.v >= 0
                      ? `color-mix(in srgb, var(--c-efield) ${Math.round(abs * 88)}%, var(--c-paper))`
                      : `color-mix(in srgb, #3B4252 ${Math.round(abs * 88)}%, var(--c-paper))`;
                    return <rect key={idx} x={cell.x} y={cell.y} width={10.2} height={9.2} fill={fill} />;
                  })}
                </svg>
                <select
                  aria-label="选择对应腔模"
                  value={cur}
                  onChange={(e) => {
                    setModeChecked(false);
                    setModeMap((p) => ({ ...p, [c.id]: e.target.value }));
                  }}
                  style={{ width: '100%', height: 28, fontSize: 12, borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-paper)' }}
                >
                  <option value="">选择模式…</option>
                  {choices.map((ch) => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={!allChosen}
            onClick={() => {
              setModeChecked(true);
              onResult(allOk);
            }}
          >
            核对模式配对
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setModeMap({});
              setModeChecked(false);
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>
        {modeChecked && (
          <p className={`fb ${allOk ? 'ok' : 'no'}`}>
            {allOk ? `全部识别正确！${spec.explanation}` : `数一数水平方向（x）和竖直方向（y）各有几条白色零线：m=零线数(沿x)，n=零线数(沿y)。`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'feed-drag') {
    const rin = 321.4 * Math.cos(Math.PI * feedFrac) ** 2;
    const isOk = feedFrac >= 0.35 && feedFrac <= 0.39;
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label className="sl" data-tok="current" style={{ flex: 1, minWidth: 200 }}>
              <span className="lb">
                <span>馈电位置 x₀ / L（默认 R_edge = 321 Ω）</span>
                <b className="num">{feedFrac.toFixed(3)} L → R_in = {rin.toFixed(1)} Ω</b>
              </span>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.005}
                value={feedFrac}
                onChange={(e) => {
                  setFeedChecked(false);
                  setFeedFrac(parseFloat(e.target.value));
                }}
              />
            </label>
            <button
              type="button"
              className="ibtn sm pri"
              onClick={() => {
                setFeedChecked(true);
                onResult(isOk);
              }}
            >
              锁定馈电点
            </button>
          </div>
          {feedChecked && (
            <p className={`fb ${isOk ? 'ok' : 'no'}`}>
              {isOk
                ? `命中 50 Ω 窗口（x₀/L = ${feedFrac.toFixed(3)}，R_in = ${rin.toFixed(1)} Ω）！${spec.explanation}`
                : `当前 R_in = ${rin.toFixed(1)} Ω（目标 ≈ 50 Ω，约在 0.35L–0.39L 之间，继续往里或往外微调）。`}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (spec.kind === 'clock-drag') {
    const target = spec.targetDeg ?? 90; // e.g., -270° ≡ +90°
    const err = Math.abs(((clockDeg - target) % 360 + 540) % 360 - 180);
    const isOk = err <= (spec.tolerance ?? 8);
    const rad = (clockDeg * Math.PI) / 180;
    const setAngleFromEvent = (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = -(e.clientY - (rect.top + rect.height / 2));
      const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      setClockDeg(deg);
      setClockChecked(false);
    };
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg
            width={156}
            height={156}
            viewBox="-78 -78 156 156"
            style={{ cursor: 'pointer', border: '1px solid var(--c-rule)', borderRadius: '50%', background: 'var(--c-panel)', flex: 'none' }}
            onClick={setAngleFromEvent}
          >
            <circle cx={0} cy={0} r={62} fill="none" stroke="var(--c-rule2)" strokeDasharray="3 3" />
            <line x1={-66} y1={0} x2={66} y2={0} stroke="var(--c-rule)" />
            <line x1={0} y1={-66} x2={0} y2={66} stroke="var(--c-rule)" />
            <text x={52} y={-5} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0°</text>
            <text x={4} y={-52} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+90°</text>
            <text x={4} y={62} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−90°</text>
            <line x1={0} y1={0} x2={54 * Math.cos(rad)} y2={-54 * Math.sin(rad)} stroke="var(--c-phase)" strokeWidth={3} strokeLinecap="round" />
            <circle cx={54 * Math.cos(rad)} cy={-54 * Math.sin(rad)} r={5} fill="var(--c-phase)" />
            <circle cx={0} cy={0} r={4} fill="var(--c-ink)" />
          </svg>
          <div style={{ flex: 1, minWidth: 200, display: 'grid', gap: 8 }}>
            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>点击钟面或拖动滑块设定指针角度</span>
                <b className="num">{clockDeg >= 0 ? `+${clockDeg}°` : `${clockDeg}°`}</b>
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={clockDeg}
                onChange={(e) => {
                  setClockDeg(Number(e.target.value));
                  setClockChecked(false);
                }}
              />
            </label>
            <div className="row">
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setClockChecked(true);
                  onResult(isOk);
                }}
              >
                核对指针
              </button>
            </div>
            {clockChecked && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                {isOk
                  ? `对准了（误差 ${err.toFixed(0)}°）！${spec.explanation}`
                  : `当前指针 ${clockDeg}°，与目标相差 ${err.toFixed(0)}°。提示：逆时针为超前，落后 270° 等价于逆时针转 +90°（12 点方向）。`}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'order' && spec.orderItems) {
    const allDone = orderPicked.length === spec.orderItems.length;
    const isOk = allDone && spec.orderItems.every((it, idx) => orderPicked[idx] === it);
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div className="row" style={{ gap: 6, marginBottom: 8 }}>
          {shuffled.map((item) => {
            const used = orderPicked.includes(item);
            return (
              <button
                key={item}
                type="button"
                className="ibtn sm"
                disabled={used}
                style={used ? { opacity: 0.4 } : undefined}
                onClick={() => {
                  setOrderChecked(false);
                  setOrderPicked((p) => [...p, item]);
                }}
              >
                {item}
              </button>
            );
          })}
        </div>
        <div
          style={{
            minHeight: 38,
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px dashed var(--c-rule2)',
            background: 'var(--c-panel)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            fontFamily: 'var(--f-mono)',
            fontSize: 13,
          }}
        >
          {orderPicked.length === 0 ? (
            <span style={{ color: 'var(--c-ink3)', fontFamily: 'var(--f-ui)' }}>依次点击上方卡片排出计算流程…</span>
          ) : (
            orderPicked.map((item, i) => (
              <span key={item} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="tag-badge">{i + 1}. {item}</span>
                {i < orderPicked.length - 1 && <span>→</span>}
              </span>
            ))
          )}
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={!allDone}
            onClick={() => {
              setOrderChecked(true);
              onResult(isOk);
            }}
          >
            核对顺序
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setOrderPicked([]);
              setOrderChecked(false);
            }}
          >
            <RotateCcw size={12} /> 清空重排
          </button>
        </div>
        {orderChecked && (
          <p className={`fb ${isOk ? 'ok' : 'no'}`}>
            {isOk ? `完全正确！${spec.explanation}` : `顺序有误。正确逻辑为：先由电流分布积分求磁矢量位，再经两次旋度运算依次得到磁场与电场。`}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'meridian-click') {
    const mode = spec.meridianMode ?? 'dipole-max';
    // theta measured from +z (vertical axis) in [0, 180]
    const isOk =
      meridTheta !== null &&
      (mode === 'dipole-max'
        ? Math.abs(meridTheta - 90) <= 10
        : meridTheta <= 12 || meridTheta >= 168);
    const rad = meridTheta !== null ? (meridTheta * Math.PI) / 180 : 0;
    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg
            width={168}
            height={168}
            viewBox="-84 -84 168 168"
            style={{ cursor: 'crosshair', border: '1px solid var(--c-rule)', borderRadius: '50%', background: 'var(--c-panel)', flex: 'none' }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const dx = e.clientX - (rect.left + rect.width / 2);
              const dy = -(e.clientY - (rect.top + rect.height / 2)); // +z is up
              const theta = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI; // [0, 180] from +z
              setMeridTheta(theta);
              const ok =
                mode === 'dipole-max'
                  ? Math.abs(theta - 90) <= 10
                  : theta <= 12 || theta >= 168;
              onResult(ok);
            }}
          >
            <circle cx={0} cy={0} r={66} fill="none" stroke="var(--c-rule2)" strokeDasharray="3 3" />
            <line x1={-70} y1={0} x2={70} y2={0} stroke="var(--c-rule)" />
            <line x1={0} y1={-70} x2={0} y2={70} stroke="var(--c-rule)" />
            <text x={5} y={-60} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (θ=0°)</text>
            <text x={32} y={13} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">赤道 90°</text>
            {mode === 'dipole-max' ? (
              <>
                <line x1={0} y1={-22} x2={0} y2={22} stroke="var(--c-current)" strokeWidth={3.5} />
                <polygon points="0,-28 -4,-19 4,-19" fill="var(--c-current)" />
                <text x={8} y={-14} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-mono)">I</text>
              </>
            ) : (
              <>
                <ellipse cx={0} cy={0} rx={24} ry={7} fill="none" stroke="var(--c-hfield)" strokeWidth={2.5} />
                <text x={-18} y={-11} fontSize={10} fill="var(--c-hfield)" fontFamily="var(--f-mono)">水平小环</text>
              </>
            )}
            {meridTheta !== null && (
              <>
                <line
                  x1={0}
                  y1={0}
                  x2={60 * Math.sin(rad)}
                  y2={-60 * Math.cos(rad)}
                  stroke={isOk ? 'var(--c-ok)' : 'var(--c-warn)'}
                  strokeWidth={2}
                />
                <circle
                  cx={60 * Math.sin(rad)}
                  cy={-60 * Math.cos(rad)}
                  r={4.5}
                  fill={isOk ? 'var(--c-ok)' : 'var(--c-warn)'}
                />
              </>
            )}
          </svg>
          <div style={{ flex: 1, minWidth: 180, fontSize: 13, color: 'var(--c-ink2)' }}>
            点击子午面圆盘上的目标方位（θ 自竖直 +z 轴起算）。
            {meridTheta !== null && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                你点击了 θ = {meridTheta.toFixed(0)}°（sinθ = {Math.sin(rad).toFixed(2)}）。
                {isOk
                  ? `命中！${spec.explanation}`
                  : mode === 'dipole-max'
                    ? '注意 M4 误区：偶极子不是手电筒，沿杆方向（θ=0°）Eθ=0，垂直于杆的赤道面（θ=90°）才最大！'
                    : '注意 M6 误区：小环方向图同样是 sinθ，最大在水平环面内，零点在环的竖直轴线（θ=0° 或 180°）上！'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'hpbw-click') {
    // Polar dB pattern of cos^4(theta) (HPBW = 65.53°, so -3 dB points are at ±32.77° from +y top peak)
    const q = 4;
    const targetHalf = Math.acos(0.5 ** (1 / q)) * 180 / Math.PI;
    const pts: string[] = [];
    for (let deg = -90; deg <= 90; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      const p = Math.pow(Math.max(0, Math.cos(rad)), q);
      const db = p > 1e-6 ? Math.max(-30, 10 * Math.log10(p)) : -30;
      const r = ((db + 30) / 30) * 68;
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);
    }
    const r3db = ((30 + 10 * Math.log10(0.5)) / 30) * 68;
    const hasLeft = hpbwClicks.some((d) => Math.abs(d - -targetHalf) <= 6);
    const hasRight = hpbwClicks.some((d) => Math.abs(d - targetHalf) <= 6);
    const isOk = hasLeft && hasRight;

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg
            width={186}
            height={146}
            viewBox="-93 -84 186 112"
            style={{ cursor: 'crosshair', border: '1px solid var(--c-rule)', borderRadius: 8, background: 'var(--c-panel)', flex: 'none' }}
            onClick={(e) => {
              const screen = e.currentTarget.getScreenCTM();
              if (!screen) return;
              const { x: svgX, y: svgY } = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse());
              if (svgY < -84 || svgY > 0 || Math.abs(svgX) > 93) return;
              const deg = (Math.atan2(svgX, -svgY) * 180) / Math.PI;
              const clamped = Math.max(-90, Math.min(90, deg));
              const next = [...hpbwClicks.slice(-1), clamped];
              setHpbwClicks(next);
              const okL = next.some((d) => Math.abs(d - -targetHalf) <= 6);
              const okR = next.some((d) => Math.abs(d - targetHalf) <= 6);
              onResult(okL && okR);
            }}
          >
            {[0, -10, -20].map((ringDb) => {
              const r = ((ringDb + 30) / 30) * 68;
              return <circle key={ringDb} cx={0} cy={0} r={r} fill="none" stroke="var(--c-rule)" strokeWidth={0.8} />;
            })}
            <circle cx={0} cy={0} r={r3db} fill="none" stroke="var(--c-beam)" strokeDasharray="3 3" strokeWidth={1.1} />
            <line x1={-76} y1={0} x2={76} y2={0} stroke="var(--c-rule)" />
            <line x1={0} y1={-76} x2={0} y2={16} stroke="var(--c-rule)" />
            <text x={4} y={-70} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0° (0 dB)</text>
            <text x={r3db * 0.72} y={-r3db * 0.72} fontSize={8.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">−3 dB</text>
            <polyline points={pts.join(' ')} fill="color-mix(in srgb, var(--c-efield) 14%, transparent)" stroke="var(--c-efield)" strokeWidth={2} />
            {hpbwClicks.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const good = Math.abs(Math.abs(deg) - targetHalf) <= 6;
              return (
                <g key={idx}>
                  <line x1={0} y1={0} x2={r3db * Math.sin(rad)} y2={-r3db * Math.cos(rad)} stroke={good ? 'var(--c-ok)' : 'var(--c-warn)'} strokeWidth={1.6} />
                  <circle cx={r3db * Math.sin(rad)} cy={-r3db * Math.cos(rad)} r={4} fill={good ? 'var(--c-ok)' : 'var(--c-warn)'} />
                </g>
              );
            })}
          </svg>
          <div style={{ flex: 1, minWidth: 190, fontSize: 13, color: 'var(--c-ink2)', display: 'grid', gap: 6 }}>
            <div>在极坐标 dB 图上依次点击主瓣两侧与 <strong>−3 dB 虚线圆</strong> 相交的两个半功率点（已点 {hpbwClicks.length}/2）。</div>
            {hpbwClicks.length > 0 && (
              <div className="row" style={{ gap: 8 }}>
                <span className="num" style={{ fontSize: 12 }}>
                  已标：{hpbwClicks.map((d) => `${d >= 0 ? '+' : ''}${d.toFixed(1)}°`).join('，')}
                </span>
                <button type="button" className="ibtn sm ghost" onClick={() => setHpbwClicks([])}>
                  <RotateCcw size={11} /> 重选
                </button>
              </div>
            )}
            {hpbwClicks.length >= 2 && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                {isOk
                  ? `两翼命中（≈ ±32.8°，HPBW = 65.5°）！${spec.explanation}`
                  : '请分别点在主瓣左翼（约 −33°）与右翼（约 +33°）穿过 −3 dB 虚线圆的交点上。'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'pol-delta-drag') {
    const target = spec.targetDeg ?? 90;
    const err = Math.abs(polDelta - target);
    const isOk = err <= (spec.tolerance ?? 5);
    const dRad = (polDelta * Math.PI) / 180;
    const pts: string[] = [];
    for (let i = 0; i <= 72; i++) {
      const wt = (i / 72) * 2 * Math.PI;
      const x = 44 * Math.cos(wt);
      const y = -44 * Math.cos(wt + dRad);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const senseLabel = Math.abs(polDelta) < 2 || Math.abs(Math.abs(polDelta) - 180) < 2 ? '线极化' : polDelta < 0 ? '右旋 RH' : '左旋 LH';

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg width={132} height={132} viewBox="-66 -66 132 132" style={{ border: '1px solid var(--c-rule)', borderRadius: 8, background: 'var(--c-panel)', flex: 'none' }}>
            <line x1={-56} y1={0} x2={56} y2={0} stroke="var(--c-rule)" />
            <line x1={0} y1={-56} x2={0} y2={56} stroke="var(--c-rule)" />
            <text x={44} y={-4} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">Ex</text>
            <text x={4} y={-46} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">Ey</text>
            <polygon points={pts.join(' ')} fill="none" stroke="var(--c-efield)" strokeWidth={2.2} />
            <text x={0} y={58} textAnchor="middle" fontSize={10} fill="var(--c-phase)" fontFamily="var(--f-mono)">{senseLabel}</text>
          </svg>
          <div style={{ flex: 1, minWidth: 200, display: 'grid', gap: 8 }}>
            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>相位差 δ（y 超前 x，等幅 E₁ = E₂）</span>
                <b className="num">{polDelta >= 0 ? `+${polDelta}°` : `${polDelta}°`}</b>
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={polDelta}
                onChange={(e) => {
                  setPolDelta(Number(e.target.value));
                  setPolChecked(false);
                }}
              />
            </label>
            <div className="row">
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setPolChecked(true);
                  onResult(isOk);
                }}
              >
                核对旋向
              </button>
            </div>
            {polChecked && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                {isOk
                  ? `正确（δ = ${polDelta >= 0 ? '+' : ''}${polDelta}°）！${spec.explanation}`
                  : `当前为 ${senseLabel}（δ = ${polDelta}°）。记住 IEEE 约定（波沿 +z 远离你）：y 超前 x 90°（δ = +90°）时为左旋圆极化 LHCP。`}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'wire-current-drag') {
    // 3 draggable points at z = -l/2 (top/left), 0 (feedpoint), +l/2 (bottom/right), plus endpoints pinned at 0
    // Compare 5-point vector [0, p0, p1, p2, 0] against half-sine [0, sin(pi/4), 1, sin(pi/4), 0]
    const target = [0, Math.SQRT1_2, 1, Math.SQRT1_2, 0];
    const user = [0, wirePts[0], wirePts[1], wirePts[2], 0];
    const meanT = target.reduce((a, b) => a + b, 0) / 5;
    const meanU = user.reduce((a, b) => a + b, 0) / 5;
    let num = 0;
    let dT = 0;
    let dU = 0;
    for (let i = 0; i < 5; i++) {
      const a = target[i] - meanT;
      const b = user[i] - meanU;
      num += a * b;
      dT += a * a;
      dU += b * b;
    }
    const corr = dT > 1e-9 && dU > 1e-9 ? num / Math.sqrt(dT * dU) : 0;
    const isOk = corr >= 0.95 && wirePts[1] > wirePts[0] && wirePts[1] > wirePts[2];

    const xs = [26, 76, 126, 176, 226];
    const toY = (v: number) => 96 - v * 72;
    const userPath = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${toY(user[i]).toFixed(1)}`).join(' ');
    const idealPath = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${toY(target[i]).toFixed(1)}`).join(' ');

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg width={252} height={116} viewBox="0 0 252 116" style={{ border: '1px solid var(--c-rule)', borderRadius: 8, background: 'var(--c-panel)', flex: 'none' }}>
            <line x1={26} y1={96} x2={226} y2={96} stroke="var(--c-ink)" strokeWidth={3} strokeLinecap="round" />
            <circle cx={126} cy={96} r={4} fill="var(--c-current)" />
            <text x={20} y={110} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−λ/4</text>
            <text x={115} y={110} fontSize={9} fill="var(--c-current)" fontFamily="var(--f-mono)">馈电点</text>
            <text x={208} y={110} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+λ/4</text>
            {wireChecked && (
              <path d={idealPath} fill="none" stroke="var(--c-ok)" strokeWidth={1.6} strokeDasharray="4 3" />
            )}
            <path d={`${userPath} L226,96 L26,96 Z`} fill="color-mix(in srgb, var(--c-current) 18%, transparent)" />
            <path d={userPath} fill="none" stroke="var(--c-current)" strokeWidth={2.2} />
            {[0, 1, 2].map((idx) => (
              <circle
                key={idx}
                cx={xs[idx + 1]}
                cy={toY(wirePts[idx])}
                r={5.5}
                fill="var(--c-panel)"
                stroke="var(--c-current)"
                strokeWidth={2.2}
              />
            ))}
          </svg>
          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 6 }}>
            {(['左臂中点 (−λ/8)', '馈电点 (z = 0)', '右臂中点 (+λ/8)'] as const).map((label, idx) => (
              <label key={label} className="sl" data-tok="current">
                <span className="lb">
                  <span>{label}</span>
                  <b className="num">{wirePts[idx].toFixed(2)}</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={wirePts[idx]}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setWireChecked(false);
                    setWirePts((prev) => {
                      const next: [number, number, number] = [prev[0], prev[1], prev[2]];
                      next[idx] = v;
                      return next;
                    });
                  }}
                />
              </label>
            ))}
            <div className="row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setWireChecked(true);
                  onResult(isOk);
                }}
              >
                检验电流包络
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => {
                  setWirePts([0.5, 0.5, 0.5]);
                  setWireChecked(false);
                }}
              >
                <RotateCcw size={12} /> 重置
              </button>
            </div>
            {wireChecked && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                形状相关系数 r = {corr.toFixed(3)}（目标 ≥ 0.95）。
                {isOk ? `画对了！${spec.explanation}` : '记住：半波振子末端开路为零，中点馈电处为波腹最大（1.0），两侧中点约 sin 45° ≈ 0.71。'}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'dipole-pattern-match') {
    const cards = [
      { id: 'p1', L: 1.5, answer: '1.5λ' },
      { id: 'p2', L: 0.5, answer: '0.5λ' },
      { id: 'p3', L: 1.25, answer: '1.25λ' },
      { id: 'p4', L: 1.0, answer: '1.0λ' },
    ];
    const choices = ['0.5λ', '1.0λ', '1.25λ', '1.5λ'];
    const allChosen = cards.every((c) => Boolean(patMatchMap[c.id]));
    const allOk = allChosen && cards.every((c) => patMatchMap[c.id] === c.answer);

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 10 }}>
          {cards.map((c) => {
            const samples: Array<{ x: number; y: number }> = [];
            let maxF = 0;
            const raw: number[] = [];
            for (let deg = 0; deg <= 360; deg += 4) {
              const rad = (deg * Math.PI) / 180;
              const f = Math.abs(dipolePattern(c.L, rad));
              raw.push(f);
              if (f > maxF) maxF = f;
            }
            for (let i = 0; i < raw.length; i++) {
              const rad = (i * 4 * Math.PI) / 180;
              const r = (raw[i] / Math.max(1e-9, maxF)) * 34;
              samples.push({ x: r * Math.sin(rad), y: -r * Math.cos(rad) });
            }
            const poly = samples.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const cur = patMatchMap[c.id] ?? '';
            const ok = patMatchChecked && cur === c.answer;
            const bad = patMatchChecked && cur !== c.answer;

            return (
              <div
                key={c.id}
                style={{
                  border: `1px solid ${bad ? 'var(--c-warn)' : ok ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                  borderRadius: 6,
                  padding: 8,
                  background: 'var(--c-panel)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                <svg width={88} height={88} viewBox="-44 -44 88 88">
                  <circle cx={0} cy={0} r={34} fill="none" stroke="var(--c-rule)" strokeDasharray="2 2" />
                  <line x1={0} y1={-38} x2={0} y2={38} stroke="var(--c-rule2)" />
                  <line x1={-38} y1={0} x2={38} y2={0} stroke="var(--c-rule2)" />
                  <polygon points={poly} fill="color-mix(in srgb, var(--c-beam) 18%, transparent)" stroke="var(--c-beam)" strokeWidth={1.8} />
                </svg>
                <select
                  aria-label="选择对应电长度"
                  value={cur}
                  onChange={(e) => {
                    setPatMatchChecked(false);
                    setPatMatchMap((p) => ({ ...p, [c.id]: e.target.value }));
                  }}
                  style={{ width: '100%', height: 28, fontSize: 12, borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-paper)' }}
                >
                  <option value="">选择 L/λ…</option>
                  {choices.map((ch) => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="ibtn sm pri"
            disabled={!allChosen}
            onClick={() => {
              setPatMatchChecked(true);
              onResult(allOk);
            }}
          >
            核对图形配对
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setPatMatchMap({});
              setPatMatchChecked(false);
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>
        {patMatchChecked && (
          <p className={`fb ${allOk ? 'ok' : 'no'}`}>
            {allOk ? `全部匹配正确！${spec.explanation}` : '观察规律：0.5λ 主瓣较宽且无副瓣；1.0λ 主瓣收窄且仍无副瓣；1.25λ 主瓣极窄并开始出现较小副瓣；1.5λ 侧向出现零陷，方向图分裂为四个波瓣。'}
          </p>
        )}
      </div>
    );
  }

  if (spec.kind === 'yagi-director-drag') {
    const res = solveYagi(
      [
        { L: 0.47, x: 0, driven: true },
        { L: dirLen, x: 0.25 },
      ],
      { aLambda: 0.003 },
    );
    // Max radiation points toward parasitic rod (+x) when F/B > 0 dB (for spacing 0.25λ, L <= 0.445λ)
    const isOk = res.fbDb > 0.1 && dirLen <= 0.45;
    const pts = res.hPlane
      .map((p) => {
        const rad = (p.angleDeg * Math.PI) / 180;
        const r = p.mag * 48;
        return `${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="ck">
        <p className="q">
          <span className="num" style={{ color: 'var(--c-ink3)', marginRight: 6 }}>{spec.id}</span>
          {spec.prompt}
          {passed && <CheckCircle2 size={14} style={{ display: 'inline', marginLeft: 6, color: 'var(--c-ok)', verticalAlign: -2 }} />}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <svg width={132} height={132} viewBox="-66 -66 132 132" style={{ border: '1px solid var(--c-rule)', borderRadius: 8, background: 'var(--c-panel)', flex: 'none' }}>
            <circle cx={0} cy={0} r={48} fill="none" stroke="var(--c-rule)" strokeDasharray="2 2" />
            <line x1={-56} y1={0} x2={56} y2={0} stroke="var(--c-rule2)" />
            <line x1={0} y1={-56} x2={0} y2={56} stroke="var(--c-rule2)" />
            <polygon points={pts} fill="color-mix(in srgb, var(--c-beam) 16%, transparent)" stroke="var(--c-beam)" strokeWidth={1.8} />
            <circle cx={0} cy={0} r={3.5} fill="var(--c-current)" />
            <circle cx={18} cy={0} r={3.5} fill="var(--c-geom)" />
            <text x={22} y={-8} fontSize={9} fill="var(--c-geom)" fontFamily="var(--f-mono)">寄生杆 (+x)</text>
          </svg>
          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 8 }}>
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>寄生杆长度 L₂（位于 x = +0.25λ，有源 0.47λ）</span>
                <b className="num">{dirLen.toFixed(3)} λ</b>
              </span>
              <input
                type="range"
                min={0.38}
                max={0.54}
                step={0.005}
                value={dirLen}
                onChange={(e) => {
                  setDirLen(parseFloat(e.target.value));
                  setDirChecked(false);
                }}
              />
            </label>
            <div className="row" style={{ gap: 8 }}>
              <span className="tag-badge num">D = {res.directivityDbi.toFixed(2)} dBi</span>
              <span className={`tag-badge num${res.fbDb > 0 ? ' ok' : ' warn'}`}>
                F/B (+x/−x) = {res.fbDb >= 0 ? '+' : ''}{res.fbDb.toFixed(2)} dB
              </span>
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setDirChecked(true);
                  onResult(isOk);
                }}
              >
                核对引向状态
              </button>
            </div>
            {dirChecked && (
              <p className={`fb ${isOk ? 'ok' : 'no'}`}>
                {isOk
                  ? `达标！最大辐射已指向寄生杆一侧（+x），但 F/B 仅 ${res.fbDb.toFixed(2)} dB——单根引向器的前后比并不强，需与反射器配合。${spec.explanation}`
                  : `当前 F/B = ${res.fbDb.toFixed(2)} dB（波束还偏向 −x 反射侧）。把寄生杆剪得比有源振子（0.47λ）更短、呈容性（≤ 0.445λ）试试！`}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
  };

  return <MathProse>{renderCheck()}</MathProse>;
}
