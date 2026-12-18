import { E2E_PRESETS, runE2ELink } from '../../kernel/channel/e2e.ts';
import { linkSlots, snapshotNote, waterfallValues, signed } from './capstone.ts';
import { X } from 'lucide-react';
import { MathProse } from '../RichText.tsx';

type Margin = { lossDb: number; label: string; source: string; lit: boolean; from?: 'S1' | 'S2' | 'S6' | '上次记录' };

export interface Ch12WaterfallSlots {
  snapshot: { origin: 'S8' | '默认算例'; plan: string; requiredDb: number; inRange: boolean };
  txEirpDbm: number;
  fsplDb: number;
  rxGainDb: number;
  noiseDbm: number;
  groundSlot: { lossDb: number; label: string; source: string; lit: boolean };
  atmoSlot: { lossDb: number; label: string; source: string; lit: boolean };
  ionoSlot?: { lossDb: number; label: string; source: string; lit: boolean };
  fadingShadow: Margin;
  fadingSmall: Margin;
}

export const DEFAULT_CH12_WATERFALL: Ch12WaterfallSlots = {
  ...linkSlots(runE2ELink({...E2E_PRESETS.w1_mmwave_los, shadowSigmaDb:0}), '默认算例'),
  fadingShadow: { lossDb: 0, label: '阴影余量（待写入）', source: '未写入 — 可从 S1 / S8 写入', lit: false },
  fadingSmall: { lossDb: 0, label: '多径衰落余量（待写入）', source: '未写入 — 可从 S2 / S6 / S8 写入', lit: false },
};

interface Ch12WaterfallDrawerProps {
  open: boolean;
  onClose: () => void;
  slots: Ch12WaterfallSlots;
  previousSlots?: Partial<Ch12WaterfallSlots>;
  onReset: () => void;
  onJumpTo?: (targetId: string) => void;
}

export function Ch12WaterfallDrawer({
  open,
  onClose,
  slots,
  previousSlots,
  onReset,
  onJumpTo,
}: Ch12WaterfallDrawerProps) {
  if (!open) return null;

  const fadingLit = slots.fadingShadow.lit || slots.fadingSmall.lit;
  const { fading:fadingTotalDb, ground, atmo, prFinal, snrFinal } = waterfallValues(slots);
  const previous = previousSlots ?? slots;
  const records = [previous.groundSlot, previous.atmoSlot, previous.ionoSlot].filter(item => item && !item.lit);

  const rows = [
    { label: '发射 EIRP', val: slots.txEirpDbm, unit: 'dBm', color: 'var(--c-ok)', slot: '基础 (Ch3/5)', lit: true, target: 'sandbox-S8' },
    { label: '自由空间损耗 FSPL', val: -slots.fsplDb, unit: 'dB', color: 'var(--c-ink-3)', slot: '基础 (Ch3/9)', lit: true, target: 'sandbox-S1' },
    { label: `① ${slots.groundSlot.label}`, val: -ground, unit: 'dB', color: 'var(--c-geom)', slot: slots.groundSlot.source, lit: slots.groundSlot.lit, target: 'sandbox-S1' },
    { label: `② ${slots.atmoSlot.label}`, val: slots.atmoSlot.lit ? -slots.atmoSlot.lossDb : 0, unit: 'dB', color: 'var(--c-phase)', slot: slots.atmoSlot.source, lit: slots.atmoSlot.lit, target: 'sandbox-S7' },
    ...(slots.ionoSlot?.lit
      ? [
          {
            label: `跨章电离层：${slots.ionoSlot.label}`,
            val: -slots.ionoSlot.lossDb,
            unit: 'dB',
            color: 'var(--c-phase)',
            slot: `${slots.ionoSlot.source}（第 11 章总线同步）`,
            lit: true,
            target: 'sandbox-S8',
          },
        ]
      : []),
    { label: '接收天线/阵列增益', val: slots.rxGainDb, unit: 'dBi', color: 'var(--c-ok)', slot: '基础 (Ch3–7)', lit: true, target: 'sandbox-S8' },
    {
      label: `③a ${slots.fadingShadow.label}`,
      val: slots.fadingShadow.lit ? -slots.fadingShadow.lossDb : 0,
      unit: 'dB',
      color: 'var(--c-amp)',
      slot: slots.fadingShadow.source,
      lit: slots.fadingShadow.lit,
      target: 'sandbox-S1',
    },
    {
      label: `③b ${slots.fadingSmall.label}`,
      val: slots.fadingSmall.lit ? -slots.fadingSmall.lossDb : 0,
      unit: 'dB',
      color: 'var(--c-beam)',
      slot: slots.fadingSmall.source,
      lit: slots.fadingSmall.lit,
      target: 'sandbox-S2',
    },
  ];

  const maxAbs = Math.max(40, ...rows.map((r) => Math.abs(r.val)));

  return (
    <MathProse>
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer-panel last12-budget"
        style={{ width: 'min(520px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
        aria-label="全书链路预算瀑布图"
      >
        <div className="drawer-head">
          <div>
            <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', fontWeight: 700 }}>
              全书链路预算瀑布图 · 三槽位总成
            </div>
            <h3 style={{ margin: '2px 0 0', fontSize: '1.08rem' }}>
              {fadingLit ? '扣除衰落余量后，还剩多少信噪比？' : '尚未计入阴影与多径余量'}
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭瀑布图抽屉">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>{snapshotNote(slots)}</div>
          {records.length > 0 && <details>
            <summary>前章记录 · 仅供对照</summary>
            {records.map((item,i) => item && <p key={i}>{item.label}　{signed(-item.lossDb)} dB · {item.source}</p>)}
            <p>这些链路的频率和路径可能不同。地面蜂窝链路不经过电离层，卫星链路请在 S8 选星地预设重新核算。</p>
          </details>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div className="card" style={{ padding: '8px 10px', borderLeft: '3px solid var(--c-geom)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>槽位① 地面/遮挡</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.92rem' }}>
                {slots.groundSlot.lit ? signed(-ground) + ' dB' : '未计入'}
              </div>
            </div>
            <div className="card" style={{ padding: '8px 10px', borderLeft: '3px solid var(--c-phase)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>槽位② 大气及极化</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.92rem' }}>
                {slots.atmoSlot.lit || slots.ionoSlot?.lit ? signed(-atmo) + ' dB' : '未计入'}
              </div>
            </div>
            <div
              className="card"
              style={{
                padding: '8px 10px',
                borderLeft: `3px solid ${fadingLit ? 'var(--c-beam)' : 'var(--c-line)'}`,
                opacity: fadingLit ? 1 : 0.72,
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>槽位③ 衰落余量</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.92rem' }}>
                {fadingLit ? `−${fadingTotalDb.toFixed(2)} dB` : '? 待写入'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rows.map((r, idx) => {
              const barPct = Math.min(100, (Math.abs(r.val) / maxAbs) * 100);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onJumpTo?.(r.target);
                    onClose();
                  }}
                  style={{
                    textAlign: 'left',
                    border: '1px solid var(--c-line)',
                    borderRadius: 8,
                    padding: '8px 10px',
                    background: r.lit ? 'var(--c-surface)' : 'var(--c-surface-2)',
                    cursor: 'pointer',
                    opacity: r.lit ? 1 : 0.7,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.82rem' }}>
                    <span data-no-math="true" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>{r.label}</span>
                    <span style={{ whiteSpace: 'nowrap', fontFamily: 'var(--font-mono)', fontWeight: 700, color: r.lit ? r.color : 'var(--c-ink-3)' }}>
                      {r.lit && r.val >= 0 ? `+${r.val.toFixed(2)}` : r.val.toFixed(2)} {r.unit}
                    </span>
                  </div>
                  <div style={{ height: 6, background: 'var(--c-surface-2)', borderRadius: 3, margin: '5px 0 3px', overflow: 'hidden' }}>
                    <div style={{ width: `${barPct}%`, height: '100%', background: r.lit ? r.color : 'var(--c-ink-3)' }} />
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)', fontFamily: 'var(--font-mono)' }}>
                    来源：{r.slot}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className="card"
            style={{
              padding: '12px 14px',
              background: 'var(--c-surface-2)',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>扣余量后接收功率</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.02rem' }}>
                {prFinal.toFixed(2)} dBm
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>热噪声基底</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.02rem' }}>
                {slots.noiseDbm.toFixed(2)} dBm
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)' }}>边缘信噪比 SNR</div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: '1.02rem',
                  color: !slots.snapshot.inRange || snrFinal < slots.snapshot.requiredDb ? 'var(--c-warn)' : 'var(--c-ink)',
                }}
              >
                {snrFinal >= 0 ? `+${snrFinal.toFixed(2)}` : snrFinal.toFixed(2)} dB
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>
              点击环节可跳转到对应实验。灰色项暂不计入。
            </span>
            <button type="button" className="btn btn-sm" onClick={onReset}>
              恢复默认槽位
            </button>
          </div>
        </div>
      </aside>
    </div>
      </MathProse>
  );
}
