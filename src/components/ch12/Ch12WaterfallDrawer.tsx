import { X } from 'lucide-react';
import { MathProse } from '../RichText.tsx';

export interface Ch12WaterfallSlots {
  txEirpDbm: number;
  fsplDb: number;
  rxGainDb: number;
  noiseDbm: number;
  groundSlot: { lossDb: number; label: string; source: string; lit: boolean };
  atmoSlot: { lossDb: number; label: string; source: string; lit: boolean };
  ionoSlot?: { lossDb: number; label: string; source: string; lit: boolean };
  fadingShadow: { lossDb: number; label: string; source: string; lit: boolean };
  fadingSmall: { lossDb: number; label: string; source: string; lit: boolean };
}

export const DEFAULT_CH12_WATERFALL: Ch12WaterfallSlots = {
  txEirpDbm: 51.06,
  fsplDb: 101.39,
  rxGainDb: 11.02,
  noiseDbm: -80.96,
  groundSlot: { lossDb: 8.27, label: '地面/街道超额 (Ch9/12)', source: 'ch12.S8 (3GPP UMi LOS)', lit: true },
  atmoSlot: { lossDb: 0.92, label: '大气与雨 (25 mm/h, Ch10)', source: 'ch10.propAtmo/rain', lit: true },
  fadingShadow: { lossDb: 0, label: '阴影余量（待写入）', source: '未写入 — 可从 S1 / S8 写入', lit: false },
  fadingSmall: { lossDb: 0, label: '多径衰落余量（待写入）', source: '未写入 — 可从 S2 / S6 / S8 写入', lit: false },
};

interface Ch12WaterfallDrawerProps {
  open: boolean;
  onClose: () => void;
  slots: Ch12WaterfallSlots;
  onReset: () => void;
  onJumpTo?: (targetId: string) => void;
}

export function Ch12WaterfallDrawer({
  open,
  onClose,
  slots,
  onReset,
  onJumpTo,
}: Ch12WaterfallDrawerProps) {
  if (!open) return null;

  const fadingLit = slots.fadingShadow.lit || slots.fadingSmall.lit;
  const fadingTotalDb = slots.fadingShadow.lossDb + slots.fadingSmall.lossDb;
  const ionoLossDb = slots.ionoSlot?.lit ? slots.ionoSlot.lossDb : 0;
  const prMedian =
    slots.txEirpDbm -
    slots.fsplDb -
    slots.groundSlot.lossDb -
    slots.atmoSlot.lossDb -
    ionoLossDb +
    slots.rxGainDb;
  const prFinal = prMedian - fadingTotalDb;
  const snrFinal = prFinal - slots.noiseDbm;

  const rows = [
    { label: '发射 EIRP', val: slots.txEirpDbm, unit: 'dBm', color: 'var(--c-ok)', slot: '基础 (Ch3/5)', lit: true, target: 'sandbox-S8' },
    { label: '自由空间损耗 FSPL', val: -slots.fsplDb, unit: 'dB', color: 'var(--c-ink-3)', slot: '基础 (Ch3/9)', lit: true, target: 'sandbox-S1' },
    { label: `槽位① 地面/遮挡：${slots.groundSlot.label}`, val: -slots.groundSlot.lossDb, unit: 'dB', color: 'var(--c-geom)', slot: slots.groundSlot.source, lit: slots.groundSlot.lit, target: 'sandbox-S1' },
    { label: `槽位② 大气与雨：${slots.atmoSlot.label}`, val: -slots.atmoSlot.lossDb, unit: 'dB', color: 'var(--c-phase)', slot: slots.atmoSlot.source, lit: slots.atmoSlot.lit, target: 'sandbox-S7' },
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
      label: `槽位③a 阴影余量：${slots.fadingShadow.label}`,
      val: -slots.fadingShadow.lossDb,
      unit: 'dB',
      color: 'var(--c-amp)',
      slot: slots.fadingShadow.source,
      lit: slots.fadingShadow.lit,
      target: 'sandbox-S1',
    },
    {
      label: `槽位③b 多径/分集余量：${slots.fadingSmall.label}`,
      val: -slots.fadingSmall.lossDb,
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
        className="drawer-panel"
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
              {fadingLit ? '全部三大传播槽位已点亮' : '前两槽位已亮 · 槽位③“衰落余量”待点亮'}
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭瀑布图抽屉">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div className="card" style={{ padding: '8px 10px', borderLeft: '3px solid var(--c-geom)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>槽位① 地面/遮挡</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.92rem' }}>
                {slots.groundSlot.lit ? `−${slots.groundSlot.lossDb.toFixed(2)} dB` : '未写入'}
              </div>
            </div>
            <div className="card" style={{ padding: '8px 10px', borderLeft: '3px solid var(--c-phase)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>槽位② 大气与雨</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.92rem' }}>
                {slots.atmoSlot.lit ? `−${slots.atmoSlot.lossDb.toFixed(2)} dB` : '未写入'}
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
                    <span style={{ fontWeight: 600, color: 'var(--c-ink)' }}>{r.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: r.lit ? r.color : 'var(--c-ink-3)' }}>
                      {r.val >= 0 ? `+${r.val.toFixed(2)}` : r.val.toFixed(2)} {r.unit}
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
                  color: snrFinal >= 0 ? 'var(--c-ok)' : 'var(--c-warn)',
                }}
              >
                {snrFinal >= 0 ? `+${snrFinal.toFixed(2)}` : snrFinal.toFixed(2)} dB
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>
              点击任意环节可跳转至对应仿真实验重新核算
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
