import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Cpu, Download } from 'lucide-react';
import { MathProse } from './RichText.tsx';
import { usePublication } from '../publication/PublicationContext.tsx';
import { LEARNING_DEPTH_METAS } from '../utils/learningDepth.ts';
import {
  copyTextToClipboard,
  downloadTextFile,
  toPrettyJson,
} from '../utils/dataExport.ts';

interface KernelPeekProps {
  modelName: string;
  validity: string;
  formulas: string[];
  metrics: { label: string; value: string }[];
}

/**
 * Expandable engineering model transparency drawer (<KernelPeek>, Spec §0.1 Iron Rule #1).
 * Auto-expands in Graduate depth mode and lets readers copy formulas or export live readings as JSON.
 */
export function KernelPeek({ modelName, validity, formulas, metrics }: KernelPeekProps) {
  const { depthMode } = usePublication();
  const [open, setOpen] = useState(
    () => LEARNING_DEPTH_METAS[depthMode].defaultOpenKernelPeek,
  );
  const [copiedFormulas, setCopiedFormulas] = useState(false);

  useEffect(() => {
    setOpen(LEARNING_DEPTH_METAS[depthMode].defaultOpenKernelPeek);
  }, [depthMode]);

  const handleCopyFormulas = async () => {
    const ok = await copyTextToClipboard(formulas.join('\n'));
    if (ok) {
      setCopiedFormulas(true);
      window.setTimeout(() => setCopiedFormulas(false), 1800);
    }
  };

  const handleExportJson = () => {
    const safeName = modelName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '_').slice(0, 32);
    const json = toPrettyJson({
      modelName,
      validity,
      formulas,
      metrics,
      exportedAt: new Date().toISOString(),
    });
    downloadTextFile(`kernel-peek-${safeName || 'snapshot'}.json`, json, 'application/json;charset=utf-8');
  };

  return (
    <MathProse>
    <div style={{ borderTop: '1px solid var(--c-rule)', background: 'var(--c-sunk)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 16px',
          border: 0,
          background: 'transparent',
          cursor: 'pointer',
          fontSize: 12,
          color: 'var(--c-ink2)',
          textAlign: 'left',
        }}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <Cpu size={13} />
        <strong style={{ color: 'var(--c-ink)', fontWeight: 500 }}>模型层与有效边界</strong>
        <span style={{ color: 'var(--c-ink3)' }}>— {modelName}</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--c-ink3)' }}>
          {depthMode === 'grad' ? '研深模式已自动展开' : '按需展开'}
        </span>
      </button>

      {open && (
        <div
          style={{
            padding: '0 16px 14px 36px',
            display: 'grid',
            gap: 8,
            fontSize: 12,
            lineHeight: '20px',
            color: 'var(--c-ink2)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--c-ink)' }}>有效范围与声明：</strong>
            {validity}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {formulas.map((f) => (
              <code
                key={f}
                style={{
                  fontFamily: 'var(--f-mono)',
                  fontSize: 11.5,
                  padding: '2px 7px',
                  borderRadius: 4,
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  color: 'var(--c-ink)',
                }}
              >
                {f}
              </code>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            {metrics.map((m) => (
              <span key={m.label} className="num" style={{ fontSize: 11.5 }}>
                <span style={{ color: 'var(--c-ink3)' }}>{m.label}: </span>
                <strong style={{ color: 'var(--c-ink)' }}>{m.value}</strong>
              </span>
            ))}
            <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={handleCopyFormulas}
                style={{ height: 24, padding: '0 8px', fontSize: 11 }}
              >
                {copiedFormulas ? <Check size={11} /> : <Copy size={11} />}
                {copiedFormulas ? '已复制公式' : '复制公式'}
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={handleExportJson}
                style={{ height: 24, padding: '0 8px', fontSize: 11 }}
              >
                <Download size={11} />
                导出 JSON
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
