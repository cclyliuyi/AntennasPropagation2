import { useMemo, useState } from 'react';
import { RefreshCw, ArrowDownToLine } from 'lucide-react';
import {
  type ModulationId,
  evaluateBer,
  monteCarloBer,
  snrForTargetBerDb,
} from '../../kernel/channel/ber';
import { type QuadrantId } from '../../kernel/channel/tdl';
import { MathProse } from '../RichText.tsx';

interface S6AntiFadingToolboxProps {
  activeQuadrant?: QuadrantId;
  activeDiversityAvailable?: Array<'space' | 'frequency' | 'time' | 'polarization'>;
  onWriteToBudget?: (payload: { lossDb: number; label: string; source: string }) => void;
}

const TARGET_BERS = [1e-2, 1e-3, 1e-4, 1e-5];
const DIVERSITY_CARDS: Array<{
  id: 'space' | 'frequency' | 'time' | 'polarization';
  title: string;
  need: string;
  echo: string;
}> = [
  { id: 'space', title: '空间分集', need: '天线间距 d ≥ 0.5λ (散射环境)', echo: '↩ 第 5 / 8 章 MIMO' },
  { id: 'frequency', title: '频率分集', need: '跳频/子载波间距 Δf > B_c（需频率选择性）', echo: '↩ S3 相干带宽' },
  { id: 'time', title: '时间分集', need: '交织深度 > T_c（需时变快衰落）', echo: '↩ S4 相干时间' },
  { id: 'polarization', title: '极化分集', need: '双正交极化（不占额外横向空间）', echo: '↩ 第 3 / 8 章' },
];

export function S6AntiFadingToolbox({
  activeQuadrant = 'selective_slow',
  activeDiversityAvailable = ['space', 'polarization', 'frequency'],
  onWriteToBudget,
}: S6AntiFadingToolboxProps) {
  const [targetBer, setTargetBer] = useState(1e-3);
  const [mrcL, setMrcL] = useState(4);
  const [ricianKDb, setRicianKDb] = useState(6);
  const [modulation, setModulation] = useState<ModulationId>('bpsk');
  const [axisMode, setAxisMode] = useState<'per_branch' | 'total'>('per_branch');
  const [seed, setSeed] = useState(101);
  const [writtenMsg, setWrittenMsg] = useState('');

  const snrMin = -5;
  const snrMax = 40;
  const w = 520;
  const h = 290;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const pW = w - padL - padR;
  const pH = h - padT - padB;

  const mapX = (snr: number) => padL + ((snr - snrMin) / (snrMax - snrMin)) * pW;
  const mapY = (ber: number) => {
    const lg = Math.max(-6, Math.min(0, Math.log10(Math.max(1e-8, ber))));
    return padT + ((0 - lg) / 6) * pH;
  };

  const curves = useMemo(() => {
    const build = (fn: (snr: number) => number) => {
      const pts: string[] = [];
      for (let snr = snrMin; snr <= snrMax; snr += 0.5) {
        const b = fn(snr);
        if (b < 5e-7) continue;
        pts.push(`${pts.length === 0 ? 'M' : 'L'}${mapX(snr).toFixed(1)},${mapY(b).toFixed(1)}`);
      }
      return pts.join(' ');
    };

    return {
      awgn: build((s) => evaluateBer({ curve: 'awgn', snrDb: s, modulation })),
      rayleigh: build((s) => evaluateBer({ curve: 'rayleigh', snrDb: s, modulation })),
      rician: build((s) => evaluateBer({ curve: 'rician', snrDb: s, kDb: ricianKDb, modulation })),
      mrc2: build((s) => evaluateBer({ curve: 'mrc', snrDb: s, L: 2, modulation, axisMode })),
      mrcActive: build((s) => evaluateBer({ curve: 'mrc', snrDb: s, L: mrcL, modulation, axisMode })),
      sc2: build((s) => evaluateBer({ curve: 'sc', snrDb: s, L: 2, modulation, axisMode })),
    };
  }, [modulation, ricianKDb, mrcL, axisMode]);

  // Seeded Monte Carlo verification points (Iron Rule #1, BPSK reference)
  const mcPoints = useMemo(() => {
    const snrList = [0, 5, 10, 15, 20, 25];
    const nBits = 12000;
    const rayPts = snrList.map((s, i) => ({
      snr: s,
      ...monteCarloBer({ seed: seed + i * 17, curve: 'rayleigh', snrDb: s, nBits }),
    }));
    const mrcPts = snrList
      .filter((s) => s <= 15)
      .map((s, i) => ({
        snr: s,
        ...monteCarloBer({ seed: seed + 500 + i * 19, curve: 'mrc', snrDb: s, L: mrcL, nBits, axisMode }),
      }));
    return { rayPts, mrcPts, nBits };
  }, [seed, mrcL, axisMode]);

  const snrAwgn = snrForTargetBerDb({ targetBer, curve: 'awgn', modulation });
  const snrRay = snrForTargetBerDb({ targetBer, curve: 'rayleigh', modulation });
  const snrMrc = snrForTargetBerDb({ targetBer, curve: 'mrc', L: mrcL, modulation, axisMode });
  const snrRic = snrForTargetBerDb({ targetBer, curve: 'rician', kDb: ricianKDb, modulation });
  const rayPenaltyDb = snrRay - snrAwgn;
  const mrcSavingDb = snrRay - snrMrc;
  const residualFadeMarginDb = Math.max(0, snrMrc - snrAwgn);

  const handleWrite = () => {
    onWriteToBudget?.({
      lossDb: residualFadeMarginDb,
      label: `抗衰落余量 (MRC L=${mrcL}, BER=${targetBer.toExponential(0)})`,
      source: `ch12.S6 (${axisMode === 'per_branch' ? '每支路SNR' : '总SNR归一化'})`,
    });
    setWrittenMsg(`已写入 −${residualFadeMarginDb.toFixed(1)} dB（较单天线节省 ${mrcSavingDb.toFixed(1)} dB）`);
  };

  return (
    <MathProse>
    <div className="sandbox-card" id="sandbox-S6">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S6 · 抗衰落与分集工具箱</span>
          <h4 className="sandbox-title">把误码率瀑布从 1/SNR 扳回 1/SNR^L：理论解析曲线 + 蒙特卡洛比特实测</h4>
        </div>
        <div className="sandbox-actions">
          <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 换一组 (#{seed})
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleWrite}>
            <ArrowDownToLine size={13} /> 写入瀑布图
          </button>
        </div>
      </div>

      <div className="ch12-s6-grid" style={{ gap: 14 }}>
        {/* Left: Log-Y BER vs SNR */}
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
              误码率 BER vs 平均信噪比（{axisMode === 'per_branch' ? '每支路 SNR' : '总功率归一化 SNR'}）
            </span>
            <span style={{ fontSize: '0.71rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
              MC 实测点: {mcPoints.nBits.toLocaleString()} bits/点 · 种子 #{seed}
            </span>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Y grid 10^0 .. 10^-6 */}
            {[0, -1, -2, -3, -4, -5, -6].map((p) => {
              const y = mapY(Math.pow(10, p));
              return (
                <g key={p}>
                  <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--c-line)" strokeDasharray="3,3" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                    10^{p}
                  </text>
                </g>
              );
            })}
            {/* X grid */}
            {[-5, 0, 5, 10, 15, 20, 25, 30, 35, 40].map((s) => (
              <g key={s}>
                <line x1={mapX(s)} y1={padT} x2={mapX(s)} y2={padT + pH} stroke="var(--c-line)" strokeOpacity="0.5" />
                <text x={mapX(s)} y={h - 16} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                  {s}
                </text>
              </g>
            ))}

            {/* Target BER horizontal line + Gain arrow */}
            <line
              x1={padL}
              y1={mapY(targetBer)}
              x2={w - padR}
              y2={mapY(targetBer)}
              stroke="var(--c-ok)"
              strokeWidth="1.2"
              strokeDasharray="5,3"
            />
            {snrRay <= snrMax && snrMrc <= snrMax && mrcL > 1 && (
              <g>
                <line
                  x1={mapX(snrMrc)}
                  y1={mapY(targetBer)}
                  x2={mapX(snrRay)}
                  y2={mapY(targetBer)}
                  stroke="var(--c-ok)"
                  strokeWidth="2.8"
                />
                <text
                  x={(mapX(snrMrc) + mapX(snrRay)) / 2}
                  y={mapY(targetBer) - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--c-ok)"
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                >
                  省 {mrcSavingDb.toFixed(1)} dB
                </text>
              </g>
            )}

            {/* Theoretical Curves */}
            <path d={curves.awgn} fill="none" stroke="var(--c-approx)" strokeWidth="1.6" strokeDasharray="5,3" />
            <path d={curves.rayleigh} fill="none" stroke="var(--c-warn)" strokeWidth="2.2" />
            <path d={curves.rician} fill="none" stroke="var(--c-amp)" strokeWidth="1.8" />
            <path d={curves.sc2} fill="none" stroke="var(--c-phase)" strokeWidth="1.4" strokeDasharray="3,3" />
            <path d={curves.mrc2} fill="none" stroke="var(--c-beam)" strokeWidth="1.5" strokeOpacity="0.55" />
            <path d={curves.mrcActive} fill="none" stroke="var(--c-beam)" strokeWidth="2.5" />

            {/* Monte Carlo Sample Dots (shown for BPSK/QPSK) */}
            {modulation !== 'qam16' &&
              mcPoints.rayPts.map((pt) =>
                pt.ber >= 1e-6 ? (
                  <circle
                    key={`r-${pt.snr}`}
                    cx={mapX(pt.snr)}
                    cy={mapY(pt.ber)}
                    r={3.2}
                    fill="var(--c-surface)"
                    stroke="var(--c-warn)"
                    strokeWidth="1.6"
                  />
                ) : null,
              )}
            {modulation !== 'qam16' &&
              mcPoints.mrcPts.map((pt) =>
                pt.ber >= 1e-6 ? (
                  <circle
                    key={`m-${pt.snr}`}
                    cx={mapX(pt.snr)}
                    cy={mapY(pt.ber)}
                    r={3.2}
                    fill="var(--c-surface)"
                    stroke="var(--c-beam)"
                    strokeWidth="1.6"
                  />
                ) : null,
              )}

            {/* Legend */}
            <g transform={`translate(${w - 178}, ${padT + 8})`}>
              <rect width="156" height="92" rx="6" fill="var(--c-surface)" fillOpacity="0.92" stroke="var(--c-line)" />
              {[
                { label: 'AWGN 无衰落基线', color: 'var(--c-approx)', dash: '4,2' },
                { label: '瑞利 L=1 (实线+圆点)', color: 'var(--c-warn)', dash: undefined },
                { label: `莱斯 K=${ricianKDb} dB`, color: 'var(--c-amp)', dash: undefined },
                { label: `MRC L=${mrcL} (实线+圆点)`, color: 'var(--c-beam)', dash: undefined },
                { label: 'SC 选择合并 L=2', color: 'var(--c-phase)', dash: '3,2' },
              ].map((item, idx) => (
                <g key={item.label} transform={`translate(8, ${14 + idx * 16})`}>
                  <line x1={0} y1={0} x2={16} y2={0} stroke={item.color} strokeWidth="2" strokeDasharray={item.dash} />
                  <text x={22} y={3.5} fontSize="9.5" fill="var(--c-ink)">{item.label}</text>
                </g>
              ))}
            </g>

            <text x={padL + pW / 2} y={h - 2} textAnchor="middle" fontSize="10" fill="var(--c-ink-2)">
              {axisMode === 'per_branch' ? '每支路平均 SNR (dB)' : '总接收平均 SNR = L × 每支路 SNR (dB)'}
            </text>
          </svg>
        </div>

        {/* Right: Controls + Readouts + 4 Diversity Source Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>调制:</span>
              {(['bpsk', 'qpsk', 'qam16'] as ModulationId[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip-btn ${modulation === m ? 'active' : ''}`}
                  onClick={() => setModulation(m)}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>目标 BER:</span>
              {TARGET_BERS.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`chip-btn ${targetBer === b ? 'active' : ''}`}
                  onClick={() => setTargetBer(b)}
                >
                  10^{Math.round(Math.log10(b))}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="ctrl-label">
                <span>MRC 支路数 L = <strong>{mrcL}</strong></span>
                <input type="range" min={1} max={8} step={1} value={mrcL} onChange={(e) => setMrcL(Number(e.target.value))} />
              </label>
              <label className="ctrl-label">
                <span>莱斯 K = <strong>{ricianKDb} dB</strong></span>
                <input type="range" min={0} max={15} step={1} value={ricianKDb} onChange={(e) => setRicianKDb(Number(e.target.value))} />
              </label>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>横轴基准 (防误区 M6):</span>
              <button
                type="button"
                className={`chip-btn ${axisMode === 'per_branch' ? 'active' : ''}`}
                onClick={() => setAxisMode('per_branch')}
              >
                每支路 SNR（含阵列增益）
              </button>
              <button
                type="button"
                className={`chip-btn ${axisMode === 'total' ? 'active' : ''}`}
                onClick={() => setAxisMode('total')}
              >
                总 SNR 归一化（纯分集斜率）
              </button>
            </div>
          </div>

          {/* Numeric Readout */}
          <div className="card" style={{ padding: '10px 12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            <div>
              <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>单路瑞利衰落代价 (BER={targetBer.toExponential(0)})</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--c-warn)' }}>
                +{rayPenaltyDb.toFixed(1)} dB
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
                AWGN {snrAwgn.toFixed(1)} → 瑞利 {snrRay.toFixed(1)} dB
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>MRC L={mrcL} 节省衰落余量</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--c-ok)' }}>
                −{mrcSavingDb.toFixed(1)} dB
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
                需 {snrMrc.toFixed(1)} dB · 莱斯(K={ricianKDb}) {snrRic.toFixed(1)} dB
              </div>
            </div>
          </div>

          {/* 4 Diversity Source Cards linked to S5 Quadrant */}
          <div className="card" style={{ padding: '10px 12px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, marginBottom: 6 }}>
              四种独立分集来源（随 S5 当前象限联动高亮：{activeQuadrant.replace('_', ' / ')}）
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
              {DIVERSITY_CARDS.map((card) => {
                const avail = activeDiversityAvailable.includes(card.id);
                return (
                  <div
                    key={card.id}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 6,
                      border: `1px solid ${avail ? 'var(--c-beam)' : 'var(--c-line)'}`,
                      background: avail ? 'var(--c-surface)' : 'var(--c-surface-2)',
                      opacity: avail ? 1 : 0.55,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700 }}>
                      <span>{card.title}</span>
                      <span style={{ color: avail ? 'var(--c-ok)' : 'var(--c-ink-3)', fontSize: '0.68rem' }}>
                        {avail ? '可用' : '受限'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.69rem', color: 'var(--c-ink-2)', marginTop: 2 }}>{card.need}</div>
                    <div style={{ fontSize: '0.67rem', color: 'var(--c-ink-3)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                      {card.echo}
                    </div>
                  </div>
                );
              })}
            </div>
            {writtenMsg && (
              <div style={{ marginTop: 6, fontSize: '0.74rem', color: 'var(--c-ok)', fontFamily: 'var(--font-mono)' }}>
                ✓ {writtenMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
