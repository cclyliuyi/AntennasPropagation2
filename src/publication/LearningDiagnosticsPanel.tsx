import { useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, Upload } from 'lucide-react';
import type { ActiveChapter, BookReaderState } from '../data/bookCatalog.ts';
import { STUDY_TRACK_METAS, type StudyTrackId } from '../data/studyTrackData.ts';
import {
  applyBookArchive,
  buildArchiveFilename,
  exportBookArchive,
  parseBookArchiveJson,
  type ArchiveImportMode,
  type ArchiveParseResult,
} from '../utils/archiveCodec.ts';
import { buildLiveDiagnostics } from '../utils/learningDiagnostics.ts';
import type { LearningDepthMode } from '../utils/learningDepth.ts';

interface LearningDiagnosticsPanelProps {
  readerState: BookReaderState;
  studyTrack: StudyTrackId;
  onSelectChapter: (ch: ActiveChapter) => void;
  onArchiveImported: (next: {
    readerState: BookReaderState;
    studyTrack: StudyTrackId;
    depthMode?: LearningDepthMode;
  }) => void;
}

export function LearningDiagnosticsPanel({
  readerState,
  studyTrack,
  onSelectChapter,
  onArchiveImported,
}: LearningDiagnosticsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importRevision, setImportRevision] = useState(0);
  const [pendingImport, setPendingImport] = useState<ArchiveParseResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const report = useMemo(
    () => buildLiveDiagnostics(readerState),
    // importRevision ensures re-reading localStorage SRS / transfer stores right after import
    [readerState, importRevision],
  );

  // SVG 8-axis radar geometry (clean editorial neutral grid + --c-beam polygon)
  const cx = 170;
  const cy = 148;
  const maxR = 96;
  const n = report.methods.length; // 8

  const axisPoint = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return {
      x: cx + maxR * ratio * Math.cos(angle),
      y: cy + maxR * ratio * Math.sin(angle),
      angle,
    };
  };

  const dataPolygon = report.methods
    .map((m, i) => {
      // Ensure a minimal visible center dot even at 0%
      const r = Math.max(0.06, m.rawScore);
      const pt = axisPoint(i, r);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const handleExport = () => {
    setImportError(null);
    const envelope = exportBookArchive();
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildArchiveFilename();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setImportSuccess(`已导出学习档案（${buildArchiveFilename()}）。`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseBookArchiveJson(text);
      if (!parsed.ok) {
        setPendingImport(null);
        setImportError(parsed.error);
        return;
      }
      setPendingImport(parsed);
    };
    reader.onerror = () => {
      setImportError('读取本地文件失败，请重试。');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = (mode: ArchiveImportMode) => {
    if (!pendingImport) return;
    const applied = applyBookArchive(pendingImport.envelope, mode);
    setPendingImport(null);
    setImportError(null);
    setImportRevision((r) => r + 1);
    setImportSuccess(
      mode === 'merge'
        ? `已合并导入学习档案（涵盖 ${pendingImport.summary.visitedCount} 章翻阅、${pendingImport.summary.masteredCardsCount} 张复习卡）。`
        : `已覆盖还原学习档案（导学路线已切换为 ${STUDY_TRACK_METAS[applied.studyTrack].shortLabel}）。`,
    );
    onArchiveImported(applied);
  };

  return (
    <div className="pub-diag-wrap" aria-label="T1至T8方法论能力诊断与档案同步">
      <div className="pub-diag-grid">
        {/* Left Column: 8-Axis Radar + 3 Book Highways */}
        <div className="pub-diag-card">
          <div className="pub-diag-head">
            <div>
              <h3>八大跨课程方法论（T1–T8）掌握度画像</h3>
              <p className="pub-diag-sub">
                综合各章阅读完备度、复习卡片掌握率、随堂自测与迁移思辨实时聚合 · 当前综合掌握度{' '}
                <strong className="num">{report.overallPercent}%</strong>
              </p>
            </div>
          </div>

          <div className="pub-diag-radar-row">
            <svg
              viewBox="0 0 340 296"
              className="pub-diag-radar-svg"
              role="img"
              aria-label={`T1至T8方法论掌握度八轴雷达图，当前综合掌握度${report.overallPercent}%`}
            >
              {/* Concentric octagonal rings */}
              {[0.25, 0.5, 0.75, 1.0].map((lvl) => {
                const ringPts = Array.from({ length: n }, (_, i) => {
                  const pt = axisPoint(i, lvl);
                  return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                }).join(' ');
                return (
                  <polygon
                    key={lvl}
                    points={ringPts}
                    fill="none"
                    stroke="var(--c-rule)"
                    strokeWidth={lvl === 1 ? 1.2 : 0.8}
                    strokeDasharray={lvl === 0.5 ? '3 3' : undefined}
                  />
                );
              })}

              {/* Radial axes & labels */}
              {report.methods.map((m, i) => {
                const outer = axisPoint(i, 1);
                const labelPt = axisPoint(i, 1.24);
                const anchor =
                  Math.abs(Math.cos(outer.angle)) < 0.15
                    ? 'middle'
                    : Math.cos(outer.angle) > 0
                      ? 'start'
                      : 'end';
                return (
                  <g key={m.id}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="var(--c-rule)"
                      strokeWidth={0.9}
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y - 2}
                      textAnchor={anchor}
                      fontSize="11"
                      fontWeight="600"
                      fill="var(--c-ink)"
                      fontFamily="var(--f-mono)"
                    >
                      {m.id}
                    </text>
                    <text
                      x={labelPt.x}
                      y={labelPt.y + 11}
                      textAnchor={anchor}
                      fontSize="10"
                      fill="var(--c-ink3)"
                      fontFamily="var(--f-mono)"
                    >
                      {m.score}%
                    </text>
                  </g>
                );
              })}

              {/* Data polygon */}
              <polygon
                points={dataPolygon}
                fill="var(--c-beam)"
                fillOpacity={0.18}
                stroke="var(--c-beam)"
                strokeWidth={2}
              />
              {report.methods.map((m, i) => {
                const pt = axisPoint(i, Math.max(0.06, m.rawScore));
                return (
                  <circle
                    key={`dot-${m.id}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={3.2}
                    fill="var(--c-beam)"
                    stroke="var(--c-paper)"
                    strokeWidth={1.2}
                  />
                );
              })}
            </svg>

            <ul className="pub-diag-method-list">
              {report.methods.map((m) => (
                <li key={m.id} className="pub-diag-method-item">
                  <div className="pub-diag-method-top">
                    <span>
                      <strong className="num">{m.id}</strong> {m.shortName}
                    </span>
                    <span className="num">{m.score}%</span>
                  </div>
                  <div className="pub-diag-bar-track" aria-hidden="true">
                    <div
                      className="pub-diag-bar-fill"
                      style={{ width: `${m.score}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Three Book Highways progress */}
          <div className="pub-diag-highways">
            <h4>全书三条知识主线进度</h4>
            <div className="pub-diag-hw-list">
              {report.highways.map((hw) => (
                <div key={hw.id} className="pub-diag-hw-item">
                  <div className="pub-diag-method-top">
                    <span>{hw.title}</span>
                    <strong className="num">{hw.score}%</strong>
                  </div>
                  <div className="pub-diag-bar-track" aria-hidden="true">
                    <div
                      className="pub-diag-bar-fill"
                      style={{
                        width: `${hw.score}%`,
                        background: `var(${hw.accentVar})`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Actionable Weak-Spot Recommendations + JSON Export/Import */}
        <div className="pub-diag-side">
          <div className="pub-diag-card">
            <h3>薄弱定位与优先复习建议</h3>
            <p className="pub-diag-sub">
              当前导学路线：{STUDY_TRACK_METAS[studyTrack].label}（{STUDY_TRACK_METAS[studyTrack].targetHours}）
            </p>
            {report.recommendations.length === 0 ? (
              <p className="pub-diag-complete-note">
                全书 T1–T8 八大方法论与 12 章核心学习项均已达到高掌握度，可前往综合设计实验巩固工程折衷分析。
              </p>
            ) : (
              <ul className="pub-diag-rec-list">
                {report.recommendations.map((rec) => (
                  <li key={`${rec.chapter}-${rec.methodId}`} className="pub-diag-rec-item">
                    <div className="pub-diag-rec-meta">
                      <span>
                        第 {rec.chapter} 章 {rec.chapterTitle} · §{rec.section} · {rec.methodId}{' '}
                        {rec.methodShortName}
                      </span>
                    </div>
                    <p className="pub-diag-rec-reason">{rec.reason}</p>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => onSelectChapter(rec.chapter)}
                    >
                      前往第 {rec.chapter} 章
                      <ArrowRight size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pub-diag-card">
            <h3>跨设备个人学习档案（JSON 备份与还原）</h3>
            <p className="pub-diag-sub">
              完整打包当前导学路线、12 章阅读进度、随堂自测、复习卡片与跨课程迁移记录，无需登录即可在电脑与平板间安全迁移。
            </p>

            <div className="pub-diag-io-actions">
              <button type="button" className="ibtn sm pri" onClick={handleExport}>
                <Download size={13} />
                导出学习档案 (.json)
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} />
                导入学习档案
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="选择本地学习档案 JSON 文件"
              />
            </div>

            {importError && (
              <div className="pub-diag-alert is-error" role="alert">
                导入校验未通过：{importError}
              </div>
            )}

            {importSuccess && !pendingImport && (
              <div className="pub-diag-alert is-ok" role="status">
                {importSuccess}
              </div>
            )}

            {pendingImport && (
              <div className="pub-diag-import-confirm" role="region" aria-label="确认导入学习档案">
                <p className="pub-diag-confirm-title">已校验学习档案，请选择导入方式：</p>
                <p className="pub-diag-confirm-meta num">
                  导出时间：{pendingImport.summary.exportedAt.slice(0, 19).replace('T', ' ')} ·
                  涵盖翻阅 {pendingImport.summary.visitedCount} 章 · 读完{' '}
                  {pendingImport.summary.completedCount} 章 · 复习卡{' '}
                  {pendingImport.summary.masteredCardsCount} 张 · 迁移思辨{' '}
                  {pendingImport.summary.transferCount} 章
                </p>
                <div className="pub-diag-io-actions">
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={() => handleConfirmImport('merge')}
                  >
                    合并导入（保留本机进度）
                  </button>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => handleConfirmImport('overwrite')}
                  >
                    覆盖导入
                  </button>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    onClick={() => setPendingImport(null)}
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
