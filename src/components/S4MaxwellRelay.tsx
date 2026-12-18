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

export function sheetArrival(state: S4State) {
  const delay = state.displacementOn ? Math.abs(state.probeX) : 0;
  const marker = state.source === 'pulse' ? .65 : .25;
  return { delay, marker, arrival: marker+delay,
    feature: state.source === 'sine' ? '首个峰' : state.source === 'step' ? '首次到平台' : '脉冲峰' };
}

function SheetRecord({ state, time, seek, move }: {
  state: S4State; time:number; seek:(t:number)=>void; move:(x:number)=>void;
}) {
  const {delay, marker, arrival, feature} = sheetArrival(state);
  const end = Math.max(4, Math.ceil(state.probeX+1.5));
  const x = (t:number)=>62 + t/end * 432;
  const trace = (probe:boolean,t:number) => {
    const wave = probe && !state.displacementOn ? sheetQuasiStatic : sheetFullWave;
    return -wave(probe ? state.probeX : 0,t,state.source).ey/(.5*ETA0);
  };
  const paths = useMemo(()=>[false,true].map(probe=>Array.from({length:361},(_,i)=>{
    const t = end * i / 360;
    return x(t).toFixed(2)+','+((probe ? 129 : 56)-trace(probe,t)*25).toFixed(2);
  }).join(' ')),[end,state.source,state.displacementOn,state.probeX]);
  return <div className="ch1-sheet" data-no-math="true">
    <div className="ch1-sheet-timing" role="status">
      <span>源旁{feature}<b>{marker.toFixed(2)}T</b></span>
      <span>探针{feature}<b>{arrival.toFixed(2)}T</b></span>
      <span>{state.displacementOn?'传播用时':'假想同时响应'}<b>{delay.toFixed(2)}T</b></span>
    </div>
    <svg viewBox="0 0 514 186" role="img" aria-label={feature+'从源旁的 '+marker.toFixed(2)+'T 到探针的 '+arrival.toFixed(2)+'T'}>
      {Array.from({length:end+1},(_,i)=><g key={i}>
        <path d={'M'+x(i)+' 23V161'} stroke="var(--c-rule)"/>
        <text x={x(i)} y="179" textAnchor="middle">{i}T</text>
      </g>)}
      <path d={'M'+x(marker)+' 24V13H'+x(arrival)+'V96'} fill="none" stroke="var(--c-copper)" strokeDasharray="4 3" />
      {time<=end && <path d={'M'+x(time)+' 19V162'} stroke="currentColor" strokeOpacity=".55"/>}
      {paths.map((points,i)=>{
        const base = i ? 129 : 56;
        return <g key={i}>
          <text x="9" y={base+5}>{i?'探针':'源旁'}</text>
          <path d={'M62 '+base+'H494'} stroke="var(--c-binding)"/>
          <polyline points={points} fill="none" stroke={i?'var(--c-pine)':'var(--c-efield)'} strokeWidth="2.5"/>
          {time<=end && <circle cx={x(time)} cy={base-25*trace(i===1,time)} r="6" stroke="var(--c-pine)" strokeWidth="1.6" fill="var(--c-sheet)"/>}
          <circle cx={x(i?arrival:marker)} cy={base-25} r="5" fill="var(--c-copper)" stroke="var(--c-sheet)" strokeWidth="1.5"/>
        </g>;
      })}
    </svg>
    <div className="ch1-rad-buttons">
      <span>只移探针</span>
      {[1,2,2.25].map(r=><button type="button" key={r} aria-pressed={state.probeX === r} onClick={()=>move(r)}>{r}λ</button>)}
    </div>
    {state.mode==='run' && <div className="ch1-rad-buttons">
      <span>定格在</span>
      <button type="button" onClick={()=>seek(marker)}>源旁{feature}</button>
      <button type="button" onClick={()=>seek(arrival)}>探针{feature}</button>
      <span>t = {time.toFixed(2)}T{time>end?'（已过记录窗）':''}</span>
    </div>}
    <p>两条记录同向测量 −Eᵧ，按同一场强标尺绘制。铜点标出同一次变化。{state.mode==='stepwise'
      ? '这里保留连续解作参照，下图按交错的时空网格逐步计算。'
      : !state.displacementOn ? '已切到假想的瞬时响应，不能用它量真实传播速度。'
      : state.source==='sine' ? '观察稳定后的峰，再找两列波各自的第一个峰。'
      : state.source==='pulse' ? '对照两个铜点。沿时间轴走过的格数，就是脉冲多走的周期数。' : '电场升到平台后，读数相同。沿曲线回到平台的起点，比较先后。'}</p>
  </div>;
}

export const S4MaxwellRelay = memo(function S4MaxwellRelay({ state, onChange }: S4MaxwellRelayProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const [tPeriod, setTPeriod] = useState(3.25);
  const [playing, setPlaying] = useState(false);
  const [highlightRow, setHighlightRow] = useState<'none' | 'faraday' | 'ampere'>('none');
  const [fdtdTick, setFdtdTick] = useState(0);
  const [initialGrid] = useState(()=>new FDTD1D(state.source, 6, 20, 1));
  const fdtdRef = useRef<FDTD1D>(initialGrid);
  const tPeriodRef = useRef<number>(3.25);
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
    if (state.mode !== 'run' || !playing || !isVisible) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * 0.55;
      last = now;
      const next = tPeriodRef.current + dt;
      tPeriodRef.current = next > 8 ? 0 : next;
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
        <span className="sb-title">哪一个峰传到了探针？</span>
        <span className="sb-sub">两个预设都恢复全波模型与 2λ 测距。T 为参考周期。</span>
        <button type="button" className="ibtn sm" onClick={()=>{
          setPlaying(false); setTPeriod(3.25);
          onChange({ source:'sine', mode:'run', displacementOn:true, overlayBoth:false, probeX:2 });
        }}>定格正弦</button>
        <button type="button" className="ibtn sm" onClick={()=>{
          setPlaying(false); setTPeriod(2.65);
          onChange({ source:'pulse', mode:'run', displacementOn:true, overlayBoth:false, probeX:2 });
        }}>换成脉冲</button>
        <span className="sp" />
        <span className="fwd-tag">▶ 第 2 / 9 章：三维波动与传播</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: '12px 16px' }}>
          <SheetRecord state={state} time={samples.tNow}
            move={probeX=>onChange({probeX})}
            seek={time=>{setPlaying(false);setTPeriod(time);}} />
          <div className="ch1-sheet-caption">同一时刻，沿 x 轴看场的分布 · {samples.tNow.toFixed(2)}T</div>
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
                <text x={toX(samples.tNow)+(samples.tNow>4?-3:3)} textAnchor={samples.tNow>4?'end':'start'} y={142} fontSize="10" fill="var(--c-ink3)" stroke="none" fontFamily="var(--f-mono)">
                  ct = {samples.tNow.toFixed(2)}λ
                </text>
              </g>
            )}

            {/* Probe vertical marker */}
            <g>
              <line x1={toX(state.probeX)} y1={14} x2={toX(state.probeX)} y2={292} stroke="var(--c-geom)" strokeWidth="1.4" strokeDasharray="2 2" />
              <circle cx={toX(state.probeX)} cy={296} r="4" fill="var(--c-geom)" />
              <text x={toX(state.probeX)+(state.probeX>4?-6:6)} textAnchor={state.probeX>4?'end':'start'} y={300} fontSize="10.5" fill="var(--c-geom)" fontFamily="var(--f-mono)">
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
                关闭（瞬时对照）
              </button>
            </div>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.overlayBoth}
                onChange={(e) => onChange({ overlayBoth: e.target.checked })}
              />
              叠加瞬时响应曲线（虚线）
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
                <button type="button" className="ibtn sm ghost" onClick={() => { setPlaying(false); setTPeriod(0); }}>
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
                <span className="k">真空波阻抗 η₀</span>
                <span className="v">376.73 Ω</span>
                <span className="s">c = 299 792 458 m/s · 1/η₀ = 2.654 mS</span>
              </div>
              <div className="ro">
                <span className="k">传播延迟</span>
                <span className="v c-phase">{(state.displacementOn ? state.probeX : 0).toFixed(2)} T</span>
                <span className="s">{!state.displacementOn ? '这里用各处同时响应的假想模型作对照。'
                  : state.source==='sine' ? '探针的相位滞后为 '+samples.phaseLagDeg.toFixed(1)+'°。'
                  : state.source==='pulse' ? '源在 0.65T 达峰，探针在 '+(0.65+state.probeX).toFixed(2)+'T 达峰。'
                  : '超过传播延迟之后，探针才开始响应。'}</span>
              </div>
              <div className="ro">
                <span className="k">{!state.displacementOn ? '瞬时近似' : state.mode==='stepwise' ? '连续解参照' : '全波'} Eᵧ</span>
                <span className="v">{(state.displacementOn ? samples.probeFull : samples.probeQS).ey.toFixed(1)} V/m</span>
                <span className="s">H_z = {(state.displacementOn ? samples.probeFull : samples.probeQS).hz.toFixed(3)} A/m。{state.probeX===0 ? '电流片处取两侧磁场的平均。' : '场幅上限 188.37 V/m、0.500 A/m。'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
