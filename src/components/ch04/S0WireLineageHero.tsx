import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, ArrowRight } from 'lucide-react';
import { CH04_LINEAGE, type WireLineageStage } from '../../data/ch04Data.ts';
import {
  analyzeHelix,
  designLpda,
  dipolePattern,
  monopoleOverPec,
  oneWaveLoopPattern,
  solveLpdaCarrel,
  solveYagi,
  YAGI_PRESETS,
} from '../../kernel/wire/index.ts';
import { MathProse } from '../RichText.tsx';

interface S0WireLineageHeroProps {
  compact?: boolean; // Static summary mode in 4.R
  onJumpSection?: (sectionId: string) => void;
}

/**
 * Compute live 48x48 SVG polar thumbnail path directly from Chapter 4 physics kernel (Spec §8 S0).
 */
function buildKernelThumbPoints(stageId: WireLineageStage['id']): {
  poly: string;
  halfOnly?: boolean;
} {
  const R = 19;
  const pts: string[] = [];

  if (stageId === 'dipole' || stageId === 'folded') {
    for (let deg = 0; deg <= 360; deg += 6) {
      const rad = (deg * Math.PI) / 180;
      const r = Math.abs(dipolePattern(0.5, rad)) * R;
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);
    }
    return { poly: pts.join(' ') };
  }

  if (stageId === 'monopole') {
    const mono = monopoleOverPec(0.25);
    pts.push('0,0');
    for (let elev = 0; elev <= 180; elev += 6) {
      const eRad = ((elev <= 90 ? elev : 180 - elev) * Math.PI) / 180;
      const r = mono.pattern(eRad) * R;
      const a = (elev * Math.PI) / 180;
      pts.push(`${(r * Math.cos(a)).toFixed(1)},${(-r * Math.sin(a)).toFixed(1)}`);
    }
    return { poly: pts.join(' '), halfOnly: true };
  }

  if (stageId === 'yagi') {
    const y3 = solveYagi(YAGI_PRESETS.yagi3.elements, { aLambda: 0.003 });
    for (let i = 0; i < y3.hPlane.length; i += 6) {
      const p = y3.hPlane[i];
      const rad = (p.angleDeg * Math.PI) / 180;
      const r = p.mag * R;
      pts.push(`${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`);
    }
    return { poly: pts.join(' ') };
  }

  if (stageId === 'loop') {
    const lp = oneWaveLoopPattern();
    for (const p of lp.ePlaneCut) {
      const rad = (p.thetaDeg * Math.PI) / 180;
      const r = p.mag * R;
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);
    }
    return { poly: pts.join(' ') };
  }

  if (stageId === 'helix') {
    const hx = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: 10 });
    for (let i = 0; i < hx.patternCut.length; i += 2) {
      const p = hx.patternCut[i];
      const rad = (p.thetaDeg * Math.PI) / 180;
      const r = p.mag * R;
      // Rotate so +z axial beam points right (+x)
      pts.push(`${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`);
    }
    return { poly: pts.join(' ') };
  }

  // LPDA via P1 Carrel solver
  const d = designLpda({ tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 220, maxElements: 10 });
  const scan = solveLpdaCarrel({ design: d, freqMhz: 150 });
  for (let i = 0; i < scan.hPlanePattern.length; i += 3) {
    const p = scan.hPlanePattern[i];
    const rad = (p.angleDeg * Math.PI) / 180;
    const r = p.mag * R;
    pts.push(`${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`);
  }
  return { poly: pts.join(' ') };
}

/**
 * Render clean schematic SVG of the active wire antenna stage in S0 hero.
 */
function StageWireIllustration({ stageId }: { stageId: WireLineageStage['id'] }) {
  if (stageId === 'dipole') {
    return (
      <g>
        <line x1={0} y1={-62} x2={0} y2={-6} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
        <line x1={0} y1={6} x2={0} y2={62} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
        <path d="M0,-62 Q28,0 0,62" fill="color-mix(in srgb, var(--c-current) 20%, transparent)" stroke="var(--c-current)" strokeWidth={2} />
        <circle cx={0} cy={0} r={4.5} fill="var(--c-current)" />
        <text x={32} y={4} fontSize={11} fill="var(--c-current)" fontFamily="var(--f-mono)">I(z) = I_m cos(kz)</text>
      </g>
    );
  }
  if (stageId === 'monopole') {
    return (
      <g>
        <rect x={-72} y={14} width={144} height={8} fill="var(--c-medium-1)" rx={2} />
        <line x1={0} y1={-50} x2={0} y2={14} stroke="var(--c-ink)" strokeWidth={4} strokeLinecap="round" />
        <line x1={0} y1={14} x2={0} y2={76} stroke="var(--c-ink)" strokeWidth={3} strokeDasharray="5 4" opacity={0.4} />
        <path d="M0,-50 Q26,14 0,14" fill="color-mix(in srgb, var(--c-current) 22%, transparent)" stroke="var(--c-current)" strokeWidth={2} />
        <circle cx={0} cy={12} r={4.5} fill="var(--c-current)" />
        <text x={24} y={-22} fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">λ/4</text>
        <text x={24} y={54} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">镜像电流 (同向)</text>
      </g>
    );
  }
  if (stageId === 'folded') {
    return (
      <g>
        <path d="M-14,-6 L-14,-56 C-14,-64 14,-64 14,-56 L14,56 C14,64 -14,64 -14,56 L-14,6" fill="none" stroke="var(--c-ink)" strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={-14} cy={0} r={4.5} fill="var(--c-current)" />
        <line x1={-28} y1={-22} x2={-28} y2={22} stroke="var(--c-current)" strokeWidth={2} />
        <polygon points="-28,-28 -32,-18 -24,-18" fill="var(--c-current)" />
        <line x1={28} y1={-22} x2={28} y2={22} stroke="var(--c-current)" strokeWidth={2} />
        <polygon points="28,-28 24,-18 32,-18" fill="var(--c-current)" />
        <text x={42} y={4} fontSize={11} fill="var(--c-beam)" fontFamily="var(--f-mono)">Z_in = 4 Z_d</text>
      </g>
    );
  }
  if (stageId === 'yagi') {
    const els = [
      { x: -48, h: 60, label: '反', col: 'var(--c-beam)' },
      { x: -6, h: 55, label: '源', col: 'var(--c-current)', driven: true },
      { x: 34, h: 48, label: '引1', col: 'var(--c-geom)' },
      { x: 70, h: 46, label: '引2', col: 'var(--c-geom)' },
    ];
    return (
      <g>
        <line x1={-62} y1={0} x2={86} y2={0} stroke="var(--c-rule2)" strokeWidth={3} />
        {els.map((e) => (
          <g key={e.label}>
            <line x1={e.x} y1={-e.h} x2={e.x} y2={e.h} stroke={e.driven ? 'var(--c-ink)' : 'var(--c-ink2)'} strokeWidth={e.driven ? 4 : 3} strokeLinecap="round" />
            {e.driven && <circle cx={e.x} cy={0} r={4.5} fill="var(--c-current)" />}
            <text x={e.x} y={e.h + 15} textAnchor="middle" fontSize={10} fill={e.col} fontFamily="var(--f-mono)">{e.label}</text>
          </g>
        ))}
        <polygon points="104,0 90,-7 90,7" fill="var(--c-beam)" />
      </g>
    );
  }
  if (stageId === 'loop') {
    return (
      <g>
        <circle cx={0} cy={0} r={48} fill="none" stroke="var(--c-ink)" strokeWidth={4} />
        <circle cx={0} cy={48} r={4.5} fill="var(--c-current)" />
        <text x={0} y={4} textAnchor="middle" fontSize={12} fill="var(--c-geom)" fontFamily="var(--f-mono)">C = λ</text>
        <text x={0} y={20} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">轴向主辐射</text>
      </g>
    );
  }
  if (stageId === 'helix') {
    const pts: string[] = [];
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const ang = t * 5 * 2 * Math.PI;
      const x = -64 + t * 136;
      const y = 32 * Math.sin(ang);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return (
      <g>
        <line x1={-66} y1={-46} x2={-66} y2={46} stroke="var(--c-medium-1)" strokeWidth={6} strokeLinecap="round" />
        <polyline points={pts.join(' ')} fill="none" stroke="var(--c-ink)" strokeWidth={3} />
        <circle cx={-64} cy={0} r={4.5} fill="var(--c-current)" />
        <polygon points="94,0 80,-7 80,7" fill="var(--c-beam)" />
        <text x={8} y={54} textAnchor="middle" fontSize={11} fill="var(--c-phase)" fontFamily="var(--f-mono)">RHCP 轴向行波</text>
      </g>
    );
  }
  // LPDA
  const lpEls = Array.from({ length: 7 }, (_, i) => {
    const scale = Math.pow(0.84, i);
    return { x: -72 + i * 24, h: 62 * scale, active: i === 2 || i === 3 };
  });
  return (
    <MathProse>
    <g>
      <line x1={-76} y1={-2} x2={82} y2={-2} stroke="var(--c-ink2)" strokeWidth={1.8} />
      <line x1={-76} y1={2} x2={82} y2={2} stroke="var(--c-ink2)" strokeWidth={1.8} />
      {lpEls.map((e, i) => (
        <line
          key={i}
          x1={e.x}
          y1={-e.h}
          x2={e.x}
          y2={e.h}
          stroke={e.active ? 'var(--c-current)' : 'var(--c-ink)'}
          strokeWidth={e.active ? 4.5 : 2.6}
          strokeLinecap="round"
        />
      ))}
      <circle cx={72} cy={0} r={4} fill="var(--c-current)" />
      <polygon points="100,0 87,-6 87,6" fill="var(--c-beam)" />
      <text x={-12} y={70} textAnchor="middle" fontSize={10} fill="var(--c-current)" fontFamily="var(--f-mono)">活动区 (L ≈ λ/2)</text>
    </g>
      </MathProse>
  );
}

export function S0WireLineageHero({ compact = false, onJumpSection }: S0WireLineageHeroProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Precompute all 7 real-kernel 48px polar thumbnails once
  const thumbnails = useMemo(
    () =>
      CH04_LINEAGE.map((st) => ({
        id: st.id,
        ...buildKernelThumbPoints(st.id),
      })),
    [],
  );

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % CH04_LINEAGE.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeStage = CH04_LINEAGE[activeIdx];
  const activeThumb = thumbnails[activeIdx];

  return (
    <MathProse>
    <div className="sbx" id={compact ? 's0-recap' : 'S0'} style={{ marginBottom: 24 }}>
      <div className="sbx-h">
        <span className="tag">S0</span>
        <strong>{compact ? '线天线结构谱系总览（点击任意类型跳转至对应仿真实验）' : '线天线基本结构演化谱系'}</strong>
        <span style={{ flex: 1 }} />
        {!compact && (
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            <span>{playing ? '暂停演变' : '自动演变'}</span>
          </button>
        )}
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 16 }}>
        {!compact && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(240px, 1.35fr) minmax(240px, 1fr)',
              gap: 16,
              alignItems: 'center',
              background: 'var(--c-sunk)',
              borderRadius: 10,
              padding: '16px 20px',
              border: '1px solid var(--c-rule)',
            }}
          >
            {/* Central morphing wire + live polar preview */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 12, flexWrap: 'wrap' }}>
              <svg width={260} height={164} viewBox="-100 -82 260 164" style={{ flex: 'none', maxWidth: '100%' }}>
                <StageWireIllustration stageId={activeStage.id} />
              </svg>
              <div style={{ textAlign: 'center' }}>
                <svg width={108} height={108} viewBox="-24 -24 48 48" style={{ borderRadius: 8, background: 'var(--c-panel)', border: '1px solid var(--c-rule)' }}>
                  <circle cx={0} cy={0} r={19} fill="none" stroke="var(--c-rule)" strokeDasharray="2 2" strokeWidth={0.7} />
                  <line x1={-21} y1={0} x2={21} y2={0} stroke="var(--c-rule)" strokeWidth={0.6} />
                  <line x1={0} y1={-21} x2={0} y2={21} stroke="var(--c-rule)" strokeWidth={0.6} />
                  <polygon
                    points={activeThumb.poly}
                    fill="color-mix(in srgb, var(--c-beam) 20%, transparent)"
                    stroke="var(--c-beam)"
                    strokeWidth={1.3}
                  />
                </svg>
                <div style={{ fontSize: 10, color: 'var(--c-ink3)', marginTop: 4, fontFamily: 'var(--f-mono)' }}>
                  实时计算方向图
                </div>
              </div>
            </div>

            {/* Stage narrative & metrics */}
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag-badge num">{activeIdx + 1} / 7</span>
                <span style={{ fontSize: 19, fontWeight: 700, fontFamily: 'var(--f-body)' }}>{activeStage.name}</span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 5,
                    background: 'color-mix(in srgb, var(--c-geom) 15%, var(--c-panel))',
                    color: 'var(--c-geom)',
                  }}
                >
                  {activeStage.tagline}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--c-ink2)', lineHeight: '22px' }}>
                {activeStage.geometryNote}
              </p>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                <div className="ro" style={{ padding: '6px 8px' }}>
                  <div className="k">方向性 D</div>
                  <div className="v num" style={{ fontSize: 13 }}>{activeStage.keyStats.D}</div>
                </div>
                <div className="ro" style={{ padding: '6px 8px' }}>
                  <div className="k">输入阻抗</div>
                  <div className="v num" style={{ fontSize: 13 }}>{activeStage.keyStats.Zin}</div>
                </div>
                <div className="ro" style={{ padding: '6px 8px' }}>
                  <div className="k">带宽</div>
                  <div className="v num" style={{ fontSize: 13 }}>{activeStage.keyStats.BW}</div>
                </div>
                <div className="ro" style={{ padding: '6px 8px' }}>
                  <div className="k">极化</div>
                  <div className="v num" style={{ fontSize: 13 }}>{activeStage.keyStats.pol}</div>
                </div>
              </div>
              {onJumpSection && (
                <div>
                  <button
                    type="button"
                    className="ibtn sm pri"
                    onClick={() => onJumpSection(activeStage.sectionId)}
                  >
                    <span>进入 {activeStage.sandboxId} 深入实验</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Horizontal 7-stage timeline strip with live 48px kernel polar thumbnails */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: 8,
          }}
        >
          {CH04_LINEAGE.map((st, idx) => {
            const thumb = thumbnails[idx];
            const isSel = !compact && idx === activeIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  if (compact && onJumpSection) onJumpSection(st.sectionId);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 5,
                  padding: '10px 6px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  textAlign: 'center',
                  border: `1.5px solid ${isSel ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                  background: isSel ? 'color-mix(in srgb, var(--c-beam) 8%, var(--c-panel))' : 'var(--c-panel)',
                  transition: 'border-color 0.15s',
                }}
              >
                <span style={{ fontSize: 10, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)' }}>
                  {idx + 1}. {st.sandboxId}
                </span>
                <svg width={48} height={48} viewBox="-24 -24 48 48">
                  <circle cx={0} cy={0} r={19} fill="none" stroke="var(--c-rule)" strokeWidth={0.7} strokeDasharray="2 2" />
                  {thumb.halfOnly && <line x1={-21} y1={0} x2={21} y2={0} stroke="var(--c-medium-1)" strokeWidth={1.6} />}
                  <polygon
                    points={thumb.poly}
                    fill="color-mix(in srgb, var(--c-beam) 18%, transparent)"
                    stroke="var(--c-beam)"
                    strokeWidth={1.3}
                  />
                </svg>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-ink)', lineHeight: '16px' }}>{st.name}</div>
                <div style={{ fontSize: 11, color: 'var(--c-geom)', fontWeight: 600 }}>{st.tagline}</div>
                {compact && (
                  <div style={{ fontSize: 10, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)' }}>
                    {st.keyStats.D}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {!compact && (
          <div style={{ textAlign: 'center', fontSize: 14, fontFamily: 'var(--f-body)', color: 'var(--c-ink2)', fontWeight: 600 }}>
            从一根导线开始——七种结构，只做了一件事：<span style={{ color: 'var(--c-current)' }}>安排电流</span>。
          </div>
        )}
      </div>
    </div>
      </MathProse>
  );
}
