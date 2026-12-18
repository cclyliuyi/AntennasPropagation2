import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Eye, Play, CheckCircle2, Calculator, PenLine } from 'lucide-react';
import { DerivationSpec, DerivationStep } from '../data/ch01Data.ts';
import { usePublication } from '../publication/PublicationContext.tsx';
import { LEARNING_DEPTH_METAS } from '../utils/learningDepth.ts';
import {
  buildDerivationClozeMap,
  loadSolvedClozeIds,
  saveSolvedClozeId,
} from '../utils/derivationCloze.ts';
import { Formula } from './Formula.tsx';
import { MathProse } from './RichText.tsx';

interface DerivationTheaterProps {
  spec: DerivationSpec;
  fullReading?: boolean;
  onSyncSandbox?: (sandboxId: string, preset: Record<string, unknown>, shouldScroll?: boolean) => void;
  onCheckpointPass?: (id: string) => void;
  renderStepEval?: (step: DerivationStep) => ReactNode;
  onStepActive?: (step: DerivationStep, idx: number) => void;
  onOpenCurlSheet?: (row?: 1 | 2 | 3) => void;
}

export const DerivationTheater = memo(function DerivationTheater({
  spec,
  fullReading = false,
  onSyncSandbox,
  onCheckpointPass,
  renderStepEval,
  onStepActive,
  onOpenCurlSheet,
}: DerivationTheaterProps) {
  const { depthMode } = usePublication();
  const [drawerOpen, setDrawerOpen] = useState(() => depthMode === 'grad');
  const [showDetail, setShowDetail] = useState(
    () => fullReading || LEARNING_DEPTH_METAS[depthMode].defaultShowDerivationDetail,
  );
  const [showAll, setShowAll] = useState(fullReading);
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { val: string; correct: boolean }>>({});
  const [numInputs, setNumInputs] = useState<Record<string, string>>({});
  const [openEvals, setOpenEvals] = useState<Record<string, boolean>>({});
  const [clozeMode, setClozeMode] = useState(false);
  const [solvedClozeKeys, setSolvedClozeKeys] = useState<string[]>(() => loadSolvedClozeIds());
  const [clozePicks, setClozePicks] = useState<Record<string, 'A' | 'B' | 'C'>>({});
  const [clozeRevealed, setClozeRevealed] = useState<Record<string, boolean>>({});
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setShowDetail(fullReading || LEARNING_DEPTH_METAS[depthMode].defaultShowDerivationDetail);
    if (depthMode === 'grad') setDrawerOpen(true);
    setCurIdx(0);
  }, [depthMode, fullReading]);

  const visibleSteps = useMemo(
    () => (showDetail ? spec.steps : spec.steps.filter((s) => s.depth === 'core')),
    [showDetail, spec.steps],
  );

  const clozeMap = useMemo(
    () => buildDerivationClozeMap(spec, visibleSteps),
    [spec, visibleSteps],
  );
  const clozeStepIds = useMemo(() => Object.keys(clozeMap), [clozeMap]);
  const clozeSolvedCount = useMemo(
    () =>
      clozeStepIds.filter((sid) => solvedClozeKeys.includes(`${spec.id}:${sid}`)).length,
    [clozeStepIds, solvedClozeKeys, spec.id],
  );

  const safeIdx = Math.min(curIdx, visibleSteps.length - 1);
  const atEnd = safeIdx === visibleSteps.length - 1;

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(visibleSteps.length - 1, next));
    setCurIdx(clamped);
    const step = visibleSteps[clamped];
    if (step) {
      onStepActive?.(step, clamped);
      if (step.sandboxPreset && onSyncSandbox) {
        // Silently sync linked sandbox state without yanking scroll away from the derivation
        onSyncSandbox(spec.sandbox, step.sandboxPreset, false);
      }
    }
    // Keep the newly active step comfortably visible only if it fell outside the viewport
    requestAnimationFrame(() => {
      const curEl = rootRef.current?.querySelector<HTMLElement>('.st.cur');
      if (!curEl) return;
      const rect = curEl.getBoundingClientRect();
      if (rect.top < 64 || rect.bottom > window.innerHeight - 32) {
        curEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  };

  const handleMcq = (stepId: string, optText: string, correctAns: string) => {
    const letter = optText.trim().charAt(0);
    const ok = letter === correctAns;
    setAnswers((prev) => ({ ...prev, [stepId]: { val: letter, correct: ok } }));
    if (ok) onCheckpointPass?.(`${spec.id}-${stepId}`);
  };

  const handleNumeric = (stepId: string, target: number, tol: number) => {
    const raw = numInputs[stepId] ?? '';
    const v = parseFloat(raw);
    if (!Number.isFinite(v)) return;
    const ok = Math.abs(v - target) <= tol;
    setAnswers((prev) => ({ ...prev, [stepId]: { val: raw, correct: ok } }));
    if (ok) onCheckpointPass?.(`${spec.id}-${stepId}`);
  };

  const handleClozePick = (stepId: string, optId: 'A' | 'B' | 'C', isCorrect: boolean) => {
    setClozePicks((prev) => ({ ...prev, [stepId]: optId }));
    if (isCorrect) {
      const key = `${spec.id}:${stepId}`;
      const nextKeys = saveSolvedClozeId(key);
      setSolvedClozeKeys(nextKeys);
      onCheckpointPass?.(`${spec.id}-cloze-${stepId}`);
    }
  };

  return (
    <MathProse>
    <div
      id={`deriv-${spec.id}`}
      className={`reinforce-drawer${drawerOpen ? ' is-open' : ''}`}
      data-reinforce="derivation"
    >
      <button
        type="button"
        className="reinforce-trigger"
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen((v) => !v)}
      >
        <span className="reinforce-trigger-left">
          <span className="reinforce-kicker">{fullReading ? '逐行推导' : '进阶数学推导'} · {spec.id}</span>
          <span className="reinforce-title">{spec.title}</span>
        </span>
        <span className="reinforce-meta">
          共 {spec.steps.length} 步 · {drawerOpen ? '收起推导' : fullReading ? '展开详细推导' : '展开推导'}
          <ChevronDown
            size={14}
            style={{
              transform: drawerOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.16s ease',
            }}
          />
        </span>
      </button>

      {drawerOpen && (
      <div
        ref={rootRef}
        className={`th${showAll ? ' all' : ''}${atEnd ? ' end' : ''}`}
        style={{ margin: 0, border: 0, borderTop: '1px solid var(--c-binding)', borderRadius: 0 }}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            go(safeIdx + 1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            go(safeIdx - 1);
          }
        }}
      >
      <div className="th-head">
        {!fullReading && <><span className="sb-id">推导 {spec.id}</span>
        <h4>{spec.title}</h4></>}
        <span className="num th-head-meta">
          联动 {spec.sandbox} · {spec.lo}
        </span>
        <span style={{ flex: 1 }} />
        <div className="th-head-tools">
          {clozeStepIds.length > 0 && (
            <button
              type="button"
              className={`ibtn sm ${clozeMode ? 'pri' : 'ghost'}`}
              aria-pressed={clozeMode}
              onClick={() => setClozeMode((v) => !v)}
              title="将关键推导步挖空为三选一公式填空，从“看推导”切换为“做推导”"
            >
              <PenLine size={13} />
              {clozeMode
                ? `做推导 (${clozeSolvedCount}/${clozeStepIds.length})`
                : '做推导'}
            </button>
          )}
          <label className="chk" style={{ fontSize: 12 }}>
            <input
              type="checkbox"
              checked={showDetail}
              onChange={(e) => {
                setShowDetail(e.target.checked);
                setCurIdx(0);
              }}
            />
            {fullReading ? '保留中间步骤' : '细节步'}
          </label>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => setShowAll((v) => !v)}
          >
            <Eye size={13} />
            {showAll ? '逐步' : '展开全部'}
          </button>
        </div>
        {spec.gist && <div className="gist">{spec.gist}</div>}
        {fullReading && <small className="r2-legend">深色序号标出关键步骤，浅色序号展开中间计算。</small>}
      </div>

      <div className="th-steps">
        {visibleSteps.map((step, idx) => {
          const stateCls = showAll
            ? 'cur'
            : idx < safeIdx
              ? 'past'
              : idx === safeIdx
                ? 'cur'
                : 'future';
          const ansState = answers[step.id];
          const cloze = clozeMode ? clozeMap[step.id] : undefined;
          const clozeKey = `${spec.id}:${step.id}`;
          const isClozeSolved = solvedClozeKeys.includes(clozeKey);
          const isClozeMasked =
            Boolean(cloze) && !isClozeSolved && !clozeRevealed[step.id];
          const pickedClozeId = clozePicks[step.id];
          const pickedClozeOpt = cloze?.options.find((o) => o.id === pickedClozeId);

          return (
            <div
              key={step.id}
              className={`st ${stateCls}${step.depth === 'detail' ? ' detail' : ''}`}
              onClick={() => {
                if (!showAll && idx < safeIdx) go(idx);
              }}
            >
              <div className="no">{idx + 1}</div>
              <div>
                {isClozeMasked && cloze ? (
                  <div
                    className="dt-cloze-box"
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`deriv-cloze-${spec.id}-${step.id}`}
                  >
                    <div className="dt-cloze-head">
                      <span className="dt-cloze-prompt">{cloze.prompt}</span>
                      <button
                        type="button"
                        className="ibtn sm ghost"
                        onClick={() =>
                          setClozeRevealed((prev) => ({ ...prev, [step.id]: true }))
                        }
                      >
                        直接揭晓本步
                      </button>
                    </div>
                    <div className="dt-cloze-opts">
                      {cloze.options.map((opt) => {
                        const isPicked = pickedClozeId === opt.id;
                        const statusCls = isPicked
                          ? opt.isCorrect
                            ? ' is-ok'
                            : ' is-err'
                          : '';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className={`dt-cloze-opt${statusCls}`}
                            onClick={() =>
                              handleClozePick(step.id, opt.id, opt.isCorrect)
                            }
                          >
                            <span className="dt-cloze-letter num">{opt.id}</span>
                            <span className="dt-cloze-tex">
                              <Formula tex={opt.tex} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {pickedClozeOpt && !pickedClozeOpt.isCorrect && (
                      <p className="dt-cloze-fb is-err" role="status">
                        ✗ {pickedClozeOpt.reason}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="tex">
                      <Formula
                        tex={step.tex}
                        display
                        annotateSymbols
                        eqNum={`${fullReading ? spec.section + '·' + spec.id : spec.section}-${spec.steps.indexOf(step) + 1}`}
                      />
                    </div>
                    {cloze && isClozeSolved && (
                      <p className="dt-cloze-solved" role="status">
                        ✓ 已独立完成本步堵点填空
                      </p>
                    )}
                  </>
                )}
                <p className="nar">{step.narration}</p>
                <div className="extra">
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    {step.sandboxPreset && step.sandboxActionLabel && onSyncSandbox && (
                      <button
                        type="button"
                        className="ibtn sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSyncSandbox(spec.sandbox, step.sandboxPreset!, true);
                        }}
                      >
                        <Play size={12} />
                        {step.sandboxActionLabel}
                      </button>
                    )}
                    {step.evalKey && renderStepEval && (
                      <button
                        type="button"
                        className={`ibtn sm${openEvals[step.id] ? ' pri' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenEvals((prev) => ({ ...prev, [step.id]: !prev[step.id] }));
                        }}
                      >
                        <Calculator size={12} />
                        {openEvals[step.id] ? '收起数值' : '查看数值'}
                      </button>
                    )}
                    {step.curlRow && onOpenCurlSheet && (
                      <button
                        type="button"
                        className="ibtn sm ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCurlSheet(step.curlRow);
                        }}
                      >
                        球坐标旋度第 {step.curlRow} 行 (C)
                      </button>
                    )}
                  </div>

                  {step.evalKey && renderStepEval && openEvals[step.id] && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 6,
                        background: 'var(--c-sunk)',
                        border: '1px solid var(--c-rule2)',
                        fontSize: 12.5,
                        lineHeight: '20px',
                      }}
                    >
                      {renderStepEval(step)}
                    </div>
                  )}

                  {step.approx && (
                    <div className="apx">
                      <b>{step.approx.id} 近似条件说明</b>
                      略去项：{step.approx.drop}
                      <span className="cond">　｜　适用条件：{step.approx.condition}（误差评估见 {step.approx.meter}）</span>
                    </div>
                  )}

                  {step.extraApprox &&
                    step.extraApprox.map((ap) => (
                      <div key={ap.id} className="apx">
                        <b>{ap.id} 近似条件说明</b>
                        略去项：{ap.drop}
                        <span className="cond">　｜　适用条件：{ap.condition}（误差评估见 {ap.meter}）</span>
                      </div>
                    ))}

                  {step.why && (fullReading ? <p className="r2-step-why">{step.why}</p> : (
                    <details className="why" onClick={(e) => e.stopPropagation()}>
                      <summary>为什么这一步成立？</summary>
                      <div>{step.why}</div>
                    </details>
                  ))}

                  {step.checkpoint && (
                    <div className="ck" onClick={(e) => e.stopPropagation()}>
                      <p className="q">推导检查点：{step.checkpoint.prompt}</p>
                      {step.checkpoint.type === 'mcq' && step.checkpoint.options && (
                        <div className="opts">
                          {step.checkpoint.options.map((opt) => {
                            const letter = opt.trim().charAt(0);
                            const picked = ansState?.val === letter;
                            const isRight = letter === step.checkpoint!.answer;
                            const cls = ansState
                              ? isRight
                                ? 'right' + (picked ? ' mine' : '')
                                : picked
                                  ? 'wrong mine'
                                  : ''
                              : '';
                            return (
                              <button
                                key={opt}
                                type="button"
                                className={cls}
                                onClick={() => handleMcq(step.id, opt, String(step.checkpoint!.answer))}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {step.checkpoint.type === 'numeric' && (
                        <div className="row">
                          <input
                            type="number"
                            step="any"
                            placeholder="输入数值"
                            value={numInputs[step.id] ?? ''}
                            onChange={(e) =>
                              setNumInputs((p) => ({ ...p, [step.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleNumeric(
                                  step.id,
                                  Number(step.checkpoint!.answer),
                                  step.checkpoint!.tolerance ?? 0.05
                                );
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="ibtn sm pri"
                            onClick={() =>
                              handleNumeric(
                                step.id,
                                Number(step.checkpoint!.answer),
                                step.checkpoint!.tolerance ?? 0.05
                              )
                            }
                          >
                            核对
                          </button>
                        </div>
                      )}

                      {ansState && (
                        <p className={`fb ${ansState.correct ? 'ok' : 'no'}`}>
                          {step.checkpoint.type === 'mcq'
                            ? step.checkpoint.feedback[ansState.val] ??
                              (ansState.correct ? '回答正确！' : '再想一想，可对照上方公式。')
                            : ansState.correct
                              ? step.checkpoint.feedback.correct
                              : step.checkpoint.feedback.wrong}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {(atEnd || showAll) && (
        <ul className="recap" style={{ display: 'block', margin: 0, padding: '12px 16px 14px 36px', borderTop: '1px solid var(--c-rule)', fontFamily: 'var(--f-body)', fontSize: 15, lineHeight: '26px' }}>
          {spec.recap.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}

      <div className="th-foot">
        <button
          type="button"
          className="ibtn sm"
          disabled={showAll || safeIdx === 0}
          onClick={() => go(safeIdx - 1)}
        >
          <ChevronLeft size={14} />
          上一步
        </button>
        <div className="dots" aria-label="推导步骤进度">
          {visibleSteps.map((s, i) => {
            const isLast = i === visibleSteps.length - 1;
            const isDone = showAll ? !isLast : i < safeIdx;
            const isOn = showAll ? isLast : i === safeIdx;
            return (
              <button
                key={s.id}
                type="button"
                title={`第 ${i + 1} 步`}
                className={`${s.depth === 'detail' ? 'd ' : ''}${isDone ? 'done ' : ''}${isOn ? 'on' : ''}`}
                onClick={() => {
                  setShowAll(false);
                  go(i);
                }}
              />
            );
          })}
        </div>
        <span className="num">
          {showAll ? visibleSteps.length : safeIdx + 1} / {visibleSteps.length}
        </span>
        <button
          type="button"
          className="ibtn sm pri"
          disabled={showAll || atEnd}
          onClick={() => go(safeIdx + 1)}
        >
          {showAll || atEnd ? (
            <>
              <CheckCircle2 size={14} /> 已看完
            </>
          ) : (
            <>
              下一步 <ChevronRight size={14} />
            </>
          )}
        </button>
      </div>
      </div>
      )}
    </div>
    </MathProse>
  );
});
