import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import {
  CHAPTER_METHODOLOGIES,
  CORE_METHODOLOGIES,
  EE_SOURCE_COURSES,
} from '../data/methodologyTransferData.ts';
import {
  getChaptersByMethodId,
  getChaptersBySourceCourse,
  getCrossCourseCount,
  loadTransferCompleted,
  type MethodId,
  type SourceCourseId,
} from '../utils/methodologyTransfer.ts';
import { Formula } from '../components/Formula.tsx';
import { RichText } from '../components/RichText.tsx';
import { ensureUnifiedReviewStyles } from '../components/UnifiedKnowledgeGraph.tsx';
import { MethodologyInteractiveStage } from './MethodologyInteractiveStage.tsx';

interface BookMethodologyAtlasProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

export function BookMethodologyAtlas({
  onSelectChapter,
}: BookMethodologyAtlasProps) {
  const [viewMode, setViewMode] = useState<'method' | 'course'>('method');
  const [activeMethodId, setActiveMethodId] = useState<MethodId>('T1');
  const [activeCourseId, setActiveCourseId] =
    useState<SourceCourseId>('signals-dsp');

  useEffect(() => {
    ensureUnifiedReviewStyles(typeof document !== 'undefined' ? document : null);
  }, []);

  const stats = useMemo(() => getCrossCourseCount(CHAPTER_METHODOLOGIES), []);
  const transferDoneCount = useMemo(() => loadTransferCompleted().size, []);

  const activeMethod = useMemo(
    () =>
      CORE_METHODOLOGIES.find((m) => m.id === activeMethodId) ??
      CORE_METHODOLOGIES[0],
    [activeMethodId]
  );

  const methodChapters = useMemo(
    () => getChaptersByMethodId(CHAPTER_METHODOLOGIES, activeMethod.id),
    [activeMethod.id]
  );

  const activeCourse = useMemo(
    () =>
      EE_SOURCE_COURSES.find((c) => c.id === activeCourseId) ??
      EE_SOURCE_COURSES[0],
    [activeCourseId]
  );

  const courseChapters = useMemo(
    () => getChaptersBySourceCourse(CHAPTER_METHODOLOGIES, activeCourse.id),
    [activeCourse.id]
  );

  const courseNameMap = useMemo(
    () => Object.fromEntries(EE_SOURCE_COURSES.map((c) => [c.id, c.name])),
    []
  );

  return (
    <section
      id="methodology"
      className="pub-section pub-ruled-section"
      aria-label="全书跨课程方法论与知识迁移总谱"
      data-book-methodology-atlas
      style={{ scrollMarginTop: 76 }}
    >
      <div className="pub-toc-header">
        <div style={{ flex: '1 1 520px', minWidth: 0, maxWidth: 740 }}>
          <span className="pub-sec-kicker">
            METHODOLOGY ATLAS · 电子信息跨课程方法论总谱（T1–T8）
          </span>
          <h2>打通电子信息核心课程的八大可迁移方法论</h2>
          <p className="pub-appendix-note" style={{ marginTop: 6 }}>
            在 AI 时代，公式推导与数值计算可交由工具加速，真正决定工程师上限的是跨学科识别“共同数学与物理骨架”的能力。全书将{' '}
            <span className="num">{stats.coveredCourses}</span> 门电子信息核心先修课与本教材{' '}
            <span className="num">{stats.totalChapters}</span> 章的{' '}
            <span className="num">{stats.totalMappings}</span> 组核心案例打通，形成可反复迁移的八大方法论。
          </p>
        </div>

        <div
          className="bma-controls"
          style={{ marginBottom: 0, marginLeft: 'auto', flexShrink: 0 }}
        >
          <span className="ukg-meta">
            迁移思辨进度 {transferDoneCount} / 12 章
          </span>
          <div
            className="pub-seg"
            role="tablist"
            aria-label="切换方法论总谱浏览维度"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'method'}
              className={viewMode === 'method' ? 'on' : ''}
              onClick={() => setViewMode('method')}
            >
              按八大方法论（T1–T8）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'course'}
              className={viewMode === 'course' ? 'on' : ''}
              onClick={() => setViewMode('course')}
            >
              按电子信息课程反查
            </button>
          </div>
        </div>
      </div>

      <div className="bma-shell">
        {viewMode === 'method' ? (
          <>
            <div
              className="bma-tabs"
              role="tablist"
              aria-label="选择八大通用方法论"
            >
              {CORE_METHODOLOGIES.map((m) => {
                const count = getChaptersByMethodId(
                  CHAPTER_METHODOLOGIES,
                  m.id
                ).length;
                const isOn = m.id === activeMethod.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    data-testid={`bma-tab-${m.id}`}
                    aria-selected={isOn}
                    className={`bma-method-btn ${isOn ? 'is-active' : ''}`}
                    onClick={() => setActiveMethodId(m.id)}
                  >
                    <span className="bma-method-id">{m.id}</span>
                    <span className="bma-method-label">{m.shortName}</span>
                    <span className="bma-method-count">
                      贯穿 {count} 章 · {m.sourceCourses.length} 门关联课
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bma-detail">
              <div className="bma-detail-grid">
                <div className="bma-detail-left">
                  <p className="umb-iso-kicker">
                    核心方法论 · {activeMethod.id}
                  </p>
                  <h3 className="bma-detail-title">{activeMethod.name}</h3>
                  <p className="bma-meta-q">
                    <RichText text={activeMethod.metaQuestion} />
                  </p>
                  <div className="umb-iso-formula">
                    <Formula tex={activeMethod.mathSkeletonTex} />
                  </div>
                  <p className="bma-copy">
                    <RichText text={activeMethod.essence} />
                  </p>

                  <div className="bma-kv-list">
                    <div>
                      <strong>电子信息跨课源头：</strong>
                      {activeMethod.sourceCourses
                        .map((id) => courseNameMap[id])
                        .join(' · ')}
                    </div>
                    <div>
                      <strong>AI 时代的高阶价值：</strong>
                      {activeMethod.aiEraValue}
                    </div>
                    <div>
                      <strong>可外迁的前沿领域：</strong>
                      {activeMethod.frontierDomains.join(' · ')}
                    </div>
                  </div>
                </div>

                <div>
                  <p className="umb-iso-kicker" style={{ marginBottom: 10 }}>
                    在本教材中落地与演进（共 {methodChapters.length} 章，点击直达正文）
                  </p>
                  <div className="bma-chapter-grid">
                    {methodChapters.map((spec) => {
                      const primaryCase =
                        spec.mappings.find(
                          (m) => m.methodId === activeMethod.id
                        ) ?? spec.mappings[0];
                      return (
                        <button
                          key={spec.chapter}
                          type="button"
                          className="bma-ch-card"
                          onClick={() =>
                            onSelectChapter(spec.chapter, primaryCase.chapterSection)
                          }
                        >
                          <div className="bma-ch-top">
                            <span className="num">
                              第 {spec.chapter} 章 · §{primaryCase.chapterSection}
                            </span>
                            <ArrowRight size={13} />
                          </div>
                          <div className="bma-ch-title">{spec.chapterTitle}</div>
                          <div className="bma-ch-case">
                            <RichText
                              text={`${primaryCase.courseName} → ${primaryCase.chapterCaseTitle}`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <MethodologyInteractiveStage methodId={activeMethod.id} />
            </div>
          </>
        ) : (
          <>
            <div
              className="bma-course-list"
              role="tablist"
              aria-label="选择电子信息先修课程"
            >
              {EE_SOURCE_COURSES.map((c) => {
                const isOn = c.id === activeCourse.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={isOn}
                    className={`bma-course-btn ${isOn ? 'is-active' : ''}`}
                    onClick={() => setActiveCourseId(c.id)}
                  >
                    {c.shortName}
                  </button>
                );
              })}
            </div>

            <div className="bma-detail">
              <div className="bma-detail-grid">
                <div className="bma-detail-left">
                  <p className="umb-iso-kicker">先修 / 关联课程</p>
                  <h3 className="bma-detail-title">{activeCourse.name}</h3>
                  <p className="bma-copy">
                    <strong>源课程核心工具：</strong>
                    {activeCourse.coreObjects}
                  </p>
                  <p className="bma-copy">
                    右侧列出该课程的思想如何逐章迁移进《天线与电波传播》的真实案例。点击任意章节卡片进入正文，并在章末“跨课程方法论与知识迁移”面板查看完整同构推导与类比断裂边界。
                  </p>
                </div>

                <div>
                  <p className="umb-iso-kicker" style={{ marginBottom: 10 }}>
                    迁入本教材的章节与案例（共 {courseChapters.length} 章）
                  </p>
                  <div className="bma-chapter-grid">
                    {courseChapters.map((spec) => {
                      const matching =
                        spec.mappings.find(
                          (m) => m.courseId === activeCourse.id
                        ) ?? spec.mappings[0];
                      return (
                        <button
                          key={spec.chapter}
                          type="button"
                          className="bma-ch-card"
                          onClick={() =>
                            onSelectChapter(spec.chapter, matching.chapterSection)
                          }
                        >
                          <div className="bma-ch-top">
                            <span className="num">
                              第 {spec.chapter} 章 · §{matching.chapterSection} ·{' '}
                              {matching.methodId}
                            </span>
                            <ArrowRight size={13} />
                          </div>
                          <div className="bma-ch-title">{spec.chapterTitle}</div>
                          <div className="bma-ch-case">
                            <RichText
                              text={`${matching.sourceConcept} ↔ ${matching.chapterCaseTitle}`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="t2-atlas-ai-strip">
        <div>
          <strong>AI 时代方法论实证实验 · 第 8 章 §8.4b</strong>
          <span>
            亲手对比“物理引导阵流形反演”与“无约束黑箱多项式拟合”在窄角噪声外推下的性能分化与功率守恒校验。
          </span>
        </div>
        <button
          type="button"
          className="ibtn sm pri"
          onClick={() => onSelectChapter(8, '8.4b')}
        >
          进入第 8 章实验台
          <ArrowRight size={13} />
        </button>
      </div>
    </section>
  );
}
