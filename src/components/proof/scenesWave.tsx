import type { ReactNode } from 'react';
import type { SceneKind } from './lessonScenes.ts';

export const MINT = '#80ead9';
export const COPPER = '#ffbf78';
export const COPPER_DEEP = '#c87338';
export const COPPER_LIGHT = '#ffe2ba';
export const PALE = '#d8eee8';
export const MIST = '#8db4b0';
export const GRID = 'rgba(155, 206, 200, 0.22)';

export interface SceneRenderProps {
  kind: SceneKind;
  variant?: string;
  x: number;
  t: number; // normalized [0, 1]
  result: number;
  hideOutput?: boolean;
}

const { sin, cos, abs, min, max, PI } = Math;

function poly(pts: [number, number][]): string {
  return pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
}

export function renderWaveScene(p: SceneRenderProps): ReactNode | null {
  const { kind, variant, x, t, result } = p;
  switch (kind) {
    // §1.1 (fixed 15 cm wire vs wavelength) & §4.8 (variable L half-wave dipole)
    case 'wire-wavelength': {
      if (variant === 'fixed15cm') {
        // A full wavelength is always in frame. Both the wire and the wave
        // use this same scale, including at the extremes of the frequency sweep.
        const wireEnd = 48 + 404 * result;
        const wave = Array.from({ length: 129 }, (_, i): [number, number] =>
          [48 + 404 * i / 128, 82 - 37 * sin(2 * PI * i / 128)]);
        return (
          <>
            <text x="48" y="25" fill={PALE} fontSize="15">{x} MHz</text>
            <text x="452" y="25" textAnchor="end" fill={MINT} fontSize="15">
              一个波长 λ ≈ {(15 / result).toFixed(2)} cm
            </text>
            <rect x="48" y="38" width={404 * result} height="110" fill={COPPER} opacity=".075" />
            <path d="M48 82H452 M48 148H452" stroke={MIST} strokeOpacity=".6" />
            {['0', 'λ/4', 'λ/2', '3λ/4', 'λ'].map((tick, i) => (
              <g key={tick} transform={`translate(${48 + 101 * i},0)`}>
                <path d="M0 38V148" stroke={MIST} strokeDasharray="3 5" strokeOpacity=".5" />
                <path d="M0 144V154" stroke={MINT} strokeWidth="1.5" />
                <text x="0" y="171" fill={PALE} fontSize="14" textAnchor="middle">{tick}</text>
              </g>
            ))}
            <polyline points={poly(wave)} fill="none" stroke={MINT} strokeWidth="2.5" />
            <path d={`M${wireEnd} 38V150`} stroke={COPPER} strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx={wireEnd} cy={82 - 37 * sin(2 * PI * result)} r="4.5" fill={COPPER} stroke="#102e32" strokeWidth="1.5" />
            <g data-wire-scale={result}>
              <path d={`M48 133H${wireEnd}`} stroke="#703b1b" strokeWidth="10" />
              <path d={`M48 132H${wireEnd}`} stroke={COPPER_DEEP} strokeWidth="8" />
              <path d={`M48 131H${wireEnd}`} stroke={COPPER_LIGHT} strokeWidth="2" />
              <ellipse cx={wireEnd} cy="133" rx="2.5" ry="5" fill={COPPER} />
            </g>
            <text x="250" y="205" fill={COPPER} textAnchor="middle" fontSize="14">
              固定导线 15 cm{!p.hideOutput && `　·　约占 ${Number(result.toFixed(3))} 个波长`}
            </text>
          </>
        );
      }
      const wireLenPx = 90 + t * 230;
      const x0 = 250 - wireLenPx / 2;
      const x1 = 250 + wireLenPx / 2;
      const cycles = 0.5;
      const wavePts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const s = i / 80;
        const wx = x0 + s * wireLenPx;
        const wy = 104 - 42 * sin(2 * PI * cycles * s);
        return [wx, wy];
      });

      return (
        <>
          <line x1="40" y1="104" x2="460" y2="104" stroke={GRID} strokeDasharray="4 4" />
          {/* Wavelength wave overlaid on wire */}
          <polyline points={poly(wavePts)} fill="none" stroke={MINT} strokeWidth="2.4" />
          {/* Physical copper wire */}
          <line x1={x0} y1="104" x2={x1} y2="104" stroke={COPPER_DEEP} strokeWidth="8" strokeLinecap="round" />
          <line x1={x0} y1="104" x2={x1} y2="104" stroke={COPPER_LIGHT} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="250" cy="104" r="5.5" fill="#08252c" stroke={COPPER} strokeWidth="1.8" />
          {/* Wire length dimension bracket */}
          <line x1={x0} y1="158" x2={x1} y2="158" stroke={COPPER} strokeWidth="1.6" />
          <line x1={x0} y1="150" x2={x0} y2="166" stroke={COPPER} strokeWidth="1.6" />
          <line x1={x1} y1="150" x2={x1} y2="166" stroke={COPPER} strokeWidth="1.6" />
          <text x="250" y="178" textAnchor="middle" fill={COPPER} fontSize="12.5">
            直振子全长 L = {x} cm（对应 λ/2 谐振）
          </text>
          <text x="250" y="206" textAnchor="middle" fill={MIST} fontSize="11.5">
            半波谐振时沿臂恰好容纳半个正弦驻波
          </text>
        </>
      );
    }

    // §1.2 V-dipole opening angle gamma
    case 'v-dipole-angle': {
      const halfRad = ((x / 2) * PI) / 180;
      const armLen = 84;
      const ux = 196 - armLen * cos(halfRad);
      const uyTop = 112 - armLen * sin(halfRad);
      const uyBot = 112 + armLen * sin(halfRad);
      const vertComp = sin(halfRad);
      return (
        <>
          {/* Parallel feed transmission line */}
          <line x1="36" y1="106" x2="188" y2="106" stroke={MIST} strokeWidth="2.2" />
          <line x1="36" y1="118" x2="188" y2="118" stroke={MIST} strokeWidth="2.2" />
          <circle cx="54" cy="112" r="13" fill="#0d2e34" stroke={COPPER} strokeWidth="1.8" />
          <text x="54" y="116" textAnchor="middle" fill={COPPER} fontSize="13">~</text>
          <text x="98" y="142" textAnchor="middle" fill={MIST} fontSize="11.5">双线馈电</text>
          {/* V-arms */}
          <line x1="196" y1="106" x2={ux} y2={uyTop} stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1="196" y1="106" x2={ux} y2={uyTop} stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <line x1="196" y1="118" x2={ux} y2={uyBot} stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1="196" y1="118" x2={ux} y2={uyBot} stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <circle cx="196" cy="112" r="6" fill="#08252c" stroke={COPPER} strokeWidth="1.8" />
          {/* Vertical radiating projection vs horizontal cancelling component */}
          <line x1={ux} y1={uyTop} x2={ux} y2={uyBot} stroke={MINT} strokeWidth="2" strokeDasharray="4 3" />
          <text x="218" y="28" textAnchor="middle" fill={COPPER} fontSize="12.5">张角 γ = {x}°</text>
          {/* Outward broadside radiation arcs scaled by sin(gamma/2) */}
          {[46, 84, 122].map((r, i) => (
            <path
              key={r}
              d={`M ${222 + r * 0.42} ${112 - r * 0.65 * max(0.18, vertComp)} Q ${222 + r * 1.05} 112 ${222 + r * 0.42} ${112 + r * 0.65 * max(0.18, vertComp)}`}
              fill="none"
              stroke={MINT}
              strokeWidth={1.5 + vertComp * 1.4}
              opacity={0.18 + 0.72 * vertComp - i * 0.12}
            />
          ))}
          <text x="386" y="88" textAnchor="middle" fill={MINT} fontSize="12.5">同相竖直分量 ∝ sin(γ/2)</text>
          <text x="386" y="112" textAnchor="middle" fill={MIST} fontSize="11.5">两臂横向电流反相抵消</text>
          <text x="386" y="140" textAnchor="middle" fill={COPPER} fontSize="12">法向强度比 = {(100 * vertComp * vertComp).toFixed(1)}%</text>
        </>
      );
    }

    // §1.3 Accelerating charge kink radiation (used in step 01/02/03)
    case 'accel-charge-kink': {
      const th = (x * PI) / 180;
      const sx = 188 + 116 * sin(th);
      const sy = 112 - 90 * cos(th);
      const s = sin(th);
      return (
        <>
          <line x1="188" y1="22" x2="188" y2="202" stroke={GRID} strokeDasharray="4 4" />
          <line x1="188" y1="42" x2="188" y2="104" stroke={COPPER_DEEP} strokeWidth="6" strokeLinecap="round" />
          <line x1="188" y1="42" x2="188" y2="104" stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <line x1="188" y1="120" x2="188" y2="182" stroke={COPPER_DEEP} strokeWidth="6" strokeLinecap="round" />
          <line x1="188" y1="120" x2="188" y2="182" stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <circle cx="188" cy="112" r="7" fill={COPPER_LIGHT} stroke={COPPER_DEEP} strokeWidth="2" />
          <text x="168" y="116" textAnchor="end" fill={COPPER} fontSize="12">+q</text>
          {/* Kink field lines */}
          {[35, 65, 90, 115, 145].map((deg) => {
            const rad = (deg * PI) / 180;
            const pts: [number, number][] = Array.from({ length: 30 }, (_, i) => {
              const r = 18 + i * 5.2;
              const k = 10 * sin(rad) * sin(r / 11);
              return [188 + r * sin(rad) + k * cos(rad), 112 - r * cos(rad) + k * sin(rad)];
            });
            return <polyline key={deg} points={poly(pts)} fill="none" stroke={MINT} strokeWidth="1.5" opacity="0.62" />;
          })}
          {/* Observation sightline */}
          <line x1="188" y1="112" x2={sx} y2={sy} stroke={COPPER} strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={sx} cy={sy} r="5.5" fill={COPPER} />
          {/* Transverse E_theta vector */}
          <line x1={sx} y1={sy} x2={sx + 44 * s * cos(th)} y2={sy + 44 * s * sin(th)} stroke="#fff4e0" strokeWidth="2.6" />
          <text x="392" y="54" textAnchor="middle" fill={PALE} fontSize="12.5">观测角 θ = {x}°</text>
          <text x="392" y="78" textAnchor="middle" fill={MINT} fontSize="12">横向投影 a⊥ = a·sinθ</text>
          <text x="392" y="102" textAnchor="middle" fill={MIST} fontSize="11.5">轴向 0°/180° 场线笔直无辐射</text>
        </>
      );
    }

    // §1.4 Plane wave normal incidence on PEC -> E & H standing waves
    case 'pec-standing-wave': {
      const wallX = 76;
      const span = 356;
      const ePts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const u = i / 80;
        return [wallX + u * span, 116 - 48 * abs(sin(2 * PI * u))];
      });
      const hPts: [number, number][] = Array.from({ length: 81 }, (_, i) => {
        const u = i / 80;
        return [wallX + u * span, 116 - 48 * abs(cos(2 * PI * u))];
      });
      const px = wallX + t * span;
      const eY = 116 - 48 * abs(sin(2 * PI * x));
      const hY = 116 - 48 * abs(cos(2 * PI * x));
      return (
        <>
          {/* PEC Conductor Wall */}
          <rect x="44" y="34" width="32" height="148" fill="#174548" stroke={MIST} strokeWidth="2" />
          {[46, 66, 86, 106, 126, 146, 166].map((y) => (
            <line key={y} x1="48" y1={y} x2="72" y2={y - 10} stroke={GRID} strokeWidth="1.4" />
          ))}
          <text x="60" y="198" textAnchor="middle" fill={PALE} fontSize="11.5">理想导体板</text>
          {/* Baseline */}
          <line x1={wallX} y1="116" x2={wallX + span} y2="116" stroke={GRID} strokeWidth="1.5" />
          {/* E(x) and H(x) standing wave envelopes */}
          <polyline points={poly(ePts)} fill="none" stroke={COPPER} strokeWidth="2" strokeDasharray="5 4" />
          <polyline points={poly(hPts)} fill="none" stroke={MINT} strokeWidth="2.5" />
          {/* Movable probe position */}
          <line x1={px} y1="46" x2={px} y2="176" stroke={PALE} strokeWidth="1.4" strokeDasharray="3 3" />
          <circle cx={px} cy={eY} r="5" fill={COPPER} stroke="#08252c" strokeWidth="1.5" />
          <circle cx={px} cy={hY} r="5.5" fill={MINT} stroke="#08252c" strokeWidth="1.5" />
          <text x="256" y="28" textAnchor="middle" fill={MINT} fontSize="12">实线 |H|/H0 = 2|cos(2πx/λ)|　·　虚线 |E|/E0 = 2|sin(2πx/λ)|</text>
          <text x={px} y="194" textAnchor="middle" fill={COPPER} fontSize="11.5">探针 x = {x.toFixed(2)}λ</text>
          <text x="432" y="136" textAnchor="end" fill={MIST} fontSize="11">E 与 H 波节波腹错开 λ/4</text>
        </>
      );
    }

    // §1.5 & §2.2 Near-zone (1/r², 1/r³) vs Far-zone (1/r)
    case 'near-far-shells': {
      const isElectrostatic = variant === 'electrostatic';
      // The two magnitudes are drawn on one linear scale at the current
      // probe position. The equality marker is not a far-field boundary.
      const range = isElectrostatic ? 0.8 : 1.5;
      const probe = 43 + 410 * x / range;
      const equal = 43 + 410 / (2 * PI * range);
      const bars = [
        { label: isElectrostatic ? '静电项  1/r³' : '感应项  1/r²', value: result, color: COPPER },
        { label: '辐射项  1/r', value: 1, color: MINT },
      ];
      return (
        <>
          <text x="22" y="23" fill={PALE} fontSize="14">移动探针</text>
          <text x="472" y="23" textAnchor="end" fill={MINT} fontSize="15">r = {x.toFixed(2)} λ</text>
          <rect x="43" y="36" width={equal - 43} height="44" fill={COPPER} opacity=".10" />
          <rect x={equal} y="36" width={453 - equal} height="44" fill={MINT} opacity=".055" />
          <path d="M43 58H453" stroke={MIST} strokeWidth="1.4" />
          {Array.from({ length: Math.round(range * 20) + 1 }, (_, i) => {
            const mark = 43 + 410 * i / (range * 20);
            return <path key={i} d={`M${mark} 58v${i % 2 ? 4 : 8}`} stroke={MIST} />;
          })}
          <path d={`M${equal} 33V86`} stroke={PALE} strokeDasharray="3 3" />
          <text x={equal} y="101" textAnchor="middle" fill={PALE} fontSize="13">两项等幅</text>
          <text x="453" y="101" textAnchor="end" fill={MIST} fontSize="13">{range} λ</text>
          <path d="M43 79V41" stroke={COPPER} strokeWidth="5" strokeLinecap="round" />
          <path d="M43 32L37 44H49Z" fill={COPPER} />
          <path d={`M${probe} 58V32`} stroke={MINT} strokeWidth="2" />
          <circle cx={probe} cy="58" r="6.5" fill={MINT} stroke="#08252c" strokeWidth="2" />
          {bars.map(({ label, color, value }, i) => (
            <g key={label} transform={`translate(0,${132 + 34 * i})`}>
              <text x="22" y="5" fill={color} fontSize="15">{label}</text>
              <rect x="132" y="-6" width="258" height="12" rx="2" fill={GRID} />
              <rect x="132" y="-6" width={258 * value / max(1, result)} height="12" rx="2" fill={color} />
              <text x="472" y="5" textAnchor="end" fill={color} fontSize="15">
                {!i && p.hideOutput ? '?' : Number(value.toPrecision(4))}
              </text>
            </g>
          ))}
          <text x="250" y="208" textAnchor="middle" fill={MIST} fontSize="14">
            两项幅度对照　·　以探针处的辐射项为 1
          </text>
        </>
      );
    }

    // §1.6 Port reflection |Gamma| & accepted power Pa = Pi(1 - |Gamma|^2)
    case 'port-reflection': {
      const reflFrac = x * x;
      const accFrac = 1 - reflFrac;
      const reflW = max(12, 130 * reflFrac);
      const accW = max(12, 140 * accFrac);
      return (
        <>
          {/* Source box */}
          <rect x="30" y="76" width="66" height="72" rx="6" fill="#12383d" stroke={PALE} strokeWidth="1.8" />
          <text x="63" y="108" textAnchor="middle" fill={PALE} fontSize="12">信号源</text>
          <text x="63" y="128" textAnchor="middle" fill={MINT} fontSize="11.5">Pi = 1 W</text>
          {/* Transmission line */}
          <line x1="96" y1="96" x2="278" y2="96" stroke={MIST} strokeWidth="2.5" />
          <line x1="96" y1="128" x2="278" y2="128" stroke={MIST} strokeWidth="2.5" />
          {/* Incident power arrow */}
          <line x1="112" y1="74" x2="256" y2="74" stroke={MINT} strokeWidth="4.5" />
          <path d="M264 74 L252 67 L252 81 Z" fill={MINT} />
          <text x="184" y="58" textAnchor="middle" fill={MINT} fontSize="12">入射功率 Pi = 1.00 W</text>
          {/* Reflected power arrow */}
          <line x1="256" y1="150" x2={256 - reflW} y2="150" stroke={COPPER} strokeWidth={2 + 4 * reflFrac} />
          <path d={`M${256 - reflW - 8} 150 L${256 - reflW + 4} 144 L${256 - reflW + 4} 156 Z`} fill={COPPER} />
          <text x="184" y="174" textAnchor="middle" fill={COPPER} fontSize="12">反射功率 |Γ|²Pi = {reflFrac.toFixed(2)} W</text>
          {/* Antenna port */}
          <rect x="278" y="72" width="44" height="80" rx="5" fill="#0d2f34" stroke={COPPER} strokeWidth="2" />
          <text x="300" y="116" textAnchor="middle" fill={COPPER} fontSize="12">端口</text>
          {/* Accepted power entering antenna */}
          <line x1="330" y1="112" x2={330 + accW} y2="112" stroke={MINT} strokeWidth={2 + 5 * accFrac} />
          <path d={`M${330 + accW + 8} 112 L${330 + accW - 4} 105 L${330 + accW - 4} 119 Z`} fill={MINT} />
          <text x="398" y="88" textAnchor="middle" fill={MINT} fontSize="12">接受功率 Pa</text>
          <text x="398" y="140" textAnchor="middle" fill={PALE} fontSize="12">{(accFrac * 100).toFixed(0)}%</text>
        </>
      );
    }

    // §1.7 10 cm housing vs quarter-wave monopole length
    case 'wire-housing-fit': {
      const pxPerCm = 14;
      const boxW = 10 * pxPerCm; // 140px = 10 cm
      const rodW = min(370, max(24, result * pxPerCm));
      const fits = result <= 10;
      return (
        <>
          {/* 10 cm chassis box */}
          <rect x="64" y="64" width={boxW} height="94" rx="8" fill="rgba(128,234,217,0.08)" stroke={MINT} strokeWidth="2" strokeDasharray="6 4" />
          <text x={64 + boxW / 2} y="48" textAnchor="middle" fill={MINT} fontSize="12.5">机壳允许长度 = 10 cm</text>
          {/* Quarter-wave monopole rod */}
          <line x1="64" y1="112" x2={64 + rodW} y2="112" stroke={fits ? MINT : COPPER_DEEP} strokeWidth="8" strokeLinecap="round" />
          <line x1="64" y1="112" x2={64 + rodW} y2="112" stroke={fits ? '#e6fffb' : COPPER_LIGHT} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="64" cy="112" r="6" fill="#08252c" stroke={COPPER} strokeWidth="2" />
          {/* Overflow callout if rod exceeds 10 cm */}
          {!fits && (
            <line x1={64 + boxW} y1="112" x2={64 + rodW} y2="112" stroke="#ff9d5c" strokeWidth="3" strokeDasharray="5 3" />
          )}
          <text x="250" y="186" textAnchor="middle" fill={fits ? MINT : COPPER} fontSize="13">
            当前 λ/4 = {result.toFixed(1)} cm　·　{fits ? '✓ 可直接容纳于 10 cm 空间' : '✕ 超出 10 cm 机壳，需弯折或加载'}
          </text>
          <text x="250" y="208" textAnchor="middle" fill={MIST} fontSize="11.5">临界频率 f = c / (4 × 0.10 m) = 750 MHz</text>
        </>
      );
    }

    // §1.8 THz surface step 20 um & §6.6 Ruze surface roughness
    case 'surface-roughness': {
      const isRuze = variant === 'ruze10mm';
      const amp = isRuze ? 3 + t * 18 : 16;
      const surfPts: [number, number][] = isRuze
        ? Array.from({ length: 65 }, (_, i) => {
            const u = i / 64;
            const px = 44 + u * 412;
            const py = 152 + amp * sin(u * 19) * cos(u * 7);
            return [px, py];
          })
        : [
            [44, 158],
            [210, 158],
            [210, 126],
            [316, 126],
            [316, 158],
            [456, 158],
          ];
      const wlPx = isRuze ? 48 : max(18, 96 - t * 76);
      return (
        <>
          {/* Reference ideal plane */}
          <line x1="44" y1="158" x2="456" y2="158" stroke={GRID} strokeDasharray="5 4" strokeWidth="1.4" />
          {/* Actual metal surface */}
          <polyline points={poly(surfPts)} fill="none" stroke={COPPER} strokeWidth="3.2" />
          {/* Incident & reflected ray pairs */}
          {[142, 264, 380].map((rx, i) => {
            const hitY = !isRuze && i === 1 ? 126 : 158 - (isRuze ? amp * (i - 1) * 0.5 : 0);
            return (
              <g key={rx}>
                <line x1={rx - 14} y1="38" x2={rx - 14} y2={hitY} stroke={MINT} strokeWidth="1.8" />
                <line x1={rx + 14} y1={hitY} x2={rx + 14} y2="38" stroke={COPPER} strokeWidth="1.8" strokeDasharray="4 3" />
              </g>
            );
          })}
          {/* Wavelength scale bar */}
          <line x1="60" y1="68" x2={60 + wlPx} y2="68" stroke={MINT} strokeWidth="2.4" />
          <text x={60 + wlPx / 2} y="56" textAnchor="middle" fill={MINT} fontSize="11.5">波长 λ</text>
          <text x="250" y="188" textAnchor="middle" fill={PALE} fontSize="12.5">
            {isRuze ? `表面均方根误差 σ = ${x.toFixed(2)} mm（λ = 10 mm）` : `固定凹凸高度 h = 20 μm · 往返路差 2h = 40 μm`}
          </text>
          <text x="250" y="208" textAnchor="middle" fill={COPPER} fontSize="11.5">
            {isRuze ? `相干表面效率 ηs = ${result.toFixed(1)}%` : `反射往返相位误差 Δφ = ${result.toFixed(1)}°`}
          </text>
        </>
      );
    }

    // §2.1 Retarded time tau = R/c
    case 'retarded-wave': {
      const rx = 110 + t * 320;
      return (
        <>
          {/* Source at left */}
          <line x1="88" y1="78" x2="88" y2="146" stroke={COPPER} strokeWidth="6" strokeLinecap="round" />
          <circle cx="88" cy="112" r="7" fill={COPPER_LIGHT} />
          <text x="88" y="170" textAnchor="middle" fill={COPPER} fontSize="12">源电流 J(t − τ)</text>
          {/* Expanding spherical wavefront arcs */}
          {[56, 112, 168, 224, 280].map((r, i) => (
            <path
              key={r}
              d={`M ${88 + r * 0.72} ${112 - r * 0.55} Q ${88 + r} 112 ${88 + r * 0.72} ${112 + r * 0.55}`}
              fill="none"
              stroke={MINT}
              strokeWidth="1.6"
              opacity={max(0.15, 0.8 - i * 0.14)}
            />
          ))}
          {/* Distance ruler R */}
          <line x1="94" y1="112" x2={rx} y2="112" stroke={COPPER} strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={rx} cy="112" r="7" fill={MINT} stroke="#08252c" strokeWidth="2" />
          <text x={(94 + rx) / 2} y="98" textAnchor="middle" fill={PALE} fontSize="12">距离 R = {x} m</text>
          <text x={rx} y="142" textAnchor="middle" fill={MINT} fontSize="12">场点时刻 t</text>
          <text x="250" y="204" textAnchor="middle" fill={COPPER} fontSize="12.5">
            光速有限 → 场点看到的是 τ = {result.toFixed(1)} ns 前的源状态
          </text>
        </>
      );
    }

    // §2.3 (variable D -> RF) & §2.6 (fixed 6 m chamber -> Dmax)
    case 'far-field-chamber': {
      const isFixed6m = variant === 'fixed6m';
      const apHalf = isFixed6m ? 18 + (1 - t) * 44 : 18 + t * 44;
      const distX = isFixed6m ? 416 : 210 + t * 210;
      return (
        <>
          {/* Anechoic chamber wall outline */}
          <rect x="40" y="34" width="420" height="146" rx="6" fill="rgba(16, 52, 56, 0.38)" stroke={GRID} strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Antenna aperture on left */}
          <line x1="88" y1={107 - apHalf} x2="88" y2={107 + apHalf} stroke={COPPER_DEEP} strokeWidth="7" strokeLinecap="round" />
          <line x1="88" y1={107 - apHalf} x2="88" y2={107 + apHalf} stroke={COPPER_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
          <text x="88" y="196" textAnchor="middle" fill={COPPER} fontSize="12">
            {isFixed6m ? `最大口径 Dmax = ${result.toFixed(2)} m` : `口径 D = ${x} m`}
          </text>
          {/* Center & edge rays to probe */}
          <line x1="88" y1={107 - apHalf} x2={distX} y2="107" stroke={MINT} strokeWidth="1.5" strokeDasharray="4 3" />
          <line x1="88" y1="107" x2={distX} y2="107" stroke={PALE} strokeWidth="1.8" />
          <line x1="88" y1={107 + apHalf} x2={distX} y2="107" stroke={MINT} strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Curved spherical wavefront vs flat tangent at probe */}
          <path d={`M ${distX - 10} ${107 - apHalf} Q ${distX + 6} 107 ${distX - 10} ${107 + apHalf}`} fill="none" stroke={MINT} strokeWidth="2" />
          <line x1={distX} y1={107 - apHalf} x2={distX} y2={107 + apHalf} stroke={COPPER} strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx={distX} cy="107" r="5.5" fill={COPPER} />
          <text x={distX} y="196" textAnchor="middle" fill={MINT} fontSize="12">
            {isFixed6m ? '固定暗室 6 m' : `远场 RF = ${result.toFixed(1)} m`}
          </text>
          <text x="250" y="24" textAnchor="middle" fill={PALE} fontSize="12">边缘波程差 ΔR ≈ D²/(8R) ≤ λ/16（22.5° 相位判据）</text>
        </>
      );
    }

    // §2.4 Small magnetic loop antenna
    case 'small-loop': {
      const rLoop = 22 + Math.sqrt(t) * 44;
      return (
        <>
          {/* Radiation rings around loop */}
          <ellipse cx="186" cy="112" rx={rLoop + 48} ry={rLoop * 0.55 + 26} fill="none" stroke={GRID} strokeDasharray="4 4" />
          {/* Copper circular loop */}
          <ellipse cx="186" cy="112" rx={rLoop} ry={rLoop * 0.58} fill="rgba(255,191,120,0.12)" stroke={COPPER_DEEP} strokeWidth="6" />
          <ellipse cx="186" cy="112" rx={rLoop} ry={rLoop * 0.58} fill="none" stroke={COPPER_LIGHT} strokeWidth="2" />
          {/* Magnetic dipole moment arrow m = I*A */}
          <line x1="186" y1="112" x2="186" y2="38" stroke={MINT} strokeWidth="2.8" />
          <path d="M186 28 L179 42 L193 42 Z" fill={MINT} />
          <text x="202" y="42" textAnchor="start" fill={MINT} fontSize="12.5">磁偶极矩 m = I·A</text>
          <text x="186" y="194" textAnchor="middle" fill={COPPER} fontSize="12.5">圆环面积 A = {x.toFixed(1)} cm²</text>
          {/* Power scaling bar on right */}
          <text x="386" y="66" textAnchor="middle" fill={PALE} fontSize="12">远场相对功率 ∝ A²</text>
          <rect x="330" y="84" width="112" height="16" rx="4" fill="#103338" stroke={GRID} />
          <rect x="330" y="84" width={min(112, max(6, (result / 16) * 112))} height="16" rx="4" fill={MINT} />
          <text x="386" y="124" textAnchor="middle" fill={COPPER} fontSize="13">{result.toFixed(2)} × P0</text>
        </>
      );
    }

    // §2.5 E & H temporal phase difference -> Poynting flux
    case 'eh-phase-poynting': {
      const delta = (x * PI) / 180;
      const ePts: [number, number][] = Array.from({ length: 73 }, (_, i) => {
        const u = i / 72;
        return [42 + u * 416, 78 - 32 * cos(2 * PI * u)];
      });
      const hPts: [number, number][] = Array.from({ length: 73 }, (_, i) => {
        const u = i / 72;
        return [42 + u * 416, 78 - 32 * cos(2 * PI * u - delta)];
      });
      const avgY = 166 - 30 * cos(delta);
      return (
        <>
          <line x1="42" y1="78" x2="458" y2="78" stroke={GRID} />
          <polyline points={poly(ePts)} fill="none" stroke={MINT} strokeWidth="2.3" />
          <polyline points={poly(hPts)} fill="none" stroke={COPPER} strokeWidth="2.3" />
          <text x="130" y="28" textAnchor="middle" fill={MINT} fontSize="12">电场 E(t)</text>
          <text x="350" y="28" textAnchor="middle" fill={COPPER} fontSize="12">磁场 H(t)（相位差 δ = {x}°）</text>
          {/* Average Poynting flux bar */}
          <line x1="42" y1="166" x2="458" y2="166" stroke={GRID} />
          <line x1="42" y1={avgY} x2="458" y2={avgY} stroke={COPPER} strokeWidth="2.6" strokeDasharray="6 4" />
          <text x="250" y="206" textAnchor="middle" fill={PALE} fontSize="12">
            平均坡印廷能流 S̄ = ½E0H0·cosδ = {cos(delta).toFixed(2)} W/m²
          </text>
        </>
      );
    }

    // §3.1 Polar radiation main lobe & dB power cut vs field amplitude
    case 'pattern-beamwidth': {
      const amp = Math.pow(10, x / 20); // 0..1
      const cx = 188, cy = 116, R = 86;
      // Cardioid-like directive main lobe pointing right
      const lobePts: [number, number][] = Array.from({ length: 91 }, (_, i) => {
        const a = -PI / 2 + (i / 90) * PI;
        const r = R * Math.pow(max(0, cos(a)), 2.2);
        return [cx + r * cos(a), cy - r * sin(a)];
      });
      const cutR = R * amp;
      return (
        <>
          {/* Concentric polar circles */}
          {[0.33, 0.67, 1].map((k) => (
            <circle key={k} cx={cx} cy={cy} r={R * k} fill="none" stroke={GRID} strokeDasharray="3 4" />
          ))}
          <line x1={cx - 12} y1={cy} x2={cx + R + 16} y2={cy} stroke={GRID} />
          <line x1={cx} y1={cy - R - 10} x2={cx} y2={cy + R + 10} stroke={GRID} />
          {/* Main lobe */}
          <polygon points={poly(lobePts)} fill="rgba(128,234,217,0.16)" stroke={MINT} strokeWidth="2.4" />
          {/* Current dB level circle */}
          <circle cx={cx} cy={cy} r={cutR} fill="none" stroke={COPPER} strokeWidth="2.2" strokeDasharray="5 4" />
          <circle cx={cx + cutR} cy={cy} r="5.5" fill={COPPER} />
          {/* Right side dual meter: Power dB vs Field Amplitude */}
          <text x="386" y="54" textAnchor="middle" fill={COPPER} fontSize="12.5">功率电平 L = {x.toFixed(1)} dB</text>
          <text x="386" y="78" textAnchor="middle" fill={MINT} fontSize="12.5">相对场幅 |E|/|E0| = {(amp * 100).toFixed(1)}%</text>
          <rect x="320" y="96" width="132" height="14" rx="4" fill="#103338" stroke={GRID} />
          <rect x="320" y="96" width={132 * amp} height="14" rx="4" fill={MINT} />
          <text x="386" y="138" textAnchor="middle" fill={PALE} fontSize="11.5">功率 ∝ |E|² → 系数为 20·lg</text>
          <text x="386" y="160" textAnchor="middle" fill={MIST} fontSize="11">−3 dB 处场幅为 70.7%，−6 dB 处为 50%</text>
        </>
      );
    }

    // §3.2 Directivity vs Gain & Radiation Efficiency power flow
    case 'efficiency-power-split': {
      const eta = max(0.05, min(1, x / 100));
      const radH = max(8, 52 * eta);
      const lossH = max(4, 52 * (1 - eta));
      return (
        <>
          {/* Accepted input power bar */}
          <rect x="34" y="84" width="68" height="52" rx="5" fill="#143c41" stroke={PALE} strokeWidth="1.8" />
          <text x="68" y="106" textAnchor="middle" fill={PALE} fontSize="12">接受功率</text>
          <text x="68" y="124" textAnchor="middle" fill={MINT} fontSize="11.5">Pa 100%</text>
          {/* Antenna node */}
          <rect x="148" y="74" width="84" height="72" rx="6" fill="#0d2e34" stroke={COPPER} strokeWidth="2" />
          <text x="190" y="104" textAnchor="middle" fill={PALE} fontSize="12">天线端口</text>
          <text x="190" y="124" textAnchor="middle" fill={COPPER} fontSize="11.5">η = {x}%</text>
          <line x1="102" y1="110" x2="148" y2="110" stroke={PALE} strokeWidth="4" />
          {/* Radiated power branch (up-right) feeding D=8 beam */}
          <path d={`M 232 94 C 276 94 276 74 324 74`} fill="none" stroke={MINT} strokeWidth={radH * 0.35 + 2} />
          <path d="M 332 74 Q 418 32 458 74 Q 418 116 332 74 Z" fill="rgba(128,234,217,0.18)" stroke={MINT} strokeWidth="2" />
          <text x="396" y="78" textAnchor="middle" fill={MINT} fontSize="12">辐射 (D=8)</text>
          <text x="282" y="54" textAnchor="middle" fill={MINT} fontSize="11.5">Prad = {x}%</text>
          {/* Ohmic heat loss branch (down-right) */}
          <path d={`M 232 128 C 272 128 272 162 310 162`} fill="none" stroke={COPPER} strokeWidth={lossH * 0.32 + 1.8} strokeDasharray="5 3" />
          <rect x="312" y="144" width="158" height="36" rx="5" fill="rgba(255,191,120,0.12)" stroke={COPPER} strokeWidth="1.6" />
          <text x="391" y="166" textAnchor="middle" fill={COPPER} fontSize="11.5">导体/介质热损耗 {100 - x}%</text>
          <text x="250" y="206" textAnchor="middle" fill={PALE} fontSize="12">
            方向性形状不变 (D = 8)，效率下降使增益 G = ηD 变为 {result.toFixed(2)} dBi
          </text>
        </>
      );
    }

    // §3.3 Polarization elliptical wave + rotatable copper dipole (step 01/02/03)
    case 'polarization-dipole': {
      const a = (x * PI) / 180;
      const ca = cos(a), sa = sin(a);
      const cx = 186, cy = 112;
      return (
        <>
          <line x1="72" y1={cy} x2="300" y2={cy} stroke={GRID} />
          <line x1={cx} y1="36" x2={cx} y2="188" stroke={GRID} />
          <ellipse cx={cx} cy={cy} rx="92" ry="46" fill="rgba(128,234,217,0.08)" stroke={MINT} strokeWidth="2.2" />
          {/* Rotatable copper receiving dipole */}
          <line x1={cx - 86 * ca} y1={cy + 86 * sa} x2={cx - 10 * ca} y2={cy + 10 * sa} stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1={cx + 10 * ca} y1={cy - 10 * sa} x2={cx + 86 * ca} y2={cy - 86 * sa} stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1={cx - 86 * ca} y1={cy + 86 * sa} x2={cx - 10 * ca} y2={cy + 10 * sa} stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <line x1={cx + 10 * ca} y1={cy - 10 * sa} x2={cx + 86 * ca} y2={cy - 86 * sa} stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="6.5" fill="#08252c" stroke={COPPER} strokeWidth="1.8" />
          <text x="394" y="74" textAnchor="middle" fill={MINT} fontSize="12.5">轴比 AR = 2 椭圆来波</text>
          <text x="394" y="102" textAnchor="middle" fill={COPPER} fontSize="12.5">接收振子倾角 ψ = {x}°</text>
          <text x="394" y="132" textAnchor="middle" fill={PALE} fontSize="12">接收相对功率 = {result.toFixed(1)}%</text>
          <text x="394" y="158" textAnchor="middle" fill={MIST} fontSize="11">单副线振子无法区分左/右旋</text>
        </>
      );
    }

    // §3.4 Transmission-line VSWR standing wave (specifically called out by user!)
    case 'txline-vswr': {
      const gamma = max(0, min(0.92, x));
      const x0 = 66, x1 = 354, baseY = 148;
      // Standing-wave voltage envelope |V(z)| = sqrt(1 + gamma^2 + 2*gamma*cos(2*beta*z))
      const envPts: [number, number][] = Array.from({ length: 121 }, (_, i) => {
        const u = i / 120;
        const mag = Math.sqrt(1 + gamma * gamma + 2 * gamma * cos(5 * PI * u));
        return [x0 + u * (x1 - x0), baseY - 46 * mag];
      });
      const vmaxY = baseY - 46 * (1 + gamma);
      const vminY = baseY - 46 * (1 - gamma);
      return (
        <>
          {/* Source & Load */}
          <rect x="20" y="132" width="46" height="44" rx="5" fill="#13383d" stroke={PALE} strokeWidth="1.6" />
          <text x="43" y="158" textAnchor="middle" fill={PALE} fontSize="11.5">馈源</text>
          {/* Parallel transmission line conductors */}
          <line x1={x0} y1="148" x2={x1} y2="148" stroke={MIST} strokeWidth="2.8" />
          <line x1={x0} y1="168" x2={x1} y2="168" stroke={MIST} strokeWidth="2.8" />
          {/* Antenna load Z_A at right */}
          <rect x={x1} y="130" width="68" height="48" rx="5" fill="#0d2f34" stroke={COPPER} strokeWidth="2" />
          <text x={x1 + 34} y="150" textAnchor="middle" fill={COPPER} fontSize="11.5">天线负载</text>
          <text x={x1 + 34} y="168" textAnchor="middle" fill={PALE} fontSize="10.5">Z_A</text>
          {/* Incident & reflected wave direction hints */}
          <line x1="104" y1="186" x2="200" y2="186" stroke={MINT} strokeWidth="2" />
          <path d="M206 186 L196 181 L196 191 Z" fill={MINT} />
          <text x="152" y="204" textAnchor="middle" fill={MINT} fontSize="11">入射波 V+</text>
          <line x1="322" y1="186" x2={322 - max(24, 92 * gamma)} y2="186" stroke={COPPER} strokeWidth={1.6 + 1.8 * gamma} />
          <path d={`M${322 - max(24, 92 * gamma) - 6} 186 L${322 - max(24, 92 * gamma) + 4} 181 L${322 - max(24, 92 * gamma) + 4} 191 Z`} fill={COPPER} />
          <text x="284" y="204" textAnchor="middle" fill={COPPER} fontSize="11">反射波 |Γ|={gamma.toFixed(2)}</text>
          {/* Standing wave envelope */}
          <line x1={x0} y1={vmaxY} x2={x1 + 10} y2={vmaxY} stroke={COPPER} strokeWidth="1.2" strokeDasharray="4 4" />
          <line x1={x0} y1={vminY} x2={x1 + 10} y2={vminY} stroke={MINT} strokeWidth="1.2" strokeDasharray="4 4" />
          <polyline points={poly(envPts)} fill="none" stroke={MINT} strokeWidth="2.6" />
          {/* Caliper labels on right */}
          <text x="458" y={max(26, vmaxY + 4)} textAnchor="middle" fill={COPPER} fontSize="11.5">Vmax = {(1 + gamma).toFixed(2)}</text>
          <text x="458" y={min(122, vminY + 4)} textAnchor="middle" fill={MINT} fontSize="11.5">Vmin = {(1 - gamma).toFixed(2)}</text>
          <text x="218" y="24" textAnchor="middle" fill={PALE} fontSize="12.5">
            沿线电压驻波包络 |V(z)|　·　VSWR = Vmax / Vmin = {result.toFixed(2)}
          </text>
        </>
      );
    }

    // §3.5 Effective capture aperture Ae = G*lambda^2/(4*pi)
    case 'effective-aperture': {
      const capR = max(16, min(72, 72 / Math.sqrt(x)));
      return (
        <>
          {/* Incoming plane wave flux streamlines */}
          {[46, 78, 112, 146, 178].map((y) => {
            const caught = abs(y - 112) <= capR;
            return (
              <g key={y}>
                <line x1="36" y1={y} x2={caught ? 290 : 458} y2={y} stroke={caught ? MINT : GRID} strokeWidth={caught ? 2 : 1.3} strokeDasharray={caught ? '' : '4 4'} />
                {caught && <path d={`M156 ${y} L146 ${y - 4} L146 ${y + 4} Z`} fill={MINT} />}
              </g>
            );
          })}
          {/* Effective capture aperture disk (oblique ellipse) */}
          <ellipse cx="290" cy="112" rx={capR * 0.42} ry={capR} fill="rgba(128,234,217,0.16)" stroke={MINT} strokeWidth="2.4" />
          {/* Physical thin copper dipole inside capture disk */}
          <line x1="290" y1="78" x2="290" y2="105" stroke={COPPER_DEEP} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="290" y1="119" x2="290" y2="146" stroke={COPPER_DEEP} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="290" y1="78" x2="290" y2="105" stroke={COPPER_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="290" y1="119" x2="290" y2="146" stroke={COPPER_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="290" cy="112" r="5" fill="#08252c" stroke={COPPER} strokeWidth="1.8" />
          <text x="108" y="28" textAnchor="middle" fill={MINT} fontSize="12">入射平面波能流密度 S</text>
          <text x="398" y="78" textAnchor="middle" fill={COPPER} fontSize="12.5">频率 f = {x.toFixed(1)} GHz</text>
          <text x="398" y="106" textAnchor="middle" fill={MINT} fontSize="12.5">Ae = {result.toFixed(1)} cm²</text>
          <text x="398" y="136" textAnchor="middle" fill={MIST} fontSize="11">同增益 10 dBi 下</text>
          <text x="398" y="156" textAnchor="middle" fill={MIST} fontSize="11">高频波长短 → 截获面按 1/f² 缩小</text>
        </>
      );
    }

    // §3.6 Free-space spherical spreading 1/R^2
    case 'spherical-spreading': {
      const r2X = 216 + t * 204;
      const coneH1 = 22;
      const coneH2 = 22 + t * 56;
      return (
        <>
          {/* Tx antenna at left */}
          <circle cx="62" cy="112" r="8" fill={COPPER} />
          <text x="62" y="140" textAnchor="middle" fill={COPPER} fontSize="12">发射源 Tx</text>
          {/* Expanding solid-angle cone */}
          <polygon points={`62,112 ${r2X},${112 - coneH2} ${r2X},${112 + coneH2}`} fill="rgba(128,234,217,0.09)" stroke={MINT} strokeWidth="1.5" />
          {/* Reference sphere R0 = 100 m */}
          <path d={`M 186 ${112 - coneH1} Q 198 112 186 ${112 + coneH1}`} fill="none" stroke={PALE} strokeWidth="2.4" />
          <text x="186" y="154" textAnchor="middle" fill={PALE} fontSize="11.5">R0 = 100 m (0 dB)</text>
          {/* Target sphere R */}
          <path d={`M ${r2X} ${112 - coneH2} Q ${r2X + 16} 112 ${r2X} ${112 + coneH2}`} fill="none" stroke={COPPER} strokeWidth="2.8" />
          {/* Fixed-size Rx aperture box showing shrinking share */}
          <rect x={r2X - 4} y="100" width="8" height="24" fill={MINT} />
          <text x={r2X} y="198" textAnchor="middle" fill={COPPER} fontSize="12">R = {x} m</text>
          <text x="250" y="26" textAnchor="middle" fill={PALE} fontSize="12.5">
            球面面积 ∝ R² · 固定接收口径截获功率 ΔP = {result.toFixed(1)} dB
          </text>
        </>
      );
    }

    // §3.7 Link margin M dB -> Range multiplier R/R0 = 10^(M/20)
    case 'link-margin-range': {
      const span = 74 + t * 240;
      const gaugeH = 14 + t * 116;
      return (
        <>
          {/* Left vertical dB margin gauge */}
          <rect x="46" y="46" width="26" height="130" rx="4" fill="#103338" stroke={GRID} strokeWidth="1.5" />
          <rect x="46" y={176 - gaugeH} width="26" height={gaugeH} rx="4" fill={COPPER} />
          <text x="59" y="34" textAnchor="middle" fill={COPPER} fontSize="11.5">+{x} dB</text>
          <text x="59" y="198" textAnchor="middle" fill={MIST} fontSize="11">链路余量</text>
          {/* Tx tower */}
          <line x1="126" y1="168" x2="126" y2="96" stroke={PALE} strokeWidth="3" />
          <circle cx="126" cy="92" r="5.5" fill={COPPER} />
          <text x="126" y="192" textAnchor="middle" fill={PALE} fontSize="11.5">发射端</text>
          {/* Baseline R0 marker */}
          <line x1="126" y1="124" x2="200" y2="124" stroke={GRID} strokeWidth="2" />
          <line x1="200" y1="116" x2="200" y2="132" stroke={MIST} strokeWidth="1.8" />
          <text x="200" y="148" textAnchor="middle" fill={MIST} fontSize="11">基准 R0</text>
          {/* Extended range line to Rx */}
          <line x1="126" y1="92" x2={126 + span} y2="92" stroke={MINT} strokeWidth="2.6" strokeDasharray="6 4" />
          <circle cx={126 + span} cy="92" r="6" fill={MINT} />
          <line x1={126 + span} y1="168" x2={126 + span} y2="98" stroke={MINT} strokeWidth="2.5" />
          <text x={126 + span} y="192" textAnchor="middle" fill={MINT} fontSize="12">R = {result.toFixed(2)} R0</text>
          <text x="300" y="42" textAnchor="middle" fill={PALE} fontSize="12">每多 6 dB 余量，自由空间覆盖距离翻倍</text>
        </>
      );
    }

    // §4.1 Half-wave dipole standing-wave current & pattern (step 01/02/03)
    case 'dipole-standing-wave': {
      const ang = (x * PI) / 180;
      const px = 342 + 64 * sin(ang) * abs(sin(ang));
      const py = 112 - 64 * cos(ang) * abs(sin(ang));
      const cPts: [number, number][] = Array.from({ length: 41 }, (_, i) => {
        const s = i / 40;
        return [132 + 52 * sin(PI * s), 34 + s * 156];
      });
      return (
        <>
          <line x1="132" y1="34" x2="132" y2="104" stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1="132" y1="34" x2="132" y2="104" stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <line x1="132" y1="120" x2="132" y2="190" stroke={COPPER_DEEP} strokeWidth="6.5" strokeLinecap="round" />
          <line x1="132" y1="120" x2="132" y2="190" stroke={COPPER_LIGHT} strokeWidth="2" strokeLinecap="round" />
          <circle cx="132" cy="112" r="6" fill="#08252c" stroke={COPPER} strokeWidth="1.8" />
          <polyline points={poly(cPts)} fill="rgba(128,234,217,0.14)" stroke={MINT} strokeWidth="2.2" />
          <text x="150" y="208" textAnchor="middle" fill={MINT} fontSize="11.5">沿臂正弦电流 I(z)</text>
          <circle cx="342" cy="112" r="68" fill="none" stroke={GRID} strokeDasharray="3 4" />
          <ellipse cx="378" cy="112" rx="35" ry="50" fill="rgba(255,191,120,0.14)" stroke={COPPER} strokeWidth="2" />
          <ellipse cx="306" cy="112" rx="35" ry="50" fill="rgba(255,191,120,0.14)" stroke={COPPER} strokeWidth="2" />
          <line x1="342" y1="112" x2={px} y2={py} stroke={MINT} strokeWidth="2" />
          <circle cx={px} cy={py} r="5" fill={MINT} />
          <text x="342" y="208" textAnchor="middle" fill={COPPER} fontSize="11.5">E 面方向图 (θ = {x}°)</text>
        </>
      );
    }

    // §4.2 Horizontal dipole above PEC ground + inverted mirror image
    case 'ground-image-dipole': {
      const alpha = (x * PI) / 180;
      const gY = 122, hPx = 46;
      const rLen = 190;
      const dx = rLen * cos(alpha), dy = rLen * sin(alpha);
      return (
        <>
          {/* PEC ground plane */}
          <line x1="34" y1={gY} x2="466" y2={gY} stroke={MINT} strokeWidth="2.8" />
          <rect x="34" y={gY} width="432" height="62" fill="rgba(16, 52, 56, 0.45)" />
          <text x="454" y={gY + 18} textAnchor="end" fill={MINT} fontSize="11.5">理想导电地面 (PEC)</text>
          {/* Real horizontal dipole above ground (+I) */}
          <circle cx="144" cy={gY - hPx} r="7.5" fill={COPPER} />
          <text x="128" y={gY - hPx + 4} textAnchor="end" fill={COPPER} fontSize="12">实源 +I (h=λ/2)</text>
          {/* Mirror image below ground (-I) */}
          <circle cx="144" cy={gY + hPx} r="7.5" fill="none" stroke={COPPER} strokeWidth="2.2" strokeDasharray="3 2" />
          <text x="128" y={gY + hPx + 4} textAnchor="end" fill={MIST} fontSize="12">反向镜像 −I</text>
          {/* Parallel far-field rays at elevation alpha */}
          <line x1="144" y1={gY - hPx} x2={144 + dx} y2={max(20, gY - hPx - dy)} stroke={COPPER} strokeWidth="2.2" />
          <line x1="144" y1={gY + hPx} x2={144 + dx} y2={max(28, gY + hPx - dy)} stroke={MINT} strokeWidth="1.8" strokeDasharray="5 4" />
          <text x="372" y="42" textAnchor="middle" fill={PALE} fontSize="12">仰角 α = {x}°</text>
          <text x="372" y="66" textAnchor="middle" fill={COPPER} fontSize="12">路差 2h·sinα → 阵因子 {result.toFixed(2)}</text>
        </>
      );
    }

    // §4.3 Folded dipole Rf = 4 Rd
    case 'folded-dipole': {
      return (
        <>
          {/* Closed twin-wire folded dipole copper loop */}
          <rect x="76" y="64" width="348" height="44" rx="22" fill="none" stroke={COPPER_DEEP} strokeWidth="7.5" />
          <rect x="76" y="64" width="348" height="44" rx="22" fill="none" stroke={COPPER_LIGHT} strokeWidth="2.2" />
          {/* Central feed gap on bottom arm */}
          <rect x="238" y="102" width="24" height="12" fill="#0d2b30" />
          <circle cx="240" cy="108" r="4" fill={MINT} />
          <circle cx="260" cy="108" r="4" fill={MINT} />
          <line x1="240" y1="112" x2="240" y2="146" stroke={MINT} strokeWidth="2" />
          <line x1="260" y1="112" x2="260" y2="146" stroke={MINT} strokeWidth="2" />
          {/* Co-directional current arrows I/2 on top and bottom wires */}
          <line x1="196" y1="50" x2="304" y2="50" stroke={MINT} strokeWidth="2.4" />
          <path d="M312 50 L300 44 L300 56 Z" fill={MINT} />
          <text x="250" y="38" textAnchor="middle" fill={MINT} fontSize="12">上臂同相电流 I/2</text>
          <text x="150" y="132" textAnchor="middle" fill={MINT} fontSize="11.5">下臂馈入电流 I/2</text>
          <text x="250" y="170" textAnchor="middle" fill={COPPER} fontSize="13">
            普通振子 Rd = {x} Ω　→　折合振子 Rf ≈ 4Rd = {result.toFixed(0)} Ω
          </text>
          <text x="250" y="196" textAnchor="middle" fill={MIST} fontSize="11.5">辐射总电流 I 不变，馈点电流减半 → 等效输入电阻升为 4 倍</text>
        </>
      );
    }

    // §4.4 Driven + parasitic Yagi element at lambda/4 spacing
    case 'yagi-parasitic': {
      const fwdScale = max(0.15, result / 4);
      const bwdScale = max(0.15, (2 + 2 * cos(((x - 90) * PI) / 180)) / 4);
      return (
        <>
          {/* Driven dipole */}
          <line x1="172" y1="48" x2="172" y2="174" stroke={COPPER_DEEP} strokeWidth="7" strokeLinecap="round" />
          <line x1="172" y1="48" x2="172" y2="174" stroke={COPPER_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="172" cy="111" r="6" fill="#08252c" stroke={COPPER} strokeWidth="2" />
          <text x="172" y="196" textAnchor="middle" fill={COPPER} fontSize="12">有源振子 (0°)</text>
          {/* Parasitic element at d = lambda/4 */}
          <line x1="280" y1="54" x2="280" y2="168" stroke={MINT} strokeWidth="5.5" strokeLinecap="round" />
          <text x="280" y="196" textAnchor="middle" fill={MINT} fontSize="12">寄生振子 ({x}°)</text>
          {/* Spacing dimension */}
          <line x1="176" y1="111" x2="274" y2="111" stroke={PALE} strokeWidth="1.4" strokeDasharray="4 3" />
          <text x="226" y="102" textAnchor="middle" fill={PALE} fontSize="11.5">d = λ/4</text>
          {/* Forward beam lobe */}
          <ellipse cx={280 + 68 * fwdScale} cy="111" rx={68 * fwdScale} ry={34 * fwdScale} fill="rgba(128,234,217,0.22)" stroke={MINT} strokeWidth="2.2" />
          <text x="412" y="54" textAnchor="middle" fill={MINT} fontSize="12">前向强度 {result.toFixed(2)} U1</text>
          {/* Backward beam lobe */}
          <ellipse cx={172 - 54 * bwdScale} cy="111" rx={54 * bwdScale} ry={28 * bwdScale} fill="rgba(255,191,120,0.14)" stroke={COPPER} strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="82" y="54" textAnchor="middle" fill={MIST} fontSize="11.5">后向辐射</text>
        </>
      );
    }

    // §4.5 Helical antenna unrolled right triangle
    case 'helix-unroll': {
      const pitchPx = 12 + t * 88;
      // Draw 3-turn helix on left
      const hPts: [number, number][] = Array.from({ length: 91 }, (_, i) => {
        const u = i / 90;
        const hx = 56 + u * 124;
        const hy = 112 - 36 * sin(u * 6 * PI);
        return [hx, hy];
      });
      return (
        <>
          {/* Left: 3D copper helix */}
          <rect x="44" y="64" width="12" height="96" rx="2" fill={MIST} />
          <polyline points={poly(hPts)} fill="none" stroke={COPPER} strokeWidth="3.2" />
          <text x="116" y="186" textAnchor="middle" fill={PALE} fontSize="12">圆柱螺旋天线</text>
          {/* Right: Unrolled single-turn right triangle */}
          <polygon
            points={`248,166 436,166 436,${166 - pitchPx}`}
            fill="rgba(128,234,217,0.12)"
            stroke={MINT}
            strokeWidth="2.2"
          />
          <line x1="248" y1="166" x2="436" y2={166 - pitchPx} stroke={COPPER} strokeWidth="3.2" />
          <text x="342" y="186" textAnchor="middle" fill={MINT} fontSize="12">圆周长 C = 10 cm</text>
          <text x="454" y={166 - pitchPx / 2} textAnchor="middle" fill={PALE} fontSize="11.5">S={x}</text>
          <text x="330" y={154 - pitchPx / 2} textAnchor="middle" fill={COPPER} fontSize="12.5">
            每圈线长 l = {result.toFixed(2)} cm
          </text>
        </>
      );
    }

    // §4.6 Log-periodic dipole array (LPDA) 12 elements
    case 'log-periodic-array': {
      const activeN = Math.round(x);
      return (
        <>
          {/* Central twin feeder boom */}
          <line x1="48" y1="108" x2="452" y2="108" stroke={MIST} strokeWidth="2.2" />
          <line x1="48" y1="116" x2="452" y2="116" stroke={MIST} strokeWidth="2.2" />
          {Array.from({ length: 12 }, (_, i) => {
            const n = i + 1;
            const ex = 70 + i * 33;
            const halfH = 82 * Math.pow(0.85, i);
            const isActive = n === activeN;
            return (
              <g key={n}>
                <line
                  x1={ex}
                  y1={112 - halfH}
                  x2={ex}
                  y2={112 + halfH}
                  stroke={isActive ? COPPER : MINT}
                  strokeWidth={isActive ? 5.5 : 2.8}
                  strokeLinecap="round"
                  opacity={isActive ? 1 : 0.65}
                />
                {isActive && <circle cx={ex} cy="112" r="5" fill={COPPER_LIGHT} />}
              </g>
            );
          })}
          <text x="250" y="24" textAnchor="middle" fill={COPPER} fontSize="12.5">
            当前振子 n = {activeN}　·　全长 Ln = {result.toFixed(1)} cm（比例因子 τ = 0.85）
          </text>
          <text x="86" y="208" textAnchor="middle" fill={MIST} fontSize="11">低频长振子</text>
          <text x="416" y="208" textAnchor="middle" fill={MIST} fontSize="11">高频短振子</text>
        </>
      );
    }

    // §4.7 Electrically small antenna Chu bounding sphere
    case 'chu-sphere': {
      const sphereR = 24 + t * 56;
      const dipoleH = sphereR * 0.78;
      return (
        <>
          {/* Chu bounding sphere */}
          <circle cx="176" cy="112" r={sphereR} fill="rgba(255,191,120,0.10)" stroke={COPPER} strokeWidth="2.2" strokeDasharray="5 4" />
          {/* Stored reactive energy field loops inside sphere */}
          <ellipse cx={176 - sphereR * 0.36} cy="112" rx={sphereR * 0.34} ry={sphereR * 0.54} fill="none" stroke={MINT} strokeWidth="1.4" opacity="0.7" />
          <ellipse cx={176 + sphereR * 0.36} cy="112" rx={sphereR * 0.34} ry={sphereR * 0.54} fill="none" stroke={MINT} strokeWidth="1.4" opacity="0.7" />
          {/* Miniature dipole inside */}
          <line x1="176" y1={112 - dipoleH} x2="176" y2={112 + dipoleH} stroke={COPPER_LIGHT} strokeWidth="4.5" strokeLinecap="round" />
          <text x="176" y="202" textAnchor="middle" fill={COPPER} fontSize="12">包围球电尺寸 ka = {x.toFixed(2)}</text>
          {/* Right Q-factor & bandwidth gauge */}
          <text x="382" y="64" textAnchor="middle" fill={PALE} fontSize="12.5">Chu 品质因数下界 Qmin</text>
          <text x="382" y="102" textAnchor="middle" fill={COPPER} fontSize="22">{result.toFixed(1)}</text>
          <text x="382" y="136" textAnchor="middle" fill={MINT} fontSize="11.5">相对带宽上界 ∝ 1/Q</text>
          <text x="382" y="160" textAnchor="middle" fill={MIST} fontSize="11">ka 缩小一半 → 反立方项暴涨 8 倍</text>
        </>
      );
    }

    default:
      return null;
  }
}
