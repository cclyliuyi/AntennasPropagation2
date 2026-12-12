import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Play, Pause, Plus, Trash2, RotateCcw } from 'lucide-react';
import { solveYagi, YAGI_PRESETS, type YagiElement } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S5State {
  elements: YagiElement[];
  aLambda: number;
  foldedDriven: boolean;
  z0: 50 | 75 | 300;
}

interface S5YagiStudioProps {
  state: S5State;
  onChange: (next: Partial<S5State>) => void;
  onJumpToLineage?: () => void;
}

/**
 * S5: Flagship Yagi-Uda Parasitic Array Design Studio (Spec §8 S5).
 * Features:
 * - Interactive top-down boom editor: drag any element horizontally (x/λ) or drag its tip vertically (L/λ)
 * - Live per-element current phasor dials (|I_n/I_1| ∠ φ_n)
 * - 3D WireScene view toggle with standing-wave current ribbons & parasitic short bars
 * - Synchronized E-plane (xz) and H-plane (xy) polar cuts (+x forward)
 * - Editable element table, 5 golden presets, reflector spacing sweep, and live P6 power balance meter
 */
export function S5YagiStudio({ state, onChange, onJumpToLineage }: S5YagiStudioProps) {
  const { elements, aLambda, foldedDriven, z0 } = state;
  const [viewMode, setViewMode] = useState<'topdown' | '3d'>('topdown');
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [sweepingRefl, setSweepingRefl] = useState(false);
  const [dragState, setDragState] = useState<{ idx: number; kind: 'x' | 'L' } | null>(null);
  const boomSvgRef = useRef<SVGSVGElement>(null);

  const res = useMemo(
    () => solveYagi(elements, { aLambda, foldedDriven, z0 }),
    [elements, aLambda, foldedDriven, z0],
  );

  const isVisible = useElementVisible(boomSvgRef);

  // Reflector spacing sweep 0.10 -> 0.30λ (Spec §8 S5 / G-09, dt-clamped & throttled ~20fps, pauses offscreen)
  useEffect(() => {
    if (!sweepingRefl || !isVisible) return;
    let alive = true;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    let elapsed = 0;
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed = (elapsed + dt) % 5.0;
      if (now - lastCommit >= 50) {
        lastCommit = now;
        const d = 0.1 + (elapsed / 5.0) * 0.2;
        const nextEl: YagiElement[] = [
          { L: 0.5, x: -Math.round(d * 1000) / 1000, label: '反射器' },
          { L: 0.47, x: 0, driven: true, label: '有源' },
        ];
        onChange({ elements: nextEl });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweepingRefl, isVisible]);

  // Boom coordinate mapping for interactive SVG editor
  const xBounds = useMemo(() => {
    let minX = -0.4;
    let maxX = 0.6;
    for (const el of elements) {
      if (el.x - 0.18 < minX) minX = el.x - 0.18;
      if (el.x + 0.18 > maxX) maxX = el.x + 0.18;
    }
    return { minX, maxX };
  }, [elements]);

  const mapBoomX = (xLam: number) => 38 + ((xLam - xBounds.minX) / (xBounds.maxX - xBounds.minX)) * 344;
  const unmapBoomX = (svgX: number) => xBounds.minX + ((svgX - 38) / 344) * (xBounds.maxX - xBounds.minX);

  const handleBoomPointerMove = (clientX: number, clientY: number) => {
    if (!dragState || !boomSvgRef.current) return;
    const rect = boomSvgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * 420;
    const svgY = ((clientY - rect.top) / rect.height) * 244;
    const idx = dragState.idx;
    if (idx < 0 || idx >= elements.length) return;

    const next = elements.map((el, i) => {
      if (i !== idx) return el;
      if (dragState.kind === 'x') {
        if (el.driven) return el; // Keep driven anchored at x=0 for clarity
        let newX = Math.round(unmapBoomX(svgX) * 200) / 200;
        newX = Math.max(-0.8, Math.min(1.8, newX));
        // Enforce minimum separation 0.05λ from all other elements
        for (let j = 0; j < elements.length; j++) {
          if (j !== idx && Math.abs(newX - elements[j].x) < 0.05) {
            newX = elements[j].x + (newX >= elements[j].x ? 0.05 : -0.05);
          }
        }
        return { ...el, x: Math.round(newX * 1000) / 1000 };
      } else {
        const halfPx = Math.abs(svgY - 122);
        const newL = Math.max(0.3, Math.min(0.6, Math.round(((halfPx / 156) * 1.0) * 1000) / 1000));
        return { ...el, L: newL };
      }
    });
    onChange({ elements: next });
  };

  // Build E-plane & H-plane polar polygons (+x forward points RIGHT at 0 deg)
  const polarPaths = useMemo(() => {
    const R = 64;
    const toPoly = (pts: Array<{ angleDeg: number; mag: number }>) =>
      pts
        .filter((_, idx) => idx % 2 === 0)
        .map((p) => {
          const rad = (p.angleDeg * Math.PI) / 180;
          const r = p.mag * R;
          return `${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`;
        })
        .join(' ');
    return {
      ePoly: toPoly(res.ePlane),
      hPoly: toPoly(res.hPlane),
    };
  }, [res.ePlane, res.hPlane]);

  // 3D segments for WireScene
  const segments3D = useMemo<WireSegment3D[]>(() => {
    const scale = elements.length > 4 ? 1.15 : 1.6;
    const xCenter = elements.reduce((acc, e) => acc + e.x, 0) / Math.max(1, elements.length);
    const minX = Math.min(...elements.map((e) => e.x)) - 0.08;
    const maxX = Math.max(...elements.map((e) => e.x)) + 0.08;

    const segs: WireSegment3D[] = [
      // Boom rod along x
      {
        points: [
          [(minX - xCenter) * scale, 0, 0],
          [(maxX - xCenter) * scale, 0, 0],
        ],
        radius: 0.016,
        color: '#6e7682',
      },
    ];

    res.elements.forEach((el) => {
      const xPos = (el.x - xCenter) * scale;
      const halfL = (el.L / 2) * scale;
      const prof = Array.from({ length: 15 }, (_, k) => {
        const u = -1 + (2 * k) / 14;
        return el.iRelMag * Math.sin(Math.PI * el.L * (1 - Math.abs(u))) * (Math.cos((el.iRelPhaseDeg * Math.PI) / 180) >= 0 ? 1 : -1);
      });
      segs.push({
        points: [
          [xPos, 0, -halfL],
          [xPos, 0, halfL],
        ],
        radius: el.driven ? 0.024 : 0.019,
        color: el.driven ? '#d9483b' : el.role === 'reflector' ? '#2c5d8a' : '#2e7d5b',
        feedAt: el.driven ? 'center' : 'none',
        shortedCenter: !el.driven,
        currentProfile: prof,
      });
    });

    return segs;
  }, [elements, res.elements]);

  const updateElement = (idx: number, patch: Partial<YagiElement>) => {
    setSweepingRefl(false);
    const next = elements.map((el, i) => (i === idx ? { ...el, ...patch } : el));
    onChange({ elements: next });
  };

  const addParasitic = (role: 'reflector' | 'director') => {
    if (elements.length >= 8) return;
    setSweepingRefl(false);
    if (role === 'reflector') {
      const minX = Math.min(...elements.map((e) => e.x));
      onChange({
        elements: [{ L: 0.5, x: Math.round((minX - 0.22) * 100) / 100, label: '反射器' }, ...elements],
      });
    } else {
      const maxX = Math.max(...elements.map((e) => e.x));
      onChange({
        elements: [...elements, { L: 0.43, x: Math.round((maxX + 0.25) * 100) / 100, label: `引向 ${elements.length}` }],
      });
    }
  };

  const removeElement = (idx: number) => {
    if (elements.length <= 1 || elements[idx].driven) return;
    setSweepingRefl(false);
    onChange({ elements: elements.filter((_, i) => i !== idx) });
    setSelectedIdx(0);
  };

  const presetKeys = ['single', 'with_reflector', 'with_director', 'yagi3', 'yagi6'] as const;

  return (
    <MathProse>
    <div
      className="sbx"
      id="S5"
      style={
        fullscreen
          ? {
              position: 'fixed',
              inset: 16,
              zIndex: 80,
              overflow: 'auto',
              boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
            }
          : undefined
      }
    >
      <div className="sbx-h">
        <span className="tag">S5 · 旗舰</span>
        <strong>八木-宇田寄生阵设计台（[Z][I] = [V] 互耦实时求解）</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={res.modelValid}
          shapeLabel="八木-宇田"
          onJumpToLineage={onJumpToLineage}
        />
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => setFullscreen((f) => !f)}
          aria-label={fullscreen ? '退出全屏' : '全屏展开设计台'}
        >
          {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S5YagiStudio}
        variant="sandbox"
        liveStatus={`${elements.length} 单元八木阵 · 方向性 ${res.directivityDbi.toFixed(2)} dBi · 前后比 ${res.fbDb.toFixed(1)} dB · 输入阻抗 ${res.zin.re.toFixed(1)}${res.zin.im >= 0 ? '+' : ''}j${res.zin.im.toFixed(1)} Ω`}
      />

      <div className="sbx-b" style={{ display: 'grid', gap: 12 }}>
        {/* Preset toolbar */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {presetKeys.map((pk) => {
            const p = YAGI_PRESETS[pk];
            return (
              <button
                key={pk}
                type="button"
                className="ibtn sm"
                title={p.desc}
                onClick={() => {
                  setSweepingRefl(false);
                  onChange({ elements: p.elements.map((e) => ({ ...e })), aLambda: p.aLambda });
                }}
              >
                {p.name}
              </button>
            );
          })}
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${sweepingRefl ? ' pri' : ''}`}
            onClick={() => setSweepingRefl((s) => !s)}
          >
            {sweepingRefl ? <Pause size={12} /> : <Play size={12} />}
            <span>{sweepingRefl ? '停止间距扫描' : '反射器间距扫描 0.10→0.30λ'}</span>
          </button>
          <div className="seg" role="group" aria-label="结构视图">
            <button type="button" aria-pressed={viewMode === 'topdown'} onClick={() => setViewMode('topdown')}>交互拖杆 + 相量</button>
            <button type="button" aria-pressed={viewMode === '3d'} onClick={() => setViewMode('3d')}>3D 立体结构</button>
          </div>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setSweepingRefl(false);
              onChange({
                elements: YAGI_PRESETS.yagi3.elements.map((e) => ({ ...e })),
                aLambda: 0.003,
                foldedDriven: false,
                z0: 50,
              });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* Flagship 3-column layout: Structure/Phasors | E & H Polar Cuts | Readouts */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(280px, 1.45fr) minmax(210px, 1fr) minmax(175px, 0.85fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Interactive Boom Editor + Phasor Dials OR 3D WireScene */}
          <div
            style={{
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
              <span>{viewMode === 'topdown' ? '拖杆体改位置 x/λ · 拖端点改长度 L/λ' : '3D 八木阵列与感应电流分布'}</span>
              <span style={{ color: 'var(--c-beam)' }}>+x 辐射方向 →</span>
            </div>

            {viewMode === 'topdown' ? (
              <svg
                ref={boomSvgRef}
                width="100%"
                height={244}
                viewBox="0 0 420 244"
                style={{ touchAction: 'none', userSelect: 'none', display: 'block' }}
                onPointerMove={(e) => handleBoomPointerMove(e.clientX, e.clientY)}
                onPointerUp={() => setDragState(null)}
                onPointerLeave={() => setDragState(null)}
              >
                {/* Boom axis */}
                <line x1={22} y1={122} x2={404} y2={122} stroke="var(--c-rule2)" strokeWidth={2.5} />
                <polygon points="406,122 396,117 396,127" fill="var(--c-beam)" />
                <text x={392} y={110} textAnchor="end" fontSize={9.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">主波束 +x</text>

                {res.elements.map((el, i) => {
                  const sx = mapBoomX(el.x);
                  const halfH = el.L * 156;
                  const col = el.driven ? 'var(--c-current)' : el.role === 'reflector' ? 'var(--c-beam)' : 'var(--c-geom)';
                  const isSel = selectedIdx === i;
                  const phRad = (el.iRelPhaseDeg * Math.PI) / 180;
                  const dialR = 13;
                  const vecLen = Math.min(1, el.iRelMag) * (dialR - 2);

                  return (
                    <g key={i}>
                      {/* Current magnitude glow envelope */}
                      <rect
                        x={sx - Math.max(3, el.iRelMag * 10)}
                        y={122 - halfH}
                        width={Math.max(6, el.iRelMag * 20)}
                        height={halfH * 2}
                        rx={6}
                        fill={col}
                        opacity={0.14}
                      />

                      {/* Element rod (drag x) */}
                      <line
                        x1={sx}
                        y1={122 - halfH}
                        x2={sx}
                        y2={122 + halfH}
                        stroke={col}
                        strokeWidth={isSel ? 5.5 : 4}
                        strokeLinecap="round"
                        style={{ cursor: el.driven ? 'pointer' : 'ew-resize' }}
                        onPointerDown={(e) => {
                          (e.target as Element).setPointerCapture(e.pointerId);
                          setSelectedIdx(i);
                          setSweepingRefl(false);
                          if (!el.driven) setDragState({ idx: i, kind: 'x' });
                        }}
                      />

                      {/* Driven feed dot or shorted center bar */}
                      {el.driven ? (
                        <circle cx={sx} cy={122} r={5} fill="var(--c-panel)" stroke="var(--c-current)" strokeWidth={2.5} />
                      ) : (
                        <rect x={sx - 4} y={119} width={8} height={6} rx={1.5} fill="var(--c-ink)" />
                      )}

                      {/* Top draggable length handle */}
                      <circle
                        cx={sx}
                        cy={122 - halfH}
                        r={6.5}
                        fill="var(--c-panel)"
                        stroke={col}
                        strokeWidth={2}
                        style={{ cursor: 'ns-resize' }}
                        onPointerDown={(e) => {
                          (e.target as Element).setPointerCapture(e.pointerId);
                          setSelectedIdx(i);
                          setSweepingRefl(false);
                          setDragState({ idx: i, kind: 'L' });
                        }}
                      />

                      {/* Element label above top tip */}
                      <text x={sx} y={122 - halfH - 10} textAnchor="middle" fontSize={9} fill={col} fontFamily="var(--f-mono)" fontWeight={700}>
                        {el.driven ? '源' : el.role === 'reflector' ? '反' : `引${i}`} {el.L.toFixed(2)}
                      </text>

                      {/* Mini Phasor Dial below element */}
                      <g transform={`translate(${sx}, 222)`}>
                        <circle cx={0} cy={0} r={dialR} fill="var(--c-panel)" stroke="var(--c-rule2)" strokeWidth={1} />
                        <line x1={-dialR} y1={0} x2={dialR} y2={0} stroke="var(--c-rule)" strokeWidth={0.7} />
                        <line x1={0} y1={-dialR} x2={0} y2={dialR} stroke="var(--c-rule)" strokeWidth={0.7} />
                        <line
                          x1={0}
                          y1={0}
                          x2={vecLen * Math.cos(phRad)}
                          y2={-vecLen * Math.sin(phRad)}
                          stroke={col}
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                        <circle cx={vecLen * Math.cos(phRad)} cy={-vecLen * Math.sin(phRad)} r={2.2} fill={col} />
                      </g>
                    </g>
                  );
                })}
                <text x={8} y={225} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">相量</text>
              </svg>
            ) : (
              <WireScene
                segments={segments3D}
                height={244}
                cameraPos={[1.9, 1.35, 2.3]}
                svgFallbackTitle="八木-宇田阵列三维视图"
              />
            )}

            {/* Add element buttons */}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn sm" disabled={elements.length >= 8} onClick={() => addParasitic('reflector')}>
                <Plus size={12} /> 加反射器
              </button>
              <button type="button" className="ibtn sm" disabled={elements.length >= 8} onClick={() => addParasitic('director')}>
                <Plus size={12} /> 加引向器
              </button>
              <span style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', marginLeft: 'auto' }}>
                {elements.length} / 8 单元
              </span>
            </div>
          </div>

          {/* Center: Stacked E-plane (xz) and H-plane (xy) polar cuts */}
          <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 10 }}>
            {[
              { title: 'E 面方向图 (xz 平面)', poly: polarPaths.ePoly, hpbw: res.hpbwEDeg, color: 'var(--c-beam)' },
              { title: 'H 面方向图 (xy 平面)', poly: polarPaths.hPoly, hpbw: res.hpbwHDeg, color: 'var(--c-current)' },
            ].map((pl) => (
              <div
                key={pl.title}
                style={{
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  borderRadius: 8,
                  padding: '6px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontSize: 10.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{pl.title}</span>
                  <span>HPBW {pl.hpbw.toFixed(1)}°</span>
                </div>
                <svg width={152} height={134} viewBox="-76 -67 152 134">
                  {[0.33, 0.67, 1].map((f) => (
                    <circle key={f} cx={0} cy={0} r={f * 64} fill="none" stroke="var(--c-rule)" strokeDasharray={f < 1 ? '2 2' : undefined} />
                  ))}
                  <line x1={-68} y1={0} x2={68} y2={0} stroke="var(--c-rule2)" />
                  <line x1={0} y1={-65} x2={0} y2={65} stroke="var(--c-rule2)" />
                  <polygon
                    points={pl.poly}
                    fill={`color-mix(in srgb, ${pl.color} 20%, transparent)`}
                    stroke={pl.color}
                    strokeWidth={2}
                  />
                  <text x={52} y={-4} fontSize={8} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+x</text>
                  <text x={-66} y={-4} fontSize={8} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−x</text>
                </svg>
              </div>
            ))}
          </div>

          {/* Right: Live metrics + P6 power conservation meter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="ro">
              <div className="k">最大方向性 D</div>
              <div className="v num">{res.directivityDbi.toFixed(2)} dBi <small>({res.directivity.toFixed(2)})</small></div>
            </div>
            <div className="ro">
              <div className="k">前后比 F/B (±30°最差)</div>
              <div className="v num">{res.fbDb.toFixed(2)} dB <small>({res.fbWorst30Db.toFixed(1)})</small></div>
            </div>
            <div className="ro">
              <div className="k">HPBW (E面 / H面)</div>
              <div className="v num">{res.hpbwEDeg.toFixed(1)}° / {res.hpbwHDeg.toFixed(1)}°</div>
            </div>
            <div className="ro">
              <div className="k">输入阻抗 Z_in ({foldedDriven ? '折合×4' : '普通'})</div>
              <div className="v num" style={{ fontSize: 13 }}>
                {res.zin.re.toFixed(1)} {res.zin.im >= 0 ? '+' : '−'} j{Math.abs(res.zin.im).toFixed(1)} Ω
              </div>
            </div>
            <div className="ro">
              <div className="k">VSWR ({z0} Ω) · 臂长</div>
              <div className="v num">
                {res.vswr < 99 ? res.vswr.toFixed(2) : '>99'} · {res.boomLambda.toFixed(2)}λ
              </div>
            </div>
            <div
              className="ro"
              style={{
                borderColor: res.powerBalanceErrPct < 0.5 ? 'var(--c-geom)' : 'var(--c-warn)',
                background: 'var(--c-sunk)',
              }}
            >
              <div className="k">P6 功率守恒核验 (P_in vs P_rad)</div>
              <div className="v num" style={{ fontSize: 12, color: res.powerBalanceErrPct < 0.5 ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                误差 {res.powerBalanceErrPct.toFixed(3)}% {res.powerBalanceErrPct < 0.5 ? '✔' : '!'}
              </div>
            </div>
          </div>
        </div>

        {/* Global controls */}
        <div className="ctrls" style={{ gridTemplateColumns: 'minmax(200px, 1fr) auto auto', alignItems: 'center', gap: 10 }}>
          <label className="sl">
            <span className="lb">
              <span>全体导线半径 a / λ</span>
              <b className="num">{aLambda.toFixed(4)} λ</b>
            </span>
            <input
              type="range"
              min={-4}
              max={-2}
              step={0.04}
              value={Math.log10(Math.max(1e-4, Math.min(1e-2, aLambda)))}
              onChange={(e) => onChange({ aLambda: Math.pow(10, parseFloat(e.target.value)) })}
            />
          </label>
          <button
            type="button"
            className={`ibtn sm${foldedDriven ? ' pri' : ''}`}
            onClick={() => onChange({ foldedDriven: !foldedDriven })}
          >
            有源折合 ×4 {foldedDriven ? '（已开）' : ''}
          </button>
          <div className="seg" role="group" aria-label="匹配阻抗 Z0">
            {([50, 75, 300] as const).map((z) => (
              <button key={z} type="button" aria-pressed={z0 === z} onClick={() => onChange({ z0: z })}>
                Z₀={z}Ω
              </button>
            ))}
          </div>
        </div>

        {/* Editable element table */}
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
            <thead>
              <tr>
                <th>#</th>
                <th>角色</th>
                <th>长度 L / λ (0.30–0.60)</th>
                <th>位置 x / λ</th>
                <th>感应电流 |Iₙ/I₁|</th>
                <th>相位 ∠Iₙ</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {res.elements.map((el, i) => (
                <tr key={i} style={selectedIdx === i ? { background: 'color-mix(in srgb, var(--c-beam) 8%, transparent)' } : undefined}>
                  <td className="num">{i + 1}</td>
                  <td>
                    <span
                      style={{
                        fontWeight: 600,
                        color: el.driven ? 'var(--c-current)' : el.role === 'reflector' ? 'var(--c-beam)' : 'var(--c-geom)',
                      }}
                    >
                      {el.driven ? '有源振子' : el.role === 'reflector' ? '反射器' : '引向器'}
                    </span>
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0.3}
                      max={0.6}
                      step={0.005}
                      value={Number(el.L.toFixed(3))}
                      aria-label={`单元 ${i + 1} 长度`}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) updateElement(i, { L: Math.max(0.3, Math.min(0.6, v)) });
                      }}
                      style={{ width: 74, fontFamily: 'var(--f-mono)', padding: '2px 5px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={-1.0}
                      max={2.0}
                      step={0.01}
                      disabled={el.driven}
                      value={Number(el.x.toFixed(3))}
                      aria-label={`单元 ${i + 1} 位置`}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) updateElement(i, { x: Math.max(-1, Math.min(2, v)) });
                      }}
                      style={{ width: 74, fontFamily: 'var(--f-mono)', padding: '2px 5px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: el.driven ? 'var(--c-sunk)' : 'var(--c-panel)', color: 'var(--c-ink)' }}
                    />
                  </td>
                  <td className="num">{el.iRelMag.toFixed(4)}</td>
                  <td className="num">{el.iRelPhaseDeg >= 0 ? '+' : ''}{el.iRelPhaseDeg.toFixed(1)}°</td>
                  <td>
                    {!el.driven && (
                      <button
                        type="button"
                        className="ibtn sm ghost"
                        aria-label={`删除单元 ${i + 1}`}
                        onClick={() => removeElement(i)}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
