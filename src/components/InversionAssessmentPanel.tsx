import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { Formula } from './Formula.tsx';
import {
  CH10_MODCODS,
  INVERSION_TEMPLATES,
  PHYSICAL_LIMIT_LAWS,
  evaluateInversionSubmission,
  generateInversionTask,
  loadSavedInversionRecords,
  saveInversionRecord,
  type AnyTaskParams,
  type Ch04Params,
  type Ch04Spec,
  type Ch05Params,
  type Ch05Spec,
  type Ch05WindowChoice,
  type Ch07Params,
  type Ch07Spec,
  type Ch10ModCod,
  type Ch10Params,
  type Ch10Spec,
  type InversionTemplateId,
  type PhysicalLimitLawId,
  type SavedInversionRecord,
  type SubmissionMode,
} from '../utils/inversionAssessment.ts';

const SEED_STORAGE_KEY = 'em_book_student_seed_v1';

interface InversionAssessmentPanelProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
  defaultTemplate?: InversionTemplateId;
}

const CH05_WINDOWS: Array<{ id: Ch05WindowChoice; label: string }> = [
  { id: 'uniform', label: '均匀加权' },
  { id: 'cosine', label: '余弦锥削' },
  { id: 'cheb25', label: '切比雪夫 −25 dB' },
  { id: 'cheb30', label: '切比雪夫 −30 dB' },
  { id: 'cheb35', label: '切比雪夫 −35 dB' },
];

function PrecisionRangeField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="t2-slider-field">
      <div className="t2-slider-head">
        <span>{label}</span>
        <span className="t2-num-inline-wrap">
          <input
            type="number"
            className="t2-num-inline num"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(4))}
            onChange={(e) => {
              const v = Number.parseFloat(e.target.value);
              if (Number.isFinite(v)) {
                onChange(Math.max(min, Math.min(max, v)));
              }
            }}
          />
          {unit && <span className="t2-num-unit">{unit}</span>}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function InversionAssessmentPanel({
  onSelectChapter,
  defaultTemplate = 'INV-CH05',
}: InversionAssessmentPanelProps) {
  const [studentSeed, setStudentSeed] = useState<string>(() => {
    if (typeof window === 'undefined') return '20260101';
    try {
      return localStorage.getItem(SEED_STORAGE_KEY) || '20260101';
    } catch {
      return '20260101';
    }
  });
  const [activeTemplate, setActiveTemplate] = useState<InversionTemplateId>(defaultTemplate);
  const [savedRecords, setSavedRecords] = useState<Record<string, SavedInversionRecord>>(() =>
    loadSavedInversionRecords(),
  );

  useEffect(() => {
    try {
      localStorage.setItem(SEED_STORAGE_KEY, studentSeed);
    } catch {
      // ignore
    }
  }, [studentSeed]);

  const task = useMemo(
    () => generateInversionTask(studentSeed, activeTemplate),
    [studentSeed, activeTemplate],
  );

  const taskKey = `${task.templateId}:${task.seed32}`;
  const [uiState, setUiState] = useState<{
    key: string;
    params: AnyTaskParams;
    mode: SubmissionMode;
    claimedLaw: PhysicalLimitLawId | null;
    copiedToken: boolean;
  }>(() => ({
    key: taskKey,
    params: task.defaultParams,
    mode: 'feasible',
    claimedLaw: null,
    copiedToken: false,
  }));

  // Derive active controls synchronously so switching templates/seeds never evaluates stale params
  const isCurrentKey = uiState.key === taskKey;
  const params: AnyTaskParams = isCurrentKey ? uiState.params : task.defaultParams;
  const mode: SubmissionMode = isCurrentKey ? uiState.mode : 'feasible';
  const claimedLaw: PhysicalLimitLawId | null = isCurrentKey ? uiState.claimedLaw : null;
  const copiedToken = isCurrentKey ? uiState.copiedToken : false;

  const setParams = (nextParams: AnyTaskParams) => {
    setUiState((prev) =>
      prev.key === taskKey
        ? { ...prev, params: nextParams }
        : { key: taskKey, params: nextParams, mode: 'feasible', claimedLaw: null, copiedToken: false },
    );
  };

  const setMode = (nextMode: SubmissionMode) => {
    setUiState((prev) =>
      prev.key === taskKey
        ? { ...prev, mode: nextMode }
        : { key: taskKey, params: task.defaultParams, mode: nextMode, claimedLaw: null, copiedToken: false },
    );
  };

  const setClaimedLaw = (nextLaw: PhysicalLimitLawId | null) => {
    setUiState((prev) =>
      prev.key === taskKey
        ? { ...prev, claimedLaw: nextLaw }
        : { key: taskKey, params: task.defaultParams, mode: 'infeasible', claimedLaw: nextLaw, copiedToken: false },
    );
  };

  const setCopiedToken = (nextCopied: boolean) => {
    setUiState((prev) =>
      prev.key === taskKey
        ? { ...prev, copiedToken: nextCopied }
        : { key: taskKey, params: task.defaultParams, mode: 'feasible', claimedLaw: null, copiedToken: nextCopied },
    );
  };

  const evaluation = useMemo(
    () => evaluateInversionSubmission(task, mode, params, claimedLaw),
    [task, mode, params, claimedLaw],
  );

  // Auto-record pass status into localStorage
  useEffect(() => {
    if (!evaluation.passed) return;
    const prev = savedRecords[task.templateId];
    if (
      prev &&
      prev.verificationToken === evaluation.verificationToken &&
      prev.studentSeed === task.studentSeed
    ) {
      return;
    }
    const next = saveInversionRecord({
      templateId: task.templateId,
      studentSeed: task.studentSeed,
      mode,
      fingerprint: evaluation.fingerprint,
      verificationToken: evaluation.verificationToken,
      passedAt: new Date().toISOString(),
    });
    setSavedRecords(next);
  }, [evaluation.passed, evaluation.verificationToken, evaluation.fingerprint, mode, task.studentSeed, task.templateId]);

  const activeMeta = INVERSION_TEMPLATES.find((t) => t.id === activeTemplate)!;
  const passedCount = INVERSION_TEMPLATES.filter((t) => Boolean(savedRecords[t.id])).length;

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(evaluation.verificationToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      // fallback: silently ignore if clipboard blocked
    }
  };

  return (
    <section
      id="assessment"
      className="pub-section pub-ruled-section t3-inv-section"
      data-testid="inversion-assessment-panel"
    >
      <div className="pub-section-head t3-inv-head">
        <div>
          <span className="pub-sec-kicker">
            ANTI-AI ASSESSMENT · 一人一题参数随机化约束反演考核（T3.1）
          </span>
          <h2>防 AI 代写的约束反演与物理极限判伪考核台</h2>
          <p className="t3-inv-lead">
            输入学号或课堂口令，本地确定性算法（FNV-1a + Mulberry32）为每位同学生成独一无二的工程指标集。题库中约{' '}
            <span className="num">20%</span> 为<strong>物理不可行陷阱题</strong>
            ——若突破 Chu 极限、无栅瓣边界、腔模带宽或热噪声极限，切勿盲目调参，须主动切换至「判定为物理不可行」并精准指认违背定律。
          </p>
        </div>

        <div className="t3-inv-seed-box">
          <label htmlFor="t3-student-seed" className="t3-inv-seed-label">
            <KeyRound size={14} /> 学号 / 课堂口令（本地哈希，不上传）
          </label>
          <div className="t3-inv-seed-row">
            <input
              id="t3-student-seed"
              type="text"
              value={studentSeed}
              onChange={(e) => setStudentSeed(e.target.value)}
              placeholder="例如：20260101"
              className="t3-inv-seed-input num"
              maxLength={32}
            />
            <span className="t3-inv-progress-pill num" title="当前浏览器已通过考核模板数">
              已通过 {passedCount} / {INVERSION_TEMPLATES.length}
            </span>
          </div>
          <div className="t3-inv-seed-meta num">
            种子指纹：0x{task.seed32.toString(16).toUpperCase().padStart(8, '0')} · 同号跨设备题面完全一致
          </div>
        </div>
      </div>

      {/* 4 Template Selector Tabs */}
      <div className="t3-inv-tabs" role="tablist" aria-label="选择反演考核模板">
        {INVERSION_TEMPLATES.map((tpl) => {
          const isDone = Boolean(savedRecords[tpl.id]);
          const isCur = tpl.id === activeTemplate;
          return (
            <button
              key={tpl.id}
              type="button"
              role="tab"
              aria-selected={isCur}
              className={`t3-inv-tab ${isCur ? 'on' : ''} ${isDone ? 'is-done' : ''}`}
              onClick={() => setActiveTemplate(tpl.id)}
            >
              <div className="t3-inv-tab-top">
                <span className="num">{tpl.id}</span>
                {isDone && (
                  <span className="t3-inv-done-mark">
                    <CheckCircle2 size={13} /> 已通过
                  </span>
                )}
              </div>
              <strong>{tpl.title}</strong>
              <small>{tpl.subtitle}</small>
            </button>
          );
        })}
      </div>

      {/* Active Task Workspace */}
      <div className="t3-inv-workspace">
        {/* Left Column: Randomized Prompt + Interactive Parameter Controls */}
        <div className="t3-inv-col">
          <div className="t3-inv-card">
            <div className="t3-inv-card-hd">
              <div>
                <span className="t3-inv-method-tag">{activeMeta.methodTag}</span>
                <h3>{activeMeta.title}</h3>
              </div>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => onSelectChapter(activeMeta.chapter)}
              >
                复习第 {activeMeta.chapter} 章 <ArrowRight size={13} />
              </button>
            </div>

            {/* Randomized Specification Strip */}
            <div className="t3-inv-spec-grid">
              {task.templateId === 'INV-CH04' && (() => {
                const s = task.spec as Ch04Spec;
                return (
                  <>
                    <div className="t3-spec-item">
                      <span>中心频率 <Formula tex="f_0" /></span>
                      <strong className="num">{s.f0Mhz} MHz</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>最大外接球半径 <Formula tex="a_{\max}" /></span>
                      <strong className="num">{s.aMaxMm} mm</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>目标相对带宽（VSWR ≤ 2）</span>
                      <strong className="num">≥ {s.fbwReqPct}%</strong>
                    </div>
                  </>
                );
              })()}

              {task.templateId === 'INV-CH05' && (() => {
                const s = task.spec as Ch05Spec;
                return (
                  <>
                    <div className="t3-spec-item">
                      <span>最大扫描角 <Formula tex="\theta_{\max}" /></span>
                      <strong className="num">±{s.thetaMaxDeg}°</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>阵元数上限 <Formula tex="N_{\max}" /></span>
                      <strong className="num">≤ {s.nMax} 元</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>副瓣 / 扫描主瓣要求</span>
                      <strong className="num">≤ {s.sllMaxDb} dB · ≤ {s.hpbwMaxDeg}°</strong>
                    </div>
                  </>
                );
              })()}

              {task.templateId === 'INV-CH07' && (() => {
                const s = task.spec as Ch07Spec;
                return (
                  <>
                    <div className="t3-spec-item">
                      <span>工作频点 / 介电常数</span>
                      <strong className="num">{s.f0Ghz} GHz · εᵣ = {s.epsR}</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>基片厚度上限 <Formula tex="h_{\max}" /></span>
                      <strong className="num">≤ {s.hMaxMm} mm</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>目标回波损耗 / 相对带宽</span>
                      <strong className="num">≤ {s.s11MaxDb} dB · ≥ {s.fbwReqPct}%</strong>
                    </div>
                  </>
                );
              })()}

              {task.templateId === 'INV-CH10' && (() => {
                const s = task.spec as Ch10Spec;
                return (
                  <>
                    <div className="t3-spec-item">
                      <span>Ka 频点 / 仰角 / 年降雨率</span>
                      <strong className="num">{s.freqGhz} GHz · {s.elevDeg}° · {s.r001MmH} mm/h</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>功放上限 / 地面口径上限</span>
                      <strong className="num">≤ {s.maxPtDbw} dBW · ≤ {s.maxDishM} m</strong>
                    </div>
                    <div className="t3-spec-item">
                      <span>99.9% 可用度速率与余量</span>
                      <strong className="num">≥ {s.minRateMbps} Mbps · M ≥ 0 dB</strong>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Submission Mode Switch */}
            <div className="t3-inv-mode-bar">
              <div className="pub-seg" role="tablist" aria-label="作答策略选择">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'feasible'}
                  className={mode === 'feasible' ? 'on' : ''}
                  onClick={() => setMode('feasible')}
                >
                  提交可行设计解
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'infeasible'}
                  className={mode === 'infeasible' ? 'on' : ''}
                  onClick={() => setMode('infeasible')}
                >
                  判定为物理不可行（极限判伪）
                </button>
              </div>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setParams(task.defaultParams)}
                title="复位当前设计参数"
              >
                <RotateCcw size={13} /> 复位参数
              </button>
            </div>

            {/* Mode A: Parametric Inversion Sliders (with direct precision numeric inputs) */}
            {mode === 'feasible' ? (
              <div className="t3-inv-controls">
                {task.templateId === 'INV-CH04' && (() => {
                  const s = task.spec as Ch04Spec;
                  const p = params as Ch04Params;
                  return (
                    <>
                      <PrecisionRangeField
                        label={<>设计封装半径 <Formula tex="a" /></>}
                        value={p.aMm}
                        min={Math.max(5, Math.round(s.aMaxMm * 0.4))}
                        max={Math.round(s.aMaxMm * 1.25)}
                        step={0.5}
                        unit="mm"
                        onChange={(v) => setParams({ ...p, aMm: v })}
                      />
                      <PrecisionRangeField
                        label={<>匹配后品质因数 <Formula tex="Q_{\mathrm{design}}" /></>}
                        value={p.qDesign}
                        min={2}
                        max={Math.max(60, Math.round(s.qMinAtMaxA * 2.5))}
                        step={0.5}
                        onChange={(v) => setParams({ ...p, qDesign: v })}
                      />
                    </>
                  );
                })()}

                {task.templateId === 'INV-CH05' && (() => {
                  const p = params as Ch05Params;
                  return (
                    <>
                      <PrecisionRangeField
                        label={<>阵元数量 <Formula tex="N" /></>}
                        value={p.nElements}
                        min={6}
                        max={28}
                        step={1}
                        unit="元"
                        onChange={(v) => setParams({ ...p, nElements: Math.round(v) })}
                      />
                      <PrecisionRangeField
                        label={<>归一化间距 <Formula tex="d/\lambda" /></>}
                        value={p.dLambda}
                        min={0.35}
                        max={0.85}
                        step={0.005}
                        unit="λ"
                        onChange={(v) => setParams({ ...p, dLambda: v })}
                      />
                      <div className="t3-win-picker">
                        <span>幅度加权窗函数</span>
                        <div className="t3-win-chips">
                          {CH05_WINDOWS.map((w) => (
                            <button
                              key={w.id}
                              type="button"
                              className={`t2-preset-btn ${p.windowType === w.id ? 'on' : ''}`}
                              onClick={() => setParams({ ...p, windowType: w.id })}
                            >
                              {w.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  );
                })()}

                {task.templateId === 'INV-CH07' && (() => {
                  const s = task.spec as Ch07Spec;
                  const p = params as Ch07Params;
                  return (
                    <>
                      <PrecisionRangeField
                        label={<>基片厚度 <Formula tex="h" /></>}
                        value={p.hMm}
                        min={0.3}
                        max={Math.max(3.6, Number((s.hMaxMm * 1.4).toFixed(1)))}
                        step={0.05}
                        unit="mm"
                        onChange={(v) => setParams({ ...p, hMm: v })}
                      />
                      <PrecisionRangeField
                        label={<>贴片宽度 <Formula tex="W" /></>}
                        value={p.wMm}
                        min={Number((s.refWMm * 0.65).toFixed(1))}
                        max={Number((s.refWMm * 1.35).toFixed(1))}
                        step={0.1}
                        unit="mm"
                        onChange={(v) => setParams({ ...p, wMm: v })}
                      />
                      <PrecisionRangeField
                        label={<>谐振长度 <Formula tex="L" /></>}
                        value={p.lMm}
                        min={Number((s.refLMm * 0.82).toFixed(1))}
                        max={Number((s.refLMm * 1.18).toFixed(1))}
                        step={0.05}
                        unit="mm"
                        onChange={(v) => setParams({ ...p, lMm: v })}
                      />
                      <PrecisionRangeField
                        label={<>凹槽馈电深度 <Formula tex="y_0/L" /></>}
                        value={p.y0Ratio}
                        min={0}
                        max={0.45}
                        step={0.005}
                        onChange={(v) => setParams({ ...p, y0Ratio: v })}
                      />
                    </>
                  );
                })()}

                {task.templateId === 'INV-CH10' && (() => {
                  const s = task.spec as Ch10Spec;
                  const p = params as Ch10Params;
                  return (
                    <>
                      <PrecisionRangeField
                        label={<>星上发射功率 <Formula tex="P_{\mathrm{t}}" /></>}
                        value={p.ptDbw}
                        min={Math.min(6, Math.floor(s.maxPtDbw - 5))}
                        max={Math.max(26, Math.round(s.maxPtDbw + 4))}
                        step={0.2}
                        unit="dBW"
                        onChange={(v) => setParams({ ...p, ptDbw: v })}
                      />
                      <PrecisionRangeField
                        label={<>地面站口径 <Formula tex="D_{\mathrm{rx}}" /></>}
                        value={p.dishM}
                        min={0.4}
                        max={Math.max(2.2, Number((s.maxDishM + 0.4).toFixed(1)))}
                        step={0.02}
                        unit="m"
                        onChange={(v) => setParams({ ...p, dishM: v })}
                      />
                      <div className="t3-win-picker">
                        <span>自适应编码调制（ModCod）</span>
                        <div className="t3-win-chips">
                          {(Object.keys(CH10_MODCODS) as Ch10ModCod[]).map((mcId) => (
                            <button
                              key={mcId}
                              type="button"
                              className={`t2-preset-btn ${p.modCod === mcId ? 'on' : ''}`}
                              onClick={() => setParams({ ...p, modCod: mcId })}
                            >
                              {CH10_MODCODS[mcId].label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : (
              /* Mode B: Physical Impossibility Law Selection */
              <div className="t3-law-picker" role="radiogroup" aria-label="选择违背的物理极限定律">
                <p className="t3-law-hint">
                  若您通过边界推演证实本题不存在任何合法解，请指认所违背的核心物理极限定律：
                </p>
                {PHYSICAL_LIMIT_LAWS.map((law) => {
                  const selected = claimedLaw === law.id;
                  return (
                    <button
                      key={law.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`t3-law-option ${selected ? 'on' : ''}`}
                      onClick={() => setClaimedLaw(law.id)}
                    >
                      <div className="t3-law-option-hd">
                        <strong>{law.name}</strong>
                        <span className="num">{law.id}</span>
                      </div>
                      <div className="t3-law-formula">
                        <Formula tex={law.formulaTex} />
                      </div>
                      <small>{law.summary}</small>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Real-Time Constraint Audit & Verifiable Fingerprint */}
        <div className="t3-inv-col">
          <div className="t3-inv-card">
            <div className="t3-inv-card-hd">
              <h3>实时物理约束校验面板</h3>
              <span
                className={`t3-inv-status-badge ${evaluation.passed ? 'is-pass' : 'is-pending'}`}
              >
                {evaluation.passed ? (
                  <>
                    <ShieldCheck size={14} /> 核验通过
                  </>
                ) : (
                  <>
                    <AlertTriangle size={14} /> 待达标
                  </>
                )}
              </span>
            </div>

            <ul className="t3-constraint-list">
              {evaluation.constraints.map((c) => (
                <li key={c.id} className={c.passed ? 'is-ok' : 'is-fail'}>
                  <div className="t3-constraint-top">
                    <span className="t3-constraint-name">
                      {c.label}
                      {c.formulaTex && (
                        <>
                          {' '}
                          <Formula tex={c.formulaTex} />
                        </>
                      )}
                    </span>
                    <span className={`t3-constraint-flag ${c.passed ? 'is-ok' : 'is-fail'}`}>
                      {c.passed ? '通过' : '未达标'}
                    </span>
                  </div>
                  <div className="t3-constraint-vals num">
                    <span>当前值：{c.actualText}</span>
                    <span>指标：{c.targetText}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className={`t3-inv-verdict ${evaluation.passed ? 'is-pass' : ''}`}>
              <strong>{evaluation.summary}</strong>
              <p>{evaluation.gapNote}</p>
            </div>

            {/* Fingerprint & Verification Token Box */}
            <div className="t3-fp-box" data-testid="inversion-fingerprint-box">
              <div className="t3-fp-row">
                <div>
                  <span className="t3-fp-label">8 位防篡改核验指纹</span>
                  <strong className="t3-fp-code num" data-testid="inversion-fingerprint">
                    {evaluation.fingerprint}
                  </strong>
                </div>
                <button
                  type="button"
                  className={`ibtn sm ${evaluation.passed ? 'pri' : ''}`}
                  onClick={handleCopyToken}
                  disabled={!evaluation.passed}
                  title={evaluation.passed ? '复制单行教师端核验凭证' : '全部约束通过或判伪成功后解锁复制'}
                >
                  <Copy size={13} />
                  {copiedToken ? '已复制核验凭证' : '复制核验凭证'}
                </button>
              </div>
              {evaluation.passed && (
                <div className="t3-fp-token num" title="可直接粘贴至附录 F 教师授课指南的「反演考核校验器」复核">
                  <Sparkles size={12} /> {evaluation.verificationToken}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
