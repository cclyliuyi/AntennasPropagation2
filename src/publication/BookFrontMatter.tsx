import { Suspense, lazy, useMemo, useState } from 'react';
import { prefetchChapter } from '../utils/chapterPrefetch.ts';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Moon,
  Presentation,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  BOOK_IMPRINT,
  BOOK_VOLUMES,
  GB_TYPOGRAPHY_RULES,
  PHYSICAL_CONSTANTS,
  SEMANTIC_COLOR_LEGEND,
  THREE_BOOK_HIGHWAYS,
  getChapterMeta,
  readChapterActivity,
  searchBookIndex,
  type ActiveChapter,
  type BookReaderState,
  type BookVolumeId,
} from '../data/bookCatalog.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import { BookCoverPlate } from './BookCoverPlate.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import {
  STUDY_TRACK_METAS,
  STUDY_TRACK_ORDER,
  type StudyTrackId,
} from '../data/studyTrackData.ts';
import {
  formatSectionTierGlyph,
  getChapterTrackHours,
  getSectionTier,
  getTrackSummaryStats,
} from '../utils/studyTrack.ts';
import {
  LEARNING_DEPTH_METAS,
  PEDAGOGY_TIER_METAS,
  classifySectionPedagogyTier,
  getBookPedagogyTotals,
  isSectionEmphasizedForDepth,
  type LearningDepthMode,
} from '../utils/learningDepth.ts';
import { usePublication } from './PublicationContext.tsx';

const BookMethodologyAtlas = lazy(() =>
  import('./BookMethodologyAtlas.tsx').then((m) => ({ default: m.BookMethodologyAtlas })),
);
const BookAntennaAtlas = lazy(() =>
  import('./BookAntennaAtlas.tsx').then((m) => ({ default: m.BookAntennaAtlas })),
);
const AcademicAppendices = lazy(() =>
  import('./AcademicAppendices.tsx').then((m) => ({ default: m.AcademicAppendices })),
);
const TeacherGuideSection = lazy(() =>
  import('./TeacherGuideSection.tsx').then((m) => ({ default: m.TeacherGuideSection })),
);
const LearningDiagnosticsPanel = lazy(() =>
  import('./LearningDiagnosticsPanel.tsx').then((m) => ({ default: m.LearningDiagnosticsPanel })),
);
const InversionAssessmentPanel = lazy(() =>
  import('../components/InversionAssessmentPanel.tsx').then((m) => ({
    default: m.InversionAssessmentPanel,
  })),
);
const TaskPathExplorer = lazy(() =>
  import('./TaskPathExplorer.tsx').then((m) => ({ default: m.TaskPathExplorer })),
);
const BenchmarksAndMisconceptionsPanel = lazy(() =>
  import('./BenchmarksAndMisconceptionsPanel.tsx').then((m) => ({
    default: m.BenchmarksAndMisconceptionsPanel,
  })),
);
const CognitivePracticeWorkbench = lazy(() =>
  import('./CognitivePracticeWorkbench.tsx').then((m) => ({
    default: m.CognitivePracticeWorkbench,
  })),
);
const GraduateInnovationHub = lazy(() =>
  import('./GraduateInnovationHub.tsx').then((m) => ({ default: m.GraduateInnovationHub })),
);

function SectionChunkFallback({ id, label }: { id?: string; label: string }) {
  return (
    <section
      id={id}
      className="pub-section pub-ruled-section"
      style={{
        padding: '32px 16px',
        textAlign: 'center',
        fontFamily: 'var(--f-mono)',
        fontSize: 12,
        color: 'var(--c-ink3)',
      }}
    >
      正在载入{label}…
    </section>
  );
}

interface BookFrontMatterProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  presenterMode: boolean;
  onTogglePresenterMode: () => void;
  readerState: BookReaderState;
  studyTrack: StudyTrackId;
  onChangeStudyTrack: (track: StudyTrackId) => void;
  depthMode: LearningDepthMode;
  onChangeDepthMode: (mode: LearningDepthMode) => void;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
  onToggleBookmark: (ch: ActiveChapter) => void;
  onResetReaderState: () => void;
  onArchiveImported: (next: {
    readerState: BookReaderState;
    studyTrack: StudyTrackId;
    depthMode?: LearningDepthMode;
  }) => void;
  onOpenSearch: () => void;
}

const INDEX_CAT_LABELS: Record<'all' | 'concept' | 'formula' | 'sandbox', string> = {
  all: '全部条目',
  concept: '核心概念',
  formula: '关键公式',
  sandbox: '仿真实验',
};

export function BookFrontMatter({
  theme,
  onToggleTheme,
  presenterMode,
  onTogglePresenterMode,
  readerState,
  studyTrack,
  onChangeStudyTrack,
  depthMode,
  onChangeDepthMode,
  onSelectChapter,
  onToggleBookmark,
  onResetReaderState,
  onArchiveImported,
  onOpenSearch,
}: BookFrontMatterProps) {
  const [volumeFilter, setVolumeFilter] = useState<'all' | BookVolumeId>('all');
  const [expandedChapter, setExpandedChapter] = useState<ActiveChapter | null>(null);
  const [tocConfigOpen, setTocConfigOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<'paths' | 'benchmarks' | 'practice' | 'graduate' | 'inversion'>('paths');
  const [indexQuery, setIndexQuery] = useState('');
  const [indexCategory, setIndexCategory] = useState<'all' | 'concept' | 'formula' | 'sandbox'>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const activeTrackMeta = STUDY_TRACK_METAS[studyTrack];
  const trackSummary = useMemo(() => getTrackSummaryStats(studyTrack), [studyTrack]);
  const activeDepthMeta = LEARNING_DEPTH_METAS[depthMode];
  const pedagogyTotals = useMemo(() => getBookPedagogyTotals(), []);

  const chapterStats = useMemo(() => {
    const map = new Map<ActiveChapter, ReturnType<typeof readChapterActivity>>();
    for (const ch of BOOK_CHAPTERS) {
      map.set(ch.id, readChapterActivity(ch.id, readerState));
    }
    return map;
  }, [readerState]);

  const hasReadBefore = readerState.visitedChapters.length > 0;
  const resumeChapterMeta = getChapterMeta(readerState.lastChapter);

  const indexResults = useMemo(
    () => searchBookIndex(indexQuery, indexCategory),
    [indexQuery, indexCategory],
  );

  const visibleIndexResults = indexQuery.trim()
    ? indexResults
    : indexResults.slice(0, 12);

  const antennaChapters = BOOK_CHAPTERS.filter((c) => c.volume === 'antenna');
  const propChapters = BOOK_CHAPTERS.filter((c) => c.volume === 'propagation');

  const visitedCount = Array.from(chapterStats.values()).filter((s) => s.visited).length;
  const completedCount = readerState.completedChapters.length;
  const totalMcDone = Array.from(chapterStats.values()).reduce(
    (acc, s) => acc + s.mcDoneCount,
    0,
  );
  const totalGatesDone = Array.from(chapterStats.values()).reduce(
    (acc, s) => acc + s.gatesDoneCount,
    0,
  );

  const antennaVisited = antennaChapters.filter(
    (c) => chapterStats.get(c.id)?.visited,
  ).length;
  const propVisited = propChapters.filter(
    (c) => chapterStats.get(c.id)?.visited,
  ).length;

  const { onNavigateBookSection } = usePublication();

  const scrollToSection = (id: string) => {
    onNavigateBookSection(id);
  };

  return (
    <div className="pub-shell">
      {/* 3-Zone Editorial Publication Top Bar */}
      <header className="pub-topbar">
        <div className="pub-topbar-inner">
          <a
            href="#cover"
            className="pub-brand"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('cover');
            }}
          >
            <BookOpen size={16} />
            <span className="pub-brand-title">{BOOK_IMPRINT.title}</span>
          </a>

          <nav className="pub-nav" aria-label="全书出版物导航">
            <a
              href="#preface"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('preface');
              }}
            >
              前言
            </a>
            <a
              href="#toc"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('toc');
              }}
            >
              全书目录
            </a>
            <a
              href="#studio"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('studio');
              }}
            >
              导学与演练
            </a>
            <a
              href="#appendix"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('appendix');
              }}
            >
              书后附录
            </a>
          </nav>

          <div className="pub-topbar-actions">
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={onOpenSearch}
              title="全书快速检索（Ctrl+K）"
              aria-label="全书快速检索"
            >
              <Search size={14} />
              <span>检索</span>
            </button>
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={onToggleTheme}
              title={theme === 'dark' ? '切换浅色纸面主题' : '切换深色阅读主题'}
              aria-label="切换浅色或深色阅读主题"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              type="button"
              className="ibtn pri"
              onPointerEnter={() => prefetchChapter(hasReadBefore ? readerState.lastChapter : 1)}
              onFocus={() => prefetchChapter(hasReadBefore ? readerState.lastChapter : 1)}
              onClick={() => onSelectChapter(hasReadBefore ? readerState.lastChapter : 1)}
            >
              {hasReadBefore
                ? `继续第 ${resumeChapterMeta.id} 章`
                : '开始阅读'}
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      <MathProse>
      <main className="pub-main">
        {/* 1. Editorial Book Cover & Title Spread */}
        <section id="cover" className="pub-section pub-cover-section">
          <div className="pub-cover-grid">
            <div className="pub-cover-copy">
              <p className="pub-kicker">
                {BOOK_IMPRINT.series} · {BOOK_IMPRINT.edition}
              </p>
              <h1 className="pub-book-title">{BOOK_IMPRINT.title}</h1>
              <p className="pub-book-english">{BOOK_IMPRINT.englishTitle}</p>
              <p className="pub-book-subtitle">{BOOK_IMPRINT.subtitle}</p>

              <p className="pub-cover-meta">
                全两篇 <span className="num">12</span> 章正文 ·{' '}
                <span className="num">{BOOK_IMPRINT.totalSandboxes}</span> 个交互仿真实验 ·{' '}
                <span className="num">{BOOK_IMPRINT.totalDerivations}</span> 组分步公式推导 ·{' '}
                <span className="num">{BOOK_IMPRINT.totalGoldenChecks}+</span> 项数值基准实时校验
              </p>

              <div className="pub-cover-ctas">
                <button
                  type="button"
                  className="pub-cta-primary"
                  onPointerEnter={() => prefetchChapter(hasReadBefore ? readerState.lastChapter : 1)}
                  onFocus={() => prefetchChapter(hasReadBefore ? readerState.lastChapter : 1)}
                  onClick={() => onSelectChapter(hasReadBefore ? readerState.lastChapter : 1)}
                >
                  {hasReadBefore
                    ? `继续上次阅读：第 ${resumeChapterMeta.id} 章 ${resumeChapterMeta.title}`
                    : '从第 1 章开始阅读：导论与电磁辐射'}
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="pub-cta-secondary"
                  onClick={() => scrollToSection('toc')}
                >
                  浏览十二章总目录
                </button>
              </div>

              <div className="pub-volume-strip">
                <div className="pub-volume-strip-item">
                  <span className="pub-volume-roman">上篇 · 第 1—8 章</span>
                  <strong>天线篇</strong>
                  <p>辐射原理、参数度量、线天线、相控阵列、口径与微带、现代 MIMO 与测量</p>
                </div>
                <div className="pub-volume-strip-item">
                  <span className="pub-volume-roman">下篇 · 第 9—12 章</span>
                  <strong>电波传播篇</strong>
                  <p>自由空间与近地反射绕射、对流层雨衰、电离层天波与复杂移动无线信道</p>
                </div>
              </div>
            </div>

            <BookCoverPlate />
          </div>
        </section>

        {/* 2. Preface, Publication Cataloging Info & Three Book Highways */}
        <section id="preface" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">FRONT MATTER · 出版前言与编目说明</span>
            <h2>写给读者：一本能直接动手验证公式的数字教材</h2>
          </div>

          <div className="pub-preface-grid">
            <div className="pub-preface-prose">
              <p className="pub-dropcap">
                传统的《天线与电波传播》课程常存在理论与现象脱节的问题：一端是密集的矢量微积分与复变函数推导，另一端则是仅在暗室测试和链路计算中才能观察到的真实电磁现象。本数字教材将全书十二章整合为一套可实时计算的交互式教学系统——每一条曲线、每一幅场图与每一项读数均由双精度物理计算引擎实时求解，而非静态示意图。
              </p>
              <p>
                阅读本书时，建议遵循“观察现象—定性预测—公式推导—误差分析”的学习顺序。上篇八章沿着“单个加速电荷 → 基本振子 → 参数度量体系 → 线天线 → 相控阵干涉 → 连续口径傅里叶变换 → 微带贴片天线 → MIMO 与工程测量”递进展开；下篇四章将电磁波置于真实地球环境中，依次分析近地地形、对流层降雨、高空电离层和城市多径信道，最终在第 12 章汇总为端到端无线系统综合设计实验。
              </p>

              <div className="pub-guide-list">
                <div>
                  <strong>交互仿真实验（S0–S10）</strong>
                  <span>调节参数滑块或直接拖动图面游标，方向图、极化椭圆与射线轨迹按双精度物理方程同步重算。</span>
                </div>
                <div>
                  <strong>分步公式推导（D1–D10）</strong>
                  <span>公式中的几何、相位、幅度与辐射功率等物理量采用全书统一色彩标识，并明确标注各步近似的适用条件与误差范围。</span>
                </div>
                <div>
                  <strong>随堂自测与综合设计实验</strong>
                  <span>各节配备概念自测与工程设计练习，学习进度自动保存于本地浏览器，并汇总至文末学习档案。</span>
                </div>
              </div>
            </div>

            <aside className="pub-imprint-box" aria-label="图书在版编目信息">
              <h3>数字出版编目（CIP 风格说明）</h3>
              <dl className="pub-dl">
                <div>
                  <dt>书名</dt>
                  <dd>《天线与电波传播》（交互式数字教材）</dd>
                </div>
                <div>
                  <dt>卷册结构</dt>
                  <dd>全两篇 · 共 {BOOK_IMPRINT.totalChapters} 章 · {BOOK_IMPRINT.totalSections} 小节</dd>
                </div>
                <div>
                  <dt>时谐约定</dt>
                  <dd>
                    <Formula tex="\mathrm{e}^{+\mathrm{j}\omega t},\ \mathrm{e}^{-\mathrm{j}kr}/r" />（全书 12 章统一）
                  </dd>
                </div>
                <div>
                  <dt>排版规范</dt>
                  <dd>GB/T 3101 &amp; GB/T 3102.11 量符号正斜体</dd>
                </div>
                <div>
                  <dt>常数基准</dt>
                  <dd>CODATA 精确值（<Formula tex="\eta_0 = 376.7303\ \Omega" />）</dd>
                </div>
                <div>
                  <dt>参考学时</dt>
                  <dd>
                    {trackSummary.totalHours > 0 ? (
                      <>
                        当前选定 <span className="num">{trackSummary.totalHours}</span> 学时（{activeTrackMeta.label}）· 适配 48 / 64 学时
                      </>
                    ) : (
                      <>当前选定：{activeTrackMeta.label}（{activeTrackMeta.targetHours} · 适配 48 / 64 学时）</>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>快捷键</dt>
                  <dd>任意章节按 <kbd className="num">Ctrl+K</kbd> 唤起全书检索</dd>
                </div>
              </dl>
            </aside>
          </div>

          {/* Three Cross-Chapter Book Highways */}
          <div className="pub-highways">
            <div className="pub-subhead">
              <h3>贯穿全书十二章的三条核心知识主线</h3>
              <span>同一套数学与物理方法在不同章节反复衔接呼应，点击章号可直接进入对应章节</span>
            </div>
            <div className="pub-highway-grid">
              {THREE_BOOK_HIGHWAYS.map((hw) => (
                <article key={hw.id} className="pub-highway-item">
                  <div
                    className="pub-highway-bar"
                    style={{ background: `var(${hw.accentVar})` }}
                  />
                  <h4>{hw.title}</h4>
                  <p>{hw.summary}</p>
                  <div className="pub-highway-chs">
                    {hw.chapters.map((chId) => (
                      <button
                        key={chId}
                        type="button"
                        className="pub-highway-ch-link"
                        onClick={() => onSelectChapter(chId)}
                      >
                        第 {chId} 章
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 2.5 Whole-Book Cross-Course Methodology Atlas (T1-T8) */}
        <Suspense fallback={<SectionChunkFallback id="methodology" label="跨课程方法论总谱" />}>
          <BookMethodologyAtlas onSelectChapter={onSelectChapter} />
        </Suspense>

        {/* 3. Master 2-Volume, 12-Chapter Table of Contents */}
        <section id="toc" className="pub-section pub-ruled-section">
          <div className="pub-toc-header">
            <div>
              <span className="pub-sec-kicker">CONTENTS · 两篇十二章总目录</span>
              <h2>全书目录</h2>
            </div>
            <div className="pub-toc-controls">
              <div className="pub-seg" role="tablist" aria-label="按篇幅筛选目录">
                <button
                  type="button"
                  role="tab"
                  aria-selected={volumeFilter === 'all'}
                  className={volumeFilter === 'all' ? 'on' : ''}
                  onClick={() => setVolumeFilter('all')}
                >
                  全书 12 章
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={volumeFilter === 'antenna'}
                  className={volumeFilter === 'antenna' ? 'on' : ''}
                  onClick={() => setVolumeFilter('antenna')}
                >
                  上篇 · 天线篇
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={volumeFilter === 'propagation'}
                  className={volumeFilter === 'propagation' ? 'on' : ''}
                  onClick={() => setVolumeFilter('propagation')}
                >
                  下篇 · 传播篇
                </button>
              </div>
            </div>
          </div>

          {/* Quiet single-line study profile strip; expands detailed track/depth controls on demand */}
          <div className="pub-toc-config-bar" data-testid="depth-mode-bar">
            <div className="pub-toc-config-summary">
              <span>
                当前模式：<strong>{activeDepthMeta.label}</strong>
              </span>
              <span className="pub-track-sep" aria-hidden="true">·</span>
              <span>
                学时方案：<strong>{activeTrackMeta.shortLabel}</strong>
                {trackSummary.totalHours > 0 ? `（${trackSummary.totalHours} 学时）` : ''}
              </span>
              {presenterMode && (
                <>
                  <span className="pub-track-sep" aria-hidden="true">·</span>
                  <span className="c-beam">大屏演示模式已开启</span>
                </>
              )}
            </div>
            <button
              type="button"
              className={`ibtn sm ghost pub-toc-config-btn${tocConfigOpen ? ' on' : ''}`}
              onClick={() => setTocConfigOpen((v) => !v)}
              aria-expanded={tocConfigOpen}
            >
              <SlidersHorizontal size={13} />
              <span>{tocConfigOpen ? '收起教学配置' : '教学与学时配置'}</span>
              {tocConfigOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          {tocConfigOpen && (
            <div className="pub-toc-config-drawer" role="region" aria-label="培养层次、学时方案与课堂演示配置">
              <div className="pub-toc-config-row">
                <div className="pub-toc-config-info">
                  <strong>培养层次：{activeDepthMeta.label}</strong>
                  <p>{activeDepthMeta.description}（本科必学 {pedagogyTotals.ugCore} · 研深延伸 {pedagogyTotals.gradExt} · 前沿选读 {pedagogyTotals.frontier}）</p>
                </div>
                <div className="pub-seg" role="tablist" aria-label="切换阅读深度层次">
                  {(['undergrad', 'grad'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={depthMode === m}
                      className={depthMode === m ? 'on' : ''}
                      onClick={() => onChangeDepthMode(m)}
                    >
                      {LEARNING_DEPTH_METAS[m].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pub-toc-config-row">
                <div className="pub-toc-config-info">
                  <strong>{activeTrackMeta.label}</strong>
                  <p>
                    {activeTrackMeta.guidanceNote}（必学 {trackSummary.requiredSections} 节 · 推荐 {trackSummary.recommendedSections} 节 · 选学 {trackSummary.optionalSections} 节）
                  </p>
                </div>
                <div className="pub-seg" role="tablist" aria-label="选择分层学习路径">
                  {STUDY_TRACK_ORDER.map((trackId) => (
                    <button
                      key={trackId}
                      type="button"
                      role="tab"
                      aria-selected={studyTrack === trackId}
                      className={studyTrack === trackId ? 'on' : ''}
                      onClick={() => onChangeStudyTrack(trackId)}
                    >
                      {STUDY_TRACK_METAS[trackId].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pub-toc-config-row">
                <div className="pub-toc-config-info">
                  <strong>课堂投影演示模式</strong>
                  <p>放大字号与公式显示比例，适配教室多媒体大屏授课（快捷键 Alt+P）。</p>
                </div>
                <button
                  type="button"
                  className={`ibtn sm ${presenterMode ? 'pri' : 'ghost'}`}
                  onClick={onTogglePresenterMode}
                  aria-pressed={presenterMode}
                >
                  <Presentation size={13} />
                  <span>{presenterMode ? '退出演示模式' : '开启大屏演示'}</span>
                </button>
              </div>
            </div>
          )}

          {BOOK_VOLUMES.filter(
            (v) => volumeFilter === 'all' || volumeFilter === v.id,
          ).map((vol) => {
            const chapters = BOOK_CHAPTERS.filter((c) => c.volume === vol.id);
            return (
              <div key={vol.id} className="pub-vol-block">
                <div className="pub-vol-head">
                  <div className="pub-vol-title-row">
                    <span className="pub-vol-roman">{vol.roman}</span>
                    <h3>{vol.title}</h3>
                    <span className="pub-vol-range">{vol.rangeLabel}</span>
                  </div>
                  <p className="pub-vol-desc">{vol.description}</p>
                </div>

                <ol className="pub-toc-list">
                  {chapters.map((ch) => {
                    const st = chapterStats.get(ch.id);
                    const isExpanded = expandedChapter === ch.id;
                    const isLast =
                      hasReadBefore && readerState.lastChapter === ch.id;
                    const statusParts: string[] = [];
                    if (st?.completed) statusParts.push('已读完');
                    else if (isLast) statusParts.push('上次阅读');
                    else if (st?.visited) statusParts.push('已翻阅');
                    else statusParts.push('未开始');
                    if (st && st.mcDoneCount > 0) {
                      statusParts.push(`自测 ${st.mcDoneCount} 题`);
                    }
                    if (st && st.gatesDoneCount > 0) {
                      statusParts.push(`达标 ${st.gatesDoneCount} 项`);
                    }

                    return (
                      <li
                        key={ch.id}
                        className={`pub-toc-item ${isLast ? 'is-last' : ''}`}
                      >
                        <div className="pub-toc-row">
                          <div className="pub-toc-num num">{ch.numStr}</div>

                          <div className="pub-toc-body">
                            <div className="pub-toc-title-line">
                              <button
                                type="button"
                                className="pub-toc-title-btn"
                                onPointerEnter={() => prefetchChapter(ch.id)}
                                onFocus={() => prefetchChapter(ch.id)}
                                onClick={() => onSelectChapter(ch.id)}
                              >
                                <span className="pub-toc-ch-name">
                                  第 {ch.id} 章 · {ch.title}
                                </span>
                                <span className="pub-toc-ch-sub">
                                  {ch.subtitle}
                                </span>
                              </button>
                            </div>

                            <p className="pub-toc-polaris">{ch.polarisQuestion}</p>

                            <div className="pub-toc-meta">
                              <span className="pub-toc-hours num">
                                {(() => {
                                  const hrs = getChapterTrackHours(ch.id, studyTrack);
                                  return hrs > 0 ? `建议 ${hrs} 学时` : '工程专题速查';
                                })()}
                              </span>
                              <span className="pub-toc-meta-sep">·</span>
                              <span>
                                {ch.sectionCount} 节 · {ch.sandboxCount} 仿真 ·{' '}
                                {ch.derivationCount} 推导 · 约 {ch.readMinutes} 分钟
                              </span>
                              <span className="pub-toc-meta-sep">·</span>
                              <span
                                className={
                                  st?.completed
                                    ? 'c-ok'
                                    : isLast
                                      ? 'c-beam'
                                      : ''
                                }
                              >
                                {statusParts.join(' · ')}
                              </span>
                            </div>
                          </div>

                          <div className="pub-toc-actions">
                            <button
                              type="button"
                              className="ibtn sm ghost"
                              onClick={() => onToggleBookmark(ch.id)}
                              aria-label={
                                st?.bookmarked
                                  ? `取消收藏第 ${ch.id} 章`
                                  : `收藏第 ${ch.id} 章`
                              }
                              title={st?.bookmarked ? '已收藏' : '收藏本章'}
                            >
                              <Bookmark
                                size={14}
                                fill={st?.bookmarked ? 'currentColor' : 'none'}
                              />
                            </button>
                            <button
                              type="button"
                              className="ibtn sm ghost"
                              onClick={() =>
                                setExpandedChapter(isExpanded ? null : ch.id)
                              }
                              aria-expanded={isExpanded}
                            >
                              小节
                              {isExpanded ? (
                                <ChevronUp size={13} />
                              ) : (
                                <ChevronDown size={13} />
                              )}
                            </button>
                            <button
                              type="button"
                              className="ibtn sm"
                              onPointerEnter={() => prefetchChapter(ch.id)}
                              onFocus={() => prefetchChapter(ch.id)}
                              onClick={() => onSelectChapter(ch.id)}
                            >
                              阅读本章
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pub-toc-outline">
                            <div className="pub-toc-outline-head">
                              <span>本章小节目录（共 {ch.sections.length} 节）</span>
                              <span>叙事形态：{ch.narrativeType}</span>
                            </div>
                            <ul className="pub-toc-sec-grid">
                              {ch.sections.map((sec) => {
                                const tier = getSectionTier(ch.id, sec.num, studyTrack);
                                const tierInfo = formatSectionTierGlyph(tier);
                                const pTier = classifySectionPedagogyTier(ch.id, sec.num);
                                const pMeta = PEDAGOGY_TIER_METAS[pTier];
                                const isEmph = isSectionEmphasizedForDepth(pTier, depthMode);
                                return (
                                  <li key={sec.num}>
                                    <button
                                      type="button"
                                      className={`pub-toc-sec-link is-tier-${tier}${isEmph ? ' is-depth-focus' : ''}`}
                                      onClick={() => onSelectChapter(ch.id, sec.num)}
                                      title={`${sec.num} ${sec.title}（${pMeta.label} · ${activeTrackMeta.shortLabel}：${tierInfo.label}）`}
                                    >
                                      <span
                                        className={`pub-sec-tier-glyph is-${tier}`}
                                        aria-label={tierInfo.label}
                                      >
                                        {tierInfo.glyph}
                                      </span>
                                      <span className="num">{sec.num}</span>
                                      <span className="pub-toc-sec-title">{sec.title}</span>
                                      <span className={`pub-ptier-text is-${pTier}`}>
                                        {pMeta.glyph} {pMeta.shortLabel}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </section>

        {/* 3.5 Whole-Book Hardware Specimen & Scenario Atlas (12 Families · 24 Plates) */}
        <Suspense fallback={<SectionChunkFallback id="antenna-atlas" label="全书天线与传播图谱" />}>
          <BookAntennaAtlas onSelectChapter={onSelectChapter} />
        </Suspense>

        {/* 4. Focused Tabbed Study & Practice Studio (Eliminates 10-screen stacked panel overwhelm) */}
        <section id="studio" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">STUDY & PRACTICE STUDIO · 跨章导学与综合演练工坊</span>
            <h2>按需切换学习工具，一次专注一件事</h2>
          </div>

          <div className="pub-studio-tabs" role="tablist" aria-label="选择综合演练与导学模块">
            {(
              [
                { id: 'paths', label: '跨章导学路径' },
                { id: 'benchmarks', label: '数值基准与误区' },
                { id: 'practice', label: '认知迁移演练' },
                { id: 'graduate', label: '研究生创新工坊' },
                { id: 'inversion', label: '约束反演考核' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={studioTab === tab.id}
                className={`pub-studio-tab${studioTab === tab.id ? ' on' : ''}`}
                onClick={() => setStudioTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="pub-studio-stage">
            {studioTab === 'paths' && (
              <Suspense fallback={<SectionChunkFallback label="任务驱动导学路线" />}>
                <TaskPathExplorer
                  depthMode={depthMode}
                  readerState={readerState}
                  onSelectChapter={onSelectChapter}
                />
              </Suspense>
            )}
            {studioTab === 'benchmarks' && (
              <Suspense fallback={<SectionChunkFallback label="全书数值基准与误区图谱" />}>
                <BenchmarksAndMisconceptionsPanel onSelectChapter={onSelectChapter} />
              </Suspense>
            )}
            {studioTab === 'practice' && (
              <Suspense fallback={<SectionChunkFallback label="认知迁移演练工坊" />}>
                <CognitivePracticeWorkbench onSelectChapter={onSelectChapter} />
              </Suspense>
            )}
            {studioTab === 'graduate' && (
              <Suspense fallback={<SectionChunkFallback label="研究生前沿创新实验室" />}>
                <GraduateInnovationHub onSelectChapter={onSelectChapter} />
              </Suspense>
            )}
            {studioTab === 'inversion' && (
              <Suspense fallback={<SectionChunkFallback label="防 AI 代写反演考核系统" />}>
                <InversionAssessmentPanel onSelectChapter={onSelectChapter} />
              </Suspense>
            )}
          </div>
        </section>

        {/* 4.5 Full-Book Concept, Formula & Sandbox Index */}
        <section id="index" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">INDEX · 全书核心概念、公式与仿真总索引</span>
            <h2>按术语、公式或仿真实验直达全书任意章节</h2>
          </div>

          <div className="pub-index-controls">
            <div className="pub-index-search-wrap">
              <Search size={15} className="pub-search-icon" />
              <input
                type="text"
                value={indexQuery}
                onChange={(e) => setIndexQuery(e.target.value)}
                placeholder="输入关键词即时检索（如：半波振子、栅瓣、史密斯圆图、Ruze、雨衰、MUF、瑞利衰落）…"
                className="pub-index-input"
                aria-label="检索全书术语和公式"
              />
            </div>

            <div className="pub-seg" role="tablist" aria-label="按类型筛选索引">
              {(['all', 'concept', 'formula', 'sandbox'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={indexCategory === cat}
                  className={indexCategory === cat ? 'on' : ''}
                  onClick={() => setIndexCategory(cat)}
                >
                  {INDEX_CAT_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="pub-index-grid">
            {visibleIndexResults.map((item) => {
              const ch = getChapterMeta(item.chapter);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="pub-index-card"
                  onClick={() => onSelectChapter(item.chapter, item.section)}
                >
                  <div className="pub-index-card-meta">
                    <span>
                      第 {ch.id} 章 {ch.title} · §{item.section} ·{' '}
                      {INDEX_CAT_LABELS[item.category]}
                    </span>
                    <ArrowRight size={13} />
                  </div>
                  <div className="pub-index-card-title">{item.title}</div>
                  {item.formulaTex && (
                    <div className="pub-index-card-formula">
                      <Formula tex={item.formulaTex} />
                    </div>
                  )}
                  <p className="pub-index-card-desc">{item.summary}</p>
                </button>
              );
            })}
          </div>

          {!indexQuery.trim() && indexResults.length > visibleIndexResults.length && (
            <div className="pub-index-more">
              <span>
                当前展示前 {visibleIndexResults.length} 条精选条目（全书索引共{' '}
                {indexResults.length} 条）
              </span>
              <button type="button" className="ibtn sm" onClick={onOpenSearch}>
                打开全书检索面板查看全部
              </button>
            </div>
          )}
        </section>

        {/* 5. Appendix: CODATA Constants, Semantic Colors, GB Standards & Academic Appendices D-F */}
        <section id="appendix" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">APPENDIX A–F · 书后附录、参考文献、术语表与教师授课指南</span>
            <h2>物理常数、规范标准、参考文献、术语总表与教师指南</h2>
          </div>

          <div className="pub-appendix-grid">
            <div className="pub-appendix-block">
              <h3>附录 A · 全书采用的 CODATA 物理常数</h3>
              <p className="pub-appendix-note">
                全书 12 章的物理计算统一采用以下精确常数，不用 <Formula tex="120\pi" /> 近似代替{' '}
                <Formula tex="\eta_0" />，因此半波振子辐射电阻标准基准值为{' '}
                <span className="num" style={{ whiteSpace: 'nowrap' }}>73.08{'\u00A0'}Ω</span>（而非传统近似的{' '}
                <span className="num" style={{ whiteSpace: 'nowrap' }}>73.13{'\u00A0'}Ω</span>）。
              </p>
              <div className="pub-table-wrap">
                <table className="pub-table">
                  <thead>
                    <tr>
                      <th>符号</th>
                      <th>物理量</th>
                      <th>基准数值</th>
                      <th>单位</th>
                      <th>工程说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PHYSICAL_CONSTANTS.map((row) => (
                      <tr key={row.name}>
                        <td>
                          <Formula tex={row.symbolTex} />
                        </td>
                        <td>{row.name}</td>
                        <td className="num">
                          <Formula tex={row.value} />
                        </td>
                        <td className="num">{row.unit}</td>
                        <td className="pub-table-note">
                          {row.noteFormulaTex ? (
                            <>
                              {row.notePrefix}
                              <Formula tex={row.noteFormulaTex} />
                              {row.noteSuffix}
                            </>
                          ) : (
                            row.note
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pub-appendix-block">
              <h3>附录 B · 全书公式与画布的统一语义色彩约定</h3>
              <p className="pub-appendix-note">
                外壳界面保持克制的纸墨中性色；每一种物理量在公式、滑块与坐标画布中保持固定语义色，并配套线型与标签实现无障碍识别。
              </p>
              <ul className="pub-token-list">
                {SEMANTIC_COLOR_LEGEND.map((tk) => (
                  <li key={tk.cssVar} className="pub-token-row">
                    <span
                      className="pub-token-swatch"
                      style={{ background: `var(${tk.cssVar})` }}
                      aria-hidden="true"
                    />
                    <div className="pub-token-info">
                      <div className="pub-token-head">
                        <strong>{tk.label}</strong>
                        <span className="num">
                          {tk.symbolsTex ? (
                            <Formula tex={tk.symbolsTex} />
                          ) : (
                            tk.symbols
                          )}
                        </span>
                      </div>
                      <p>
                        {tk.meaning} · 非色彩编码：{tk.nonColorCue}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pub-appendix-block pub-appendix-gb">
            <h3>附录 C · 国家标准量符号正斜体与排版规范（GB/T 3101 &amp; GB/T 3102.11）</h3>
            <p className="pub-appendix-note">
              全书 12 章所有行内与居中公式均按中国国家标准《有关量、单位和符号的一般原则》与《物理科学和技术中使用的数学符号》自动校核正体、斜体与黑斜体：
            </p>
            <div className="pub-table-wrap">
              <table className="pub-table">
                <thead>
                  <tr>
                    <th>字形规范</th>
                    <th>适用范围</th>
                    <th>全书标准写法示例</th>
                    <th>出版校对要点</th>
                  </tr>
                </thead>
                <tbody>
                  {GB_TYPOGRAPHY_RULES.map((rule) => (
                    <tr key={rule.styleName}>
                      <td>
                        <strong>{rule.styleName}</strong>
                      </td>
                      <td>{rule.standardScope}</td>
                      <td>
                        <Formula tex={rule.exampleTex} />
                      </td>
                      <td className="pub-table-note">{rule.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Suspense fallback={<SectionChunkFallback label="书后学术附录与教师指南" />}>
            <AcademicAppendices onSelectChapter={onSelectChapter} />

            <TeacherGuideSection
              studyTrack={studyTrack}
              onSelectChapter={onSelectChapter}
              presenterMode={presenterMode}
              onTogglePresenterMode={onTogglePresenterMode}
            />
          </Suspense>
        </section>

        {/* 6. Study Archive & Reading Progress */}
        <section id="archive" className="pub-section pub-ruled-section">
          <div className="pub-toc-header">
            <div>
              <span className="pub-sec-kicker">STUDY ARCHIVE · 全书个人学习档案</span>
              <h2>阅读进度与章节收藏</h2>
            </div>
            <div className="pub-archive-tools">
              <PWAInstallButton />
              <button
                type="button"
                className="ibtn sm"
                onClick={() => window.print()}
              >
                <Printer size={13} />
                打印总目录与档案
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={13} />
                  重置阅读记录
                </button>
              ) : (
                <div className="pub-confirm-inline">
                  <span>确认清空本地阅读与收藏记录？</span>
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={() => {
                      onResetReaderState();
                      setConfirmReset(false);
                    }}
                  >
                    确认清空
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() => setConfirmReset(false)}
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pub-archive-summary">
            <div className="pub-archive-stat">
              <span className="pub-stat-label">已翻阅章节</span>
              <strong className="num">
                {visitedCount} / 12
              </strong>
              <span className="pub-stat-sub">
                上篇 {antennaVisited}/8 · 下篇 {propVisited}/4
              </span>
            </div>
            <div className="pub-archive-stat">
              <span className="pub-stat-label">已标记读完</span>
              <strong className="num">
                {completedCount} / 12
              </strong>
              <span className="pub-stat-sub">
                完成率 {Math.round((completedCount / 12) * 100)}%
              </span>
            </div>
            <div className="pub-archive-stat">
              <span className="pub-stat-label">累计随堂自测</span>
              <strong className="num">{totalMcDone}</strong>
              <span className="pub-stat-sub">
                已完成预测 / 练习 {totalGatesDone} 项
              </span>
            </div>
            <div className="pub-archive-stat">
              <span className="pub-stat-label">已收藏章节</span>
              <strong className="num">{readerState.bookmarks.length}</strong>
              <span className="pub-stat-sub">
                {readerState.bookmarks.length > 0
                  ? readerState.bookmarks.map((b) => `第${b}章`).join('、')
                  : '在目录或章尾可收藏重点章节'}
              </span>
            </div>
          </div>

          <div className="pub-archive-matrix" aria-label="12 章学习进度总览矩阵">
            {BOOK_CHAPTERS.map((ch) => {
              const st = chapterStats.get(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  className={`pub-matrix-cell ${
                    st?.completed
                      ? 'done'
                      : st?.visited
                        ? 'seen'
                        : ''
                  }`}
                  onClick={() => onSelectChapter(ch.id)}
                >
                  <div className="pub-matrix-top">
                    <span className="num">{ch.numStr}</span>
                    {st?.completed && <Check size={12} className="c-ok" />}
                    {!st?.completed && st?.bookmarked && (
                      <Bookmark size={11} fill="currentColor" />
                    )}
                  </div>
                  <span className="pub-matrix-name">{ch.title}</span>
                </button>
              );
            })}
          </div>

          <Suspense fallback={<SectionChunkFallback label="学习能力诊断雷达与档案同步" />}>
            <LearningDiagnosticsPanel
              readerState={readerState}
              studyTrack={studyTrack}
              onSelectChapter={onSelectChapter}
              onArchiveImported={onArchiveImported}
            />
          </Suspense>
        </section>
      </main>
      </MathProse>

      {/* Formal Digital Textbook Publication Colophon */}
      <footer className="pub-colophon">
        <div className="pub-colophon-inner">
          <div className="pub-colophon-main">
            <strong>《{BOOK_IMPRINT.title}》 · 交互式数字教材完整出版物</strong>
            <p>
              上篇 天线篇（第 1—8 章）· 下篇 电波传播篇（第 9—12 章）·
              全书共 12 章，所有曲线与数值均由客户端双精度计算引擎实时生成。
            </p>
          </div>
          <div className="pub-colophon-meta">
            <span>
              时谐因子 <Formula tex="\mathrm{e}^{+\mathrm{j}\omega t}" /> · {BOOK_IMPRINT.conventions}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
