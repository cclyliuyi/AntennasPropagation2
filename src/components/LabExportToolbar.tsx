import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Printer,
  User,
} from 'lucide-react';
import {
  generateLabReportBundle,
  type LabReportInput,
} from '../utils/labReportGenerator.ts';
import {
  downloadTextFile,
  rowsToCsv,
  toCleanLatex,
  toPrettyJson,
} from '../utils/dataExport.ts';

interface LabExportToolbarProps {
  report: Omit<LabReportInput, 'studentName' | 'studentId'>;
}

const STUDENT_META_KEY = 'em_book_student_meta_v1';

function loadStudentMeta(): { name: string; id: string } {
  try {
    const raw = localStorage.getItem(STUDENT_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { name?: string; id?: string };
      return { name: parsed.name ?? '', id: parsed.id ?? '' };
    }
  } catch {
    // ignore storage errors
  }
  return { name: '', id: '' };
}

function saveStudentMeta(name: string, id: string): void {
  try {
    localStorage.setItem(STUDENT_META_KEY, JSON.stringify({ name, id }));
  } catch {
    // ignore
  }
}

export function LabExportToolbar({ report }: LabExportToolbarProps) {
  const [studentOpen, setStudentOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeLang, setCodeLang] = useState<'python' | 'matlab'>('python');
  const [studentName, setStudentName] = useState(() => loadStudentMeta().name);
  const [studentId, setStudentId] = useState(() => loadStudentMeta().id);
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloadedCode, setDownloadedCode] = useState(false);
  const [exportedMd, setExportedMd] = useState(false);
  const [exportedCsv, setExportedCsv] = useState(false);
  const [exportedJson, setExportedJson] = useState(false);

  const bundle = useMemo(
    () =>
      generateLabReportBundle({
        ...report,
        studentName,
        studentId,
      }),
    [report, studentName, studentId]
  );

  const activeCode = codeLang === 'python' ? bundle.pythonCode : bundle.matlabCode;
  const activeExt = codeLang === 'python' ? 'py' : 'm';

  const handleDownloadMd = () => {
    downloadTextFile(bundle.filename, bundle.markdown, 'text/markdown;charset=utf-8');
    setExportedMd(true);
    window.setTimeout(() => setExportedMd(false), 2400);
  };

  const handleDownloadCsv = () => {
    const csv = rowsToCsv(
      ['类型', '名称', '符号 (LaTeX)', '数值', '单位', '状态/说明'],
      [
        ...report.parameters.map((p) => [
          '输入参数',
          p.name,
          toCleanLatex(p.symbolTex),
          p.value,
          p.unit,
          '',
        ]),
        ...report.metrics.map((m) => [
          '输出指标',
          m.name,
          toCleanLatex(m.symbolTex),
          m.value,
          m.unit,
          m.note ?? (m.status === 'pass' ? '达标' : m.status === 'warn' ? '需关注' : ''),
        ]),
      ],
    );
    const baseName = bundle.filename.replace(/\.md$/i, '');
    downloadTextFile(`${baseName}.csv`, csv, 'text/csv;charset=utf-8');
    setExportedCsv(true);
    window.setTimeout(() => setExportedCsv(false), 2200);
  };

  const handleDownloadJson = () => {
    const json = toPrettyJson({
      labId: report.labId,
      chapterNum: report.chapterNum,
      sectionLabel: report.sectionLabel,
      labTitle: report.labTitle,
      scenarioName: report.scenarioName,
      student: { name: studentName || undefined, id: studentId || undefined },
      formulaLatex: toCleanLatex(report.formulaTex),
      numericParams: report.numericParams,
      parameters: report.parameters,
      metrics: report.metrics,
      conclusionNotes: report.conclusionNotes,
      exportedAt: new Date().toISOString(),
    });
    const baseName = bundle.filename.replace(/\.md$/i, '');
    downloadTextFile(`${baseName}.json`, json, 'application/json;charset=utf-8');
    setExportedJson(true);
    window.setTimeout(() => setExportedJson(false), 2200);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = activeCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleDownloadScript = () => {
    const baseName = bundle.filename.replace(/\.md$/i, '');
    downloadTextFile(
      `${baseName}.${activeExt}`,
      activeCode,
      'text/plain;charset=utf-8',
    );
    setDownloadedCode(true);
    window.setTimeout(() => setDownloadedCode(false), 2200);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="t2-lab-export"
      data-testid={`lab-export-${report.labId}`}
      aria-label={`第 ${report.chapterNum} 章实验报告与 Python/MATLAB 复现代码导出`}
    >
      <div className="t2-lab-export-bar">
        <div className="t2-lab-export-meta">
          <span className="t2-lab-export-kicker">
            实验报告与复现代码导出 · {report.sectionLabel}
          </span>
          <strong>{report.labTitle}</strong>
          <small>
            当前工况：{report.scenarioName}（实时绑定页面参数与 CODATA 精确常数 · 含本科结论填空框架）
          </small>
        </div>

        <div className="t2-lab-export-actions">
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => setStudentOpen((v) => !v)}
            aria-expanded={studentOpen}
            title="可选填写姓名与学号（仅本地浏览器保存，随实验报告导出）"
          >
            <User size={13} />
            {studentName ? `${studentName}` : '姓名/学号'}
          </button>

          <button
            type="button"
            className="ibtn sm"
            onClick={handleDownloadMd}
          >
            {exportedMd ? <Check size={13} /> : <Download size={13} />}
            {exportedMd ? '已导出 .md' : '导出报告 (.md)'}
          </button>

          <button
            type="button"
            className="ibtn sm ghost"
            onClick={handleDownloadCsv}
            title="导出当前输入参数与输出指标数据表（UTF-8 CSV，Excel 可直接打开）"
          >
            {exportedCsv ? <Check size={13} /> : <Download size={13} />}
            {exportedCsv ? '已导出 CSV' : 'CSV'}
          </button>

          <button
            type="button"
            className="ibtn sm ghost"
            onClick={handleDownloadJson}
            title="导出完整结构化参数与计算结果快照（JSON）"
          >
            {exportedJson ? <Check size={13} /> : <Download size={13} />}
            {exportedJson ? '已导出 JSON' : 'JSON'}
          </button>

          <button
            type="button"
            className="ibtn sm ghost"
            onClick={handlePrint}
            title="调用浏览器打印或另存为规范 A4 PDF 实验报告"
          >
            <Printer size={13} />
            打印 / PDF
          </button>

          <button
            type="button"
            className={`ibtn sm ${codeOpen ? 'pri' : 'ghost'}`}
            onClick={() => setCodeOpen((v) => !v)}
            aria-expanded={codeOpen}
          >
            <Code2 size={13} />
            复现代码 (.py/.m)
            {codeOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {studentOpen && (
        <div className="t2-student-drawer">
          <label className="t2-inline-input">
            <span>实验者姓名</span>
            <input
              type="text"
              value={studentName}
              placeholder="选填（仅本地保存）"
              onChange={(e) => {
                setStudentName(e.target.value);
                saveStudentMeta(e.target.value, studentId);
              }}
            />
          </label>
          <label className="t2-inline-input">
            <span>学号 / 班级</span>
            <input
              type="text"
              value={studentId}
              placeholder="如 20260108"
              onChange={(e) => {
                setStudentId(e.target.value);
                saveStudentMeta(studentName, e.target.value);
              }}
            />
          </label>
          <span className="t2-student-note">
            导出文件名：<code className="num">{bundle.filename}</code>
          </span>
        </div>
      )}

      {codeOpen && (
        <div className="t2-code-drawer">
          <div className="t2-code-head">
            <div className="t2-code-tabs" role="tablist" aria-label="切换脚本语言">
              <button
                type="button"
                role="tab"
                aria-selected={codeLang === 'python'}
                className={`ibtn sm ${codeLang === 'python' ? 'pri' : 'ghost'}`}
                onClick={() => {
                  setCodeLang('python');
                  setCopiedCode(false);
                }}
              >
                Python (.py)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={codeLang === 'matlab'}
                className={`ibtn sm ${codeLang === 'matlab' ? 'pri' : 'ghost'}`}
                onClick={() => {
                  setCodeLang('matlab');
                  setCopiedCode(false);
                }}
              >
                MATLAB (.m)
              </button>
              <span className="t2-code-lang-hint">
                已同步当前参数 · CODATA 精确常数
              </span>
            </div>
            <div className="t2-code-btns">
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={handleDownloadScript}
              >
                {downloadedCode ? <Check size={13} /> : <Download size={13} />}
                {downloadedCode ? `已下载 .${activeExt}` : `下载 .${activeExt}`}
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={handleCopyCode}
              >
                {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                {copiedCode ? '已复制到剪贴板' : '复制脚本'}
              </button>
            </div>
          </div>
          <pre className="t2-code-pre">
            <code>{activeCode}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
