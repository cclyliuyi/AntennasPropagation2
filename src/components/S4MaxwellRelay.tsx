import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, StepForward } from 'lucide-react';
import {
  ETA0,
  SheetSourceKind,
  sheetFullWave,
  sheetQuasiStatic,
  FDTD1D,
} from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { useElementVisible } from '../hooks/useElementVisible.ts';

export interface S4State {
  source: SheetSourceKind;
  mode: 'run' | 'stepwise';
  displacementOn: boolean;
  overlayBoth: boolean;
  probeX: number; // 0..6 lambda
}

interface S4MaxwellRelayProps {
  state: S4State;
  onChange: (next: Partial<S4State>) => void;
}

export const S4MaxwellRelay = memo(function S4MaxwellRelay({ state, onChange }: S4MaxwellRelayProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const [tPeriod, setTPeriod] = useState(2.2);
  const [playing, setPlaying] = useState(true);
  const [highlightRow, setHighlightRow] = useState<'none' | 'faraday' | 'ampere'>('none');
  const [fdtdTick, setFdtdTick] = useState(0);
  const fdtdRef = useRef<FDTD1D>(new FDTD1D(state.source, 6, 20, 1));
  const tPeriodRef = useRef<number>(2.2);
  tPeriodRef.current = tPeriod;

  // Rebuild FDTD when source changes
  useEffect(() => {
    const sim = new FDTD1D(state.source, 6, 20, 1);
    for (let i = 0; i < 40; i++) sim.stepFull();
    fdtdRef.current = sim;
    setFdtdTick((v) => v + 1);
    setHighlightRow('none');
  }, [state.source]);

  // Continuous run mode animation (paused offscreen, throttled ~30fps)
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (state.mode !== 'run' || !playing || !isVisible || reduced) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * 0.55;
      last = now;
      const next = tPeriodRef.current + dt;
      tPeriodRef.current = next > 6.5 ? 0 : next;
      if (now - lastCommit >= 33) {
        lastCommit = now;
        setTPeriod(tPeriodRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state.mode, playing, isVisible]);

  const doHalfStep = () => {
    const which = fdtdRef.current.stepNextHalf();
    setHighlightRow(which);
    setFdtdTick((v) => v + 1);
    window.setTimeout(() => setHighlightRow('none'), 350);
  };

  // Sample field arrays for rendering (49 arrow positions across [-6λ, +6λ], step 0.25λ)
  const samples = useMemo(() => {
    const sim = fdtdRef.current;
    const tNow = state.mode === 'stepwise' ? sim.timePeriod : tPeriod;
    const xs: number[] = [];
    const eMain: number[] = [];
    const hMain: number[] = [];
    const eQS: number[] = [];
    const hQS: number[] = [];

    const nArrows = 49;
    for (let i = 0; i < nArrows; i++) {
      const x = -6 + (i / (nArrows - 1)) * 12;
      xs.push(x);

      let fullE = 0;
      let fullH = 0;
      if (state.mode === 'stepwise') {
        const idxE = Math.max(0, Math.min(sim.nx - 1, Math.round(x / sim.dx + sim.i0)));
        const idxH = Math.max(0, Math.min(sim.nx - 2, Math.round(x / sim.dx + sim.i0 - 0.5)));
        fullE = sim.ey[idxE];
        fullH = sim.hz[idxH];
      } else {
        const fw = sheetFullWave(x, tNow, state.source, 1);
        fullE = fw.ey;
        fullH = fw.hz;
      }

      const qs = sheetQuasiStatic(x, tNow, state.source, 1);
      eQS.push(qs.ey);
      hQS.push(qs.hz);

      if (state.displacementOn) {
        eMain.push(fullE);
        hMain.push(fullH);
      } else {
        eMain.push(qs.ey);
        hMain.push(qs.hz);
      }
    }

    const probeFull = sheetFullWave(state.probeX, tNow, state.source, 1);
    const probeQS = sheetQuasiStatic(state.probeX, tNow, state.source, 1);
    const phaseLagDeg = 360 * Math.abs(state.probeX);

    return { xs, eMain, hMain, eQS, hQS, tNow, probeFull, probeQS, phaseLagDeg };
  }, [state.mode, state.source, state.displacementOn, state.probeX, tPeriod, fdtdTick]);

  const toX = (xLam: number) => 36 + ((xLam + 6) / 12) * 668;
  const maxE = 0.5 * ETA0; // 188.365 V/m
  const maxH = 0.5; // 0.5 A/m

  return (
    <MathProse>
    <div className="sb" id="sb-S4" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S4</span>
        <span className="sb-title">一维麦克斯韦接力</span>
        <span className="sb-sub">关闭位移电流项，观察电磁波如何退化为无辐射的准静态场</span>
        <span className="sp" />
        <span className="fwd-tag">▶ 第 2 / 9 章：三维波动与传播</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: '12px 16px' }}>
          <svg viewBox="0 0 740 326" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Top row background: Ey (Faraday highlights E or Ampere highlights E) */}
            <rect
              x={16}
              y={10}
              width={708}
              height={138}
              rx={6}
              fill={
                highlightRow === 'ampere'
                  ? 'color-mix(in srgb, var(--c-efield) 12%, var(--c-paper))'
                  : 'var(--c-paper)'
              }
              stroke={highlightRow === 'ampere' ? 'var(--c-efield)' : 'var(--c-rule)'}
              strokeWidth={highlightRow === 'ampere' ? 2 : 1}
            />
            <text x={26} y={28} fontSize="11.5" fontFamily="var(--f-ui)" fill="var(--c-efield)" fontWeight="500">
              电场 Ey (沿 y 轴上下振动) {highlightRow === 'ampere' ? ' ← 安培–麦克斯韦半步刚更新' : ''}
            </text>

            {/* Bottom row background: Hz */}
            <rect
              x={16}
              y={162}
              width={708}
              height={128}
              rx={6}
              fill={
                highlightRow === 'faraday'
                  ? 'color-mix(in srgb, var(--c-hfield) 12%, var(--c-paper))'
                  : 'var(--c-paper)'
              }
              stroke={highlightRow === 'faraday' ? 'var(--c-hfield)' : 'var(--c-rule)'}
              strokeWidth={highlightRow === 'faraday' ? 2 : 1}
            />
            <text x={26} y={180} fontSize="11.5" fontFamily="var(--f-ui)" fill="var(--c-hfield)" fontWeight="500">
              磁场 Hz (⊙ 穿出纸面 / ⊗ 穿入纸面) {highlightRow === 'faraday' ? ' ← 法拉第半步刚更新' : ''}
            </text>

            {/* Zero baselines */}
            <line x1={36} y1={84} x2={704} y2={84} stroke="var(--c-rule)" strokeDasharray="3 3" />
            <line x1={36} y1={232} x2={704} y2={232} stroke="var(--c-rule)" strokeDasharray="3 3" />

            {/* Current sheet at x = 0 */}
            <line x1={toX(0)} y1={14} x2={toX(0)} y2={288} stroke="var(--c-current)" strokeWidth="2.6" />
            <text x={toX(0) + 5} y={28} fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-current)">
              电流片 x=0
            </text>

            {/* Wavefront lines x = ±ct */}
            {state.displacementOn && samples.tNow > 0 && samples.tNow < 6 && (
              <g stroke="var(--c-approx)" strokeDasharray="4 3" strokeWidth="1.2">
                <line x1={toX(samples.tNow)} y1={16} x2={toX(samples.tNow)} y2={284} />
                <line x1={toX(-samples.tNow)} y1={16} x2={toX(-samples.tNow)} y2={284} />
                <text x={toX(samples.tNow) + 3} y={142} fontSize="10" fill="var(--c-ink3)" stroke="none" fontFamily="var(--f-mono)">
                  ct = {samples.tNow.toFixed(2)}λ
                </text>
              </g>
            )}

            {/* Probe vertical marker */}
            <g>
              <line x1={toX(state.probeX)} y1={14} x2={toX(state.probeX)} y2={292} stroke="var(--c-geom)" strokeWidth="1.4" strokeDasharray="2 2" />
              <circle cx={toX(state.probeX)} cy={296} r="4" fill="var(--c-geom)" />
              <text x={toX(state.probeX) + 6} y={300} fontSize="10.5" fill="var(--c-geom)" fontFamily="var(--f-mono)">
                探针 x = {state.probeX.toFixed(2)}λ
              </text>
            </g>

            {/* Optional quasi-static overlay curve (--c-approx dashed) */}
            {state.overlayBoth && (
              <path
                d={samples.xs
                  .map((x, idx) => {
                    const y = 84 - (samples.eQS[idx] / maxE) * 48;
                    return `${idx === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-approx)"
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />
            )}

            {/* Ey arrows (--c-efield) */}
            {samples.xs.map((x, idx) => {
              const px = toX(x);
              const val = samples.eMain[idx] / maxE;
              const h = val * 48;
              if (Math.abs(h) < 1.5) return null;
              const yEnd = 84 - h;
              const sgn = h > 0 ? -1 : 1;
              return (
                <g key={`e-${idx}`}>
                  <line x1={px} y1={84} x2={px} y2={yEnd} stroke="var(--c-efield)" strokeWidth="1.7" />
                  <polygon
                    points={`${px},${yEnd + sgn * 3} ${px - 2.6},${yEnd - sgn * 3} ${px + 2.6},${yEnd - sgn * 3}`}
                    fill="var(--c-efield)"
                  />
                </g>
              );
            })}

            {/* Hz circles: dot (out of page, >0) or cross (into page, <0), radius ∝ |Hz| */}
            {samples.xs.map((x, idx) => {
              const px = toX(x);
              const val = samples.hMain[idx] / maxH;
              const r = Math.abs(val) * 9.5;
              if (r < 1.2) return null;
              return (
                <g key={`h-${idx}`}>
                  <circle cx={px} cy={232} r={r} fill="none" stroke="var(--c-hfield)" strokeWidth="1.4" />
                  {val > 0 ? (
                    <circle cx={px} cy={232} r={Math.max(1.2, r * 0.3)} fill="var(--c-hfield)" />
                  ) : (
                    <>
                      <line x1={px - r * 0.55} y1={232 - r * 0.55} x2={px + r * 0.55} y2={232 + r * 0.55} stroke="var(--c-hfield)" strokeWidth="1.3" />
                      <line x1={px - r * 0.55} y1={232 + r * 0.55} x2={px + r * 0.55} y2={232 - r * 0.55} stroke="var(--c-hfield)" strokeWidth="1.3" />
                    </>
                  )}
                </g>
              );
            })}

            {/* X-axis labels */}
            {[-6, -4, -2, 0, 2, 4, 6].map((xl) => (
              <text key={xl} x={toX(xl)} y={318} textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                {xl === 0 ? '0' : `${xl > 0 ? '+' : ''}${xl}λ`}
              </text>
            ))}
          </svg>
        </div>

        {/* Right Controls & Readout */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">核心开关：位移电流 ε₀∂E/∂t</div>
            <div className="seg" style={{ width: '100%' }}>
              <button
                type="button"
                style={{ flex: 1 }}
                aria-pressed={state.displacementOn}
                onClick={() => onChange({ displacementOn: true })}
              >
                开启（全波传播）
              </button>
              <button
                type="button"
                style={{ flex: 1 }}
                aria-pressed={!state.displacementOn}
                onClick={() => onChange({ displacementOn: false, mode: 'run' })}
              >
                关闭（准静态）
              </button>
            </div>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.overlayBoth}
                onChange={(e) => onChange({ overlayBoth: e.target.checked })}
              />
              虚线叠加准静态解对比（误差计 A4）
            </label>
          </div>

          <div className="grp">
            <div className="grp-t">模式与源波形</div>
            <div className="row">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={state.mode === 'run'}
                  onClick={() => onChange({ mode: 'run' })}
                >
                  连续运行
                </button>
                <button
                  type="button"
                  aria-pressed={state.mode === 'stepwise'}
                  onClick={() => onChange({ mode: 'stepwise', displacementOn: true })}
                >
                  慢动作半步 (Yee S=1)
                </button>
              </div>
            </div>

            {state.mode === 'run' ? (
              <div className="row">
                <button type="button" className="ibtn sm" onClick={() => setPlaying((p) => !p)}>
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                  {playing ? '暂停' : '播放'}
                </button>
                <button type="button" className="ibtn sm ghost" onClick={() => setTPeriod(0)}>
                  <RotateCcw size={12} /> 复位 t=0
                </button>
              </div>
            ) : (
              <div className="row">
                <button type="button" className="ibtn sm pri" onClick={doHalfStep}>
                  <StepForward size={13} /> 执行下一半步
                </button>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    fdtdRef.current.reset();
                    setFdtdTick((v) => v + 1);
                  }}
                >
                  <RotateCcw size={12} /> 清零
                </button>
              </div>
            )}

            <div className="row">
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>源：</span>
              <div className="seg">
                {([['sine', '接通正弦'], ['pulse', '高斯脉冲'], ['step', '阶跃']] as const).map(([k, lb]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={state.source === k}
                    onClick={() => onChange({ source: k })}
                  >
                    {lb}
                  </button>
                ))}
              </div>
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s4-probe"><i>x</i>探针</label>
              <input
                id="s4-probe"
                type="range"
                min={0}
                max={6}
                step={0.05}
                value={state.probeX}
                style={{ ['--p' as string]: `${(state.probeX / 6) * 100}%` }}
                onChange={(e) => onChange({ probeX: parseFloat(e.target.value) })}
              />
              <output>{state.probeX.toFixed(2)} λ</output>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">探针实时读数（K = 1 A/m）</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">波速 c / 波阻抗 η₀</span>
                <span className="v">376.73 Ω</span>
                <span className="s">c = 299 792 458 m/s · 1/η₀ = 2.654 mS</span>
              </div>
              <div className="ro">
                <span className="k">探针相位滞后 k|x|</span>
                <span className="v c-phase">{samples.phaseLagDeg.toFixed(1)}°</span>
                <span className="s">x = 0.25λ 时严格滞后 90.0°</span>
              </div>
              <div className="ro">
                <span className="k">全波 Ey / Hz</span>
                <span className="v">
                  {samples.probeFull.ey.toFixed(1)} V/m
                </span>
                <span className="s">
                  Hz = {samples.probeFull.hz.toFixed(3)} A/m（峰值 188.37 V/m / 0.500 A/m）
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
