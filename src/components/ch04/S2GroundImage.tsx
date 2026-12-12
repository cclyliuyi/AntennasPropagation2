import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  elevationPattern,
  groundFactor,
  groundReflectionCoeff,
  heightForLowestLobeDeg,
  type GroundAntennaType,
  type GroundConfig,
  type GroundSurfaceType,
} from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { MathProse } from '../RichText.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S2State {
  type: GroundAntennaType;
  h: number;
  probeDeg: number;
  ground: GroundSurfaceType;
  freqMhz: number;
  epsR: number;
  sigma: number;
  viewMode: 'geometry' | 'ripple';
}

interface S2GroundImageProps {
  state: S2State;
  onChange: (next: Partial<S2State>) => void;
  onJumpToLineage?: () => void;
}

const ANTENNA_TYPES: Array<{ id: GroundAntennaType; label: string; short: string }> = [
  { id: 'horizontal_halfwave', label: '水平半波振子', short: '水平 λ/2' },
  { id: 'vertical_short', label: '垂直短振子', short: '垂直短' },
  { id: 'monopole_qwave', label: 'λ/4 单极子 (h=0)', short: 'λ/4 单极' },
  { id: 'vertical_halfwave', label: '垂直半波振子', short: '垂直 λ/2' },
];

const GROUND_SURFACES: Array<{ id: GroundSurfaceType; label: string }> = [
  { id: 'pec', label: '理想导电 (PEC)' },
  { id: 'sea', label: '海水' },
  { id: 'average', label: '中等土壤' },
  { id: 'dry', label: '干土' },
  { id: 'custom', label: '自定义' },
];

const NARRATIVE_PRESETS: Array<{ label: string; note: string; patch: Partial<S2State> }> = [
  { label: 'A · 水平 h=0.25λ', note: '单瓣朝天 90°，D=7.48 dBi', patch: { type: 'horizontal_halfwave', h: 0.25, ground: 'pec', probeDeg: 90 } },
  { label: 'B · 水平 h=0.50λ', note: '主瓣 30°，0°/90° 零点，D=8.42 dBi', patch: { type: 'horizontal_halfwave', h: 0.5, ground: 'pec', probeDeg: 30 } },
  { label: 'C · 水平 h=1.00λ', note: '双瓣 14.5°/48.6°，30° 处恰为零点！', patch: { type: 'horizontal_halfwave', h: 1.0, ground: 'pec', probeDeg: 30 } },
  { label: 'D · λ/4 单极子', note: 'h=0，阻抗减半 36.5+j21.3 Ω，D 加倍 5.16 dBi', patch: { type: 'monopole_qwave', h: 0, ground: 'pec', probeDeg: 0 } },
];

/**
 * S2: Ground Image Theory, Monopole & Elevation Lobe Interference Sandbox (Spec §8 S2).
 * Supports both geometric ray/path-difference view and 2D wave-ripple interference canvas,
 * plus PEC and Chapter 9 Fresnel real-ground reflection overlay.
 */
export const S2GroundImage = memo(function S2GroundImage({ state, onChange, onJumpToLineage }: S2GroundImageProps) {
  const { type, h, probeDeg, ground, freqMhz, epsR, sigma, viewMode } = state;
  const [ripplePlaying, setRipplePlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const rippleCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgDataRef = useRef<ImageData | null>(null);
  const phaseRef = useRef(0);
  const isVisible = useElementVisible(rootRef, '180px');

  const groundCfg: GroundConfig = useMemo(
    () => ({ surface: ground, freqMhz, epsR, sigma }),
    [ground, freqMhz, epsR, sigma],
  );

  const res = useMemo(() => elevationPattern(type, h, groundCfg), [type, h, groundCfg]);
  const pecRef = useMemo(
    () => (ground === 'pec' ? res : elevationPattern(type, h, { surface: 'pec' })),
    [type, h, ground, res],
  );

  const isHorizontal = type === 'horizontal_halfwave';
  const pol: 'H' | 'V' = isHorizontal ? 'H' : 'V';
  const effH = res.hLambda;
  const probeRad = (probeDeg * Math.PI) / 180;
  const probeGamma = useMemo(
    () => groundReflectionCoeff(probeRad, pol, groundCfg),
    [probeRad, pol, groundCfg],
  );
  const probeGf = useMemo(
    () => groundFactor(effH, probeRad, pol, groundCfg),
    [effH, probeRad, pol, groundCfg],
  );
  const probeSample = res.samples[Math.max(0, Math.min(90, Math.round(probeDeg)))] ?? res.samples[0];
  const pathDiffLambda = 2 * effH * Math.sin(probeRad);

  // Render 2D wave-ripple interference field (real source + image source)
  useEffect(() => {
    if (viewMode !== 'ripple') return;
    const canvas = rippleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 280;
    const H = 180;
    let img = imgDataRef.current;
    if (!img || img.width !== W || img.height !== H) {
      img = ctx.createImageData(W, H);
      imgDataRef.current = img;
    }
    const data = img.data;
    const k = 2 * Math.PI;
    const hSim = type === 'monopole_qwave' ? 0.02 : Math.max(0.08, Math.min(2.2, effH));
    // Half-width in wavelengths shown on canvas
    const xSpan = Math.max(2.6, hSim * 2.2 + 1.4);
    const zSpan = xSpan * (H / W);
    const groundRow = Math.round(H * 0.78);
    // Representative reflection sign for ripple view
    const gRe = ground === 'pec' ? (isHorizontal ? -1 : 1) : probeGamma.re;
    const gIm = ground === 'pec' ? 0 : probeGamma.im;

    const drawFrame = (omegaT: number) => {
      for (let py = 0; py < H; py++) {
        const z = ((groundRow - py) / groundRow) * zSpan;
        const dz1 = z - hSim;
        const dz2 = z + hSim;
        const dz1_2 = dz1 * dz1;
        const dz2_2 = dz2 * dz2;
        for (let px = 0; px < W; px++) {
          const idx = (py * W + px) * 4;
          if (py >= groundRow) {
            // Subsurface earth shading
            const depth = (py - groundRow) / (H - groundRow);
            data[idx] = (196 - depth * 28 + 0.5) | 0;
            data[idx + 1] = (182 - depth * 28 + 0.5) | 0;
            data[idx + 2] = (160 - depth * 26 + 0.5) | 0;
            data[idx + 3] = 255;
            continue;
          }
          const x = ((px - W / 2) / (W / 2)) * xSpan;
          const x2 = x * x;
          const r1Raw = Math.sqrt(x2 + dz1_2);
          const r2Raw = Math.sqrt(x2 + dz2_2);
          const r1 = r1Raw > 0.08 ? r1Raw : 0.08;
          const r2 = r2Raw > 0.08 ? r2Raw : 0.08;
          const ph1 = omegaT - k * r1;
          const ph2 = omegaT - k * r2;
          const inv1 = 1 / Math.sqrt(r1 + 0.12);
          const inv2 = 1 / Math.sqrt(r2 + 0.12);

          // Real field Re[ (e^{j ph1}/sqrt(r1)) + (gRe + j gIm)*(e^{j ph2}/sqrt(r2)) ]
          const c2 = Math.cos(ph2);
          const s2 = Math.sin(ph2);
          const val = Math.cos(ph1) * inv1 + (gRe * c2 - gIm * s2) * inv2;
          const clamped = Math.max(-1, Math.min(1, val * 0.62));

          // Editorial warm-cream / beam-blue / current-vermilion wave palette
          if (clamped >= 0) {
            const t = clamped;
            data[idx] = Math.round(246 - t * 204);
            data[idx + 1] = Math.round(243 - t * 145);
            data[idx + 2] = Math.round(237 - t * 55);
          } else {
            const t = -clamped;
            data[idx] = Math.round(246 - t * 32);
            data[idx + 1] = Math.round(243 - t * 172);
            data[idx + 2] = Math.round(237 - t * 178);
          }
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      // Overlay ground line, real source, and image ghost
      ctx.strokeStyle = '#3a342c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundRow);
      ctx.lineTo(W, groundRow);
      ctx.stroke();

      const syReal = groundRow - (hSim / zSpan) * groundRow;
      const syImg = Math.min(H - 6, groundRow + (hSim / zSpan) * groundRow);
      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.arc(W / 2, syReal, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#d9483b';
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(W / 2, syImg, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    drawFrame(phaseRef.current);
    if (!ripplePlaying || !isVisible) return;

    let alive = true;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      phaseRef.current += dt * 4.2;
      drawFrame(phaseRef.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [viewMode, ripplePlaying, isVisible, effH, type, ground, isHorizontal, probeGamma.re, probeGamma.im]);

  // Build semicircular elevation polar path (0 deg = right horizon, 90 deg = zenith, 180 deg = left horizon)
  const polarPaths = useMemo(() => {
    const R = 112;
    const makePath = (samples: Array<{ elevDeg: number; norm: number }>) => {
      const pts: string[] = [];
      // Right quadrant: elev 0 -> 90
      for (const s of samples) {
        const rad = (s.elevDeg * Math.PI) / 180;
        const r = s.norm * R;
        pts.push(`${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`);
      }
      // Left mirror quadrant: elev 89 -> 0
      for (let i = samples.length - 2; i >= 0; i--) {
        const s = samples[i];
        const rad = (s.elevDeg * Math.PI) / 180;
        const r = s.norm * R;
        pts.push(`${(-r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`);
      }
      return pts.join(' ');
    };
    return {
      active: makePath(res.samples),
      pec: makePath(pecRef.samples),
    };
  }, [res.samples, pecRef.samples]);

  // Geometric side-view coordinates
  const sideYGround = 132;
  const maxPxH = 82;
  const hPx = type === 'monopole_qwave' ? 0 : Math.max(12, Math.min(maxPxH, (effH / 2.2) * maxPxH));
  const yReal = sideYGround - hPx;
  const yImg = sideYGround + hPx;
  const dxRay = Math.cos(probeRad);
  const dyRay = -Math.sin(probeRad);

  return (
    <MathProse>
    <div className="sbx" id="S2" ref={rootRef}>
      <div className="sbx-h">
        <span className="tag">S2</span>
        <strong>地面镜像干涉模拟器（理想地与真实地面）</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={true}
          label={ground === 'pec' ? '理想导电地镜像模型' : '真实地面 Fresnel 反射'}
          scopeNote={
            ground === 'pec'
              ? '理想导电地假设地表面切向电场严格为零（反射系数 Γ_H = −1, Γ_V = +1），对海水或密集径向地网的中短波近似成立。可切换“真实地面”调用第 9 章菲涅耳反射计算模型对比低仰角衰减。'
              : '已启用第 9 章真实地面复反射系数 Γ_H(Δ)/Γ_V(Δ) 模型，可见垂直极化在掠射角附近出现布鲁斯特角相移与地平线场强回落。'
          }
          shapeLabel={type === 'monopole_qwave' ? 'λ/4 单极子' : '地面镜像阵'}
          onJumpToLineage={onJumpToLineage}
        />
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* Narrative stage presets + view mode */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {NARRATIVE_PRESETS.map((p) => {
            const active =
              p.patch.type === type &&
              (type === 'monopole_qwave' || Math.abs((p.patch.h ?? h) - h) < 0.015) &&
              ground === 'pec';
            return (
              <button
                key={p.label}
                type="button"
                className={`ibtn sm${active ? ' pri' : ''}`}
                title={p.note}
                onClick={() => onChange(p.patch)}
              >
                {p.label}
              </button>
            );
          })}
          <span style={{ flex: 1 }} />
          <div className="seg" role="group" aria-label="视图模式">
            <button type="button" aria-pressed={viewMode === 'geometry'} onClick={() => onChange({ viewMode: 'geometry' })}>
              几何与程差
            </button>
            <button type="button" aria-pressed={viewMode === 'ripple'} onClick={() => onChange({ viewMode: 'ripple' })}>
              波纹干涉
            </button>
          </div>
          {viewMode === 'ripple' && (
            <button
              type="button"
              className={`ibtn sm${ripplePlaying ? ' pri' : ''}`}
              onClick={() => setRipplePlaying((v) => !v)}
            >
              {ripplePlaying ? <Pause size={12} /> : <Play size={12} />}
              <span>{ripplePlaying ? '暂停' : '波纹动画'}</span>
            </button>
          )}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() =>
              onChange({
                type: 'horizontal_halfwave',
                h: 0.5,
                probeDeg: 30,
                ground: 'pec',
                viewMode: 'geometry',
              })
            }
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* Main 2-column stage: Left 55% Geometry/Ripple | Right 45% Semicircle Elevation Polar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(280px, 1.2fr) minmax(250px, 1fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left pane */}
          <div
            style={{
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>
                {viewMode === 'geometry'
                  ? `镜像侧视图 · ${isHorizontal ? '水平电流 → 像反向 (−1)' : '垂直电流 → 像同向 (+1)'}`
                  : '双源波纹干涉场（真实源 + 镜像源）'}
              </span>
              <span style={{ color: 'var(--c-geom)' }}>
                程差 2h sinΔ = {pathDiffLambda.toFixed(3)}λ
              </span>
            </div>

            {viewMode === 'geometry' ? (
              <svg width="100%" height={232} viewBox="0 0 360 232" style={{ display: 'block' }}>
                <defs>
                  <marker id="s2-arr-red" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                    <path d="M0,0 L7,3.5 L0,7 Z" fill="var(--c-current)" />
                  </marker>
                  <marker id="s2-arr-ghost" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                    <path d="M0,0 L7,3.5 L0,7 Z" fill="var(--c-current)" opacity="0.48" />
                  </marker>
                  <marker id="s2-arr-ray" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="var(--c-beam)" />
                  </marker>
                </defs>

                {/* Subsurface earth fill */}
                <rect
                  x={0}
                  y={sideYGround}
                  width={360}
                  height={232 - sideYGround}
                  fill={ground === 'pec' ? 'color-mix(in srgb, var(--c-ink) 8%, transparent)' : 'color-mix(in srgb, var(--c-medium-1) 18%, transparent)'}
                />
                {/* Ground plane line */}
                <line x1={8} y1={sideYGround} x2={352} y2={sideYGround} stroke="var(--c-ink)" strokeWidth={2.5} />
                <text x={14} y={sideYGround + 15} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  {ground === 'pec' ? '理想导电地 z=0 (E_切向 = 0)' : `真实地面 (${GROUND_SURFACES.find((g) => g.id === ground)?.label})`}
                </text>

                {/* Height dimension line */}
                {type !== 'monopole_qwave' && (
                  <g>
                    <line x1={62} y1={yReal} x2={62} y2={sideYGround} stroke="var(--c-geom)" strokeWidth={1.2} strokeDasharray="3 2" />
                    <text x={14} y={(yReal + sideYGround) / 2 + 4} fontSize={10.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">
                      h={effH.toFixed(2)}λ
                    </text>
                    <line x1={62} y1={sideYGround} x2={62} y2={yImg} stroke="var(--c-ink3)" strokeWidth={1} strokeDasharray="2 2" />
                    <text x={14} y={(sideYGround + yImg) / 2 + 4} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      −h (像)
                    </text>
                  </g>
                )}

                {/* Parallel rays to far-field probe angle Delta */}
                {type !== 'monopole_qwave' && (
                  <g>
                    <line
                      x1={110}
                      y1={yReal}
                      x2={110 + dxRay * 200}
                      y2={yReal + dyRay * 200}
                      stroke="var(--c-beam)"
                      strokeWidth={1.7}
                      markerEnd="url(#s2-arr-ray)"
                    />
                    <line
                      x1={110}
                      y1={yImg}
                      x2={110 + dxRay * 200}
                      y2={yImg + dyRay * 200}
                      stroke="var(--c-beam)"
                      strokeWidth={1.4}
                      strokeDasharray="4 3"
                      opacity={0.75}
                      markerEnd="url(#s2-arr-ray)"
                    />
                    {/* Perpendicular drop from real source onto image ray showing 2h sin(Delta) */}
                    {(() => {
                      const dH = yImg - yReal; // = 2*hPx
                      const projLen = dH * Math.sin(probeRad);
                      const fx = 110 + projLen * dxRay;
                      const fy = yImg + projLen * dyRay;
                      return (
                        <g>
                          <line x1={110} y1={yReal} x2={fx} y2={fy} stroke="var(--c-warn)" strokeWidth={1.2} strokeDasharray="2 2" />
                          <line x1={110} y1={yImg} x2={fx} y2={fy} stroke="var(--c-warn)" strokeWidth={3} />
                          <text x={Math.min(260, fx + 8)} y={Math.min(218, fy + 10)} fontSize={10} fill="var(--c-warn)" fontFamily="var(--f-mono)" fontWeight={700}>
                            2h sinΔ
                          </text>
                        </g>
                      );
                    })()}
                    {/* Elevation angle label */}
                    <line x1={110} y1={yReal} x2={165} y2={yReal} stroke="var(--c-rule2)" strokeDasharray="2 2" />
                    <text x={156} y={yReal - 4} fontSize={10} fill="var(--c-beam)" fontFamily="var(--f-mono)">
                      Δ={probeDeg}°
                    </text>
                  </g>
                )}

                {/* Real antenna + Image antenna */}
                {type === 'horizontal_halfwave' && (
                  <g>
                    {/* Real horizontal dipole shown side-on with current arrow pointing right/into page */}
                    <line x1={84} y1={yReal} x2={136} y2={yReal} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
                    <line x1={92} y1={yReal - 10} x2={128} y2={yReal - 10} stroke="var(--c-current)" strokeWidth={2.2} markerEnd="url(#s2-arr-red)" />
                    <circle cx={110} cy={yReal} r={4} fill="var(--c-current)" />
                    <text x={142} y={yReal - 8} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-mono)">真实电流 →</text>

                    {/* Image horizontal dipole (REVERSED current!) */}
                    <line x1={84} y1={yImg} x2={136} y2={yImg} stroke="var(--c-ink)" strokeWidth={3.5} strokeDasharray="5 3" opacity={0.45} />
                    <line x1={128} y1={yImg + 12} x2={92} y2={yImg + 12} stroke="var(--c-current)" strokeWidth={2.2} opacity={0.55} markerEnd="url(#s2-arr-ghost)" />
                    <circle cx={110} cy={yImg} r={3.5} fill="var(--c-current)" opacity={0.45} />
                    <text x={142} y={yImg + 15} fontSize={10} fill="var(--c-current)" opacity={0.75} fontFamily="var(--f-mono)">
                      镜像电流 ← (反相)
                    </text>
                  </g>
                )}

                {type === 'monopole_qwave' && (
                  <g>
                    {/* Real quarter-wave monopole */}
                    <line x1={110} y1={sideYGround - 4} x2={110} y2={sideYGround - 62} stroke="var(--c-ink)" strokeWidth={4.5} strokeLinecap="round" />
                    <line x1={124} y1={sideYGround - 12} x2={124} y2={sideYGround - 54} stroke="var(--c-current)" strokeWidth={2.2} markerEnd="url(#s2-arr-red)" />
                    <circle cx={110} cy={sideYGround - 3} r={4.5} fill="var(--c-current)" />
                    <text x={134} y={sideYGround - 34} fontSize={10.5} fill="var(--c-current)" fontFamily="var(--f-mono)">真实 λ/4 单极 ↑</text>

                    {/* Image lower half */}
                    <line x1={110} y1={sideYGround + 4} x2={110} y2={sideYGround + 62} stroke="var(--c-ink)" strokeWidth={4} strokeDasharray="5 3" opacity={0.42} />
                    <line x1={124} y1={sideYGround + 54} x2={124} y2={sideYGround + 12} stroke="var(--c-current)" strokeWidth={2.2} opacity={0.52} markerEnd="url(#s2-arr-ghost)" />
                    <text x={134} y={sideYGround + 38} fontSize={10.5} fill="var(--c-current)" opacity={0.75} fontFamily="var(--f-mono)">镜像下半臂 ↑ (同向)</text>
                    {/* Ray */}
                    <line
                      x1={110}
                      y1={sideYGround}
                      x2={110 + dxRay * 190}
                      y2={sideYGround + dyRay * 190}
                      stroke="var(--c-beam)"
                      strokeWidth={1.7}
                      markerEnd="url(#s2-arr-ray)"
                    />
                  </g>
                )}

                {(type === 'vertical_short' || type === 'vertical_halfwave') && (
                  <g>
                    <line x1={110} y1={yReal + 16} x2={110} y2={yReal - 16} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
                    <line x1={122} y1={yReal + 14} x2={122} y2={yReal - 14} stroke="var(--c-current)" strokeWidth={2} markerEnd="url(#s2-arr-red)" />
                    <circle cx={110} cy={yReal} r={4} fill="var(--c-current)" />
                    <text x={130} y={yReal - 6} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-mono)">真实 ↑</text>

                    <line x1={110} y1={yImg + 16} x2={110} y2={yImg - 16} stroke="var(--c-ink)" strokeWidth={3.5} strokeDasharray="4 3" opacity={0.42} />
                    <line x1={122} y1={yImg + 14} x2={122} y2={yImg - 14} stroke="var(--c-current)" strokeWidth={2} opacity={0.52} markerEnd="url(#s2-arr-ghost)" />
                    <text x={130} y={yImg + 4} fontSize={10} fill="var(--c-current)" opacity={0.75} fontFamily="var(--f-mono)">镜像 ↑ (同向)</text>
                  </g>
                )}
              </svg>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <canvas
                  ref={rippleCanvasRef}
                  width={280}
                  height={180}
                  style={{ width: '100%', maxWidth: 360, height: 210, borderRadius: 6, border: '1px solid var(--c-rule2)', imageRendering: 'auto' }}
                />
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)' }}>
                  实点 = 真实天线 · 虚圈 = 地下镜像 · 蓝/红明暗条纹 = 干涉波瓣与零点通道
                </div>
              </div>
            )}
          </div>

          {/* Right pane: Semicircle elevation pattern (0-90-180 deg) */}
          <div
            style={{
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
              <span>仰角方向图 (0°–90°–180°)</span>
              <span>{ground === 'pec' ? '理想导电地' : '虚线=PEC / 实线=真实地'}</span>
            </div>

            <svg width="100%" height={186} viewBox="-142 -136 284 156">
              {/* Semicircle grid */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const r = frac * 112;
                return (
                  <path
                    key={frac}
                    d={`M ${-r},0 A ${r},${r} 0 0,1 ${r},0`}
                    fill="none"
                    stroke="var(--c-rule)"
                    strokeDasharray={frac < 1 ? '3 3' : undefined}
                  />
                );
              })}
              {/* Radial angle lines 30, 60, 90, 120, 150 */}
              {[30, 60, 90, 120, 150].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={0}
                    y1={0}
                    x2={114 * Math.cos(rad)}
                    y2={-114 * Math.sin(rad)}
                    stroke="var(--c-rule)"
                    strokeDasharray="2 3"
                  />
                );
              })}
              {/* Ground baseline */}
              <line x1={-124} y1={0} x2={124} y2={0} stroke="var(--c-ink)" strokeWidth={2} />

              {/* Angle labels */}
              <text x={118} y={13} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0°</text>
              <text x={-132} y={13} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">180°</text>
              <text x={-12} y={-120} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">90° 天顶</text>
              <text x={96} y={-62} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">30°</text>
              <text x={56} y={-104} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">60°</text>

              {/* PEC dashed reference when real ground is selected */}
              {ground !== 'pec' && (
                <polygon
                  points={polarPaths.pec}
                  fill="none"
                  stroke="var(--c-approx)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              )}

              {/* Active elevation pattern */}
              <polygon
                points={polarPaths.active}
                fill="color-mix(in srgb, var(--c-beam) 20%, transparent)"
                stroke="var(--c-beam)"
                strokeWidth={2.2}
              />

              {/* Peak markers */}
              {res.peakElevDeg.slice(0, 4).map((pk) => {
                const rad = (pk * Math.PI) / 180;
                return (
                  <circle
                    key={`pk-${pk.toFixed(2)}`}
                    cx={112 * Math.cos(rad)}
                    cy={-112 * Math.sin(rad)}
                    r={3.2}
                    fill="var(--c-beam)"
                  />
                );
              })}

              {/* Probe angle Delta line */}
              <line
                x1={0}
                y1={0}
                x2={116 * Math.cos(probeRad)}
                y2={-116 * Math.sin(probeRad)}
                stroke="var(--c-current)"
                strokeWidth={1.6}
                strokeDasharray="3 2"
              />
              <circle
                cx={probeSample.norm * 112 * Math.cos(probeRad)}
                cy={-probeSample.norm * 112 * Math.sin(probeRad)}
                r={4.5}
                fill="var(--c-current)"
                stroke="var(--c-panel)"
                strokeWidth={1.5}
              />
            </svg>

            <div style={{ fontSize: 10.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
              <span>探针 Δ={probeDeg}°：{probeSample.db <= -34 ? '零点 (< −34 dB)' : `${probeSample.db.toFixed(1)} dB`}</span>
              <span>压低到 15° 需 h={heightForLowestLobeDeg(15).toFixed(3)}λ</span>
            </div>
          </div>
        </div>

        {/* Controls row */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', marginBottom: 4 }}>天线类型与朝向</div>
            <div className="seg" role="group" aria-label="天线类型" style={{ flexWrap: 'wrap' }}>
              {ANTENNA_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={type === t.id}
                  onClick={() => onChange({ type: t.id, ...(t.id === 'monopole_qwave' ? { h: 0 } : h < 0.05 ? { h: 0.5 } : {}) })}
                >
                  {t.short}
                </button>
              ))}
            </div>
          </div>

          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>架设高度 h / λ</span>
              <b className="num">{type === 'monopole_qwave' ? '0（直接落地）' : `${effH.toFixed(2)} λ`}</b>
            </span>
            <input
              type="range"
              min={type === 'vertical_halfwave' ? 0.25 : 0.05}
              max={3.0}
              step={0.01}
              disabled={type === 'monopole_qwave'}
              value={effH}
              onChange={(e) => onChange({ h: parseFloat(e.target.value) })}
            />
          </label>

          <label className="sl" data-tok="beam">
            <span className="lb">
              <span>探针仰角 Δ</span>
              <b className="num">{probeDeg.toFixed(0)}°（F_地 = {probeGf.mag.toFixed(2)}）</b>
            </span>
            <input
              type="range"
              min={0}
              max={90}
              step={1}
              value={probeDeg}
              onChange={(e) => onChange({ probeDeg: parseInt(e.target.value, 10) })}
            />
          </label>

          <div>
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', marginBottom: 4 }}>地面类型</div>
            <div className="seg" role="group" aria-label="地面类型" style={{ flexWrap: 'wrap' }}>
              {GROUND_SURFACES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={ground === g.id}
                  onClick={() => onChange({ ground: g.id })}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real ground extra parameters */}
        {ground !== 'pec' && (
          <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, paddingTop: 4, borderTop: '1px dashed var(--c-rule)' }}>
            <label className="sl">
              <span className="lb"><span>工作频率 f</span><b className="num">{freqMhz.toFixed(1)} MHz</b></span>
              <input
                type="range"
                min={3}
                max={300}
                step={0.5}
                value={freqMhz}
                onChange={(e) => onChange({ freqMhz: parseFloat(e.target.value) })}
              />
            </label>
            {ground === 'custom' && (
              <>
                <label className="sl">
                  <span className="lb"><span>相对介电常数 ε_r</span><b className="num">{epsR.toFixed(1)}</b></span>
                  <input
                    type="range"
                    min={2}
                    max={81}
                    step={0.5}
                    value={epsR}
                    onChange={(e) => onChange({ epsR: parseFloat(e.target.value) })}
                  />
                </label>
                <label className="sl">
                  <span className="lb"><span>电导率 σ (S/m)</span><b className="num">{sigma.toFixed(4)}</b></span>
                  <input
                    type="range"
                    min={0.0005}
                    max={5}
                    step={0.005}
                    value={sigma}
                    onChange={(e) => onChange({ sigma: parseFloat(e.target.value) })}
                  />
                </label>
              </>
            )}
            <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', alignSelf: 'center' }}>
              探针反射系数 Γ({probeDeg}°) = {probeGf.gammaMag.toFixed(3)} ∠ {probeGf.gammaPhaseDeg.toFixed(1)}°
            </div>
          </div>
        )}

        {/* Readout cards */}
        <div className="readouts">
          <div className="ro">
            <div className="k">最低波瓣仰角</div>
            <div className="v num">{res.lowestLobeDeg.toFixed(2)}°</div>
          </div>
          <div className="ro">
            <div className="k">全部波瓣峰仰角</div>
            <div className="v num" style={{ fontSize: 13 }}>
              {res.peakElevDeg.slice(0, 5).map((d) => `${d.toFixed(1)}°`).join(' / ')}
            </div>
          </div>
          <div className="ro">
            <div className="k">零点仰角</div>
            <div className="v num" style={{ fontSize: 13 }}>
              {res.nullElevDeg.length > 0
                ? res.nullElevDeg.slice(0, 5).map((d) => `${d.toFixed(1)}°`).join(' / ')
                : '无零点'}
            </div>
          </div>
          <div className="ro">
            <div className="k">{ground === 'pec' ? '上半空间方向性 D (PEC)' : '方向性说明'}</div>
            <div className="v num">
              {res.directivity !== null && res.directivityDbi !== null
                ? `${res.directivity.toFixed(2)} (${res.directivityDbi.toFixed(2)} dBi)`
                : '仅 PEC 报 D'}
            </div>
          </div>
          {res.zin && (
            <div className="ro">
              <div className="k">λ/4 单极子输入阻抗 Z_in</div>
              <div className="v num">
                {res.zin.re.toFixed(2)} + j{res.zin.im.toFixed(2)} Ω
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
});
