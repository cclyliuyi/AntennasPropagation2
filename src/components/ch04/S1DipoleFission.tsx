import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { dipoleCurrentSample, dipoleMetrics, dipolePattern } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { LabExpand } from './LabExpand.tsx';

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

// Both antennas radiate the same total power. At fixed range, flux density is
// proportional to D(theta), not the radius of the normalized polar plot.
export function dipoleProbe(m: ReturnType<typeof dipoleMetrics>, thetaDeg: number) {
  const norm = Math.abs(dipolePattern(m.lLambda, thetaDeg * Math.PI / 180)) / m.maxF;
  return m.directivity * norm * norm;
}

const NARRATIVE_STAGES = [
  { L: 0.1, label: 'A · 0.1λ 短振子', note: '三角电流，近似 sinθ 方向图' },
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
  const [ghostSnap, setGhostSnap] = useState<number | null>(null);
  const [probeDeg, setProbeDeg] = useState(90);
  const dragStart = useRef<{ y: number; length: number } | null>(null);
  const wireSvgRef = useRef<SVGSVGElement>(null);

  const animPhaseRef = useRef(0);
  const sweepLRef = useRef(L);

  useEffect(() => {
    if (!sweeping) {
      sweepLRef.current = L;
    }
  }, [L, sweeping]);

  const isVisible = useElementVisible(wireSvgRef);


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
  }, [sweeping, isVisible, onChange]);

  // Breathing instantaneous current animation (dt-clamped, throttled ~25fps, pauses offscreen)
  useEffect(() => {
    // Animation starts only after the reader has explicitly requested it.
    if (currentMode !== 'animate' || !isVisible) return;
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
  }, [currentMode, isVisible]);

  const metrics = useMemo(() => dipoleMetrics(L, 1e-3), [L]);

  const refLength = ghostSnap ?? .5;
  const baseline = useMemo(() => dipoleMetrics(refLength), [refLength]);
  const targetD = dipoleProbe(metrics, probeDeg);
  const hertzRef = ghostSnap === null && refOverlay === 'hertz';
  const referenceD = hertzRef ? 1.5 * Math.sin(probeDeg*Math.PI/180)**2 : dipoleProbe(baseline, probeDeg);
  const probeRad = probeDeg * Math.PI / 180;
  const probeValue = Math.sqrt(targetD / metrics.directivity);
  const probeRadius = 104 * (scale === 'linear' ? probeValue : Math.max(0, 1 + 20 * Math.log10(probeValue) / 30));
  function setProbeFromSvg(e: PointerEvent<SVGSVGElement>) {
    const transform = e.currentTarget.getScreenCTM();
    if (!transform) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
    if (Math.hypot(p.x,p.y) > 4) setProbeDeg(Math.round(Math.atan2(Math.abs(p.x),-p.y) * 180 / Math.PI));
  }

  // Sample the full slider range, including the null at two wavelengths.
  const dCurve = useMemo(() => {
    const pts: Array<{ L: number; D: number; d90: number }> = [];
    for (let i=2; i<=120; i++) {
      const x = i * .025;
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
    const snapPts: string[] = [];
    const maxF = Math.max(1e-9, metrics.maxF);

    for (let deg = 0; deg <= 360; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      const norm = Math.abs(dipolePattern(L, rad)) / maxF;
      const r = mapR(norm);
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);

      if (ghostSnap !== null) {
        const rr = mapR(Math.abs(dipolePattern(ghostSnap,rad)) / baseline.maxF);
        snapPts.push([(rr * Math.sin(rad)).toFixed(1),(-rr * Math.cos(rad)).toFixed(1)].join(','));
      }
      if (refOverlay !== 'none') {
        const refNorm =
          refOverlay === 'hertz'
            ? Math.abs(Math.sin(rad))
            : Math.abs(dipolePattern(0.5, rad));
        const rr = mapR(refNorm);
        refPts.push(`${(rr * Math.sin(rad)).toFixed(1)},${(-rr * Math.cos(rad)).toFixed(1)}`);
      }
    }
    return { poly: pts.join(' '), refPoly: refPts.join(' '), snapshot: snapPts.join(' ') };
  }, [L, metrics.maxF, scale, refOverlay, baseline, ghostSnap]);

  // Current envelope bands split into positive (solid) & negative (diagonal-hatched) intervals
  const currentBands = useMemo(() => {
    const halfPx = 12 + L * 36;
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
      const x = (currentMode === 'animate' ? disp : Math.abs(disp)) * 34;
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

    return { halfPx, posPolys, negPolys, hasAntiphase: L > 1 };
  }, [L, currentMode, animPhase]);

  // Relative dragging avoids a jump when a student grabs the edge of a handle.
  function wireY(e: PointerEvent<SVGElement>) {
    const transform = wireSvgRef.current?.getScreenCTM();
    return transform ? new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse()).y : 0;
  }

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
    <div className="sbx wb" data-no-math="true" id="S1">
      <div className="sbx-h">
        <span className="tag">S1 · 旗舰</span>
        <strong>振子电长度扫描与主瓣分裂</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={metrics.modelValid}
          shapeLabel="对称振子"
          onJumpToLineage={onJumpToLineage}
        />
        <LabExpand />
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 12 }}>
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
            onClick={() => {
              if (ghostSnap === null) onChange({refOverlay:'none'});
              setGhostSnap(prev => prev === null ? L : null);
            }}
            title="锁定当前方向图作为虚线参考快照，再拖动滑块进行前后叠加对照"
          >
            {ghostSnap ? `清除快照 (${ghostSnap.toFixed(3)}λ)` : '锁定参考曲线'}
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
              setGhostSnap(null);
              setProbeDeg(90);
              onChange({ L: 0.5, currentMode: 'envelope', scale: 'linear', refOverlay: 'none' });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* 3-column wide stage: Left 22% Draggable Wire + Current | Center 38% E-plane Polar | Right 40% 3D + D(L) */}
        <div className="wb-plots">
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
            <div className="wb-label">
              <span>导线与电流 I(z)</span>
              <b style={{ color: 'var(--c-geom)' }}>L = {L.toFixed(3)}λ</b>
            </div>
            <svg
              ref={wireSvgRef}
              width={150}
              height={280}
              viewBox="-55 -140 150 280"
              style={{ touchAction: 'pan-y', cursor: dragging ? 'ns-resize' : 'default', userSelect: 'none' }}
              onPointerMove={(e) => {
                const d = dragStart.current;
                if (!dragging || !d) return;
                const length = d.length + Math.sign(d.y) * (wireY(e) - d.y) / 36;
                onChange({ L: Math.max(.05, Math.min(3, Math.round(length * 200) / 200)) });
              }}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              onLostPointerCapture={() => setDragging(false)}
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
                style={{ cursor: 'ns-resize', touchAction:'none' }}
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragStart.current = {y:wireY(e), length:L};
                  setSweeping(false);
                  setDragging(true);
                }}
              >
                <circle cx={0} cy={-currentBands.halfPx} r={8} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth={2.2} />
                <text x={14} y={-currentBands.halfPx + 3} fontSize={9.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">↕ 拖端点</text>
                <circle cx={0} cy={currentBands.halfPx} r={7} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth={2} />
              </g>
            </svg>
            <div style={{ fontSize: 12, color: 'var(--c-ink3)', textAlign: 'center', lineHeight: '15px' }}>
              {currentMode === 'off' ? '下方可重新打开电流图。' :
                currentMode === 'animate' ? '左负右正，斜线段与实色段反向。' : '实色与斜线区的电流相差半个周期。'}
              {currentBands.hasAntiphase && currentMode !== 'off' && (
                <div style={{ color: 'var(--c-warn)', fontWeight: 600 }}>已出现反相段</div>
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
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', gap: 6, flexWrap: 'wrap', width: '100%', display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>E 面极坐标方向图 ({scale === 'linear' ? '线性场强' : 'dB, 下限 −30'})</span>
              <span>90° 为水平方向</span>
            </div>
            <svg width={248} height={248} viewBox="-124 -124 248 248" style={{cursor:'crosshair',touchAction:'none'}}
              aria-label="点选观察方向，θ 从上方轴线量起" role="img"
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setProbeFromSvg(e)}}
              onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setProbeFromSvg(e)}}>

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
              <text x={82} y={-8} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">90°</text>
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
                    points={polarData.snapshot}
                    fill="none"
                    stroke="var(--c-phase)"
                    strokeWidth={1.8}
                    strokeDasharray="6 3"
                    opacity={0.85}
                  />
                  <text
                    x={-122}
                    y={118}
                    fontSize={9}
                    fill="var(--c-phase)"
                    fontFamily="var(--f-mono)"
                  >
                    虚线快照 {ghostSnap.toFixed(3)}λ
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
              <g transform={'rotate('+probeDeg+')'}>
                <line x1="0" x2="0" y1="0" y2="-106" stroke="var(--w-blue)" strokeWidth="1.6"/>
                <circle r="4.6" cy={-probeRadius} fill="var(--w-blue)" stroke="var(--w-paper)" strokeWidth="1.3"/>
              </g>
            </svg>
            <label className="wb-sense">
              <b>探针 θ = {probeDeg}°</b>
              <input type="range" aria-label="观察方向 θ" min={0} max={180} value={probeDeg}
                onChange={e=>setProbeDeg(e.target.valueAsNumber)}/>
            </label>
            <div className="wb-small">点图移动蓝色探针，橙色虚线指向主瓣。</div>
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
              <div className="wb-label">
                三维方向图（绕 z 轴对称）
              </div>
              <svg width={235} height={150} viewBox="-105 -67 210 134">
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
              <div className="wb-label">
                <span>方向性曲线 D(L/λ)</span>
                <span style={{ color: 'var(--c-beam)' }}>虚线为侧向读数</span>
              </div>
              <svg width="100%" height={98} viewBox="0 0 260 98">
                {/* Grid */}
                <line x1={26} y1={80} x2={252} y2={80} stroke="var(--c-rule2)" />
                <line x1={26} y1={12} x2={26} y2={80} stroke="var(--c-rule2)" />
                {[0.5, 1.0, 1.27, 1.5, 2.0, 2.5, 3].map((tick) => {
                  const x = 26 + ((tick - .05) / 2.95) * 224;
                  return (
                    <g key={tick}>
                      <line x1={x} y1={12} x2={x} y2={80} stroke="var(--c-rule)" strokeDasharray="2 2" />
                      <text x={x} y={tick===1.27?14:93} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{tick}</text>
                    </g>
                  );
                })}
                {/* D_90 (dashed) */}
                <polyline
                  points={dCurve
                    .map((p) => {
                      const x = 26 + ((p.L - .05) / 2.95) * 224;
                      const y = 80 - (p.d90 / 4) * 66;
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
                      const x = 26 + ((p.L - .05) / 2.95) * 224;
                      const y = 80 - (p.D / 4) * 66;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                {/* Current L marker */}
                <text x="18" y="17" textAnchor="end" fontSize="10" fill="var(--w-muted)">4</text>
                <text x="18" y="83" textAnchor="end" fontSize="10" fill="var(--w-muted)">0</text>
                <g transform={'translate('+(26+(L-.05)/2.95*224)+' 0)'}>
                  <line y1="14" y2="80" stroke="var(--c-current)" strokeOpacity=".65"/>
                  <circle cy={80 - metrics.directivity / 4 * 66} r={4} fill="var(--c-current)" />
                  <circle cy={80 - metrics.d90 / 4 * 66} r={3.5} stroke="var(--w-blue)" strokeWidth="1.5" fill="var(--w-paper)" />
                </g>
              </svg>
            </div>
          </div>
        </div>

        <div className="wb-hint" role="status">
          同一距离、同样总辐射功率，沿 θ = {probeDeg}° 观察。<b>
            {referenceD < 1e-9
              ? targetD < 1e-9 ? '两副都在零点。' : '参考曲线在零点，无法计算比值。'
              : '此处功率密度是'+(hertzRef ? '理想电流元' : ' '+refLength.toFixed(3)+'λ 振子')+'的 '+(100 * targetD / referenceD).toFixed(1)+'%。'}
          </b> D({probeDeg}°) = {targetD.toFixed(3)}，参考值 {referenceD.toFixed(3)}。
          {Math.abs(probeDeg-90)<1 && metrics.d90 < metrics.directivity*.99
            ? '主瓣已偏离水平方向。把探针移到橙色虚线附近，看看读数。'
            : ghostSnap !== null ? '两条曲线各按自身峰值归一。改动探针角度，观察功率密度之比。'
            : '各方向图按自身峰值归一。锁定一条曲线再改杆长，比较两副天线。'}
        </div>
        {/* Sliders & switches */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', alignItems:'center', gap:10 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>拖端点或调全长 L</span>
              <b className="num">{L.toFixed(3)} λ</b>
            </span>
            <input
              type="range"
              aria-label="振子全长 L"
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
              ['none', '不叠加'],
              ['hertz', '叠加 sinθ'],
              ['halfwave', '叠加半波'],
            ] as const).map(([val, lbl]) => (
              <button key={val} type="button" aria-pressed={ghostSnap === null && refOverlay === val} onClick={() => { setGhostSnap(null); onChange({ refOverlay: val }); }}>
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
            <div className="v num">{metrics.d90.toFixed(3)} <small>({metrics.d90 < 1e-12 ? '−∞' : metrics.d90Dbi.toFixed(2)} dBi)</small></div>
          </div>
          <div className="ro">
            <div className="k">主瓣半功率宽度</div>
            <div className="v num">{metrics.hpbwDeg.toFixed(2)}°</div>
          </div>
          <div className="ro">
            <div className="k">主瓣方向（0°–180°）</div>
            <div className="v num">
              {metrics.mainLobeSymmetricDeg.length > 1
                ? `${metrics.mainLobeSymmetricDeg[0].toFixed(1)}°/${metrics.mainLobeSymmetricDeg[1].toFixed(1)}°`
                : `${metrics.mainLobeThetaDeg.toFixed(1)}°`}{' '}
              <small style={{whiteSpace:'nowrap'}}>· {metrics.lobeCount} 瓣</small>
            </div>
          </div>
          <div className="ro">
            <div className="k">波腹辐射电阻 R<sub>r</sub></div>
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
              {metrics.modelValid ? '输入电阻' : '⚠ 输入电阻不可信'}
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
  );
}
