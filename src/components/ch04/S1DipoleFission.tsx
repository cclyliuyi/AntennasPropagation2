import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { dipoleCurrentSample, dipoleMetrics, dipolePattern } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

export interface S1State {
  L: number;
  currentMode: 'envelope' | 'animate' | 'off';
  scale: 'linear' | 'db';
  refOverlay: 'none' | 'hertz' | 'halfwave';
}

interface S1DipoleFissionProps {
  state: S1State;
  onChange: (next: Partial<S1State>) => void;
  onJumpToLineage?: () => void;
}

const NARRATIVE_STAGES = [
  { L: 0.1, label: 'A · 0.1λ 短振子', note: '三角电流，sinθ 方向图' },
  { L: 0.5, label: 'B · 0.5λ 半波', note: 'HPBW 78.1°，D=1.64' },
  { L: 1.0, label: 'C · 1.0λ 全波', note: '两臂同相，HPBW 47.8°' },
  { L: 1.27, label: 'D · 1.27λ 峰值', note: '侧向最大 D=3.30 (5.18 dBi)' },
  { L: 1.5, label: 'E · 1.5λ 裂变', note: '反相电流段抵消侧向辐射，主瓣分裂' },
];

/**
 * S1: Dipole Electrical Length Continuous Sweep & Lobe Fission Sandbox (Spec §8 S1).
 * Features:
 * - Direct pointer-draggable dipole endpoint to stretch/shrink L/λ
 * - Solid (in-phase) vs diagonal-hatched (anti-phase) current envelope ribbon (colorblind-safe!)
 * - Full-circle E-plane polar cut (linear / dB) with Hertzian / half-wave reference overlays
 * - Pseudo-3D rotated polar surface + live D(L/λ) curve highlighting 1.27λ peak
 * - Iron Rule #1 persistent ModelValidityBadge & amber invalid readout state near L = 1, 2, 3λ
 */
export function S1DipoleFission({ state, onChange, onJumpToLineage }: S1DipoleFissionProps) {
  const { L, currentMode, scale, refOverlay } = state;
  const [sweeping, setSweeping] = useState(false);
  const [animPhase, setAnimPhase] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ghostSnap, setGhostSnap] = useState<{ label: string; poly: string } | null>(null);
  const wireSvgRef = useRef<SVGSVGElement>(null);

  const animPhaseRef = useRef(0);
  const sweepLRef = useRef(L);

  useEffect(() => {
    if (!sweeping) {
      sweepLRef.current = L;
    }
  }, [L, sweeping]);

  const isVisible = useElementVisible(wireSvgRef);
  const reducedMotion = usePrefersReducedMotion();

  // Auto-sweep L from 0.1 to 2.0 in 12s (dt-clamped, throttled ~25fps, pauses offscreen)
  useEffect(() => {
    if (!sweeping || !isVisible) return;
    let alive = true;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let nextL = sweepLRef.current + (dt / 12) * 1.9;
      if (nextL > 2.0) nextL = 0.1 + (nextL - 2.0);
      sweepLRef.current = nextL;
      if (now - lastCommit >= 40) {
        lastCommit = now;
        onChange({ L: Math.round(nextL * 200) / 200 });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweeping, isVisible]);

  // Breathing instantaneous current animation (dt-clamped, throttled ~25fps, pauses offscreen)
  useEffect(() => {
    if (currentMode !== 'animate' || !isVisible || reducedMotion) return;
    let alive = true;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      animPhaseRef.current = (animPhaseRef.current + dt * 3.5) % (Math.PI * 200);
      if (now - lastCommit >= 40) {
        lastCommit = now;
        setAnimPhase(animPhaseRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [currentMode, isVisible, reducedMotion]);

  const metrics = useMemo(() => dipoleMetrics(L, 1e-3), [L]);

  // Precompute D(L/lambda) curve for L in [0.1, 2.5] once
  const dCurve = useMemo(() => {
    const pts: Array<{ L: number; D: number; d90: number }> = [];
    for (let x = 0.1; x <= 2.501; x += 0.04) {
      const m = dipoleMetrics(x, 1e-3);
      pts.push({ L: x, D: m.directivity, d90: m.d90 });
    }
    return pts;
  }, []);

  // Polar pattern points (full circle, theta=0 up)
  const polarData = useMemo(() => {
    const R = 104;
    const mapR = (norm: number) => {
      if (scale === 'linear') return norm * R;
      const db = norm > 1e-6 ? Math.max(-30, 20 * Math.log10(norm)) : -30;
      return ((db + 30) / 30) * R;
    };

    const pts: string[] = [];
    const refPts: string[] = [];
    const maxF = Math.max(1e-9, metrics.maxF);

    for (let deg = 0; deg <= 360; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      const norm = Math.abs(dipolePattern(L, rad)) / maxF;
      const r = mapR(norm);
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);

      if (refOverlay !== 'none') {
        const refNorm =
          refOverlay === 'hertz'
            ? Math.abs(Math.sin(rad))
            : Math.abs(dipolePattern(0.5, rad));
        const rr = mapR(refNorm);
        refPts.push(`${(rr * Math.sin(rad)).toFixed(1)},${(-rr * Math.cos(rad)).toFixed(1)}`);
      }
    }
    return { poly: pts.join(' '), refPoly: refPts.join(' ') };
  }, [L, metrics.maxF, scale, refOverlay]);

  // Current envelope bands split into positive (solid) & negative (diagonal-hatched) intervals
  const currentBands = useMemo(() => {
    const halfPx = Math.max(16, Math.min(118, (L / 2.2) * 114));
    const nSeg = 80;
    const posPolys: string[] = [];
    const negPolys: string[] = [];
    const cosT = currentMode === 'animate' ? Math.cos(animPhase) : 1;

    let curSign = 0;
    let curPts: Array<{ x: number; y: number }> = [];

    const flush = () => {
      if (curPts.length < 2) return;
      const first = curPts[0];
      const last = curPts[curPts.length - 1];
      const d =
        `M 0,${first.y.toFixed(1)} ` +
        curPts.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L 0,${last.y.toFixed(1)} Z`;
      if (curSign >= 0) posPolys.push(d);
      else negPolys.push(d);
    };

    for (let i = 0; i <= nSeg; i++) {
      const zNorm = -1 + (2 * i) / nSeg; // -1 (top) to +1 (bottom)
      const val = dipoleCurrentSample(L, zNorm);
      const disp = currentMode === 'animate' ? val * cosT : val;
      const y = zNorm * halfPx;
      const x = Math.abs(disp) * 34;
      const sign = val >= 0 ? 1 : -1;

      if (curSign !== 0 && sign !== curSign) {
        curPts.push({ x: 0, y });
        flush();
        curPts = [{ x: 0, y }];
      }
      curSign = sign;
      curPts.push({ x, y });
    }
    flush();

    return { halfPx, posPolys, negPolys, hasAntiphase: L > 1.005 };
  }, [L, currentMode, animPhase]);

  // Handle direct pointer drag on the wire endpoint
  const updateLFromPointer = (clientY: number) => {
    const svg = wireSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cy = rect.top + rect.height / 2;
    const dyPx = Math.abs(clientY - cy);
    // Reverse halfPx = (L / 2.2) * 114 mapped to SVG height 280
    const svgDy = (dyPx / rect.height) * 280;
    const nextL = Math.max(0.05, Math.min(3.0, Math.round(((svgDy / 114) * 2.2) * 200) / 200));
    onChange({ L: nextL });
  };

  // 3D wireframe latitude/longitude projection of symmetric dipole pattern (fast, crisp, zero WebGL overhead)
  const pattern3DPaths = useMemo(() => {
    const R = 52;
    const maxF = Math.max(1e-9, metrics.maxF);
    const tiltX = 0.42; // elevation tilt
    const rotZ = 0.35;
    const proj = (x: number, y: number, z: number) => {
      const xr = x * Math.cos(rotZ) - y * Math.sin(rotZ);
      const yr = x * Math.sin(rotZ) + y * Math.cos(rotZ);
      const yp = yr * Math.cos(tiltX) - z * Math.sin(tiltX);
      const zp = yr * Math.sin(tiltX) + z * Math.cos(tiltX);
      return { sx: xr, sy: -zp, depth: yp };
    };

    const meridians: string[] = [];
    for (let ip = 0; ip < 12; ip++) {
      const phi = (ip * Math.PI) / 6;
      const pts: string[] = [];
      for (let deg = 0; deg <= 180; deg += 6) {
        const th = (deg * Math.PI) / 180;
        const r = (Math.abs(dipolePattern(L, th)) / maxF) * R;
        const p = proj(r * Math.sin(th) * Math.cos(phi), r * Math.sin(th) * Math.sin(phi), r * Math.cos(th));
        pts.push(`${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
      }
      meridians.push(pts.join(' '));
    }

    const parallels: string[] = [];
    for (const deg of [30, 50, 70, 90, 110, 130, 150]) {
      const th = (deg * Math.PI) / 180;
      const r = (Math.abs(dipolePattern(L, th)) / maxF) * R;
      if (r < 2) continue;
      const pts: string[] = [];
      for (let pdeg = 0; pdeg <= 360; pdeg += 12) {
        const phi = (pdeg * Math.PI) / 180;
        const p = proj(r * Math.sin(th) * Math.cos(phi), r * Math.sin(th) * Math.sin(phi), r * Math.cos(th));
        pts.push(`${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
      }
      parallels.push(pts.join(' '));
    }
    return { meridians, parallels };
  }, [L, metrics.maxF]);

  return (
    <MathProse>
    <div className="sbx" id="S1">
      <div className="sbx-h">
        <span className="tag">S1</span>
        <strong>振子电长度扫描与主瓣分裂仿真实验</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={metrics.modelValid}
          shapeLabel="对称振子"
          onJumpToLineage={onJumpToLineage}
        />
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* 5 Narrative stage preset pills */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {NARRATIVE_STAGES.map((st) => (
            <button
              key={st.L}
              type="button"
              className={`ibtn sm${Math.abs(L - st.L) < 0.015 ? ' pri' : ''}`}
              onClick={() => {
                setSweeping(false);
                onChange({ L: st.L });
              }}
              title={st.note}
            >
              {st.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${ghostSnap ? ' pri' : ' ghost'}`}
            onClick={() =>
              setGhostSnap((prev) =>
                prev
                  ? null
                  : { label: `L = ${L.toFixed(2)}λ`, poly: polarData.poly },
              )
            }
            title="锁定当前方向图作为虚线参考快照，再拖动滑块进行前后叠加对照"
          >
            {ghostSnap ? `清除快照 (${ghostSnap.label})` : '锁定参考曲线'}
          </button>
          <button
            type="button"
            className={`ibtn sm${sweeping ? ' pri' : ''}`}
            onClick={() => setSweeping((s) => !s)}
          >
            {sweeping ? <Pause size={13} /> : <Play size={13} />}
            <span>{sweeping ? '停止扫掠' : '自动扫掠 0.1→2.0λ'}</span>
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setSweeping(false);
              onChange({ L: 0.5, currentMode: 'envelope', scale: 'linear', refOverlay: 'none' });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* 3-column wide stage: Left 22% Draggable Wire + Current | Center 38% E-plane Polar | Right 40% 3D + D(L) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(160px, 0.9fr) minmax(240px, 1.4fr) minmax(250px, 1.45fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Vertical draggable wire + current envelope */}
          <div
            style={{
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
              <span>导线与电流 I(z)</span>
              <b style={{ color: 'var(--c-geom)' }}>L = {L.toFixed(3)}λ</b>
            </div>
            <svg
              ref={wireSvgRef}
              width={150}
              height={280}
              viewBox="-55 -140 150 280"
              style={{ touchAction: 'none', cursor: dragging ? 'ns-resize' : 'default', userSelect: 'none' }}
              onPointerMove={(e) => {
                if (dragging) updateLFromPointer(e.clientY);
              }}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
            >
              <defs>
                <pattern id="ch04-antiphase-hatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-current)" strokeWidth="2.4" />
                </pattern>
              </defs>
              {/* Z-axis reference */}
              <line x1={0} y1={-132} x2={0} y2={132} stroke="var(--c-rule2)" strokeDasharray="3 3" />
              <text x={-46} y={-122} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (θ=0°)</text>

              {/* Current envelope bands */}
              {currentMode !== 'off' && (
                <g>
                  {currentBands.posPolys.map((d, i) => (
                    <path
                      key={`p${i}`}
                      d={d}
                      fill="color-mix(in srgb, var(--c-current) 28%, transparent)"
                      stroke="var(--c-current)"
                      strokeWidth={1.6}
                    />
                  ))}
                  {currentBands.negPolys.map((d, i) => (
                    <path
                      key={`n${i}`}
                      d={d}
                      fill="url(#ch04-antiphase-hatch)"
                      stroke="var(--c-current)"
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                  ))}
                </g>
              )}

              {/* Dipole arms */}
              <line x1={0} y1={-currentBands.halfPx} x2={0} y2={-5} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
              <line x1={0} y1={5} x2={0} y2={currentBands.halfPx} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
              <circle cx={0} cy={0} r={4.5} fill="var(--c-current)" />

              {/* Draggable top & bottom handles */}
              <g
                style={{ cursor: 'ns-resize' }}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture(e.pointerId);
                  setSweeping(false);
                  setDragging(true);
                  updateLFromPointer(e.clientY);
                }}
              >
                <circle cx={0} cy={-currentBands.halfPx} r={8} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth={2.2} />
                <text x={14} y={-currentBands.halfPx + 3} fontSize={9.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">↕ 拖端点</text>
                <circle cx={0} cy={currentBands.halfPx} r={7} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth={2} />
              </g>
            </svg>
            <div style={{ fontSize: 10.5, color: 'var(--c-ink3)', textAlign: 'center', lineHeight: '15px' }}>
              实心 = 同相段 · 斜线 = 反相段
              {currentBands.hasAntiphase && (
                <div style={{ color: 'var(--c-warn)', fontWeight: 600 }}>已出现反相电流段！</div>
              )}
            </div>
          </div>

          {/* Center: Full-circle E-plane polar plot */}
          <div
            style={{
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>E 面极坐标方向图 ({scale === 'linear' ? '线性场强' : 'dB, 下限 −30'})</span>
              <span>θ=90° 侧向</span>
            </div>
            <svg width={248} height={248} viewBox="-124 -124 248 248">
              {[0.25, 0.5, 0.75, 1].map((frac) => (
                <circle
                  key={frac}
                  cx={0}
                  cy={0}
                  r={frac * 104}
                  fill="none"
                  stroke="var(--c-rule)"
                  strokeDasharray={frac < 1 ? '3 3' : undefined}
                />
              ))}
              <line x1={-112} y1={0} x2={112} y2={0} stroke="var(--c-rule2)" />
              <line x1={0} y1={-112} x2={0} y2={112} stroke="var(--c-rule2)" />
              {/* Axis labels */}
              <text x={4} y={-108} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0° (轴向)</text>
              <text x={82} y={-5} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">90°</text>
              <text x={-112} y={-5} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">270°</text>
              {scale === 'db' && (
                <>
                  <text x={4} y={-70} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−10</text>
                  <text x={4} y={-36} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−20</text>
                </>
              )}
              {refOverlay !== 'none' && (
                <polygon
                  points={polarData.refPoly}
                  fill="none"
                  stroke="var(--c-approx)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              )}
              {ghostSnap && (
                <>
                  <polygon
                    points={ghostSnap.poly}
                    fill="none"
                    stroke="var(--c-phase)"
                    strokeWidth={1.8}
                    strokeDasharray="6 3"
                    opacity={0.85}
                  />
                  <text
                    x={-110}
                    y={108}
                    fontSize={9}
                    fill="var(--c-phase)"
                    fontFamily="var(--f-mono)"
                  >
                    虚线快照：{ghostSnap.label}
                  </text>
                </>
              )}
              <polygon
                points={polarData.poly}
                fill="color-mix(in srgb, var(--c-beam) 18%, transparent)"
                stroke="var(--c-beam)"
                strokeWidth={2.2}
              />
              {/* Main lobe direction arrow */}
              {metrics.mainLobeSymmetricDeg.slice(0, 2).map((thDeg, idx) => {
                const rad = (thDeg * Math.PI) / 180;
                return (
                  <line
                    key={idx}
                    x1={0}
                    y1={0}
                    x2={104 * Math.sin(rad)}
                    y2={-104 * Math.cos(rad)}
                    stroke="var(--c-current)"
                    strokeWidth={1.3}
                    strokeDasharray="3 2"
                  />
                );
              })}
            </svg>
          </div>

          {/* Right: 3D wireframe lobe (top) + D(L/λ) live curve (bottom) */}
          <div style={{ display: 'grid', gridTemplateRows: '1fr auto', gap: 10 }}>
            <div
              style={{
                background: 'var(--c-sunk)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%' }}>
                3D 旋转方向图（绕 z 轴全向对称）
              </div>
              <svg width={210} height={134} viewBox="-105 -67 210 134">
                <line x1={0} y1={-60} x2={0} y2={60} stroke="var(--c-ink3)" strokeDasharray="3 2" />
                {pattern3DPaths.meridians.map((pts, i) => (
                  <polyline key={`m${i}`} points={pts} fill="none" stroke="var(--c-beam)" strokeWidth={0.9} opacity={0.48} />
                ))}
                {pattern3DPaths.parallels.map((pts, i) => (
                  <polyline key={`p${i}`} points={pts} fill="none" stroke="var(--c-beam)" strokeWidth={1.1} opacity={0.75} />
                ))}
                <line x1={0} y1={-16} x2={0} y2={16} stroke="var(--c-current)" strokeWidth={2.5} />
              </svg>
            </div>

            {/* Live D(L/λ) mini chart highlighting L = 1.27λ peak */}
            <div
              style={{
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
                <span>方向性曲线 D(L/λ)</span>
                <span style={{ color: 'var(--c-beam)' }}>峰值 L=1.27λ (3.30)</span>
              </div>
              <svg width="100%" height={98} viewBox="0 0 260 98">
                {/* Grid */}
                <line x1={26} y1={80} x2={252} y2={80} stroke="var(--c-rule2)" />
                <line x1={26} y1={12} x2={26} y2={80} stroke="var(--c-rule2)" />
                {[0.5, 1.0, 1.27, 1.5, 2.0].map((tick) => {
                  const x = 26 + ((tick - 0.1) / 2.4) * 224;
                  return (
                    <g key={tick}>
                      <line x1={x} y1={12} x2={x} y2={80} stroke="var(--c-rule)" strokeDasharray="2 2" />
                      <text x={x} y={93} textAnchor="middle" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{tick}</text>
                    </g>
                  );
                })}
                {/* D_90 (dashed) */}
                <polyline
                  points={dCurve
                    .map((p) => {
                      const x = 26 + ((p.L - 0.1) / 2.4) * 224;
                      const y = 80 - (Math.min(3.5, p.d90) / 3.5) * 66;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-approx)"
                  strokeWidth={1.3}
                  strokeDasharray="3 2"
                />
                {/* Total D (solid) */}
                <polyline
                  points={dCurve
                    .map((p) => {
                      const x = 26 + ((p.L - 0.1) / 2.4) * 224;
                      const y = 80 - (Math.min(3.5, p.D) / 3.5) * 66;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                {/* Current L marker */}
                {L <= 2.5 && (
                  <circle
                    cx={26 + ((Math.max(0.1, L) - 0.1) / 2.4) * 224}
                    cy={80 - (Math.min(3.5, metrics.directivity) / 3.5) * 66}
                    r={4.5}
                    fill="var(--c-current)"
                    stroke="var(--c-panel)"
                    strokeWidth={1.5}
                  />
                )}
              </svg>
            </div>
          </div>
        </div>

        {/* Sliders & switches */}
        <div className="ctrls" style={{ gridTemplateColumns: 'minmax(220px, 1.6fr) auto auto auto', alignItems: 'end', gap: 12 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>振子全长 L / λ（也可直接拖动左图导线端点）</span>
              <b className="num">{L.toFixed(3)} λ（臂长 l = {(L / 2).toFixed(3)} λ）</b>
            </span>
            <input
              type="range"
              min={0.05}
              max={3.0}
              step={0.005}
              value={L}
              onChange={(e) => {
                setSweeping(false);
                onChange({ L: parseFloat(e.target.value) });
              }}
            />
          </label>
          <div className="seg" role="group" aria-label="电流显示模式">
            {([
              ['envelope', '包络带'],
              ['animate', '瞬时动画'],
              ['off', '关'],
            ] as const).map(([val, lbl]) => (
              <button key={val} type="button" aria-pressed={currentMode === val} onClick={() => onChange({ currentMode: val })}>
                {lbl}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="极坐标刻度">
            <button type="button" aria-pressed={scale === 'linear'} onClick={() => onChange({ scale: 'linear' })}>线性场</button>
            <button type="button" aria-pressed={scale === 'db'} onClick={() => onChange({ scale: 'db' })}>dB</button>
          </div>
          <div className="seg" role="group" aria-label="叠加参考">
            {([
              ['none', '无参考'],
              ['hertz', 'sinθ'],
              ['halfwave', '0.5λ'],
            ] as const).map(([val, lbl]) => (
              <button key={val} type="button" aria-pressed={refOverlay === val} onClick={() => onChange({ refOverlay: val })}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Readout cards (R_in turns amber with warning when modelValid === false) */}
        <div className="readouts">
          <div className="ro">
            <div className="k">最大方向性 D</div>
            <div className="v num">{metrics.directivity.toFixed(3)} <small>({metrics.directivityDbi.toFixed(2)} dBi)</small></div>
          </div>
          <div className="ro">
            <div className="k">侧向 D(90°)</div>
            <div className="v num">{metrics.d90.toFixed(3)} <small>({metrics.d90Dbi.toFixed(2)} dBi)</small></div>
          </div>
          <div className="ro">
            <div className="k">主瓣 HPBW</div>
            <div className="v num">{metrics.hpbwDeg.toFixed(2)}°</div>
          </div>
          <div className="ro">
            <div className="k">主瓣方向 · 波瓣数</div>
            <div className="v num">
              {metrics.mainLobeSymmetricDeg.length > 1
                ? `${metrics.mainLobeSymmetricDeg[0].toFixed(1)}°/${metrics.mainLobeSymmetricDeg[1].toFixed(1)}°`
                : `${metrics.mainLobeThetaDeg.toFixed(1)}°`}{' '}
              <small>· {metrics.lobeCount} 瓣</small>
            </div>
          </div>
          <div className="ro">
            <div className="k">波腹辐射电阻 R_r</div>
            <div className="v num">{metrics.rrOhm.toFixed(2)} Ω</div>
          </div>
          <div
            className="ro"
            style={
              !metrics.modelValid
                ? {
                    borderColor: 'var(--c-warn)',
                    background: 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))',
                  }
                : undefined
            }
          >
            <div className="k" style={!metrics.modelValid ? { color: 'var(--c-warn)', fontWeight: 700 } : undefined}>
              {metrics.modelValid ? '输入电阻 R_in' : '⚠ 模型在此不可信 (R_in)'}
            </div>
            <div className="v num" style={!metrics.modelValid ? { color: 'var(--c-warn)' } : undefined}>
              {metrics.modelValid
                ? `${metrics.rinOhm.toFixed(2)} Ω`
                : Number.isFinite(metrics.rinOhm) && metrics.rinOhm < 1e4
                  ? `${metrics.rinOhm.toFixed(0)} Ω (失真)`
                  : '发散 (节点)'}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
