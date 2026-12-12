import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import {
  getChapterMeta,
  type ActiveChapter,
  type BookReaderState,
} from '../data/bookCatalog.ts';
import {
  CROSS_CHAPTER_TASK_PATHS,
  filterTaskPaths,
  getTaskPathMetrics,
  type TaskAudienceFilter,
} from '../data/taskPathsData.ts';
import {
  PEDAGOGY_TIER_METAS,
  classifySectionPedagogyTier,
  type LearningDepthMode,
} from '../utils/learningDepth.ts';
import { Formula } from '../components/Formula.tsx';

interface TaskPathExplorerProps {
  depthMode: LearningDepthMode;
  readerState: BookReaderState;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

const AUDIENCE_LABELS: Record<TaskAudienceFilter, string> = {
  all: '全部工程与研究任务',
  undergrad: '本科核心实战',
  grad: '研究生深研专题',
};

export function TaskPathExplorer({
  depthMode,
  readerState,
  onSelectChapter,
}: TaskPathExplorerProps) {
  const [audienceFilter, setAudienceFilter] = useState<TaskAudienceFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(CROSS_CHAPTER_TASK_PATHS[0].id);

  const visiblePaths = useMemo(
    () => filterTaskPaths(audienceFilter),
    [audienceFilter],
  );

  const activePath = useMemo(
    () => visiblePaths.find((p) => p.id === selectedId) ?? visiblePaths[0] ?? CROSS_CHAPTER_TASK_PATHS[0],
    [visiblePaths, selectedId],
  );

  const metrics = useMemo(
    () => getTaskPathMetrics(activePath, readerState),
    [activePath, readerState],
  );

  const audienceHint =
    depthMode === 'grad'
      ? '当前处于研究生深研层：建议重点沿“28 GHz 毫米波相控阵”或“AI 物理反演与 ISAC”路径贯通模型边界与前沿方法。'
      : '当前处于本科工程层：建议先走“Ka 星地测控链路”“2000 km 短波天波”或“山地微波中继”路径建立端到端工程直觉。';

  return (
    <section
      id="paths"
      className="pub-section pub-ruled-section"
      aria-label="任务驱动跨章学习路径"
      data-testid="task-path-explorer"
    >
      <div className="pub-toc-header">
        <div>
          <span className="pub-sec-kicker">TASK PATHWAYS · 问题驱动的跨章学习路线</span>
          <h2>带着一个真实工程或科研问题，串联全书跨章主干</h2>
          <p className="pub-appendix-note" style={{ marginTop: 6 }}>
            {audienceHint}
          </p>
        </div>

        <div className="pub-seg" role="tablist" aria-label="按培养层次筛选跨章任务">
          {(['all', 'undergrad', 'grad'] as const).map((aud) => (
            <button
              key={aud}
              type="button"
              role="tab"
              aria-selected={audienceFilter === aud}
              className={audienceFilter === aud ? 'on' : ''}
              onClick={() => {
                setAudienceFilter(aud);
                const nextList = filterTaskPaths(aud);
                if (nextList.length > 0 && !nextList.some((p) => p.id === selectedId)) {
                  setSelectedId(nextList[0].id);
                }
              }}
            >
              {AUDIENCE_LABELS[aud]}
            </button>
          ))}
        </div>
      </div>

      <div className="pub-task-layout">
        {/* Left column: task selector list */}
        <div className="pub-task-list" role="tablist" aria-label="选择跨章工程或科研任务">
          {visiblePaths.map((path, idx) => {
            const m = getTaskPathMetrics(path, readerState);
            const pMeta = PEDAGOGY_TIER_METAS[path.primaryTier];
            const isSelected = path.id === activePath.id;
            return (
              <button
                key={path.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`pub-task-tab${isSelected ? ' on' : ''}`}
                onClick={() => setSelectedId(path.id)}
              >
                <div className="pub-task-tab-top">
                  <span className="num">0{idx + 1}</span>
                  <span className="pub-task-domain">{path.domainTag}</span>
                  <span className={`pub-ptier-text is-${path.primaryTier}`}>
                    {pMeta.glyph} {pMeta.shortLabel}
                  </span>
                </div>
                <strong className="pub-task-tab-title">{path.shortTitle}</strong>
                <div className="pub-task-tab-meta num">
                  跨越第 {m.uniqueChapters.join(' / ')} 章 · {path.steps.length} 步 · 约 {m.totalMinutes} 分钟
                </div>
              </button>
            );
          })}
        </div>

        {/* Right column: active task step-by-step roadmap */}
        <div className="pub-task-detail" role="tabpanel" aria-label={activePath.title}>
          <div className="pub-task-detail-head">
            <div className="pub-task-detail-kicker">
              <Compass size={14} />
              <span>{activePath.domainTag}</span>
              <span aria-hidden="true">·</span>
              <span className={`pub-ptier-text is-${activePath.primaryTier}`}>
                {PEDAGOGY_TIER_METAS[activePath.primaryTier].glyph}{' '}
                {PEDAGOGY_TIER_METAS[activePath.primaryTier].label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="num">
                已涉及 {metrics.visitedStepCount} / {activePath.steps.length} 步 · 预计 {metrics.totalMinutes} 分钟
              </span>
            </div>
            <h3>{activePath.title}</h3>
            <p className="pub-task-problem">{activePath.problemStatement}</p>
            <p className="pub-task-deliverable">
              <strong>预期产出：</strong>
              {activePath.deliverableSummary}
            </p>
          </div>

          <ol className="pub-task-steps">
            {activePath.steps.map((step, i) => {
              const chMeta = getChapterMeta(step.chapter);
              const secTier = classifySectionPedagogyTier(step.chapter, step.section);
              const secTierMeta = PEDAGOGY_TIER_METAS[secTier];
              const isChCompleted = readerState.completedChapters.includes(step.chapter);
              const isChVisited = readerState.visitedChapters.includes(step.chapter);

              return (
                <li key={step.id} className="pub-task-step">
                  <div className="pub-task-step-rail" aria-hidden="true">
                    <span className={`pub-task-step-num num${isChCompleted ? ' is-done' : ''}`}>
                      {isChCompleted ? <CheckCircle2 size={14} /> : i + 1}
                    </span>
                    {i < activePath.steps.length - 1 && <span className="pub-task-step-line" />}
                  </div>

                  <div className="pub-task-step-body">
                    <div className="pub-task-step-meta">
                      <span className="num">
                        第 {chMeta.id} 章 {chMeta.shortTitle} · §{step.section}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`pub-ptier-text is-${secTier}`}>
                        {secTierMeta.glyph} {secTierMeta.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="num">约 {step.estimatedMin} 分钟</span>
                      {isChVisited && !isChCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="c-beam">已翻阅本章</span>
                        </>
                      )}
                    </div>

                    <div className="pub-task-step-title-row">
                      <h4>{step.roleTitle}</h4>
                      <button
                        type="button"
                        className="ibtn sm"
                        onClick={() => onSelectChapter(step.chapter, step.section)}
                      >
                        直达 §{step.section}
                        <ArrowRight size={13} />
                      </button>
                    </div>

                    <p className="pub-task-step-why">{step.whyNeeded}</p>

                    <div className="pub-task-step-foot">
                      <div className="pub-task-step-formula">
                        <Formula tex={step.keyFormulaTex} display />
                      </div>
                      <span className="pub-task-step-prereq">{step.prerequisiteNote}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
