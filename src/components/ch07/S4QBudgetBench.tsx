import { asTrials, initialBoard } from '../../chapters/ch07/design.ts';
import { analyzePatch } from '../../kernel/patch/index.ts';
import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  SUBSTRATES,
  SUBSTRATE_DISCLAIMER,
  COPPER_SIGMA,
  computeQBudget,
  sweepQBudgetThickness,
  qBudgetContourGrid,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { QBudgetBar } from './QBudgetBar.tsx';
import { MathProse } from '../RichText.tsx';

export interface S4State {
  WMm?: number; LMm?: number;
  f0Ghz: number;
  substrateId: string;
  epsR: number;
  hMm: number;
  tand: number;
  sigma: number;
}

interface S4QBudgetBenchProps {
  state: S4State;
  onChange: (next: S4State) => void;
}

/**
 * S4: Thickness – Permittivity – Bandwidth – Efficiency Trade-off Bench (§7.3, D5, G-07, P6, A5).
 * Features:
 * - Signature 3-segment Q-Budget Loss Bar on top (one visual reads BOTH bandwidth & efficiency)
 * - Substrate presets with manufacturer disclaimer
 * - Left-bottom 4 precision sliders; Right-bottom dual charts (BW & η vs h; εr–h contour map)
 * - Amber surface-wave warning when h/λ₀ > 0.03 + TE1 cutoff frequency readout
 */
export function S4QBudgetBench({ state, onChange }: S4QBudgetBenchProps) {
  const active=useMemo(()=>state.WMm&&state.LMm?analyzePatch(state.WMm,state.LMm,state.epsR,state.hMm):undefined,[state.WMm,state.LMm,state.epsR,state.hMm]);
  const f0Hz = active?.f0Hz ?? state.f0Ghz * 1e9;
  const q = useMemo(
    () => computeQBudget(f0Hz, state.epsR, state.hMm, state.tand, state.sigma, active),
    [f0Hz, state.epsR, state.hMm, state.tand, state.sigma, active],
  );

  const hSweep = useMemo(
    () => sweepQBudgetThickness(f0Hz, state.epsR, state.tand, state.sigma, 0.2, 6.0, 60),
    [f0Hz, state.epsR, state.tand, state.sigma],
  );

  const grid = useMemo(
    () => qBudgetContourGrid(f0Hz, state.tand, state.sigma, 32, 24, 1.5, 12.0, 0.2, 5.0),
    [f0Hz, state.tand, state.sigma],
  );

  // Dual curve chart coordinates (h in [0.2, 6.0])
  const maxFbwChart = Math.max(8, ...hSweep.map((p) => p.fbwPct));
  const mapHX = (h: number) => 34 + ((h - 0.2) / 5.8) * 238;
  const mapFbwY = (fbw: number) => 136 - (Math.min(fbw, maxFbwChart) / maxFbwChart) * 114;
  const mapEtaY = (eta: number) => 136 - (Math.min(100, Math.max(0, eta)) / 100) * 114;

  const fbwPath = hSweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapHX(p.hMm).toFixed(1)} ${mapFbwY(p.fbwPct).toFixed(1)}`).join(' ');
  const etaPath = hSweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapHX(p.hMm).toFixed(1)} ${mapEtaY(p.etaRadPct).toFixed(1)}`).join(' ');

  const selectSub = (id: string) => {
    const sub = SUBSTRATES.find((s) => s.id === id);
    if (!sub) return;
    onChange({
      ...state,
      substrateId: sub.id,
      epsR: sub.epsR,
      hMm: sub.defaultHMm,
      tand: sub.tand,
    });
  };

  // Logarithmic slider mapping for tanδ in [1e-4, 0.05]
  const logTand = Math.log10(Math.max(1e-4, state.tand));

  return (
    <MathProse>
    <div className="sb wide" id="sb-S4">
      <div className="sb-head">
        <span className="sb-id">S4</span>
        <span className="sb-title">厚度—介电常数—带宽—效率权衡台</span>
        <span className="sb-sub">一张损耗条同时读出带宽与效率</span>
        <span className="sp" />
        <span className="model-badge">模型层：谐振器电路 + Q 预算模型</span>
        {q.surfaceWaveWarning && (
          <span className="model-badge warn">
            <AlertTriangle size={11} /> h/λ₀ = {q.hOverLambda0.toFixed(3)} &gt; 0.03（表面波上升 · A5）
          </span>
        )}
      </div>

      {/* Top: Signature Q-Budget Loss Bar */}
      <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--c-rule)' }}>
        <div className="p7-bench">当前 {q.WMm.toFixed(2)} × {q.LMm.toFixed(2)} mm · {q.f0Ghz.toFixed(4)} GHz。调损耗保留板形，改频率、介电常数或厚度会按目标重新计算尺寸。下方扫描曲线均按各点重新设计。</div>
      <QBudgetBar q={q} maxInvQ={0.08} />
      </div>

      {/* Substrate quick presets */}
      <div className="ctrl" style={{ borderBottom: '1px solid var(--c-rule)', background: 'var(--c-sunk)' }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>快速对照板材</span>
        <button type="button" className="ibtn sm" onClick={() => onChange(asTrials(initialBoard).S4)}>恢复薄板</button>
        <button type="button" className="ibtn sm" onClick={() => onChange({ ...state, tand: 0.04 })}>只把 tanδ 改为 0.04</button>
        <div className="seg">
          <button
            type="button"
            aria-pressed={state.substrateId === 'fr4' && state.tand === 0.02 && Math.abs(state.hMm - 1.6) < 0.1}
            onClick={() => onChange({ ...state, substrateId: 'fr4', epsR: 4.4, hMm: 1.6, tand: 0.02 })}
          >
            FR-4 (1.6 mm)
          </button>
          <button
            type="button"
            aria-pressed={state.substrateId === 'fr4' && state.tand === 0.02 && Math.abs(state.hMm - 3.2) < 0.1}
            onClick={() => onChange({ ...state, substrateId: 'fr4', epsR: 4.4, hMm: 3.2, tand: 0.02 })}
          >
            FR-4 加厚 (3.2 mm)
          </button>
          <button
            type="button"
            aria-pressed={state.substrateId === 'ptfe22'}
            onClick={() => selectSub('ptfe22')}
          >
            PTFE 低损耗 (εr=2.2)
          </button>
          <button
            type="button"
            aria-pressed={state.substrateId === 'ceramic102'}
            onClick={() => selectSub('ceramic102')}
          >
            高介电 (εr=10.2)
          </button>
          <button
            type="button"
            aria-pressed={state.substrateId === 'ceramic20'}
            onClick={() => selectSub('ceramic20')}
          >
            GNSS 陶瓷 (εr=20)
          </button>
        </div>
        <span className="sp" />
        <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{SUBSTRATE_DISCLAIMER}</span>
      </div>

      {/* Lower Split: Left Controls + Readouts | Right Dual Charts */}
      <div className="sb-body cols-2" style={{ gridTemplateColumns: 'minmax(290px, 0.92fr) minmax(0, 1.3fr)' }}>
        <div style={{ padding: 16, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grp">
            <div className="grp-t">基片与工作参数</div>
            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>中心频率 f₀</span>
                <b className="num">{state.f0Ghz.toFixed(2)} GHz</b>
              </span>
              <input
                type="range"
                min={0.9}
                max={30}
                step={0.05}
                value={state.f0Ghz}
                onChange={(e) => onChange({ ...state, f0Ghz: parseFloat(e.target.value) })}
              />
            </label>
            <label className="sl" data-tok="amp">
              <span className="lb">
                <span>相对介电常数 εr</span>
                <b className="num">{state.epsR.toFixed(2)}</b>
              </span>
              <input
                type="range"
                min={1.5}
                max={25}
                step={0.1}
                value={state.epsR}
                onChange={(e) => onChange({ ...state, substrateId: 'custom', epsR: parseFloat(e.target.value) })}
              />
            </label>
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>基片厚度 h</span>
                <b className="num">{state.hMm.toFixed(3)} mm</b>
              </span>
              <input
                type="range"
                min={0.1}
                max={6.0}
                step={0.05}
                value={state.hMm}
                onChange={(e) => onChange({ ...state, hMm: parseFloat(e.target.value) })}
              />
            </label>
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>介质损耗角正切 tanδ（对数）</span>
                <b className="num">{state.tand.toFixed(4)}</b>
              </span>
              <input
                type="range"
                min={-4}
                max={-1.3}
                step={0.05}
                value={logTand}
                onChange={(e) =>
                  onChange({
                    ...state,
                    substrateId: 'custom',
                    tand: Number(Math.pow(10, parseFloat(e.target.value)).toPrecision(3)),
                  })
                }
              />
            </label>
            <div className="row" style={{ fontSize: 12 }}>
              <span style={{ color: 'var(--c-ink2)' }}>导体：</span>
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={state.sigma === COPPER_SIGMA}
                  onClick={() => onChange({ ...state, sigma: COPPER_SIGMA })}
                >
                  铜 (5.8×10⁷ S/m)
                </button>
                <button
                  type="button"
                  aria-pressed={state.sigma === 3.5e7}
                  onClick={() => onChange({ ...state, sigma: 3.5e7 })}
                >
                  铝 (3.5×10⁷ S/m)
                </button>
              </div>
            </div>
          </div>

          <div className="ro-list">
            <div className="ro">
              <span className="k">贴片尺寸 W × L</span>
              <span className="v">{q.WMm.toFixed(2)} × {q.LMm.toFixed(2)}<small>mm</small></span>
            </div>
            <div className="ro">
              <span className="k">总品质因数 Q_t</span>
              <span className="v">{q.qT.toFixed(2)}</span>
              <span className="s">Q_rad={q.qRad.toFixed(1)} · Q_d={q.qD.toFixed(0)} · Q_c={q.qC.toFixed(0)}</span>
            </div>
            <div className="ro">
              <span className="k">VSWR ≤ 2 带宽</span>
              <span className="v">{q.fbwPct.toFixed(2)}<small>%</small></span>
              <span className="s">{q.bwMhz.toFixed(1)} MHz</span>
            </div>
            <div className={`ro${q.etaRadPct < 55 ? ' bad' : ' good'}`}>
              <span className="k">辐射效率 η_rad</span>
              <span className="v">{q.etaRadPct.toFixed(1)}<small>%</small></span>
              <span className="s">{q.etaRadDb.toFixed(2)} dB</span>
            </div>
            <div className={`ro${q.surfaceWaveWarning ? ' bad' : ''}`}>
              <span className="k">TE₁ 表面波截止 / h/λ₀</span>
              <span className="v">{q.te1CutoffGhz.toFixed(1)}<small>GHz</small></span>
              <span className="s">h/λ₀ = {q.hOverLambda0.toFixed(4)}（A5 警戒线 0.03）</span>
            </div>
          </div>
        </div>

        {/* Right: Dual Visual Charts */}
        <div style={{ padding: 16, display: 'grid', gap: 14 }}>
          {/* Chart 1: FBW & Efficiency vs h */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 6, color: 'var(--c-ink)' }}>
              ① 带宽（实线蓝）与辐射效率（虚线绿）随基片厚度 h 的变化
            </div>
            <svg viewBox="0 0 300 156" style={{ width: '100%', height: 152, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              <line x1={34} y1={136} x2={272} y2={136} stroke="var(--c-rule2)" />
              <line x1={34} y1={22} x2={34} y2={136} stroke="var(--c-rule2)" />
              <line x1={272} y1={22} x2={272} y2={136} stroke="var(--c-rule2)" />
              <path d={fbwPath} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
              <path d={etaPath} fill="none" stroke="var(--c-ok)" strokeWidth={2} strokeDasharray="5 3" />
              {/* Current h vertical cursor */}
              <line x1={mapHX(state.hMm)} y1={22} x2={mapHX(state.hMm)} y2={136} stroke="var(--c-current)" strokeDasharray="2 2" />
              <circle cx={mapHX(state.hMm)} cy={mapFbwY(q.fbwPct)} r={4} fill="var(--c-beam)" />
              <circle cx={mapHX(state.hMm)} cy={mapEtaY(q.etaRadPct)} r={4} fill="var(--c-ok)" />
              <text x={30} y={28} textAnchor="end" fontSize={9} fill="var(--c-beam)" fontFamily="var(--f-mono)">{maxFbwChart.toFixed(0)}%</text>
              <text x={276} y={28} fontSize={9} fill="var(--c-ok)" fontFamily="var(--f-mono)">100%</text>
              <text x={34} y={149} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0.2 mm</text>
              <text x={153} y={149} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">基片厚度 h (mm)</text>
              <text x={272} y={149} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">6.0 mm</text>
            </svg>
          </div>

          {/* Chart 2: εr - h Bandwidth Contour Heatmap */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 6, color: 'var(--c-ink)' }}>
              ② εr – h 平面带宽热力图（当前 tanδ = {state.tand.toFixed(4)} · 越厚、εr 越低越宽）
            </div>
            <svg viewBox="0 0 300 156" style={{ width: '100%', height: 152, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {Array.from({ length: grid.ny }, (_, j) =>
                Array.from({ length: grid.nx }, (_, i) => {
                  const val = grid.fbwPct[j * grid.nx + i];
                  const t = Math.min(1, val / 6.0);
                  const cw = 234 / grid.nx;
                  const ch = 114 / grid.ny;
                  return (
                    <rect
                      key={`${i}-${j}`}
                      x={38 + i * cw}
                      y={132 - (j + 1) * ch}
                      width={cw + 0.4}
                      height={ch + 0.4}
                      fill={`color-mix(in srgb, var(--c-beam) ${Math.round(8 + t * 84)}%, var(--c-paper))`}
                    />
                  );
                }),
              )}
              {/* Current design crosshair */}
              {state.epsR >= grid.epsMin && state.epsR <= grid.epsMax && state.hMm >= grid.hMinMm && state.hMm <= grid.hMaxMm && (
                <g
                  transform={`translate(${38 + ((state.epsR - grid.epsMin) / (grid.epsMax - grid.epsMin)) * 234}, ${132 - ((state.hMm - grid.hMinMm) / (grid.hMaxMm - grid.hMinMm)) * 114})`}
                >
                  <circle cx={0} cy={0} r={5.5} fill="var(--c-current)" stroke="var(--c-panel)" strokeWidth={1.6} />
                </g>
              )}
              <text x={34} y={24} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">5mm</text>
              <text x={34} y={132} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0.2</text>
              <text x={38} y={148} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">εr=1.5</text>
              <text x={155} y={148} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">相对介电常数 εr</text>
              <text x={272} y={148} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">12.0</text>
            </svg>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="谐振器 Q 值预算模型（Jackson–Alexopoulos 薄基片近似）"
        validity="h / λ₀ ≲ 0.03 时表面波功率占比小；当 h / λ₀ > 0.03 时触发 A5 表面波提示并给出 TE₁ 截止频率。零截止 TM₀ 表面波在厚高介电板上始终存在。"
        formulas={[
          '1/Q_t = 1/Q_rad + 1/Q_d + 1/Q_c',
          '1/Q_rad ≈ √2 × 3.77 [(εr−1)/εr²] (W/L) (h/λ₀)',
          'Q_d = 1/tanδ,  Q_c = h √(π f μ₀ σ)',
          'FBW = 1/(√2 Q_t),  η_rad = Q_t / Q_rad',
        ]}
        metrics={[
          { label: 'Q_rad / Q_d / Q_c', value: `${q.qRad.toFixed(1)} / ${q.qD.toFixed(0)} / ${q.qC.toFixed(0)}` },
          { label: 'Q_t', value: q.qT.toFixed(2) },
          { label: 'FBW', value: `${q.fbwPct.toFixed(2)}% (${q.bwMhz.toFixed(1)} MHz)` },
          { label: 'η_rad', value: `${q.etaRadPct.toFixed(1)}% (${q.etaRadDb.toFixed(2)} dB)` },
        ]}
      />
    </div>
      </MathProse>
  );
}
