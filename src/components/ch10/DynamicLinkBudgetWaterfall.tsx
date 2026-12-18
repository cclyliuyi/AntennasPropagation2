import { X, ArrowUpRight, Database, Layers, CheckCircle2, AlertTriangle, Radio } from 'lucide-react';
import { ITU_METADATA } from '../../data/itu/index';
import { MathProse } from '../RichText.tsx';
import type { GlobalGroundSlot } from '../../utils/globalLinkBudgetBus.ts';

export type ItuSourceKey = keyof typeof ITU_METADATA;

export interface AtmoSlotSubItem {
  valueDb: number;
  label: string;
  detail: string;
  source: 'ch10.S2' | 'ch10.S3' | 'ch10.S5' | 'ch10.S6' | 'ch10.W';
  sectionId: string;
}

export interface Ch10AtmoSlotState {
  gas?: AtmoSlotSubItem;
  cloud?: AtmoSlotSubItem;
  rain?: AtmoSlotSubItem;
  noise?: AtmoSlotSubItem;
}

export interface DynamicWaterfallStep {
  id: string;
  label: string;
  value: number; // signed contribution to C/N0 (dB / dBW / dBi / dB-K)
  unit: string;
  kind: 'pos' | 'neg' | 'const';
  color: string;
  note?: string;
}

export function downlinkSteps(current: {
  eirpUsed: number; fsplDb: number; gasDb: number; rainDb: number; rxGainDbi: number; tSysK: number;
}, flat = false): DynamicWaterfallStep[] {
  return [
    { id: 'eirp', label: '卫星 EIRP', value: current.eirpUsed, unit: 'dBW', kind: 'pos', color: 'var(--c-beam)' },
    { id: 'fspl', label: '自由空间损耗', value: -current.fsplDb, unit: 'dB', kind: 'neg', color: 'var(--c-efield)' },
    { id: 'gas', label: '晴空气体吸收', value: -current.gasDb, unit: 'dB', kind: 'neg', color: 'var(--c-approx)' },
    { id: 'rain', label: '雨致载波衰减', value: -current.rainDb, unit: 'dB', kind: 'neg', color: 'var(--c-phase)' },
    { id: 'gr', label: flat ? '接收增益含扫描' : '抛物面增益', value: current.rxGainDbi, unit: 'dBi', kind: 'pos', color: 'var(--c-ok)' },
    { id: 'tsys', label: '系统噪声 −10lg T', value: -10 * Math.log10(current.tSysK), unit: 'dBK', kind: 'neg', color: 'var(--c-warn)' },
    { id: 'kb', label: '−10lg k_B', value: 228.599167, unit: 'dB', kind: 'const', color: 'var(--c-geom)' },
  ];
}

interface DynamicLinkBudgetWaterfallProps {
  title?: string;
  steps: DynamicWaterfallStep[];
  cn0DbHz: number;
  cnDb: number;
  bwMhz: number;
  thresholdDb: number;
  marginDb: number;
  tSysK: number;
  rainDb: number;
  deltaTK: number;
  gtDegDb: number;
  elDeg: number;
  onOpenProvenance?: () => void;
  compact?: boolean;
}

/**
 * Dynamic <LinkBudgetWaterfall> with smooth 150ms bar transitions for live satellite pass playback,
 * strict sum consistency (< 0.01 dB vs C/N0), and color-coded margin bar.
 */
export function DynamicLinkBudgetWaterfall({
  title = '动态链路预算瀑布图（实时逐帧计算）',
  steps,
  cn0DbHz,
  cnDb,
  bwMhz,
  thresholdDb,
  marginDb,
  tSysK,
  rainDb,
  deltaTK,
  gtDegDb,
  elDeg,
  onOpenProvenance,
  compact = false,
}: DynamicLinkBudgetWaterfallProps) {
  const sumSteps = steps.reduce((acc, s) => acc + s.value, 0);
  const sumDiff = Math.abs(sumSteps - cn0DbHz);
  const marginColor =
    marginDb > 3 ? 'var(--c-ok)' : marginDb >= 0 ? 'var(--c-approx)' : 'var(--c-warn)';
  const marginStatus =
    marginDb > 3 ? '链路余量充足' : marginDb >= 0 ? '余量吃紧（0–3 dB）' : '低于门限 · 中断';

  // Normalize bar visual lengths relative to 230 dB scale so positive and negative steps stay legible
  const barScale = (val: number) => val === 0 ? 0 : Math.min(100, Math.max(0.6, (Math.abs(val) / 230) * 100));

  return (
    <MathProse>
    <div className="atm-waterfall"
      style={{
        background: 'var(--c-paper)',
        border: '1px solid var(--c-rule)',
        borderRadius: 10,
        padding: compact ? '12px 14px' : '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Radio size={14} style={{ color: 'var(--c-beam)' }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)' }}>{title}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="tag-badge num" style={{ fontSize: 11 }}>
            仰角 θₑ = {elDeg.toFixed(1)}°
          </span>
          {onOpenProvenance && (
            <button
              type="button"
              className="ibtn sm"
              onClick={onOpenProvenance}
              style={{ fontSize: 11, padding: '2px 8px' }}
            >
              <Database size={11} /> 数据来源
            </button>
          )}
        </div>
      </div>

      {/* Step-by-step waterfall bars */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {steps.map((st) => {
          const isNeg = st.value < 0;
          const pct = barScale(st.value);
          return (
            <div
              key={st.id} className="atm-step"
              style={{
                display: 'grid',
                gridTemplateColumns: compact ? '104px 1fr 78px' : '124px 1fr 86px',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
              }}
            >
              <div style={{ color: 'var(--c-ink2)', overflowWrap: 'anywhere' }}>
                {st.label}
              </div>
              <div
                style={{
                  position: 'relative',
                  height: 14,
                  background: 'var(--c-sunk)',
                  borderRadius: 3,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: 0,
                    width: `${pct}%`,
                    background: st.color,
                    opacity: isNeg ? 0.85 : 0.9,
                    transition: 'width 150ms cubic-bezier(0.22, 1, 0.36, 1)',
                    borderRadius: 3,
                  }}
                />
              </div>
              <div
                className="num"
                style={{
                  textAlign: 'right',
                  fontWeight: 600,
                  color: isNeg ? 'var(--c-warn)' : 'var(--c-ink)',
                  fontSize: 12,
                }}
              >
                {st.value >= 0 ? `+${st.value.toFixed(2)}` : st.value.toFixed(2)} {st.unit}
              </div>
            </div>
          );
        })}
      </div>

      {/* Rain two-account highlight when raining */}
      {rainDb > 0.001 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 6,
            background: 'color-mix(in srgb, var(--c-warn) 9%, var(--c-sunk))',
            border: '1px solid color-mix(in srgb, var(--c-warn) 28%, var(--c-rule))',
            fontSize: 11.5,
          }}
        >
          <div>
            <span style={{ color: 'var(--c-ink3)' }}>雨致信号衰减项：</span>
            <strong className="num" style={{ color: 'var(--c-warn)' }}>
              −{rainDb.toFixed(2)} dB
            </strong>
          </div>
          <div>
            <span style={{ color: 'var(--c-ink3)' }}>雨致噪声温升项：</span>
            <strong className="num" style={{ color: 'var(--c-warn)' }}>
              +{deltaTK.toFixed(1)} K (G/T −{gtDegDb.toFixed(2)} dB)
            </strong>
          </div>
        </div>
      )}

      {/* Totals & Margin bar */}
      <div className="atm-totals"
        style={{
          borderTop: '1px solid var(--c-rule)',
          paddingTop: 10,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        <div style={{ background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
            C/N₀{sumDiff > 0.001 && '（需复核）'}
          </div>
          <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-beam)' }}>
            {cn0DbHz.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 500 }}>dBHz</span>
          </div>
        </div>
        <div style={{ background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
            C/N（B = {bwMhz} MHz，系统噪温 {tSysK.toFixed(0)} K）
          </div>
          <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-ink)' }}>
            {cnDb.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 500 }}>dB</span>
          </div>
        </div>
        <div
          style={{
            background: `color-mix(in srgb, ${marginColor} 12%, var(--c-sunk))`,
            border: `1px solid color-mix(in srgb, ${marginColor} 40%, var(--c-rule))`,
            padding: '7px 9px',
            borderRadius: 6,
            transition: 'background 150ms ease, border-color 150ms ease',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--c-ink2)' }}>
            相对 {thresholdDb.toFixed(1)} dB 门限余量
          </div>
          <div className="num" style={{ fontSize: 16, fontWeight: 700, color: marginColor }}>
            {marginDb >= 0 ? `+${marginDb.toFixed(2)}` : marginDb.toFixed(2)}{' '}
            <span style={{ fontSize: 11, fontWeight: 600 }}>dB · {marginStatus}</span>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}

/* ============================================================================
 * Cross-Chapter Link Budget Slot Drawer ("地面/遮挡" lit from Ch9 + "大气与雨" Ch10)
 * ============================================================================ */

interface AtmoBudgetDrawerProps {
  open: boolean;
  onClose: () => void;
  slotState: Ch10AtmoSlotState;
  groundSlot?: GlobalGroundSlot | null;
  onSelectChapter?: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
  onJumpToSection: (sectionId: string) => void;
  onOpenProvenance: () => void;
}

export function AtmoBudgetDrawer({
  open,
  onClose,
  slotState,
  groundSlot = null,
  onSelectChapter,
  onJumpToSection,
  onOpenProvenance,
}: AtmoBudgetDrawerProps) {
  if (!open) return null;

  const gasVal = slotState.gas?.valueDb ?? 0;
  const cloudVal = slotState.cloud?.valueDb ?? 0;
  const rainVal = slotState.rain?.valueDb ?? 0;
  const noiseVal = slotState.noise?.valueDb ?? 0;
  const totalAtmoPenalty = gasVal + cloudVal + rainVal + noiseVal;
  const filledCount = [slotState.gas, slotState.cloud, slotState.rain, slotState.noise].filter(Boolean).length;

  const entries: Array<{ key: keyof Ch10AtmoSlotState; title: string; fallback: string; targetSec: string }> = [
    { key: 'gas', title: '晴空气体吸收 $A_{\\mathrm{gas}}$', fallback: '尚未从 S2 写入（晴空并非零，请在 S2 选定频点后写入）', targetSec: 's10-2' },
    { key: 'cloud', title: '云雾衰减 $A_{\\mathrm{cloud}}$', fallback: '可选（在 S2 打开云含水量后一并写入）', targetSec: 's10-2' },
    { key: 'rain', title: '雨致信号衰减 $A_p$', fallback: '尚未从 S3 / S6 写入（请绑定 p% 与气候假设）', targetSec: 's10-3' },
    { key: 'noise', title: '雨致噪声温升项 $\\Delta(G/T)$', fallback: '尚未从 S6 写入（下行链路的必算项）', targetSec: 's10-4' },
  ];

  return (
    <MathProse>
    <div className="drawer-mask" onClick={onClose} role="dialog" aria-modal="true" aria-label="全书链路预算瀑布图 · 大气与雨槽位">
      <div className="drawer" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="drawer-h">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={16} style={{ color: 'var(--c-beam)' }} />
            <strong>全书链路预算槽位 · 「大气与雨」</strong>
          </div>
          <button type="button" className="ibtn sm" onClick={onClose} aria-label="关闭抽屉">
            <X size={14} />
          </button>
        </div>
        <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Cross-chapter slot bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                if (onSelectChapter) {
                  onClose();
                  onSelectChapter(9);
                }
              }}
              style={{
                textAlign: 'left',
                cursor: onSelectChapter ? 'pointer' : 'default',
                padding: '8px 10px',
                borderRadius: 6,
                background: groundSlot
                  ? 'color-mix(in srgb, var(--c-ok) 12%, var(--c-sunk))'
                  : 'var(--c-sunk)',
                border: groundSlot
                  ? '1px solid color-mix(in srgb, var(--c-ok) 35%, var(--c-rule))'
                  : '1px dashed var(--c-rule)',
              }}
              title="点击前往第 9 章查看或更新地面/遮挡槽位"
            >
              <div style={{ fontSize: 11, color: groundSlot ? 'var(--c-ok)' : 'var(--c-ink3)', fontWeight: 600 }}>
                {groundSlot
                  ? `✓ 第 9 章 · ${groundSlot.deltaDb >= 0 ? '+' : ''}${groundSlot.deltaDb.toFixed(1)} dB`
                  : '第 9 章 · 待点亮'}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2, color: 'var(--c-ink)' }}>地面 / 遮挡</div>
            </button>
            <div style={{ padding: '8px 10px', borderRadius: 6, background: filledCount > 0 ? 'color-mix(in srgb, var(--c-beam) 14%, var(--c-sunk))' : 'var(--c-sunk)', border: `1px solid ${filledCount > 0 ? 'var(--c-beam)' : 'var(--c-rule)'}` }}>
              <div style={{ fontSize: 11, color: filledCount > 0 ? 'var(--c-beam)' : 'var(--c-ink3)', fontWeight: 600 }}>
                {filledCount === 0 ? '待点亮' : filledCount >= 3 ? '★ 本章已点亮' : `点亮中 (${filledCount}/4)`}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>大气与雨</div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onSelectChapter) {
                  onClose();
                  onSelectChapter(12);
                }
              }}
              style={{
                textAlign: 'left',
                cursor: onSelectChapter ? 'pointer' : 'default',
                padding: '8px 10px',
                borderRadius: 6,
                background: 'var(--c-sunk)',
                border: '1px dashed var(--c-rule)',
                opacity: 0.78,
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>第 12 章解锁</div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2, color: 'var(--c-ink)' }}>衰落余量</div>
            </button>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: 8, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 12, color: 'var(--c-ink2)' }}>当前「大气与雨」槽位合计总恶化</div>
            <div className="num" style={{ fontSize: 24, fontWeight: 700, color: totalAtmoPenalty > 0 ? 'var(--c-warn)' : 'var(--c-ink3)', marginTop: 4 }}>
              −{totalAtmoPenalty.toFixed(2)} dB
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginTop: 4 }}>
              包含晴空气体吸收、云雾、雨衰与下行雨致噪声温升四个子项。
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {entries.map((entry) => {
              const item = slotState[entry.key];
              return (
                <div
                  key={entry.key}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--c-paper)',
                    border: `1px solid ${item ? 'color-mix(in srgb, var(--c-beam) 40%, var(--c-rule))' : 'var(--c-rule)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)' }}>{entry.title}</span>
                    {item ? (
                      <span className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-warn)' }}>
                        −{item.valueDb.toFixed(2)} dB
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>未写入</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--c-ink2)', marginTop: 4, lineHeight: '18px' }}>
                    {item ? item.detail : entry.fallback}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                      {item ? `来源：${item.source}` : '点击前往对应仿真实验计算并写入'}
                    </span>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => {
                        onClose();
                        onJumpToSection(item ? item.sectionId : entry.targetSec);
                      }}
                    >
                      前往仿真实验 <ArrowUpRight size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button type="button" className="ibtn" onClick={onOpenProvenance} style={{ justifyContent: 'center' }}>
            <Database size={14} /> 查看本章 ITU-R 标准数据来源与版本清单
          </button>
        </div>
      </div>
    </div>
      </MathProse>
  );
}

/* ============================================================================
 * ITU-R Data Provenance Modal ("数据来源" — Iron Rule #1 & Visual Redline #2)
 * ============================================================================ */

interface ItuProvenanceModalProps {
  open: boolean;
  onClose: () => void;
  focusKey?: ItuSourceKey;
}

export function ItuProvenanceModal({ open, onClose, focusKey }: ItuProvenanceModalProps) {
  if (!open) return null;
  const keys: Array<keyof typeof ITU_METADATA> = ['p676', 'p838', 'p618', 'p840', 'p453'];

  return (
    <MathProse>
    <div className="drawer-mask" onClick={onClose} role="dialog" aria-modal="true" aria-label="ITU-R 标准数据来源与版本校验">
      <div
        className="drawer"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 560 }}
      >
        <div className="drawer-h">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Database size={16} style={{ color: 'var(--c-beam)' }} />
            <strong>ITU-R 标准数据包溯源清单</strong>
          </div>
          <button type="button" className="ibtn sm" onClick={onClose} aria-label="关闭数据来源">
            <X size={14} />
          </button>
        </div>
        <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 6,
              background: 'color-mix(in srgb, var(--c-ok) 10%, var(--c-sunk))',
              border: '1px solid color-mix(in srgb, var(--c-ok) 32%, var(--c-rule))',
              fontSize: 12.5,
              lineHeight: '20px',
              color: 'var(--c-ink)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--c-ok)' }}>
              <CheckCircle2 size={14} /> 双精度实时计算 · 严格依据 ITU-R 模型
            </div>
            <p style={{ margin: '4px 0 0', color: 'var(--c-ink2)' }}>
              本章所有气体逐线吸收、雨衰幂律、斜路径缩减与液态水双德拜计算均直接调用 <code>data/itu</code> 标准表，
              并通过 G-01~G-12 与 P1~P10 自动单元测试核验。气候预设（温带 30 / 亚热带 50 / 热带 95 mm/h）均为<strong>示意预设</strong>，实际工程请查 ITU-R P.837 / P.839 数字地图或当地气象实测。
            </p>
          </div>

          {keys.map((k) => {
            const meta = ITU_METADATA[k];
            const highlighted = focusKey === k;
            return (
              <div
                key={k}
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  background: highlighted
                    ? 'color-mix(in srgb, var(--c-beam) 8%, var(--c-paper))'
                    : 'var(--c-paper)',
                  border: `1px solid ${highlighted ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: 'var(--c-ink)' }}>{meta.recommendation}</strong>
                  <span className="tag-badge num" style={{ fontSize: 11 }}>
                    版本 {meta.version}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--c-ink)', marginTop: 4, fontWeight: 500 }}>
                  {meta.title}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 6, lineHeight: '18px' }}>
                  <div>核对基准：{meta.checkedAgainst}</div>
                  <div>范围：{meta.scope}</div>
                </div>
              </div>
            );
          })}

          <div
            style={{
              padding: '9px 12px',
              borderRadius: 6,
              background: 'color-mix(in srgb, var(--c-approx) 10%, var(--c-sunk))',
              border: '1px solid color-mix(in srgb, var(--c-approx) 30%, var(--c-rule))',
              fontSize: 12,
              color: 'var(--c-ink2)',
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
            }}
          >
            <AlertTriangle size={15} style={{ color: 'var(--c-approx)', flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>未录入的标准地图提示：</strong>ITU-R P.837（全球点雨强网格）、P.839（全球零度层网格）与 DVB-S2 MODCOD 门限表需在真实工程中按原建议书/标准数字文件导入；本章仿真实验中的气候预设与香农间隙模型均已显式标注“示意预设 / 教学模型”。
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
