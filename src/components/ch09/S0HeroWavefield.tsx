import { useEffect, useRef, useState } from 'react';
import { Layers, Pause, Play, RotateCcw } from 'lucide-react';
import { renderS0Wavefield } from '../../kernel/propGround/fieldmap.ts';
import { RayScene, type RayPathItem } from './TerrainProfile.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S0HeroWavefieldProps {
  onOpenBudget: () => void;
  budgetLit: boolean;
}

export function S0HeroWavefield({ onOpenBudget, budgetLit }: S0HeroWavefieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });
  const [showRays, setShowRays] = useState(true);
  const phaseRef = useRef(0);
  const [darkTheme, setDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark',
  );

  // Watch theme changes via MutationObserver so canvas palette follows light/dark instantly
  useEffect(() => {
    const obs = new MutationObserver(() => {
      setDarkTheme(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const isVisible = useElementVisible(canvasRef);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    let rafId = 0;
    let lastTs = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderS0Wavefield(ctx, {
        width: canvas.width,
        height: canvas.height,
        phaseRad: phaseRef.current,
        darkTheme,
      });
    };

    // Always draw at least one crisp frame immediately
    draw();

    if (!playing || !isVisible || reducedMotion) return;

    const tick = (ts: number) => {
      if (ts - lastTs >= 48) {
        lastTs = ts;
        phaseRef.current = (phaseRef.current + 0.34) % (Math.PI * 200);
        draw();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, darkTheme, isVisible, reducedMotion]);

  // SVG overlay coordinates aligned identically to fieldmap.ts normalized coordinates:
  // x in [0, 1] -> [0, W]; y in [-0.08, 1.0] where y=1.0 -> sy=0, y=0 -> sy=(1/1.08)*H
  const W = 960;
  const H = 290;
  const toScreen = (x: number, y: number): [number, number] => [
    x * W,
    ((1.0 - y) / 1.08) * H,
  ];

  // Exact physics geometry matching fieldmap.ts:
  // Source at (0.08, 0.52), ridge at x=0.60 height y=0.42, Rx in shadow/edge at (0.91, 0.28)
  const sx = 0.08;
  const sy = 0.52;
  const rx = 0.91;
  const ry = 0.28;
  const ex = 0.60;
  const eh = 0.42;

  // Reflection point on flat ground between source (0.08, 0.52) and ridge-side observer (0.48, 0.44)
  // Specular reflection point x_refl where (x_refl - sx)/sy = (rxRef - x_refl)/ryRef
  const midObsX = 0.52;
  const midObsY = 0.46;
  const xRefl = sx + ((midObsX - sx) * sy) / (sy + midObsY);
  const psiDeg = (Math.atan2(sy, xRefl - sx) * 180) / Math.PI;

  const rays: RayPathItem[] = [
    {
      points: [
        [sx, sy],
        [midObsX, midObsY],
      ],
      kind: 'direct',
      label: '直射波',
    },
    {
      points: [
        [sx, sy],
        [xRefl, 0],
        [midObsX, midObsY],
      ],
      kind: 'reflected',
      markerPoint: { x: xRefl, h: 0, text: `ψ=${psiDeg.toFixed(0)}°` },
    },
    {
      points: [
        [sx, sy],
        [ex, eh],
        [rx, ry],
      ],
      kind: 'diffracted',
      label: '绕射波（进入阴影区）',
      markerPoint: { x: ex, h: eh, text: '山脊刃口' },
    },
  ];

  const [txBx, txBy] = toScreen(sx, 0);
  const [txTx, txTy] = toScreen(sx, sy);
  const [rxBx, rxBy] = toScreen(rx, 0);
  const [rxTx, rxTy] = toScreen(rx, ry);
  const [gY] = [toScreen(0, 0)[1]];
  const ridgePoly = [
    toScreen(ex - 0.075, 0),
    toScreen(ex, eh),
    toScreen(ex + 0.085, 0),
  ]
    .map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`)
    .join(' ');

  return (
    <MathProse>
    <div className="sb wide" id="ch09-s0" style={{ marginTop: 22 }}>
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S0 · 视界</span>
          <span className="sb-title">地面、山脊与电波的三条路：直射 · 反射 · 绕射</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${playing ? ' on' : ''}`}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            {playing ? '暂停波前' : '播放波前'}
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              phaseRef.current = 0;
              const canvas = canvasRef.current;
              const ctx = canvas?.getContext('2d');
              if (canvas && ctx) {
                renderS0Wavefield(ctx, {
                  width: canvas.width,
                  height: canvas.height,
                  phaseRad: 0,
                  darkTheme,
                });
              }
            }}
            title="重置相位"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            className={`ibtn sm${showRays ? ' on' : ''}`}
            onClick={() => setShowRays((v) => !v)}
          >
            射线叠加
          </button>
          <button
            type="button"
            className={`ibtn sm${budgetLit ? ' on' : ''}`}
            onClick={onOpenBudget}
          >
            <Layers size={13} />
            {budgetLit ? '查看已点亮链路预算' : '链路预算瀑布图'}
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', background: 'var(--c-paper)', overflow: 'hidden' }}>
        <canvas
          ref={canvasRef}
          width={960}
          height={290}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />

        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
          role="img"
          aria-label="电波在地面反射与山脊绕射的二维波场与射线叠加图"
        >
          {/* Ground line */}
          <line x1={0} y1={gY} x2={W} y2={gY} stroke="var(--c-ink2)" strokeWidth="1.5" />

          {/* Ridge silhouette */}
          <polygon
            points={ridgePoly}
            fill="var(--c-medium-1)"
            fillOpacity="0.92"
            stroke="var(--c-ink)"
            strokeWidth="1.5"
          />

          {/* Kernel-computed rays */}
          {showRays && <RayScene rays={rays} toScreen={toScreen} />}

          {/* Left Tx Tower */}
          <line x1={txBx} y1={txBy} x2={txTx} y2={txTy} stroke="var(--c-ink)" strokeWidth="2.5" />
          <circle cx={txTx} cy={txTy} r="5" fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth="2" />
          <text x={txTx + 9} y={txTy - 6} fontSize="11" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
            Tx 发射塔
          </text>

          {/* Right Rx Tower (in ridge shadow) */}
          <line x1={rxBx} y1={rxBy} x2={rxTx} y2={rxTy} stroke="var(--c-ink)" strokeWidth="2.2" />
          <circle cx={rxTx} cy={rxTy} r="4.5" fill="var(--c-phase)" stroke="var(--c-panel)" strokeWidth="2" />
          <text x={rxTx - 8} y={rxTy - 8} textAnchor="end" fontSize="11" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
            Rx 阴影区接收点
          </text>

          {/* Permanent Physical Optics Approximation Badge (Spec §8 S0) */}
          <g transform={`translate(${W - 238}, 12)`}>
            <rect
              x="0"
              y="0"
              width="226"
              height="24"
              rx="4"
              fill="var(--c-panel)"
              fillOpacity="0.9"
              stroke="var(--c-rule2)"
              strokeWidth="1"
            />
            <text
              x="113"
              y="15.5"
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-ink2)"
            >
              物理光学近似 · 显示用波长已放大
            </text>
          </g>
        </svg>
      </div>

      <div
        style={{
          padding: '10px 14px',
          borderTop: '1px solid var(--c-rule)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: 12,
          color: 'var(--c-ink2)',
        }}
      >
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <span>
            <strong style={{ color: 'var(--c-beam)' }}>━━</strong> 左侧平地：直射波与地面镜面反射波叠加形成明暗干涉条纹
          </span>
          <span>
            <strong style={{ color: 'var(--c-phase)' }}>┈◇┈</strong> 右侧山后：波前在山脊刃口重新展开，绕射渗入几何阴影区
          </span>
        </div>
        <span className="num" style={{ color: 'var(--c-ink3)', fontSize: 11 }}>
          实时计算：diffractionF(ν) + Γ_h(ψ)
        </span>
      </div>
    </div>
      </MathProse>
  );
}
