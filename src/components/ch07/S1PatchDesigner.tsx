import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Eye } from 'lucide-react';
import {
  SUBSTRATES,
  SUBSTRATE_DISCLAIMER,
  designPatch,
  analyzePatch,
  wrongLengthEstimates,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S1State {
  f0Ghz: number;
  substrateId: string;
  epsR: number;
  hMm: number;
  mode: 'design' | 'analyze';
  manualWMm: number;
  manualLMm: number;
}

interface S1PatchDesignerProps {
  state: S1State;
  onChange: (next: S1State) => void;
  onGateG1Pass?: (guessedL: number) => void;
  g1Passed?: boolean;
}

/**
 * S1: Microstrip Patch Dimension Designer (Transmission-Line Model, §7.1, D1, G1).
 * Features:
 * - True-mm top view + 25 mm 1-yuan coin reference + dashed ΔL fringing halo
 * - Direct draggable length L handle in Analyze / G1 Guess mode
 * - Three common mistakes comparison bar (G-02)
 * - Model-layer badge + h/λ₀ > 0.05 validity alert + A1 ±1–2% accuracy band
 */
export function S1PatchDesigner({
  state,
  onChange,
  onGateG1Pass,
  g1Passed = false,
}: S1PatchDesignerProps) {
  const [g1GuessL, setG1GuessL] = useState<number>(45.0);
  const [g1Revealed, setG1Revealed] = useState<boolean>(false);

  const design = designPatch(state.f0Ghz * 1e9, state.epsR, state.hMm);
  const analyzed = analyzePatch(state.manualWMm, state.manualLMm, state.epsR, state.hMm);
  const wrong = wrongLengthEstimates(state.f0Ghz * 1e9, state.epsR, state.hMm);

  const activeW = state.mode === 'design' ? design.WMm : state.manualWMm;
  const activeL = state.mode === 'design' ? design.LMm : state.manualLMm;
  const activeEpsEff = state.mode === 'design' ? design.epsEff : analyzed.epsEff;
  const activeDL = state.mode === 'design' ? design.dLMm : analyzed.dLMm;
  const activeF0Ghz = state.mode === 'design' ? state.f0Ghz : analyzed.f0Ghz;
  const activeHOverLam = state.mode === 'design' ? design.hOverLambda0 : analyzed.hOverLambda0;
  const activeModelValid = state.mode === 'design' ? design.modelValid : analyzed.modelValid;
  const activeWarning = state.mode === 'design' ? design.modelWarning : analyzed.modelWarning;

  // Check G1 gate: default FR-4 2.45 GHz (er=4.4, h=1.6) & user tuned L within 28.81 ± 0.3 mm after reveal
  const isDefaultFr4 =
    Math.abs(state.epsR - 4.4) < 0.05 && Math.abs(state.hMm - 1.6) < 0.05;
  const g1TargetHit =
    isDefaultFr4 &&
    g1Revealed &&
    Math.abs(activeL - 28.809) <= 0.3 &&
    (state.mode === 'analyze' || Math.abs(state.f0Ghz - 2.45) <= 0.02);

  useEffect(() => {
    if (g1TargetHit && !g1Passed && onGateG1Pass) {
      onGateG1Pass(g1GuessL);
    }
  }, [g1TargetHit, g1Passed, g1GuessL, onGateG1Pass]);

  // True-mm visual scale: fit patch and 25mm coin cleanly inside 360×220 canvas
  const maxSpanMm = Math.max(activeW + 12, activeL + 2 * activeDL + 38, 65);
  const pxPerMm = 210 / maxSpanMm;
  const patchWpx = Math.max(14, activeW * pxPerMm);
  const patchLpx = Math.max(14, activeL * pxPerMm);
  const dLpx = Math.max(2, activeDL * pxPerMm);
  const coinRpx = 12.5 * pxPerMm; // 1 yuan coin diameter = 25 mm

  const cx = 148;
  const cy = 114;

  const selectSubstrate = (id: string) => {
    const sub = SUBSTRATES.find((s) => s.id === id);
    if (!sub) return;
    const d = designPatch(state.f0Ghz * 1e9, sub.epsR, sub.defaultHMm);
    onChange({
      ...state,
      substrateId: sub.id,
      epsR: sub.epsR,
      hMm: sub.defaultHMm,
      manualWMm: Number(d.WMm.toFixed(2)),
      manualLMm: Number(d.LMm.toFixed(2)),
    });
  };

  const bars = [
    { label: '自由空间 λ₀/2（忽略介质）', val: wrong.halfLambda0Mm, color: 'var(--c-approx)' },
    { label: 'c/(2f₀√ε_eff)（忘扣 2ΔL）', val: wrong.noFringeMm, color: 'var(--c-reactive)' },
    { label: 'λ₀/(2√εr)（用 εr 代替 ε_eff）', val: wrong.halfLambdaDMm, color: 'var(--c-phase)' },
    { label: '传输线模型正确值 L', val: wrong.correctLMm, color: 'var(--c-geom)' },
  ];
  const maxBar = Math.max(...bars.map((b) => b.val), 1);

  return (
    <MathProse>
    <div className="sb wide" id="sb-S1">
      <div className="sb-head">
        <span className="sb-id">S1</span>
        <span className="sb-title">贴片尺寸设计器（毫米级真实比例）</span>
        <span className="sb-sub">W → ε_eff → ΔL → L</span>
        <span className="sp" />
        <span className="model-badge">模型层：传输线模型</span>
        {!activeModelValid && (
          <span className="model-badge warn">
            <AlertTriangle size={11} /> h/λ₀ = {activeHOverLam.toFixed(3)} &gt; 0.05
          </span>
        )}
        <div className="seg" role="group" aria-label="S1 模式切换">
          <button
            type="button"
            aria-pressed={state.mode === 'design'}
            onClick={() => onChange({ ...state, mode: 'design' })}
          >
            设计模式（f₀ → 尺寸）
          </button>
          <button
            type="button"
            aria-pressed={state.mode === 'analyze'}
            onClick={() =>
              onChange({
                ...state,
                mode: 'analyze',
                manualWMm: Number(design.WMm.toFixed(2)),
                manualLMm: Number(design.LMm.toFixed(2)),
              })
            }
          >
            分析模式（调 L/W → f₀）
          </button>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => {
            const d0 = designPatch(2.45e9, 4.4, 1.6);
            onChange({
              f0Ghz: 2.45,
              substrateId: 'fr4',
              epsR: 4.4,
              hMm: 1.6,
              mode: 'design',
              manualWMm: Number(d0.WMm.toFixed(2)),
              manualLMm: Number(d0.LMm.toFixed(2)),
            });
          }}
        >
          <RotateCcw size={12} /> 默认 FR-4
        </button>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S1PatchDesigner}
        variant="sandbox"
        liveStatus={`中心频率 ${state.f0Ghz.toFixed(2)} GHz · 基片 εᵣ = ${state.epsR.toFixed(2)}, h = ${state.hMm.toFixed(2)} mm · 贴片尺寸 L = ${design.LMm.toFixed(1)} mm × W = ${design.WMm.toFixed(1)} mm`}
      />

      {/* Substrate quick presets */}
      <div className="ctrl" style={{ borderBottom: '1px solid var(--c-rule)', background: 'var(--c-sunk)' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink2)', fontWeight: 500 }}>基片库：</span>
        <div className="seg">
          {SUBSTRATES.map((sub) => (
            <button
              key={sub.id}
              type="button"
              aria-pressed={state.substrateId === sub.id}
              onClick={() => selectSubstrate(sub.id)}
            >
              {sub.shortName}
            </button>
          ))}
        </div>
        <span className="sp" />
        <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{SUBSTRATE_DISCLAIMER}</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: 16, display: 'grid', gap: 14 }}>
          {/* True-mm top-view SVG with 1-yuan coin & ΔL fringing halo */}
          <svg
            viewBox="0 0 380 230"
            style={{
              width: '100%',
              height: 'auto',
              background: 'var(--c-sunk)',
              borderRadius: 6,
              border: '1px solid var(--c-rule)',
            }}
            role="img"
            aria-label={`贴片真实比例俯视图：L=${activeL.toFixed(2)} mm，W=${activeW.toFixed(2)} mm，旁边对照直径 25 mm 的 1 元硬币`}
          >
            {/* 10 mm background grid */}
            <defs>
              <pattern
                id="s1-mm-grid"
                width={Math.max(8, 10 * pxPerMm)}
                height={Math.max(8, 10 * pxPerMm)}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${Math.max(8, 10 * pxPerMm)} 0 L 0 0 0 ${Math.max(8, 10 * pxPerMm)}`}
                  fill="none"
                  stroke="var(--c-rule)"
                  strokeWidth={0.7}
                />
              </pattern>
            </defs>
            <rect x={0} y={0} width={380} height={230} fill="url(#s1-mm-grid)" />

            {/* Ground substrate outline */}
            <rect
              x={cx - patchLpx / 2 - dLpx - 18}
              y={cy - patchWpx / 2 - 18}
              width={patchLpx + 2 * dLpx + 36}
              height={patchWpx + 36}
              rx={3}
              fill="var(--c-medium-3)"
              fillOpacity={0.32}
              stroke="var(--c-rule2)"
              strokeDasharray="4 3"
            />

            {/* Dashed ΔL electrical extension halo */}
            <rect
              x={cx - patchLpx / 2 - dLpx}
              y={cy - patchWpx / 2}
              width={patchLpx + 2 * dLpx}
              height={patchWpx}
              fill="color-mix(in srgb, var(--c-efield) 10%, transparent)"
              stroke="var(--c-efield)"
              strokeWidth={1.3}
              strokeDasharray="4 2"
            />

            {/* Physical Copper Patch */}
            <rect
              x={cx - patchLpx / 2}
              y={cy - patchWpx / 2}
              width={patchLpx}
              height={patchWpx}
              fill="color-mix(in srgb, var(--c-geom) 24%, var(--c-panel))"
              stroke="var(--c-ink)"
              strokeWidth={1.6}
            />

            {/* Radiating edges highlight */}
            <line
              x1={cx - patchLpx / 2}
              y1={cy - patchWpx / 2}
              x2={cx - patchLpx / 2}
              y2={cy + patchWpx / 2}
              stroke="var(--c-hfield)"
              strokeWidth={3}
            />
            <line
              x1={cx + patchLpx / 2}
              y1={cy - patchWpx / 2}
              x2={cx + patchLpx / 2}
              y2={cy + patchWpx / 2}
              stroke="var(--c-hfield)"
              strokeWidth={3}
            />

            {/* Dimension callouts */}
            <text x={cx} y={cy - 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              L = {activeL.toFixed(2)} mm
            </text>
            <text x={cx} y={cy + 13} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              W = {activeW.toFixed(2)} mm
            </text>
            <text x={cx} y={cy + patchWpx / 2 + 14} textAnchor="middle" fontSize={10} fill="var(--c-efield)" fontFamily="var(--f-mono)">
              虚线外扩 ΔL = {activeDL.toFixed(3)} mm（每端）
            </text>

            {/* 1-Yuan Coin (25 mm diameter) real-scale reference */}
            <g transform="translate(316, 114)">
              <circle
                cx={0}
                cy={0}
                r={Math.min(54, Math.max(8, coinRpx))}
                fill="color-mix(in srgb, var(--c-ink) 8%, var(--c-panel))"
                stroke="var(--c-ink2)"
                strokeWidth={1.2}
                strokeDasharray="3 2"
              />
              <text x={0} y={-2} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-ui)">
                1元硬币
              </text>
              <text x={0} y={11} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                ⌀ 25 mm
              </text>
            </g>

            {/* Scale bar */}
            <g transform="translate(14, 212)">
              <line x1={0} y1={0} x2={Math.max(12, 10 * pxPerMm)} y2={0} stroke="var(--c-ink)" strokeWidth={1.8} />
              <line x1={0} y1={-4} x2={0} y2={4} stroke="var(--c-ink)" strokeWidth={1.2} />
              <line x1={Math.max(12, 10 * pxPerMm)} y1={-4} x2={Math.max(12, 10 * pxPerMm)} y2={4} stroke="var(--c-ink)" strokeWidth={1.2} />
              <text x={Math.max(12, 10 * pxPerMm) + 6} y={4} fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                10 mm（1:1 同比例参照）
              </text>
            </g>
          </svg>

          {/* G1 Interactive Guess-then-Reveal Bar */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 6,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                G1 思考预测：估算 2.45 GHz FR-4 微带贴片的谐振长度 L
              </span>
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setG1Revealed(true);
                  onChange({ ...state, mode: 'analyze', f0Ghz: 2.45, substrateId: 'fr4', epsR: 4.4, hMm: 1.6, manualWMm: 37.23, manualLMm: g1GuessL });
                }}
              >
                <Eye size={12} /> {g1Revealed ? '已记录猜测 · 用下方 L 滑块微调到 28.81±0.3 mm' : '锁定直觉并揭晓公式答案'}
              </button>
            </div>
            {!g1Revealed ? (
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>我的直觉猜测 L</span>
                  <b className="num">{g1GuessL.toFixed(1)} mm</b>
                </span>
                <input
                  type="range"
                  min={15}
                  max={70}
                  step={0.5}
                  value={g1GuessL}
                  onChange={(e) => setG1GuessL(parseFloat(e.target.value))}
                />
              </label>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
                  你的直觉猜测：<strong className="num">{g1GuessL.toFixed(1)} mm</strong>
                  　→　公式正确值：<strong className="num c-geom">28.81 mm</strong>
                  （当前分析长度 <strong className="num">{activeL.toFixed(2)} mm</strong>，谐振 <strong className="num">{activeF0Ghz.toFixed(3)} GHz</strong>）
                </div>
              </div>
            )}
          </div>

          {/* Three common mistakes comparison bar (G-02) */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>
              三种常见错误估算 vs 传输线模型正确值（{state.f0Ghz.toFixed(2)} GHz, εr={state.epsR.toFixed(2)}）
            </div>
            {bars.map((b) => (
              <div key={b.label} style={{ display: 'grid', gridTemplateColumns: '175px 1fr 68px', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>{b.label}</span>
                <div style={{ height: 10, background: 'var(--c-sunk)', borderRadius: 3, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${(b.val / maxBar) * 100}%`,
                      height: '100%',
                      background: b.color,
                      borderRadius: 3,
                    }}
                  />
                </div>
                <span className="num" style={{ fontSize: 12, textAlign: 'right' }}>{b.val.toFixed(2)} mm</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Controls & Step-by-Step Readouts */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">输入参数（毫米优先）</div>
            {state.mode === 'design' ? (
              <label className="sl" data-tok="phase">
                <span className="lb">
                  <span>目标谐振频率 f₀</span>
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
            ) : (
              <>
                <label className="sl" data-tok="geom">
                  <span className="lb">
                    <span>物理长度 L（谐振边）</span>
                    <b className="num">{state.manualLMm.toFixed(2)} mm</b>
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={70}
                    step={0.05}
                    value={state.manualLMm}
                    onChange={(e) => onChange({ ...state, manualLMm: parseFloat(e.target.value) })}
                  />
                </label>
                <label className="sl" data-tok="geom">
                  <span className="lb">
                    <span>物理宽度 W（辐射边长）</span>
                    <b className="num">{state.manualWMm.toFixed(2)} mm</b>
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={80}
                    step={0.05}
                    value={state.manualWMm}
                    onChange={(e) => onChange({ ...state, manualWMm: parseFloat(e.target.value) })}
                  />
                </label>
              </>
            )}

            <label className="sl" data-tok="amp">
              <span className="lb">
                <span>相对介电常数 εr</span>
                <b className="num">{state.epsR.toFixed(2)}</b>
              </span>
              <input
                type="range"
                min={1.05}
                max={25}
                step={0.05}
                value={state.epsR}
                onChange={(e) =>
                  onChange({ ...state, substrateId: 'custom', epsR: parseFloat(e.target.value) })
                }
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
          </div>

          <div className="grp">
            <div className="grp-t">逐步计算读数（A1 精度带 ±1–2%）</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">① 贴片宽度 W</span>
                <span className="v">{activeW.toFixed(3)}<small>mm</small></span>
                <span className="s">电尺寸 {(activeW / design.lambda0Mm).toFixed(3)} λ₀</span>
              </div>
              <div className="ro">
                <span className="k">② 有效介电常数 ε_eff</span>
                <span className="v">{activeEpsEff.toFixed(4)}</span>
                <span className="s">介于空气 1 与基片 {state.epsR.toFixed(2)} 之间</span>
              </div>
              <div className="ro">
                <span className="k">③ 单端边缘延伸 ΔL</span>
                <span className="v">{activeDL.toFixed(4)}<small>mm</small></span>
                <span className="s">≈ {(activeDL / Math.max(state.hMm, 1e-6)).toFixed(2)} h</span>
              </div>
              <div className="ro">
                <span className="k">④ 物理长度 L</span>
                <span className="v c-geom">{activeL.toFixed(3)}<small>mm</small></span>
                <span className="s">
                  L / λ_d = {(activeL / (design.lambda0Mm / Math.sqrt(activeEpsEff))).toFixed(3)} · 等效 L_e = {(activeL + 2 * activeDL).toFixed(2)} mm
                </span>
              </div>
              <div className="ro">
                <span className="k">预测谐振频率 f₀</span>
                <span className="v">{activeF0Ghz.toFixed(3)}<small>GHz</small></span>
                <span className="s">
                  A1 模型置信带 ±1.5%：[{(activeF0Ghz * 0.985).toFixed(3)}, {(activeF0Ghz * 1.015).toFixed(3)}] GHz
                </span>
              </div>
              <div className={`ro${!activeModelValid ? ' bad' : ''}`}>
                <span className="k">基片电厚度 h / λ₀</span>
                <span className="v">{activeHOverLam.toFixed(4)}</span>
                <span className="s">{activeModelValid ? '≤ 0.05，薄基片模型有效' : '超出 0.05 上限，须全波仿真'}</span>
              </div>
            </div>
          </div>

          {activeWarning && (
            <div style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid var(--c-warn)', color: 'var(--c-warn)', fontSize: 12, lineHeight: '19px' }}>
              <AlertTriangle size={12} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
              {activeWarning}
            </div>
          )}
        </div>
      </div>

      <KernelPeek
        modelName="传输线模型（Hammerstad 有效介电常数 + 边缘延伸近似）"
        validity="h / λ₀ ≲ 0.05 且 W / h > 1 的单层矩形微带贴片；谐振频率估算精度约 ±1%–2%。模型估算，打样前须全波仿真与实测调谐。"
        formulas={[
          'W = (c / 2f₀) √[2 / (εr + 1)]',
          'ε_eff = (εr+1)/2 + [(εr−1)/2] (1 + 12h/W)^(-1/2)',
          'ΔL = 0.412 h [(ε_eff+0.3)(W/h+0.264)] / [(ε_eff−0.258)(W/h+0.8)]',
          'L = c / (2 f₀ √ε_eff) − 2ΔL',
        ]}
        metrics={[
          { label: 'W', value: `${activeW.toFixed(3)} mm` },
          { label: 'L', value: `${activeL.toFixed(3)} mm` },
          { label: 'ε_eff', value: activeEpsEff.toFixed(4) },
          { label: 'ΔL', value: `${activeDL.toFixed(4)} mm` },
          { label: 'h / λ₀', value: activeHOverLam.toFixed(4) },
        ]}
      />
    </div>
      </MathProse>
  );
}
