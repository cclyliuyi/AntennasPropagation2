import { useMemo, useState } from 'react';
import { fieldAt, type Combiner, combineBranches, wavelengthM } from '../../chapters/ch12/channel.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { dbText, fractions, useProbeWindow } from './StreetProbe.tsx';

const methods: Combiner[] = ['SC', 'EGC', 'MRC'];
const descriptions = {
  SC: '只选当前信噪比较高的一路。',
  EGC: '先补偿相位，再等权相加。若一路很弱，它的噪声仍会加入。',
  MRC: '补偿相位，并给幅度更强的一路更大权重。输出信噪比等于两路信噪比之和。',
};

export function StreetBranches({ total, setTotal }: { total: boolean; setTotal: (flag: boolean) => void }) {
  const { street: s, update, preset } = useStreet();
  const [d, setD] = useState(0.25);
  const [method, setMethod] = useState<Combiner>('MRC');
  const lambda = wavelengthM(s);
  const span = Math.min(100, 2 * lambda);
  const [left, right] = useProbeWindow(s.xM, span);
  const scale = total ? 0.5 : 1;
  const { a, b, best, weak, joint } = useMemo(() => {
    const a: number[] = [],
      b: number[] = [];
    let best = 0,
      weak = 0,
      joint = 0;
    const threshold = 10 ** (s.thresholdDb / 10);
    for (let i = 0; i <= 320; i++) {
      const x = left + (span * i) / 320;
      a.push(fieldAt(s, x).power);
      b.push(fieldAt(s, x + d * lambda).power);
      if (a[i] < a[best]) best = i;
      if (a[i] < threshold) {
        weak++;
        if (b[i] < threshold) joint++;
      }
    }
    return { a, b, best, weak, joint };
  }, [s.rays, s.offsetMHz, s.thresholdDb, lambda, left, span, d]);
  const one = fieldAt(s).power;
  const two = fieldAt(s, s.xM + d * lambda).power;
  const combined = combineBranches(one, two, method) * scale;
  const xp = (s.xM - left) / span;
  const y = (p: number) => 20 + (10 - Math.min(10, Math.max(-30, 10 * Math.log10(p)))) * 3.25;
  const trace = (values: number[]) =>
    values.map((p, i) => (i ? 'L' : 'M') + (42 + (400 * i) / 320).toFixed(2) + ',' + y(p).toFixed(2)).join('');
  const bX = 56 + d * 218;
  return (
    <div className="p12-combiner" data-no-math="true">
      <div className="p12-row">
        <button
          type="button"
          className="p12-tiny"
          onClick={() => {
            preset('two');
            setD(0);
          }}
        >
          相向两路 · 天线重合
        </button>
        <button type="button" className="p12-tiny" onClick={() => update({ xM: left + (best * span) / 320 })}>
          让 A 落到谷底
        </button>
        {[0, 0.25, 0.5].map((v) => (
          <button key={v} type="button" aria-pressed={d === v} className="p12-tiny" onClick={() => setD(v)}>
            间距 {v}λ
          </button>
        ))}
        <button type="button" className="p12-tiny" onClick={() => preset('scatter')}>
          换成 16 路散射
        </button>
      </div>
      <div className="p12-grid">
        <div>
          <div className="p12-row" style={{ justifyContent: 'space-between' }}>
            <b style={{ color: '#215b92' }}>A　{dbText(one * scale)}</b>
            <b style={{ color: '#b05022' }}>B　{dbText(two * scale)}</b>
            <b style={{ color: '#6c4794' }}>
              {method}　{dbText(combined)}
            </b>
          </div>
          <svg
            viewBox="0 0 460 182"
            width="100%"
            role="img"
            aria-label="接收机沿街移动，观察 A、B 及合并输出的信噪比"
            style={{ cursor: 'crosshair' }}
            onPointerDown={(e) =>
              update({ xM: left + span * Math.max(0, Math.min(1, (fractions(e).u * 460 - 42) / 400)) })
            }
          >
            {[10, 0, -10, -20, -30].map((db) => (
              <g key={db}>
                <line
                  x1="42"
                  x2="442"
                  y1={y(10 ** (db / 10))}
                  y2={y(10 ** (db / 10))}
                  stroke="#d6dfe7"
                  strokeDasharray="3 3"
                />
                <text x="36" y={y(10 ** (db / 10)) + 4} textAnchor="end" fontSize="11" fill="#445766">
                  {db}
                </text>
              </g>
            ))}
            <path d={trace(a.map((p) => p * scale))} stroke="#215b92" fill="none" strokeWidth="2" />
            <path
              d={trace(b.map((p) => p * scale))}
              stroke="#b05022"
              strokeDasharray="5 3"
              fill="none"
              strokeWidth="2"
            />
            <path
              d={trace(a.map((p, i) => combineBranches(p, b[i], method) * scale))}
              stroke="#6c4794"
              fill="none"
              strokeWidth="2.5"
            />
            <line x1={42 + 400 * xp} x2={42 + 400 * xp} y1={18} y2={153} stroke="#2f3c49" />
            <circle cx={42 + 400 * xp} cy={y(combined)} r="4" stroke="#fff" fill="#6c4794" />
            <text x="42" y="173" fontSize="12" fill="#435465">
              {(100 * left).toFixed(1)} cm
            </text>
            <text x="242" y="173" textAnchor="middle" fontSize="12" fill="#435465">
              沿街移动 A、B →
            </text>
            <text x="442" y="173" textAnchor="end" fontSize="12" fill="#435465">
              {(100 * right).toFixed(1)} cm
            </text>
          </svg>
          <label className="p12-range">
            A 的沿街位置 <b>{(100 * s.xM).toFixed(2)} cm</b>
            <input
              type="range"
              min={left}
              max={right}
              step="any"
              value={s.xM}
              onChange={(e) => update({ xM: +e.target.value })}
            />
          </label>
        </div>
        <div>
          <svg viewBox="0 0 330 76" width="100%" role="img" aria-label="两副天线沿行进方向分开">
            <rect x="12" y="37" width="306" height="31" rx="14" fill="#ecf0f4" stroke="#c8d4df" />
            <path d="M24 53H304" stroke="#fff" strokeDasharray="10 6" strokeWidth="2" />
            <path d="M56 12V59" stroke="#215b92" strokeWidth="5" strokeLinecap="round" />
            <path
              d={`M${bX} 12V59`}
              stroke="#b05022"
              strokeWidth="4"
              strokeDasharray="5 3"
              strokeLinecap="round"
            />
            <text fill="#215b92" x="40" y="24" textAnchor="end" fontSize="15">
              A
            </text>
            <text fill="#b05022" x={bX + 9} y="24" fontSize="15">
              B
            </text>
            {d > 0.32 && (
              <text x={(bX + 56) / 2} y="30" textAnchor="middle" fontSize="12" fill="#33495c">
                {(d * lambda * 100).toFixed(2)} cm
              </text>
            )}
          </svg>
          <label className="p12-range">
            B 与 A 相距{' '}
            <b>
              {d.toFixed(2)}λ · {(100 * d * lambda).toFixed(2)} cm
            </b>
            <input type="range" min={0} max={1} step={0.01} value={d} onChange={(e) => setD(+e.target.value)} />
          </label>
          {s.rays.length === 2 && (
            <label className="p12-range">
              第二路来向 <b>{s.rays[1].angleDeg.toFixed(0)}°</b>
              <input
                type="range"
                min={0}
                max={359}
                step={1}
                value={((s.rays[1].angleDeg % 360) + 360) % 360}
                onChange={(e) => update({ rays: [s.rays[0], { ...s.rays[1], angleDeg: +e.target.value }] })}
              />
            </label>
          )}
          <div className="p12-row">
            {methods.map((key) => (
              <button
                type="button"
                className="p12-tiny"
                key={key}
                aria-pressed={method === key}
                onClick={() => setMethod(key)}
              >
                {key}　{dbText(combineBranches(one, two, key) * scale)}
              </button>
            ))}
          </div>
          <div className="p12-note">{descriptions[method]}</div>
          <div className="p12-row">
            <button type="button" className="p12-tiny" aria-pressed={!total} onClick={() => setTotal(false)}>
              每支路平均相同
            </button>
            <button type="button" className="p12-tiny" aria-pressed={total} onClick={() => setTotal(true)}>
              固定总平均信噪比
            </button>
          </div>
        </div>
      </div>
      <div className="p12-report">
        在窗口的 321 个位置中，按每一路自身的参考功率，A 低于 {s.thresholdDb} dB 有 <strong>{weak} 处</strong>，
        其中两路同时低于门限有 <strong>{joint} 处</strong>。
        {d === 0 ? '重合时两路深谷完全重叠。' : '比较不同间距，找出两副天线一起陷入深谷的位置。'}
        {total ? '图中两路平分 0 dB 的总平均信噪比。' : '图中每支路平均信噪比各取 0 dB。'}
      </div>
      <div className="p12-note">
        仅比较沿街放置的理想探针，假定两路噪声独立、等功率且已知信道相位，忽略互耦。图中 0 dB
        参考由各径功率和给定。下方误码率曲线另用独立瑞利支路作统计对照，不从这 321 个位置外推。
      </div>
    </div>
  );
}
