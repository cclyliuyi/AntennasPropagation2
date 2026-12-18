import { Check } from 'lucide-react';
import { MathProse } from '../RichText.tsx';

export interface EfficiencyRing {
  id: string;
  label: string;
  symbol: string;
  eta: number; // linear efficiency
  modelLossDb?: number; // use the model directly when a linear efficiency can underflow
  color: string; // CSS color or var(--c-...)
  enabled: boolean;
  note?: string;
  sectionJump?: string;
}

interface EfficiencyChainProps {
  title?: string;
  rings: EfficiencyRing[];
  areaLimitDbi?: number; // 4*pi*A/lambda^2 in dBi
  onToggleRing?: (id: string) => void;
  onSelectRing?: (id: string) => void;
  activeRingId?: string | null;
}

/**
 * Reusable Multiplicative Aperture Efficiency Chain (Spec §0.1 Iron Rule #3, §4, §12).
 * Stacked horizontal dB-loss bar where segment lengths are strictly proportional to -10 log10(eta_i)
 * and the product of enabled efficiencies equals total efficiency digit-for-digit.
 */
export function EfficiencyChain({
  title = '口径效率连乘链（相对理论上限 4πA/λ² 的逐环损失）',
  rings,
  areaLimitDbi,
  onToggleRing,
  onSelectRing,
  activeRingId,
}: EfficiencyChainProps) {
  let etaTotal = 1.0;
  const computed = rings.map((r) => {
    const eff = r.enabled ? Math.max(0, Math.min(1, r.eta)) : 1.0;
    etaTotal *= eff;
    const lossDb = r.enabled ? r.modelLossDb ?? -10 * Math.log10(Math.max(Number.MIN_VALUE, eff)) : 0;
    return { ...r, eff, lossDb };
  });

  const sumSegDb = computed.reduce((acc, r) => acc + r.lossDb, 0);
  const totalLossDb = etaTotal > 1e-300 ? -10 * Math.log10(etaTotal) : sumSegDb;
  const scaleMaxDb = Math.max(totalLossDb, 3.0);

  return (
    <MathProse>
    <div
      style={{
        border: '1px solid var(--c-rule2)',
        borderRadius: 8,
        background: 'var(--c-paper)',
        padding: '12px 14px',
        fontFamily: 'var(--f-ui)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 8,
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>{title}</span>
        <div className="num" style={{ fontSize: 12, color: 'var(--c-ink)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <span>
            总效率 η<sub>ap</sub> = <strong>{(etaTotal * 100).toFixed(1)}%</strong> ({etaTotal.toFixed(4)})
          </span>
          <span style={{ color: 'var(--c-warn)' }}>
            总损失 −{totalLossDb.toFixed(2)} dB
          </span>
          {areaLimitDbi !== undefined && (
            <span style={{ color: 'var(--c-beam)' }}>
              {areaLimitDbi.toFixed(2)} → <strong>{(areaLimitDbi - totalLossDb).toFixed(2)} dBi</strong>
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Stacked dB Loss Bar */}
      <div
        role="img"
        aria-label={`总口径损失 ${totalLossDb.toFixed(2)} dB`}
        style={{
          position: 'relative',
          height: 22,
          borderRadius: 5,
          background: 'var(--c-sunk)',
          border: '1px solid var(--c-rule)',
          overflow: 'hidden',
          display: 'flex',
          marginBottom: 10,
        }}
      >
        {computed.map((r) => {
          const pct = scaleMaxDb > 1e-6 ? (r.lossDb / scaleMaxDb) * 100 : 0;
          if (!r.enabled || pct < 0.25) return null;
          const isActive = activeRingId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              title={`${r.label}: η=${r.eff.toFixed(4)} (−${r.lossDb.toFixed(2)} dB)`}
              onClick={() => onSelectRing?.(r.id)}
              style={{
                width: `${pct}%`,
                minWidth: pct > 0.5 ? 4 : 0,
                height: '100%',
                border: 0,
                borderRight: '1px solid var(--c-paper)',
                background: r.color,
                opacity: activeRingId && !isActive ? 0.55 : 0.9,
                color: '#fff',
                fontSize: 10,
                fontFamily: 'var(--f-mono)',
                cursor: onSelectRing ? 'pointer' : 'default',
                padding: '0 3px',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              {pct > 9 ? `${r.label} −${r.lossDb.toFixed(2)}` : ''}
            </button>
          );
        })}
        {totalLossDb < 0.01 && (
          <div style={{ margin: 'auto', fontSize: 11, color: 'var(--c-ok)', fontFamily: 'var(--f-mono)' }}>
            0.00 dB（达到 4πA/λ² 理论上限）
          </div>
        )}
      </div>

      {/* Ring Cards with Independent Toggle & Exact Readout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(136px, 1fr))',
          gap: 8,
        }}
      >
        {computed.map((r) => {
          const isActive = activeRingId === r.id;
          return (
            <div
              key={r.id}
              style={{
                border: `1px solid ${isActive ? r.color : 'var(--c-rule)'}`,
                borderRadius: 6,
                padding: '6px 8px',
                background: r.enabled ? 'var(--c-panel)' : 'var(--c-sunk)',
                opacity: r.enabled ? 1 : 0.58,
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => onSelectRing?.(r.id)}
                  style={{
                    border: 0,
                    background: 'transparent',
                    padding: 0,
                    cursor: onSelectRing ? 'pointer' : 'default',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--c-ink)',
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: r.color,
                      flex: 'none',
                    }}
                  />
                  {r.label}
                </button>
                {onToggleRing && (
                  <button
                    type="button"
                    aria-label={`${r.enabled ? '关闭' : '开启'}${r.label}损耗`}
                    aria-pressed={r.enabled}
                    onClick={() => onToggleRing(r.id)}
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 4,
                      border: `1px solid ${r.enabled ? r.color : 'var(--c-rule2)'}`,
                      background: r.enabled ? r.color : 'transparent',
                      color: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    {r.enabled && <Check size={11} strokeWidth={2.8} />}
                  </button>
                )}
              </div>
              <div
                className="num"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  color: 'var(--c-ink2)',
                }}
              >
                <span>
                  {r.symbol} = {r.eff.toFixed(4)}
                </span>
                <span style={{ color: r.lossDb > 1.5 ? 'var(--c-warn)' : 'var(--c-ink3)' }}>
                  −{r.lossDb.toFixed(2)} dB
                </span>
              </div>
              {r.note && (
                <div style={{ fontSize: 10, color: 'var(--c-ink3)', lineHeight: '14px' }}>{r.note}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Exact Digit-by-Digit Reconciliation Footer */}
      <div
        className="num"
        style={{
          marginTop: 8,
          paddingTop: 6,
          borderTop: '1px solid var(--c-rule)',
          fontSize: 11,
          color: 'var(--c-ink3)',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <span>
          连乘核验：∏ η<sub>i</sub> = {etaTotal.toFixed(4)}
        </span>
        <span>
          分项损失和 Σ(−10 lg η<sub>i</sub>) = {sumSegDb.toFixed(3)} dB ≡ −10 lg(∏ η<sub>i</sub>) = {totalLossDb.toFixed(3)} dB
        </span>
      </div>
    </div>
      </MathProse>
  );
}
