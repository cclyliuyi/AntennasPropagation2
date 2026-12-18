import type { ReactNode } from 'react';
import { COPPER, COPPER_DEEP, COPPER_LIGHT, GRID, MINT, MIST, PALE, type SceneRenderProps } from './scenesWave.tsx';

const { sin, cos, abs, min, max, sqrt, PI } = Math;

function poly(pts: [number, number][]): string {
  return pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
}

export function renderSystemScene(p: SceneRenderProps): ReactNode | null {
  const { kind, variant, x, t, result } = p;
  switch (kind) {
    // ==================== CHAPTER 5 ====================
    case 'two-wave-phasor': {
      const rad = (x * PI) / 180;
      const ox = 152, oy = 128, L = 66;
      const x1 = ox + L, y1 = oy;
      const x2 = x1 + L * cos(rad), y2 = y1 - L * sin(rad);
      return (
        <>
          <circle cx={ox} cy={oy} r={L} fill="none" stroke={GRID} strokeDasharray="3 4" />
          <line x1={ox} y1={oy} x2={x1} y2={y1} stroke={MINT} strokeWidth="3" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={MINT} strokeWidth="3" />
          <line x1={ox} y1={oy} x2={x2} y2={y2} stroke={COPPER} strokeWidth="3.2" strokeDasharray="6 3" />
          <circle cx={x2} cy={y2} r="5.5" fill={COPPER} />
          <text x="152" y="204" textAnchor="middle" fill={PALE} fontSize="12">两等幅相量夹角 Δ = {x}°</text>
          <text x="386" y="76" textAnchor="middle" fill={PALE} fontSize="12">合成相对功率</text>
          <rect x="322" y="94" width="128" height="16" rx="4" fill="#103338" stroke={GRID} />
          <rect x="322" y="94" width={128 * (result / 100)} height="16" rx="4" fill={COPPER} />
          <text x="386" y="136" textAnchor="middle" fill={COPPER} fontSize="14">{result.toFixed(1)}%</text>
        </>
      );
    }

    case 'pattern-multiply': {
      const th = (x * PI) / 180;
      const cx = 192, cy = 166, R = 114;
      // Element envelope cos(theta)
      const envPts: [number, number][] = Array.from({ length: 61 }, (_, i) => {
        const a = -PI / 2 + (i / 60) * PI;
        const r = R * cos(a);
        return [cx + r * sin(a), cy - r * cos(a)];
      });
      const rBeam = R * cos(th);
      const bx = cx + rBeam * sin(th);
      const by = cy - rBeam * cos(th);
      return (
        <>
          <line x1="60" y1={cy} x2="324" y2={cy} stroke={GRID} />
          <line x1={cx} y1="32" x2={cx} y2={cy} stroke={GRID} strokeDasharray="4 4" />
          {/* Element pattern envelope */}
          <polyline points={poly(envPts)} fill="rgba(128,234,217,0.08)" stroke={MINT} strokeWidth="2" strokeDasharray="5 4" />
          {/* Steered narrow AF beam clipped by element envelope */}
          <line x1={cx} y1={cy} x2={bx} y2={by} stroke={COPPER} strokeWidth="3" />
          <circle cx={bx} cy={by} r="5.5" fill={COPPER} />
          <text x="392" y="72" textAnchor="middle" fill={MINT} fontSize="12">虚线：单元方向图 cosθ</text>
          <text x="392" y="102" textAnchor="middle" fill={COPPER} fontSize="12">扫描角 θ = {x}°</text>
          <text x="392" y="130" textAnchor="middle" fill={PALE} fontSize="12.5">合成强度 = {result.toFixed(1)}%</text>
        </>
      );
    }

    case 'phased-array-wavefront': {
      const steerRad = ((-38 + t * 76) * PI) / 180;
      const bx = 250 + 104 * sin(steerRad), by = 158 - 104 * cos(steerRad);
      return (
        <>
          <line x1="78" y1="166" x2="422" y2="166" stroke={MIST} strokeWidth="3.5" />
          {Array.from({ length: 8 }, (_, i) => {
            const ex = 104 + i * 42;
            return (
              <g key={ex}>
                <line x1={ex} y1="166" x2={ex} y2="146" stroke={COPPER} strokeWidth="4" strokeLinecap="round" />
                <circle cx={ex} cy="166" r="4.5" fill="#0d2e34" stroke={MINT} strokeWidth="1.5" />
              </g>
            );
          })}
          <line x1="250" y1="158" x2={bx} y2={by} stroke={COPPER} strokeWidth="2.4" strokeDasharray="5 4" />
          <circle cx={bx} cy={by} r="5.5" fill={COPPER} />
          <text x="250" y="204" textAnchor="middle" fill={PALE} fontSize="12">8 元均匀直线阵 · 相邻相位差 ψ = {x}°</text>
        </>
      );
    }

    case 'visible-region-line': {
      const psiNorm = result / 270; // -1..1
      const px = 250 + psiNorm * 162;
      return (
        <>
          <line x1="44" y1="138" x2="456" y2="138" stroke={GRID} strokeWidth="2" />
          {/* Visible region window [-270, +270] */}
          <rect x="88" y="114" width="324" height="48" rx="4" fill="rgba(128,234,217,0.12)" stroke={MINT} strokeWidth="2" />
          <text x="250" y="102" textAnchor="middle" fill={MINT} fontSize="12">可见区窗口 ψ ∈ [−270°, +270°] (d = 0.75λ)</text>
          <line x1={px} y1="68" x2={px} y2="168" stroke={COPPER} strokeWidth="2.6" />
          <circle cx={px} cy="138" r="6" fill={COPPER} />
          <text x={px} y="54" textAnchor="middle" fill={COPPER} fontSize="12.5">θ = {x}° → ψ = {result.toFixed(0)}°</text>
          <text x="66" y="182" textAnchor="middle" fill={MIST} fontSize="11">不可见区</text>
          <text x="434" y="182" textAnchor="middle" fill={MIST} fontSize="11">不可见区</text>
        </>
      );
    }

    case 'scan-broadening': {
      const th = (x * PI) / 180;
      const projHalf = 78 * cos(th);
      const beamHalf = min(64, 14 / max(0.22, cos(th)));
      return (
        <>
          {/* Physical array aperture on left */}
          <line x1="126" y1="38" x2="126" y2="188" stroke={COPPER_DEEP} strokeWidth="7" strokeLinecap="round" />
          <line x1="126" y1="38" x2="126" y2="188" stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <text x="126" y="206" textAnchor="middle" fill={COPPER} fontSize="11.5">真实口径 L</text>
          {/* Effective projected aperture bar */}
          <line x1="196" y1={113 - projHalf} x2="196" y2={113 + projHalf} stroke={MINT} strokeWidth="5" strokeLinecap="round" />
          <text x="196" y="206" textAnchor="middle" fill={MINT} fontSize="11.5">投影 L·cosθ</text>
          {/* Widening beam cone */}
          <path d={`M 232 113 L 444 ${113 - beamHalf} Q 458 113 444 ${113 + beamHalf} Z`} fill="rgba(255,191,120,0.16)" stroke={COPPER} strokeWidth="2" />
          <text x="352" y="42" textAnchor="middle" fill={PALE} fontSize="12.5">扫描角 θ = {x}° → 展宽 {result.toFixed(2)}×</text>
        </>
      );
    }

    case 'grating-lobe-spacing': {
      const spacingPx = 28 + result * 44;
      const th = (x * PI) / 180;
      const bx = 250 + 92 * sin(th), by = 152 - 92 * cos(th);
      return (
        <>
          <line x1="56" y1="158" x2="444" y2="158" stroke={MIST} strokeWidth="2.5" />
          {[-2, -1, 0, 1, 2].map((k) => {
            const ex = 250 + k * spacingPx;
            return <circle key={k} cx={ex} cy="158" r="5.5" fill={COPPER} />;
          })}
          {/* Main beam */}
          <line x1="250" y1="152" x2={bx} y2={by} stroke={MINT} strokeWidth="2.8" />
          <circle cx={bx} cy={by} r="5" fill={MINT} />
          {/* Emerging grating lobe at opposite horizon -90 deg */}
          <line x1="250" y1="152" x2="140" y2="152" stroke={COPPER} strokeWidth="2" strokeDasharray="5 3" />
          <text x="114" y="138" textAnchor="middle" fill={COPPER} fontSize="11">临界栅瓣边缘</text>
          <text x="250" y="34" textAnchor="middle" fill={PALE} fontSize="12.5">
            最大扫描角 {x}° → 临界间距 dc/λ = {result.toFixed(3)}
          </text>
        </>
      );
    }

    case 'n-element-array': {
      const count = min(16, max(2, Math.round(x / 2) * 2));
      const span = 340;
      const step = span / max(1, count - 1);
      const beamW = max(14, 120 / sqrt(x));
      return (
        <>
          <line x1="80" y1="166" x2="420" y2="166" stroke={MIST} strokeWidth="2.5" />
          {Array.from({ length: count }, (_, i) => (
            <circle key={i} cx={80 + i * step} cy="166" r="4.5" fill={COPPER} />
          ))}
          <path d={`M 250 158 L ${250 - beamW} 44 Q 250 28 ${250 + beamW} 44 Z`} fill="rgba(128,234,217,0.18)" stroke={MINT} strokeWidth="2" />
          <text x="250" y="198" textAnchor="middle" fill={COPPER} fontSize="12.5">
            N = {x} 元半波阵 → 理想方向性 Dmax = {result.toFixed(1)} dBi
          </text>
        </>
      );
    }

    case 'taper-weights': {
      const weights = [x, 1, 1, x];
      return (
        <>
          <line x1="76" y1="168" x2="424" y2="168" stroke={MIST} strokeWidth="2.5" />
          {weights.map((w, i) => {
            const bx = 136 + i * 76;
            const h = max(8, 108 * w);
            return (
              <g key={i}>
                <rect x={bx - 18} y={168 - h} width="36" height={h} rx="4" fill={i === 0 || i === 3 ? COPPER : MINT} opacity="0.85" />
                <text x={bx} y="188" textAnchor="middle" fill={PALE} fontSize="11.5">{i === 0 || i === 3 ? `a=${w.toFixed(2)}` : '1.00'}</text>
              </g>
            );
          })}
          <text x="250" y="34" textAnchor="middle" fill={PALE} fontSize="12.5">
            4 元幅值锥削加权 → 加权口径效率 η = {result.toFixed(1)}%
          </text>
        </>
      );
    }

    case 'uv-visible-disk': {
      const cx = 250, cy = 112, R = 78;
      const ux = cx + x * R;
      const vh = R * sqrt(max(0, 1 - x * x));
      return (
        <>
          <line x1="130" y1={cy} x2="370" y2={cy} stroke={GRID} />
          <line x1={cx} y1="22" x2={cx} y2="202" stroke={GRID} />
          <circle cx={cx} cy={cy} r={R} fill="rgba(128,234,217,0.10)" stroke={MINT} strokeWidth="2.2" />
          {/* Vertical slice at current u */}
          <line x1={ux} y1={cy - vh} x2={ux} y2={cy + vh} stroke={COPPER} strokeWidth="3.5" />
          <circle cx={ux} cy={cy - vh} r="5" fill={COPPER} />
          <circle cx={ux} cy={cy + vh} r="5" fill={COPPER} />
          <text x="418" y="88" textAnchor="middle" fill={COPPER} fontSize="12">u = {x.toFixed(2)}</text>
          <text x="418" y="114" textAnchor="middle" fill={MINT} fontSize="12">|v|max = {result.toFixed(2)}</text>
          <text x="86" y="114" textAnchor="middle" fill={MIST} fontSize="11">u²+v² ≤ 1</text>
        </>
      );
    }

    case 'phase-quantizer': {
      const states = min(32, Math.pow(2, Math.round(x)));
      const cx = 192, cy = 112, R = 76;
      const sectorRad = (2 * PI) / states;
      return (
        <>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke={MIST} strokeWidth="1.8" />
          {/* Highlight one quantization half-sector */}
          <path
            d={`M ${cx} ${cy} L ${cx + R} ${cy} A ${R} ${R} 0 0 0 ${cx + R * cos(sectorRad)} ${cy - R * sin(sectorRad)} Z`}
            fill="rgba(255,191,120,0.28)"
            stroke={COPPER}
            strokeWidth="1.6"
          />
          {Array.from({ length: states }, (_, i) => {
            const a = (i * 2 * PI) / states;
            return <circle key={i} cx={cx + R * cos(a)} cy={cy - R * sin(a)} r={states > 16 ? 2.4 : 3.8} fill={MINT} />;
          })}
          <text x="386" y="82" textAnchor="middle" fill={MINT} fontSize="12.5">{x} 位移相器 ({Math.pow(2, x)} 态)</text>
          <text x="386" y="114" textAnchor="middle" fill={COPPER} fontSize="13">最大误差 ±{result.toFixed(2)}°</text>
          <text x="386" y="144" textAnchor="middle" fill={MIST} fontSize="11">每增 1 位，量化扇区折半</text>
        </>
      );
    }

    case 'null-imbalance': {
      const ox = 250, oy = 116, scale = 118;
      const rightX = ox + scale;
      const leftX = ox - scale * x;
      const resX = ox + scale * (1 - x);
      return (
        <>
          <line x1="50" y1={oy} x2="450" y2={oy} stroke={GRID} />
          <line x1={ox} y1="68" x2={rightX} y2="68" stroke={MINT} strokeWidth="3.5" />
          <text x={(ox + rightX) / 2} y="54" textAnchor="middle" fill={MINT} fontSize="12">支路 1 (+1.00)</text>
          <line x1={ox} y1="100" x2={leftX} y2="100" stroke={COPPER} strokeWidth="3.5" />
          <text x={(ox + leftX) / 2} y="88" textAnchor="middle" fill={COPPER} fontSize="12">反相支路 2 (−{x.toFixed(2)})</text>
          {/* Residual vector */}
          <line x1={ox} y1="146" x2={resX} y2="146" stroke="#fff2dd" strokeWidth="4.5" />
          <circle cx={resX} cy="146" r="5.5" fill={COPPER} />
          <text x="250" y="188" textAnchor="middle" fill={PALE} fontSize="12.5">
            残留合成场 (1 − a) = {(1 - x).toFixed(2)}　·　零点残余功率 = {result.toFixed(2)}%
          </text>
        </>
      );
    }

    case 'beam-squint': {
      const refRad = (30 * PI) / 180;
      const curRad = (result * PI) / 180;
      const ox = 160, oy = 168, L = 128;
      return (
        <>
          <line x1="74" y1={oy} x2="246" y2={oy} stroke={MIST} strokeWidth="4" />
          {[96, 128, 160, 192, 224].map((ex) => (
            <circle key={ex} cx={ex} cy={oy} r="4.5" fill={COPPER} />
          ))}
          {/* Reference 10 GHz 30 deg beam */}
          <line x1={ox} y1={oy} x2={ox + L * sin(refRad)} y2={oy - L * cos(refRad)} stroke={MIST} strokeWidth="2" strokeDasharray="5 4" />
          <text x={ox + L * sin(refRad) + 10} y={oy - L * cos(refRad)} textAnchor="start" fill={MIST} fontSize="11">基准 10 GHz (30°)</text>
          {/* Squinted beam at live frequency */}
          <line x1={ox} y1={oy} x2={ox + L * sin(curRad)} y2={oy - L * cos(curRad)} stroke={COPPER} strokeWidth="3.2" />
          <circle cx={ox + L * sin(curRad)} cy={oy - L * cos(curRad)} r="5.5" fill={COPPER} />
          <text x="386" y="88" textAnchor="middle" fill={MINT} fontSize="12.5">当前频率 f = {x.toFixed(1)} GHz</text>
          <text x="386" y="118" textAnchor="middle" fill={COPPER} fontSize="13">实际指向 θ = {result.toFixed(1)}°</text>
          <text x="386" y="146" textAnchor="middle" fill={MIST} fontSize="11">固定移相器导致跨频波束斜视</text>
        </>
      );
    }

    case 'spatial-sampling': {
      const sp = 24 + t * 52;
      const repPx = max(34, min(140, 74 / max(0.25, x)));
      return (
        <>
          {/* Top: Spatial array sampling points */}
          <line x1="60" y1="68" x2="440" y2="68" stroke={GRID} />
          {[-2, -1, 0, 1, 2].map((k) => (
            <circle key={k} cx={250 + k * sp} cy="68" r="5.5" fill={COPPER} />
          ))}
          <text x="250" y="38" textAnchor="middle" fill={COPPER} fontSize="12">空间采样间距 d/λ = {x.toFixed(2)}</text>
          {/* Bottom: Replicated spectrum peaks spaced by Delta u = lambda/d */}
          <line x1="48" y1="166" x2="452" y2="166" stroke={MIST} strokeWidth="1.5" />
          {[-2, -1, 0, 1, 2].map((k) => {
            const cx = 250 + k * repPx;
            if (cx < 58 || cx > 442) return null;
            return <path key={k} d={`M ${cx - 14} 166 Q ${cx} 112 ${cx + 14} 166`} fill="rgba(128,234,217,0.22)" stroke={MINT} strokeWidth="2.2" />;
          })}
          <text x="250" y="198" textAnchor="middle" fill={MINT} fontSize="12">方向余弦重复周期 Δu = λ/d = {result.toFixed(2)}</text>
        </>
      );
    }

    // ==================== CHAPTER 6 ====================
    case 'equivalence-surface': {
      const a = (x * PI) / 180;
      const sx = 236, sy = 112;
      const hx = sx + 66 * cos(a), hy = sy - 66 * sin(a);
      return (
        <>
          {/* Closed Huygens surface enclosing internal antenna */}
          <ellipse cx="144" cy="112" rx="92" ry="68" fill="rgba(16, 52, 56, 0.55)" stroke={MINT} strokeWidth="2.2" strokeDasharray="6 4" />
          <text x="144" y="116" textAnchor="middle" fill={MIST} fontSize="12">内部置零 (E=H=0)</text>
          {/* Surface normal n_hat */}
          <line x1={sx} y1={sy} x2={sx + 74} y2={sy} stroke={PALE} strokeWidth="2.2" />
          <text x={sx + 84} y={sy + 4} textAnchor="start" fill={PALE} fontSize="12">外法线 n̂</text>
          {/* Magnetic field H at angle theta */}
          <line x1={sx} y1={sy} x2={hx} y2={hy} stroke={COPPER} strokeWidth="2.8" />
          <circle cx={hx} cy={hy} r="4.5" fill={COPPER} />
          <text x={hx + 8} y={hy} textAnchor="start" fill={COPPER} fontSize="12">H (θ={x}°)</text>
          {/* Resulting tangential surface current bar */}
          <text x="412" y="168" textAnchor="middle" fill={MINT} fontSize="12.5">|Js| = |n̂ × H| = {result.toFixed(2)}</text>
        </>
      );
    }

    case 'aperture-sinc': {
      const pts: [number, number][] = Array.from({ length: 101 }, (_, i) => {
        const u = -3 + (i / 100) * 6;
        const val = abs(u) < 1e-6 ? 1 : abs(sin(PI * u) / (PI * u));
        return [60 + (i / 100) * 380, 168 - 110 * val];
      });
      const px = 60 + ((x + 3) / 6) * 380;
      const py = 168 - 110 * result;
      return (
        <>
          <line x1="60" y1="168" x2="440" y2="168" stroke={GRID} />
          <polyline points={poly(pts)} fill="none" stroke={MINT} strokeWidth="2.4" />
          <circle cx={px} cy={py} r="6" fill={COPPER} />
          <text x="250" y="34" textAnchor="middle" fill={PALE} fontSize="12.5">
            均匀口径路差 Δ/λ = {x.toFixed(2)} → |sinc| = {result.toFixed(3)}
          </text>
          <text x="250" y="198" textAnchor="middle" fill={MIST} fontSize="11.5">非零整数倍波长路差处出现严格相消零点</text>
        </>
      );
    }

    case 'horn-phase-error': {
      const halfW = 14 + t * 58;
      return (
        <>
          {/* Waveguide throat + flared horn walls */}
          <rect x="44" y="100" width="38" height="24" fill="#13383d" stroke={MIST} strokeWidth="1.8" />
          <polygon points={`82,100 288,${112 - halfW} 288,${112 + halfW} 82,124`} fill="rgba(255,191,120,0.11)" stroke={COPPER} strokeWidth="2.4" />
          {/* Flat aperture plane */}
          <line x1="288" y1={112 - halfW} x2="288" y2={112 + halfW} stroke={MIST} strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Spherical wavefront lagging behind at edges */}
          <path d={`M ${288 - halfW * 0.28} ${112 - halfW} Q 294 112 ${288 - halfW * 0.28} ${112 + halfW}`} fill="none" stroke={MINT} strokeWidth="2.6" />
          <text x="394" y="84" textAnchor="middle" fill={COPPER} fontSize="12.5">口面宽度 w = {x} cm</text>
          <text x="394" y="114" textAnchor="middle" fill={MINT} fontSize="12.5">口沿滞后 Δφ = {result.toFixed(0)}°</text>
          <text x="394" y="144" textAnchor="middle" fill={MIST} fontSize="11">过宽张口使边缘相位失配</text>
        </>
      );
    }

    case 'parabolic-dish': {
      const beamHalf = 14 + (1 - t) * 20;
      return (
        <>
          <path d="M 150 36 Q 74 112 150 188" fill="none" stroke={COPPER_DEEP} strokeWidth="7" strokeLinecap="round" />
          <path d="M 150 36 Q 74 112 150 188" fill="none" stroke={COPPER_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="210,104 230,98 230,126 210,120" fill="#143c41" stroke={COPPER} strokeWidth="1.8" />
          {[58, 86, 138, 166].map((ry) => {
            const dx = 112 + Math.pow((ry - 112) / 76, 2) * 38;
            return (
              <g key={ry}>
                <line x1="210" y1="112" x2={dx} y2={ry} stroke="rgba(255,191,120,0.48)" strokeWidth="1.4" />
                <line x1={dx} y1={ry} x2="316" y2={ry} stroke={MINT} strokeWidth="1.8" />
              </g>
            );
          })}
          <path d={`M 322 112 L 456 ${112 - beamHalf} Q 470 112 456 ${112 + beamHalf} Z`} fill="rgba(128,234,217,0.18)" stroke={MINT} strokeWidth="2" />
          <text x="250" y="206" textAnchor="middle" fill={PALE} fontSize="12">
            10λ 抛物面 · 口径效率 ηa = {x}% → 增益 G = {result.toFixed(1)} dBi
          </text>
        </>
      );
    }

    case 'dish-blockage': {
      const cx = 176, cy = 112, R = 74;
      const br = R * x;
      return (
        <>
          {/* Front-view circular dish aperture */}
          <circle cx={cx} cy={cy} r={R} fill="rgba(128,234,217,0.16)" stroke={MINT} strokeWidth="2.4" />
          {/* Central subreflector blockage shadow */}
          <circle cx={cx} cy={cy} r={max(3, br)} fill="#08252c" stroke={COPPER} strokeWidth="2.4" />
          <text x="378" y="76" textAnchor="middle" fill={COPPER} fontSize="12.5">遮挡直径比 b/D = {x.toFixed(2)}</text>
          <text x="378" y="106" textAnchor="middle" fill={MINT} fontSize="12.5">轴向功率保留 = {result.toFixed(1)}%</text>
          <text x="378" y="138" textAnchor="middle" fill={MIST} fontSize="11">有效面积缩为 1 − (b/D)²，功率再平方</text>
        </>
      );
    }

    case 'rayleigh-resolution': {
      const dishH = 26 + t * 52;
      const sep = max(14, 72 / max(0.5, x));
      return (
        <>
          {/* Parabolic telescope dish */}
          <path d={`M 110 ${112 - dishH} Q 68 112 110 ${112 + dishH}`} fill="none" stroke={COPPER} strokeWidth="5.5" strokeLinecap="round" />
          <text x="92" y="198" textAnchor="middle" fill={COPPER} fontSize="12">口径 D = {x.toFixed(1)} m</text>
          {/* Two overlapping Airy peaks separated by Rayleigh angle */}
          {[288 - sep * 0.45, 288 + sep * 0.45].map((cx, i) => (
            <path
              key={i}
              d={`M ${cx - 42} 166 Q ${cx} 54 ${cx + 42} 166`}
              fill="none"
              stroke={i === 0 ? MINT : COPPER}
              strokeWidth="2.2"
            />
          ))}
          <text x="334" y="38" textAnchor="middle" fill={PALE} fontSize="12.5">
            首零点分辨角 θ1 ≈ {result.toFixed(2)}°
          </text>
          <text x="334" y="198" textAnchor="middle" fill={MIST} fontSize="11.5">口径越大艾里斑越窄，双射电源越易分开</text>
        </>
      );
    }

    // ==================== CHAPTER 7 ====================
    case 'babinet-slot': {
      return (
        <>
          {/* Left: Metal screen with cutout slot */}
          <rect x="46" y="42" width="166" height="132" rx="4" fill="#174548" stroke={MIST} strokeWidth="1.8" />
          <rect x="121" y="64" width="16" height="88" fill="#08252c" stroke={MINT} strokeWidth="2" />
          <text x="129" y="196" textAnchor="middle" fill={MINT} fontSize="12">导体屏缝隙 Zs = {result.toFixed(0)} Ω</text>
          {/* Equivalence arrow */}
          <text x="250" y="114" textAnchor="middle" fill={PALE} fontSize="18">⇄</text>
          <text x="250" y="136" textAnchor="middle" fill={MIST} fontSize="11">Zs·Zd = η0²/4</text>
          {/* Right: Complementary copper strip dipole */}
          <rect x="364" y="64" width="16" height="88" fill={COPPER_DEEP} stroke={COPPER_LIGHT} strokeWidth="2" />
          <circle cx="372" cy="108" r="4.5" fill="#08252c" stroke={COPPER} strokeWidth="1.5" />
          <text x="372" y="196" textAnchor="middle" fill={COPPER} fontSize="12">互补金属振子 Zd = {x} Ω</text>
        </>
      );
    }

    case 'patch-dielectric': {
      const patchW = max(72, min(260, result * 3.8));
      const x0 = 250 - patchW / 2;
      return (
        <>
          {/* Dielectric substrate */}
          <rect x="64" y="120" width="372" height="34" rx="3" fill={`rgba(128,234,217,${0.08 + t * 0.22})`} stroke={MIST} strokeWidth="1.6" />
          <line x1="64" y1="158" x2="436" y2="158" stroke={MINT} strokeWidth="3.5" />
          {/* Shrinking copper patch */}
          <rect x={x0} y="106" width={patchW} height="14" rx="2" fill={COPPER} stroke={COPPER_LIGHT} strokeWidth="1.5" />
          <line x1={x0} y1="86" x2={x0 + patchW} y2="86" stroke={COPPER} strokeWidth="1.6" />
          <text x="250" y="72" textAnchor="middle" fill={COPPER} fontSize="12.5">有效贴片长度 Le = {result.toFixed(1)} mm (2.4 GHz)</text>
          <text x="250" y="142" textAnchor="middle" fill={PALE} fontSize="12">介质基板 εe = {x.toFixed(2)}</text>
          <text x="250" y="192" textAnchor="middle" fill={MIST} fontSize="11.5">介电常数越高，导波波长 λg = λ0/√εe 越短</text>
        </>
      );
    }

    case 'patch-cavity-mode': {
      const px = 76 + x * 348;
      return (
        <>
          {/* Top copper patch & bottom ground plane */}
          <rect x="76" y="54" width="348" height="10" fill={COPPER} />
          <rect x="76" y="150" width="348" height="10" fill={MINT} />
          {/* E_z vertical standing wave field arrows reversing sign across center */}
          {Array.from({ length: 11 }, (_, i) => {
            const u = i / 10;
            const ax = 76 + u * 348;
            const ez = cos(PI * u);
            const len = 34 * abs(ez);
            if (len < 3) return <circle key={i} cx={ax} cy="107" r="3.5" fill={PALE} />;
            return (
              <line
                key={i}
                x1={ax}
                y1={107 - len}
                x2={ax}
                y2={107 + len}
                stroke={ez > 0 ? MINT : COPPER}
                strokeWidth="2.4"
              />
            );
          })}
          {/* Probe position x/L */}
          <line x1={px} y1="36" x2={px} y2="174" stroke="#fff3de" strokeWidth="1.8" strokeDasharray="4 3" />
          <text x="250" y="28" textAnchor="middle" fill={PALE} fontSize="12">
            TM10 腔内驻波 |Ez|/Em = {result.toFixed(2)}（位置 x/L = {x.toFixed(2)}）
          </text>
          <text x="250" y="196" textAnchor="middle" fill={MIST} fontSize="11.5">两端边缘电场最强且反相 · 中心 x/L = 0.5 为零节点</text>
        </>
      );
    }

    case 'patch-inset-feed': {
      const fy = 76 + x * 348;
      return (
        <>
          <rect x="76" y="52" width="348" height="96" rx="4" fill="rgba(255,191,120,0.16)" stroke={COPPER} strokeWidth="2.2" />
          <line x1="250" y1="42" x2="250" y2="158" stroke={MIST} strokeDasharray="4 4" />
          <line x1="36" y1="100" x2={fy} y2="100" stroke={MINT} strokeWidth="4.5" />
          <circle cx={fy} cy="100" r="6" fill={MINT} stroke="#08252c" strokeWidth="1.8" />
          <text x="250" y="184" textAnchor="middle" fill={COPPER} fontSize="12.5">
            馈点内移 y/L = {x.toFixed(2)} → 输入电阻 R = {result.toFixed(1)} Ω
          </text>
        </>
      );
    }

    case 'cp-axial-ratio': {
      const d = (x * PI) / 180;
      const cx = 186, cy = 112, R = 68;
      const ePts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const a = (i / 80) * 2 * PI;
        return [cx + R * cos(a), cy - R * cos(a + d)];
      });
      return (
        <>
          <line x1={cx - 86} y1={cy} x2={cx + 86} y2={cy} stroke={GRID} />
          <line x1={cx} y1={cy - 86} x2={cx} y2={cy + 86} stroke={GRID} />
          <polyline points={poly(ePts)} fill="rgba(128,234,217,0.12)" stroke={MINT} strokeWidth="2.6" />
          <text x="386" y="76" textAnchor="middle" fill={COPPER} fontSize="12.5">两模相位差 δ = {x}°</text>
          <text x="386" y="108" textAnchor="middle" fill={MINT} fontSize="13">轴比 AR = {result.toFixed(2)} dB</text>
          <text x="386" y="138" textAnchor="middle" fill={MIST} fontSize="11">δ = 90° 时轨迹为理想圆 (0 dB)</text>
        </>
      );
    }

    case 'ifa-handset': {
      const armW = max(46, min(220, result * 3.1));
      return (
        <>
          {/* Handset ground chassis */}
          <rect x="64" y="136" width="372" height="36" rx="6" fill="#13383d" stroke={MIST} strokeWidth="2" />
          <text x="250" y="158" textAnchor="middle" fill={PALE} fontSize="12">手机金属主板接地平面 (GND)</text>
          {/* Shorting pin + feed pin + inverted-F top radiator */}
          <line x1="112" y1="136" x2="112" y2="76" stroke={MINT} strokeWidth="4.5" />
          <line x1="148" y1="136" x2="148" y2="76" stroke={COPPER} strokeWidth="3.5" />
          <line x1="112" y1="76" x2={112 + armW} y2="76" stroke={COPPER_DEEP} strokeWidth="7" strokeLinecap="round" />
          <line x1="112" y1="76" x2={112 + armW} y2="76" stroke={COPPER_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="112" cy="136" r="5" fill={MINT} />
          <circle cx={112 + armW} cy="76" r="5" fill={COPPER} />
          <text x="112" y="60" textAnchor="middle" fill={MINT} fontSize="11">短路端 V=0</text>
          <text x={112 + armW} y="60" textAnchor="middle" fill={COPPER} fontSize="11">开路端 Vmax</text>
          <text x="250" y="200" textAnchor="middle" fill={PALE} fontSize="12">
            f = {x.toFixed(1)} GHz → 四分之一导波臂长 L ≈ {result.toFixed(1)} mm
          </text>
        </>
      );
    }

    case 'patch-tolerance': {
      const dipX = 250 + (result / 100) * 140;
      const sPts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const px = 64 + (i / 80) * 372;
        const d = (px - dipX) / 24;
        const py = 56 + 106 / (1 + d * d);
        return [px, py];
      });
      return (
        <>
          <line x1="64" y1="56" x2="436" y2="56" stroke={GRID} />
          <line x1="250" y1="42" x2="250" y2="176" stroke={MIST} strokeDasharray="4 4" />
          <polyline points={poly(sPts)} fill="none" stroke={COPPER} strokeWidth="2.6" />
          <circle cx={dipX} cy="162" r="5.5" fill={MINT} />
          <text x="250" y="28" textAnchor="middle" fill={PALE} fontSize="12">
            刻蚀偏差 ΔL = {x >= 0 ? '+' : ''}{x.toFixed(2)} mm → 谐振偏移 Δf = {result >= 0 ? '+' : ''}{result.toFixed(1)} MHz
          </text>
          <text x="250" y="198" textAnchor="middle" fill={MIST} fontSize="11.5">虚线为标称 3.00 GHz，贴片变长使谐振谷向左下移</text>
        </>
      );
    }

    // ==================== CHAPTER 8 ====================
    case 'mimo-correlation': {
      const a = sqrt(1 + x), b = sqrt(max(0, 1 - x));
      return (
        <>
          <ellipse cx="180" cy="112" rx={54 * a} ry={max(4, 54 * b)} transform="rotate(-35 180 112)" fill="rgba(128,234,217,0.14)" stroke={MINT} strokeWidth="2.4" />
          <text x="382" y="84" textAnchor="middle" fill={COPPER} fontSize="12.5">相关系数 |ρ| = {x.toFixed(2)}</text>
          <text x="382" y="116" textAnchor="middle" fill={MINT} fontSize="12.5">弱模态 λmin = {result.toFixed(2)}</text>
          <text x="382" y="146" textAnchor="middle" fill={MIST} fontSize="11">|ρ| 趋近 1 时第二空间流塌陷</text>
        </>
      );
    }

    case 'noise-averaging': {
      const barW = 148 * result;
      return (
        <>
          <rect x="44" y="48" width="102" height="40" rx="5" fill="#13383d" stroke={MINT} strokeWidth="1.6" />
          <text x="95" y="72" textAnchor="middle" fill={MINT} fontSize="11.5">支路 1 噪声 n1</text>
          <rect x="44" y="128" width="102" height="40" rx="5" fill="#13383d" stroke={COPPER} strokeWidth="1.6" />
          <text x="95" y="152" textAnchor="middle" fill={COPPER} fontSize="11.5">支路 2 噪声 n2</text>
          <line x1="146" y1="68" x2="216" y2="108" stroke={MINT} strokeWidth="2" />
          <line x1="146" y1="148" x2="216" y2="108" stroke={COPPER} strokeWidth="2" />
          <circle cx="228" cy="108" r="18" fill="#0d2e34" stroke={PALE} strokeWidth="1.8" />
          <text x="228" y="113" textAnchor="middle" fill={PALE} fontSize="12">½Σ</text>
          <text x="372" y="78" textAnchor="middle" fill={PALE} fontSize="12">输出噪声方差 (ρ = {x.toFixed(2)})</text>
          <rect x="298" y="96" width="148" height="18" rx="4" fill="#103338" stroke={GRID} />
          <rect x="298" y="96" width={max(4, barW)} height="18" rx="4" fill={COPPER} />
          <text x="372" y="140" textAnchor="middle" fill={COPPER} fontSize="13">σo² = {result.toFixed(2)}</text>
        </>
      );
    }

    case 'fdtd-yee-grid': {
      const n = min(6, max(1, Math.round(x)));
      const size = 112;
      const x0 = 94, y0 = 56;
      return (
        <>
          <rect x={x0} y={y0} width={size} height={size} fill="rgba(128,234,217,0.08)" stroke={MINT} strokeWidth="2" />
          {Array.from({ length: n - 1 }, (_, i) => {
            const p = ((i + 1) / n) * size;
            return (
              <g key={i}>
                <line x1={x0 + p} y1={y0} x2={x0 + p} y2={y0 + size} stroke={MINT} strokeWidth="1.2" opacity="0.7" />
                <line x1={x0} y1={y0 + p} x2={x0 + size} y2={y0 + p} stroke={MINT} strokeWidth="1.2" opacity="0.7" />
              </g>
            );
          })}
          {/* 3D depth hint */}
          <polygon points={`${x0},${y0} ${x0 + 26},${y0 - 18} ${x0 + size + 26},${y0 - 18} ${x0 + size},${y0}`} fill="rgba(255,191,120,0.12)" stroke={COPPER} strokeWidth="1.4" />
          <text x="364" y="74" textAnchor="middle" fill={PALE} fontSize="12.5">每轴细分 n = {n} 倍</text>
          <text x="364" y="106" textAnchor="middle" fill={MINT} fontSize="12">元胞数 ×{n ** 3} · 时间步 ×{n}</text>
          <text x="364" y="140" textAnchor="middle" fill={COPPER} fontSize="14">总计算量 = {result.toFixed(0)}×</text>
        </>
      );
    }

    case 'nearfield-scanner': {
      const stepPx = max(14, min(52, result * 34));
      const th = (x * PI) / 180;
      return (
        <>
          {/* AUT on left */}
          <rect x="64" y="76" width="22" height="72" rx="3" fill={COPPER} />
          <line x1="86" y1="112" x2="294" y2={112 - 92 * sin(th)} stroke={MINT} strokeWidth="1.8" strokeDasharray="5 4" />
          <line x1="86" y1="112" x2="294" y2={112 + 92 * sin(th)} stroke={MINT} strokeWidth="1.8" strokeDasharray="5 4" />
          {/* Planar scanner rail */}
          <line x1="298" y1="32" x2="298" y2="192" stroke={PALE} strokeWidth="2.5" />
          {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
            const py = 112 + k * stepPx;
            if (py < 34 || py > 190) return null;
            return <circle key={k} cx="298" cy={py} r="4.5" fill={COPPER} />;
          })}
          <text x="404" y="88" textAnchor="middle" fill={MINT} fontSize="12">最大偏角 θm = {x}°</text>
          <text x="404" y="118" textAnchor="middle" fill={COPPER} fontSize="12.5">临界步距 Δx = {result.toFixed(2)}λ</text>
        </>
      );
    }

    case 'regularization-filter': {
      const gainBar = min(140, (result / 10) * 140);
      return (
        <>
          <text x="250" y="42" textAnchor="middle" fill={PALE} fontSize="12.5">
            弱奇异值 s = 0.10 · Tikhonov 滤波系数 g = s/(s² + α)
          </text>
          <rect x="110" y="88" width="280" height="22" rx="5" fill="#103338" stroke={GRID} />
          <rect x="110" y="88" width={max(6, gainBar * 2)} height="22" rx="5" fill={x === 0 ? COPPER : MINT} />
          <text x="250" y="142" textAnchor="middle" fill={COPPER} fontSize="13.5">
            正则化 α = {x.toFixed(3)} → 噪声放大倍率 = {result.toFixed(2)}×
          </text>
          <text x="250" y="176" textAnchor="middle" fill={MIST} fontSize="11.5">α = 0 时观测噪声直接放大 10 倍，引入 α 压制病态发散</text>
        </>
      );
    }

    case 'gain-substitution': {
      return (
        <>
          <polygon points="56,96 92,76 92,148 56,128" fill="rgba(128,234,217,0.16)" stroke={MINT} strokeWidth="2" />
          <text x="74" y="170" textAnchor="middle" fill={MINT} fontSize="11.5">暗室发射源</text>
          <line x1="98" y1="112" x2="294" y2="112" stroke={GRID} strokeWidth="2" strokeDasharray="5 4" />
          {/* Standard Gain Horn vs AUT swapped at same mast */}
          <rect x="298" y="48" width="146" height="46" rx="5" fill="#13383d" stroke={MIST} strokeWidth="1.6" />
          <text x="371" y="75" textAnchor="middle" fill={PALE} fontSize="12">标准喇叭 Gs = 12 dBi</text>
          <rect x="298" y="124" width="146" height="46" rx="5" fill="rgba(255,191,120,0.14)" stroke={COPPER} strokeWidth="2" />
          <text x="371" y="151" textAnchor="middle" fill={COPPER} fontSize="12">待测天线 Gx = {result.toFixed(1)} dBi</text>
          <text x="250" y="204" textAnchor="middle" fill={MINT} fontSize="12">同位替换功率差 Px − Ps = {x >= 0 ? '+' : ''}{x.toFixed(1)} dB</text>
        </>
      );
    }

    case 'vna-cable-loss': {
      return (
        <>
          <rect x="34" y="78" width="76" height="64" rx="5" fill="#13383d" stroke={MINT} strokeWidth="2" />
          <text x="72" y="114" textAnchor="middle" fill={MINT} fontSize="12.5">VNA 端口</text>
          {/* Lossy cable */}
          <rect x="140" y="96" width="196" height="28" rx="4" fill="rgba(255,191,120,0.14)" stroke={COPPER} strokeWidth="1.8" />
          <text x="238" y="114" textAnchor="middle" fill={COPPER} fontSize="12">测试电缆 单程 L = {x.toFixed(1)} dB</text>
          <line x1="110" y1="110" x2="140" y2="110" stroke={PALE} strokeWidth="2.5" />
          <line x1="336" y1="110" x2="372" y2="110" stroke={PALE} strokeWidth="2.5" />
          {/* DUT */}
          <rect x="372" y="78" width="90" height="64" rx="5" fill="#0d2e34" stroke={PALE} strokeWidth="1.8" />
          <text x="417" y="106" textAnchor="middle" fill={PALE} fontSize="11.5">真实天线</text>
          <text x="417" y="126" textAnchor="middle" fill={MINT} fontSize="11.5">RL = 10 dB</text>
          <text x="250" y="184" textAnchor="middle" fill={COPPER} fontSize="12.5">
            去回双程衰减 2L = {(2 * x).toFixed(1)} dB → 仪表误读为 {result.toFixed(1)} dB
          </text>
        </>
      );
    }

    case 'rss-uncertainty': {
      const u1Px = 56;
      const u2Px = max(6, x * 140);
      return (
        <>
          <polygon points={`136,164 ${136 + u2Px},164 136,${164 - u1Px}`} fill="rgba(128,234,217,0.12)" stroke={MINT} strokeWidth="2" />
          <line x1="136" y1={164 - u1Px} x2={136 + u2Px} y2="164" stroke={COPPER} strokeWidth="3" />
          <text x="92" y={164 - u1Px / 2} textAnchor="middle" fill={MINT} fontSize="12">u1=0.30</text>
          <text x={136 + u2Px / 2} y="186" textAnchor="middle" fill={PALE} fontSize="12">u2 = {x.toFixed(2)} dB</text>
          <text x="386" y="96" textAnchor="middle" fill={COPPER} fontSize="13">合成不确定度 uc</text>
          <text x="386" y="126" textAnchor="middle" fill={MINT} fontSize="16">{result.toFixed(3)} dB</text>
        </>
      );
    }

    // ==================== CHAPTER 9 ====================
    case 'two-path-delay': {
      const bulge = 18 + t * 72;
      return (
        <>
          <circle cx="72" cy="148" r="7" fill={COPPER} />
          <circle cx="428" cy="148" r="7" fill={MINT} />
          <line x1="78" y1="148" x2="422" y2="148" stroke={MINT} strokeWidth="2.4" />
          <polyline points={`72,148 250,${148 - bulge} 428,148`} fill="none" stroke={COPPER} strokeWidth="2.2" strokeDasharray="6 4" />
          <circle cx="250" cy={148 - bulge} r="5" fill={PALE} />
          <text x="250" y="172" textAnchor="middle" fill={MINT} fontSize="12">直达路径 R1</text>
          <text x="250" y="34" textAnchor="middle" fill={COPPER} fontSize="12.5">
            额外路程 ΔR = {x} m → 到达时差 Δt = {result.toFixed(0)} ns
          </text>
        </>
      );
    }

    case 'radio-horizon': {
      const hPx = 12 + t * 54;
      const hitX = 166 + sqrt(t) * 230;
      return (
        <>
          {/* Curved 4/3 Earth */}
          <path d="M 30 176 Q 250 118 470 194" fill="none" stroke={MINT} strokeWidth="2.6" />
          {/* Tower */}
          <line x1="96" y1="158" x2="96" y2={158 - hPx} stroke={COPPER} strokeWidth="3.5" />
          <circle cx="96" cy={158 - hPx} r="5" fill={COPPER} />
          {/* Tangent horizon ray */}
          <line x1="96" y1={158 - hPx} x2={hitX} y2="148" stroke={PALE} strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={hitX} cy="148" r="5" fill={MINT} />
          <text x="96" y="186" textAnchor="middle" fill={COPPER} fontSize="12">塔高 h = {x} m</text>
          <text x={hitX} y="132" textAnchor="middle" fill={MINT} fontSize="12">视距 d = {result.toFixed(1)} km</text>
        </>
      );
    }

    case 'fresnel-ridge': {
      const isKnife = variant === 'knife';
      const isClear = variant === 'clearance';
      const fRy = isClear ? 44 - t * 22 : 36;
      const ridgeX = isKnife || isClear ? 250 : 60 + t * 380;
      const ridgeTop = isKnife ? 136 - t * 84 : isClear ? 134 : 154;
      return (
        <>
          <path d={`M 24 182 L ${ridgeX - 42} 182 L ${ridgeX} ${ridgeTop} L ${ridgeX + 42} 182 L 476 182 L 476 200 L 24 200 Z`} fill="#12363b" stroke={MIST} strokeWidth="1.6" />
          <line x1="60" y1="182" x2="60" y2="88" stroke={PALE} strokeWidth="2.5" />
          <line x1="440" y1="182" x2="440" y2="88" stroke={PALE} strokeWidth="2.5" />
          <ellipse cx="250" cy="88" rx="190" ry={fRy} fill="rgba(128,234,217,0.11)" stroke={MINT} strokeWidth="1.8" />
          <line x1="60" y1="88" x2="440" y2="88" stroke={COPPER} strokeWidth="1.6" strokeDasharray="5 4" />
          <circle cx={ridgeX} cy={ridgeTop} r="4.5" fill={COPPER} />
          <text x="250" y="30" textAnchor="middle" fill={PALE} fontSize="12">
            {isKnife
              ? `归一化刃高 ν = ${x.toFixed(2)} → 绕射损耗 ${result.toFixed(1)} dB`
              : isClear
                ? `f = ${x.toFixed(1)} GHz → 60% 第一菲涅耳余隙 ${result.toFixed(1)} m`
                : `距发端 ${x.toFixed(1)} km 处第一菲涅耳半径 r1 = ${result.toFixed(1)} m`}
          </text>
        </>
      );
    }

    case 'two-ray-ground': {
      return (
        <>
          <line x1="30" y1="176" x2="470" y2="176" stroke={MIST} strokeWidth="2.4" />
          <line x1="74" y1="176" x2="74" y2="76" stroke={PALE} strokeWidth="2.6" />
          <line x1="426" y1="176" x2="426" y2="96" stroke={PALE} strokeWidth="2.6" />
          <line x1="74" y1="76" x2="426" y2="96" stroke={MINT} strokeWidth="2.2" />
          <polyline points="74,76 266,176 426,96" fill="none" stroke={COPPER} strokeWidth="2.2" strokeDasharray="5 4" />
          <circle cx="266" cy="176" r="5" fill={COPPER} />
          <text x="250" y="38" textAnchor="middle" fill={PALE} fontSize="12.5">
            额外路程 Δ/λ = {x.toFixed(2)}（反射系数 −0.8）→ 相对功率 {result.toFixed(2)}×
          </text>
          <text x="266" y="198" textAnchor="middle" fill={COPPER} fontSize="11.5">地面反射引入 180° 反相</text>
        </>
      );
    }

    case 'ground-medium': {
      const isCond = result >= 1;
      const condW = min(160, 160 * (result / (1 + result)));
      return (
        <>
          <rect x="44" y="96" width="412" height="72" rx="6" fill="#12363b" stroke={MIST} strokeWidth="1.8" />
          <text x="250" y="42" textAnchor="middle" fill={PALE} fontSize="12.5">
            f = {x.toFixed(1)} MHz · 传导/位移电流比 |Jc/Jd| = {result.toFixed(2)}
          </text>
          <rect x="90" y="120" width="320" height="22" rx="4" fill="#08252c" stroke={GRID} />
          <rect x="90" y="120" width={condW * 2} height="22" rx="4" fill={COPPER} />
          <text x="250" y="196" textAnchor="middle" fill={isCond ? COPPER : MINT} fontSize="12">
            当前大地偏向：{isCond ? '良导体特征 (传导电流 Jc 占优)' : '有耗电介质特征 (位移电流 Jd 占优)'}
          </text>
        </>
      );
    }

    // ==================== CHAPTER 10 ====================
    case 'atmo-refraction': {
      // A 40 m horizontal launch over 29 km in flattened coordinates.
      const height = 40 + 0.0005 * result * 29 ** 2;
      const end = 182 - 1.05 * height;
      return (
        <>
          <path d="M30 182H470" fill="none" stroke={MINT} strokeWidth="2.4" />
          <path d="M60 140H440" stroke={MIST} strokeDasharray="4 4" />
          <path d={'M60 140 Q250 140 440 '+end} fill="none" stroke={COPPER} strokeWidth="2.8" />
          <circle cx="60" cy="140" r="5.5" fill={COPPER} />
          <circle cx="440" cy={end} r="4" fill={COPPER} />
          <text x="250" y="30" textAnchor="middle" fill={MINT} fontSize="12.5">
            dM/dh = {result.toFixed(0)} M/km · {result < 0 ? '靠近地面' : result === 0 ? '近似等高' : '远离地面'}
          </text>
          <text x="250" y="211" textAnchor="middle" fill={PALE} fontSize="12.5">
            发射高度 40 m · 29 km 处离地 {height.toFixed(1)} m
          </text>
        </>
      );
    }

    case 'gas-absorption': {
      const px = 64 + t * 372;
      const o2X = 64 + ((60 - 10) / 90) * 372;
      const h2oX = 64 + ((22.2 - 10) / 90) * 372;
      return (
        <>
          <line x1="64" y1="168" x2="436" y2="168" stroke={GRID} />
          {/* Stylized O2 60 GHz peak + H2O 22 GHz bump */}
          <path d={`M 64 166 Q ${h2oX} 142 ${h2oX + 28} 162 L ${o2X - 38} 156 Q ${o2X} 26 ${o2X + 38} 156 L 436 146`} fill="rgba(128,234,217,0.14)" stroke={MINT} strokeWidth="2.3" />
          <line x1={px} y1="42" x2={px} y2="174" stroke={COPPER} strokeWidth="2.2" strokeDasharray="4 3" />
          <text x={o2X} y="34" textAnchor="middle" fill={MINT} fontSize="11.5">60 GHz 氧气峰</text>
          <text x="250" y="198" textAnchor="middle" fill={COPPER} fontSize="12.5">
            f = {x.toFixed(1)} GHz → 气体比衰减 {result.toFixed(2)} dB/km
          </text>
        </>
      );
    }

    case 'rain-attenuation': {
      const drops = min(28, max(2, Math.round(x / 3.5)));
      return (
        <>
          <line x1="66" y1="172" x2="66" y2="96" stroke={PALE} strokeWidth="2.5" />
          <line x1="434" y1="172" x2="434" y2="96" stroke={PALE} strokeWidth="2.5" />
          <line x1="66" y1="104" x2="434" y2="104" stroke={COPPER} strokeWidth="2.4" strokeDasharray="6 4" />
          {Array.from({ length: drops }, (_, i) => {
            const rx = 112 + ((i * 47) % 276);
            const ry = 48 + ((i * 29) % 104);
            return <line key={i} x1={rx} y1={ry} x2={rx - 6} y2={ry + 14} stroke={MINT} strokeWidth="1.6" opacity="0.72" />;
          })}
          <text x="250" y="34" textAnchor="middle" fill={PALE} fontSize="12.5">
            20 GHz 链路 · 雨强 R = {x} mm/h → 比衰减 {result.toFixed(2)} dB/km
          </text>
        </>
      );
    }

    case 'availability-calendar': {
      const outageBar = max(4, min(320, (result / 1051.2) * 320));
      return (
        <>
          <text x="250" y="48" textAnchor="middle" fill={PALE} fontSize="12.5">
            全年总时长 = 365 天 = 525,600 分钟
          </text>
          <rect x="90" y="88" width="320" height="28" rx="5" fill="rgba(128,234,217,0.22)" stroke={MINT} strokeWidth="1.8" />
          <rect x={410 - outageBar} y="88" width={outageBar} height="28" rx="4" fill={COPPER} />
          <text x="250" y="150" textAnchor="middle" fill={COPPER} fontSize="13.5">
            可用度 {x.toFixed(3)}% → 年累计中断 {result.toFixed(1)} 分钟
          </text>
          <text x="250" y="182" textAnchor="middle" fill={MIST} fontSize="11.5">99.9% ≈ 8.76 小时/年 · 99.99% ≈ 52.6 分钟/年</text>
        </>
      );
    }

    case 'sat-slant-range': {
      const eRad = (x * PI) / 180;
      const sx = 92 + 236 * cos(eRad), sy = 176 - 134 * sin(eRad);
      return (
        <>
          <path d="M 24 186 Q 250 158 476 196" fill="none" stroke={MINT} strokeWidth="2.2" />
          <path d="M 140 30 Q 315 38 456 122" fill="none" stroke={GRID} strokeDasharray="5 5" />
          <line x1="92" y1="176" x2={sx} y2={sy} stroke={COPPER} strokeWidth="2.4" strokeDasharray="6 4" />
          <rect x={sx - 10} y={sy - 6} width="20" height="12" rx="2" fill={COPPER} />
          <text x="250" y="206" textAnchor="middle" fill={PALE} fontSize="12">
            地面仰角 {x}° → 550 km LEO 星地斜距 d = {result.toFixed(0)} km
          </text>
        </>
      );
    }

    case 'rain-noise-temp': {
      const tbBar = (result / 275) * 260;
      return (
        <>
          <path d="M 96 64 Q 160 40 248 56 Q 332 38 402 68 Q 338 92 246 88 Q 154 94 96 64 Z" fill="rgba(255,191,120,0.18)" stroke={COPPER} strokeWidth="1.8" />
          <text x="250" y="72" textAnchor="middle" fill={COPPER} fontSize="12">275 K 吸收雨幕（损耗 A = {x.toFixed(1)} dB）</text>
          <rect x="120" y="124" width="260" height="20" rx="4" fill="#103338" stroke={GRID} />
          <rect x="120" y="124" width={max(6, tbBar)} height="20" rx="4" fill={COPPER} />
          <text x="250" y="176" textAnchor="middle" fill={MINT} fontSize="13">
            向天线辐射附加亮温 Tb = {result.toFixed(1)} K
          </text>
        </>
      );
    }

    case 'rain-snr-budget': {
      const noiseDb = result - 3;
      return (
        <>
          <text x="250" y="38" textAnchor="middle" fill={PALE} fontSize="12.5">雨天双重劣化：载波衰减 + 噪声基底抬升</text>
          <rect x="86" y="72" width="120" height="24" rx="4" fill={MINT} />
          <text x="220" y="88" textAnchor="start" fill={MINT} fontSize="12">载波衰减：3.00 dB</text>
          <rect x="86" y="114" width={max(8, noiseDb * 40)} height="24" rx="4" fill={COPPER} />
          <text x="220" y="130" textAnchor="start" fill={COPPER} fontSize="12">噪声抬升 (+{x} K)：+{noiseDb.toFixed(2)} dB</text>
          <text x="250" y="182" textAnchor="middle" fill={PALE} fontSize="13.5">
            总信噪比损失 = {result.toFixed(2)} dB
          </text>
        </>
      );
    }

    // ==================== CHAPTER 11 ====================
    case 'chapman-layer': {
      const pts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const z = -3 + (i / 80) * 8;
        const n = Math.exp((1 - z - Math.exp(-z)) / 2);
        return [130 + n * 240, 186 - ((z + 3) / 8) * 150];
      });
      const py = 186 - ((x + 3) / 8) * 150;
      const px = 130 + (result / 100) * 240;
      return (
        <>
          <line x1="130" y1="32" x2="130" y2="190" stroke={GRID} strokeWidth="1.6" />
          <polyline points={poly(pts)} fill="none" stroke={MINT} strokeWidth="2.5" />
          <circle cx={px} cy={py} r="6" fill={COPPER} />
          <text x="86" y="54" textAnchor="middle" fill={MIST} fontSize="11">高空稀薄</text>
          <text x="86" y="176" textAnchor="middle" fill={MIST} fontSize="11">低空强吸收</text>
          <text x="348" y="64" textAnchor="middle" fill={COPPER} fontSize="12.5">z = {x.toFixed(2)} H</text>
          <text x="348" y="92" textAnchor="middle" fill={MINT} fontSize="12.5">N/Nm = {result.toFixed(1)}%</text>
        </>
      );
    }

    case 'plasma-oscillation': {
      const count = min(24, max(4, Math.round(x * 1.2)));
      return (
        <>
          <rect x="74" y="48" width="352" height="106" rx="8" fill="rgba(128,234,217,0.09)" stroke={MINT} strokeWidth="1.8" />
          {Array.from({ length: count }, (_, i) => {
            const px = 98 + ((i * 53) % 304);
            const py = 68 + ((i * 31) % 68);
            return (
              <g key={i}>
                <circle cx={px} cy={py} r="4.5" fill={COPPER} />
                <circle cx={px + 10} cy={py} r="3" fill={MINT} />
              </g>
            );
          })}
          <text x="250" y="184" textAnchor="middle" fill={PALE} fontSize="12.5">
            电子密度 Ne = {x.toFixed(1)}×10¹¹ m⁻³ → 等离子体频率 fp = {result.toFixed(2)} MHz
          </text>
        </>
      );
    }

    case 'iono-skywave': {
      const isSkip = variant === 'skip';
      const peakY = isSkip ? 114 - t * 68 : 48 + (1 - t) * 44;
      const landX = isSkip ? 220 + t * 204 : 260 + t * 164;
      return (
        <>
          <rect x="24" y="32" width="452" height="68" fill="rgba(128,234,217,0.14)" />
          <line x1="24" y1="176" x2="476" y2="176" stroke={MINT} strokeWidth="2" />
          <path d={`M 76 174 Q ${(76 + landX) / 2} ${peakY} ${landX} 174`} fill="none" stroke={COPPER} strokeWidth="2.6" />
          <circle cx={landX} cy="174" r="5" fill={MINT} />
          <text x="250" y="202" textAnchor="middle" fill={PALE} fontSize="12">
            {isSkip
              ? `虚高 h = ${x} km（仰角 30°）→ 单跳地面跨距 D = ${result.toFixed(0)} km`
              : `斜射入射角 i = ${x}° → 正割律 MUF = ${result.toFixed(1)} MHz`}
          </text>
        </>
      );
    }

    case 'faraday-rotation': {
      const ang = (result * PI) / 180;
      return (
        <>
          <rect x="164" y="42" width="172" height="134" rx="8" fill="rgba(128,234,217,0.11)" stroke={MINT} strokeWidth="1.6" strokeDasharray="5 4" />
          <text x="250" y="64" textAnchor="middle" fill={MINT} fontSize="11.5">磁化电离层 B0</text>
          {/* Incident vertical E vector */}
          <line x1="94" y1="146" x2="94" y2="74" stroke={PALE} strokeWidth="3.2" />
          <text x="94" y="172" textAnchor="middle" fill={PALE} fontSize="11.5">入射线极化</text>
          {/* Rotated E vector */}
          <line x1="406" y1={110 + 36 * cos(ang)} x2={406 + 36 * sin(ang)} y2={110 - 36 * cos(ang)} stroke={COPPER} strokeWidth="3.2" />
          <text x="406" y="172" textAnchor="middle" fill={COPPER} fontSize="11.5">转角 Ω = {result.toFixed(1)}°</text>
          <text x="250" y="202" textAnchor="middle" fill={MIST} fontSize="11.5">f = {x.toFixed(2)} GHz · 转角按 1/f² 随频率降低而减小</text>
        </>
      );
    }

    case 'gnss-tec-delay': {
      const extraPx = t * 52;
      return (
        <>
          <rect x="164" y="66" width="176" height="44" fill={`rgba(128,234,217,${0.08 + t * 0.28})`} stroke={MINT} strokeWidth="1.5" />
          <text x="252" y="92" textAnchor="middle" fill={PALE} fontSize="12">STEC = {x} TECU</text>
          <rect x="92" y="26" width="22" height="12" rx="2" fill={COPPER} />
          <line x1="103" y1="38" x2="386" y2="174" stroke={MINT} strokeWidth="2.2" />
          <line x1="386" y1="174" x2={386 + extraPx} y2="174" stroke={COPPER} strokeWidth="4" />
          <text x="250" y="202" textAnchor="middle" fill={COPPER} fontSize="12.5">
            L1 单频群时延等效测距误差 ΔR = {result.toFixed(2)} m
          </text>
        </>
      );
    }

    case 'scintillation-screen': {
      const sPts: [number, number][] = Array.from({ length: 61 }, (_, i) => {
        const px = 56 + (i / 60) * 388;
        const py = 128 - 44 * x * sin(i * 0.72) * cos(i * 0.31);
        return [px, py];
      });
      return (
        <>
          <line x1="56" y1="128" x2="444" y2="128" stroke={GRID} strokeDasharray="4 4" />
          <polyline points={poly(sPts)} fill="none" stroke={COPPER} strokeWidth="2.4" />
          <text x="250" y="42" textAnchor="middle" fill={PALE} fontSize="12.5">
            平均强度恒定为 1 · 强度偏差 a = {x.toFixed(2)} → 闪烁指数 S4 = {result.toFixed(2)}
          </text>
        </>
      );
    }

    // ==================== CHAPTER 12 ====================
    case 'urban-pathloss': {
      const distX = 112 + t * 316;
      return (
        <>
          <line x1="68" y1="178" x2="68" y2="56" stroke={PALE} strokeWidth="3" />
          <rect x="61" y="52" width="14" height="22" rx="2" fill={COPPER} />
          {[168, 256, 344].map((bx) => (
            <rect key={bx} x={bx} y="128" width="38" height="50" fill="#13383e" stroke={MIST} strokeWidth="1.4" />
          ))}
          <line x1="75" y1="64" x2={distX} y2="152" stroke={MINT} strokeWidth="2.2" strokeDasharray="5 4" />
          <circle cx={distX} cy="152" r="6" fill={COPPER} />
          <text x="250" y="34" textAnchor="middle" fill={PALE} fontSize="12.5">
            距离倍率 d/d0 = {x.toFixed(1)} (n = 3) → 额外路径损耗 {result.toFixed(1)} dB
          </text>
        </>
      );
    }

    case 'rayleigh-fade': {
      const threshY = 44 + ((3 - x) / 33) * 124;
      const fPts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const px = 48 + (i / 80) * 404;
        const val = 0.55 + 0.45 * sin(i * 0.42) * cos(i * 0.19);
        const py = 54 + (1 - val * val) * 116;
        return [px, py];
      });
      return (
        <>
          <polyline points={poly(fPts)} fill="none" stroke={MINT} strokeWidth="2.2" />
          <line x1="48" y1={threshY} x2="452" y2={threshY} stroke={COPPER} strokeWidth="2.4" strokeDasharray="6 4" />
          <text x="250" y="30" textAnchor="middle" fill={COPPER} fontSize="12.5">
            门限 L = {x.toFixed(1)} dB → 瑞利深衰落中断概率 {result.toFixed(1)}%
          </text>
        </>
      );
    }

    case 'multipath-notches': {
      const nPts: [number, number][] = Array.from({ length: 101 }, (_, i) => {
        const u = i / 100;
        const f = u * 4; // 0..4 MHz
        const pwr = cos(PI * f * x) ** 2;
        return [52 + u * 396, 168 - 108 * pwr];
      });
      return (
        <>
          <line x1="52" y1="168" x2="448" y2="168" stroke={GRID} />
          <polyline points={poly(nPts)} fill="none" stroke={MINT} strokeWidth="2.4" />
          <text x="250" y="34" textAnchor="middle" fill={COPPER} fontSize="12.5">
            双径时延差 Δτ = {x.toFixed(2)} μs → 频域凹口间隔 Δf = {result.toFixed(2)} MHz
          </text>
        </>
      );
    }

    case 'doppler-mobile': {
      const crestStep = max(16, 46 - t * 24);
      return (
        <>
          <line x1="34" y1="166" x2="466" y2="166" stroke={MIST} strokeWidth="2" />
          {/* Incoming wavefront crests */}
          {Array.from({ length: 7 }, (_, i) => {
            const wx = 72 + i * crestStep;
            if (wx > 316) return null;
            return <path key={i} d={`M ${wx} 62 Q ${wx + 14} 110 ${wx} 156`} fill="none" stroke={MINT} strokeWidth="2.2" />;
          })}
          {/* Moving mobile vehicle */}
          <rect x="330" y="126" width="84" height="34" rx="8" fill="#13383d" stroke={COPPER} strokeWidth="2.2" />
          <circle cx="350" cy="162" r="7" fill={PALE} />
          <circle cx="394" cy="162" r="7" fill={PALE} />
          <line x1="322" y1="142" x2={322 - 18 - t * 44} y2="142" stroke={COPPER} strokeWidth="3" />
          <text x="250" y="36" textAnchor="middle" fill={COPPER} fontSize="12.5">
            车速 v = {x} km/h (3.5 GHz) → 多普勒频移 fm = {result.toFixed(1)} Hz
          </text>
        </>
      );
    }

    case 'shannon-capacity': {
      const capW = (result / 5) * 240;
      return (
        <>
          <text x="250" y="44" textAnchor="middle" fill={PALE} fontSize="12.5">
            线性信噪比 ρ = {x.toFixed(2)} → 香农频谱效率 C/B = {result.toFixed(2)} bit/s/Hz
          </text>
          <rect x="130" y="96" width="240" height="24" rx="5" fill="#103338" stroke={GRID} />
          <rect x="130" y="96" width={max(6, capW)} height="24" rx="5" fill={MINT} />
          <text x="250" y="158" textAnchor="middle" fill={COPPER} fontSize="12">
            每多换取 +1 bit/s/Hz，(1 + ρ) 必须翻倍
          </text>
        </>
      );
    }

    case 'ris-phase-error': {
      const dRad = (x * PI) / 180;
      const ox = 250, oy = 152, L = 76;
      return (
        <>
          {/* RIS reflective tile strip */}
          <rect x="122" y="164" width="256" height="14" rx="3" fill="#13383d" stroke={MIST} strokeWidth="1.6" />
          {/* +delta and -delta half-array vectors */}
          <line x1={ox} y1={oy} x2={ox + L * sin(dRad)} y2={oy - L * cos(dRad)} stroke={COPPER} strokeWidth="2.6" />
          <line x1={ox} y1={oy} x2={ox - L * sin(dRad)} y2={oy - L * cos(dRad)} stroke={COPPER} strokeWidth="2.6" />
          {/* Coherent resultant vertical component */}
          <line x1={ox} y1={oy} x2={ox} y2={oy - L * cos(dRad)} stroke={MINT} strokeWidth="3.6" />
          <text x="250" y="36" textAnchor="middle" fill={PALE} fontSize="12.5">
            半数偏 +δ / 半数偏 −δ (δ = {x}°) → 相干功率 {result.toFixed(1)}%
          </text>
        </>
      );
    }

    case 'thermal-noise-bw': {
      const bwPx = 22 + t * 280;
      return (
        <>
          <line x1="56" y1="168" x2="444" y2="168" stroke={MIST} strokeWidth="1.8" />
          {/* Thermal noise band rectangle widening with B */}
          <rect x={250 - bwPx / 2} y="124" width={bwPx} height="44" fill="rgba(255,191,120,0.20)" stroke={COPPER} strokeWidth="1.8" />
          {/* Fixed carrier spike -85 dBm */}
          <line x1="250" y1="168" x2="250" y2="52" stroke={MINT} strokeWidth="3.8" />
          <circle cx="250" cy="52" r="5" fill={MINT} />
          <text x="250" y="36" textAnchor="middle" fill={MINT} fontSize="12">固定载波 −85 dBm</text>
          <text x="250" y="196" textAnchor="middle" fill={COPPER} fontSize="12.5">
            噪声带宽 B = {x} MHz → 接收信噪比 SNR = {result.toFixed(1)} dB
          </text>
        </>
      );
    }

    default:
      return null;
  }
}
