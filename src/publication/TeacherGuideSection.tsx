import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import type { StudyTrackId } from '../data/studyTrackData.ts';
import {
  CHAPTER_MISCONCEPTIONS_BANK,
  FLIPPED_DISCUSSION_TOPICS,
  getTeachingCalendar,
} from '../data/teacherGuideData.ts';
import {
  verifyInversionToken,
  type TeacherVerificationResult,
} from '../utils/inversionAssessment.ts';
import { MathProse } from '../components/RichText.tsx';

interface TeacherGuideSectionProps {
  studyTrack: StudyTrackId;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
  presenterMode: boolean;
  onTogglePresenterMode: () => void;
}

type GuideTab = 'calendar' | 'misconceptions' | 'discussion' | 'verifier';

export function TeacherGuideSection({
  studyTrack,
  onSelectChapter,
  presenterMode,
  onTogglePresenterMode,
}: TeacherGuideSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const [tab, setTab] = useState<GuideTab>('calendar');
  const [calendarMode, setCalendarMode] = useState<'h48' | 'h64'>(
    studyTrack === 'core48' ? 'h48' : 'h64'
  );
  const [activeMisconCh, setActiveMisconCh] = useState<ActiveChapter | 'all'>('all');
  const [tokenInput, setTokenInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<TeacherVerificationResult | null>(null);

  const calendar = useMemo(
    () => getTeachingCalendar(calendarMode),
    [calendarMode]
  );

  const visibleMisconceptions = useMemo(
    () =>
      activeMisconCh === 'all'
        ? CHAPTER_MISCONCEPTIONS_BANK
        : CHAPTER_MISCONCEPTIONS_BANK.filter((m) => m.chapter === activeMisconCh),
    [activeMisconCh]
  );

  const handleRunVerify = () => {
    setVerifyResult(verifyInversionToken(tokenInput));
  };

  return (
    <div
      className="pub-appendix-block pub-appendix-full t2-teacher-guide"
      id="appendix-f"
      data-testid="appendix-f-teacher-guide"
    >
      <div className="t2-teacher-head">
        <div>
          <span className="pub-sec-kicker">
            APPENDIX F · 教师授课指南、大屏演示与反演考核核验
          </span>
          <h3>附录 F · 教师授课指南（16 周日历 · 迷思速查 · 翻转研讨 · 考核校验器）</h3>
          <p className="pub-appendix-note" style={{ marginTop: 4 }}>
            面向任课教师的一站式教参：支持一键开启<strong>教师大屏演示模式</strong>（快捷键{' '}
            <kbd>Alt+P</kbd>），并内置本地确定性<strong>反演考核校验器</strong>以秒级核验学生提交的 8 位防篡改指纹。
          </p>
        </div>

        <div className="t2-teacher-head-actions">
          <button
            type="button"
            className={`ibtn sm ${presenterMode ? 'pri' : ''}`}
            onClick={onTogglePresenterMode}
          >
            <Presentation size={14} />
            {presenterMode ? '退出大屏演示（Alt+P）' : '开启大屏演示模式'}
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? '收起教参' : '展开教参'}
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="t2-teacher-body">
          <div className="t2-teacher-tabs" role="tablist" aria-label="教师授课指南板块">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'calendar'}
              className={tab === 'calendar' ? 'on' : ''}
              onClick={() => setTab('calendar')}
            >
              16 周授课日历（48 / 64 学时）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'misconceptions'}
              className={tab === 'misconceptions' ? 'on' : ''}
              onClick={() => setTab('misconceptions')}
            >
              12 章高频迷思与课堂证伪（24 条）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'discussion'}
              className={tab === 'discussion' ? 'on' : ''}
              onClick={() => setTab('discussion')}
            >
              AI 时代翻转课堂研讨题（8 题）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'verifier'}
              className={tab === 'verifier' ? 'on' : ''}
              onClick={() => setTab('verifier')}
              data-testid="teacher-verifier-tab"
            >
              反演考核校验器（T3.1）
            </button>
          </div>

          {tab === 'calendar' && (
            <div className="t2-teacher-panel">
              <div className="t2-cal-toolbar">
                <div className="pub-seg" role="tablist" aria-label="切换学时日历">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={calendarMode === 'h48'}
                    className={calendarMode === 'h48' ? 'on' : ''}
                    onClick={() => setCalendarMode('h48')}
                  >
                    48 学时核心版（3 学时/周）
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={calendarMode === 'h64'}
                    className={calendarMode === 'h64' ? 'on' : ''}
                    onClick={() => setCalendarMode('h64')}
                  >
                    64 学时完整版（4 学时/周）
                  </button>
                </div>
                <span className="t2-cal-summary num">
                  合计 {calendar.weeks.length} 周 · 共 {calendar.totalHours} 学时
                </span>
              </div>

              <div className="pub-table-wrap">
                <table className="pub-table t2-cal-table">
                  <thead>
                    <tr>
                      <th>周次</th>
                      <th>学时</th>
                      <th>核心章节与节次</th>
                      <th>推荐课堂大屏交互演示</th>
                      <th>课后实验与作业安排</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calendar.weeks.map((w) => (
                      <tr key={`${calendarMode}-${w.week}`}>
                        <td className="num">
                          <strong>第 {String(w.week).padStart(2, '0')} 周</strong>
                        </td>
                        <td className="num">{w.hours} h</td>
                        <td>
                          <button
                            type="button"
                            className="t2-inline-ch-link"
                            onClick={() => onSelectChapter(w.chapter)}
                          >
                            第 {w.chapter} 章 {w.chapterTitle}
                            <ArrowRight size={12} />
                          </button>
                          <div className="t2-cal-sec num">{w.keySections}</div>
                        </td>
                        <td>{w.classroomDemo}</td>
                        <td className="pub-table-note">{w.labAssignment}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'misconceptions' && (
            <div className="t2-teacher-panel">
              <div className="t2-ch-filter-row" role="group" aria-label="按章节筛选迷思">
                <button
                  type="button"
                  className={`t2-preset-btn ${activeMisconCh === 'all' ? 'on' : ''}`}
                  onClick={() => setActiveMisconCh('all')}
                >
                  全书 12 章
                </button>
                {CHAPTER_MISCONCEPTIONS_BANK.map((entry) => (
                  <button
                    key={entry.chapter}
                    type="button"
                    className={`t2-preset-btn num ${activeMisconCh === entry.chapter ? 'on' : ''}`}
                    onClick={() => setActiveMisconCh(entry.chapter)}
                  >
                    Ch{String(entry.chapter).padStart(2, '0')}
                  </button>
                ))}
              </div>

              <div className="t2-miscon-grid">
                {visibleMisconceptions.map((entry) => (
                  <div key={entry.chapter} className="t2-miscon-ch-card">
                    <div className="t2-miscon-ch-hd">
                      <strong>
                        第 {entry.chapter} 章 · {entry.chapterTitle}
                      </strong>
                      <button
                        type="button"
                        className="t2-inline-ch-link"
                        onClick={() => onSelectChapter(entry.chapter)}
                      >
                        进章演示 <ArrowRight size={12} />
                      </button>
                    </div>
                    <ul className="t2-miscon-list">
                      {entry.items.map((item, idx) => (
                        <li key={idx}>
                          <MathProse>
                            <div className="t2-miscon-myth">
                              <b>常见误区：</b>
                              {item.myth}
                            </div>
                            <div className="t2-miscon-truth">
                              <b>物理纠偏：</b>
                              {item.physicalTruth}
                            </div>
                            <div className="t2-miscon-demo">
                              <b>大屏证伪：</b>
                              {item.demoStep}
                            </div>
                          </MathProse>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'discussion' && (
            <div className="t2-teacher-panel">
              <div className="t2-disc-grid">
                {FLIPPED_DISCUSSION_TOPICS.map((topic) => (
                  <article key={topic.id} className="t2-disc-card">
                    <div className="t2-disc-meta">
                      <span className="num">{topic.id}</span>
                      <span>
                        {topic.volume === 'antenna' ? '上篇 · 天线原理' : '下篇 · 电波传播'}
                      </span>
                      <span>{topic.methodTag}</span>
                      <span>{topic.caseTag}</span>
                    </div>
                    <h4>{topic.title}</h4>
                    <p className="t2-disc-prompt">{topic.prompt}</p>
                    <p className="t2-disc-ai">
                      <MathProse>
                        <strong>AI 时代研讨切入点：</strong>
                        {topic.aiEraAngle}
                      </MathProse>
                    </p>
                    <div className="t2-disc-links">
                      {topic.chapters.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          className="t2-inline-ch-link"
                          onClick={() => onSelectChapter(ch)}
                        >
                          关联第 {ch} 章 <ArrowRight size={12} />
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {tab === 'verifier' && (
            <div className="t2-teacher-panel t3-verifier-panel" data-testid="teacher-verifier-panel">
              <p className="pub-appendix-note" style={{ marginTop: 0 }}>
                粘贴学生在「反演考核台」复制的单行凭证（格式：<code>INV|学号|模板ID|模式|参数或定律|8位指纹</code>），系统将按学生学号离线复算原题约束并校验防篡改指纹。
              </p>

              <div className="t3-verifier-input-row">
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="例如：INV|20260101|INV-CH05|feasible|n=16,d=0.520,w=cheb25|EM5-XXXX-XXXX"
                  className="t3-verifier-input num"
                  aria-label="学生反演考核核验凭证"
                />
                <button
                  type="button"
                  className="ibtn pri"
                  onClick={handleRunVerify}
                  disabled={!tokenInput.trim()}
                >
                  <ShieldCheck size={15} /> 本地复算核验
                </button>
              </div>

              {verifyResult && (
                <div
                  className={`t3-verifier-result ${verifyResult.valid ? 'is-valid' : 'is-invalid'}`}
                  data-testid="teacher-verifier-result"
                >
                  <div className="t3-verifier-result-hd">
                    {verifyResult.valid ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <AlertTriangle size={18} />
                    )}
                    <strong>{verifyResult.valid ? '核验通过 · 真伪与物理约束均合法' : '核验不通过'}</strong>
                  </div>
                  <p>{verifyResult.reason}</p>
                  {verifyResult.constraints && verifyResult.constraints.length > 0 && (
                    <ul className="t3-verifier-checks num">
                      {verifyResult.constraints.map((c) => (
                        <li key={c.id} className={c.passed ? 'is-ok' : 'is-fail'}>
                          [{c.passed ? 'PASS' : 'FAIL'}] {c.label}：{c.actualText}（要求 {c.targetText}）
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
