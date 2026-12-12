import { useEffect } from 'react';
import { X, Compass } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import { MathProse } from '../RichText.tsx';

interface Ch02CurlCheatSheetProps {
  open: boolean;
  activeRow?: 1 | 2 | 3;
  onClose: () => void;
}

const CURL_ROWS: Array<{ row: 1 | 2 | 3; label: string; tex: string; usage: string }> = [
  {
    row: 1,
    label: '第 1 行 · r̂ 分量',
    tex: '(\\nabla\\times\\mathbf F)_r = \\frac{1}{r\\sin\\theta}\\left[\\frac{\\partial}{\\partial\\theta}(\\sin\\theta\\,F_\\varphi)-\\frac{\\partial F_\\theta}{\\partial\\varphi}\\right]',
    usage: 'D2-s6 用于由 H_φ 推出径向电场 E_r',
  },
  {
    row: 2,
    label: '第 2 行 · θ̂ 分量',
    tex: '(\\nabla\\times\\mathbf F)_\\theta = \\frac{1}{r}\\left[\\frac{1}{\\sin\\theta}\\frac{\\partial F_r}{\\partial\\varphi}-\\frac{\\partial}{\\partial r}(rF_\\varphi)\\right]',
    usage: 'D2-s6 用于由 H_φ 推出极向电场 E_θ',
  },
  {
    row: 3,
    label: '第 3 行 · φ̂ 分量',
    tex: '(\\nabla\\times\\mathbf F)_\\varphi = \\frac{1}{r}\\left[\\frac{\\partial}{\\partial r}(rF_\\theta)-\\frac{\\partial F_r}{\\partial\\theta}\\right]',
    usage: 'D2-s4 用于由 (A_r, A_θ) 推出环向磁场 H_φ',
  },
];

export function Ch02CurlCheatSheet({ open, activeRow, onClose }: Ch02CurlCheatSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <MathProse>
    <div
      role="dialog"
      aria-label="球坐标旋度速查浮层"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(15, 23, 30, 0.45)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ width: 'min(760px, 100%)', maxHeight: '88vh', overflowY: 'auto', margin: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-h">
          <Compass size={14} style={{ color: 'var(--c-beam)' }} />
          <span>球坐标旋度速查（快捷键 C 开关）</span>
          <span style={{ flex: 1 }} />
          <button type="button" className="ibtn sm ghost" onClick={onClose} aria-label="关闭速查">
            <X size={14} /> 关闭
          </button>
        </div>
        <div className="card-b" style={{ display: 'grid', gap: 10 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
            本章电/磁基本振子均关于 z 轴旋转对称（∂/∂φ ≡ 0），三行公式里所有对 φ 的偏导都自动归零。
          </p>
          {CURL_ROWS.map((item) => {
            const hl = activeRow === item.row;
            return (
              <div
                key={item.row}
                style={{
                  padding: '10px 14px',
                  borderRadius: 6,
                  border: `1.5px solid ${hl ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                  background: hl ? 'color-mix(in srgb, var(--c-beam) 9%, var(--c-panel))' : 'var(--c-sunk)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <strong style={{ fontSize: 12.5, color: hl ? 'var(--c-beam)' : 'var(--c-ink)' }}>
                    {item.label} {hl && '← 当前推导步骤正在使用'}
                  </strong>
                  <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>{item.usage}</span>
                </div>
                <Formula tex={item.tex} display />
              </div>
            );
          })}
          <div style={{ padding: '8px 12px', borderRadius: 6, border: '1px dashed var(--c-rule2)', fontSize: 12.5 }}>
            <strong>全章源外三步配方：</strong>
            <Formula tex={String.raw`\mathbf J \xrightarrow{\text{滞后积分}} \T{Avec}{\mathbf A} \xrightarrow{\frac{1}{\mu}\nabla\times} \mathbf H \xrightarrow{\frac{1}{j\omega\varepsilon}\nabla\times} \mathbf E`} />
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
