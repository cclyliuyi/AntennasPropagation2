import { memo } from 'react';
import type { AntennaSchematicKind } from '../data/workshopVisuals.ts';

interface WorkshopAntennaSchematicProps {
  kind: AntennaSchematicKind;
  caption?: string;
}

/**
 * Clean, editorial technical line drawings showing the concrete physical geometry
 * and wave-propagation structure of each workshop antenna/scenario.
 * Uses semantic CSS tokens so it adapts seamlessly between light paper and dark mode.
 */
export const WorkshopAntennaSchematic = memo(function WorkshopAntennaSchematic({
  kind,
  caption,
}: WorkshopAntennaSchematicProps) {
  return (
    <svg
      viewBox="0 0 320 176"
      className="ws-schematic-svg"
      role="img"
      aria-label={caption ?? '天线结构与部署场景工程简图'}
    >
      <defs>
        <marker
          id={`ws-arr-${kind}`}
          viewBox="0 0 8 8"
          refX="6"
          refY="4"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 1 1 L 7 4 L 1 7 z" fill="var(--c-beam)" />
        </marker>
        <marker
          id={`ws-dim-${kind}`}
          viewBox="0 0 8 8"
          refX="6"
          refY="4"
          markerWidth="4.5"
          markerHeight="4.5"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 7 4 L 1 6.5 z" fill="var(--c-geom)" />
        </marker>
      </defs>

      {/* Subtle architectural drafting grid */}
      <g stroke="var(--c-rule)" strokeWidth="0.6" opacity="0.55">
        <line x1="0" y1="44" x2="320" y2="44" strokeDasharray="2 4" />
        <line x1="0" y1="88" x2="320" y2="88" strokeDasharray="2 4" />
        <line x1="0" y1="132" x2="320" y2="132" strokeDasharray="2 4" />
        <line x1="80" y1="0" x2="80" y2="176" strokeDasharray="2 4" />
        <line x1="160" y1="0" x2="160" y2="176" strokeDasharray="2 4" />
        <line x1="240" y1="0" x2="240" y2="176" strokeDasharray="2 4" />
      </g>

      {renderSchematicBody(kind)}
    </svg>
  );
});

function renderSchematicBody(kind: AntennaSchematicKind) {
  const arr = `url(#ws-arr-${kind})`;
  const dim = `url(#ws-dim-${kind})`;

  switch (kind) {
    case 'vlf_tower':
      return (
        <g>
          {/* Shore & Sea */}
          <path d="M 0 120 L 148 120 L 166 132 L 320 132 L 320 176 L 0 176 Z" fill="var(--c-sunk)" />
          <path d="M 160 128 L 320 128 L 320 176 L 160 176 Z" fill="var(--c-efield)" opacity="0.12" />
          <line x1="0" y1="120" x2="148" y2="120" stroke="var(--c-ink2)" strokeWidth="1.4" />
          <line x1="160" y1="128" x2="320" y2="128" stroke="var(--c-efield)" strokeWidth="1.4" />
          {/* Two lattice VLF towers + catenary top-loading */}
          <path d="M 52 120 L 60 32 L 68 120 M 54 94 L 66 94 M 56 66 L 64 66" fill="none" stroke="var(--c-ink)" strokeWidth="1.6" />
          <path d="M 116 120 L 124 38 L 132 120 M 118 94 L 130 94 M 120 68 L 128 68" fill="none" stroke="var(--c-ink)" strokeWidth="1.6" />
          <path d="M 24 62 Q 60 32 124 38 Q 146 58 156 80" fill="none" stroke="var(--c-current)" strokeWidth="1.6" />
          <line x1="92" y1="36" x2="92" y2="120" stroke="var(--c-current)" strokeWidth="1.4" strokeDasharray="3 2" />
          {/* VLF wave penetrating seawater to submarine */}
          <path d="M 132 76 Q 210 56 266 116" fill="none" stroke="var(--c-beam)" strokeWidth="1.6" markerEnd={arr} />
          <path d="M 250 148 Q 272 142 292 148 Q 272 154 250 148 Z" fill="var(--c-ink2)" />
          <rect x="268" y="139" width="6" height="6" fill="var(--c-ink2)" />
          <line x1="274" y1="128" x2="274" y2="145" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="2 2" />
          <text x="16" y="22" className="ws-svg-lbl">VLF 顶负载铁塔阵 (h ≈ 200 m)</text>
          <text x="218" y="166" className="ws-svg-lbl">海水层 15–20 m (δ)</text>
        </g>
      );

    case 'smartwatch_bezel':
      return (
        <g>
          {/* Watch chassis cross-section */}
          <circle cx="110" cy="92" r="56" fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth="2.4" />
          <circle cx="110" cy="92" r="46" fill="none" stroke="var(--c-current)" strokeWidth="2.4" strokeDasharray="36 8 36 8" />
          {/* GNSS Ceramic Patch inside */}
          <rect x="94" y="62" width="32" height="32" rx="3" fill="var(--c-geom)" opacity="0.22" stroke="var(--c-geom)" strokeWidth="1.5" />
          <circle cx="110" cy="78" r="2.5" fill="var(--c-geom)" />
          {/* BLE FPC trace */}
          <path d="M 78 108 L 96 108 L 96 116 L 124 116 L 124 108 L 142 108" fill="none" stroke="var(--c-beam)" strokeWidth="2" />
          {/* Callout lines */}
          <line x1="158" y1="62" x2="196" y2="46" stroke="var(--c-current)" strokeWidth="1.1" />
          <text x="200" y="50" className="ws-svg-lbl">金属表圈槽缝 (700 MHz)</text>
          <line x1="126" y1="78" x2="196" y2="88" stroke="var(--c-geom)" strokeWidth="1.1" />
          <text x="200" y="92" className="ws-svg-lbl">GNSS 陶瓷贴片 (1.57 GHz)</text>
          <line x1="142" y1="112" x2="196" y2="128" stroke="var(--c-beam)" strokeWidth="1.1" />
          <text x="200" y="132" className="ws-svg-lbl">蓝牙 FPC 走线 (2.4 GHz)</text>
          {/* Diameter dimension */}
          <line x1="54" y1="160" x2="166" y2="160" stroke="var(--c-geom)" strokeWidth="1.2" markerStart={dim} markerEnd={dim} />
          <text x="86" y="172" className="ws-svg-dim">Ø = 40 mm</text>
        </g>
      );

    case 'radar_77g_patch':
      return (
        <g>
          {/* 4-column series-fed patch array on left */}
          <rect x="26" y="34" width="96" height="106" rx="4" fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          {[44, 64, 84, 104].map((x) => (
            <g key={x}>
              <line x1={x} y1="44" x2={x} y2="132" stroke="var(--c-current)" strokeWidth="1.2" />
              {[48, 66, 84, 102, 120].map((y) => (
                <rect key={y} x={x - 5} y={y - 4} width="10" height="8" rx="1" fill="var(--c-geom)" opacity="0.75" />
              ))}
            </g>
          ))}
          {/* Narrow 77 GHz beam vs wide 24 GHz beam */}
          <path d="M 122 87 L 298 40 L 298 134 Z" fill="var(--c-ink3)" opacity="0.1" />
          <path d="M 122 87 L 298 70 L 298 104 Z" fill="var(--c-beam)" opacity="0.22" stroke="var(--c-beam)" strokeWidth="1.4" />
          <circle cx="276" cy="79" r="5" fill="var(--c-ink)" />
          <circle cx="276" cy="96" r="5" fill="var(--c-ink)" />
          <text x="30" y="156" className="ws-svg-dim">50×50 mm (12.8λ @ 77G)</text>
          <text x="176" y="32" className="ws-svg-lbl">24 GHz 宽波束 (模糊)</text>
          <text x="176" y="152" className="ws-svg-lbl" fill="var(--c-beam)">77 GHz 窄波束可分辨 10 cm</text>
        </g>
      );

    case 'nearfield_loop':
      return (
        <g>
          {/* PCB trace / coil source */}
          <rect x="34" y="120" width="136" height="14" rx="2" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          <rect x="64" y="106" width="38" height="14" rx="2" fill="var(--c-geom)" opacity="0.35" stroke="var(--c-geom)" strokeWidth="1.4" />
          {/* Closed H-field near-field flux loops */}
          <ellipse cx="83" cy="96" rx="26" ry="20" fill="none" stroke="var(--c-hfield)" strokeWidth="1.4" strokeDasharray="3 2" />
          <ellipse cx="83" cy="86" rx="44" ry="34" fill="none" stroke="var(--c-hfield)" strokeWidth="1.2" opacity="0.7" />
          {/* Shielded H-field probe hovering above */}
          <line x1="118" y1="24" x2="94" y2="68" stroke="var(--c-ink)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="88" cy="77" r="9" fill="none" stroke="var(--c-current)" strokeWidth="2" />
          {/* Zone divider */}
          <line x1="196" y1="24" x2="196" y2="152" stroke="var(--c-rule2)" strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="42" y="154" className="ws-svg-lbl">感应近场 kr ≪ 1 (H ∝ 1/r³)</text>
          <text x="208" y="64" className="ws-svg-lbl">远场辐射区</text>
          <text x="208" y="82" className="ws-svg-dim">E/H = 377 Ω</text>
          <text x="208" y="102" className="ws-svg-dim">1/r 平面波</text>
        </g>
      );

    case 'anechoic_range':
    case 'anechoic_nf':
      return (
        <g>
          {/* Absorber chamber walls */}
          <rect x="20" y="24" width="280" height="122" rx="4" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          {/* Sawtooth absorbers top/bottom */}
          <path d="M 24 24 L 34 34 L 44 24 L 54 34 L 64 24 L 74 34 L 84 24 L 94 34 L 104 24 L 114 34 L 124 24 L 134 34 L 144 24 L 154 34 L 164 24 L 174 34 L 184 24 L 194 34 L 204 24 L 214 34 L 224 24 L 234 34 L 244 24 L 254 34 L 264 24 L 274 34 L 284 24 L 294 34" fill="none" stroke="var(--c-ink3)" strokeWidth="1" />
          {/* AUT dish on left */}
          <path d="M 64 56 Q 48 85 64 114" fill="none" stroke="var(--c-ink)" strokeWidth="2.6" />
          <line x1="60" y1="85" x2="76" y2="85" stroke="var(--c-ink)" strokeWidth="1.6" />
          {kind === 'anechoic_nf' ? (
            <>
              {/* Planar near-field scan plane */}
              <line x1="122" y1="46" x2="122" y2="124" stroke="var(--c-beam)" strokeWidth="2" strokeDasharray="3 3" />
              <rect x="117" y="79" width="10" height="12" fill="var(--c-current)" />
              <path d="M 140 85 L 226 85" stroke="var(--c-beam)" strokeWidth="1.6" markerEnd={arr} />
              <rect x="234" y="64" width="54" height="42" rx="4" fill="var(--c-panel)" stroke="var(--c-beam)" strokeWidth="1.3" />
              <text x="242" y="83" className="ws-svg-lbl">2D FFT</text>
              <text x="241" y="97" className="ws-svg-dim">远场方向图</text>
              <text x="36" y="162" className="ws-svg-dim">扫描距 d = 3–5λ · 步进 ≤ λ/2 → 免 115 m 室外靶场</text>
            </>
          ) : (
            <>
              {/* Far-field horn on right */}
              <path d="M 264 85 L 244 74 L 244 96 Z" fill="var(--c-geom)" opacity="0.35" stroke="var(--c-ink)" strokeWidth="1.5" />
              <path d="M 88 64 Q 98 85 88 106 M 136 58 Q 146 85 136 112 M 192 54 Q 200 85 192 116" fill="none" stroke="var(--c-beam)" strokeWidth="1.3" opacity="0.8" />
              <line x1="68" y1="136" x2="244" y2="136" stroke="var(--c-geom)" strokeWidth="1.2" markerStart={dim} markerEnd={dim} />
              <text x="116" y="162" className="ws-svg-dim">R ≥ 2D²/λ（边缘相移 ≤ 22.5°）</text>
            </>
          )}
        </g>
      );

    case 'uav_cloverleaf':
      return (
        <g>
          {/* UAV silhouette */}
          <line x1="48" y1="54" x2="108" y2="54" stroke="var(--c-ink)" strokeWidth="2.4" />
          <line x1="42" y1="48" x2="62" y2="48" stroke="var(--c-ink2)" strokeWidth="1.6" />
          <line x1="94" y1="48" x2="114" y2="48" stroke="var(--c-ink2)" strokeWidth="1.6" />
          <rect x="68" y="48" width="20" height="12" rx="3" fill="var(--c-ink)" />
          {/* Cloverleaf CP antenna */}
          <line x1="78" y1="48" x2="78" y2="30" stroke="var(--c-current)" strokeWidth="1.6" />
          <ellipse cx="78" cy="26" rx="10" ry="5" fill="none" stroke="var(--c-current)" strokeWidth="1.4" />
          <ellipse cx="78" cy="26" rx="5" ry="9" fill="none" stroke="var(--c-current)" strokeWidth="1.4" />
          {/* Helical CP wave link */}
          <path d="M 96 64 Q 168 88 242 118" fill="none" stroke="var(--c-beam)" strokeWidth="1.6" strokeDasharray="4 3" markerEnd={arr} />
          {/* Ground patch receiver */}
          <rect x="252" y="102" width="16" height="28" rx="2" fill="var(--c-geom)" opacity="0.35" stroke="var(--c-ink)" strokeWidth="1.6" />
          <path d="M 260 130 L 246 156 M 260 130 L 274 156" stroke="var(--c-ink2)" strokeWidth="1.5" />
          <text x="26" y="156" className="ws-svg-lbl">机载圆极化三叶草（抗滚转）</text>
          <text x="196" y="88" className="ws-svg-dim">FSPL + L_pol</text>
        </g>
      );

    case 'iot_monopole':
      return (
        <g>
          {/* Left λ/4 GP monopole */}
          <line x1="76" y1="46" x2="76" y2="112" stroke="var(--c-current)" strokeWidth="2.4" />
          <circle cx="76" cy="112" r="3" fill="var(--c-ink)" />
          <path d="M 76 112 L 42 134 M 76 112 L 110 134 M 76 112 L 58 136 M 76 112 L 94 136" stroke="var(--c-ink2)" strokeWidth="1.5" />
          <line x1="52" y1="46" x2="52" y2="112" stroke="var(--c-geom)" strokeWidth="1.1" markerStart={dim} markerEnd={dim} />
          <text x="24" y="84" className="ws-svg-dim">λ/4</text>
          {/* Link wave to tower */}
          <path d="M 98 78 Q 168 52 246 68" fill="none" stroke="var(--c-beam)" strokeWidth="1.5" strokeDasharray="4 3" markerEnd={arr} />
          <path d="M 256 144 L 266 56 L 276 144 M 266 36 L 266 56" fill="none" stroke="var(--c-ink)" strokeWidth="1.8" />
          <text x="36" y="160" className="ws-svg-lbl">433/868 MHz 终端单极</text>
          <text x="218" y="160" className="ws-svg-lbl">广域网关基站</text>
        </g>
      );

    case 'radar_aesa':
    case 'phased_aesa':
      return (
        <g>
          {/* Tilted 2D phased array face */}
          <path d="M 46 36 L 74 44 L 74 136 L 46 128 Z" fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth="1.8" />
          {[50, 66, 82, 98, 114].map((y) => (
            <g key={y}>
              <circle cx="56" cy={y} r="2.6" fill="var(--c-current)" />
              <circle cx="65" cy={y + 3} r="2.6" fill="var(--c-current)" />
            </g>
          ))}
          {/* Steered beam */}
          <path d="M 74 88 L 280 34 L 262 72 Z" fill="var(--c-beam)" opacity="0.22" stroke="var(--c-beam)" strokeWidth="1.6" />
          <line x1="74" y1="88" x2="276" y2="88" stroke="var(--c-ink3)" strokeWidth="1" strokeDasharray="3 3" />
          <path d="M 134 88 A 60 60 0 0 0 130 72" fill="none" stroke="var(--c-phase)" strokeWidth="1.6" />
          <text x="142" y="80" className="ws-svg-dim" fill="var(--c-phase)">θ₀ 电扫角</text>
          <text x="30" y="156" className="ws-svg-dim">间距 d ≤ λ/(1+|sinθ₀|) · 逐元移相 β = −kd sinθ₀</text>
        </g>
      );

    case 'yagi_folded':
      return (
        <g>
          {/* Horizontal boom */}
          <line x1="42" y1="84" x2="276" y2="84" stroke="var(--c-ink2)" strokeWidth="2.4" />
          {/* Reflector */}
          <line x1="62" y1="30" x2="62" y2="138" stroke="var(--c-ink)" strokeWidth="2.4" />
          {/* Folded Driven Dipole */}
          <rect x="98" y="38" width="10" height="92" rx="5" fill="none" stroke="var(--c-current)" strokeWidth="2.2" />
          <circle cx="108" cy="84" r="3" fill="var(--c-current)" />
          {/* Directors */}
          {[144, 182, 220, 256].map((x, idx) => (
            <line key={x} x1={x} y1={44 + idx * 2} x2={x} y2={124 - idx * 2} stroke="var(--c-ink)" strokeWidth="2" />
          ))}
          {/* Endfire arrow */}
          <line x1="278" y1="84" x2="306" y2="84" stroke="var(--c-beam)" strokeWidth="2" markerEnd={arr} />
          <text x="44" y="156" className="ws-svg-lbl">反射器</text>
          <text x="86" y="156" className="ws-svg-lbl" fill="var(--c-current)">折合有源</text>
          <text x="166" y="156" className="ws-svg-lbl">引向器列 → 端射方向</text>
        </g>
      );

    case 'dipole_ground':
      return (
        <g>
          {/* Ground plane */}
          <rect x="0" y="116" width="320" height="60" fill="var(--c-sunk)" />
          <line x1="0" y1="116" x2="320" y2="116" stroke="var(--c-ink)" strokeWidth="1.6" />
          {/* Real horizontal dipole at height h */}
          <line x1="76" y1="62" x2="116" y2="62" stroke="var(--c-current)" strokeWidth="2.8" />
          <line x1="124" y1="62" x2="164" y2="62" stroke="var(--c-current)" strokeWidth="2.8" />
          <circle cx="120" cy="62" r="3" fill="var(--c-ink)" />
          {/* Image dipole below ground */}
          <line x1="76" y1="158" x2="164" y2="158" stroke="var(--c-ink3)" strokeWidth="1.8" strokeDasharray="4 3" />
          {/* Elevation lobe */}
          <path d="M 120 62 Q 214 26 276 34 Q 230 68 120 62 Z" fill="var(--c-beam)" opacity="0.2" stroke="var(--c-beam)" strokeWidth="1.4" />
          {/* Height dimension */}
          <line x1="56" y1="62" x2="56" y2="116" stroke="var(--c-geom)" strokeWidth="1.2" markerStart={dim} markerEnd={dim} />
          <text x="24" y="92" className="ws-svg-dim">h / λ</text>
          <text x="176" y="106" className="ws-svg-lbl">地面镜像干涉决定辐射仰角</text>
          <text x="86" y="172" className="ws-svg-dim">虚像反相电流 −I</text>
        </g>
      );

    case 'helical_axial':
      return (
        <g>
          {/* Ground reflector plate */}
          <rect x="44" y="42" width="10" height="86" rx="2" fill="var(--c-ink2)" />
          {/* Axial-mode helix coils */}
          <path
            d="M 54 85 C 68 50, 82 50, 88 85 C 94 120, 108 120, 114 85 C 120 50, 134 50, 140 85 C 146 120, 160 120, 166 85 C 172 50, 186 50, 192 85 C 198 120, 212 120, 218 85"
            fill="none"
            stroke="var(--c-current)"
            strokeWidth="2.4"
          />
          {/* Axial CP beam */}
          <line x1="226" y1="85" x2="294" y2="85" stroke="var(--c-beam)" strokeWidth="2" markerEnd={arr} />
          <ellipse cx="262" cy="85" rx="9" ry="18" fill="none" stroke="var(--c-efield)" strokeWidth="1.4" strokeDasharray="3 2" />
          <text x="42" y="154" className="ws-svg-dim">周长 C ≈ 1λ · 螺距 S ≈ 0.25λ → 轴向圆极化端射</text>
        </g>
      );

    case 'offset_dish':
      return (
        <g>
          {/* Ghost parent parabola */}
          <path d="M 94 26 Q 40 94 94 162" fill="none" stroke="var(--c-rule2)" strokeWidth="1.1" strokeDasharray="3 3" />
          {/* Active offset upper section */}
          <path d="M 94 26 Q 64 62 66 96" fill="none" stroke="var(--c-ink)" strokeWidth="3.2" />
          {/* Offset LNB feed outside beam */}
          <rect x="138" y="114" width="16" height="10" rx="2" fill="var(--c-current)" transform="rotate(-24 146 119)" />
          <line x1="72" y1="92" x2="142" y2="120" stroke="var(--c-ink2)" strokeWidth="1.5" />
          {/* Parallel reflected rays (zero blockage!) */}
          <path d="M 142 114 L 84 40 L 292 40" fill="none" stroke="var(--c-beam)" strokeWidth="1.4" markerEnd={arr} />
          <path d="M 142 114 L 70 74 L 292 74" fill="none" stroke="var(--c-beam)" strokeWidth="1.4" markerEnd={arr} />
          <text x="164" y="138" className="ws-svg-lbl">馈源臂移出波束区</text>
          <text x="164" y="156" className="ws-svg-dim">零遮挡 · 低副瓣 · 防积雪</text>
        </g>
      );

    case 'pyramidal_horn':
      return (
        <g>
          {/* WR-90 Waveguide + flared horn */}
          <rect x="34" y="72" width="46" height="26" fill="var(--c-sunk)" stroke="var(--c-ink)" strokeWidth="1.8" />
          <path d="M 80 72 L 184 36 L 184 134 L 80 98 Z" fill="var(--c-geom)" opacity="0.16" stroke="var(--c-ink)" strokeWidth="2" />
          {/* Spherical phase front across aperture */}
          <path d="M 184 38 Q 198 85 184 132" fill="none" stroke="var(--c-phase)" strokeWidth="1.8" strokeDasharray="4 2" />
          <line x1="204" y1="85" x2="294" y2="85" stroke="var(--c-beam)" strokeWidth="2" markerEnd={arr} />
          <line x1="184" y1="36" x2="196" y2="36" stroke="var(--c-geom)" strokeWidth="1.1" />
          <text x="26" y="156" className="ws-svg-dim">WR-90 馈电 · 口面二次相移 Δ ≈ λ/4（最佳角锥喇叭）</text>
        </g>
      );

    case 'deep_space_dish':
      return (
        <g>
          {/* Large Cassegrain dish */}
          <path d="M 104 28 Q 42 86 104 144" fill="none" stroke="var(--c-ink)" strokeWidth="3" />
          {/* Sub-reflector hyperbola */}
          <path d="M 146 72 Q 138 86 146 100" fill="none" stroke="var(--c-current)" strokeWidth="2.4" />
          <line x1="80" y1="86" x2="140" y2="86" stroke="var(--c-ink2)" strokeWidth="1.4" />
          {/* Rays + Ruze roughness wiggle */}
          <path d="M 142 82 L 84 48 L 284 48" fill="none" stroke="var(--c-beam)" strokeWidth="1.4" markerEnd={arr} />
          <path d="M 142 90 L 84 124 L 284 124" fill="none" stroke="var(--c-beam)" strokeWidth="1.4" markerEnd={arr} />
          <path d="M 64 78 L 68 82 L 62 86 L 68 90 L 64 94" fill="none" stroke="var(--c-warn)" strokeWidth="1.4" />
          <text x="166" y="80" className="ws-svg-lbl">卡塞格伦双反射面</text>
          <text x="166" y="98" className="ws-svg-dim">Ruze 损耗 exp[−(4πε/λ)²]</text>
          <text x="166" y="114" className="ws-svg-dim">32 GHz 须 ε ≲ 0.58 mm</text>
        </g>
      );

    case 'pcb_ifa':
      return (
        <g>
          {/* Ground plane + substrate + top patch */}
          <rect x="34" y="118" width="252" height="12" fill="var(--c-ink2)" />
          <rect x="34" y="96" width="252" height="22" fill="var(--c-geom)" opacity="0.2" stroke="var(--c-geom)" strokeWidth="1.2" />
          <rect x="82" y="90" width="156" height="6" fill="var(--c-current)" />
          {/* Fringing E-field arcs at two radiating slots */}
          <path d="M 78 90 Q 62 66 86 118" fill="none" stroke="var(--c-efield)" strokeWidth="1.6" />
          <path d="M 242 90 Q 258 66 234 118" fill="none" stroke="var(--c-efield)" strokeWidth="1.6" />
          <line x1="160" y1="84" x2="160" y2="26" stroke="var(--c-beam)" strokeWidth="1.8" markerEnd={arr} />
          <line x1="82" y1="74" x2="238" y2="74" stroke="var(--c-geom)" strokeWidth="1.2" markerStart={dim} markerEnd={dim} />
          <text x="172" y="48" className="ws-svg-lbl" fill="var(--c-beam)">法向辐射</text>
          <text x="172" y="66" className="ws-svg-dim">L ≈ λg / 2</text>
          <text x="58" y="152" className="ws-svg-lbl">贴片前后双等效辐射缝隙 · 基板厚 h 控带宽</text>
        </g>
      );

    case 'gnss_ceramic_patch':
      return (
        <g>
          {/* Top-down truncated corner square ceramic patch */}
          <rect x="52" y="26" width="116" height="116" rx="6" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          <polygon
            points="72,44 136,44 150,58 150,124 86,124 72,110"
            fill="var(--c-geom)"
            opacity="0.32"
            stroke="var(--c-geom)"
            strokeWidth="2"
          />
          <circle cx="110" cy="96" r="4" fill="var(--c-current)" />
          {/* Orthogonal modes */}
          <line x1="110" y1="84" x2="110" y2="54" stroke="var(--c-efield)" strokeWidth="1.5" markerEnd={arr} />
          <line x1="110" y1="84" x2="140" y2="84" stroke="var(--c-beam)" strokeWidth="1.5" markerEnd={arr} />
          <text x="184" y="62" className="ws-svg-lbl">对角 45° 微切角</text>
          <text x="184" y="82" className="ws-svg-dim">简并模 TM₁₀ / TM₀₁</text>
          <text x="184" y="100" className="ws-svg-dim">相差 90° → RHCP</text>
          <text x="184" y="122" className="ws-svg-dim">εᵣ = 20 缩尺至 25 mm</text>
        </g>
      );

    case 'aip_4x4':
      return (
        <g>
          {/* 4x4 AiP Grid */}
          <rect x="34" y="26" width="116" height="116" rx="6" fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth="1.5" />
          {[46, 72, 98, 124].map((x) =>
            [38, 64, 90, 116].map((y) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="16" height="16" rx="2" fill="var(--c-geom)" opacity="0.65" stroke="var(--c-current)" strokeWidth="1" />
            )),
          )}
          <text x="172" y="56" className="ws-svg-lbl">28 GHz 4×4 / 8×8 AiP</text>
          <text x="172" y="78" className="ws-svg-dim">芯片封装顶层直连阵元</text>
          <text x="172" y="98" className="ws-svg-dim">扫描 ±60° · 防 TM₀ 盲点</text>
          <text x="172" y="118" className="ws-svg-dim">无同轴口 → OTA 标定</text>
        </g>
      );

    case 'mimo_handset':
      return (
        <g>
          {/* Smartphone frame */}
          <rect x="44" y="24" width="84" height="132" rx="14" fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth="2.2" />
          <rect x="54" y="42" width="64" height="96" rx="4" fill="var(--c-sunk)" stroke="var(--c-rule2)" strokeWidth="1" />
          {/* Two top corner MIMO antennas */}
          <path d="M 48 44 L 48 30 Q 48 26 56 26 L 76 26" fill="none" stroke="var(--c-current)" strokeWidth="3.2" />
          <path d="M 124 44 L 124 30 Q 124 26 116 26 L 96 26" fill="none" stroke="var(--c-beam)" strokeWidth="3.2" />
          <line x1="76" y1="18" x2="96" y2="18" stroke="var(--c-geom)" strokeWidth="1.3" markerStart={dim} markerEnd={dim} />
          <text x="148" y="54" className="ws-svg-lbl">手机 2×2 MIMO 边框对</text>
          <text x="148" y="76" className="ws-svg-dim">中心距 ≤ 20 mm (0.23λ)</text>
          <text x="148" y="96" className="ws-svg-dim">须含电池 / 屏幕 / 人手</text>
          <text x="148" y="116" className="ws-svg-dim">三维方向图算真实 ECC</text>
        </g>
      );

    case 'mountain_fresnel':
      return (
        <g>
          {/* Mountain ridge */}
          <path d="M 0 146 L 96 140 L 146 86 L 194 136 L 320 144 L 320 176 L 0 176 Z" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          {/* Two microwave towers */}
          <line x1="34" y1="142" x2="34" y2="48" stroke="var(--c-ink)" strokeWidth="2.2" />
          <line x1="286" y1="142" x2="286" y2="70" stroke="var(--c-ink)" strokeWidth="2.2" />
          {/* LOS & First Fresnel ellipsoid */}
          <line x1="34" y1="48" x2="286" y2="70" stroke="var(--c-beam)" strokeWidth="1.4" />
          <ellipse cx="160" cy="59" rx="126" ry="22" transform="rotate(5 160 59)" fill="var(--c-beam)" opacity="0.12" stroke="var(--c-beam)" strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="108" y="34" className="ws-svg-lbl" fill="var(--c-beam)">第一菲涅耳区 (须留 ≥ 0.6 F₁)</text>
          <text x="18" y="166" className="ws-svg-dim">h₁ (高塔避障)</text>
          <text x="242" y="166" className="ws-svg-dim">h₂ (低塔降本)</text>
        </g>
      );

    case 'suburban_tworay':
      return (
        <g>
          <rect x="0" y="130" width="320" height="46" fill="var(--c-sunk)" />
          <line x1="0" y1="130" x2="320" y2="130" stroke="var(--c-ink)" strokeWidth="1.6" />
          {/* Base station tower + car */}
          <line x1="42" y1="130" x2="42" y2="38" stroke="var(--c-ink)" strokeWidth="2.4" />
          <rect x="256" y="116" width="34" height="12" rx="3" fill="var(--c-ink2)" />
          {/* Direct & ground-reflected rays */}
          <line x1="42" y1="42" x2="268" y2="114" stroke="var(--c-beam)" strokeWidth="1.6" markerEnd={arr} />
          <polyline points="42,42 184,130 268,114" fill="none" stroke="var(--c-hfield)" strokeWidth="1.5" strokeDasharray="4 3" markerEnd={arr} />
          <text x="118" y="54" className="ws-svg-lbl" fill="var(--c-beam)">直射径 d₁</text>
          <text x="108" y="152" className="ws-svg-dim">地面反射 Γ → −1（d &gt; d_b 后呈 1/d⁴ 衰减）</text>
        </g>
      );

    case 'groundwave_coast':
      return (
        <g>
          {/* Curved Earth sea surface */}
          <path d="M 0 116 Q 160 88 320 132 L 320 176 L 0 176 Z" fill="var(--c-efield)" opacity="0.14" stroke="var(--c-efield)" strokeWidth="1.6" />
          {/* Vertical mast */}
          <line x1="42" y1="110" x2="42" y2="38" stroke="var(--c-current)" strokeWidth="2.4" />
          {/* Vertical E-field wavefronts tilting forward along curvature */}
          {[96, 152, 212, 268].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1={100 + idx * 5}
              x2={x + 8}
              y2={58 + idx * 7}
              stroke="var(--c-beam)"
              strokeWidth="1.8"
              markerEnd={arr}
            />
          ))}
          <text x="58" y="34" className="ws-svg-lbl">垂直极化表面波紧贴地球曲率绕射</text>
          <text x="72" y="156" className="ws-svg-dim">海面 σ ≈ 4 S/m 远优于干燥陆地</text>
        </g>
      );

    case 'leo_ku_terminal':
    case 'geo_ka_rain':
    case 'eband_backhaul':
      return (
        <g>
          {/* Rain clouds / atmosphere layer */}
          <path d="M 76 62 Q 112 42 152 54 Q 186 40 218 62 Q 198 84 148 80 Q 100 84 76 62 Z" fill="var(--c-ink2)" opacity="0.22" stroke="var(--c-ink2)" strokeWidth="1.2" />
          {/* Rain streaks */}
          {kind !== 'eband_backhaul' && [108, 128, 148, 168, 188].map((x) => (
            <line key={x} x1={x} y1="80" x2={x - 8} y2="122" stroke="var(--c-beam)" strokeWidth="1" opacity="0.55" strokeDasharray="3 3" />
          ))}
          {/* Ground dish */}
          <path d="M 46 122 Q 64 142 84 128" fill="none" stroke="var(--c-ink)" strokeWidth="2.8" />
          <line x1="65" y1="134" x2="65" y2="152" stroke="var(--c-ink2)" strokeWidth="2" />
          {/* Slant path to satellite or far tower */}
          {kind === 'eband_backhaul' ? (
            <>
              <line x1="74" y1="126" x2="262" y2="126" stroke="var(--c-beam)" strokeWidth="2" markerEnd={arr} />
              <path d="M 278 114 Q 262 126 278 138" fill="none" stroke="var(--c-ink)" strokeWidth="2.6" />
              <text x="76" y="106" className="ws-svg-lbl">80 GHz 窗口避开 60 GHz 氧吸收峰</text>
              <text x="98" y="160" className="ws-svg-dim">3 km 城域回传 · 核心约束为强降雨</text>
            </>
          ) : (
            <>
              <line x1="70" y1="126" x2="254" y2="30" stroke="var(--c-beam)" strokeWidth="1.8" markerEnd={arr} />
              {/* Satellite icon */}
              <rect x="256" y="18" width="16" height="12" fill="var(--c-ink)" />
              <rect x="234" y="21" width="18" height="6" fill="var(--c-beam)" opacity="0.6" />
              <rect x="276" y="21" width="18" height="6" fill="var(--c-beam)" opacity="0.6" />
              <text x="116" y="148" className="ws-svg-lbl">
                {kind === 'geo_ka_rain' ? '雨衰 + 天空亮温双重恶化 C/N₀' : '低仰角斜径 csc(θ) 成倍加厚对流层'}
              </text>
            </>
          )}
        </g>
      );

    case 'skywave_hop':
    case 'nvis_mountain':
      return (
        <g>
          {/* Ionosphere F2 layer band */}
          <rect x="0" y="22" width="320" height="24" fill="var(--c-phase)" opacity="0.14" />
          <line x1="0" y1="46" x2="320" y2="46" stroke="var(--c-phase)" strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="12" y="38" className="ws-svg-dim" fill="var(--c-phase)">F₂ 电离层折射区 (虚高 ~300 km)</text>
          {/* Earth & mountains */}
          <path d="M 0 144 Q 160 126 320 144 L 320 176 L 0 176 Z" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          {kind === 'nvis_mountain' ? (
            <>
              <polygon points="122,135 160,94 198,135" fill="var(--c-ink2)" opacity="0.28" stroke="var(--c-ink2)" strokeWidth="1.2" />
              <path d="M 68 136 Q 112 36 160 36 Q 208 36 252 136" fill="none" stroke="var(--c-beam)" strokeWidth="1.8" markerEnd={arr} />
              <text x="72" y="164" className="ws-svg-lbl">NVIS 高仰角“电磁雨伞”翻越山脉（0–300 km）</text>
            </>
          ) : (
            <>
              <path d="M 36 142 Q 160 28 284 142" fill="none" stroke="var(--c-beam)" strokeWidth="1.8" markerEnd={arr} />
              <text x="64" y="164" className="ws-svg-lbl">2000 km 单跳天波（LUF &lt; f &lt; MUF 窗口）</text>
            </>
          )}
        </g>
      );

    case 'cubesat_link':
    case 'leo_d2d':
      return (
        <g>
          {/* Ionosphere band */}
          <rect x="0" y="54" width="320" height="18" fill="var(--c-phase)" opacity="0.14" />
          <text x="12" y="67" className="ws-svg-dim" fill="var(--c-phase)">电离层（法拉第旋转 + 色散群时延）</text>
          {/* Satellite with large phased array */}
          <rect x="120" y="16" width="80" height="12" rx="2" fill="var(--c-beam)" opacity="0.7" stroke="var(--c-ink)" strokeWidth="1.4" />
          <line x1="160" y1="28" x2="160" y2="128" stroke="var(--c-beam)" strokeWidth="1.8" strokeDasharray="4 3" markerEnd={arr} />
          {/* Earth + handset or ground helix */}
          <path d="M 0 144 Q 160 128 320 144 L 320 176 L 0 176 Z" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          <rect x="154" y="128" width="12" height="20" rx="2" fill="var(--c-ink)" />
          <text x="48" y="166" className="ws-svg-lbl">
            {kind === 'leo_d2d'
              ? '550 km 星载巨阵 50 dBW EIRP ↔ 0 dBi 普通手机'
              : '435 MHz 圆极化抗旋转 · 双频组合消去电离层误差'}
          </text>
        </g>
      );

    case 'urban_28g':
      return (
        <g>
          {/* City buildings */}
          <rect x="20" y="34" width="44" height="114" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          <rect x="248" y="24" width="52" height="124" fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth="1.3" />
          {/* Lamp-post 28 GHz AAU */}
          <line x1="88" y1="148" x2="88" y2="58" stroke="var(--c-ink)" strokeWidth="2" />
          <rect x="83" y="54" width="10" height="16" fill="var(--c-current)" />
          {/* Direct + reflected multipath rays to user */}
          <line x1="93" y1="62" x2="188" y2="132" stroke="var(--c-beam)" strokeWidth="1.8" markerEnd={arr} />
          <polyline points="93,62 248,88 188,132" fill="none" stroke="var(--c-hfield)" strokeWidth="1.3" strokeDasharray="3 3" markerEnd={arr} />
          <circle cx="192" cy="136" r="5" fill="var(--c-ink)" />
          <text x="108" y="42" className="ws-svg-lbl">28 GHz 窄波束 + 多径散射</text>
          <text x="62" y="166" className="ws-svg-dim">400 MHz 带宽 · OFDM 循环前缀对抗时延扩展</text>
        </g>
      );

    case 'hsr_doppler':
      return (
        <g>
          {/* Viaduct track */}
          <line x1="0" y1="128" x2="320" y2="128" stroke="var(--c-ink2)" strokeWidth="2.4" />
          {/* High-speed train silhouette */}
          <path d="M 46 126 L 176 126 L 204 114 Q 190 102 162 102 L 46 102 Z" fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth="1.8" />
          <line x1="212" y1="114" x2="246" y2="114" stroke="var(--c-current)" strokeWidth="2" markerEnd={arr} />
          {/* Trackside Luneburg lens base station */}
          <line x1="274" y1="128" x2="274" y2="42" stroke="var(--c-ink)" strokeWidth="2.2" />
          <circle cx="274" cy="42" r="9" fill="var(--c-beam)" opacity="0.28" stroke="var(--c-beam)" strokeWidth="1.6" />
          <path d="M 265 44 L 154 98" stroke="var(--c-beam)" strokeWidth="1.5" strokeDasharray="4 2" markerEnd={arr} />
          <text x="26" y="48" className="ws-svg-lbl">350 km/h 高铁 · f_d ≈ 1.13 kHz</text>
          <text x="26" y="68" className="ws-svg-dim">龙伯透镜双窄波束顺轨覆盖 · 30/60 kHz 子载波防串扰</text>
        </g>
      );
  }
}
