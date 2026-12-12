import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  FlaskConical,
  Gauge,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import {
  COUNTERFACTUAL_BANK,
  loadCounterfactualProgress,
  saveCounterfactualProgress,
  type CounterfactualChoiceId,
  type CounterfactualProgressRecord,
} from '../utils/counterfactualLab.ts';
import {
  ALL_FERMI_CHALLENGES,
  evaluateFermiEstimate,
  type FermiEvaluation,
} from '../utils/fermiEstimation.ts';
import {
  PARAMETER_FITTING_SCENARIOS,
  buildFittingMarkdownReport,
  computeFitRmse,
  generateNoisyDataset,
  type FittingLabId,
} from '../utils/paramFittingLab.ts';
import { downloadTextFile } from '../utils/dataExport.ts';

interface CognitivePracticeWorkbenchProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type PracticeTab = 'poe' | 'fermi' | 'fit';

export function CognitivePracticeWorkbench({
  onSelectChapter,
}: CognitivePracticeWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<PracticeTab>('poe');

  // --- Tab 1: Counterfactual POE state ---
  const [cfIdx, setCfIdx] = useState(0);
  const [cfProgress, setCfProgress] = useState<
    Record<string, CounterfactualProgressRecord>
  >(() => loadCounterfactualProgress());
  const [cfDraftChoice, setCfDraftChoice] = useState<CounterfactualChoiceId | null>(null);
  const [cfReflectionDraft, setCfReflectionDraft] = useState<Record<string, string>>({});
  const [cfSavedToast, setCfSavedToast] = useState(false);

  const activeCf = COUNTERFACTUAL_BANK[cfIdx];
  const savedCf = cfProgress[activeCf.id];
  const selectedCfChoice = cfDraftChoice ?? savedCf?.picked ?? null;
  const isCfVerified = Boolean(savedCf) && cfDraftChoice === null;

  const cfEval = useMemo(() => activeCf.evaluate(), [activeCf]);
  const cfCompletedCount = Object.keys(cfProgress).length;
  const cfCorrectCount = Object.values(cfProgress).filter((r) => r.correct).length;

  const handleSelectCfItem = (idx: number) => {
    setCfIdx(idx);
    setCfDraftChoice(null);
    setCfSavedToast(false);
  };

  const handleVerifyCf = () => {
    if (!selectedCfChoice) return;
    const isCorrect = selectedCfChoice === activeCf.correctChoice;
    const existingRefl =
      cfReflectionDraft[activeCf.id] ??
      savedCf?.reflection ??
      activeCf.poeReflectionTemplate;
    const next: Record<string, CounterfactualProgressRecord> = {
      ...cfProgress,
      [activeCf.id]: {
        picked: selectedCfChoice,
        correct: isCorrect,
        reflection: existingRefl,
      },
    };
    setCfProgress(next);
    saveCounterfactualProgress(next);
    setCfDraftChoice(null);
  };

  const handleSaveCfReflection = () => {
    const rec = cfProgress[activeCf.id];
    if (!rec) return;
    const text =
      cfReflectionDraft[activeCf.id] ?? rec.reflection ?? activeCf.poeReflectionTemplate;
    const next: Record<string, CounterfactualProgressRecord> = {
      ...cfProgress,
      [activeCf.id]: { ...rec, reflection: text },
    };
    setCfProgress(next);
    saveCounterfactualProgress(next);
    setCfSavedToast(true);
    window.setTimeout(() => setCfSavedToast(false), 2000);
  };

  // --- Tab 2: Fermi Estimation state ---
  const [fermiIdx, setFermiIdx] = useState(0);
  const [fermiInputs, setFermiInputs] = useState<Record<string, string>>({});
  const [fermiResults, setFermiResults] = useState<Record<string, FermiEvaluation>>({});

  const activeFermi = ALL_FERMI_CHALLENGES[fermiIdx];
  const activeFermiInput = fermiInputs[activeFermi.id] ?? '';
  const activeFermiResult = fermiResults[activeFermi.id];
  const fermiGradedCount = Object.keys(fermiResults).length;

  const handleGradeFermi = () => {
    const num = parseFloat(activeFermiInput);
    if (!Number.isFinite(num)) return;
    const res = evaluateFermiEstimate(activeFermi, num);
    setFermiResults((prev) => ({ ...prev, [activeFermi.id]: res }));
  };

  // --- Tab 3: Parameter Fitting Lab state ---
  const [fitLabId, setFitLabId] = useState<FittingLabId>('array-pattern');
  const [seedMap, setSeedMap] = useState<Record<FittingLabId, number>>({
    'array-pattern': 0,
    'ruze-dish': 0,
    'rain-curve': 0,
    'two-ray-tower': 0,
  });
  const [userParamsMap, setUserParamsMap] = useState<
    Record<FittingLabId, Record<string, number>>
  >(() => {
    const init = {} as Record<FittingLabId, Record<string, number>>;
    for (const sc of PARAMETER_FITTING_SCENARIOS) {
      const p: Record<string, number> = {};
      for (const ps of sc.params) p[ps.key] = ps.initialValue;
      init[sc.id] = p;
    }
    return init;
  });
  const [showTruth, setShowTruth] = useState(false);
  const [fitCodeOpen, setFitCodeOpen] = useState(false);
  const [fitCodeLang, setFitCodeLang] = useState<'python' | 'matlab'>('python');
  const [fitCopied, setFitCopied] = useState(false);
  const [fitExported, setFitExported] = useState(false);

  const activeFitScenario = useMemo(
    () =>
      PARAMETER_FITTING_SCENARIOS.find((s) => s.id === fitLabId) ??
      PARAMETER_FITTING_SCENARIOS[0],
    [fitLabId],
  );
  const activeFitSeed = seedMap[activeFitScenario.id] ?? 0;
  const activeFitParams = userParamsMap[activeFitScenario.id];

  const activeDataset = useMemo(
    () => generateNoisyDataset(activeFitScenario, activeFitSeed),
    [activeFitScenario, activeFitSeed],
  );

  const fitStats = useMemo(
    () => computeFitRmse(activeFitScenario, activeDataset.points, activeFitParams),
    [activeFitScenario, activeDataset.points, activeFitParams],
  );

  // SVG plot geometry for Parameter Fitting Lab
  const svgChart = useMemo(() => {
    const W = 560;
    const H = 276;
    const padL = 54;
    const padR = 20;
    const padT = 22;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xMin = activeFitScenario.xGrid[0];
    const xMax = activeFitScenario.xGrid[activeFitScenario.xGrid.length - 1];
    const yMin = activeFitScenario.yMin;
    const yMax = activeFitScenario.yMax;

    const mapX = (x: number) =>
      padL + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    const mapY = (y: number) => {
      const clamped = Math.max(yMin, Math.min(yMax, y));
      return padT + plotH - ((clamped - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
    };

    const sampleCount = 96;
    const fitPts: string[] = [];
    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    const truthPts: string[] = [];

    for (let i = 0; i <= sampleCount; i += 1) {
      const x = xMin + ((xMax - xMin) * i) / sampleCount;
      const yFit = activeFitScenario.evaluateModel(x, activeFitParams);
      const sx = mapX(x).toFixed(1);
      fitPts.push(`${sx},${mapY(yFit).toFixed(1)}`);
      upperPts.push(`${sx},${mapY(yFit + activeFitScenario.targetRmse).toFixed(1)}`);
      lowerPts.unshift(`${sx},${mapY(yFit - activeFitScenario.targetRmse).toFixed(1)}`);

      const yTrue = activeFitScenario.evaluateModel(x, activeDataset.trueParams);
      truthPts.push(`${sx},${mapY(yTrue).toFixed(1)}`);
    }

    const scatter = activeDataset.points.map((pt) => ({
      cx: mapX(pt.x),
      cy: mapY(pt.yMeasured),
      x: pt.x,
      y: pt.yMeasured,
    }));

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = xMin + (xMax - xMin) * t;
      return { x: mapX(val), label: Number.isInteger(val) ? String(val) : val.toFixed(0) };
    });
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = yMin + (yMax - yMin) * t;
      return { y: mapY(val), label: Number.isInteger(val) ? String(val) : val.toFixed(1) };
    });

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      fitPolyline: fitPts.join(' '),
      truthPolyline: truthPts.join(' '),
      bandPolygon: [...upperPts, ...lowerPts].join(' '),
      scatter,
      xTicks,
      yTicks,
    };
  }, [activeFitScenario, activeFitParams, activeDataset]);

  const activeFitCode = useMemo(
    () =>
      fitCodeLang === 'python'
        ? activeFitScenario.buildPythonCode(activeFitParams, fitStats.rmse)
        : activeFitScenario.buildMatlabCode(activeFitParams, fitStats.rmse),
    [activeFitScenario, activeFitParams, fitStats.rmse, fitCodeLang],
  );

  const handleUpdateFitParam = (key: string, val: number) => {
    setUserParamsMap((prev) => ({
      ...prev,
      [activeFitScenario.id]: {
        ...prev[activeFitScenario.id],
        [key]: val,
      },
    }));
  };

  const handleResetFitParams = () => {
    const reset: Record<string, number> = {};
    for (const ps of activeFitScenario.params) reset[ps.key] = ps.initialValue;
    setUserParamsMap((prev) => ({ ...prev, [activeFitScenario.id]: reset }));
  };

  const handleNextFitSeed = () => {
    setSeedMap((prev) => ({
      ...prev,
      [activeFitScenario.id]: (prev[activeFitScenario.id] ?? 0) + 1,
    }));
    setShowTruth(false);
  };

  const handleExportFitReport = () => {
    const md = buildFittingMarkdownReport(
      activeFitScenario,
      activeFitParams,
      fitStats.rmse,
      fitStats.passed,
    );
    downloadTextFile(
      `em-fitting-${activeFitScenario.id}-seed${activeFitSeed}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
    setFitExported(true);
    window.setTimeout(() => setFitExported(false), 2200);
  };

  const handleCopyFitCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFitCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = activeFitCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setFitCopied(true);
    window.setTimeout(() => setFitCopied(false), 2000);
  };

  return (
    <section
      id="practice"
      className="pub-section pub-ruled-section"
      data-testid="cognitive-practice-workbench"
      aria-label="认知深化与参数辨识训练营"
    >
      <div className="pub-toc-header">
        <div>
          <span className="pub-sec-kicker">
            COGNITIVE PRACTICE STUDIO · 想得通 · 仿得出
          </span>
          <h2>反事实 POE 推演、费米估算与参数辨识实验室</h2>
        </div>

        <div className="pub-seg" role="tablist" aria-label="切换认知训练模块">
          <button
            type="button"
            role="tab"
            data-testid="practice-tab-poe"
            aria-selected={activeTab === 'poe'}
            className={activeTab === 'poe' ? 'on' : ''}
            onClick={() => setActiveTab('poe')}
          >
            <FlaskConical size={13} />
            反事实 POE 快测 ({COUNTERFACTUAL_BANK.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="practice-tab-fermi"
            aria-selected={activeTab === 'fermi'}
            className={activeTab === 'fermi' ? 'on' : ''}
            onClick={() => setActiveTab('fermi')}
          >
            <Gauge size={13} />
            费米数量级估算 ({ALL_FERMI_CHALLENGES.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="practice-tab-fit"
            aria-selected={activeTab === 'fit'}
            className={activeTab === 'fit' ? 'on' : ''}
            onClick={() => setActiveTab('fit')}
          >
            <SlidersHorizontal size={13} />
            参数辨识拟合 ({PARAMETER_FITTING_SCENARIOS.length})
          </button>
        </div>
      </div>

      <p className="pub-practice-lead">
        所有题目与曲线均实时调用全书双精度电磁与传播内核现算验证——先定性预测再核验（POE），先心算数量级再对标 CODATA 精确解，再把带噪实测散点拟合进工程容差带。
      </p>

      <MathProse>
        {/* ==================== TAB 1: COUNTERFACTUAL POE ==================== */}
        {activeTab === 'poe' && (
          <div className="pub-practice-split" role="tabpanel" aria-label="反事实 POE 推演">
            <aside className="pub-practice-rail" aria-label="十二章反事实题目列表">
              <div className="pub-practice-rail-head">
                <span>全书 12 章反事实推演</span>
                <span className="num">
                  已完成 {cfCompletedCount}/12 · 预测准 {cfCorrectCount}
                </span>
              </div>
              <ul className="pub-practice-list">
                {COUNTERFACTUAL_BANK.map((item, idx) => {
                  const rec = cfProgress[item.id];
                  const isActive = idx === cfIdx;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`pub-practice-list-btn${isActive ? ' is-active' : ''}`}
                        onClick={() => handleSelectCfItem(idx)}
                      >
                        <span className="pub-practice-list-meta num">
                          第 {item.chapter} 章 · §{item.section}
                          {rec ? (
                            <span
                              className={rec.correct ? 'c-ok' : 'c-warn'}
                              aria-label={rec.correct ? '预测准确' : '已核验'}
                            >
                              {rec.correct ? '✓' : '◐'}
                            </span>
                          ) : null}
                        </span>
                        <span className="pub-practice-list-title">{item.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            <div className="pub-practice-stage" data-testid="poe-stage">
              <div className="pub-practice-stage-head">
                <span className="num">
                  {activeCf.id} · 第 {activeCf.chapter} 章 §{activeCf.section}
                </span>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => onSelectChapter(activeCf.chapter, activeCf.section)}
                >
                  进入 §{activeCf.section} 原文
                  <ArrowRight size={13} />
                </button>
              </div>

              <h3 className="pub-practice-title">{activeCf.title}</h3>
              <p className="pub-practice-question">{activeCf.scenarioQuestion}</p>

              <div className="pub-practice-formula">
                <Formula tex={activeCf.formulaTex} display />
              </div>

              <div className="pub-poe-step">
                <div className="pub-poe-step-label">
                  <span className="num">STEP 1 · PREDICT</span>
                  <strong>先做出你的物理定性预测</strong>
                </div>
                <div className="pub-poe-choices">
                  {activeCf.choices.map((ch) => {
                    const isSelected = selectedCfChoice === ch.id;
                    const showOutcome = isCfVerified;
                    const isRight = ch.id === activeCf.correctChoice;
                    const cls = [
                      'pub-poe-choice',
                      isSelected ? 'is-selected' : '',
                      showOutcome && isRight ? 'is-right' : '',
                      showOutcome && isSelected && !isRight ? 'is-wrong' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className={cls}
                        onClick={() => setCfDraftChoice(ch.id)}
                      >
                        <span className="pub-poe-letter num">{ch.id}</span>
                        <span>{ch.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="pub-poe-actions">
                  <button
                    type="button"
                    className="ibtn pri"
                    disabled={!selectedCfChoice}
                    onClick={handleVerifyCf}
                  >
                    <FlaskConical size={14} />
                    用物理内核现算验证
                  </button>
                  {isCfVerified && (
                    <span className="pub-poe-hint">
                      可重新勾选其他选项再次验证对比
                    </span>
                  )}
                </div>
              </div>

              {isCfVerified && savedCf && (
                <>
                  <div
                    className={`pub-poe-observe ${savedCf.correct ? 'is-ok' : 'is-warn'}`}
                    data-testid="poe-kernel-result"
                    role="status"
                  >
                    <div className="pub-poe-observe-head">
                      <span className="pub-poe-status-line">
                        {savedCf.correct ? (
                          <>
                            <CheckCircle2 size={16} />
                            <strong>✓ 预测命中！物理内核实时计算结果与你的判断一致</strong>
                          </>
                        ) : (
                          <>
                            <XCircle size={16} />
                            <strong>
                              ✗ 预测与内核存在偏差（你选 {savedCf.picked}，正解为{' '}
                              {activeCf.correctChoice}）
                            </strong>
                          </>
                        )}
                      </span>
                      <span className="num pub-poe-source">{cfEval.kernelSource}</span>
                    </div>

                    <div className="pub-poe-compare-grid">
                      <div className="pub-poe-compare-cell">
                        <span>{cfEval.baselineLabel}</span>
                        <strong className="num">{cfEval.baselineValue}</strong>
                      </div>
                      <div className="pub-poe-compare-cell">
                        <span>{cfEval.perturbedLabel}</span>
                        <strong className="num">{cfEval.perturbedValue}</strong>
                      </div>
                    </div>

                    <div className="pub-poe-delta num">
                      <span>内核实测变化量：</span>
                      <strong>{cfEval.deltaSummary}</strong>
                    </div>
                  </div>

                  <div className="pub-poe-explain">
                    <div className="pub-poe-step-label">
                      <span className="num">STEP 3 · EXPLAIN</span>
                      <strong>物理解析与个人 POE 偏差修正笔记</strong>
                    </div>
                    <p>{activeCf.physicalExplanation}</p>
                    <label className="pub-poe-refl-label">
                      <span>你的 POE 解释记录（可修改并保存于本地浏览器）：</span>
                      <textarea
                        rows={2}
                        value={
                          cfReflectionDraft[activeCf.id] ??
                          savedCf.reflection ??
                          activeCf.poeReflectionTemplate
                        }
                        onChange={(e) =>
                          setCfReflectionDraft((prev) => ({
                            ...prev,
                            [activeCf.id]: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <div className="pub-poe-actions">
                      <button
                        type="button"
                        className="ibtn sm"
                        onClick={handleSaveCfReflection}
                      >
                        {cfSavedToast ? <Check size={13} /> : null}
                        {cfSavedToast ? '已保存笔记' : '保存反思笔记'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: FERMI ESTIMATION ==================== */}
        {activeTab === 'fermi' && (
          <div className="pub-practice-split" role="tabpanel" aria-label="费米数量级估算训练">
            <aside className="pub-practice-rail" aria-label="费米估算题目列表">
              <div className="pub-practice-rail-head">
                <span>9 项经典工程心算题</span>
                <span className="num">已实判 {fermiGradedCount}/9</span>
              </div>
              <ul className="pub-practice-list">
                {ALL_FERMI_CHALLENGES.map((item, idx) => {
                  const res = fermiResults[item.id];
                  const isActive = idx === fermiIdx;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`pub-practice-list-btn${isActive ? ' is-active' : ''}`}
                        onClick={() => setFermiIdx(idx)}
                      >
                        <span className="pub-practice-list-meta num">
                          第 {item.chapter} 章 · §{item.section}
                          {res ? (
                            <span
                              className={
                                res.tier === 'bullseye'
                                  ? 'c-ok'
                                  : res.tier === 'order-ok'
                                    ? 'c-beam'
                                    : 'c-warn'
                              }
                            >
                              {res.tier === 'bullseye'
                                ? '✓'
                                : res.tier === 'order-ok'
                                  ? '◐'
                                  : '✗'}
                            </span>
                          ) : null}
                        </span>
                        <span className="pub-practice-list-title">{item.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            <div className="pub-practice-stage" data-testid="fermi-stage">
              <div className="pub-practice-stage-head">
                <span className="num">
                  {activeFermi.id} · 第 {activeFermi.chapter} 章 §{activeFermi.section}
                </span>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => onSelectChapter(activeFermi.chapter, activeFermi.section)}
                >
                  进入 §{activeFermi.section} 原文
                  <ArrowRight size={13} />
                </button>
              </div>

              <h3 className="pub-practice-title">{activeFermi.title}</h3>
              <p className="pub-practice-question">{activeFermi.prompt}</p>

              <details className="pub-fermi-hint">
                <summary>需要公式提示？点此展开控制方程</summary>
                <div className="pub-practice-formula">
                  <Formula tex={activeFermi.hintFormulaTex} display />
                </div>
              </details>

              <form
                className="pub-fermi-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleGradeFermi();
                }}
              >
                <label className="pub-fermi-label" htmlFor="fermi-estimate-input">
                  <span>你的心算估算值（单位：{activeFermi.unit}）</span>
                  <div className="pub-fermi-input-row">
                    <input
                      id="fermi-estimate-input"
                      type="number"
                      step="any"
                      className="num"
                      placeholder={activeFermi.placeholder}
                      value={activeFermiInput}
                      onChange={(e) =>
                        setFermiInputs((prev) => ({
                          ...prev,
                          [activeFermi.id]: e.target.value,
                        }))
                      }
                    />
                    <span className="pub-fermi-unit num">{activeFermi.unit}</span>
                    <button
                      type="submit"
                      className="ibtn pri"
                      disabled={!activeFermiInput.trim()}
                    >
                      CODATA 内核实判
                    </button>
                  </div>
                </label>
              </form>

              {activeFermiResult && (
                <div
                  className={`pub-fermi-result is-${activeFermiResult.tier}`}
                  data-testid="fermi-result-card"
                  role="status"
                >
                  <div className="pub-fermi-result-head">
                    <strong>
                      {activeFermiResult.tier === 'bullseye'
                        ? '✓ '
                        : activeFermiResult.tier === 'order-ok'
                          ? '◐ '
                          : '✗ '}
                      {activeFermiResult.tierLabel}
                    </strong>
                    <span className="num">{activeFermiResult.errorSummary}</span>
                  </div>

                  <div className="pub-poe-compare-grid">
                    <div className="pub-poe-compare-cell">
                      <span>你的估算</span>
                      <strong className="num">
                        {activeFermiResult.userValue} {activeFermi.unit}
                      </strong>
                    </div>
                    <div className="pub-poe-compare-cell">
                      <span>CODATA 内核精确值</span>
                      <strong className="num">
                        {activeFermiResult.exactValue.toFixed(2)} {activeFermi.unit}
                      </strong>
                    </div>
                  </div>

                  <div className="pub-fermi-steps">
                    <span className="pub-fermi-steps-kicker">三步工程心算拆解</span>
                    <ol>
                      {activeFermi.mentalSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PARAMETER FITTING LAB ==================== */}
        {activeTab === 'fit' && (
          <div className="pub-fit-wrap" role="tabpanel" aria-label="参数辨识拟合实验">
            <div className="pub-fit-tabs" role="tablist" aria-label="选择拟合实验场景">
              {PARAMETER_FITTING_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  role="tab"
                  aria-selected={sc.id === activeFitScenario.id}
                  className={`pub-fit-tab-btn${sc.id === activeFitScenario.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setFitLabId(sc.id);
                    setShowTruth(false);
                  }}
                >
                  <span className="num">
                    第 {sc.chapter} 章 · §{sc.section}
                  </span>
                  <strong>{sc.title.split('：')[0]}</strong>
                </button>
              ))}
            </div>

            <div className="pub-fit-grid">
              <div className="pub-fit-chart-col">
                <div className="pub-practice-stage-head">
                  <span className="num">{activeFitScenario.instrumentTag}</span>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() =>
                      onSelectChapter(activeFitScenario.chapter, activeFitScenario.section)
                    }
                  >
                    进入 §{activeFitScenario.section} 理论章节
                    <ArrowRight size={13} />
                  </button>
                </div>

                <h3 className="pub-practice-title">{activeFitScenario.title}</h3>
                <p className="pub-fit-brief">{activeFitScenario.brief}</p>

                <div className="pub-fit-svg-box">
                  <svg
                    viewBox={`0 0 ${svgChart.W} ${svgChart.H}`}
                    className="pub-fit-svg"
                    data-testid="param-fit-svg"
                    role="img"
                    aria-label={`${activeFitScenario.title} 实测散点与理论拟合曲线`}
                  >
                    {/* Gridlines */}
                    {svgChart.yTicks.map((t) => (
                      <g key={`y-${t.label}-${t.y}`}>
                        <line
                          x1={svgChart.padL}
                          x2={svgChart.W - svgChart.padR}
                          y1={t.y}
                          y2={t.y}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                        />
                        <text
                          x={svgChart.padL - 8}
                          y={t.y + 4}
                          textAnchor="end"
                          fontSize="10.5"
                          fill="var(--c-ink3)"
                          fontFamily="var(--f-mono)"
                        >
                          {t.label}
                        </text>
                      </g>
                    ))}
                    {svgChart.xTicks.map((t) => (
                      <g key={`x-${t.label}-${t.x}`}>
                        <line
                          x1={t.x}
                          x2={t.x}
                          y1={svgChart.padT}
                          y2={svgChart.H - svgChart.padB}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={t.x}
                          y={svgChart.H - svgChart.padB + 16}
                          textAnchor="middle"
                          fontSize="10.5"
                          fill="var(--c-ink3)"
                          fontFamily="var(--f-mono)"
                        >
                          {t.label}
                        </text>
                      </g>
                    ))}

                    {/* Tolerance band around live kernel fit */}
                    <polygon
                      points={svgChart.bandPolygon}
                      fill="var(--c-beam)"
                      fillOpacity="0.11"
                    />

                    {/* Optional true curve reference */}
                    {showTruth && (
                      <polyline
                        points={svgChart.truthPolyline}
                        fill="none"
                        stroke="var(--c-ok)"
                        strokeWidth="1.8"
                        strokeDasharray="5 4"
                      />
                    )}

                    {/* Live kernel fit curve */}
                    <polyline
                      points={svgChart.fitPolyline}
                      fill="none"
                      stroke="var(--c-beam)"
                      strokeWidth="2.3"
                      strokeLinejoin="round"
                    />

                    {/* Noisy measured scatter points */}
                    {svgChart.scatter.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.cx}
                        cy={pt.cy}
                        r="3.6"
                        fill="var(--c-panel)"
                        stroke="var(--c-warn)"
                        strokeWidth="1.8"
                      />
                    ))}

                    {/* Axes titles */}
                    <text
                      x={svgChart.padL + svgChart.plotW / 2}
                      y={svgChart.H - 6}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                    >
                      {activeFitScenario.xLabel}
                    </text>
                    <text
                      x={14}
                      y={svgChart.padT + svgChart.plotH / 2}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                      transform={`rotate(-90 14 ${svgChart.padT + svgChart.plotH / 2})`}
                    >
                      {activeFitScenario.yLabel}
                    </text>

                    {/* Top-right compact legend */}
                    <g transform={`translate(${svgChart.W - 224}, 10)`}>
                      <line
                        x1="0"
                        y1="4"
                        x2="18"
                        y2="4"
                        stroke="var(--c-beam)"
                        strokeWidth="2.2"
                      />
                      <text
                        x="23"
                        y="8"
                        fontSize="10.5"
                        fill="var(--c-ink2)"
                        fontFamily="var(--f-ui)"
                      >
                        内核拟合曲线
                      </text>
                      <circle
                        cx="106"
                        cy="4"
                        r="3.3"
                        fill="var(--c-panel)"
                        stroke="var(--c-warn)"
                        strokeWidth="1.7"
                      />
                      <text
                        x="114"
                        y="8"
                        fontSize="10.5"
                        fill="var(--c-ink2)"
                        fontFamily="var(--f-ui)"
                      >
                        带噪实测点
                      </text>
                    </g>
                  </svg>
                </div>

                <div className="pub-practice-formula">
                  <Formula tex={activeFitScenario.formulaTex} display />
                </div>
              </div>

              <div className="pub-fit-ctrl-col">
                <div
                  className={`pub-fit-rmse-box ${fitStats.passed ? 'is-ok' : 'is-pending'}`}
                  data-testid="param-fit-rmse"
                  role="status"
                >
                  <div className="pub-fit-rmse-top">
                    <span>拟合均方根误差 (RMSE)</span>
                    <strong>
                      {fitStats.passed ? '✓ 拟合达标' : '○ 继续调参逼近'}
                    </strong>
                  </div>
                  <div className="pub-fit-rmse-val num">
                    <span className="pub-fit-rmse-main">
                      <b>{fitStats.rmse.toFixed(3)}</b>
                      <span>{activeFitScenario.rmseUnit}</span>
                    </span>
                    <small>
                      容差目标 ≤ {activeFitScenario.targetRmse} {activeFitScenario.rmseUnit} ·
                      最大点偏差 {fitStats.maxAbsErr.toFixed(2)} {activeFitScenario.rmseUnit}
                    </small>
                  </div>
                </div>

                <div className="pub-fit-sliders">
                  {activeFitScenario.params.map((ps) => {
                    const val = activeFitParams[ps.key] ?? ps.initialValue;
                    return (
                      <label key={ps.key} className="pub-fit-slider-row">
                        <div className="pub-fit-slider-head">
                          <span>
                            {ps.label} (<code>{ps.symbol}</code>)
                          </span>
                          <strong className="num">
                            {val} {ps.unit}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={ps.min}
                          max={ps.max}
                          step={ps.step}
                          value={val}
                          onChange={(e) =>
                            handleUpdateFitParam(ps.key, parseFloat(e.target.value))
                          }
                        />
                        <div className="pub-fit-slider-bounds num">
                          <span>
                            {ps.min} {ps.unit}
                          </span>
                          <span>
                            {ps.max} {ps.unit}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {showTruth && (
                  <div className="pub-fit-truth-note" role="status">
                    <strong>当前随机工况参考真值（绿色虚线）：</strong>
                    <span className="num">
                      {activeFitScenario.params
                        .map(
                          (ps) =>
                            `${ps.symbol} = ${activeDataset.trueParams[ps.key]} ${ps.unit}`.trim(),
                        )
                        .join(' · ')}
                    </span>
                  </div>
                )}

                <div className="pub-fit-actions">
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={handleNextFitSeed}
                  >
                    <RefreshCw size={13} />
                    换一组随机工况
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={handleResetFitParams}
                  >
                    <RotateCcw size={13} />
                    重置滑块
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() => setShowTruth((v) => !v)}
                  >
                    <Eye size={13} />
                    {showTruth ? '隐藏参考真值' : '查看参考真值'}
                  </button>
                </div>

                <div className="pub-fit-export-row">
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={handleExportFitReport}
                  >
                    {fitExported ? <Check size={13} /> : <Download size={13} />}
                    {fitExported ? '已导出拟合报告 (.md)' : '导出拟合实验报告 (.md)'}
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm ${fitCodeOpen ? 'pri' : 'ghost'}`}
                    aria-expanded={fitCodeOpen}
                    onClick={() => setFitCodeOpen((v) => !v)}
                  >
                    <Code2 size={13} />
                    复现代码 (.py/.m)
                  </button>
                </div>

                {fitCodeOpen && (
                  <div className="t2-code-drawer">
                    <div className="t2-code-head">
                      <div className="t2-code-tabs" role="tablist" aria-label="切换拟合脚本语言">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={fitCodeLang === 'python'}
                          className={`ibtn sm ${fitCodeLang === 'python' ? 'pri' : 'ghost'}`}
                          onClick={() => setFitCodeLang('python')}
                        >
                          Python (.py)
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={fitCodeLang === 'matlab'}
                          className={`ibtn sm ${fitCodeLang === 'matlab' ? 'pri' : 'ghost'}`}
                          onClick={() => setFitCodeLang('matlab')}
                        >
                          MATLAB (.m)
                        </button>
                      </div>
                      <button
                        type="button"
                        className="ibtn sm"
                        onClick={handleCopyFitCode}
                      >
                        {fitCopied ? <Check size={13} /> : <Copy size={13} />}
                        {fitCopied ? '已复制' : '复制'}
                      </button>
                    </div>
                    <pre className="t2-code-pre">
                      <code>{activeFitCode}</code>
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </MathProse>
    </section>
  );
}
