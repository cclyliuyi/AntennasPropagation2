import { useEffect, useRef, useState } from 'react';
import { Play, Pause, ArrowDown } from 'lucide-react';
import {
  hertzFieldsInstant,
  hertzInstPowerEnvelope,
  hertzComplexPower,
} from '../../kernel/radiation/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S0BreathingHeroProps {
  onJumpSection: (id: string) => void;
}

function getCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function S0BreathingHero({ onJumpSection }: S0BreathingHeroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rObs, setRObs] = useState(0.159); // kr = 1 default
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(0.25); // cycles/sec
  const [dragging, setDragging] = useState(false);
  const phaseRef = useRef(0.35);

  const env = hertzInstPowerEnvelope(rObs);
  const cpow = hertzComplexPower(rObs);
  const qOverP = Math.abs(cpow.qOverP);

  const isVisible = useElementVisible(canvasRef);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const shouldAnimate = playing && isVisible && !reducedMotion;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (shouldAnimate) {
        phaseRef.current = (phaseRef.current + dt * speed * 2 * Math.PI) % (2 * Math.PI);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cssW = canvas.clientWidth || 960;
          const cssH = canvas.clientHeight || 390;
          if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
            canvas.width = Math.round(cssW * dpr);
            canvas.height = Math.round(cssH * dpr);
          }
          ctx.save();
          ctx.scale(dpr, dpr);

          const cPaper = getCssVar('--c-paper', '#FAFAF7');
          const cBeam = getCssVar('--c-beam', '#1E7E6C');
          const cReactive = getCssVar('--c-reactive', '#7B5EA7');
          const cCurrent = getCssVar('--c-current', '#B85C00');
          const cRule = getCssVar('--c-rule2', '#CFCBC0');
          const cInk = getCssVar('--c-ink', '#18181A');
          const cInk3 = getCssVar('--c-ink3', '#6E6D68');

          ctx.fillStyle = cPaper;
          ctx.fillRect(0, 0, cssW, cssH);

          // World bounds: z in [-0.75, 0.75], rho spans full canvas aspect ratio
          const halfY = 0.75;
          const scale = cssH / (2 * halfY);
          const halfX = (cssW / 2) / scale;
          const cx = cssW / 2;
          const cy = cssH / 2;
          const toX = (x: number) => cx + x * scale;
          const toY = (y: number) => cy - y * scale;

          // kr < 1 disk (r = 1/(2pi) ≈ 0.15915 λ)
          const rKr1 = 1 / (2 * Math.PI);
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, rKr1 * scale, 0, 2 * Math.PI);
          ctx.fillStyle = cReactive;
          ctx.globalAlpha = 0.09;
          ctx.fill();
          ctx.globalAlpha = 0.55;
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = cReactive;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();

          // Coordinate hairlines
          ctx.strokeStyle = cRule;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(cssW, cy);
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, cssH);
          ctx.stroke();

          // 41 x 27 instantaneous Poynting arrow lattice
          const nx = 41;
          const ny = 27;
          const wt = phaseRef.current;

          for (let j = 0; j < ny; j++) {
            const z = -halfY + ((j + 0.5) / ny) * 2 * halfY;
            for (let i = 0; i < nx; i++) {
              const x = -halfX + ((i + 0.5) / nx) * 2 * halfX;
              const r = Math.hypot(x, z);
              if (r < 0.055) continue;
              const rho = Math.abs(x);
              const theta = Math.atan2(rho, z); // [0, pi]
              const inst = hertzFieldsInstant(r, theta, wt);
              const sr = inst.Etheta * inst.Hphi;
              const stheta = -inst.Er * inst.Hphi;
              const sMag = Math.hypot(sr, stheta);
              if (sMag < 1e-12) continue;

              // Convert spherical (r_hat, theta_hat) to screen (x, z)
              const signX = x >= 0 ? 1 : -1;
              const sinT = Math.sin(theta);
              const cosT = Math.cos(theta);
              const sx = signX * (sr * sinT + stheta * cosT);
              const sz = sr * cosT - stheta * sinT;

              // |S|^{0.4} compression
              const norm = Math.min(1, Math.pow(sMag * 120, 0.4) * 0.45);
              const len = Math.max(4, Math.min(16, norm * 16));
              const angle = Math.atan2(-sz, sx);

              const px = toX(x);
              const py = toY(z);
              const x2 = px + Math.cos(angle) * len;
              const y2 = py + Math.sin(angle) * len;

              const outward = sr >= 0;
              ctx.strokeStyle = outward ? cBeam : cReactive;
              ctx.fillStyle = outward ? cBeam : cReactive;
              ctx.globalAlpha = outward ? 0.78 : 0.85;
              ctx.lineWidth = outward ? 1.35 : 1.5;

              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(x2, y2);
              ctx.stroke();

              // Tiny arrowhead
              const head = 3.2;
              ctx.beginPath();
              ctx.moveTo(x2, y2);
              ctx.lineTo(x2 - head * Math.cos(angle - 0.55), y2 - head * Math.sin(angle - 0.55));
              ctx.lineTo(x2 - head * Math.cos(angle + 0.55), y2 - head * Math.sin(angle + 0.55));
              ctx.closePath();
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;

          // Observation ring (draggable)
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, rObs * scale, 0, 2 * Math.PI);
          ctx.strokeStyle = cInk;
          ctx.lineWidth = 2;
          ctx.stroke();

          // Drag handle on right side of ring
          const hx = cx + rObs * scale;
          ctx.beginPath();
          ctx.arc(hx, cy, 6.5, 0, 2 * Math.PI);
          ctx.fillStyle = cPaper;
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = cInk;
          ctx.stroke();

          // Ring label
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.fillStyle = cInk;
          const labelX = Math.min(cssW - 140, hx + 10);
          ctx.fillText(`r = ${rObs.toFixed(3)}λ`, labelX, cy - 8);
          ctx.fillStyle = env.inwardFraction > 0.05 ? cReactive : cBeam;
          ctx.fillText(`回流 ${(env.inwardFraction * 100).toFixed(1)}%`, labelX, cy + 8);
          ctx.restore();

          // Central oscillating dipole
          const curAmp = Math.cos(wt);
          const dipLen = 16;
          ctx.strokeStyle = cCurrent;
          ctx.fillStyle = cCurrent;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(cx, cy + dipLen);
          ctx.lineTo(cx, cy - dipLen);
          ctx.stroke();
          // Oscillating current arrow tip
          const tipY = cy - curAmp * dipLen;
          ctx.beginPath();
          ctx.arc(cx, tipY, 4, 0, 2 * Math.PI);
          ctx.fill();

          // Corner annotations
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.fillStyle = cReactive;
          ctx.fillText('kr < 1 感应近场', cx + rKr1 * scale * 0.72, cy - rKr1 * scale * 0.78);
          ctx.fillStyle = cInk3;
          ctx.fillText('箭头长度 ∝ |S|^0.4 · 青绿=净外流 · 紫=回流', 12, cssH - 10);

          ctx.restore();
        }
      }

      if (shouldAnimate) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, rObs, env.inwardFraction, isVisible, reducedMotion]);

  const updateRadiusFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width;
    const cssH = rect.height;
    const scale = cssH / 1.5;
    const dx = e.clientX - (rect.left + cssW / 2);
    const dy = e.clientY - (rect.top + cssH / 2);
    const r = Math.hypot(dx, dy) / scale;
    setRObs(Math.max(0.03, Math.min(1.15, Number(r.toFixed(3)))));
  };

  return (
    <MathProse>
    <div className="sbx" id="sbx-S0" style={{ marginTop: 18 }}>
      <div className="sbx-h">
        <span className="sb-id">S0</span>
        <span className="sb-t">近场储能振荡 · 瞬时坡印廷能量流</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? '暂停动画' : '播放动画'}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? '暂停' : '播放'}
        </button>
      </div>

      <div style={{ position: 'relative' }}>
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: 380,
            display: 'block',
            cursor: dragging ? 'grabbing' : 'ew-resize',
            touchAction: 'none',
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            updateRadiusFromPointer(e);
          }}
          onPointerMove={(e) => {
            if (dragging) updateRadiusFromPointer(e);
          }}
          onPointerUp={() => setDragging(false)}
        />
      </div>

      {/* Interactive observation ring slider + benchmark presets */}
      <div className="sbx-c" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'center' }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>观察球面半径 r / λ（也可直接拖动画面圆环）</span>
              <b className="num">{rObs.toFixed(3)} λ（kr = {(2 * Math.PI * rObs).toFixed(2)}）</b>
            </span>
            <input
              type="range"
              min={0.03}
              max={1.2}
              step={0.001}
              value={rObs}
              onChange={(e) => setRObs(parseFloat(e.target.value))}
            />
          </label>

          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>播放节拍</span>
              <b className="num">{speed.toFixed(2)} 周期/秒</b>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
            />
          </label>
        </div>

        <div className="row" style={{ justifyContent: 'space-between', gap: 10 }}>
          <div className="row" style={{ gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>快速定位：</span>
            {[
              { label: '0.05λ (近场 49%)', val: 0.05 },
              { label: '0.159λ (kr=1 · 25%)', val: 1 / (2 * Math.PI) },
              { label: '0.30λ (4.7%)', val: 0.3 },
              { label: '1.00λ (只出不进)', val: 1.0 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                className={`ibtn sm${Math.abs(rObs - p.val) < 0.008 ? ' pri' : ''}`}
                onClick={() => setRObs(Number(p.val.toFixed(4)))}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className="tag-badge num">回流时间占比 {(env.inwardFraction * 100).toFixed(1)}%</span>
            <span className="tag-badge num">|Q| / P = {qOverP >= 100 ? qOverP.toFixed(0) : qOverP.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Three opening question cards (recovered in 2.R) */}
      <div
        style={{
          borderTop: '1px solid var(--c-rule)',
          padding: '14px 16px',
          background: 'var(--c-sunk)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 10,
        }}
      >
        {[
          { q: '给我一段电流，怎样把它周围的场算出来？', target: 's2-1', badge: '→ 2.1 – 2.2 · 势的主线' },
          { q: '“近”和“远”的分界线画在哪里？', target: 's2-3', badge: '→ 2.3 · 分区主线' },
          { q: '一共有多少能量真的走了？', target: 's2-5', badge: '→ 2.5 · 功率主线' },
        ].map((card) => (
          <button
            key={card.q}
            type="button"
            onClick={() => onJumpSection(card.target)}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: 6,
              border: '1px solid var(--c-rule2)',
              background: 'var(--c-panel)',
              cursor: 'pointer',
              display: 'grid',
              gap: 4,
            }}
          >
            <span style={{ fontFamily: 'var(--f-body)', fontSize: 15, fontWeight: 600, color: 'var(--c-ink)' }}>
              {card.q}
            </span>
            <span className="num" style={{ fontSize: 11.5, color: 'var(--c-beam)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {card.badge} <ArrowDown size={11} />
            </span>
          </button>
        ))}
      </div>
    </div>
      </MathProse>
  );
}
