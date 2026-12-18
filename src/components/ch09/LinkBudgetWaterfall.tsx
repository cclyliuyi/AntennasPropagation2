import { fieldOf, roadBudget, relayBudget, validDesign } from '../../chapters/ch09/design.ts';
import { signed } from '../../chapters/ch09/road.ts';
import { ArrowUpRight, Layers, RotateCcw, X } from 'lucide-react';
import { MathProse } from '../RichText.tsx';

export interface GroundBudgetSlot {
  /** Signed contribution in dB (negative = extra attenuation, positive = lit-zone / constructive gain). Null = unpopulated Ch 3 placeholder */
  deltaDb: number | null;
  label: string;
  modelName: string;
  sourceSandbox: 'S3' | 'S5' | 'S6' | 'W' | null;
  sourceAnchor: string | null;
  snapshotSummary: string;
  snapshotParams?: Record<string, unknown>;
  /** Reference FSPL of the link currently written */
  fsplDb: number;
  linkTitle: string;
}

export const INITIAL_GROUND_SLOT: GroundBudgetSlot = {
  deltaDb: null,
  label: '待填入（在对应仿真实验中点击「写入链路预算」）',
  modelName: '未写入',
  sourceSandbox: null,
  sourceAnchor: null,
  snapshotSummary: '第 3 章留下的灰色槽位',
  fsplDb: 140.05,
  linkTitle: '贯穿链路：6 GHz · 40 km 微波接力',
};

interface LinkBudgetWaterfallProps {
  slot: GroundBudgetSlot;
  onJumpSource?: (slot: GroundBudgetSlot) => void;
  onResetSlot?: () => void;
  compact?: boolean;
}

/**
 * Cross-chapter Link Budget Waterfall (originating from Ch 3 §3.6, lit up in Ch 9).
 * Iron Rule #5: Ground/Obstruction slot carries explicit sourceRef & clickable back-jump.
 */
export function LinkBudgetWaterfall({
  slot,
  onJumpSource,
  onResetSlot,
  compact = false,
}: LinkBudgetWaterfallProps) {
  const {route, draft} = slot.snapshotParams ?? {};
  if (slot.deltaDb!==null && !slot.sourceAnchor && !slot.snapshotParams) {
    return <div className="ch9-verdict"><strong>{slot.label}　{signed(slot.deltaDb,2)} dB</strong>
      <div>{slot.snapshotSummary}。这条旧记录缺少收发参数，请在实验中重新写入，再核对余量。</div>
      {onResetSlot && <button type="button" className="ibtn sm" onClick={onResetSlot}>清空槽位</button>}
    </div>;
  }
  if (route==='W3' && validDesign('W3',draft)) {
    const {field,margin}=fieldOf(draft);
    return <div className="ch9-verdict" data-no-math="true">
      <strong>{slot.linkTitle}</strong>　{slot.snapshotSummary}
      <div className="ch9-margins">
        <div><span>理想地参考场强</span><b>{field.e0MvPerM.toFixed(3)} mV/m</b></div>
        <div><span>地面衰减 20 log₁₀ A</span><b>{signed(field.ADb,2)} dB</b></div>
        <div><span>接收场强</span><b>{field.eMvPerM.toFixed(3)} mV/m</b></div>
        <div data-fail={margin<0}><span>相对 {draft.thresholdMv} mV/m 的余量</span><b>{signed(margin,2)} dB</b></div>
      </div>
      <div>场强已包含随距离扩散的影响。把理想地场强乘 A 得到接收场强，勿再减一次自由空间损耗。</div>
      <div className="ch9-buttons">
        {onJumpSource && <button type="button" className="ibtn sm" onClick={()=>onJumpSource(slot)}>返回 W3 复现此状态</button>}
        {onResetSlot && <button type="button" className="ibtn sm" onClick={onResetSlot}>清空槽位</button>}
      </div>
    </div>;
  }
  const road=slot.sourceSandbox==='S5'?slot.snapshotParams:route==='W2'?draft:undefined;
  const mobile=validDesign('W2',road);
  const {ptDbm,gtDbi,grDbi,threshold:rxSens}=mobile?roadBudget(road):relayBudget;
  const fspl = slot.fsplDb;
  const groundDelta = slot.deltaDb ?? 0;
  const isLit = slot.deltaDb !== null;

  const afterTx = ptDbm + gtDbi;
  const afterFs = afterTx - fspl;
  const afterGr = afterFs + grDbi;
  const afterGround = afterGr + groundDelta;
  const marginDb = afterGround - rxSens;

  const steps = [
    {
      key: 'tx',
      name: '发射功率 P_t + G_t',
      delta: `+${(ptDbm + gtDbi).toFixed(1)} dBm`,
      level: `${afterTx.toFixed(1)} dBm`,
      color: 'var(--c-amp)',
      lit: true,
      note: 'Ch 3 · EIRP',
      clickable: false,
    },
    {
      key: 'fspl',
      name: '自由空间损耗 L_fs',
      delta: `−${fspl.toFixed(2)} dB`,
      level: `${afterFs.toFixed(1)} dBm`,
      color: 'var(--c-beam)',
      lit: true,
      note: '↩ 3.6 弗里斯公式',
      clickable: false,
    },
    {
      key: 'gr',
      name: '接收天线增益 G_r',
      delta: `+${grDbi.toFixed(1)} dBi`,
      level: `${afterGr.toFixed(1)} dBm`,
      color: 'var(--c-amp)',
      lit: true,
      note: mobile?'示例终端':'Ch 6 · 反射面天线',
      clickable: false,
    },
    {
      key: 'ground',
      name: '地面 / 遮挡（本章）',
      delta: isLit
        ? `${groundDelta >= 0 ? '+' : ''}${groundDelta.toFixed(2)} dB`
        : '? dB',
      level: isLit ? `${afterGround.toFixed(2)} dBm` : '待计算',
      color: isLit
        ? groundDelta < -1
          ? 'var(--c-warn)'
          : groundDelta > 0.2
            ? 'var(--c-ok)'
            : 'var(--c-geom)'
        : 'var(--c-approx)',
      lit: isLit,
      note: isLit
        ? `来源 ch09.${slot.sourceSandbox} · ${slot.snapshotSummary}`
        : '灰色槽位 · 等待 S3 / S5 / S6 写入',
      clickable: isLit && !!slot.sourceAnchor,
    },
    {
      key: 'atmos',
      name: '大气吸收与雨衰',
      delta: '? dB',
      level: '待第 10 章',
      color: 'var(--c-approx)',
      lit: false,
      note: '▶ 第 10 章点亮',
      clickable: false,
    },
    {
      key: 'fading',
      name: '多径衰落余量',
      delta: '? dB',
      level: '待第 12 章',
      color: 'var(--c-approx)',
      lit: false,
      note: '▶ 第 12 章点亮',
      clickable: false,
    },
  ];

  // Visual bar mapping from -100 dBm to +70 dBm
  const toPct = (dbm: number) => Math.max(4, Math.min(96, ((dbm + 100) / 170) * 100));

  return (
    <MathProse>
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>{slot.linkTitle}</div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
            教学预算 · 发射 {ptDbm} dBm · 发射增益 {gtDbi} dBi · 接收门限 {rxSens} dBm
          </div>
        </div>
        {isLit && onResetSlot && (
          <button type="button" className="ibtn sm ghost" onClick={onResetSlot} title="重置地面/遮挡槽位">
            <RotateCcw size={12} /> 清空槽位
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {steps.map((st) => {
          const isGround = st.key === 'ground';
          const levelNum =
            st.key === 'tx'
              ? afterTx
              : st.key === 'fspl'
                ? afterFs
                : st.key === 'gr'
                  ? afterGr
                  : st.key === 'ground'
                    ? afterGround
                    : afterGround;

          return (
            <div
              key={st.key}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: isGround
                  ? isLit
                    ? `1.5px solid ${st.color}`
                    : '1.5px dashed var(--c-approx)'
                  : '1px solid var(--c-rule)',
                background: isGround
                  ? isLit
                    ? `color-mix(in srgb, ${st.color} 7%, var(--c-panel))`
                    : 'var(--c-sunk)'
                  : st.lit
                    ? 'var(--c-panel)'
                    : 'var(--c-sunk)',
                opacity: st.lit || isGround ? 1 : 0.72,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: isGround ? 600 : 500, color: st.lit ? 'var(--c-ink)' : 'var(--c-approx)' }}>
                  {st.name}
                </span>
                <span className="num" style={{ fontSize: 12, fontWeight: 600, color: st.color }}>
                  {st.delta}
                </span>
              </div>

              <div style={{ height: 4, borderRadius: 2, background: 'var(--c-rule)', margin: '6px 0 4px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: st.lit ? `${toPct(levelNum)}%` : '18%',
                    height: '100%',
                    background: st.color,
                    borderRadius: 2,
                    transition: 'width 0.25s var(--ease)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--c-ink3)' }}>
                <span>{st.note}</span>
                <span className="num" style={{ color: st.lit ? 'var(--c-ink2)' : 'var(--c-approx)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {st.level}
                </span>
              </div>

              {st.clickable && onJumpSource && (
                <button
                  type="button"
                  className="ibtn sm"
                  style={{ marginTop: 6, width: '100%', justifyContent: 'center' }}
                  onClick={() => onJumpSource(slot)}
                >
                  <ArrowUpRight size={13} />
                  返回来源仿真实验 ch09.{slot.sourceSandbox} 复现此状态
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Margin Readout */}
      <div
        className="ro"
        style={{
          background: isLit
            ? marginDb >= 10
              ? 'color-mix(in srgb, var(--c-ok) 8%, var(--c-panel))'
              : 'color-mix(in srgb, var(--c-warn) 8%, var(--c-panel))'
            : 'var(--c-sunk)',
        }}
      >
        <div className="ro-k">当前接收余量 · 尚未计入大气和额外衰落余量</div>
        <div className="ro-v num" style={{ color: isLit ? (marginDb >= 10 ? 'var(--c-ok)' : 'var(--c-warn)') : 'var(--c-ink2)' }}>
          {isLit
            ? `P_r = ${afterGround.toFixed(2)} dBm · 余量 ${marginDb >= 0 ? '+' : ''}${marginDb.toFixed(2)} dB`
            : `自由空间基准 P_r = ${afterGr.toFixed(2)} dBm（尚未计入地面/遮挡）`}
        </div>
      </div>
    </div>
      </MathProse>
  );
}

interface WaterfallDrawerProps {
  open: boolean;
  onClose: () => void;
  slot: GroundBudgetSlot;
  onJumpSource: (slot: GroundBudgetSlot) => void;
  onResetSlot: () => void;
}

export function LinkBudgetDrawer({
  open,
  onClose,
  slot,
  onJumpSource,
  onResetSlot,
}: WaterfallDrawerProps) {
  if (!open) return null;
  return (
    <MathProse>
    <div
      className="drawer-mask"
      role="dialog"
      aria-modal="true"
      aria-label="链路预算瀑布图"
      onClick={onClose}
    >
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-h">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={15} style={{ color: 'var(--c-beam)' }} />
            <span style={{ fontWeight: 600, fontSize: 14 }}>全书链路预算瀑布图</span>
          </div>
          <button type="button" className="ibtn sq" onClick={onClose} aria-label="关闭链路预算瀑布图">
            <X size={15} />
          </button>
        </div>
        <div className="drawer-b">
          <LinkBudgetWaterfall
            slot={slot}
            onJumpSource={(s) => {
              onClose();
              onJumpSource(s);
            }}
            onResetSlot={onResetSlot}
          />
        </div>
      </div>
    </div>
      </MathProse>
  );
}
