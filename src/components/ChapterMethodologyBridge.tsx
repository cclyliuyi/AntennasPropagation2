import { useEffect, useMemo, useState } from 'react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import {
  CHAPTER_METHODOLOGIES,
  CORE_METHODOLOGIES,
} from '../data/methodologyTransferData.ts';
import {
  loadTransferCompleted,
  saveTransferCompleted,
} from '../utils/methodologyTransfer.ts';
import { sectionToAnchorId } from '../utils/knowledgeGraphLayout.ts';
import { Formula } from './Formula.tsx';
import { RichText } from './RichText.tsx';
import { ensureUnifiedReviewStyles } from './UnifiedKnowledgeGraph.tsx';
import { ChapterInquiry } from './inquiry/Workshop.tsx';

export interface ChapterMethodologyBridgeProps {
  chapter: ActiveChapter;
  onNavigateSection?: (section: string, sectionId?: string) => void;
  onSelectChapter?: (ch: ActiveChapter) => void;
}

type StudioTab = 'isomorphism' | 'protocol' | 'selfcheck';

const PROTOCOL_STEPS = [
  { key: 'sourcePrototype', num: '01', title: '源课程原型', isBreak: false },
  { key: 'migrationIntoChapter', num: '02', title: '迁入本章案例', isBreak: false },
  { key: 'breakPoint', num: '03', title: '类比断裂边界', isBreak: true },
  { key: 'frontierTransfer', num: '04', title: '前沿与 AI 领域外迁', isBreak: false },
] as const;

export function ChapterMethodologyBridge({
  chapter,
  onNavigateSection,
  onSelectChapter,
}: ChapterMethodologyBridgeProps) {
  const spec = CHAPTER_METHODOLOGIES[chapter];

  const [activeTab, setActiveTab] = useState<StudioTab>('isomorphism');
  const [selectedMappingIdx, setSelectedMappingIdx] = useState<number>(0);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [showAllSteps, setShowAllSteps] = useState<boolean>(false);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [completedSet, setCompletedSet] = useState<Set<number>>(() =>
    loadTransferCompleted()
  );

  useEffect(() => {
    ensureUnifiedReviewStyles(typeof document !== 'undefined' ? document : null);
  }, []);

  useEffect(() => {
    setActiveTab('isomorphism');
    setSelectedMappingIdx(0);
    setStepIdx(0);
    setShowAllSteps(false);
    setPickedOption(null);
  }, [chapter]);

  const chapterMethods = useMemo(
    () =>
      CORE_METHODOLOGIES.filter((m) => spec.methodIds.includes(m.id)).slice(
        0,
        chapter === 5 ? 4 : 3
      ),
    [spec.methodIds, chapter]
  );

  const activeMapping =
    spec.mappings[selectedMappingIdx] ?? spec.mappings[0];
  const activeStep = PROTOCOL_STEPS[stepIdx] ?? PROTOCOL_STEPS[0];
  const isChapterTransferDone = completedSet.has(chapter);

  const handleJumpSection = (sec: string) => {
    if (onNavigateSection) {
      onNavigateSection(sec);
      return;
    }
    const anchor = sectionToAnchorId(sec);
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleChooseOption = (idx: number) => {
    setPickedOption(idx);
    if (idx === spec.selfCheck.correctIndex) {
      setCompletedSet((prev) => {
        if (prev.has(chapter)) return prev;
        const next = new Set(prev);
        next.add(chapter);
        saveTransferCompleted(next);
        return next;
      });
    }
  };

  return (
    <div data-methodology-bridge={`ch${String(chapter).padStart(2, '0')}`}>
      <ChapterInquiry chapter={chapter} key={chapter}/>
      <details className="th-legacy">
        <summary>跨课程对照与迁移思辨 · {spec.methodIds.join(' / ')}{isChapterTransferDone?'　✓ 已答题':''}</summary>
    <section
      className="umb-shell"
      aria-label={`第 ${chapter} 章跨课程方法论与知识迁移`}
    >
      <div className="umb-head">
        <div>
          <p className="umb-eyebrow">
            第 {chapter} 章 · 跨课程方法论与知识迁移 · {spec.methodIds.join(' · ')}
            {isChapterTransferDone ? ' · 已完成思辨' : ''}
          </p>
          <h3 className="umb-title">
            <RichText text={spec.guidingQuestion} />
          </h3>
          <p className="umb-thesis">
            <RichText text={spec.thesis} />
          </p>
        </div>

        <div
          className="umb-mode-seg"
          role="tablist"
          aria-label="切换跨课程方法论视图"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'isomorphism'}
            className={`umb-seg-btn ${activeTab === 'isomorphism' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('isomorphism')}
          >
            跨课程同构对照
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'protocol'}
            className={`umb-seg-btn ${activeTab === 'protocol' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('protocol')}
          >
            迁移四步与边界
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'selfcheck'}
            className={`umb-seg-btn ${activeTab === 'selfcheck' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('selfcheck')}
          >
            跨学科迁移思辨{isChapterTransferDone ? ' ✓' : ''}
          </button>
        </div>
      </div>

      {/* Compact Core Methodologies Strip for this Chapter */}
      <div className="umb-method-strip">
        {chapterMethods.map((m) => (
          <div key={m.id} className="umb-method-card">
            <div className="umb-method-head">
              <span className="umb-method-name">{m.name}</span>
            </div>
            <p className="umb-method-q">
              <RichText text={m.metaQuestion} />
            </p>
          </div>
        ))}
      </div>

      {/* Tab 1: Cross-Course Isomorphism Matrix */}
      {activeTab === 'isomorphism' && (
        <div>
          <div className="umb-subtabs">
            <span className="umb-subtab-label">
              选择电子信息先修/关联课程，对照其如何迁移为本章核心案例：
            </span>
            <div className="umb-mode-seg" role="tablist" aria-label="选择关联课程">
              {spec.mappings.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedMappingIdx === i}
                  className={`umb-seg-btn ${selectedMappingIdx === i ? 'is-active' : ''}`}
                  onClick={() => setSelectedMappingIdx(i)}
                >
                  {m.courseName}
                </button>
              ))}
            </div>
          </div>

          <div className="umb-iso-grid">
            <div className="umb-iso-col">
              <p className="umb-iso-kicker">
                源课程原型 · {activeMapping.courseName}
              </p>
              <h4 className="umb-iso-heading">
                <RichText text={activeMapping.sourceConcept} />
              </h4>
              <div className="umb-iso-formula">
                <Formula tex={activeMapping.sourceFormula} />
              </div>
              <p className="umb-iso-copy">
                先修课程已建立的成熟概念与方程，是迁入电磁与无线领域的直接出发点。
              </p>
            </div>

            <div className="umb-iso-col is-bridge">
              <p className="umb-iso-kicker">
                共同数学与物理骨架 · {activeMapping.methodId}
              </p>
              <h4 className="umb-iso-heading">抽离学科外衣后的不变量</h4>
              <p className="umb-iso-copy">
                <RichText text={activeMapping.sharedSkeleton} />
              </p>
            </div>

            <div className="umb-iso-col">
              <p className="umb-iso-kicker">
                迁入第 {chapter} 章案例 · §{activeMapping.chapterSection}
              </p>
              <h4 className="umb-iso-heading">
                <RichText text={activeMapping.chapterCaseTitle} />
              </h4>
              <p className="umb-iso-copy">
                <RichText text={activeMapping.chapterCaseDetail} />
              </p>
              <div className="umb-iso-foot">
                <button
                  type="button"
                  className="ukg-jump-btn"
                  onClick={() => handleJumpSection(activeMapping.chapterSection)}
                >
                  回看正文 §{activeMapping.chapterSection} →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: 4-Step Transfer Protocol & Breakpoint */}
      {activeTab === 'protocol' && (
        <div>
          <div className="umb-subtabs">
            <span className="umb-subtab-label">
              典型案例：{spec.protocol.caseName}
            </span>
            <button
              type="button"
              className="urc-util-btn"
              onClick={() => setShowAllSteps((v) => !v)}
            >
              {showAllSteps ? '切回分步演进视图' : '展开四步全景对照'}
            </button>
          </div>

          {!showAllSteps ? (
            <>
              <div className="umb-steps-bar" role="tablist" aria-label="迁移四步法">
                {PROTOCOL_STEPS.map((st, i) => (
                  <button
                    key={st.key}
                    type="button"
                    role="tab"
                    aria-selected={stepIdx === i}
                    className={`umb-step-btn ${stepIdx === i ? 'is-active' : ''} ${st.isBreak ? 'is-break' : ''}`}
                    onClick={() => setStepIdx(i)}
                  >
                    <span className="umb-step-num">步骤 {st.num}</span>
                    <span className="umb-step-title">{st.title}</span>
                  </button>
                ))}
              </div>

              <div className="umb-step-stage">
                <div className="umb-step-stage-head">
                  <h4 className="umb-step-stage-title">
                    {activeStep.num}. {activeStep.title}
                  </h4>
                  <span className="umb-step-stage-case">
                    {activeStep.isBreak
                      ? '关键辨析：明确类比何时失效，比机械套用公式更重要'
                      : `案例：${spec.protocol.caseName}`}
                  </span>
                </div>
                <p className="umb-step-stage-text">
                  <RichText text={spec.protocol[activeStep.key]} />
                </p>

                <div className="umb-step-nav">
                  <button
                    type="button"
                    className="urc-util-btn"
                    disabled={stepIdx === 0}
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  >
                    ← 上一步
                  </button>
                  <span className="ukg-meta">
                    {stepIdx + 1} / {PROTOCOL_STEPS.length}
                  </span>
                  {stepIdx < PROTOCOL_STEPS.length - 1 ? (
                    <button
                      type="button"
                      className="ukg-jump-btn"
                      onClick={() =>
                        setStepIdx((i) => Math.min(PROTOCOL_STEPS.length - 1, i + 1))
                      }
                    >
                      下一步：{PROTOCOL_STEPS[stepIdx + 1].title} →
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ukg-jump-btn"
                      onClick={() => setActiveTab('selfcheck')}
                    >
                      进入跨学科迁移思辨 →
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="umb-overview-grid">
              {PROTOCOL_STEPS.map((st) => (
                <div key={st.key} className="umb-overview-item">
                  <h4>
                    {st.num}. {st.title}
                  </h4>
                  <p>
                    <RichText text={spec.protocol[st.key]} />
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Interactive Cross-Disciplinary Transfer Self-Check */}
      {activeTab === 'selfcheck' && (
        <div className="umb-quiz-box">
          <p className="umb-iso-kicker">{spec.selfCheck.scenarioTitle}</p>
          <p className="umb-quiz-prompt">
            <RichText text={spec.selfCheck.prompt} />
          </p>

          <div className="umb-quiz-options">
            {spec.selfCheck.options.map((opt, idx) => {
              const isPicked = pickedOption === idx;
              const isCorrect = idx === spec.selfCheck.correctIndex;
              const stateCls =
                pickedOption === null
                  ? ''
                  : isCorrect
                    ? 'is-correct'
                    : isPicked
                      ? 'is-wrong'
                      : '';
              return (
                <button
                  key={idx}
                  type="button"
                  className={`umb-quiz-opt ${stateCls}`}
                  aria-pressed={isPicked}
                  onClick={() => handleChooseOption(idx)}
                >
                  <span className="umb-quiz-letter">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>
                    <RichText text={opt} />
                  </span>
                </button>
              );
            })}
          </div>

          {pickedOption !== null && (
            <div className="umb-quiz-feedback" role="status">
              <strong>
                {pickedOption === spec.selfCheck.correctIndex
                  ? '✓ 迁移判断准确 — 已抓准跨学科核心骨架'
                  : '再比对一下物理边界 — 看看为什么应选 ' +
                    String.fromCharCode(65 + spec.selfCheck.correctIndex)}
              </strong>
              <RichText text={spec.selfCheck.explanation} />
            </div>
          )}
        </div>
      )}

      {/* Cross-Chapter Methodology Echo Bar */}
      <div className="umb-footer-bridge">
        <span>同一组方法论在全书其他章节的延续与呼应：</span>
        <div className="umb-ch-links">
          {spec.relatedChapters.map((relCh) => {
            const relSpec = CHAPTER_METHODOLOGIES[relCh];
            return (
              <button
                key={relCh}
                type="button"
                className="ukg-jump-btn"
                onClick={() => onSelectChapter?.(relCh)}
              >
                第 {relCh} 章 {relSpec.chapterTitle} →
              </button>
            );
          })}
        </div>
      </div>
    </section>
      </details>
    </div>
  );
}
