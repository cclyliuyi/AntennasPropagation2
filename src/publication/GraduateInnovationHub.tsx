import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookMarked,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  GitCompareArrows,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import {
  FAILURE_LAB_MANUAL,
  METHOD_COMPARISON_LABS,
  type FailureLabId,
  type MethodCompareId,
} from '../utils/methodComparisonLab.ts';
import {
  CLASSIC_TEXTBOOK_MAPPING,
  GRADUATE_OFF_RAMPS,
  getMeasuredAnchorDatasets,
} from '../utils/graduateReferenceAtlas.ts';
import {
  DESIGN_CHALLENGES,
  buildChallengeReviewMarkdown,
  loadChallengeHighScores,
  saveChallengeHighScore,
  type ChallengeId,
} from '../utils/designChallengeGrader.ts';
import { downloadTextFile, rowsToCsv } from '../utils/dataExport.ts';

interface GraduateInnovationHubProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type GradMainTab = 'compare' | 'failure' | 'atlas' | 'capstone';
type AtlasSubTab = 'mapping' | 'measured' | 'literature';

export function GraduateInnovationHub({
  onSelectChapter,
}: GraduateInnovationHubProps) {
  const [mainTab, setMainTab] = useState<GradMainTab>('compare');

  // --- Tab 1: Method Comparison ---
  const [compareId, setCompareId] = useState<MethodCompareId>('dish-go-vs-po-ruze');
  const [compareVals, setCompareVals] = useState<Record<MethodCompareId, number>>({
    'patch-tl-vs-fullwave': 4.5,
    'dish-go-vs-po-ruze': 1.5,
    'array-cont-vs-discrete': 0.75,
    'xlmimo-planar-vs-spherical': 6.0,
  });

  const activeCompare = useMemo(
    () =>
      METHOD_COMPARISON_LABS.find((l) => l.id === compareId) ??
      METHOD_COMPARISON_LABS[0],
    [compareId],
  );
  const activeCompareVal = compareVals[activeCompare.id] ?? activeCompare.defaultValue;
  const compareEval = useMemo(
    () => activeCompare.evaluate(activeCompareVal),
    [activeCompare, activeCompareVal],
  );

  // SVG builder for Tab 1 Method Comparison
  const compareSvg = useMemo(() => {
    const W = 560;
    const H = 270;
    const padL = 54;
    const padR = 20;
    const padT = 24;
    const padB = 40;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const { xMin, xMax, yMin, yMax, points, breakdownX } = compareEval;

    const mapX = (x: number) =>
      padL + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    const mapY = (y: number) => {
      const c = Math.max(yMin, Math.min(yMax, y));
      return padT + plotH - ((c - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
    };

    const classicalLine = points
      .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.yClassical).toFixed(1)}`)
      .join(' ');
    const highOrderLine = points
      .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.yHighOrder).toFixed(1)}`)
      .join(' ');

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = xMin + (xMax - xMin) * t;
      return { x: mapX(v), label: Number.isInteger(v) ? String(v) : v.toFixed(1) };
    });
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = yMin + (yMax - yMin) * t;
      return { y: mapY(v), label: Number.isInteger(v) ? String(v) : v.toFixed(1) };
    });
    const bdPx =
      breakdownX !== null && breakdownX >= xMin && breakdownX <= xMax
        ? mapX(breakdownX)
        : null;

    return { W, H, padL, padR, padT, padB, plotW, plotH, classicalLine, highOrderLine, xTicks, yTicks, bdPx };
  }, [compareEval]);

  // --- Tab 2: Failure Lab Manual ---
  const [failId, setFailId] = useState<FailureLabId>('fdtd-courant-explosion');
  const [failVals, setFailVals] = useState<Record<FailureLabId, number>>({
    'fdtd-courant-explosion': 1.06,
    'grating-lobe-alias': 0.78,
    'gnss-close-freq-naf': 1530,
    'thick-substrate-surface-wave': 3.0,
  });
  const [failExplainPicks, setFailExplainPicks] = useState<
    Record<FailureLabId, 'A' | 'B' | 'C' | undefined>
  >({
    'fdtd-courant-explosion': undefined,
    'grating-lobe-alias': undefined,
    'gnss-close-freq-naf': undefined,
    'thick-substrate-surface-wave': undefined,
  });

  const activeFail = useMemo(
    () => FAILURE_LAB_MANUAL.find((f) => f.id === failId) ?? FAILURE_LAB_MANUAL[0],
    [failId],
  );
  const activeFailVal = failVals[activeFail.id] ?? activeFail.trapValue;
  const failOutcome = useMemo(
    () => activeFail.runSimulation(activeFailVal),
    [activeFail, activeFailVal],
  );

  const failSvg = useMemo(() => {
    const W = 540;
    const H = 248;
    const padL = 58;
    const padR = 18;
    const padT = 20;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const xs = failOutcome.series.map((s) => s.x);
    const xMin = xs[0] ?? 0;
    const xMax = xs[xs.length - 1] ?? 1;
    const { yMin, yMax } = failOutcome;

    const mapX = (x: number) =>
      padL + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    const mapY = (y: number) => {
      const c = Math.max(yMin, Math.min(yMax, y));
      return padT + plotH - ((c - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
    };

    const polyline = failOutcome.series
      .map((pt) => `${mapX(pt.x).toFixed(1)},${mapY(pt.y).toFixed(1)}`)
      .join(' ');
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = xMin + (xMax - xMin) * t;
      return { x: mapX(v), label: Number.isInteger(v) ? String(v) : v.toFixed(1) };
    });
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = yMin + (yMax - yMin) * t;
      return { y: mapY(v), label: Number.isInteger(v) ? String(v) : v.toFixed(1) };
    });
    return { W, H, padL, padR, padT, padB, plotW, plotH, polyline, xTicks, yTicks };
  }, [failOutcome]);

  // --- Tab 3: Classic Mapping / Measured Anchors / Literature Off-Ramps ---
  const [atlasSub, setAtlasSub] = useState<AtlasSubTab>('mapping');
  const [measuredIdx, setMeasuredIdx] = useState(0);
  const [csvExported, setCsvExported] = useState(false);

  const measuredDatasets = useMemo(() => getMeasuredAnchorDatasets(), []);
  const activeMeasured = measuredDatasets[measuredIdx] ?? measuredDatasets[0];

  const measuredSvg = useMemo(() => {
    const W = 540;
    const H = 250;
    const padL = 54;
    const padR = 18;
    const padT = 22;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = activeMeasured.points;
    const xMin = pts[0].x;
    const xMax = pts[pts.length - 1].x;
    const { yMin, yMax } = activeMeasured;

    const mapX = (x: number) =>
      padL + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    const mapY = (y: number) => {
      const c = Math.max(yMin, Math.min(yMax, y));
      return padT + plotH - ((c - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
    };

    const stdLine = pts
      .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.yStandard).toFixed(1)}`)
      .join(' ');
    const measLine = pts
      .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.yMeasured).toFixed(1)}`)
      .join(' ');
    const dots = pts.map((p) => ({ cx: mapX(p.x), cy: mapY(p.yMeasured) }));
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = xMin + (xMax - xMin) * t;
      return { x: mapX(v), label: Number.isInteger(v) ? String(v) : v.toFixed(1) };
    });
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const v = yMin + (yMax - yMin) * t;
      return { y: mapY(v), label: Number.isInteger(v) ? String(v) : v.toFixed(0) };
    });
    return { W, H, padL, padR, padT, padB, plotW, plotH, stdLine, measLine, dots, xTicks, yTicks };
  }, [activeMeasured]);

  const handleExportMappingCsv = () => {
    const csv = rowsToCsv(
      ['章号', '本书章节', 'Balanis (4e)', 'Stutzman & Thiele (3e)', 'Rappaport / ITU-R 规范', '文献过渡要点'],
      CLASSIC_TEXTBOOK_MAPPING.map((r) => [
        `第 ${r.chapter} 章`,
        r.ourTitle,
        r.balanisRef,
        r.stutzmanRef,
        r.rappaportOrIturRef,
        r.transitionTip,
      ]),
    );
    downloadTextFile('em-textbook-classic-mapping.csv', csv, 'text/csv;charset=utf-8');
    setCsvExported(true);
    window.setTimeout(() => setCsvExported(false), 2200);
  };

  // --- Tab 4: Constraint-Based Capstone Design Challenge Grader ---
  const [challengeId, setChallengeId] = useState<ChallengeId>('ku-sat-broadcast');
  const [challengeParams, setChallengeParams] = useState<
    Record<ChallengeId, Record<string, number>>
  >(() => {
    const init = {} as Record<ChallengeId, Record<string, number>>;
    for (const ch of DESIGN_CHALLENGES) {
      const p: Record<string, number> = {};
      for (const ps of ch.params) p[ps.key] = ps.initialValue;
      init[ch.id] = p;
    }
    return init;
  });
  const [highScores, setHighScores] = useState<Record<string, number>>(() =>
    loadChallengeHighScores(),
  );
  const [savedScoreToast, setSavedScoreToast] = useState(false);
  const [reviewExported, setReviewExported] = useState(false);

  const activeChallenge = useMemo(
    () => DESIGN_CHALLENGES.find((c) => c.id === challengeId) ?? DESIGN_CHALLENGES[0],
    [challengeId],
  );
  const activeChParams = challengeParams[activeChallenge.id];
  const rubric = useMemo(
    () => activeChallenge.grade(activeChParams),
    [activeChallenge, activeChParams],
  );

  const handleUpdateChallengeParam = (key: string, val: number) => {
    setChallengeParams((prev) => ({
      ...prev,
      [activeChallenge.id]: { ...prev[activeChallenge.id], [key]: val },
    }));
  };

  const handleApplyReferenceDesign = () => {
    setChallengeParams((prev) => ({
      ...prev,
      [activeChallenge.id]: { ...activeChallenge.referenceGoodParams },
    }));
  };

  const handleResetChallenge = () => {
    const reset: Record<string, number> = {};
    for (const ps of activeChallenge.params) reset[ps.key] = ps.initialValue;
    setChallengeParams((prev) => ({ ...prev, [activeChallenge.id]: reset }));
  };

  const handleRecordHighScore = () => {
    const next = saveChallengeHighScore(activeChallenge.id, rubric.totalScore);
    setHighScores(next);
    setSavedScoreToast(true);
    window.setTimeout(() => setSavedScoreToast(false), 2000);
  };

  const handleExportReviewMd = () => {
    const md = buildChallengeReviewMarkdown(activeChallenge, activeChParams, rubric);
    downloadTextFile(
      `em-capstone-${activeChallenge.id}-score${rubric.totalScore}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
    setReviewExported(true);
    window.setTimeout(() => setReviewExported(false), 2200);
  };

  return (
    <section
      id="graduate-hub"
      className="pub-section pub-ruled-section"
      data-testid="graduate-innovation-hub"
      aria-label="研究生综合创新工坊"
    >
      <div className="pub-toc-header">
        <div>
          <span className="pub-sec-kicker">
            GRADUATE INNOVATION HUB · 钻得深 · 联得广 · 创得出
          </span>
          <h2>方法对照、失败实验手册、文献对标与 Capstone 设计评分台</h2>
        </div>

        <div className="pub-seg" role="tablist" aria-label="切换研究生综合创新模块">
          <button
            type="button"
            role="tab"
            data-testid="grad-tab-compare"
            aria-selected={mainTab === 'compare'}
            className={mainTab === 'compare' ? 'on' : ''}
            onClick={() => setMainTab('compare')}
          >
            <GitCompareArrows size={13} />
            方法对照 ({METHOD_COMPARISON_LABS.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="grad-tab-failure"
            aria-selected={mainTab === 'failure'}
            className={mainTab === 'failure' ? 'on' : ''}
            onClick={() => setMainTab('failure')}
          >
            <AlertTriangle size={13} />
            失败实验 ({FAILURE_LAB_MANUAL.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="grad-tab-atlas"
            aria-selected={mainTab === 'atlas'}
            className={mainTab === 'atlas' ? 'on' : ''}
            onClick={() => setMainTab('atlas')}
          >
            <BookMarked size={13} />
            教材·实测·文献
          </button>
          <button
            type="button"
            role="tab"
            data-testid="grad-tab-capstone"
            aria-selected={mainTab === 'capstone'}
            className={mainTab === 'capstone' ? 'on' : ''}
            onClick={() => setMainTab('capstone')}
          >
            <Award size={13} />
            设计挑战 ({DESIGN_CHALLENGES.length})
          </button>
        </div>
      </div>

      <p className="pub-practice-lead">
        面向研究生科研起步与高年级工程创新：系统拆解经典解析模型在何处失效、主动触发典型数值与物理陷阱、直接衔接 Balanis / Rappaport / ITU-R 文献体系，并以 40/30/30 多维工程量规实时评审跨篇 Capstone 方案。
      </p>

      <MathProse>
        {/* ==================== TAB 1: METHOD COMPARISON ==================== */}
        {mainTab === 'compare' && (
          <div className="pub-fit-wrap" role="tabpanel" aria-label="方法对照与模型失效区">
            <div className="pub-fit-tabs" role="tablist" aria-label="选择方法对照实验">
              {METHOD_COMPARISON_LABS.map((lab) => (
                <button
                  key={lab.id}
                  type="button"
                  role="tab"
                  aria-selected={lab.id === activeCompare.id}
                  className={`pub-fit-tab-btn${lab.id === activeCompare.id ? ' is-active' : ''}`}
                  onClick={() => setCompareId(lab.id)}
                >
                  <span className="num">
                    第 {lab.chapter} 章 · §{lab.section}
                  </span>
                  <strong>{lab.title.split('：')[0]}</strong>
                </button>
              ))}
            </div>

            <div className="pub-fit-grid">
              <div className="pub-fit-chart-col">
                <div className="pub-practice-stage-head">
                  <span className="num">模型边界对照 · 实时双精度内核</span>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() => onSelectChapter(activeCompare.chapter, activeCompare.section)}
                  >
                    进入 §{activeCompare.section} 章节
                    <ArrowRight size={13} />
                  </button>
                </div>

                <h3 className="pub-practice-title">{activeCompare.title}</h3>
                <p className="pub-fit-brief">{activeCompare.subtitle}</p>

                <div className="pub-fit-svg-box">
                  <svg
                    viewBox={`0 0 ${compareSvg.W} ${compareSvg.H}`}
                    className="pub-fit-svg"
                    data-testid="grad-compare-svg"
                    role="img"
                    aria-label={`${activeCompare.title} 经典近似与高阶物理模型对照图`}
                  >
                    {compareSvg.yTicks.map((t) => (
                      <g key={`cy-${t.label}-${t.y}`}>
                        <line
                          x1={compareSvg.padL}
                          x2={compareSvg.W - compareSvg.padR}
                          y1={t.y}
                          y2={t.y}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                        />
                        <text
                          x={compareSvg.padL - 8}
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
                    {compareSvg.xTicks.map((t) => (
                      <g key={`cx-${t.label}-${t.x}`}>
                        <line
                          x1={t.x}
                          x2={t.x}
                          y1={compareSvg.padT}
                          y2={compareSvg.H - compareSvg.padB}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={t.x}
                          y={compareSvg.H - compareSvg.padB + 15}
                          textAnchor="middle"
                          fontSize="10.5"
                          fill="var(--c-ink3)"
                          fontFamily="var(--f-mono)"
                        >
                          {t.label}
                        </text>
                      </g>
                    ))}

                    {/* Breakdown vertical marker */}
                    {compareSvg.bdPx !== null && (
                      <line
                        x1={compareSvg.bdPx}
                        x2={compareSvg.bdPx}
                        y1={compareSvg.padT}
                        y2={compareSvg.H - compareSvg.padB}
                        stroke="var(--c-warn)"
                        strokeWidth="1.6"
                        strokeDasharray="5 4"
                      />
                    )}

                    {/* Classical approximation (dashed) */}
                    <polyline
                      points={compareSvg.classicalLine}
                      fill="none"
                      stroke="var(--c-ink3)"
                      strokeWidth="1.9"
                      strokeDasharray="6 4"
                    />

                    {/* Higher-order physical model (solid) */}
                    <polyline
                      points={compareSvg.highOrderLine}
                      fill="none"
                      stroke="var(--c-beam)"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />

                    <text
                      x={compareSvg.padL + compareSvg.plotW / 2}
                      y={compareSvg.H - 6}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                    >
                      {compareEval.xLabel}
                    </text>
                    <text
                      x={14}
                      y={compareSvg.padT + compareSvg.plotH / 2}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                      transform={`rotate(-90 14 ${compareSvg.padT + compareSvg.plotH / 2})`}
                    >
                      {compareEval.yLabel}
                    </text>
                  </svg>
                </div>

                <div className="pub-grad-legend">
                  <span>
                    <i className="pub-grad-swatch is-dashed" />
                    {compareEval.classicalName}
                  </span>
                  <span>
                    <i className="pub-grad-swatch is-solid" />
                    {compareEval.highOrderName}
                  </span>
                  {compareSvg.bdPx !== null && (
                    <span>
                      <i className="pub-grad-swatch is-warn" />
                      {compareEval.breakdownLabel}
                    </span>
                  )}
                </div>

                <div className="pub-practice-formula">
                  <Formula tex={activeCompare.formulaTex} display />
                </div>
              </div>

              <div className="pub-fit-ctrl-col">
                <div
                  className={`pub-fit-rmse-box ${compareEval.inBreakdownZone ? 'is-warn' : 'is-ok'}`}
                  role="status"
                >
                  <div className="pub-fit-rmse-top">
                    <span>模型有效性判定</span>
                    <strong>
                      {compareEval.inBreakdownZone ? '✗ 已进入经典模型失效区' : '✓ 经典近似有效区间'}
                    </strong>
                  </div>
                  <div className="pub-grad-dev-line num">{compareEval.deviationText}</div>
                </div>

                <div className="pub-fit-sliders">
                  <label className="pub-fit-slider-row">
                    <div className="pub-fit-slider-head">
                      <span>
                        {activeCompare.controlLabel} (<code>{activeCompare.controlSymbol}</code>)
                      </span>
                      <strong className="num">
                        {activeCompareVal} {activeCompare.controlUnit}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={activeCompare.min}
                      max={activeCompare.max}
                      step={activeCompare.step}
                      value={activeCompareVal}
                      onChange={(e) =>
                        setCompareVals((prev) => ({
                          ...prev,
                          [activeCompare.id]: parseFloat(e.target.value),
                        }))
                      }
                    />
                    <div className="pub-fit-slider-bounds num">
                      <span>
                        {activeCompare.min} {activeCompare.controlUnit}
                      </span>
                      <span>
                        {activeCompare.max} {activeCompare.controlUnit}
                      </span>
                    </div>
                  </label>
                </div>

                <div className="pub-grad-readouts">
                  <div className="pub-poe-compare-cell">
                    <span>经典近似读数</span>
                    <strong className="num">{compareEval.currentClassicalText}</strong>
                  </div>
                  <div className="pub-poe-compare-cell">
                    <span>高阶物理读数</span>
                    <strong className="num">{compareEval.currentHighOrderText}</strong>
                  </div>
                </div>

                <p className="pub-grad-diag">{compareEval.diagnosticNote}</p>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: FAILURE EXPERIMENT MANUAL ==================== */}
        {mainTab === 'failure' && (
          <div className="pub-fit-wrap" role="tabpanel" aria-label="失败实验手册">
            <div className="pub-fit-tabs" role="tablist" aria-label="选择典型踩坑实验">
              {FAILURE_LAB_MANUAL.map((lab) => (
                <button
                  key={lab.id}
                  type="button"
                  role="tab"
                  aria-selected={lab.id === activeFail.id}
                  className={`pub-fit-tab-btn${lab.id === activeFail.id ? ' is-active' : ''}`}
                  onClick={() => setFailId(lab.id)}
                >
                  <span className="num">
                    第 {lab.chapter} 章 · §{lab.section}
                  </span>
                  <strong>{lab.title.split('·')[1]?.trim() ?? lab.title}</strong>
                </button>
              ))}
            </div>

            <div className="pub-fit-grid">
              <div className="pub-fit-chart-col">
                <div className="pub-practice-stage-head">
                  <span className="num">有意踩坑 · 越界稳定性与物理异常观测</span>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() => onSelectChapter(activeFail.chapter, activeFail.section)}
                  >
                    进入 §{activeFail.section} 章节
                    <ArrowRight size={13} />
                  </button>
                </div>

                <h3 className="pub-practice-title">{activeFail.title}</h3>
                <p className="pub-fit-brief">{activeFail.trapPrompt}</p>

                <div className="pub-fit-svg-box">
                  <svg
                    viewBox={`0 0 ${failSvg.W} ${failSvg.H}`}
                    className="pub-fit-svg"
                    data-testid="grad-failure-svg"
                    role="img"
                    aria-label={`${activeFail.title} 越界仿真波形`}
                  >
                    {failSvg.yTicks.map((t) => (
                      <g key={`fy-${t.label}-${t.y}`}>
                        <line
                          x1={failSvg.padL}
                          x2={failSvg.W - failSvg.padR}
                          y1={t.y}
                          y2={t.y}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                        />
                        <text
                          x={failSvg.padL - 8}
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
                    {failSvg.xTicks.map((t) => (
                      <g key={`fx-${t.label}-${t.x}`}>
                        <line
                          x1={t.x}
                          x2={t.x}
                          y1={failSvg.padT}
                          y2={failSvg.H - failSvg.padB}
                          stroke="var(--c-rule)"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={t.x}
                          y={failSvg.H - failSvg.padB + 15}
                          textAnchor="middle"
                          fontSize="10.5"
                          fill="var(--c-ink3)"
                          fontFamily="var(--f-mono)"
                        >
                          {t.label}
                        </text>
                      </g>
                    ))}
                    <polyline
                      points={failSvg.polyline}
                      fill="none"
                      stroke={failOutcome.exploded ? 'var(--c-warn)' : 'var(--c-ok)'}
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    <text
                      x={failSvg.padL + failSvg.plotW / 2}
                      y={failSvg.H - 6}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                    >
                      {failOutcome.xLabel}
                    </text>
                    <text
                      x={14}
                      y={failSvg.padT + failSvg.plotH / 2}
                      textAnchor="middle"
                      fontSize="11.5"
                      fill="var(--c-ink2)"
                      fontFamily="var(--f-ui)"
                      transform={`rotate(-90 14 ${failSvg.padT + failSvg.plotH / 2})`}
                    >
                      {failOutcome.yLabel}
                    </text>
                  </svg>
                </div>

                <div className="pub-fit-actions">
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() =>
                      setFailVals((prev) => ({ ...prev, [activeFail.id]: activeFail.safeValue }))
                    }
                  >
                    切回安全区 ({activeFail.safeValue} {activeFail.controlUnit})
                  </button>
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={() =>
                      setFailVals((prev) => ({ ...prev, [activeFail.id]: activeFail.trapValue }))
                    }
                  >
                    一键踩坑 ({activeFail.trapValue} {activeFail.controlUnit})
                  </button>
                </div>
              </div>

              <div className="pub-fit-ctrl-col">
                <div
                  className={`pub-fit-rmse-box ${failOutcome.exploded ? 'is-warn' : 'is-ok'}`}
                  role="status"
                >
                  <div className="pub-fit-rmse-top">
                    <span>实时运行状态</span>
                    <strong>{failOutcome.statusText}</strong>
                  </div>
                  <div className="pub-grad-dev-line num">{failOutcome.metricReadout}</div>
                </div>

                <div className="pub-fit-sliders">
                  <label className="pub-fit-slider-row">
                    <div className="pub-fit-slider-head">
                      <span>
                        {activeFail.controlLabel} (<code>{activeFail.controlSymbol}</code>)
                      </span>
                      <strong className="num">
                        {activeFailVal} {activeFail.controlUnit}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={activeFail.min}
                      max={activeFail.max}
                      step={activeFail.step}
                      value={activeFailVal}
                      onChange={(e) =>
                        setFailVals((prev) => ({
                          ...prev,
                          [activeFail.id]: parseFloat(e.target.value),
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="pub-grad-explain-box">
                  <p className="pub-grad-explain-q">
                    <strong>解释你的观察：</strong>
                    {activeFail.explainQuestion}
                  </p>
                  <div className="dt-cloze-opts">
                    {activeFail.explainChoices.map((opt) => {
                      const picked = failExplainPicks[activeFail.id] === opt.id;
                      const isRight = opt.id === activeFail.correctExplain;
                      const cls = picked ? (isRight ? ' is-ok' : ' is-err') : '';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`dt-cloze-opt${cls}`}
                          onClick={() =>
                            setFailExplainPicks((prev) => ({
                              ...prev,
                              [activeFail.id]: opt.id,
                            }))
                          }
                        >
                          <span className="dt-cloze-letter num">{opt.id}</span>
                          <span style={{ fontSize: 12.5, lineHeight: 1.55 }}>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {failExplainPicks[activeFail.id] && (
                    <p
                      className={`pub-grad-diag ${
                        failExplainPicks[activeFail.id] === activeFail.correctExplain
                          ? 'c-ok'
                          : 'c-warn'
                      }`}
                      role="status"
                    >
                      {failExplainPicks[activeFail.id] === activeFail.correctExplain
                        ? '✓ 物理归因准确！'
                        : '✗ 再对照下方物理诊断思考：'}
                      {' '}
                      {activeFail.physicalDiagnosis}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: CLASSIC MAPPING / MEASURED / LITERATURE ==================== */}
        {mainTab === 'atlas' && (
          <div className="pub-fit-wrap" role="tabpanel" aria-label="教材映射实测与文献">
            <div className="pub-grad-subbar">
              <div className="pub-seg" role="tablist" aria-label="切换文献与标准子视图">
                <button
                  type="button"
                  role="tab"
                  data-testid="atlas-sub-mapping"
                  aria-selected={atlasSub === 'mapping'}
                  className={atlasSub === 'mapping' ? 'on' : ''}
                  onClick={() => setAtlasSub('mapping')}
                >
                  经典教材 / ITU-R 映射表 (12 章)
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="atlas-sub-measured"
                  aria-selected={atlasSub === 'measured'}
                  className={atlasSub === 'measured' ? 'on' : ''}
                  onClick={() => setAtlasSub('measured')}
                >
                  实测数据锚点 vs 标准模型 (2 组)
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="atlas-sub-literature"
                  aria-selected={atlasSub === 'literature'}
                  className={atlasSub === 'literature' ? 'on' : ''}
                  onClick={() => setAtlasSub('literature')}
                >
                  研究生前沿岔道与 DOI 文献 (12 章)
                </button>
              </div>
              {atlasSub === 'mapping' && (
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={handleExportMappingCsv}
                >
                  {csvExported ? <Check size={13} /> : <Download size={13} />}
                  {csvExported ? '已导出对照表 CSV' : '导出映射表 (.csv)'}
                </button>
              )}
            </div>

            {atlasSub === 'mapping' && (
              <div className="pub-table-wrap" data-testid="grad-textbook-table">
                <table className="pub-table pub-grad-map-table">
                  <thead>
                    <tr>
                      <th>本书章节</th>
                      <th>Balanis (4e)</th>
                      <th>Stutzman &amp; Thiele (3e)</th>
                      <th>Rappaport / ITU-R 手册</th>
                      <th>文献过渡要点</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CLASSIC_TEXTBOOK_MAPPING.map((row) => (
                      <tr key={row.chapter}>
                        <td>
                          <button
                            type="button"
                            className="pub-grad-ch-link"
                            onClick={() => onSelectChapter(row.chapter)}
                          >
                            <span className="num">Ch.{row.chapter}</span> {row.ourTitle}
                          </button>
                        </td>
                        <td className="pub-table-note">{row.balanisRef}</td>
                        <td className="pub-table-note">{row.stutzmanRef}</td>
                        <td className="pub-table-note">{row.rappaportOrIturRef}</td>
                        <td className="pub-table-note">{row.transitionTip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {atlasSub === 'measured' && (
              <div className="pub-fit-grid" data-testid="grad-measured-panel">
                <div className="pub-fit-chart-col">
                  <div className="pub-fit-actions" style={{ marginTop: 0, marginBottom: 12 }}>
                    {measuredDatasets.map((ds, i) => (
                      <button
                        key={ds.id}
                        type="button"
                        className={`ibtn sm ${i === measuredIdx ? 'pri' : 'ghost'}`}
                        onClick={() => setMeasuredIdx(i)}
                      >
                        {ds.title.split('·')[0]}
                      </button>
                    ))}
                  </div>
                  <h3 className="pub-practice-title">{activeMeasured.title}</h3>
                  <p className="pub-fit-brief">{activeMeasured.campaignMeta}</p>

                  <div className="pub-fit-svg-box">
                    <svg
                      viewBox={`0 0 ${measuredSvg.W} ${measuredSvg.H}`}
                      className="pub-fit-svg"
                      role="img"
                      aria-label={activeMeasured.title}
                    >
                      {measuredSvg.yTicks.map((t) => (
                        <g key={`my-${t.label}-${t.y}`}>
                          <line
                            x1={measuredSvg.padL}
                            x2={measuredSvg.W - measuredSvg.padR}
                            y1={t.y}
                            y2={t.y}
                            stroke="var(--c-rule)"
                            strokeWidth="1"
                          />
                          <text
                            x={measuredSvg.padL - 8}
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
                      {measuredSvg.xTicks.map((t) => (
                        <g key={`mx-${t.label}-${t.x}`}>
                          <line
                            x1={t.x}
                            x2={t.x}
                            y1={measuredSvg.padT}
                            y2={measuredSvg.H - measuredSvg.padB}
                            stroke="var(--c-rule)"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={t.x}
                            y={measuredSvg.H - measuredSvg.padB + 15}
                            textAnchor="middle"
                            fontSize="10.5"
                            fill="var(--c-ink3)"
                            fontFamily="var(--f-mono)"
                          >
                            {t.label}
                          </text>
                        </g>
                      ))}
                      <polyline
                        points={measuredSvg.stdLine}
                        fill="none"
                        stroke="var(--c-ink3)"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                      />
                      <polyline
                        points={measuredSvg.measLine}
                        fill="none"
                        stroke="var(--c-beam)"
                        strokeWidth="2.2"
                      />
                      {measuredSvg.dots.map((d, i) => (
                        <circle
                          key={i}
                          cx={d.cx}
                          cy={d.cy}
                          r="3.8"
                          fill="var(--c-panel)"
                          stroke="var(--c-beam)"
                          strokeWidth="2"
                        />
                      ))}
                      <text
                        x={measuredSvg.padL + measuredSvg.plotW / 2}
                        y={measuredSvg.H - 6}
                        textAnchor="middle"
                        fontSize="11.5"
                        fill="var(--c-ink2)"
                        fontFamily="var(--f-ui)"
                      >
                        {activeMeasured.xLabel}
                      </text>
                      <text
                        x={14}
                        y={measuredSvg.padT + measuredSvg.plotH / 2}
                        textAnchor="middle"
                        fontSize="11.5"
                        fill="var(--c-ink2)"
                        fontFamily="var(--f-ui)"
                        transform={`rotate(-90 14 ${measuredSvg.padT + measuredSvg.plotH / 2})`}
                      >
                        {activeMeasured.yLabel}
                      </text>
                    </svg>
                  </div>
                  <div className="pub-grad-legend">
                    <span>
                      <i className="pub-grad-swatch is-dashed" />
                      {activeMeasured.standardModelName}
                    </span>
                    <span>
                      <i className="pub-grad-swatch is-solid" />
                      {activeMeasured.measuredName}
                    </span>
                  </div>
                </div>

                <div className="pub-fit-ctrl-col">
                  <div className="pub-practice-stage-head">
                    <span className="num">
                      第 {activeMeasured.chapter} 章 · §{activeMeasured.section} 实测偏差分析
                    </span>
                    <button
                      type="button"
                      className="ibtn sm ghost"
                      onClick={() =>
                        onSelectChapter(activeMeasured.chapter, activeMeasured.section)
                      }
                    >
                      跳转理论章节 <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="pub-grad-readouts">
                    <div className="pub-poe-compare-cell">
                      <span>实测 vs 标准均方根偏差 (RMSE)</span>
                      <strong className="num">{activeMeasured.rmse.toFixed(2)}</strong>
                    </div>
                    <div className="pub-poe-compare-cell">
                      <span>平均系统偏置 (Mean Bias)</span>
                      <strong className="num">
                        {activeMeasured.meanBias >= 0 ? '+' : ''}
                        {activeMeasured.meanBias.toFixed(2)}
                      </strong>
                    </div>
                  </div>
                  <p className="pub-grad-diag">{activeMeasured.deviationAnalysis}</p>
                </div>
              </div>
            )}

            {atlasSub === 'literature' && (
              <div className="pub-grad-lit-grid" data-testid="grad-literature-grid">
                {GRADUATE_OFF_RAMPS.map((off) => (
                  <article key={off.chapter} className="pub-grad-lit-card">
                    <div className="pub-grad-lit-head">
                      <span className="num">第 {off.chapter} 章延伸专题</span>
                      <button
                        type="button"
                        className="ibtn sm ghost"
                        onClick={() => onSelectChapter(off.chapter)}
                      >
                        进入本章 <ArrowRight size={12} />
                      </button>
                    </div>
                    <h4>{off.topicTitle}</h4>
                    <p className="pub-grad-lit-gap">{off.researchGap}</p>
                    <ul className="pub-grad-doi-list">
                      {off.anchors.map((a) => (
                        <li key={a.doi}>
                          <div className="pub-grad-doi-top">
                            <span
                              className={`pub-grad-tag ${a.tag === '近三年进展' ? 'is-recent' : ''}`}
                            >
                              {a.tag} · {a.year}
                            </span>
                            <a
                              href={`https://doi.org/${a.doi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pub-grad-doi-link num"
                            >
                              DOI <ExternalLink size={11} />
                            </a>
                          </div>
                          <strong>{a.citation}</strong>
                          <span>{a.takeaway}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 4: CAPSTONE DESIGN CHALLENGE GRADER ==================== */}
        {mainTab === 'capstone' && (
          <div className="pub-fit-wrap" role="tabpanel" aria-label="约束式设计挑战评分器">
            <div className="pub-grad-cap-tabs" role="tablist" aria-label="选择跨篇设计挑战">
              {DESIGN_CHALLENGES.map((ch) => {
                const best = highScores[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={ch.id === activeChallenge.id}
                    className={`pub-fit-tab-btn${ch.id === activeChallenge.id ? ' is-active' : ''}`}
                    onClick={() => setChallengeId(ch.id)}
                  >
                    <span className="num">
                      跨第 {ch.chapters.join('·')} 章
                      {best !== undefined ? ` · 最高 ${best} 分` : ''}
                    </span>
                    <strong>{ch.title.split('·')[1]?.trim() ?? ch.title}</strong>
                  </button>
                );
              })}
            </div>

            <div className="pub-fit-grid">
              <div className="pub-fit-chart-col">
                <div className="pub-practice-stage-head">
                  <span className="num">跨章综合设计参数调优台</span>
                  <div className="pub-grad-ch-jumps">
                    {activeChallenge.chapters.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        className="ibtn sm ghost"
                        onClick={() => onSelectChapter(cid)}
                      >
                        第 {cid} 章
                      </button>
                    ))}
                  </div>
                </div>

                <h3 className="pub-practice-title">{activeChallenge.title}</h3>
                <p className="pub-fit-brief">{activeChallenge.missionBrief}</p>

                <div className="pub-fit-sliders">
                  {activeChallenge.params.map((ps) => {
                    const val = activeChParams[ps.key] ?? ps.initialValue;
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
                            handleUpdateChallengeParam(ps.key, parseFloat(e.target.value))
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

                <div className="pub-fit-export-row">
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={handleRecordHighScore}
                  >
                    {savedScoreToast ? <Check size={13} /> : <Award size={13} />}
                    {savedScoreToast ? '已记录当前最高分' : '提交记录得分'}
                  </button>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={handleExportReviewMd}
                  >
                    {reviewExported ? <Check size={13} /> : <Download size={13} />}
                    {reviewExported ? '已导出评审报告 (.md)' : '导出 Capstone 评审报告 (.md)'}
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={handleApplyReferenceDesign}
                  >
                    <Sparkles size={13} />
                    载入 S 级参考解
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={handleResetChallenge}
                  >
                    <RotateCcw size={13} />
                    重置初始参数
                  </button>
                </div>
              </div>

              <div className="pub-fit-ctrl-col" data-testid="grad-rubric-scorecard">
                <div
                  className={`pub-grad-score-head is-grade-${rubric.grade.toLowerCase()}`}
                  role="status"
                >
                  <div>
                    <span className="pub-grad-score-kicker">40 / 30 / 30 多维工程量规实时评分</span>
                    <div className="pub-grad-score-num num">
                      <b>{rubric.totalScore}</b>
                      <span>/ 100</span>
                    </div>
                  </div>
                  <strong className="pub-grad-grade-badge">{rubric.gradeLabel}</strong>
                </div>

                <div className="pub-grad-rubric-bars">
                  <div className="pub-grad-bar-row">
                    <div>
                      <span>性能指标达成</span>
                      <span className="num">{rubric.performanceScore} / 40</span>
                    </div>
                    <div className="pub-grad-bar-track">
                      <div style={{ width: `${(rubric.performanceScore / 40) * 100}%` }} />
                    </div>
                  </div>
                  <div className="pub-grad-bar-row">
                    <div>
                      <span>物理约束可行性</span>
                      <span className="num">{rubric.feasibilityScore} / 30</span>
                    </div>
                    <div className="pub-grad-bar-track">
                      <div style={{ width: `${(rubric.feasibilityScore / 30) * 100}%` }} />
                    </div>
                  </div>
                  <div className="pub-grad-bar-row">
                    <div>
                      <span>工程裕量与成本合理性</span>
                      <span className="num">{rubric.marginCostScore} / 30</span>
                    </div>
                    <div className="pub-grad-bar-track">
                      <div style={{ width: `${(rubric.marginCostScore / 30) * 100}%` }} />
                    </div>
                  </div>
                </div>

                <div className="pub-grad-kpi-grid">
                  {rubric.kpis.map((k) => (
                    <div key={k.label} className="pub-poe-compare-cell">
                      <span>{k.label}</span>
                      <strong className="num">{k.value}</strong>
                    </div>
                  ))}
                </div>

                <ul className="pub-grad-check-list">
                  {rubric.constraints.map((c) => (
                    <li key={c.label} className={c.passed ? 'is-ok' : 'is-err'}>
                      <span className="pub-grad-check-name">
                        {c.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                        {c.label}
                      </span>
                      <span className="num">
                        {c.actualText}（要求 {c.targetText}）
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pub-grad-suggest">
                  <span>工程评审建议</span>
                  <ul>
                    {rubric.suggestions.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </MathProse>
    </section>
  );
}
