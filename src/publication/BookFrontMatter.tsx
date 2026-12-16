import {FieldAtlas} from '../components/field/FieldPlate.tsx';
import { Suspense, lazy, useMemo, useState } from 'react';
import { prefetchChapter } from '../utils/chapterPrefetch.ts';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Presentation,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  BOOK_IMPRINT,
  GB_TYPOGRAPHY_RULES,
  PHYSICAL_CONSTANTS,
  SEMANTIC_COLOR_LEGEND,
  THREE_BOOK_HIGHWAYS,
  readChapterActivity,
  type ActiveChapter,
  type BookReaderState,
  type BookVolumeId,
} from '../data/bookCatalog.ts';
import { notebook } from '../components/lesson/record.ts';
import { downloadTextFile } from '../utils/dataExport.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import { PolarizationPrelude } from './PolarizationPrelude.tsx';
import { BookOpening } from './BookOpening.tsx';
import { ChapterEtching } from './ChapterEtching.tsx';
import { questions } from './chapterQuestions.ts';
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

// Short, independent entry points. The chapter lists still carry the
// formal section titles so a student can also look up a known topic.
const entryQuestions: [ActiveChapter,string,string][][] = [
  [[1,'1.5','距离加倍，场幅就减半吗？'],[5,'5.3','关掉一副天线，信号反而更强？'],[8,'8.4','多一支探头，放在哪里？']],
  [[9,'9.3','看得见对方，路就通了吗？'],[10,'10.5','卫星有多高，信号就走多远？'],[11,'11.5','量两次距离，怎样抵消偏差？']],
  [[2,'2.5','场还在变，平均能流却为零？'],[3,'3.4','匹配好了，就辐射出去了吗？'],[4,'4.9','天线升高，哪个零点会动？']],
  [[12,'12.4','车速加倍，衰落时间怎样变化？'],[10,'10.4','可用度多一个 9，差多久？'],[12,'12.8','读数接近零，先改哪一项？']],
  [[6,'6.5','挡住 16%，就少收 16% 吗？'],[7,'7.4','只移馈点，能调到 50 Ω 吗？'],[8,'8.8','增益多了 0.2 dB，可信吗？']],
];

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

const readingQuestions: Record<string, [string, string]> = {
  'hw-fourier': [
    '怎样让远方的一小片地方听得更清楚？',
    '先画一根导线的电流，再把它换成一排天线、一个连续的辐射面。每次都试着让波束窄一点，看看哪些方向会跟着变暗。',
  ],
  'hw-phasor': [
    '多来一路波，信号就会更强吗？',
    '让两路波在同一点相遇，只改变一路走过的距离。再把这幅图带到山脊背后、楼群之间，找一找哪里可能出现新的零点。',
  ],
  'hw-budget': [
    '到了远方，还听得清最初的消息吗？',
    '从发射功率算起。给一条地面链路添一场雨，或给一条短波链路换个时刻。把接收功率与所需的最低功率相比较，看看还剩多少余量。',
  ],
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
  const [routeIndex,setRouteIndex] = useState(0);
  const routes=entryQuestions.filter(group=>volumeFilter==='all' || BOOK_CHAPTERS[group[0][0]-1].volume===volumeFilter);
  const [expandedChapter, setExpandedChapter] = useState<ActiveChapter | null>(null);
  const [tocConfigOpen, setTocConfigOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<'paths' | 'benchmarks' | 'practice' | 'graduate' | 'inversion'>('paths');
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
  const totalInquiriesDone = Array.from(chapterStats.values()).reduce(
    (acc, s) => acc + s.inquiriesDoneCount,
    0,
  );
  const totalInquiriesAll = Array.from(chapterStats.values()).reduce(
    (acc, s) => acc + s.inquiriesTotalCount,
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

  const handleExportInquiryNotes = () => {
    const md = notebook();
    downloadTextFile('AntennasPropagation-Notes.md', md, 'text/markdown;charset=utf-8');
  };

  return (
    <div className="pub-shell">
      <BookOpening
        theme={theme} onToggleTheme={onToggleTheme} onOpenSearch={onOpenSearch}
        navigate={scrollToSection} resume={hasReadBefore ? readerState.lastChapter : null}
        onSelectChapter={onSelectChapter}
      />
      <MathProse>
      <main className="pub-main">
        {/* Contents (Primary entry immediately beneath cover — Audit #9) */}
        <section id="toc" className="pub-section pub-ruled-section">
          <div className="contents-heading">
            <h2>全书目录 <em lang="en">Contents</em></h2>
            <div className="contents-filter" role="group" aria-label="按篇筛选目录">
              {(['all', 'antenna', 'propagation'] as const).map((v, i) => (
                <button key={v} type="button" aria-pressed={volumeFilter === v}
                  onClick={() => { setVolumeFilter(v); setRouteIndex(0); setExpandedChapter(null); }}>
                  {['全部', '上篇 · 天线', '下篇 · 电波传播'][i]}
                </button>
              ))}
            </div>
            <button type="button" className="contents-settings" data-testid="depth-mode-bar"
              title={`${activeDepthMeta.label} · ${activeTrackMeta.shortLabel}`}
              aria-expanded={tocConfigOpen} aria-label="教学与学时配置" onClick={() => setTocConfigOpen(!tocConfigOpen)}>
              <SlidersHorizontal size={16}/><span>{presenterMode ? '演示中' : '阅读设置'}</span>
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

          <nav className="contents-inquiries" aria-label="从一个问题开始试读">
            <span>从问题出发</span>
            {routes[routeIndex].map(([chapter,section,question]) => (
              <button type="button" key={section} onClick={() => onSelectChapter(chapter, section)}
                onPointerEnter={() => prefetchChapter(chapter)} onFocus={() => prefetchChapter(chapter)}>
                <b>{section}</b>{question}<ArrowUpRight size={15} aria-hidden="true"/>
              </button>
            ))}
            <button type="button" className="contents-more"
              aria-label={'换一组问题，当前第'+(routeIndex+1)+'组，共'+routes.length+'组'}
              onClick={()=>setRouteIndex(index=>(index+1)%routes.length)}>换一组</button>
          </nav>
          <ol className="contents-grid">
            {BOOK_CHAPTERS.filter(ch => volumeFilter === 'all' || ch.volume === volumeFilter).map(ch => {
              const st = chapterStats.get(ch.id);
              const isExpanded = expandedChapter === ch.id;
              const isLast = hasReadBefore && readerState.lastChapter === ch.id;
              const hours = getChapterTrackHours(ch.id, studyTrack);
              return (
                <li key={ch.id} className="contents-entry" data-long-title={ch.title.length >= 10}>
                  <button type="button" className="contents-open"
                    onPointerEnter={() => prefetchChapter(ch.id)}
                    onFocus={() => prefetchChapter(ch.id)}
                    onClick={() => onSelectChapter(ch.id)}>
                    <span className="contents-number">第 {ch.numStr} 章</span>
                    <ChapterEtching id={ch.id}/>
                    <strong>{ch.title}</strong>
                    <span className="contents-question">{questions[ch.id][0]}</span>
                  </button>
                  <div className="contents-actions">
                    <button type="button" onClick={() => setExpandedChapter(isExpanded ? null : ch.id)}
                      aria-expanded={isExpanded} aria-label={`第 ${ch.id} 章小节目录`}>
                      {ch.sections.length} 节 {isExpanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
                    </button>
                    <span>{ch.sandboxCount} 个实验</span>
                    <span className="contents-progress">{st?.completed ? '已读完' : isLast ? '上次阅读' : st?.visited ? '已翻阅' : ''}</span>
                    <button type="button" onClick={() => onToggleBookmark(ch.id)}
                      aria-pressed={st?.bookmarked} aria-label={`${st?.bookmarked ? '取消收藏' : '收藏'}第 ${ch.id} 章`}>
                      <Bookmark size={16} fill={st?.bookmarked ? 'currentColor' : 'none'}/>
                    </button>
                  </div>
                  {isExpanded && (
                    <div className="pub-toc-outline">
                      <p>{ch.polarisQuestion}</p>
                      <div className="pub-toc-outline-head">
                        <span>{hours > 0 ? `建议 ${hours} 学时` : '工程专题速查'} · {ch.derivationCount} 组推导 · 约 {ch.readMinutes} 分钟</span>
                        <span>自测 {st?.mcDoneCount ?? 0} 题 · 探究 {st?.inquiriesDoneCount ?? 0}/{st?.inquiriesTotalCount ?? 0} · 达标 {st?.gatesDoneCount ?? 0} 项</span>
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
        </section>

        <FieldAtlas />

        {/* Preface and reading conventions */}
        <section id="preface" className="pub-section pub-ruled-section" aria-labelledby="reader-title">
          <div className="reader-cover">
            <header className="reader-letter">
              <em className="folio-english" lang="en">To the Reader</em>
              <h2 className="folio-heading" id="reader-title">写给读者</h2>
              <h3>收音机静了，<span>电波还在吗？</span></h3>
              <p>亲爱的读者，想请你帮我查一查这两个零。</p>
              <p>
                用这台收音机听同一个电台。一次在空地上，一次在金属墙边。拉杆天线竖直时，两次的功率读数都是零。有人猜，电台停播了。你会怎样检验这个猜想？
              </p>
            </header>
            <PolarizationPrelude />
          </div>
          <div className="pub-preface-grid">
            <div className="pub-preface-prose">
              <h3>请把猜错的那一步也留下来</h3>
              <p>
                “把天线放平，两处就<em className="reader-circle">都</em>能收到信号了。”如果你刚才也这样想过，请和我一起圈出这个“都”字。空地上的读数支持了你的猜想。可同样一转，墙边为什么依然安静？
              </p>
              <p>
                你看得见天线，却看不见电场。假如从墙上反射回来的波，恰好抵消了这里的电场，那么走开几步，还会不会遇到另一个零？它离第一个零有多远？问到这里，写下方程就有了用处。它能让我们在挪动收音机之前，先在地上画一个记号。
              </p>
              <p>
                做这本数字教材时，我们想把“下一次量什么”留给你。你可以让时间停在一帧，把两个方向的读数并排放着，也可以选一个例题里从没出现过的角度。动手之前，先写下你预计会看到什么。结果不一样时，回到推导里，找找哪一步用到了你忽略的条件。
              </p>
              <p>
                也请记住，屏幕上的曲线和书里的方程来自同一个模型。真去墙边量一量，最低的读数也许离零还很远。请把那个数留下来，连同天线的方向、离墙的距离和周围的环境一起记下。那是现实给这本书出的题。
              </p>
              <p>
                上篇，我们从导线中的电流出发，看它怎样在远方激起电场。下篇，我们跟着电波翻过山脊，穿过雨幕，走进楼群。最后回到这台收音机旁，听听远方发来的那句话，还能辨出几个字。
              </p>
              <p className="reader-signoff">
                愿你合上书时，已经知道下一次该把探针放在哪里，也说得出为什么。
              </p>
            </div>
            <div className="reader-margin">
              <h3>下一次，你想试什么？</h3>
              <button type="button" onClick={() => onSelectChapter(1)}>
                <span>从第一章开始</span>
                一根导线，如何让远方听见这里？<ArrowRight size={16} />
              </button>
              <button type="button" onClick={() => onSelectChapter(1, '1.4')}>
                <span>回到墙边</span>
                电场为零的地方，磁场也为零吗？<ArrowRight size={16} />
              </button>
              <button type="button" onClick={() => scrollToSection('field-atlas')}>
                <span>翻开电磁图志</span>
                图里的一条线，究竟代表什么？<ArrowRight size={16} />
              </button>
              <button type="button" onClick={() => scrollToSection('methodology')}>
                <span>跨课程方法论</span>
                哪些方法能带到下一门课？<ArrowRight size={16} />
              </button>
              <details className="pub-imprint-box">
                <summary>阅读约定与参考学时</summary>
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
                    <dd>自由空间波阻抗（<Formula tex="\eta_0 \approx 376.73\ \Omega" />）</dd>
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
              </details>
            </div>
          </div>

          <details className="reader-paths">
            <summary>带着三个问题，串读全书十二章</summary>
            <div className="pub-highway-grid">
              {THREE_BOOK_HIGHWAYS.map(hw => (
                <article key={hw.id} className="pub-highway-item">
                  <h4>{readingQuestions[hw.id][0]}</h4>
                  <p>{readingQuestions[hw.id][1]}</p>
                  <div className="pub-highway-chs">
                    {hw.chapters.map((chId) => (
                      <button key={chId} type="button" className="pub-highway-ch-link"
                        onClick={() => onSelectChapter(chId)}>
                        第 {chId} 章
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </details>
        </section>

        {/* 2.5 Whole-Book Cross-Course Methodology Atlas (T1-T8) */}
        <Suspense fallback={<SectionChunkFallback id="methodology" label="跨课程方法论总谱" />}>
          <BookMethodologyAtlas onSelectChapter={onSelectChapter} />
        </Suspense>

        {/* 3.5 Whole-Book Hardware Specimen & Scenario Atlas (12 Families · 24 Plates) */}
        <Suspense fallback={<SectionChunkFallback id="antenna-atlas" label="全书天线与传播图谱" />}>
          <BookAntennaAtlas onSelectChapter={onSelectChapter} />
        </Suspense>

        {/* 4. Focused Tabbed Study & Practice Studio */}
        <section id="studio" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">跨章导学与综合演练工坊</span>
            <h2>导学与演练</h2>
          </div>

          <div className="pub-studio-tabs" role="tablist" aria-label="选择综合演练与导学模块">
            {(
              [
                { id: 'paths', label: '跨章导学路径' },
                { id: 'benchmarks', label: '数值基准与误区' },
                { id: 'practice', label: '认知迁移演练' },
                { id: 'graduate', label: '研究生创新工坊' },
                { id: 'inversion', label: '工程反演与过程评估' },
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
              <Suspense fallback={<SectionChunkFallback label="工程反演与过程评估实验台" />}>
                <InversionAssessmentPanel onSelectChapter={onSelectChapter} />
              </Suspense>
            )}
          </div>
        </section>

        {/* 4.5 Unified Global Search Launcher (Replaces redundant inline index wall — Audit #9, #32) */}
        <section id="index" className="pub-section pub-ruled-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px 20px',
              padding: '18px 22px',
              borderRadius: 8,
              border: '1px solid var(--c-binding, var(--c-rule))',
              background: 'color-mix(in srgb, var(--c-pine, #144d4f) 3.5%, var(--c-sheet, var(--c-paper)))',
            }}
          >
            <div>
              <div className="pub-sec-kicker" style={{ marginBottom: 4 }}>全书全文检索与 AI 出处问答</div>
              <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>快速定位全书 12 章概念、公式、小节与实验</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--c-caption, var(--c-ink2))' }}>
                支持自然语言提问（如“为什么半波振子是 73 Ω”“栅瓣怎么消除”“雨衰怎么算”），并支持向教材 AI 提问附带小节出处。
              </p>
            </div>
            <button
              type="button"
              className="ibtn pri"
              onClick={onOpenSearch}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}
            >
              <Search size={15} />
              <span>打开全书检索与问答</span>
              <kbd className="num" style={{ opacity: 0.85, fontSize: 11 }}>Ctrl+K</kbd>
            </button>
          </div>
        </section>

        {/* 5. Collapsible Appendix & Teacher Guide (Clean student reading flow — Audit #9) */}
        <section id="appendix" className="pub-section pub-ruled-section">
          <div className="pub-section-head">
            <span className="pub-sec-kicker">参考附录与授课支持</span>
            <h2>附录与教师指南</h2>
          </div>

          <details
            style={{
              border: '1px solid var(--c-binding, var(--c-rule))',
              borderRadius: 8,
              padding: '12px 16px',
              background: 'var(--c-sheet, var(--c-paper))',
            }}
          >
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 600,
                color: 'var(--c-pine, var(--c-ink))',
                fontSize: 14.5,
                listStyle: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span>展开附录 A–F（CODATA 常数 · 色彩约定 · GB 排版规范 · 参考文献与术语表 · 教师授课指南）</span>
              <span style={{ fontSize: 12, color: 'var(--c-copper)', fontWeight: 500 }}>点击展开 / 收起</span>
            </summary>
            <div style={{ marginTop: 18 }}>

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
            </div>
          </details>
        </section>

        {/* 6. Study Archive & Reading Progress */}
        <section id="archive" className="pub-section pub-ruled-section">
          <div className="pub-toc-header">
            <div>
              <span className="pub-sec-kicker">全书个人学习档案</span>
              <h2>阅读进度与章节收藏</h2>
            </div>
            <div className="pub-archive-tools">
              <button
                type="button"
                className="ibtn sm pri"
                onClick={handleExportInquiryNotes}
                title="将全书所有已完成的探究预测、公式链、对照值与个人笔记导出为 Markdown 文档"
              >
                <Download size={13} />
                导出探究笔记 (.md)
              </button>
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
              <span className="pub-stat-label">随堂自测与探究</span>
              <strong className="num">{totalMcDone}</strong>
              <span className="pub-stat-sub">
                探究 {totalInquiriesDone}/{totalInquiriesAll} · 门控 {totalGatesDone} 项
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
              全书共 12 章。封面、章节题图与硬件工程示意图均为 AI 生成的辅助教学视觉，不代表特定厂商实测器件；定量读数请以各节物理模型与适用边界为准。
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
