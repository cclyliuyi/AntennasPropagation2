import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Radio } from 'lucide-react';
import { GateCard } from '../PedagogyCards.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

export interface S1State {
  sources: 1 | 2;
  retardation: boolean;
  showTimeTrace: boolean;
  waveform: 'sine' | 'pulse';
  layout: 'polar' | 'grid';
  lambdaScale: number; // λ fraction of plot width, 1/12..1/3 (default 1/6)
  speed: number;
  playing: boolean;
}

interface S1PhaseClocksProps {
  externalPreset?: Record<string, unknown> | null;
  g1Passed: boolean;
  onG1Pass: () => void;
}

interface ClockPoint {
  id: string;
  x: number; // in λ
  y: number; // in λ
  r: number;
  isGateTarget?: boolean;
}

function wrapDeg180(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

export function S1PhaseClocks({ externalPreset, g1Passed, onG1Pass }: S1PhaseClocksProps) {
  const [sources, setSources] = useState<1 | 2>(1);
  const [source2Pos, setSource2Pos] = useState<{ x: number; y: number }>({ x: 1.0, y: 0 });
  const [retardation, setRetardation] = useState(true);
  const [showTimeTrace, setShowTimeTrace] = useState(true);
  const [waveform, setWaveform] = useState<'sine' | 'pulse'>('sine');
  const [layout, setLayout] = useState<'polar' | 'grid'>('polar');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(0.25);
  const [omegaT, setOmegaT] = useState(0); // rad
  const [selectedId, setSelectedId] = useState('gate-target');
  const [gateMode, setGateMode] = useState(false);
  const [gateHandDeg, setGateHandDeg] = useState(0);
  const [gateTried, setGateTried] = useState(false);
  const [draggingS2, setDraggingS2] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.sources === 'number') setSources(externalPreset.sources === 2 ? 2 : 1);
    if (typeof externalPreset.retardation === 'boolean') setRetardation(externalPreset.retardation);
    if (typeof externalPreset.showTimeTrace === 'boolean') setShowTimeTrace(externalPreset.showTimeTrace);
  }, [externalPreset]);

  const isVisible = useElementVisible(svgRef);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!playing || gateMode || !isVisible || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      if (elapsed >= 35) {
        const dt = Math.min(0.06, elapsed / 1000);
        last = now;
        setOmegaT((prev) => (prev + dt * speed * 2 * Math.PI) % (2 * Math.PI));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, gateMode, isVisible, reducedMotion]);

  const clocks = useMemo<ClockPoint[]>(() => {
    const pts: ClockPoint[] = [];
    if (layout === 'polar') {
      const rings = [
        { r: 0.5, count: 12 },
        { r: 1.0, count: 18 },
        { r: 1.25, count: 16 },
        { r: 1.75, count: 24 },
        { r: 2.25, count: 28 },
        { r: 2.75, count: 32 },
      ];
      for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
          const ang = (i / ring.count) * 2 * Math.PI;
          const isTarget = Math.abs(ring.r - 1.25) < 1e-6 && i === 0;
          pts.push({
            id: isTarget ? 'gate-target' : `p-${ring.r}-${i}`,
            x: ring.r * Math.cos(ang),
            y: ring.r * Math.sin(ang),
            r: ring.r,
            isGateTarget: isTarget,
          });
        }
      }
    } else {
      const n = 13; // 169 <= 220
      for (let iy = 0; iy < n; iy++) {
        for (let ix = 0; ix < n; ix++) {
          const x = -2.75 + (ix / (n - 1)) * 5.5;
          const y = -2.75 + (iy / (n - 1)) * 5.5;
          const r = Math.hypot(x, y);
          if (r < 0.35) continue;
          pts.push({ id: `g-${ix}-${iy}`, x, y, r });
        }
      }
      // Guarantee gate target at (1.25, 0)
      pts.push({ id: 'gate-target', x: 1.25, y: 0, r: 1.25, isGateTarget: true });
    }
    return pts;
  }, [layout]);

  const evalClock = (pt: ClockPoint, tRad: number) => {
    const k = 2 * Math.PI;
    const s1x = sources === 2 ? -source2Pos.x * 0.5 : 0;
    const s1y = sources === 2 ? -source2Pos.y * 0.5 : 0;
    const r1 = Math.max(0.05, Math.hypot(pt.x - s1x, pt.y - s1y));
    const phi1 = retardation ? tRad - k * r1 : tRad;
    let re = Math.cos(phi1) / r1;
    let im = Math.sin(phi1) / r1;
    if (sources === 2) {
      const s2x = source2Pos.x * 0.5;
      const s2y = source2Pos.y * 0.5;
      const r2 = Math.max(0.05, Math.hypot(pt.x - s2x, pt.y - s2y));
      const phi2 = retardation ? tRad - k * r2 : tRad;
      re += Math.cos(phi2) / r2;
      im += Math.sin(phi2) / r2;
    }
    const amp = Math.hypot(re, im);
    const phaseRad = Math.atan2(im, re);
    return { amp, phaseRad, phaseDeg: (phaseRad * 180) / Math.PI, r1 };
  };

  const activeT = gateMode ? 0 : omegaT;
  const selectedClock = clocks.find((c) => c.id === selectedId) ?? clocks.find((c) => c.isGateTarget) ?? clocks[0];
  const selVal = evalClock(selectedClock, activeT);

  // Gate G1 evaluation: target at r = 1.25λ, source phase = 0°, target = -450° ≡ -90° (±8°)
  const g1Err = Math.abs(wrapDeg180(gateHandDeg - -90));
  const checkG1 = () => {
    setGateTried(true);
    if (g1Err <= 8) {
      onG1Pass();
    }
  };

  // Time-domain waveform helper
  const timeCurvePaths = useMemo(() => {
    const W = 280;
    const H = 64;
    const N = 120;
    const R = selectedClock.r;
    const delay = retardation ? R : 0; // in periods (since R in λ => R/c in T)
    const evalSig = (tCycles: number) => {
      if (waveform === 'sine') return Math.cos(2 * Math.PI * tCycles);
      // Periodic Gaussian pulse centered at t = 0.6 mod 3
      const mod = ((tCycles % 3) + 3) % 3;
      const d = mod - 0.8;
      return Math.exp(-(d * d) / (2 * 0.16 * 0.16));
    };

    const srcPts: string[] = [];
    const dstPts: string[] = [];
    const ampScale = Math.min(1, 0.55 / Math.max(0.45, R));
    for (let i = 0; i <= N; i++) {
      const u = i / N; // 0..3 cycles
      const tCycles = u * 3;
      const x = u * W;
      const ySrc = H / 2 - evalSig(tCycles) * 22;
      const yDst = H / 2 - evalSig(tCycles - delay) * 22 * ampScale;
      srcPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ySrc.toFixed(1)}`);
      dstPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yDst.toFixed(1)}`);
    }
    return { src: srcPts.join(' '), dst: dstPts.join(' '), delay };
  }, [selectedClock.r, retardation, waveform]);

  const toWorld = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 1, y: 0 };
    const rect = svg.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 6.4 - 3.2;
    const ny = -(((e.clientY - rect.top) / rect.height) * 6.4 - 3.2);
    return { x: Math.max(-2.4, Math.min(2.4, nx)), y: Math.max(-2.4, Math.min(2.4, ny)) };
  };

  return (
    <MathProse>
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="sbx" id="sbx-S1">
        <div className="sbx-h">
          <span className="sb-id">S1</span>
          <span className="sb-t">滞后势相位钟阵列 · A(r) = (μ/4π) ∫ J e^(−jkR)/R dV′</span>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${gateMode ? ' pri' : ''}`}
            onClick={() => {
              setGateMode((m) => !m);
              setSources(1);
              setRetardation(true);
              setSelectedId('gate-target');
            }}
          >
            <Radio size={13} />
            {gateMode ? '退出 G1 对钟模式' : '进入 G1 对钟任务'}
          </button>
          <button
            type="button"
            className="ibtn sm"
            disabled={gateMode}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            {playing ? '暂停' : '播放'}
          </button>
        </div>

        <div className="ch02-s1-grid">
          {/* Left 70%: SVG Phase Clocks */}
          <div style={{ position: 'relative', background: 'var(--c-paper)', padding: 10 }}>
            <svg
              ref={svgRef}
              viewBox="-3.2 -3.2 6.4 6.4"
              style={{ width: '100%', height: 420, display: 'block', userSelect: 'none' }}
              onPointerMove={(e) => {
                if (draggingS2) {
                  const pt = toWorld(e);
                  setSource2Pos({ x: pt.x * 2, y: pt.y * 2 });
                }
              }}
              onPointerUp={() => setDraggingS2(false)}
            >
              {/* Wavelength guide circles */}
              {[1, 2, 3].map((r) => (
                <g key={r}>
                  <circle cx={0} cy={0} r={r} fill="none" stroke="var(--c-rule)" strokeWidth={0.018} strokeDasharray="0.08 0.08" />
                  <text x={r + 0.05} y={-0.06} fontSize={0.16} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    {r}λ
                  </text>
                </g>
              ))}

              {/* Clocks */}
              {clocks.map((pt) => {
                const val = evalClock(pt, activeT);
                const isSel = pt.id === selectedClock.id;
                const isGate = gateMode && pt.isGateTarget;
                const radius = isGate
                  ? 0.24
                  : Math.max(0.055, Math.min(0.18, Math.sqrt(val.amp) * 0.145));
                const handRad = isGate ? (gateHandDeg * Math.PI) / 180 : val.phaseRad;
                const hx = pt.x + radius * 0.88 * Math.cos(handRad);
                const hy = -pt.y - radius * 0.88 * Math.sin(handRad);

                return (
                  <g
                    key={pt.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedId(pt.id)}
                  >
                    <circle
                      cx={pt.x}
                      cy={-pt.y}
                      r={radius}
                      fill={isGate ? 'color-mix(in srgb, var(--c-phase) 16%, var(--c-panel))' : 'var(--c-panel)'}
                      stroke={isGate ? 'var(--c-phase)' : isSel ? 'var(--c-current)' : 'var(--c-rule2)'}
                      strokeWidth={isGate || isSel ? 0.032 : 0.016}
                    />
                    <line
                      x1={pt.x}
                      y1={-pt.y}
                      x2={hx}
                      y2={hy}
                      stroke={isGate ? 'var(--c-phase)' : isSel ? 'var(--c-current)' : 'var(--c-phase)'}
                      strokeWidth={isGate ? 0.04 : 0.025}
                      strokeLinecap="round"
                    />
                    <circle cx={pt.x} cy={-pt.y} r={0.022} fill="var(--c-ink)" />
                  </g>
                );
              })}

              {/* Sources */}
              {sources === 1 ? (
                <g>
                  <circle cx={0} cy={0} r={0.14} fill="var(--c-current)" />
                  <line
                    x1={0}
                    y1={0}
                    x2={0.28 * Math.cos(activeT)}
                    y2={-0.28 * Math.sin(activeT)}
                    stroke="var(--c-current)"
                    strokeWidth={0.05}
                    strokeLinecap="round"
                  />
                  <text x={0.18} y={0.22} fontSize={0.18} fill="var(--c-current)" fontFamily="var(--f-mono)">
                    I(0°)
                  </text>
                </g>
              ) : (
                <>
                  <g>
                    <circle cx={-source2Pos.x * 0.5} cy={source2Pos.y * 0.5} r={0.13} fill="var(--c-current)" />
                    <text x={-source2Pos.x * 0.5 + 0.16} y={source2Pos.y * 0.5 + 0.06} fontSize={0.16} fill="var(--c-current)" fontFamily="var(--f-mono)">S1</text>
                  </g>
                  <g
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDraggingS2(true);
                    }}
                  >
                    <circle cx={source2Pos.x * 0.5} cy={-source2Pos.y * 0.5} r={0.15} fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth={0.03} />
                    <text x={source2Pos.x * 0.5 + 0.18} y={-source2Pos.y * 0.5 + 0.06} fontSize={0.16} fill="var(--c-beam)" fontFamily="var(--f-mono)">S2 (拖)</text>
                  </g>
                </>
              )}
            </svg>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span>钟面半径 ∝ |Ã|^0.5（压缩映射）· 零点朝右 · 逆时针为相位超前</span>
              {sources === 2 && <span style={{ color: 'var(--c-beam)' }}>▶ 第 5 章预告：双源相消处钟面缩成一个点，这就是阵列干涉</span>}
            </div>
          </div>

          {/* Right 30%: Time-domain trace + controls */}
          <div style={{ borderLeft: '1px solid var(--c-rule)', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--c-panel)' }}>
            <div className="row" style={{ gap: 6 }}>
              <div className="seg">
                <button type="button" aria-pressed={retardation} onClick={() => setRetardation(true)}>滞后开 (光速 c)</button>
                <button type="button" aria-pressed={!retardation} onClick={() => setRetardation(false)}>关闭滞后 (c→∞)</button>
              </div>
            </div>

            <div className="row" style={{ gap: 6 }}>
              <div className="seg">
                <button type="button" aria-pressed={sources === 1} onClick={() => setSources(1)}>单点源</button>
                <button type="button" aria-pressed={sources === 2} onClick={() => { setSources(2); setGateMode(false); }}>双源干涉</button>
              </div>
              <div className="seg">
                <button type="button" aria-pressed={layout === 'polar'} onClick={() => setLayout('polar')}>极坐标环</button>
                <button type="button" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}>直角网格</button>
              </div>
            </div>

            {/* Selected clock readout */}
            <div style={{ padding: '10px 12px', borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 4, fontSize: 12.5 }}>
              <div style={{ fontWeight: 600, color: 'var(--c-ink)' }}>
                选中钟：R = <span className="num">{selectedClock.r.toFixed(2)} λ</span>
              </div>
              <div className="num" style={{ color: 'var(--c-phase)' }}>
                相位 = {wrapDeg180(selVal.phaseDeg).toFixed(1)}°（−kR = {(-360 * selectedClock.r).toFixed(0)}°）
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                归一化幅度 |Ã| = {selVal.amp.toFixed(2)} · 延迟 τ = {retardation ? `${selectedClock.r.toFixed(2)} T` : '0 T (瞬时)'}
              </div>
            </div>

            {/* Gate G1 manual dial when active */}
            {gateMode && (
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-phase)', background: 'color-mix(in srgb, var(--c-phase) 8%, var(--c-panel))', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-phase)' }}>
                  G1 对钟控制台（源相位冻结于 0° · 目标钟 R = 1.25λ）
                </div>
                <label className="sl" data-tok="phase">
                  <span className="lb">
                    <span>拨动目标钟指针</span>
                    <b className="num">{gateHandDeg >= 0 ? `+${gateHandDeg}°` : `${gateHandDeg}°`}</b>
                  </span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={gateHandDeg}
                    onChange={(e) => {
                      setGateHandDeg(Number(e.target.value));
                      setGateTried(false);
                    }}
                  />
                </label>
                <button type="button" className="ibtn sm pri" onClick={checkG1}>
                  核对 G1 指针相位
                </button>
              </div>
            )}

            {/* Time-domain trace */}
            {showTimeTrace && (
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>时间域对照：i(t) vs A(t)</span>
                  <div className="seg">
                    <button type="button" aria-pressed={waveform === 'sine'} onClick={() => setWaveform('sine')}>正弦</button>
                    <button type="button" aria-pressed={waveform === 'pulse'} onClick={() => setWaveform('pulse')}>高斯脉冲</button>
                  </div>
                </div>
                <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 6, background: 'var(--c-paper)' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-current)', fontFamily: 'var(--f-mono)' }}>源电流 i(t)</div>
                  <svg viewBox="0 0 280 64" style={{ width: '100%', height: 54 }}>
                    <line x1={0} y1={32} x2={280} y2={32} stroke="var(--c-rule)" />
                    <path d={timeCurvePaths.src} fill="none" stroke="var(--c-current)" strokeWidth={1.8} />
                  </svg>
                  <div style={{ fontSize: 11, color: 'var(--c-phase)', fontFamily: 'var(--f-mono)' }}>
                    钟处矢量位 A(t) ∝ i(t − R/c)/R（右移 {timeCurvePaths.delay.toFixed(2)} T）
                  </div>
                  <svg viewBox="0 0 280 64" style={{ width: '100%', height: 54 }}>
                    <line x1={0} y1={32} x2={280} y2={32} stroke="var(--c-rule)" />
                    <path d={timeCurvePaths.dst} fill="none" stroke="var(--c-phase)" strokeWidth={1.8} />
                  </svg>
                </div>
              </div>
            )}

            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>播放速度</span>
                <b className="num">{speed.toFixed(2)} T/s</b>
              </span>
              <input type="range" min={0} max={1} step={0.05} value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} />
            </label>
          </div>
        </div>
      </div>

      <GateCard
        id="G1"
        title="对准滞后的钟"
        task="点击上方「进入 G1 对钟任务」，在距源 R = 1.25λ 处的目标钟上拨动指针，使它指向此刻应有的相位（源此刻相位为 0°，容差 ±8°）。"
        passed={g1Passed}
        statusChips={[
          { label: `目标距离 1.25λ`, ok: true },
          { label: `当前指针 ${gateHandDeg}°`, ok: g1Passed, warn: gateTried && !g1Passed },
          { label: gateTried ? `角度误差 ${g1Err.toFixed(0)}°` : '待核对', ok: g1Passed, warn: gateTried && !g1Passed },
        ]}
        hintText="波从源走到 1.25λ 处花了 1.25 个周期（450°）。转满一圈 360° 回到原位，再滞后 90°（顺时针转到 6 点方向，即 −90°）。"
        passMessage="已达标！因子 e^(−jkR) 表示传播引起的相位滞后：R = 1.25λ 对应 −450° ≡ −90°。"
        extraAction={
          !gateMode
            ? {
                label: '切到 G1 对钟模式',
                onClick: () => {
                  setGateMode(true);
                  setSources(1);
                  setRetardation(true);
                  setSelectedId('gate-target');
                },
              }
            : undefined
        }
      />
    </div>
      </MathProse>
  );
}
