import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  BOOK_CHAPTERS,
  type ActiveChapter,
} from '../data/bookCatalog.ts';
import { CHAPTER_MISCONCEPTIONS_BANK } from '../data/teacherGuideData.ts';
import {
  exportBenchmarksCsv,
  exportBenchmarksJson,
  runLiveGoldenBenchmarks,
} from '../utils/goldenBenchmarks.ts';
import {
  copyTextToClipboard,
  downloadTextFile,
  toCleanLatex,
} from '../utils/dataExport.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';

interface BenchmarksAndMisconceptionsPanelProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type WorkbenchTab = 'benchmarks' | 'misconceptions';

export function BenchmarksAndMisconceptionsPanel({
  onSelectChapter,
}: BenchmarksAndMisconceptionsPanelProps) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('benchmarks');
  const [chapterFilter, setChapterFilter] = useState<ActiveChapter | 'all'>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const liveSuite = useMemo(() => runLiveGoldenBenchmarks(), []);

  const visibleBenchmarks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return liveSuite.liveEntries.filter((e) => {
      if (chapterFilter !== 'all' && e.chapter !== chapterFilter) return false;
      if (!q) return true;
      const hay = [
        e.id,
        `第${e.chapter}章`,
        e.section,
        e.name,
        e.inputsSummary,
        e.sourceRef,
        e.modelNote,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [liveSuite.liveEntries, chapterFilter, query]);

  const visibleMisconceptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHAPTER_MISCONCEPTIONS_BANK.flatMap((group) =>
      group.items.map((item, idx) => ({
        id: `M-${group.chapter}-${idx + 1}`,
        chapter: group.chapter,
        chapterTitle: group.chapterTitle,
        ...item,
      })),
    ).filter((item) => {
      if (chapterFilter !== 'all' && item.chapter !== chapterFilter) return false;
      if (!q) return true;
      const hay = [
        item.id,
        `第${item.chapter}章`,
        item.chapterTitle,
        item.myth,
        item.physicalTruth,
        item.demoStep,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [chapterFilter, query]);

  const handleCopyLatex = async (id: string, tex: string) => {
    const ok = await copyTextToClipboard(toCleanLatex(tex));
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    }
  };

  const handleExportCsv = () => {
    const csv = exportBenchmarksCsv(visibleBenchmarks);
    downloadTextFile('em-book-golden-benchmarks.csv', csv, 'text/csv;charset=utf-8');
    setExportNote(`已导出 ${visibleBenchmarks.length} 条基准 CSV`);
    window.setTimeout(() => setExportNote(null), 2200);
  };

  const handleExportJson = () => {
    const json = exportBenchmarksJson(liveSuite);
    downloadTextFile('em-book-golden-benchmarks.json', json, 'application/json;charset=utf-8');
    setExportNote('已导出全书数值基准 JSON');
    window.setTimeout(() => setExportNote(null), 2200);
  };

  return (
    <section
      id="benchmarks"
      className="pub-section pub-ruled-section"
      aria-label="数值基准透明查阅台与全书错误概念对照总表"
      data-testid="benchmarks-misconceptions-panel"
    >
      <div className="pub-toc-header">
        <div>
          <span className="pub-sec-kicker">
            VERIFICATION &amp; MISCONCEPTIONS · 数值基准透明度总台与 12 章误区对照表
          </span>
          <h2>算得准的证据链与容易错的物理直觉</h2>
          <p className="pub-appendix-note" style={{ marginTop: 6 }}>
            面向研究生与严谨工程学习者：实时调用客户端双精度物理内核验算全书 12 章核心解析基准（全书基准体系共{' '}
            <span className="num">{liveSuite.totalCatalogChecks}+</span> 项，当前页实时运行{' '}
            <span className="num">{liveSuite.livePassedCount} / {liveSuite.liveTotalCount}</span> 项全部通过），并汇总全书 12 章高频错误概念对照。
          </p>
        </div>

        <div className="pub-seg" role="tablist" aria-label="切换数值基准台或误区对照表">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'benchmarks'}
            className={activeTab === 'benchmarks' ? 'on' : ''}
            onClick={() => setActiveTab('benchmarks')}
          >
            数值基准透明台 ({liveSuite.liveTotalCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'misconceptions'}
            className={activeTab === 'misconceptions' ? 'on' : ''}
            onClick={() => setActiveTab('misconceptions')}
          >
            12 章误区对照表 ({CHAPTER_MISCONCEPTIONS_BANK.reduce((a, b) => a + b.items.length, 0)})
          </button>
        </div>
      </div>

      {/* Shared filter & export toolbar */}
      <div className="pub-bench-toolbar">
        <div className="pub-index-search-wrap" style={{ flex: '1 1 260px' }}>
          <Search size={15} className="pub-search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === 'benchmarks'
                ? '筛选基准（如：73.08、Ruze、Chu、ITU-R、GNSS、RIS、Balanis）…'
                : '筛选误区（如：S11、栅瓣、菲涅耳、ECC、圆极化、雨衰）…'
            }
            className="pub-index-input"
            aria-label="筛选数值基准或错误概念"
          />
        </div>

        <label className="pub-bench-select-wrap">
          <span>按章筛选</span>
          <select
            value={chapterFilter === 'all' ? 'all' : String(chapterFilter)}
            onChange={(e) =>
              setChapterFilter(
                e.target.value === 'all'
                  ? 'all'
                  : (Number(e.target.value) as ActiveChapter),
              )
            }
            aria-label="按章节筛选"
          >
            <option value="all">全部 12 章</option>
            {BOOK_CHAPTERS.map((ch) => (
              <option key={ch.id} value={ch.id}>
                第 {ch.id} 章 · {ch.title}
              </option>
            ))}
          </select>
        </label>

        {activeTab === 'benchmarks' && (
          <div className="pub-bench-exports">
            <button type="button" className="ibtn sm" onClick={handleExportCsv}>
              <Download size={13} />
              导出 CSV
            </button>
            <button type="button" className="ibtn sm ghost" onClick={handleExportJson}>
              <Download size={13} />
              导出 JSON
            </button>
            {exportNote && <span className="pub-export-toast">{exportNote}</span>}
          </div>
        )}
      </div>

      {activeTab === 'benchmarks' ? (
        <div className="pub-bench-panel" role="tabpanel" aria-label="12 章实时数值基准表">
          <div className="pub-bench-summary-line">
            <ShieldCheck size={15} className="c-ok" />
            <span>
              实时计算核验通过：<strong className="num">{liveSuite.livePassedCount} / {liveSuite.liveTotalCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>统一采用 CODATA 精确常数（<Formula tex="\eta_0 = 376.7303\ \Omega" />）</span>
            <span aria-hidden="true">·</span>
            <span>当前显示 <strong className="num">{visibleBenchmarks.length}</strong> 条代表性基准（覆盖全书 12 章）</span>
          </div>

          <div className="pub-table-wrap">
            <MathProse>
            <table className="pub-table pub-bench-table">
              <thead>
                <tr>
                  <th className="pub-bench-col-id">编号与出处</th>
                  <th className="pub-bench-col-item">校验项与输入工况</th>
                  <th className="pub-bench-col-formula">核心解析式（可复制）</th>
                  <th className="pub-bench-col-val">内核实算 / 理论基准</th>
                  <th className="pub-bench-col-status">核验与偏差</th>
                </tr>
              </thead>
              <tbody>
                {visibleBenchmarks.map((entry) => (
                  <tr key={entry.id}>
                    <td className="pub-bench-id-cell">
                      <div className="num" style={{ fontWeight: 600 }}>{entry.id}</div>
                      <button
                        type="button"
                        className="pub-ref-ch-btn"
                        style={{ marginTop: 4 }}
                        onClick={() => onSelectChapter(entry.chapter, entry.section)}
                      >
                        第 {entry.chapter} 章 §{entry.section}
                      </button>
                    </td>
                    <td>
                      <div className="pub-bench-name">{entry.name}</div>
                      <div className="pub-bench-inputs num">{entry.inputsSummary}</div>
                      <div className="pub-bench-note">{entry.modelNote}</div>
                    </td>
                    <td className="pub-bench-formula-cell">
                      <div className="pub-bench-formula-row">
                        <div className="pub-bench-formula-math">
                          <Formula tex={entry.formulaTex} />
                        </div>
                        <button
                          type="button"
                          className="ibtn sm ghost pub-bench-copy-btn"
                          onClick={() => handleCopyLatex(entry.id, entry.formulaTex)}
                          title="复制标准 LaTeX 公式"
                          aria-label={`复制 ${entry.id} 公式 LaTeX`}
                        >
                          {copiedId === entry.id ? <Check size={11} /> : <Copy size={11} />}
                          {copiedId === entry.id ? '已复制' : 'LaTeX'}
                        </button>
                      </div>
                      <div className="pub-bench-source">{entry.sourceRef}</div>
                    </td>
                    <td className="num pub-bench-val-cell">
                      <div className="pub-bench-val">{entry.computedText}</div>
                      <div className="pub-bench-ref">基准 {entry.referenceText}</div>
                    </td>
                    <td>
                      <div className={`pub-bench-status ${entry.passed ? 'c-ok' : 'c-warn'}`}>
                        {entry.passed ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                        <span>{entry.passed ? '通过' : '超差'}</span>
                      </div>
                      <div className="pub-bench-dev num">{entry.deviationText}</div>
                    </td>
                  </tr>
                ))}
                {visibleBenchmarks.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--c-ink3)' }}>
                      未找到匹配的数值基准，请清空关键词或切换“全部 12 章”。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </MathProse>
          </div>
        </div>
      ) : (
        <MathProse>
          <div className="pub-miscon-grid" role="tabpanel" aria-label="全书 12 章错误概念对照总表">
            {visibleMisconceptions.map((item) => (
              <article key={item.id} className="pub-miscon-card">
                <div className="pub-miscon-head">
                  <span className="num">
                    {item.id} · 第 {item.chapter} 章 {item.chapterTitle}
                  </span>
                  <button
                    type="button"
                    className="pub-ref-ch-btn"
                    onClick={() => onSelectChapter(item.chapter)}
                  >
                    进入实证
                    <ArrowRight size={11} />
                  </button>
                </div>
                <div className="pub-miscon-myth">
                  <strong>常见直觉误区：</strong>
                  {item.myth}
                </div>
                <div className="pub-miscon-truth">
                  <strong>物理真相：</strong>
                  {item.physicalTruth}
                </div>
                <div className="pub-miscon-demo">
                  <span>验证路径：</span>
                  {item.demoStep}
                </div>
              </article>
            ))}
            {visibleMisconceptions.length === 0 && (
              <p style={{ color: 'var(--c-ink3)', fontSize: 13 }}>
                未找到匹配的误区条目，请尝试更换筛选词。
              </p>
            )}
          </div>
        </MathProse>
      )}
    </section>
  );
}
