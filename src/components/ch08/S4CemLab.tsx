import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import {
  CemWizardInput,
  FdtdSourceType,
  Yee1D,
  estimateCemScale,
  fdtdDispersionFormula,
  measureFdtdPhaseVelocity,
  recommendCemMethod,
} from '../../kernel/mimo/index.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

export interface S4Preset {
  tab?: 'wizard' | 'fdtd' | 'convergence';
  nLambda?: number;
  courant?: number;
  sourceType?: FdtdSourceType;
  wiz?: CemWizardInput;
  sizeLambda?: number;
  scaleNLambda?: number;
  freqGhz?: number;
  checked?: Record<string,boolean>;
  _nonce?: number;
}

interface S4CemLabProps {
  onSnapshot?: (value: S4Preset) => void;
  preset?: S4Preset | null;
  onGateG3Pass?: () => void;
}

const VERIFY_ITEMS = [
  {
    id: 'mesh',
    title: '网格加密收敛检验',
    detail: '把网格密度翻倍（如 λ/10 → λ/20 → λ/40），观察谐振频率漂移 < 1% 且方向图副瓣稳定。',
  },
  {
    id: 'box',
    title: '辐射边界距离检验',
    detail: 'FEM/FDTD 空气盒边界距天线至少 λ/4（最好 λ/2），外扩一倍后 S₁₁ 与增益无明显变化。',
  },
  {
    id: 'energy',
    title: '无耗能量守恒检验',
    detail: '关掉材料损耗时，总辐射效率应落在 99%–101%；若大于 102% 或小于 95%，说明端口或 PML 设置有误。',
  },
  {
    id: 'bench',
    title: '解析基准复核',
    detail: '先跑一个半波振子（73.1 + j42.5 Ω）或理想口径验证求解器设置，再跑复杂整机模型。',
  },
];

export function S4CemLab({ preset, onSnapshot, onGateG3Pass }: S4CemLabProps) {
  const [tab, setTab] = useState<'wizard' | 'fdtd' | 'convergence'>('fdtd');

  // Tab 1: Wizard + Resource Scale Estimator
  const [wiz, setWiz] = useState<CemWizardInput>({
    material: 'metal',
    sizeClass: 'large',
    bandwidth: 'wideband',
  });
  const [sizeLambda, setSizeLambda] = useState(10);
  const [scaleNLambda, setScaleNLambda] = useState(20);
  const [freqGhz, setFreqGhz] = useState(10);

  // Tab 2: Real 1D Yee FDTD engine
  const [nLambda, setNLambda] = useState(10);
  const [courant, setCourant] = useState(0.5);
  const [sourceType, setSourceType] = useState<FdtdSourceType>('pulse');
  const reducedMotion = usePrefersReducedMotion();
  const [playing, setPlaying] = useState(!reducedMotion);
  useEffect(()=>{if (reducedMotion) setPlaying(false)},[reducedMotion]);
  const [simTick, setSimTick] = useState(0);
  const [resetCounter, setResetCounter] = useState(0);

  // Tab 3: Verification checklist
  const [checked, setChecked] = useState<Record<string, boolean>>({ mesh: true });

  const simRef = useRef<Yee1D | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!preset) return;
    if (preset.wiz) setWiz(preset.wiz);
    if (preset.sizeLambda) setSizeLambda(preset.sizeLambda);
    if (preset.scaleNLambda) setScaleNLambda(preset.scaleNLambda);
    if (preset.freqGhz) setFreqGhz(preset.freqGhz);
    if (preset.checked) setChecked(preset.checked);
    if (preset.tab) setTab(preset.tab);
    if (preset.nLambda !== undefined) setNLambda(preset.nLambda);
    if (preset.courant !== undefined) setCourant(preset.courant);
    if (preset.sourceType) setSourceType(preset.sourceType);
  }, [preset]);

  // Gate G3 check inside useEffect (NEVER during render)
  useEffect(() => {
    if (
      onGateG3Pass &&
      tab === 'fdtd' && courant === .5 &&
      Math.abs(fdtdDispersionFormula(nLambda, courant, 20).phaseErrDegOverDist) < 10
    ) {
      onGateG3Pass();
    }
  }, [courant, nLambda, tab, onGateG3Pass]);

  // Recreate real Yee1D whenever grid parameters or resetCounter change
  useEffect(() => {
    const sim = new Yee1D({
      nLambda,
      courant,
      domainLambda: 22,
      sourceType,
      pulseCycles: 1.8,
    });
    // Pre-step a few periods so initial frame already shows a lively propagating wave
    const preSteps = courant <= 1 ? Math.round((8 * nLambda) / Math.max(courant, 0.2)) : 12;
    sim.run(preSteps);
    simRef.current = sim;
    setSimTick((t) => t + 1);
  }, [nLambda, courant, sourceType, resetCounter]);

  const benchRef=useRef<HTMLDivElement>(null);
  const isVisible = useElementVisible(benchRef);

  // Real-time FDTD stepping & canvas drawing loop (HiDPI DPR-scaled, pauses offscreen)
  useEffect(() => {
    if (tab !== 'fdtd') return;
    let rafId = 0;
    const shouldAnimate = playing && isVisible;

    const drawCanvas = (sim: Yee1D) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = 680;
      const h = 196;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const styles = getComputedStyle(canvas);
      const bg = styles.getPropertyValue('--c-panel').trim() || '#ffffff';
      const rule = styles.getPropertyValue('--c-rule').trim() || '#e4e1d9';
      const ink3 = styles.getPropertyValue('--c-ink3').trim() || '#7c786e';
      const beam = styles.getPropertyValue('--c-beam').trim() || '#1e4fa8';
      const phase = styles.getPropertyValue('--c-phase').trim() || '#6c47b8';
      const warn = styles.getPropertyValue('--c-warn').trim() || '#c43e2c';

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const padL = 36;
      const padR = 14;
      const padT = 18;
      const padB = 26;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const midY = padT + plotH * 0.5;

      // Grid lines: observation range x in [0, 20 lambda] to the right of source
      const obsCells = Math.min(sim.nx - sim.srcIdx - 1, Math.round(20 * sim.nLambda));
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();

      ctx.fillStyle = ink3;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let lam = 0; lam <= 20; lam += 5) {
        const x = padL + (lam / 20) * plotW;
        ctx.beginPath();
        ctx.strokeStyle = rule;
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
        ctx.fillText(`${lam}λ`, x, h - 8);
      }

      // Draw exact analytical reference wave (dashed gray)
      if (!sim.diverged) {
        ctx.save();
        ctx.strokeStyle = ink3;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let k = 0; k <= obsCells; k++) {
          const x = padL + (k / obsCells) * plotW;
          const val = sim.analyticalAt(sim.srcIdx + k);
          const y = midY - val * (plotH * 0.42);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw REAL Yee FDTD Ey waveform (use lastFiniteEy if diverged so user sees blowup instability cleanly)
      const arr = sim.diverged ? sim.lastFiniteEy : sim.ey;
      let norm = 1.0;
      if (sim.diverged) {
        let m = 1;
        for (let k = 0; k <= obsCells; k++) {
          const a = Math.abs(arr[sim.srcIdx + k]);
          if (Number.isFinite(a) && a > m) m = a;
        }
        norm = m;
      }

      ctx.strokeStyle = sim.diverged ? warn : phase;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let k = 0; k <= obsCells; k++) {
        const x = padL + (k / obsCells) * plotW;
        const raw = arr[sim.srcIdx + k] / norm;
        const clamped = Math.max(-1.25, Math.min(1.25, Number.isFinite(raw) ? raw : 0));
        const y = midY - clamped * (plotH * 0.42);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Legend markers
      ctx.fillStyle = sim.diverged ? warn : beam;
      ctx.textAlign = 'left';
      ctx.fillText(
        sim.diverged
          ? `已发散 · max|E| > 10⁶ (第 ${sim.divergedAtStep} 步)`
          : `步数 n = ${sim.stepCount} · t = ${sim.timePeriods.toFixed(1)} T · N_λ = ${sim.nLambda} · S = ${sim.courant.toFixed(2)}`,
        padL + 6,
        padT + 12,
      );
    };

    if (simRef.current) drawCanvas(simRef.current);

    let last = performance.now();
    let accum = 0;
    let tickCounter = 0;
    const stepInterval = 1 / 60; // Fixed 60Hz simulation cadence independent of monitor refresh rate

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const sim = simRef.current;
      if (sim) {
        if (shouldAnimate && !sim.diverged) {
          accum += dt;
          let stepped = false;
          while (accum >= stepInterval) {
            accum -= stepInterval;
            const stepsPerTick = Math.max(1, Math.round((nLambda * 0.08) / Math.max(courant, 0.2)));
            const activeSim = simRef.current;
            if (!activeSim || activeSim.diverged) break;
            activeSim.run(stepsPerTick);
            stepped = true;
            // Loop pulse gracefully once it exits the 22-lambda domain so canvas stays engaging
            if (sourceType === 'pulse' && !activeSim.diverged && activeSim.timePeriods > 28) {
              const fresh = new Yee1D({ nLambda, courant, domainLambda: 22, sourceType, pulseCycles: 1.8 });
              fresh.run(Math.round((4 * nLambda) / Math.max(courant, 0.2)));
              simRef.current = fresh;
            }
            tickCounter++;
            if (tickCounter % 10 === 0 || activeSim.diverged) {
              setSimTick((t) => t + 1);
            }
          }
          if (stepped) {
            drawCanvas(simRef.current ?? sim);
          }
        } else {
          drawCanvas(sim);
        }
      }
      if (shouldAnimate) {
        rafId = requestAnimationFrame(loop);
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [tab, playing, nLambda, courant, sourceType, isVisible, resetCounter]);

  // Exact dispersion formula + independent measured phase velocity from real Yee1D (Iron Rule #1 P7)
  const dispersionFormula = useMemo(
    () => fdtdDispersionFormula(nLambda, courant, 20),
    [nLambda, courant],
  );
  const measuredDisp = useMemo(
    () => measureFdtdPhaseVelocity(nLambda, courant),
    [nLambda, courant],
  );

  // Tab 1 computations
  const wizardRec = useMemo(() => recommendCemMethod(wiz), [wiz]);
  const scaleEst = useMemo(
    () => estimateCemScale(sizeLambda, scaleNLambda, freqGhz, wiz.material === 'metal'),
    [sizeLambda, scaleNLambda, freqGhz, wiz.material],
  );

  // Tab 3 convergence sweep (N_lambda = 5, 10, 20, 40 at S = 0.5)
  const convPoints = useMemo(
    () =>
      [5, 10, 20, 40].map((nl) => {
        const d = fdtdDispersionFormula(nl, 0.5, 20);
        return {
          nl,
          errPct: Math.abs(d.relErrorPct),
          phaseErr20: Math.abs(d.phaseErrDegOverDist),
        };
      }),
    [],
  );

  void simTick;
  const isDiverged = simRef.current?.diverged ?? courant > 1.0001;
  const vpMatches =
    dispersionFormula.stable &&
    !measuredDisp.diverged &&
    Number.isFinite(measuredDisp.relDiff) &&
    measuredDisp.relDiff < 0.005;

  const fmtCount = (v: number) => {
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}×10⁹`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)}×10⁶`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}×10³`;
    return v.toFixed(0);
  };

  useEffect(() => {
    onSnapshot?.({ tab, nLambda, courant, sourceType, wiz, sizeLambda, scaleNLambda, freqGhz, checked });
  }, [tab, nLambda, courant, sourceType, wiz, sizeLambda, scaleNLambda, freqGhz, checked, onSnapshot]);

  return (
    <MathProse>
    <div className="sb wide" id="sb-s4" ref={benchRef}>
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S4</span>
          <span className="sb-title">计算电磁学实验室（MoM / FEM / FDTD 选型 · 真实 1D Yee 网格引擎）</span>
        </div>
        <div className="sb-h-r">
          <div style={{ display: 'flex', gap: 4 }}>
            {(
              [
                ['wizard', '① 选型与量级估算'],
                ['fdtd', '② 一维 FDTD 真实网格'],
                ['convergence', '③ 收敛曲线与核对表'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`ibtn sm${tab === id ? ' on' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'fdtd' && <div className="e8-action">
        <strong>先固定网格，只越过稳定边界一点。再固定时间步比例，检查传播 20λ 后的相位。</strong>
        <div className="e8-row">{[[10,1],[10,1.01],[10,.5],[20,.5],[32,.5]].map(([cells,S])=>
          <button type="button" key={cells+'-'+S} aria-pressed={cells===nLambda&&S===courant&&sourceType==='pulse'}
            onClick={()=>{setNLambda(cells);setCourant(S);setSourceType("pulse");setResetCounter(v=>v+1);setPlaying(true)}}>λ/{cells} · S = {S}</button>)}</div>
        <div className="e8-row">
          <span>固定 S = 0.50，从每波长 {nLambda} 格继续试</span>
          {[-1,1].map(change=><button type="button" key={change} disabled={nLambda+change<5||nLambda+change>60}
            onClick={()=>{setNLambda(nLambda+change);setCourant(.5);setSourceType('pulse');setResetCounter(v=>v+1);setPlaying(true)}}>
            {change<0?'退一格':'加一格'}</button>)}
        </div>
        <output aria-live="polite">{dispersionFormula.stable && Number.isFinite(dispersionFormula.phaseErrDegOverDist)
          ? <>按一维色散关系估计，传播 20λ 后累计相位误差为 {Math.abs(dispersionFormula.phaseErrDegOverDist).toFixed(2)}°，{Math.abs(dispersionFormula.phaseErrDegOverDist)<10?'小于 10°':'未低于 10°'}。若路径加倍到 40λ，误差约为 {Math.abs(dispersionFormula.phaseErrDegOverDist*2).toFixed(2)}°，{Math.abs(dispersionFormula.phaseErrDegOverDist*2)<10?'仍小于':'已达到或超过'} 10°。</>
          : '当前没有可比较的实数传播相位。先回到稳定、可传播的网格。'}</output>
      </div>}

      {/* TAB 1: Wizard + Resource Scale Estimator */}
      {tab === 'wizard' && (
        <div className="sb-b">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 14,
            }}
          >
            {/* 3-Question Selection Wizard */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 10 }}>
                三问选型向导
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 5 }}>1. 结构与材料特征</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {(
                      [
                        ['metal', '开放金属为主'],
                        ['dielectric_fine', '精细介质/贴片'],
                        ['inhomogeneous_bio', '非均匀介质/人体'],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        className={`ibtn sm${wiz.material === v ? ' on' : ''}`}
                        onClick={() => setWiz((w) => ({ ...w, material: v }))}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 5 }}>2. 电尺寸规模</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(
                      [
                        ['small_med', '中小尺寸 (< 5λ)'],
                        ['large', '电大尺寸 (≥ 5λ)'],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        className={`ibtn sm${wiz.sizeClass === v ? ' on' : ''}`}
                        onClick={() => setWiz((w) => ({ ...w, sizeClass: v }))}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 5 }}>3. 带宽与谐振特性</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(
                      [
                        ['narrow_highq', '窄带 / 高 Q 谐振'],
                        ['wideband', '超宽带 / 瞬态脉冲'],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        className={`ibtn sm${wiz.bandwidth === v ? ' on' : ''}`}
                        onClick={() => setWiz((w) => ({ ...w, bandwidth: v }))}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-phase)',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-phase)', marginBottom: 4 }}>
                  推荐主算法：{wizardRec.primary}
                  {wizardRec.secondary ? `（交叉复核：${wizardRec.secondary}）` : ''}
                </div>
                <div style={{ fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink)', marginBottom: 4 }}>
                  {wizardRec.reason}
                </div>
                <div style={{ fontSize: 11.5, lineHeight: '18px', color: 'var(--c-ink3)' }}>
                  工程警戒：{wizardRec.watchOut}
                </div>
              </div>
            </div>

            {/* Resource Scale Estimator */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)' }}>
                  三维立方计算域资源估算器
                </span>
                <span className="raw-badge" style={{ color: 'var(--c-ink2)', borderColor: 'var(--c-rule)', background: 'var(--c-panel)' }}>
                  量级估计
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
                <label className="ctrl-item">
                  <div className="ctrl-top" data-no-math="true">
                    <span>电尺寸 L / λ</span>
                    <span className="num">{sizeLambda}λ</span>
                  </div>
                  <input type="range" min={1} max={20} step={1} value={sizeLambda} onChange={(e) => setSizeLambda(Number(e.target.value))} />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top" data-no-math="true">
                    <span>网格密度 N_λ（每波长单元数）</span>
                    <span className="num">λ / {scaleNLambda}</span>
                  </div>
                  <input type="range" min={10} max={40} step={5} value={scaleNLambda} onChange={(e) => setScaleNLambda(Number(e.target.value))} />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top" data-no-math="true">
                    <span>中心频率 f（用于算 Δx 与 3D CFL Δt）</span>
                    <span className="num">{freqGhz} GHz</span>
                  </div>
                  <input type="range" min={1} max={30} step={1} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 8 }}>
                <div className="ro">
                  <div className="ro-k">FDTD 网格 / 内存</div>
                  <div className="ro-v num" style={{ fontSize: 13.5 }}>
                    {fmtCount(scaleEst.fdtd.cells)}
                    <span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: 'var(--c-ink3)' }}>
                      约 {scaleEst.fdtd.memoryGb.toFixed(2)} GB
                    </span>
                  </div>
                </div>
                <div className="ro">
                  <div className="ro-k">MoM 未知量 / 稠密阵</div>
                  <div className="ro-v num" style={{ fontSize: 13.5 }}>
                    {fmtCount(scaleEst.mom.unknowns)}
                    <span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: scaleEst.mom.memoryGb > 64 ? 'var(--c-warn)' : 'var(--c-ink3)' }}>
                      约 {scaleEst.mom.memoryGb.toFixed(1)} GB
                    </span>
                  </div>
                </div>
                <div className="ro">
                  <div className="ro-k">3D CFL 时间步上限</div>
                  <div className="ro-v num" style={{ fontSize: 13.5, color: 'var(--c-phase)' }}>
                    {scaleEst.dt3dMaxPs.toFixed(3)} ps
                    <span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: 'var(--c-ink3)' }}>
                      Δx = {scaleEst.dxMm.toFixed(2)} mm
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REAL 1D Yee FDTD Engine */}
      {tab === 'fdtd' && (
        <>
          <div
            className="sb-ctrl"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}
          >
            <label className="ctrl-item">
              <div className="ctrl-top" data-no-math="true">
                <span>每波长网格数 N_λ</span>
                <span className="num">{nLambda} 格/λ（Δx = λ/{nLambda}）</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={1}
                value={nLambda}
                onChange={(e) => setNLambda(Number(e.target.value))}
              />
            </label>

            <label className="ctrl-item">
              <div className="ctrl-top" data-no-math="true">
                <span>库朗数 S = cΔt / Δx（一维上限 1.00）</span>
                <span className="num" style={{ color: courant > 1 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
                  S = {courant.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.15}
                step={0.01}
                value={courant}
                onChange={(e) => setCourant(Number(e.target.value))}
              />
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <button type="button" className="ibtn sm" onClick={() => setPlaying((p) => !p)}>
                {playing ? <Pause size={12} /> : <Play size={12} />}
                {playing ? '暂停' : '运行'}
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setResetCounter((c) => c + 1)}
              >
                <RotateCcw size={12} />
                重发射
              </button>
              <button
                type="button"
                className={`ibtn sm${sourceType === 'pulse' ? ' on' : ''}`}
                onClick={() => setSourceType('pulse')}
              >
                脉冲
              </button>
              <button
                type="button"
                className={`ibtn sm${sourceType === 'cw' ? ' on' : ''}`}
                onClick={() => setSourceType('cw')}
              >
                连续波
              </button>
            </div>
          </div>

          <div className="sb-b">
            {/* Live Canvas Frame (switches to --c-warn border & watermark when genuinely diverged!) */}
            <div
              style={{
                position: 'relative',
                borderRadius: 10,
                overflow: 'hidden',
                border: `2px solid ${isDiverged ? 'var(--c-warn)' : 'var(--c-rule)'}`,
                background: 'var(--c-panel)',
              }}
            >
              <canvas
                ref={canvasRef}
                width={680}
                height={196}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
              {isDiverged && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'color-mix(in srgb, var(--c-warn) 10%, transparent)',
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      background: 'var(--c-panel)',
                      border: '1.5px solid var(--c-warn)',
                      color: 'var(--c-warn)',
                      fontWeight: 600,
                      fontSize: 13.5,
                      boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                    }}
                  >
                    数值不稳定 · CFL 违规（S = {courant.toFixed(2)} &gt; 1.00，实算 |E| 已超 10⁶ 并冻结）
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--c-ink3)', marginTop: 6 }}>
              <span>实线（紫）= 真实 1D Yee FDTD 网格推进 E_y(x,t)</span>
              <span>虚线（灰）= 连续真空精确解（速度 c）</span>
            </div>

            {/* Readouts */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
                gap: 10,
                marginTop: 12,
              }}
            >
              <div className="ro">
                <div className="ro-k">数值相速比 ṽ_p / c</div>
                <div className="ro-v num" style={{ color: isDiverged ? 'var(--c-warn)' : 'var(--c-phase)' }}>
                  {dispersionFormula.stable ? dispersionFormula.vpOverC.toFixed(5) : '发散 (NaN)'}
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">相速相对误差</div>
                <div className="ro-v num">
                  {dispersionFormula.stable ? `${dispersionFormula.relErrorPct.toFixed(3)}%` : '∞'}
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">传播 20λ 累积相位滞后</div>
                <div
                  className="ro-v num"
                  style={{
                    color:
                      !dispersionFormula.stable || Math.abs(dispersionFormula.phaseErrDegOverDist) > 10
                        ? 'var(--c-warn)'
                        : 'var(--c-ok)',
                  }}
                >
                  {dispersionFormula.stable ? `${dispersionFormula.phaseErrDegOverDist.toFixed(1)}°` : '发散'}
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">3D 立方网格 CFL 上限</div>
                <div className="ro-v num">0.5774 (1/√3)</div>
              </div>
            </div>

            {/* Iron Rule #1 ReconcileCard: Measured FDTD Phase Velocity vs Dispersion Formula */}
            <div style={{ marginTop: 12 }}>
              <ReconcileCard
                title="FDTD 相速核验（P7：真实 Yee 网格稳态相位斜率 vs D4-s4 解析色散式）"
                leftLabel="真实 1D FDTD 稳态实测 ṽ_p / c"
                leftValue={
                  measuredDisp.diverged || !Number.isFinite(measuredDisp.vpMeasured)
                    ? '网格已发散'
                    : measuredDisp.vpMeasured.toFixed(5)
                }
                leftSub="对 [5λ, 15λ] 复相量最小二乘拟合"
                rightLabel="解析色散公式 (D4-s4)"
                rightValue={
                  !dispersionFormula.stable
                    ? 'S > 1 无实解'
                    : dispersionFormula.vpOverC.toFixed(5)
                }
                rightSub={`N_λ = ${nLambda}, S = ${courant.toFixed(2)}`}
                matches={vpMatches}
                deltaText={
                  vpMatches
                    ? `相对偏差 ${(measuredDisp.relDiff * 100).toFixed(3)}%`
                    : 'CFL 违规：数值场爆炸'
                }
                mismatchTitle="为什么 S > 1 时无法核验？"
                mismatchReason="库朗数 S = cΔt/Δx > 1 意味着每个时间步电磁波传播距离超过一个网格，离散差分格式的特征值模大于 1，任何微小的舍入误差都会按指数放大并淹没物理信号。"
                matchNote="实测网格波速与 D4-s4 解析色散关系完全吻合——网格不是真空，它会让电磁波按可预测的幅度变慢。"
              />
            </div>
          </div>
        </>
      )}

      {/* TAB 3: Convergence Curve & Verification Checklist */}
      {tab === 'convergence' && (
        <div className="sb-b">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
              gap: 14,
            }}
          >
            {/* Log-log convergence plot */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                  二阶网格收敛双对数图（S = 0.5 · 网格翻倍误差降为 1/4）
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--c-phase)' }}>
                  斜率 = −2
                </span>
              </div>
              <svg viewBox="0 0 340 190" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {(() => {
                  const xOf = (nl: number) => 46 + ((Math.log2(nl) - Math.log2(5)) / 3) * 265;
                  const yOf = (errPct: number) => {
                    const lg = Math.log10(Math.max(0.05, errPct)); // range [-1.3, 1.0]
                    return 155 - ((lg - -1.3) / 2.3) * 130;
                  };
                  const pts = convPoints.map((p) => `${xOf(p.nl).toFixed(1)},${yOf(p.errPct).toFixed(1)}`).join(' ');
                  return (
                    <>
                      {[0.1, 0.3, 1, 3, 10].map((v) => (
                        <g key={v}>
                          <line x1="46" y1={yOf(v)} x2="316" y2={yOf(v)} stroke="var(--c-rule)" strokeWidth="0.8" />
                          <text x="40" y={yOf(v) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                            {v}%
                          </text>
                        </g>
                      ))}
                      {convPoints.map((p) => (
                        <g key={p.nl}>
                          <line x1={xOf(p.nl)} y1="22" x2={xOf(p.nl)} y2="155" stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="2 3" />
                          <text x={xOf(p.nl)} y="172" textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                            λ/{p.nl}
                          </text>
                        </g>
                      ))}
                      <polyline fill="none" stroke="var(--c-phase)" strokeWidth="2.2" points={pts} />
                      {convPoints.map((p) => (
                        <g key={`dot-${p.nl}`}>
                          <circle cx={xOf(p.nl)} cy={yOf(p.errPct)} r="4.5" fill="var(--c-phase)" stroke="var(--c-panel)" strokeWidth="1.5" />
                          <text x={xOf(p.nl) + 6} y={yOf(p.errPct) - 6} fontSize="9" fill="var(--c-ink)" fontFamily="var(--font-mono)">
                            {p.phaseErr20.toFixed(1)}°
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
              <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginTop: 4 }}>
                点旁为传播 20λ 后的累计相位误差。{convPoints.map(p => 'λ/' + p.nl + ' 对应 ' + p.phaseErr20.toFixed(1) + '°').join('，')}。
              </div>
            </div>

            {/* 4-Item Engineering Verification Checklist */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                仿真结果可信度四项核对清单
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {VERIFY_ITEMS.map((item) => {
                  const isOn = !!checked[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 7,
                        border: `1px solid ${isOn ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                        background: isOn ? 'color-mix(in srgb, var(--c-ok) 7%, var(--c-panel))' : 'var(--c-panel)',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <CheckCircle2
                        size={16}
                        style={{
                          flexShrink: 0,
                          marginTop: 2,
                          color: isOn ? 'var(--c-ok)' : 'var(--c-ink3)',
                        }}
                      />
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>{item.title}</div>
                        <div style={{ fontSize: 11.5, lineHeight: '17px', color: 'var(--c-ink2)', marginTop: 2 }}>
                          {item.detail}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
