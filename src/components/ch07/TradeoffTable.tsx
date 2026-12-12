import { MathProse } from '../RichText.tsx';
export interface TradeoffRow {
  method: string;
  bandwidth: string;
  efficiency: string;
  complexity: string;
  note?: string;
}

interface TradeoffTableProps {
  title: string;
  rows: TradeoffRow[];
}

/**
 * Mandatory Chapter 7 neutral-ink Trade-off Table ("代价表", Spec §0.1 Iron Rule #3 & §4):
 * Three columns (带宽 / 效率 / 复杂度) with directional arrows, strictly neutral --c-ink,
 * zero red/green color coding.
 */
export function TradeoffTable({ title, rows }: TradeoffTableProps) {
  return (
    <MathProse>
    <div
      style={{
        margin: '16px 0',
        border: '1px solid var(--c-rule2)',
        borderRadius: 8,
        background: 'var(--c-panel)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          fontSize: 12,
          fontWeight: 500,
          color: 'var(--c-ink)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '4px 12px',
        }}
      >
        <span>工程代价表 · {title}</span>
        <span className="num" style={{ color: 'var(--c-ink3)', fontSize: 11 }}>
          箭头表方向与量级 · 无红绿偏见
        </span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="tradeoff-tbl" style={{ margin: 0 }}>
          <thead>
            <tr>
              <th>手段</th>
              <th>带宽</th>
              <th>效率 / 性能代价</th>
              <th>结构复杂度</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.method}>
                <td>
                  <strong style={{ fontWeight: 500 }}>{r.method}</strong>
                  {r.note && (
                    <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginTop: 2 }}>
                      {r.note}
                    </div>
                  )}
                </td>
                <td className="arrow-cell">{r.bandwidth}</td>
                <td className="arrow-cell">{r.efficiency}</td>
                <td className="arrow-cell">{r.complexity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
      </MathProse>
  );
}
