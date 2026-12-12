import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, AlertTriangle, Lock, Unlock } from 'lucide-react';
import {
  C0,
  cavityEz,
  cavityModeFrequency,
  listCavityModes,
  cavityPatternCuts,
  patchDirectivity,
  patchEdgeResistance,
  effectivePermittivity,
  fringingExtensionMm,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S2State {
  WMm: number;
  LMm: number;
  epsR: number;
  hMm: number;
  m: number;
  n: number;
  view: 'two_slots' | 'cavity';
  showAllWalls: boolean;
  squareLock: boolean;
  finiteGroundNote: boolean;
}

interface S2CavitySimulatorProps {
  state: S2State;
  onChange: (next: S2State) => void;
}

/**
 * S2: Cavity Electric Field & Two-Slot Radiation Simulator (§7.1–7.2, D2, D4, G-03..G-05, P3, P4).
 * Flagship wide 2-column instrument:
 * - Left: live HTML5 Canvas Ez(x,y,t) diverging colormap (--c-efield / #3B4252 / paper)
 *         + SVG overlay of 4-wall equivalent magnetic currents (--c-hfield double-line arrows)
 * - Top-right: 3×3 (m,n) mode thumbnail selector + ideal vs corrected frequency ruler (A4)
 * - Bottom-right: E-plane & H-plane upper-hemisphere polar pattern + G1, G12, R_edge, Directivity, HPBW
 */
export const S2CavitySimulator = memo(function S2CavitySimulator({ state, onChange }: S2CavitySimulatorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });
  const [darkTheme, setDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark',
  );
  const phaseRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<ImageData | null>(null);
  const arrowGroupRefs = useRef<Array<SVGGElement | null>>([]);
  const isVisible = useElementVisible(rootRef, '180px');

  const effW = state.squareLock ? state.LMm : state.WMm;
  const effL = state.LMm;

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setDarkTheme(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const modeInfo = useMemo(
    () => cavityModeFrequency(state.m, state.n, effW, effL, state.epsR, state.hMm),
    [state.m, state.n, effW, effL, state.epsR, state.hMm],
  );

  const allModes = useMemo(
    () => listCavityModes(effW, effL, state.epsR, state.hMm),
    [effW, effL, state.epsR, state.hMm],
  );

  const epsEff = effectivePermittivity(effW, state.hMm, state.epsR);
  const dLMm = fringingExtensionMm(effW, state.hMm, epsEff);
  const LeMm = effL + 2 * dLMm;
  const f0Hz = modeInfo.fCorrGhz * 1e9;
  const lambda0Mm = (C0 / f0Hz) * 1000;
  const hOverLam = state.hMm / lambda0Mm;

  const slotRes = useMemo(
    () => patchEdgeResistance(effW, effL, lambda0Mm),
    [effW, effL, lambda0Mm],
  );

  const dirRes = useMemo(
    () => patchDirectivity(effW, LeMm, f0Hz),
    [effW, LeMm, f0Hz],
  );

  const wallSel = state.view === 'two_slots' || !state.showAllWalls ? 'radiating' : 'all';
  const cuts = useMemo(
    () => cavityPatternCuts(state.m, state.n, effW, effL, state.epsR, state.hMm, wallSel, 181),
    [state.m, state.n, effW, effL, state.epsR, state.hMm, wallSel],
  );

  // Precompute static spatial standing-wave grid Ez(x, y) once per mode/geometry change
  const ezGrid = useMemo(() => {
    const cw = 126;
    const ch = 92;
    const grid = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++) {
      const yMm = -0.5 * effW + ((j + 0.5) / ch) * effW;
      const rowOff = j * cw;
      for (let i = 0; i < cw; i++) {
        const xMm = ((i + 0.5) / cw) * effL;
        grid[rowOff + i] = cavityEz(state.m, state.n, xMm, yMm, effL, effW);
      }
    }
    return grid;
  }, [state.m, state.n, effW, effL]);

  // Precompute base wall magnetic-current arrows at cos(wt) = 1; rAF scales them smoothly via SVG transform
  const arrowScale = 18;
  const baseWallArrows = useMemo(() => {
    const items: { cx: number; cy: number; amp: number; axis: 'y' | 'x'; radiating: boolean }[] = [];
    const nPerEdge = 6;
    const x0 = 64;
    const y0 = 48;
    const pw = 252;
    const ph = 184;

    for (let i = 0; i < nPerEdge; i++) {
      const frac = (i + 0.5) / nPerEdge;
      const yMm = -0.5 * effW + frac * effW;
      const py = y0 + frac * ph;

      const my0 = -cavityEz(state.m, state.n, 0, yMm, effL, effW);
      if (Math.abs(my0) > 0.08) {
        items.push({ cx: x0 - 11, cy: py, amp: my0, axis: 'y', radiating: true });
      }
      const myL = cavityEz(state.m, state.n, effL, yMm, effL, effW);
      if (Math.abs(myL) > 0.08) {
        items.push({ cx: x0 + pw + 11, cy: py, amp: myL, axis: 'y', radiating: true });
      }
    }

    if (state.view === 'cavity' && state.showAllWalls) {
      for (let i = 0; i < nPerEdge; i++) {
        const frac = (i + 0.5) / nPerEdge;
        const xMm = frac * effL;
        const px = x0 + frac * pw;

        const mxTop = cavityEz(state.m, state.n, xMm, -0.5 * effW, effL, effW);
        if (Math.abs(mxTop) > 0.08) {
          items.push({ cx: px, cy: y0 - 11, amp: mxTop, axis: 'x', radiating: false });
        }
        const mxBot = -cavityEz(state.m, state.n, xMm, 0.5 * effW, effL, effW);
        if (Math.abs(mxBot) > 0.08) {
          items.push({ cx: px, cy: y0 + ph + 11, amp: mxBot, axis: 'x', radiating: false });
        }
      }
    }
    return items;
  }, [state.m, state.n, effW, effL, state.view, state.showAllWalls]);

  // Direct canvas + SVG transform animation loop (zero React re-renders & zero ImageData allocations per frame)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    let img = imgDataRef.current;
    if (!img || img.width !== cw || img.height !== ch) {
      img = ctx.createImageData(cw, ch);
      imgDataRef.current = img;
    }
    const data = img.data;
    const total = cw * ch;

    const isDark = darkTheme;
    const pR = isDark ? 62 : 14;
    const pG = isDark ? 211 : 143;
    const pB = isDark ? 190 : 128;
    const nR = isDark ? 92 : 59;
    const nG = isDark ? 104 : 66;
    const nB = isDark ? 128 : 82;
    const zR = isDark ? 21 : 251;
    const zG = isDark ? 25 : 250;
    const zB = isDark ? 32 : 247;

    const paint = (cosT: number) => {
      for (let k = 0; k < total; k++) {
        const v = ezGrid[k] * cosT;
        const a = v < 0 ? (-v > 1 ? 1 : -v) : (v > 1 ? 1 : v);
        const tR = v >= 0 ? pR : nR;
        const tG = v >= 0 ? pG : nG;
        const tB = v >= 0 ? pB : nB;
        const idx = k * 4;
        data[idx] = (zR + (tR - zR) * a + 0.5) | 0;
        data[idx + 1] = (zG + (tG - zG) * a + 0.5) | 0;
        data[idx + 2] = (zB + (tB - zB) * a + 0.5) | 0;
        data[idx + 3] = 255;
      }
      ctx.putImageData(img!, 0, 0);

      for (let i = 0; i < baseWallArrows.length; i++) {
        const gEl = arrowGroupRefs.current[i];
        if (!gEl) continue;
        const a = baseWallArrows[i];
        const scaled = a.amp * cosT;
        if (Math.abs(scaled) <= 0.08) {
          gEl.setAttribute('opacity', '0');
        } else {
          gEl.setAttribute('opacity', a.radiating ? '1' : '0.72');
          const s = Math.max(-1, Math.min(1, scaled));
          const sx = a.axis === 'x' ? s : 1;
          const sy = a.axis === 'y' ? s : 1;
          gEl.setAttribute('transform', `translate(${a.cx},${a.cy}) scale(${sx.toFixed(3)},${sy.toFixed(3)})`);
        }
      }
    };

    paint(Math.cos(phaseRef.current));
    if (!playing || !isVisible) return;

    let raf = 0;
    let last = performance.now();
    let lastDraw = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      phaseRef.current = (phaseRef.current + dt * 2.2) % (Math.PI * 2);
      if (now - lastDraw >= 33) {
        lastDraw = now;
        paint(Math.cos(phaseRef.current));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ezGrid, baseWallArrows, playing, isVisible, darkTheme]);

  // Build SVG polar upper-hemisphere paths for E-plane & H-plane
  const polarR = 92;
  const polarCx = 136;
  const polarCy = 112;
  const buildPolarPath = (vals: number[]) =>
    vals
      .map((rNorm, i) => {
        const deg = cuts.anglesDeg[i];
        const rad = (deg * Math.PI) / 180;
        const r = Math.max(0, rNorm) * polarR;
        const x = polarCx + r * Math.sin(rad);
        const y = polarCy - r * Math.cos(rad);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const ePath = buildPolarPath(cuts.ePlaneLin);
  const hPath = buildPolarPath(cuts.hPlaneLin);

  const modePairs: [number, number][] = [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 0],
    [0, 2],
    [2, 1],
    [1, 2],
    [2, 2],
  ];

  const maxFreqRuler = Math.max(...allModes.map((mm) => mm.fCorrGhz), 5.5);

  return (
    <MathProse>
    <div className="sb wide" id="sb-S2" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">腔模电场 / 双辐射缝模拟器</span>
        <span className="sb-sub">TM_{state.m}{state.n} · 实时 E_z(x,y,t) + 四壁等效磁流 M_s + 上半空间方向图</span>
        <span className="sp" />
        <span className="model-badge">
          模型层：{state.view === 'two_slots' ? '双辐射缝模型' : '腔模模型'}
        </span>
        {hOverLam > 0.05 && (
          <span className="model-badge warn">
            <AlertTriangle size={11} /> h/λ₀ = {hOverLam.toFixed(3)} &gt; 0.05
          </span>
        )}
        <div className="seg" role="group" aria-label="S2 物理视图切换">
          <button
            type="button"
            aria-pressed={state.view === 'two_slots'}
            onClick={() => onChange({ ...state, view: 'two_slots', showAllWalls: false })}
          >
            双辐射缝视图
          </button>
          <button
            type="button"
            aria-pressed={state.view === 'cavity'}
            onClick={() => onChange({ ...state, view: 'cavity', showAllWalls: true })}
          >
            腔模四壁视图
          </button>
        </div>
      </div>

      {/* Main 2-column flagship layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.08fr) minmax(0, 1fr)',
          gap: 0,
        }}
        className="cols-2"
      >
        {/* Left 50%: Top-view Canvas Ez(x,y,t) + 4-wall M_s double-line arrows */}
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: 440, margin: '0 auto' }}>
            <svg viewBox="0 0 380 280" style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              <foreignObject x={64} y={48} width={252} height={184}>
                <canvas
                  ref={canvasRef}
                  width={126}
                  height={92}
                  style={{ width: '100%', height: '100%', imageRendering: 'auto', display: 'block' }}
                />
              </foreignObject>
              {/* Patch outline */}
              <rect x={64} y={48} width={252} height={184} fill="none" stroke="var(--c-ink)" strokeWidth={1.6} />

              {/* Equivalent magnetic current double-line arrows (--c-hfield), scaled directly in rAF */}
              {baseWallArrows.map((a, idx) => {
                const half = arrowScale / 2;
                const head = 5.5;
                if (a.axis === 'y') {
                  return (
                    <g
                      key={idx}
                      ref={(el) => {
                        arrowGroupRefs.current[idx] = el;
                      }}
                      transform={`translate(${a.cx},${a.cy}) scale(1,${Math.max(-1, Math.min(1, a.amp)).toFixed(3)})`}
                      opacity={a.radiating ? 1 : 0.72}
                    >
                      <line x1={-1.4} y1={-half} x2={-1.4} y2={half - head} stroke="var(--c-hfield)" strokeWidth={1.2} />
                      <line x1={1.4} y1={-half} x2={1.4} y2={half - head} stroke="var(--c-hfield)" strokeWidth={1.2} />
                      <polygon points={`0,${half} -3.8,${half - head} 3.8,${half - head}`} fill="var(--c-hfield)" />
                    </g>
                  );
                }
                return (
                  <g
                    key={idx}
                    ref={(el) => {
                      arrowGroupRefs.current[idx] = el;
                    }}
                    transform={`translate(${a.cx},${a.cy}) scale(${Math.max(-1, Math.min(1, a.amp)).toFixed(3)},1)`}
                    opacity={a.radiating ? 1 : 0.72}
                  >
                    <line x1={-half} y1={-1.4} x2={half - head} y2={-1.4} stroke="var(--c-hfield)" strokeWidth={1.2} />
                    <line x1={-half} y1={1.4} x2={half - head} y2={1.4} stroke="var(--c-hfield)" strokeWidth={1.2} />
                    <polygon points={`${half},0 ${half - head},-3.8 ${half - head},3.8`} fill="var(--c-hfield)" />
                  </g>
                );
              })}

              {/* Coordinate & edge labels */}
              <text x={190} y={24} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                {state.view === 'cavity' && state.showAllWalls ? '非辐射边 y=+W/2（磁流反向抵消）' : '非辐射边 y=+W/2'}
              </text>
              <text x={190} y={266} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                L = {effL.toFixed(2)} mm（沿 x） × W = {effW.toFixed(2)} mm（沿 y）
              </text>
              <text x={26} y={144} textAnchor="middle" fontSize={10.5} fill="var(--c-hfield)" fontFamily="var(--f-mono)" transform="rotate(-90 26 144)">
                辐射边 x=0
              </text>
              <text x={354} y={144} textAnchor="middle" fontSize={10.5} fill="var(--c-hfield)" fontFamily="var(--f-mono)" transform="rotate(90 354 144)">
                辐射边 x=L
              </text>
            </svg>
          </div>

          {/* Animation, wall toggle, square lock, finite ground */}
          <div className="ctrl" style={{ padding: 0, gap: 10 }}>
            <button type="button" className="ibtn sm" onClick={() => setPlaying((v) => !v)}>
              {playing ? <Pause size={12} /> : <Play size={12} />}
              {playing ? '暂停振荡' : '播放 cos(ωt)'}
            </button>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={state.showAllWalls}
                onChange={(e) =>
                  onChange({
                    ...state,
                    view: e.target.checked ? 'cavity' : 'two_slots',
                    showAllWalls: e.target.checked,
                  })
                }
              />
              显示全部四壁磁流
            </label>
            <button
              type="button"
              className={`ibtn sm${state.squareLock ? ' pri' : ''}`}
              onClick={() => onChange({ ...state, squareLock: !state.squareLock })}
            >
              {state.squareLock ? <Lock size={12} /> : <Unlock size={12} />}
              W = L 方形简并
            </button>
            <label className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={state.finiteGroundNote}
                onChange={(e) => onChange({ ...state, finiteGroundNote: e.target.checked })}
              />
              有限地板效应 (A2)
            </label>
          </div>

          {/* Diverging legend + finite ground A2 qualitative card */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 11.5, color: 'var(--c-ink2)', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 10, background: 'var(--c-efield)', borderRadius: 2 }} /> +E_z（向上）
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 10, background: 'var(--c-paper)', border: '1px solid var(--c-rule2)', borderRadius: 2 }} /> 0（节线）
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 10, background: '#3B4252', borderRadius: 2 }} /> −E_z（向下）
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 14, height: 3, background: 'var(--c-hfield)', borderRadius: 1 }} /> 等效面磁流 M_s
            </span>
          </div>

          {state.finiteGroundNote && (
            <div style={{ padding: '8px 12px', borderRadius: 6, border: '1px dashed var(--c-approx)', background: 'var(--c-sunk)', fontSize: 12, lineHeight: '19px', color: 'var(--c-ink2)' }}>
              <strong style={{ color: 'var(--c-ink)' }}>A2 有限地板绕射提示：</strong>
              理想双缝/腔模假设地板无限大，故只在上半空间辐射。当实际 PCB 地板四周外扩小于 λ₀/4 时，边缘绕射会引起 ① 明显后瓣（前后比降至 10–15 dB）、② E 面方向图产生波纹起伏、③ 谐振频率轻微偏移。
            </div>
          )}
        </div>

        {/* Right 50%: Top Mode Selector & Frequency Ruler + Bottom Polar Pattern & Readouts */}
        <div className="sb-side" style={{ gap: 14 }}>
          {/* Mode selector grid */}
          <div className="grp">
            <div className="grp-t">模式选择 TM_mn（点击切换驻波与方向图）</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {modePairs.map(([mm, nn]) => {
                const active = state.m === mm && state.n === nn;
                const info = cavityModeFrequency(mm, nn, effW, effL, state.epsR, state.hMm);
                return (
                  <button
                    key={`${mm}${nn}`}
                    type="button"
                    onClick={() => onChange({ ...state, m: mm, n: nn })}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 6,
                      border: `1.5px solid ${active ? 'var(--c-ink)' : 'var(--c-rule)'}`,
                      background: active ? 'var(--c-ink)' : 'var(--c-panel)',
                      color: active ? 'var(--c-paper)' : 'var(--c-ink)',
                      cursor: 'pointer',
                      textAlign: 'center',
                      fontSize: 11.5,
                      fontFamily: 'var(--f-mono)',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>TM_{mm}{nn}</div>
                    <div style={{ fontSize: 10, opacity: 0.78 }}>{info.fCorrGhz.toFixed(2)} G</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resonant frequency ruler (Ideal vs Corrected, A4) */}
          <div className="grp">
            <div className="grp-t">谐振频率刻度尺（修正值 vs 理想磁壁值 · A4）</div>
            <svg viewBox="0 0 320 56" style={{ width: '100%', height: 54, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              <line x1={18} y1={32} x2={302} y2={32} stroke="var(--c-rule2)" strokeWidth={1.4} />
              {allModes.slice(0, 6).map((md) => {
                const x = 18 + (Math.min(md.fCorrGhz, maxFreqRuler) / maxFreqRuler) * 284;
                const isCur = md.m === state.m && md.n === state.n;
                return (
                  <g key={md.label}>
                    <line
                      x1={x}
                      y1={isCur ? 14 : 24}
                      x2={x}
                      y2={36}
                      stroke={isCur ? 'var(--c-phase)' : 'var(--c-ink3)'}
                      strokeWidth={isCur ? 2.5 : 1.2}
                    />
                    <text
                      x={x}
                      y={isCur ? 11 : 48}
                      textAnchor="middle"
                      fontSize={9}
                      fill={isCur ? 'var(--c-phase)' : 'var(--c-ink3)'}
                      fontFamily="var(--f-mono)"
                      fontWeight={isCur ? 600 : 400}
                    >
                      {md.m}{md.n}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--c-ink2)' }}>
              <span>
                当前 <strong>TM_{state.m}{state.n}</strong> 修正值：
                <strong className="num c-phase"> {modeInfo.fCorrGhz.toFixed(3)} GHz</strong>
              </span>
              <span className="num" style={{ color: 'var(--c-ink3)' }}>
                理想磁壁：{modeInfo.fIdealGhz.toFixed(3)} GHz
              </span>
            </div>
          </div>

          {/* Upper-hemisphere Polar Pattern (E-plane & H-plane) */}
          <div className="grp">
            <div className="grp-t">上半空间方向图（线性场强 · 实线 E 面 xz / 虚线 H 面 yz）</div>
            <svg
              viewBox="0 0 272 132"
              style={{ width: '100%', height: 128, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label={`TM${state.m}${state.n} 模上半空间 E 面和 H 面极坐标方向图`}
            >
              {/* Polar grid arcs */}
              {[0.5, 1.0].map((r) => (
                <path
                  key={r}
                  d={`M ${polarCx - r * polarR} ${polarCy} A ${r * polarR} ${r * polarR} 0 0 1 ${polarCx + r * polarR} ${polarCy}`}
                  fill="none"
                  stroke="var(--c-rule2)"
                  strokeDasharray="3 2"
                />
              ))}
              <line x1={polarCx - polarR - 8} y1={polarCy} x2={polarCx + polarR + 8} y2={polarCy} stroke="var(--c-ink2)" strokeWidth={1.4} />
              <line x1={polarCx} y1={polarCy} x2={polarCx} y2={polarCy - polarR - 10} stroke="var(--c-rule2)" />
              <text x={polarCx} y={13} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (θ=0°)</text>
              <text x={24} y={polarCy + 12} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−90°</text>
              <text x={236} y={polarCy + 12} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+90°</text>

              {/* E-plane (solid beam blue) & H-plane (dashed hfield orange) */}
              <path d={ePath} fill="color-mix(in srgb, var(--c-beam) 12%, transparent)" stroke="var(--c-beam)" strokeWidth={2.2} />
              <path d={hPath} fill="none" stroke="var(--c-hfield)" strokeWidth={2} strokeDasharray="5 3" />

              {cuts.broadsideRelDb < -40 && (
                <text x={polarCx} y={polarCy - 36} textAnchor="middle" fontSize={10.5} fill="var(--c-warn)" fontWeight={600} fontFamily="var(--f-ui)">
                  法线零点 ({cuts.broadsideRelDb < -100 ? '<-60' : cuts.broadsideRelDb.toFixed(0)} dB)
                </text>
              )}
            </svg>
          </div>

          {/* Key Numerical Readouts */}
          <div className="ro-list">
            <div className="ro">
              <span className="k">TM₁₀ 方向性 D（上半空间）</span>
              <span className="v c-beam">{dirRes.directivityDbi.toFixed(2)}<small>dBi</small></span>
              <span className="s">
                E 面 HPBW：{dirRes.hpbwEDeg === null ? '≥180°' : `${dirRes.hpbwEDeg.toFixed(1)}°`}
                　|　H 面 HPBW：{dirRes.hpbwHDeg === null ? '≥180°' : `${dirRes.hpbwHDeg.toFixed(1)}°`}
              </span>
            </div>
            <div className="ro">
              <span className="k">单缝电导 G₁ / 互电导 G₁₂</span>
              <span className="v">{slotRes.g1mS.toFixed(2)} / {slotRes.g12mS.toFixed(2)}<small>mS</small></span>
            </div>
            <div className="ro">
              <span className="k">边缘输入电阻 R_edge</span>
              <span className="v">{slotRes.rEdgeOhm.toFixed(1)}<small>Ω</small></span>
              <span className="s">1 / [2(G₁ + G₁₂)]；远高于 50 Ω，需内嵌匹配</span>
            </div>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="腔模模型（四壁磁流离散积分） + 双辐射缝解析模型"
        validity="h / λ₀ ≲ 0.05、无限大地板假设；TM₁₀ 数值方向图与双缝闭式在 E/H 面误差 < 10⁻³，非辐射边法线抵消 < 10⁻¹⁰。模型估算，打样前须全波仿真。"
        formulas={[
          'Ez = E₀ cos(mπx/L) cos(nπy/W)',
          'Ms = −2 n̂ × ẑ Ez',
          'G₁ = (1/120π²) ∫ [sin(k₀W cosϑ/2)/cosϑ]² sin³ϑ dϑ',
          'R_edge = 1 / [2(G₁ + G₁₂)]',
        ]}
        metrics={[
          { label: '模式', value: `TM${state.m}${state.n}` },
          { label: 'f_corr / f_ideal', value: `${modeInfo.fCorrGhz.toFixed(3)} / ${modeInfo.fIdealGhz.toFixed(3)} GHz` },
          { label: 'D (TM10)', value: `${dirRes.directivityDbi.toFixed(2)} dBi` },
          { label: 'R_edge', value: `${slotRes.rEdgeOhm.toFixed(1)} Ω` },
        ]}
      />
    </div>
      </MathProse>
  );
});
